# Cómo seguir mejorando los modelos

Guía para quien siga trabajando en `ml/`: cómo correr todo, cómo probar una idea sin hacer trampa, cómo saber si mejoró y cómo llevar un modelo nuevo a la API y a la app.

Las metas y su estado actual están en `metas_rendimiento.md`. Los resultados de la versión 4, en `README.md`, sección "Versión 4".

## 1. Estado al 5-dic-2026

Las metas se reformularon el 5-dic para medirse contra referencias y con intervalos: ver `metas_rendimiento.md`.

| Modelo | En producción | Versión | Metas | Qué le falta |
| --- | --- | --- | --- | --- |
| A base (sin casos recientes) | App y API (cuestionario) | 1.0.0 | Solo ordena mejor que el azar | Sin casos recientes ninguna variante pasa de ROC-AUC 0,70: no se presenta como alerta |
| **A conectado** (con casos hasta t-2) | API: mapa del panel y backtest de la serie del municipio | **4.2.0** | **7 de 8** | Semanas de falsa alarma en validación (6,1 frente a 6); falla en años con pocos brotes; prueba limpia en 2025 |
| B síntomas | App y API | 2.0.0 | Sin medir con intervalo | ROC-AUC 0,72 o menos con cualquier algoritmo: faltan variables |

El conectado 4.2.0 es el del experimento X1 (límite del canal futuro) con el umbral del 85 % de sensibilidad (X2/X5) y la histéresis elegida en X10 ("medio" con dos semanas seguidas sobre el umbral).

## 2a. En un Mac o Linux: un solo comando

Desde la raíz del repo, en la rama `feature/mejoras`:

```bash
bash ml/correr_mejoras_mac.sh --subir
tail -f data/ml_local/avance.log      # avance por celda, en otra terminal
```

Qué hace, en orden:

1. La primera vez crea `ml/.venv` con Python 3.12 (con `uv` si está; si no, con `python3.12`) e instala `ml/requirements.txt`.
2. Corre el cuaderno v4 con los experimentos X1 a X9 y las celdas A1 a A4 de la v5. Usa el modo `--rapido`, que apaga SINAN Brasil, TabPFN y Chronos: son descargas y modelos pesados que no cambian el conectado. `caffeinate` evita que el Mac se duerma.
3. `ml/traer_resultados.py` copia a `ml/export/` el conectado 4.1 y sus archivos, y a `ml/export/v4_local/` y `v5_local/` las tablas. Nunca toca `modelo_riesgo.*` ni `modelo_sintomas.*`, que usa la app. Al final imprime la comparación justa.
4. `ml/verificar_modelos.py` comprueba que los ONNX reproducen las probabilidades del cuaderno.
5. Con `--subir`, hace commit y push de `ml/export/` a `feature/mejoras`. Si la verificación falla, no sube nada.

Opciones: `--sin-v5` (solo lo que pide la rúbrica) y `--completo` (también Brasil, TabPFN y Chronos). La GPU del Mac no acelera nada salvo Chronos: los modelos son Gradient Boosting en CPU. La primera corrida tarda más porque descarga los datos por API; la caché queda en `data/ml_local/`, que no se versiona.

**Qué mirar en el resumen** (sale de X6 a X9):

| Pregunta | Tabla | Qué debería salir para que la mejora sea defendible |
| --- | --- | --- |
| ¿Le gana al canal con el mismo dato? | `comparacion_justa_modelo_a.csv` | El conectado por encima del canal con rezago t-2 en F1, en la prueba **y** en validación |
| ¿El ML aporta, o basta una regla? | La misma, filas "Regla simple" y "Regresión logística" | Si la regla simple empata con el conectado, decirlo: lo que vale es el dato reciente más el límite futuro |
| ¿Avisa antes? | `anticipacion_comparacion_modelo_a.csv` | Más brotes avisados con 2 semanas que el canal con rezago y la persistencia. El canal de la semana t da 0 % por construcción |
| ¿La diferencia es real? | `bootstrap_diferencias_modelo_a.csv` | Intervalo del 95 % de la diferencia de F1 que no cruce el 0 |
| ¿Dónde falla? | `metricas_por_anio_tamano_modelo_a.csv` | Por año (2023 frente a 2024) y en municipios con pocos casos |
| ¿Se pueden bajar las falsas alarmas sin reentrenar? | `politicas_alerta_modelo_a.csv` (X10) | Umbral por tamaño de municipio e histéresis, elegidos con validación anidada. Reemplazan al 4.1 solo si cumplen la regla escrita en la celda: F1 igual o mejor, al menos 10 % menos falsas alarmas y no más de 5 puntos menos de anticipación. Si gana una, se exporta el conectado 4.2.0: mismo ONNX y backtest con los niveles nuevos |
| ¿Se sostiene sin fijar umbrales con los mismos datos? | `validacion_anidada_modelo_a.csv` y `bootstrap_validacion_modelo_a.csv` (X11) | El conectado por encima del canal con rezago en validación anidada, con un intervalo que no cruce el 0 |
| ¿"Bajo" vuelve a ser confiable con la histéresis? | `niveles_politica_modelo_a.csv` (X12) | Histéresis con un umbral "medio" más sensible. Gana si en validación anidada su "bajo" no termina en brote más que el del 4.1, mantiene 10 % menos falsas alarmas y no pierde más de 5 puntos de anticipación. Si gana, se exporta el 4.3.0 (mismo ONNX) |
| ¿La fase de la temporada en el país ayuda en los años con pocos brotes? | `fase_nacional_modelo_a.csv` (X13) | Cuatro variables con los casos del país en t-2. Entra si sube el PR-AUC de validación en más de 0,005 y no baja el F1 en validación anidada. Si entra, se exporta un ONNX nuevo (4.4.0, 48 variables) |

