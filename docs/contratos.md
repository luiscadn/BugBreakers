# Contratos entre equipos

Cada dueño llena su sección antes de las **17:00 del viernes 4-dic**. Cambiar un contrato después exige avisar a quienes lo usan. Contexto en el documento de solución, sección "Cronograma y contratos entre equipos".

| Contrato | Dueño | Lo usan | Estado |
| --- | --- | --- | --- |
| 1. Variables de cada modelo | Carol | José David, Isabella | Pendiente |
| 2. Esquema del paquete del municipio | José David | Isabella, Luis, Juan José | Borrador |
| 3. Endpoints y cuerpos JSON de la API | José David (públicos), María Juliana (panel y mapa) | Equipo móvil, María Juliana | Borrador (públicos) |
| 4. Lote de `/v1/sync` | José David y Luis | José David, Luis | Borrador (falta Luis) |
| 5. Reglas OPS y catálogo de precauciones | Isabella | José David, Juan José | Implementado |
| 6. Firmas de las funciones de la app | Isabella y Luis | Juan José | Lógica implementada; falta Luis |
| 7. GeoJSON del mapa | José David | María Juliana, Juan José | Borrador |

## 1. Variables de cada modelo · Carol

Por modelo: nombre, tipo, unidad, rango y orden exacto. Formato del JSON de metadatos en el documento de solución.

### Modelo B · `modelo_sintomas.onnx` (definido el 4-dic)

- Entrada: `float32`, forma `[1, 10]`, al input cuyo nombre está en `entrada_onnx` de `modelo_sintomas.json`. Orden según el campo `variables` del JSON: `fiebre, cefalea, dolrretroo, malgias, artralgia, erupcionr, diarrea, dias_enfermedad, edad, sexo_f`.
- Síntomas en 1 o 0. `dias_enfermedad` de 0 a 30. `edad` en años (6 meses = 0.5). `sexo_f`: 1 mujer, 0 hombre. **"No sé" = `NaN`** (el modelo lo rellena).
- Salida: arreglo de probabilidades; se usa la columna 1 (evolucionar a dengue con signos de alarma o grave).
- `umbrales.prioridad_hoy` del JSON separa "consulta hoy" de "consulta y vigila".
- Paridad contra `casos_prueba_sintomas.json`: diferencia menor a 0,0001.
- Vómito, dolor abdominal y sangrado no entran al modelo: son signos de alarma (contrato 5).

### Modelo A

Pendiente (Carol). Las columnas disponibles están en `data/processed/municipio_semana.csv`; ver `data_pipeline/reporte_calidad.md`.

## 2. Paquete del municipio · José David

**Estado: implementado (4-dic, 21:00)** con `python -m data_pipeline.run --solo paquetes`. Los nombres de `variables_fijas` se ajustan al contrato 1 cuando Carol cierre el Modelo A.

Lo sirve `GET /v1/municipios/{cod}/paquete`. La app (Luis) lo guarda en IndexedDB (`paquetes`) y lo usa sin internet. Se regenera cada semana.

```json
{
  "cod_divipola": "76001",
  "nombre": "CALI",
  "departamento": "VALLE DEL CAUCA",
  "version": "2026-W49",
  "generado_en": "2026-12-04T22:00:00-05:00",
  "lat": 3.4372,
  "lon": -76.5225,
  "variables_fijas": {
    "altitud_m": 1009,
    "pct_urbano": 0.98,
    "anios_con_brote_5": 3,
    "casos_hist_semana": {"1": 12.4, "2": 13.1, "...": 0, "53": 10.2},
    "temp_normal": {"1": 24.1, "2": 24.3, "...": 0, "53": 23.9}
  },
  "percentiles_clima": {
    "mes": {
      "1": {
        "lluvia_2s": {"p10": 4.0, "p35": 18.5, "p60": 35.2, "p90": 80.1},
        "lluvia_4s": {"p10": 12.0, "p35": 40.3, "p60": 71.0, "p90": 150.4},
        "temp_2s": {"p25": 23.5, "p50": 24.1, "p75": 24.8},
        "humedad_2s": {"p25": 72.0, "p50": 78.0, "p75": 84.0}
      },
      "...": {}
    }
  },
  "oni": {"valor": 2.73, "trimestre": "SON", "anio": 2026},
  "prediccion_vigente": {
    "anio": 2026,
    "semana_epi": 49,
    "horizonte": "t+2 a t+4",
    "probabilidad": 0.41,
    "nivel": "medio",
    "factores": [
      {"variable": "lluvia_4s", "texto": "Lluvias por encima de lo normal en las últimas 4 semanas"}
    ],
    "version_modelo": "1.0.0",
    "emitida_en": "2026-12-04T22:00:00-05:00"
  },
  "centros": [
    {"id": "760010012301", "nombre": "Hospital ...", "direccion": "Cra ...", "telefono": "602...",
     "lat": 3.45, "lon": -76.53, "tipo": "IPS pública", "tiene_urgencias": true}
  ],
  "version_precauciones": "1.0.0"
}
```

