# Tareas detalladas por integrante

Plan de ejecución del viernes 4 al sábado 5 de diciembre de 2026. Cada tarea tiene su bloque horario, de quién depende, a quién le entrega y cuándo se considera lista. El porqué de cada decisión está en el documento de solución (`docs/Proyecto Dengue · Documento de solución y plan de trabajo.md`) y en `AGENTS.md`.

**Antes de la primera tarea, todos:**

```bash
git clone https://github.com/luiscadn/BugBreakers.git && cd BugBreakers
git checkout develop
pip install -r scripts/requirements.txt
python scripts/download_data.py --max-municipios 20   # prueba rápida; la descarga completa la corre José David
git checkout -b feature/<area>-<descripcion>          # tu primera rama, ver tu sección
```

## Cómo marcar el avance

Este archivo es el tablero de avance del equipo. Cada quien mantiene al día **solo su propia sección**.

1. **Cuando terminas una tarea**, cambia su casilla de `- [ ]` a `- [x]` en este archivo, **en el mismo commit o PR que trae el trabajo**. Así, al hacer merge a `develop`, el tablero muestra lo que de verdad está integrado.
2. **Solo se marca lo que cumple su criterio:** funciona, tiene su prueba si aplica y está en un PR hacia `develop`. Lo que funciona en tu máquina pero no se ha subido no se marca.
3. **Tarea a medias o bloqueada:** se deja `- [ ]` y se agrega al final de la línea `(en curso)` o `(bloqueada: motivo)`. Por ejemplo: `- [ ] Endpoint /v1/sync (bloqueada: falta contrato 4)`.
4. **Hitos del cronograma:** quien entrega el hito pone `✅` al inicio de su fila en la tabla de cronograma cuando lo cumple. Por ejemplo: `| ✅ **Vie 19:00** | API mínima desplegada... |`.
5. **Tarea nueva que no estaba:** se agrega en el bloque que corresponde de tu sección, con `- [ ]`.
6. **Agentes de IA:** al terminar una tarea de este archivo, marcan la casilla en el mismo cambio y no tocan las secciones de otras personas.

Para ver el avance de alguien: abrir este archivo en GitHub, en la rama `develop`.

## Cronograma general

| Hora | Hito | Responsable |
| --- | --- | --- |
| Vie 16:30 | Arranque: cada quien en su rama, leyendo su sección | Todos |
| **Vie 17:00** | **Borradores de los 7 contratos** en `docs/contratos.md` | Dueños de cada contrato |
| Vie 17:00–18:00 | Validar con los mentores de Loka: fuentes, definición de brote y pregunta del Modelo B | Carol, José David |
| **Vie 18:00** | **Decisión del Modelo B** (camino 1 o 2) y contratos cerrados | Todos, propone Carol |
| **Vie 19:00** | API mínima desplegada (`/v1/salud` + Swagger) | José David |
| Vie 19:00 | Esqueleto de la app y del panel en `develop` | Juan José, María Juliana |
| **Vie 20:00** | `municipio_semana.csv` entregado a Carol; Modelo B versión 0 (ONNX) | José David, Carol |
| Vie 22:00 | Primer recorrido de la app con datos y modelos falsos | Equipo móvil |
| **Sáb 00:00** | Modelo A exportado; endpoints del panel funcionando | Carol, María Juliana |
| Sáb 02:00 | Integración: app ↔ API ↔ panel con modelos reales; app y panel desplegados | Todos |
| Sáb 02:00–07:00 | Descanso por turnos (mínimo una persona de web y una de móvil atentas al grupo hasta las 03:00) | Todos |
| **Sáb 07:00** | Prueba de punta a punta en modo avión con una persona externa | María Juliana + todos |
| Sáb 08:30 | Ensayo cronometrado de la presentación | Todos |
| **Sáb 09:30** | Último merge `develop` → `main`; README final; video de respaldo listo | María Juliana, José David |
| **Sáb 10:00** | Entrega y presentaciones | Todos |

**Si algo se atrasa, se corta en este orden** (lo primero se protege, lo último se sacrifica):
1. Recorrido ciudadano completo offline.
2. Panel con mapa.
3. Extras: mapa en la app, exportar CSV, comunas, grilla de 1 km.

## Quién le entrega qué a quién

| Entregable | De | Para | Hora | Dónde |
| --- | --- | --- | --- | --- |
| Variables de los modelos (contrato 1) | Carol | José David, Isabella | 17:00 | `docs/contratos.md` |
| Firmas de funciones de la app (contrato 6) | Isabella y Luis | Juan José | 17:00 | `docs/contratos.md` |
| Esqueleto `frontend/app/` | Juan José | Isabella, Luis | 18:30 | `develop` |
| URL de la API y Swagger | José David | Todos | 19:00 | Grupo + `docs/contratos.md` |
| `municipio_semana.csv` | José David | Carol | 20:00 | Carpeta compartida (Drive) + reproducible con `python -m data_pipeline.run` |
| ONNX Modelo B v0 + JSON + `casos_prueba_sintomas.json` | Carol | Isabella, José David | 20:00 | `ml/export/` en `develop` |
| GeoJSON simplificados y `municipios_coords.json` | José David | María Juliana, Juan José, Luis | 21:00 | `frontend/panel/public/geo/` y `frontend/app/public/` |
| Catálogo de reglas OPS y precauciones (JSON) | Isabella | José David | 21:00 | `frontend/app/src/logic/data/` |
| ONNX Modelo A + JSON + casos de prueba + `backtest_2023_2024.csv` | Carol | Isabella, José David, María Juliana | 00:00 | `ml/export/` |
| Login JWT y tablas base | José David | María Juliana | 21:00 | `backend/` en `develop` |
| Gráficas y tabla de métricas | Carol | María Juliana | 03:00 | `ml/figuras/` |

