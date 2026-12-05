# Modelos de dengue (`ml/`)

| Carpeta o archivo | Contenido |
| --- | --- |
| `notebooks/modelos_dengue_colab.ipynb` | Ingesta por API, EDA, limpieza, entrenamiento y exportación (corrida de los modelos entregados) |
| `notebooks/experimentos_modelo_a.ipynb` | Segunda corrida completa, con los experimentos del Modelo A |
| `notebooks/modelos_dengue_colab_v4.ipynb` | Plan de mejora v4 (Carol), sin salidas; ver "Versión 4" |
| `correr_notebook_local.py` | Corre un cuaderno de Colab en un PC, celda por celda, con avance en `data/ml_local/avance.log` |
| `experimentos_v4_mejoras.py` | Experimentos X1–X4 que se agregan al final del cuaderno v4 |
| `export/v4_local/` | Métricas de la corrida local v4 y de los experimentos |
| `notebooks/pip_freeze_colab.txt` | Versiones instaladas en Colab en la segunda corrida |
| `anticipacion.py` | Anticipación y falsas alarmas del modelo base entregado, desde el backtest |
| `export/` | ONNX, JSON de metadatos y casos de prueba |
| `figuras/` | Gráficas del cuaderno |
| `verificar_modelos.py` | Comprueba que cada ONNX reproduce las probabilidades de Colab |
| `zancu/` | Modelo de intención del chat de la app: frases, entrenamiento y exportación. Ver "Modelo de intención de Zancu" |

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

## Versión 4: corrida local y experimentos (4-dic-2026)

El cuaderno `notebooks/modelos_dengue_colab_v4.ipynb` es el de la v1 más el plan de mejora v4: variables nuevas, Optuna con validación temporal, umbrales por falsos positivos, Chronos-Bolt, Cali, SINAN y TabPFN. Se corrió completo en un PC (i7-13620H, 16 hilos, sin GPU) con `correr_notebook_local.py`. Los experimentos extra de `experimentos_v4_mejoras.py` se agregan como celdas al final.

```bash
python -m venv ml/.venv            # Windows: torch de CPU (la versión CUDA la bloquea el control de aplicaciones)
ml/.venv/Scripts/python -m pip install torch --index-url https://download.pytorch.org/whl/cpu
ml/.venv/Scripts/python -m pip install scikit-learn==1.6.1 pandas==2.2.3 numpy==2.4.6 scipy==1.16.3 skl2onnx==1.20.0 \
    onnx==1.23.2 onnxruntime==1.32.0 epiweeks==2.4.0 seaborn==0.13.2 matplotlib==3.10.0 pyarrow==23.0.1 requests==2.32.4 \
    optuna nbformat nbclient ipykernel ipython chronos-forecasting tabpfn
ml/.venv/Scripts/python ml/correr_notebook_local.py ml/notebooks/modelos_dengue_colab_v4.ipynb --extra ml/experimentos_v4_mejoras.py
Get-Content data/ml_local/avance.log -Wait -Tail 20    # avance por celda
```

- **Tiempo:** 17,9 min el cuaderno completo y 24,8 min con los experimentos. La parte v1 tarda 4,5 min. Optuna se lleva unos 6 min por modelo y Chronos en CPU 3,5 min.
- **Salidas:** en `data/ml_local/`, que no se versiona: el cuaderno ejecutado y los ONNX v4. Las tablas de métricas están en `export/v4_local/`.
- **Corrección en el cuaderno:** la celda V4·B1 (Cali) fallaba con numpy 2 porque `np.where` mezclaba texto con `np.nan`. Ahora usa `None`. Con eso entran 13.113 fichas de Cali, de 2022 y 2023.
- **No corrió:**
  - SINAN Brasil: `pysus` carga una DLL que bloquea el control de aplicaciones de Windows.
  - TabPFN: pide aceptar la licencia y un token de Prior Labs.
  - En los dos casos el cuaderno sigue sin ellos.

### Resultados en prueba 2023–2024