Reglas:
- Las claves de `casos_hist_semana` y `temp_normal` son la semana epidemiológica (`"1"` a `"53"`). Las de `percentiles_clima.mes` son el mes (`"1"` a `"12"`).
- La app elige el mes actual del teléfono para convertir "nada / poca / normal / mucha lluvia" en percentil 10 / 35 / 60 / 90, y "menos / igual / más calor" en 25 / 50 / 75.
- `prediccion_vigente` puede ser `null` si aún no hay modelo. La app muestra entonces "sin predicción" y usa solo las reglas.
- Unidades: lluvia en mm acumulados, temperatura en °C (NASA POWER, sesgada en montaña) y humedad en %. `casos_hist_semana` es el promedio de casos de esa semana en 2020–2024: **casos, no incidencia**, hasta tener la población del DANE. Por lo mismo, `pct_urbano` va en `null`.
- `centros`: hasta 20 IPS del municipio, primero las públicas (sin profesionales independientes, que son personas naturales). El `id` es el `codigohabilitacionsede` del REPS. **Hoy `lat`, `lon`, `telefono` y `tiene_urgencias` van en `null`**: el REPS no los trae. Se completarán a mano para los municipios de la demo.

## 3. Endpoints de la API · José David y María Juliana

Swagger (`/docs`) es la fuente definitiva una vez desplegado. Base: `https://<api>.onrender.com`. Todas las respuestas son JSON en UTF-8, y las fechas van en ISO 8601 con zona horaria (`-05:00`).

### Públicos para la app · José David (borrador, 4-dic, 17:00)

