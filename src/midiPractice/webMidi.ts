export type ParsedMidiMessage =
  | { type: 'noteOn'; midi: number; velocity: number }
  | { type: 'noteOff'; midi: number }
  | { type: 'pedal'; active: boolean; value: number }
  | { type: 'allNotesOff' };

export interface MidiInputInfo {
  id: string;
  name: string;
  manufacturer: string;
}

export type WebMidiStatus =
  | 'unsupported'
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'error';

export interface WebMidiStateSnapshot {
  supported: boolean;
  status: WebMidiStatus;
  inputs: MidiInputInfo[];
  selectedInputId: string;
  boundInputCount: number;
  error: string | null;
}

export const MIDI_ALL_INPUTS_ID = 'all';
export const SUSTAIN_CC = 64;
export const SUSTAIN_THRESHOLD = 64;

interface MidiMessageEventLike {
  data?: ArrayLike<number>;
}

interface MidiPortLike {
  id?: string;
  name?: string;
  manufacturer?: string;
  state?: string;
  onmidimessage?: ((event: MidiMessageEventLike) => void) | null;
  open?: () => unknown;
  addEventListener?: (type: string, listener: (event: never) => void) => void;
  removeEventListener?: (type: string, listener: (event: never) => void) => void;
}

interface MidiAccessLike {
  inputs: {
    forEach?: (cb: (input: MidiInputLikeWithId, key?: string | number) => void) => void;
  } & Iterable<MidiPortLike>;
  onstatechange?: ((event?: unknown) => void) | null;
  addEventListener?: (type: string, listener: (event: never) => void) => void;
  removeEventListener?: (type: string, listener: (event: never) => void) => void;
}

interface MidiInputLikeWithId extends MidiPortLike {
  id?: string;
}

interface MidiAccessConstructorScope {
  requestMIDIAccess?: (options?: { sysex?: boolean }) => Promise<MidiAccessLike>;
}

function getRequestMidiAccess(): MidiAccessConstructorScope['requestMIDIAccess'] {
  if (typeof navigator === 'undefined') return undefined;
  return (navigator as Navigator & MidiAccessConstructorScope).requestMIDIAccess;
}

export function isWebMidiSupported(): boolean {
  return typeof getRequestMidiAccess() === 'function';
}

export function parseMidiMessage(data: ArrayLike<number> | null | undefined): ParsedMidiMessage | null {
  if (!data || data.length < 1) return null;
  const status = Number(data[0]) & 0xff;
  const type = status & 0xf0;
  const data1 = data.length > 1 ? Number(data[1]) & 0x7f : 0;
  const data2 = data.length > 2 ? Number(data[2]) & 0x7f : 0;

  if (type === 0x90) {
    if (data2 === 0) return { type: 'noteOff', midi: data1 };
    return { type: 'noteOn', midi: data1, velocity: data2 / 127 };
  }
  if (type === 0x80) {
    return { type: 'noteOff', midi: data1 };
  }
  if (type === 0xb0) {
    if (data1 === SUSTAIN_CC) {
      return { type: 'pedal', active: data2 >= SUSTAIN_THRESHOLD, value: data2 };
    }
    if (data1 === 120 || data1 === 123) {
      return { type: 'allNotesOff' };
    }
  }
  return null;
}

function collectPortEntries(access: MidiAccessLike): MidiInputLikeWithId[] {
  const out: MidiInputLikeWithId[] = [];
  const inputs = access.inputs as MidiAccessLike['inputs'];
  if (inputs && typeof inputs.forEach === 'function') {
    inputs.forEach((input, key) => {
      if (input && input.state !== 'disconnected') {
        if (!input.id && typeof key === 'string') {
          out.push({ ...input, id: key });
          return;
        }
        out.push(input);
      }
    });
    return out;
  }
  if (inputs && typeof inputs[Symbol.iterator] === 'function') {
    for (const input of inputs) {
      if (input && input.state !== 'disconnected') out.push(input);
    }
    return out;
  }
  if (inputs && typeof inputs === 'object') {
    const values = Object.values(inputs as unknown as Record<string, MidiInputLikeWithId>);
    for (const input of values) {
      if (input && typeof input === 'object' && input.state !== 'disconnected') out.push(input);
    }
  }
  return out;
}

