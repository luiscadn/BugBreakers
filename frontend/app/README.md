# App ciudadana · Alerta Dengue (PWA)

PWA en React + Vite + TypeScript + Tailwind para el público general. Sin registro, pensada para celulares de gama baja y lenguaje claro. Responsable de pantallas: Juan José Contreras.

## Correrla

```bash
cd frontend/app
npm install
cp .env.example .env     # opcional: VITE_API_URL con la API de Render; sin ella usa datos simulados
npm run dev              # http://localhost:5173
npm run build            # tsc + vite build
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
Las pantallas **solo** importan de `src/services.ts`. Cuando Isabella y Luis suban lo real, se cambian los `export … from` de ese archivo y se borran `logic/mock.ts` y `offline/mock.ts`. Las firmas están en `src/types.ts`:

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

## Pendiente / límites conocidos
- `/mapa` solo colorea el municipio del usuario (viene del paquete). Cuando María Juliana publique `GET /v1/mapa/riesgo?nivel=municipio`, se pintan los demás municipios del departamento.
- Los centros del REPS aún no traen coordenadas ni teléfono (contrato 2): la lista sale sin distancia y el mapa no aparece hasta que se completen para los municipios de la demo.
- El mapa necesita internet por las teselas de OpenStreetMap; la lista de centros no.
- PWA (manifest, service worker, precache de ONNX y WASM): lo configura Luis en `vite.config.ts`.
- Pruebas Vitest: las configura Isabella; los recorridos se probaron a mano y con un script de Playwright.
