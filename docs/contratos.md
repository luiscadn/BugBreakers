# Contratos entre equipos

Cada dueño llena su sección antes de las **17:00 del viernes 4-dic**. Cambiar un contrato después exige avisar a quienes lo usan. Contexto en el documento de solución, sección "Cronograma y contratos entre equipos".

| Contrato | Dueño | Lo usan | Estado |
| --- | --- | --- | --- |
| 1. Variables de cada modelo | Carol | José David, Isabella | Borrador |
| 2. Esquema del paquete del municipio | José David | Isabella, Luis, Juan José | Borrador |
| 3. Endpoints y cuerpos JSON de la API | José David (públicos), María Juliana (panel y mapa) | Equipo móvil, María Juliana | Borrador (públicos); panel y mapa implementados |
| 4. Lote de `/v1/sync` | José David y Luis | José David, Luis | Acordado (alineado con `backend/app/features/sync/router.py`) |
| 5. Reglas OPS y catálogo de precauciones | Isabella | José David, Juan José | Implementado |
| 6. Firmas de las funciones de la app | Isabella y Luis | Juan José | Implementado (lógica de Isabella y offline de Luis) |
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

#### Cambio en el Modelo B (4-dic, noche)

El modelo elegido es una red neuronal (ver `modelo` en `modelo_sintomas.json`, versión 2.0.0): el ONNX tiene **una sola salida** `probabilidades` y la entrada se llama `X`. El resto del contrato no cambia: leer siempre el nombre de `entrada_onnx` y usar la columna 1 de la salida de probabilidades.

#### Cambio en el Modelo B (5-dic): versión 7.0.0

Mismas 10 variables, mismo orden y misma entrada `X`. El ONNX junta la red 2.0.0 (peso 0,2) y un Gradient Boosting (peso 0,8) y tiene **una sola salida** `probabilities` (forma `[n, 2]`), que la app y la API ya leen. El umbral `prioridad_hoy` pasa a **0,2852**. Detalle en `ml/resultados_v6.md`.

### Modelo A · `modelo_riesgo.onnx` (definido el 4-dic)

- Entrada: `float32`, forma `[1, 12]`, al input cuyo nombre está en `entrada_onnx` de `modelo_riesgo.json`. Orden según el campo `variables` del JSON.
- Cualquier variable que no se pueda calcular va en `NaN` (el ONNX trae la imputación por mediana adentro).
- Salida: probabilidades; se usa la columna 1 (brote en t+2 a t+4). Niveles con `umbrales.medio` y `umbrales.alto` del JSON (por debajo de `medio` = bajo).
- Paridad contra `casos_prueba_riesgo.json`: diferencia menor a 0,0001.

| # | Variable | Unidad | Cómo se calcula en la app o la API |
| --- | --- | --- | --- |
| 1 | `sem_sin` | — | `sin(2π · semana_epi / 52)` |
| 2 | `sem_cos` | — | `cos(2π · semana_epi / 52)` |
| 3 | `lluvia_2s` | mm | Lluvia acumulada de las semanas t y t-1. Desde el cuestionario: percentil del mes actual en `percentiles_mes[mes].lluvia_2s` (nada = p10, poca = p35, normal = p60, mucha = p90). Con clima real: mm de los últimos 14 días |
| 4 | `lluvia_4s` | mm | Igual, acumulada de t-3 a t (`percentiles_mes[mes].lluvia_4s`, o mm de los últimos 28 días) |
| 5 | `lluvia_anom_4s` | mm | `lluvia_4s − normales_semana[semana].lluvia_4s` |
| 6 | `temp_anom_2s` | °C | `temp_2s − normales_semana[semana].temp`, con `temp_2s` del cuestionario (menos = p25, igual = p50, más = p75 de `percentiles_mes[mes].temp_2s`) |
| 7 | `hum_anom_2s` | % | `hum_2s − normales_semana[semana].hum`. El cuestionario no pregunta humedad: usar `0` (normal) |
| 8 | `elevacion` | m | `elevacion` del paquete (equivale a `altitud_m`) |
| 9 | `log_casos_hist_semana` | log(casos) | `log_casos_hist_semana[semana]` del paquete (ya viene en logaritmo: `ln(1 + casos promedio de esa semana, últimos 5 años)`) |
| 10 | `log_casos_hist_anual` | log(casos) | `log_casos_hist_anual` del paquete (`ln(1 + casos promedio por año, últimos 5 años)`) |
| 11 | `oni` | °C | Anomalía ONI del último trimestre publicado (`oni_ultimo`, o `oni.valor` del paquete de José David) |
| 12 | `irca_prev` | 0–100 | IRCA del año anterior del municipio (`irca_prev` del paquete) |

Los valores por municipio van en el bloque `modelo_a` del paquete (contrato 2, `GET /v1/municipios/{cod}/paquete`) para los 1.122 municipios, con la misma forma que `ml/export/paquetes_municipios.json`: `elevacion`, `irca_prev` (IRCA más reciente publicado), `oni_ultimo`, `log_casos_hist_semana`, `log_casos_hist_anual`, `normales_semana` y `percentiles_mes`. Calculados como en el cuaderno de Carol (mismos valores en Cali, Bucaramanga y Medellín). La app (`variablesModeloA`) y la API (`variables_lugar`) arman el mismo vector con este bloque (verificado en Tuluá, semana 48). El modelo se entrenó con 142 municipios: en los demás la predicción es una extrapolación.

### Modelo A conectado · `modelo_riesgo_conectado.onnx`

