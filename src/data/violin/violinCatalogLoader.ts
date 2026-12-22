export type ViolinCatalogModule = typeof import('./violinCatalog');

let cachedCatalogModule: ViolinCatalogModule | null = null;
let pendingCatalogPromise: Promise<ViolinCatalogModule> | null = null;

/**
 * Returns the already-loaded Violin catalog module synchronously if cached,
 * or `null` before `/violin` or a `/song/<violin-slug>` route has loaded it.
 */
export function getCachedViolinCatalogModule(): ViolinCatalogModule | null {
  return cachedCatalogModule;
}

/**
 * Lazily loads `violinCatalog` on demand and memoizes the resolved module so
 * the Piano homepage `/` downloads zero bytes of `violin-catalog-data`.
 */
export function loadViolinCatalogModule(): Promise<ViolinCatalogModule> {
  if (cachedCatalogModule) return Promise.resolve(cachedCatalogModule);
  if (!pendingCatalogPromise) {
    pendingCatalogPromise = import('./violinCatalog')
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
