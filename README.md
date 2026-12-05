<p align="center">
  <img src="docs/img/arca-portada.png" alt="Arca: la app en el celular y el panel de la secretaría con el mapa de predicción de brotes" width="100%">
</p>

<h1 align="center">Arca · alerta temprana de dengue para Colombia</h1>

<p align="center">
  <a href="https://alerta-dengue-app.onrender.com"><img alt="App en vivo" src="https://img.shields.io/badge/app-en%20vivo-BDE78D?style=for-the-badge&labelColor=02484B"></a>
  <a href="https://alerta-dengue-panel.onrender.com"><img alt="Panel en vivo" src="https://img.shields.io/badge/panel-en%20vivo-BDE78D?style=for-the-badge&labelColor=02484B"></a>
  <a href="https://alerta-dengue-api.onrender.com/docs"><img alt="API" src="https://img.shields.io/badge/API-Swagger-BDE78D?style=for-the-badge&labelColor=02484B"></a>
  <img alt="545 pruebas" src="https://img.shields.io/badge/pruebas-545%20pasando-BDE78D?style=for-the-badge&labelColor=02484B">
</p>

<p align="center"><b>Equipo BugBreakers</b> · Hackathon "Innovando contra el dengue" · Loka × IEEE WIE · Universidad ICESI, 4 y 5 de diciembre de 2026</p>

**El problema.** En Colombia las alertas de dengue se disparan con el canal endémico: avisa cuando los casos de la semana ya superan lo habitual, es decir, cuando el brote ya empezó. Y las secretarías de salud deciden dónde intervenir con datos oficiales que llegan con semanas o meses de retraso.

**Lo que construimos.** Arca tiene dos caras sobre la misma API y los mismos datos públicos:

| | **App para el ciudadano** · con Zancu 🦟 | **Panel para entidades de salud** · con Repe 🧴 |
| --- | --- | --- |
| Para quién | Personas en zonas con dengue, sobre todo con mala conexión | Secretarías de salud, gobernaciones, puestos de salud y líderes comunitarios |
| Qué hace | Estima el riesgo de brote en su municipio, da precauciones según lo que la persona responde de su casa y su barrio, orienta según los síntomas si conviene consultar y hacerse la prueba, acompaña los días críticos (3 a 7), propone una ronda semanal de 10 minutos, muestra centros de salud y permite reportar focos | Mapa de Colombia con los casos reales y, por separado, la predicción del modelo; municipios en orden de prioridad; serie de cada municipio contra el canal endémico; gestión de los reportes anónimos que llegan de la app |
| Asistente | **Zancu**, el mosquito, responde preguntas sin internet y con voz | **Repe**, el repelente, responde sobre los datos del panel: dónde intervenir, qué tan confiable es el modelo |
| Cómo | PWA que se instala desde un enlace y **funciona sin internet**: las reglas y los modelos corren en el teléfono | Web con usuario y contraseña; cada entidad ve solo sus municipios |

**La gente no solo recibe la alerta: la alimenta.** Lo que una persona reporta desde su barrio, aunque no tenga internet, le llega a quien decide; y lo que la secretaría hace con ese reporte, le llega de vuelta a la persona.

**La app no diagnostica.** Recomienda consultar y hacerse la prueba; un signo de alarma manda a urgencias por regla clínica (OPS), sin consultar ningún modelo. No pide nombre, documento ni dirección: lo que se envía es anónimo, con consentimiento y con la ubicación redondeada a una zona de cerca de 1 km.

## Pruébalo

| Qué | Enlace |
| --- | --- |
| App del ciudadano | https://alerta-dengue-app.onrender.com |
| Panel de entidades | https://alerta-dengue-panel.onrender.com |
| API y su documentación (Swagger) | https://alerta-dengue-api.onrender.com/docs |

**Usuarios de demostración del panel** (todos con la misma clave, que no se publica en el repositorio: el equipo la entrega al jurado en la presentación):

| Usuario | Rol | Qué ve |
| --- | --- | --- |
| `demo@alertadengue.co` | Administrador | Todo el país |
| `gobernacion.valle@alertadengue.co` | Gobernación | Los 42 municipios del Valle del Cauca |
| `gobernacion.santander@alertadengue.co` | Gobernación | Los 87 municipios de Santander |
| `secretaria.cali@alertadengue.co` | Secretaría municipal | Cali |
| `secretaria.tulua@alertadengue.co` | Secretaría municipal | Tuluá |