| Método y ruta | Entrada | Salida |
| --- | --- | --- |
| `GET /v1/salud` | — | `{"estado": "ok", "version": "0.1.0", "modelos": {"riesgo": "1.0.0", "sintomas": "1.0.0"}}` |
| `GET /v1/municipios` | — | `[{"cod_divipola": "76001", "nombre": "CALI", "departamento": "VALLE DEL CAUCA", "lat": 3.43, "lon": -76.52}]` (1.122 elementos; también está como archivo estático `municipios_coords.json`, contrato 7) |
| `GET /v1/municipios/{cod}/paquete` | `cod` de 5 dígitos | Paquete del contrato 2. `404` si el código no existe |
| `GET /v1/modelos/manifiesto` | — | `{"riesgo": {"version": "1.0.0", "onnx": "/static/modelos/modelo_riesgo.onnx", "meta": "/static/modelos/modelo_riesgo.json"}, "sintomas": {...}, "reglas": {"version": "ops-2026.1", "url": "..."}}` |
| `GET /v1/clima/{cod}/reciente` | `cod` | `{"cod_divipola": "76001", "hasta": "2026-12-03", "lluvia_2s": 41.2, "lluvia_4s": 95.0, "temp_2s": 24.6, "humedad_2s": 81.0, "percentiles": {"lluvia_2s": 64, "lluvia_4s": 70, "temp_2s": 58, "humedad_2s": 61}, "fuente": "open-meteo"}` (caché de 24 h) |
| `POST /v1/riesgo/evaluar` | `{"cod_divipola": "76001", "respuestas": {...cuestionario del lugar...}, "usar_clima_real": true}` | `{"probabilidad": 0.41, "nivel": "medio", "frecuencia": "4 de cada 10", "factores": [...], "ajustes_reglas": ["entorno_3_factores"], "version_modelo": "1.0.0"}` |
| `POST /v1/sintomas/evaluar` | `{"cod_divipola": "76001", "alarma": {"dolor_abdominal_intenso": "no", "vomito_persistente": "no", "sangrado": "no", "somnolencia": "no", "mareo_al_pararse": "no_se", "dificultad_respirar": "no"}, "variables": {"fiebre": 1, "cefalea": 1, "dolrretroo": null, "malgias": 1, "artralgia": 0, "erupcionr": 0, "diarrea": 0, "dias_enfermedad": 2, "edad": 34, "sexo_f": 1}, "embarazo": false}`. `null` = "no sé" | `{"nivel": "urgencias" \| "consulta_hoy" \| "consulta_vigila", "recomienda_prueba": true, "probabilidad": 0.27 \| null, "ajuste_regla": "embarazo" \| "menor_1" \| "mayor_65" \| null, "mensajes": ["..."], "version_modelo": "1.0.0", "version_reglas": "ops-2026.1"}`. Con signo de alarma (o "no sé" en uno), `nivel` = `urgencias` y `probabilidad` = `null`: no se consulta el modelo |
| `GET /v1/centros?lat=&lon=&radio_km=10` | Coordenadas y radio (máximo 50 km) | `[{"id": "...", "nombre": "...", "direccion": "...", "telefono": "...", "lat": 3.45, "lon": -76.53, "distancia_km": 1.8, "tiene_urgencias": true}]`, ordenado por distancia |
| `POST /v1/sync` | Lote del contrato 4 | Respuesta del contrato 4 |
| `POST /v1/auth/login` | `{"email": "...", "clave": "..."}` | `{"token": "<JWT>", "rol": "entidad", "municipios": ["76001"], "expira_en": "..."}`. El token va en `Authorization: Bearer <JWT>` |

Errores: `{"detalle": "texto"}` con `400`, `401`, `403`, `404`, `413`, `422` (validación), `429` (límite de peticiones) o `503` (clima no disponible).

Notas de la implementación (4-dic, 21:00):
- `GET /v1/auth/yo` con el token devuelve `usuario_id`, `rol` y `municipios`. Login limitado a 10 por minuto por IP.
- `GET /v1/centros`: los centros con coordenadas se filtran por radio; los del REPS sin coordenadas se agregan para el municipio más cercano al punto, con `distancia_km` = `null`.
- `POST /v1/riesgo/evaluar` con `usar_clima_real`: solo la lluvia real (Open-Meteo) reemplaza la respuesta; la temperatura sale de las respuestas, porque la de Open-Meteo no es comparable con los percentiles de NASA POWER.
- Mientras no estén los ONNX en `ml/export/`, los modelos son falsos (0,5) y `version_modelo` = `"falso"`.

### Panel y mapa · María Juliana

Pendiente: `/v1/mapa/riesgo`, `/v1/panel/*`.

## 4. Lote de `/v1/sync` · José David y Luis

**Estado: borrador de José David (4-dic, 17:00); falta revisión de Luis.**

`POST /v1/sync`, sin autenticación, limitado a 30 peticiones por minuto por IP y **50 registros por lote**.

```json
{
  "registros": [
    {"tipo": "evaluacion_lugar", "id": "1b9e8c3a-...", "creado_en": "2026-12-05T01:10:00-05:00",
     "cod_divipola": "76001", "celda_geo": "3.45,-76.53",
     "respuestas": {"zona": "urbana", "agua_almacenada": true, "cortes_agua": true, "llantas": false,
                    "basura": false, "recipientes": true, "vegetacion": false,
                    "lluvia_2s": "mucha", "calor": "mas", "casos_cerca": false},
     "probabilidad": 0.41, "nivel": "medio", "version_modelo": "1.0.0", "version_reglas": "ops-2026.1"},
    {"tipo": "test_sintomas", "id": "6f1c2d7e-...", "creado_en": "2026-12-05T01:12:00-05:00",
     "cod_divipola": "76001", "celda_geo": "3.45,-76.53", "rango_edad": "15-44",
     "sintomas": {"fiebre": "si", "cefalea": "si", "erupcionr": "no", "dolor_abdominal_intenso": "no_se"},
     "dias_enfermedad": 2, "signo_alarma": true, "recomienda_prueba": true, "nivel": "urgencias",
     "probabilidad": null, "version_modelo": "1.0.0", "version_reglas": "ops-2026.1"},
    {"tipo": "reporte", "id": "a9d24f10-...", "creado_en": "2026-12-05T01:15:00-05:00",
     "cod_divipola": "76001", "celda_geo": "3.45,-76.53", "tipo_reporte": "criadero",
     "descripcion": "Llantas con agua en el lote de la esquina"}
  ]
}
```

