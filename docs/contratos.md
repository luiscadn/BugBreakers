# Contratos entre equipos

Cada dueño llena su sección antes de las **17:00 del viernes 4-dic**. Cambiar un contrato después exige avisar a quienes lo usan. Contexto en el documento de solución, sección "Cronograma y contratos entre equipos".

| Contrato | Dueño | Lo usan | Estado |
| --- | --- | --- | --- |
| 1. Variables de cada modelo | Carol | José David, Isabella | Pendiente |
| 2. Esquema del paquete del municipio | José David | Isabella, Luis, Juan José | Pendiente |
| 3. Endpoints y cuerpos JSON de la API | José David (públicos), María Juliana (panel y mapa) | Equipo móvil, María Juliana | Panel y mapa: borrador. Públicos: pendiente |
| 4. Lote de `/v1/sync` | José David y Luis | José David, Luis | Pendiente |
| 5. Reglas OPS y catálogo de precauciones | Isabella | José David, Juan José | Pendiente |
| 6. Firmas de las funciones de la app | Isabella y Luis | Juan José | Pendiente |
| 7. GeoJSON del mapa | José David | María Juliana, Juan José | Pendiente |

## 1. Variables de cada modelo · Carol

Por modelo: nombre, tipo, unidad, rango y orden exacto. Formato del JSON de metadatos en el documento de solución.

## 2. Paquete del municipio · José David

Esquema de `paquete_{cod}.json`: variables fijas, percentiles de clima por mes, predicción vigente con su fecha y centros de salud.

## 3. Endpoints de la API · José David y María Juliana

Ruta, método, cuerpo de entrada y de salida. Swagger (`/docs`) es la fuente definitiva una vez desplegado.

### Panel y mapa · María Juliana (borrador)

Reglas comunes:

- Los `/v1/panel/*` exigen `Authorization: Bearer <JWT>` del login de José David. Sin token: `401`. Un usuario `entidad` que pide un municipio que no es suyo: `403`. `/v1/mapa/riesgo` es público.
- `cod` es el código DIVIPOLA como texto: 5 dígitos para municipio, 2 para departamento.
- La semana se pide con `anio` y `semana` (epidemiológica, 1–53). Si no se envían, se usa la última semana disponible.
- Toda respuesta trae `fecha_dato` (fecha de corte) y `simulado` (`true` si incluye datos de demostración).
- Un grupo con menos de 5 registros no devuelve el número: el conteo va en `null` y `pocos_datos` en `true`.
- Errores con el formato de FastAPI: `{"detail": "mensaje"}`.

#### 3.1 `GET /v1/mapa/riesgo`

Valores por código para pintar sobre el GeoJSON estático. Lo usan el panel y la app.

| Parámetro | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `nivel` | `departamento` \| `municipio` \| `comuna` | Sí | |
| `depto` | texto, 2 dígitos | No | Con `nivel=municipio`, filtra los municipios de ese departamento |
| `mpio` | texto, 5 dígitos | Con `nivel=comuna` | Ciudad de la que se piden las comunas |
| `anio`, `semana` | entero | No | Por defecto, la última disponible |

```json
{
  "nivel": "municipio",
  "anio": 2024,
  "semana": 48,
  "fecha_dato": "2024-12-01",
  "version_modelo": "1.0.0",
  "simulado": false,
  "valores": [
    {"cod": "76001", "nombre": "Cali", "probabilidad": 0.62,
     "nivel_riesgo": "alto", "casos_4s": 1240, "incidencia_100k": 54.3}
  ]
}
```

