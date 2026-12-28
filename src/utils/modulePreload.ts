import { reportClientEvent } from './clientErrorLogger';
import {
  isChineseLanguage,
  readStoredAppLanguage,
  resolveAppLanguage,
  type AppLanguage,
  type LanguageLike,
} from '../i18n/config';
import { loadViolinCatalogModule } from '../data/violin/violinCatalogLoader';
import { loadGuitarCatalogModule } from '../data/guitar/guitarCatalogLoader';
import { loadDrumCatalogModule } from '../data/drums/drumCatalogLoader';
import {
  areViolinModelsCached,
  clearViolinRuntimeCachesForTest,
  invalidateViolinScoreCache,
  MODEL_CACHE_NAME,
  preloadViolinModels,
} from './violinModelCache';
import {
  areGuitarModelsCached,
  clearGuitarRuntimeCachesForTest,
  invalidateGuitarScoreCache,
  preloadGuitarModels,
} from './guitarModelCache';
import {
  invalidateDrumScoreCache,
  preloadDrumModels,
} from './drumModelCache';
import { getExpectedModelsHash } from './assetCacheMeta';

export { MODEL_CACHE_NAME };

export type VisualizerPageModule = typeof import('../components/VisualizerPage');
export type ViolinVisualizerPageModule = typeof import('../components/ViolinVisualizerPage');
export type GuitarVisualizerPageModule = typeof import('../components/GuitarVisualizerPage');
export type DrumVisualizerPageModule = typeof import('../components/DrumVisualizerPage');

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
export const SW_UPDATE_THROTTLE_MS = 60_000;
export const MANIFEST_SYNC_THROTTLE_MS = 15_000;

export const SCORE_CACHE_NAME = 'pianovis-scores-v1';
export const AUDIO_CACHE_NAME = 'pianovis-audio-v1';
export const SCORE_LRU_META_URL = '/__pianovis_score_lru_meta__';
export const SCORES_MANIFEST_URL = '/scores-manifest.json';
export const PAGE_SCORE_PREFETCH_CONCURRENCY = 4;
export const AUDIO_PREFETCH_CONCURRENCY = 4;
export const MAX_SCORE_CACHE_ENTRIES = 300;
export const MAX_SCORE_CACHE_BYTES = 45_000_000;

export const SALAMANDER_AUDIO_URLS = [
  '/audio/salamander/C4.mp3',
  '/audio/salamander/Fs4.mp3',
  '/audio/salamander/Ds4.mp3',
  '/audio/salamander/A4.mp3',
  '/audio/salamander/C5.mp3',
  '/audio/salamander/Fs5.mp3',
  '/audio/salamander/Ds5.mp3',
  '/audio/salamander/A5.mp3',
  '/audio/salamander/C3.mp3',
  '/audio/salamander/Fs3.mp3',
  '/audio/salamander/Ds3.mp3',
  '/audio/salamander/A3.mp3',
  '/audio/salamander/C6.mp3',
  '/audio/salamander/C2.mp3',
  '/audio/salamander/Fs2.mp3',
  '/audio/salamander/Ds2.mp3',
  '/audio/salamander/A2.mp3',
  '/audio/salamander/Ds6.mp3',
  '/audio/salamander/Fs6.mp3',
  '/audio/salamander/A6.mp3',
  '/audio/salamander/C7.mp3',
  '/audio/salamander/A1.mp3',
  '/audio/salamander/Fs1.mp3',
  '/audio/salamander/Ds1.mp3',
  '/audio/salamander/C1.mp3',
  '/audio/salamander/A0.mp3',
  '/audio/salamander/Ds7.mp3',
  '/audio/salamander/Fs7.mp3',
  '/audio/salamander/A7.mp3',
  '/audio/salamander/C8.mp3',
] as const;

export const VIOLIN_AUDIO_URLS = [
  '/audio/violin/A4.mp3',
  '/audio/violin/E5.mp3',
  '/audio/violin/C5.mp3',
  '/audio/violin/G4.mp3',
  '/audio/violin/E4.mp3',
  '/audio/violin/C4.mp3',
  '/audio/violin/A3.mp3',
  '/audio/violin/G3.mp3',
  '/audio/violin/G5.mp3',
  '/audio/violin/A5.mp3',
  '/audio/violin/C6.mp3',
  '/audio/violin/E6.mp3',
  '/audio/violin/G6.mp3',
  '/audio/violin/A6.mp3',
  '/audio/violin/C7.mp3',
] as const;

export const GUITAR_AUDIO_URLS = [
  '/audio/guitar/E4.mp3',
  '/audio/guitar/B3.mp3',
  '/audio/guitar/G3.mp3',
  '/audio/guitar/D3.mp3',
  '/audio/guitar/A2.mp3',
  '/audio/guitar/E2.mp3',
  '/audio/guitar/A3.mp3',
  '/audio/guitar/Fs4.mp3',
  '/audio/guitar/A4.mp3',
  '/audio/guitar/B4.mp3',
  '/audio/guitar/Cs4.mp3',
  '/audio/guitar/E3.mp3',
  '/audio/guitar/B2.mp3',
  '/audio/guitar/Fs2.mp3',
  '/audio/guitar/Cs5.mp3',
  '/audio/guitar/E5.mp3',
  '/audio/guitar/G5.mp3',
  '/audio/guitar/As5.mp3',
] as const;

export const DRUM_AUDIO_URLS = [
  '/audio/drums/kick.mp3',
  '/audio/drums/snare.mp3',
  '/audio/drums/hihat-closed.mp3',
  '/audio/drums/hihat-open.mp3',
  '/audio/drums/hihat-pedal.mp3',
  '/audio/drums/snare-mp.mp3',
  '/audio/drums/snare-ghost.mp3',
  '/audio/drums/kick-soft.mp3',
  '/audio/drums/hihat-closed-soft.mp3',
  '/audio/drums/ride.mp3',
  '/audio/drums/crash-left.mp3',
  '/audio/drums/tom-high.mp3',
  '/audio/drums/tom-mid.mp3',
  '/audio/drums/tom-floor.mp3',
  '/audio/drums/crash-right.mp3',
  '/audio/drums/ride-bell.mp3',
  '/audio/drums/rimshot.mp3',
  '/audio/drums/hihat-open-soft.mp3',
  '/audio/drums/ride-soft.mp3',
  '/audio/drums/crash-left-soft.mp3',
] as const;

export interface ScoresManifest {
  version?: string;
  previewsHash?: string;
  violinPreviewsHash?: string;
  guitarPreviewsHash?: string;
  drumPreviewsHash?: string;
  audioHash?: string;
  modelsHash?: string;
  scores: Record<string, string>;
  violinScores?: Record<string, string>;
  guitarScores?: Record<string, string>;
  drumScores?: Record<string, string>;
}

export interface ScoreLruEntry {
  url: string;
  bytes: number;
  ts: number;
  hash?: string;
}

export interface PrefetchPageScoresSummary {
  total: number;
  skipped: number;
  fetched: number;
  failed: number;
  aborted: boolean;
}

export interface PrefetchPageScoresOptions {
  concurrency?: number;
  saveData?: boolean;
  idleTimeoutMs?: number;
  fallbackDelayMs?: number;
  scheduleIdle?: boolean;
  waitForServiceWorker?: boolean;
  forceManifestRefresh?: boolean;
  fetchFn?: typeof fetch;
  cachesApi?: CacheStorage | null;
  manifest?: ScoresManifest | null;
  signal?: AbortSignal;
  onComplete?: (summary: PrefetchPageScoresSummary) => void;
}

export interface FetchScoreJsonOptions {
  signal?: AbortSignal;
  fetchFn?: typeof fetch;
  cachesApi?: CacheStorage | null;
  manifest?: ScoresManifest | null;
}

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

export interface LoadViolinPlayerModuleOptions {
  signal?: AbortSignal;
  loader?: () => Promise<ViolinVisualizerPageModule>;
  retryDelayMs?: number;
  allowSelfHealReload?: boolean;
  selfHealOptions?: SelfHealReloadOptions;
  online?: boolean;
}

export interface LoadGuitarPlayerModuleOptions {
  signal?: AbortSignal;
  loader?: () => Promise<GuitarVisualizerPageModule>;
  retryDelayMs?: number;
  allowSelfHealReload?: boolean;
  selfHealOptions?: SelfHealReloadOptions;
  online?: boolean;
}

export interface LoadDrumPlayerModuleOptions {
  signal?: AbortSignal;
  loader?: () => Promise<DrumVisualizerPageModule>;
  retryDelayMs?: number;
  allowSelfHealReload?: boolean;
  selfHealOptions?: SelfHealReloadOptions;
  online?: boolean;
}

export interface PreloadViolinAssetsOptions {
  loader?: () => Promise<ViolinVisualizerPageModule>;
  preloadModels?: () => Promise<unknown>;
  preloadCatalog?: () => Promise<unknown>;
  fetchFn?: typeof fetch;
  preloadAudio?: boolean;
  saveData?: boolean;
}

export interface PreloadGuitarAssetsOptions {
  loader?: () => Promise<GuitarVisualizerPageModule>;
  preloadModels?: () => Promise<unknown>;
  preloadCatalog?: () => Promise<unknown>;
  fetchFn?: typeof fetch;
  preloadAudio?: boolean;
  saveData?: boolean;
}