Respuesta `200`:

```json
{"aceptados": ["1b9e8c3a-...", "6f1c2d7e-..."], "rechazados": [{"id": "a9d24f10-...", "motivo": "descripcion supera 280 caracteres"}]}
```

Reglas:
- `id` es un UUID v4 creado en el teléfono. **Un id ya recibido cuenta como aceptado** (idempotencia): la app lo marca `enviado` y no lo reenvía.
- Se valida registro por registro: uno inválido va a `rechazados` y no tumba el lote. La app no reintenta los rechazados; los deja como `error` y los muestra en "Mis datos".
- `celda_geo`: `"lat,lon"` con exactamente 2 decimales (unos 1 km). Más decimales se rechazan, para no recibir ubicaciones exactas.
- `cod_divipola`: 5 dígitos y debe existir.
- Valores permitidos:
  - `rango_edad`: `<1`, `1-4`, `5-14`, `15-44`, `45-64`, `65+` (la edad exacta y el sexo se usan en el teléfono para el modelo, pero no se envían).
  - `nivel` de síntomas: `urgencias`, `consulta_hoy`, `consulta_vigila`.
  - `nivel` de lugar: `bajo`, `medio`, `alto`.
  - `tipo_reporte`: `casos_en_zona`, `criadero`, `fumigacion_pendiente`.
  - Respuestas de síntomas: `si`, `no`, `no_se`.
- **Campos de más se rechazan** (Pydantic `extra="forbid"`): cualquier nombre, documento, teléfono, correo o dirección hace que el registro vaya a `rechazados`.
- `descripcion`: máximo 280 caracteres.
- Los registros sin consentimiento nunca llegan: se quedan en el teléfono como `local`.
- Más de 50 registros → `413` con `{"detalle": "máximo 50 registros por lote"}`.

## 5. Reglas OPS y catálogo de precauciones · Isabella

**Estado: implementado (4-dic)** en `frontend/app/src/logic/data/`, con Vitest. Lo usan José David (carga en la base y en el paquete) y Juan José (las pantallas leen los textos de aquí, no los copian).

| Archivo | Versión | Contenido |
| --- | --- | --- |
| `reglas_ops.json` | `ops-2026.1` | Signos de alarma, preguntas de síntomas, regla de prueba, ajustes (embarazo, menor de 1, mayor de 65, entorno, casos cerca), conversión de respuestas a percentiles, mensajes obligatorios y textos de factores |
| `precauciones.json` | `prec-2026.1` | 15 precauciones con condiciones y contraindicaciones; `min_acciones` 5, `max_acciones` 8 |

**Esquemas formales** (JSON Schema draft-07) en `frontend/app/src/logic/data/schemas/`: `reglas_ops.schema.json` y `precauciones.schema.json`. `src/tests/logic/contrato5.test.ts` valida los dos JSON contra ellos y revisa reglas de seguridad (por ejemplo, que "no sé" siga activando urgencias). **José David:** puedes usar los mismos esquemas con `jsonschema` en Python para validar el catálogo al cargarlo en la base. Si cambia la forma, el test falla: avisar en el grupo antes del merge.

