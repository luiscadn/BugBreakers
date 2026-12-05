# Mapa nacional del panel: qué traer de DataBridge y con qué datos

Guía para llevar al panel de Alerta Dengue el estilo del visor de DataBridge Hack (`C:\JoseDev\DataBridge-Hackaton-\visor`), a escala de Colombia y no solo de Cali. Revisado el 4-dic-2026.

## 1. Qué es el visor de DataBridge

Proyecto de riesgo **sísmico** en Cali (réplicas del sismo M7,4 del 10-ago-2026). Sus datos no sirven para dengue; lo que sirve es **cómo está hecho el mapa**.

| Pieza | Cómo lo hace | Archivo |
| --- | --- | --- |
| Motor | MapLibre GL JS (mapa base) + deck.gl con `MapboxOverlay` (capas de datos), sin build, librerías en `visor/vendor/` | `index.html`, `app.js` |
| Mapa base | Estilo vectorial oscuro de CARTO (`basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json`). Si no carga en 4 s, fondo plano (funciona sin internet) | `estiloBase()` |
| Diseño | Panel lateral de 380 px (título, aviso, botón de recorrido, KPIs, selector de color, filtros, capas, ranking, fuentes) y mapa a la derecha. En móvil, el mapa arriba (55 vh) y el panel abajo | CSS en `index.html` |
| Capas | `GeoJsonLayer` (polígonos con relleno por rampa y borde resaltado al seleccionar), `ColumnLayer` / polígonos extruidos en 3D, `HeatmapLayer` (concentración), `ScatterplotLayer` (puntos de servicios y marcas de prioridad), `TextLayer` (rótulos "C3 · #1") | `capas()` |
| Color | Rampa de 6 colores interpolada (`rampa(t)`, de azul petróleo a rojo) y categorías fijas por prioridad | `RAMPA`, `PRIORIDAD` |
| Interacción | Tooltip al pasar el mouse con la explicación del dato; clic en el ranking o en el selector hace `fitBounds` a la zona con inclinación (pitch 45); filtros que recalculan KPIs, ranking y capas | `mostrarTip`, `irAComuna`, `render()` |
| KPIs | Rejilla de 2 columnas que cambia con la zona elegida ("· comuna 3" o "· todo Cali") | `kpis()` |
| Recorrido guiado | 4 pasos con texto, vista de cámara (`flyTo`) y capas encendidas en cada paso: problema → qué pasó → por qué importa → qué hacer | `PASOS`, `irPaso()` |
| Descarga | Lista filtrada en Excel (.xlsx con hoja de notas) o CSV (`;` y coma decimal), sin dependencias | `lista.js` |
| Leyenda | Fija abajo a la derecha, con todas las capas y su significado | `#leyendaMapa` |
| Avisos honestos | Texto visible: "sirve para priorizar, no para declarar…" | `.aviso` |

## 2. Equivalencias para dengue a escala nacional

