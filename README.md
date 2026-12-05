# BugBreakers · Alerta Dengue

Solución para el Hackathon "Innovando contra el dengue" (Loka × IEEE WIE, Universidad ICESI, 4 y 5 de diciembre de 2026).

**El problema.** En Colombia las alertas de dengue se disparan con el canal endémico: avisa cuando los casos de la semana ya superan lo habitual, es decir, cuando el brote ya empezó. Y las secretarías de salud deciden dónde intervenir con datos que llegan con semanas o meses de retraso.

**Lo que construimos.** Dos productos sobre la misma API y los mismos datos públicos:

| | **Arca** · app para el ciudadano | **Dengue en Claro** · panel para entidades de salud |
| --- | --- | --- |
| Para quién | Personas en zonas con dengue, sobre todo con mala conexión | Secretarías de salud, puestos de salud y líderes comunitarios |
| Qué hace | Estima el riesgo de brote en su municipio, recomienda precauciones según su entorno, orienta según los síntomas si conviene consultar y hacerse la prueba, muestra centros de salud y permite reportar focos | Muestra el mapa de Colombia con los casos reales y con la predicción del modelo, ordena los municipios por prioridad y permite gestionar los reportes anónimos que llegan de la app |
| Cómo | PWA que se instala desde un enlace y **funciona sin internet**: las reglas y los modelos corren en el teléfono | Web con usuario y contraseña; cada entidad ve solo sus municipios |

**La app no diagnostica.** Recomienda consultar y hacerse la prueba; un signo de alarma manda a urgencias por regla clínica (OPS), sin consultar ningún modelo. No pide nombre, documento ni dirección: lo que se envía es anónimo, con consentimiento y con la ubicación redondeada a una zona de cerca de 1 km.

## Pruébalo

| Qué | Enlace |
| --- | --- |
| App del ciudadano (Arca) | https://alerta-dengue-app.onrender.com |
| Panel de entidades (Dengue en Claro) | https://alerta-dengue-panel.onrender.com |
| API y su documentación (Swagger) | https://alerta-dengue-api.onrender.com/docs |

**Usuario de demostración del panel:** `demo@alertadengue.co`, una entidad que ve Cali, Tuluá y Bucaramanga. La clave no se publica en el repositorio: el equipo la entrega al jurado en la presentación.

- El plan gratuito de Render duerme la API tras unos 15 minutos sin uso: la primera petición puede tardar cerca de un minuto.
- En el panel hay reportes y cuestionarios **de demostración** para que no esté vacío. Van rotulados con la etiqueta «Simulado» en cada pantalla; lo que no lleva la etiqueta es dato real.
- Guion de la demo de síntomas, con tres casos ficticios: [`docs/demo.md`](docs/demo.md).

## Cómo funciona

```text
            datos públicos (INS, DANE, NASA, NOAA, OpenDengue)
                               │  scripts/ + data_pipeline/
                               ▼
   ml/ (Colab) ──ONNX──►  API FastAPI + PostgreSQL  ◄──── panel (React)
        │                      ▲        │                 mapa, prioridad,
        │                      │ sync   │ paquete         reportes, series
        └──────ONNX───────►  app PWA (React) ─── funciona sin internet
```

- **Un solo modelo, dos lugares.** Cada modelo se exporta a ONNX y corre igual en el teléfono (sin internet) y en la API. Una prueba compara las dos salidas contra los casos de Colab.
- **La app trabaja sin conexión.** Guarda el paquete del municipio, las reglas y los modelos. Lo que la persona acepta compartir queda en cola y se envía cuando vuelve la señal, sin duplicar.
- **El panel solo ve conteos.** Un grupo de 1 a 4 registros no muestra el número: sale como «pocos datos».
- **El mapa separa lo real de lo estimado.** Una vista con casos notificados y otra con la predicción del modelo; nunca se mezclan. Por debajo del municipio no hay riesgo predicho, solo población expuesta.

## Resultados, con sus límites

Las cifras salen de los cuadernos de [`ml/`](ml/README.md) y de `ml/export/metricas_modelos.csv`. Ninguna se escribió a mano.

