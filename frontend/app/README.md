# App ciudadana · Alerta Dengue (PWA)

PWA en React + Vite + TypeScript + Tailwind para el público general. Sin registro, pensada para celulares de gama baja y lenguaje claro. Responsable de pantallas: Juan José Contreras.

## Correrla

```bash
cd frontend/app
npm ci                   # instala exactamente lo del package-lock.json
cp .env.example .env     # opcional: VITE_API_URL con la API de Render; sin ella usa datos simulados
npm run dev              # http://localhost:5173
npm test                 # Vitest (src/tests/app/ y src/offline/__tests__/)
npm run typecheck        # tsc -b --noEmit
npm run build            # tsc + vite build (genera dist/ y el service worker)
```

## Recorrido y rutas

| Ruta | Pantalla | Función |
| --- | --- | --- |
| `/` | Inicio: municipio (buscador sobre `municipios_coords.json` o GPS) y accesos | F1 |
| `/lugar` → `/lugar/resultado` | Cuestionario del lugar (10 preguntas) → semáforo con texto, frecuencia, 3 factores, fecha del dato, precauciones | F1, F2, F3 |
| `/sintomas` → `/sintomas/preguntas` → `/sintomas/resultado` | Aviso de no diagnóstico → signos de alarma primero → síntomas, días, edad, sexo y embarazo → nivel `urgencias` / `consulta_hoy` / `consulta_vigila` y recomendación de prueba | F4 |
| `/centros` | Lista por distancia (offline) y mapa Leaflet (en línea), "Cómo llegar", "Llamar" | F5 |
| `/mapa` | Municipios del departamento con el del usuario resaltado y su nivel | F5 |
| `/reportar` | Tipo, descripción de hasta 280 caracteres y consentimiento obligatorio | F6 |
| `/mis-datos` | Registros guardados, "Enviar ahora", fecha del paquete, "Borrar mis datos" | — |

Decisiones de diseño:
- **Una pregunta por pantalla**, sí / no / no sé, con "Atrás" y barra de avance.
- **Signos de alarma**: un "sí" o un "no sé" corta el cuestionario y manda a urgencias de inmediato (regla OPS), con botón para llamar al 123.
- **El color nunca va solo**: cada nivel lleva forma (● ▲ ■) y texto ("Riesgo alto").
- **Consentimiento**: casilla sin marcar. Sin marcarla el registro queda `local` y no se envía. En reportes es obligatoria.
- **Privacidad**: el reporte rechaza descripciones con teléfonos o correos; la ubicación es siempre la celda de ~1 km.
- Botones de 48 px o más, tipografía de 17 px, foco visible, `aria-live` en resultados.
- Siempre visibles: contador de "pendientes" y estado "Con / Sin internet".

## Estructura y quién toca qué

```text
src/
  pages/        Juan José   Pantallas
  components/   Juan José   Layout, Semaforo, Flujo (cuestionarios), Consentimiento, Avisos
  state/        Juan José   Municipio elegido, paquete y contador de pendientes (contexto)
  api/          compartido  cliente HTTP y catálogo de municipios
  logic/        Isabella    Reglas OPS, precauciones, modelos ONNX (ver "Lógica")
  offline/      Luis        Dexie, sync, GPS, paquete y configuración PWA
  services.ts   punto único por el que las pantallas llaman a logic/ y offline/
  types.ts      propuesta de contrato 6 y tipos del contrato 4
```

### Cómo se reemplazan los simulados
Las pantallas **solo** importan de `src/services.ts`. El módulo offline de Luis **ya es el real**. La lógica de Isabella **ya es la real**: `src/services.ts` hace `export * from './logic'` (el simulado `logic/mock.ts` se borró al entrar `feature/app-reglas`). Las firmas están en `src/types.ts`:

| Función | Dueño | Firma |
| --- | --- | --- |
| `evaluarSintomas(r)` | Isabella | `RespuestasSintomas → ResultadoSintomas` (`alarma` puede venir parcial si se cortó en un signo) |
| `evaluarLugar(r, paquete)` | Isabella | `RespuestasLugar, PaqueteMunicipio \| null → ResultadoLugar` |
| `seleccionarPrecauciones(nivel, r)` | Isabella | `→ Precaucion[]` |
| `guardarRegistro(nuevo, {cod_divipola, celda_geo, consentimiento})` | Luis | `→ Registro` (pone `id`, `creado_en`; estado `pendiente` o `local`) |
| `listarRegistros()`, `pendientes()`, `enviarAhora()`, `borrarMisDatos()` | Luis | ver `types.ts` |
| `ubicacionActual()` | Luis | `→ {lat, lon, cod_divipola, celda_geo}` |
| `paqueteMunicipio(cod)` | Luis | `→ PaqueteMunicipio` (contrato 2) |

Eventos: Luis debe disparar `window.dispatchEvent(new Event('registros-cambiaron'))` cuando cambie la cola; las pantallas se refrescan con eso.

### Accesibilidad (revisada en la Fase 3)
- Objetivos táctiles de 44 px o más (`min-h-tactil`, `.btn` de 48 px, opciones de 56 px); foco visible de 3 px; `lang="es"`.
- Color nunca solo: semáforo con forma y texto; estado de registros con texto; filtro de centros con "✓".
- Inputs con `label` (visible o `sr-only`); resultados y errores en regiones `role="status"` / `role="alert"`; enlaces repetidos ("Llamar", "Cómo llegar") con `aria-label` que nombra el centro.
- Revisión por lectura de código; **falta** pasar un lector de pantalla y Lighthouse en el celular.

### Mis datos: en qué va mi reporte (María Juliana, 5-dic)

- Cada reporte enviado muestra lo que la entidad de salud marcó en el panel: "La entidad lo recibió", "Lo están revisando", "Atendido" o "Revisado, sin acción", con una frase que lo explica. Así quien reporta sabe que alguien lo vio.
- La app pregunta por sus propios ids (`POST /v1/reportes/estado`, contrato 4.1) al abrir "Mis datos" con internet. Solo viajan los ids, que son al azar. El último estado se guarda en el teléfono y se ve sin internet; "Borrar mis datos" lo elimina.
- **Límite:** no hay notificación. La persona lo ve cuando abre "Mis datos". No se muestra el motivo que escribió la entidad.
- Código: `src/api/estadosReportes.ts`, `src/api/normalizarEstados.ts`; prueba en `src/tests/app/estadosReportes.test.ts`. La consulta real contra la API se probó en `backend/tests`; **falta verla de punta a punta en un celular** (reportar, cambiar el estado en el panel y abrir "Mis datos").

### Correcciones del 5-dic

- **El círculo de Zancu ya no tapa "Empezar".** Se oculta en `/lugar`, `/sintomas` y `/sintomas/preguntas`, donde el botón principal va abajo.
- **La casilla de consentimiento no tenía estilos.** `theme('colors.turquesa')` no es un color (es un grupo) y Tailwind descartaba toda la clase `.casilla` con un aviso al compilar. Ahora usa `colors.turquesa.DEFAULT`.

## Pendiente / límites conocidos
- `/mapa` solo colorea el municipio del usuario (viene del paquete). Cuando María Juliana publique `GET /v1/mapa/riesgo?nivel=municipio`, se pintan los demás municipios del departamento.
- Los centros del REPS aún no traen coordenadas ni teléfono (contrato 2): la lista sale sin distancia y el mapa no aparece hasta que se completen para los municipios de la demo. Nunca se muestran datos de personas naturales.
- El mapa necesita internet por las teselas de OpenStreetMap; la lista de centros y el contorno del municipio no.
- Probar en un celular real (Android) con la app desplegada, y capturas para la presentación: pendientes.
- Pruebas: Vitest en `src/tests/app/` (helpers puros: conversión de respuestas, mensajes, enlaces de centros, resumen de envío). No hay pruebas de componentes (sin jsdom); los recorridos se probaron a mano.
## Módulo offline y PWA (Luis)

Aplicación web progresiva (PWA, *offline-first*) para ciudadanía y líderes comunitarios. Contratos entre equipos en [`docs/contratos.md`](../../docs/contratos.md) y plan de tareas en [`docs/tareas.md`](../../docs/tareas.md).

## Estructura de `frontend/app/`

