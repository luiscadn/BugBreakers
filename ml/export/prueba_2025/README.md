# Prueba limpia del Modelo A conectado en 2025

Corrida del 5-dic-2026 (PC con Windows, 35 min). **Nada de esta carpeta está en producción:** la app, la API y el panel siguen con `ml/export/modelo_riesgo_conectado.*` (4.2.0).

## Qué se hizo

- Se agregaron los casos de 2025 por municipio y semana (121.842 casos, 896 municipios, semanas 1 a 53) a la serie. El archivo lo compartió Carol en el Drive del equipo (`ml_local/casos_2025_municipio_semana.csv`); no está en datos.gov.co ni se versiona.
- Se reentrenó el conectado con 2012–2024 y se evaluó **una sola vez** en 2025, un año que nadie había mirado. La validación temporal pasó a ser 2018, 2019, 2022, 2023 y 2024.
- La etiqueta de brote, las 44 variables y la regla de los umbrales son las mismas del 4.1/4.2. No se cambió nada después de ver la prueba.

```bash
ml/.venv/Scripts/python ml/correr_notebook_local.py ml/notebooks/modelos_dengue_colab_v4.ipynb \
    --extra ml/experimentos_v4_mejoras.py --extra ml/experimentos_v5_mejoras.py --rapido \
    --casos-2025 data/ml_local/casos_2025_municipio_semana.csv
```

## Resultado en 2025 (150 municipios, 7.350 semanas, 43 % terminan en brote)

| Alternativa | Sensibilidad | Precisión | F1 | Inicios de brote avisados 2 semanas antes | Semanas de falsa alarma por municipio al año |
| --- | --- | --- | --- | --- | --- |
| Canal endémico, semana t (lo que se hace hoy) | 0,66 | 0,85 | 0,75 | 0 % (por definición) | 2,6 |
| Canal endémico con el mismo dato (t-2) | 0,67 | 0,82 | 0,74 | 27 % | 3,3 |
| Regla simple sin ML (casos de t-2 sobre el límite futuro) | 0,73 | 0,81 | 0,77 | 38 % | 3,8 |
| Regresión logística (44 variables) | 0,88 | 0,74 | 0,81 | 71 % | 7,0 |
| **Conectado reentrenado, nivel "medio"** | **0,90** | **0,73** | **0,81** | **74 %** | **7,4** |

- Conectado: ROC-AUC 0,915, PR-AUC 0,896, Brier 0,118.
- Diferencia de F1 con intervalo del 95 % (por municipio): +0,061 [0,043; 0,080] frente al canal de la semana t y +0,069 [0,051; 0,087] frente al canal con el mismo dato.
- Base sin casos recientes: ROC-AUC 0,59. Sigue sin servir como alerta.

## Qué significa

- **Se sostiene:** en un año nuevo el conectado ordena igual de bien (ROC-AUC 0,915 frente a 0,910 en 2023–2024), le gana al canal en F1 con un intervalo que no cruza el cero y avisa con dos semanas el 74 % de los inicios de brote.
- **Dónde falla:** alerta de más. La precisión baja de 0,85 a 0,73 y las semanas de falsa alarma suben a 7,4 por municipio al año; la meta es 6 o menos. El canal endémico se equivoca menos cuando alerta (2,6), pero deja pasar un tercio de los brotes y no anticipa.
- **Por qué:** 2025 tuvo menos brotes (43 % de las semanas) que los años con los que se fijó el umbral (49 % en validación, 73 % en 2024). Es la misma debilidad que ya se veía en 2018.
- **El ML aporta poco sobre una logística:** la regresión logística con las mismas variables da el mismo F1. Lo que vale es el dato reciente y el límite futuro del canal.
- **Lo que no arregló nada:** la histéresis (7,3 semanas de falsa alarma), los umbrales por tamaño de municipio (7,4) y la fase epidémica nacional (7,5).

## Límites de esta corrida

- No se corrió el Modelo B (faltaba `torch` en el entorno): sus celdas fallaron y no hay cifras nuevas de síntomas.
- El entrenamiento final incluye las últimas semanas de 2024, cuya etiqueta mira a enero de 2025. La variante sin esa fuga está en `metricas_modelo_a_v5.csv` (ROC-AUC 0,914 en 2025).
- El archivo de 2025 no se contrastó con los totales del INS.
- Las últimas 4 semanas de 2025 no se evalúan: su etiqueta necesita casos de 2026.

## Archivos

- `comparacion_justa_modelo_a.csv`, `anticipacion_comparacion_modelo_a.csv`, `bootstrap_diferencias_modelo_a.csv`: las tablas de arriba, en prueba y en validación.
- `politicas_alerta_modelo_a.csv`, `fase_nacional_modelo_a.csv`, `metricas_por_anio_tamano_modelo_a.csv`: políticas de alerta, fase nacional y cortes por año y tamaño.
- `modelo_riesgo_conectado.onnx` y `.json`: el conectado entrenado con 2012–2024 (umbrales: medio 0,385 y alto 0,4055). `backtest_conectado_2025.csv`: su predicción semana a semana en 2025.

Para ponerlo en producción haría falta cargar ese backtest en la API y avisar al panel; no se hizo antes de la entrega.
