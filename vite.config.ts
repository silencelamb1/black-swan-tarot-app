import { defineConfig } from 'vite';
import path from 'path';

export default defineConfig({
  base: './',
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      'three/addons': path.resolve(__dirname, 'node_modules/three/examples/jsm'),
    },
  },
  server: {
    port: 3000,
    open: true,
    host: true,
    proxy: {
      '/tts': {
        target: 'http://localhost:7860',
        changeOrigin: true,
      },
      '/gradio_api': {
        target: 'http://localhost:7860',
        changeOrigin: true,
      },
      '/file=': {
        target: 'http://localhost:7860',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['three', 'tween.js'],
        },
      },
    },
  },
  optimizeDeps: {
    exclude: ['three'],
  },
});