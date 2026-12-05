# Rendimiento de los modelos: actual frente a la meta

Fecha del análisis: 4 de diciembre de 2026. Actualizado el 5 de diciembre con la versión 4.1 del conectado.

## Resumen

| Modelo | ¿Está en la app? | ¿Llega al mínimo? | Qué pasa |
| --- | --- | --- | --- |
| A base (riesgo del lugar) | Sí | **No** | Rinde casi igual que alertar siempre |
| A conectado (con casos recientes) | API (manifiesto y backtest del panel), versión 4.1.0 | **Sí**, en 2023–2024 | La v4.1 (límite del canal futuro y umbral por sensibilidad) cumple todos los mínimos: sensibilidad 0,91, precisión 0,83, F1 0,87, falsos positivos 33 %, ROC-AUC 0,91, PR-AUC 0,95, Brier 0,12. Detalle en `README.md`, "Versión 4" |
| B (síntomas) | Sí | **No** | Mejora muy poco a la regla de la OPS |

**Las metas no son un estándar oficial.** Son una propuesta del equipo de ML, comparando con dos referencias: "alertar siempre" y lo que se hace hoy (canal endémico en el Modelo A, regla de grupos de riesgo OPS en el B). Se definieron **después** de ver los resultados, así que sirven como vara para la próxima versión, que debe evaluarse con datos que no se hayan mirado.

## Qué significa cada métrica

| Métrica | Pregunta que responde | Mejor si es |
| --- | --- | --- |
| Sensibilidad | De los brotes (o casos que empeoran), ¿cuántos detecta? | Alta |
| Precisión | De las alertas, ¿cuántas se confirman? | Alta |
| F1 | Equilibrio entre sensibilidad y precisión | Alta |
| ROC-AUC | ¿Distingue una situación de riesgo de una sin riesgo? 0,50 es azar | Alta |
| PR-AUC | Calidad de las alertas con todos los umbrales | Alta |
| Brier | ¿Las probabilidades se parecen a lo que pasa? | Baja |
| Falsos positivos | De las semanas sin brote, ¿cuántas quedan en alerta? | Baja |

## Modelo A: riesgo de brote

Prueba 2023–2024, 142 municipios, 14.200 semanas. El 64,6 % de las semanas terminó en brote entre 2 y 4 semanas después.

### Actual frente a la meta

| Métrica | Alertar siempre | Canal endémico (hoy) | **Base (en la app)** | **Conectado** | Meta mínima | Meta ideal |
| --- | --- | --- | --- | --- | --- | --- |
| ROC-AUC | 0,50 | – | 0,56 ❌ | 0,89 ✅ | 0,75 | 0,85 |
| PR-AUC | 0,65 | – | 0,68 ❌ | 0,94 ✅ | 0,80 | 0,90 |
| Brier | 0,23 | – | 0,30 ❌ | 0,13 ✅ | menor de 0,20 | 0,15 o menos |
| F1 | 0,785 | 0,82 | 0,784 ❌ | 0,86 ✅ | 0,82 | 0,87 |
| Sensibilidad | 1,00 | 0,73 | 0,96 ✅ (1) | 0,92 ✅ | 0,75 | 0,85 |
| Precisión | 0,65 | 0,93 | 0,66 ❌ | 0,80 ✅ | 0,78 | 0,85 |
| Falsos positivos | 100 % | 10 % | 88 % ❌ | 43 % ❌ | 35 % o menos | 15 % o menos |
| Brotes avisados con 2 semanas o más (2) | 99 % | 0 % | 92 % (1) | 74 % ✅ | 60 % | 75 % |
| Semanas de falsa alarma por municipio al año (2) | 18,4 | 1,8 | 16,2 ❌ | 6,9 ❌ | 6 o menos | 3 o menos |

1. No tiene mérito: se consigue alertando casi siempre.
2. Las cifras del conectado salen de la segunda corrida (150 municipios). En esa corrida, alertar siempre da 18,5 semanas de falsa alarma.

### Niveles que ve la persona usuaria (modelo base)

