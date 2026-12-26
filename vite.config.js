import vue from '@vitejs/plugin-vue';
import { resolve } from 'path';
import { defineConfig } from 'vite';

// Main build: popup + content styles. The content script is built separately
// (vite.content.config.js) because it must be a single classic (IIFE) file —
// MV3 content scripts cannot use ESM imports.
export default defineConfig({
  plugins: [vue()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        popup: resolve(__dirname, 'index.html'),
        content_style: resolve(__dirname, 'src/content/content_style.css'),
      },
      output: {
        assetFileNames: (assetInfo) => {
          if (assetInfo.name === 'content_style.css') {
            return 'content_style.css';
          }
          return 'assets/[name]-[hash][extname]';
        },
      },
    },
  },
});