- `version` de `reglas_ops.json` es el `version_reglas` que va en cada resultado y en `/v1/sync`. Igual al `VERSION_REGLAS` de `backend/app/features/evaluacion/logica.py`.
- Cambio de texto → sube el último número. Cambio de forma → se avisa en el grupo antes del merge.
- **Ids de los signos de alarma = los de la API:** `dolor_abdominal_intenso`, `vomito_persistente`, `sangrado`, `somnolencia`, `mareo_al_pararse`, `dificultad_respirar`. `"si"` o `"no_se"` → `urgencias`, sin modelo.
- **Regla de prueba:** `fiebre` = sí y al menos 2 "sí" entre `cefalea`, `dolrretroo`, `malgias`, `artralgia`, `erupcionr`. `diarrea` no cuenta.
- **Umbrales por defecto** (si el JSON del modelo no los trae): `prioridad_hoy` 0,30; lugar `medio` 0,30 y `alto` 0,60 (iguales a la API).

Precaución:

```json
{
  "id": "vaciar_recipientes_agua",
  "texto": "Vacía, cepilla y voltea cada semana los recipientes con agua que no uses.",
  "nivel_minimo": "bajo",
  "condiciones": [{ "campo": "agua_almacenada", "op": "eq", "valor": "si" }],
  "contraindicaciones": [{ "campo": "cortes_agua", "op": "eq", "valor": "si" }],
  "prioridad": 2,
  "fuente": "OPS/OMS, control vectorial de Aedes aegypti"
}
```

- `condiciones`: **todas** deben cumplirse; vacía = siempre. `contraindicaciones`: si **alguna** se cumple, se excluye.
- `op`: `eq`, `neq`, `in`, `gte`. `campo`: una clave de `RespuestasLugar` (valores `"si"`, `"no"`, `"no_se"`), `nivel` o `num_factores_entorno`.
- `prioridad`: 1 = más importante. `texto` en imperativo, ≤ 140 caracteres.

Selección (`seleccionarPrecauciones`): filtrar por `nivel_minimo` ≤ nivel → condiciones y contraindicaciones → ordenar por prioridad (empate: orden del archivo) → máximo 8 → si quedan menos de 5, completar con las generales no contraindicadas, de menor nivel primero.

Garantizado por Vitest (en las 729 combinaciones de entorno × 3 niveles): siempre entre 5 y 8; con cortes de agua nunca sale `vaciar_recipientes_agua` y siempre sale `tanque_lavar_tapar`; en riesgo bajo nunca sale una de nivel alto.

## 6. Firmas de las funciones de la app · Isabella y Luis

**Estado: lógica implementada (4-dic); la parte de Luis es propuesta.** Las pantallas importan solo desde `src/logic` y `src/offline`.

### Lógica · Isabella (`src/logic/index.ts`, tipos en `src/logic/tipos.ts`)

```ts
type Respuesta3 = 'si' | 'no' | 'no_se';

evaluarSintomas(r: RespuestasSintomas): Promise<ResultadoSintomas>
interface RespuestasSintomas {
  alarma: Record<IdSignoAlarma, Respuesta3>;       // ids del contrato 5
  sintomas: Record<'fiebre'|'cefalea'|'dolrretroo'|'malgias'|'artralgia'|'erupcionr'|'diarrea', Respuesta3>;
  dias_enfermedad: number | null;                  // 0–30; null = no sé
  edad: number | null;                             // años; bebé < 1 año = 0.5; null = no sé
  sexo: 'f' | 'm' | 'no_se';
  embarazo: Respuesta3;                            // solo si sexo = 'f'; "no sé" cuenta como sí
}
interface ResultadoSintomas {
  nivel: 'urgencias' | 'consulta_hoy' | 'consulta_vigila';
  signo_alarma: boolean; signos_activados: IdSignoAlarma[];
  recomienda_prueba: boolean;
  probabilidad: number | null;                     // null con signo de alarma o sin modelo
  ajuste_regla: 'embarazo' | 'menor_1' | 'mayor_65' | null;
  mensajes: string[];                              // [mensaje del nivel, ajuste?, prueba?, no_diagnostico, no_aines]
  rango_edad: '<1'|'1-4'|'5-14'|'15-44'|'45-64'|'65+' | null;   // el que se envía en /v1/sync
  version_modelo: string;                          // 'regla-ops' con alarma; 'regla-ops-respaldo' si el ONNX no cargó
  version_reglas: string;
}

evaluarLugar(r: RespuestasLugar, paquete: PaqueteMunicipio, fecha?: Date): Promise<ResultadoLugar>
interface RespuestasLugar {
  cod_divipola: string; zona: 'urbana' | 'rural';
  agua_almacenada, cortes_agua, llantas, basura, recipientes, vegetacion, casos_cerca: Respuesta3;
  lluvia_2s: 'nada' | 'poca' | 'normal' | 'mucha'; calor: 'menos' | 'igual' | 'mas';
}
interface ResultadoLugar {
  probabilidad: number; nivel_modelo: NivelRiesgo; nivel: NivelRiesgo;   // nivel = tras las reglas
  frecuencia: { brotes: number; de_cada: 10; texto: string };
  factores: { variable: string; texto: string }[];                       // hasta 3
  ajustes_reglas: ('entorno_3_factores' | 'casos_cerca')[]; explicacion_ajustes: string[];
  precauciones: Precaucion[];                                            // 5 a 8
  mensajes: string[];                                                    // riesgo_no_oficial
  semana_epi: number; fecha_dato: string; version_modelo: string; version_reglas: string;
}

seleccionarPrecauciones(nivel: NivelRiesgo, r: Partial<RespuestasLugar>): Precaucion[]
preguntasSignosAlarma(), preguntasSintomas()   // { id, pregunta, ayuda }[]
mensajes()                                     // textos obligatorios del contrato 5
semanaEpi(fecha): { anio, semana }             // igual que la API
configurarFuente(f)                            // de dónde leer los modelos (por defecto /modelos/)
```