export interface PreloadDrumAssetsOptions {
  loader?: () => Promise<DrumVisualizerPageModule>;
  preloadModels?: () => Promise<unknown>;
  preloadCatalog?: () => Promise<unknown>;
  fetchFn?: typeof fetch;
  preloadAudio?: boolean;
  saveData?: boolean;
}

export interface IdlePreloadOptions {
  onLoad?: () => Promise<unknown>;
  fallbackDelayMs?: number;
  idleTimeoutMs?: number;
  saveData?: boolean;
  waitForServiceWorker?: boolean;
  pathname?: string;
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

export function detectUiLanguage(): AppLanguage {
  if (typeof document !== 'undefined') {
    const docLang = (document.documentElement.lang || '').trim();
    if (docLang) {
      const normalizedDoc = resolveAppLanguage(docLang, 'zh-Hans');
      if (docLang.toLowerCase().startsWith('zh') || normalizedDoc !== 'zh-Hans') {
        return normalizedDoc;
      }
    }
  }
  return readStoredAppLanguage();
}

export function isBrowserOnline(): boolean {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

export function isSaveDataEnabled(nav?: { connection?: { saveData?: boolean } } | null): boolean {
  const target = nav !== undefined ? nav : (typeof navigator !== 'undefined' ? (navigator as Navigator & { connection?: { saveData?: boolean } }) : null);
  return target?.connection?.saveData === true;
}

const LOAD_ERROR_TEMPLATES: Readonly<
  Record<
    AppLanguage,
    {
      offline: string;
      dynamicErr: string;
      networkErr: string;
      songGeneric: (label: string) => string;
      generic: string;
    }
  >
> = {
  'zh-Hans': {
    offline: '当前处于离线状态，播放器或该曲目尚未缓存到本地，请联网后点击“重试”。',
    dynamicErr: '播放器模块加载失败（可能刚发布新版本或网络波动），请点击“重试”或刷新页面。',
    networkErr: '网络连接异常，播放器或乐谱加载失败，请检查网络后点击“重试”。',
    songGeneric: (label) => `乐谱或播放器加载失败（${label}），请检查网络后点击“重试”。`,
    generic: '播放器加载失败，请检查网络后点击“重试”。',
  },
  'zh-Hant': {
    offline: '目前處於離線狀態，播放器或該曲目尚未快取至本機，請連線後點擊「重試」。',
    dynamicErr: '播放器模組載入失敗（可能剛發佈新版本或網路波動），請點擊「重試」或重新整理頁面。',
    networkErr: '網路連線異常，播放器或樂譜載入失敗，請檢查網路後點擊「重試」。',
    songGeneric: (label) => `樂譜或播放器載入失敗（${label}），請檢查網路後點擊「重試」。`,
    generic: '播放器載入失敗，請檢查網路後點擊「重試」。',
  },
  en: {
    offline: 'You appear to be offline and this song or player is not cached yet. Reconnect and tap Retry.',
    dynamicErr: 'Failed to load the piano player module (a new version may have just rolled out or the connection flickered). Tap Retry or refresh the page.',
    networkErr: 'Network error while loading the piano player or score. Please check your connection and tap Retry.',
    songGeneric: (label) => `Unable to load "${label}". Please check your network and tap Retry.`,
    generic: 'Unable to load the piano player. Please check your connection and tap Retry.',
  },
  ja: {
    offline: 'オフラインのため、プレーヤーまたはこの楽曲がまだキャッシュされていません。接続して再試行してください。',
    dynamicErr: 'プレーヤーモジュールの読み込みに失敗しました（更新直後または通信不安定の可能性があります）。再試行または再読み込みしてください。',
    networkErr: 'ネットワークエラーによりプレーヤーまたは楽譜を読み込めませんでした。接続を確認して再試行してください。',
    songGeneric: (label) => `「${label}」を読み込めませんでした。接続を確認して再試行してください。`,
    generic: 'プレーヤーを読み込めませんでした。接続を確認して再試行してください。',
  },
  ko: {
    offline: '오프라인 상태이며 이 곡이나 플레이어가 아직 캐시되지 않았습니다. 네트워크 연결 후 다시 시도해 주세요.',
    dynamicErr: '플레이어 모듈을 불러오지 못했습니다(새 버전 배포 또는 네트워크 변동). 다시 시도하거나 페이지를 새로 고쳐 주세요.',
    networkErr: '네트워크 오류로 플레이어 또는 악보를 불러오지 못했습니다. 연결을 확인하고 다시 시도해 주세요.',
    songGeneric: (label) => `"${label}"을(를) 불러오지 못했습니다. 연결을 확인하고 다시 시도해 주세요.`,
    generic: '플레이어를 불러오지 못했습니다. 연결을 확인하고 다시 시도해 주세요.',
  },
  fr: {
    offline: 'Vous semblez hors ligne et ce morceau ou le lecteur n’est pas encore en cache. Reconnectez-vous puis réessayez.',
    dynamicErr: 'Échec du chargement du module de lecture (mise à jour récente ou instabilité réseau). Réessayez ou actualisez la page.',
    networkErr: 'Erreur réseau lors du chargement du lecteur ou de la partition. Vérifiez votre connexion puis réessayez.',
    songGeneric: (label) => `Impossible de charger « ${label} ». Vérifiez votre connexion puis réessayez.`,
    generic: 'Impossible de charger le lecteur. Vérifiez votre connexion puis réessayez.',
  },
  de: {
    offline: 'Sie sind offenbar offline und dieses Stück oder der Player ist noch nicht zwischengespeichert. Verbinden Sie sich und versuchen Sie es erneut.',
    dynamicErr: 'Das Player-Modul konnte nicht geladen werden (möglicherweise nach einem Update oder wegen Netzwerkproblemen). Bitte erneut versuchen oder neu laden.',
    networkErr: 'Netzwerkfehler beim Laden von Player oder Noten. Bitte prüfen Sie Ihre Verbindung und versuchen Sie es erneut.',
    songGeneric: (label) => `„${label}“ konnte nicht geladen werden. Bitte prüfen Sie Ihre Verbindung und versuchen Sie es erneut.`,
    generic: 'Der Player konnte nicht geladen werden. Bitte prüfen Sie Ihre Verbindung und versuchen Sie es erneut.',
  },
  es: {
    offline: 'Parece que no tienes conexión y esta pieza o el reproductor aún no está en caché. Conéctate y pulsa Reintentar.',
    dynamicErr: 'Error al cargar el módulo del reproductor (puede haber una actualización reciente o un fallo de red). Pulsa Reintentar o recarga la página.',
    networkErr: 'Error de red al cargar el reproductor o la partitura. Comprueba tu conexión y pulsa Reintentar.',
    songGeneric: (label) => `No se pudo cargar «${label}». Comprueba tu conexión y pulsa Reintentar.`,
    generic: 'No se pudo cargar el reproductor. Comprueba tu conexión y pulsa Reintentar.',
  },
};

export function formatPlayerLoadError(
  error: unknown,
  options?: { lang?: LanguageLike; offline?: boolean; songLabel?: string },
): string {
  const lang = options?.lang ? resolveAppLanguage(options.lang) : detectUiLanguage();
  const offline = options?.offline ?? !isBrowserOnline();
  const dynamicErr = isDynamicImportError(error);
  const networkErr = isNetworkLoadError(error);
  const tpl = LOAD_ERROR_TEMPLATES[lang];

  if (offline) return tpl.offline;
  if (dynamicErr) return tpl.dynamicErr;
  if (networkErr) return tpl.networkErr;

  const raw = extractErrorMessages(error)[0]?.trim() || '';
  if (raw && !/importing a module script|dynamically imported module|failed to fetch/i.test(raw)) {
    return raw;
  }

  if (options?.songLabel) {
    const safeLabel =
      !isChineseLanguage(lang) && /[\u4e00-\u9fff]/.test(options.songLabel)
        ? 'this piece'
        : options.songLabel;
    return tpl.songGeneric(safeLabel);
  }

  return tpl.generic;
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

interface SharedScoreResponseData {
  ok: boolean;
  status: number;
  statusText: string;
  contentType: string;
  body: ArrayBuffer;
}

let cachedPlayerModule: VisualizerPageModule | null = null;
let inFlightPlayerPromise: Promise<VisualizerPageModule> | null = null;
let cachedViolinPlayerModule: ViolinVisualizerPageModule | null = null;
let inFlightViolinPlayerPromise: Promise<ViolinVisualizerPageModule> | null = null;
let cachedGuitarPlayerModule: GuitarVisualizerPageModule | null = null;
let inFlightGuitarPlayerPromise: Promise<GuitarVisualizerPageModule> | null = null;
let cachedDrumPlayerModule: DrumVisualizerPageModule | null = null;
let inFlightDrumPlayerPromise: Promise<DrumVisualizerPageModule> | null = null;
let handModelsWarmed = false;
let drumModelsWarmed = false;
let violinAudioWarmed = false;
let guitarAudioWarmed = false;
let drumAudioWarmed = false;
let silentPreloadingCount = 0;
let activeManagedLoads = 0;
let preloadErrorHandlerInstalled = false;
let swRegistrationRequested = false;
let swMessageHandlerInstalled = false;
let lastSwUpdateCheckAt = 0;
let lastManifestSyncAt = 0;
let hasRunInitialSwSync = false;
let cachedScoresManifest: ScoresManifest | null = null;
let cachedScoresManifestAt = 0;
let lastTrackedPageScoreUrls: string[] = [];
let activePagePrefetchController: AbortController | null = null;
const inFlightScoreFetches = new Map<string, Promise<SharedScoreResponseData>>();
const scoresInvalidatedListeners = new Set<(urls: string[]) => void>();

const defaultPlayerLoader = (): Promise<VisualizerPageModule> =>
  import('../components/VisualizerPage');

const defaultViolinPlayerLoader = (): Promise<ViolinVisualizerPageModule> =>
  import('../components/ViolinVisualizerPage');

const defaultViolinCatalogLoader = (): Promise<unknown> =>
  loadViolinCatalogModule();

const defaultGuitarPlayerLoader = (): Promise<GuitarVisualizerPageModule> =>
  import('../components/GuitarVisualizerPage');

const defaultGuitarCatalogLoader = (): Promise<unknown> =>
  loadGuitarCatalogModule();

const defaultDrumPlayerLoader = (): Promise<DrumVisualizerPageModule> =>
  import('../components/DrumVisualizerPage');

const defaultDrumCatalogLoader = (): Promise<unknown> =>
  loadDrumCatalogModule();

export function getCachedPlayerModule(): VisualizerPageModule | null {
  return cachedPlayerModule;
}

export function getCachedViolinPlayerModule(): ViolinVisualizerPageModule | null {
  return cachedViolinPlayerModule;
}

export function getCachedGuitarPlayerModule(): GuitarVisualizerPageModule | null {
  return cachedGuitarPlayerModule;
}

export function getCachedDrumPlayerModule(): DrumVisualizerPageModule | null {
  return cachedDrumPlayerModule;
}

export function resetPlayerModuleCacheForTest(): void {
  cachedPlayerModule = null;
  inFlightPlayerPromise = null;
  cachedViolinPlayerModule = null;
  inFlightViolinPlayerPromise = null;
  cachedGuitarPlayerModule = null;
  inFlightGuitarPlayerPromise = null;
  cachedDrumPlayerModule = null;
  inFlightDrumPlayerPromise = null;
  clearViolinRuntimeCachesForTest();
  clearGuitarRuntimeCachesForTest();
  handModelsWarmed = false;
  drumModelsWarmed = false;
  violinAudioWarmed = false;
  guitarAudioWarmed = false;
  drumAudioWarmed = false;
  silentPreloadingCount = 0;
  activeManagedLoads = 0;
  hasRunInitialSwSync = false;
  cachedScoresManifest = null;
  cachedScoresManifestAt = 0;
  lastManifestSyncAt = 0;
  inFlightScoreFetches.clear();
  if (activePagePrefetchController) {
    activePagePrefetchController.abort();
    activePagePrefetchController = null;
  }
  lastTrackedPageScoreUrls = [];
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
      const response = await fetchFn(url, { cache: 'no-cache', credentials: 'same-origin' });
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

export async function prefetchSalamanderAudio(options?: {
  concurrency?: number;
  saveData?: boolean;
  fetchFn?: typeof fetch;
  cachesApi?: CacheStorage | null;
  signal?: AbortSignal;
}): Promise<{ total: number; skipped: number; fetched: number; failed: number }> {
  const saveData = options?.saveData ?? isSaveDataEnabled();
  if (saveData) {
    return { total: SALAMANDER_AUDIO_URLS.length, skipped: SALAMANDER_AUDIO_URLS.length, fetched: 0, failed: 0 };
  }

  const fetchFn = options?.fetchFn ?? (typeof fetch === 'function' ? fetch : undefined);
  if (!fetchFn) {
    return { total: SALAMANDER_AUDIO_URLS.length, skipped: 0, fetched: 0, failed: 0 };
  }

  const cachesApi =
    options?.cachesApi !== undefined
      ? options.cachesApi
      : typeof caches !== 'undefined'
        ? caches
        : null;
  const cache = cachesApi ? await cachesApi.open(AUDIO_CACHE_NAME).catch(() => null) : null;

  const missingUrls: string[] = [];
  let skipped = 0;
  for (const url of SALAMANDER_AUDIO_URLS) {
    if (options?.signal?.aborted) break;
    if (cache) {
      const existing = await cache.match(url);
      if (existing) {
        skipped += 1;
        continue;
      }
    }
    missingUrls.push(url);
  }

  if (missingUrls.length === 0 || options?.signal?.aborted) {
    return { total: SALAMANDER_AUDIO_URLS.length, skipped, fetched: 0, failed: 0 };
  }

  const hasSwController =
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    Boolean(navigator.serviceWorker.controller);

  const concurrency = Math.max(1, options?.concurrency ?? AUDIO_PREFETCH_CONCURRENCY);
  let nextIndex = 0;
  let fetched = 0;
  let failed = 0;

  const worker = async (): Promise<void> => {
    while (nextIndex < missingUrls.length) {
      if (options?.signal?.aborted) return;
      const idx = nextIndex;
      nextIndex += 1;
      const url = missingUrls[idx];
      try {
        const res = await fetchFn(url, {
          cache: 'no-cache',
          credentials: 'same-origin',
          ...(options?.signal ? { signal: options.signal } : {}),
        });
        if (!res.ok) {
          failed += 1;
          continue;
        }
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (ct.includes('text/html') || (!ct.includes('audio/') && !ct.includes('octet-stream'))) {
          failed += 1;
          continue;
        }
        if (!hasSwController && cache) {
          await cache.put(url, res.clone());
        }
        await res.arrayBuffer();
        fetched += 1;
      } catch (err) {
        if (options?.signal?.aborted || isAbortError(err)) return;
        failed += 1;
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concurrency, missingUrls.length) }, () => worker()),
  );

  return { total: SALAMANDER_AUDIO_URLS.length, skipped, fetched, failed };
}

export async function prefetchViolinAudio(options?: {
  concurrency?: number;
  saveData?: boolean;
  fetchFn?: typeof fetch;
  cachesApi?: CacheStorage | null;
  signal?: AbortSignal;
}): Promise<{ total: number; skipped: number; fetched: number; failed: number }> {
  const saveData = options?.saveData ?? isSaveDataEnabled();
  if (saveData) {
    return {
      total: VIOLIN_AUDIO_URLS.length,
      skipped: VIOLIN_AUDIO_URLS.length,
      fetched: 0,
      failed: 0,
    };
  }

  const fetchFn = options?.fetchFn ?? (typeof fetch === 'function' ? fetch : undefined);
  if (!fetchFn) {
    return { total: VIOLIN_AUDIO_URLS.length, skipped: 0, fetched: 0, failed: 0 };
  }

  const cachesApi =
    options?.cachesApi !== undefined
      ? options.cachesApi
      : typeof caches !== 'undefined'
        ? caches
        : null;
  const cache = cachesApi ? await cachesApi.open(AUDIO_CACHE_NAME).catch(() => null) : null;

  const missingUrls: string[] = [];
  let skipped = 0;
  for (const url of VIOLIN_AUDIO_URLS) {
    if (options?.signal?.aborted) break;
    if (cache) {
      const existing = await cache.match(url);
      if (existing) {
        skipped += 1;
        continue;
      }
    }
    missingUrls.push(url);
  }

  if (missingUrls.length === 0 || options?.signal?.aborted) {
    if (skipped === VIOLIN_AUDIO_URLS.length && !options?.signal?.aborted) {
      violinAudioWarmed = true;
    }
    return { total: VIOLIN_AUDIO_URLS.length, skipped, fetched: 0, failed: 0 };
  }

  const hasSwController =
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    Boolean(navigator.serviceWorker.controller);

  const concurrency = Math.max(1, options?.concurrency ?? AUDIO_PREFETCH_CONCURRENCY);
  let nextIndex = 0;
  let fetched = 0;
  let failed = 0;

  const worker = async (): Promise<void> => {
    while (nextIndex < missingUrls.length) {
      if (options?.signal?.aborted) return;
      const idx = nextIndex;
      nextIndex += 1;
      const url = missingUrls[idx];
      try {
        const res = await fetchFn(url, {
          cache: 'no-cache',
          credentials: 'same-origin',
          ...(options?.signal ? { signal: options.signal } : {}),
        });
        if (!res.ok) {
          failed += 1;
          continue;
        }
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (ct.includes('text/html') || (!ct.includes('audio/') && !ct.includes('octet-stream'))) {
          failed += 1;
          continue;
        }
        if (!hasSwController && cache) {
          await cache.put(url, res.clone());
        }
        await res.arrayBuffer();
        fetched += 1;
      } catch (err) {
        if (options?.signal?.aborted || isAbortError(err)) return;
        failed += 1;
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concurrency, missingUrls.length) }, () => worker()),
  );

  if (failed === 0 && skipped + fetched === VIOLIN_AUDIO_URLS.length && !options?.signal?.aborted) {
    violinAudioWarmed = true;
  }

  return { total: VIOLIN_AUDIO_URLS.length, skipped, fetched, failed };
}

export async function prefetchGuitarAudio(options?: {
  concurrency?: number;
  saveData?: boolean;
  fetchFn?: typeof fetch;
  cachesApi?: CacheStorage | null;
  signal?: AbortSignal;
}): Promise<{ total: number; skipped: number; fetched: number; failed: number }> {
  const saveData = options?.saveData ?? isSaveDataEnabled();
  if (saveData) {
    return {
      total: GUITAR_AUDIO_URLS.length,
      skipped: GUITAR_AUDIO_URLS.length,
      fetched: 0,
      failed: 0,
    };
  }

  const fetchFn = options?.fetchFn ?? (typeof fetch === 'function' ? fetch : undefined);
  if (!fetchFn) {
    return { total: GUITAR_AUDIO_URLS.length, skipped: 0, fetched: 0, failed: 0 };
  }

  const cachesApi =
    options?.cachesApi !== undefined
      ? options.cachesApi
      : typeof caches !== 'undefined'
        ? caches
        : null;
  const cache = cachesApi ? await cachesApi.open(AUDIO_CACHE_NAME).catch(() => null) : null;

  const missingUrls: string[] = [];
  let skipped = 0;
  for (const url of GUITAR_AUDIO_URLS) {
    if (options?.signal?.aborted) break;
    if (cache) {
      const existing = await cache.match(url);
      if (existing) {
        skipped += 1;
        continue;
      }
    }
    missingUrls.push(url);
  }

  if (missingUrls.length === 0 || options?.signal?.aborted) {
    if (skipped === GUITAR_AUDIO_URLS.length && !options?.signal?.aborted) {
      guitarAudioWarmed = true;
    }
    return { total: GUITAR_AUDIO_URLS.length, skipped, fetched: 0, failed: 0 };
  }

  const hasSwController =
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    Boolean(navigator.serviceWorker.controller);

  const concurrency = Math.max(1, options?.concurrency ?? AUDIO_PREFETCH_CONCURRENCY);
  let nextIndex = 0;
  let fetched = 0;
  let failed = 0;

  const worker = async (): Promise<void> => {
    while (nextIndex < missingUrls.length) {
      if (options?.signal?.aborted) return;
      const idx = nextIndex;
      nextIndex += 1;
      const url = missingUrls[idx];
      try {
        const res = await fetchFn(url, {
          cache: 'no-cache',
          credentials: 'same-origin',
          ...(options?.signal ? { signal: options.signal } : {}),
        });
        if (!res.ok) {
          failed += 1;
          continue;
        }
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (ct.includes('text/html') || (!ct.includes('audio/') && !ct.includes('octet-stream'))) {
          failed += 1;
          continue;
        }
        if (!hasSwController && cache) {
          await cache.put(url, res.clone());
        }
        await res.arrayBuffer();
        fetched += 1;
      } catch (err) {
        if (options?.signal?.aborted || isAbortError(err)) return;
        failed += 1;
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concurrency, missingUrls.length) }, () => worker()),
  );

  if (failed === 0 && skipped + fetched === GUITAR_AUDIO_URLS.length && !options?.signal?.aborted) {
    guitarAudioWarmed = true;
  }

  return { total: GUITAR_AUDIO_URLS.length, skipped, fetched, failed };
}

export async function prefetchDrumAudio(options?: {
  concurrency?: number;
  saveData?: boolean;
  fetchFn?: typeof fetch;
  cachesApi?: CacheStorage | null;
  signal?: AbortSignal;
}): Promise<{ total: number; skipped: number; fetched: number; failed: number }> {
  const saveData = options?.saveData ?? isSaveDataEnabled();
  if (saveData) {
    return {
      total: DRUM_AUDIO_URLS.length,
      skipped: DRUM_AUDIO_URLS.length,
      fetched: 0,
      failed: 0,
    };
  }

  const fetchFn = options?.fetchFn ?? (typeof fetch === 'function' ? fetch : undefined);
  if (!fetchFn) {
    return { total: DRUM_AUDIO_URLS.length, skipped: 0, fetched: 0, failed: 0 };
  }

  const cachesApi =
    options?.cachesApi !== undefined
      ? options.cachesApi
      : typeof caches !== 'undefined'
        ? caches
        : null;
  const cache = cachesApi ? await cachesApi.open(AUDIO_CACHE_NAME).catch(() => null) : null;

  const missingUrls: string[] = [];
  let skipped = 0;
  for (const url of DRUM_AUDIO_URLS) {
    if (options?.signal?.aborted) break;
    if (cache) {
      const existing = await cache.match(url);
      if (existing) {
        skipped += 1;
        continue;
      }
    }
    missingUrls.push(url);
  }

  if (missingUrls.length === 0 || options?.signal?.aborted) {
    if (skipped === DRUM_AUDIO_URLS.length && !options?.signal?.aborted) {
      drumAudioWarmed = true;
    }
    return { total: DRUM_AUDIO_URLS.length, skipped, fetched: 0, failed: 0 };
  }

  const concurrency = Math.max(1, Math.min(8, options?.concurrency ?? 4));
  let cursor = 0;
  let fetched = 0;
  let failed = 0;

  const worker = async () => {
    while (cursor < missingUrls.length) {
      if (options?.signal?.aborted) return;
      const idx = cursor;
      cursor += 1;
      const url = missingUrls[idx];
      try {
        const res = await fetchFn(url, {
          cache: 'no-cache',
          credentials: 'same-origin',
          signal: options?.signal,
        });
        if (!res.ok) {
          failed += 1;
          continue;
        }
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (ct.includes('text/html')) {
          failed += 1;
          continue;
        }
        if (cache) {
          await cache.put(url, res.clone());
        }
        await res.arrayBuffer();
        fetched += 1;
      } catch (err) {
        if (options?.signal?.aborted || isAbortError(err)) return;
        failed += 1;
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concurrency, missingUrls.length) }, () => worker()),
  );

