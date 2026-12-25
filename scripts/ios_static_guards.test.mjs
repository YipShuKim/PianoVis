import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function readRepoFile(relPath) {
  const fullPath = path.join(ROOT, relPath);
  assert.ok(fs.existsSync(fullPath), `Expected file to exist: ${relPath}`);
  return fs.readFileSync(fullPath, 'utf8');
}

test('ICloudSyncManager preserves .icloud stubs, monitors both scopes, and stores internal state under SyncData', () => {
  const src = readRepoFile('ios/PianoVis/Sources/Data/ICloudSyncManager.swift');

  assert.equal(
    src.includes('.skipsHiddenFiles'),
    false,
    'ICloudSyncManager.swift must not pass .skipsHiddenFiles so hidden .icloud stubs remain visible',
  );
  assert.ok(
    src.includes('NSMetadataQueryUbiquitousDocumentsScope'),
    'ICloudSyncManager.swift must monitor NSMetadataQueryUbiquitousDocumentsScope',
  );
  assert.ok(
    src.includes('NSMetadataQueryUbiquitousDataScope'),
    'ICloudSyncManager.swift must monitor NSMetadataQueryUbiquitousDataScope',
  );
  assert.ok(
    src.includes('appendingPathComponent("SyncData", isDirectory: true)'),
    'ICloudSyncManager.swift must store internal sync state under SyncData',
  );

  // Never create internal Library or ImportedMIDI directories under public Documents/.
  assert.doesNotMatch(
    src,
    /createDirectory\(\s*at:\s*docsURL\.appendingPathComponent\(\s*"(?:Library|ImportedMIDI)"/,
    'ICloudSyncManager.swift must not create Documents/Library or Documents/ImportedMIDI',
  );
  assert.doesNotMatch(
    src,
    /createDirectory\(\s*at:\s*legacy(?:Library|Midi)Dir/,
    'ICloudSyncManager.swift must not create legacy Documents/Library or Documents/ImportedMIDI directories',
  );
});

test('PianoVisApp keeps HomeView mounted in a ZStack and avoids scale transition on VisualizerView', () => {
  const src = readRepoFile('ios/PianoVis/Sources/App/PianoVisApp.swift');

  assert.match(
    src,
    /ZStack\s*\{[\s\S]*HomeView\(appVM:\s*appVM\)[\s\S]*if\s+let\s+song\s*=\s*appVM\.selectedSong\s*\{[\s\S]*VisualizerView\(/,
    'PianoVisApp.swift must keep HomeView persistent inside a ZStack behind VisualizerView',
  );
  assert.equal(
    src.includes('.scale(scale:'),
    false,
    'PianoVisApp.swift must not apply a .scale(scale:) transition on VisualizerView',
  );
});

test('VisualizerView reads bottom safe area synchronously and prepares back navigation without premature teardown', () => {
  const src = readRepoFile('ios/PianoVis/Sources/Views/VisualizerView.swift');

  assert.doesNotMatch(
    src,
    /@State\s+private\s+var\s+realBottomSafeInset/,
    'VisualizerView.swift must not store realBottomSafeInset in @State (causes frame-0 inset lag)',
  );
  assert.match(
    src,
    /let\s+realBottomSafeInset\s*=\s*safeProxy\.safeAreaInsets\.bottom/,
    'VisualizerView.swift must read safeProxy.safeAreaInsets.bottom synchronously',
  );

  const backButtonMatch = src.match(
    /Button\s*\{([\s\S]{0,220}?onBack\(\)[\s\S]{0,60}?)\}\s*label:\s*\{[\s\S]{0,300}chevron\.left/,
  );
  assert.ok(backButtonMatch, 'Could not locate VisualizerView back button action');
  const backActionBody = backButtonMatch[1];
  assert.ok(
    backActionBody.includes('prepareForBack()'),
    'VisualizerView back button must call prepareForBack() before onBack()',
  );
  assert.equal(
    backActionBody.includes('teardown()'),
    false,
    'VisualizerView back button must not call teardown() before onBack() (defer to onDisappear)',
  );
});

test('PianoStage3DView avoids hardcoded portrait viewport, primes viewport in makeUIView, and snaps camera with zero duration', () => {
  const src = readRepoFile('ios/PianoVis/Sources/Scene3D/PianoStage3DView.swift');

  assert.doesNotMatch(
    src,
    /CGSize\(\s*width:\s*390\s*,\s*height:\s*844\s*\)/,
    'PianoStage3DView.swift must not contain hardcoded CGSize(width: 390, height: 844) default viewport',
  );

  const makeUIViewMatch = src.match(/func\s+makeUIView\([\s\S]*?\n    \}/);
  assert.ok(makeUIViewMatch, 'Could not locate PianoStage3DView.makeUIView');
  assert.ok(
    makeUIViewMatch[0].includes('primeInitialViewport('),
    'PianoStage3DView.makeUIView must call primeInitialViewport(...)',
  );

  assert.match(
    src,
    /SCNTransaction\.begin\(\)\s+SCNTransaction\.animationDuration\s*=\s*0[\s\S]{0,220}cameraNode\.simdPosition\s*=\s*currentCamPos/,
    'PianoStage3DView.swift must wrap camera position snaps in SCNTransaction.animationDuration = 0',
  );
});

test('User-facing iOS library UI and pack metadata omit forbidden library labels', () => {
  const forbiddenTerms = ['完整曲库', 'Full Library', '公有领域', 'Public Domain'];

  const swiftTargets = [
    'ios/PianoVis/Sources/Views/LibraryManagerSheet.swift',
    'ios/PianoVis/Sources/Views/SettingsSheet.swift',
    'ios/PianoVis/Sources/Data/SongDatabase.swift',
    'ios/PianoVis/Sources/Data/LibraryManager.swift',
  ];

  for (const relPath of swiftTargets) {
    const src = readRepoFile(relPath);
    for (const term of forbiddenTerms) {
      assert.equal(
        src.includes(term),
        false,
        `${relPath} must not contain user-facing forbidden term "${term}"`,
      );
    }
  }

  const exporterSrc = readRepoFile('ios/scripts/export_native_resources.mjs');
  for (const term of ['完整曲库', 'Full Library', '公有领域']) {
    assert.equal(
      exporterSrc.includes(term),
      false,
      `ios/scripts/export_native_resources.mjs must not contain forbidden term "${term}"`,
    );
  }

  const editionMetaMatch = exporterSrc.match(/const\s+EDITION_META\s*=\s*\{[\s\S]*?\n\};/);
  assert.ok(editionMetaMatch, 'Could not locate EDITION_META in ios/scripts/export_native_resources.mjs');
  for (const term of forbiddenTerms) {
    assert.equal(
      editionMetaMatch[0].includes(term),
      false,
      `EDITION_META in export_native_resources.mjs must not contain "${term}"`,
    );
  }
});

test('iOS entitlements and Info.plist declare iCloud Drive container and CloudDocuments', () => {
  const entitlements = readRepoFile('ios/PianoVis/PianoVis.entitlements');
  assert.ok(
    entitlements.includes('iCloud.com.ypw.pianovis'),
    'PianoVis.entitlements must declare iCloud.com.ypw.pianovis',
  );
  assert.ok(
    entitlements.includes('CloudDocuments'),
    'PianoVis.entitlements must declare CloudDocuments service',
  );

  const infoPlist = readRepoFile('ios/PianoVis/Info.plist');
  assert.ok(
    infoPlist.includes('<key>NSUbiquitousContainers</key>'),
    'Info.plist must declare NSUbiquitousContainers',
  );
  assert.ok(
    infoPlist.includes('<key>iCloud.com.ypw.pianovis</key>'),
    'Info.plist NSUbiquitousContainers must include iCloud.com.ypw.pianovis',
  );
});

test('Release build pipeline exports and audits the iOS SQLite library and manifest', () => {
  const pkg = JSON.parse(readRepoFile('package.json'));
  assert.ok(
    typeof pkg.scripts?.build === 'string' && pkg.scripts.build.includes('export:ios-library'),
    'package.json "build" script must invoke export:ios-library',
  );
  assert.ok(
    typeof pkg.scripts?.['export:ios-library'] === 'string'
      && pkg.scripts['export:ios-library'].includes('dist/library/pianovis-full.sqlite')
      && pkg.scripts['export:ios-library'].includes('dist/library/manifest.json'),
    'package.json "export:ios-library" must produce dist/library/pianovis-full.sqlite and dist/library/manifest.json',
  );

  const auditSrc = readRepoFile('scripts/audit_dist_release.mjs');
  assert.ok(
    auditSrc.includes("path.join(LIBRARY_DIR, 'manifest.json')")
      || auditSrc.includes('dist/library/manifest.json'),
    'scripts/audit_dist_release.mjs must check dist/library/manifest.json',
  );
  assert.ok(
    auditSrc.includes('pianovis-full.sqlite'),
    'scripts/audit_dist_release.mjs must check pianovis-full.sqlite',
  );
});

test('iOS background audio mode, Metal background pause, and Control Center remote commands are wired', () => {
  const infoPlist = readRepoFile('ios/PianoVis/Info.plist');
  assert.match(
    infoPlist,
    /<key>UIBackgroundModes<\/key>\s*<array>[\s\S]*?<string>audio<\/string>[\s\S]*?<\/array>/,
    'Info.plist must declare UIBackgroundModes containing audio',
  );

  const nowPlaying = readRepoFile('ios/PianoVis/Sources/Audio/NowPlayingManager.swift');
  for (const symbol of [
    'MPNowPlayingInfoCenter',
    'MPRemoteCommandCenter',
    'playCommand',
    'pauseCommand',
    'togglePlayPauseCommand',
    'nextTrackCommand',
    'previousTrackCommand',
  ]) {
    assert.ok(
      nowPlaying.includes(symbol),
      `NowPlayingManager.swift must reference ${symbol}`,
    );
  }

  const stage = readRepoFile('ios/PianoVis/Sources/Scene3D/PianoStage3DView.swift');
  assert.ok(
    stage.includes('didEnterBackgroundNotification'),
    'PianoStage3DView.swift must pause Metal rendering on didEnterBackgroundNotification',
  );

  const sheet = readRepoFile('ios/PianoVis/Sources/Views/SheetMusicView.swift');
  assert.ok(
    sheet.includes('didEnterBackgroundNotification'),
    'SheetMusicView.swift must pause CADisplayLink on didEnterBackgroundNotification',
  );
});

function listFilesRecursive(relDir, extension) {
  const startDir = path.join(ROOT, relDir);
  const results = [];
  const stack = [startDir];
  while (stack.length > 0) {
    const current = stack.pop();
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (entry.isFile() && entry.name.endsWith(extension)) {
        results.push(path.relative(ROOT, fullPath));
      }
    }
  }
  return results.sort();
}

function readRepoBuffer(relPath) {
  const fullPath = path.join(ROOT, relPath);
  assert.ok(fs.existsSync(fullPath), `Expected file to exist: ${relPath}`);
  return fs.readFileSync(fullPath);
}

function extractLangSection(html, langId, relPath) {
  const pattern = new RegExp(`<section[^>]*\\bid="${langId}"[^>]*>([\\s\\S]*?)<\\/section>`);
  const match = html.match(pattern);
  assert.ok(match, `Could not locate <section id="${langId}"> in ${relPath}`);
  return match[1];
}

test('No Swift source under ios/PianoVis/Sources/ references SCORE_SOURCES.md', () => {
  const swiftFiles = listFilesRecursive('ios/PianoVis/Sources', '.swift');
  assert.ok(swiftFiles.length > 0, 'Expected Swift source files under ios/PianoVis/Sources');
  for (const relPath of swiftFiles) {
    const src = readRepoFile(relPath);
    assert.equal(
      src.includes('SCORE_SOURCES.md'),
      false,
      `${relPath} must not reference SCORE_SOURCES.md`,
    );
  }
});

test('App Store and public privacy/support HTML pages match byte-for-byte with contact email and bilingual iCloud disclosures', () => {
  const pairs = [
    {
      appstorePath: 'ios/appstore/privacy-policy.html',
      publicPath: 'public/privacy-policy.html',
      zhCheck: (section) => section.includes('iCloud.com.ypw.pianovis'),
      enCheck: (section) => section.includes('iCloud.com.ypw.pianovis'),
      requirementLabel: 'iCloud.com.ypw.pianovis',
    },
    {
      appstorePath: 'ios/appstore/support.html',
      publicPath: 'public/support.html',
      zhCheck: (section) => /iCloud\s*云?同步/i.test(section),
      enCheck: (section) => /iCloud\s+sync/i.test(section),
      requirementLabel: 'iCloud sync',
    },
  ];

  for (const { appstorePath, publicPath, zhCheck, enCheck, requirementLabel } of pairs) {
    const appstoreBuf = readRepoBuffer(appstorePath);
    const publicBuf = readRepoBuffer(publicPath);
    assert.equal(
      appstoreBuf.equals(publicBuf),
      true,
      `${appstorePath} must byte-match ${publicPath}`,
    );

    const html = appstoreBuf.toString('utf8');
    assert.ok(
      html.includes('ypw@dlcv.ai'),
      `${appstorePath} must contain contact email ypw@dlcv.ai`,
    );
    assert.equal(
      html.includes('YOUR_EMAIL@example.com'),
      false,
      `${appstorePath} must not contain placeholder YOUR_EMAIL@example.com`,
    );

    const zhSection = extractLangSection(html, 'zh', appstorePath);
    const enSection = extractLangSection(html, 'en', appstorePath);
    assert.ok(
      zhCheck(zhSection),
      `${appstorePath} zh section must reference ${requirementLabel}`,
    );
    assert.ok(
      enCheck(enSection),
      `${appstorePath} en section must reference ${requirementLabel}`,
    );
  }
});

test('APP_STORE_METADATA.md lists live privacy/support URLs, contact email, and UIBackgroundModes', () => {
  const relPath = 'ios/appstore/APP_STORE_METADATA.md';
  const src = readRepoFile(relPath);
  for (const required of [
    'https://piano.ypw.io/privacy-policy.html',
    'https://piano.ypw.io/support.html',
    'ypw@dlcv.ai',
    'UIBackgroundModes',
  ]) {
    assert.ok(
      src.includes(required),
      `${relPath} must contain ${required}`,
    );
  }
});

test('Info.plist declares literal CFBundlePackageType APPL for App Store validation', () => {
  const infoPlist = readRepoFile('ios/PianoVis/Info.plist');
  assert.match(
    infoPlist,
    /<key>CFBundlePackageType<\/key>\s*<string>APPL<\/string>/,
    'ios/PianoVis/Info.plist must declare literal <string>APPL</string> for CFBundlePackageType',
  );
  assert.equal(
    infoPlist.includes('$(PRODUCT_PACKAGE_TYPE)'),
    false,
    'ios/PianoVis/Info.plist must not rely on $(PRODUCT_PACKAGE_TYPE) which expands empty during archive export',
  );
});

test('HomeView isolates search TextField from keyboard layout thrashing and CatalogOrdering avoids eager ICU title comparisons', () => {
  const home = readRepoFile('ios/PianoVis/Sources/Views/HomeView.swift');
  assert.ok(
    home.includes('.ignoresSafeArea(.keyboard'),
    'HomeView.swift must ignore keyboard safe area on the outer GeometryReader to prevent layout class flips during IME typing',
  );
  assert.equal(
    home.includes('text: $appVM.searchQuery'),
    false,
    'HomeView.swift must bind TextField to a debounced local draft instead of $appVM.searchQuery',
  );

  const ordering = readRepoFile('ios/PianoVis/Sources/Data/CatalogOrdering.swift');
  const sortBody = ordering.match(/static func sortEntries[\s\S]*?switch sortBy \{/);
  assert.ok(sortBody, 'Could not locate sortEntries header in CatalogOrdering.swift');
  assert.equal(
    sortBody[0].includes('localizedCaseInsensitiveCompare'),
    false,
    'CatalogOrdering.sortEntries must not compute localizedCaseInsensitiveCompare eagerly before switch sortBy',
  );
});

test('iOS app stays purely local + Apple iCloud with .pianodb and zero networking APIs or legacy pvlib/URL scheme', () => {
  const swiftFiles = listFilesRecursive('ios/PianoVis/Sources', '.swift');
  const forbiddenSwiftTokens = [
    'URLSession',
    'URLRequest',
    'URLConnection',
    'NSURLConnection',
    'CFNetwork',
    'CFSocket',
    'NWConnection',
    'WKWebView',
    'SFSafariViewController',
    'Darwin.socket',
    'importFromURL',
    'pianovis://',
  ];
  for (const relPath of swiftFiles) {
    const src = readRepoFile(relPath);
    for (const token of forbiddenSwiftTokens) {
      assert.equal(
        src.toLowerCase().includes(token.toLowerCase()),
        false,
        `${relPath} must not contain "${token}" so the iOS app stays purely local + iCloud`,
      );
    }
    assert.equal(
      /pvlib/i.test(src),
      false,
      `${relPath} must not reference legacy pvlib`,
    );
  }

  const infoPlist = readRepoFile('ios/PianoVis/Info.plist');
  assert.match(
    infoPlist,
    /<key>UTTypeIdentifier<\/key>\s*<string>com\.ypw\.pianovis\.library<\/string>[\s\S]*?<string>pianodb<\/string>/,
    'Info.plist must export .pianodb under com.ypw.pianovis.library',
  );
  assert.match(
    infoPlist,
    /<key>LSHandlerRank<\/key>\s*<string>Owner<\/string>\s*<key>LSItemContentTypes<\/key>\s*<array>\s*<string>com\.ypw\.pianovis\.library<\/string>/,
    'Info.plist must register com.ypw.pianovis.library with LSHandlerRank = Owner',
  );
  for (const forbidden of ['pvlib', 'CFBundleURLTypes', 'pianovis://']) {
    assert.equal(
      infoPlist.toLowerCase().includes(forbidden.toLowerCase()),
      false,
      `Info.plist must not contain ${forbidden}`,
    );
  }

  for (const relPath of [
    'ios/appstore/privacy-policy.html',
    'ios/appstore/support.html',
    'ios/appstore/APP_STORE_METADATA.md',
    'ios/appstore/RELEASE_CHECKLIST.md',
  ]) {
    const text = readRepoFile(relPath);
    assert.equal(/pvlib/i.test(text), false, `${relPath} must not reference pvlib`);
  }
  for (const relPath of [
    'ios/appstore/privacy-policy.html',
    'ios/appstore/support.html',
    'ios/appstore/APP_STORE_METADATA.md',
  ]) {
    const text = readRepoFile(relPath);
    assert.equal(/pianovis:\/\//i.test(text), false, `${relPath} must not reference pianovis://`);
  }
  assert.equal(
    readRepoFile('ios/appstore/RELEASE_CHECKLIST.md').includes('enters/confirms a URL'),
    false,
    'RELEASE_CHECKLIST.md must not describe removed URL import flow',
  );
});
