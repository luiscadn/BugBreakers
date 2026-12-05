# Modelos de dengue (`ml/`)

| Carpeta o archivo | Contenido |
| --- | --- |
| `notebooks/modelos_dengue_colab.ipynb` | Ingesta por API, EDA, limpieza, entrenamiento y exportación |
| `export/` | ONNX, JSON de metadatos y casos de prueba |
| `figuras/` | Gráficas del cuaderno |
| `verificar_modelos.py` | Comprueba que cada ONNX reproduce las probabilidades de Colab |

## Cómo correrlo

1. Abrir el cuaderno en Google Colab y ejecutar todo en orden. Semilla fija: 42. Descarga los datos por API; el token `SOCRATA_APP_TOKEN` es opcional (Secretos de Colab).
2. Copiar los archivos exportados a `ml/export/` y las figuras a `ml/figuras/`.
3. Verificar:

```bash
pip install numpy onnxruntime
python ml/verificar_modelos.py      # o: pytest ml/verificar_modelos.py
```

La entrada y la salida de cada modelo están en `docs/contratos.md`, contrato 1.

## Modelo B: prioridad de consulta (`modelo_sintomas`, versión 2.0.0)

Para quien **no** tiene signos de alarma, estima la probabilidad de dengue con signos de alarma o grave. No es diagnóstico; las reglas OPS van primero.

### Datos y limpieza

- Fichas de Bucaramanga (`qzc7-jbg3`) y Tuluá (`dq2k-gub9`).
- `clasfinal` unificada (códigos y texto); se descartan los valores inválidos y los casos descartados (`ajuste_ = 6`: 1 en Bucaramanga, 6.139 en Tuluá). En Tuluá se eliminan 887 filas duplicadas.
- Bucaramanga 2017–2020 se excluye (4.753 filas): esos años casi solo traen una clase.
- `edad` sale del grupo etario publicado (punto medio del rango), no de la edad exacta.
- `dias_enfermedad` = fecha de consulta − inicio de síntomas; fuera de 0–30 queda vacío.
- No se usan como variables los signos de alarma ni datos posteriores a la consulta (fuga de información).

### Partición

| Conjunto | Filas | Con signos o grave |
| --- | --- | --- |
| Bucaramanga, entrenamiento (≤ 2022) | 6.141 | 30 % |
| Bucaramanga, validación (2023) | 3.683 | 43 % |
| Bucaramanga, prueba (≥ 2024) | 14.034 | 33 % |
| Tuluá, 15 % más antiguo: adaptación + validación | 2.125 + 503 | 56 % |
| Tuluá, 85 % más reciente: prueba | 14.892 | 46 % |

Balanceo: submuestreo 1:1. Se elige el modelo por PR-AUC en la validación de Tuluá. El umbral busca una sensibilidad de 0,85 en validación (de Bucaramanga para los modelos entrenados allí; de Tuluá para los adaptados).

### Resultados en prueba

Sensibilidad / precisión / F1 / PR-AUC / ROC-AUC / Brier. Fuente: `metricas_modelos.csv` del cuaderno.

| Alternativa | Tuluá (prueba) | Bucaramanga (prueba) |
| --- | --- | --- |
| Regla de grupos de riesgo OPS | 0,75 / 0,50 / 0,60 / – / – / – | 0,79 / 0,38 / 0,51 / – / – / – |
| Regresión logística (solo Bucaramanga) | 0,90 / 0,47 / 0,61 / 0,71 / 0,67 / 0,22 | 0,86 / 0,33 / 0,48 / 0,60 / 0,65 / 0,22 |
| Random Forest (solo Bucaramanga) | 0,87 / 0,49 / 0,63 / 0,73 / 0,69 / 0,21 | 0,86 / 0,37 / 0,51 / 0,63 / 0,69 / 0,22 |
| Gradient Boosting (solo Bucaramanga) | 0,87 / 0,50 / 0,63 / 0,73 / 0,70 / 0,21 | 0,87 / 0,37 / 0,52 / 0,64 / 0,70 / 0,22 |
| SVM RBF (solo Bucaramanga) | 0,90 / 0,47 / 0,62 / 0,71 / 0,68 / 0,23 | 0,87 / 0,34 / 0,49 / 0,59 / 0,66 / 0,21 |
| Red neuronal (solo Bucaramanga) | 0,88 / 0,48 / 0,62 / 0,71 / 0,67 / 0,23 | 0,86 / 0,35 / 0,50 / 0,59 / 0,64 / 0,19 |
| Transfer: red pre-entrenada + ajuste fino | 0,78 / 0,52 / 0,62 / 0,72 / 0,69 / 0,21 | 0,71 / 0,37 / 0,49 / 0,60 / 0,64 / 0,22 |
| **Red solo con datos de Tuluá (elegida)** | 0,77 / 0,51 / 0,61 / 0,72 / 0,69 / 0,22 | 0,70 / 0,38 / 0,49 / 0,60 / 0,64 / 0,23 |
| Transfer: Gradient Boosting combinado (Tuluá ×10) | 0,82 / 0,52 / 0,64 / 0,74 / 0,72 / 0,20 | 0,63 / 0,47 / 0,54 / 0,64 / 0,70 / 0,19 |
| Gradient Boosting solo con datos de Tuluá | 0,80 / 0,52 / 0,63 / 0,73 / 0,71 / 0,21 | 0,78 / 0,39 / 0,52 / 0,63 / 0,68 / 0,21 |

### Dónde falla

- La mejora sobre la regla de grupos de riesgo OPS es pequeña (F1 0,61 frente a 0,60 en Tuluá), y en Bucaramanga la red elegida queda por debajo de la regla (sensibilidad 0,70 frente a 0,79).
- No llega en prueba a la sensibilidad buscada de 0,85, y cerca de la mitad de las alertas no se confirman (precisión 0,51 en Tuluá).
- La red elegida ganó en la validación de Tuluá (503 filas), pero en prueba el Gradient Boosting combinado le gana en PR-AUC, ROC-AUC y Brier. La elección no se cambió mirando la prueba.
- Depende sobre todo de `diarrea`; `fiebre` no aporta (importancia 0).

### Decisiones

- Los pesos de la red salen solo de la adaptación de Tuluá; la imputación (mediana) y el escalado se calculan con el entrenamiento de Bucaramanga y van dentro del ONNX. El campo `datos` de `modelo_sintomas.json` se corrigió a mano para decirlo, igual que la celda del cuaderno que lo genera.
- Como el modelo usa datos de Tuluá, la prueba en Tuluá es temporal (registros posteriores), no una validación en una ciudad nunca vista. Esto cambia lo escrito en `AGENTS.md` y en el documento de solución ("se entrena con Bucaramanga y se valida con Tuluá").
- La regla de comparación es la de grupos de riesgo OPS (menor de 5, 65 o más, o 3 a 7 días de enfermedad). La definición de caso (fiebre + 2 síntomas) se aplica en las reglas de la app, no se evaluó como modelo.

## Modelo A: riesgo de brote

Se entrega en la rama siguiente (`feature/ml-modelo-riesgo`).