  if (failed === 0 && skipped + fetched === DRUM_AUDIO_URLS.length && !options?.signal?.aborted) {
    drumAudioWarmed = true;
  }

  return { total: DRUM_AUDIO_URLS.length, skipped, fetched, failed };
}

type PlayerPreloadOptions = {
  loader?: () => Promise<VisualizerPageModule>;
  fetchFn?: typeof fetch;
  preloadAudio?: boolean;
};

export function preloadPlayerAssets(options?: PlayerPreloadOptions): Promise<boolean> {
  return warmPianoPlayer(options);
}

async function warmPianoPlayer(
  options?: PlayerPreloadOptions,
  mediaReady?: Promise<boolean>,
): Promise<boolean> {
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
      mediaReady
        ? mediaReady.then((active) => active ? preloadHandModels(options?.fetchFn) : null)
        : preloadHandModels(options?.fetchFn),
    ]);
    if (handResult.status === 'fulfilled' && handResult.value === null) return false;
    const shouldPreloadAudio =
      options?.preloadAudio ?? (typeof window !== 'undefined' && !isSaveDataEnabled());
    if (shouldPreloadAudio) {
      void prefetchSalamanderAudio({ fetchFn: options?.fetchFn });
    }
    return modResult.status === 'fulfilled' && handResult.status === 'fulfilled' && handResult.value === true;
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