- El plan gratuito de Render duerme la API tras unos 15 minutos sin uso: la primera petición puede tardar cerca de un minuto.
- En el panel hay reportes y cuestionarios **de demostración** para que no esté vacío. Van rotulados con la etiqueta «Simulado» en cada pantalla; lo que no lleva la etiqueta es dato real.
- Guion de la demo de síntomas, con tres casos ficticios: [`docs/demo.md`](docs/demo.md).

## Así se ve

<p align="center"><img src="docs/img/arca-app.png" alt="Cinco pantallas de la app: inicio con el riesgo, preguntas con imágenes, resultado de mi zona, Zancu respondiendo y reportar" width="100%"></p>
<p align="center"><img src="docs/img/arca-panel.png" alt="Panel de la secretaría con el mapa de Colombia y Repe respondiendo dónde intervenir primero" width="100%"></p>

Videos de la demostración (grabados el 5-dic con datos de demostración rotulados):

| Video | Qué muestra |
| --- | --- |
| [`recorrido_app_arca.mp4`](docs/presentacion/recorrido_app_arca.mp4) | La app en un minuto: riesgo, mi zona, ronda, síntomas hasta urgencias, Zancu y un reporte sin internet |
| [`recorrido_panel.mp4`](docs/presentacion/recorrido_panel.mp4) | El panel: mapa real y predicción, Repe, serie del municipio, estadísticas y reportes |
| [`ciclo_completo_app_panel.mp4`](docs/presentacion/ciclo_completo_app_panel.mp4) | Un reporte de ida y vuelta: la app lo envía, la secretaría lo verifica y lo atiende, y la persona lo ve "Atendido" |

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

Las cifras salen de los archivos que exporta el código en [`ml/export/`](ml/export/). Ninguna se escribió a mano. El detalle, con todas las alternativas y las metas, está en [`ml/metas_rendimiento.md`](ml/metas_rendimiento.md).

### Modelo A · ¿habrá brote en el municipio en 2 a 4 semanas?

El modelo que usa el panel es el **conectado 4.2.0**: recibe los casos del municipio, su departamento y sus vecinos hasta dos semanas antes, y el límite del canal endémico de las semanas que predice. El nivel "medio" se enciende con dos semanas seguidas sobre el umbral.

Prueba: 2023 y 2024, años que el modelo no vio (150 municipios, 15.000 semanas; el 64 % terminó en brote).

| Alternativa | Sensibilidad | Precisión | F1 | Falsos positivos | Brotes avisados con 2 semanas o más | Semanas de falsa alarma por municipio al año |
| --- | --- | --- | --- | --- | --- | --- |
| Alertar siempre | 1,00 | 0,64 | 0,78 | 100 % | 99 % | 18,5 |
| Canal endémico de la semana t (lo que se hace hoy) | 0,73 | 0,93 | 0,82 | 10 % | 0 % (1) | 1,8 |
| Canal endémico con el mismo dato que el modelo (hasta t-2) | 0,71 | 0,91 | 0,80 | 12 % | 26 % | 2,3 |
| Regla simple sin ML: casos de t-2 por encima del límite futuro | 0,75 | 0,91 | 0,82 | 13 % | 34 % | 2,4 |
| Persistencia estacional | 0,47 | 0,67 | 0,55 | 42 % | 45 % | 7,9 |
| **Conectado 4.2.0** | **0,89** | **0,85** | **0,87** | **29 %** | **72 %** | **5,4** |

1. Por construcción: el inicio del brote es la primera semana que supera el canal, así que el canal de esa semana no puede avisar antes.

- **Con casos recientes, el modelo le gana al canal endémico que usa el mismo dato y avisa antes.** En validación anidada (2016–2019 y 2022, con los umbrales de cada año fijados con los otros), la diferencia de F1 es +0,046, con un intervalo del 95 % de 0,032 a 0,060, y avisa con 2 semanas o más en el 68 % de los inicios de brote, frente al 23 %.
- **El ML aporta, pero el algoritmo importa poco.** La regla simple empata con el canal. Una regresión logística con las mismas variables queda casi igual que el Gradient Boosting (F1 0,730 frente a 0,736 en validación). Lo que da el valor son los datos recientes y el límite futuro.
- **Dónde falla:** en años con pocos brotes. En 2016 alerta de más (41 % de falsos positivos) y queda por debajo del canal. También tiene más falsas alarmas en los municipios con pocos casos.
- **La condición es tener los casos semanales.** No hay datos públicos después de 2024, así que el panel muestra el modelo con el backtest 2023–2024. Para usarlo en vivo, una secretaría o el INS tienen que compartir su conteo semanal.
- **El modelo base, solo clima e historia (el de la app sin internet), no le gana al canal** (F1 0,78 frente a 0,82, con 88 % de falsos positivos, en su prueba de 142 municipios). Ordena mejor que el azar (ROC-AUC 0,56, intervalo 0,53 a 0,59) y por eso se usa para comparar municipios («riesgo comparado») y dar precauciones, no para declarar brotes.
- La prueba 2023–2024 ya se miró varias veces. Por eso cada decisión se tomó en validación, con la regla escrita antes. La prueba limpia será 2025.

