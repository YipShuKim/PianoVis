import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { build } from 'esbuild';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

async function loadPromoModule() {
  const result = await build({
    absWorkingDir: ROOT,
    stdin: {
      resolveDir: path.join(ROOT, 'src'),
      contents: `export * from './utils/iosAppPromo';`,
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
  });
  const code = Buffer.from(result.outputFiles[0].contents).toString('base64');
  return import(`data:text/javascript;base64,${code}`);
}

const promoPromise = loadPromoModule();

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
  };
}

test('isIosDevice accurately identifies iPhone, iPad, iPadOS desktop-mode, and excludes desktop/Android', async () => {
  const { isIosDevice } = await promoPromise;

  assert.equal(
    isIosDevice({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1',
      platform: 'iPhone',
      maxTouchPoints: 5,
    }),
    true,
  );
  assert.equal(
    isIosDevice({
      userAgent:
        'Mozilla/5.0 (iPad; CPU OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1',
      platform: 'iPad',
      maxTouchPoints: 5,
    }),
    true,
  );
  assert.equal(
    isIosDevice({
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
      platform: 'MacIntel',
      maxTouchPoints: 5,
    }),
    true,
  );
  assert.equal(
    isIosDevice({
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
      platform: 'MacIntel',
      maxTouchPoints: 0,
    }),
    false,
  );
  assert.equal(
    isIosDevice({
      userAgent:
        'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
      platform: 'Linux armv8l',
      maxTouchPoints: 5,
    }),
    false,
  );
  assert.equal(
    isIosDevice({
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      platform: 'Win32',
      maxTouchPoints: 0,
    }),
    false,
  );
  assert.equal(
    isIosDevice({
      userAgent:
        'Mozilla/5.0 (compatible; MSIE 10.0; Windows Phone 8.0; Trident/6.0; IEMobile/10.0; ARM; Touch; iPhone)',
      platform: 'ARM',
      maxTouchPoints: 5,
    }),
    false,
  );
});

test('shouldShowIosAppPromo respects query override and dismissed storage', async () => {
  const {
    IOS_APP_STORE_URL,
    PIANO_DB_PATH,
    PIANO_DB_PUBLIC_URL,
    isIosPromoForcedByQuery,
    readIosPromoDismissed,
    saveIosPromoDismissed,
    shouldShowIosAppPromo,
  } = await promoPromise;

  assert.equal(IOS_APP_STORE_URL, 'https://apps.apple.com/app/id6851771082');
  assert.equal(PIANO_DB_PATH, '/data.pianodb');
  assert.equal(PIANO_DB_PUBLIC_URL, 'https://piano.ypw.io/data.pianodb');

  const iphone = {
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X)',
    platform: 'iPhone',
    maxTouchPoints: 5,
  };
  const desktop = {
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
    platform: 'MacIntel',
    maxTouchPoints: 0,
  };

  assert.equal(isIosPromoForcedByQuery('?ios-promo=1'), true);
  assert.equal(isIosPromoForcedByQuery('?foo=bar&ios-promo=1'), true);
  assert.equal(isIosPromoForcedByQuery('?ios-promo=0'), false);
  assert.equal(isIosPromoForcedByQuery(''), false);

  assert.equal(shouldShowIosAppPromo({ navigator: desktop, search: '', dismissed: false }), false);
  assert.equal(shouldShowIosAppPromo({ navigator: desktop, search: '?ios-promo=1', dismissed: true }), true);
  assert.equal(shouldShowIosAppPromo({ navigator: iphone, search: '', dismissed: false }), true);
  assert.equal(shouldShowIosAppPromo({ navigator: iphone, search: '', dismissed: true }), false);

  const storage = createMemoryStorage();
  assert.equal(readIosPromoDismissed(storage), false);
  saveIosPromoDismissed(storage);
  assert.equal(readIosPromoDismissed(storage), true);
});

test('public/sw.js bypasses /data.pianodb, /library/*, and standalone HTML docs', () => {
  const swSource = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
  const listeners = new Map();
  const sandbox = {
    URL,
    Headers,
    Response,
    Request,
    Set,
    Map,
    Promise,
    Date,
    Math,
    console,
    setTimeout,
    clearTimeout,
    AbortController,
    self: {
      location: { origin: 'https://piano.ypw.io' },
      addEventListener(type, fn) {
        listeners.set(type, fn);
      },
      skipWaiting() {},
      clients: { claim: async () => {} },
    },
    caches: {
      open: async () => ({
        match: async () => undefined,
        put: async () => {},
        delete: async () => false,
        keys: async () => [],
      }),
      keys: async () => [],
      delete: async () => false,
    },
    fetch: async () => {
      throw new Error('fetch should not be called for bypassed paths');
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(swSource, sandbox);

  const fetchListener = listeners.get('fetch');
  assert.equal(typeof fetchListener, 'function');

  const bypassedPaths = [
    '/data.pianodb',
    '/library/pianovis-full.sqlite',
    '/library/manifest.json',
    '/custom-pack.pianodb',
    '/backup.sqlite',
    '/archive.db',
    '/support.html',
    '/privacy-policy.html',
  ];

  for (const p of bypassedPaths) {
    let responded = false;
    fetchListener({
      request: {
        method: 'GET',
        mode: 'navigate',
        url: `https://piano.ypw.io${p}`,
      },
      respondWith() {
        responded = true;
      },
      waitUntil() {},
    });
    assert.equal(responded, false, `Expected SW to bypass ${p}`);
  }

  let rootResponded = false;
  fetchListener({
    request: {
      method: 'GET',
      mode: 'navigate',
      url: 'https://piano.ypw.io/',
    },
    respondWith(promise) {
      rootResponded = true;
      promise.catch(() => {});
    },
    waitUntil() {},
  });
  assert.equal(rootResponded, true, 'Expected SW to still handle root navigation');
});

test('HomePage exposes permanent top-right App button and IosAppModal for all devices', () => {
  const homeSrc = fs.readFileSync(path.join(ROOT, 'src/components/HomePage.tsx'), 'utf8');
  const bannerSrc = fs.readFileSync(path.join(ROOT, 'src/components/IosAppBanner.tsx'), 'utf8');
  assert.ok(homeSrc.includes('data-testid="ios-app-header-btn"'), 'HomePage must render permanent top-right App button');
  assert.ok(homeSrc.includes('<IosAppModal'), 'HomePage must mount IosAppModal');
  assert.ok(bannerSrc.includes('export const IosAppModal'), 'IosAppBanner must export IosAppModal');
  assert.ok(bannerSrc.includes('role="dialog"'), 'IosAppModal must expose dialog role');
});
