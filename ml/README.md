# Modelos de dengue (`ml/`)

| Carpeta o archivo | Contenido |
| --- | --- |
| `notebooks/modelos_dengue_colab.ipynb` | Ingesta por API, EDA, limpieza, entrenamiento y exportación (corrida de los modelos entregados) |
| `notebooks/experimentos_modelo_a.ipynb` | Segunda corrida completa, con los experimentos del Modelo A |
| `notebooks/pip_freeze_colab.txt` | Versiones instaladas en Colab en la segunda corrida |
| `anticipacion.py` | Anticipación y falsas alarmas del modelo base entregado, desde el backtest |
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
- Como el modelo usa datos de Tuluá, la prueba en Tuluá es temporal (registros posteriores), no una validación en una ciudad nunca vista. El plan inicial era entrenar con Bucaramanga y validar con Tuluá; `AGENTS.md` y el documento de solución ya reflejan el cambio.
- La regla de comparación es la de grupos de riesgo OPS (menor de 5, 65 o más, o 3 a 7 días de enfermedad). La definición de caso (fiebre + 2 síntomas) se aplica en las reglas de la app, no se evaluó como modelo.

## Modelo A: riesgo de brote (`modelo_riesgo` y `modelo_riesgo_conectado`, versión 1.0.0)

Estima si habrá brote en un municipio entre 2 y 4 semanas después. Brote: casos por encima del percentil 75 del canal endémico (semanas w−1 a w+1 de los 5 años previos) y al menos 3 casos.

### Datos

- Casos semanales: OpenDengue v1.3 (2007–2021) y SIVIGILA (2022–2024). Clima: NASA POWER. Altitud: Open-Meteo. ONI (NOAA) e IRCA del año anterior (INS).
- Se toman los 150 municipios con más casos; 142 quedan con datos para el modelo (95.243 filas, 2012–2024).
- Problemas de calidad y filas afectadas: `export/reporte_calidad.csv`.

### Partición

| Conjunto | Filas | Semanas con brote en t+2 a t+4 |
| --- | --- | --- |
| Entrenamiento (2012–2021) | 73.659 | 37,5 % |
| Validación (2022) | 7.384 | 38,2 % |
| Prueba (2023–2024) | 14.200 | 64,6 % |

Balanceo: submuestreo 1:1 en regresión logística y Random Forest; el Gradient Boosting elegido se entrenó sin balancear. Se elige el modelo base por PR-AUC en validación. Umbrales fijados en 2022: `medio` maximiza F1; `alto` busca sensibilidad de 0,50.

### Resultados en prueba

| Alternativa | Sensibilidad | Precisión | F1 | PR-AUC | ROC-AUC | Brier | Falsos positivos |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Canal endémico (lo que se hace hoy) | 0,73 | 0,93 | 0,82 | – | – | – | 10 % |
| Persistencia estacional | 0,48 | 0,67 | 0,56 | – | – | – | 44 % |
| Regresión logística | 0,98 | 0,65 | 0,78 | 0,67 | 0,54 | 0,25 | 98 % |
| Random Forest | 0,98 | 0,66 | 0,79 | 0,69 | 0,57 | 0,25 | 92 % |
| SVM RBF calibrada | 1,00 | 0,65 | 0,79 | 0,70 | 0,57 | 0,31 | 100 % |
| **Gradient Boosting (base, elegido)** | 0,96 | 0,66 | 0,78 | 0,68 | 0,56 | 0,30 | 88 % |
| **Gradient Boosting conectado (casos hasta t−2)** | 0,92 | 0,80 | 0,86 | 0,94 | 0,89 | 0,13 | 43 % |

"Falsos positivos": parte de las semanas sin brote futuro que quedan en alerta.

Por tamaño de municipio (modelo base):

| Tamaño | Sensibilidad | Precisión | F1 | ROC-AUC | Falsos positivos |
| --- | --- | --- | --- | --- | --- |
| Pocos casos | 0,97 | 0,67 | 0,79 | 0,59 | 83 % |
| Medio | 0,96 | 0,67 | 0,79 | 0,57 | 92 % |
| Muchos casos | 0,94 | 0,65 | 0,77 | 0,52 | 89 % |

### Dónde falla

- El modelo base **no le gana al canal endémico** en F1 (0,78 frente a 0,82) ni en precisión, y su ROC-AUC (0,56) está cerca del azar.
- Alerta casi siempre. Por eso el dato de anticipación (92 % de 1.197 brotes alertados con 2 semanas o más) no demuestra capacidad de anticipar.
- La calibración es mala: entre 2023 y 2024 hubo muchos más brotes que en entrenamiento y las probabilidades quedan por debajo de la frecuencia real (`figuras/A9_anticipacion_calibracion_importancia.png`).
- Depende sobre todo de `elevacion`; la lluvia aporta muy poco.
- Con casos recientes mejora mucho (versión conectada). Es lo que se ganaría si una secretaría compartiera su flujo semanal.

### Archivos

