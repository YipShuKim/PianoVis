import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildMobileI18nPacks, LOCALES } from './sync_mobile_i18n.mjs';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '..');
const syncScript = path.join(scriptDir, 'sync_mobile_i18n.mjs');
const exportScript = path.join(scriptDir, 'export_mobile_resources.mjs');

const HAN_RE = /[\u4e00-\u9fff]/;
const FLAG_EMOJI_RE = /[\u{1f1e6}-\u{1f1ff}]{2}/u;
const ZH_HANT_SIMPLIFIED_ONLY_RE = /[钢谱练节选设隐简键响声击扫转换关乐启复随单库]/;
const JA_SIMPLIFIED_ONLY_RE = /[钢谱练节选设隐简键响击扫转换关乐启复单库]/;
const FORBIDDEN_REGION_LABELS = [
  '中国台湾',
  '中國台灣',
  '台灣地區',
  '中国香港',
  '中國香港',
  '中国澳门',
  '中國澳門',
  'zh-CN',
  'zh-TW',
  'zh-HK',
  'zh-MO',
];
const BANNED_MOBILE_STRINGS = ['SCORE_SOURCES.md', '完整曲库', '公有领域'];

function createFakeNativeDataSource(dir) {
  const salamanderDir = path.join(repoRoot, 'public', 'audio', 'salamander');
  const mp3Files = readdirSync(salamanderDir)
    .filter((name) => name.endsWith('.mp3'))
    .sort();
  assert.equal(mp3Files.length, 30, 'Expected 30 Salamander MP3 fixtures in public/audio/salamander');

  mkdirSync(path.join(dir, 'models', 'hands'), { recursive: true });
  mkdirSync(path.join(dir, 'audio', 'solfege'), { recursive: true });
  mkdirSync(path.join(dir, 'audio', 'salamander'), { recursive: true });

  writeFileSync(path.join(dir, 'pianovis.sqlite'), Buffer.from('sqlite-dry-run-fixture'));
  writeFileSync(path.join(dir, 'models', 'hands', 'left.glb'), Buffer.from('left-glb-fixture'));
  writeFileSync(path.join(dir, 'models', 'hands', 'right.glb'), Buffer.from('right-glb-fixture'));
  writeFileSync(path.join(dir, 'audio', 'solfege', 'voice-bank.json'), '{"fixture":true}\n');
  for (const name of mp3Files) {
    writeFileSync(path.join(dir, 'audio', 'salamander', name), Buffer.from(`mp3:${name}`));
  }
  return mp3Files;
}

test('sync_mobile_i18n merges Web and Swift sources with 100% parity across 8 locales', async () => {
  const { packs, stats } = await buildMobileI18nPacks();
  assert.deepEqual(Object.keys(packs), LOCALES);
  assert.equal(stats.localeCount, 8);
  assert.ok(stats.webKeyCount > 650);
  assert.ok(stats.nativeKeyCount > 50);
  assert.ok(stats.musicKeyCount > 30);
  assert.ok(stats.stateKeyCount > 25);
  assert.ok(stats.totalKeyCount > 800);

  const baselineKeys = Object.keys(packs.en);
  for (const locale of LOCALES) {
    const pack = packs[locale];
    assert.deepEqual(Object.keys(pack), baselineKeys, `[${locale}] key list must match en`);
    assert.ok('appTitle' in pack);
    assert.ok('ui.home.playCountBadge' in pack);
    assert.ok('ui.home.playCountBadge.one' in pack);
    assert.ok('ui.settingsDrawer.cameraChoices.classic.label' in pack);
    assert.ok('ui.controlBar.playModeButtonTitle.shuffle' in pack);
    assert.ok('native.library' in pack);
    assert.ok('catalog.categoryTitle.classical' in pack);
    assert.ok('state.library.importing' in pack);

    for (const [key, value] of Object.entries(pack)) {
      assert.equal(typeof value, 'string');
      assert.ok(value.trim().length > 0, `[${locale}] empty at ${key}`);
      assert.equal(FLAG_EMOJI_RE.test(value), false, `[${locale}] flag emoji at ${key}`);
      for (const label of FORBIDDEN_REGION_LABELS) {
        assert.equal(value.includes(label), false, `[${locale}] forbidden label ${label} at ${key}`);
      }
      for (const banned of BANNED_MOBILE_STRINGS) {
        assert.equal(value.includes(banned), false, `[${locale}] banned mobile string ${banned} at ${key}`);
      }
      assert.equal(/score_sources\.md/i.test(value), false, `[${locale}] source doc leak at ${key}`);
      if (['en', 'ko', 'fr', 'de', 'es'].includes(locale)) {
        assert.equal(HAN_RE.test(value), false, `[${locale}] Han leak at ${key}: ${value}`);
      }
      if (locale === 'zh-Hant') {
        assert.equal(ZH_HANT_SIMPLIFIED_ONLY_RE.test(value), false, `[${locale}] simplified leak at ${key}`);
      }
      if (locale === 'ja') {
        assert.equal(JA_SIMPLIFIED_ONLY_RE.test(value), false, `[${locale}] simplified leak at ${key}`);
      }
    }
  }
});