**Regla de oro:** nadie espera. Mientras no llega lo real, cada quien trabaja con un falso que tenga la misma forma: ONNX falso, API simulada, funciones simuladas o datos ficticios rotulados.

**Excepción a "no subir datos":** sí se versionan los **archivos derivados pequeños** que la app o el panel necesitan en producción: GeoJSON simplificados, coordenadas de municipios, catálogos JSON, ONNX menores de 5 MB y los JSON de métricas. Los datos crudos (`data/`) nunca.

---

## Carol Mosquera · Machine learning

**Objetivo:** dos modelos entrenados, comparados con alternativas más simples y exportados a ONNX, con las cifras que necesita la presentación (C1 y C3, 45 % de la nota).

**Ramas:** `feature/ml-modelo-sintomas`, luego `feature/ml-modelo-riesgo`.
**Carpeta:** `ml/` → `01_modelo_sintomas.ipynb`, `02_modelo_riesgo.ipynb`, `export/`, `figuras/`.

### Bloque 1 · 16:30–18:00 · Datos y decisión del Modelo B

- [ ] Abrir Colab y cargar los datos de síntomas. Opción rápida: `!git clone` del repo + `!python scripts/download_data.py --only casos_bucaramanga,casos_tulua,casos_casanare`.
- [ ] Explorar `clasfinal`:
  - Unificar Bucaramanga: `1` y `DENGUE-89SIN-89SIGNOS-89DE-89ALARMA` → 1 (sin signos); `2` y `DENGUE-89CON-89SIGNOS...` → 2 (con signos); `3` y `DENGUE-89GRAVE` → 3 (grave). Descartar `0` y `-89`.
  - En Tuluá, `1.0` = `1` y `2.0` = `2`.
  - Contar clases por ciudad y por año.
- [ ] **Proponer al equipo a las 18:00** el camino del Modelo B, con los conteos en la mano:
  - **Camino 1:** "¿me hago la prueba?", con negativos de Bangladesh o Ecuador. Requiere descargar y armonizar esas bases.
  - **Camino 2:** "¿riesgo de complicarse?" (con signos de alarma o grave, frente a sin signos), solo con datos de Colombia: entrenar con Bucaramanga y validar con Tuluá.
- [ ] **Borrador del contrato 1 a las 17:00:** variables de cada modelo con nombre, tipo, unidad, rango y orden. Si la decisión cambia algo a las 18:00, se actualiza y se avisa a Isabella y José David.
- [ ] Llevar a los mentores de Loka (hasta las 18:00) la definición de brote y la pregunta del Modelo B.

### Bloque 2 · 18:00–20:00 · Modelo B versión 0

- [ ] Mapear las columnas SIVIGILA al esquema común:

| SIVIGILA | Variable del modelo |
| --- | --- |
| `fiebre`, `cefalea`, `dolrretroo`, `malgias`, `artralgia`, `erupcionr`, `diarrea` | mismo nombre |
| `fec_not` − `ini_sin_` (días) | `dias_enfermedad` (0 a 30) |
| `edad_` (con su unidad) | `edad` en años (6 meses = 0.5) |
| `sexo_` | `sexo_f` (1 mujer, 0 hombre) |

  **Decidido (4-dic): camino 2.** 10 variables en ese orden (contrato 1). Vómito, dolor abdominal y sangrado no entran: son signos de alarma.

  Los valores van `1` = sí y `2` = no, que se convierte a 0. Hay que revisar los valores raros, como `fiebre` = 3.
- [ ] **Ojo con la fuga de información:** la etiqueta "con signos de alarma" se define por los signos de alarma. Por eso `dolor_abdo`, `vomito` persistente, `somnolenci`, `hipotensio`, `hepatomeg`, `hem_mucosa`, `caida_plaq`, `aum_hemato`, `acum_liqui`, `pac_hos_` y `conducta` **no pueden ser variables**. Solo se usan síntomas tempranos y edad.
- [ ] Partición:
  - Entrenar con Bucaramanga y validar y probar con Tuluá (validación externa). Si hay tiempo, también partición temporal por `fec_not`.
- [ ] Entrenar las 4 alternativas con la misma partición:
  1. Definición de caso OPS (regla: fiebre + 2 síntomas típicos).
  2. Regresión logística calibrada.
  3. Random Forest.
  4. SVM RBF calibrada.