```text
frontend/app/
  public/
    manifest.webmanifest       Manifiesto PWA (display: standalone)
    _redirects                 Regla SPA para Render Static Site (/* /index.html 200)
    municipios_coords.json     Catálogo de 1.122 municipios (lat/lon) para GPS offline
    icons/                     icon-192/512 (.png y .svg), maskable y apple-touch-icon.png
    geo/                       departamentos.geojson y municipios.geojson
  src/
    api/                       Cliente HTTP compartido (esqueleto app)
    components/                Componentes UI (Juan José Contreras)
    pages/                     Pantallas del recorrido ciudadano (Juan José Contreras)
    logic/                     Reglas OPS, precauciones y modelos ONNX (Isabella Cuervo), con los modelos reales de Carol
    offline/                   Almacenamiento Dexie, geo, paquetes, sync y PWA (Luis Cadena)
```

> **Estado actual:** el módulo `src/offline/` y los estáticos PWA en `public/` están implementados, **integrados** con el esqueleto Vite (`package.json`, `vite.config.ts`, `index.html` con íconos iOS/Android y meta tags Apple) y **verificados** (`npm run typecheck`, `npm test` y `npm run build`). La lógica clínica real de Isabella (`src/logic/`) también está integrada.

---

## Offline, sincronización y PWA

El módulo en [`src/offline/`](src/offline/index.ts) garantiza que la app funcione en modo avión tras haberse abierto una vez con internet, sin perder ni duplicar registros y protegiendo la privacidad del usuario.

### 1. Archivos de `src/offline/`

| Archivo | Responsabilidad |
| --- | --- |
| [`db.ts`](src/offline/db.ts) | Esquema Dexie v4 (`AlertaDengueDB`, base `alerta_dengue_offline`). |
| [`types.ts`](src/offline/types.ts) | Tipos TypeScript alineados con los Contratos 2, 4 y 6. |
| [`storage.ts`](src/offline/storage.ts) | `guardarRegistro`, `pendientes`, `listarRegistros`, `borrarMisDatos` y `tablaParaTipo`. |
| [`geo.ts`](src/offline/geo.ts) | `ubicacionActual` (GPS offline + `municipios_coords.json`), `redondearCeldaGeo`, `haversineKm`, `buscarMunicipioMasCercano` y `centrosOrdenados`. |
| [`sync.ts`](src/offline/sync.ts) | `enviarAhora`, `iniciarAutoSync` y `construirPayloadRegistro` hacia `POST /v1/sync`. |
| [`paquetes.ts`](src/offline/paquetes.ts) | `paqueteMunicipio` (caché 24 h, aviso >14 días), `esPaqueteDesactualizado` y `verificarManifiestoModelos`. |
| [`apiBase.ts`](src/offline/apiBase.ts) | `resolverApiBase` y `construirUrlApi` (`VITE_API_URL`, `http://localhost:8000` en `DEV` o ruta relativa `''`). |
| [`pwaConfig.ts`](src/offline/pwaConfig.ts) | Configuración `VitePWA` + Workbox (`pwaConfig`, precache hasta 25 MiB y caché en tiempo de ejecución). |
| [`index.ts`](src/offline/index.ts) | Barril de exportación pública del Contrato 6. |
| [`mock.ts`](src/offline/mock.ts) | Implementación en memoria con las mismas firmas del Contrato 6 para pruebas de pantallas. |
| [`__tests__/offline.test.ts`](src/offline/__tests__/offline.test.ts) | Pruebas unitarias Vitest usando [`__tests__/mockDb.ts`](src/offline/__tests__/mockDb.ts). |

### 2. Qué se guarda en IndexedDB vs precache Workbox

#### IndexedDB (Dexie, base `alerta_dengue_offline`)

| Tabla | Clave primaria | Índices | Contenido |
| --- | --- | --- | --- |
| `paquetes` | `cod_divipola` | `version`, `actualizado_en` | Paquete municipal del Contrato 2 (`PaqueteMunicipio` en `json`). |
| `evaluaciones` | `id` (UUID v4) | `creado_en`, `estado_sync`, `cod_divipola` | Cuestionarios del lugar (`evaluacion_lugar`). |
| `tests` | `id` (UUID v4) | `creado_en`, `estado_sync`, `cod_divipola` | Cuestionarios de síntomas (`test_sintomas`). |
| `reportes` | `id` (UUID v4) | `creado_en`, `estado_sync`, `cod_divipola` | Reportes comunitarios (`reporte`). |

Adicionalmente, `verificarManifiestoModelos` guarda en `localStorage` (clave `alerta_dengue_manifiesto_modelos_v1`, sin datos personales) la última respuesta de `GET /v1/modelos/manifiesto` y su marca temporal.

#### Cache Storage (Service Worker Workbox en `pwaConfig.ts`)

- **Precache estático** (`globPatterns: ['**/*.{html,js,mjs,css,svg,png,ico,json,onnx,wasm}']`, límite ampliado a `25 MiB` en `MAX_PRECACHE_FILE_SIZE_BYTES` para cubrir el WASM de ~11 MB y los `.onnx`):
  - Shell de la aplicación (`index.html`, JS, CSS, íconos).
  - `public/manifest.webmanifest`, íconos PNG/SVG en `public/icons/` (`icon-192`, `icon-512`, `icon-512-maskable`, `apple-touch-icon`) y `public/_redirects`.
  - `public/municipios_coords.json`.
  - JSON de reglas OPS y precauciones, modelos `.onnx` y binarios `.wasm` de `onnxruntime-web` presentes en el build.
- **Runtime caching:**
  - `/geo/*.geojson`: `CacheFirst` (`alerta-dengue-geo-v1`, 30 días, máx. 10 entradas).
  - `/v1/modelos/*`: `NetworkFirst` (`alerta-dengue-modelos-api-v1`, timeout de 5 s, 7 días).
  - `/static/modelos/*.(onnx|json)`: `CacheFirst` (`alerta-dengue-modelos-static-v1`, 30 días).
- `navigateFallback: '/index.html'` con `navigateFallbackDenylist: [/^\/v1\//, /^\/static\//, /\.(wasm|onnx|mjs)$/i]` para no interceptar llamadas a la API, estáticos del backend ni binarios `.wasm`/`.onnx`.

### 3. Privacidad, consentimiento y manejo de errores

- **Consentimiento explícito (`local` vs `pendiente`):**
  - `guardarRegistro(registro, consentimiento)` asigna un UUID v4 en minúsculas (`crypto.randomUUID().toLowerCase()`) y `creado_en` ISO 8601.
  - Si `consentimiento === false`, el registro se guarda con `estado_sync: 'local'`. `pendientes()` no lo cuenta y `enviarAhora()` jamás lo lee ni lo transmite.
  - Si `consentimiento === true`, queda con `estado_sync: 'pendiente'`. Si `navigator.onLine` es `true`, dispara un intento inmediato en segundo plano.
- **Celda geográfica de ~1 km (`celda_geo`):**
  - `ubicacionActual()` lee el chip GPS offline (`enableHighAccuracy: true`, timeout 10 s), encuentra el municipio más cercano en `/municipios_coords.json` mediante Haversine y formatea `celda_geo` con `redondearCeldaGeo(lat, lon)` a exactamente 2 decimales (`"lat,lon"` usando `.toFixed(2)`, evitando `"-0.00"`), cumpliendo el patrón `^-?\d{1,2}\.\d{2},-?\d{1,3}\.\d{2}$`.
  - Si el usuario niega el permiso o el navegador no soporta geolocalización, nunca falla: retorna `fuente: 'sin_ubicacion'` y campos en `null`.
  - Las coordenadas exactas (`lat`, `lon`) solo se usan en memoria para `centrosOrdenados` (Haversine offline) y no se envían en `/v1/sync`.
- **Limpieza estricta contra `extra="forbid"`:**
  - `construirPayloadRegistro()` extrae únicamente las claves definidas en el Contrato 4 según `tipo` (y en `evaluacion_lugar.respuestas` filtra contra `CLAVES_RESPUESTAS_LUGAR`), descartando `estado_sync`, `error_sync` y cualquier campo extra accidental (como nombre, teléfono o claves desconocidas) que haría fallar la validación Pydantic del backend.
- **Manejo de rechazados (`error`):**
  - Si el backend devuelve un registro en `rechazados` dentro de `POST /v1/sync`, se actualiza en IndexedDB a `estado_sync: 'error'` con `error_sync: item.motivo`. No se reintenta automáticamente y se muestra en la pantalla "Mis datos".
  - Si un ID aparece en `aceptados` (incluso por idempotencia `ON CONFLICT DO NOTHING` ante un reenvío), pasa a `estado_sync: 'enviado'` con `error_sync: null`.