La prueba 2023–2024 ya se había mirado antes y los cinco criterios de umbral de X2 se compararon sobre ella. Por eso son cifras para elegir entre alternativas, no una prueba limpia: la prueba limpia necesita 2025.

| Modelo A | ROC-AUC | PR-AUC | Brier | Sensibilidad | Precisión | F1 | Falsos positivos | ¿Mínimos? |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Base v1 (en la app) | 0,56 | 0,68 | 0,30 | 0,96 | 0,66 | 0,78 | 88 % | No |
| Base v4 | 0,672 | 0,775 | 0,281 | 0,543 | 0,750 | 0,630 | 32,7 % | No |
| Base v4 + límite futuro | 0,703 | 0,798 | 0,246 | 0,684 | 0,747 | 0,714 | 41,8 % | No |
| Conectado v1 | 0,89 | 0,94 | 0,13 | 0,92 | 0,80 | 0,86 | 43 % | No (FP) |
| Conectado v4 + Chronos (umbral v4) | 0,905 | 0,947 | 0,125 | 0,958 | 0,775 | 0,857 | 50,2 % | No |
| **Conectado v4 + límite futuro, umbral por sensibilidad del 85 %** | **0,910** | **0,951** | **0,121** | **0,913** | **0,831** | **0,870** | **33,5 %** | **Sí** |
| Conectado v4 + límite futuro, probabilidad calibrada ≥ 0,5 | 0,910 | 0,951 | 0,127 (calibrado) | 0,803 | 0,906 | 0,851 | 15,1 % | Sí |

- **Límite futuro** (experimento X1) es el límite del canal endémico en las semanas que se predicen (t+2 a t+4) y su relación con los casos recientes. Sale de los 5 años anteriores, así que se conoce de antemano y no filtra información de la prueba. Explica el cambio de distribución: en 2023–2024 el canal quedó bajo por los años 2020–2021, y el 64 % de las semanas de prueba son brote, frente al 37 % en validación.
- **Umbral** (X2):
  - El de la v4 (35 % de falsos positivos sobre la validación) da 50 % de falsos positivos en la prueba: las semanas sin brote de 2023–2024 tienen puntajes más altos que las de años anteriores.
  - Fijar el umbral por sensibilidad del 85 % en la validación aguanta mejor el cambio. Lo mismo pasa con usar la probabilidad calibrada con la isotónica fuera de muestra.
  - El umbral fijado solo con 2022 empeora todo.
- **Mejor opción:** el conectado con límite futuro llega a las metas mínimas sin Chronos. Así la API no tendría que correr un modelo de 200 MB. Contra las metas ideales cumple ROC-AUC, PR-AUC, Brier, sensibilidad y F1. No cumple precisión (0,831 frente a 0,85) ni falsos positivos (33,5 % frente a 15 %). Con la probabilidad calibrada los falsos positivos bajan al 15 %, pero la sensibilidad cae a 0,80.
- **El modelo base sigue sin servir como predicción:** sin casos recientes, ninguna variante pasa de ROC-AUC 0,70. Mejora a la v1, pero no llega a los mínimos.

| Modelo B (prueba en Tuluá) | Sensibilidad | Precisión | F1 | ROC-AUC | Brier | ¿Mínimos? |
| --- | --- | --- | --- | --- | --- | --- |
| Regla grupos de riesgo OPS | 0,754 | 0,505 | 0,605 | – | – | No |
| v1 en la app (red) | 0,905 | 0,481 | 0,628 | 0,685 | 0,221 | No |
| GB Colombia v4 (Bucaramanga, Tuluá y Cali) | 0,823 | 0,523 | 0,639 | 0,716 | 0,211 | No |
| Promedio GB v4 + v1, sensibilidad 85 % en validación | 0,857 | 0,514 | 0,643 | 0,716 | 0,205 | No (F1, ROC-AUC, Brier) |