Solo se usa con internet, cuando la API entrega los casos recientes del municipio. Sin eso, se usa `modelo_riesgo.onnx`.

- Entrada: las 12 variables anteriores más 5, en el orden de `variables` de `modelo_riesgo_conectado.json` (forma `[1, 17]`).
- Las 5 nuevas usan los casos reportados hasta la semana t-2 (`rezago_semanas` del JSON). Su definición exacta está en `definicion_variables_nuevas` del JSON: `log_casos_rez`, `log_casos_4s_rez`, `tendencia_rez`, `sobre_canal_rez`, `razon_canal_rez`.
- Umbral: `umbrales.medio`.

**En la API (4-dic, noche):** `variables_lugar` en `backend/app/features/evaluacion/logica.py` arma las 12 variables con estos nombres (prueba: `backend/tests/test_modelo_riesgo.py`, paridad y que la respuesta cambia con el cuestionario). Con `usar_clima_real` (por defecto), la lluvia, la temperatura y la humedad medidas (NASA POWER) reemplazan las respuestas, y la respuesta lo dice en `fuente_clima`. El modelo conectado todavía no se usa: no hay casos semanales recientes (la serie pública llega a 2024).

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
    "poblacion": 1785267,
    "pct_urbano": 0.98,
    "anios_con_brote_5": 3,
    "casos_hist_semana": {"1": 12.4, "2": 13.1, "...": 0, "53": 10.2},
    "incid_hist_semana": {"1": 0.69, "2": 0.73, "...": 0, "53": 0.57},
    "temp_normal": {"1": 24.1, "2": 24.3, "...": 0, "53": 23.9}
  },
  "modelo_a": {
    "elevacion": 957.0,
    "irca_prev": 7.1,
    "oni_ultimo": 2.73,
    "log_casos_hist_semana": {"1": 5.35, "...": 0, "53": 5.24},
    "log_casos_hist_anual": 9.56,
    "normales_semana": {"1": {"lluvia_4s": 77.98, "temp": 16.1, "hum": 84.88}, "...": {}},
    "percentiles_mes": {"1": {"lluvia_2s": {"p10": 9.5, "p35": 23.1, "p60": 41.5, "p90": 66.6}, "lluvia_4s": {"...": 0},
                              "temp_2s": {"p25": 17.7, "p50": 18.3, "p75": 19.1}, "hum_2s": {"...": 0}}, "...": {}}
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
- Unidades: lluvia en mm acumulados, temperatura en °C (NASA POWER, sesgada en montaña) y humedad en %. `casos_hist_semana` es el promedio de casos de esa semana en 2020–2024 e `incid_hist_semana` lo mismo por 100.000 habitantes. `poblacion` es el Censo 2018 (grilla de 1 km del DANE) y `pct_urbano` la fracción de esa población en celdas de ciudad o intermedias. Ambos van en `null` para `27493` (Nuevo Belén de Bajirá, creado después del censo).
- `centros`: hasta 20 IPS del municipio, primero las públicas (sin profesionales independientes, que son personas naturales). El `id` es el `codigohabilitacionsede` del REPS. Los del REPS llevan `lat`, `lon`, `telefono` y `tiene_urgencias` en `null`, porque el REPS no los trae. **En Cali, Tuluá y Bucaramanga van primero hasta 60 centros de OpenStreetMap con coordenadas** (`id` = `osm-n…` o `osm-w…`, `tipo` = `Hospital` o `Clínica`, `tiene_urgencias` = `true` si OSM lo marca). Están ordenados: urgencias, hospitales, clínicas y luego por distancia a la cabecera.

> **Paquete sin predicción (5-dic):** si `prediccion_vigente` está en `null` en el paquete guardado (pasa al recargar los paquetes del pipeline, hasta el siguiente recálculo), `GET /v1/municipios/{cod}/paquete` la completa con la predicción más reciente de `prediccion_riesgo` para ese municipio, con la misma forma. No usa predicciones del backtest. Si tampoco hay ninguna, sigue en `null`.

## 3. Endpoints de la API · José David y María Juliana

Swagger (`/docs`) es la fuente definitiva una vez desplegado. Base: `https://<api>.onrender.com`. Todas las respuestas son JSON en UTF-8, y las fechas van en ISO 8601 con zona horaria (`-05:00`).

### Públicos para la app · José David (borrador, 4-dic, 17:00)

| Método y ruta | Entrada | Salida |
| --- | --- | --- |
| `GET /v1/salud` | — | `{"estado": "ok", "version": "0.1.0", "modelos": {"riesgo": "1.0.0", "sintomas": "1.0.0"}}` |
| `GET /v1/municipios` | — | `[{"cod_divipola": "76001", "nombre": "CALI", "departamento": "VALLE DEL CAUCA", "lat": 3.43, "lon": -76.52}]` (1.122 elementos; también está como archivo estático `municipios_coords.json`, contrato 7) |
| `GET /v1/municipios/{cod}/paquete` | `cod` de 5 dígitos | Paquete del contrato 2. `404` si el código no existe |
| `GET /v1/modelos/manifiesto` | — | `{"riesgo": {"version": "1.0.0", "onnx": "/static/modelos/modelo_riesgo.onnx", "meta": "/static/modelos/modelo_riesgo.json"}, "sintomas": {...}, "riesgo_conectado": {"version": "4.1.0", ...}, "reglas": {"version": "ops-2026.1", "url": "..."}}`. `riesgo_conectado` es el Modelo A con casos recientes (44 variables, ver `ml/COMO_MEJORAR.md`): la app no lo descarga |
| `GET /v1/clima/{cod}/reciente` | `cod` | `{"cod_divipola": "76001", "hasta": "2026-12-03", "lluvia_2s": 41.2, "lluvia_4s": 95.0, "temp_2s": 24.6, "humedad_2s": 81.0, "percentiles": {"lluvia_2s": 64, "lluvia_4s": 70, "temp_2s": 58, "humedad_2s": 61}, "fuente": "nasa-power"}` (caché de 24 h; `hasta` es el último día con dato, unos 3 días atrás) |
| `POST /v1/riesgo/evaluar` | `{"cod_divipola": "76001", "respuestas": {...cuestionario del lugar...}, "usar_clima_real": true}` | `{"probabilidad": 0.41, "nivel": "medio", "frecuencia": "4 de cada 10", "factores": [...], "ajustes_reglas": ["entorno_3_factores"], "version_modelo": "1.0.0"}` |
| `POST /v1/sintomas/evaluar` | `{"cod_divipola": "76001", "alarma": {"dolor_abdominal_intenso": "no", "vomito_persistente": "no", "sangrado": "no", "somnolencia": "no", "mareo_al_pararse": "no_se", "dificultad_respirar": "no"}, "variables": {"fiebre": 1, "cefalea": 1, "dolrretroo": null, "malgias": 1, "artralgia": 0, "erupcionr": 0, "diarrea": 0, "dias_enfermedad": 2, "edad": 34, "sexo_f": 1}, "embarazo": false}`. `null` = "no sé" | `{"nivel": "urgencias" \| "consulta_hoy" \| "consulta_vigila", "recomienda_prueba": true, "probabilidad": 0.27 \| null, "ajuste_regla": "embarazo" \| "menor_1" \| "mayor_65" \| null, "mensajes": ["..."], "version_modelo": "1.0.0", "version_reglas": "ops-2026.1"}`. Con signo de alarma (o "no sé" en uno), `nivel` = `urgencias` y `probabilidad` = `null`: no se consulta el modelo |
| `GET /v1/centros?lat=&lon=&radio_km=10` | Coordenadas y radio (máximo 50 km) | `[{"id": "...", "nombre": "...", "direccion": "...", "telefono": "...", "lat": 3.45, "lon": -76.53, "distancia_km": 1.8, "tiene_urgencias": true}]`, ordenado por distancia |
| `POST /v1/sync` | Lote del contrato 4 | Respuesta del contrato 4 |
| `POST /v1/auth/login` | `{"email": "...", "clave": "..."}` | `{"token": "<JWT>", "rol": "entidad", "municipios": ["76001"], "expira_en": "..."}`. El token va en `Authorization: Bearer <JWT>` |

Errores: `{"detalle": "texto"}` con `400`, `401`, `403`, `404`, `413`, `422` (validación), `429` (límite de peticiones) o `503` (clima no disponible).

Notas de la implementación (4-dic, 21:00):
- `GET /v1/auth/yo` con el token devuelve `usuario_id`, `rol` y `municipios`. Login limitado a 10 por minuto por IP.
- `GET /v1/centros`: los centros con coordenadas se filtran por radio; los del REPS sin coordenadas se agregan para el municipio más cercano al punto, con `distancia_km` = `null`.
- Clima reciente de **NASA POWER**, la misma fuente de los percentiles del paquete. Open-Meteo se descartó para esto: en la validación de 2023 dio entre 1,4 y 2,5 veces más lluvia y unos 5 °C más en Cali, así que siempre caía en percentiles altos (`reporte_calidad.md`, "Validaciones").
- `POST /v1/riesgo/evaluar` con `usar_clima_real` (por defecto `true`): la lluvia, temperatura y humedad medidas reemplazan las respuestas del cuestionario. La respuesta trae `fuente_clima` (`nasa-power` o `cuestionario`). Con `false`, mandan las respuestas.
- Mientras no estén los ONNX en `ml/export/`, los modelos son falsos (0,5) y `version_modelo` = `"falso"`.

### Administración · José David (implementado)

| Método y ruta | Entrada | Salida |
| --- | --- | --- |
| `POST /v1/admin/predicciones/recalcular` | Token de rol `admin` | `202` `{"estado": "en_curso"}`. Corre en segundo plano, menos de 1 minuto: predice la semana epidemiológica actual para los 1.122 municipios con clima reciente de NASA POWER (12 peticiones regionales), guarda en la tabla `prediccion_riesgo` y llena `prediccion_vigente` de cada paquete |
| `GET /v1/admin/predicciones/estado` | Token de rol `admin` | `{"estado": "sin_correr" \| "en_curso" \| "listo" \| "error", "anio": 2026, "semana_epi": 48, "municipios": 1122, "con_clima_real": 1122, "version_modelo": "falso"}` |

Para el mapa (María Juliana): leer `prediccion_riesgo` filtrando el `anio` y la `semana_epi` más recientes. Columnas: `cod_divipola`, `probabilidad`, `nivel` (`bajo`, `medio`, `alto`), `factores`, `version_modelo` y `emitida_en`.

### Panel y mapa · María Juliana (implementado el 4-dic en `backend/app/features/panel/`)

Reglas comunes:

- Los `/v1/panel/*` exigen `Authorization: Bearer <JWT>` del login de José David. Sin token: `401`. Un usuario `entidad` que pide un municipio que no es suyo: `403`. `/v1/mapa/riesgo` es público.
- `cod` es el código DIVIPOLA como texto: 5 dígitos para municipio, 2 para departamento. Es el mismo valor que `cod_mpio`, `cod_dpto` o `id` de comuna en los GeoJSON del contrato 7, y con él se unen los datos al mapa.
- La semana se pide con `anio` y `semana` (epidemiológica, 1–53). Si no se envían, se usa la última semana disponible.
- Toda respuesta trae `fecha_dato` (fecha de corte) y `simulado` (`true` si incluye datos de demostración).
- Un grupo de 1 a 4 registros no devuelve el número: el conteo va en `null` y `pocos_datos` en `true`. El cero sí se muestra.
- Errores con el formato de toda la API: `{"detalle": "mensaje"}`.
- `simulado` es `true` si la respuesta incluye registros de demostración (id que empieza por `demo-`) o predicciones del modelo falso.

#### 3.0 `GET /v1/mapa/nacional` · José David (implementado el 4-dic en `backend/app/features/panel/mapa.py`)

Público. Todo lo que pinta el mapa nacional del panel en una sola respuesta, un registro por municipio (1.122). El panel lo une por `cod` con `municipios.geojson` y suma por `cod_dpto` para los departamentos. Responde con `Cache-Control: public, max-age=600`. Acepta `anio` y `semana` como 3.1.

**Modelo que se muestra (5-dic):** sin `anio` ni `semana`, si `ml/export` tiene el conectado y su backtest está cargado, sale la última emisión del conectado (semana 48 de 2024, 150 municipios; los demás `sin_datos`; hoy la 4.2.0). `modelo` trae entonces `"nombre": "Modelo A conectado"`, `"conectado": true`, `"municipios_con_prediccion": 150`, `version_modelo` sin el sufijo `-backtest` y los `umbrales` y `metricas_test` del conectado. Si no, sale como antes (`"conectado": false`). Lo mismo aplica a 3.1 y 3.2.

**Lo observado y lo estimado nunca van en el mismo campo.** Cada municipio trae cuatro bloques: `observado` (casos notificados), `modelo` (predicción), `contexto` (territorio) y `comunidad` (señales de la app). La metadata también va separada: `observado` dice hasta qué semana llegan los casos; `modelo`, la semana predicha, la versión, los umbrales y las métricas de prueba.

```json
{"observado": {"fuente": "SIVIGILA (INS) y OpenDengue", "casos_hasta": {"anio": 2024, "semana": 52, "semanas": 4}, "anio_casos": 2024},
 "modelo": {"nombre": "Modelo A", "anio": 2026, "semana": 48, "fecha_dato": "2026-12-04", "version_modelo": "1.0.0",
            "simulado": false, "umbrales": {"medio": 0.1507, "alto": 0.2354},
            "metricas_test": {"recall": 0.9551, "precisión": 0.6646, "F1": 0.7838, "PR-AUC": 0.6765, "ROC-AUC": 0.5602, "Brier": 0.2974}},
 "municipios": [{"cod": "76834", "cod_dpto": "76", "nombre": "TULUÁ", "departamento": "VALLE DEL CAUCA", "lat": 4.0854, "lon": -76.19773,
   "contexto": {"poblacion": 183803, "pct_urbano": 0.899, "altitud_m": 978, "irca": 3.3},
   "observado": {"casos_4s": 81, "incidencia_4s": 44.1, "semanas_sobre_canal_4s": 2, "casos_anio": 4231, "anios_con_brote_5": 4},
   "modelo": {"nivel": "alto", "probabilidad": 0.6524},
   "comunidad": {"senales_7d": 24}}]}
```

- `observado.casos_4s` e `incidencia_4s`: últimas 4 semanas publicadas (`casos_hasta`). `semanas_sobre_canal_4s`: cuántas de esas 4 superaron el canal endémico (p75 de los 5 años previos) con al menos 3 casos, que es el método actual. `casos_anio`: casos de `anio_casos`. `anios_con_brote_5`: del paquete del municipio.
- `modelo.nivel`: `bajo`, `medio`, `alto` o `sin_datos`. Las predicciones del backtest (`version_modelo` terminada en `-backtest`) **nunca** salen aquí ni en 3.1: solo las usa la serie del municipio para compararlas con los casos. Desde el 5-dic el backtest cargado es el del conectado 4.1.0 (`python -m app.features.panel.backtest`; `--modelo base` vuelve al del base), con `version_modelo` = `4.1.0-backtest`.
- `comunidad.senales_7d`: evaluaciones, cuestionarios y reportes de la app en 7 días; `null` si son de 1 a 4.
- **Según el rol (5-dic):** el endpoint sigue público, porque los casos son datos abiertos. Con `Authorization: Bearer` de una entidad, `comunidad.senales_7d` va en `null` fuera de sus municipios (las señales de la app son del territorio de cada entidad); con token de admin o sin token sale todo. Con token la respuesta lleva `Cache-Control: private` y `Vary: Authorization`. Un token inválido o vencido da 401.
- Metas que deben cumplir `metricas_test` para considerar fiable la predicción: `docs/metas_modelo_a.md`.
- Capas estáticas del mismo mapa (contrato 7, las genera `data_pipeline/geo.py`): `geo/centros_salud.geojson` (hospitales y clínicas de OSM de todo el país que sirven para consultar por dengue, sin odontología, salud mental, estética, laboratorios y similares; propiedades `nombre, tipo, urgencias, cod_mpio`) y `geo/agua.geojson` (inundaciones, crecientes súbitas y avenidas torrenciales de la UNGRD en los últimos 12 meses con dato, por municipio: `cod_mpio, eventos, personas, ultima`; el archivo trae `desde` y `hasta`).

#### 3.1 `GET /v1/mapa/riesgo`

Valores por código para pintar sobre el GeoJSON estático. Lo usan el panel y la app.

| Parámetro | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `nivel` | `departamento` \| `municipio` \| `comuna` | Sí | |
| `depto` | texto, 2 dígitos | No | Con `nivel=municipio`, filtra los municipios de ese departamento |
| `anio`, `semana` | entero | No | Por defecto, la última disponible |

```json
{
  "nivel": "municipio",
  "anio": 2024,
  "semana": 48,
  "fecha_dato": "2024-12-01",
  "version_modelo": "1.0.0",
  "simulado": false,
  "casos_hasta": {"anio": 2024, "semana": 52, "semanas": 4},
  "valores": [
    {"cod": "76001", "nombre": "CALI", "probabilidad": 0.62, "nivel_riesgo": "alto",
     "casos_4s": 602, "incidencia_100k": 26.4}
  ]
}
```

- `nivel_riesgo`: `bajo`, `medio`, `alto` o `sin_datos`. Con `sin_datos`, `probabilidad` va en `null`.
- Devuelve todos los municipios (o departamentos); los que no tienen predicción esa semana van con `sin_datos`. Si aún no hay ninguna predicción, `anio`, `semana` y `fecha_dato` van en `null`.
- `nivel=departamento`: `probabilidad` es el promedio de sus municipios ponderado por población, y `nivel_riesgo` sale de los umbrales del JSON del Modelo A.
- `casos_4s` e `incidencia_100k` salen de la tabla `caso_semana`: suman las últimas 4 semanas **publicadas**, que no son las de hoy porque el SIVIGILA llega con retraso. `casos_hasta` dice hasta qué semana llegan (`null` si la tabla está vacía).
- En `nivel=departamento`, `incidencia_100k` se calcula con la población de sus municipios y va en `null` si a alguno le falta.
- `nivel=comuna` (extra): **sin implementar, responde `501`**. Cuando exista, no traerá riesgo predicho: cada valor será `{"cod", "nombre", "vulnerabilidad", "poblacion", "reportes_7d", "tests_7d", "pocos_datos"}` y `cod` será el `id` de la comuna del contrato 7 (`<cod_mpio>-<cod_comuna>`, ej. `76001-05`).

#### 3.2 `GET /v1/panel/ranking`

Zonas ordenadas por prioridad, con el criterio a la vista.

| Parámetro | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `depto` | texto, 2 dígitos | No | Sin él, todos los municipios que el usuario puede ver |
| `anio`, `semana` | entero | No | |
| `limite` | entero | No | Por defecto 20, máximo 100 |

```json
{
  "anio": 2024,
  "semana": 48,
  "fecha_dato": "2024-12-01",
  "simulado": true,
  "criterio": "prioridad = 0,6 × probabilidad de brote + 0,25 × cuestionarios con recomendación de prueba + 0,15 × reportes sin descartar; los dos últimos son de 7 días y se dividen por el máximo de la lista",
  "zonas": [
    {"posicion": 1, "cod": "76001", "nombre": "Cali", "departamento": "Valle del Cauca",
     "prioridad": 0.81, "probabilidad": 0.62, "nivel_riesgo": "alto",
     "tests_recomendacion_7d": 34, "reportes_7d": 12, "pocos_datos": false}
  ]
}
```

Los pesos del criterio son una propuesta y se pueden ajustar; la respuesta siempre los declara. Solo entran los municipios con predicción o con señales. Los conteos ocultos (1 a 4) no suman a la prioridad, para que el orden no los revele.

#### 3.3 `GET /v1/panel/zonas/{cod}/serie`

Histórico de casos, predicción del Modelo A y señales de la app, por semana, para un municipio.

| Parámetro | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `cod` (ruta) | texto, 5 dígitos | Sí | |
| `desde`, `hasta` | `AAAA-SS` (año y semana) | No | Por defecto, todas las semanas con predicción o señales |

```json
{
  "cod": "76001",
  "nombre": "Cali",
  "fecha_dato": "2024-12-01",
  "simulado": false,
  "puntos": [
    {"anio": 2024, "semana": 47, "casos": 310, "incidencia_100k": 13.6, "limite_canal_endemico": 180.0,
     "probabilidad": 0.58, "nivel_riesgo": "alto",
     "tests": 22, "tests_recomendacion": 9, "reportes": 5}
  ]
}
```

`casos`, `incidencia_100k` y `limite_canal_endemico` (percentil 75 del canal endémico) salen de `caso_semana` y van en `null` en las semanas que el SIVIGILA aún no publica. La respuesta trae además `casos_hasta` (`{"anio", "semana"}`). `probabilidad` va en `null` donde no hay predicción. `tests`, `tests_recomendacion` y `reportes` siguen la regla de menos de 5.

#### 3.4 `GET /v1/panel/estadisticas`

Conteos agregados por semana epidemiológica. La agregación se hace en la API (hace el papel de la vista `estadistica_zona_semana`). Los reportes descartados no cuentan.

| Parámetro | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `cod` | texto, 5 dígitos | No | Sin él, suma los municipios del usuario |
| `desde`, `hasta` | fecha `AAAA-MM-DD` | No | Por defecto, las últimas 8 semanas |

```json
{
  "cod": "76001",
  "desde": "2024-10-06",
  "hasta": "2024-12-01",
  "fecha_dato": "2024-12-01",
  "simulado": true,
  "semanas": [
    {"anio": 2024, "semana": 48, "evaluaciones_lugar": 120, "tests": 64,
     "tests_recomendacion": 21, "pct_recomendacion": 32.8, "signos_alarma": 6,
     "reportes": {"casos_en_zona": 8, "criadero": 11, "fumigacion_pendiente": null},
     "pocos_datos": true}
  ]
}
```

`pocos_datos` es `true` si algún conteo de la semana se ocultó.

#### 3.5 `GET /v1/panel/reportes`

Reportes comunitarios para revisar. No traen ningún dato personal.

| Parámetro | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `cod` | texto, 5 dígitos | No | |
| `estado` | `recibido` \| `verificado` \| `atendido` \| `descartado` | No | |
| `tipo` | `casos_en_zona` \| `criadero` \| `fumigacion_pendiente` | No | |
| `pagina`, `tamano` | entero | No | Por defecto 1 y 50 |

```json
{
  "total": 37,
  "pagina": 1,
  "tamano": 50,
  "simulado": true,
  "reportes": [
    {"id": "a9d2c1e0-0000-4000-8000-000000000000", "tipo": "criadero",
     "cod_divipola": "76001", "municipio": "Cali", "celda_geo": "3.45,-76.53",
     "descripcion": "Llantas con agua en el lote de la esquina",
     "creado_en": "2024-12-01T08:15:00-05:00", "estado": "recibido",
     "motivo_estado": null, "actualizado_en": null, "simulado": true}
  ]
}
```

#### 3.6 `PATCH /v1/panel/reportes/{id}`

Cambia el estado de un reporte y deja registro en `Auditoria`. El motivo y la fecha del cambio se guardan ahí, y de ahí salen `motivo_estado` y `actualizado_en`.

```json
{"estado": "verificado", "motivo": "Confirmado en visita del 2-dic"}
```

- `motivo` es obligatorio, de 5 a 280 caracteres.
- Transiciones válidas: `recibido → verificado`, `verificado → atendido`, y `recibido` o `verificado → descartado`. Cualquier otra responde `409`.
- Responde `200` con el reporte actualizado, en el mismo formato de 3.5. `404` si el id no existe; `422` si falta el motivo.

#### 3.7 `GET /v1/panel/exportar.csv`

Las mismas estadísticas de 3.4 en CSV, para informes. Mismos parámetros (`cod`, `desde`, `hasta`).

- Una fila por municipio y semana. Responde `text/csv; charset=utf-8` (con BOM, para Excel) con `Content-Disposition: attachment; filename="estadisticas_<cod>_<desde>_<hasta>.csv"`.
- Columnas: `cod_divipola, municipio, anio, semana, evaluaciones_lugar, tests, tests_recomendacion, pct_recomendacion, signos_alarma, reportes_casos_en_zona, reportes_criadero, reportes_fumigacion_pendiente, pocos_datos`.
- Los conteos ocultos van vacíos. Cada exportación queda en `Auditoria`.

#### 3.7 bis `GET /v1/panel/exportar.xlsx`

Las mismas filas y columnas de 3.7, en Excel. Mismos parámetros y permisos (`403` si el municipio no es del usuario).

- Responde `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` con `filename="estadisticas_<cod>_<desde>_<hasta>.xlsx"`.
- Hoja «Estadísticas»: encabezado fijo y con filtro; los números van como números y los conteos ocultos como celdas vacías. Hoja «Notas»: periodo, municipio y las reglas de privacidad.
- Queda en `Auditoria` con `accion = "exportar_xlsx"`.

## 4. Lote de `/v1/sync` · José David y Luis

**Estado: acordado y alineado con `backend/app/features/sync/router.py` (4-dic).**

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
     "probabilidad": null, "version_modelo": null, "version_reglas": "ops-2026.1"},
    {"tipo": "reporte", "id": "a9d24f10-...", "creado_en": "2026-12-05T01:15:00-05:00",
     "cod_divipola": "76001", "celda_geo": null, "tipo_reporte": "criadero",
     "descripcion": "Llantas con agua en el lote de la esquina"}
  ]
}
```

Respuesta `200`:

```json
{"aceptados": ["1b9e8c3a-...", "6f1c2d7e-..."], "rechazados": [{"id": "a9d24f10-...", "motivo": "descripcion supera 280 caracteres"}]}
```

Reglas:
- `id` es un UUID v4 en minúsculas creado en el teléfono (`crypto.randomUUID()`). **Un id ya recibido cuenta como aceptado** (idempotencia): la app lo marca `enviado` y no lo reenvía.
- Se valida registro por registro: uno inválido va a `rechazados` y no tumba el lote. La app no reintenta los rechazados; los deja como `error` (guardando `motivo`) y los muestra en "Mis datos".
- Lote vacío (`{"registros": []}`) → `200` con `{"aceptados": [], "rechazados": []}`.
- Más de 50 registros → `413` con `{"detalle": "máximo 50 registros por lote"}`.
- `creado_en`: ISO 8601 con zona horaria (`-05:00` o `Z`).
- `celda_geo`: `"lat,lon"` con exactamente 2 decimales en ambos números (`.toFixed(2)`, patrón `^-?\d{1,2}\.\d{2},-?\d{1,3}\.\d{2}$`, unos 1 km), **o `null`** si el GPS no estuvo disponible o fue denegado. Más de 2 decimales se rechaza para no recibir ubicaciones exactas.
- `cod_divipola`: 5 dígitos (`^\d{5}$`) y debe existir en el catálogo.
- Campos opcionales o `null` cuando no aplica modelo o el usuario responde `"no sé"`:
  - En `evaluacion_lugar`: `probabilidad` (`0..1` o `null`), `version_modelo` (`string | null`, máx. 20 chars) y `version_reglas` (`string | null`, máx. 20 chars).
  - En `test_sintomas`: `dias_enfermedad` (`0..30` o `null`), `probabilidad` (`0..1` o `null`), `version_modelo` (`string | null`, máx. 20 chars) y `version_reglas` (`string | null`, máx. 20 chars). Si hay signo de alarma y el flujo corta antes de preguntar días o correr el modelo, esos campos van en `null`.
  - En `reporte`: `descripcion` es opcional (`string | null`, máximo 280 caracteres).
- Valores y claves permitidos (`extra="forbid"` en cada registro y en `respuestas`):
  - `respuestas` de `evaluacion_lugar`: `zona` (`"urbana" | "rural" | null`), `agua_almacenada`, `cortes_agua`, `llantas`, `basura`, `recipientes`, `vegetacion`, `casos_cerca` (`boolean`), `lluvia_2s` (`"nada" | "poca" | "normal" | "mucha" | null`), `calor` (`"menos" | "igual" | "mas" | null`). Si no hay respuesta manual (p. ej. clima en línea), enviar `null`.
  - `sintomas` de `test_sintomas` (máx. 25 claves `^[a-z_]{3,30}$`, opcionales si cortó por alarma; valores `"si" | "no" | "no_se"`): signos de alarma (`dolor_abdominal_intenso`, `vomito_persistente`, `sangrado`, `somnolencia`, `mareo_al_pararse`, `dificultad_respirar`) y síntomas (`fiebre`, `cefalea`, `dolrretroo`, `malgias`, `artralgia`, `erupcionr`, `diarrea`). No incluir `ajuste_regla` en el payload de `/v1/sync`.
  - `rango_edad`: `<1`, `1-4`, `5-14`, `15-44`, `45-64`, `65+` o `null` si no sabe (la edad exacta y el sexo se usan en el teléfono para el modelo, pero no se envían).
  - `nivel` de síntomas: `urgencias`, `consulta_hoy`, `consulta_vigila`.
  - `nivel` de lugar: `bajo`, `medio`, `alto`.
  - `tipo_reporte`: `casos_en_zona`, `criadero`, `fumigacion_pendiente`.
- **Campos de más se rechazan**: cualquier nombre, documento, teléfono, correo o dirección hace que el registro vaya a `rechazados`.
- Los registros sin consentimiento nunca llegan: se quedan en el teléfono como `local`.

### 4.1 Estado de mis reportes · `POST /v1/reportes/estado` (5-dic, María Juliana)

La app pregunta en qué va cada reporte que envió desde ese teléfono. Es lo que cierra el ciclo: lo que la entidad marca en el panel le llega a quien reportó. Cambio que solo agrega; no toca `/v1/sync`.

- **Entrada:** `{"ids": ["<uuid v4>", ...]}`, máximo 50 por petición. Otro campo o un id que no sea UUID v4 → `422`.
- **Salida:** `{"estados": {"<id>": "recibido" | "verificado" | "atendido" | "descartado"}}`. Un id que no existe no aparece.
- **Sin sesión.** El id es un UUID al azar que solo existe en el teléfono que hizo el reporte: conocerlo es la llave. Solo se devuelve el estado; nunca la descripción, la zona ni el motivo que escribió la entidad.
- Límite: 30 peticiones por minuto por IP, como `/v1/sync`.
- En la app: `src/api/estadosReportes.ts`; se guarda el último estado en `localStorage` (`arca:estados-reportes`) para verlo sin internet, y "Borrar mis datos" lo elimina.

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

**Estado: implementado (4-dic).** Las pantallas importan solo desde `src/services.ts`, que reexporta `src/logic/` (Isabella) y `src/offline/` (Luis).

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
  probabilidad: number; nivel_modelo: NivelRiesgo; nivel: NivelRiesgo;   // nivel = tras las reglas. Desde el 5-dic, nivel_modelo es el riesgo comparado (cortes 0,61 y 0,73 en reglas_ops.json; bajo por regla sobre 2.200 m), no los umbrales absolutos del JSON del modelo. La app aplica lo mismo a prediccion_vigente y a GET /v1/mapa/riesgo
  frecuencia: { brotes: number; de_cada: 10; texto: string };   // texto: comparación honesta (COMPARACION), NO "X de cada 10"; brotes/de_cada no se muestran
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
- **Resuelto (4-dic):** `/v1/sync` acepta `rango_edad: null` ("no sé" la edad) y `/v1/sintomas/evaluar` acepta `embarazo` como booleano o `si/no/no_se` (solo `si` sube a "consulta hoy").
- **Pendiente con Luis:** renombrar sus tipos que chocan con los de la lógica (`RespuestasLugar` → `RespuestasLugarSync`), e importar `PaqueteMunicipio` y `RangoEdad` de `src/logic`. `paqueteMunicipio` ahora devuelve `{ paquete, origen, desactualizado }` y `ubicacionActual` puede traer `null`: las pantallas deben manejarlo.

### Módulo offline, ubicación, paquetes y sync · Luis (`frontend/app/src/offline/`)

```ts
export type EstadoSync = 'local' | 'pendiente' | 'enviado' | 'error';