- **Borrado local (`borrarMisDatos()`):**
  - Ejecuta una transacción `'rw'` en Dexie que limpia por completo `evaluaciones`, `tests`, `reportes` y `paquetes` en IndexedDB, dejando `pendientes()` en `0`.

### 4. Cómo y cuándo sincroniza y refresca paquetes

- **Disparadores de `enviarAhora()`** (mediante `iniciarAutoSync()`):
  1. Al abrir/iniciar la aplicación si hay conexión (`navigator.onLine !== false`).
  2. Al recibir el evento `window` `'online'`.
  3. De forma manual cuando el usuario pulsa el botón **"Enviar ahora"**.
- **Mecánica de lotes y reintentos:**
  - Lock en memoria (`syncEnVuelo`) para evitar envíos paralelos; si llega otra solicitud en vuelo, marca un nuevo ciclo al terminar.
  - Lee todos los registros `'pendiente'` ordenados cronológicamente y los envía en lotes de máximo `50` registros a `POST /v1/sync` (timeout 15 s).
  - Ante error de red o HTTP `408`, `429` o `>= 500`, los registros permanecen `'pendiente'` y programa un reintento automático con *backoff* exponencial (`1 s`, `2 s`, `4 s`, `8 s`... hasta un máximo de `60 s`). El contador se reinicia al recuperar conexión o completar un lote.
  - **Sin Background Sync API:** no se utiliza `SyncManager` porque no tiene soporte en Safari de iOS; el esquema basado en apertura, evento `online` y botón manual funciona igual en Android y iOS.
- **Paquetes municipales y manifiesto de modelos (`paquetes.ts`):**
  - `paqueteMunicipio(cod_divipola)` lee Dexie primero; si `actualizado_en` tiene `<= 24 h`, retorna el caché (`origen: 'cache'`) sin golpear la red.
  - Si no existe o superó las `24 h` y hay conexión, consulta `GET /v1/municipios/{cod}/paquete` (timeout 10 s), actualiza Dexie y retorna `origen: 'red'`. Si falla la red, cae al caché previo si existe.
  - `esPaqueteDesactualizado()` marca `desactualizado: true` cuando `paquete.generado_en` supera los `14 días` para mostrar un aviso en pantalla.
  - `verificarManifiestoModelos()` consulta `GET /v1/modelos/manifiesto` como máximo cada 24 h (salvo `forzar = true`) y reporta `cambio_version` si cambia la versión de `riesgo`, `sintomas` o `reglas`.

### 5. Integrar `pwaConfig` en el esqueleto Vite (`package.json` y `vite.config.ts`)

> Ya está integrado y verificado en esta rama (`vite.config.ts`, `index.html` y build de `dist/sw.js`); los pasos quedan como referencia:

1. Instalar dependencias necesarias en `frontend/app/`:

   ```bash
   cd frontend/app
   npm install dexie
   npm install -D vite-plugin-pwa vitest
   ```

2. Enlazar el manifiesto y metadatos (incluidos los de Safari iOS) en `frontend/app/index.html` dentro de `<head>`:

   ```html
   <meta name="theme-color" content="#0f766e" />
   <meta name="apple-mobile-web-app-capable" content="yes" />
   <meta name="apple-mobile-web-app-status-bar-style" content="default" />
   <meta name="apple-mobile-web-app-title" content="Alerta Dengue" />
   <link rel="manifest" href="/manifest.webmanifest" />
   <link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png" />
   <link rel="icon" type="image/svg+xml" href="/icons/icon-192.svg" />
   <link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png" />
   ```

3. Conectar `pwaConfig` en `frontend/app/vite.config.ts`:

   ```ts
   import { defineConfig } from 'vite';
   import react from '@vitejs/plugin-react';
   import { VitePWA } from 'vite-plugin-pwa';
   import { pwaConfig } from './src/offline/pwaConfig';

   export default defineConfig({
     plugins: [react(), VitePWA(pwaConfig)],
   });
   ```

4. Conectar `iniciarAutoSync` y `verificarManifiestoModelos` al arrancar la app (por ejemplo en `src/App.tsx` o `src/main.tsx`), limpiando el listener en el `return` de `useEffect`.
5. Verificar el build de producción y el precache generado:

   ```bash
   npm run build
   ```

   Confirmar que `dist/sw.js` y `dist/workbox-*.js` incluyen `.html`, `.js`, `.css`, `municipios_coords.json`, los JSON de reglas/precauciones, los modelos `.onnx` y los archivos `.wasm` de `onnxruntime-web`.

### 6. Cómo ejecutar las pruebas (`vitest`)

Las pruebas unitarias del módulo están en [`src/offline/__tests__/offline.test.ts`](src/offline/__tests__/offline.test.ts) y cubren:
- Redondeo de `celda_geo` (2 decimales, negativos y `RangeError`).
- Distancia `haversineKm`, `buscarMunicipioMasCercano` y ordenamiento en `centrosOrdenados`.
- `guardarRegistro` con consentimiento `false` (`local`) y `true` (`pendiente`), UUID v4 y `pendientes()`.
- `enviarAhora` con lotes de 50 sobre 120 registros, limpieza de campos prohibidos (`extra="forbid"`), idempotencia, rechazo con `error` sin reintento y conservación de `'pendiente'` ante error de red.
- `paqueteMunicipio` (caché <24 h, refresco >24 h, fallback offline y `desactualizado > 14 días`) y `borrarMisDatos()`.

Una vez exista `package.json` con `vitest` configurado en `frontend/app/`:

```bash
cd frontend/app
npx vitest run src/offline/__tests__/offline.test.ts
```

> **Nota (verificada):** `npm run typecheck`, `npm test` (12 archivos, 242 pruebas, incluidas las 18 pruebas de `src/offline/__tests__/offline.test.ts`) y `npm run build` pasan sin errores. `dist/sw.js` precachea 28 entradas (12.695,61 KiB en total), incluyendo `assets/ort-wasm-simd-threaded-*.wasm` (11.246,03 kB, glue `.mjs` empaquetado en el bundle de `onnxruntime-web`), `modelos/*.onnx`, `modelos/*.json`, `municipios_coords.json`, `manifest.webmanifest`, `_redirects` e íconos PNG/SVG.

### 7. Prueba de aceptación en modo avión real (dispositivo físico)

Para validar la app desplegada por HTTPS (Render Static Site, con `public/_redirects` activo):

1. **Preparación con internet (sin App Store ni Play Store):** abrir la URL HTTPS desplegada en Render:
   - En **iPhone (Safari):** pulsar **Compartir → "Agregar a pantalla de inicio"**. Se instala gratis, sin cuenta de desarrollador ni cable, y funciona en modo avión tras la primera carga.
   - En **Android (Chrome):** aceptar el aviso de **"Instalar aplicación"** o menú → **"Agregar a pantalla de inicio"**.
   - Seleccionar o detectar el municipio para descargar su paquete a IndexedDB.
2. **Activar modo avión real** (sin Wi-Fi ni datos móviles; el GPS sigue funcionando sin datos).
3. **Recorrido completo offline:**
   - Completar un cuestionario de lugar (confirmando que carga paquete y Modelo A/reglas sin red).
   - Completar un cuestionario de síntomas (confirmando que cargan las reglas OPS y el `.onnx`/`.wasm` sin red).
   - Crear un reporte comunitario marcando la casilla de consentimiento.
   - Abrir centros cercanos y confirmar que ordena por distancia Haversine sin internet.
4. **Verificar contador local:** comprobar que la barra superior y "Mis datos" muestran **3 pendientes**.
5. **Recuperar conexión:** desactivar el modo avión y esperar el evento `online` (o pulsar **"Enviar ahora"**). Confirmar que el contador baja a **0 pendientes**.
6. **Verificar sin duplicados:** revisar en el panel de entidades (o base de datos) que los 3 registros llegaron exactamente una vez.

### 8. Estado de despliegue y cierre offline / PWA

- **Desplegado y verificado (4-dic):**
  - App ciudadana (Static Site Render, auto-deploy por `RENDER_DEPLOY_HOOK_APP` en `.github/workflows/deploy-render.yml`): `https://alerta-dengue-app.onrender.com`
  - API conectada (`VITE_API_URL`): `https://alerta-dengue-api.onrender.com`
  - Reescritura SPA (`/* → /index.html`, HTTP `200` en rutas como `/sintomas`), `sw.js`, `manifest.webmanifest` y `apple-touch-icon.png` activos por HTTPS.
  - **Contrato 6** implementado en [`src/services.ts`](src/services.ts) y [`docs/contratos.md`](../../docs/contratos.md).
  - Prueba real en modo avión e instalación como PWA completada en iPhone (sin App Store, vía Safari → Agregar a pantalla de inicio).