- La v4 con Cali mejora la discriminación: ROC-AUC 0,716 en Tuluá y 0,727 en Bucaramanga, frente a 0,685 y 0,641 de la v1. Aun así, ninguna variante llega a ROC-AUC 0,75 ni a Brier < 0,20. Con las variables que trae la ficha, este parece el techo.
- Para subirlo hacen falta variables clínicas que se puedan preguntar antes de la consulta: comorbilidades, náuseas, petequias. Las trae SINAN Brasil, pero hay que correrlo en Colab o en Linux, por el bloqueo de `pysus` en Windows.

### Figura: aviso del conectado en los municipios de la demostración

`python ml/figura_aviso_conectado.py` dibuja `figuras/A10_aviso_conectado.png` desde `export/backtest_conectado_2023_2024.csv`: casos por semana, semanas en brote y nivel que dio el modelo, en Cali, Tuluá y Bucaramanga.

- **Lo que muestra:** el aviso "alto" acompaña casi todo el brote con muy pocas falsas alarmas (semanas en "alto" sin brote entre 2 y 4 semanas después: 1 en Cali, 2 en Tuluá, 0 en Bucaramanga).
- **Lo que no muestra:** anticipación del primer brote. En estas tres ciudades el brote duró entre 66 y 90 de las 104 semanas. El aviso "alto" llegó antes del inicio (entre 2 y 4 semanas antes) en 0 de 1 inicios en Cali, 3 de 6 en Tuluá y 1 de 4 en Bucaramanga. El aviso "medio" sí aparece antes en las tres.
- No usar esta figura para decir "avisa antes". La cifra de anticipación es la del conjunto de 150 municipios (`export/v4_local/anticipacion_comparacion_modelo_a.csv`).

### Conectado 4.2.0: comparación justa y política de alerta (5-dic)

Corrida en Mac de `feature/mejoras` (`bash ml/correr_mejoras_mac.sh`, modo `--rapido`, 150 municipios): el cuaderno v4 con X1 a X13. Las tablas están en `export/v4_local/` y las metas en `metas_rendimiento.md`.

- **X6 a X9, comparación justa:** el conectado contra el canal endémico con el mismo dato (t-2), una regla simple sin ML (casos de t-2 por encima del límite futuro) y una regresión logística con las mismas 44 variables, en prueba y en validación, con anticipación, intervalos por municipio y cortes por año y tamaño. El conectado le gana al canal con el mismo dato; la regla simple empata con el canal; la logística queda casi igual que el Gradient Boosting.
- **X10, política de alerta:** se eligió con validación anidada (umbrales de cada año fijados con los otros años) la histéresis: "medio" solo con dos semanas seguidas sobre el umbral; "alto" enciende de inmediato. Bajó las semanas de falsa alarma por municipio al año de 6,3 a 5,4 en la prueba, con sensibilidad 0,89 y precisión 0,85. Los umbrales por tamaño de municipio no pasaron la regla.
- **X11:** las mismas comparaciones en validación anidada, con intervalo del 95 %. Contra el canal con el mismo dato: F1 +0,046 [0,032; 0,060].
- **X12 y X13 no cambiaron el modelo:** ni un umbral "medio" más sensible ni la fase epidémica nacional pasaron sus reglas. La fase nacional mejora un poco 2016 y 2017, y queda como candidata para la prueba 2025.
- **Comparado con el 4.1.0 de la corrida en PC:** las probabilidades de los dos modelos tienen correlación 0,997 y el 95,6 % de las semanas queda en el mismo nivel. Se usa el de Mac porque las tablas, los intervalos y la elección de la histéresis salen de su misma corrida.

### Procedencia de los archivos

- `export/modelo_riesgo_conectado.*` (4.2.0), `casos_prueba_riesgo_conectado.json`, `backtest_conectado_2023_2024.csv`, `variables_conectado_muestra.csv`, `vecinos.json` y todas las tablas de `export/v4_local/` y `export/v5_local/` salen de la misma corrida en Mac. Umbrales: medio 0,3111 (sensibilidad del 85 % en validación) y alto 0,5352 (probabilidad calibrada ≥ 0,5).
- El ONNX es el mismo que el de la corrida que exportó el 4.1.0 en Mac; la 4.2.0 cambia la política de niveles del backtest y del JSON.
- Cada exportación nueva sube la versión y obliga a recargar el backtest: `cd backend && python -m app.features.panel.backtest`.

