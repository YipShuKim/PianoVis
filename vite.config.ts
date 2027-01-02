import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import {
  DRUM_PREVIEW_ASSET,
  GUITAR_PREVIEW_ASSET,
  PREVIEW_ASSET,
  SCORES_DIR,
  VIOLIN_PREVIEW_ASSET,
  collectDrumPreviews,
  collectGuitarPreviews,
  collectSongPreviews,
  collectViolinPreviews,
  packSongPreviews,
} from './scripts/pack_song_previews.mjs';

const SCORES_MANIFEST_ASSET = 'scores-manifest.json';
const AUDIO_DIR = path.resolve(SCORES_DIR, '..', 'audio');
const MODELS_DIR = path.resolve(SCORES_DIR, '..', 'models');
const VIOLIN_SCORES_DIR = path.resolve(SCORES_DIR, '..', 'violin-scores');
const GUITAR_SCORES_DIR = path.resolve(SCORES_DIR, '..', 'guitar-scores');
const DRUM_SCORES_DIR = path.resolve(SCORES_DIR, '..', 'drum-scores');

interface BuildVersionState {
  previewsHash: string;
  violinPreviewsHash: string;
  guitarPreviewsHash: string;
  drumPreviewsHash: string;
  audioHash: string;
  modelsHash: string;
  manifestHash: string;
}

interface ScoresManifestPayload {
  version: string;
  previewsHash: string;
  violinPreviewsHash?: string;
  guitarPreviewsHash?: string;
  drumPreviewsHash?: string;
  audioHash: string;
  modelsHash?: string;
  scores: Record<string, string>;
  violinScores?: Record<string, string>;
  guitarScores?: Record<string, string>;
  drumScores?: Record<string, string>;
}

function sha256Short(input: string | Uint8Array, length = 8): string {
  return crypto.createHash('sha256').update(input).digest('hex').slice(0, length);
}

function collectFilesRecursive(dir: string, baseDir: string, out: string[]): void {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFilesRecursive(full, baseDir, out);
    } else if (entry.isFile()) {
      out.push(path.relative(baseDir, full).replace(/\\/g, '/'));
    }
  }
}

function computeAudioHash(): string {
  const hash = crypto.createHash('sha256');
  const relFiles: string[] = [];
  collectFilesRecursive(AUDIO_DIR, AUDIO_DIR, relFiles);
  relFiles.sort();
  for (const rel of relFiles) {
    hash.update(rel);
    hash.update('\n');
    hash.update(fs.readFileSync(path.join(AUDIO_DIR, rel)));
    hash.update('\n');
  }
  return hash.digest('hex').slice(0, 8);
}

export function computeModelsHash(modelsDir: string = MODELS_DIR): string {
  const hash = crypto.createHash('sha256');
  const relFiles: string[] = [];
  collectFilesRecursive(modelsDir, modelsDir, relFiles);
  const glbFiles = relFiles.filter((rel) => rel.toLowerCase().endsWith('.glb')).sort();
  for (const rel of glbFiles) {
    hash.update(rel);
    hash.update('\n');
    hash.update(fs.readFileSync(path.join(modelsDir, rel)));
    hash.update('\n');
  }
  return hash.digest('hex').slice(0, 8);
}