- `nivel_riesgo`: `bajo`, `medio`, `alto` o `sin_datos`. Con `sin_datos`, `probabilidad` va en `null`.
- `nivel=departamento`: `probabilidad` es el promedio de sus municipios ponderado por población.
- `nivel=comuna` (extra, se corta primero si hay atraso): no hay riesgo predicho. Cada valor es `{"cod", "nombre", "vulnerabilidad", "poblacion", "reportes_7d", "tests_7d", "pocos_datos"}` y `cod` es `COD_MPIO` + `COD_LOC_COM`.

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
  "criterio": "prioridad = 0.6 × riesgo + 0.25 × tests con recomendación + 0.15 × reportes de 7 días, cada uno normalizado de 0 a 1",
  "zonas": [
    {"posicion": 1, "cod": "76001", "nombre": "Cali", "departamento": "Valle del Cauca",
     "prioridad": 0.81, "probabilidad": 0.62, "nivel_riesgo": "alto",
     "tests_recomendacion_7d": 34, "reportes_7d": 12, "pocos_datos": false}
  ]
}
```

Los pesos del criterio son una propuesta y se pueden ajustar; la respuesta siempre los declara.

#### 3.3 `GET /v1/panel/zonas/{cod}/serie`

Histórico de casos, predicción del Modelo A y señales de la app, por semana, para un municipio.

| Parámetro | Tipo | Obligatorio | Notas |
| --- | --- | --- | --- |
| `cod` (ruta) | texto, 5 dígitos | Sí | |
| `desde`, `hasta` | `AAAA-SS` (año y semana) | No | Por defecto, las últimas 104 semanas |

```json
{
  "cod": "76001",
  "nombre": "Cali",
  "fecha_dato": "2024-12-01",
  "simulado": false,
  "umbral_alto": 0.5,
  "puntos": [
    {"anio": 2024, "semana": 47, "casos": 310, "limite_canal_endemico": 180,
     "probabilidad": 0.58, "nivel_riesgo": "alto",
     "tests": 22, "tests_recomendacion": 9, "reportes": 5}
  ]
}
```

`casos` va en `null` en las semanas que el SIVIGILA aún no publica; `probabilidad` va en `null` donde no hay predicción. `tests`, `tests_recomendacion` y `reportes` siguen la regla de menos de 5.

#### 3.4 `GET /v1/panel/estadisticas`

Conteos agregados por semana, desde la vista `estadistica_zona_semana`.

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
     "motivo_estado": null, "confirmaciones": 2, "actualizado_en": null}
  ]
}
```

#### 3.6 `PATCH /v1/panel/reportes/{id}`

Cambia el estado de un reporte y deja registro en `Auditoria`.

```json
{"estado": "verificado", "motivo": "Confirmado en visita del 2-dic"}
```

- `motivo` es obligatorio, de 5 a 280 caracteres.
- Transiciones válidas: `recibido → verificado`, `verificado → atendido`, y `recibido` o `verificado → descartado`. Cualquier otra responde `409`.
- Responde `200` con el reporte actualizado, en el mismo formato de 3.5. `404` si el id no existe; `422` si falta el motivo.

#### 3.7 `GET /v1/panel/exportar.csv`

Las mismas estadísticas de 3.4 en CSV, para informes. Mismos parámetros (`cod`, `desde`, `hasta`).

- Responde `text/csv; charset=utf-8` con `Content-Disposition: attachment; filename="estadisticas_<cod>_<desde>_<hasta>.csv"`.
- Columnas: `cod_divipola, municipio, anio, semana, evaluaciones_lugar, tests, tests_recomendacion, pct_recomendacion, signos_alarma, reportes_casos_en_zona, reportes_criadero, reportes_fumigacion_pendiente, pocos_datos`.
- Los conteos ocultos van vacíos. Cada exportación queda en `Auditoria`.

## 4. Lote de `/v1/sync` · José David y Luis

Campos por tipo de registro (`evaluacion_lugar`, `test_sintomas`, `reporte`) y respuesta con los ids aceptados.

## 5. Reglas OPS y catálogo de precauciones · Isabella

Formato JSON versionado de los signos de alarma y de las precauciones (condiciones, contraindicaciones y prioridad).

## 6. Firmas de las funciones de la app · Isabella y Luis

Ejemplos que hay que definir: `evaluarSintomas(respuestas)`, `evaluarLugar(respuestas, paquete)`, `guardarRegistro(registro)`, `pendientes()`, `ubicacionActual()`.

## 7. GeoJSON del mapa · José David

Niveles (departamentos, municipios, comunas), propiedades (código DIVIPOLA, nombre), nombres de archivo y dónde se publican.