export async function preloadViolinAssets(
  options?: PreloadViolinAssetsOptions,
): Promise<boolean> {
  const saveData = options?.saveData ?? isSaveDataEnabled();
  if (saveData) {
    return false;
  }

  const loader = options?.loader ?? defaultViolinPlayerLoader;
  const runPreloadModels = options?.preloadModels ?? (() => preloadViolinModels({ saveData: false }));
  const runPreloadCatalog =
    options?.preloadCatalog ??
    (typeof window !== 'undefined' ? defaultViolinCatalogLoader : undefined);

  silentPreloadingCount += 1;
  try {
    const moduleTask = cachedViolinPlayerModule
      ? Promise.resolve(cachedViolinPlayerModule)
      : (inFlightViolinPlayerPromise ??= loader()
          .then((mod) => {
            cachedViolinPlayerModule = mod;
            return mod;
          })
          .finally(() => {
            inFlightViolinPlayerPromise = null;
          }));

    const [modResult, modelResult] = await Promise.allSettled([
      moduleTask,
      runPreloadModels(),
      ...(runPreloadCatalog ? [runPreloadCatalog()] : []),
      ...(typeof window !== 'undefined' && !saveData && (!options?.preloadModels || options?.fetchFn)
        ? [preloadHandModels(options?.fetchFn)]
        : []),
    ]);
    const shouldPreloadAudio =
      options?.preloadAudio ?? (typeof window !== 'undefined' && !saveData);
    if (shouldPreloadAudio) {
      void prefetchViolinAudio({ fetchFn: options?.fetchFn, saveData: false });
    }
    return modResult.status === 'fulfilled' && modelResult.status === 'fulfilled';
  } catch {
    return false;
  } finally {
    silentPreloadingCount = Math.max(0, silentPreloadingCount - 1);
  }
}