function buildScoresManifest(
  previewsHash: string,
  violinPreviewsHash = '',
  guitarPreviewsHash = '',
  drumPreviewsHash = '',
): {
  manifest: ScoresManifestPayload;
  json: string;
  audioHash: string;
  modelsHash: string;
  manifestHash: string;
} {
  const scores: Record<string, string> = {};
  if (fs.existsSync(SCORES_DIR)) {
    const files = fs
      .readdirSync(SCORES_DIR)
      .filter((name) => name.endsWith('.json'))
      .sort();
    for (const file of files) {
      const id = file.slice(0, -5);
      const buf = fs.readFileSync(path.join(SCORES_DIR, file));
      scores[id] = sha256Short(buf, 8);
    }
  }
  const violinScores: Record<string, string> = {};
  let hasViolinScores = false;
  if (fs.existsSync(VIOLIN_SCORES_DIR)) {
    const files = fs
      .readdirSync(VIOLIN_SCORES_DIR)
      .filter((name) => name.endsWith('.json'))
      .sort();
    for (const file of files) {
      const id = file.slice(0, -5);
      const buf = fs.readFileSync(path.join(VIOLIN_SCORES_DIR, file));
      violinScores[id] = sha256Short(buf, 8);
      hasViolinScores = true;
    }
  }
  const guitarScores: Record<string, string> = {};
  let hasGuitarScores = false;
  if (fs.existsSync(GUITAR_SCORES_DIR)) {
    const files = fs
      .readdirSync(GUITAR_SCORES_DIR)
      .filter((name) => name.endsWith('.json'))
      .sort();
    for (const file of files) {
      const id = file.slice(0, -5);
      const buf = fs.readFileSync(path.join(GUITAR_SCORES_DIR, file));
      guitarScores[id] = sha256Short(buf, 8);
      hasGuitarScores = true;
    }
  }
  const drumScores: Record<string, string> = {};
  let hasDrumScores = false;
  if (fs.existsSync(DRUM_SCORES_DIR)) {
    const files = fs
      .readdirSync(DRUM_SCORES_DIR)
      .filter((name) => name.endsWith('.json'))
      .sort();
    for (const file of files) {
      const id = file.slice(0, -5);
      const buf = fs.readFileSync(path.join(DRUM_SCORES_DIR, file));
      drumScores[id] = sha256Short(buf, 8);
      hasDrumScores = true;
    }
  }
  const audioHash = computeAudioHash();
  const modelsHash = computeModelsHash();
  const manifestHash = sha256Short(
    `${previewsHash}\n${violinPreviewsHash}\n${guitarPreviewsHash}\n${drumPreviewsHash}\n${audioHash}\n${modelsHash}\n${JSON.stringify(scores)}\n${JSON.stringify(violinScores)}\n${JSON.stringify(guitarScores)}\n${JSON.stringify(drumScores)}`,
    12,
  );
  const manifest: ScoresManifestPayload = {
    version: manifestHash,
    previewsHash,
    ...(violinPreviewsHash ? { violinPreviewsHash } : {}),
    ...(guitarPreviewsHash ? { guitarPreviewsHash } : {}),
    ...(drumPreviewsHash ? { drumPreviewsHash } : {}),
    audioHash,
    modelsHash,
    scores,
    ...(hasViolinScores ? { violinScores } : {}),
    ...(hasGuitarScores ? { guitarScores } : {}),
    ...(hasDrumScores ? { drumScores } : {}),
  };
  return {
    manifest,
    json: JSON.stringify(manifest),
    audioHash,
    modelsHash,
    manifestHash,
  };
}

/**
 * Builds /previews/song-previews.v1.bin from the preview field of every score, so the
 * homepage still loads all covers with one request while Git only stores per-song data.
 * Also emits /scores-manifest.json with per-score SHA-256 short hashes and preview pack hash.
 */