### Modelo A · ¿habrá brote en el municipio en 2 a 4 semanas?

Se probó con 2023 y 2024, años que el modelo no vio (142 municipios).

| Alternativa | Sensibilidad | Precisión | F1 | Falsos positivos |
| --- | --- | --- | --- | --- |
| Canal endémico (lo que se hace hoy) | 0,73 | 0,93 | 0,82 | 10 % |
| Persistencia estacional | 0,48 | 0,67 | 0,56 | 44 % |
| Modelo A base, solo clima e historia (el que usa la app sin internet) | 0,96 | 0,66 | 0,78 | 88 % |
| **Modelo A conectado, con los casos hasta dos semanas antes** | 0,92 | 0,80 | **0,86** | 43 % |

- **Con casos recientes, el modelo le gana al canal endémico y avisa antes.** Si una secretaría comparte sus casos semanales, avisa con 2 semanas o más en el 74 % de los inicios de brote (corrida de experimentos, 150 municipios); el canal endémico, en el 0 %, porque solo se activa cuando el brote ya empezó. El costo son 6,9 semanas de falsa alarma por municipio al año, frente a 1,8.
- **El modelo base no le gana al canal endémico** (F1 0,78 frente a 0,82) y alerta casi siempre: pone el 84 % de las semanas en nivel alto. Sirve para ordenar municipios, no para declarar brotes. Por eso el panel ofrece el «riesgo comparado», que reparte la misma probabilidad en tercios entre los municipios visibles.
- Cubre los 142 municipios con más casos; el resto aparece sin predicción en la serie histórica.

### Modelo B · con estos síntomas, ¿qué tan pronto conviene consultar?

Para quien no tiene signos de alarma, estima la probabilidad de un dengue con signos de alarma o grave. Se entrenó con fichas reales de Bucaramanga y Tuluá.

- En Tuluá detecta el 77 % de los casos que se complican (sensibilidad 0,77, precisión 0,51).
- **La mejora frente a la regla de grupos de riesgo de la OPS es pequeña** (F1 0,61 frente a 0,60). Por eso en la app mandan las reglas clínicas y el modelo solo ajusta la prioridad dentro de lo que las reglas permiten.

Comparación completa de alternativas (regresión logística, Random Forest, Gradient Boosting, SVM, red neuronal) y dónde falla cada una: [`ml/README.md`](ml/README.md). Metas del Modelo A: [`docs/metas_modelo_a.md`](docs/metas_modelo_a.md).

## Correr cada parte

Requisitos: Python 3.12 y Node 20 o más reciente.

```bash
git clone https://github.com/luiscadn/BugBreakers.git
cd BugBreakers && git checkout develop
```

| Parte | Comandos | Detalle |
| --- | --- | --- |
| Datos | `pip install -r scripts/requirements.txt`<br>`python scripts/download_data.py`<br>`python -m data_pipeline.run` | Sección «Datos», abajo |
| Modelos | Cuaderno de Colab en `ml/notebooks/`<br>`python ml/verificar_modelos.py` | [`ml/README.md`](ml/README.md) |
| API | `cd backend && pip install -r requirements.txt`<br>`uvicorn app.main:app --reload` → http://localhost:8000/docs | [`backend/README.md`](backend/README.md) |
| App | `cd frontend/app && npm ci && npm run dev` → http://localhost:5173 | [`frontend/app/README.md`](frontend/app/README.md) |
| Panel | `cd frontend/panel && npm install && npm run dev` → http://localhost:5174 | [`frontend/panel/README.md`](frontend/panel/README.md) |

Sin configurar nada, la API usa una base SQLite local. Para ver el panel con datos sin correr el pipeline:

```bash
cd backend
python -m app.features.panel.demo --usuario demo@alertadengue.co "<clave de 10 o más>"
uvicorn app.main:app --port 8000
```

### Pruebas

