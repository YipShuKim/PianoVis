import type * as THREE from 'three';
import {
  MODEL_META_URL,
  getExpectedModelsHash,
  isCacheHashFresh,
  writeStoredCacheHash,
} from './assetCacheMeta';

export const DRUM_LEFT_HAND_MODEL_URL = '/models/hands/left.glb';
export const DRUM_RIGHT_HAND_MODEL_URL = '/models/hands/right.glb';
export const DRUM_DRUMMER_MODEL_URL = '/models/drums/drummer.glb';
export const DRUM_HAND_MODEL_URLS = [
  DRUM_LEFT_HAND_MODEL_URL,
  DRUM_RIGHT_HAND_MODEL_URL,
] as const;

export const DRUM_MODEL_CACHE_NAME = 'pianovis-models-v2';
export const DRUM_SCORE_CACHE_NAME = 'pianovis-drum-scores-v1';
const SHARED_SCORE_CACHE_NAME = 'pianovis-scores-v1';

export const MAX_DRUM_SCORE_MEMORY_ENTRIES = 64;
export const MAX_DRUM_SCORE_CACHE_ENTRIES = 300;

export interface LoadDrumModelOptions {
  fetchFn?: typeof fetch;
  cachesApi?: CacheStorage | null;
  parseGlb?: (buffer: ArrayBuffer, url: string) => Promise<THREE.Group>;
  forceReload?: boolean;
}

export interface PreloadDrumModelsOptions extends LoadDrumModelOptions {
  saveData?: boolean;
}

export interface LoadDrumScoreOptions {
  fetchFn?: typeof fetch;
  cachesApi?: CacheStorage | null;
}

type GltfLoaderClass = typeof import('three/examples/jsm/loaders/GLTFLoader.js').GLTFLoader;
type SkeletonCloneFn = typeof import('three/examples/jsm/utils/SkeletonUtils.js').clone;

let gltfLoaderClassPromise: Promise<GltfLoaderClass> | null = null;
let skeletonCloneFn: SkeletonCloneFn | null = null;
let skeletonClonePromise: Promise<SkeletonCloneFn> | null = null;
let leftHandTemplate: THREE.Group | null = null;
let leftHandTemplatePromise: Promise<THREE.Group> | null = null;
let rightHandTemplate: THREE.Group | null = null;
let rightHandTemplatePromise: Promise<THREE.Group> | null = null;
let drummerTemplate: THREE.Group | null = null;
let drummerTemplatePromise: Promise<THREE.Group> | null = null;
let inFlightPreloadModelsPromise: Promise<void> | null = null;
let swInvalidationListenerInstalled = false;

const inFlightModelBytes = new Map<string, Promise<ArrayBuffer>>();
const inMemoryScoreLru = new Map<string, unknown>();

interface SharedDrumScoreFlight {
  promise: Promise<unknown>;
  controller: AbortController;
  waiters: number;
}

const inFlightDrumScoreLoads = new Map<string, SharedDrumScoreFlight>();

function isSaveDataConnection(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
  return nav.connection?.saveData === true;
}

function getSafeCachesApi(override?: CacheStorage | null): CacheStorage | null {
  if (override !== undefined) return override;
  try {
    return typeof caches !== 'undefined' ? caches : null;
  } catch {
    return null;
  }
}

function hasActiveServiceWorkerController(): boolean {
  try {
    return (
      typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator &&
      Boolean(navigator.serviceWorker.controller)
    );
  } catch {
    return false;
  }
}