function songPreviewPack(versionState: BuildVersionState): Plugin {
  let cached: Uint8Array | undefined;
  let cachedViolin: Uint8Array | undefined;
  let cachedGuitar: Uint8Array | undefined;
  let cachedDrum: Uint8Array | undefined;
  let cachedManifestJson: string | undefined;

  const ensureDevPack = (warn: (msg: string) => void): Uint8Array => {
    if (!cached) {
      const { entries, missing } = collectSongPreviews({ allowMissing: true });
      if (missing.length) {
        warn(
          `[song previews] ${missing.length} score(s) have no preview: ${missing.slice(0, 5).join(', ')}. ` +
            'Run: npm run generate:previews -- --song <id>',
        );
      }
      cached = packSongPreviews(entries) as Uint8Array;
      versionState.previewsHash = sha256Short(cached, 8);
    }
    return cached;
  };

  const ensureDevViolinPack = (warn: (msg: string) => void): Uint8Array => {
    if (!cachedViolin) {
      const { entries, missing } = collectViolinPreviews({ allowMissing: true });
      if (missing.length) {
        warn(
          `[violin previews] ${missing.length} violin score(s) have no preview: ${missing.slice(0, 5).join(', ')}.`,
        );
      }
      cachedViolin = packSongPreviews(entries) as Uint8Array;
      versionState.violinPreviewsHash = sha256Short(cachedViolin, 8);
    }
    return cachedViolin;
  };

  const ensureDevGuitarPack = (warn: (msg: string) => void): Uint8Array => {
    if (!cachedGuitar) {
      const { entries, missing } = collectGuitarPreviews({ allowMissing: true });
      if (missing.length) {
        warn(
          `[guitar previews] ${missing.length} guitar score(s) have no preview: ${missing.slice(0, 5).join(', ')}.`,
        );
      }
      cachedGuitar = packSongPreviews(entries) as Uint8Array;
      versionState.guitarPreviewsHash = sha256Short(cachedGuitar, 8);
    }
    return cachedGuitar;
  };

  const ensureDevDrumPack = (warn: (msg: string) => void): Uint8Array => {
    if (!cachedDrum) {
      const { entries, missing } = collectDrumPreviews({ allowMissing: true });
      if (missing.length) {
        warn(
          `[drum previews] ${missing.length} drum score(s) have no preview: ${missing.slice(0, 5).join(', ')}.`,
        );
      }
      cachedDrum = packSongPreviews(entries) as Uint8Array;
      versionState.drumPreviewsHash = sha256Short(cachedDrum, 8);
    }
    return cachedDrum;
  };

  const ensureDevManifest = (warn: (msg: string) => void): string => {
    const pack = ensureDevPack(warn);
    const violinPack = ensureDevViolinPack(warn);
    const guitarPack = ensureDevGuitarPack(warn);
    const drumPack = ensureDevDrumPack(warn);
    if (!cachedManifestJson) {
      const previewsHash = versionState.previewsHash || sha256Short(pack, 8);
      const violinPreviewsHash =
        versionState.violinPreviewsHash || sha256Short(violinPack, 8);
      const guitarPreviewsHash =
        versionState.guitarPreviewsHash || sha256Short(guitarPack, 8);
      const drumPreviewsHash =
        versionState.drumPreviewsHash || sha256Short(drumPack, 8);
      const { json, audioHash, modelsHash, manifestHash } = buildScoresManifest(
        previewsHash,
        violinPreviewsHash,
        guitarPreviewsHash,
        drumPreviewsHash,
      );
      cachedManifestJson = json;
      versionState.previewsHash = previewsHash;
      versionState.violinPreviewsHash = violinPreviewsHash;
      versionState.guitarPreviewsHash = guitarPreviewsHash;
      versionState.drumPreviewsHash = drumPreviewsHash;
      versionState.audioHash = audioHash;
      versionState.modelsHash = modelsHash;
      versionState.manifestHash = manifestHash;
    }
    return cachedManifestJson;
  };

  return {
    name: 'pianovis-song-preview-pack',
    configureServer(server) {
      const sources = /[\\/]public[\\/]scores[\\/][^\\/]+\.json$/;
      const audioSources = /[\\/]public[\\/]audio[\\/]/;
      const modelSources = /[\\/]public[\\/]models[\\/]/;
      const violinScoreSources = /[\\/]public[\\/]violin-scores[\\/][^\\/]+\.json$/;
      const guitarScoreSources = /[\\/]public[\\/]guitar-scores[\\/][^\\/]+\.json$/;
      const drumScoreSources = /[\\/]public[\\/]drum-scores[\\/][^\\/]+\.json$/;
      server.watcher.on('all', (_event, file) => {
        if (sources.test(file)) {
          cached = undefined;
          cachedManifestJson = undefined;
        } else if (violinScoreSources.test(file)) {
          cachedViolin = undefined;
          cachedManifestJson = undefined;
        } else if (guitarScoreSources.test(file)) {
          cachedGuitar = undefined;
          cachedManifestJson = undefined;
        } else if (drumScoreSources.test(file)) {
          cachedDrum = undefined;
          cachedManifestJson = undefined;
        } else if (audioSources.test(file) || modelSources.test(file)) {
          cachedManifestJson = undefined;
        }
      });
      server.middlewares.use(`/${PREVIEW_ASSET}`, (_req, res) => {
        try {
          const data = ensureDevPack((msg) => server.config.logger.warn(msg));
          res.setHeader('Content-Type', 'application/octet-stream');
          res.setHeader('Cache-Control', 'no-cache');
          res.end(data);
        } catch (error) {
          server.config.logger.error(`[song previews] ${(error as Error).message}`);
          res.statusCode = 500;
          res.end();
        }
      });
      server.middlewares.use(`/${VIOLIN_PREVIEW_ASSET}`, (_req, res) => {
        try {
          const data = ensureDevViolinPack((msg) => server.config.logger.warn(msg));
          res.setHeader('Content-Type', 'application/octet-stream');
          res.setHeader('Cache-Control', 'no-cache');
          res.end(data);
        } catch (error) {
          server.config.logger.error(`[violin previews] ${(error as Error).message}`);
          res.statusCode = 500;
          res.end();
        }
      });
      server.middlewares.use(`/${GUITAR_PREVIEW_ASSET}`, (_req, res) => {
        try {
          const data = ensureDevGuitarPack((msg) => server.config.logger.warn(msg));
          res.setHeader('Content-Type', 'application/octet-stream');
          res.setHeader('Cache-Control', 'no-cache');
          res.end(data);
        } catch (error) {
          server.config.logger.error(`[guitar previews] ${(error as Error).message}`);
          res.statusCode = 500;
          res.end();
        }
      });
      server.middlewares.use(`/${DRUM_PREVIEW_ASSET}`, (_req, res) => {
        try {
          const data = ensureDevDrumPack((msg) => server.config.logger.warn(msg));
          res.setHeader('Content-Type', 'application/octet-stream');
          res.setHeader('Cache-Control', 'no-cache');
          res.end(data);
        } catch (error) {
          server.config.logger.error(`[drum previews] ${(error as Error).message}`);
          res.statusCode = 500;
          res.end();
        }
      });
      server.middlewares.use(`/${SCORES_MANIFEST_ASSET}`, (_req, res) => {
        try {
          const json = ensureDevManifest((msg) => server.config.logger.warn(msg));
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache');
          res.end(json);
        } catch (error) {
          server.config.logger.error(`[scores manifest] ${(error as Error).message}`);
          res.statusCode = 500;
          res.end();
        }
      });
    },
    generateBundle() {
      // A build fails on a missing or invalid preview instead of shipping blank covers.
      const source: Uint8Array = packSongPreviews(collectSongPreviews().entries);
      const violinSource: Uint8Array = packSongPreviews(collectViolinPreviews().entries);
      const guitarSource: Uint8Array = packSongPreviews(collectGuitarPreviews().entries);
      const drumSource: Uint8Array = packSongPreviews(collectDrumPreviews().entries);
      const previewsHash = sha256Short(source, 8);
      const violinPreviewsHash = sha256Short(violinSource, 8);
      const guitarPreviewsHash = sha256Short(guitarSource, 8);
      const drumPreviewsHash = sha256Short(drumSource, 8);
      const { json, audioHash, modelsHash, manifestHash } = buildScoresManifest(
        previewsHash,
        violinPreviewsHash,
        guitarPreviewsHash,
        drumPreviewsHash,
      );
      versionState.previewsHash = previewsHash;
      versionState.violinPreviewsHash = violinPreviewsHash;
      versionState.guitarPreviewsHash = guitarPreviewsHash;
      versionState.drumPreviewsHash = drumPreviewsHash;
      versionState.audioHash = audioHash;
      versionState.modelsHash = modelsHash;
      versionState.manifestHash = manifestHash;
      this.emitFile({ type: 'asset', fileName: PREVIEW_ASSET, source });
      this.emitFile({ type: 'asset', fileName: VIOLIN_PREVIEW_ASSET, source: violinSource });
      this.emitFile({ type: 'asset', fileName: GUITAR_PREVIEW_ASSET, source: guitarSource });
      this.emitFile({ type: 'asset', fileName: DRUM_PREVIEW_ASSET, source: drumSource });
      this.emitFile({ type: 'asset', fileName: SCORES_MANIFEST_ASSET, source: json });
    },
  };
}