export type TipoRegistro = 'evaluacion_lugar' | 'test_sintomas' | 'reporte';

export interface RegistroNuevo {
  tipo: TipoRegistro;
  cod_divipola: string;
  celda_geo: string | null; // "lat,lon" con 2 decimales (.toFixed(2)) o null si no hubo GPS
  // Campos específicos según tipo (ver Contrato 4)
  [clave: string]: unknown;
}

export interface RegistroLocal extends RegistroNuevo {
  id: string;                 // UUID v4 generado con crypto.randomUUID()
  creado_en: string;          // ISO 8601 con zona horaria
  estado_sync: EstadoSync;
  error_sync?: string | null; // Motivo si el backend lo devolvió en rechazados
}

export interface ResultadoSync {
  aceptados: number;
  rechazados: number;
  pendientes: number;
  error_red?: string;
}

export interface UbicacionResultado {
  lat: number | null;
  lon: number | null;
  cod_divipola: string | null;
  nombre_municipio: string | null;
  celda_geo: string | null; // "lat,lon" redondeado a 2 decimales (~1 km)
  fuente: 'gps' | 'manual' | 'sin_ubicacion';
}

export interface PaqueteResultado {
  paquete: PaqueteMunicipio | null; // Esquema del Contrato 2
  origen: 'red' | 'cache' | 'sin_datos';
  desactualizado: boolean;          // true si generado_en tiene más de 14 días
}