- [ ] Métricas:
  - Sensibilidad para los casos que se complican (la prioritaria), especificidad, ROC-AUC y Brier.
  - `umbrales.prioridad_hoy` elegido en validación. El JSON lleva `variables`, `entrada_onnx` y `umbrales`.
- [ ] **20:00 · Exportar la versión 0** a `ml/export/`:
  - `modelo_sintomas.onnx` (skl2onnx, `zipmap=False`).
  - `modelo_sintomas.json` (formato del documento de solución).
  - `casos_prueba_sintomas.json` (20 entradas con la probabilidad esperada).
  - Verificar con `onnxruntime` en Colab que el ONNX da lo mismo que scikit-learn (diferencia < 0,0001).
- [ ] PR a `develop` y avisar a Isabella y José David.

### Bloque 3 · 20:00–00:00 · Modelo A (riesgo de brote)

- [ ] Recibir `municipio_semana.csv` de José David. Mientras llega, prototipar con `sivigila_2022_2024.csv` y `opendengue_colombia.csv`.
- [ ] Construir la etiqueta: `brote = 1` si en alguna semana t+2 a t+4 los casos superan el percentil 75 del canal endémico de esa semana (5 años previos) **y** hay al menos 3 casos. Etiquetas desde 2012.
- [ ] Variables del documento de solución:
  - `altitud_m`, `pct_urbano`, `temp_normal`, `incid_hist_semana`, `anios_con_brote_5`.
  - `sem_sin` y `sem_cos`.
  - `lluvia_2s`, `lluvia_4s`, `temp_2s`, `humedad_2s`, como percentil del municipio.
  - `oni`.
  - Ninguna puede ver datos posteriores a t.
- [ ] Partición temporal: entrenar 2012–2021, umbral e hiperparámetros con 2022, test 2023–2024 **una sola vez**.
- [ ] Las 5 alternativas:
  1. Canal endémico (referencia de C1).
  2. Persistencia estacional.
  3. Regresión logística balanceada.
  4. Random Forest (`max_depth` ≤ 12, ≤ 200 árboles, ONNX < 5 MB).
  5. SVM RBF calibrada.
- [ ] Métricas:
  - Recall, precisión, F1, PR-AUC, Brier y curva de calibración.
  - **Semanas de anticipación frente al canal endémico** y falsas alarmas por municipio y año.
  - Desglose por tamaño de municipio.
  - Con y sin 2020.
- [ ] Experimentos para C3:
  - Quitar el clima y medir cuánto aporta.
  - Versión con casos recientes, para mostrar cuánto aportaría si una secretaría conectara su flujo semanal.
  - IRCA como variable extra.
- [ ] **00:00 · Exportar** a `ml/export/`:
  - `modelo_riesgo.onnx`, `modelo_riesgo.json` (con umbrales bajo / medio / alto e importancias por permutación) y `casos_prueba_riesgo.json`.
  - **`backtest_2023_2024.csv`** (municipio, año, semana, probabilidad, nivel, casos reales), para que María Juliana pinte la serie y el mapa con predicciones reales.

### Bloque 4 · 00:00–03:00 · Cifras para la presentación

- [ ] Tabla de métricas por alternativa, para A y B.
- [ ] Gráfica de semanas de anticipación frente al canal endémico, con un ejemplo de municipio real.
- [ ] Curva de calibración del Modelo A.
- [ ] Tabla de "dónde falla cada alternativa": municipios pequeños, brotes no climáticos, síntomas parecidos a otras virosis.
- [ ] La frase de C1 con números reales: "detecta X % de los brotes con Y semanas de anticipación frente al canal endémico, con Z falsas alarmas por municipio al año".
- [ ] Guardar las figuras en `ml/figuras/` y pasarlas a María Juliana.

### Bloque 5 · 07:00–09:30

- [ ] Correr los notebooks de principio a fin (semilla fija, `pip freeze` guardado).
- [ ] Preparar las respuestas para el jurado sobre los modelos (C3): por qué ganó el que ganó y dónde falla.

**Listo cuando:**
- Los dos ONNX están en `develop` y pasan la paridad.
- Los notebooks corren completos.
- Las métricas de test están en los JSON.
- María Juliana tiene las figuras.

**Si el modelo no le gana a la referencia, se dice:** también cuenta en C3.

---

## José David Rodríguez · Datos, base de datos y API núcleo

**Objetivo:**
- Datos reproducibles con dos comandos y un reporte de calidad (C2, 20 %).
- API desplegada que sirva paquetes y modelos y reciba la sincronización.

**Ramas:** `feature/datos-pipeline`, `feature/api-base`, `feature/api-sync`.
**Carpetas:** `scripts/`, `data_pipeline/`, `backend/`.

### Bloque 1 · 16:30–18:00 · Arranque

- [x] Correr la descarga completa: `python scripts/download_data.py`, unos 15–20 min, en segundo plano.
- [ ] Bajar a mano la población del DANE (proyecciones municipales 2018–2042) a `data/raw/dane_poblacion_municipal.xlsx`.
- [x] Borradores de los **contratos 2** (paquete del municipio), **4** (lote de sync, con Luis) y **7** (GeoJSON) a las 17:00. Endpoints públicos (parte del contrato 3).
- [x] Esqueleto de `backend/`:
  - `app/main.py` con `/v1/salud`, `app/db.py`, `app/models.py` y `requirements.txt` con versiones fijas.
