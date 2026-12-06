import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // maplibre-gl 6 loads its worker by a relative URL that breaks once Vite pre-bundles it.
  optimizeDeps: { exclude: ['maplibre-gl'] },
})