export interface CentroConDistancia {
  id: string;
  nombre: string;
  direccion: string;
  telefono: string;
  lat: number;
  lon: number;
  tipo: string;
  tiene_urgencias: boolean;
  distancia_km: number | null; // null si no hay coordenadas del usuario
}

// Guarda en IndexedDB (Dexie). Si consentimiento=false queda 'local' y nunca se envía.
// Si consentimiento=true queda 'pendiente' e intenta sincronizar en segundo plano si hay red.
export function guardarRegistro(
  registro: RegistroNuevo,
  consentimiento: boolean
): Promise<RegistroLocal>;

// Cantidad de registros con estado_sync === 'pendiente' (para el badge superior).
export function pendientes(): Promise<number>;

// Lista todos los registros locales ordenados del más reciente al más antiguo (pantalla "Mis datos").
export function listarRegistros(filtro?: { estado?: EstadoSync; tipo?: TipoRegistro }): Promise<RegistroLocal[]>;

// Envía pendientes en lotes de hasta 50 a POST /v1/sync con backoff (1, 2, 4... hasta 60s).
export function enviarAhora(): Promise<ResultadoSync>;

// Lee GPS offline del navegador, ubica el municipio más cercano en municipios_coords.json
// y devuelve celda_geo redondeada a 2 decimales. No falla si niegan GPS: retorna fuente 'sin_ubicacion'.
export function ubicacionActual(): Promise<UbicacionResultado>;