- No hacen peticiones de red: leen `public/modelos/` (precache de la PWA). `evaluarLugar` lanza `ModeloNoDisponible` si el ONNX no carga; la pantalla muestra `mensajes().modelo_no_disponible`.
- Modelo B: vector en el orden de `variables` del JSON, "no sé" = `NaN`, columna 1. Modelo A: la app arma `altitud_m, pct_urbano, anios_con_brote_5, casos_hist_semana, temp_normal, oni, oni_anom, sem_sin, sem_cos, lluvia_2s_pct, lluvia_4s_pct, temp_2s_pct` y los 6 de entorno (1/0/NaN); el modelo toma los que liste su JSON. **Carol:** si el Modelo A usa otros nombres o otra fórmula para `sem_sin`/`sem_cos` (hoy `2π·semana/52`), avisar.
- `pct_urbano` del paquete viene `null`: la app usa la respuesta urbana/rural (0,9 / 0,3). La API hoy no hace ese reemplazo (**José David**).
- Las respuestas de lugar van como `"si"/"no"/"no_se"`; para `/v1/sync` (contrato 4, booleanos) Luis convierte `"si"` → `true` y lo demás → `false`.

### Registros para guardar (traductor) · Isabella (`src/logic/registros.ts`)

`guardarRegistro` (Luis) recibe un objeto plano. Estas funciones puras convierten lo que devuelve la lógica en ese objeto, con **solo** lo que el contrato 4 permite enviar. Las pantallas las llaman justo antes de `guardarRegistro`.

```ts
registroDeLugar(respuestas: RespuestasLugar, resultado: ResultadoLugar, ubicacion: UbicacionRegistro): RegistroLugar
registroDeSintomas(respuestas: RespuestasSintomas, resultado: ResultadoSintomas, ubicacion: UbicacionRegistro): RegistroSintomas
registroDeReporte(datos: { tipo_reporte; descripcion }, ubicacion: UbicacionRegistro): RegistroReporte
// UbicacionRegistro = { cod_divipola: string; celda_geo: string | null }
```

