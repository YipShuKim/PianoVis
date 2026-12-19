function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function createClickBuffer(ctx: AudioContext): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * 0.014);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 0x7a4d2c91;
  for (let i = 0; i < length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const white = (seed / 0xffffffff) * 2 - 1;
    data[i] = white * Math.pow(1 - i / length, 2.4);
  }
  return buffer;
}

/**
 * Lightweight acoustic wooden metronome synthesizer producing a crisp
 * mechanical woodblock tick with a brighter accented downbeat.
 */
interface ScheduledTick {
  sources: AudioScheduledSourceNode[];
  nodes: AudioNode[];
  cleaned: boolean;
}

class MetronomeAudioEngine {
  private ctx: AudioContext | null = null;
  private ownsContext = false;
  private clickBuffer: AudioBuffer | null = null;
  private readonly activeTicks = new Set<ScheduledTick>();

  /**
   * Initializes or resumes the metronome AudioContext. Optionally accepts an
   * existing AudioContext so it shares the same audio clock and hardware output.
   */
  ensureStarted(sharedContext?: AudioContext): void {
    if (sharedContext && sharedContext.state !== 'closed') {
      if (this.ctx !== sharedContext) {
        this.releaseOwnedContext();
        this.ctx = sharedContext;
        this.ownsContext = false;
        this.clickBuffer = createClickBuffer(sharedContext);
      }
      if (
        sharedContext.state === 'suspended' ||
        (sharedContext.state as string) === 'interrupted'
      ) {
        void sharedContext.resume().catch(() => {});
      }
      return;
    }

    if (!this.ctx || this.ctx.state === 'closed') {
      const AudioCtx = getAudioContextConstructor();
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx({ latencyHint: 'interactive' });
      } catch {
        this.ctx = new AudioCtx();
      }
      this.ownsContext = true;
      this.clickBuffer = createClickBuffer(this.ctx);
    }

    if (
      this.ctx.state === 'suspended' ||
      (this.ctx.state as string) === 'interrupted'
    ) {
      void this.ctx.resume().catch(() => {});
    }
  }

  /** Plays or schedules a single acoustic wooden metronome tick at `when`. */
  playBeat(isAccent: boolean, volume = 0.6, when?: number): void {
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ensureStarted();
    }
    const ctx = this.ctx;
    if (!ctx || ctx.state === 'closed') return;

    if (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') {
      void ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const startAt =
      when !== undefined && Number.isFinite(when) ? Math.max(now, when) : now;
    const gainLevel = clamp(volume, 0, 1) * (isAccent ? 0.52 : 0.34);
    if (gainLevel <= 0.0005) return;

    const nodesToClean: AudioNode[] = [];
    const sources: AudioScheduledSourceNode[] = [];

    const bus = ctx.createGain();
    bus.gain.setValueAtTime(1, startAt);
    bus.connect(ctx.destination);
    nodesToClean.push(bus);

    // Primary hollow woodblock resonant body
    const bodyOsc = ctx.createOscillator();
    bodyOsc.type = 'triangle';
    const startFreq = isAccent ? 1580 : 1120;
    const endFreq = isAccent ? 1180 : 820;
    bodyOsc.frequency.setValueAtTime(startFreq, startAt);
    bodyOsc.frequency.exponentialRampToValueAtTime(endFreq, startAt + 0.01);

    const bodyGain = ctx.createGain();
    const bodyDecay = isAccent ? 0.044 : 0.036;
    bodyGain.gain.setValueAtTime(0.0001, startAt);
    bodyGain.gain.linearRampToValueAtTime(gainLevel, startAt + 0.0012);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, startAt + bodyDecay);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(bus);
    sources.push(bodyOsc);
    nodesToClean.push(bodyOsc, bodyGain);

    // Secondary wooden cavity overtone for realistic pitch-wood character
    const overtoneOsc = ctx.createOscillator();
    overtoneOsc.type = 'sine';
    overtoneOsc.frequency.setValueAtTime(startFreq * 2.42, startAt);
    overtoneOsc.frequency.exponentialRampToValueAtTime(endFreq * 2.35, startAt + 0.008);

    const overtoneGain = ctx.createGain();
    const overtoneDecay = isAccent ? 0.024 : 0.018;
    overtoneGain.gain.setValueAtTime(0.0001, startAt);
    overtoneGain.gain.linearRampToValueAtTime(gainLevel * (isAccent ? 0.38 : 0.24), startAt + 0.001);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, startAt + overtoneDecay);

    overtoneOsc.connect(overtoneGain);
    overtoneGain.connect(bus);
    sources.push(overtoneOsc);
    nodesToClean.push(overtoneOsc, overtoneGain);

    // Crisp mechanical transient snap
    if (this.clickBuffer) {
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = this.clickBuffer;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(isAccent ? 3600 : 2600, startAt);
      bandpass.Q.setValueAtTime(2.6, startAt);

      const snapGain = ctx.createGain();
      snapGain.gain.setValueAtTime(gainLevel * (isAccent ? 0.55 : 0.4), startAt);
      snapGain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.011);

      noiseSrc.connect(bandpass);
      bandpass.connect(snapGain);
      snapGain.connect(bus);
      noiseSrc.start(startAt);
      noiseSrc.stop(startAt + 0.014);
      sources.push(noiseSrc);
      nodesToClean.push(noiseSrc, bandpass, snapGain);
    }

    const tick: ScheduledTick = { sources, nodes: nodesToClean, cleaned: false };
    this.activeTicks.add(tick);

    const stopAt = startAt + bodyDecay + 0.015;
    bodyOsc.start(startAt);
    bodyOsc.stop(stopAt);
    overtoneOsc.start(startAt);
    overtoneOsc.stop(startAt + overtoneDecay + 0.01);

    bodyOsc.onended = () => {
      this.cleanupTick(tick);
    };
  }

  /** Immediately cancels and cleans up any queued/active metronome ticks. */
  stopAll(): void {
    const now = this.ctx && this.ctx.state !== 'closed' ? this.ctx.currentTime : 0;
    const ticks = Array.from(this.activeTicks);
    for (const tick of ticks) {
      for (const src of tick.sources) {
        try {
          src.stop(now);
        } catch {
          // ignore
        }
      }
      this.cleanupTick(tick);
    }
  }

  private cleanupTick(tick: ScheduledTick): void {
    if (tick.cleaned) return;
    tick.cleaned = true;
    this.activeTicks.delete(tick);
    for (const node of tick.nodes) {
      try {
        node.disconnect();
      } catch {
        // Ignore already disconnected nodes
      }
    }
  }

  dispose(): void {
    this.stopAll();
    this.releaseOwnedContext();
    this.ctx = null;
    this.clickBuffer = null;
  }

  private releaseOwnedContext(): void {
    if (this.ownsContext && this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => {});
    }
    this.ownsContext = false;
  }
}

export const metronomeAudio = new MetronomeAudioEngine();
