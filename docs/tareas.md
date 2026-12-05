# Tareas detalladas por integrante

Plan de trabajo del hackathon (entrega: sábado 5 de diciembre de 2026, 10:00). Las tareas de cada persona van en el orden en que hay que hacerlas, con de quién dependen, a quién le entregan y cuándo se consideran listas. El porqué de cada decisión está en el documento de solución (`docs/Proyecto Dengue · Documento de solución y plan de trabajo.md`) y en `AGENTS.md`.

**Antes de la primera tarea, todos:**

```bash
git clone https://github.com/luiscadn/BugBreakers.git && cd BugBreakers
git checkout develop
pip install -r scripts/requirements.txt
python scripts/download_data.py --max-municipios 20   # prueba rápida; la descarga completa la corre José David
git checkout -b feature/<area>-<descripcion>          # tu primera rama, ver tu sección
```

## Cómo marcar el avance y documentar

Este archivo es el tablero de avance del equipo. Cada quien mantiene al día **solo su propia sección**.

**Marcar:**
1. **Cuando terminas una tarea**, cambia su casilla de `- [ ]` a `- [x]` en este archivo, **en el mismo commit o PR que trae el trabajo**. Así, al hacer merge a `develop`, el tablero muestra lo que de verdad está integrado.
2. **Solo se marca lo que cumple su criterio:** funciona, tiene su prueba si aplica, está documentado y está en `develop` (o en un PR hacia `develop`). Lo que funciona en tu máquina pero no se ha subido no se marca.
3. **Al marcar, di dónde quedó documentado**, al final de la línea: `- [x] Endpoint /v1/sync → backend/README.md, contrato 4`.
4. **Tarea a medias o bloqueada:** se deja `- [ ]` y se agrega al final `(en curso)` o `(bloqueada: motivo)`. Por ejemplo: `- [ ] Endpoint /v1/sync (bloqueada: falta contrato 4)`.
5. **Hitos:** quien entrega un hito de "Orden de hitos" pone `✅` al inicio de su línea cuando lo cumple.
6. **Tarea nueva que no estaba:** se agrega en el bloque que corresponde de tu sección, con `- [ ]`.
7. **Librería nueva = dependencia en el mismo commit:** `backend/requirements.txt` (con versión fija), `scripts/requirements.txt` o el `package.json` de la app o del panel (con `npm install`, subiendo `package-lock.json`). Una tarea no se marca si la parte no instala en un entorno limpio. Detalle en `AGENTS.md`, regla 12.

**Documentar (cada tarea deja rastro escrito):**
- **Qué se hizo y cómo se usa:** en el README de tu carpeta (`backend/README.md`, `data_pipeline/README.md`, `ml/README.md`, `frontend/app/README.md`, `frontend/panel/README.md`). Debe decir cómo se corre, cómo se prueba y qué falta.
- **Formatos que usan otros:** en `docs/contratos.md`. Si cambias un contrato, lo actualizas ahí y avisas en el grupo a quienes lo usan.
- **Decisiones y problemas:** en el mismo README, en una sección "Decisiones" con qué se decidió y por qué. Los problemas de datos van en `data_pipeline/reporte_calidad.md`, con cuántas filas afectan.
- **Cifras de modelos:** solo las que salen de los notebooks y de `ml/export/*.json`. Nunca a mano.
- **En el PR:** qué cambia, cómo probarlo y qué queda pendiente.
- **Atajos conocidos:** en el código, con un comentario `shortcut: <límite>, <cuándo mejorarlo>`.
- **Agentes de IA:** marcan la casilla y documentan en el mismo cambio, y no tocan las secciones de otras personas.

Para ver el avance de alguien: abrir este archivo en GitHub, en la rama `develop`.

## Orden de hitos

En este orden. Cada hito desbloquea a los siguientes; quien lo cumple pone `✅` al inicio de su línea.

1. Arranque: cada quien en su rama, leyendo su sección (Todos).
2. Borradores de los 7 contratos en `docs/contratos.md` (Dueños de cada contrato).
3. Validar con los mentores de Loka: fuentes, definición de brote y pregunta del Modelo B (Carol, José David).
4. ✅ Decisión del Modelo B: camino 2, prioridad de consulta (Todos, propone Carol). Falta cerrar los contratos.
5. API mínima desplegada (`/v1/salud` + Swagger) (José David).
6. Esqueleto de la app y del panel en `develop` (Juan José, María Juliana).
7. `municipio_semana.csv` entregado a Carol; Modelo B versión 0 (ONNX) (José David, Carol).
8. Primer recorrido de la app con datos y modelos falsos (Equipo móvil).
9. Modelo A exportado; endpoints del panel funcionando (Carol, María Juliana).
10. Integración: app ↔ API ↔ panel con modelos reales; app y panel desplegados (Todos).
11. Descanso por turnos, con al menos una persona de web y una de móvil atentas al grupo (Todos).
12. Prueba de punta a punta en modo avión con una persona externa (María Juliana + todos).
13. Ensayo cronometrado de la presentación (Todos).
14. Último merge `develop` → `main`; README final; video de respaldo listo (María Juliana, José David).
15. Entrega y presentaciones (Todos).

**Si algo se atrasa, se corta en este orden** (lo primero se protege, lo último se sacrifica):
1. Recorrido ciudadano completo offline.
2. Panel con mapa.
3. Extras: mapa en la app, exportar CSV, comunas, grilla de 1 km.

## Quién le entrega qué a quién

| Entregable | De | Para | Dónde |
| --- | --- | --- | --- |
| Variables de los modelos (contrato 1) | Carol | José David, Isabella | `docs/contratos.md` |
| Firmas de funciones de la app (contrato 6) | Isabella y Luis | Juan José | `docs/contratos.md` |
| Esqueleto `frontend/app/` | Juan José | Isabella, Luis | `develop` |
| URL de la API y Swagger | José David | Todos | Grupo + `docs/contratos.md` |
| `municipio_semana.csv` | José David | Carol | Carpeta compartida (Drive) + reproducible con `python -m data_pipeline.run` |
| ONNX Modelo B v0 + JSON + `casos_prueba_sintomas.json` | Carol | Isabella, José David | `ml/export/` en `develop` |
| GeoJSON simplificados y `municipios_coords.json` | José David | María Juliana, Juan José, Luis | `frontend/panel/public/geo/` y `frontend/app/public/` |
| Catálogo de reglas OPS y precauciones (JSON) | Isabella | José David | `frontend/app/src/logic/data/` |
| ONNX Modelo A + JSON + casos de prueba + `backtest_2023_2024.csv` | Carol | Isabella, José David, María Juliana | `ml/export/` |
| Login JWT y tablas base | José David | María Juliana | `backend/` en `develop` |
| Gráficas y tabla de métricas | Carol | María Juliana | `ml/figuras/` |