| DataBridge (Cali, sismo) | Alerta Dengue (Colombia) | Dato y fuente |
| --- | --- | --- |
| Comunas coloreadas por índice p90 | **Departamentos → municipios** coloreados por riesgo de brote (nivel o riesgo comparado), con clic para bajar de nivel | `departamentos.geojson`, `municipios.geojson` + `/v1/mapa/riesgo` |
| Edificios en 3D por pisos | **Columnas 3D en el centroide de cada municipio**: altura = casos recientes o incidencia; color = nivel de riesgo (`ColumnLayer`) | `municipios_coords.json` + `caso_semana` |
| Concentración de riesgo (heatmap) | Heatmap de **incidencia** o de **señales ciudadanas** (reportes y tests agregados por `celda_geo` de ~1 km, ocultando grupos de menos de 5) | `/v1/mapa/riesgo`, reportes de `/v1/sync` |
| Hospitales y clínicas (OSM) | **Centros de salud de todo el país** desde OSM (3.333 elementos `hospital`/`clinic`, conteo del 4-dic) y listado REPS por municipio | Overpass (nuevo) + `reps_sedes.csv` |
| Bomberos y policía | Opcional: 2.091 elementos `fire_station`/`police` en OSM | Overpass (nuevo) |
| Sismo y réplicas (USGS) | **Inundaciones y crecientes recientes** (agua quieta = criaderos), puntos por municipio | UNGRD `emergencias_ungrd.csv`: 1.821 inundaciones y 559 crecientes súbitas, 2023–2025 |
| Vías principales | No hace falta a escala nacional (pesa mucho y no aporta a dengue) | — |
| Ranking de comunas | **Ranking de municipios** (prioridad = riesgo + señales de la app) | `/v1/panel/ranking` |
| KPIs de la comuna | KPIs del país / departamento / municipio: casos 2024, municipios en alto, población en municipios en alto, reportes de 7 días, fecha del dato | `/v1/mapa/riesgo`, `/v1/panel/estadisticas` |
| Microzona / suelo del edificio | **Ficha del municipio**: altitud, IRCA (agua), % urbano, ONI, años con brote, clima reciente frente a lo normal | paquete (`/v1/municipios/{cod}/paquete`) y `/v1/clima/{cod}/reciente` |
| Recorrido guiado de 4 pasos | **Colombia (2024, 312.154 casos) → El Niño actual (ONI +2,73) → Valle del Cauca → Tuluá (serie, centros y comunas por población expuesta)** | todo lo anterior |
| Lista para brigadas (xlsx/csv) | Lista de municipios priorizados del departamento elegido | ya existe `/v1/panel/exportar.csv`; o generar en el navegador como `lista.js` |
| Comunas de Cali | **Comunas de 53 ciudades** con población expuesta (`personas`, `densidad_km2`) | `comunas.geojson` (465) |

**Regla que se mantiene:** por debajo del municipio no hay riesgo predicho; la leyenda dice "población expuesta", no "riesgo".

## 3. Datos

### Ya están (no hay que descargar nada)

| Dato | Dónde | Escala | Peso |
| --- | --- | --- | --- |
| Polígonos de departamentos y municipios (MGN 2025) | `frontend/panel/public/geo/` | 33 y 1.122 | 0,6 y 2,7 MB |
| Comunas con personas, viviendas y densidad (Censo 2018) | `frontend/panel/public/geo/comunas.geojson` | 465 de 53 ciudades | 0,2 MB |
| Centroides de municipios | `frontend/app/public/municipios_coords.json` | 1.122 | 0,1 MB |
| Riesgo por municipio y semana (Modelo A) | API `/v1/mapa/riesgo` (tabla `prediccion_riesgo`) | 1.122 | — |
| Backtest 2023–2024 del Modelo A | tabla `prediccion_riesgo` (`version_modelo` `*-backtest`) | 142 municipios | — |
| Casos semanales 2022–2024 con incidencia y canal endémico | tabla `caso_semana` | 1.122 | — |
| Población y % urbano (Censo 2018) | paquete, `variables_fijas` | 1.121 | — |
| Altitud, IRCA, ONI, normales de clima | paquete, bloque `modelo_a` | 1.122 | — |
| Clima reciente (NASA POWER) | `/v1/clima/{cod}/reciente` | por municipio | — |
| Centros con coordenadas | paquete (`centros`) y `/v1/centros` | OSM solo en Cali, Tuluá y Bucaramanga; REPS sin coordenadas en todos | — |
| Emergencias UNGRD 2023–2025 | `data/raw/emergencias_ungrd.csv` (columnas `fecha, municipio, evento, codificaci_n_segun_divipola, personas, familias`) | 22.542 eventos | — |

### Se pueden agregar (fuentes probadas)

| Dato | Cómo | Tamaño | Para qué |
| --- | --- | --- | --- |
| Centros de salud de todo el país (OSM) | Overpass: `area["ISO3166-1"="CO"]["admin_level"="2"]` + `nwr["amenity"~"^(hospital|clinic)$"]`, `out center tags`. **Exige encabezado `User-Agent`**, si no responde vacío | 3.333 | Capa de puntos nacional, distancia al centro más cercano por municipio |
| Bomberos y policía (OSM) | Igual, `amenity` `fire_station|police` | 2.091 | Opcional |
| Grilla DANE de 10 km o 5 km con población | `Grilla_DANE/Serv_Grilla_DANE/FeatureServer/3` (10 km, 11.912 celdas) o `/2` (5 km, 46.653) | unos MB | **Exposición nacional**: heatmap o hexágonos de población × riesgo del municipio, sin bajar al 1 km |
| Grilla de 1 km por ciudad | `FeatureServer/1` con `where=mpio_cod='76001'` (ya se usa para comunas) | por ciudad | Zoom de ciudad |
| Pobreza multidimensional por manzana | `POBREZA_MULTIDIMENSIONAL/.../FeatureServer/325`, filtrando por municipio | por ciudad | Vulnerabilidad urbana (revisar la escala de `ipm` antes) |
| Inundaciones recientes por municipio | agregar `emergencias_ungrd.csv` por código y semana (eventos `INUNDACION`, `CRECIENTE SUBITA`, `AVENIDA TORRENCIAL`) | 1.122 | Capa "agua quieta reciente" |