export async function loadViolinPlayerModule(
  options: LoadViolinPlayerModuleOptions = {},
): Promise<ViolinVisualizerPageModule> {
  if (cachedViolinPlayerModule) {
    return cachedViolinPlayerModule;
  }

  const loader = options.loader ?? defaultViolinPlayerLoader;
  const retryDelayMs = options.retryDelayMs ?? PLAYER_MODULE_RETRY_DELAY_MS;
  const allowSelfHealReload = options.allowSelfHealReload !== false;
  const online = options.online ?? isBrowserOnline();

  activeManagedLoads += 1;
  try {
    const runOnce = async (reuseInFlight: boolean): Promise<ViolinVisualizerPageModule> => {
      if (cachedViolinPlayerModule) return cachedViolinPlayerModule;
      if (reuseInFlight && inFlightViolinPlayerPromise) {
        return inFlightViolinPlayerPromise;
      }
      const promise = loader()
        .then((mod) => {
          cachedViolinPlayerModule = mod;
          return mod;
        })
        .finally(() => {
          if (inFlightViolinPlayerPromise === promise) {
            inFlightViolinPlayerPromise = null;
          }
        });
      inFlightViolinPlayerPromise = promise;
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
            message: extractErrorMessages(finalErr)[0] || 'violin_dynamic_import_reload',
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

export async function preloadGuitarAssets(
  options?: PreloadGuitarAssetsOptions,
): Promise<boolean> {
  const saveData = options?.saveData ?? isSaveDataEnabled();
  if (saveData) {
    return false;
  }

  const loader = options?.loader ?? defaultGuitarPlayerLoader;
  const runPreloadModels = options?.preloadModels ?? (() => preloadGuitarModels({ saveData: false }));
  const runPreloadCatalog =
    options?.preloadCatalog ??
    (typeof window !== 'undefined' ? defaultGuitarCatalogLoader : undefined);

  silentPreloadingCount += 1;
  try {
    const moduleTask = cachedGuitarPlayerModule
      ? Promise.resolve(cachedGuitarPlayerModule)
      : (inFlightGuitarPlayerPromise ??= loader()
          .then((mod) => {
            cachedGuitarPlayerModule = mod;
            return mod;
          })
          .finally(() => {
            inFlightGuitarPlayerPromise = null;
          }));

    const [modResult, modelResult] = await Promise.allSettled([
      moduleTask,
      runPreloadModels(),
      ...(runPreloadCatalog ? [runPreloadCatalog()] : []),
      ...(typeof window !== 'undefined' && !saveData && (!options?.preloadModels || options?.fetchFn)
        ? [preloadHandModels(options?.fetchFn)]
        : []),
    ]);
    const shouldPreloadAudio =
      options?.preloadAudio ?? (typeof window !== 'undefined' && !saveData);
    if (shouldPreloadAudio) {
      void prefetchGuitarAudio({ fetchFn: options?.fetchFn, saveData: false });
    }
    return modResult.status === 'fulfilled' && modelResult.status === 'fulfilled';
  } catch {
    return false;
  } finally {
    silentPreloadingCount = Math.max(0, silentPreloadingCount - 1);
  }
}

export async function loadGuitarPlayerModule(
  options: LoadGuitarPlayerModuleOptions = {},
): Promise<GuitarVisualizerPageModule> {
  if (cachedGuitarPlayerModule) {
    return cachedGuitarPlayerModule;
  }

  const loader = options.loader ?? defaultGuitarPlayerLoader;
  const retryDelayMs = options.retryDelayMs ?? PLAYER_MODULE_RETRY_DELAY_MS;
  const allowSelfHealReload = options.allowSelfHealReload !== false;
  const online = options.online ?? isBrowserOnline();

  activeManagedLoads += 1;
  try {
    const runOnce = async (reuseInFlight: boolean): Promise<GuitarVisualizerPageModule> => {
      if (cachedGuitarPlayerModule) return cachedGuitarPlayerModule;
      if (reuseInFlight && inFlightGuitarPlayerPromise) {
        return inFlightGuitarPlayerPromise;
      }
      const promise = loader()
        .then((mod) => {
          cachedGuitarPlayerModule = mod;
          return mod;
        })
        .finally(() => {
          if (inFlightGuitarPlayerPromise === promise) {
            inFlightGuitarPlayerPromise = null;
          }
        });
      inFlightGuitarPlayerPromise = promise;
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
            message: extractErrorMessages(finalErr)[0] || 'guitar_dynamic_import_reload',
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

export async function preloadDrumAssets(
  options?: PreloadDrumAssetsOptions,
): Promise<boolean> {
  const saveData = options?.saveData ?? isSaveDataEnabled();
  if (saveData) {
    return false;
  }

  const loader = options?.loader ?? defaultDrumPlayerLoader;
  const runPreloadModels = options?.preloadModels ?? (() => preloadDrumModels());
  const runPreloadCatalog =
    options?.preloadCatalog ??
    (typeof window !== 'undefined' ? defaultDrumCatalogLoader : undefined);

  silentPreloadingCount += 1;
  try {
    const moduleTask = cachedDrumPlayerModule
      ? Promise.resolve(cachedDrumPlayerModule)
      : (inFlightDrumPlayerPromise ??= loader()
          .then((mod) => {
            cachedDrumPlayerModule = mod;
            return mod;
          })
          .finally(() => {
            inFlightDrumPlayerPromise = null;
          }));

    const [modResult, modelResult] = await Promise.allSettled([
      moduleTask,
      runPreloadModels(),
      ...(runPreloadCatalog ? [runPreloadCatalog()] : []),
      ...(typeof window !== 'undefined' && !saveData && (!options?.preloadModels || options?.fetchFn)
        ? [preloadHandModels(options?.fetchFn)]
        : []),
    ]);
    if (modelResult.status === 'fulfilled') {
      drumModelsWarmed = true;
    }
    const shouldPreloadAudio =
      options?.preloadAudio ?? (typeof window !== 'undefined' && !saveData);
    if (shouldPreloadAudio) {
      void prefetchDrumAudio({ fetchFn: options?.fetchFn, saveData: false });
    }
    return modResult.status === 'fulfilled' && modelResult.status === 'fulfilled';
  } catch {
    return false;
  } finally {
    silentPreloadingCount = Math.max(0, silentPreloadingCount - 1);
  }
}

export async function loadDrumPlayerModule(
  options: LoadDrumPlayerModuleOptions = {},
): Promise<DrumVisualizerPageModule> {
  if (cachedDrumPlayerModule) {
    return cachedDrumPlayerModule;
  }

  const loader = options.loader ?? defaultDrumPlayerLoader;
  const retryDelayMs = options.retryDelayMs ?? PLAYER_MODULE_RETRY_DELAY_MS;
  const allowSelfHealReload = options.allowSelfHealReload !== false;
  const online = options.online ?? isBrowserOnline();

  activeManagedLoads += 1;
  try {
    const runOnce = async (reuseInFlight: boolean): Promise<DrumVisualizerPageModule> => {
      if (cachedDrumPlayerModule) return cachedDrumPlayerModule;
      if (reuseInFlight && inFlightDrumPlayerPromise) {
        return inFlightDrumPlayerPromise;
      }
      const promise = loader()
        .then((mod) => {
          cachedDrumPlayerModule = mod;
          return mod;
        })
        .finally(() => {
          if (inFlightDrumPlayerPromise === promise) {
            inFlightDrumPlayerPromise = null;
          }
        });
      inFlightDrumPlayerPromise = promise;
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
            message: extractErrorMessages(finalErr)[0] || 'drum_dynamic_import_reload',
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

function normalizeScorePathname(rawUrl: string): string {
  try {
    const base = typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://piano.ypw.io';
    return new URL(rawUrl, base).pathname;
  } catch {
    return rawUrl.split(/[?#]/, 1)[0];
  }
}

function isScorePathname(pathname: string): boolean {
  return /^\/(?:scores|violin-scores|guitar-scores|drum-scores)\/[^/]+\.json$/.test(pathname);
}

function extractExpectedScoreHash(
  pathname: string,
  manifest?: ScoresManifest | null,
): string | undefined {
  if (!manifest) return undefined;
  const match = /^\/(scores|violin-scores|guitar-scores|drum-scores)\/([^/]+)\.json$/.exec(pathname);
  if (!match) return undefined;
  let id = match[2];
  try {
    id = decodeURIComponent(id);
  } catch {
    // Keep raw segment
  }
  if (match[1] === 'violin-scores') {
    return manifest.violinScores?.[id] ?? manifest.scores?.[id];
  }
  if (match[1] === 'guitar-scores') {
    return manifest.guitarScores?.[id] ?? manifest.scores?.[id];
  }
  if (match[1] === 'drum-scores') {
    return manifest.drumScores?.[id] ?? manifest.scores?.[id];
  }
  return manifest.scores?.[id];
}

function isValidScoresManifest(value: unknown): value is ScoresManifest {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return Boolean(record.scores && typeof record.scores === 'object' && !Array.isArray(record.scores));
}

async function readLocalScoreLruMeta(cache: Cache): Promise<ScoreLruEntry[]> {
  try {
    const res = await cache.match(SCORE_LRU_META_URL);
    if (!res) return [];
    const parsed = await res.json();
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ScoreLruEntry =>
        Boolean(item) &&
        typeof item.url === 'string' &&
        typeof item.bytes === 'number' &&
        Number.isFinite(item.bytes) &&
        item.bytes >= 0,
    );
  } catch {
    return [];
  }
}

const localLruWriteQueues = new WeakMap<Cache, Promise<void>>();

async function writeLocalScoreWithLru(
  cache: Cache,
  pathname: string,
  response: Response,
  hash?: string,
): Promise<void> {
  let bytes = 0;
  try {
    const buf = await response.clone().arrayBuffer();
    bytes = buf.byteLength;
  } catch {
    return;
  }
  if (bytes <= 0 || bytes > MAX_SCORE_CACHE_BYTES) return;

  const prev = localLruWriteQueues.get(cache) ?? Promise.resolve();
  const next = prev
    .catch(() => {})
    .then(async () => {
      try {
        const entries = (await readLocalScoreLruMeta(cache)).filter((item) => item.url !== pathname);
        await cache.put(pathname, response);
        entries.push({
          url: pathname,
          bytes,
          ts: Date.now(),
          ...(hash ? { hash } : {}),
        });
        let totalBytes = entries.reduce((sum, item) => sum + item.bytes, 0);
        while (entries.length > MAX_SCORE_CACHE_ENTRIES || totalBytes > MAX_SCORE_CACHE_BYTES) {
          const oldest = entries.shift();
          if (!oldest) break;
          totalBytes -= oldest.bytes;
          await cache.delete(oldest.url);
        }
        await cache.put(
          SCORE_LRU_META_URL,
          new Response(JSON.stringify(entries), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      } catch {
        // Ignore CacheStorage quota or permission errors
      }
    });
  localLruWriteQueues.set(cache, next);
  await next;
}

async function fetchScoresManifest(
  fetchFn: typeof fetch,
  signal?: AbortSignal,
  force = false,
): Promise<ScoresManifest | null> {
  if (
    !force &&
    cachedScoresManifest &&
    Date.now() - cachedScoresManifestAt < MANIFEST_SYNC_THROTTLE_MS
  ) {
    return cachedScoresManifest;
  }
  try {
    const res = await fetchFn(SCORES_MANIFEST_URL, {
      cache: 'no-cache',
      credentials: 'same-origin',
      ...(signal ? { signal } : {}),
    });
    if (!res.ok) return null;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('json') || ct.includes('text/html')) return null;
    const parsed = await res.json();
    if (!isValidScoresManifest(parsed)) return null;
    cachedScoresManifest = parsed;
    cachedScoresManifestAt = Date.now();
    return parsed;
  } catch {
    return null;
  }
}

function rebuildScoreResponse(data: SharedScoreResponseData): Response {
  const headers: Record<string, string> = {};
  if (data.contentType) {
    headers['Content-Type'] = data.contentType;
  }
  return new Response(data.body.slice(0), {
    status: data.status,
    statusText: data.statusText,
    headers,
  });
}

function raceWithAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    return Promise.reject(new DOMException('Aborted', 'AbortError'));
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (err) => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      },
    );
  });
}

function hasActiveServiceWorkerController(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    Boolean(navigator.serviceWorker.controller)
  );
}

async function readFreshCachedScore(
  cache: Cache,
  pathname: string,
  manifest?: ScoresManifest | null,
): Promise<Response | null> {
  const cached = await cache.match(pathname);
  if (!cached) return null;

  const activeManifest = manifest !== undefined ? manifest : cachedScoresManifest;
  const expectedHash = extractExpectedScoreHash(pathname, activeManifest);
  if (expectedHash) {
    const metaEntries = await readLocalScoreLruMeta(cache);
    const meta = metaEntries.find((entry) => entry.url === pathname);
    if (meta && meta.hash && meta.hash !== expectedHash) {
      await cache.delete(pathname).catch(() => {});
      return null;
    }
  }
  return cached;
}

function startSharedScoreFetch(
  pathname: string,
  fetchFn: typeof fetch,
  cache: Cache | null,
  expectedHash: string | undefined,
  signal?: AbortSignal,
): Promise<SharedScoreResponseData> {
  const existing = inFlightScoreFetches.get(pathname);
  if (existing) {
    return existing;
  }

  const task = (async (): Promise<SharedScoreResponseData> => {
    const response = await fetchFn(pathname, {
      cache: 'no-cache',
      credentials: 'same-origin',
      ...(signal ? { signal } : {}),
    });
    const contentType = response.headers.get('content-type') || '';
    const ctLower = contentType.toLowerCase();
    const isJson = ctLower.includes('json') && !ctLower.includes('text/html');
    const body = await response.arrayBuffer();

    if (response.ok && isJson && !hasActiveServiceWorkerController() && cache) {
      const cacheRes = new Response(body.slice(0), {
        status: response.status,
        statusText: response.statusText,
        headers: { 'Content-Type': contentType || 'application/json' },
      });
      await writeLocalScoreWithLru(cache, pathname, cacheRes, expectedHash);
    }

    return {
      ok: response.ok,
      status: response.status,
      statusText: response.statusText,
      contentType,
      body,
    };
  })();

  inFlightScoreFetches.set(pathname, task);
  const cleanup = () => {
    if (inFlightScoreFetches.get(pathname) === task) {
      inFlightScoreFetches.delete(pathname);
    }
  };
  task.then(cleanup, cleanup);
  return task;
}

/**
 * Fetches a score JSON using cache-first (`pianovis-scores-v1`) with manifest hash freshness
 * and in-flight prefetch deduplication so clicking a prefetched song triggers zero duplicate fetches.
 */
export async function fetchScoreJsonCached(
  scoreUrl: string,
  options: FetchScoreJsonOptions = {},
): Promise<Response> {
  const pathname = normalizeScorePathname(scoreUrl);
  const fetchFn = options.fetchFn ?? (typeof fetch === 'function' ? fetch : undefined);
  const cachesApi =
    options.cachesApi !== undefined
      ? options.cachesApi
      : typeof caches !== 'undefined'
        ? caches
        : null;
  const cache = cachesApi ? await cachesApi.open(SCORE_CACHE_NAME).catch(() => null) : null;

  if (cache) {
    const cached = await readFreshCachedScore(cache, pathname, options.manifest);
    if (cached) {
      return cached;
    }
  }

  if (options.signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  const inFlight = inFlightScoreFetches.get(pathname);
  if (inFlight) {
    try {
      const data = await raceWithAbort(inFlight, options.signal);
      if (data.ok) {
        return rebuildScoreResponse(data);
      }
    } catch (err) {
      if (options.signal?.aborted) {
        throw err;
      }
      // Background prefetch may have been aborted or failed; fall through to a fresh fetch.
    }
  }

  if (!fetchFn) {
    throw new Error(`Fetch unavailable for score: ${pathname}`);
  }

  const response = await fetchFn(scoreUrl, {
    cache: 'no-cache',
    credentials: 'same-origin',
    ...(options.signal ? { signal: options.signal } : {}),
  });

  if (response.ok && !hasActiveServiceWorkerController() && cache) {
    const ct = (response.headers.get('content-type') || '').toLowerCase();
    if (ct.includes('json') && !ct.includes('text/html')) {
      const activeManifest = options.manifest !== undefined ? options.manifest : cachedScoresManifest;
      const expectedHash = extractExpectedScoreHash(pathname, activeManifest);
      await writeLocalScoreWithLru(cache, pathname, response.clone(), expectedHash);
    }
  }

  return response;
}

/**
 * Warms a single score into `pianovis-scores-v1` on card hover/focus without cancelling
 * the background page prefetch queue.
 */
export function prefetchSingleScore(
  scoreUrl: string,
  options?: {
    saveData?: boolean;
    fetchFn?: typeof fetch;
    cachesApi?: CacheStorage | null;
    manifest?: ScoresManifest | null;
  },
): void {
  const saveData = options?.saveData ?? isSaveDataEnabled();
  if (saveData) return;

  const pathname = normalizeScorePathname(scoreUrl);
  if (!isScorePathname(pathname)) return;
  if (inFlightScoreFetches.has(pathname)) return;

  const fetchFn = options?.fetchFn ?? (typeof fetch === 'function' ? fetch : undefined);
  if (!fetchFn) return;

  const cachesApi =
    options?.cachesApi !== undefined
      ? options.cachesApi
      : typeof caches !== 'undefined'
        ? caches
        : null;

  void (async () => {
    try {
      const cache = cachesApi ? await cachesApi.open(SCORE_CACHE_NAME).catch(() => null) : null;
      if (cache) {
        const cached = await readFreshCachedScore(cache, pathname, options?.manifest);
        if (cached) return;
      }
      if (inFlightScoreFetches.has(pathname)) return;
      const activeManifest = options?.manifest !== undefined ? options.manifest : cachedScoresManifest;
      const expectedHash = extractExpectedScoreHash(pathname, activeManifest);
      await startSharedScoreFetch(pathname, fetchFn, cache, expectedHash);
    } catch {
      // Ignore silent warmup errors
    }
  })();
}

async function waitBrieflyForServiceWorkerReady(maxWaitMs: number): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  if (navigator.serviceWorker.controller) return;
  try {
    await new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timerId);
        navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
        resolve();
      };
      const onControllerChange = () => done();
      const timerId = window.setTimeout(done, maxWaitMs);
      navigator.serviceWorker.addEventListener('controllerchange', onControllerChange, { once: true });
      navigator.serviceWorker.ready
        .then(() => {
          if (navigator.serviceWorker.controller) done();
        })
        .catch(() => done());
    });
  } catch {
    // Ignore SW readiness errors
  }
}

export function onScoresInvalidated(listener: (urls: string[]) => void): () => void {
  scoresInvalidatedListeners.add(listener);
  return () => {
    scoresInvalidatedListeners.delete(listener);
  };
}

function notifyScoresInvalidated(urls: string[]): void {
  if (urls.length === 0) return;
  invalidateViolinScoreCache(urls);
  invalidateGuitarScoreCache(urls);
  invalidateDrumScoreCache(urls);
  for (const listener of scoresInvalidatedListeners) {
    try {
      listener(urls);
    } catch {
      // Ignore individual listener errors
    }
  }
}

export async function requestManifestSync(options?: {
  force?: boolean;
  currentPageUrls?: string[];
  timeoutMs?: number;
}): Promise<boolean> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return false;
  const worker = navigator.serviceWorker.controller;
  if (!worker) return false;
  const timeoutMs = options?.timeoutMs ?? 1500;
  const currentPageUrls = options?.currentPageUrls ?? lastTrackedPageScoreUrls;

  return new Promise<boolean>((resolve) => {
    let settled = false;
    let channel: MessageChannel | null = null;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timerId);
      try {
        channel?.port1.close();
        channel?.port2.close();
      } catch {
        // Ignore already-closed MessagePort errors
      }
      resolve(ok);
    };
    const timerId = setTimeout(() => finish(false), timeoutMs);
    try {
      if (typeof MessageChannel === 'function') {
        channel = new MessageChannel();
        channel.port1.onmessage = () => {
          finish(true);
        };
        worker.postMessage(
          {
            type: 'PIANOVIS_SYNC_MANIFEST',
            force: Boolean(options?.force),
            currentPageUrls,
          },
          [channel.port2],
        );
      } else {
        worker.postMessage({
          type: 'PIANOVIS_SYNC_MANIFEST',
          force: Boolean(options?.force),
          currentPageUrls,
        });
        finish(true);
      }
    } catch {
      finish(false);
    }
  });
}