- Lugar: `"si"` → `true`; `"no"` y `"no_se"` → `false`. El código del municipio va fuera de `respuestas`.
- Síntomas: los 6 signos de alarma y los 7 síntomas van en **un solo** diccionario `sintomas` (`si` / `no` / `no_se`). De la persona solo sale `rango_edad`: **nunca** edad exacta, sexo, embarazo, `signos_activados`, `ajuste_regla` ni `mensajes`.
- Reporte: `descripcion` recortada; más de 280 caracteres lanza `RangeError` (la pantalla limita el campo; no se corta en silencio). Vacía → `null`. La pantalla debe pedir que no escriban nombres, teléfonos ni direcciones.
- `celda_geo`: si no tiene exactamente 2 decimales se envía `null` (una ubicación más exacta no debe salir del teléfono). `cod_divipola` de 5 dígitos o `RangeError`.
- **Pendiente con José David:** `rango_edad` va `null` si la persona dijo "no sé" la edad; `/v1/sync` debe aceptarlo (o definir un valor, p. ej. `"desconocido"`). Y aceptar `embarazo` como `si/no/no_se` en `/v1/sintomas/evaluar` (hoy es booleano).
- **Pendiente con Luis:** renombrar sus tipos que chocan con los de la lógica (`RespuestasLugar` → `RespuestasLugarSync`), e importar `PaqueteMunicipio` y `RangoEdad` de `src/logic`. `paqueteMunicipio` ahora devuelve `{ paquete, origen, desactualizado }` y `ubicacionActual` puede traer `null`: las pantallas deben manejarlo.

### Offline · Luis (`src/offline/index.ts`) · propuesta, Luis confirma

```ts
guardarRegistro(registro: NuevoRegistro, consentimiento: boolean): Promise<string>  // UUID; sin consentimiento queda 'local'
pendientes(): Promise<number>
suscribirPendientes(cb: (n: number) => void): () => void
enviarAhora(): Promise<{ enviados: number; pendientes: number }>
ubicacionActual(): Promise<{ lat: number; lon: number; cod_divipola: string; celda_geo: string }>
paqueteMunicipio(cod: string): Promise<PaqueteMunicipio | null>
borrarMisDatos(): Promise<void>

type NuevoRegistro =
  | { tipo: 'evaluacion_lugar'; respuestas: RespuestasLugar; resultado: ResultadoLugar }
  | { tipo: 'test_sintomas'; respuestas: RespuestasSintomas; resultado: ResultadoSintomas }
  | { tipo: 'reporte'; tipo_reporte: 'casos_en_zona' | 'criadero' | 'fumigacion_pendiente'; descripcion: string; cod_divipola: string };
```

Mientras tanto, `src/offline/mock.ts` (simulado) exporta `paqueteMunicipio`, `ubicacionActual` y `pendientes`.

## 7. GeoJSON del mapa · José David

**Estado: borrador (4-dic, 17:00).** Los genera `python -m data_pipeline.run --solo geo` a partir de `data/raw/geo/`. **Sí se versionan**, porque son estáticos de producción.

| Archivo | Dónde | Propiedades de cada polígono | Elementos |
| --- | --- | --- | --- |
| `departamentos.geojson` | `frontend/panel/public/geo/` y `frontend/app/public/geo/` | `cod_dpto` (2 dígitos), `nombre` | 33 |
| `municipios.geojson` | `frontend/panel/public/geo/` y `frontend/app/public/geo/` | `cod_mpio` (5 dígitos, DIVIPOLA), `cod_dpto`, `nombre` | 1.122 |
| `comunas.geojson` | `frontend/panel/public/geo/` | `id` (`<cod_mpio>-<cod_comuna>`, ej. `76001-05`), `cod_mpio`, `nombre`, `tipo` (`Comuna`, `Localidad`, `Corregimiento`), geometría `MultiPolygon` | 465 (el DANE trae 466 polígonos; San Javier, `05001-13`, venía partida y se une) |
| `municipios_coords.json` | `frontend/app/public/` | Arreglo `[{"cod": "76001", "nombre": "CALI", "depto": "VALLE DEL CAUCA", "lat": 3.43, "lon": -76.52}]`, sin geometría | 1.122 |

Reglas:
- Coordenadas en WGS84 (lat/lon), geometría simplificada a unos 200 m y 5 decimales.
- Los nombres van en mayúsculas, como en el DANE. Para mostrarlos con tildes y formato de título, se convierten en el frontend.
- **La llave para unir datos es siempre el código**, nunca el nombre. Lo que devuelve `/v1/mapa/riesgo` trae `cod_dpto`, `cod_mpio` o `id` de comuna según el nivel.
- Para un municipio que no esté en los datos (p. ej. los códigos cambiados `27086` y `94663`), el frontend pinta "sin datos" en gris.
