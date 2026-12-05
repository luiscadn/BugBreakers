# Los modelos y dónde se usan

Estado revisado el 4 de diciembre de 2026 sobre la rama `develop` (commit `c90ea19`).

## Resumen de los modelos

| | Modelo A (riesgo de brote) | Modelo A conectado | Modelo B (síntomas) |
| --- | --- | --- | --- |
| Archivo | `modelo_riesgo` | `modelo_riesgo_conectado` | `modelo_sintomas` |
| Versión | 1.0.0 | 1.0.0 | 7.0.0 (5-dic) |
| Algoritmo | Gradient Boosting | Gradient Boosting | 0,2 × red neuronal 2.0.0 + 0,8 × Gradient Boosting |
| Pregunta | ¿Habrá brote en el municipio en 2 a 4 semanas? | La misma, usando casos recientes | Sin signos de alarma, ¿qué tan probable es que sea un caso con signos de alarma o grave? |
| Entradas | 12: época del año, lluvia, temperatura, humedad, altitud, casos históricos, El Niño (ONI) y calidad del agua (IRCA) | Las del A más casos hasta 2 semanas antes | 10: fiebre, dolor de cabeza, dolor detrás de los ojos, dolor muscular, dolor en articulaciones, erupción, diarrea, días de enfermedad, edad y sexo |
| Salida | Probabilidad y nivel: bajo, medio (desde 0,1507) o alto (desde 0,2354) | Probabilidad | Probabilidad; "consulta hoy" desde 0,2852 |
| Resultado en prueba | F1 0,78 · ROC-AUC 0,56 | F1 0,86 · ROC-AUC 0,89 | En Tuluá: sensibilidad 1,00 · F1 0,63 · ROC-AUC 0,73 (ver `resultados_v6.md`) |
| ¿Se usa? | Sí: app, API y panel | **No** | Sí: app y API |

Ningún modelo diagnostica dengue. Detalle de datos y métricas en `README.md` y metas en `metas_rendimiento.md`.

## Dónde se ejecutan

| Lugar | Qué archivos usa | Cómo |
| --- | --- | --- |
| Teléfono (app) | `frontend/app/public/modelos/` | `onnxruntime-web`, sin internet |
| Servidor (API) | `ml/export/` | `onnxruntime` en Python |
| Panel web | Ninguno | Solo muestra lo que calcula la API |

Son dos copias de los mismos modelos. Los dos `.onnx` son iguales.

## App ciudadana

| Pantalla | Modelo | Quién calcula | Qué ve la persona |
| --- | --- | --- | --- |
| Cuestionario del lugar y su resultado | A | El teléfono | Nivel, "X de cada 10", factores y precauciones |
| Inicio, "riesgo vigente" | A | El servidor (viene en el paquete del municipio) | Nivel, fecha y factores |
| Mapa del departamento | A | El servidor (`GET /v1/mapa/riesgo`) | Nivel por municipio y "X de cada 10" |
| Cuestionario de síntomas y su resultado | B | El teléfono | Urgencias, consulta hoy, o consultar y vigilar |

### Cómo funciona el riesgo del lugar (Modelo A)

Código: `frontend/app/src/logic/lugar.ts` y `modelos.ts`.

1. La app toma el paquete del municipio, que se descarga con internet y queda guardado.
2. Arma las 12 variables. La lluvia y el calor salen de lo que responde la persona, traducido a los valores típicos del municipio. La humedad se asume normal y el resto viene del paquete.
3. El modelo devuelve la probabilidad y los umbrales dan el nivel.
4. Dos reglas pueden subir un escalón cada una: 3 o más factores de criaderos en casa o el barrio, y casos de dengue cerca. **Son reglas, no el modelo.** Nunca bajan el nivel.
5. Si el modelo no carga, la app avisa que no puede estimar.

### Cómo funciona el cuestionario de síntomas (Modelo B)

Código: `frontend/app/src/logic/sintomas.ts`.

1. **Signos de alarma:** un "sí" o un "no sé" lleva a urgencias, **sin usar el modelo**.
2. **Regla de prueba:** fiebre y al menos 2 síntomas típicos recomiendan hacerse la prueba. Es una regla.
3. **Modelo B:** si no hay signos de alarma, decide entre "consulta hoy" y "consultar y vigilar". "No sé" entra como dato faltante.
4. **Ajustes:** embarazo, menor de 1 año o mayor de 65 suben a "consulta hoy".
5. Si el modelo no carga, decide la regla de prueba.