function dedupeScoreUrls(scoreUrls: readonly string[]): string[] {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const raw of scoreUrls) {
    if (!raw || typeof raw !== 'string') continue;
    const pathname = normalizeScorePathname(raw);
    if (!isScorePathname(pathname)) continue;
    if (seen.has(pathname)) continue;
    seen.add(pathname);
    unique.push(pathname);
  }
  return unique;
}

/**
 * Background-caches the current page's external scores (up to 100 songs) into `pianovis-scores-v1`
 * during idle time with low concurrency (4). Skips songs already cached with the latest manifest hash,
 * cancels any previous page queue via AbortController, and respects navigator.connection.saveData.
 */
export function prefetchPageScores(
  scoreUrls: readonly string[],
  options: PrefetchPageScoresOptions = {},
): () => void {
  const saveData = options.saveData ?? isSaveDataEnabled();
  if (saveData) return () => {};

  const uniqueUrls = dedupeScoreUrls(scoreUrls);
  if (uniqueUrls.length === 0) return () => {};

  lastTrackedPageScoreUrls = uniqueUrls;

  if (activePagePrefetchController) {
    activePagePrefetchController.abort();
    activePagePrefetchController = null;
  }

  const controller = new AbortController();
  activePagePrefetchController = controller;

  let externalAbortHandler: (() => void) | null = null;
  if (options.signal) {
    if (options.signal.aborted) {
      controller.abort();
    } else {
      externalAbortHandler = () => controller.abort();
      options.signal.addEventListener('abort', externalAbortHandler, { once: true });
    }
  }

  const fetchFn = options.fetchFn ?? (typeof fetch === 'function' ? fetch : undefined);
  const cachesApi =
    options.cachesApi !== undefined
      ? options.cachesApi
      : typeof caches !== 'undefined'
        ? caches
        : null;
  const concurrency = Math.max(1, options.concurrency ?? PAGE_SCORE_PREFETCH_CONCURRENCY);
  const shouldScheduleIdle = options.scheduleIdle ?? true;
  const idleTimeoutMs = options.idleTimeoutMs ?? IDLE_PRELOAD_TIMEOUT_MS;
  const fallbackDelayMs = options.fallbackDelayMs ?? IDLE_PRELOAD_FALLBACK_DELAY_MS;
  const shouldWaitForSw =
    options.waitForServiceWorker ??
    (typeof import.meta !== 'undefined' &&
      Boolean((import.meta as { env?: { PROD?: boolean } }).env?.PROD) &&
      typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator);

  let cancelled = false;
  let idleId: number | null = null;
  let timerId: number | null = null;

  const cleanupListeners = () => {
    if (externalAbortHandler && options.signal) {
      options.signal.removeEventListener('abort', externalAbortHandler);
      externalAbortHandler = null;
    }
    if (activePagePrefetchController === controller) {
      activePagePrefetchController = null;
    }
  };

  const run = async () => {
    let skipped = 0;
    let fetched = 0;
    let failed = 0;

    try {
      if (cancelled || controller.signal.aborted || !fetchFn) return;

      if (shouldWaitForSw) {
        const now = Date.now();
        if (!hasRunInitialSwSync || now - lastManifestSyncAt >= MANIFEST_SYNC_THROTTLE_MS) {
          hasRunInitialSwSync = true;
          lastManifestSyncAt = now;
          await waitBrieflyForServiceWorkerReady(SW_READY_WAIT_MS);
          if (cancelled || controller.signal.aborted) return;
          await requestManifestSync({ force: false, currentPageUrls: uniqueUrls });
          if (cancelled || controller.signal.aborted) return;
        }
      }

      const manifest =
        options.manifest !== undefined
          ? options.manifest
          : await fetchScoresManifest(fetchFn, controller.signal, Boolean(options.forceManifestRefresh));
      if (cancelled || controller.signal.aborted) return;

      const cache = cachesApi ? await cachesApi.open(SCORE_CACHE_NAME).catch(() => null) : null;
      const metaEntries = cache ? await readLocalScoreLruMeta(cache) : [];
      const hashByUrl = new Map<string, string>();
      for (const entry of metaEntries) {
        if (entry.hash) hashByUrl.set(entry.url, entry.hash);
      }

      const urlsToFetch: string[] = [];
      for (const pathname of uniqueUrls) {
        if (cancelled || controller.signal.aborted) return;
        if (cache) {
          const cached = await cache.match(pathname);
          if (cached) {
            const expectedHash = extractExpectedScoreHash(pathname, manifest);
            if (!manifest) {
              // Offline / manifest unavailable: keep cached entry with zero network requests.
              skipped += 1;
              continue;
            }
            if (!expectedHash || hashByUrl.get(pathname) === expectedHash) {
              // Cached and matches the latest manifest hash: skip with zero network requests.
              skipped += 1;
              continue;
            }
            // Stale entry: delete so cache-first SW / local fetch refreshes cleanly.
            await cache.delete(pathname).catch(() => {});
          }
        }
        urlsToFetch.push(pathname);
      }

      if (cancelled || controller.signal.aborted) return;

      let nextIndex = 0;
      const workerCount = Math.min(concurrency, urlsToFetch.length);

      const worker = async () => {
        while (nextIndex < urlsToFetch.length) {
          if (cancelled || controller.signal.aborted) return;
          const idx = nextIndex;
          nextIndex += 1;
          const pathname = urlsToFetch[idx];
          const expectedHash = extractExpectedScoreHash(pathname, manifest);
          try {
            const sharedPromise = startSharedScoreFetch(
              pathname,
              fetchFn,
              cache,
              expectedHash,
              controller.signal,
            );
            const data = await sharedPromise;
            if (cancelled || controller.signal.aborted) return;
            const ct = data.contentType.toLowerCase();
            if (!data.ok || !ct.includes('json') || ct.includes('text/html')) {
              failed += 1;
              continue;
            }
            fetched += 1;
          } catch (err) {
            if (cancelled || controller.signal.aborted || isAbortError(err)) return;
            failed += 1;
          }
        }
      };

      await Promise.all(Array.from({ length: workerCount }, () => worker()));
    } finally {
      const aborted = cancelled || controller.signal.aborted;
      cleanupListeners();
      options.onComplete?.({
        total: uniqueUrls.length,
        skipped,
        fetched,
        failed,
        aborted,
      });
    }
  };

  if (!shouldScheduleIdle || typeof window === 'undefined') {
    void run();
  } else {
    const winWithIdle = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof winWithIdle.requestIdleCallback === 'function') {
      idleId = winWithIdle.requestIdleCallback(
        () => {
          idleId = null;
          void run();
        },
        { timeout: idleTimeoutMs },
      );
    } else {
      timerId = window.setTimeout(() => {
        timerId = null;
        void run();
      }, fallbackDelayMs);
    }
  }

  return () => {
    cancelled = true;
    controller.abort();
    if (idleId !== null && typeof window !== 'undefined') {
      const winWithIdle = window as Window & { cancelIdleCallback?: (id: number) => void };
      winWithIdle.cancelIdleCallback?.(idleId);
      idleId = null;
    }
    if (timerId !== null && typeof window !== 'undefined') {
      window.clearTimeout(timerId);
      timerId = null;
    }
    cleanupListeners();
  };
}

