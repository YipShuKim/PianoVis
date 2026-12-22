import type { PreviewNote } from '../types/piano';

/** Little-endian PVSP v1. The generator imports these constants too. */
export const PREVIEW_PACK = {
  magic: 0x50535650,
  version: 1,
  headerSize: 12,
  recordSize: 36,
  xMax: 4095,
} as const;

export interface SongPreviewNote {
  x: number;
  w: number;
  midi: number;
  hand: 0 | 1;
  isLead: boolean;
  velTier: number;
}

export interface PreviewChord {
  x: number;
  text: string;
}

/** Index metadata is eager. Only visible cards expand the four note columns. */
export class SongPreviewExcerpt {
  readonly startSec: number;
  readonly endSec: number;
  readonly totalSec: number;
  readonly beatsPerMeasure: number;
  readonly startBeat: number;
  readonly endBeat: number;
  readonly pickupBeats: number;
  readonly minMidi: number;
  readonly maxMidi: number;
  readonly noteCount: number;
  private readonly offset: number;
  private readonly chordCount: number;

  constructor(private view: DataView, index: number, private symbols: string[]) {
    this.startSec = view.getFloat32(index, true);
    this.endSec = view.getFloat32(index + 4, true);
    this.totalSec = view.getFloat32(index + 8, true);
    this.beatsPerMeasure = view.getFloat32(index + 12, true);
    this.startBeat = view.getFloat32(index + 16, true);
    this.endBeat = view.getFloat32(index + 20, true);
    this.pickupBeats = view.getFloat32(index + 24, true);
    this.minMidi = view.getUint8(index + 28);
    this.maxMidi = view.getUint8(index + 29);
    const counts = view.getUint16(index + 30, true);
    this.noteCount = counts & 0xfff;
    this.chordCount = counts >>> 12;
    this.offset = view.getUint32(index + 32, true);
    if (!this.noteCount || this.minMidi >= this.maxMidi || this.chordCount > 8 ||
        !(this.startSec >= 0 && this.endSec > this.startSec && this.totalSec >= this.endSec) ||
        !(this.startBeat >= 0 && this.endBeat > this.startBeat &&
          this.pickupBeats >= 0 && this.pickupBeats < this.beatsPerMeasure &&
          (this.endBeat - this.startBeat) / this.beatsPerMeasure < 1024) ||
        this.offset < index + PREVIEW_PACK.recordSize ||
        this.offset + this.noteCount * 4 + this.chordCount * 3 > view.byteLength) {
      throw new Error('Invalid song preview record');
    }
  }

  get notes(): SongPreviewNote[] {
    const { view, offset, noteCount: count } = this;
    const notes: SongPreviewNote[] = [];
    let x = 0;
    for (let i = 0; i < count; i++) {
      const flags = view.getUint8(offset + count + i);
      x += view.getUint8(offset + i) + ((flags & 15) << 8);
      const width = view.getUint8(offset + count * 2 + i) / 255;
      notes.push({
        x: x / PREVIEW_PACK.xMax,
        w: width * width,
        midi: view.getUint8(offset + count * 3 + i),
        hand: flags & 16 ? 1 : 0,
        isLead: !!(flags & 32),
        velTier: flags >>> 6,
      });
    }
    return notes;
  }

  get chords(): PreviewChord[] {
    const chords: PreviewChord[] = [];
    let pos = this.offset + this.noteCount * 4;
    for (let i = 0; i < this.chordCount; i++, pos += 3) {
      const text = this.symbols[this.view.getUint16(pos + 1, true)];
      if (text) chords.push({ x: this.view.getUint8(pos) / 255, text });
    }
    return chords;
  }
}

export function parseSongPreviewPack(buffer: ArrayBuffer): Map<string, SongPreviewExcerpt> {
  const view = new DataView(buffer);
  const { magic, version, headerSize, recordSize } = PREVIEW_PACK;
  if (view.getUint32(0, true) !== magic || view.getUint16(4, true) !== version) {
    throw new Error('Unsupported song preview pack');
  }
  const count = view.getUint16(6, true);
  const size = view.getUint32(8, true);
  const strings = new TextDecoder().decode(new Uint8Array(buffer, headerSize, size)).split('\0');
  const symbols = strings.slice(count);
  const previews = new Map<string, SongPreviewExcerpt>();
  for (let i = 0; i < count; i++) {
    const index = headerSize + size + i * recordSize;
    if (!strings[i] || previews.has(strings[i])) throw new Error('Invalid preview index');
    previews.set(strings[i], new SongPreviewExcerpt(view, index, symbols));
  }
  return previews;
}

