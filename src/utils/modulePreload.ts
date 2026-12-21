import { reportClientEvent } from './clientErrorLogger';

export type VisualizerPageModule = typeof import('../components/VisualizerPage');

export const HAND_MODEL_URLS = [
  '/models/hands/left.glb',
  '/models/hands/right.glb',
] as const;

export const RELOAD_COOLDOWN_MS = 15_000;
export const RELOAD_STORAGE_PREFIX = 'pianovis.module_reload.v1:';
export const PLAYER_MODULE_RETRY_DELAY_MS = 450;
export const IDLE_PRELOAD_FALLBACK_DELAY_MS = 800;
export const IDLE_PRELOAD_TIMEOUT_MS = 2500;
export const SW_READY_WAIT_MS = 1200;

const DYNAMIC_IMPORT_ERROR_PATTERNS: readonly RegExp[] = [
  /importing a module script failed/i,
  /failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /failed to load module script/i,
  /unable to preload css/i,
  /loading (?:css )?chunk .* failed/i,
  /expected a javascript(?: or webassembly)? module script/i,
];

const NETWORK_ERROR_PATTERNS: readonly RegExp[] = [
  /failed to fetch/i,
  /networkerror/i,
  /load failed/i,
  /network request failed/i,
  /the internet connection appears to be offline/i,
  /err_internet_disconnected/i,
  /err_network_changed/i,
];

export interface ReloadGuardStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface SelfHealReloadOptions {
  pathname?: string;
  now?: number;
  cooldownMs?: number;
  storage?: ReloadGuardStorage | null;
  reload?: () => void;
  online?: boolean;
}

export interface LoadPlayerModuleOptions {
  signal?: AbortSignal;
  loader?: () => Promise<VisualizerPageModule>;
  retryDelayMs?: number;
  allowSelfHealReload?: boolean;
  selfHealOptions?: SelfHealReloadOptions;
  online?: boolean;
}

export interface IdlePreloadOptions {
  onLoad?: () => Promise<unknown>;
  fallbackDelayMs?: number;
  idleTimeoutMs?: number;
  saveData?: boolean;
  waitForServiceWorker?: boolean;
}

export class PlayerModuleReloadingError extends Error {
  constructor() {
    super('Reloading to fetch the latest player module');
    this.name = 'PlayerModuleReloadingError';
  }
}

export function isPlayerModuleReloadingError(error: unknown): boolean {
  return error instanceof PlayerModuleReloadingError || (
    error instanceof Error && error.name === 'PlayerModuleReloadingError'
  );
}

function extractErrorMessages(error: unknown): string[] {
  const messages: string[] = [];
  if (typeof error === 'string') {
    messages.push(error);
  } else if (error instanceof Error) {
    if (error.message) messages.push(error.message);
    if (error.name) messages.push(error.name);
    const cause = (error as { cause?: unknown }).cause;
    if (cause && cause !== error) {
      messages.push(...extractErrorMessages(cause));
    }
  } else if (error && typeof error === 'object') {
    const record = error as Record<string, unknown>;
    if (typeof record.message === 'string') messages.push(record.message);
    if (record.payload && record.payload !== error) {
      messages.push(...extractErrorMessages(record.payload));
    }
    if (record.detail && record.detail !== error) {
      messages.push(...extractErrorMessages(record.detail));
    }
    if (record.error && record.error !== error) {
      messages.push(...extractErrorMessages(record.error));
    }
  }
  return messages;
}

export function isDynamicImportError(error: unknown): boolean {
  const messages = extractErrorMessages(error);
  return messages.some((msg) => DYNAMIC_IMPORT_ERROR_PATTERNS.some((pattern) => pattern.test(msg)));
}

export function isNetworkLoadError(error: unknown): boolean {
  const messages = extractErrorMessages(error);
  return messages.some((msg) => NETWORK_ERROR_PATTERNS.some((pattern) => pattern.test(msg)));
}

export function detectUiLanguage(): 'zh' | 'en' {
  if (typeof document !== 'undefined') {
    const docLang = (document.documentElement.lang || '').toLowerCase();
    if (docLang.startsWith('en')) return 'en';
    if (docLang.startsWith('zh')) return 'zh';
  }
  if (typeof window !== 'undefined') {
    try {
      const stored = window.localStorage.getItem('pianovis.lang.v1');
      if (stored === 'en') return 'en';
    } catch {
      // Ignore storage errors
    }
  }
  return 'zh';
}

