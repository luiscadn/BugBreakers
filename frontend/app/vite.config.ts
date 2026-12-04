import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Luis añade aquí vite-plugin-pwa (manifest + service worker).
export default defineConfig({
  plugins: [react()],
})
