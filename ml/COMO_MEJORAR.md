# Cómo seguir mejorando los modelos

Guía para quien siga trabajando en `ml/`: cómo correr todo, cómo probar una idea sin hacer trampa, cómo saber si mejoró y cómo llevar un modelo nuevo a la API y a la app.

Las metas y su estado actual están en `metas_rendimiento.md`. Los resultados de la versión 4, en `README.md`, sección "Versión 4".

## 1. Estado al 4-dic-2026

| Modelo | En producción | Versión | ¿Mínimos? | Qué le falta |
| --- | --- | --- | --- | --- |
| A base (sin casos recientes) | App y API (mapa, cuestionario) | 1.0.0 | No | Sin casos recientes ninguna variante pasa de ROC-AUC 0,70 |
| **A conectado** (con casos hasta t-2) | API: manifiesto y backtest de la serie del panel | **4.1.0** | **Sí** (prueba 2023–2024) | Precisión 0,83 frente a 0,85 ideal; falsos positivos 33 % frente a 15 % ideal; prueba limpia en 2025 |
| B síntomas | App y API | 2.0.0 | No | ROC-AUC 0,72 frente a 0,75; Brier 0,21 frente a 0,20 |

El conectado 4.1.0 es el del experimento X1 (límite del canal futuro) con el umbral del 85 % de sensibilidad (X2). Lo exporta la celda X5 de `experimentos_v4_mejoras.py`.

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

`modelo_riesgo_conectado` (4.1.0) usa 44 variables. Su definición está en el JSON, en `definicion_variables_nuevas`. Necesita:

- Casos semanales del municipio hasta t-2.
- Casos del departamento.
- Casos de los 5 municipios vecinos (`vecinos.json`).
- El límite del canal de t+2 a t+4.

No hay casos públicos después de 2024, así que hoy el panel lo muestra con el **backtest 2023–2024**: la serie del municipio enseña lo que predijo frente a lo que pasó. Para usarlo con datos actuales:

1. Recibir los casos semanales de una secretaría o del INS en la tabla `caso_semana`.
2. Calcular las variables con la misma lógica del cuaderno, celdas V4·A2 y X1.
3. Comprobar el cálculo contra `variables_conectado_muestra.csv`: 300 filas con llave (`cod_mpio`, `anio`, `semana`), las 44 variables y la probabilidad esperada.