### Modelo B · con estos síntomas, ¿qué tan pronto conviene consultar?

Para quien no tiene signos de alarma, estima la probabilidad de un dengue con signos de alarma o grave. Versión 7.0.0: combina la red neuronal anterior (20 %) con un Gradient Boosting (80 %) entrenado con fichas reales de Bucaramanga, Tuluá y Caldas. Se prueba en tres lugares que no vio: Bucaramanga 2024+, el 85 % más reciente de Tuluá y Caldas 2024.

- **Le gana a la regla de grupos de riesgo de la OPS en los tres**, con intervalo de confianza por encima de cero: F1 0,537 frente a 0,513 (Bucaramanga), 0,627 frente a 0,605 (Tuluá) y 0,522 frente a 0,506 (Caldas). La versión anterior perdía o empataba.
- **Seguridad:** entre el 94 % y el 99,9 % de las personas que terminaron hospitalizadas habrían salido con "urgencias" o "consulta hoy" (la versión anterior, 86 a 88 %).
- **Dónde falla:** para lograrlo manda a "consulta hoy" a muchas personas sin complicación. Precisión entre 0,36 y 0,46; en Tuluá casi todas las fichas quedan en "consulta hoy". La mejora frente a la OPS es real pero pequeña. Por eso en la app mandan las reglas clínicas y el modelo solo ajusta la prioridad dentro de lo que las reglas permiten.

Comparación completa de alternativas (regresión logística, Random Forest, Gradient Boosting, SVM, red neuronal) y dónde falla cada una: [`ml/README.md`](ml/README.md). Metas de los dos modelos, medidas contra referencias y con intervalos: [`ml/metas_rendimiento.md`](ml/metas_rendimiento.md).

## Cómo responde a la rúbrica

| Criterio | Dónde está la evidencia |
| --- | --- |
| **C1 · Utilidad e impacto** | Dos usuarios claros (la persona y la secretaría). Frente a lo que se hace hoy (canal endémico), el modelo del panel avisa con 2 semanas o más el **72 %** de los brotes, frente al **26 %** del canal con el mismo dato, con F1 0,87 frente a 0,80 (tabla de «Resultados») |
| **C2 · Ingeniería de datos** | Todo por código desde APIs públicas (`scripts/download_data.py` → `data_pipeline/`), sin pasos manuales; problemas, filas afectadas y decisiones en [`data_pipeline/reporte_calidad.md`](data_pipeline/reporte_calidad.md) y en «Problemas de los datos» |
| **C3 · Método y evaluación** | Cinco alternativas para el Modelo A y cinco para el Modelo B, con métricas, validación temporal y dónde falla cada una: [`ml/README.md`](ml/README.md) y [`ml/metas_rendimiento.md`](ml/metas_rendimiento.md) |
| **C4 · Presentación** | [`docs/presentacion/`](docs/presentacion/): diapositivas, guion de 6 minutos con preguntas del jurado y la diapositiva «Dónde puede fallar» |
| **C5 · Código y producto** | Desplegado en Render (enlaces arriba), carpetas por responsabilidad, 545 pruebas (API, pipeline, app y panel) y GitHub Actions en cada cambio |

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
- **Nombre.** El producto se llama Arca (app y panel). Los enlaces de Render y algunos archivos conservan el nombre de trabajo, `alerta-dengue`.

## Estructura

```text
BugBreakers/
├── AGENTS.md          # contexto del proyecto y catálogo de datos
├── scripts/           # descarga de datos por API
├── data/              # datos locales (no se versionan)
├── data_pipeline/     # limpieza, unión, calidad, paquetes y GeoJSON
├── ml/                # cuadernos de Colab, ONNX exportados y métricas
├── backend/           # API FastAPI y sus pruebas
├── frontend/app/      # app del ciudadano (PWA) con Zancu
├── frontend/panel/    # panel de entidades con Repe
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
| [`docs/presentacion/`](docs/presentacion/) | Diapositivas, guion y videos de la demostración |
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
| Isabella Cuervo | App: reglas clínicas, modelos en el teléfono, diseño de la app y Zancu |
| Luis Cadena | App: modo sin conexión y sincronización |

Ramas: `main` es la entrega; `develop`, la integración; el trabajo va en `feature/<area>-<descripcion>`.
