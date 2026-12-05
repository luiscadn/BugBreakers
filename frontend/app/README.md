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
  logic/        Isabella    Reglas OPS, precauciones, modelos ONNX (hoy mock.ts)
  offline/      Luis        Dexie, sync, GPS, paquete (hoy mock.ts)
  services.ts   punto único por el que las pantallas llaman a logic/ y offline/
  types.ts      propuesta de contrato 6 y tipos del contrato 4
```

### Cómo se reemplazan los simulados
Las pantallas **solo** importan de `src/services.ts`. El módulo offline de Luis **ya es el real**. Para la lógica de Isabella, al entrar `feature/app-reglas` basta **una línea** en `src/services.ts`: `export * from './logic/mock'` → `export * from './logic'` (y borrar `logic/mock.ts`). Las firmas están en `src/types.ts`:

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

## Pendiente / límites conocidos
- **Funciones de lógica simuladas:** `src/logic/mock.ts` hasta que entre `feature/app-reglas` (ver "Cómo se reemplazan los simulados").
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
    icons/                     icon-192.svg e icon-512.svg
    geo/                       departamentos.geojson y municipios.geojson
  src/
    api/                       Cliente HTTP compartido (esqueleto app)
    components/                Componentes UI (Juan José Contreras)
    pages/                     Pantallas del recorrido ciudadano (Juan José Contreras)
    logic/                     Reglas OPS, precauciones y modelos ONNX (Isabella Cuervo)
    offline/                   Almacenamiento Dexie, geo, paquetes, sync y PWA (Luis Cadena)
```

> **Estado actual:** el módulo `src/offline/` y los estáticos PWA en `public/` están implementados y **ya integrados** con el esqueleto Vite (`package.json`, `vite.config.ts`, `index.html`) de Juan José. Falta la lógica clínica real de Isabella (hoy `src/logic/mock.ts`).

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
  - `public/manifest.webmanifest`, `public/icons/icon-192.svg`, `public/icons/icon-512.svg`, `public/_redirects`.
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

> Ya está integrado en esta rama (commit `2d7dbb0`); los pasos quedan como referencia:

1. Instalar dependencias necesarias en `frontend/app/`:

   ```bash
   cd frontend/app
   npm install dexie
   npm install -D vite-plugin-pwa vitest
   ```

2. Enlazar el manifiesto y metadatos en `frontend/app/index.html` dentro de `<head>`:

   ```html
   <meta name="theme-color" content="#0f766e" />
   <link rel="manifest" href="/manifest.webmanifest" />
   <link rel="icon" type="image/svg+xml" href="/icons/icon-192.svg" />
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

> **Nota:** el esqueleto (`package.json`, `vite.config.ts`) ya está integrado en esta rama y estas pruebas corren con `npm test`.

### 7. Prueba de aceptación en modo avión real (dispositivo físico)

Para validar la app desplegada por HTTPS (Render Static Site, con `public/_redirects` activo):

1. **Preparación con internet:** abrir la URL desplegada en Chrome (Android) o Safari (iPhone), seleccionar o detectar el municipio (para descargar su paquete a IndexedDB) y verificar que la app abre e instala como PWA.
2. **Activar modo avión real** (sin Wi-Fi ni datos móviles; el GPS sigue funcionando sin datos).
3. **Recorrido completo offline:**
   - Completar un cuestionario de lugar (confirmando que carga paquete y Modelo A/reglas sin red).
   - Completar un cuestionario de síntomas (confirmando que cargan las reglas OPS y el `.onnx`/`.wasm` sin red).
   - Crear un reporte comunitario marcando la casilla de consentimiento.
   - Abrir centros cercanos y confirmar que ordena por distancia Haversine sin internet.
4. **Verificar contador local:** comprobar que la barra superior y "Mis datos" muestran **3 pendientes**.
5. **Recuperar conexión:** desactivar el modo avión y esperar el evento `online` (o pulsar **"Enviar ahora"**). Confirmar que el contador baja a **0 pendientes**.
6. **Verificar sin duplicados:** revisar en el panel de entidades (o base de datos) que los 3 registros llegaron exactamente una vez.

### 8. Qué falta en offline / PWA

- Cerrar revisión del **Contrato 6** con Isabella en [`docs/contratos.md`](../../docs/contratos.md).
- ~~Integrar `pwaConfig` y `index.html`~~ y ~~ejecutar `npx vitest run src/offline/__tests__/offline.test.ts` sobre el esqueleto~~: ya integrado en `feature/app-pantallas` (falta el merge a `develop`).
- Desplegar `frontend/app/` en Render como Static Site (`VITE_API_URL` apuntando a la API desplegada y regla `/* /index.html 200` de `public/_redirects`).
- Ejecutar la prueba real en modo avión y verificar carga sin red de `.onnx` y `.wasm` en dispositivo físico.

---

## Decisiones

- **Sin Background Sync API:** se descartó `SyncManager` porque Safari en iOS no lo soporta. Se eligió sincronizar al iniciar la app, al recibir el evento `online` del navegador y con el botón manual **"Enviar ahora"**, respaldado por *backoff* exponencial (1 s a 60 s) y lock en memoria.
- **`public/manifest.webmanifest` como única fuente de verdad (`manifest: false` en `pwaConfig`):** evita duplicar definiciones entre el manifiesto estático y el objeto inline de `vite-plugin-pwa`.
- **Límite de precache Workbox en `25 MiB` (`MAX_PRECACHE_FILE_SIZE_BYTES`):** el límite por defecto de Workbox es 2 MiB y dejaría fuera el binario `.wasm` de `onnxruntime-web` o los modelos `.onnx`, rompiendo la inferencia en modo avión.
- **Saneamiento estricto en `construirPayloadRegistro`:** en lugar de enviar el objeto local tal cual, se construye una copia blanca por tipo de registro para nunca filtrar `estado_sync`, `error_sync` ni atributos extra ante `extra="forbid"` del backend.
- **Ventana de caché de 24 h y advertencia a los 14 días:** reduce tráfico innecesario en zonas de baja conectividad manteniendo actualizado el paquete semanal, y alerta al usuario si consulta datos municipales con más de dos semanas de antigüedad.
- **Mock tipado en `src/offline/mock.ts`:** permite a pantallas avanzar en paralelo sin bloquearse esperando IndexedDB o la API desplegada, respetando exactamente las firmas del Contrato 6.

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