La pantalla de resultado no muestra la probabilidad del Modelo B.

## API

| Endpoint o tarea | Modelo | Qué hace | ¿Quién lo usa? |
| --- | --- | --- | --- |
| `POST /v1/admin/predicciones/recalcular` | A | Predice los municipios de la semana actual con clima de NASA POWER, guarda las predicciones y actualiza los paquetes | Se lanza a mano (rol `admin`); no encontré tarea programada |
| `GET /v1/municipios/{cod}/paquete` | A | Entrega las variables del municipio y la predicción vigente | App |
| `GET /v1/mapa/riesgo` | A | Nivel y probabilidad por municipio o departamento | App |
| `GET /v1/mapa/nacional` | A | Datos reales y predicción en bloques separados, con métricas de prueba | Panel |
| `GET /v1/panel/zonas/{cod}/serie` | A | Probabilidad por semana junto a los casos | Panel |
| `GET /v1/panel/ranking` | A | Prioridad = 0,6 × probabilidad + 0,25 × cuestionarios con recomendación de prueba + 0,15 × reportes | El panel actual no lo llama |
| `POST /v1/riesgo/evaluar` | A | Evalúa un cuestionario del lugar en el servidor | La app no lo llama |
| `POST /v1/sintomas/evaluar` | B | Evalúa un cuestionario de síntomas en el servidor | La app no lo llama |
| `GET /v1/modelos/manifiesto` | A y B | Informa las versiones disponibles | App |

Código: `backend/app/features/modelos/servicio.py`, `evaluacion/logica.py`, `admin/router.py` y `panel/`. Si faltan los archivos del modelo, la API usa uno falso que siempre da 0,5 (versión `falso`).

El mapa ignora las predicciones del backtest 2023–2024; solo las usa la serie del municipio, si se cargan en la base.

## Panel para entidades

| Sección | Modelo | Qué muestra |
| --- | --- | --- |
| Mapa, vista "Datos reales" | Ninguno | Casos notificados, canal endémico y territorio |
| Mapa, vista "Predicción del modelo" | A | Nivel, "riesgo comparado" (tercios entre los municipios visibles), ficha, ranking, descarga en CSV y aviso de fiabilidad |
| Serie del municipio | A | Línea de probabilidad frente a los casos |

El aviso de fiabilidad compara las métricas del Modelo A con las metas de `docs/metas_modelo_a.md`. Con el modelo actual indica fiabilidad baja: usarlo para ordenar, no para declarar brotes.

El Modelo B no se muestra en el panel. De los cuestionarios de síntomas se usan conteos agregados, como los que recomiendan prueba (regla) y los que tienen signos de alarma. Los grupos pequeños se ocultan.

## Cosas para tener presentes

| Situación | Efecto |
| --- | --- |
| El Modelo A pone casi todo en "alto" (1.119 de 1.122 municipios en producción) | El nivel por sí solo no sirve para decidir |
| El teléfono usa las respuestas de lluvia y calor; el servidor usa clima de NASA POWER | El resultado del cuestionario puede diferir del "riesgo vigente" |
| La app consulta el manifiesto, pero no descarga modelos nuevos | Cambiar un modelo exige volver a desplegar la app |
| `modelo_riesgo.json` de la app dice "submuestreo 1:1" y el de `ml/export` "sin balancear" | No cambia las predicciones; conviene copiar el correcto |
| El modelo conectado no está en la app ni en la API | Sus métricas no describen lo que hoy ve la persona usuaria |

## Cómo reemplazar un modelo

1. Copiar el `.onnx` y el `.json` a `ml/export/` **y** a `frontend/app/public/modelos/`, con sus casos de prueba.
2. Si cambian las variables o los umbrales, actualizar el contrato 1 en `docs/contratos.md` y avisar a quienes usan el modelo.
3. Correr las pruebas de la API y de la app.
4. Desplegar la API y la app.
5. Si cambió el Modelo A, recalcular las predicciones.