### Qué falta para usar el conectado en vivo

1. **Casos recientes:** el conectado necesita casos semanales del municipio, su departamento y sus vecinos hasta t-2, y no hay datos públicos después de 2024. Hoy el panel lo muestra con el backtest 2023–2024. En la app sigue el modelo base.
2. **Paquete del municipio:** para calcular las variables del límite futuro hace falta el límite del canal de las 53 semanas del año (`export/v5_local/canal_umbral_semana.json` lo trae para 2025).
3. **Prueba limpia:** reentrenar con `ANIO_FIN = 2025` cuando el INS publique 2025, y evaluar ahí una sola vez, junto con la fase epidémica nacional (X13).

La lista de datos que habría que conseguir para alimentarlo con señales recientes, y lo que probaría cada uno, está en `datos_faltantes.md`.

### Prueba limpia en 2025 y validación externa en Caldas (5-dic)

- **Modelo A conectado, prueba 2025:** reentrenado con 2012–2024 y evaluado una vez en 2025 (casos compartidos por Carol en el Drive del equipo). Sensibilidad 0,90, precisión 0,73, F1 0,81 frente a 0,75 del canal endémico, y 74 % de inicios de brote avisados con dos semanas. Falla en falsas alarmas: 7,4 semanas por municipio al año (meta: 6 o menos). Detalle, tablas y modelo en `export/prueba_2025/README.md`. No está en producción.
- **Modelo B, Caldas:** `python ml/validacion_caldas_modelo_b.py <csv>` evalúa el modelo de la app, sin reentrenar, en 8.294 fichas de Caldas (2015–2024), una región que no entró al entrenamiento. ROC-AUC 0,68 [0,66; 0,69], sensibilidad 0,68, precisión 0,50 y F1 0,58; la regla de grupos de riesgo OPS da F1 0,58. El archivo no trae `clasfinal`: la etiqueta se armó con los signos de alarma marcados en la ficha, así que no es comparable una a una con Tuluá y Bucaramanga. Tabla en `export/validacion_caldas_modelo_b.csv`.

### Pendiente

- Si se reentrena el Modelo A base: usar los 150 municipios y limitar el Random Forest para que pese menos de 5 MB.
- Modelo B: SINAN Brasil y TabPFN (`bash ml/correr_mejoras_mac.sh --completo`, con las celdas V5·B a mano). Es el único camino a la vista para pasar de ROC-AUC 0,72.

## Modelo de intención de Zancu (chat de la app, versión 2.0.0)

Clasifica lo que la persona escribe en el chat en una de 25 intenciones, para que Zancu entienda otras formas de decir lo mismo. No genera texto: elige entre respuestas ya escritas. Cómo se usa en la app y la seguridad: `frontend/app/README.md`, sección "Modelo de intención de Zancu".

```bash
python ml/zancu/entrenar_zancu.py     # entrena, compara, exporta a frontend/app/src/chat/modelo_zancu.json (medio minuto)
cd frontend/app && npm test           # paridad con Python y comparación contra las palabras clave
python ml/zancu/bot_personas.py --frase "mi hijo esta vomitando mucho"   # la frase dicha por cada persona y qué entiende Zancu
python ml/zancu/entrenador.py         # corregir al modelo frase por frase y volver a entrenar
```