Las cifras de README, `ml/README.md` y `metas_rendimiento.md` se actualizan desde estas tablas, nunca a mano, y todas desde la misma corrida.

## 2. Correr todo en un PC (unos 25 minutos)

```bash
# una vez
python -m venv ml/.venv
ml/.venv/Scripts/python -m pip install torch --index-url https://download.pytorch.org/whl/cpu
ml/.venv/Scripts/python -m pip install scikit-learn==1.6.1 pandas==2.2.3 numpy==2.4.6 scipy==1.16.3 skl2onnx==1.20.0 \
    onnx==1.23.2 onnxruntime==1.32.0 epiweeks==2.4.0 seaborn==0.13.2 matplotlib==3.10.0 pyarrow==23.0.1 requests==2.32.4 \
    optuna nbformat nbclient ipykernel ipython chronos-forecasting tabpfn

# cada vez
ml/.venv/Scripts/python ml/correr_notebook_local.py ml/notebooks/modelos_dengue_colab_v4.ipynb --extra ml/experimentos_v4_mejoras.py
Get-Content data/ml_local/avance.log -Wait -Tail 20      # avance por celda, en otra terminal
```

- El cuaderno ejecutado, con todas las salidas, queda en `data/ml_local/modelos_dengue_colab_v4_ejecutado.ipynb`. Los archivos exportados quedan en `data/ml_local/dengue_ml/export/`. Nada de eso se versiona.
- En Colab también funciona: abrir el cuaderno y pegar al final las celdas de `experimentos_v4_mejoras.py`.
- En Windows con el control de aplicaciones activo: la versión CUDA de torch y `pysus` no cargan. Para SINAN Brasil hay que usar Colab o Linux.

## 3. Probar una idea nueva

1. Agregar un bloque `# %% X6 · ...` al final de `experimentos_v4_mejoras.py`. Usa las variables del cuaderno: `D`, `D4`, `res4`, `res_x`, `buscar`, `evaluar_a`, `cand_b`...
2. Medir en **validación**, nunca en la prueba: `buscar(...)` devuelve el PR-AUC medio de la validación temporal (2016–2019 y 2022). Una idea mejora si sube ese número.
3. Comparar en prueba solo al final, una vez, con `evaluar_a(...)`. Agregar la fila a la tabla del README.
4. Si el umbral o la elección del modelo se decidió mirando la prueba, hay que decirlo: la prueba 2023–2024 ya se miró varias veces.

Reglas que no se cambian sin hablarlo con el equipo (AGENTS.md, sección 3):

- La etiqueta de brote (percentil 75 del canal, al menos 3 casos, en t+2 a t+4). El cuaderno permite `ETIQUETA = 'p75_sin_covid'` o `'bortman_sin_covid'`, pero cambiarla es una decisión del equipo y se toma antes de mirar la prueba.
- La partición temporal y la comparación contra el canal endémico.
- Variables que se conocen después de la consulta (hospitalización, conducta, plaquetas): fuera del Modelo B.

## 4. Ideas pendientes, ordenadas por lo que se espera ganar

**Modelo A conectado** (le falta el ideal en precisión y falsos positivos):

1. Prueba limpia: poner `ANIO_FIN = 2025` en la celda 0 cuando el INS publique 2025 en `wns8-p38i`, y evaluar ahí una sola vez.
2. Umbral por departamento o por tamaño de municipio. Los falsos positivos se concentran en municipios con pocos casos, donde la regla de 3 casos manda.
3. Variables del canal más finas: semanas seguidas por encima del canal y distancia al pico típico del año.
4. Chronos con el límite futuro: Chronos ayudó un poco (PR-AUC de validación 0,770 frente a 0,761), pero obliga a correrlo en la API.