function normalizeAssetPathname(rawUrl: string): string {
  try {
    const base =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://piano.ypw.io';
    return new URL(rawUrl, base).pathname;
  } catch {
    return String(rawUrl || '').split(/[?#]/, 1)[0];
  }
}

function extractDirectoryPath(url: string): string {
  const pathname = normalizeAssetPathname(url);
  const slashIdx = pathname.lastIndexOf('/');
  return slashIdx >= 0 ? pathname.slice(0, slashIdx + 1) : '/';
}

function createAbortError(): Error {
  if (typeof DOMException !== 'undefined') {
    return new DOMException('Aborted', 'AbortError');
  }
  const err = new Error('Aborted');
  err.name = 'AbortError';
  return err;
}

function looksLikeHtmlPayload(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength === 0) return false;
  const head = new Uint8Array(buffer, 0, Math.min(32, buffer.byteLength));
  let ascii = '';
  for (let i = 0; i < head.length; i += 1) {
    const ch = head[i];
    if (ch === 0x20 || ch === 0x09 || ch === 0x0a || ch === 0x0d) {
      if (ascii.length === 0) continue;
    }
    ascii += String.fromCharCode(ch);
    if (ascii.length >= 16) break;
  }
  const lower = ascii.toLowerCase();
  return lower.startsWith('<!doctype') || lower.startsWith('<html');
}

function isValidBinaryGlbResponse(response: Response): boolean {
  if (!response || !response.ok || response.status !== 200) return false;
  const ct = (response.headers.get('content-type') || '').toLowerCase();
  return !ct.includes('text/html');
}

function isValidJsonScoreResponse(response: Response): boolean {
  if (!response || !response.ok || response.status !== 200) return false;
  const ct = (response.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('text/html')) return false;
  return !ct || ct.includes('json') || ct.includes('octet-stream');
}

function loadSkeletonCloneFn(): Promise<SkeletonCloneFn> {
  if (skeletonCloneFn) {
    return Promise.resolve(skeletonCloneFn);
  }
  if (!skeletonClonePromise) {
    skeletonClonePromise = import('three/examples/jsm/utils/SkeletonUtils.js')
      .then((mod) => {
        skeletonCloneFn = mod.clone;
        return mod.clone;
      })
      .catch((err) => {
        skeletonClonePromise = null;
        throw err;
      });
  }
  return skeletonClonePromise;
}

function loadGltfLoaderClass(): Promise<GltfLoaderClass> {
  if (!gltfLoaderClassPromise) {
    gltfLoaderClassPromise = import('three/examples/jsm/loaders/GLTFLoader.js')
      .then((mod) => mod.GLTFLoader)
      .catch((err) => {
        gltfLoaderClassPromise = null;
        throw err;
      });
  }
  return gltfLoaderClassPromise;
}

function markSharedTemplateResources(template: THREE.Group): void {
  template.userData = {
    ...template.userData,
    pianovisSharedTemplate: true,
  };

  template.traverse((node) => {
    const maybeMesh = node as THREE.Mesh;
    if (maybeMesh.geometry) {
      maybeMesh.geometry.userData = {
        ...maybeMesh.geometry.userData,
        pianovisSharedResource: true,
      };
    }
    if (!maybeMesh.material) return;
    const materials = Array.isArray(maybeMesh.material)
      ? maybeMesh.material
      : [maybeMesh.material];
    for (const mat of materials) {
      if (!mat) continue;
      mat.userData = {
        ...mat.userData,
        pianovisSharedResource: true,
      };
      for (const value of Object.values(mat)) {
        if (
          value &&
          typeof value === 'object' &&
          (value as THREE.Texture).isTexture === true
        ) {
          const tex = value as THREE.Texture;
          tex.userData = {
            ...tex.userData,
            pianovisSharedResource: true,
          };
        }
      }
    }
  });
}

async function parseGlbBufferDefault(buffer: ArrayBuffer, url: string): Promise<THREE.Group> {
  const GLTFLoader = await loadGltfLoaderClass();
  const basePath = extractDirectoryPath(url);
  return new Promise<THREE.Group>((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.parse(
      buffer,
      basePath,
      (gltf) => {
        markSharedTemplateResources(gltf.scene);
        resolve(gltf.scene);
      },
      (err) => {
        reject(err instanceof Error ? err : new Error(String(err)));
      },
    );
  });
}

async function fetchModelBytesCached(
  url: string,
  options?: LoadDrumModelOptions,
): Promise<ArrayBuffer> {
  const pathname = normalizeAssetPathname(url);
  const forceReload = Boolean(options?.forceReload);
  if (!forceReload) {
    const existingFlight = inFlightModelBytes.get(pathname);
    if (existingFlight) {
      return existingFlight;
    }
  }

  const task = (async (): Promise<ArrayBuffer> => {
    const cachesApi = getSafeCachesApi(options?.cachesApi);
    const expectedModelsHash = getExpectedModelsHash();
    let cache = cachesApi
      ? await cachesApi.open(DRUM_MODEL_CACHE_NAME).catch(() => null)
      : null;

    if (cache && !forceReload) {
      const fresh = await isCacheHashFresh(cache, MODEL_META_URL, expectedModelsHash);
      if (!fresh && cachesApi) {
        await cachesApi.delete(DRUM_MODEL_CACHE_NAME).catch(() => {});
        cache = await cachesApi.open(DRUM_MODEL_CACHE_NAME).catch(() => null);
      } else {
        const cachedRes =
          (await cache.match(pathname).catch(() => undefined)) ??
          (pathname !== url ? await cache.match(url).catch(() => undefined) : undefined);
        if (cachedRes && isValidBinaryGlbResponse(cachedRes)) {
          const cachedBuf = await cachedRes.arrayBuffer();
          if (cachedBuf.byteLength > 0 && !looksLikeHtmlPayload(cachedBuf)) {
            return cachedBuf;
          }
        }
      }
    }

    const fetchFn = options?.fetchFn ?? (typeof fetch === 'function' ? fetch : undefined);
    if (!fetchFn) {
      throw new Error(`Fetch unavailable for 3D model: ${pathname}`);
    }

    const response = await fetchFn(url, {
      cache: forceReload ? 'reload' : 'no-cache',
      credentials: 'same-origin',
    });
    if (!isValidBinaryGlbResponse(response)) {
      throw new Error(`Failed to fetch 3D model ${pathname} (HTTP ${response?.status ?? 0})`);
    }

    const contentType = response.headers.get('content-type') || 'model/gltf-binary';
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength === 0 || looksLikeHtmlPayload(buffer)) {
      throw new Error(`Invalid binary GLB payload for ${pathname}`);
    }

    if (cache && !hasActiveServiceWorkerController()) {
      await cache
        .put(
          pathname,
          new Response(buffer.slice(0), {
            status: 200,
            headers: { 'Content-Type': contentType },
          }),
        )
        .catch(() => {
          // Ignore CacheStorage quota or private-browsing write errors
        });
      await writeStoredCacheHash(cache, MODEL_META_URL, expectedModelsHash);
    }

    return buffer;
  })();

  inFlightModelBytes.set(pathname, task);
  const cleanup = () => {
    if (inFlightModelBytes.get(pathname) === task) {
      inFlightModelBytes.delete(pathname);
    }
  };
  task.then(cleanup, cleanup);
  return task;
}