```bash
cd backend && python -m pytest -q            # API: sync sin duplicados, permisos por rol, privacidad, paridad de modelos
python -m pytest -q data_pipeline/tests      # pipeline de datos
cd frontend/app && npm test                  # reglas clínicas, modelos en el teléfono, offline y sincronización
cd frontend/panel && npm test                # lógica del mapa, zonas de reportes y perfil
```

GitHub Actions corre las pruebas de la API y del pipeline en cada cambio a `develop` y `main`, y dispara el despliegue en Render.

## Datos

Todo se reproduce desde cero por código, a partir de APIs públicas. Los datos no se suben al repo (`data/` está en `.gitignore`). No hay pasos manuales.

```bash
pip install -r scripts/requirements.txt
python scripts/download_data.py      # 1. descarga a data/raw/ (~335 MB; ~15-20 min la primera vez, por el clima)
python -m data_pipeline.run          # 2. serie, validaciones, paquetes y GeoJSON (~3 min)
python -m pytest -q data_pipeline/tests
cd backend && python -m app.cargar   # 3. opcional: carga paquetes, centros y casos en la base de la API
```

- Si una fuente falla, el script sigue con las demás y al final dice qué repetir con `--only <fuente>`. `--list` muestra las fuentes y `--max-municipios 20` hace una prueba rápida.
- El clima se guarda por municipio mientras descarga. Si se corta, se vuelve a correr y sigue donde iba.

### Fuentes

| Dato | Fuente | Uso |
| --- | --- | --- |
| Casos semanales por municipio, 2007–2021 (incluye 2020) | OpenDengue v1.3 | Serie del Modelo A y canal endémico |
| Casos semanales por municipio, 2022–2024 | INS · SIVIGILA en datos.gov.co (`wns8-p38i`) | Serie del Modelo A |
| Casos 2017–2021 | INS · SIVIGILA en datos.gov.co | Validar los totales de OpenDengue |
| Fichas individuales con síntomas | Alcaldías de Bucaramanga y Tuluá (datos.gov.co) | Modelo B |
| Clima diario por municipio desde 2007 | NASA POWER | Variables de lluvia, temperatura y humedad (relativas al municipio) |
| Clima de validación | Open-Meteo (ERA5) | Contrastar NASA POWER |
| El Niño / La Niña | NOAA (ONI) | Contexto nacional |
| Calidad del agua | INS · IRCA | Perfil del municipio |
| Códigos y centroides | DANE · DIVIPOLA | Llave de cruce (código de 5 dígitos) |
| Polígonos y población | DANE · MGN 2025, comunas y grilla de 1 km (Censo 2018) | Mapa, incidencia y población expuesta |
| Altitud | Open-Meteo Elevation | Variable fija del municipio |
| Centros de salud | MinSalud · REPS y OpenStreetMap | Centros cercanos en la app |

### Qué sale

| Archivo | Para qué |
| --- | --- |
| `data/processed/municipio_semana.csv` | 1.122 municipios × 939 semanas (2007–2024) con casos, canal endémico, etiqueta `brote` y clima. Columnas en [`data_pipeline/README.md`](data_pipeline/README.md) |
| `data/processed/paquetes/paquete_{cod}.json` | Paquete offline de cada municipio para la app y la API (contrato 2) |
| `frontend/*/public/geo/*.geojson` | Departamentos, municipios y comunas para los mapas (contrato 7). Sí se suben al repo |
| [`data_pipeline/reporte_calidad.md`](data_pipeline/reporte_calidad.md) | Problemas encontrados, con filas afectadas y decisión tomada, y validaciones contra otras fuentes |

### Problemas de los datos y qué se hizo