function serviceWorkerVersion(versionState: BuildVersionState): Plugin {
  let outDir = 'dist';
  let bundleSignature = 'dev';

  return {
    name: 'pianovis-sw-version',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    generateBundle(_options, bundle) {
      bundleSignature = Object.keys(bundle).sort().join('|');
    },
    closeBundle() {
      const swPath = path.join(outDir, 'sw.js');
      if (!fs.existsSync(swPath)) return;
      const source = fs.readFileSync(swPath, 'utf8');
      if (!source.includes('__PIANOVIS_SW_VERSION__')) return;
      const hash = crypto
        .createHash('sha256')
        .update(bundleSignature)
        .update('\n')
        .update(versionState.previewsHash)
        .update('\n')
        .update(versionState.violinPreviewsHash)
        .update('\n')
        .update(versionState.guitarPreviewsHash)
        .update('\n')
        .update(versionState.drumPreviewsHash)
        .update('\n')
        .update(versionState.audioHash)
        .update('\n')
        .update(versionState.modelsHash)
        .update('\n')
        .update(versionState.manifestHash)
        .update('\n')
        .update(source)
        .digest('hex')
        .slice(0, 12);
      fs.writeFileSync(swPath, source.replace(/__PIANOVIS_SW_VERSION__/g, `v1-${hash}`), 'utf8');
    },
  };
}