- [ ] Crear la base PostgreSQL en Supabase o Neon y el Web Service en Render. Variables de entorno: `DATABASE_URL`, `JWT_SECRET` y `CORS_ORIGINS`.
- [x] Esqueleto de `data_pipeline/` con `run.py` (`python -m data_pipeline.run`).

### Bloque 2 · 18:00–20:00 · Serie municipio × semana para Carol

- [x] Serie de dengue:
  - **SIVIGILA 2022–2024:** `cod_mun_o.str.zfill(5)` y quitar los `01xxx` (exterior).
  - **OpenDengue 2007–2021** (`S_res='Admin2'`, `T_res='Week'`): normalizar nombres (mayúsculas, sin tildes) y cruzar departamento + municipio contra DIVIPOLA. Guardar la lista de los que no cruzan.
  - Alinear las semanas de OpenDengue (empiezan en domingo) con la semana epidemiológica. Usar `epiweeks` de forma consistente.
  - **Rellenar con 0** las semanas sin casos de cada municipio.
  - 2022: usar SIVIGILA y comparar contra OpenDengue (chequeo de calidad).
- [x] Clima: `clima_nasa_power.csv` → semana epidemiológica (suma de lluvia, media de temperatura y humedad) y percentiles por municipio y mes.
- [ ] Unir por DIVIPOLA: altitud (Open-Meteo Elevation), población y `pct_urbano` (DANE), ONI e IRCA. (Hecho menos población y `pct_urbano`: falta el Excel del DANE.)
- [ ] **20:00 · Entregar `municipio_semana.csv`** a Carol por la carpeta compartida. Que también se pueda regenerar con `python -m data_pipeline.run`.
- [x] Ir anotando cada problema en `data_pipeline/reporte_calidad.md` (lo genera `python -m data_pipeline.run --solo serie`).

### Bloque 3 · 20:00–00:00 · API y archivos para el frontend

- [ ] **A las 19:00–19:30:** API mínima desplegada (`/v1/salud` + Swagger en `/docs`). Pasar la URL al grupo.
- [ ] Tablas con SQLAlchemy:
  - `Municipio`, `PaqueteMunicipio`, `PrediccionRiesgo`, `EvaluacionLugar`, `TestSintomas`, `ReporteComunitario`, `CentroSalud`, `Precaucion`, `UsuarioEntidad` y `Auditoria`.
  - Script de carga desde el pipeline.
- [ ] **21:00 · Login** `/v1/auth/login` con JWT y roles (`entidad`, `admin`), para que María Juliana construya encima.
- [ ] Endpoints públicos:
  - `/v1/municipios`, `/v1/municipios/{cod}/paquete`, `/v1/modelos/manifiesto` y `/v1/centros?lat=&lon=&radio_km=`.
  - `/v1/clima/{cod}/reciente`: Open-Meteo, con caché de 24 h, convertido a percentil del municipio.
- [ ] `/v1/sync`:
  - `INSERT … ON CONFLICT (id) DO NOTHING` y respuesta con los ids aceptados.
  - Pydantic rechaza campos de más (nombre, documento, teléfono).
  - slowapi con 30 envíos por minuto por IP.
- [ ] `/v1/riesgo/evaluar` y `/v1/sintomas/evaluar` con `onnxruntime`. Modelo falso (0,5) hasta que lleguen los reales.
- [x] **21:00 · Archivos estáticos para el frontend** (sí se versionan). Se generan con `python -m data_pipeline.run --solo geo`:
  - `departamentos.geojson`, `municipios.geojson` y `comunas.geojson` con solo código y nombre, en `frontend/panel/public/geo/`, y una copia de departamentos y municipios en `frontend/app/public/geo/`.
  - `municipios_coords.json` (código, nombre, lat, lon) en `frontend/app/public/`, para el GPS sin internet de Luis.
- [ ] Generar los `paquete_{cod}.json` (variables fijas, percentiles, centros) y cargarlos en la base.
- [ ] Centros de salud de los municipios de la demo (Cali, Tuluá, Bucaramanga y los que elija el equipo), del REPS. Las coordenadas se toman de OpenStreetMap o se geocodifican.

### Bloque 4 · 00:00–03:00 · Modelos reales y pruebas

- [ ] Cargar los ONNX reales de Carol. Prueba de paridad con `casos_prueba_*.json`.
- [ ] `/v1/admin/predicciones/recalcular`: predicción semanal de todos los municipios, guardada en `PrediccionRiesgo`. Es lo que pinta el mapa.
- [ ] pytest:
  - Sync sin duplicados (enviar el mismo lote dos veces).
  - Rechazo de campos personales.
  - Paridad de los modelos.
  - `/v1/salud`.
- [ ] Cerrar `reporte_calidad.md`. Por cada problema: cuántas filas afecta y qué se decidió. Totales anuales frente al INS (2022–2024 ya cuadran).
- [ ] GitHub Actions que corra pytest en cada PR.