**Regla de oro:** nadie espera. Mientras no llega lo real, cada quien trabaja con un falso que tenga la misma forma: ONNX falso, API simulada, funciones simuladas o datos ficticios rotulados.

**Excepción a "no subir datos":** sí se versionan los **archivos derivados pequeños** que la app o el panel necesitan en producción: GeoJSON simplificados, coordenadas de municipios, catálogos JSON, ONNX menores de 5 MB y los JSON de métricas. Los datos crudos (`data/`) nunca.

---

## Carol Mosquera · Machine learning

**Objetivo:** dos modelos entrenados, comparados con alternativas más simples y exportados a ONNX, con las cifras que necesita la presentación (C1 y C3, 45 % de la nota).

**Ramas:** `feature/ml-modelo-sintomas`, luego `feature/ml-modelo-riesgo`.
**Carpeta:** `ml/` → `01_modelo_sintomas.ipynb`, `02_modelo_riesgo.ipynb`, `export/`, `figuras/`.
**Documentas en:** `ml/README.md` (cómo correr cada notebook, partición, alternativas, métricas y dónde falla cada una) y contrato 1.

### 1. Datos y decisión del Modelo B

- [x] Abrir Colab y cargar los datos de síntomas. Opción rápida: `!git clone` del repo + `!python scripts/download_data.py --only casos_bucaramanga,casos_tulua,casos_casanare`. → `ml/notebooks/modelos_dengue_colab.ipynb`, `ml/README.md`
- [x] Explorar `clasfinal`: → `ml/README.md`, `ml/notebooks/modelos_dengue_colab.ipynb` (B1 y B2)
  - Unificar Bucaramanga: `1` y `DENGUE-89SIN-89SIGNOS-89DE-89ALARMA` → 1 (sin signos); `2` y `DENGUE-89CON-89SIGNOS...` → 2 (con signos); `3` y `DENGUE-89GRAVE` → 3 (grave). Descartar `0` y `-89`.
  - En Tuluá, `1.0` = `1` y `2.0` = `2`.
  - Contar clases por ciudad y por año.
- [x] **Proponer al equipo** el camino del Modelo B, con los conteos en la mano: → `AGENTS.md` sección 3
  - **Camino 1:** "¿me hago la prueba?", con negativos de Bangladesh o Ecuador. Requiere descargar y armonizar esas bases.
  - **Camino 2:** "¿riesgo de complicarse?" (con signos de alarma o grave, frente a sin signos), solo con datos de Colombia: entrenar con Bucaramanga y validar con Tuluá.
- [x] **Borrador del contrato 1:** variables de cada modelo con nombre, tipo, unidad, rango y orden. Si la decisión cambia algo, se actualiza y se avisa a Isabella y José David. → `docs/contratos.md`, contrato 1
- [ ] Llevar a los mentores de Loka la definición de brote y la pregunta del Modelo B.

### 2. Modelo B versión 0

- [x] Mapear las columnas SIVIGILA al esquema común: → `ml/README.md`, `ml/notebooks/modelos_dengue_colab.ipynb` (B1)

| SIVIGILA | Variable del modelo |
| --- | --- |
| `fiebre`, `cefalea`, `dolrretroo`, `malgias`, `artralgia`, `erupcionr`, `diarrea` | mismo nombre |
| `fec_not` − `ini_sin_` (días) | `dias_enfermedad` (0 a 30) |
| `edad_` (con su unidad) | `edad` en años (6 meses = 0.5) |
| `sexo_` | `sexo_f` (1 mujer, 0 hombre) |

  **Decidido (4-dic): camino 2.** 10 variables en ese orden (contrato 1). Vómito, dolor abdominal y sangrado no entran: son signos de alarma.

  Los valores van `1` = sí y `2` = no, que se convierte a 0. Hay que revisar los valores raros, como `fiebre` = 3.
- [x] **Ojo con la fuga de información:** la etiqueta "con signos de alarma" se define por los signos de alarma. Por eso `dolor_abdo`, `vomito` persistente, `somnolenci`, `hipotensio`, `hepatomeg`, `hem_mucosa`, `caida_plaq`, `aum_hemato`, `acum_liqui`, `pac_hos_` y `conducta` **no pueden ser variables**. Solo se usan síntomas tempranos y edad. → `ml/README.md`
- [x] Partición: → `ml/README.md` (la red elegida usa además el 15 % más antiguo de Tuluá)
  - Entrenar con Bucaramanga y validar y probar con Tuluá (validación externa). Si hay tiempo, también partición temporal por `fec_not`.
- [ ] Entrenar las 4 alternativas con la misma partición: (en curso: en la alternativa 1 se usó la regla de grupos de riesgo de la OPS; la definición de caso se aplica en las reglas de la app, no como modelo. Ver `ml/README.md`)
  1. Definición de caso OPS (regla: fiebre + 2 síntomas típicos).
  2. Regresión logística calibrada.
  3. Random Forest.
  4. SVM RBF calibrada.
- [x] Métricas: → `ml/README.md`, `ml/export/modelo_sintomas.json`
  - Sensibilidad para los casos que se complican (la prioritaria), especificidad, ROC-AUC y Brier.
  - `umbrales.prioridad_hoy` elegido en validación. El JSON lleva `variables`, `entrada_onnx` y `umbrales`.
- [x] **Exportar la versión 0** a `ml/export/`: → `ml/export/`, contrato 1 (exportado desde PyTorch por ser una red)
  - `modelo_sintomas.onnx` (skl2onnx, `zipmap=False`).
  - `modelo_sintomas.json` (formato del documento de solución).
  - `casos_prueba_sintomas.json` (20 entradas con la probabilidad esperada).
  - Verificar con `onnxruntime` en Colab que el ONNX da lo mismo que scikit-learn (diferencia < 0,0001).