test('sync_mobile_i18n CLI writes deterministic JSON packs and --check detects drift', () => {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'pianovis-i18n-test-'));
  try {
    const outAndroid = path.join(tmpDir, 'android-i18n');
    const outHarmony = path.join(tmpDir, 'harmony-i18n');

    execFileSync(
      process.execPath,
      [syncScript, `--out-android=${outAndroid}`, `--out-harmony=${outHarmony}`],
      { cwd: repoRoot, stdio: 'pipe' },
    );

    for (const locale of LOCALES) {
      const aPath = path.join(outAndroid, `${locale}.json`);
      const hPath = path.join(outHarmony, `${locale}.json`);
      assert.ok(existsSync(aPath), `missing ${aPath}`);
      assert.ok(existsSync(hPath), `missing ${hPath}`);
      const aRaw = readFileSync(aPath, 'utf8');
      const hRaw = readFileSync(hPath, 'utf8');
      assert.equal(aRaw, hRaw, `[${locale}] android and harmony JSON packs must be byte-identical`);
      const parsed = JSON.parse(aRaw);
      const keys = Object.keys(parsed);
      assert.deepEqual(keys, [...keys].sort(), `[${locale}] keys must be sorted deterministically`);
    }

    execFileSync(
      process.execPath,
      [syncScript, '--check', `--out-android=${outAndroid}`, `--out-harmony=${outHarmony}`],
      { cwd: repoRoot, stdio: 'pipe' },
    );

    writeFileSync(path.join(outHarmony, 'en.json'), '{"drifted":true}\n', 'utf8');
    assert.throws(() => {
      execFileSync(
        process.execPath,
        [syncScript, '--check', `--out-android=${outAndroid}`, `--out-harmony=${outHarmony}`],
        { cwd: repoRoot, stdio: 'pipe' },
      );
    });
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('export_mobile_resources dry-run copies all 34 files, prunes stale mp3s, and prints summary', () => {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'pianovis-export-test-'));
  try {
    const srcDir = path.join(tmpDir, 'src-native');
    const workspaceDir = path.join(tmpDir, 'workspace');
    const mp3Files = createFakeNativeDataSource(srcDir);

    const staleMp3 = path.join(
      workspaceDir,
      'android',
      'app',
      'src',
      'main',
      'assets',
      'NativeData',
      'audio',
      'salamander',
      'stale-old.mp3',
    );
    mkdirSync(path.dirname(staleMp3), { recursive: true });
    writeFileSync(staleMp3, Buffer.from('stale'));

    const output = execFileSync(
      process.execPath,
      [
        exportScript,
        '--target=all',
        '--edition=public-domain',
        '--skip-db-export',
        `--source-dir=${srcDir}`,
        `--workspace-root=${workspaceDir}`,
      ],
      { cwd: repoRoot, encoding: 'utf8' },
    );

    assert.match(output, /Exported android NativeData/);
    assert.match(output, /Exported harmony NativeData/);
    assert.match(output, /files: 34 /);
    assert.match(output, /sqliteSha256: [0-9a-f]{12}/);
    assert.equal(existsSync(staleMp3), false, 'stale mp3 must be removed');

    const targets = [
      path.join(workspaceDir, 'android', 'app', 'src', 'main', 'assets', 'NativeData'),
      path.join(workspaceDir, 'harmony', 'entry', 'src', 'main', 'resources', 'rawfile', 'NativeData'),
    ];
    for (const targetDir of targets) {
      assert.ok(existsSync(path.join(targetDir, 'pianovis.sqlite')));
      assert.ok(existsSync(path.join(targetDir, 'models', 'hands', 'left.glb')));
      assert.ok(existsSync(path.join(targetDir, 'models', 'hands', 'right.glb')));
      assert.ok(existsSync(path.join(targetDir, 'audio', 'solfege', 'voice-bank.json')));
      const copiedMp3s = readdirSync(path.join(targetDir, 'audio', 'salamander')).filter((f) =>
        f.endsWith('.mp3'),
      );
      assert.deepEqual(copiedMp3s.sort(), mp3Files);
    }
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('export_mobile_resources rejects invalid flags and missing source files', () => {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'pianovis-export-fail-'));
  try {
    assert.throws(() => {
      execFileSync(process.execPath, [exportScript, '--target=desktop'], {
        cwd: repoRoot,
        stdio: 'pipe',
      });
    });
    assert.throws(() => {
      execFileSync(process.execPath, [exportScript, '--edition=expansion'], {
        cwd: repoRoot,
        stdio: 'pipe',
      });
    });
    assert.throws(() => {
      execFileSync(
        process.execPath,
        [exportScript, '--skip-db-export', `--source-dir=${tmpDir}`, `--out-android=${tmpDir}/out`],
        { cwd: repoRoot, stdio: 'pipe' },
      );
    });
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});
