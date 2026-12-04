# App ciudadana (PWA) · Alerta Dengue

React + Vite + TypeScript + Tailwind. Funciona sin internet: las reglas, el catálogo y los modelos ONNX corren en el teléfono.

```bash
cd frontend/app
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest: reglas, precauciones, lugar y paridad ONNX
npm run build      # dist/ para Render (Static Site)
npm run modelos    # copia los ONNX reales de ml/export/ a public/modelos/
```

## Carpetas

| Carpeta | Dueño | Qué hay |
| --- | --- | --- |
| `src/pages/`, `src/components/` | Juan José | Pantallas. Hoy: inicio, cuestionario y resultado de lugar y de síntomas (versión base) |
| `src/logic/` | Isabella | Reglas OPS, precauciones, modelos ONNX, tipos (contratos 5 y 6) |
| `src/offline/` | Luis | Dexie, sync, GPS. Hoy solo `mock.ts` (simulado) |
| `public/modelos/` | Carol → Isabella | ONNX + JSON + casos de prueba. **Hoy son FALSOS** (`version: "falso"`) |
| `src/tests/` | Todos | Vitest |

## Lógica (`src/logic/`) · Isabella

Las pantallas importan solo desde `src/logic` (`index.ts`). Firmas en `docs/contratos.md`, contrato 6.

**Síntomas** (`sintomas.ts`), en este orden:
1. Signos de alarma: un "sí" o "no sé" → `urgencias`, sin modelo (`version_modelo: "regla-ops"`).
2. Regla de prueba: fiebre + 2 típicos → `recomienda_prueba`.
3. Modelo B (`modelo_sintomas.onnx`): ≥ `umbrales.prioridad_hoy` → `consulta_hoy`, si no `consulta_vigila`. "No sé" = `NaN`.
4. Embarazo (o "no sé" en mujer), menor de 1 año o mayor de 65 → `consulta_hoy`.
- Si el ONNX no carga: decide la regla de prueba (`version_modelo: "regla-ops-respaldo"`).

**Lugar** (`lugar.ts`): respuestas + paquete del municipio → variables del Modelo A (lluvia nada/poca/normal/mucha → percentil 10/35/60/90; calor → 25/50/75; urbano/rural → 0,9/0,3 si el paquete no trae `pct_urbano`) → probabilidad → nivel con los umbrales del JSON → 3 o más factores de entorno sube un nivel; "sé de casos cerca" sube un nivel (tope: alto) → hasta 3 factores → 5 a 8 precauciones.

**Precauciones** (`precauciones.ts` + `data/precauciones.json`): ver contrato 5.

### Modelos falsos y paridad

- `public/modelos/` tiene ONNX falsos con la misma forma que los de Carol (entrada `float_input` float32 `[1, n]`, salidas `label` y `probabilities`). Se regeneran con `python scripts/crear_onnx_falso.py` (requiere `onnx` y `onnxruntime`).
- Cuando Carol publique en `ml/export/`: `npm run modelos` y `npm test`. `paridad.test.ts` usa `ml/export/` si existe y exige diferencia < 0,0001 en los 20 `casos_prueba_*.json`.
- El WASM de onnxruntime-web (~11 MB) queda en `dist/assets/`. **Luis:** el precache de Workbox necesita `maximumFileSizeToCacheInBytes` ≥ 12 MB y debe incluir `/modelos/*`.

### Decisiones

- Ids de signos de alarma, niveles, umbrales por defecto y textos = los de `backend/app/features/evaluacion/logica.py`, para que offline y online den lo mismo.
- "No sé" nunca baja un nivel: en alarma cuenta como sí; en embarazo (mujer) cuenta como sí; en síntomas va como `NaN` al modelo y no suma a la regla de prueba.
- Los ajustes por reglas se muestran como regla ("subimos un nivel porque…"), no como IA.
- Ningún texto dice "tienes dengue" (prueba en `reglas.test.ts`).

### Falta

- Modelos reales de Carol y paridad con ellos.
- Confirmar con Carol los nombres de las variables del Modelo A y la fórmula de `sem_sin` y `sem_cos`.
- Centros cercanos en el resultado de urgencias (Juan José) y `guardarRegistro` tras cada resultado (Luis).