- **Pendiente final:** apoyar la prueba de punta a punta del equipo (y probar también en Android si se usa en la demo).

---

## Lógica (`src/logic/`) · Isabella

Las pantallas importan solo desde `src/logic` (`index.ts`). Firmas en `docs/contratos.md`, contrato 6.

**Síntomas** (`sintomas.ts`), en este orden:
1. Signos de alarma: un "sí" o "no sé" → `urgencias`, sin modelo (`version_modelo: "regla-ops"`).
2. Regla de prueba: fiebre + 2 típicos → `recomienda_prueba`.
3. Modelo B (`modelo_sintomas.onnx`): ≥ `umbrales.prioridad_hoy` → `consulta_hoy`, si no `consulta_vigila`. "No sé" = `NaN`.
4. Embarazo (o "no sé" en mujer), menor de 1 año o mayor de 65 → `consulta_hoy`.
- Si el ONNX no carga: decide la regla de prueba (`version_modelo: "regla-ops-respaldo"`).

**Lugar** (`lugar.ts`): respuestas + paquete del municipio → variables del Modelo A (lluvia nada/poca/normal/mucha → percentil 10/35/60/90; calor → 25/50/75; urbano/rural → 0,9/0,3 si el paquete no trae `pct_urbano`) → probabilidad → nivel con los umbrales del JSON → 3 o más factores de entorno sube un nivel; "sé de casos cerca" sube un nivel (tope: alto) → hasta 3 factores → 5 a 8 precauciones.

**Precauciones** (`precauciones.ts` + `data/precauciones.json`): ver contrato 5. **Primero van las que salen de las respuestas** (llantas, tanque, basura…) por prioridad, y después las generales (repelente, toldillo…) hasta completar 5 a 8. Así lo que la persona marcó nunca queda por fuera, aunque el riesgo sea alto.

**Registros** (`registros.ts`): convierte el resultado de la lógica en el registro que se guarda y se sincroniza. Es el único lugar que decide qué sale del teléfono (solo `rango_edad`, nunca edad exacta, sexo ni embarazo). Ver contrato 6.

**Esquemas** (`data/schemas/`): JSON Schema de `reglas_ops.json` y `precauciones.json`. `npm test` los valida (contrato 5).

**Textos obligatorios** (`src/tests/logic/textos.test.ts`): revisión automática de todos los textos de la app.
- Los 5 mensajes de `reglas_ops.json` son idénticos, palabra por palabra, a la tabla "Mensajes obligatorios en la app" del documento de solución (el test la lee del documento).
- Ningún texto de los catálogos ni de `pages/` y `components/` afirma un diagnóstico ("tienes dengue", "estás contagiado", "eres positivo"…).
- Ibuprofeno, naproxeno y aspirina solo aparecen para prohibirlos; el mensaje recomienda acetaminofén y suero oral.
- Pantallas de Juan José: `components/Avisos.tsx` debe traer los 5 textos idénticos al catálogo; el inicio de síntomas muestra el aviso de no diagnóstico, el resultado de síntomas el no diagnóstico, el no AINES y el botón al 123, y el resultado del lugar además el riesgo no oficial.

### Casos de la demo

Tres casos fijos en `src/tests/logic/casos_demo.test.ts` y descritos en `docs/demo.md`: urgencias, consulta hoy con prueba y consulta y vigila. Si el modelo real de Carol cambia el tercero, el test dice qué probabilidad dio y hay que escoger otro caso.

### Modelos y paridad

- `public/modelos/` tiene los modelos reales de Carol: Modelo B v2.0.0 (síntomas, umbral `prioridad_hoy` 0,4154) y Modelo A v1.0.0 (riesgo, umbrales medio 0,1507 y alto 0,2354). Para desarrollo sin ellos, `python scripts/crear_onnx_falso.py` genera falsos con la misma forma.
- Cuando Carol publique en `ml/export/`: `npm run modelos` y `npm test`. `leerCasos` (en `src/tests/logic/ayuda.ts`) acepta los casos como `{entrada, probabilidad}` o como `{x, p_esperada}`, que es como los exporta Carol. `paridad.test.ts` usa `ml/export/` si existe y exige diferencia < 0,0001 en los 20 `casos_prueba_*.json`.
- El WASM de onnxruntime-web (~11 MB) queda en `dist/assets/`. **Luis:** el precache de Workbox necesita `maximumFileSizeToCacheInBytes` ≥ 12 MB y debe incluir `/modelos/*`.

### Modelo A real: de las respuestas a las 12 variables (contrato 1)

`variablesModeloA(respuestas, paquete, semana, mes)` en `lugar.ts`. Lee `paquete.modelo_a`, con la misma forma que una entrada de `ml/export/paquetes_municipios.json` de Carol:

| Variable | Cómo sale |
| --- | --- |
| `sem_sin`, `sem_cos` | `sin` / `cos(2π · semana / 52)` |
| `lluvia_2s`, `lluvia_4s` | `percentiles_mes[mes]`: nada / poca / normal / mucha = p10 / p35 / p60 / p90 |
| `lluvia_anom_4s` | `lluvia_4s − normales_semana[semana].lluvia_4s` |
| `temp_anom_2s` | `percentiles_mes[mes].temp_2s` (menos / igual / más = p25 / p50 / p75) `− normales_semana[semana].temp` |
| `hum_anom_2s` | `0`: el cuestionario no pregunta humedad |
| `elevacion` | `modelo_a.elevacion`, o `variables_fijas.altitud_m` |
| `log_casos_hist_semana` | `modelo_a.log_casos_hist_semana[semana]`, o `ln(1 + variables_fijas.casos_hist_semana[semana])` |
| `log_casos_hist_anual`, `irca_prev` | `modelo_a` |
| `oni` | `paquete.oni.valor` (el más reciente), o `modelo_a.oni_ultimo` |

Lo que no se pueda calcular va en `NaN` y el ONNX lo imputa. Pruebas en `lugar.test.ts` con los datos reales de Tuluá (`src/tests/logic/fixtures/modelo_a_76834.json`).

### Decisiones de la lógica (Isabella)

- Ids de signos de alarma, niveles, umbrales por defecto y textos = los de `backend/app/features/evaluacion/logica.py`, para que offline y online den lo mismo.
- "No sé" nunca baja un nivel: en alarma cuenta como sí; en embarazo (mujer) cuenta como sí; en síntomas va como `NaN` al modelo y no suma a la regla de prueba.
- Los factores ("lo que más pesa") salen de las respuestas y del municipio, ordenados con la importancia del JSON del modelo. La lluvia solo cuenta como factor si la respuesta es "mucha".
- Los ajustes por reglas se muestran como regla ("subimos un nivel porque…"), no como IA.
- **Riesgo comparado (5-dic).** El Modelo A base saca probabilidades infladas por el balanceo 1:1 (de 0,22 a 0,93): con sus umbrales absolutos (0,15 y 0,24), 1.119 de 1.122 municipios salían "alto". Como el modelo sí ordena municipios (ROC-AUC 0,56), el nivel ahora dice dónde queda el municipio frente a los demás del país: debajo de 0,61 es bajo, entre 0,61 y 0,73 moderado y desde 0,73 alto (percentiles 33 y 67 de la semana 48 de 2026). Además, por encima de 2.200 m el nivel es bajo por regla (el *Aedes aegypti* casi no sobrevive; Bogotá daba 0,78). Aplica en Inicio, Mi zona, el mapa del departamento y Zancu. Código: `logic/riesgoComparado.ts`; cortes y fuente: `reglas_ops.json` (`lugar.cortes_comparados`); altitudes: `public/municipios_coords.json` (`alt`); pruebas: `tests/logic/riesgoComparado.test.ts`. **Pendiente:** los cortes son fijos; lo correcto es que la API los recalcule cada semana. El modelo y sus umbrales en `ml/export/` no cambian.
- **Modelo conectado en la app (5-dic).** Con internet, si el municipio tiene predicción del Modelo A conectado 4.2.0 (el del panel: casos recientes, ROC-AUC 0,91; 150 municipios), Inicio muestra esa, con la semana de los últimos casos publicados (hoy, la 48 de 2024). Sin internet o sin esa predicción, queda el modelo base con riesgo comparado. El mapa del departamento respeta los niveles del modelo conectado tal como los manda la API; el riesgo comparado solo se aplica a versiones 1.x. Código: `pages/inicio/Inicio.tsx` y `api/normalizarRiesgo.ts`; prueba: `tests/app/riesgoDepartamento.test.ts`.
- Ningún texto dice "tienes dengue" ni recomienda AINES (pruebas en `reglas.test.ts` y `textos.test.ts`).
- `ajv` (solo desarrollo) valida los JSON Schema del contrato 5.