**Modelo A base** (sin casos recientes no llega a los mínimos):

1. El límite futuro ya ayuda (ROC-AUC de 0,67 a 0,70). Para la app haría falta mandar en el paquete el límite del canal de las 53 semanas.
2. Casos del departamento del Boletín Epidemiológico Semanal del INS. Son públicos y semanales, pero vienen en PDF; ese sería el "conectado liviano".

**Modelo B** (le faltan ROC-AUC 0,75 y Brier menor de 0,20):

1. SINAN Brasil con `USAR_SINAN = True` en Colab o Linux. Trae comorbilidades, náuseas y petequias, y cientos de miles de fichas para pre-entrenar.
2. TabPFN: crear una cuenta en https://ux.priorlabs.ai, aceptar la licencia y poner `TABPFN_TOKEN` en el entorno. Nunca se sube el token.
3. Agregar preguntas a la app solo si el modelo mejora con ellas en validación, y avisar a Isabella (`frontend/app/src/logic/`).

## 4b. Versión 5: escrita, sin correr

Las celdas v5 están en `experimentos_v5_mejoras.py`. Se escribieron en Colab y no se alcanzaron a correr, así que **no hay cifras de la v5**. Para correrlas después de la v4.1:

```bash
ml/.venv/Scripts/python ml/correr_notebook_local.py ml/notebooks/modelos_dengue_colab_v4.ipynb \
    --extra ml/experimentos_v4_mejoras.py --extra ml/experimentos_v5_mejoras.py
```

| Celda | Qué hace | Frente a lo que ya hay | Qué esperar |
| --- | --- | --- | --- |
| A1 | Límite del canal en t+2..t+4 como variable, y entrenamiento final sin las semanas 49-52 del año anterior a la prueba | La misma idea que X1 (ya en producción, conectado 4.1.0). Corrige dos fugas pequeñas que X1 y la v4 tienen: X1 toma el límite de enero del año siguiente, que usa semanas posteriores a t; la v4 entrena con semanas cuya etiqueta mira la prueba | Cifras parecidas a X1, un poco más honestas. Si no le gana a X1 en validación, X1 se queda |
| A2 | Reglas de alerta: cupo semanal (alertar solo al 50 % de municipios con más riesgo), presupuesto fijo e histéresis (dos semanas seguidas) | Nuevo. Ataca la meta que le falta al conectado: semanas de falsa alarma (6,9 frente a 6 o menos) | Menos falsas alarmas. **Límite:** si el 64,6 % de las semanas termina en brote, alertar como máximo el 50 % deja la sensibilidad en 0,77 o menos. El cupo solo sirve en la API y el panel, que ven todos los municipios; la app sin internet no |
| A3 | Pronóstico de casos a 2, 3 y 4 semanas con intervalos (Gradient Boosting por cuantiles) frente a *naive* y *naive* estacional | Nuevo. Es un modelo distinto, no una variable más | Una serie con intervalo para el panel (`pronostico_2023_2024_v5.csv`). Su probabilidad de brote es orientativa: combina las semanas como independientes y usa un corte de 0,5 que no se eligió en validación |
| A4 | Exporta la v5 solo si ganó en validación, y el límite del canal de 2025 por municipio (`canal_umbral_semana.json`) | El paquete del municipio necesitaría ese archivo para que la app use la variable nueva | Si la API usa la v5, hay que calcular las variables nuevas (contrato 1) |
| B1 | SINAN de Brasil con PySUS 2.x y un espejo del FTP de DATASUS | La v4 lo intentó con la API vieja y falló | Solo en Colab o Linux |
| B2 | TabPFN con token | Falló por licencia en la v4 | Licencia no comercial: se destila a Gradient Boosting para el ONNX |
| B3 | Ensamble de los mejores modelos B, umbral con sensibilidad 0,90 en validación y calibración isotónica | X3 ya probó metas de 0,85, 0,90 y 0,92 | Más sensibilidad a cambio de precisión. El Brier calibrado no llega a la app: el ONNX no lleva la calibración |

Al mezclarla con el repositorio se corrigió:

- B3 entraba en recursión infinita si la celda se corría dos veces (envolvía `umbral_recall` sobre sí mismo).
- A2 usaba `fillna(False)` sobre un desplazamiento por grupo; ahora usa `shift(1, fill_value=False)`.
- La celda V4·B1 del cuaderno v5 deshacía el arreglo de numpy 2 (`None` en vez de `np.nan`). Se dejó la versión del repositorio.
- `correr_notebook_local.py` acepta varios `--extra`, para correr X1 y la v5 en la misma sesión y compararlas.

