export type ClientDiagKind =
  | 'js_error'
  | 'unhandled_rejection'
  | 'webgl_context_lost'
  | 'render_jank'
  | 'audio_stall_recreate'
  | 'audio_high_latency'
  | 'audio_resume_fail'
  | 'solfege_worklet_fallback'
  | 'solfege_load_fail'
  | 'score_load_fail'
  | 'play_start_lag';

export interface ClientDiagReportOptions {
  songId?: string;
  message?: string;
  meta?: Record<string, unknown>;
}

export interface ClientDiagEvent {
  ts: number;
  kind: string;
  songId: string;
  message: string;
  meta: string;
  sent: boolean;
  reason?: string;
}

export interface ClientDiagSnapshot {
  version: string;
  enabled: boolean;
  sentCount: number;
  maxPerSession: number;
  songId: string;
  events: ClientDiagEvent[];
  audio: Record<string, unknown> | null;
  solfege: Record<string, unknown> | null;
  webgl: Record<string, unknown> | null;
}

export interface ClientErrorLoggerConfig {
  endpoint?: string;
  version?: string;
  maxPerSession?: number;
  maxEventsInMemory?: number;
  kindCooldownMs?: number;
  dedupWindowMs?: number;
  maxUrlLength?: number;
  isDisabledOrigin?: () => boolean;
  now?: () => number;
  sendBeacon?: (url: string) => boolean;
  fetchFn?: (url: string, init: RequestInit) => Promise<unknown>;
}

const DEFAULT_ENDPOINT = '/api/client-log';
const DEFAULT_VERSION = '1.0.0';
const DEFAULT_MAX_PER_SESSION = 20;
const DEFAULT_MAX_EVENTS = 30;
const DEFAULT_KIND_COOLDOWN_MS = 2000;
const DEFAULT_DEDUP_WINDOW_MS = 15000;
const DEFAULT_MAX_URL_LENGTH = 1400;