function toInputInfo(input: MidiInputLikeWithId, fallbackIndex: number): MidiInputInfo {
  const id = input.id || `midi-input-${fallbackIndex}`;
  const name = input.name?.trim() || `MIDI Input ${fallbackIndex + 1}`;
  return {
    id,
    name,
    manufacturer: input.manufacturer?.trim() || '',
  };
}

type StateListener = (snapshot: WebMidiStateSnapshot) => void;
type MessageListener = (message: ParsedMidiMessage, inputId: string) => void;

export class WebMidiController {
  private access: MidiAccessLike | null = null;
  private boundInputs = new Map<
    string,
    { port: MidiInputLikeWithId; handler: (event: MidiMessageEventLike) => void; usedAddListener: boolean }
  >();
  private accessStateHandler: (() => void) | null = null;
  private accessUsesAddListener = false;
  private activeNotes = new Set<number>();
  private pedalDown = false;
  private stateListeners = new Set<StateListener>();
  private messageListeners = new Set<MessageListener>();
  private state: WebMidiStateSnapshot;
  private disposed = false;

  constructor(initialSelectedId: string = MIDI_ALL_INPUTS_ID) {
    const supported = isWebMidiSupported();
    this.state = {
      supported,
      status: supported ? 'idle' : 'unsupported',
      inputs: [],
      selectedInputId: initialSelectedId,
      boundInputCount: 0,
      error: null,
    };
  }

  getSnapshot(): WebMidiStateSnapshot {
    return { ...this.state, inputs: this.state.inputs.map((i) => ({ ...i })) };
  }

