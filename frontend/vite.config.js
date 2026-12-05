import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

const BACKEND = 'http://localhost:8000'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  worker: { format: 'es' },
  // maplibre-gl 6 loads its worker by a relative URL that breaks once Vite pre-bundles it.
  optimizeDeps: { exclude: ['maplibre-gl'] },
  // Map engines ship as their own cached chunks; maplibre and the lazy room data are each ~1 MB.
  build: {
    chunkSizeWarningLimit: 1200,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'maplibre', test: /node_modules\/maplibre-gl/ },
            { name: 'deck', test: /node_modules\/(@deck\.gl|@luma\.gl|@loaders\.gl|@math\.gl|@probe\.gl)/ },
          ],
        },
      },
    },
  },
  // Same-origin API paths in dev, so the app works without VITE_API_BASE.
  server: {
    proxy: {
      '^/(route|ask|timetable|events?|snap|health|usage|weather)([?/]|$)': { target: BACKEND, changeOrigin: true },
      '/api': { target: BACKEND, changeOrigin: true },
    },
  },
})