### Bloque 5 · 07:00–09:30

- [ ] Despertar la API (`/v1/salud`) antes de la prueba de punta a punta y 5 minutos antes de presentar.
- [ ] Sección de datos del README: cómo reproducir desde cero, fuentes y el paso manual del DANE.
- [ ] Diapositiva de ingeniería de datos (C2): fuentes, pipeline y problemas encontrados con cantidades.
- [ ] Hacer el merge `develop` → `main` a las 9:30, junto con María Juliana.

**Listo cuando:**
- Otra persona clona el repo, corre los dos comandos y obtiene los mismos datos.
- La API desplegada responde a todos los endpoints públicos.
- pytest pasa en CI.

---

## María Juliana Marín · Panel de entidades, mapa de riesgo y presentación

**Objetivo:** el panel del sistema de triage con el mapa de Colombia, y que el producto se vea funcionando y bien contado ante el jurado (C4, 20 %; parte de C5).

**Ramas:** `feature/panel-mapa`, `feature/api-panel`, `feature/panel-reportes`.
**Carpetas:** `frontend/panel/`, endpoints del panel en `backend/`, `README.md`.

### Bloque 1 · 16:30–18:00 · Esqueleto y primer mapa

- [ ] Crear `frontend/panel/` con Vite + React + TypeScript, react-router, TanStack Query, react-leaflet y Recharts.
- [ ] **Primer mapa (gana tiempo y motiva al equipo):**
  - Mientras José David publica los GeoJSON, usar `data/raw/geo/geo_departamentos.geojson` y `geo_municipios.geojson`.
  - Pintar un coroplético con los casos de 2024 de `data/raw/sivigila_2022_2024.csv`, convertido a un JSON pequeño con un script local.
- [ ] Borrador de los endpoints del panel y del mapa (parte del contrato 3) a las 17:00.

### Bloque 2 · 18:00–21:00 · Mapa por niveles

- [ ] Mapa coroplético con 3 niveles (bajo, medio, alto) más gris para "sin datos" o "pocos datos".
- [ ] Drill-down: país (departamentos) → clic → municipios del departamento → clic en una ciudad con comunas → comunas.
- [ ] Ficha al hacer clic: nombre, nivel escrito, probabilidad, casos recientes y **fecha del dato**.
- [ ] Leyenda con texto, no solo color. Por debajo del municipio dice "vulnerabilidad" o "población expuesta", no "riesgo predicho".
- [ ] Datos de demostración (reportes y tests ficticios) rotulados como **simulados**.

### Bloque 3 · 21:00–00:00 · Endpoints del panel

Van en `backend/`, sobre las tablas y el login de José David.

- [ ] `GET /v1/mapa/riesgo?nivel=departamento|municipio|comuna&semana=`: valores por código para pintar sobre el GeoJSON.
- [ ] `GET /v1/panel/ranking?depto=&semana=`: prioridad = riesgo del Modelo A + cuestionarios con recomendación de prueba + reportes de los últimos 7 días.
- [ ] `GET /v1/panel/zonas/{cod}/serie`: casos históricos, predicción (`backtest_2023_2024.csv` de Carol, luego `PrediccionRiesgo`) y señales de la app por semana.
- [ ] `GET /v1/panel/estadisticas`, con la vista `estadistica_zona_semana`. **Grupos de menos de 5 → "pocos datos".**
- [ ] `GET /v1/panel/reportes` y `PATCH /v1/panel/reportes/{id}`: estados recibido → verificado → atendido, o descartado, con motivo obligatorio y registro en `Auditoria`.
- [ ] `GET /v1/panel/exportar.csv`.
- [ ] pytest: un usuario `entidad` solo ve sus municipios, y los grupos de menos de 5 salen ocultos.

### Bloque 4 · 00:00–03:00 · Pantallas y despliegue

- [ ] Pantallas: login, mapa + ranking (P1), estadísticas por semana (P2), gestión de reportes (P3), serie del municipio con Recharts (P4) y exportar (P5).
- [ ] Conectar con la API real y con las predicciones de Carol.
- [ ] Desplegar en Render como Static Site, con la regla de reescritura a `index.html`. Crear un usuario de demostración para el jurado.

### Bloque 5 · 07:00–09:30 · Prueba, README y presentación

- [ ] **07:00 · Prueba de punta a punta** con una persona que no participó:
  1. Modo avión.
  2. Cuestionario de lugar, cuestionario de síntomas y un reporte.
  3. Ver "3 pendientes".
  4. Quitar el modo avión y ver "0 pendientes".
  5. Ver los 3 registros en el panel, una sola vez.
  - Anotar fallas y repartirlas en el grupo.
- [ ] **README final:** qué hace, para quién, arquitectura, enlaces desplegados (app, panel, API), usuario de demostración, cómo correr cada parte, cómo reproducir datos y modelos, resultados y limitaciones.
- [ ] **Presentación de 6 minutos** (estructura sugerida):

