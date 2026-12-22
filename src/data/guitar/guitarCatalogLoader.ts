export type GuitarCatalogModule = typeof import('./guitarCatalog');

let cachedCatalogModule: GuitarCatalogModule | null = null;
let pendingCatalogPromise: Promise<GuitarCatalogModule> | null = null;

/**
 * Returns the already-loaded Guitar catalog module synchronously if cached,
 * or `null` before `/guitar` or a `/song/<guitar-slug>` route has loaded it.
 */
export function getCachedGuitarCatalogModule(): GuitarCatalogModule | null {
  return cachedCatalogModule;
}

/**
 * Lazily loads `guitarCatalog` on demand and memoizes the resolved module so
 * the Piano homepage `/` and Violin homepage `/violin` download zero bytes of `guitar-catalog-data`.
 */
export function loadGuitarCatalogModule(): Promise<GuitarCatalogModule> {
  if (cachedCatalogModule) return Promise.resolve(cachedCatalogModule);
  if (!pendingCatalogPromise) {
    pendingCatalogPromise = import('./guitarCatalog')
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