### Falta (lógica)

- **José David:** decidir si el paquete de la API (contrato 2) trae el bloque `modelo_a` (abajo) o si la app lo lee de otro lado. Sin él, el Modelo A solo recibe altitud, casos históricos y ONI; el resto va en `NaN` y el riesgo casi no cambia con las respuestas.
- **Carol:** con el Modelo A real, Tuluá da "alto" con cualquier respuesta (probabilidad 0,57 a 0,62, umbral alto 0,2354). Por el submuestreo 1:1 la probabilidad no está calibrada, así que el texto "X de cada 10 semanas parecidas terminaron en brote" exagera.
- Centros cercanos en el resultado de urgencias (Juan José) y `guardarRegistro` tras cada resultado (Luis).

## Decisiones

- **Sin Background Sync API:** se descartó `SyncManager` porque Safari en iOS no lo soporta. Se eligió sincronizar al iniciar la app, al recibir el evento `online` del navegador y con el botón manual **"Enviar ahora"**, respaldado por *backoff* exponencial (1 s a 60 s) y lock en memoria.
- **`public/manifest.webmanifest` como única fuente de verdad (`manifest: false` en `pwaConfig`):** evita duplicar definiciones entre el manifiesto estático y el objeto inline de `vite-plugin-pwa`.
- **Límite de precache Workbox en `25 MiB` (`MAX_PRECACHE_FILE_SIZE_BYTES`):** el límite por defecto de Workbox es 2 MiB y dejaría fuera el binario `.wasm` de `onnxruntime-web` o los modelos `.onnx`, rompiendo la inferencia en modo avión.
- **Saneamiento estricto en `construirPayloadRegistro`:** en lugar de enviar el objeto local tal cual, se construye una copia blanca por tipo de registro para nunca filtrar `estado_sync`, `error_sync` ni atributos extra ante `extra="forbid"` del backend.
- **Ventana de caché de 24 h y advertencia a los 14 días:** reduce tráfico innecesario en zonas de baja conectividad manteniendo actualizado el paquete semanal, y alerta al usuario si consulta datos municipales con más de dos semanas de antigüedad.
- **Mock tipado en `src/offline/mock.ts`:** permite a pantallas avanzar en paralelo sin bloquearse esperando IndexedDB o la API desplegada, respetando exactamente las firmas del Contrato 6.

### Rediseño de resultados (Isabella, 4-dic)

Sobre el sistema "Dengue en Claro" (DESIGN.md), sin cambiar paleta ni tipografía:
- **Inicio:** el riesgo del municipio va en un bloque con el color del nivel, con "Por qué" (factores con icono, `components/Factores.tsx`), la acción principal y el aviso de estimación no oficial. El pie tiene un acceso directo al 123 y el aviso de privacidad.
- **Resultado del lugar:** bloque principal con el color del nivel; factores con icono; los ajustes por regla van en "Lo que sumaron tus respuestas" con la marca "Regla, no IA"; precauciones numeradas por prioridad.
- **Resultado de síntomas:** bloque principal por nivel; tarjeta de prueba recomendada; en "consulta hoy" y "consulta y vigila", la lista de signos de alarma a vigilar con el botón al 123; en urgencias, qué signos marcó la persona. Las frases cortas de los signos salen de `reglas_ops.json` (`corto`, vía `signosAlarmaCortos()`).
- **Centros:** se ven los 8 más cercanos y "Ver los N centros"; sin botón deshabilitado "Sin teléfono".
- **Corrección:** si el cuestionario se corta en un signo de alarma, los signos que no se preguntaron van como "no" (antes iban como "no sé" y el registro decía que la persona había marcado los 6). Sin corte, lo no respondido sigue siendo "no sé". Pruebas en `src/tests/app/pantallas.test.ts`.

### Voz y cuestionario con imágenes (Isabella, 4-dic)

Para personas mayores y con baja alfabetización, que son buena parte de la población rural con mala conexión:
- **Escuchar** (`components/Voz.tsx`): botón en cada pregunta, en las portadas de los cuestionarios y en los resultados. Lee con la voz del teléfono (Web Speech API, `speechSynthesis`) y elige la mejor voz en español: Colombia, luego Latinoamérica, prefiriendo las instaladas en el teléfono, que funcionan sin internet. Al tocarlo una vez se enciende el **modo voz** (`localStorage` `arca:voz`): cada pregunta nueva se lee sola. "Detener" lo apaga. Las lecturas de resultados incluyen los mensajes obligatorios (no diagnóstico, no ibuprofeno, 123). Si el navegador no tiene voz, el botón no aparece.
- **Cuestionario con imágenes** (`components/Ilustraciones.tsx`, tipo `multiple` en `Flujo.tsx`): en Mi zona, las 6 preguntas de sí/no del entorno pasan a una pantalla de objetos ilustrados (tanques, llantas, baldes y materas, basura, maleza, cortes de agua). Lo tocado = "sí", lo demás = "no"; "No estoy seguro" = "no sé" en todas, que nunca baja el riesgo. Mi zona pasa de 10 a 5 pasos. Urbana/rural también lleva ilustración.
- **Voz más natural:** `elegirVoz` puntúa Colombia > Latinoamérica > España y prefiere las voces neuronales ("Natural", "Online", "Google"…; Edge trae Salomé y Gonzalo de Colombia). Esas voces necesitan internet; sin conexión solo se usan las instaladas en el teléfono.
- **Voz grabada por una persona (opcional, la más natural y funciona sin internet):** grabar cada pregunta como `public/voz/<clave>.mp3` y poner la clave en `public/voz/indice.json` (lista de textos, p. ej. `["zona", "entorno", "alarma_sangrado", "fiebre"]`). La clave es el `id` de la pregunta en el cuestionario. Si la grabación existe suena ella; si no, la voz del teléfono. Los `.mp3` se precachean para usarlos sin internet.
- **Pictogramas de síntomas y signos de alarma** (13, en `Ilustraciones.tsx`): cada pregunta de síntomas muestra su dibujo (fiebre, dolor de cabeza, dolor detrás de los ojos, músculos, articulaciones, manchas, diarrea, dolor de estómago, vómito, sangrado, somnolencia, mareo y dificultad para respirar).
- **Volver:** botón "Volver" en todas las pantallas menos el inicio y los cuestionarios, que tienen su propio "Atrás".
- **El cuestionario no se reinicia:** Mi zona y Síntomas guardan el avance (respuestas y pregunta actual) en `localStorage` (`arca:avance:lugar` y `arca:avance:sintomas`, prop `guardarComo` de `Flujo`). Al cambiar de pestaña y volver, siguen donde iban. El avance se borra al terminar, al salir desde la primera pregunta, con "Empezar de nuevo" o a las 2 horas. Solo se guarda si ya se respondió algo.
- Pruebas: `src/tests/app/voz.test.ts` (elección de voz natural y sin internet, armado de la lectura, que "No estoy seguro" nunca dé menos riesgo que "Ninguno" y que cada síntoma del catálogo tenga pictograma).

### Centros solo para dengue (Isabella, 5-dic)

El REPS trae todo prestador habilitado (odontología, ortodoncia, ópticas, estética, terapias, laboratorios, atención en casa…) y OpenStreetMap repite algunos puestos de salud. `components/filtroCentros.ts` deja solo donde se puede consultar, hacer la prueba o ir a urgencias, y quita duplicados (se queda con el registro que tiene ubicación y teléfono). Nunca quita un centro con urgencias. Se aplica en la app, así que funciona aunque el paquete guardado en el teléfono sea anterior. Dos niveles: especialidades que nunca sirven (psiquiatría, oncología, ocular, odontología, estética) y una lista amplia revisada contra **todas las sedes IPS del REPS** de Tuluá, Cali y Bucaramanga (diagnóstico, laboratorios, salud laboral, audiología, dermatología, hogares…). Se conservan hospitales, centros y puestos de salud, ESE, clínicas pediátricas y materno infantiles. Pruebas en `src/tests/app/filtroCentros.test.ts`. Con los datos reales: Tuluá 49 → 40, Cali 80 → 72, Bucaramanga 53 → 50.