  subscribe(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  onMessage(listener: MessageListener): () => void {
    this.messageListeners.add(listener);
    return () => {
      this.messageListeners.delete(listener);
    };
  }

  async connect(selectedInputId?: string): Promise<boolean> {
    if (this.disposed) return false;
    const req = getRequestMidiAccess();
    if (!req) {
      this.state = { ...this.state, supported: false, status: 'unsupported', error: null };
      this.emitState();
      return false;
    }

    this.state = { ...this.state, status: 'connecting', error: null };
    if (selectedInputId !== undefined) this.state.selectedInputId = selectedInputId;
    this.emitState();

    try {
      let access: MidiAccessLike;
      try {
        access = await req({ sysex: false });
      } catch {
        access = await req();
      }
      if (this.disposed) return false;
      this.detachAccess();
      this.detachAllInputs();
      this.access = access;
      this.attachAccessListener();
      this.rebindInputs();
      this.state = { ...this.state, status: 'connected', error: null };
      this.emitState();
      return true;
    } catch (err) {
      if (this.disposed) return false;
      const message = err instanceof Error ? err.message : String(err ?? 'MIDI access failed');
      this.state = { ...this.state, status: 'error', error: message };
      this.emitState();
      return false;
    }
  }

  selectInput(inputId: string): void {
    const exists = inputId === MIDI_ALL_INPUTS_ID || this.state.inputs.some((i) => i.id === inputId);
    this.state = {
      ...this.state,
      selectedInputId: exists ? inputId : MIDI_ALL_INPUTS_ID,
    };
    this.rebindInputs();
    this.emitState();
  }

  releaseActiveInput(): void {
    if (this.activeNotes.size > 0) {
      const notes = Array.from(this.activeNotes);
      this.activeNotes.clear();
      for (const midi of notes) {
        this.emitMessage({ type: 'noteOff', midi });
      }
    }
    if (this.pedalDown) {
      this.pedalDown = false;
      this.emitMessage({ type: 'pedal', active: false, value: 0 });
    }
    this.emitMessage({ type: 'allNotesOff' });
  }

  disconnect(): void {
    this.releaseActiveInput();
    this.detachAccess();
    this.detachAllInputs();
    this.access = null;
    this.state = {
      ...this.state,
      status: this.state.supported ? 'idle' : 'unsupported',
      inputs: [],
      boundInputCount: 0,
      error: null,
    };
    this.emitState();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disconnect();
    this.disposed = true;
    this.stateListeners.clear();
    this.messageListeners.clear();
  }

  private handleRawMessage = (inputId: string) => (event: MidiMessageEventLike) => {
    const msg = parseMidiMessage(event?.data);
    if (!msg) return;
    if (msg.type === 'noteOn') this.activeNotes.add(msg.midi);
    else if (msg.type === 'noteOff') this.activeNotes.delete(msg.midi);
    else if (msg.type === 'pedal') this.pedalDown = msg.active;
    else if (msg.type === 'allNotesOff') {
      this.activeNotes.clear();
      this.pedalDown = false;
    }
    this.emitMessage(msg, inputId);
  };

  private emitMessage(message: ParsedMidiMessage, inputId = 'local'): void {
    for (const listener of this.messageListeners) {
      listener(message, inputId);
    }
  }

  private emitState(): void {
    const snap = this.getSnapshot();
    for (const listener of this.stateListeners) listener(snap);
  }

  private attachAccessListener(): void {
    const access = this.access;
    if (!access || this.accessStateHandler) return;
    const handler = () => {
      this.rebindInputs();
      this.emitState();
    };
    this.accessStateHandler = handler;
    if (typeof access.addEventListener === 'function') {
      access.addEventListener('statechange', handler as (event: never) => void);
      this.accessUsesAddListener = true;
    } else {
      access.onstatechange = handler;
      this.accessUsesAddListener = false;
    }
  }

  private detachAccess(): void {
    const access = this.access;
    const handler = this.accessStateHandler;
    if (!access || !handler) return;
    if (this.accessUsesAddListener && typeof access.removeEventListener === 'function') {
      access.removeEventListener('statechange', handler as (event: never) => void);
    } else {
      access.onstatechange = null;
    }
    this.accessStateHandler = null;
  }

  private rebindInputs(): void {
    const access = this.access;
    if (!access) return;
    const selected = this.state.selectedInputId;
    const ports = collectPortEntries(access);
    const infos: MidiInputInfo[] = [];
    const desiredIds = new Set<string>();

    ports.forEach((port, index) => {
      const info = toInputInfo(port, index);
      infos.push(info);
      const matches = selected === MIDI_ALL_INPUTS_ID || info.id === selected;
      if (matches) {
        desiredIds.add(info.id);
        if (!this.boundInputs.has(info.id)) {
          const handler = this.handleRawMessage(info.id);
          if (typeof port.addEventListener === 'function') {
            port.addEventListener('midimessage', handler as (event: never) => void);
            this.boundInputs.set(info.id, { port, handler, usedAddListener: true });
          } else {
            port.onmidimessage = handler;
            this.boundInputs.set(info.id, { port, handler, usedAddListener: false });
          }
          if (typeof port.open === 'function') {
            try {
              void port.open();
            } catch {
              // Ignore synchronous open errors from non-standard bridges.
            }
          }
        }
      }
    });

    for (const [id, binding] of Array.from(this.boundInputs.entries())) {
      if (!desiredIds.has(id) || !ports.some((p, idx) => toInputInfo(p, idx).id === id)) {
        this.detachInputBinding(id, binding);
      }
    }

    this.state = {
      ...this.state,
      inputs: infos,
      boundInputCount: this.boundInputs.size,
    };
  }

  private detachInputBinding(
    id: string,
    binding: { port: MidiInputLikeWithId; handler: (event: MidiMessageEventLike) => void; usedAddListener: boolean },
  ): void {
    if (binding.usedAddListener && typeof binding.port.removeEventListener === 'function') {
      binding.port.removeEventListener('midimessage', binding.handler as (event: never) => void);
    } else {
      binding.port.onmidimessage = null;
    }
    this.boundInputs.delete(id);
  }

  private detachAllInputs(): void {
    for (const [id, binding] of Array.from(this.boundInputs.entries())) {
      this.detachInputBinding(id, binding);
    }
    this.boundInputs.clear();
  }
}