- [x] PR a `develop` y avisar a Isabella y José David. → PR #3, contrato 1

### 3. Modelo A (riesgo de brote)

- [ ] Recibir `municipio_semana.csv` de José David. Mientras llega, prototipar con `sivigila_2022_2024.csv` y `opendengue_colombia.csv`. (en curso: la serie se construyó en el cuaderno desde OpenDengue y SIVIGILA; no se usó ese archivo)
- [x] Construir la etiqueta: `brote = 1` si en alguna semana t+2 a t+4 los casos superan el percentil 75 del canal endémico de esa semana (5 años previos) **y** hay al menos 3 casos. Etiquetas desde 2012. → `ml/README.md`, cuaderno (A5)
- [ ] Variables del documento de solución: (en curso: el modelo usa otras 12 variables, con anomalías en vez de percentiles; ver contrato 1)
  - `altitud_m`, `pct_urbano`, `temp_normal`, `incid_hist_semana`, `anios_con_brote_5`.
  - `sem_sin` y `sem_cos`.
  - `lluvia_2s`, `lluvia_4s`, `temp_2s`, `humedad_2s`, como percentil del municipio.
  - `oni`.
  - Ninguna puede ver datos posteriores a t.
- [ ] Partición temporal: entrenar 2012–2021, umbral e hiperparámetros con 2022, test 2023–2024 **una sola vez**. (en curso: la partición se cumple, pero la prueba se miró más de una vez; ver `ml/README.md`, "Decisiones")
- [x] Las 5 alternativas: → `ml/README.md`
  1. Canal endémico (referencia de C1).
  2. Persistencia estacional.
  3. Regresión logística balanceada.
  4. Random Forest (`max_depth` ≤ 12, ≤ 200 árboles, ONNX < 5 MB).
  5. SVM RBF calibrada.
- [x] Métricas: → `ml/README.md`, `ml/anticipacion.py`
  - Recall, precisión, F1, PR-AUC, Brier y curva de calibración.
  - **Semanas de anticipación frente al canal endémico** y falsas alarmas por municipio y año.
  - Desglose por tamaño de municipio.
  - Con y sin 2020.
- [x] Experimentos para C3: → `ml/README.md` "Experimentos", `ml/export/experimentos_a.csv`
  - Quitar el clima y medir cuánto aporta.
  - Versión con casos recientes, para mostrar cuánto aportaría si una secretaría conectara su flujo semanal.
  - IRCA como variable extra.
- [x] **Exportar** a `ml/export/`: → `ml/export/`, `ml/README.md`, contrato 1
  - `modelo_riesgo.onnx`, `modelo_riesgo.json` (con umbrales bajo / medio / alto e importancias por permutación) y `casos_prueba_riesgo.json`.
  - **`backtest_2023_2024.csv`** (municipio, año, semana, probabilidad, nivel, casos reales), para que María Juliana pinte la serie y el mapa con predicciones reales.

### 4. Cifras para la presentación

- [x] Tabla de métricas por alternativa, para A y B. → `ml/README.md`, `ml/export/metricas_modelos.csv`
- [ ] Gráfica de semanas de anticipación frente al canal endémico, con un ejemplo de municipio real. (en curso: hay histograma en la figura A9 y tabla en `ml/README.md`; falta el ejemplo de un municipio)
- [x] Curva de calibración del Modelo A. → `ml/figuras/A9_anticipacion_calibracion_importancia.png`
- [ ] Tabla de "dónde falla cada alternativa": municipios pequeños, brotes no climáticos, síntomas parecidos a otras virosis. (en curso: texto y tabla por tamaño en `ml/README.md`; no se midieron brotes no climáticos ni otras virosis)
- [x] La frase de C1 con números reales: "detecta X % de los brotes con Y semanas de anticipación frente al canal endémico, con Z falsas alarmas por municipio al año". → `ml/README.md` "Anticipación y falsas alarmas" (con el modelo conectado)
- [ ] Guardar las figuras en `ml/figuras/` y pasarlas a María Juliana.

### 5. Cierre: prueba final y presentación

- [x] Correr los notebooks de principio a fin (semilla fija, `pip freeze` guardado). → `ml/notebooks/experimentos_modelo_a.ipynb`, `pip_freeze_colab.txt`; diferencias en `ml/README.md` "Reproducibilidad"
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
**Documentas en:** `data_pipeline/README.md`, `data_pipeline/reporte_calidad.md`, `backend/README.md` y contratos 2, 3, 4 y 7.

### 1. Arranque

- [x] Correr la descarga completa: `python scripts/download_data.py`, unos 15–20 min, en segundo plano.
- [x] Población municipal: en lugar del Excel manual, Censo 2018 sumado por código desde la grilla del DANE (`download_data.py --only poblacion_grilla`); da `poblacion`, `pct_urbano` e incidencia en la serie y los paquetes, y exposición por comuna en `comunas.geojson`. → `data_pipeline/README.md`, contratos 2 y 7
- [x] Borradores de los **contratos 2** (paquete del municipio), **4** (lote de sync, con Luis) y **7** (GeoJSON). Endpoints públicos (parte del contrato 3). → `docs/contratos.md`
- [x] Esqueleto de `backend/`:
  - `app/main.py` con `/v1/salud`, `app/db.py`, `app/models.py` y `requirements.txt` con versiones fijas. → `backend/README.md`