### Sin "X de cada 10" (Isabella, 5-dic)

El resultado de Mi zona ya **no dice "6 de cada 10 semanas parecidas terminaron en brote"**: el Modelo A se entrenó con submuestreo 1:1, así que su probabilidad no es una frecuencia real. Ahora muestra una escala Bajo / Moderado / Alto con el nivel resaltado y una frase honesta (`COMPARACION` en `src/logic/lugar.ts`): "Las condiciones de tu zona se parecen mucho a las de semanas que antes terminaron en brote", con la aclaración "Es una comparación con datos de años anteriores, no una probabilidad exacta". El mapa del departamento tampoco muestra "X de cada 10". Los campos `frecuencia.brotes` y `de_cada` se conservan por el contrato, pero no se muestran. Prueba en `lugar.test.ts`.
**Pendiente (José David):** `POST /v1/riesgo/evaluar` sigue devolviendo `"frecuencia": "X de cada 10"` (`backend/app/features/evaluacion/logica.py`); la app no la usa, pero conviene alinearla.

### Carga por partes (Isabella, 5-dic)

Para que la app abra rápido en celulares de gama baja:
- **Cada pantalla se descarga al abrirla** (`React.lazy` en `src/App.tsx`), menos el inicio. Cuando el teléfono queda libre se precargan en segundo plano, así que navegar se siente inmediato.
- **El motor de los modelos** (`onnxruntime-web`) se importa solo al calcular un resultado (`cargarOrt` en `src/logic/modelos.ts`).
- Resultado: el archivo inicial pasó de 1.146 KB a 343 KB (de 315 KB a 114 KB comprimido). Ya no aparece el aviso de más de 500 KB.
- **Sin internet funciona igual:** el service worker precachea todos los pedazos (62 archivos) en la primera visita.

### Seguimiento de la fase crítica, días 3 a 7 (Isabella, 5-dic)

Según la OPS, el dengue se complica entre el día 3 y el 7, cuando baja la fiebre; ahí ocurren las muertes evitables. Arca acompaña esos días:
- **Activación** (resultado de síntomas, si no fue urgencias y hay o hubo fiebre): tarjeta "Te acompaño los próximos días" con la línea de tiempo y el botón "Sí, acompáñame". Es opcional.
- **Cada vez que se abre Arca:** arriba del inicio, "Hoy es tu día 4, el de más cuidado", con la línea de días (fase crítica resaltada) y "Hacer el chequeo de hoy". Se lee en voz alta si el modo voz está encendido.
- **Chequeo diario** (`/seguimiento`): los 6 signos de alarma con pictogramas. Si marca uno → urgencias, 123 y centros. Si no → "Día 4: sin signos", con los cuidados de esa fase. Muestra el historial de chequeos.
- **Zancu** sabe en qué día vas ("¿en qué día voy?") y saluda con el día.
- **Lógica** pura en `src/logic/seguimiento.ts`: día de enfermedad (el día de inicio de síntomas es el día 1; "no sé" cuenta desde la consulta), fases (febril 1-2, crítica 3-7, recuperación 8-14) y chequeos (un "sí" del mismo día no se borra con un "no" posterior). Pruebas en `src/tests/logic/seguimiento.test.ts`.
- **Privacidad:** se guarda solo en el teléfono (`localStorage` `arca:seguimiento`), no se envía, y "Borrar mis datos" lo elimina. Termina solo después del día 14 o con "Ya me recuperé".
- **Límite:** no hay notificaciones programadas; el recordatorio aparece al abrir la app. Las notificaciones push necesitarían un servidor y permiso del usuario.

### Reporte escrito libremente (Isabella, 5-dic)

En Reportar, además de los tres tipos, está **"Escribir lo que vi"**: la persona escribe con sus palabras (mínimo 10 caracteres) y Arca **propone el tipo** por palabras clave (`components/clasificarReporte.ts`), que se puede cambiar con un toque. La API solo acepta tres tipos (contrato 4), así que no cambia el contrato: el texto viaja completo en `descripcion` y el panel lo muestra en "Reportes" y en "Reportes recientes" del resumen. Pruebas en `src/tests/app/reporte.test.ts`.

### Ronda de 10 minutos (Isabella, 5-dic)

Convierte el riesgo en acción medible. El Aedes pasa de huevo a adulto en unos 7 días: si cada semana se elimina el agua quieta, no alcanza a nacer.
- **Se arma sola** con cada resultado de Mi zona (sin tarjeta extra; el subtítulo de "Qué hacer esta semana" enlaza a ella). Si ya había una ronda esa semana, conserva lo marcado (`actualizarRonda`). Crea una lista con las precauciones que son **tareas de la casa** (lavar y tapar el tanque, voltear recipientes, llantas, basura, plantas, floreros, reportar) en primera persona ("Lavé el tanque con cepillo y lo tapé"), más "Recorrí la casa buscando agua quieta". Los hábitos (repelente, toldillo, manga larga) siguen en el resultado, pero no van en la lista.
- **Pantalla `/ronda`:** porcentaje en anillo, semanas seguidas (≥ 80 % cuenta), fecha de la próxima ronda, lista para marcar, celebración de Zancu al 100 % e historial por semana en barras.
- **Dónde vive:** en una píldora de la **cabecera** ("Ronda 2/5" con mini anillo), donde antes estaba "Al día", para no sumar tarjetas a ninguna pantalla. Se toca y abre `/ronda`.
- **Cada semana:** a los 7 días la píldora se resalta en verde ("Tu ronda") y la semana anterior pasa al historial. Zancu responde "¿cómo va mi ronda?".
- **Lógica** pura en `src/logic/ronda.ts`, con pruebas en `src/tests/logic/ronda.test.ts`. Se guarda solo en el teléfono (`arca:ronda`); "Borrar mis datos" la elimina.

### Zancu: el mosquito que conversa (Isabella, 4-dic)

Mascota y chat en `/zancu`, con un botón flotante en todas las pantallas (menos en los cuestionarios) y una tarjeta en el inicio.
- **Personaje** (`components/Mosquito.tsx`): un Aedes aegypti amigable con los colores de Arca y las bandas blancas en las patas del Aedes real. Tiene estados (quieto, habla, feliz, alerta): aletea, parpadea y mueve la boca al hablar.
- **Funciona sin internet** (`src/chat/`): `conocimiento.ts` es una base curada (OPS/OMS 2016 y MinSalud) con 22 temas; `motor.ts` entiende la pregunta con reglas, un modelo de intención propio (`clasificador.ts`, ver abajo) y palabras clave. No usa un modelo de lenguaje en la nube, así que no inventa respuestas ni necesita una llave de API.
- **Seguridad clínica primero**, en este orden: 1) cualquier signo de alarma escrito como lo diría la gente ("me sangran las encías", "me duele mucho la barriga") → urgencias y botón al 123; 2) "¿tengo dengue?" → nunca diagnostica: lleva al cuestionario y a la prueba; 3) "¿cómo está mi zona?" → responde con el riesgo real del municipio y dice que no es oficial; 4) el modelo de intención, si está seguro; 5) el tema con más palabras clave; 6) si no sabe, lo dice.
- Usa los mensajes obligatorios de `reglas_ops.json` (no diagnóstico, no AINES, urgencias, riesgo no oficial).
- **Accesible:** respuestas rápidas en botones, "Escuchar" en cada respuesta (con el modo voz se leen solas; las urgentes siempre), micrófono para dictar donde el navegador lo permite y botones de acción (evaluar mi casa, síntomas, centros, reportar, 123).
- Pruebas: `src/tests/app/chat.test.ts` (signos de alarma → 123, nunca diagnostica, AINES solo para prohibirlos y 10 preguntas comunes).

#### Modelo de intención de Zancu (María Juliana, 5-dic; versión 2.0.0)

Las palabras clave fallan cuando la persona lo dice de otra forma o con errores ("devuelve todo lo que toma", "wenas", "el guagua tiene calentura"). El modelo clasifica la pregunta en una de 25 intenciones: los 21 temas, signo de alarma, pedido de diagnóstico, riesgo de la zona y fuera de tema.

