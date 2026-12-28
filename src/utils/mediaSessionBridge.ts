export interface WebMediaSessionPayload {
  title: string;
  artist: string;
  album?: string;
  isPlaying: boolean;
  currentTimeSec: number;
  totalTimeSec: number;
  canStep?: boolean;
}

export interface WebMediaSessionHandlers {
  onPlay: () => void;
  onPause: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onSeekTo?: (seconds: number) => void;
}

export interface ClampedMediaPositionState {
  duration: number;
  position: number;
  playbackRate: number;
}

interface MediaSessionActionDetailsLike {
  action?: string;
  seekTime?: number;
  seekOffset?: number;
}

interface MediaSessionLike {
  metadata: unknown;
  playbackState: 'none' | 'paused' | 'playing';
  setActionHandler?: (
    action: string,
    handler: ((details?: MediaSessionActionDetailsLike) => void) | null,
  ) => void;
  setPositionState?: (state: ClampedMediaPositionState) => void;
}

interface AudioSessionLike {
  type: string;
}

interface AudioElementLike {
  src: string;
  loop: boolean;
  volume: number;
  playsInline?: boolean;
  setAttribute?: (name: string, value: string) => void;
  play: () => Promise<unknown> | unknown;
  pause: () => void;
}

export interface MediaSessionControllerEnv {
  getMediaSession?: () => MediaSessionLike | null;
  getAudioSession?: () => AudioSessionLike | null;
  createMetadata?: (init: {
    title: string;
    artist: string;
    album: string;
    artwork: Array<{ src: string; sizes: string; type: string }>;
  }) => unknown;
  createKeepaliveAudio?: () => AudioElementLike | null;
  nowMs?: () => number;
}

const DEFAULT_ARTWORK_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">` +
  `<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">` +
  `<stop offset="0%" stop-color="#111622"/><stop offset="100%" stop-color="#07090e"/>` +
  `</linearGradient></defs>` +
  `<rect width="512" height="512" rx="96" fill="url(#bg)"/>` +
  `<rect x="24" y="24" width="464" height="464" rx="74" fill="none" stroke="#d4af5a" stroke-opacity="0.48" stroke-width="4"/>` +
  `<rect x="88" y="216" width="336" height="8" rx="4" fill="#f8d878"/>` +
  `<rect x="96" y="108" width="34" height="88" rx="10" fill="#ebc460" opacity="0.9"/>` +
  `<rect x="192" y="80" width="34" height="116" rx="10" fill="#f3d27a" opacity="0.9"/>` +
  `<rect x="288" y="122" width="34" height="74" rx="10" fill="#d4af5a" opacity="0.9"/>` +
  `<rect x="372" y="92" width="34" height="104" rx="10" fill="#f8d878" opacity="0.9"/>` +
  `<g fill="#f6f3eb">` +
  `<rect x="88" y="232" width="44" height="184" rx="8"/>` +
  `<rect x="136.6" y="232" width="44" height="184" rx="8"/>` +
  `<rect x="185.3" y="232" width="44" height="184" rx="8"/>` +
  `<rect x="234" y="232" width="44" height="184" rx="8"/>` +
  `<rect x="282.6" y="232" width="44" height="184" rx="8"/>` +
  `<rect x="331.3" y="232" width="44" height="184" rx="8"/>` +
  `<rect x="380" y="232" width="44" height="184" rx="8"/>` +
  `</g>` +
  `<g fill="#141822">` +
  `<rect x="120" y="232" width="28" height="108" rx="6"/>` +
  `<rect x="168.6" y="232" width="28" height="108" rx="6"/>` +
  `<rect x="266" y="232" width="28" height="108" rx="6"/>` +
  `<rect x="314.6" y="232" width="28" height="108" rx="6"/>` +
  `<rect x="363.3" y="232" width="28" height="108" rx="6"/>` +
  `</g></svg>`;

const HANDLED_ACTIONS = [
  'play',
  'pause',
  'stop',
  'previoustrack',
  'nexttrack',
  'seekto',
  'seekbackward',
  'seekforward',
] as const;

