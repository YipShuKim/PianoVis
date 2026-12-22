export const MODEL_META_URL = '/__pianovis_model_meta__';
export const AUDIO_META_URL = '/__pianovis_audio_meta__';

/**
 * Returns the build-time content hash of all `.glb` models under `public/models/`.
 * Returns an empty string outside Vite builds (e.g. Node unit tests).
 */
export function getExpectedModelsHash(): string {
  try {
    return typeof __MODELS_HASH__ === 'string' ? __MODELS_HASH__ : '';
  } catch {
    return '';
  }
}

/**
 * Returns the build-time content hash of all audio files under `public/audio/`.
 * Returns an empty string outside Vite builds (e.g. Node unit tests).
 */
export function getExpectedAudioHash(): string {
  try {
    return typeof __AUDIO_HASH__ === 'string' ? __AUDIO_HASH__ : '';
  } catch {
    return '';
  }
}

export async function readStoredCacheHash(
  cache: Cache,
  metaUrl: string,
): Promise<string | null> {
  try {
    const res = await cache.match(metaUrl);
    if (!res) return null;
    const parsed = (await res.json()) as { hash?: unknown } | null;
    return parsed && typeof parsed.hash === 'string' && parsed.hash ? parsed.hash : null;
  } catch {
    return null;
  }
}

export async function writeStoredCacheHash(
  cache: Cache,
  metaUrl: string,
  hash: string,
): Promise<void> {
  if (!hash) return;
  try {
    await cache.put(
      metaUrl,
      new Response(JSON.stringify({ hash, updatedAt: Date.now() }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  } catch {
    // Ignore storage quota or synthetic test cache errors
  }
}

/**
 * Checks whether a CacheStorage bucket's stored hash matches the expected build hash.
 * When `expectedHash` is empty (e.g. unit tests without Vite defines), treats the cache as valid.
 */
export async function isCacheHashFresh(
  cache: Cache,
  metaUrl: string,
  expectedHash: string,
): Promise<boolean> {
  if (!expectedHash) return true;
  const stored = await readStoredCacheHash(cache, metaUrl);
  return stored === expectedHash;
}
