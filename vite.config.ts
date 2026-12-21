import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import {
  PREVIEW_ASSET,
  collectSongPreviews,
  packSongPreviews,
} from './scripts/pack_song_previews.mjs';

/**
 * Builds /previews/song-previews.v1.bin from the preview field of every score, so the
 * homepage still loads all covers with one request while Git only stores per-song data.
 */
function songPreviewPack(): Plugin {
  let cached: Uint8Array | undefined;
  return {
    name: 'pianovis-song-preview-pack',
    configureServer(server) {
      const sources = /[\\/]public[\\/]scores[\\/][^\\/]+\.json$|[\\/]builtinSongPreviews\.json$/;
      server.watcher.on('all', (_event, file) => {
        if (sources.test(file)) cached = undefined;
      });
      server.middlewares.use(`/${PREVIEW_ASSET}`, (_req, res) => {
        try {
          if (!cached) {
            const { entries, missing } = collectSongPreviews({ allowMissing: true });
            if (missing.length) {
              server.config.logger.warn(
                `[song previews] ${missing.length} score(s) have no preview: ${missing.slice(0, 5).join(', ')}. ` +
                  'Run: npm run generate:previews -- --song <id>',
              );
            }
            cached = packSongPreviews(entries) as Uint8Array;
          }
          res.setHeader('Content-Type', 'application/octet-stream');
          res.setHeader('Cache-Control', 'no-cache');
          res.end(cached);
        } catch (error) {
          server.config.logger.error(`[song previews] ${(error as Error).message}`);
          res.statusCode = 500;
          res.end();
        }
      });
    },
    generateBundle() {
      // A build fails on a missing or invalid preview instead of shipping blank covers.
      const source: Uint8Array = packSongPreviews(collectSongPreviews().entries);
      this.emitFile({ type: 'asset', fileName: PREVIEW_ASSET, source });
    },
  };
}

function serviceWorkerVersion(): Plugin {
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
        .update(source)
        .digest('hex')
        .slice(0, 12);
      fs.writeFileSync(swPath, source.replace(/__PIANOVIS_SW_VERSION__/g, `v1-${hash}`), 'utf8');
    },
  };
}

export default defineConfig({
  plugins: [react(), songPreviewPack(), serviceWorkerVersion()],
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
            id.includes('/src/data/catalog/') ||
            id.includes('\\src\\data\\catalog\\') ||
            id.includes('/src/data/songDetails') ||
            id.includes('\\src\\data\\songDetails') ||
            id.includes('/src/data/songs/') ||
            id.includes('\\src\\data\\songs\\')
          ) {
            return 'catalog-data';
          }
          return undefined;
        },
      },
    },
  },
});