- **Qué es:** regresión logística sobre n-gramas de 2 a 4 letras. Se entrena con `python ml/zancu/entrenar_zancu.py` y exporta sus pesos a `src/chat/modelo_zancu.json` (unos 620 kB, 3.500 n-gramas). `src/chat/clasificador.ts` lo evalúa en TypeScript puro: corre sin internet, sin ONNX y en menos de un milisegundo.
- **Entrenado con un bot de personas** (`ml/zancu/bot_personas.py`): reescribe cada frase como la diría alguien del campo, de ciudad, de Cali, de la Costa, paisa, de Bogotá o Boyacá, de Nariño o Cauca, un joven que escribe abreviado o un adulto mayor, con sus palabras (mosco, plaga, pelao, chino, guagua, calentura) y con errores de escritura. De 920 frases escritas salen 8.277 de entrenamiento.
- **No genera texto.** Solo elige entre las respuestas escritas en `conocimiento.ts`, así que no puede inventar ni diagnosticar.
- **Las reglas van primero.** Signos de alarma, diagnóstico y riesgo de la zona se resuelven antes por reglas. El modelo solo puede **sumar** avisos de urgencias: si cree que la frase describe un signo de alarma que las reglas no reconocieron, manda a urgencias. Si no está seguro del tema (probabilidad menor de 0,55), deciden las palabras clave, como antes.
- **Cuánto aporta**, en frases que no se usaron para entrenar ni para fijar umbrales (`npm test` lo imprime; `responder(pregunta, ctx, { modelo: false })` apaga el modelo para comparar):

| | Prueba general (230 frases) | | Prueba de personas (107 frases) | |
| --- | --- | --- | --- | --- |
| | Palabras clave | Con el modelo | Palabras clave | Con el modelo |
| Responde con el tema correcto | 53,5 % | 86,1 % | 57,9 % | 93,5 % |
| Signos de alarma que manda a urgencias | 58,3 % | 95,8 % | 83,3 % | 100 % |
| Frases que no son de alarma y manda a urgencias | 1,5 % | 3,9 % | 1,2 % | 2,4 % |
| Pedidos de diagnóstico bien tratados | 80,0 % | 100 % | 100 % | 100 % |

- **Dónde falla:**
  - Manda a urgencias por error unas 4 de cada 100 frases que no son de alarma. Se aceptó ese costo a cambio de detectar más signos de alarma.
  - **Ninguna frase es de un usuario real.** Las escribió el equipo con ayuda de IA y el bot las varía con reglas. La prueba de personas la escribió la misma mano que las frases de entrenamiento de personas, así que su 93,5 % es optimista. Para saber cómo le va con gente de verdad hay que guardar preguntas reales (con consentimiento) y volver a medir.
  - El bot imita regiones con unas pocas muletillas y palabras; no cubre lenguas indígenas, creole ni todas las formas de hablar del país.
- Pruebas: `src/tests/app/zancu_modelo.test.ts`: paridad con Python (40 casos), el modelo nunca quita un aviso de urgencias ni cambia un "no diagnostico", y la comparación de la tabla en las dos pruebas.
- Para mejorarlo: `python ml/zancu/entrenador.py`, un bot en la terminal al que le escribes frases, te dice qué entendió, lo corriges y vuelve a entrenar (detalle en `ml/README.md`). Después, `npm test`.

### Decisiones de las pantallas (Juan José)

- **`Respuesta3` (`si` / `no` / `no_se`) acordado con Isabella:** todo lo no preguntado o dudoso se manda como `no_se`; las pantallas convierten con `respuesta3()` en `src/components/cuestionarios.ts` y nunca inventan un "no".
- **`package.json` es el superconjunto** de lo que pidieron Juan José (esqueleto, Leaflet, router), Luis (Dexie, `vite-plugin-pwa`) e Isabella (`onnxruntime-web`, `ajv`, Vitest); versiones fijas, un solo `package-lock.json`.
- **Un único punto de entrada:** las pantallas importan solo de `src/services.ts`; cambiar de simulado a real es una línea.
- **Textos obligatorios desde la lógica:** los avisos (no diagnóstico, no ibuprofeno, 123, no oficial, consentimiento) salen de `mensajes()`, no se copian en las pantallas.
- **Centros desde el paquete del municipio:** la lista funciona sin internet; el mapa Leaflet se carga bajo demanda (`lazy`) y solo con internet. Solo se muestra nombre, dirección y teléfono de la sede, nunca datos de personas naturales.
- **Mapa del departamento:** el nivel del municipio se dice siempre con texto y forma, no solo con color; el resto de municipios se pintan en gris hasta que haya endpoint del mapa.

### Rediseño "Dengue en Claro", fase D1 (fundamentos)

Especificación en [`DESIGN.md`](DESIGN.md). Qué quedó:

- **Fuentes locales** con `@fontsource` (Manrope 600/700/800 y Atkinson Hyperlegible 400/700, solo `latin`), importadas en `main.tsx`. Los `.woff2` entran al precache (`woff2` en `globPatterns` de `src/offline/pwaConfig.ts`, única línea tocada de offline).
- **Tokens** en `tailwind.config.js` (primitivos de marca, semánticos `riesgo-bajo|moderado|alto`, `urgencia`, `sin-datos`; escala `display…aux`; radios `control|contenedor|pill`; `tactil` = 48 px). Se eliminó el color `marca`. Los componentes están en `src/index.css`: `.btn-primario|secundario|urgente|fantasma`, `.contenedor-info`, `.fila-accion`, `.campo`, `.pildora`, `.opcion`. `.btn-peligro`, `.btn-suave` y `.tarjeta` quedan como alias temporales hasta las fases siguientes.
- **Componentes nuevos:** `Iconos.tsx` (set lineal, trazo 1.75), `Logo.tsx` (isotipo + wordmark), `RiskRings.tsx` (anillos de riesgo con revelado único opcional), `Urgencia.tsx` (bloque y sello de urgencia, sin anillos), `riesgo.ts` y `estadoEnvio.ts` (lógica pura con prueba en `src/tests/app/riesgo.test.ts`). `Semaforo.tsx` ahora usa los anillos.
- **Layout:** barra superior con logo, municipio y píldora de envío (Al día, N por enviar, Enviando…, Sin internet, No se pudo enviar) que lleva a `/mis-datos`; navegación inferior de 5 destinos de 64 px. `AppState` expone `enviando` y `errorEnvio`, derivados del evento `online` y del resultado de `iniciarAutoSync`, sin tocar offline.
- **Marca:** el nivel `medio` se muestra como "Riesgo moderado". Manifest, `index.html`, favicon e iconos nuevos (isotipo sobre marfil, con margen seguro para maskable).
- **Pendiente:** el estado "Enviando…" solo se activa al volver el internet; un envío manual desde Mis datos no lo marca. Las pantallas siguen con clases viejas (`slate`, `rounded-xl`) hasta las fases D2 en adelante.

### Rediseño "Dengue en Claro", fase D2 (recorrido principal)

- **Inicio:** sin municipio, eslogan en display, buscador con icono (resultados de 56 px) y "Usar mi ubicación" con estados explicados (buscando, permiso bloqueado, sin GPS, error). Con municipio: nombre en display, "Cambiar", anillos del `prediccion_vigente` del paquete (punteados con "Aún sin estimación para esta semana" si no hay), "Evaluar mi entorno" y filas de acción; el mapa dice "Necesita internet" sin conexión. "Mis datos guardados" queda como enlace al pie.
- **Flujo de preguntas (`Flujo.tsx`):** una por pantalla, progreso segmentado turquesa, `.opcion` en la mitad inferior que avanza 160 ms después de tocar (8 px + opacidad; sin espera con reduce motion), foco al título de cada pregunta (`h1`), stepper de 56 px para días y campo + "No sé" para la edad. `textoAvance()` arregla el contador: la última pregunta visible dice "Casi terminamos" si falta una condicional (embarazo), así el total no salta de "16 de 16" a "17 de 17". Los signos de alarma llevan la marca "Signo de alarma" (`marca: 'alarma'`). Prueba en `src/tests/app/flujo.test.ts`.
- **Resultados:** `ResultadoLugar` con anillos grandes y revelado único, nivel en `h1`, frecuencia como frase grande, "Por qué", "Ajustes por reglas (no es inteligencia artificial)", "Qué hacer ahora" (la primera destacada) y estado sin datos con acción. `ResultadoSintomas` usa `BloqueUrgencia` con "Llamar al 123" y, en consulta hoy / consulta y vigila, tono informativo. `Consentimiento` con casilla de 28 px (`.casilla`) sin marcar y `variante="secundario"` en los resultados.
- **Avisos:** `Aviso` y `AvisosResultado` usan tokens; `TEXTOS` no cambió.
- **Pendiente:** Centros, Reportar, Mapa y Mis datos, y los alias `.btn-peligro|.btn-suave|.tarjeta`, para las fases siguientes. Sin revisión visual en dispositivo real.