- [ ] Crear la base PostgreSQL en Supabase o Neon y el Web Service en Render. (Supabase hecho y cargado; Web Service creado por Luis en https://alerta-dengue-api.onrender.com, base y login verificados; falta que despliegue `develop` y `CORS_ORIGINS` con las URLs de la app y el panel. → `backend/README.md`) Variables de entorno: `DATABASE_URL`, `JWT_SECRET` y `CORS_ORIGINS`.
- [x] Esqueleto de `data_pipeline/` con `run.py` (`python -m data_pipeline.run`). → `data_pipeline/README.md`

### 2. Serie municipio × semana para Carol

- [x] Serie de dengue:
  - **SIVIGILA 2022–2024:** `cod_mun_o.str.zfill(5)` y quitar los `01xxx` (exterior).
  - **OpenDengue 2007–2021** (`S_res='Admin2'`, `T_res='Week'`): normalizar nombres (mayúsculas, sin tildes) y cruzar departamento + municipio contra DIVIPOLA. Guardar la lista de los que no cruzan.
  - Alinear las semanas de OpenDengue (empiezan en domingo) con la semana epidemiológica. Usar `epiweeks` de forma consistente.
  - **Rellenar con 0** las semanas sin casos de cada municipio.
  - 2022: usar SIVIGILA y comparar contra OpenDengue (chequeo de calidad).
- [x] Clima: `clima_nasa_power.csv` → semana epidemiológica (suma de lluvia, media de temperatura y humedad) y percentiles por municipio y mes.
- [ ] Unir por DIVIPOLA: altitud (Open-Meteo Elevation), población y `pct_urbano` (DANE), ONI e IRCA. (Hecho menos población y `pct_urbano`: falta el Excel del DANE.)
- [x] **Entregar `municipio_semana.csv`** a Carol por la carpeta compartida. Que también se pueda regenerar con `python -m data_pipeline.run`. → `data_pipeline/README.md`
- [x] Ir anotando cada problema en `data_pipeline/reporte_calidad.md` (lo genera `python -m data_pipeline.run --solo serie`).

### 3. API y archivos para el frontend

- [ ] API mínima desplegada (`/v1/salud` + Swagger en `/docs`). Pasar la URL al grupo.
- [x] Tablas con SQLAlchemy:
  - `Municipio`, `PaqueteMunicipio`, `PrediccionRiesgo`, `EvaluacionLugar`, `TestSintomas`, `ReporteComunitario`, `CentroSalud`, `Precaucion`, `UsuarioEntidad` y `Auditoria`.
  - Script de carga desde el pipeline.
- [x] **Login** `/v1/auth/login` con JWT y roles (`entidad`, `admin`), para que María Juliana construya encima.
- [x] Endpoints públicos:
  - `/v1/municipios`, `/v1/municipios/{cod}/paquete`, `/v1/modelos/manifiesto` y `/v1/centros?lat=&lon=&radio_km=`.
  - `/v1/clima/{cod}/reciente`: Open-Meteo, con caché de 24 h, convertido a percentil del municipio.
- [x] `/v1/sync`:
  - `INSERT … ON CONFLICT (id) DO NOTHING` y respuesta con los ids aceptados.
  - Pydantic rechaza campos de más (nombre, documento, teléfono).
  - slowapi con 30 envíos por minuto por IP.
- [x] `/v1/riesgo/evaluar` y `/v1/sintomas/evaluar` con `onnxruntime`. Modelo falso (0,5) hasta que lleguen los reales.
- [x] **Archivos estáticos para el frontend** (sí se versionan). Se generan con `python -m data_pipeline.run --solo geo`:
  - `departamentos.geojson`, `municipios.geojson` y `comunas.geojson` con solo código y nombre, en `frontend/panel/public/geo/`, y una copia de departamentos y municipios en `frontend/app/public/geo/`.
  - `municipios_coords.json` (código, nombre, lat, lon) en `frontend/app/public/`, para el GPS sin internet de Luis.
- [x] Generar los `paquete_{cod}.json` (variables fijas, percentiles, centros) y cargarlos en la base.
- [x] Centros de salud de los municipios de la demo (Cali, Tuluá, Bucaramanga y los que elija el equipo), del REPS. Las coordenadas se toman de OpenStreetMap o se geocodifican. → contrato 2, `data_pipeline/README.md`

### 4. Modelos reales y pruebas

- [ ] Cargar los ONNX reales de Carol. Prueba de paridad con `casos_prueba_*.json`.
- [x] `/v1/admin/predicciones/recalcular`: predicción semanal de todos los municipios, guardada en `PrediccionRiesgo`. Es lo que pinta el mapa. → contrato 3, `backend/README.md`
- [ ] pytest: (hecho todo menos la paridad de los modelos, que espera los ONNX de Carol)
  - Sync sin duplicados (enviar el mismo lote dos veces).
  - Rechazo de campos personales.
  - Paridad de los modelos.
  - `/v1/salud`.
- [x] Cerrar `reporte_calidad.md`. Por cada problema: cuántas filas afecta y qué se decidió. Totales anuales frente al INS (2022–2024 ya cuadran). → `data_pipeline/reporte_calidad.md` (sección "Validaciones", la genera `--solo calidad`)
- [x] GitHub Actions que corra pytest en cada PR. → `backend/README.md`

### 5. Cierre: prueba final y presentación

- [ ] Despertar la API (`/v1/salud`) antes de la prueba de punta a punta y 5 minutos antes de presentar.
- [x] Sección de datos del README: cómo reproducir desde cero, fuentes y problemas. Ya no hay paso manual del DANE (población desde la grilla). → `README.md`, sección "Datos"
- [x] Diapositiva de ingeniería de datos (C2): fuentes, pipeline y problemas encontrados con cantidades. → `docs/presentacion_datos.md` (texto, guion de 50 s y preguntas probables)
- [ ] Hacer el merge `develop` → `main`, junto con María Juliana.

### 6. Correcciones del panel (5-dic, repartidas con María Juliana)

Reparto por archivos para no pisarse: José toca el mapa (`src/features/ranking-mapa/`) y `backend/`; María Juliana, la barra, el perfil y la pantalla de reportes.

- [x] **Mapa según el rol.** Hoy una entidad ve el detalle de todo el país. Debe ver a detalle solo sus municipios (`sesion.municipios`); el administrador sigue viendo todo. → `frontend/panel/README.md` ("Según el rol"), contrato 3.0
  - El ámbito por defecto es "Mis municipios" y el selector de departamento solo muestra los departamentos de sus municipios.
  - Los demás municipios se pintan en gris claro, sin clic, ficha ni tooltip de detalle, y no entran en el ranking, los indicadores ni el CSV.
  - El recorrido guiado sí muestra los datos generales del país (pasos 1 y 2). Los pasos 3 y 4 bajan a los municipios del usuario en lugar de Valle y Tuluá fijos.
  - API: `/v1/mapa/nacional` sigue pública, porque los casos son datos abiertos. Con token de entidad, `comunidad.senales_7d` va en `null` fuera de sus municipios, porque las señales de la app sí son del territorio de cada entidad. Prueba en `backend/tests/test_panel.py` y nota en el contrato 3.0.
  - Lógica de qué es "propio" en `logica.ts`, con prueba en Vitest.
- [x] **Textos del mapa legibles** (tema claro de María Juliana): → hecho por María Juliana en `e0a1a50` (`capasDeck.ts`, `index.css`)
  - Rótulos de deck.gl (`capasDeck.ts`): texto oscuro con contorno blanco (hoy el contorno es casi negro), tamaño mínimo de 12 px y menos rótulos superpuestos (`CollisionFilterExtension` o solo los 10 primeros del ranking).
  - Tooltip, leyenda y sello con contraste AA (4,5:1) y tamaño mínimo de 12 px.
  - Revisarlo con capturas en el país, en un departamento y en una ciudad con comunas.

**Listo cuando:**
- Otra persona clona el repo, corre los dos comandos y obtiene los mismos datos.
- La API desplegada responde a todos los endpoints públicos.
- pytest pasa en CI.

---

## María Juliana Marín · Panel de entidades, mapa de riesgo y presentación

**Objetivo:** el panel del sistema de triage con el mapa de Colombia, y que el producto se vea funcionando y bien contado ante el jurado (C4, 20 %; parte de C5).

**Ramas:** `feature/panel-mapa`, `feature/api-panel`, `feature/panel-reportes`.
**Carpetas:** `frontend/panel/`, endpoints del panel en `backend/`, `README.md`.
**Documentas en:** `frontend/panel/README.md`, contrato 3 (endpoints del panel y del mapa) y `README.md` de la raíz.

### 1. Esqueleto y primer mapa

- [x] Crear `frontend/panel/` con Vite + React + TypeScript, react-router, TanStack Query, react-leaflet y Recharts. → `frontend/panel/README.md`
- [x] **Primer mapa (gana tiempo y motiva al equipo):** → `frontend/panel/README.md`
  - Mientras José David publica los GeoJSON, usar `data/raw/geo/geo_departamentos.geojson` y `geo_municipios.geojson`.
  - Pintar un coroplético con los casos de 2024 de `data/raw/sivigila_2022_2024.csv`, convertido a un JSON pequeño con un script local.
- [x] Borrador de los endpoints del panel y del mapa (parte del contrato 3). → contrato 3, "Panel y mapa"

### 2. Mapa por niveles

- [x] Mapa coroplético con 3 niveles (bajo, medio, alto) más gris para "sin datos" o "pocos datos". → `frontend/panel/README.md`
- [x] Drill-down: país (departamentos) → clic → municipios del departamento → clic en una ciudad con comunas → comunas. → `frontend/panel/README.md`
- [x] Ficha al hacer clic: nombre, nivel escrito, probabilidad, casos recientes y **fecha del dato**. → `frontend/panel/README.md`
- [x] Leyenda con texto, no solo color. Por debajo del municipio dice "vulnerabilidad" o "población expuesta", no "riesgo predicho". → `frontend/panel/README.md`
- [x] Datos de demostración (reportes y tests ficticios) rotulados como **simulados**. → `backend/README.md` (`app/features/panel/demo.py`)

### 3. Endpoints del panel

Van en `backend/`, sobre las tablas y el login de José David.

- [ ] `GET /v1/mapa/riesgo?nivel=departamento|municipio|comuna&semana=`: valores por código para pintar sobre el GeoJSON. (en curso: departamento y municipio listos; comuna responde 501)
- [x] `GET /v1/panel/ranking?depto=&semana=`: prioridad = riesgo del Modelo A + cuestionarios con recomendación de prueba + reportes de los últimos 7 días. → `backend/README.md`, contrato 3
- [x] `GET /v1/panel/zonas/{cod}/serie`: casos históricos, predicción (`backtest_2023_2024.csv` de Carol, luego `PrediccionRiesgo`) y señales de la app por semana. → `backend/README.md`, contrato 3
- [x] `GET /v1/panel/estadisticas`, con la vista `estadistica_zona_semana`. **Grupos de menos de 5 → "pocos datos".** → `backend/README.md`, contrato 3
- [x] `GET /v1/panel/reportes` y `PATCH /v1/panel/reportes/{id}`: estados recibido → verificado → atendido, o descartado, con motivo obligatorio y registro en `Auditoria`. → `backend/README.md`, contrato 3
- [x] `GET /v1/panel/exportar.csv` y `exportar.xlsx`. → `backend/README.md`, contrato 3
- [x] pytest: un usuario `entidad` solo ve sus municipios, y los grupos de menos de 5 salen ocultos. → `backend/tests/test_panel.py`

### 4. Pantallas y despliegue

- [x] Pantallas: login, mapa + ranking (P1), estadísticas por semana (P2), gestión de reportes (P3), serie del municipio con Recharts (P4) y exportar (P5). → `frontend/panel/README.md`
- [x] Mapa de reportes en P3: zonas de ~1 km por estado, clic para filtrar la lista. → `frontend/panel/README.md`, sección "Mapa de reportes"
- [x] Conectar con la API real y con las predicciones de Carol. → `frontend/panel/README.md`, `backend/README.md` (backtest)
- [x] Desplegar en Render como Static Site, con la regla de reescritura a `index.html`. Crear un usuario de demostración para el jurado. → `README.md`, sección «Pruébalo»: https://alerta-dengue-panel.onrender.com

### 5. Prueba, README y presentación

- [ ] **Prueba de punta a punta** con una persona que no participó:
  1. Modo avión.
  2. Cuestionario de lugar, cuestionario de síntomas y un reporte.
  3. Ver "3 pendientes".
  4. Quitar el modo avión y ver "0 pendientes".
  5. Ver los 3 registros en el panel, una sola vez.
  - Anotar fallas y repartirlas en el grupo.
- [x] **README final:** qué hace, para quién, arquitectura, enlaces desplegados (app, panel, API), usuario de demostración, cómo correr cada parte, cómo reproducir datos y modelos, resultados y limitaciones. → `README.md` (la clave del usuario de demostración no se publica; se entrega al jurado)
- [ ] **Presentación de 6 minutos** (en curso: diapositivas y guion en `docs/presentacion/`, ver `docs/presentacion.md`; falta ensayar. Estructura sugerida al inicio):

| Tiempo | Contenido | Quién aporta |
| --- | --- | --- |
| 0:00–0:45 | Problema: 97.894 casos en 2026, 38 % con signos de alarma; los datos llegan tarde | María Juliana |
| 0:45–2:30 | Demo de una historia: lugar → riesgo → precauciones → síntomas → recomendación → reporte en modo avión → panel con mapa | Equipo móvil + María Juliana |
| 2:30–3:30 | Datos: fuentes, pipeline reproducible y problemas resueltos | José David |
| 3:30–4:45 | Modelos: comparación con el canal endémico, cifras de C1 y dónde falla cada alternativa | Carol |
| 4:45–5:30 | Dónde puede fallar la solución y qué hacemos | Todos |
| 5:30–6:00 | Cierre: a quién ayuda y cómo crece | María Juliana |

- [x] Video de respaldo de la demo, por si falla el wifi. (hecho en tres videos en `docs/presentacion/`: app, ciclo completo app-panel y panel; los dos últimos grabados en local, ver `docs/presentacion.md`)
- [ ] Ensayo cronometrado con alguien externo.
- [ ] Repartir las preguntas probables del jurado (tabla del documento de solución) entre los responsables de cada parte. (en curso: guion y preguntas con cifras en `docs/presentacion.md`; falta asignar nombres y ensayar)
- [x] Cierre del ciclo app ↔ panel: estado de mis reportes en "Mis datos" (`POST /v1/reportes/estado`), paquete sin predicción vacía, Zancu sin tapar "Empezar" y casilla de consentimiento. → `docs/contratos.md` (4.1), `backend/README.md`, `frontend/app/README.md`
- [x] Figura del conectado en Cali, Tuluá y Bucaramanga y QR para la demo en vivo. → `ml/README.md`, `docs/presentacion.md`, `docs/presentacion/`
- [x] Modelo de intención para el chat de Zancu (clasificador en el teléfono, comparado con las palabras clave). → `frontend/app/README.md`, sección "Modelo de intención de Zancu"; `ml/README.md`

### 6. Correcciones del panel (5-dic, repartidas con José David)

Reparto por archivos para no pisarse: María Juliana toca la barra, el perfil y la pantalla de reportes; José, el mapa y `backend/`.

- [x] **Perfil con menú desplegable** en `src/shared/ui/BarraNavegacion.tsx`: el botón "Salir" pasa a un menú que se abre desde el correo o un ícono de usuario. → `frontend/panel/README.md` (`src/shared/ui/MenuPerfil.tsx`, prueba en `src/tests/perfil.test.ts`; sin la ruta opcional `/perfil`)
  - Contenido: correo, rol ("Entidad" o "Administración"), municipios asignados con su nombre y departamento (`useMisMunicipios` en `src/shared/municipios.ts`; el administrador ve "Todos los municipios") y hasta cuándo dura la sesión (`sesion.expira_en`). Abajo, el botón "Salir".
  - No hace falta API nueva: todo está en la sesión y en `/v1/municipios`.
  - Accesible: `aria-expanded`, se cierra con Esc y con clic afuera, y se puede usar con teclado.
  - Opcional: una ruta `/perfil` con lo mismo en una tarjeta.
- [x] **Filtros de reportes** en `src/features/gestion-reportes/ReportesPage.tsx`: → `frontend/panel/README.md` (`zona.ts`, prueba en `src/tests/zona.test.ts`)
  - Estado (queda "Recibido" por defecto), tipo (ya están), **municipio** y **zona**.
  - Municipio: selector con los municipios asignados (`useMisMunicipios`); se manda como `cod` a `GET /v1/panel/reportes`, que ya lo acepta y responde `403` si no es del usuario.
  - Zona: con un municipio elegido, selector con sus comunas (`public/geo/comunas.geojson`, contrato 7). La API no sabe en qué comuna cae cada reporte, así que se filtra en el navegador: el centro de `celda_geo` dentro del polígono de la comuna, sobre los reportes que ya trae el mapa (hasta 200). Dejarlo marcado como `shortcut:` en el código. El clic en una celda del mapa sigue filtrando por esa celda.
  - Los filtros también aplican al mapa de reportes (ya comparte estado y tipo) y se ven como "filtros activos" con opción de quitarlos.
  - Prueba en Vitest de la función que decide si una celda cae en una comuna.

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
**Documentas en:** `frontend/app/README.md` (pantallas, recorrido y cómo correr la app).

### 1. Esqueleto de la app (bloquea a Isabella y Luis)

- [x] Crear `frontend/app/` con Vite + React + TypeScript + Tailwind y react-router. → frontend/app/README.md
- [x] Carpetas acordadas: → frontend/app/README.md
  - `src/pages/` y `src/components/`: Juan José.
  - `src/logic/`: Isabella.
  - `src/offline/`: Luis.
  - `src/api/`: cliente HTTP compartido.
- [x] Layout móvil: barra superior con municipio y "pendientes por enviar", navegación inferior y tipografía grande y legible. → frontend/app/README.md
- [x] Acordar con Isabella y Luis las firmas (contrato 6) y crear **funciones simuladas** con esas firmas en `src/logic/mock.ts` y `src/offline/mock.ts`. → frontend/app/README.md
- [ ] **Merge del esqueleto a `develop`** y avisar. (en curso: PR abierto)

### 2. Recorrido de riesgo

- [x] **Inicio:** elegir municipio (buscador sobre `municipios_coords.json`) o "usar mi ubicación". → frontend/app/README.md
- [x] **Cuestionario del lugar**, de 8 a 10 preguntas: → frontend/app/README.md
  - Zona urbana o rural.
  - Entorno: agua almacenada, cortes de agua, llantas, basura, recipientes, vegetación.
  - Lluvia de las últimas 2 semanas (nada, poca, normal, mucha).
  - Calor percibido (menos, igual o más que lo normal).
  - "¿Sabes de casos cerca?"
- [x] **Resultado de riesgo:** semáforo **con texto**, frecuencia ("3 de cada 10 semanas parecidas terminaron en brote"), los 3 factores, la fecha del dato y el aviso "no es una declaración oficial de brote". → frontend/app/README.md
- [x] **Precauciones:** lista de 5 a 8 acciones que devuelve el motor de Isabella. → frontend/app/README.md
- [x] **Primer recorrido completo** con las funciones simuladas. → frontend/app/README.md

### 3. Síntomas, centros, reportes y datos

- [x] **Cuestionario de síntomas:** aviso inicial de no diagnóstico, una pregunta por pantalla (sí, no, no sé), signos de alarma primero. Debe tomar menos de 2 minutos. → frontend/app/README.md
- [x] **Resultado de síntomas:** nivel (`urgencias`, `consulta_hoy`, `consulta_vigila`) con su mensaje, la recomendación de prueba cuando aplique, y el texto obligatorio de no diagnóstico y de no tomar ibuprofeno. Si es urgencias: línea 123 y centros. Preguntas extra para el modelo: días desde que empezaron los síntomas, edad, sexo y embarazo. → frontend/app/README.md
- [x] **Centros cercanos:** lista por distancia (funciona sin internet) y mapa Leaflet en línea, con "Cómo llegar" (enlace a Google Maps u OpenStreetMap). → frontend/app/README.md
- [x] **Mapa del departamento** (F5, en línea): GeoJSON del departamento con el municipio resaltado y su nivel. → frontend/app/README.md
- [x] **Reportar:** tipo (casos en la zona, criadero, fumigación pendiente), descripción de hasta 280 caracteres y casilla de consentimiento **sin marcar**. → frontend/app/README.md
- [x] **Mis datos:** lo guardado en el teléfono, botón "Enviar ahora" y botón "Borrar mis datos". → frontend/app/README.md

### 4. Integración

- [ ] Cambiar las funciones simuladas por las reales de Isabella y Luis. (bloqueada: merge de feature/app-reglas; las de Luis ya están integradas)
- [x] Revisar accesibilidad: contraste, tamaño táctil de al menos 44 px y color nunca solo. → frontend/app/README.md
- [ ] Probar en un celular real (Android) con la app desplegada por Luis.

### 5. Cierre: prueba final y presentación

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
**Documentas en:** `frontend/app/README.md`, sección de lógica (reglas, umbrales y paridad), y contratos 5 y 6.

### 1. Contratos y base

- [x] **Contrato 5**: formato JSON de las reglas OPS y del catálogo de precauciones (`id`, `texto`, `nivel_minimo`, `condiciones`, `contraindicaciones`, `prioridad`, `fuente`). (documentado en docs/contratos.md, contrato 5)
- [x] **Contrato 6**, con Luis,: firmas de las funciones. Propuesta: (lógica en docs/contratos.md, contrato 6; falta que Luis confirme su parte)
  - `evaluarSintomas(respuestas) → {nivel, probabilidad, mensajes, version_modelo, version_reglas}`
  - `evaluarLugar(respuestas, paquete) → {probabilidad, nivel, frecuencia, factores, precauciones}`
  - `seleccionarPrecauciones(nivel, respuestas) → Precaucion[]`
- [x] Configurar Vitest en `frontend/app/` cuando Juan José suba el esqueleto. Mientras tanto, la lógica se escribe como TypeScript puro. (frontend/app/README.md)

### 2. Reglas clínicas y precauciones

- [x] **Reglas OPS de signos de alarma** (van primero): dolor abdominal intenso, vómito persistente, sangrado, somnolencia o irritabilidad, mareo al ponerse de pie y dificultad para respirar. (src/logic/sintomas.ts)
  - Cualquiera → "urgencias", sin consultar el modelo.
  - **"No sé" cuenta como sí.**
- [x] Escalamientos documentados: (src/logic/sintomas.ts y lugar.ts)
  - Regla de prueba: fiebre + al menos 2 síntomas típicos → recomendar la prueba.
  - Embarazo, menor de 1 año o mayor de 65 → "consulta hoy" aunque el modelo dé bajo.
  - 3 o más factores de entorno → el nivel de lugar sube un escalón.
  - "Sé de casos cerca" → sube un escalón.
  - Todo esto se presenta como regla, no como IA.
- [x] **Catálogo de precauciones** (JSON versionado), con condiciones. Ejemplos: (src/logic/data/precauciones.json)
  - Con cortes de agua: "lava y tapa el tanque", no "vacíalo".
  - Riesgo alto: repelente y toldillo.
  - Llantas o recipientes: voltearlos o eliminarlos.
- [x] Motor `seleccionarPrecauciones` de 5 a 8 acciones, por prioridad y respetando contraindicaciones. (src/logic/precauciones.ts)
- [x] **Esquemas JSON del contrato 5** y prueba de forma y de seguridad. (frontend/app/src/logic/data/schemas/ y src/tests/logic/contrato5.test.ts; contrato 5)
- [x] **Traductor de registros** `registroDeLugar`, `registroDeSintomas` y `registroDeReporte`: solo sale lo que permite el contrato 4. (src/logic/registros.ts y src/tests/logic/registros.test.ts; contrato 6)
- [ ] **Pasar el catálogo a José David** para cargarlo en la base y en el paquete offline. (en curso: está en el PR)
- [x] Vitest: (src/tests/logic/)
  - Todo signo de alarma da "urgencias".
  - Un "no sé" nunca baja el nivel.
  - Con cortes de agua nunca aparece "vacía el tanque".

### 3. Modelos en el teléfono

- [x] Integrar `onnxruntime-web` con un **ONNX falso** que tenga las mismas entradas del contrato 1. Cuando llegue el Modelo B v0 de Carol, usar ese. (src/logic/modelos.ts; ONNX falsos en public/modelos)
- [x] `evaluarSintomas`: (src/logic/sintomas.ts)
  - Reglas → vector `float32 [1, 10]` en el orden de `variables` del JSON ("no sé" = `NaN`) → input `entrada_onnx` → columna 1 → `consulta_hoy` si ≥ `umbrales.prioridad_hoy`, si no `consulta_vigila`.
  - Mensajes de la tabla del documento de solución.
- [x] `evaluarLugar`: (src/logic/lugar.ts)
  - Convertir las respuestas a variables del Modelo A con los percentiles del paquete: lluvia "nada / poca / normal / mucha" → percentil 10 / 35 / 60 / 90; calor → 25 / 50 / 75; urbano / rural → 0,9 / 0,3.
  - Probabilidad → nivel y frecuencia.
- [x] **Los 3 factores:** las variables que más se alejan de lo normal del municipio, ponderadas por la importancia del JSON del modelo. Texto en lenguaje simple: "lluvias por encima de lo normal hace 2 semanas". (src/logic/lugar.ts)
- [x] Guardar en cada resultado `version_modelo` y `version_reglas`. (contrato 6)

### 4. Modelos reales y revisión de textos

- [x] Cambiar al Modelo A y al Modelo B finales. **Paridad con Vitest** contra `casos_prueba_*.json` (diferencia < 0,0001). (Modelo B v2.0.0 y Modelo A v1.0.0 en public/modelos; paridad en src/tests/logic/paridad.test.ts; 12 variables del Modelo A en src/logic/lugar.ts y frontend/app/README.md)
- [x] **Revisar todos los textos de la app** contra la tabla de mensajes obligatorios: (src/tests/logic/textos.test.ts; frontend/app/README.md, "Textos obligatorios")
  - No diagnóstico.
  - No tomar ibuprofeno, naproxeno ni aspirina.
  - Urgencias y 123.
  - Riesgo no oficial.
  - El cuestionario de un menor lo responde un adulto.

### 5. Cierre: prueba final y presentación

- [x] Preparar 3 casos ficticios para la demo: urgencias, consulta hoy con prueba recomendada y consulta y vigila. (docs/demo.md y src/tests/logic/casos_demo.test.ts; verificados con el Modelo B real v2.0.0)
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
**Documentas en:** `frontend/app/README.md`, sección offline (qué se guarda, cuándo sincroniza y cómo probar en modo avión), y contrato 4.

### 1. Contratos y base local

- [x] **Contrato 4** con José David: lote de `/v1/sync` por tipo de registro (`evaluacion_lugar`, `test_sintomas`, `reporte`) y respuesta con ids aceptados → docs/contratos.md (contrato 4).
- [x] **Contrato 6** con Isabella: firmas de las funciones de Luis → docs/contratos.md (contrato 6), frontend/app/src/services.ts:
  - `guardarRegistro(registro)`, `pendientes() → number` y `enviarAhora()`.
  - `ubicacionActual() → {lat, lon, cod_divipola, celda_geo}`.
  - `paqueteMunicipio(cod)` y `borrarMisDatos()`.
- [x] Esquema Dexie (IndexedDB) → frontend/app/src/offline/db.ts, frontend/app/README.md:
  - `paquetes`: `cod`, `version`, `json`, `actualizado_en`.
  - `evaluaciones`, `tests` y `reportes`: `id` UUID, `creado_en`, `estado_sync` (`local`, `pendiente`, `enviado` o `error`).

### 2. PWA y datos locales

- [x] `vite-plugin-pwa` sobre el esqueleto de Juan José → frontend/app/vite.config.ts, frontend/app/README.md:
  - Manifest (nombre, íconos, `display: standalone`).
  - Service worker con precache de la app, los JSON de reglas y precauciones, `municipios_coords.json`, los ONNX y **el WASM de onnxruntime-web**.
- [x] `guardarRegistro` → frontend/app/src/offline/storage.ts, frontend/app/README.md:
  - UUID aleatorio por registro (`crypto.randomUUID()`).
  - `estado_sync = 'pendiente'` si hay consentimiento, `'local'` si no. Lo `local` nunca se envía.
- [x] Ubicación → frontend/app/src/offline/geo.ts, frontend/app/README.md:
  - GPS (funciona sin datos móviles) → municipio más cercano con `municipios_coords.json`.
  - **Redondear a la celda de 1 km** (lat y lon con 2 decimales) antes de guardar.
- [x] Distancia a los centros con haversine, sin internet → frontend/app/src/offline/geo.ts, frontend/app/README.md

### 3. Sincronización y despliegue

- [x] Servicio de sync → frontend/app/src/offline/sync.ts, frontend/app/README.md:
  - Se dispara al abrir la app, con el evento `online` y con el botón "Enviar ahora".
  - Lotes de hasta 50 a `POST /v1/sync`; marca `'enviado'` lo aceptado.
  - Reintento con espera creciente (1, 2, 4… hasta 60 s).
  - **No usar Background Sync** (no existe en Safari de iPhone).
- [x] Descarga del paquete del municipio y del manifiesto de modelos al abrir con internet, si tiene más de 24 h. Aviso en pantalla si el paquete tiene más de 14 días → frontend/app/src/offline/paquetes.ts, frontend/app/README.md
- [x] `borrarMisDatos()`: vacía IndexedDB y la caché de datos del usuario → frontend/app/src/offline/storage.ts, frontend/app/README.md
- [x] **Desplegar en Render** como Static Site, con la regla de reescritura de rutas a `index.html`. HTTPS es obligatorio para el service worker y el GPS → https://alerta-dengue-app.onrender.com, frontend/app/README.md, .github/workflows/deploy-render.yml

### 4. Prueba real

- [x] **Modo avión de verdad** en un Android y, si se puede, en un iPhone, no solo en el simulador → verificado en iPhone sobre https://alerta-dengue-app.onrender.com, frontend/app/README.md:
  1. Abrir con internet una vez.
  2. Activar el modo avión.
  3. Recorrido completo, incluidos los modelos.
  4. Ver "3 pendientes".
  5. Quitar el modo avión y ver "0 pendientes".
  6. Comprobar con José David que llegaron una sola vez.
- [x] Verificar que los ONNX y el WASM cargan sin red. Si no, revisar el precache y los tipos MIME en Render → frontend/app/src/offline/pwaConfig.ts, frontend/app/README.md

### 5. Cierre: prueba final y presentación

- [ ] Apoyar la prueba de punta a punta y corregir lo de offline.
- [x] Dejar la app instalada en el celular que se usará para la demo, con el municipio de la demo ya descargado → iPhone de Luis (https://alerta-dengue-app.onrender.com).

**Listo cuando:**
- La app desplegada se instala desde el enlace.
- Pasa la prueba de modo avión en un celular real.
- La sincronización no duplica registros.

---

## Reglas de coordinación

- **Grupo del equipo:** avisar cada merge a `develop` ("merge: pantallas de síntomas") y cada cambio de contrato.
- **Bloqueos:** si alguien lleva más de 20 minutos bloqueado, lo dice en el grupo. También se puede preguntar a los mentores de Loka.
- **Pull requests:** pequeños y frecuentes, hacia `develop`. Revisa otra persona del mismo equipo (web, móvil) o cualquiera disponible.
- **Datos simulados:** siempre rotulados como simulados en el panel y en la demo.
- **Nada de secretos en el repo:** las claves van en las variables de entorno de Render y en `.env` local.