let cachedArtworkUrl: string | null = null;
let cachedSilentWavUrl: string | null = null;

/** Generates a tiny in-memory silent PCM WAV buffer used to anchor mobile background media sessions. */
export function buildSilentWavBytes(durationSec = 1, sampleRate = 8000): Uint8Array {
  const safeDuration = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 1;
  const safeRate = Number.isFinite(sampleRate) && sampleRate >= 8000 ? Math.floor(sampleRate) : 8000;
  const numSamples = Math.max(1, Math.floor(safeDuration * safeRate));
  const dataSize = numSamples;
  const buffer = new Uint8Array(44 + dataSize);
  const view = new DataView(buffer.buffer);

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) {
      buffer[offset + i] = text.charCodeAt(i);
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // Audio format: PCM
  view.setUint16(22, 1, true); // Channels: mono
  view.setUint32(24, safeRate, true);
  view.setUint32(28, safeRate, true); // Byte rate (mono 8-bit)
  view.setUint16(32, 1, true); // Block align
  view.setUint16(34, 8, true); // Bits per sample
  writeAscii(36, 'data');
  view.setUint32(40, dataSize, true);
  buffer.fill(0x80, 44); // 8-bit unsigned PCM silence midpoint
  return buffer;
}

export function clampPositionState(
  durationSec: number,
  positionSec: number,
  isPlaying: boolean,
): ClampedMediaPositionState | null {
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    return null;
  }
  const safePos = Number.isFinite(positionSec) ? Math.max(0, Math.min(durationSec, positionSec)) : 0;
  return {
    duration: durationSec,
    position: safePos,
    playbackRate: isPlaying ? 1 : 0,
  };
}

