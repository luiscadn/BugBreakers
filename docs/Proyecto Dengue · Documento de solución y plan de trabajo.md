# Proyecto Dengue · Documento de solución y plan de trabajo

4 de diciembre de 2026 · Equipo BugBreakers: Carol Mosquera, José David Rodríguez, María Juliana Marín, Juan José Contreras, Isabella Cuervo y Luis Cadena

## Resumen

Vamos a construir **Alerta Dengue** (nombre de trabajo): una app móvil que funciona sin internet para el público general y un panel web con API para entidades de salud. Las dos usan dos modelos de machine learning entrenados en Colab con datos públicos de Colombia.

- **Modelo A · Riesgo de brote:** con la descripción del lugar (ubicación, entorno, clima, temporada y antecedentes) estima qué tan probable es un brote en esa zona en las próximas 2 a 4 semanas, y la app recomienda precauciones según las condiciones descritas.
- **Modelo B · Síntomas:** las reglas clínicas de la OPS van primero: ante un signo de alarma, la app manda a urgencias sin consultar el modelo, y con fiebre + 2 síntomas típicos **recomienda hacerse la prueba**. Si no hay signos de alarma, el modelo estima la probabilidad de que el caso se complique y define la **prioridad de consulta** (hoy, o consultar y vigilar).
- **Sistema de triage territorial:** los reportes ciudadanos y los resultados anónimos de los cuestionarios se sincronizan con una base de datos. Las entidades los consultan en el panel para decidir dónde intervenir primero.
- **Mapa de riesgo de Colombia:** el riesgo del Modelo A se pinta por departamento y municipio en todo el país. En las ciudades con comunas o localidades se agregan capas de vulnerabilidad y población expuesta (sección "Mapa de riesgo").

| La app sí | La app no |
| --- | --- |
| Estima la probabilidad de brote en una zona | Declara brotes oficiales (eso lo hace el INS) |
| Recomienda hacerse la prueba de dengue | Diagnostica ni afirma que alguien tiene dengue |
| Indica a qué centro de salud ir y cuándo | Hace la prueba (la hace un laboratorio o IPS) |
| Guarda respuestas anónimas, con consentimiento | Pide nombre, documento ni dirección exacta |
| Funciona sin internet y sincroniza después | Reemplaza la consulta médica |

**Usuarios:** (1) personas en zonas con dengue, sobre todo con mala conectividad; (2) secretarías de salud, puestos de salud y líderes comunitarios que deciden dónde intervenir.

**Contexto del reto:** Hackathon Loka × WIE ICESI. Entrega el sábado 5 de diciembre a las 10:00 a.m.: repositorio público con README, demo desplegada y presentación de 6 minutos.

## Funcionalidades

El producto tiene 6 funciones en la app ciudadana y 5 en el panel de entidades; todas las de la app funcionan sin internet salvo el mapa.

### App móvil ciudadana (público general, sin registro)

| ID | Función | Qué hace | Sin internet |
| --- | --- | --- | --- |
| F1 | Cuestionario del lugar | 8 a 10 preguntas: municipio (o GPS), zona urbana o rural, entorno (agua almacenada, cortes de agua, llantas, basura, recipientes, vegetación), lluvia de las últimas 2 semanas, calor percibido y si se sabe de casos cerca | Sí |
| F2 | Riesgo de brote | Probabilidad del **Modelo A** mostrada como semáforo (bajo, medio, alto) y en frecuencias ("3 de cada 10 semanas parecidas terminaron en brote"), con los 3 factores que más pesaron | Sí, con el último dato descargado y su fecha |
| F3 | Precauciones a la medida | Lista de 5 a 8 acciones elegidas por un motor de reglas según el nivel de riesgo y lo que se respondió. Ejemplo: si hay cortes de agua, "lava y tapa el tanque", no "vacíalo" | Sí |
| F4 | Cuestionario de síntomas | Primero los signos de alarma (reglas OPS); luego la regla de recomendación de prueba; si no hay signos de alarma, el **Modelo B** estima el riesgo de complicarse y da la prioridad de consulta | Sí |
| F5 | Centros de salud cercanos | Lista ordenada por distancia a la ubicación del usuario, con dirección y teléfono; mapa cuando hay internet. Incluye un mapa del riesgo del departamento del usuario, con su municipio resaltado | Lista sí; mapas no |
| F6 | Reportar en mi zona | Reporte anónimo de: casos de dengue que se conocen, criadero o foco, o fumigación pendiente; con zona aproximada y fecha | Queda en cola y se envía al volver la conexión |

Antes de guardar o enviar un resultado, la app pide consentimiento con una casilla sin marcar. Sin consentimiento la app funciona igual, pero no envía nada.

### Panel web para entidades (sistema de triage territorial, con usuario y contraseña)

| ID | Función | Qué hace |
| --- | --- | --- |
| P1 | Mapa y ranking de prioridad | Mapa de Colombia por niveles (país → departamento → municipio → comuna) y ranking de zonas ordenadas por: riesgo del Modelo A + cuestionarios con recomendación de prueba + reportes de los últimos 7 días. Ver sección "Mapa de riesgo" |
| P2 | Estadísticas por zona | Por semana: cuestionarios hechos, porcentaje con recomendación de prueba, casos con signos de alarma, reportes por tipo |
| P3 | Gestión de reportes | Lista y mapa de reportes con estados: recibido → verificado → atendido, o descartado con motivo |
| P4 | Serie del municipio | Histórico de casos del SIVIGILA, predicción del Modelo A y señales de la app en la misma gráfica |
| P5 | Exportar | CSV de estadísticas agregadas para informes |

El panel nunca muestra personas: solo conteos. Una zona con menos de 5 registros en el periodo aparece como "pocos datos", para que nadie pueda ser identificado.

### Fuera del alcance

Diagnóstico, declaración oficial de brote, prueba de laboratorio dentro de la app, chat con IA e identificación de personas.

## Arquitectura

La app ciudadana es offline-first: los modelos y las reglas corren en el teléfono, y la API solo se usa para descargar datos actualizados y recibir lo que la gente envía.

&#91;embedded content: arquitectura · 6 componentes, quién construye cada uno\]

Con internet, la app descarga el paquete del municipio y los modelos, y envía la cola de pendientes. Sin internet, todo el recorrido del ciudadano corre en el teléfono. El panel solo lee datos agregados de la API.

## Tecnologías (todas gratuitas)

Todo el proyecto se construye con herramientas gratuitas y se despliega en Render: la app y el panel como sitios estáticos y la API como servicio web.

| Capa | Tecnología | Para qué |
| --- | --- | --- |
| Modelos | Google Colab, Python 3, pandas, scikit-learn, matplotlib | Entrenar y evaluar el Modelo A y el Modelo B |
| Exportación de modelos | skl2onnx + onnxruntime (verificación) + joblib | Pasar cada modelo a **ONNX**, un formato que corre igual en Python y en el navegador |
| Pipeline de datos | Python (pandas, requests) en el repositorio. Descarga con `python scripts/download_data.py` (ya existe) y limpieza con un comando | Descargar por API, limpiar y unir SIVIGILA, clima, municipios, centros de salud y mapas. Los datos no se suben al repo |
| App móvil | **PWA**: React + Vite + TypeScript + Tailwind CSS | App instalable desde un enlace, en Android y iPhone |
| Offline en la app | vite-plugin-pwa (Workbox) + **Dexie.js** (IndexedDB) | Guardar la app, los modelos y los datos del municipio en el teléfono; cola de envío |
| Modelos en el teléfono | **onnxruntime-web** (WebAssembly) | Ejecutar el Modelo B (y el A con las respuestas del cuestionario) sin internet |
| Mapas | Leaflet + react-leaflet + teselas de OpenStreetMap + GeoJSON del DANE (MGN 2025) | Mapa de riesgo coroplético por departamento, municipio y comuna; centros de salud y reportes (requiere internet) |
| Panel de entidades | React + Vite + Recharts + react-leaflet + TanStack Query | Mapa, ranking, gráficas y gestión de reportes |
| API | **FastAPI** + Uvicorn + Pydantic v2 + SQLAlchemy 2 | Endpoints REST, sincronización y servir los modelos |
| Seguridad API | PyJWT + passlib (bcrypt) + slowapi | Inicio de sesión del panel, roles y límite de peticiones contra reportes masivos |
| Base de datos | **PostgreSQL** en Supabase (plan gratuito) o Neon | Reportes, cuestionarios anónimos, predicciones, centros y usuarios del panel |
| Pruebas | pytest + httpx (API), Vitest (app) | Chequeos automáticos que pide la rúbrica (C5) |
| Código e integración | GitHub (repositorio público) + GitHub Actions | Ejecutar las pruebas en cada cambio |
| Despliegue | **Render**: Static Site (app y panel) + Web Service (API) | Enlace público con HTTPS |
| Clima | NASA POWER (histórico de todos los municipios, sin clave), Open-Meteo (clima reciente en la API y validación) e IDEAM en datos.gov.co (contraste con estaciones) | Lluvia, temperatura y humedad por municipio |