// Lee paquete de Dexie; si tiene > 24 h o no existe y hay internet, refresca desde GET /v1/municipios/{cod}/paquete.
export function paqueteMunicipio(cod_divipola: string): Promise<PaqueteResultado>;

// Calcula distancia haversine offline y ordena los centros del paquete del más cercano al más lejano.
export function centrosOrdenados(
  centros: PaqueteMunicipio['centros'],
  coords?: { lat: number; lon: number } | null
): CentroConDistancia[];

// Elimina todos los registros locales del usuario y la caché de datos personales/paquetes en IndexedDB.
export function borrarMisDatos(): Promise<void>;
```

## 7. GeoJSON del mapa · José David

**Estado: borrador (4-dic, 17:00).** Los genera `python -m data_pipeline.run --solo geo` a partir de `data/raw/geo/`. **Sí se versionan**, porque son estáticos de producción.

| Archivo | Dónde | Propiedades de cada polígono | Elementos |
| --- | --- | --- | --- |
| `departamentos.geojson` | `frontend/panel/public/geo/` y `frontend/app/public/geo/` | `cod_dpto` (2 dígitos), `nombre` | 33 |
| `municipios.geojson` | `frontend/panel/public/geo/` y `frontend/app/public/geo/` | `cod_mpio` (5 dígitos, DIVIPOLA), `cod_dpto`, `nombre` | 1.122 |
| `comunas.geojson` | `frontend/panel/public/geo/` | `id` (`<cod_mpio>-<cod_comuna>`, ej. `76001-05`), `cod_mpio`, `nombre`, `tipo` (`Comuna`, `Localidad`, `Corregimiento`), `personas`, `viviendas` y `densidad_km2` (Censo 2018, suma de la grilla de 1 km; `null` en 28 comunas sin celdas pobladas dentro, casi todas corregimientos), geometría `MultiPolygon` | 465 (el DANE trae 466 polígonos; San Javier, `05001-13`, venía partida y se une) |
| `municipios_coords.json` | `frontend/app/public/` | Arreglo `[{"cod": "76001", "nombre": "CALI", "depto": "VALLE DEL CAUCA", "lat": 3.43, "lon": -76.52}]`, sin geometría | 1.122 |

Reglas:
- Coordenadas en WGS84 (lat/lon), geometría simplificada a unos 200 m y 5 decimales.
- Los nombres van en mayúsculas, como en el DANE. Para mostrarlos con tildes y formato de título, se convierten en el frontend.
- **La llave para unir datos es siempre el código**, nunca el nombre. Lo que devuelve `/v1/mapa/riesgo` trae `cod_dpto`, `cod_mpio` o `id` de comuna según el nivel.
- En `nivel=comuna`, `personas` y `densidad_km2` sirven para colorear **población expuesta** sin esperar a la API. Leyenda: "población expuesta", nunca "riesgo".
- Casos observados por municipio y semana (2022–2024) están en la tabla `caso_semana` de la API (`cod_divipola, anio, semana_epi, casos, incidencia_100k, canal_p75`), para `/v1/mapa/riesgo` (casos recientes) y `/v1/panel/zonas/{cod}/serie`.
- Para un municipio que no esté en los datos (p. ej. los códigos cambiados `27086` y `94663`), el frontend pinta "sin datos" en gris.
