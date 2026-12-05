# Metas del Modelo A: qué debe alcanzar para ser fiable

Escrito el 4-dic-2026 a partir de `ml/README.md`, `ml/export/modelo_riesgo.json`, `ml/export/experimentos_a.csv` y `ml/export/anticipacion_corrida_experimentos.csv` (cifras de Carol, prueba 2023–2024). Sirve para decidir si el mapa puede mostrar la predicción como algo más que un orden de prioridad. El panel revisa estas metas con las métricas que publica la API (`modelo.metricas_test` de `/v1/mapa/nacional`) y lo dice en la vista "Predicción del modelo" (`fiabilidad()` en `frontend/panel/src/features/ranking-mapa/logica.ts`).

## 1. Por qué el modelo actual (1.0.0) no es fiable

En la prueba 2023–2024, **el 64,6 % de las semanas terminó en brote** (en entrenamiento era el 37,5 %). Con esa proporción, un modelo que diga "alto" casi siempre saca buena sensibilidad y un F1 aceptable sin saber nada. Por eso hay que mirar métricas que no se dejen engañar por eso:

| Métrica | Modelo 1.0.0 | Referencia sin habilidad | Lectura |
| --- | --- | --- | --- |
| ROC-AUC | 0,56 | 0,50 (azar) | Casi no distingue municipios con y sin brote |
| PR-AUC | 0,68 | 0,646 (la proporción de brotes) | Apenas mejor que adivinar |
| Brier | 0,30 | 0,229 (decir siempre 0,646) | **Peor** que dar siempre la misma probabilidad: está mal calibrado |
| F1 | 0,78 | 0,82 (canal endémico) | No le gana al método actual |
| Precisión | 0,66 | 0,93 (canal endémico) | 1 de cada 3 alertas es falsa |
| Semanas en alerta | 93–95 % | 100 % (alertar siempre) | Casi igual a alertar siempre |
| Falsas alarmas | 16,2 semanas por municipio al año | 18,4 (alertar siempre), 1,8 (canal) | Inservible para movilizar brigadas |

Otras señales del mismo problema:

- **Importancia:** `elevacion` explica casi todo (0,20 frente a 0,015 o menos en el resto). El modelo aprendió "municipio cálido y bajo = brote", no el efecto de la lluvia o de El Niño.
- **El mapa en vivo:** con el ONI actual (+2,73, por encima de casi todo el entrenamiento) pone **1.119 de 1.122 municipios en alto**. Los umbrales (medio 0,15, alto 0,24) están por debajo de casi todas las probabilidades.

La versión **conectada**, que usa los casos hasta t−2, sí cumple casi todo: ROC-AUC 0,89, PR-AUC 0,94, F1 0,86, precisión 0,80 y Brier 0,13. Su condición es que la secretaría comparta los casos semanales.

## 2. Metas

Se miden en una prueba que no se use para elegir nada: 2023–2024 ya se miró varias veces (`ml/README.md`, "Decisiones"), así que conviene confirmar con 2025 cuando el INS lo publique, o con una validación por bloques de años.

### Mínimo para mostrar la predicción como alerta (no solo como orden)

| # | Métrica | Mínimo | Por qué |
| --- | --- | --- | --- |
| 1 | ROC-AUC | **≥ 0,75** | Ordena bien municipios-semana con y sin brote; 0,5 es azar |
| 2 | PR-AUC | **≥ proporción de brotes + 0,10** (≥ 0,75 en 2023–2024) | Gana claramente a adivinar con la proporción |
| 3 | Brier | **< p·(1−p)** (< 0,229 en 2023–2024); ideal ≤ 0,18 | Probabilidades creíbles: "60 %" debe pasar unas 6 de cada 10 veces |
| 4 | F1 | **> 0,82** | Le gana al canal endémico (C1 de la rúbrica) |
| 5 | Precisión en "alto" | **≥ 0,80** | Una brigada no puede perder 1 de cada 3 salidas |
| 6 | Sensibilidad en "medio o más" | **≥ 0,80** | Se escapan pocos brotes |