| Tiempo | Contenido | Quién aporta |
| --- | --- | --- |
| 0:00–0:45 | Problema: 97.894 casos en 2026, 38 % con signos de alarma; los datos llegan tarde | María Juliana |
| 0:45–2:30 | Demo de una historia: lugar → riesgo → precauciones → síntomas → recomendación → reporte en modo avión → panel con mapa | Equipo móvil + María Juliana |
| 2:30–3:30 | Datos: fuentes, pipeline reproducible y problemas resueltos | José David |
| 3:30–4:45 | Modelos: comparación con el canal endémico, cifras de C1 y dónde falla cada alternativa | Carol |
| 4:45–5:30 | Dónde puede fallar la solución y qué hacemos | Todos |
| 5:30–6:00 | Cierre: a quién ayuda y cómo crece | María Juliana |

- [ ] Video de respaldo de la demo, por si falla el wifi.
- [ ] Ensayo cronometrado a las 08:30 con alguien externo.
- [ ] Repartir las preguntas probables del jurado (tabla del documento de solución) entre los responsables de cada parte.

**Listo cuando:**
- El panel está desplegado, con mapa navegable y usuario de demostración.
- La prueba de punta a punta pasó con una persona externa.
- El README está completo.
- La presentación cabe en 6 minutos.

---

## Juan José Contreras · App: pantallas y recorrido del ciudadano

**Objetivo:** el recorrido completo del ciudadano en la PWA, claro y rápido en un celular de gama baja.

**Ramas:** `feature/app-base` (primero, urgente), luego `feature/app-pantallas`.
**Carpetas:** `frontend/app/` (esqueleto), `frontend/app/src/pages/`, `frontend/app/src/components/`.

### Bloque 1 · 16:30–18:30 · Esqueleto de la app (bloquea a Isabella y Luis)

- [ ] Crear `frontend/app/` con Vite + React + TypeScript + Tailwind y react-router.
- [ ] Carpetas acordadas:
  - `src/pages/` y `src/components/`: Juan José.
  - `src/logic/`: Isabella.
  - `src/offline/`: Luis.
  - `src/api/`: cliente HTTP compartido.
- [ ] Layout móvil: barra superior con municipio y "pendientes por enviar", navegación inferior y tipografía grande y legible.
- [ ] Acordar con Isabella y Luis las firmas (contrato 6) y crear **funciones simuladas** con esas firmas en `src/logic/mock.ts` y `src/offline/mock.ts`.
- [ ] **18:30 · Merge del esqueleto a `develop`** y avisar.

### Bloque 2 · 18:30–22:00 · Recorrido de riesgo

- [ ] **Inicio:** elegir municipio (buscador sobre `municipios_coords.json`) o "usar mi ubicación".
- [ ] **Cuestionario del lugar**, de 8 a 10 preguntas:
  - Zona urbana o rural.
  - Entorno: agua almacenada, cortes de agua, llantas, basura, recipientes, vegetación.
  - Lluvia de las últimas 2 semanas (nada, poca, normal, mucha).
  - Calor percibido (menos, igual o más que lo normal).
  - "¿Sabes de casos cerca?"
- [ ] **Resultado de riesgo:** semáforo **con texto**, frecuencia ("3 de cada 10 semanas parecidas terminaron en brote"), los 3 factores, la fecha del dato y el aviso "no es una declaración oficial de brote".
- [ ] **Precauciones:** lista de 5 a 8 acciones que devuelve el motor de Isabella.
- [ ] **22:00 · Primer recorrido completo** con las funciones simuladas.

### Bloque 3 · 22:00–01:00 · Síntomas, centros, reportes y datos

- [ ] **Cuestionario de síntomas:** aviso inicial de no diagnóstico, una pregunta por pantalla (sí, no, no sé), signos de alarma primero. Debe tomar menos de 2 minutos.
- [ ] **Resultado de síntomas:** nivel (`urgencias`, `consulta_hoy`, `consulta_vigila`) con su mensaje, la recomendación de prueba cuando aplique, y el texto obligatorio de no diagnóstico y de no tomar ibuprofeno. Si es urgencias: línea 123 y centros. Preguntas extra para el modelo: días desde que empezaron los síntomas, edad, sexo y embarazo.
- [ ] **Centros cercanos:** lista por distancia (funciona sin internet) y mapa Leaflet en línea, con "Cómo llegar" (enlace a Google Maps u OpenStreetMap).
- [ ] **Mapa del departamento** (F5, en línea): GeoJSON del departamento con el municipio resaltado y su nivel.
- [ ] **Reportar:** tipo (casos en la zona, criadero, fumigación pendiente), descripción de hasta 280 caracteres y casilla de consentimiento **sin marcar**.
- [ ] **Mis datos:** lo guardado en el teléfono, botón "Enviar ahora" y botón "Borrar mis datos".

### Bloque 4 · 01:00–03:00 · Integración

- [ ] Cambiar las funciones simuladas por las reales de Isabella y Luis.
- [ ] Revisar accesibilidad: contraste, tamaño táctil de al menos 44 px y color nunca solo.
- [ ] Probar en un celular real (Android) con la app desplegada por Luis.