### Rediseño "Dengue en Claro", fase D3 (pantallas de apoyo y estados)

- **Centros:** título con el municipio, filtro "Solo con urgencias" como interruptor (`role="switch"`, `.interruptor`), mapa Leaflet con teselas desaturadas (`.mapa-claro`) y marcadores SVG propios (pin petróleo con punto turquesa; con cruz si tiene urgencias). La lista son filas (`.fila-lista`) con nombre, distancia, tipo, y "Llamar" y "Cómo llegar" como `.btn-compacto` de 48 px. Sin internet: aviso de que el mapa necesita conexión y la lista sigue. Sin ubicación: explica por qué va en orden alfabético.
- **Mapa del departamento:** paleta cartográfica de DESIGN.md (bajo, moderado, alto y "sin datos" con patrón diagonal SVG inyectado en el renderer de Leaflet), límites blancos de 1,2 px y borde petróleo de 3 px en tu municipio. Leyenda permanente con símbolo y palabra, fuente, horizonte (próximas 2 a 4 semanas), fecha del dato, aviso de no oficial y tabla accesible en `<details>`. Sin datos del mapa: estado vacío con "Reintentar". Solo el municipio elegido tiene nivel (el paquete no trae el resto); los demás salen como "Sin datos en esta vista".
- **Reportar:** tres `.opcion` grandes con icono, descripción con contador `n/280`, aviso de no escribir datos personales, consentimiento sin marcar y botón "Guardar reporte" (pasa a "Enviar reporte" con consentimiento e internet; `Consentimiento` recibe `etiquetaConEnvio`). Se cambió "Casos de dengue en mi zona" por "Personas enfermas en mi zona" para no afirmar que alguien tiene dengue; el valor `casos_en_zona` no cambió.
- **Mis datos:** estado de envío arriba con la píldora compartida (`PildoraEstado`, también usada en `Layout`) y una frase por estado; "Enviar ahora" deshabilitado con motivo cuando no hay pendientes o internet; registros como filas con estado en símbolo + palabra (Solo en tu teléfono, Por enviar, Enviado, No se pudo enviar); vigencia del paquete en días; "Borrar mis datos" pide confirmación en `HojaInferior` (focus trap, Escape y toque fuera cierran, devuelve el foco).
- **Estados vacíos:** `EstadoVacio` (qué pasó, qué hacer, una acción) en `RequiereMunicipio`, la 404, Centros, Mapa y Mis datos.
- **Barrido:** no quedan clases `slate-`, `red-`, `amber-`, `green-`, `marca-`, `tarjeta`, `btn-peligro` ni `btn-suave` en `src/`; se eliminaron los alias de `index.css`. Nuevas: `.btn-compacto`, `.btn-destructivo`, `.fila-lista`, `.interruptor`, `.hoja`, `.mapa-claro`, `.muestra-nivel`.
- **Pendiente:** sin revisión visual en dispositivo real. El mapa solo puede pintar otros municipios cuando se consuma `GET /v1/mapa/riesgo` (requiere decisión sobre llamarlo desde `services.ts`). *(Resuelto en D4.)*

### Rediseño "Dengue en Claro", fase D4 (pulido final)

- **Mapa del departamento:** `src/api/riesgoDepartamento.ts` llama a `GET /v1/mapa/riesgo?nivel=municipio&depto=NN` con `construirUrlApi` (ahora re-exportada por `services.ts`). El normalizador (`src/api/normalizarRiesgo.ts`, probado en `src/tests/app/riesgoDepartamento.test.ts`) descarta filas inválidas y pasa los códigos a 5 dígitos. Se pintan todos los municipios que vengan; los demás quedan "sin datos" con patrón. La leyenda muestra la fecha del dato y "Datos de demostración" si `simulado` es true. La lista accesible va de mayor a menor probabilidad con símbolo, palabra y "x de cada 10". Si la llamada falla, se ve solo tu municipio (paquete offline) con aviso.
- **Intro de síntomas:** "Empezar" vive en una barra fija sobre la navegación (marfil, borde superior fino, safe-area); el aviso de no diagnóstico es texto simple y "llamar al 123" sigue en el contenido.
- **Stepper numérico:** sin flechas nativas (CSS), iconos `menos` y `mas` de `Iconos.tsx`, `inputMode="numeric"`.
- **Layout:** en Inicio con municipio elegido no se repite el municipio en la barra superior.
- **Centros:** marcadores de 28 px; el más cercano es turquesa y de 40 px, y su fila va primera con "El más cercano". El mapa ajusta el zoom al conjunto (`fitBounds`, margen 40 px).
- **Píldora de estado:** `enviarAhora` (en `services.ts`) emite `envio-iniciado` y, al terminar, `registros-cambiaron` con `detail.errorRed`; `AppState` enciende y apaga `enviando` y `errorEnvio` con ambos.
- **Contraste verificado:** ver la tabla de abajo. Se oscurecieron dos tokens para cumplir sobre el fondo agua: `petroleo-suave` #517172 → #4A6A6B y texto turquesa nuevo `turquesa-texto` #226F6C (el turquesa #287C79 queda para bordes y rellenos, donde basta 3:1).
### Contraste verificado

Calculado con `node scripts/contraste.mjs` (fórmula WCAG 2.x). Todas cumplen AA (≥ 4.5:1).

| Pareja | Contraste |
|---|---|
| Petróleo sobre marfil  (#103E43 / #F8F5EB) | 10.74:1 |
| Petróleo sobre blanco  (#103E43 / #FFFFFF) | 11.72:1 |
| Petróleo sobre agua  (#103E43 / #D3E8E4) | 9.17:1 |
| Petróleo sobre brote (botón)  (#103E43 / #BDE78D) | 8.36:1 |
| Petróleo 72 % sobre marfil (calculado)  (#517172 / #F8F5EB) | 4.87:1 |
| Petróleo suave #517172 sobre marfil  (#4A6A6B / #F8F5EB) | 5.40:1 |
| Petróleo suave #517172 sobre blanco  (#4A6A6B / #FFFFFF) | 5.89:1 |
| Petróleo suave #517172 sobre agua  (#4A6A6B / #D3E8E4) | 4.61:1 |
| Turquesa (bordes) sobre marfil  (#287C79 / #F8F5EB) | 4.53:1 |
| Turquesa (bordes) sobre blanco  (#287C79 / #FFFFFF) | 4.94:1 |
| Turquesa texto sobre agua  (#226F6C / #D3E8E4) | 4.62:1 |
| Turquesa texto sobre marfil  (#226F6C / #F8F5EB) | 5.41:1 |
| Riesgo bajo sobre su fondo  (#245B40 / #E0F0E4) | 6.71:1 |
| Riesgo moderado sobre su fondo  (#765008 / #FFF0C2) | 6.33:1 |
| Riesgo alto sobre su fondo  (#9B381E / #FCE4D8) | 5.78:1 |
| Urgencia sobre su fondo  (#A61B29 / #FDE8EB) | 6.38:1 |
| Sin datos sobre su fondo  (#435457 / #E8EDED) | 6.72:1 |
| Riesgo bajo sobre marfil  (#245B40 / #F8F5EB) | 7.28:1 |
| Riesgo moderado sobre marfil  (#765008 / #F8F5EB) | 6.59:1 |
| Riesgo alto sobre marfil  (#9B381E / #F8F5EB) | 6.46:1 |
| Urgencia sobre marfil  (#A61B29 / #F8F5EB) | 6.85:1 |
| Botón urgente: blanco sobre urgencia  (#FFFFFF / #A61B29) | 7.47:1 |
| Botón urgente (pulsado): blanco sobre urgencia oscuro  (#FFFFFF / #8F1723) | 9.07:1 |
- **Revisión con `web-design-guidelines`:** sin hallazgos que corregir en lo tocado salvo `scroll-padding` inferior, subido a 160 px porque la barra fija de Intro y la navegación podían tapar el foco.
