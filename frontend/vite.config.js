import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

const BACKEND = 'http://localhost:8000'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // maplibre-gl 6 loads its worker by a relative URL that breaks once Vite pre-bundles it.
  optimizeDeps: { exclude: ['maplibre-gl'] },
  // Same-origin API paths in dev, so the app works without VITE_API_BASE.
  server: {
    proxy: {
      '^/(route|ask|timetable|events?|snap|health)([?/]|$)': { target: BACKEND, changeOrigin: true },
      '/api': { target: BACKEND, changeOrigin: true },
    },
  },
})
