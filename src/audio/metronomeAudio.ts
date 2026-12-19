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
class MetronomeAudioEngine {
  private ctx: AudioContext | null = null;
  private ownsContext = false;
  private clickBuffer: AudioBuffer | null = null;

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
      if (sharedContext.state === 'suspended') {
        void sharedContext.resume().catch(() => {});
      }
      return;
    }

    if (!this.ctx || this.ctx.state === 'closed') {
      const AudioCtx = getAudioContextConstructor();
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.ownsContext = true;
      this.clickBuffer = createClickBuffer(this.ctx);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  /** Plays a single acoustic wooden metronome tick. */
  playBeat(isAccent: boolean, volume = 0.6): void {
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ensureStarted();
    }
    const ctx = this.ctx;
    if (!ctx || ctx.state === 'closed') return;

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const gainLevel = clamp(volume, 0, 1) * (isAccent ? 0.52 : 0.34);
    if (gainLevel <= 0.0005) return;

    const nodesToClean: AudioNode[] = [];

    const bus = ctx.createGain();
    bus.gain.setValueAtTime(1, now);
    bus.connect(ctx.destination);
    nodesToClean.push(bus);

    // Primary hollow woodblock resonant body
    const bodyOsc = ctx.createOscillator();
    bodyOsc.type = 'triangle';
    const startFreq = isAccent ? 1580 : 1120;
    const endFreq = isAccent ? 1180 : 820;
    bodyOsc.frequency.setValueAtTime(startFreq, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.01);

    const bodyGain = ctx.createGain();
    const bodyDecay = isAccent ? 0.044 : 0.036;
    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.linearRampToValueAtTime(gainLevel, now + 0.0012);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + bodyDecay);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(bus);
    nodesToClean.push(bodyOsc, bodyGain);

    // Secondary wooden cavity overtone for realistic pitch-wood character
    const overtoneOsc = ctx.createOscillator();
    overtoneOsc.type = 'sine';
    overtoneOsc.frequency.setValueAtTime(startFreq * 2.42, now);
    overtoneOsc.frequency.exponentialRampToValueAtTime(endFreq * 2.35, now + 0.008);

    const overtoneGain = ctx.createGain();
    const overtoneDecay = isAccent ? 0.024 : 0.018;
    overtoneGain.gain.setValueAtTime(0.0001, now);
    overtoneGain.gain.linearRampToValueAtTime(gainLevel * (isAccent ? 0.38 : 0.24), now + 0.001);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + overtoneDecay);

    overtoneOsc.connect(overtoneGain);
    overtoneGain.connect(bus);
    nodesToClean.push(overtoneOsc, overtoneGain);

    // Crisp mechanical transient snap
    if (this.clickBuffer) {
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = this.clickBuffer;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(isAccent ? 3600 : 2600, now);
      bandpass.Q.setValueAtTime(2.6, now);

      const snapGain = ctx.createGain();
      snapGain.gain.setValueAtTime(gainLevel * (isAccent ? 0.55 : 0.4), now);
      snapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.011);

      noiseSrc.connect(bandpass);
      bandpass.connect(snapGain);
      snapGain.connect(bus);
      noiseSrc.start(now);
      noiseSrc.stop(now + 0.014);
      nodesToClean.push(noiseSrc, bandpass, snapGain);
    }

    const stopAt = now + bodyDecay + 0.015;
    bodyOsc.start(now);
    bodyOsc.stop(stopAt);
    overtoneOsc.start(now);
    overtoneOsc.stop(now + overtoneDecay + 0.01);

    bodyOsc.onended = () => {
      for (const node of nodesToClean) {
        try {
          node.disconnect();
        } catch {
          // Ignore already disconnected nodes
        }
      }
    };
  }

  dispose(): void {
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