### Metas de anticipación (lo que el canal endémico no puede hacer)

Cifras con `python ml/anticipacion.py`:

| # | Métrica | Meta | Canal endémico | Conectado hoy |
| --- | --- | --- | --- | --- |
| 7 | Inicios de brote con aviso 2 semanas o más antes | **≥ 50 %** | 0 % | 74 % |
| 8 | Semanas en alerta | **≤ 50 %** | 51 % | 72 % |
| 9 | Semanas de falsa alarma por municipio al año | **≤ 6** (ideal ≤ 4) | 1,8 | 6,9 |

### Revisiones de sanidad (si alguna falla, no se publica la versión)

| # | Revisión | Regla |
| --- | --- | --- |
| 10 | Municipios en "alto" en una semana cualquiera | Entre el 10 % y el 60 % del país; **nunca más del 80 %** |
| 11 | Estabilidad por tamaño de municipio y por año | ROC-AUC ≥ 0,70 en cada grupo (pocos, medios, muchos casos) y en cada año de prueba |
| 12 | Dependencia de una sola variable | Ninguna variable con más del 50 % de la importancia total |
| 13 | Entradas fuera de rango | Si el ONI u otra variable sale del rango de entrenamiento, el panel lo advierte |

## 3. Cómo fijar los umbrales

Los umbrales salen solo de la validación (2022), después de calibrar:

1. **Calibrar primero.** Hoy las probabilidades quedan por debajo de la frecuencia real. Usar calibración isotónica o de Platt sobre 2022 (o 2021–2022). Un umbral sobre probabilidades mal calibradas no significa nada.
2. **`alto` = el umbral más bajo con precisión de al menos 0,80 en validación.** Así "alto" quiere decir "casi seguro habrá brote" y justifica mover una brigada.
3. **`medio` = el umbral con sensibilidad de 0,80 en validación.** Así "moderado o más" atrapa 8 de cada 10 brotes.
4. **Revisar la meta 10** con esos umbrales en las semanas de validación. Si más del 60 % del país queda en alto, el modelo no discrimina y los umbrales no lo arreglan.
5. Fijados los umbrales, no se tocan al ver la prueba. Se registran en `modelo_riesgo.json` (`umbrales`) junto con `metricas_test`. La API los lee de ahí y el panel los muestra.

Cuando cambie el modelo o los umbrales: copiar el JSON y el ONNX a `ml/export/` y recalcular las predicciones con `POST /v1/admin/predicciones/recalcular`. El mapa toma la nueva versión sola.

## 4. Qué mejoraría más el modelo (por orden de impacto)

1. **Casos recientes (versión conectada).** Es lo único que mueve las métricas de verdad (ROC-AUC de 0,56 a 0,89). Aunque el SIVIGILA público llega con meses de retraso, el panel puede pedirle a la secretaría su conteo semanal.
2. **Recalibrar con años recientes.** 2023–2024 tuvo casi el doble de brotes que el entrenamiento.
3. **Quitar o normalizar `elevacion`.** Por ejemplo, entrenar sobre anomalías por municipio, o comparar el modelo con y sin ella, para que la lluvia y la temperatura aporten.
4. **Validar por bloques de años** (por ejemplo 2016, 2019 y 2023 como prueba por separado). Así la métrica no depende de un solo periodo epidémico.

## 5. Mientras no se cumplan las metas

- El mapa separa **"Datos reales"** (casos notificados, canal endémico) de **"Predicción del modelo"**. La predicción lleva el aviso "Fiabilidad baja: usar para ordenar, no para declarar brotes" con los motivos.
- En la presentación, la predicción se usa como **orden de prioridad** ("riesgo comparado"), no como alerta. La cifra de impacto se dice con la versión conectada y con su condición.