### No se traen de DataBridge

GEM TREQ (edificios, microzonas, licuación), USGS (ShakeMap, réplicas, estaciones), datos prediales del evento y vías: son de riesgo sísmico de Cali o pesan sin aportar a dengue.

## 4. API para el mapa

**Estado (4-dic):** implementado `GET /v1/mapa/nacional` (contrato 3.0) y las capas `centros_salud.geojson` (3.333 puntos asignados a su municipio) y `agua.geojson` (319 municipios con eventos de 2025). Separación de datos reales y predicción (dos vistas del mapa, bloques `observado`/`modelo` en la API) y metas del modelo en `docs/metas_modelo_a.md`. El visor del panel con MapLibre + deck.gl quedó en `frontend/panel/src/features/ranking-mapa/` (detalle en `frontend/panel/README.md`). El JSON de abajo fue la propuesta; la forma final está en el contrato 3.0.

Hoy el mapa necesita varias llamadas (`/v1/mapa/riesgo`, ranking, paquete por municipio). Para el visor nacional conviene **una sola respuesta por municipio** con todo lo que se pinta:

`GET /v1/mapa/nacional?semana=` (público, caché de 1 h)

```json
{
  "semana": {"anio": 2026, "semana": 48}, "fecha_dato": "2026-12-04", "version_modelo": "1.0.0",
  "casos_hasta": {"anio": 2024, "semana": 52},
  "municipios": [
    {"cod": "76834", "cod_dpto": "76", "nombre": "TULUÁ", "lat": 4.0854, "lon": -76.1977,
     "nivel": "alto", "probabilidad": 0.66, "terciles_riesgo": 3,
     "casos_4s": 210, "incidencia_4s": 114.2, "casos_2024": 3120, "poblacion": 183803, "pct_urbano": 0.899,
     "altitud_m": 978, "irca": 3.3, "anios_con_brote_5": 4, "inundaciones_8s": 1,
     "centros_osm": 54, "senales_7d": null}
  ]
}
```

- `senales_7d` sigue la regla de privacidad: `null` si hay de 1 a 4.
- El frontend une por `cod` con `municipios.geojson` y suma por `cod_dpto` para el nivel departamento.
- Puntos nacionales de centros: archivo estático `frontend/panel/public/geo/centros_salud.geojson` (OSM, ODbL), mejor que un endpoint.

Si se decide, lo implementa José David en `backend/app/features/panel/` (o donde diga María Juliana) con su prueba, y se documenta en el contrato 3.

## 5. Cómo trasladarlo al panel

- El panel es React + Vite y hoy usa Leaflet. Para tener 3D, heatmap y columnas como DataBridge: `npm install maplibre-gl @deck.gl/core @deck.gl/layers @deck.gl/aggregation-layers @deck.gl/mapbox` (subir `package-lock.json`, regla 12 de `AGENTS.md`).
- **Rendimiento:** `municipios.geojson` (2,7 MB, 1.122 polígonos) va bien en deck.gl. Para la grilla de 1 km, cargar solo la ciudad elegida.
- **Mapa base:** el estilo GL de CARTO no pide clave; los rasters sí (por eso Juliana pasó a OSM). Dejar el fondo plano como respaldo, como `estiloBase()`.
- **Atribución obligatoria:** © OpenStreetMap (ODbL), DANE (MGN 2025, grilla Censo 2018), INS/SIVIGILA, OpenDengue, NASA POWER.
- **Textos:** la app y el panel nunca dicen que alguien tiene dengue. Los datos simulados van rotulados.