**¿Vamos por buen camino?** En el Modelo A, sí: la v5 sigue la misma línea que ya dio resultado (el límite futuro) y ataca lo que falta, las falsas alarmas. La meta del 50 % de semanas en alerta hay que hablarla, porque choca con la de sensibilidad. En el Modelo B, la v5 cambia de modelo y de umbral, pero ninguna alternativa ha pasado de ROC-AUC 0,72. Lo que falta son datos y variables (Brasil, más ciudades), no otro algoritmo.

## 5. Llevar un modelo nuevo a producción

| Paso | Dónde | Quién |
| --- | --- | --- |
| 1. Exportar ONNX menor de 5 MB, JSON (`variables`, `entrada_onnx`, `version`, `umbrales`, `metricas_test`) y `casos_prueba_<nombre>.json` | `ml/export/` | ML |
| 2. Comprobar la paridad: `cd backend && python -m pytest tests/test_modelo_riesgo.py` | `backend/tests/` | ML o Web |
| 3. Si cambian las variables: actualizar el contrato 1 y el cálculo de variables | `docs/contratos.md`, `backend/app/features/evaluacion/logica.py`, `frontend/app/src/logic/lugar.ts` | Avisar a José David e Isabella |
| 4. Backtest en el panel: `python -m app.features.panel.backtest` (por defecto el del conectado) | Base de datos | José David |
| 5. Subir la versión en el JSON. La app vuelve a descargar los modelos cuando cambia la versión del manifiesto | `ml/export/modelo_<nombre>.json` | ML |

La API lee `ml/export/` directamente. Desplegar `develop` en Render basta para que tome un ONNX nuevo.

### El conectado en producción

`modelo_riesgo_conectado` (4.2.0 desde el 5-dic; antes 4.1.0) usa 44 variables. Su definición está en el JSON, en `definicion_variables_nuevas`. Necesita:

- Casos semanales del municipio hasta t-2.
- Casos del departamento.
- Casos de los 5 municipios vecinos (`vecinos.json`).
- El límite del canal de t+2 a t+4.

No hay casos públicos después de 2024, así que el conectado no puede predecir la semana de hoy. Desde el 5-dic el **mapa del panel muestra su última emisión posible**: la última semana del backtest 2023–2024 (semana 48 de 2024, que predice las semanas 50 a 52), para los 150 municipios del modelo; el resto sale «sin predicción». La serie del municipio enseña lo que predijo frente a lo que pasó. Si el backtest del conectado no está en la base, el mapa vuelve al modelo base (`vigentes` en `backend/app/features/panel/mapa.py`).

### Cambiar el conectado por un modelo nuevo (solo con desplegar)

1. Exportar con los **mismos nombres** en `ml/export/`: `modelo_riesgo_conectado.onnx`, `modelo_riesgo_conectado.json` y `backtest_conectado_2023_2024.csv` (columnas `cod_divipola, anio, semana_epi, probabilidad, nivel, casos_reales, brote_semana, brote_t2_t4`).
2. Subir la `version` del JSON (p. ej. `4.2.0`). Es la llave del cambio.
3. Si cambian las variables o el orden: actualizar `casos_prueba_riesgo_conectado.json` y correr `cd backend && python -m pytest tests/test_modelo_riesgo.py` (paridad).
4. Fusionar a `develop`. Al arrancar, la API ve que el backtest cargado no es de esa versión y lo carga sola (`sincronizar` en `backend/app/features/panel/backtest.py`). El mapa, el ranking, la fiabilidad y las métricas del panel pasan al modelo nuevo sin correr nada a mano.
5. Volver al modelo anterior: revertir los archivos de `ml/export/` y desplegar; la API recarga el backtest de esa versión.

El panel decide si el modelo es fiable con `metricas_test` del JSON (ROC-AUC ≥ 0,75, PR-AUC ≥ prevalencia + 0,10, F1 > 0,82 del canal endémico, precisión ≥ 0,80 y Brier menor que el de decir siempre la prevalencia). Si no las cumple, el panel lo dice y abre en «Riesgo comparado».

Para usarlo con datos actuales:

1. Recibir los casos semanales de una secretaría o del INS en la tabla `caso_semana`.
2. Calcular las variables con la misma lógica del cuaderno, celdas V4·A2 y X1.
3. Comprobar el cálculo contra `variables_conectado_muestra.csv`: 300 filas con llave (`cod_mpio`, `anio`, `semana`), las 44 variables y la probabilidad esperada.
