import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Luis agrega aquí vite-plugin-pwa (precache de /modelos/*.onnx, /modelos/*.json y el .wasm de onnxruntime-web).
export default defineConfig({
  plugins: [react()],
  optimizeDeps: { exclude: ['onnxruntime-web'] },
});