- `export/backtest_2023_2024.csv`: `cod_divipola, anio, semana_epi, probabilidad, nivel, casos_reales, brote_semana, brote_t2_t4` (modelo base, 142 municipios). El 84 % de las filas está en nivel `alto`.
- `export/paquetes_municipios.json`: variables por municipio para usar el modelo sin internet (150 municipios).
- `export/metricas_modelos.csv`: métricas de todas las alternativas de A y B.

### Decisiones

- Se usan anomalías de clima respecto a lo normal del municipio, no valores absolutos. Las variables difieren de la lista del documento de solución; las vigentes están en el contrato 1.
- **La prueba 2023–2024 no se usó una sola vez.** Tras ver los primeros resultados en prueba se cambió la regla del umbral (de sensibilidad 0,80 a F1 máximo en validación) y se agregaron Gradient Boosting y la versión conectada. Hiperparámetros y umbrales se calculan solo con 2022, pero las cifras de prueba pueden ser optimistas.

### Anticipación y falsas alarmas (2023–2024)

Inicio de brote: semana en brote cuya semana anterior no lo estaba. Falsa alarma: semana en alerta sin brote entre t+2 y t+4.

Modelo entregado (142 municipios, 1.197 inicios; `python ml/anticipacion.py`):

| Alternativa | Semanas en alerta | Inicios con aviso ≥ 2 semanas | Semanas de falsa alarma por municipio-año |
| --- | --- | --- | --- |
| Alertar siempre (control) | 100 % | 99 % | 18,4 |
| Canal endémico | 51 % | 0 % | 1,8 |
| Modelo A base | 93 % | 92 % | 16,2 |

Corrida de experimentos (150 municipios, 1.242 inicios; `export/anticipacion_corrida_experimentos.csv`):

| Alternativa | Semanas en alerta | Inicios con aviso ≥ 2 semanas | Semanas de falsa alarma por municipio-año |
| --- | --- | --- | --- |
| Alertar siempre (control) | 100 % | 99 % | 18,5 |
| Canal endémico | 51 % | 0 % | 1,8 |
| Persistencia estacional | 45 % | 45 % | 7,9 |
| Modelo A base (Random Forest en esa corrida) | 95 % | 96 % | 16,8 |
| Modelo A conectado | 72 % | 74 % | 6,9 |

- El aviso del modelo base no vale como anticipación: casi iguala a alertar siempre.
- Frase de impacto, con el modelo conectado: "Si una secretaría comparte sus casos semanales, el modelo avisa al menos 2 semanas antes en el 74 % de los inicios de brote. El canal endémico solo avisa cuando el brote ya empezó. El costo: 6,9 semanas de falsa alarma por municipio al año, frente a 1,8". Decir también que está en alerta el 72 % del tiempo.

### Experimentos

Gradient Boosting, corrida de experimentos (150 municipios). Fuente: `export/experimentos_a.csv`. "Sin 2020" solo quita esas filas del entrenamiento.

| Modelo | Variante | PR-AUC validación | ROC-AUC validación | F1 prueba | ROC-AUC prueba |
| --- | --- | --- | --- | --- | --- |
| Base | completo | 0,563 | 0,713 | 0,782 | 0,578 |
| Base | sin clima local | 0,546 | 0,699 | 0,780 | 0,568 |
| Base | sin clima ni ONI | 0,455 | 0,577 | 0,722 | 0,502 |
| Base | sin IRCA | 0,533 | 0,694 | 0,785 | 0,568 |
| Base | entrenado sin 2020 | 0,556 | 0,720 | 0,785 | 0,560 |
| Conectado | completo | 0,859 | 0,905 | 0,860 | 0,892 |
| Conectado | sin clima local | 0,858 | 0,904 | 0,859 | 0,892 |
| Conectado | sin clima ni ONI | 0,853 | 0,898 | 0,861 | 0,893 |
| Conectado | sin IRCA | 0,859 | 0,905 | 0,860 | 0,892 |
| Conectado | entrenado sin 2020 | 0,858 | 0,904 | 0,859 | 0,893 |

- En el modelo base, el clima local aporta poco; lo que más aporta junto a él es el ONI (sin ambos queda en el azar en prueba).
- En el modelo conectado el clima casi no aporta: mandan los casos recientes.
- IRCA y 2020 cambian poco.

### Reproducibilidad: por qué la segunda corrida difiere

- Los modelos entregados se entrenaron con 142 municipios: en esa sesión de Colab faltaba la elevación de 8 (caché de altitud anterior a la selección final) y sus filas se descartaron.
- En una corrida limpia entran los 150 (100.635 filas en vez de 95.243), gana Random Forest en validación (F1 de prueba 0,787; ONNX de 10,4 MB, por encima del límite de 5 MB) y el conectado queda en F1 0,860 y ROC-AUC 0,892.
- **Se mantienen los modelos entregados:** la calidad es equivalente (F1 0,784 frente a 0,787) y la API y la app ya están integradas con ellos. El Modelo B salió idéntico.

### Pendiente

- Figura de ejemplo de anticipación en un municipio (el primer intento no era válido; la celda C1 ya está corregida).
- Si se reentrena el Modelo A: usar los 150 municipios y limitar el Random Forest para que pese menos de 5 MB.
- El modelo conectado todavía no se usa en la API: no hay casos semanales públicos después de 2024. La API usa el modelo base (ver contrato 1).
