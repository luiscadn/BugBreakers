import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: { port: 5174 },
  // MapLibre crea su worker desde su propio archivo: si Vite lo preempaqueta, el worker no carga en `npm run dev`.
  optimizeDeps: { exclude: ['maplibre-gl'] },
})