export function buildMediaArtworkDataUrl(): string {
  if (!cachedArtworkUrl) {
    cachedArtworkUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(DEFAULT_ARTWORK_SVG)}`;
  }
  return cachedArtworkUrl;
}

function getDefaultKeepaliveAudio(): AudioElementLike | null {
  if (typeof Audio === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return null;
  }
  if (!cachedSilentWavUrl) {
    try {
      const wav = buildSilentWavBytes(10, 8000);
      const copy = new Uint8Array(wav.byteLength);
      copy.set(wav);
      const blob = new Blob([copy.buffer], { type: 'audio/wav' });
      cachedSilentWavUrl = URL.createObjectURL(blob);
    } catch {
      return null;
    }
  }
  try {
    const audio = new Audio(cachedSilentWavUrl);
    audio.loop = true;
    audio.volume = 0.01;
    audio.setAttribute?.('playsinline', '');
    audio.setAttribute?.('aria-hidden', 'true');
    return audio;
  } catch {
    return null;
  }
}

export function createMediaSessionController(env?: MediaSessionControllerEnv) {
  // Both a silent audio element and an explicit "playing" state can launch
  // the macOS Now Playing overlay. iPadOS also reports Macintosh in desktop mode.
  const desktopMac = typeof navigator !== 'undefined' &&
    /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints < 2;
  const getMediaSession =
    env?.getMediaSession ??
    (() => {
      if (typeof navigator === 'undefined') return null;
      return (navigator as unknown as { mediaSession?: MediaSessionLike }).mediaSession ?? null;
    });
  const getAudioSession =
    env?.getAudioSession ??
    (() => {
      if (typeof navigator === 'undefined') return null;
      return (navigator as unknown as { audioSession?: AudioSessionLike }).audioSession ?? null;
    });
  const createMetadata =
    env?.createMetadata ??
    ((init) => {
      if (typeof MediaMetadata === 'undefined') return null;
      return new MediaMetadata(init);
    });
  const createKeepaliveAudio = env?.createKeepaliveAudio ?? getDefaultKeepaliveAudio;
  const nowMs = env?.nowMs ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));

  let handlers: WebMediaSessionHandlers | null = null;
  let lastMetadataKey = '';
  let lastPlaybackState: 'none' | 'paused' | 'playing' = 'none';
  let lastPositionPushMs = -1;
  let lastPositionSec = -1;
  let lastDurationSec = -1;
  let keepaliveAudio: AudioElementLike | null = null;
  let keepaliveInitialized = false;
  let keepalivePlaying = false;
  let latestPositionSec = 0;
  let latestDurationSec = 0;
  let boundHasPrev = false;
  let boundHasNext = false;
  let boundHasSeek = false;
  let handlersBound = false;

  const ensurePlaybackAudioSession = (): void => {
    const audioSession = getAudioSession();
    if (!audioSession) return;
    try {
      if (audioSession.type !== 'playback') {
        audioSession.type = 'playback';
      }
    } catch {
      // Ignore browsers that reject audioSession mutation
    }
  };

  const syncKeepaliveAudio = (isPlaying: boolean): void => {
    if (!isPlaying) {
      if (keepaliveAudio && keepalivePlaying) {
        keepalivePlaying = false;
        try {
          keepaliveAudio.pause();
        } catch {
          // ignore
        }
      }
      return;
    }
    if (!keepaliveInitialized) {
      keepaliveInitialized = true;
      keepaliveAudio = createKeepaliveAudio();
    }
    if (!keepaliveAudio) return;
    if (
      keepalivePlaying &&
      (keepaliveAudio as { paused?: boolean }).paused !== true
    ) {
      return;
    }
    try {
      keepalivePlaying = true;
      const result = keepaliveAudio.play();
      if (result && typeof (result as Promise<unknown>).catch === 'function') {
        (result as Promise<unknown>).catch(() => {
          keepalivePlaying = false;
        });
      }
    } catch {
      keepalivePlaying = false;
      // Ignore autoplay rejections when not triggered by a user gesture
    }
  };

  const setHandlerSafe = (
    ms: MediaSessionLike,
    action: string,
    fn: ((details?: MediaSessionActionDetailsLike) => void) | null,
  ): void => {
    if (typeof ms.setActionHandler !== 'function') return;
    try {
      ms.setActionHandler(action, fn);
    } catch {
      // Some browsers do not support every media action (e.g. seekto/stop)
    }
  };

  const bindActionHandlers = (ms: MediaSessionLike): void => {
    const hasPrev = Boolean(handlers?.onPrev);
    const hasNext = Boolean(handlers?.onNext);
    const hasSeek = Boolean(handlers?.onSeekTo);

    if (
      handlersBound &&
      hasPrev === boundHasPrev &&
      hasNext === boundHasNext &&
      hasSeek === boundHasSeek
    ) {
      return;
    }

    handlersBound = true;
    boundHasPrev = hasPrev;
    boundHasNext = hasNext;
    boundHasSeek = hasSeek;

    setHandlerSafe(ms, 'play', () => handlers?.onPlay());
    setHandlerSafe(ms, 'pause', () => handlers?.onPause());
    setHandlerSafe(ms, 'stop', () => handlers?.onPause());
    setHandlerSafe(ms, 'previoustrack', hasPrev ? () => handlers?.onPrev?.() : null);
    setHandlerSafe(ms, 'nexttrack', hasNext ? () => handlers?.onNext?.() : null);
    setHandlerSafe(
      ms,
      'seekto',
      hasSeek
        ? (details) => {
            if (typeof details?.seekTime === 'number' && Number.isFinite(details.seekTime)) {
              handlers?.onSeekTo?.(details.seekTime);
            }
          }
        : null,
    );
    setHandlerSafe(
      ms,
      'seekbackward',
      hasSeek
        ? (details) => {
            const offset = typeof details?.seekOffset === 'number' && details.seekOffset > 0 ? details.seekOffset : 10;
            handlers?.onSeekTo?.(Math.max(0, latestPositionSec - offset));
          }
        : null,
    );
    setHandlerSafe(
      ms,
      'seekforward',
      hasSeek
        ? (details) => {
            const offset = typeof details?.seekOffset === 'number' && details.seekOffset > 0 ? details.seekOffset : 10;
            const upper = latestDurationSec > 0 ? latestDurationSec : latestPositionSec + offset;
            handlers?.onSeekTo?.(Math.min(upper, latestPositionSec + offset));
          }
        : null,
    );
  };

  return {
    update(payload: WebMediaSessionPayload, nextHandlers: WebMediaSessionHandlers): void {
      handlers = nextHandlers;
      latestPositionSec = Number.isFinite(payload.currentTimeSec) ? Math.max(0, payload.currentTimeSec) : 0;
      latestDurationSec = Number.isFinite(payload.totalTimeSec) ? Math.max(0, payload.totalTimeSec) : 0;

      if (!desktopMac) {
        ensurePlaybackAudioSession();
        syncKeepaliveAudio(payload.isPlaying);
      }

      const ms = getMediaSession();
      if (!ms) return;

      bindActionHandlers(ms);

      const album = payload.album?.trim() || 'PianoVis';
      const metaKey = `${payload.title}\0${payload.artist}\0${album}`;
      if (metaKey !== lastMetadataKey) {
        lastMetadataKey = metaKey;
        try {
          const meta = createMetadata({
            title: payload.title,
            artist: payload.artist,
            album,
            artwork: [
              {
                src: buildMediaArtworkDataUrl(),
                sizes: '512x512',
                type: 'image/svg+xml',
              },
            ],
          });
          if (meta) {
            ms.metadata = meta;
          }
        } catch {
          // Ignore MediaMetadata errors on partial implementations
        }
      }

      const targetState: 'playing' | 'paused' = payload.isPlaying ? 'playing' : 'paused';
      const stateChanged = targetState !== lastPlaybackState;
      lastPlaybackState = targetState;
      if (stateChanged && !desktopMac) {
        try {
          ms.playbackState = targetState;
        } catch {
          // Ignore read-only playbackState errors
        }
      }

      if (typeof ms.setPositionState === 'function') {
        const clamped = clampPositionState(payload.totalTimeSec, payload.currentTimeSec, payload.isPlaying);
        if (clamped) {
          const tNow = nowMs();
          const durationChanged = Math.abs(clamped.duration - lastDurationSec) > 0.05;
          const elapsedSec =
            lastPositionPushMs >= 0 ? Math.max(0, (tNow - lastPositionPushMs) / 1000) : 0;
          const expectedPos =
            lastPositionSec >= 0 && payload.isPlaying && !stateChanged
              ? lastPositionSec + elapsedSec
              : lastPositionSec;
          const jumped =
            lastPositionSec >= 0 && Math.abs(clamped.position - expectedPos) > 1.2;
          const elapsedDue = lastPositionPushMs < 0 || tNow - lastPositionPushMs >= 10000;
          if (stateChanged || durationChanged || jumped || elapsedDue) {
            lastPositionPushMs = tNow;
            lastPositionSec = clamped.position;
            lastDurationSec = clamped.duration;
            try {
              ms.setPositionState(clamped);
            } catch {
              // Ignore invalid state rejections
            }
          }
        }
      }
    },

    clear(): void {
      handlers = null;
      lastMetadataKey = '';
      lastPlaybackState = 'none';
      lastPositionPushMs = -1;
      lastPositionSec = -1;
      lastDurationSec = -1;
      latestPositionSec = 0;
      latestDurationSec = 0;
      handlersBound = false;
      boundHasPrev = false;
      boundHasNext = false;
      boundHasSeek = false;
      keepalivePlaying = false;

      if (keepaliveAudio) {
        try {
          keepaliveAudio.pause();
        } catch {
          // ignore
        }
      }

      const ms = getMediaSession();
      if (!ms) return;
      for (const action of HANDLED_ACTIONS) {
        setHandlerSafe(ms, action, null);
      }
      try {
        ms.metadata = null;
        ms.playbackState = 'none';
      } catch {
        // ignore
      }
    },
  };
}

export const webMediaSession = createMediaSessionController();
