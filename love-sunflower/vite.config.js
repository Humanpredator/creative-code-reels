import { defineConfig } from 'vite'

// base './' so the built site works from any folder; esnext for top-level await (fonts load before the flower is built)
export default defineConfig({
  base: './',
  build: { target: 'esnext', chunkSizeWarningLimit: 2000 },
  optimizeDeps: { esbuildOptions: { target: 'esnext' } },
})