async function loadModelTemplateOnce(
  url: string,
  options?: LoadDrumModelOptions,
): Promise<THREE.Group> {
  ensureServiceWorkerCacheInvalidationListener();
  const buffer = await fetchModelBytesCached(url, options);
  const parser = options?.parseGlb ?? parseGlbBufferDefault;
  const scene = await parser(buffer, url);
  markSharedTemplateResources(scene);
  return scene;
}

/**
 * Returns true if a geometry, texture, or material belongs to a singleton cached 3D model template
 * and must not be disposed when unmounting an individual stage instance.
 */
export function isSharedDrumResource(
  resource: { userData?: Record<string, unknown> } | null | undefined,
): boolean {
  return Boolean(resource?.userData?.pianovisSharedResource);
}

function cloneSingleMaterial<M extends THREE.Material>(material: M): M {
  const cloned = material.clone() as M;
  cloned.userData = {
    ...material.userData,
    pianovisSharedResource: false,
    pianovisClonedMaterial: true,
  };
  return cloned;
}

/**
 * Clones a cached skinned hand GLB template (`left.glb` / `right.glb`) via lazily loaded
 * `SkeletonUtils.clone` so each mounted drum stage receives independent bones, `Skeleton`,
 * and `Material` instances while sharing GPU `BufferGeometry` and `Texture` resources.
 */
export function cloneSkinnedModelSharingResources(group: THREE.Group): THREE.Group {
  if (!skeletonCloneFn) {
    throw new Error('SkeletonUtils not loaded; await getCachedDrumHandTemplate() first.');
  }
  const cloned = skeletonCloneFn(group) as THREE.Group;
  cloned.userData = {
    ...group.userData,
    pianovisSharedTemplate: false,
    pianovisClonedInstance: true,
  };

  cloned.traverse((node) => {
    const maybeMesh = node as THREE.Mesh;
    if (!maybeMesh.material) return;
    if (Array.isArray(maybeMesh.material)) {
      maybeMesh.material = maybeMesh.material.map((mat) =>
        mat ? cloneSingleMaterial(mat) : mat,
      );
    } else {
      maybeMesh.material = cloneSingleMaterial(maybeMesh.material);
    }
  });

  return cloned;
}