let request: Promise<Map<string, SongPreviewExcerpt>> | undefined;
let violinRequest: Promise<Map<string, PreviewNote[]>> | undefined;
let guitarRequest: Promise<Map<string, PreviewNote[]>> | undefined;
let drumRequest: Promise<Map<string, PreviewNote[]>> | undefined;

export const VIOLIN_PREVIEW_PACK_URL = '/previews/violin-previews.v1.bin';
export const GUITAR_PREVIEW_PACK_URL = '/previews/guitar-previews.v1.bin';
export const DRUM_PREVIEW_PACK_URL = '/previews/drum-previews.v1.bin';

export function loadSongPreviewPack(): Promise<Map<string, SongPreviewExcerpt>> {
  return request ??= (async () => {
    try {
      const response = await fetch('/previews/song-previews.v1.bin', {
        cache: 'no-cache',
        credentials: 'same-origin',
      });
      if (response.ok) return parseSongPreviewPack(await response.arrayBuffer());
    } catch {
      // Older deployments, interrupted downloads and offline visits use the catalog preview.
    }
    return new Map<string, SongPreviewExcerpt>();
  })();
}

function excerptMapToPreviewNotes(
  excerpts: Map<string, SongPreviewExcerpt>,
): Map<string, PreviewNote[]> {
  const mapped = new Map<string, PreviewNote[]>();
  for (const [id, excerpt] of excerpts) {
    mapped.set(
      id,
      excerpt.notes.map((n) => ({
        s: Math.round(n.x * 10000) / 10000,
        d: Math.round(n.w * 10000) / 10000,
        m: n.midi,
        h: n.hand,
      })),
    );
  }
  return mapped;
}

async function fetchPreviewNotesPack(
  url: string,
  fn: typeof fetch,
): Promise<Map<string, PreviewNote[]>> {
  try {
    const response = await fn(url, {
      cache: 'no-cache',
      credentials: 'same-origin',
    });
    if (response.ok) {
      const excerpts = parseSongPreviewPack(await response.arrayBuffer());
      return excerptMapToPreviewNotes(excerpts);
    }
  } catch {
    // Older deployments, interrupted downloads and offline visits fall back cleanly.
  }
  return new Map<string, PreviewNote[]>();
}

export function loadViolinPreviewPack(
  fetchFn?: typeof fetch,
): Promise<Map<string, PreviewNote[]>> {
  if (fetchFn) {
    return fetchPreviewNotesPack(VIOLIN_PREVIEW_PACK_URL, fetchFn);
  }
  return (violinRequest ??=
    typeof fetch === 'function'
      ? fetchPreviewNotesPack(VIOLIN_PREVIEW_PACK_URL, fetch)
      : Promise.resolve(new Map<string, PreviewNote[]>()));
}

export function resetViolinPreviewPackForTest(): void {
  violinRequest = undefined;
}

export function loadGuitarPreviewPack(
  fetchFn?: typeof fetch,
): Promise<Map<string, PreviewNote[]>> {
  if (fetchFn) {
    return fetchPreviewNotesPack(GUITAR_PREVIEW_PACK_URL, fetchFn);
  }
  return (guitarRequest ??=
    typeof fetch === 'function'
      ? fetchPreviewNotesPack(GUITAR_PREVIEW_PACK_URL, fetch)
      : Promise.resolve(new Map<string, PreviewNote[]>()));
}

export function resetGuitarPreviewPackForTest(): void {
  guitarRequest = undefined;
}

export function loadDrumPreviewPack(
  fetchFn?: typeof fetch,
): Promise<Map<string, PreviewNote[]>> {
  if (fetchFn) {
    return fetchPreviewNotesPack(DRUM_PREVIEW_PACK_URL, fetchFn);
  }
  return (drumRequest ??=
    typeof fetch === 'function'
      ? fetchPreviewNotesPack(DRUM_PREVIEW_PACK_URL, fetch)
      : Promise.resolve(new Map<string, PreviewNote[]>()));
}

export function resetDrumPreviewPackForTest(): void {
  drumRequest = undefined;
}