| Nivel | Semanas en ese nivel | Terminaron en brote | Meta |
| --- | --- | --- | --- |
| Bajo | 7,1 % | 40,9 % ❌ | menos del 20 % |
| Medio | 9,2 % | 55,2 % | entre "bajo" y "alto" |
| Alto | 83,7 % | 67,7 % ❌ | más del 80 % |

En el modelo conectado no se ha medido por nivel.

### Cómo se comporta hoy en producción

- En el mapa desplegado (semana 48 de 2026), **1.119 de 1.122 municipios salen en "alto"** (99,7 %), 3 en "medio" y ninguno en "bajo".
- En la app, con los paquetes de 6 municipios y las 12 combinaciones de lluvia y calor, las 72 respuestas fueron "alto".
- La app usa el modelo correctamente (mismas variables, mismo orden y mismos umbrales). El problema está en el modelo y sus umbrales.

## Modelo B: signos de alarma o dengue grave

Aquí lo más grave es no priorizar a alguien que va a empeorar, por eso la sensibilidad pesa más.

### Actual frente a la meta (prueba en Tuluá)

| Métrica | Regla OPS (referencia) | **Modelo B (en la app)** | Meta mínima | Meta ideal |
| --- | --- | --- | --- | --- |
| Sensibilidad | 0,75 | 0,77 ❌ | 0,85 | 0,92 |
| Precisión | 0,50 | 0,51 ✅ | 0,50 | 0,60 |
| F1 | 0,60 | 0,61 ❌ | 0,65 | 0,72 |
| ROC-AUC | – | 0,69 ❌ | 0,75 | 0,85 |
| Brier | – | 0,22 | menor de 0,20 | 0,15 o menos |

### En Bucaramanga

| Métrica | Regla OPS | Modelo B |
| --- | --- | --- |
| Sensibilidad | 0,79 | 0,70 |
| Precisión | 0,38 | 0,38 |
| F1 | 0,51 | 0,49 |
| ROC-AUC | – | 0,64 |

- En Bucaramanga el modelo queda **por debajo** de la regla.
- Ninguna alternativa probada pasa de 0,74 en PR-AUC ni de 0,72 en ROC-AUC. Probablemente las variables disponibles no alcanzan.
- Los signos de alarma siguen cubiertos por las reglas OPS, que van antes del modelo.

## Qué hacer

### Para esta entrega

1. No presentar el nivel del Modelo A base como una predicción confiable.
2. Quitar de la app la frase "X de cada 10 semanas parecidas terminaron en brote": las probabilidades están mal calibradas.
3. Decir con claridad dónde falla: "Sin casos recientes no se puede predecir bien; con el flujo semanal de una secretaría, sí mejora".
4. Aclarar que el modelo conectado todavía no está en la app ni en la API.

### Para la próxima versión

| Meta que falta | Qué se necesita |
| --- | --- |
| Modelo A útil en la app | Casos semanales recientes por municipio (convenio con secretarías o INS) |
| Menos falsas alarmas en el conectado | Revisar los umbrales con datos de validación y medir cada nivel |
| Probabilidades confiables | Calibrar el modelo y comprobarlo con un año que no se haya usado |
| Modelo B más sensible | Variables clínicas adicionales que se puedan preguntar antes de la consulta, y datos de más ciudades |

Los umbrales no se deben ajustar mirando la prueba 2023–2024. Además, esa prueba ya se miró más de una vez, así que sus cifras pueden ser optimistas (ver `README.md`, "Decisiones").

## De dónde salen las cifras

| Cifra | Fuente |
| --- | --- |
| Métricas de A y B | `export/metricas_modelos.csv` |
| Niveles y "alertar siempre" | `export/backtest_2023_2024.csv` |
| Anticipación y falsas alarmas del base | `python ml/anticipacion.py` |
| Anticipación del conectado | `export/anticipacion_corrida_experimentos.csv` |
| Comportamiento en producción | Consultas a `/v1/mapa/riesgo` y `/v1/municipios/{cod}/paquete` de la API desplegada, 4-dic-2026 |