- **2020 no está en datos.gov.co.** Se toma de OpenDengue (77.077 casos).
- **Códigos sin el cero inicial** en SIVIGILA (7.255 filas): se corrigen a 5 dígitos.
- **OpenDengue no trae código DIVIPOLA.** Se cruza por nombre con unos 65 alias. Quedan 2 municipios sin cruzar (45 casos), que se excluyen.
- **Casos en el exterior** (1.012) y dos códigos que ya no existen en la DIVIPOLA (74 casos): se excluyen.
- **Semanas sin registro** (76,9 % de la serie): las fuentes solo publican semanas con casos, así que se rellenan con 0.
- **NASA POWER sesga la temperatura en montaña** (celda de unos 55 km): en Cali da 16,6 °C frente a 22,0 °C de Open-Meteo. Se usan percentiles y anomalías por municipio. La anomalía sí coincide con la de Open-Meteo (correlación de 0,87 a 0,94).
- **Totales validados:** la serie difiere entre −0,3 % y −1,5 % de los totales de SIVIGILA en 2017–2021, y coincide exacto en 2022.
- **Población:** es la del Censo 2018 (grilla del DANE), no la proyección de cada año. Por eso la incidencia de 2024 queda algo alta.

## Limitaciones

- **El SIVIGILA se publica con meses de retraso.** Los «casos recientes» del panel son las últimas semanas publicadas (finales de 2024), no las de hoy. La predicción semanal usa clima e historia, que sí están al día.
- **El modelo base sobrealerta** y cubre 142 de 1.122 municipios en su validación histórica (ver «Resultados»).
- **El riesgo se predice por municipio.** No hay casos públicos por comuna o barrio para todo el país; a ese nivel el mapa muestra población expuesta y señales de la app, no riesgo.
- **La zona de un reporte se calcula en el navegador** sobre los 200 reportes más recientes del filtro.
- **El cuestionario de síntomas no se ha validado con pacientes.** Se demuestra con casos ficticios y se presenta como orientación para consultar, nunca como diagnóstico. Antes de un uso real necesita revisión clínica y jurídica (INVIMA).
- **Población del Censo 2018**, no la proyección de cada año: la incidencia de 2024 queda algo alta.
- **Dos nombres.** La app se llama Arca y el panel Dengue en Claro; el proyecto y el repositorio conservan el nombre de trabajo, Alerta Dengue.

## Estructura

```text
BugBreakers/
├── AGENTS.md          # contexto del proyecto y catálogo de datos
├── scripts/           # descarga de datos por API
├── data/              # datos locales (no se versionan)
├── data_pipeline/     # limpieza, unión, calidad, paquetes y GeoJSON
├── ml/                # cuadernos de Colab, ONNX exportados y métricas
├── backend/           # API FastAPI y sus pruebas
├── frontend/app/      # Arca: PWA del ciudadano
├── frontend/panel/    # Dengue en Claro: panel de entidades
└── docs/              # solución, contratos, tareas y guía del reto
```

## Documentación

| Documento | Contenido |
| --- | --- |
| [`docs/Proyecto Dengue · Documento de solución y plan de trabajo.md`](docs/) | La solución completa: funciones, modelos, API, offline, privacidad y mapa |
| [`docs/contratos.md`](docs/contratos.md) | Formatos acordados entre equipos: variables de los modelos, paquete del municipio, endpoints, sincronización y GeoJSON |
| [`data_pipeline/reporte_calidad.md`](data_pipeline/reporte_calidad.md) | Problemas de los datos, filas afectadas y decisión tomada |
| [`ml/README.md`](ml/README.md) | Modelos: datos, partición, alternativas, métricas y dónde fallan |
| [`docs/demo.md`](docs/demo.md) | Casos de la demostración |
| [`docs/guia-hackathon-rubrica.md`](docs/guia-hackathon-rubrica.md) | Guía oficial del reto y rúbrica |
| [`AGENTS.md`](AGENTS.md) | Contexto para personas y agentes de IA que trabajen en el repositorio |
| [`docs/tareas.md`](docs/tareas.md) | Tareas de cada integrante y tablero de avance |

## Equipo

| Persona | Parte |
| --- | --- |
| Carol Mosquera | Modelos de machine learning |
| José David Rodríguez | Datos, API y mapa nacional |
| María Juliana Marín | Panel web y presentación |
| Juan José Contreras | App: pantallas y recorrido |
| Isabella Cuervo | App: reglas clínicas y modelos en el teléfono |
| Luis Cadena | App: modo sin conexión y sincronización |

Ramas: `main` es la entrega; `develop`, la integración; el trabajo va en `feature/<area>-<descripcion>`.
