export type DrumCatalogModule = typeof import('./drumCatalog');

let cachedCatalogModule: DrumCatalogModule | null = null;
let pendingCatalogPromise: Promise<DrumCatalogModule> | null = null;

/**
 * Returns the already-loaded Drum catalog module synchronously if cached,
 * or `null` before `/drums` or a `/song/<drum-slug>` route has loaded it.
 */
export function getCachedDrumCatalogModule(): DrumCatalogModule | null {
  return cachedCatalogModule;
}

/**
 * Lazily loads `drumCatalog` on demand and memoizes the resolved module so
 * Piano (`/`), Violin (`/violin`), and Guitar (`/guitar`) download zero bytes of `drum-catalog-data`.
 */
export function loadDrumCatalogModule(): Promise<DrumCatalogModule> {
  if (cachedCatalogModule) return Promise.resolve(cachedCatalogModule);
  if (!pendingCatalogPromise) {
    pendingCatalogPromise = import('./drumCatalog')
      .then((mod) => {
        cachedCatalogModule = mod;
        return mod;
      })
      .catch((err) => {
        pendingCatalogPromise = null;
        throw err;
      });
  }
  return pendingCatalogPromise;
}