**Por qué una PWA y no una app nativa:** se instala desde un enlace, así que el jurado la prueba en su celular sin tienda de apps. Un solo código sirve para Android, iPhone y computador, y funciona sin conexión con el service worker. Con una app nativa (Expo o Flutter) habría que compilar y repartir un APK, lo que no cabe en el tiempo del hackathon.

**Por qué ONNX:** el mismo archivo del modelo corre en la API (onnxruntime de Python) y en el teléfono (onnxruntime-web). Así la predicción offline y la online son idénticas, y la API no depende de la versión de scikit-learn de Colab.

**Cuidados con los planes gratuitos:**

- El servicio web gratuito de Render **se duerme tras unos 15 minutos sin uso** y la primera petición tarda cerca de un minuto. Antes de la demo hay que abrir la API para despertarla; la app no se ve afectada porque es estática y trabaja offline.
- La base PostgreSQL gratuita de Render vence pasado un tiempo; por eso conviene Supabase o Neon. Revisen las condiciones vigentes al crear la cuenta.
- El service worker y el GPS solo funcionan con HTTPS. Render lo da automáticamente.
- Open-Meteo es gratuito para uso no comercial, pero cobra cada petición larga como muchas llamadas: no alcanza para bajar años de clima de 1.100 municipios. Por eso el histórico sale de NASA POWER y Open-Meteo queda para las 4 últimas semanas en la API.

## Modelos de machine learning

Se entrenan dos modelos en Colab, se comparan contra alternativas más simples con la misma partición de datos y se exportan a ONNX para correr igual en la API y en el teléfono.

### Datos públicos

Todas las fuentes se consumen por API y se descargan con `python scripts/download_data.py` a `data/raw/`, que no se versiona. El catálogo completo está en [`AGENTS.md`](../AGENTS.md): IDs, columnas, consultas probadas y problemas conocidos. Las cifras son del 4-dic-2026.