### Bloque 5 · 07:00–09:30

- [ ] Corregir lo que salga en la prueba de punta a punta.
- [ ] Capturas de pantalla para la presentación y para el README.
- [ ] Hacer la demo en vivo de la app durante la presentación (con Isabella).

**Listo cuando:**
- Se recorren todas las pantallas sin errores en un celular, con datos reales.
- Ningún texto dice "tienes dengue".

---

## Isabella Cuervo · App: reglas, modelos en el teléfono y textos

**Objetivo:** que cada decisión que toma la app sea correcta, segura y probada, con o sin internet.

**Ramas:** `feature/app-reglas`, luego `feature/app-modelos-onnx`.
**Carpeta:** `frontend/app/src/logic/` (+ `src/logic/data/` para los JSON).

### Bloque 1 · 16:30–18:30 · Contratos y base

- [ ] **Contrato 5** a las 17:00: formato JSON de las reglas OPS y del catálogo de precauciones (`id`, `texto`, `nivel_minimo`, `condiciones`, `contraindicaciones`, `prioridad`, `fuente`).
- [ ] **Contrato 6**, con Luis, a las 17:00: firmas de las funciones. Propuesta:
  - `evaluarSintomas(respuestas) → {nivel, probabilidad, mensajes, version_modelo, version_reglas}`
  - `evaluarLugar(respuestas, paquete) → {probabilidad, nivel, frecuencia, factores, precauciones}`
  - `seleccionarPrecauciones(nivel, respuestas) → Precaucion[]`
- [ ] Configurar Vitest en `frontend/app/` cuando Juan José suba el esqueleto. Mientras tanto, la lógica se escribe como TypeScript puro.

### Bloque 2 · 18:30–21:00 · Reglas clínicas y precauciones

- [ ] **Reglas OPS de signos de alarma** (van primero): dolor abdominal intenso, vómito persistente, sangrado, somnolencia o irritabilidad, mareo al ponerse de pie y dificultad para respirar.
  - Cualquiera → "urgencias", sin consultar el modelo.
  - **"No sé" cuenta como sí.**
- [ ] Escalamientos documentados:
  - Regla de prueba: fiebre + al menos 2 síntomas típicos → recomendar la prueba.
  - Embarazo, menor de 1 año o mayor de 65 → "consulta hoy" aunque el modelo dé bajo.
  - 3 o más factores de entorno → el nivel de lugar sube un escalón.
  - "Sé de casos cerca" → sube un escalón.
  - Todo esto se presenta como regla, no como IA.
- [ ] **Catálogo de precauciones** (JSON versionado), con condiciones. Ejemplos:
  - Con cortes de agua: "lava y tapa el tanque", no "vacíalo".
  - Riesgo alto: repelente y toldillo.
  - Llantas o recipientes: voltearlos o eliminarlos.
- [ ] Motor `seleccionarPrecauciones` de 5 a 8 acciones, por prioridad y respetando contraindicaciones.
- [ ] **21:00 · Pasar el catálogo a José David** para cargarlo en la base y en el paquete offline.
- [ ] Vitest:
  - Todo signo de alarma da "urgencias".
  - Un "no sé" nunca baja el nivel.
  - Con cortes de agua nunca aparece "vacía el tanque".

### Bloque 3 · 21:00–00:30 · Modelos en el teléfono

- [ ] Integrar `onnxruntime-web` con un **ONNX falso** que tenga las mismas entradas del contrato 1. Cuando llegue el Modelo B v0 de Carol (20:00), usar ese.
- [ ] `evaluarSintomas`:
  - Reglas → vector `float32 [1, 10]` en el orden de `variables` del JSON ("no sé" = `NaN`) → input `entrada_onnx` → columna 1 → `consulta_hoy` si ≥ `umbrales.prioridad_hoy`, si no `consulta_vigila`.
  - Mensajes de la tabla del documento de solución.
- [ ] `evaluarLugar`:
  - Convertir las respuestas a variables del Modelo A con los percentiles del paquete: lluvia "nada / poca / normal / mucha" → percentil 10 / 35 / 60 / 90; calor → 25 / 50 / 75; urbano / rural → 0,9 / 0,3.
  - Probabilidad → nivel y frecuencia.
- [ ] **Los 3 factores:** las variables que más se alejan de lo normal del municipio, ponderadas por la importancia del JSON del modelo. Texto en lenguaje simple: "lluvias por encima de lo normal hace 2 semanas".
- [ ] Guardar en cada resultado `version_modelo` y `version_reglas`.

### Bloque 4 · 00:30–03:00 · Modelos reales y revisión de textos

- [ ] Cambiar al Modelo A y al Modelo B finales. **Paridad con Vitest** contra `casos_prueba_*.json` (diferencia < 0,0001).
- [ ] **Revisar todos los textos de la app** contra la tabla de mensajes obligatorios:
  - No diagnóstico.
  - No tomar ibuprofeno, naproxeno ni aspirina.
  - Urgencias y 123.
  - Riesgo no oficial.
  - El cuestionario de un menor lo responde un adulto.

### Bloque 5 · 07:00–09:30