const buildVersionState: BuildVersionState = {
  previewsHash: '',
  violinPreviewsHash: '',
  guitarPreviewsHash: '',
  drumPreviewsHash: '',
  audioHash: '',
  modelsHash: '',
  manifestHash: '',
};

function resolveAppVersion(): string {
  const envVersion = process.env.PIANOVIS_VERSION?.trim();
  if (envVersion) {
    return /^\d/.test(envVersion) ? `v${envVersion}` : envVersion;
  }
  try {
    const exact = execFileSync(
      'git',
      ['describe', '--tags', '--exact-match', '--match', 'v[0-9]*', 'HEAD'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    ).trim();
    if (exact) return exact;
  } catch {
    // HEAD is not exactly on a release tag
  }
  try {
    const described = execFileSync(
      'git',
      ['describe', '--tags', '--match', 'v[0-9]*', '--abbrev=7', 'HEAD'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    ).trim();
    if (described) return described;
  } catch {
    // No reachable release tag yet
  }
  try {
    const pkg = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8'),
    ) as { version?: string };
    if (pkg.version?.trim()) {
      return pkg.version.trim().startsWith('v')
        ? pkg.version.trim()
        : `v${pkg.version.trim()}`;
    }
  } catch {
    // Fallback below
  }
  return 'dev';
}

function appVersionMeta(appVersion: string): Plugin {
  const escaped = appVersion
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return {
    name: 'pianovis-app-version-meta',
    transformIndexHtml(html) {
      if (html.includes('name="pianovis-version"')) return html;
      return html.replace(
        '</head>',
        `    <meta name="pianovis-version" content="${escaped}" />\n  </head>`,
      );
    },
  };
}

const appVersion = resolveAppVersion();
const modelsHash = computeModelsHash();
const audioHash = computeAudioHash();

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
    __MODELS_HASH__: JSON.stringify(modelsHash),
    __AUDIO_HASH__: JSON.stringify(audioHash),
  },
  plugins: [
    react(),
    {
      name: 'bravura-license',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'licenses/BRAVURA_OFL.txt',
          source: fs.readFileSync(path.resolve(__dirname, 'docs/licenses/BRAVURA_OFL.txt')),
        });
      },
    },
    appVersionMeta(appVersion),
    songPreviewPack(buildVersionState),
    serviceWorkerVersion(buildVersionState),
  ],
  server: {
    port: 5173,
    open: false,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('three')) {
              return 'three';
            }
            if (
              id.includes('react-dom') ||
              id.includes('/react/') ||
              id.includes('\\react\\') ||
              id.includes('scheduler')
            ) {
              return 'react-vendor';
            }
          }
          if (
            id.includes('/src/i18n/locales/zh-Hant.ts') ||
            id.includes('\\src\\i18n\\locales\\zh-Hant.ts')
          ) {
            return 'i18n-zh-Hant';
          }
          if (
            id.includes('/src/i18n/locales/ja.ts') ||
            id.includes('\\src\\i18n\\locales\\ja.ts')
          ) {
            return 'i18n-ja';
          }
          if (
            id.includes('/src/i18n/locales/ko.ts') ||
            id.includes('\\src\\i18n\\locales\\ko.ts')
          ) {
            return 'i18n-ko';
          }
          if (
            id.includes('/src/i18n/locales/fr.ts') ||
            id.includes('\\src\\i18n\\locales\\fr.ts')
          ) {
            return 'i18n-fr';
          }
          if (
            id.includes('/src/i18n/locales/de.ts') ||
            id.includes('\\src\\i18n\\locales\\de.ts')
          ) {
            return 'i18n-de';
          }
          if (
            id.includes('/src/i18n/locales/es.ts') ||
            id.includes('\\src\\i18n\\locales\\es.ts')
          ) {
            return 'i18n-es';
          }
          if (
            id.includes('/src/data/violin/violinMetaEn.ts') ||
            id.includes('\\src\\data\\violin\\violinMetaEn.ts')
          ) {
            return 'violin-meta-en';
          }
          if (
            id.includes('/src/data/violin/catalog/') ||
            id.includes('\\src\\data\\violin\\catalog\\')
          ) {
            return 'violin-catalog-data';
          }
          if (
            id.includes('/src/data/guitar/guitarMetaEn.ts') ||
            id.includes('\\src\\data\\guitar\\guitarMetaEn.ts')
          ) {
            return 'guitar-meta-en';
          }
          if (
            id.includes('/src/data/guitar/catalog/') ||
            id.includes('\\src\\data\\guitar\\catalog\\')
          ) {
            return 'guitar-catalog-data';
          }
          if (
            id.includes('/src/data/drums/drumMetaEn.ts') ||
            id.includes('\\src\\data\\drums\\drumMetaEn.ts')
          ) {
            return 'drum-meta-en';
          }
          if (
            id.includes('/src/data/drums/catalog/') ||
            id.includes('\\src\\data\\drums\\catalog\\')
          ) {
            return 'drum-catalog-data';
          }
          if (
            id.includes('/src/data/catalog/') ||
            id.includes('\\src\\data\\catalog\\') ||
            id.includes('/src/data/songDetails') ||
            id.includes('\\src\\data\\songDetails') ||
            id.includes('/src/data/songSlugs.ts') ||
            id.includes('\\src\\data\\songSlugs.ts') ||
            id.includes('/src/data/songPopularity.ts') ||
            id.includes('\\src\\data\\songPopularity.ts')
          ) {
            return 'catalog-data';
          }
          return undefined;
        },
      },
    },
  },
});