/**
 * Fetches `/models/hands/left.glb` or `/models/hands/right.glb` from `pianovis-models-v2`
 * CacheStorage (validating against HTML payloads) and parses it once into a singleton template.
 */
export function getCachedDrumHandTemplate(
  hand: 'left' | 'right',
  options?: LoadDrumModelOptions,
): Promise<THREE.Group> {
  const isLeft = hand === 'left';
  const existing = isLeft ? leftHandTemplate : rightHandTemplate;
  if (existing) {
    return Promise.resolve(existing);
  }
  const existingPromise = isLeft ? leftHandTemplatePromise : rightHandTemplatePromise;
  if (existingPromise) {
    return existingPromise;
  }

  const url = isLeft ? DRUM_LEFT_HAND_MODEL_URL : DRUM_RIGHT_HAND_MODEL_URL;
  const promise = Promise.all([loadSkeletonCloneFn(), loadModelTemplateOnce(url, options)])
    .then(([, tpl]) => {
      if (isLeft) leftHandTemplate = tpl;
      else rightHandTemplate = tpl;
      return tpl;
    })
    .catch((err) => {
      if (isLeft && leftHandTemplatePromise === promise) leftHandTemplatePromise = null;
      if (!isLeft && rightHandTemplatePromise === promise) rightHandTemplatePromise = null;
      throw err;
    });

  if (isLeft) leftHandTemplatePromise = promise;
  else rightHandTemplatePromise = promise;
  return promise;
}

/**
 * Clears the cached drummer singleton template, in-flight request, and CacheStorage entry
 * for `/models/drums/drummer.glb` so the next load fetches a fresh binary from the network.
 */
export async function invalidateDrummerModelCache(
  cachesApiOverride?: CacheStorage | null,
): Promise<void> {
  drummerTemplate = null;
  drummerTemplatePromise = null;
  inFlightModelBytes.delete(normalizeAssetPathname(DRUM_DRUMMER_MODEL_URL));
  const cachesApi = getSafeCachesApi(cachesApiOverride);
  if (!cachesApi) return;
  try {
    const cache = await cachesApi.open(DRUM_MODEL_CACHE_NAME);
    await cache.delete(normalizeAssetPathname(DRUM_DRUMMER_MODEL_URL));
  } catch {
    // Ignore restricted CacheStorage errors
  }
}

/**
 * Fetches `/models/drums/drummer.glb` from `pianovis-models-v2` CacheStorage
 * (validating against HTML payloads) and parses it once into a singleton template.
 */
export function getCachedDrummerTemplate(
  options?: LoadDrumModelOptions,
): Promise<THREE.Group> {
  const forceReload = Boolean(options?.forceReload);
  if (!forceReload) {
    if (drummerTemplate) {
      return Promise.resolve(drummerTemplate);
    }
    if (drummerTemplatePromise) {
      return drummerTemplatePromise;
    }
  }

  const promise = Promise.all([
    loadSkeletonCloneFn(),
    loadModelTemplateOnce(DRUM_DRUMMER_MODEL_URL, options),
  ])
    .then(([, tpl]) => {
      drummerTemplate = tpl;
      return tpl;
    })
    .catch((err) => {
      if (drummerTemplatePromise === promise) drummerTemplatePromise = null;
      throw err;
    });

  drummerTemplatePromise = promise;
  return promise;
}

export function areDrumModelsCached(): boolean {
  return Boolean(drummerTemplate);
}

/**
 * Deduplicated, silent background preloader for the full seated drummer GLB model.
 */
export function preloadDrumModels(options?: PreloadDrumModelsOptions): Promise<void> {
  const saveData = options?.saveData ?? isSaveDataConnection();
  if (saveData || areDrumModelsCached()) {
    return Promise.resolve();
  }
  if (inFlightPreloadModelsPromise) {
    return inFlightPreloadModelsPromise;
  }

  const task: Promise<void> = getCachedDrummerTemplate(options)
    .then(
      () => undefined,
      () => {
        // Silent background warmup: ignore SSR, offline, or transient fetch errors
      },
    )
    .finally(() => {
      if (inFlightPreloadModelsPromise === task) {
        inFlightPreloadModelsPromise = null;
      }
    });

  inFlightPreloadModelsPromise = task;
  return task;
}

