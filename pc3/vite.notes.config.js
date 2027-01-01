import { defineConfig } from 'vite';
import { resolve } from 'path';

/** Library build: Tiptap notes editor → static IIFE for the PWA shell (no commercial packages). */
export default defineConfig({
  build: {
    lib: {
      entry: resolve(__dirname, 'src/tiptap-note-editor.js'),
      name: 'PocketCardsTiptap',
      formats: ['iife'],
      fileName: () => 'tiptap-note-editor.js'
    },
    outDir: 'vendor',
    emptyOutDir: true,
    sourcemap: true,
    minify: 'esbuild',
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
        assetFileNames: 'tiptap-note-editor.[ext]'
      }
    },
    target: 'es2020'
  }
});