export function isLocalOrFileOrigin(loc?: Pick<Location, 'hostname' | 'protocol'> | null): boolean {
  const target =
    loc ?? (typeof window !== 'undefined' ? window.location : null);
  if (!target) return true;
  if (target.protocol === 'file:') return true;
  const host = (target.hostname || '').toLowerCase();
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

function trimWithoutLoneSurrogate(str: string, nextLen: number): string {
  if (nextLen <= 0) return '';
  let end = Math.min(str.length, nextLen);
  if (end > 0) {
    const code = str.charCodeAt(end - 1);
    if (code >= 0xd800 && code <= 0xdbff) end--;
  }
  return str.slice(0, end);
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (value === undefined || value === null) return '';
  let str: string;
  if (typeof value === 'string') {
    str = value;
  } else if (value instanceof Error) {
    str = value.message || value.name || 'Error';
  } else {
    try {
      str = JSON.stringify(value);
    } catch {
      str = String(value);
    }
  }
  const cleaned = str.replace(/[\r\n\t]+/g, ' ').trim();
  return cleaned.length > maxLen ? trimWithoutLoneSurrogate(cleaned, maxLen) : cleaned;
}

function serializeMeta(meta?: Record<string, unknown>): string {
  if (!meta) return '';
  try {
    return sanitizeText(JSON.stringify(meta), 480);
  } catch {
    return '';
  }
}

export function buildClientLogUrl(
  endpoint: string,
  params: {
    kind: string;
    songId: string;
    version: string;
    message: string;
    meta: string;
  },
  maxUrlLength = DEFAULT_MAX_URL_LENGTH,
): string {
  const encode = (k: string, s: string, v: string, m: string, d: string): string => {
    const parts = [
      `k=${encodeURIComponent(k)}`,
      `s=${encodeURIComponent(s)}`,
      `v=${encodeURIComponent(v)}`,
    ];
    if (m) parts.push(`m=${encodeURIComponent(m)}`);
    if (d) parts.push(`d=${encodeURIComponent(d)}`);
    return `${endpoint}?${parts.join('&')}`;
  };

  const k = sanitizeText(params.kind, 48);
  const s = sanitizeText(params.songId, 64);
  const v = sanitizeText(params.version, 24);
  let m = sanitizeText(params.message, 260);
  let d = sanitizeText(params.meta, 480);

  let url = encode(k, s, v, m, d);
  if (url.length <= maxUrlLength) return url;

  // Progressively trim meta first, then message, so encoded URL stays <= maxUrlLength.
  while (url.length > maxUrlLength && d.length > 0) {
    const excess = url.length - maxUrlLength;
    const cut = Math.max(1, Math.ceil(excess / 3));
    d = d.length > cut ? trimWithoutLoneSurrogate(d, d.length - cut) : '';
    url = encode(k, s, v, m, d);
  }
  while (url.length > maxUrlLength && m.length > 0) {
    const excess = url.length - maxUrlLength;
    const cut = Math.max(1, Math.ceil(excess / 3));
    m = m.length > cut ? trimWithoutLoneSurrogate(m, m.length - cut) : '';
    url = encode(k, s, v, m, d);
  }
  return url.length <= maxUrlLength ? url : url.slice(0, maxUrlLength);
}

export class ClientErrorLogger {
  private readonly endpoint: string;
  private readonly version: string;
  private readonly maxPerSession: number;
  private readonly maxEventsInMemory: number;
  private readonly kindCooldownMs: number;
  private readonly dedupWindowMs: number;
  private readonly maxUrlLength: number;
  private readonly isDisabledOrigin: () => boolean;
  private readonly now: () => number;
  private readonly sendBeaconFn: ((url: string) => boolean) | null;
  private readonly fetchFn: ((url: string, init: RequestInit) => Promise<unknown>) | null;

  private songId = '';
  private sentCount = 0;
  private readonly events: ClientDiagEvent[] = [];
  private readonly lastSentByKind = new Map<string, number>();
  private readonly lastSentByKey = new Map<string, number>();
  private readonly providers = new Map<string, () => Record<string, unknown> | null>();

  constructor(config: ClientErrorLoggerConfig = {}) {
    this.endpoint = config.endpoint ?? DEFAULT_ENDPOINT;
    this.version = config.version ?? DEFAULT_VERSION;
    this.maxPerSession = config.maxPerSession ?? DEFAULT_MAX_PER_SESSION;
    this.maxEventsInMemory = config.maxEventsInMemory ?? DEFAULT_MAX_EVENTS;
    this.kindCooldownMs = config.kindCooldownMs ?? DEFAULT_KIND_COOLDOWN_MS;
    this.dedupWindowMs = config.dedupWindowMs ?? DEFAULT_DEDUP_WINDOW_MS;
    this.maxUrlLength = config.maxUrlLength ?? DEFAULT_MAX_URL_LENGTH;
    this.isDisabledOrigin = config.isDisabledOrigin ?? (() => isLocalOrFileOrigin());
    this.now = config.now ?? (() => Date.now());

    if (config.sendBeacon !== undefined) {
      this.sendBeaconFn = config.sendBeacon;
    } else if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      this.sendBeaconFn = (url: string) => navigator.sendBeacon(url);
    } else {
      this.sendBeaconFn = null;
    }

    if (config.fetchFn !== undefined) {
      this.fetchFn = config.fetchFn;
    } else if (typeof fetch === 'function') {
      this.fetchFn = (url: string, init: RequestInit) => fetch(url, init);
    } else {
      this.fetchFn = null;
    }
  }

  setSongId(songId: string): void {
    this.songId = sanitizeText(songId, 64);
  }

  registerSnapshotProvider(
    key: 'audio' | 'solfege' | 'webgl',
    provider: () => Record<string, unknown> | null,
  ): () => void {
    this.providers.set(key, provider);
    return () => {
      if (this.providers.get(key) === provider) {
        this.providers.delete(key);
      }
    };
  }

  report(kind: ClientDiagKind | string, options: ClientDiagReportOptions = {}): boolean {
    const ts = this.now();
    const safeKind = sanitizeText(kind, 48) || 'unknown';
    const safeSong = sanitizeText(options.songId ?? this.songId, 64);
    const safeMsg = sanitizeText(options.message, 260);
    const safeMeta = serializeMeta(options.meta);

    let sent = false;
    let reason: string | undefined;

    if (this.isDisabledOrigin()) {
      reason = 'disabled_origin';
    } else if (this.sentCount >= this.maxPerSession) {
      reason = 'session_cap';
    } else {
      const lastKindTs = this.lastSentByKind.get(safeKind);
      if (lastKindTs !== undefined && ts - lastKindTs < this.kindCooldownMs) {
        reason = 'cooldown';
      } else {
        const dedupKey = `${safeKind}|${safeSong}|${safeMsg}`;
        const lastKeyTs = this.lastSentByKey.get(dedupKey);
        if (lastKeyTs !== undefined && ts - lastKeyTs < this.dedupWindowMs) {
          reason = 'duplicate';
        } else {
          const url = buildClientLogUrl(
            this.endpoint,
            {
              kind: safeKind,
              songId: safeSong,
              version: this.version,
              message: safeMsg,
              meta: safeMeta,
            },
            this.maxUrlLength,
          );
          sent = this.dispatch(url);
          if (sent) {
            this.sentCount++;
            this.lastSentByKind.set(safeKind, ts);
            this.lastSentByKey.set(dedupKey, ts);
            if (this.lastSentByKey.size > 64) {
              const oldestKey = this.lastSentByKey.keys().next().value;
              if (oldestKey !== undefined) this.lastSentByKey.delete(oldestKey);
            }
          } else {
            reason = 'transport_unavailable';
          }
        }
      }
    }

    this.events.push({
      ts,
      kind: safeKind,
      songId: safeSong,
      message: safeMsg,
      meta: safeMeta,
      sent,
      ...(reason ? { reason } : {}),
    });
    if (this.events.length > this.maxEventsInMemory) {
      this.events.splice(0, this.events.length - this.maxEventsInMemory);
    }

    return sent;
  }

  private dispatch(url: string): boolean {
    if (this.sendBeaconFn) {
      try {
        if (this.sendBeaconFn(url)) {
          return true;
        }
      } catch {
        // Silent fallback to fetch
      }
    }
    if (this.fetchFn) {
      try {
        const result = this.fetchFn(url, {
          method: 'POST',
          keepalive: true,
        });
        if (result && typeof (result as Promise<unknown>).catch === 'function') {
          void (result as Promise<unknown>).catch(() => {
            // Completely silent on offline/404/429/abort
          });
        }
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  private readProvider(key: 'audio' | 'solfege' | 'webgl'): Record<string, unknown> | null {
    const fn = this.providers.get(key);
    if (!fn) return null;
    try {
      return fn();
    } catch {
      return null;
    }
  }

  getSnapshot(): ClientDiagSnapshot {
    return {
      version: this.version,
      enabled: !this.isDisabledOrigin(),
      sentCount: this.sentCount,
      maxPerSession: this.maxPerSession,
      songId: this.songId,
      events: this.events.map((ev) => ({ ...ev })),
      audio: this.readProvider('audio'),
      solfege: this.readProvider('solfege'),
      webgl: this.readProvider('webgl'),
    };
  }
}

export const clientErrorLogger = new ClientErrorLogger();

let globalHandlersInstalled = false;

export function reportClientEvent(
  kind: ClientDiagKind | string,
  options?: ClientDiagReportOptions,
): boolean {
  return clientErrorLogger.report(kind, options);
}

export function setDiagSongId(songId: string): void {
  clientErrorLogger.setSongId(songId);
}

export function registerDiagSnapshotProvider(
  key: 'audio' | 'solfege' | 'webgl',
  provider: () => Record<string, unknown> | null,
): () => void {
  return clientErrorLogger.registerSnapshotProvider(key, provider);
}

export function installGlobalErrorHandlers(): () => void {
  if (typeof window === 'undefined') return () => {};

  const win = window as unknown as Record<string, unknown>;
  const diagFn = (): ClientDiagSnapshot => clientErrorLogger.getSnapshot();
  win.__PIANOVIS_DIAG__ = diagFn;

  if (globalHandlersInstalled) {
    return () => {};
  }
  globalHandlersInstalled = true;

  const onError = (event: ErrorEvent) => {
    const msg = event.message || (event.error instanceof Error ? event.error.message : 'Script error');
    const source = event.filename
      ? `${event.filename.split('/').pop() ?? event.filename}:${event.lineno ?? 0}:${event.colno ?? 0}`
      : '';
    reportClientEvent('js_error', {
      message: msg,
      meta: source ? { loc: source } : undefined,
    });
  };

  const onUnhandledRejection = (event: PromiseRejectionEvent) => {
    const reason = event.reason;
    const msg =
      reason instanceof Error
        ? reason.message || reason.name
        : typeof reason === 'string'
          ? reason
          : 'Unhandled promise rejection';
    reportClientEvent('unhandled_rejection', {
      message: msg,
    });
  };

  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onUnhandledRejection);

  return () => {
    globalHandlersInstalled = false;
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onUnhandledRejection);
    if (win.__PIANOVIS_DIAG__ === diagFn) {
      delete win.__PIANOVIS_DIAG__;
    }
  };
}
