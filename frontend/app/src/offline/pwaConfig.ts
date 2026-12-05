/**
 * Configuración PWA (VitePWA + Workbox) para Alerta Dengue (offline-first).
 *
 * Pasos exactos tras hacer pull del esqueleto de Juan José (`package.json` y `vite.config.ts`):
 *
 * 1. Instalar `vite-plugin-pwa` en `frontend/app/` y enlazar el manifest en `frontend/app/index.html`:
 *    ```bash
 *    cd frontend/app && npm install -D vite-plugin-pwa
 *    ```
 *    En `<head>` de `frontend/app/index.html`:
 *    ```html
 *    <meta name="theme-color" content="#0f766e" />
 *    <meta name="apple-mobile-web-app-capable" content="yes" />
 *    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
 *    <meta name="apple-mobile-web-app-title" content="Alerta Dengue" />
 *    <link rel="manifest" href="/manifest.webmanifest" />
 *    <link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png" />
 *    <link rel="icon" type="image/svg+xml" href="/icons/icon-192.svg" />
 *    <link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png" />
 *    ```
 *
 * 2. Importar y registrar `pwaConfig` en `frontend/app/vite.config.ts` y verificar el build:
 *    ```ts
 *    import { VitePWA } from 'vite-plugin-pwa';
 *    import { pwaConfig } from './src/offline/pwaConfig';
 *
 *    export default defineConfig({
 *      plugins: [react(), VitePWA(pwaConfig)],
 *    });
 *    ```
 *    Luego ejecutar `npm run build` y confirmar que `dist/sw.js` y `dist/workbox-*.js`
 *    precachean los archivos `.onnx`, `.wasm`, JSON de reglas/precauciones y `municipios_coords.json`.
 */

export type WorkboxStrategy =
  | 'CacheFirst'
  | 'CacheOnly'
  | 'NetworkFirst'
  | 'NetworkOnly'
  | 'StaleWhileRevalidate';

export interface WorkboxRuntimeCacheRule {
  urlPattern: RegExp;
  handler: WorkboxStrategy;
  options: {
    cacheName: string;
    networkTimeoutSeconds?: number;
    expiration?: {
      maxEntries: number;
      maxAgeSeconds: number;
    };
    cacheableResponse?: {
      statuses: number[];
    };
  };
}

export interface PwaConfig {
  registerType: 'autoUpdate' | 'prompt';
  /** Se usa el archivo estático `public/manifest.webmanifest` como única fuente de verdad. */
  manifest: false;
  includeAssets: string[];
  workbox: {
    globPatterns: string[];
    maximumFileSizeToCacheInBytes: number;
    cleanupOutdatedCaches: boolean;
    clientsClaim: boolean;
    skipWaiting: boolean;
    navigateFallback: string;
    navigateFallbackDenylist: RegExp[];
    runtimeCaching: WorkboxRuntimeCacheRule[];
  };
}

export const PWA_THEME_COLOR = '#0f766e';
export const PWA_BACKGROUND_COLOR = '#ffffff';

/**
 * Límite ampliado a 25 MiB para que Workbox no omita los archivos `.wasm` de `onnxruntime-web`
 * ni los modelos `.onnx` (el límite por defecto de Workbox es 2 MiB).
 */
export const MAX_PRECACHE_FILE_SIZE_BYTES = 25 * 1024 * 1024;

export const pwaConfig: PwaConfig = {
  registerType: 'autoUpdate',
  manifest: false,
  includeAssets: [
    'manifest.webmanifest',
    'icons/icon-192.png',
    'icons/icon-512.png',
    'icons/icon-512-maskable.png',
    'icons/apple-touch-icon.png',
    'brand/logo.png',
    'favicon.png',
    'icons/icon-192.svg',
    'icons/icon-512.svg',
    'municipios_coords.json',
    '_redirects',
  ],
  workbox: {
    // Precachea shell de la app, íconos, JSON (reglas, precauciones, municipios_coords),
    // modelos ONNX y binarios/workers WASM de onnxruntime-web (.wasm y .mjs).
    globPatterns: ['**/*.{html,js,mjs,css,svg,png,ico,json,onnx,wasm,woff2,mp3}'],
    maximumFileSizeToCacheInBytes: MAX_PRECACHE_FILE_SIZE_BYTES,
    cleanupOutdatedCaches: true,
    clientsClaim: true,
    skipWaiting: true,
    navigateFallback: '/index.html',
    navigateFallbackDenylist: [/^\/v1\//, /^\/static\//, /\.(wasm|onnx|mjs)$/i],
    runtimeCaching: [
      {
        // Capas GeoJSON estáticas del mapa (`public/geo/*.geojson`).
        urlPattern: /\/geo\/.*\.geojson$/i,
        handler: 'CacheFirst',
        options: {
          cacheName: 'alerta-dengue-geo-v1',
          expiration: {
            maxEntries: 10,
            maxAgeSeconds: 60 * 60 * 24 * 30,
          },
          cacheableResponse: {
            statuses: [0, 200],
          },
        },
      },
      {
        // Manifiesto y metadatos de modelos en la API (`/v1/modelos/manifiesto`, etc.).
        urlPattern: /\/v1\/modelos\//i,
        handler: 'NetworkFirst',
        options: {
          cacheName: 'alerta-dengue-modelos-api-v1',
          networkTimeoutSeconds: 5,
          expiration: {
            maxEntries: 20,
            maxAgeSeconds: 60 * 60 * 24 * 7,
          },
          cacheableResponse: {
            statuses: [0, 200],
          },
        },
      },
      {
        // Archivos ONNX/JSON servidos dinámicamente desde `/static/modelos/`.
        urlPattern: /\/static\/modelos\/.*\.(onnx|json)$/i,
        handler: 'CacheFirst',
        options: {
          cacheName: 'alerta-dengue-modelos-static-v1',
          expiration: {
            maxEntries: 10,
            maxAgeSeconds: 60 * 60 * 24 * 30,
          },
          cacheableResponse: {
            statuses: [0, 200],
          },
        },
      },
    ],
  },
};

export default pwaConfig;