| Archivo de `zancu/` | Contenido |
| --- | --- |
| `frases_entrenamiento.json` | 597 frases generales, por intención |
| `frases_personas.json` | 323 frases escritas como habla cada persona: campo, ciudad, Cali, Costa, paisa, Bogotá y Boyacá, Nariño y Cauca, joven que escribe abreviado, adulto mayor |
| `frases_prueba.json`, `frases_prueba_personas.json` | 230 y 107 frases de prueba. Nunca entran al entrenamiento; el script lo comprueba |
| `bot_personas.py` | Bot que reescribe una frase como la diría cada persona: muletillas, otras palabras para lo mismo, abreviaturas y errores de escritura |
| `entrenar_zancu.py` | Entrenamiento, comparación, umbrales y exportación |
| `entrenador.py` | Bot en la terminal para corregir al modelo frase por frase |

### Datos

- 920 frases escritas por el equipo con ayuda de IA. **Ninguna es de un usuario real.**
- El bot de personas genera 8 variantes de cada una: 8.277 frases de entrenamiento. Una muestra de lo que genera está en `export/zancu/muestra_bot_personas.json`.
- La validación cruzada es **por grupos**: una frase y sus variantes van siempre al mismo pliegue. Sin eso el modelo se evaluaría con variantes de frases que ya vio y la cifra saldría inflada.

### Alternativas

Exactitud del modelo solo (`export/zancu/metricas_zancu.json`):

| Alternativa | Validación | Prueba general | Prueba de personas |
| --- | --- | --- | --- |
| Clase más frecuente | 0,09 | 0,10 | 0,22 |
| Palabras clave (lo que había; medido dentro de la app) | – | 0,53 | 0,58 |
| Naive Bayes sobre palabras | 0,67 | 0,82 | 0,91 |
| Regresión logística sobre palabras | 0,69 | 0,84 | 0,93 |
| **Regresión logística sobre n-gramas de letras (elegida)** | 0,74 | 0,89 | 0,95 |

- **Elección:** n-gramas de letras, por validación. Aguantan errores de escritura y palabras que no estaban en el entrenamiento. Pesa unos 620 kB (tope de 3.500 n-gramas) y se evalúa sin librerías, así que no hizo falta ONNX.
- **Robustez:** la prueba general reescrita por el bot (688 frases con muletillas y errores) da exactitud 0,8445, frente a 0,887 sin reescribir.

### Umbrales y su estabilidad

- **Tema: 0,55.** Por debajo, el modelo no decide y siguen las palabras clave. Es el menor valor con 90 % de aciertos entre lo que decide.
- **Alarma: 0,1301.** Deja como mucho un 3 % de frases que no son de alarma en urgencias.
- **Cómo se fijan:** con las predicciones fuera de muestra de 3 repeticiones de 5 pliegues, y se toma la mediana de 200 remuestreos de las frases. En esos remuestreos el umbral de tema queda entre 0,49 y 0,59 (del 5 % al 95 %), y el de alarma entre 0,1083 y 0,1484.
- **Por qué se cambió:** en la versión 1.0.0 el umbral salía de una sola pasada sobre 597 frases. Agregar 4 frases lo movió de 0,48 a 0,58 y el modelo pasó de decidir el 61 % de la prueba al 48 %. Con la versión 2.0.0, las mismas 4 frases dejan el modelo decidiendo el 83,5 % antes y después.

### Dónde falla

- Dentro de la app (reglas, modelo y palabras clave) el tema correcto sale en el 86,1 % de la prueba general, y las falsas alarmas suben del 1,5 % al 3,9 %.
- La validación (0,7393) es más baja que las pruebas: mide frases reescritas por el bot con errores, que son más difíciles, y cada pliegue deja por fuera frases enteras con todas sus variantes.
- La prueba de personas es optimista: la escribió la misma mano que las frases de entrenamiento de personas. Por persona va de 0,89 (Nariño y Cauca) a 1,00, con 9 a 14 frases cada una: son muy pocas para comparar regiones.
- El bot imita cada región con pocas muletillas y palabras. No reemplaza preguntas reales, y no cubre lenguas indígenas ni creole.
- Se corrió con scikit-learn 1.9.1; con la versión fija de `requirements.txt` (1.6.1) los pesos pueden variar en los últimos decimales. La prueba de paridad avisa si la app y el archivo dejan de coincidir.
