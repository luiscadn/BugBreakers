# data_pipeline · de los datos crudos a la serie, los paquetes y el mapa

```bash
python scripts/download_data.py      # data/raw/ (una vez, ~15-20 min)
python -m data_pipeline.run          # todos los pasos (~2 min)
python -m data_pipeline.run --solo serie
python -m pytest -q data_pipeline/tests
```

| Paso | Qué genera | Quién lo usa |
| --- | --- | --- |
| `geo` | GeoJSON livianos y `municipios_coords.json` en `frontend/*/public/` (sí se versionan; contrato 7) | Panel, app |
| `serie` | `data/processed/municipio_semana.csv` y `reporte_calidad.md` | Carol (Modelo A) |
| `calidad` | Sección "Validaciones" de `reporte_calidad.md`: totales frente a SIVIGILA 2017–2021, NASA POWER frente a Open-Meteo en Cali, Tuluá y Bucaramanga, y chequeos básicos | Presentación (C2) |
| `paquetes` | `data/processed/paquetes/paquete_{cod}.json` (contrato 2). La API los carga con `python -m app.cargar` | API, app offline |

## `municipio_semana.csv` · para entrenar el Modelo A

Una fila por municipio y semana epidemiológica, 2007–2024: 1.122 municipios × 939 semanas = 1.053.558 filas.

| Columna | Qué es | Uso en el modelo |
| --- | --- | --- |
| `cod_mpio`, `cod_dpto` | DIVIPOLA de 5 y 2 dígitos | Llave. No es variable: sirve para agrupar y unir |
| `anio`, `semana`, `fecha_inicio` | Semana epidemiológica (domingo a sábado) | Partición temporal: entrenar 2012–2021, umbral en 2022, test 2023–2024 |
| `fuente_casos` | `opendengue` (2007–2021) o `sivigila` (2022–2024) | Control de calidad |
| `casos` | Dengue + dengue grave (210 + 220) de la semana | Base de la etiqueta y del canal endémico |
| `brote` | **Etiqueta.** 1 si en alguna de las semanas t+2 a t+4 los casos superan `canal_p75` con al menos 3 casos. Vacía antes de 2012 y en las 4 últimas semanas de 2024 | Lo que se predice |
| `canal_p75` | Percentil 75 de los casos de esa semana en los 5 años previos | **Referencia de hoy (canal endémico):** alerta si `casos > canal_p75`. Es la línea base que hay que superar (C1) |
| `casos_hist_semana` | Promedio de casos de esa semana en los 5 años previos | Variable de antecedentes |
| `lluvia_sem`, `temp_sem`, `humedad_sem` | Clima de la semana (NASA POWER) | Contexto; mejor usar los relativos |
| `lluvia_2s`, `lluvia_4s`, `temp_2s`, `humedad_2s` | Acumulado de lluvia o promedio de las últimas 2 o 4 semanas, hasta t | Variables de clima con rezago |
| `*_pct` | Percentil de ese valor en su municipio y mes (referencia 2007–2021) | **Variables recomendadas:** son las que la app traduce desde el cuestionario ("mucha lluvia" = percentil 90) |
| `temp_anom` | `temp_2s` menos la mediana del municipio en ese mes | Corrige el sesgo de NASA POWER en montaña |
| `altitud_m` | Altitud del centroide | Variable fija del municipio |
| `oni_anom` | El Niño / La Niña: último trimestre publicado en esa semana | Contexto nacional |
| `irca_prev` | Calidad del agua del año anterior (vacía en 12,9 %) | Perfil del territorio |
| `poblacion`, `pct_urbano` | Censo 2018 sumado desde la grilla de 1 km del DANE; urbano = celdas de ciudad o intermedias | Variable fija; denominador de la incidencia |
| `incidencia_100k` | `casos / poblacion × 100.000` (vacía en `27493`) | Contexto y mapa. Con población fija de 2018, la de 2024 queda algo alta |

Ninguna variable usa información posterior a la semana t; la etiqueta sí mira t+2..t+4, que es lo que se predice.

## Decisiones

- Casos = 210 + 220, porque OpenDengue incluye dengue grave: en 2022 las dos fuentes dan exactamente 66.758.
- Semanas sin registro = 0. Las fuentes solo publican semanas con casos.
- Percentiles con referencia 2007–2021, para no usar el periodo de prueba.
- Población del Censo 2018 desde la grilla del DANE (`poblacion_grilla.csv`, agregada en el servidor ArcGIS), no del Excel manual de proyecciones. Es reproducible por código; el costo es que no crece año a año.
- `comunas.geojson` trae `personas`, `viviendas` y `densidad_km2`: cada celda de 1 km (`geo_grilla_comunas.geojson`, por centroide) se suma a la comuna que la contiene. En bordes se asigna la celda entera; basta para colorear exposición.
- **Solo centros que sirven para consultar por dengue** (`atiende_dengue` en `comunes.py`, prueba en `tests/test_centros.py`). Se aplica a la capa del mapa (`centros_salud.geojson`), a los centros de OSM de la app y a las IPS del REPS. Quedan fuera los de una sola especialidad sin medicina general: odontología, salud mental y psiquiatría, estética, óptica y oftalmología, laboratorios e imágenes, diálisis, oncología, fisioterapia y rehabilitación, salud ocupacional, droguerías y veterinarias. Se decide por palabras del nombre y, en OSM, por `healthcare:speciality`. Si marca urgencias (`emergency=yes`) o el nombre dice urgencias o policlínico, se queda, salvo odontología, salud mental, óptica, droguería o veterinaria, cuyas urgencias son de su especialidad. Resultado el 5-dic-2026: 373 de 3.333 centros de OSM fuera en el país (2.892 en el mapa, sin contar las clínicas sin nombre) y 4.213 de 19.551 sedes IPS del REPS. Límite: un centro general con un nombre engañoso se pierde; lo preciso sería cruzar con los servicios habilitados del REPS.
- Centros del paquete: IPS del REPS, primero las públicas. Sin profesionales independientes, que son personas naturales. El REPS no trae coordenadas ni teléfono.
- En los municipios de la demo (`CENTROS_DEMO` en `scripts/download_data.py`: Cali, Tuluá y Bucaramanga) van primero hasta 60 centros de OpenStreetMap con coordenadas. Para agregar un municipio a la demo, se añade su código ahí y se corre `download_data.py --only centros_osm --force` y luego `--solo paquetes`.
- Los paquetes se escriben con `allow_nan=False`, porque PostgreSQL rechaza `NaN` en JSON.
- Detalle con cifras en `reporte_calidad.md`.