| Fuente | Qué aporta | Modelo |
| --- | --- | --- |
| **SIVIGILA en datos.gov.co (INS)**, conteo semanal por municipio: `wns8-p38i` (2022–2024) y `84d4-vfax`, `xd2n-cu8j`, `qvnt-2igj`, `fhc4-jjti` (2017–2019 y 2021) | Casos de dengue (210), dengue grave (220) y muertes (580) por municipio y semana. 2024: 309.627 casos en 986 municipios | A |
| **OpenDengue v1.3** (LSHTM, GitHub) | Serie semanal por municipio de Colombia 2007–2022: 199.458 filas. **Cubre 2020, que no está en datos.gov.co** | A |
| **Casos individuales con síntomas** en datos.gov.co: Bucaramanga `qzc7-jbg3` (28.626 casos, 2015–2025), Tuluá `dq2k-gub9` (24.547, 2023–sep 2026), Casanare `3kuf-t86h` (2.010) | Ficha SIVIGILA completa: síntomas, signos de alarma, hospitalización y `clasfinal` (sin signos / con signos / grave) | B |
| [Bangladesh · Mendeley](https://data.mendeley.com/datasets/673swz9tb4) (697 positivos, 321 negativos) y [Ecuador · SISA/SISAL](https://openicpsr.org/openicpsr/project/115165/version/V2/view) | Casos **con y sin** dengue, con síntomas (no verificados en esta revisión) | B, solo si se mantiene la etiqueta "dengue / no dengue" |
| **NASA POWER** (sin clave). Open-Meteo e IDEAM (`s54a-sgyg`, `sbwg-7ju4`, `uext-mhny`) para validar | Lluvia, temperatura y humedad diarias por municipio desde 2007 | A |
| **NOAA ONI** | Índice de El Niño / La Niña. Último dato SON-2026: +2,73, El Niño fuerte | A |
| **IRCA** (INS, `nxt2-39c3`) y **emergencias UNGRD** (`rgre-6ak4`, `2343-nuqp`) | Calidad del agua por municipio (2007–2025) e inundaciones o sequía (2023–2025) | A (experimento) y perfil del territorio |
| DANE: DIVIPOLA (`gdxc-w37w`) y proyecciones de población (Excel, descarga manual) | Unir todo por código de municipio; incidencia | A |
| Open-Meteo Elevation API | Altitud de cada municipio | A |
| **REPS** (MinSalud, `c36g-9fc2`) | Sedes de prestadores por municipio, sin coordenadas. El script quita cédulas, correos y teléfonos | App |
| **Mapas del DANE** (MGN 2025, comunas y localidades, grilla de 1 km) | Polígonos para el mapa de riesgo | Mapa |

**Primera tarea del Modelo B: resuelta en parte.** Las bases colombianas que se pueden descargar por API (Bucaramanga, Tuluá, Casanare) solo traen **casos notificados**: no hay "descartados". Su `clasfinal` distingue la gravedad (sin signos de alarma, con signos de alarma, grave), no dengue frente a otra enfermedad. La base de Cali no se pudo revisar porque su portal respondió 502. Había dos caminos; **se eligió el 2** (ver "Modelo B"):

1. **Mantener "¿me hago la prueba?"** con la etiqueta negativa de Bangladesh o Ecuador, y declarar que es de otro país.
2. **Cambiar la pregunta a "¿mis síntomas indican riesgo de complicarse?"** (con signos de alarma o grave, frente a sin signos), entrenando con Bucaramanga y validando con Tuluá. Todo con datos de Colombia y validación externa entre ciudades. Hay que excluir las variables que se conocen después de la consulta (`pac_hos_`, `conducta`, plaquetas) para no meter fuga de información.

En Bucaramanga, `clasfinal` mezcla códigos (`1`, `2`, `3`) y texto (`DENGUE-89CON-89SIGNOS...`) según el año: hay que unificarlo primero. Ver `AGENTS.md`, sección A3.

### Modelo A · Probabilidad de brote en la zona

**Pregunta:** ¿qué tan probable es que este municipio tenga un brote en las próximas 2 a 4 semanas?

**Unidad:** municipio × semana epidemiológica, de 2007 a 2024. OpenDengue cubre 2007–2021 y SIVIGILA en datos.gov.co cubre 2022–2024; los años 2017–2021 del SIVIGILA sirven para contrastar. Como el canal endémico necesita 5 años previos, las etiquetas existen desde 2012.

**Etiqueta (definirla antes de entrenar y no cambiarla):** `brote = 1` si en alguna de las semanas t+2 a t+4 los casos superan el límite superior del canal endémico de esa semana, calculado solo con los 5 años anteriores (percentil 75), y hay al menos 3 casos. El mínimo de 3 casos evita que un solo caso en un municipio pequeño cuente como brote.

**Variables.** Cada una debe poder llenarse en la app, con o sin internet. Esa es la conexión entre el cuestionario del lugar y el modelo:

| Variable | En el entrenamiento | En la app con internet | En la app sin internet |
| --- | --- | --- | --- |
| `altitud_m` | Open-Meteo Elevation | Paquete del municipio | Paquete descargado |
| `pct_urbano` | DANE | Paquete del municipio | Respuesta urbano / rural (0,9 o 0,3) |
| `temp_normal` (promedio de la semana en años previos) | NASA POWER | Paquete | Paquete |
| `incid_hist_semana` (antecedentes: incidencia media de esa semana en los 5 años previos) | SIVIGILA | Paquete | Paquete |
| `anios_con_brote_5` (antecedentes) | SIVIGILA | Paquete | Paquete |
| `sem_sin`, `sem_cos` (temporada) | Semana epidemiológica | Fecha | Fecha del teléfono |
| `lluvia_2s`, `lluvia_4s` (mm acumulados, con rezago) | NASA POWER | API, que consulta Open-Meteo | Respuesta "nada / poca / normal / mucha" convertida al percentil 10 / 35 / 60 / 90 del municipio en esa época |
| `temp_2s`, `humedad_2s` | NASA POWER | API | Respuesta "menos / igual / más calor de lo normal" convertida al percentil 25 / 50 / 75 |
| `oni` (El Niño / La Niña, nacional) | NOAA | Paquete | Paquete (último valor descargado) |

**Ojo con el clima:** NASA POWER tiene una resolución de unos 55 km. En montaña sesga la temperatura absoluta: en Cali da unos 17 °C cuando la real ronda los 24 °C. Por eso conviene usar variables **relativas al municipio** (anomalía frente a su normal, percentiles), que además son las que la app traduce desde el cuestionario. En la API, Open-Meteo y NASA POWER dan valores distintos: hay que convertir ambos a percentil del municipio antes de pasarlos al modelo.

El **paquete del municipio** es un JSON pequeño con las variables fijas y la tabla de percentiles de lluvia y temperatura por mes. Lo prepara el pipeline de datos y la app lo descarga para trabajar offline.

**Lo que no entra al modelo, y por qué:**

- **Casos recientes:** los microdatos públicos del SIVIGILA se publican con meses de retraso, así que la app no los tendría en tiempo real. Igual se entrena una versión *con* casos recientes como experimento, para mostrar en C3 cuánto aportarían si una secretaría conectara su flujo semanal.
- **Entorno del hogar** (agua almacenada, llantas, basura): no hay datos históricos de brotes con esas variables. Alimentan el motor de reglas de precauciones y un ajuste documentado: con 3 o más factores de entorno, el nivel sube un escalón. Se presenta como regla, no como IA.
- **"Sé de casos cerca":** sube el nivel un escalón por regla.

**Validación temporal (nunca aleatoria):** entrenar con 2012 a 2021 (las variables de antecedentes usan desde 2007), elegir hiperparámetros y umbral con 2022, y probar una sola vez con 2023 y 2024. Ninguna variable puede usar datos posteriores a la semana t. 2020 es año COVID, con subregistro: reportar las métricas con y sin ese año. En 2022 OpenDengue y SIVIGILA se solapan: usar SIVIGILA y documentar la diferencia como chequeo de calidad.

**Alternativas a comparar:**

1. **Canal endémico (lo que se hace hoy):** alerta cuando los casos de la semana actual ya superan el límite. Es la referencia de C1.
2. **Persistencia estacional:** predice brote si hubo brote en la misma semana del año anterior.
3. **Regresión logística** con escalado y `class_weight='balanced'`.
4. **Random Forest** con `class_weight='balanced'`, `max_depth` ≤ 12 y ≤ 200 árboles, para que el ONNX pese menos de 5 MB.
5. **SVM con kernel RBF**, escalado dentro de un `Pipeline` y probabilidades con `CalibratedClassifierCV`.

**Métricas:** recall (brotes detectados), precisión, F1, PR-AUC (mejor que ROC-AUC con pocos brotes), Brier score y curva de calibración (porque la app muestra la probabilidad), **semanas de anticipación** frente al canal endémico y falsas alarmas por municipio y año. Todas también por tamaño de municipio.

**Umbral y niveles:** se fijan en 2022 buscando recall ≥ 0,80 y no se tocan al probar. Propuesta inicial: bajo < 0,20 ≤ medio < 0,50 ≤ alto.

**Explicación para el usuario:** los 3 factores mostrados son las variables cuyo valor más se aleja de lo normal del municipio, ponderadas por la importancia global del modelo (importancia por permutación). Es fácil de calcular en el teléfono y se aclara que son asociaciones, no causas.

### Modelo B · Prioridad de consulta (riesgo de complicarse)

**Decisión tomada (4-dic):** camino 2 de "Datos públicos". Los datos públicos solo traen casos de dengue, sin personas sin dengue, así que el modelo **no estima si alguien tiene dengue**. Para quien no tiene signos de alarma, estima la probabilidad de que su caso evolucione a **dengue con signos de alarma o grave** (`clasfinal` 2 o 3 frente a 1). Se entrena con Bucaramanga y se valida con Tuluá. Resultado (versión 2.0.0, Carol): se eligió una red neuronal cuyos pesos salen del 15 % más antiguo de Tuluá, con imputación y escalado de Bucaramanga. Por eso la prueba en Tuluá (85 % más reciente) es temporal, no externa entre ciudades. Mejora poco a la regla de grupos de riesgo OPS (F1 0,61 frente a 0,60 en Tuluá) y en Bucaramanga detecta menos que la regla (sensibilidad 0,70 frente a 0,79). Detalle en `ml/README.md`.

**Orden en la app:**

1. **Signos de alarma (reglas OPS, sin modelo):** dolor abdominal intenso, vómito persistente, sangrado de encías o nariz, somnolencia o irritabilidad, mareo al ponerse de pie, dificultad para respirar. Si hay uno, o la respuesta es "no sé", el resultado es **"Ve a urgencias ahora"** y no se consulta el modelo.
2. **Recomendación de prueba (regla OPS):** fiebre + al menos 2 síntomas típicos (dolor de cabeza o detrás de los ojos, dolor muscular o de articulaciones, manchas en la piel) → la app recomienda hacerse la prueba de dengue en un centro de salud.
3. **Modelo B (prioridad):** si no hubo signos de alarma, se ejecuta `modelo_sintomas.onnx`. Si la probabilidad es ≥ `umbrales.prioridad_hoy` del JSON, el resultado es "consulta hoy"; si no, "consulta y vigila los signos de alarma".
4. **Reglas que suben el resultado a "consulta hoy"** aunque el modelo dé un valor bajo: embarazo, menor de 1 año o mayor de 65.

| Nivel | Cuándo | Mensaje |
| --- | --- | --- |
| `urgencias` | Signo de alarma o "no sé" en uno (regla) | "Ve a urgencias ahora" + centros y línea 123 |
| `consulta_hoy` | Probabilidad ≥ `umbrales.prioridad_hoy`, o embarazo, menor de 1 año o mayor de 65 | "Consulta hoy en un centro de salud" |
| `consulta_vigila` | El resto | "Consulta y vigila los signos de alarma; si aparece uno, ve a urgencias" |

La recomendación de prueba (paso 2) se muestra junto al nivel cuando aplica. Ningún texto dice "tienes dengue". Todo resultado aclara que **no es un diagnóstico** y recuerda no tomar ibuprofeno, naproxeno ni aspirina.

**Variables (10), en el orden del campo `variables` de `modelo_sintomas.json`:**

| Pregunta en la app | Variable | Valor |
| --- | --- | --- |
| ¿Tienes o tuviste fiebre? | `fiebre` | 1 sí · 0 no |
| ¿Dolor de cabeza? | `cefalea` | 1 / 0 |
| ¿Dolor detrás de los ojos? | `dolrretroo` | 1 / 0 |
| ¿Dolor en los músculos? | `malgias` | 1 / 0 |
| ¿Dolor en las articulaciones? | `artralgia` | 1 / 0 |
| ¿Manchas o puntos rojos en la piel? | `erupcionr` | 1 / 0 |
| ¿Diarrea? | `diarrea` | 1 / 0 |
| ¿Hace cuántos días empezaron los síntomas? | `dias_enfermedad` | 0 a 30 |
| Edad | `edad` | años (6 meses = 0.5) |
| Sexo | `sexo_f` | 1 mujer · 0 hombre |

- Vómito, dolor abdominal y sangrado **no entran al modelo**: solo se usan en el paso 1.
- Un "no sé" en estas 10 preguntas se envía como `NaN` (el modelo lo rellena). En los signos de alarma, en cambio, "no sé" cuenta como sí.
- El vector va en `float32`, forma `[1, 10]`, al input cuyo nombre está en `entrada_onnx` del JSON. La salida es un arreglo de probabilidades; se usa la columna 1.
- Prueba de paridad contra `casos_prueba_sintomas.json`: diferencia menor a 0,0001.
- Se excluyen las variables que se conocen después de la consulta (`pac_hos_`, `conducta`, `con_fin_`, plaquetas, hematocrito) para no meter fuga de información.

**Alternativas a comparar:**

1. **Regla OPS sola** (fiebre + 2 síntomas típicos): la referencia de hoy.
2. **Regresión logística** calibrada: interpretable, recomendada si empata.
3. **Random Forest.**
4. **SVM RBF** calibrada.

**Métricas:** **sensibilidad** para los casos que se complican (un falso negativo deja sin consulta prioritaria a quien la necesitaba), especificidad, ROC-AUC y Brier. El plan era validación externa Bucaramanga → Tuluá; el modelo elegido usa datos de Tuluá, así que en Tuluá la prueba es temporal y la comparación entre ciudades queda en Bucaramanga (ver `ml/README.md`). El umbral `prioridad_hoy` se elige en validación.

**Expectativa honesta:** con síntomas solos, anticipar la complicación es difícil, y Tuluá no tiene casos graves (`3`). Por eso el resultado es una prioridad de consulta, nunca un diagnóstico.

### Exportación y uso de los modelos en la app y la API

Por cada modelo, Colab entrega 3 archivos a la carpeta `ml/export/` del repositorio:

| Archivo | Contenido |
| --- | --- |
| `modelo_riesgo.onnx`, `modelo_sintomas.onnx` | El pipeline completo (escalado + modelo) exportado con skl2onnx, opción `zipmap=False` para que la salida sea un arreglo de probabilidades |
| `modelo_*.json` | Versión, fecha de corte de datos, orden exacto de variables, umbrales, niveles, importancias y métricas de test |
| `casos_prueba_*.json` | 20 entradas con su probabilidad esperada, para verificar la paridad |

- **En el teléfono:** la app descarga el ONNX y el JSON la primera vez y los guarda. Para predecir arma el vector en el orden del JSON, lo pasa a `onnxruntime-web` y lee la probabilidad de la clase 1. No necesita internet.
- **En la API:** carga los mismos ONNX con `onnxruntime` de Python. Expone las mismas predicciones para el modo online y calcula cada semana la predicción de todos los municipios, que el panel muestra.
- **Paridad:** una prueba en la app y otra en la API comparan sus salidas con `casos_prueba_*.json`; la diferencia debe ser menor a 0,0001.
- **Versión:** cada resultado guardado lleva la versión del modelo y de las reglas, para reconstruirlo después.

## Mapa de riesgo

Un mapa de Colombia que baja por niveles, en el panel (P1) y en la app (F5, con internet). Muestra **dónde** está el riesgo del Modelo A y, dentro de las ciudades, **a quién** afectaría más.

### Qué se pinta en cada nivel

| Nivel | Polígonos | Qué se pinta | De dónde sale |
| --- | --- | --- | --- |
| País | 33 departamentos (MGN 2025) | Riesgo promedio ponderado por población, casos del año e incidencia | Modelo A + SIVIGILA + DANE |
| Departamento | 1.122 municipios (MGN 2025) | Probabilidad de brote (semáforo), casos recientes, lluvia de 4 semanas frente a lo normal, IRCA | Modelo A + SIVIGILA + clima + IRCA |
| Ciudad | 466 comunas o localidades de 53 ciudades (DANE) | Vulnerabilidad (pobreza multidimensional por manzana, agregada) y población; reportes y cuestionarios de la app agregados | DANE + datos propios de la app |
| Ciudad, detalle | Celdas de 1 km² con población (grilla DANE) | Población expuesta = personas de la celda × riesgo del municipio | DANE + Modelo A |

**Lo que el mapa no hace, y se dice así en la presentación:** no hay casos de dengue públicos por comuna, barrio o manzana para todo el país. El riesgo **se predice por municipio**. Por debajo de ese nivel, el mapa muestra vulnerabilidad y exposición, no casos predichos. La única señal submunicipal propia son los reportes y cuestionarios de la app, siempre agregados.

### Datos geoespaciales

- **Departamentos, municipios y comunas:** los descarga el script a `data/raw/geo/*.geojson` desde el servidor ArcGIS del DANE. Vienen en WGS84 y simplificados a unos 200 m: el de municipios pesa 3 MB. La llave es el código DIVIPOLA (`MPIO_CDPMP`), la misma de todos los datos.
- **Cruce verificado:** los casos del SIVIGILA cruzan con los polígonos después de normalizar el código con `zfill(5)` y quitar los casos ocurridos en el exterior (códigos `01xxx`). Solo dos municipios cambiaron de código: Belén de Bajirá (`27086`) y Mapiripana (`94663`).
- **Grilla de 1 km y pobreza por manzana:** se piden por municipio al mismo servidor del DANE, solo para las ciudades de la demo.
- **Barrios:** no hay capa nacional. Bogotá tiene GeoJSON abierto; Cali y Medellín requieren descarga manual. Quedan para después del hackathon.
- Detalle de capas, campos y URLs en [`AGENTS.md`](../AGENTS.md), sección G.

### Cómo se construye

- El pipeline genera **un GeoJSON por nivel ya simplificado** (`departamentos.geojson`, `municipios.geojson`, `comunas.geojson`), que se publica como archivo estático junto al panel y la app. No pasa por la API, que en el plan gratuito de Render es lenta.
- La API solo devuelve **valores por código** (`GET /v1/mapa/riesgo?nivel=&semana=`), y el navegador los une al GeoJSON por código DIVIPOLA. Así el mapa se actualiza cada semana sin regenerar geometrías.
- **Leaflet + react-leaflet**, coroplético con 3 niveles (bajo, medio, alto) más gris para "sin datos" o "pocos datos". Al hacer clic en un departamento se cargan sus municipios; al hacer clic en una ciudad con comunas, sus comunas.
- **Accesibilidad:** el color nunca va solo. La leyenda lleva texto y el clic abre una ficha con el nivel escrito y la fecha del dato.
- **Privacidad:** reportes y cuestionarios se agregan a comuna o municipio, nunca a punto. Una zona con menos de 5 registros aparece como "pocos datos".
- **Offline:** el mapa necesita internet por las teselas. El GeoJSON del departamento del usuario puede ir en el paquete offline para pintar su municipio sin fondo de mapa, como extra si sobra tiempo.

## API web: entidades y endpoints

La API en FastAPI maneja 10 entidades en PostgreSQL y expone 3 grupos de endpoints: públicos para la app, privados para el panel y de administración.

### Entidades de la base de datos

| Entidad | Campos principales | Notas |
| --- | --- | --- |
| `Municipio` | `cod_divipola` (PK), nombre, departamento, lat, lon, altitud\_m, poblacion, pct\_urbano | Catálogo; lo carga el pipeline |
| `PaqueteMunicipio` | cod\_divipola, version, json (variables fijas + percentiles de clima), actualizado\_en | Lo que la app descarga para trabajar offline |
| `PrediccionRiesgo` | id, cod\_divipola, semana\_epi, anio, horizonte, probabilidad, nivel, factores (JSON), version\_modelo, emitida\_en | Predicción semanal del Modelo A para el panel y la app |
| `EvaluacionLugar` | id (UUID del teléfono), cod\_divipola, celda\_geo, creado\_en, respuestas (JSON), probabilidad, nivel, version\_modelo | Anónima; solo con consentimiento |
| `TestSintomas` | id (UUID), cod\_divipola, celda\_geo, creado\_en, rango\_edad, sintomas (JSON de sí/no), dias\_fiebre, signo\_alarma, nivel, probabilidad, version\_modelo, version\_reglas | Anónimo; edad en rangos, nunca exacta |
| `ReporteComunitario` | id (UUID), tipo (`casos_en_zona`, `criadero`, `fumigacion_pendiente`), cod\_divipola, celda\_geo, descripcion (≤ 280 caracteres), creado\_en, estado, motivo\_estado, confirmaciones | Estados: recibido, verificado, atendido, descartado |
| `CentroSalud` | id, nombre, cod\_divipola, direccion, telefono, lat, lon, tipo, tiene\_urgencias, fuente | De REPS u OpenStreetMap |
| `Precaucion` | id, texto, nivel\_minimo, condiciones (JSON), contraindicaciones (JSON), prioridad, fuente | Catálogo del motor de reglas; también va en el paquete offline |
| `UsuarioEntidad` | id, email, hash\_clave, rol (`entidad`, `admin`), entidad, departamento, municipios (lista) | Solo para el panel |
| `Auditoria` | id, usuario, accion, objeto, fecha | Cambios de estado y exportaciones |

**`celda_geo`:** la ubicación se guarda redondeada a una cuadrícula de unos 1 km (lat y lon con 2 decimales), nunca la coordenada exacta. Para el panel también hay una vista agregada, `estadistica_zona_semana`, que la API calcula con SQL.

### Endpoints

| Método | Ruta | Quién | Para qué |
| --- | --- | --- | --- |
| GET | `/v1/salud` | Todos | Comprobar que la API está viva (y despertarla en Render) |
| GET | `/v1/municipios` | App | Lista de municipios para el selector |
| GET | `/v1/municipios/{cod}/paquete` | App | Paquete offline: variables, percentiles, predicción vigente, precauciones y centros |
| GET | `/v1/modelos/manifiesto` | App | Versiones vigentes y URL de cada ONNX y JSON |
| GET | `/v1/clima/{cod}/reciente` | App | Lluvia y temperatura de las 4 últimas semanas (la API consulta Open-Meteo y guarda en caché 24 h) |
| POST | `/v1/riesgo/evaluar` | App en línea | Modelo A con datos reales de clima + reglas de entorno |
| POST | `/v1/sintomas/evaluar` | App en línea | Reglas OPS + Modelo B |
| GET | `/v1/centros?lat=&lon=&radio_km=` | App | Centros cercanos ordenados por distancia |
| POST | `/v1/sync` | App | Lote de evaluaciones, tests y reportes pendientes; responde los ids aceptados |
| POST | `/v1/auth/login` | Panel | Devuelve un JWT con rol y municipios permitidos |
| GET | `/v1/mapa/riesgo?nivel=departamento\|municipio\|comuna&semana=` | App y panel | Valor por código (riesgo, nivel, casos, fecha del dato) para pintar sobre el GeoJSON estático. A nivel comuna solo devuelve agregados de la app y vulnerabilidad |
| GET | `/v1/panel/ranking?depto=&semana=` | Entidad | Zonas ordenadas por prioridad, con el criterio |
| GET | `/v1/panel/zonas/{cod}/serie` | Entidad | Casos históricos, predicciones y señales de la app por semana |
| GET | `/v1/panel/estadisticas?cod=&desde=&hasta=` | Entidad | Conteos agregados de tests y reportes (oculta grupos menores de 5) |
| GET | `/v1/panel/reportes?cod=&estado=` | Entidad | Reportes para revisar |
| PATCH | `/v1/panel/reportes/{id}` | Entidad | Cambiar el estado, con motivo obligatorio |
| GET | `/v1/panel/exportar.csv` | Entidad | Descargar estadísticas agregadas |
| POST | `/v1/admin/predicciones/recalcular` | Admin | Recalcular la predicción semanal de todos los municipios |

FastAPI genera la documentación en `/docs` (Swagger), que sirve de contrato entre equipos y de evidencia para C5.

### Reglas de la API

- **Idempotencia:** el teléfono crea el UUID de cada registro; `/v1/sync` hace `INSERT … ON CONFLICT (id) DO NOTHING`, así un reenvío nunca duplica.
- **Validación:** Pydantic rechaza campos de más; si alguien envía nombre, documento o teléfono, se rechaza.
- **Límite de peticiones:** 30 envíos por minuto por IP con slowapi, contra reportes masivos falsos.
- **CORS:** solo los dominios de la app y del panel en Render.
- **Roles:** un usuario `entidad` solo ve sus municipios; `admin` gestiona usuarios y recalcula predicciones.
- **Reportes:** se muestran separados de los casos confirmados y no alimentan el modelo hasta ser verificados.

## Funcionamiento offline y sincronización

Después de abrirla una vez con internet y elegir el municipio, la app hace sus 6 funciones sin conexión y envía lo pendiente cuando vuelve la señal.

### Qué se guarda en el teléfono

| Qué | Dónde | Cuándo se actualiza |
| --- | --- | --- |
| La app (HTML, JS, CSS, íconos) | Cache Storage, vía service worker (Workbox) | Al publicar una versión nueva |
| `modelo_riesgo.onnx`, `modelo_sintomas.onnx`, sus JSON y el motor de onnxruntime-web (WASM) | Cache Storage (precache) | Cuando el manifiesto trae otra versión |
| Reglas OPS y catálogo de precauciones (JSON versionado) | Cache Storage | Con la app |
| Paquete del municipio (variables, percentiles, predicción vigente con su fecha, centros de salud) | IndexedDB (Dexie), tabla `paquetes` | Al abrir la app con internet, si tiene más de 24 h |
| Resultados y reportes del usuario | IndexedDB, tablas `evaluaciones`, `tests`, `reportes` con campo `estado_sync` | Se crean offline |

### Cómo funciona la sincronización

1. Cada registro nace en el teléfono con un UUID, la fecha y `estado_sync = 'pendiente'`. Si el usuario no dio consentimiento, queda `'local'` y nunca se envía.
2. La app intenta enviar al abrirse, al recibir el evento `online` del navegador y cuando el usuario pulsa **"Enviar ahora"**.
3. Envía los pendientes en lotes de hasta 50 a `POST /v1/sync`.
4. La API inserta con `ON CONFLICT (id) DO NOTHING` y responde la lista de ids aceptados.
5. La app marca esos registros como `'enviado'`. Si falla la red, quedan pendientes y se reintenta con espera creciente (1, 2, 4… hasta 60 s).
6. La pantalla muestra siempre cuántos registros faltan por enviar.

### Reglas

- **No depender de Background Sync:** esa API del navegador no está en Safari de iPhone, así que el envío se dispara al abrir la app y con el botón.
- **Todo dato muestra su fecha:** "Riesgo calculado el 30 de noviembre". Si tiene más de 14 días, la app lo advierte.
- **Sin conflictos de edición:** los registros solo se crean, no se editan desde el teléfono. Los cambios de estado de un reporte los hace el panel.
- **Mapa:** las teselas de OpenStreetMap necesitan internet. Offline se muestra la lista de centros con distancia calculada en el teléfono (fórmula del haversine).
- **Ubicación sin internet:** el GPS funciona sin datos móviles. La app elige el municipio más cercano comparándolo con las coordenadas de DIVIPOLA guardadas.
- **Borrar mis datos:** un botón elimina todo lo guardado en el teléfono, porque puede ser compartido.
- **Instalar no es opcional:** "offline" exige abrir la app una vez con internet. La línea 123 depende de la red telefónica, no de la app.

### Prueba de aceptación

Con el teléfono en modo avión: abrir la app, hacer un cuestionario de lugar, uno de síntomas y un reporte; ver "3 pendientes"; quitar el modo avión; ver "0 pendientes"; y confirmar en el panel que los 3 registros llegaron una sola vez.

## Privacidad, anonimato y mensajes de no diagnóstico

Los datos de salud son sensibles según la Ley 1581 de 2012, así que la app no pide identidad, guarda lo mínimo y solo envía con consentimiento explícito.

- **Sin identidad:** sin registro, nombre, documento, teléfono ni correo. No hay cuenta para el público.
- **Consentimiento:** casilla sin marcar antes de enviar: "Acepto compartir mis respuestas de forma anónima para que las entidades de salud vean cuántos casos sospechosos hay en mi zona". Si no se marca, todo funciona igual y nada sale del teléfono.
- **Mínimo necesario:** edad en rangos (0–4, 5–14, 15–44, 45–64, 65+), ubicación en celdas de unos 1 km, sin dirección.
- **Sin rastreo:** no hay identificador fijo de dispositivo. Cada registro tiene su propio UUID aleatorio, así que dos tests no se pueden ligar a la misma persona.
- **Panel sin personas:** solo conteos, y los grupos con menos de 5 registros se muestran como "pocos datos".
- **Menores:** el cuestionario sobre un niño lo responde un adulto, y el texto lo dice.

### Mensajes obligatorios en la app

| Dónde | Texto |
| --- | --- |
| Inicio del cuestionario de síntomas | "Esta herramienta no diagnostica dengue. Según tus respuestas te diremos si es recomendable que te hagas la prueba en un centro de salud." |
| Todo resultado | "Esto no es un diagnóstico. Solo una prueba de laboratorio hecha por personal de salud confirma el dengue." |
| Todo resultado | "No tomes ibuprofeno, naproxeno ni aspirina. Para la fiebre, solo acetaminofén y mucho suero oral." |
| Resultado urgente | "Ve a urgencias ahora. Si no puedes llegar, llama al 123." |
| Riesgo de brote | "Es una estimación con datos públicos, no una declaración oficial de brote." |

**Regulación:** el INVIMA indica que un software puede considerarse dispositivo médico según su finalidad. Por eso en el hackathon el cuestionario de síntomas se demuestra con casos ficticios, se presenta como orientación para buscar la prueba y no se usa con pacientes reales sin revisión clínica y jurídica.

## División del trabajo (6 personas)

Cada persona es dueña de una carpeta del repositorio, de una rama de trabajo y de un entregable con hora. Las piezas se conectan por los contratos de la sección siguiente.

**El plan hora por hora de cada persona** (tareas por bloque, entregas, dependencias y criterio de "listo") está en [`docs/tareas.md`](tareas.md). Esta sección resume el rol de cada quien.

| Equipo | Persona | Rol | Carpeta | Entrega principal |
| --- | --- | --- | --- | --- |
| Machine learning | **Carol Mosquera** | Modelos A y B (Colab) | `ml/` | ONNX + JSON + métricas de los dos modelos |
| Web | **José David Rodríguez** | Datos y API núcleo | `scripts/`, `data_pipeline/`, `backend/` | Pipeline de datos, reporte de calidad, base de datos, API desplegada con sync y modelos |
| Web | **María Juliana Marín** | Panel de entidades, mapa y presentación | `frontend/panel/`, `backend/` (endpoints del panel y del mapa), `README.md` | Panel desplegado con el mapa de riesgo, prueba de punta a punta, README y diapositivas |
| Móvil | **Juan José Contreras** | App: pantallas y recorrido | `frontend/app/src/pages/`, `frontend/app/src/components/` | Todas las pantallas del ciudadano, incluidos centros, reportes y el mapa de la app |
| Móvil | **Isabella Cuervo** | App: reglas, modelos en el teléfono y textos | `frontend/app/src/logic/` | Motor de reglas OPS y de precauciones, modelos ONNX en el teléfono, mensajes obligatorios y pruebas Vitest |
| Móvil | **Luis Cadena** | App: offline, sincronización y despliegue | `frontend/app/src/offline/`, configuración PWA | Modo avión funcionando, sync sin duplicados, GPS y app desplegada |

**Por qué así:**
- La parte de datos (C2, 20 % de la nota) queda con José David porque ya hizo el script de descarga y es Python, igual que la API.
- Los endpoints del panel y del mapa (`/v1/panel/*`, `/v1/mapa/*`) los hace María Juliana, porque ella los consume. José David hace el núcleo: base de datos, sync, modelos y despliegue.
- Las 2 personas de app que planteaba el plan original se reparten entre 3: pantallas, lógica y offline.

```
repo/
  AGENTS.md          contexto completo del proyecto + catálogo de datos (lo leen personas y agentes de IA)
  CLAUDE.md          apunta a AGENTS.md
  scripts/           download_data.py (descarga todo por API) + requirements.txt
  data/              raw/ y processed/: NO se versionan, cada quien los genera con el script
  ml/                notebooks de Colab + export/ (ONNX, JSON, casos de prueba)       -> Carol
  data_pipeline/     limpieza, unión, reporte_calidad.md, paquetes y GeoJSON          -> José David
  backend/           API FastAPI, modelos SQL, tests/                                 -> José David + María Juliana
  frontend/app/      PWA React del ciudadano                                          -> Juan José, Isabella, Luis
  frontend/panel/    React del panel de entidades                                     -> María Juliana
  docs/              este documento, guía del reto, contratos.md
  README.md
```

**Antes de empezar, todos:** `pip install -r scripts/requirements.txt` y `python scripts/download_data.py`. La primera vez tarda unos 15–20 minutos por el clima; con `--max-municipios 20` hay una prueba rápida. Luego cada quien crea su rama desde `develop` (ver "Flujo de trabajo con Git").

### Carol Mosquera · Modelos de ML (Colab)

**Objetivo:** entrenar, comparar y exportar el Modelo A (brote) y el Modelo B (síntomas).

- **Primeros 30 min:** publicar en `docs/contratos.md` la lista final de variables de cada modelo, con nombre, tipo, unidad y orden. Es lo que la app (Isabella) y la API (José David) necesitan para avanzar.
- **Modelo B primero** (sus datos ya están en `data/raw/casos_*.csv`): camino 2, prioridad de consulta (ver "Modelo B"). Unificar `clasfinal`, armonizar columnas, entrenar las 4 alternativas y exportar una **versión 0** a las 20:00, aunque no sea la mejor.
- **Modelo A** con `municipio_semana.csv` de José David: etiqueta de brote, partición temporal (entrenar 2012–2021, umbral en 2022, test 2023–2024) y 5 alternativas. Mientras llega, se puede empezar con `sivigila_2022_2024.csv` y `opendengue_colombia.csv` de `data/raw/`.
- **Exportar** cada modelo como ONNX (`zipmap=False`), JSON de metadatos y `casos_prueba_*.json`, en `ml/export/`. Verificar con `onnxruntime` en Colab que el ONNX da lo mismo que scikit-learn.
- **Para la presentación (a María Juliana):** tabla de métricas por alternativa, gráfica de semanas de anticipación frente al canal endémico, curva de calibración y tabla de "dónde falla cada una".

**Detalles importantes:**

- Nunca partición aleatoria en el Modelo A, y ninguna variable puede ver el futuro. Un brote mal etiquetado o con fuga de datos invalida C3.
- Las variables deben poder llenarse desde el cuestionario: si una variable no se puede preguntar ni descargar, no entra.
- Guardar las versiones de las librerías (`pip freeze`) y una semilla fija. El cuaderno debe correr de principio a fin. Subir el `.ipynb` a `ml/` en la rama de Carol.
- Si el modelo no le gana a la referencia, se dice; ese hallazgo también cuenta en C3.

### José David Rodríguez · Datos, base de datos y API núcleo

**Objetivo:** que los datos se descarguen, limpien y unan con dos comandos (`python scripts/download_data.py` y `python -m data_pipeline.run`), verificables por otra persona (C2 nivel 5), y que la API esté desplegada con la base de datos, la sincronización y los modelos.

**Datos:**
- **La descarga ya está hecha:** `scripts/download_data.py` baja 15 fuentes a `data/raw/`, valida columnas y reanuda si se corta. Si se suma una fuente, se agrega ahí y en `AGENTS.md`.
- Unir la serie municipio × semana epidemiológica de dengue:
  - OpenDengue 2007–2021, cruzando por nombre de departamento y municipio contra DIVIPOLA.
  - SIVIGILA 2022–2024, con `zfill(5)` al código y sin los `01xxx` del exterior.
  - Contrastar 2017–2021 contra el SIVIGILA de esos años.
  - **Rellenar con 0 las semanas sin casos**: las fuentes solo traen semanas con casos.
- Clima diario de NASA POWER agregado a semana epidemiológica (lluvia acumulada, temperatura media, humedad). Comparar contra Open-Meteo e IDEAM en 3 a 5 municipios y documentar el sesgo.
- DIVIPOLA, población del DANE (Excel manual), altitud, ONI, IRCA y emergencias. Unir todo por código DIVIPOLA de 5 dígitos.
- Centros de salud del REPS para los municipios de la demo. No trae coordenadas: geocodificar o tomar de OpenStreetMap.
- Generar `paquete_{cod}.json` por municipio: variables fijas, percentiles de lluvia y temperatura por mes y centros.
- **GeoJSON del mapa:** `departamentos`, `municipios` y `comunas` a partir de `data/raw/geo/`, solo con código y nombre, para María Juliana y Juan José.
- `reporte_calidad.md`: nulos, duplicados, códigos inválidos, semanas faltantes, municipios que no cruzan por nombre, los dos códigos que cambiaron (27086 y 94663) y la mezcla de códigos en `clasfinal`. Para cada caso, la decisión tomada y cuántas filas afecta. Comparar los totales anuales con los del INS: 2022–2024 ya cuadran exactos.
- **Entrega a Carol:** `municipio_semana.csv` con casos y clima.

**API núcleo:**
- **Primero:** API mínima desplegada en Render con `/v1/salud` y Swagger, conectada a PostgreSQL (Supabase o Neon). Desplegar temprano evita sorpresas a las 3 a.m.
- Tablas con SQLAlchemy y script de carga de municipios, paquetes, centros y precauciones desde el pipeline.
- Endpoints públicos de la app: `/v1/municipios`, `/paquete`, `/modelos/manifiesto`, `/clima/{cod}/reciente`, `/centros` y `/v1/sync` idempotente.
- Cargar los ONNX con `onnxruntime` y exponer `/riesgo/evaluar` y `/sintomas/evaluar`. Hasta que lleguen los modelos reales, usar un modelo falso que devuelva 0,5.
- `/v1/auth/login` con JWT y roles (lo usa María Juliana para sus endpoints).
- Pruebas con pytest: sync sin duplicados, rechazo de campos personales, paridad con `casos_prueba_*.json`.

**Detalles importantes:**

- Los códigos DIVIPOLA pierden el 0 inicial en Excel o pandas: leerlos siempre como texto con `zfill(5)`.
- La semana epidemiológica no es la semana ISO; usar la del SIVIGILA, o la librería `epiweeks`, de forma consistente.
- Si el tiempo no alcanza, limitar el Modelo A a uno o dos departamentos (por ejemplo, Valle del Cauca) y decirlo.
- El único paso manual es la población del DANE; el script imprime de dónde bajarla. El README lo repite.
- Variables secretas (URL de la base, clave del JWT) en las variables de entorno de Render, nunca en el repositorio. CORS solo para los dominios de la app y del panel.
- Fijar versiones en `requirements.txt`, incluida `onnxruntime`. Abrir `/v1/salud` 5 minutos antes de presentar porque el plan gratuito se duerme.

### María Juliana Marín · Panel de entidades, mapa de riesgo y presentación

**Objetivo:** el panel del sistema de triage con el mapa de Colombia, y que todo el producto se vea funcionando ante el jurado.

- **Endpoints del panel en `backend/`** (sobre la base y el login de José David):
  - `/v1/panel/ranking`, `/zonas/{cod}/serie`, `/estadisticas`, `/reportes` (GET y PATCH) y `/exportar.csv`.
  - `/v1/mapa/riesgo`.
  - La vista `estadistica_zona_semana`, que oculta grupos de menos de 5.
  - Pruebas pytest de permisos por rol.
- **Panel en React** (`frontend/panel/`):
  - Inicio de sesión.
  - **Mapa de riesgo por niveles** (país → departamento → municipio → comuna, ver sección "Mapa de riesgo").
  - Ranking con su criterio, estadísticas por semana y serie del municipio (casos, predicción y señales).
  - Gestión de reportes con cambio de estado y motivo.
- Mientras llegan las predicciones reales, pintar el mapa con los casos de 2024 de `data/raw/sivigila_2022_2024.csv` y los GeoJSON de `data/raw/geo/`, que ya están disponibles.
- Datos de demostración rotulados como simulados (reportes y tests ficticios) para que el panel no esté vacío.
- Desplegar el panel en Render como Static Site, con un usuario de demostración para el jurado.
- **Prueba de punta a punta** (el sábado en la mañana): la prueba en modo avión de la sección offline, con una persona que no participó en el desarrollo. Anotar fallas y repartirlas.
- **README:** qué hace, para quién, arquitectura, cómo ejecutar cada parte, enlaces desplegados, cómo reproducir los datos y los modelos, limitaciones.
- **Presentación de 6 minutos** y un video de respaldo de la demo por si falla el wifi. Ensayo cronometrado con alguien externo. Todos aportan su parte; María Juliana integra.

**Detalles importantes:**

- El panel no muestra registros individuales; usar solo los endpoints agregados.
- Mostrar siempre la fecha de corte de cada dato y marcar los datos simulados como simulados.
- La leyenda del mapa por debajo del municipio dice "vulnerabilidad" o "población expuesta", no "riesgo predicho".
- En la presentación, mostrar una sola historia completa en vez de todas las pantallas: lugar → riesgo → precauciones → síntomas → recomendación → reporte → panel con mapa.

### Juan José Contreras · App: pantallas y recorrido del ciudadano

**Objetivo:** el recorrido del ciudadano en la PWA, pensado para celular de gama baja y lenguaje claro.

- Montar el proyecto `frontend/app/` (React + Vite + TypeScript + Tailwind), las rutas y la navegación. **Es lo primero, porque Isabella y Luis trabajan encima.**
- Pantallas:
  - Inicio (elegir municipio o usar GPS) y cuestionario del lugar.
  - Resultado de riesgo con semáforo, frecuencia y 3 factores, y lista de precauciones.
  - Cuestionario de síntomas, una pregunta por pantalla, y resultado con la recomendación de prueba.
  - Reportar (tipo, descripción corta y consentimiento).
  - Centros cercanos: lista por distancia y mapa Leaflet en línea, con botón "Cómo llegar" que abre Google Maps u OpenStreetMap.
  - Mapa del riesgo del departamento con el municipio resaltado (F5, en línea).
  - "Mis datos", con el botón de borrar.
- Las pantallas llaman a las funciones de Isabella (reglas y modelos) y de Luis (guardar, enviar y ubicación); no reimplementan esa lógica.

**Detalles importantes:**

- El color nunca va solo: cada nivel lleva texto ("Riesgo alto") por accesibilidad.
- El cuestionario de síntomas debe tomar menos de 2 minutos: preguntas de sí / no / no sé.
- Mostrar siempre la fecha del dato y el contador de "pendientes por enviar".
- Mientras faltan la lógica y el offline, usar funciones simuladas con la misma firma acordada con Isabella y Luis.

### Isabella Cuervo · App: reglas, modelos en el teléfono y textos

**Objetivo:** que toda decisión de la app sea correcta, segura y probada, con o sin internet.

- **Motor de reglas** en TypeScript (`frontend/app/src/logic/`):
  - Reglas OPS de signos de alarma, que van primero: todo signo de alarma da "urgencias", y un "no sé" cuenta como sí. Luego la regla de prueba (fiebre + 2 síntomas típicos) y las reglas de embarazo, menor de 1 año y mayor de 65, que suben a "consulta hoy".
  - Selección de precauciones según nivel, respuestas y contraindicaciones del catálogo JSON.
- **Modelos en el teléfono:** armar el vector en el orden del JSON del modelo, ejecutar con `onnxruntime-web` y traducir la probabilidad a nivel con los umbrales del JSON.
- Conversión de respuestas del cuestionario a variables del Modelo A, con los percentiles del paquete del municipio, y explicación de los 3 factores.
- **Catálogo de precauciones y reglas OPS en JSON versionado** (contrato con José David, que lo carga en la base).
- **Mensajes obligatorios:** revisar todos los textos de la app contra la tabla de "Privacidad, anonimato y mensajes de no diagnóstico". Ninguna pantalla dice "tienes dengue".
- **Pruebas con Vitest:** paridad con `casos_prueba_*.json` (diferencia < 0,0001) y casos clínicos críticos.

**Detalles importantes:**

- Mientras llegan los modelos reales de Carol, trabajar con un ONNX falso con las mismas entradas.
- Exponer funciones puras y fáciles de llamar desde las pantallas, por ejemplo `evaluarSintomas(respuestas) → {nivel, probabilidad, mensajes}`. Acordar las firmas con Juan José en la primera hora.

### Luis Cadena · App: offline, sincronización y despliegue

**Objetivo:** que la app funcione en modo avión y no pierda ni duplique datos.

- Configurar `vite-plugin-pwa`: manifest, íconos y service worker con precache de la app, los ONNX, el WASM de onnxruntime y los JSON.
- Base local con Dexie: `paquetes`, `evaluaciones`, `tests`, `reportes` y la cola con `estado_sync`.
- Descarga y actualización del paquete del municipio y del manifiesto de modelos.
- Servicio de sincronización: al abrir, en el evento `online` y con el botón "Enviar ahora". Lotes de 50, reintento con espera creciente y contador de pendientes (contrato del lote con José David).
- Ubicación: GPS y municipio más cercano sin internet; ubicación redondeada a la celda de 1 km antes de guardar. Distancia a centros con haversine.
- Desplegar la app en Render como Static Site y probarla instalada en Android y iPhone.

**Detalles importantes:**

- No depender de Background Sync (no existe en Safari de iPhone).
- El WASM de onnxruntime-web debe quedar en el precache; si no, los modelos no cargan offline. Probarlo en modo avión de verdad, no solo en el simulador del navegador.
- Configurar en Render la regla de reescritura de rutas a `index.html` para que las rutas de React funcionen al recargar.
- Avisar en la pantalla cuando el paquete del municipio tiene más de 14 días.

## Flujo de trabajo con Git

- **Ramas fijas:**
  - `main`: lo que se entrega y se presenta. Solo recibe merges desde `develop`, con el producto probado. El último merge es antes de la entrega.
  - `develop`: integración. Todo el trabajo llega aquí.
- **Ramas de trabajo:** cada persona crea las suyas desde `develop` con el formato `feature/<area>-<descripcion>`. Ejemplos:

| Persona | Ramas de ejemplo |
| --- | --- |
| Carol | `feature/ml-modelo-sintomas`, `feature/ml-modelo-riesgo` |
| José David | `feature/datos-pipeline`, `feature/api-sync` |
| María Juliana | `feature/panel-mapa`, `feature/api-panel` |
| Juan José | `feature/app-pantallas` |
| Isabella | `feature/app-reglas`, `feature/app-modelos-onnx` |
| Luis | `feature/app-offline` |

- **Cuando una funcionalidad está lista:** actualizar la rama con `develop` (`git pull origin develop`), correr las pruebas de su parte y abrir un pull request hacia `develop`. Otra persona del equipo lo revisa rápido y se hace el merge.
- **Ramas cortas:** hacer merge varias veces durante la noche, no una sola rama gigante al final. Cada persona toca sobre todo su carpeta, para que casi no haya conflictos.
- **Nunca se suben:** `data/`, `.env`, credenciales ni archivos de modelos de más de 50 MB.
- **Sí se suben los derivados pequeños que la app o el panel necesitan en producción:** GeoJSON simplificados, `municipios_coords.json`, catálogos JSON, ONNX menores de 5 MB y JSON de métricas.
- **Mensajes de commit:** formato corto `tipo: qué cambió`, por ejemplo `feat: cuestionario de síntomas` o `fix: zfill en códigos DIVIPOLA`.

## Cronograma y contratos entre equipos

La primera hora se dedica a fijar los contratos; con ellos cada persona avanza con datos y modelos falsos hasta que lleguen los reales.

El orden de hitos y las tareas de cada persona están en `docs/tareas.md`.

Aprovechen a los mentores de Loka para validar las fuentes de datos y la definición de brote. Si algo se atrasa, el orden de corte es: recorrido ciudadano completo offline, después panel, después extras.

### Contratos (`docs/contratos.md`)

| Contrato | Dueño | Lo usan |
| --- | --- | --- |
| Variables de cada modelo: nombre, tipo, unidad y orden | Carol | José David, Isabella |
| Esquema del paquete del municipio (JSON) | José David | Isabella, Luis, Juan José |
| Endpoints y cuerpos JSON de la API (Swagger) | José David (públicos) y María Juliana (panel y mapa) | Equipo móvil, María Juliana |
| Formato del lote de `/v1/sync` | José David y Luis | José David, Luis |
| Formato de reglas OPS y catálogo de precauciones (JSON) | Isabella | José David, Juan José |
| Firmas de las funciones de la app (`evaluarSintomas`, `guardarRegistro`, `ubicacionActual`…) | Isabella y Luis | Juan José |
| GeoJSON del mapa: niveles, propiedades y nombres de archivo | José David | María Juliana, Juan José |

Ejemplo del metadato que acompaña a cada ONNX:

```json
{
  "nombre": "modelo_sintomas",
  "version": "1.0.0",
  "fecha_corte_datos": "2023-12-31",
  "variables": ["fiebre", "cefalea", "dolrretroo", "malgias", "artralgia", "erupcionr",
                "diarrea", "dias_enfermedad", "edad", "sexo_f"],
  "entrada_onnx": "float_input",
  "salida": "probabilities[:, 1]",
  "umbrales": {"prioridad_hoy": 0.30},
  "metricas_test": {"sensibilidad": null, "especificidad": null, "roc_auc": null}
}
```

Ejemplo de un lote de sincronización:

```json
{
  "registros": [
    {"tipo": "test_sintomas", "id": "6f1c…", "creado_en": "2026-12-05T01:12:00-05:00",
     "cod_divipola": "76001", "celda_geo": "3.45,-76.53", "rango_edad": "15-44",
     "sintomas": {"fiebre": "si", "cefalea": "si", "erupcionr": "no"},
     "dias_enfermedad": 2, "signo_alarma": false, "recomienda_prueba": true,
     "nivel": "consulta_hoy", "probabilidad": 0.62,
     "version_modelo": "1.0.0", "version_reglas": "ops-2024.1"},
    {"tipo": "reporte", "id": "a9d2…", "creado_en": "2026-12-05T01:15:00-05:00",
     "cod_divipola": "76001", "celda_geo": "3.45,-76.53", "tipo_reporte": "criadero",
     "descripcion": "Llantas con agua en el lote de la esquina"}
  ]
}
```

Los umbrales y métricas del ejemplo son marcadores; los valores reales los pone Carol al terminar la evaluación.

## Cruce con la rúbrica y dónde puede fallar

Cada criterio de la rúbrica tiene una evidencia concreta a cargo de una persona; sin esa evidencia el criterio no llega al nivel 5.

| Criterio | Peso | Evidencia para el nivel 5 | Responsable |
| --- | --- | --- | --- |
| C1 Utilidad e impacto | 25 % | Usuarios definidos + cifra frente a lo actual: semanas de anticipación y brotes detectados del Modelo A frente al canal endémico; sensibilidad del Modelo B para los casos que se complican frente a la regla OPS sola | Carol y María Juliana |
| C2 Ingeniería de datos | 20 % | Descarga por API (`scripts/download_data.py`) + pipeline que otra persona reproduce + `reporte_calidad.md` con problemas, cantidades y decisiones | José David |
| C3 Método y evaluación | 20 % | 5 alternativas en A y 4 en B con la misma partición, tabla de métricas, justificación y "dónde falla cada una" | Carol |
| C4 Presentación | 20 % | 6 minutos ensayados, sin tecnicismos, con límites dichos en voz alta y respuestas preparadas | María Juliana (con todos) |
| C5 Código y producto | 15 % | Repositorio ordenado, README, pruebas (pytest y Vitest), app y panel desplegados y probados por un tercero | José David, María Juliana, Juan José, Isabella y Luis |

Bonus: hasta 10 puntos si la mayoría del equipo asiste a los dos talleres. Desempate: primero C1 y luego C4.

### Dónde puede fallar la solución

| Riesgo | Qué pasa | Qué hacemos |
| --- | --- | --- |
| Datos del SIVIGILA con meses de retraso | La predicción no ve los casos de las últimas semanas | El Modelo A usa clima y antecedentes, que sí están al día; se dice en la presentación |
| Municipios pequeños o con subregistro | Probabilidades inestables | Métricas por tamaño de municipio y aviso de "baja confianza" |
| Brotes sin causa climática (serotipo nuevo, cortes de agua largos) | El modelo no los anticipa | Reglas de entorno y reportes ciudadanos como señal complementaria |
| Solo hay casos de dengue en los datos | El Modelo B no sirve para saber si alguien tiene dengue | Se usa para prioridad de consulta; la recomendación de prueba es una regla OPS, no el modelo |
| Tuluá sin casos graves y diferencias entre ciudades | El Modelo B puede no generalizar | Validación externa Bucaramanga → Tuluá, reportada tal cual, y reglas de edad y embarazo por encima del modelo |
| Clima de baja resolución (NASA POWER, unos 55 km) | Temperatura sesgada en municipios de montaña | Variables relativas al municipio (percentiles, anomalías) y comparación documentada con Open-Meteo e IDEAM |
| Hueco y subregistro de 2020 (COVID) | Serie distorsionada ese año | Se llena con OpenDengue y se reportan métricas con y sin 2020 |
| Mapa por debajo del municipio | Se puede leer como si hubiera predicción por barrio | La leyenda dice "vulnerabilidad" o "población expuesta", no "riesgo predicho"; se explica en la presentación |
| Reportes falsos o masivos | Ruido en el panel | Límite de peticiones, estado "recibido" hasta verificar, separado de casos confirmados |
| Render gratuito dormido | La primera petición tarda cerca de 1 minuto | Despertar la API antes de presentar; la app no depende de ella porque es offline |
| Alcance demasiado grande para una noche | Muchas pantallas a medias | Orden de corte: primero el recorrido ciudadano completo offline, después el panel, después los extras |

### Preguntas probables del jurado

| Pregunta | Respuesta corta |
| --- | --- |
| ¿En qué se diferencia de Dengue.IA? | Dengue.IA es institucional y para Cali; esto llega al ciudadano, funciona sin internet y devuelve señales anónimas a las entidades de cualquier municipio |
| ¿La app diagnostica dengue? | No. Recomienda hacerse la prueba; la prueba la hace personal de salud |
| ¿Qué tan bien predice? | Con la cifra del test 2023–2024 frente al canal endémico, y dónde falla |
| ¿Cómo protegen los datos? | Sin identidad, consentimiento explícito, celdas de 1 km, grupos de menos de 5 ocultos |
| ¿Por qué el mapa no predice por barrio? | No hay casos públicos por barrio para todo el país. Predecimos por municipio y, dentro de las ciudades, mostramos quién está más expuesto: población y pobreza por comuna y por celda de 1 km |
| ¿De dónde salen los datos y se pueden reproducir? | Todo de APIs públicas (INS, DANE, NASA, NOAA, OpenDengue) con un script; cualquiera los baja con un comando |
