import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// @app = frontend/app/src: el panel usa el mismo Zancu de la app (chat/ y el dibujo), sin copiarlo.
// Render clona el repo entero, así que la carpeta existe también al compilar el panel (sin app/node_modules:
// por eso react se resuelve desde el panel, aquí con dedupe y en tsconfig.json con paths).
const app = fileURLToPath(new URL('../app/src', import.meta.url))

export default defineConfig({
  plugins: [react()],
  // dedupe: los archivos de ../app/src buscan react desde su carpeta; en Render solo existe panel/node_modules.
  resolve: { alias: { '@app': app }, dedupe: ['react', 'react-dom'] },
  server: { port: 5174, fs: { allow: ['.', app] } },
  // MapLibre crea su worker desde su propio archivo: si Vite lo preempaqueta, el worker no carga en `npm run dev`.
  optimizeDeps: { exclude: ['maplibre-gl'] },
})
