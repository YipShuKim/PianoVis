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

export default defineConfig({
  plugins: [react(), songPreviewPack()],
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
