# Contratos entre equipos

Cada dueño llena su sección antes de las **17:00 del viernes 4-dic**. Cambiar un contrato después exige avisar a quienes lo usan. Contexto en el documento de solución, sección "Cronograma y contratos entre equipos".

| Contrato | Dueño | Lo usan | Estado |
| --- | --- | --- | --- |
| 1. Variables de cada modelo | Carol | José David, Isabella | Pendiente |
| 2. Esquema del paquete del municipio | José David | Isabella, Luis, Juan José | Pendiente |
| 3. Endpoints y cuerpos JSON de la API | José David (públicos), María Juliana (panel y mapa) | Equipo móvil, María Juliana | Pendiente |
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

## 4. Lote de `/v1/sync` · José David y Luis

Campos por tipo de registro (`evaluacion_lugar`, `test_sintomas`, `reporte`) y respuesta con los ids aceptados.

## 5. Reglas OPS y catálogo de precauciones · Isabella

Formato JSON versionado de los signos de alarma y de las precauciones (condiciones, contraindicaciones y prioridad).

## 6. Firmas de las funciones de la app · Isabella y Luis

Ejemplos que hay que definir: `evaluarSintomas(respuestas)`, `evaluarLugar(respuestas, paquete)`, `guardarRegistro(registro)`, `pendientes()`, `ubicacionActual()`.

## 7. GeoJSON del mapa · José David

Niveles (departamentos, municipios, comunas), propiedades (código DIVIPOLA, nombre), nombres de archivo y dónde se publican.