export function scheduleIdlePlayerPreload(options: IdlePreloadOptions = {}): () => void {
  if (typeof window === 'undefined') return () => {};
  if (cachedPlayerModule && handModelsWarmed && areViolinModelsCached()) return () => {};

  const saveData = options.saveData ?? isSaveDataEnabled();
  if (saveData) return () => {};

  let cancelled = false;
  let idleId: number | null = null;
  let timerId: number | null = null;
  let loadListener: (() => void) | null = null;

  const fallbackDelayMs = options.fallbackDelayMs ?? IDLE_PRELOAD_FALLBACK_DELAY_MS;
  const idleTimeoutMs = options.idleTimeoutMs ?? IDLE_PRELOAD_TIMEOUT_MS;
  const shouldWaitForSw =
    options.waitForServiceWorker ??
    (typeof import.meta !== 'undefined' && Boolean((import.meta as { env?: { PROD?: boolean } }).env?.PROD));

  const trigger = () => {
    if (cancelled) return;
    const ready = shouldWaitForSw ? waitBrieflyForServiceWorkerReady(SW_READY_WAIT_MS) : Promise.resolve();
    if (options.onLoad) {
      void ready.then(() => {
        if (!cancelled) return options.onLoad?.();
      });
    } else if (!cachedPlayerModule || !handModelsWarmed) {
      // A click reuses the in-flight import. Only the models and samples need
      // to wait for the service worker to take control of the page.
      void warmPianoPlayer(undefined, ready.then(() => !cancelled));
    }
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

export function scheduleIdleViolinPreload(options: IdlePreloadOptions = {}): () => void {
  if (typeof window === 'undefined') return () => {};
  if (
    cachedViolinPlayerModule &&
    areViolinModelsCached() &&
    handModelsWarmed &&
    violinAudioWarmed &&
    !options.onLoad
  ) {
    return () => {};
  }

  const saveData = options.saveData ?? isSaveDataEnabled();
  if (saveData) return () => {};

  let cancelled = false;
  let idleId: number | null = null;
  let timerId: number | null = null;
  let loadListener: (() => void) | null = null;

  const fallbackDelayMs = options.fallbackDelayMs ?? IDLE_PRELOAD_FALLBACK_DELAY_MS;
  const idleTimeoutMs = options.idleTimeoutMs ?? IDLE_PRELOAD_TIMEOUT_MS;
  const runPreload = options.onLoad ?? (() => preloadViolinAssets({ saveData: false }));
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

export function scheduleIdleGuitarPreload(options: IdlePreloadOptions = {}): () => void {
  if (typeof window === 'undefined') return () => {};
  const activePathname = normalizePathname(options.pathname ?? window.location?.pathname ?? '');
  if (activePathname !== '/guitar') return () => {};
  if (
    cachedGuitarPlayerModule &&
    areGuitarModelsCached() &&
    handModelsWarmed &&
    guitarAudioWarmed &&
    !options.onLoad
  ) {
    return () => {};
  }

  const saveData = options.saveData ?? isSaveDataEnabled();
  if (saveData) return () => {};

  let cancelled = false;
  let idleId: number | null = null;
  let timerId: number | null = null;
  let loadListener: (() => void) | null = null;

  const fallbackDelayMs = options.fallbackDelayMs ?? IDLE_PRELOAD_FALLBACK_DELAY_MS;
  const idleTimeoutMs = options.idleTimeoutMs ?? IDLE_PRELOAD_TIMEOUT_MS;
  const runPreload = options.onLoad ?? (() => preloadGuitarAssets({ saveData: false }));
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

export function scheduleIdleDrumPreload(options: IdlePreloadOptions = {}): () => void {
  if (typeof window === 'undefined') return () => {};
  const activePathname = normalizePathname(options.pathname ?? window.location?.pathname ?? '');
  if (activePathname !== '/drums') return () => {};
  if (
    cachedDrumPlayerModule &&
    drumModelsWarmed &&
    handModelsWarmed &&
    drumAudioWarmed &&
    !options.onLoad
  ) {
    return () => {};
  }

  const saveData = options.saveData ?? isSaveDataEnabled();
  if (saveData) return () => {};

  let cancelled = false;
  let idleId: number | null = null;
  let timerId: number | null = null;
  let loadListener: (() => void) | null = null;

  const fallbackDelayMs = options.fallbackDelayMs ?? IDLE_PRELOAD_FALLBACK_DELAY_MS;
  const idleTimeoutMs = options.idleTimeoutMs ?? IDLE_PRELOAD_TIMEOUT_MS;
  const runPreload = options.onLoad ?? (() => preloadDrumAssets({ saveData: false }));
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

export const AUTO_UPDATE_RELOAD_STORAGE_KEY = 'pianovis.autoUpdateReload.v1';
export const AUTO_UPDATE_RELOAD_COOLDOWN_MS = 15_000;

interface AutoUpdateReloadRecord {
  key: string;
  at: number;
}

function readAutoUpdateReloadRecord(
  storage: Storage | null | undefined,
): AutoUpdateReloadRecord | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(AUTO_UPDATE_RELOAD_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { key?: unknown; at?: unknown } | null;
    if (
      parsed &&
      typeof parsed.key === 'string' &&
      parsed.key &&
      typeof parsed.at === 'number' &&
      Number.isFinite(parsed.at)
    ) {
      return { key: parsed.key, at: parsed.at };
    }
  } catch {
    // Ignore restricted sessionStorage errors
  }
  return null;
}

export interface AutoUpdateReloadOptions {
  storage?: Storage | null;
  now?: number;
  cooldownMs?: number;
  reloadFn?: () => void;
}

/**
 * Guards automatic version-update reloads against infinite loops by skipping:
 * - repeated reloads for the exact same update key in the same tab session
 * - any reload within the cooldown window (default 15 seconds)
 */
export function shouldAutoReloadForUpdate(
  updateKey: string,
  options?: Pick<AutoUpdateReloadOptions, 'storage' | 'now' | 'cooldownMs'>,
): boolean {
  const normalizedKey = String(updateKey || '').trim();
  if (!normalizedKey) return false;
  const storage =
    options?.storage !== undefined
      ? options.storage
      : typeof window !== 'undefined'
        ? (() => {
            try {
              return window.sessionStorage;
            } catch {
              return null;
            }
          })()
        : null;
  const now = options?.now ?? Date.now();
  const cooldownMs = options?.cooldownMs ?? AUTO_UPDATE_RELOAD_COOLDOWN_MS;
  const prev = readAutoUpdateReloadRecord(storage);
  if (prev) {
    if (prev.key === normalizedKey) return false;
    if (now >= prev.at && now - prev.at < cooldownMs) return false;
  }
  return true;
}

export function tryAutoReloadForUpdate(
  updateKey: string,
  options?: AutoUpdateReloadOptions,
): boolean {
  const normalizedKey = String(updateKey || '').trim();
  if (!normalizedKey) return false;
  const storage =
    options?.storage !== undefined
      ? options.storage
      : typeof window !== 'undefined'
        ? (() => {
            try {
              return window.sessionStorage;
            } catch {
              return null;
            }
          })()
        : null;
  const now = options?.now ?? Date.now();
  if (!shouldAutoReloadForUpdate(normalizedKey, { storage, now, cooldownMs: options?.cooldownMs })) {
    return false;
  }
  try {
    storage?.setItem(
      AUTO_UPDATE_RELOAD_STORAGE_KEY,
      JSON.stringify({ key: normalizedKey, at: now } satisfies AutoUpdateReloadRecord),
    );
  } catch {
    // Ignore storage quota or private-browsing errors
  }
  const reload =
    options?.reloadFn ??
    (typeof window !== 'undefined' && typeof window.location?.reload === 'function'
      ? () => window.location.reload()
      : undefined);
  if (!reload) return false;
  reload();
  return true;
}

let swControllerReloadListenerInstalled = false;

export function registerServiceWorker(options?: { prod?: boolean }): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  const isProd =
    options?.prod ??
    (typeof import.meta !== 'undefined' && Boolean((import.meta as { env?: { PROD?: boolean } }).env?.PROD));
  if (!isProd) return;
  if (!('serviceWorker' in navigator)) return;
  if (swRegistrationRequested) return;
  swRegistrationRequested = true;

  const hadInitialController = Boolean(navigator.serviceWorker.controller);

  if (!swControllerReloadListenerInstalled) {
    swControllerReloadListenerInstalled = true;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      // Never reload on first-ever SW install; only reload when upgrading an existing controller.
      if (!hadInitialController) return;
      tryAutoReloadForUpdate('sw-controller');
    });
  }

  if (!swMessageHandlerInstalled) {
    swMessageHandlerInstalled = true;
    navigator.serviceWorker.addEventListener('message', (event: MessageEvent) => {
      const data = event.data as {
        type?: unknown;
        urls?: unknown;
        hash?: unknown;
        version?: unknown;
      } | null;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'PIANOVIS_SCORES_INVALIDATED' && Array.isArray(data.urls)) {
        const urls = data.urls.filter((u): u is string => typeof u === 'string' && u.length > 0);
        notifyScoresInvalidated(urls);
      } else if (data.type === 'PIANOVIS_AUDIO_INVALIDATED') {
        violinAudioWarmed = false;
        guitarAudioWarmed = false;
        drumAudioWarmed = false;
      } else if (data.type === 'PIANOVIS_MODELS_INVALIDATED') {
        const nextHash = typeof data.hash === 'string' ? data.hash : '';
        const currentModelsHash = getExpectedModelsHash();
        if (hadInitialController && nextHash && currentModelsHash && nextHash !== currentModelsHash) {
          tryAutoReloadForUpdate(`models:${nextHash}`);
        }
      } else if (data.type === 'PIANOVIS_VERSION_UPDATED') {
        const nextVersion = typeof data.version === 'string' ? data.version : '';
        if (hadInitialController && nextVersion) {
          tryAutoReloadForUpdate(`version:${nextVersion}`);
        }
      }
    });
  }

  let activeRegistration: ServiceWorkerRegistration | null = null;

  const onVisibilityChange = () => {
    if (typeof document === 'undefined' || document.visibilityState !== 'visible') return;
    const now = Date.now();
    if (activeRegistration && now - lastSwUpdateCheckAt >= SW_UPDATE_THROTTLE_MS) {
      lastSwUpdateCheckAt = now;
      activeRegistration.update().catch(() => {
        // Ignore transient update check failures
      });
    }
    if (now - lastManifestSyncAt >= MANIFEST_SYNC_THROTTLE_MS) {
      lastManifestSyncAt = now;
      void requestManifestSync({ force: false, currentPageUrls: lastTrackedPageScoreUrls });
    }
  };

  const doRegister = () => {
    lastSwUpdateCheckAt = Date.now();
    lastManifestSyncAt = Date.now();
    document.addEventListener('visibilitychange', onVisibilityChange);
    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((registration) => {
        activeRegistration = registration;
        void waitBrieflyForServiceWorkerReady(SW_READY_WAIT_MS).then(() =>
          requestManifestSync({ force: true, currentPageUrls: lastTrackedPageScoreUrls }),
        );
      })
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