export function isBrowserOnline(): boolean {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

export function isSaveDataEnabled(nav?: { connection?: { saveData?: boolean } } | null): boolean {
  const target = nav !== undefined ? nav : (typeof navigator !== 'undefined' ? (navigator as Navigator & { connection?: { saveData?: boolean } }) : null);
  return target?.connection?.saveData === true;
}

export function formatPlayerLoadError(
  error: unknown,
  options?: { lang?: 'zh' | 'en'; offline?: boolean; songLabel?: string },
): string {
  const lang = options?.lang ?? detectUiLanguage();
  const offline = options?.offline ?? !isBrowserOnline();
  const dynamicErr = isDynamicImportError(error);
  const networkErr = isNetworkLoadError(error);

  if (offline) {
    return lang === 'en'
      ? 'You appear to be offline and this song or player is not cached yet. Reconnect and tap Retry.'
      : '当前处于离线状态，播放器或该曲目尚未缓存到本地，请联网后点击“重试”。';
  }

  if (dynamicErr) {
    return lang === 'en'
      ? 'Failed to load the piano player module (a new version may have just rolled out or the connection flickered). Tap Retry or refresh the page.'
      : '播放器模块加载失败（可能刚发布新版本或网络波动），请点击“重试”或刷新页面。';
  }

  if (networkErr) {
    return lang === 'en'
      ? 'Network error while loading the piano player or score. Please check your connection and tap Retry.'
      : '网络连接异常，播放器或乐谱加载失败，请检查网络后点击“重试”。';
  }

  const raw = extractErrorMessages(error)[0]?.trim() || '';
  if (raw && !/importing a module script|dynamically imported module|failed to fetch/i.test(raw)) {
    return raw;
  }

  if (options?.songLabel) {
    return lang === 'en'
      ? `Unable to load "${options.songLabel}". Please check your network and tap Retry.`
      : `乐谱或播放器加载失败（${options.songLabel}），请检查网络后点击“重试”。`;
  }

  return lang === 'en'
    ? 'Unable to load the piano player. Please check your connection and tap Retry.'
    : '播放器加载失败，请检查网络后点击“重试”。';
}

function normalizePathname(pathname?: string): string {
  const raw = pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/');
  if (!raw) return '/';
  return raw.length > 1 && raw.endsWith('/') ? raw.slice(0, -1) : raw;
}

export function getReloadGuardKey(pathname?: string): string {
  return `${RELOAD_STORAGE_PREFIX}${normalizePathname(pathname)}`;
}

function getDefaultSessionStorage(): ReloadGuardStorage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function trySelfHealReload(options: SelfHealReloadOptions = {}): boolean {
  const online = options.online ?? isBrowserOnline();
  if (!online) return false;

  const storage = options.storage !== undefined ? options.storage : getDefaultSessionStorage();
  if (!storage) return false;

  const now = options.now ?? Date.now();
  const cooldownMs = options.cooldownMs ?? RELOAD_COOLDOWN_MS;
  const key = getReloadGuardKey(options.pathname);

  try {
    const rawPrev = storage.getItem(key);
    if (rawPrev !== null) {
      const prevTs = Number(rawPrev);
      if (Number.isFinite(prevTs) && now - prevTs >= 0 && now - prevTs < cooldownMs) {
        return false;
      }
    }
    storage.setItem(key, String(now));
  } catch {
    // Do not trigger reload if cooldown state cannot be persisted (prevents loops)
    return false;
  }

  const reloadFn = options.reload ?? (typeof window !== 'undefined' ? () => window.location.reload() : undefined);
  if (!reloadFn) return false;

  reloadFn();
  return true;
}

let cachedPlayerModule: VisualizerPageModule | null = null;
let inFlightPlayerPromise: Promise<VisualizerPageModule> | null = null;
let handModelsWarmed = false;
let silentPreloadingCount = 0;
let activeManagedLoads = 0;
let preloadErrorHandlerInstalled = false;
let swRegistrationRequested = false;

const defaultPlayerLoader = (): Promise<VisualizerPageModule> =>
  import('../components/VisualizerPage');

export function getCachedPlayerModule(): VisualizerPageModule | null {
  return cachedPlayerModule;
}

export function resetPlayerModuleCacheForTest(): void {
  cachedPlayerModule = null;
  inFlightPlayerPromise = null;
  handModelsWarmed = false;
  silentPreloadingCount = 0;
  activeManagedLoads = 0;
}

function delayAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const onAbort = () => {
      clearTimeout(timerId);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    const timerId = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function isAbortError(error: unknown): boolean {
  return (
    (typeof DOMException !== 'undefined' && error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  );
}

export async function preloadHandModels(
  fetchFn: typeof fetch | undefined = typeof fetch === 'function' ? fetch : undefined,
): Promise<boolean> {
  if (handModelsWarmed) return true;
  if (!fetchFn) return false;

  const results = await Promise.allSettled(
    HAND_MODEL_URLS.map(async (url) => {
      const response = await fetchFn(url, { credentials: 'same-origin' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} for ${url}`);
      }
      const ct = (response.headers.get('content-type') || '').toLowerCase();
      if (ct.includes('text/html')) {
        throw new Error(`Unexpected HTML response for ${url}`);
      }
      await response.arrayBuffer();
    }),
  );

  const allOk = results.every((r) => r.status === 'fulfilled');
  if (allOk) {
    handModelsWarmed = true;
  }
  return allOk;
}

export async function preloadPlayerAssets(options?: {
  loader?: () => Promise<VisualizerPageModule>;
  fetchFn?: typeof fetch;
}): Promise<boolean> {
  const loader = options?.loader ?? defaultPlayerLoader;
  silentPreloadingCount += 1;
  try {
    const moduleTask = cachedPlayerModule
      ? Promise.resolve(cachedPlayerModule)
      : (inFlightPlayerPromise ??= loader()
          .then((mod) => {
            cachedPlayerModule = mod;
            return mod;
          })
          .finally(() => {
            inFlightPlayerPromise = null;
          }));

    const [modResult, handResult] = await Promise.allSettled([
      moduleTask,
      preloadHandModels(options?.fetchFn),
    ]);
    return modResult.status === 'fulfilled' && handResult.status === 'fulfilled' && handResult.value;
  } catch {
    return false;
  } finally {
    silentPreloadingCount = Math.max(0, silentPreloadingCount - 1);
  }
}

export async function loadPlayerModule(
  options: LoadPlayerModuleOptions = {},
): Promise<VisualizerPageModule> {
  if (cachedPlayerModule) {
    return cachedPlayerModule;
  }

  const loader = options.loader ?? defaultPlayerLoader;
  const retryDelayMs = options.retryDelayMs ?? PLAYER_MODULE_RETRY_DELAY_MS;
  const allowSelfHealReload = options.allowSelfHealReload !== false;
  const online = options.online ?? isBrowserOnline();

  activeManagedLoads += 1;
  try {
    const runOnce = async (reuseInFlight: boolean): Promise<VisualizerPageModule> => {
      if (cachedPlayerModule) return cachedPlayerModule;
      if (reuseInFlight && inFlightPlayerPromise) {
        return inFlightPlayerPromise;
      }
      const promise = loader()
        .then((mod) => {
          cachedPlayerModule = mod;
          return mod;
        })
        .finally(() => {
          if (inFlightPlayerPromise === promise) {
            inFlightPlayerPromise = null;
          }
        });
      inFlightPlayerPromise = promise;
      return promise;
    };

    try {
      return await runOnce(true);
    } catch (firstErr) {
      if (options.signal?.aborted || isAbortError(firstErr)) {
        throw firstErr;
      }

      const retryable = isDynamicImportError(firstErr) || isNetworkLoadError(firstErr);
      let finalErr: unknown = firstErr;

      if (retryable && online) {
        try {
          await delayAbortable(retryDelayMs, options.signal);
          return await runOnce(false);
        } catch (secondErr) {
          if (options.signal?.aborted || isAbortError(secondErr)) {
            throw secondErr;
          }
          finalErr = secondErr;
        }
      }

      if (allowSelfHealReload && isDynamicImportError(finalErr) && online) {
        const reloaded = trySelfHealReload({
          ...options.selfHealOptions,
          online,
        });
        if (reloaded) {
          reportClientEvent('module_preload_reload', {
            message: extractErrorMessages(finalErr)[0] || 'dynamic_import_reload',
            meta: {
              path: normalizePathname(options.selfHealOptions?.pathname),
            },
          });
          throw new PlayerModuleReloadingError();
        }
      }

      throw finalErr;
    }
  } finally {
    activeManagedLoads = Math.max(0, activeManagedLoads - 1);
  }
}

async function waitBrieflyForServiceWorkerReady(maxWaitMs: number): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  if (navigator.serviceWorker.controller) return;
  try {
    await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<void>((resolve) => {
        setTimeout(resolve, maxWaitMs);
      }),
    ]);
  } catch {
    // Ignore SW readiness errors
  }
}

export function scheduleIdlePlayerPreload(options: IdlePreloadOptions = {}): () => void {
  if (typeof window === 'undefined') return () => {};
  if (cachedPlayerModule && handModelsWarmed) return () => {};

  const saveData = options.saveData ?? isSaveDataEnabled();
  if (saveData) return () => {};

  let cancelled = false;
  let idleId: number | null = null;
  let timerId: number | null = null;
  let loadListener: (() => void) | null = null;

  const fallbackDelayMs = options.fallbackDelayMs ?? IDLE_PRELOAD_FALLBACK_DELAY_MS;
  const idleTimeoutMs = options.idleTimeoutMs ?? IDLE_PRELOAD_TIMEOUT_MS;
  const runPreload = options.onLoad ?? (() => preloadPlayerAssets());
  const shouldWaitForSw =
    options.waitForServiceWorker ??
    (typeof import.meta !== 'undefined' && Boolean((import.meta as { env?: { PROD?: boolean } }).env?.PROD));

  const trigger = () => {
    if (cancelled) return;
    const execute = async () => {
      if (cancelled) return;
      if (shouldWaitForSw) {
        await waitBrieflyForServiceWorkerReady(SW_READY_WAIT_MS);
      }
      if (cancelled) return;
      await runPreload();
    };
    void execute();
  };

  const scheduleWhenIdle = () => {
    if (cancelled) return;
    const winWithIdle = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof winWithIdle.requestIdleCallback === 'function') {
      idleId = winWithIdle.requestIdleCallback(
        () => {
          idleId = null;
          trigger();
        },
        { timeout: idleTimeoutMs },
      );
    } else {
      timerId = window.setTimeout(() => {
        timerId = null;
        trigger();
      }, fallbackDelayMs);
    }
  };

  if (typeof document !== 'undefined' && document.readyState !== 'complete') {
    loadListener = () => {
      loadListener = null;
      scheduleWhenIdle();
    };
    window.addEventListener('load', loadListener, { once: true });
  } else {
    scheduleWhenIdle();
  }

  return () => {
    cancelled = true;
    if (loadListener) {
      window.removeEventListener('load', loadListener);
      loadListener = null;
    }
    if (idleId !== null) {
      const winWithIdle = window as Window & { cancelIdleCallback?: (id: number) => void };
      winWithIdle.cancelIdleCallback?.(idleId);
      idleId = null;
    }
    if (timerId !== null) {
      window.clearTimeout(timerId);
      timerId = null;
    }
  };
}

export function installModulePreloadErrorHandler(
  options?: { selfHealOptions?: SelfHealReloadOptions },
): () => void {
  if (typeof window === 'undefined') return () => {};
  if (preloadErrorHandlerInstalled) return () => {};
  preloadErrorHandlerInstalled = true;

  const onPreloadError = (event: Event) => {
    // Silent background preload failures should never reload the user's current page.
    if (silentPreloadingCount > 0 && activeManagedLoads === 0) {
      event.preventDefault();
      return;
    }
    // Managed loadPlayerModule calls handle retry + self-heal reload directly.
    if (activeManagedLoads > 0) {
      return;
    }
    event.preventDefault();
    const reloaded = trySelfHealReload(options?.selfHealOptions);
    reportClientEvent('vite_preload_error', {
      message: extractErrorMessages(event)[0] || 'vite:preloadError',
      meta: { reloaded },
    });
  };

  window.addEventListener('vite:preloadError', onPreloadError);

  return () => {
    preloadErrorHandlerInstalled = false;
    window.removeEventListener('vite:preloadError', onPreloadError);
  };
}

export function registerServiceWorker(options?: { prod?: boolean }): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  const isProd =
    options?.prod ??
    (typeof import.meta !== 'undefined' && Boolean((import.meta as { env?: { PROD?: boolean } }).env?.PROD));
  if (!isProd) return;
  if (!('serviceWorker' in navigator)) return;
  if (swRegistrationRequested) return;
  swRegistrationRequested = true;

  const doRegister = () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .catch(() => {
        // Silent failure in restricted browsing contexts
      });
  };

  if (document.readyState === 'complete') {
    doRegister();
  } else {
    window.addEventListener('load', doRegister, { once: true });
  }
}