function getFromMemoryScoreLru(pathname: string): { hit: true; value: unknown } | { hit: false } {
  if (!inMemoryScoreLru.has(pathname)) {
    return { hit: false };
  }
  const value = inMemoryScoreLru.get(pathname);
  inMemoryScoreLru.delete(pathname);
  inMemoryScoreLru.set(pathname, value);
  return { hit: true, value };
}

function putInMemoryScoreLru(pathname: string, value: unknown): void {
  if (inMemoryScoreLru.has(pathname)) {
    inMemoryScoreLru.delete(pathname);
  }
  inMemoryScoreLru.set(pathname, value);
  while (inMemoryScoreLru.size > MAX_DRUM_SCORE_MEMORY_ENTRIES) {
    const oldestKey = inMemoryScoreLru.keys().next().value;
    if (oldestKey === undefined) break;
    inMemoryScoreLru.delete(oldestKey);
  }
}

async function putDrumScoreCacheBounded(
  cache: Cache,
  pathname: string,
  rawJsonText: string,
): Promise<void> {
  try {
    await cache.put(
      pathname,
      new Response(rawJsonText, {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      }),
    );
    const keys = await cache.keys();
    if (keys.length > MAX_DRUM_SCORE_CACHE_ENTRIES) {
      const excess = keys.length - MAX_DRUM_SCORE_CACHE_ENTRIES;
      for (let i = 0; i < excess; i += 1) {
        if (new URL(keys[i].url).pathname === pathname) continue;
        await cache.delete(keys[i]);
      }
    }
  } catch {
    // Ignore CacheStorage quota or permission errors
  }
}

/**
 * Evicts specific invalidated drum score URLs (or all entries if omitted) from the
 * 64-entry in-memory LRU and `pianovis-drum-scores-v1` CacheStorage bucket.
 */
export function invalidateDrumScoreCache(
  urls?: readonly string[],
  cachesApiOverride?: CacheStorage | null,
): number {
  const cachesApi = getSafeCachesApi(cachesApiOverride);
  if (!urls || urls.length === 0) {
    const count = inMemoryScoreLru.size;
    inMemoryScoreLru.clear();
    if (cachesApi) {
      void cachesApi.delete(DRUM_SCORE_CACHE_NAME).catch(() => {});
    }
    return count;
  }

  let removed = 0;
  const targetPathnames: string[] = [];
  for (const rawUrl of urls) {
    if (!rawUrl) continue;
    const pathname = normalizeAssetPathname(rawUrl);
    targetPathnames.push(pathname);
    if (inMemoryScoreLru.delete(pathname)) {
      removed += 1;
    }
  }

  if (cachesApi && targetPathnames.length > 0) {
    void cachesApi
      .open(DRUM_SCORE_CACHE_NAME)
      .then((cache) => Promise.all(targetPathnames.map((p) => cache.delete(p))))
      .catch(() => {});
  }

  return removed;
}

function ensureServiceWorkerCacheInvalidationListener(): void {
  if (swInvalidationListenerInstalled) return;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  swInvalidationListenerInstalled = true;
  try {
    navigator.serviceWorker.addEventListener('message', (event: MessageEvent) => {
      const data = event.data as { type?: unknown; urls?: unknown } | null;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'PIANOVIS_SCORES_INVALIDATED' && Array.isArray(data.urls)) {
        const urls = data.urls.filter((u): u is string => typeof u === 'string' && u.length > 0);
        invalidateDrumScoreCache(urls);
      } else if (data.type === 'PIANOVIS_MODELS_INVALIDATED') {
        leftHandTemplate = null;
        leftHandTemplatePromise = null;
        rightHandTemplate = null;
        rightHandTemplatePromise = null;
        drummerTemplate = null;
        drummerTemplatePromise = null;
      }
    });
  } catch {
    // Ignore restricted ServiceWorker environments
  }
}

/**
 * Loads and parses a drum score JSON using a 2-tier cache:
 * 1. Synchronous-hit in-memory LRU (`MAX_DRUM_SCORE_MEMORY_ENTRIES = 64`)
 * 2. Persistent `CacheStorage` (`pianovis-drum-scores-v1` + SW `pianovis-scores-v1` fallback)
 * 3. Deduplicated network `fetch` fallback
 */
