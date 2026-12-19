import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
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