- [ ] Preparar 3 casos ficticios para la demo: urgencias, consulta hoy con prueba recomendada y consulta y vigila.
- [ ] Hacer la demo de síntomas con Juan José durante la presentación.

**Listo cuando:**
- Vitest pasa: reglas, precauciones y paridad.
- Los modelos corren en el teléfono en modo avión.
- Todos los textos cumplen los mensajes obligatorios.

---

## Luis Cadena · App: offline, sincronización y despliegue

**Objetivo:** que la app funcione en modo avión, no pierda ni duplique datos y esté desplegada e instalable.

**Ramas:** `feature/app-offline`, luego `feature/app-sync`.
**Carpetas:** `frontend/app/src/offline/`, configuración PWA (`vite.config.ts`, manifest, íconos).

### Bloque 1 · 16:30–18:30 · Contratos y base local

- [ ] **Contrato 4** con José David a las 17:00: lote de `/v1/sync` por tipo de registro (`evaluacion_lugar`, `test_sintomas`, `reporte`) y respuesta con ids aceptados.
- [ ] **Contrato 6** con Isabella: firmas de las funciones de Luis. Propuesta:
  - `guardarRegistro(registro)`, `pendientes() → number` y `enviarAhora()`.
  - `ubicacionActual() → {lat, lon, cod_divipola, celda_geo}`.
  - `paqueteMunicipio(cod)` y `borrarMisDatos()`.
- [ ] Esquema Dexie (IndexedDB):
  - `paquetes`: `cod`, `version`, `json`, `actualizado_en`.
  - `evaluaciones`, `tests` y `reportes`: `id` UUID, `creado_en`, `estado_sync` (`local`, `pendiente` o `enviado`).

### Bloque 2 · 18:30–22:00 · PWA y datos locales

- [ ] `vite-plugin-pwa` sobre el esqueleto de Juan José:
  - Manifest (nombre, íconos, `display: standalone`).
  - Service worker con precache de la app, los JSON de reglas y precauciones, `municipios_coords.json`, los ONNX y **el WASM de onnxruntime-web**.
- [ ] `guardarRegistro`:
  - UUID aleatorio por registro (`crypto.randomUUID()`).
  - `estado_sync = 'pendiente'` si hay consentimiento, `'local'` si no. Lo `local` nunca se envía.
- [ ] Ubicación:
  - GPS (funciona sin datos móviles) → municipio más cercano con `municipios_coords.json`.
  - **Redondear a la celda de 1 km** (lat y lon con 2 decimales) antes de guardar.
- [ ] Distancia a los centros con haversine, sin internet.

### Bloque 3 · 22:00–01:00 · Sincronización y despliegue

- [ ] Servicio de sync:
  - Se dispara al abrir la app, con el evento `online` y con el botón "Enviar ahora".
  - Lotes de hasta 50 a `POST /v1/sync`; marca `'enviado'` lo aceptado.
  - Reintento con espera creciente (1, 2, 4… hasta 60 s).
  - **No usar Background Sync** (no existe en Safari de iPhone).
- [ ] Descarga del paquete del municipio y del manifiesto de modelos al abrir con internet, si tiene más de 24 h. Aviso en pantalla si el paquete tiene más de 14 días.
- [ ] `borrarMisDatos()`: vacía IndexedDB y la caché de datos del usuario.
- [ ] **Desplegar en Render** como Static Site, con la regla de reescritura de rutas a `index.html`. HTTPS es obligatorio para el service worker y el GPS.

### Bloque 4 · 01:00–03:00 · Prueba real

- [ ] **Modo avión de verdad** en un Android y, si se puede, en un iPhone, no solo en el simulador:
  1. Abrir con internet una vez.
  2. Activar el modo avión.
  3. Recorrido completo, incluidos los modelos.
  4. Ver "3 pendientes".
  5. Quitar el modo avión y ver "0 pendientes".
  6. Comprobar con José David que llegaron una sola vez.
- [ ] Verificar que los ONNX y el WASM cargan sin red. Si no, revisar el precache y los tipos MIME en Render.

### Bloque 5 · 07:00–09:30

- [ ] Apoyar la prueba de punta a punta y corregir lo de offline.
- [ ] Dejar la app instalada en el celular que se usará para la demo, con el municipio de la demo ya descargado.

**Listo cuando:**
- La app desplegada se instala desde el enlace.
- Pasa la prueba de modo avión en un celular real.
- La sincronización no duplica registros.

---

## Reglas de coordinación

- **Grupo del equipo:** avisar cada merge a `develop` ("merge: pantallas de síntomas") y cada cambio de contrato.
- **Bloqueos:** si alguien lleva más de 20 minutos bloqueado, lo dice en el grupo. Antes de las 18:00 se puede preguntar a los mentores de Loka.
- **Pull requests:** pequeños y frecuentes, hacia `develop`. Revisa otra persona del mismo equipo (web, móvil) o cualquiera disponible.
- **Datos simulados:** siempre rotulados como simulados en el panel y en la demo.
- **Nada de secretos en el repo:** las claves van en las variables de entorno de Render y en `.env` local.
