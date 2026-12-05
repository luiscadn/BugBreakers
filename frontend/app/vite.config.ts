import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { pwaConfig } from './src/offline/pwaConfig';

// PWA (manifest estático + service worker Workbox) la define src/offline/pwaConfig.ts (Luis).
export default defineConfig({
  plugins: [react(), VitePWA(pwaConfig)],
  optimizeDeps: { exclude: ['onnxruntime-web'] },
});
