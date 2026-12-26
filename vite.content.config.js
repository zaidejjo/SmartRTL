import { resolve } from 'path';
import { defineConfig } from 'vite';

// Content script build: a single self-contained classic (IIFE) file.
// MV3 content scripts cannot use ESM imports, so this must not share chunks
// with the popup build. Run AFTER the main build (emptyOutDir: false).
export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    lib: {
      entry: resolve(__dirname, 'src/content/content_script.ts'),
      name: 'smartrl_content',
      formats: ['iife'],
      fileName: () => 'content_script.js',
    },
  },
});