export async function loadDrumScoreJson<T = unknown>(
  scoreUrl: string,
  signal?: AbortSignal,
  options?: LoadDrumScoreOptions,
): Promise<T> {
  ensureServiceWorkerCacheInvalidationListener();
  if (signal?.aborted) {
    throw createAbortError();
  }

  const pathname = normalizeAssetPathname(scoreUrl);
  const memHit = getFromMemoryScoreLru(pathname);
  if (memHit.hit) {
    return memHit.value as T;
  }

  let flight = inFlightDrumScoreLoads.get(pathname);
  if (!flight) {
    const controller = new AbortController();
    const cachesApi = getSafeCachesApi(options?.cachesApi);
    const fetchFn = options?.fetchFn ?? (typeof fetch === 'function' ? fetch : undefined);

    const promise = (async (): Promise<unknown> => {
      const drumCache = cachesApi
        ? await cachesApi.open(DRUM_SCORE_CACHE_NAME).catch(() => null)
        : null;

      if (drumCache) {
        const cached = await drumCache.match(pathname).catch(() => undefined);
        if (cached && isValidJsonScoreResponse(cached)) {
          const parsed = await cached.json();
          putInMemoryScoreLru(pathname, parsed);
          return parsed;
        }
      }

      if (cachesApi) {
        const sharedSwCache = await cachesApi.open(SHARED_SCORE_CACHE_NAME).catch(() => null);
        if (sharedSwCache) {
          const swCached = await sharedSwCache.match(pathname).catch(() => undefined);
          if (swCached && isValidJsonScoreResponse(swCached)) {
            const rawText = await swCached.text();
            const parsed = JSON.parse(rawText);
            if (drumCache) {
              await putDrumScoreCacheBounded(drumCache, pathname, rawText);
            }
            putInMemoryScoreLru(pathname, parsed);
            return parsed;
          }
        }
      }

      if (!fetchFn) {
        throw new Error(`Fetch unavailable for drum score: ${pathname}`);
      }

      const response = await fetchFn(scoreUrl, {
        cache: 'no-cache',
        credentials: 'same-origin',
        signal: controller.signal,
      });
      if (!isValidJsonScoreResponse(response)) {
        throw new Error(`Failed to load drum score ${pathname} (HTTP ${response?.status ?? 0})`);
      }

      const rawText = await response.text();
      const parsed = JSON.parse(rawText);
      if (drumCache) {
        await putDrumScoreCacheBounded(drumCache, pathname, rawText);
      }
      putInMemoryScoreLru(pathname, parsed);
      return parsed;
    })();

    flight = { promise, controller, waiters: 0 };
    inFlightDrumScoreLoads.set(pathname, flight);
    const cleanup = () => {
      if (inFlightDrumScoreLoads.get(pathname) === flight) {
        inFlightDrumScoreLoads.delete(pathname);
      }
    };
    promise.then(cleanup, cleanup);
  }

  const activeFlight = flight;
  activeFlight.waiters += 1;

  if (!signal) {
    try {
      return (await activeFlight.promise) as T;
    } finally {
      activeFlight.waiters = Math.max(0, activeFlight.waiters - 1);
    }
  }

  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const onAbort = () => {
      if (settled) return;
      settled = true;
      activeFlight.waiters = Math.max(0, activeFlight.waiters - 1);
      if (activeFlight.waiters === 0) {
        activeFlight.controller.abort();
      }
      reject(createAbortError());
    };

    if (signal.aborted) {
      onAbort();
      return;
    }

    signal.addEventListener('abort', onAbort, { once: true });
    activeFlight.promise.then(
      (val) => {
        if (settled) return;
        settled = true;
        signal.removeEventListener('abort', onAbort);
        activeFlight.waiters = Math.max(0, activeFlight.waiters - 1);
        resolve(val as T);
      },
      (err) => {
        if (settled) return;
        settled = true;
        signal.removeEventListener('abort', onAbort);
        activeFlight.waiters = Math.max(0, activeFlight.waiters - 1);
        reject(err);
      },
    );
  });
}

export function clearDrumRuntimeCachesForTest(): void {
  leftHandTemplate = null;
  leftHandTemplatePromise = null;
  rightHandTemplate = null;
  rightHandTemplatePromise = null;
  drummerTemplate = null;
  drummerTemplatePromise = null;
  inFlightPreloadModelsPromise = null;
  inFlightModelBytes.clear();
  inMemoryScoreLru.clear();
  for (const flight of inFlightDrumScoreLoads.values()) {
    flight.controller.abort();
  }
  inFlightDrumScoreLoads.clear();
}
