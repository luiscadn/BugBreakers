# Resultados v6 y v7: reentrenamiento con 2025 y con Caldas

5 de diciembre de 2026. Corrida local; los datos de entrada están en `ml/data/` (Drive del equipo) y no se versionan.

**Modelo A:** nada reemplaza a los modelos de la app; los archivos v6 están en `ml/export/v6_local/`. **Modelo B:** la versión 7.0.0 reemplaza a la 2.0.0 en `ml/export/` y en `frontend/app/public/modelos/`.

## Cómo se reproduce

```bash
python ml/agregar_casos_2025.py        # microdatos INS 2025 -> conteos por municipio y semana (sin datos personales)
python ml/preparar_cuaderno_2025.py    # arma ml/notebooks/modelos_dengue_2025.ipynb desde el cuaderno v4
ml/.venv/Scripts/python ml/correr_notebook_local.py ml/notebooks/modelos_dengue_2025.ipynb   # unos 15 min
PYTHONUTF8=1 ml/.venv/Scripts/python ml/modelo_b_caldas.py                                 # Modelo B v7 (la red 2.0.0 está en ml/export/v7_local)
```

## Modelo A: 2025 como prueba limpia

2025 no se usó para entrenar ni para elegir nada. Son 7.350 semanas-municipio en 150 municipios, y el 43,3 % termina en brote en t+2 a t+4.

Estas son las metas de `docs/metas_modelo_a.md`:

| | Canal endémico (lo actual) | App 1.0.0 | Base v6 (24 variables) | Conectado v6 (casos hasta t-2) |
| --- | --- | --- | --- | --- |
| ROC-AUC (meta ≥ 0,75) | – | 0,565 | 0,574 | **0,902** |
| PR-AUC (meta ≥ 0,53) | – | 0,494 | 0,488 | **0,880** |
| Brier (meta < 0,246) | – | 0,273 | 0,258 | **0,126** |
| F1 (meta > canal) | 0,746 | 0,592 | 0,594 | **0,748** |
| Precisión en "alto" (meta ≥ 0,80) | 0,852 | 0,470 | 0,487 | 0,751 |
| Sensibilidad (meta ≥ 0,80) | 0,664 | 0,863 | 0,830 | **0,964** |
| Brotes avisados con ≥ 2 semanas (meta ≥ 50 %) | 0 % | 79,2 % | 74,8 % | **88,9 %** |
| Semanas en alerta (meta ≤ 50 %) | 33,7 % | 82,9 % | 77,9 % | 68,4 % |
| Semanas de falsa alarma por municipio-año (meta ≤ 6) | 2,6 | 23,7 | 21,8 | 13,8 |
| Metas cumplidas | 3 de 9 | 2 de 9 | 2 de 9 | **6 de 9** |

Fuente: `ml/export/v6_local/comparacion_2025_v6.csv`.

**Qué dice:**

- **El modelo base no se puede mejorar sin casos recientes.** Reentrenado con más años y variables nuevas, queda igual que el de la app (ROC-AUC 0,574 frente a 0,565). Con clima, ONI, IRCA e historia no se separan bien las semanas con brote de las sin brote. Su ROC-AUC fuera de muestra por año va de 0,62 a 0,79, así que es inestable.
- **El conectado v6 es el único que supera al canal endémico.** Empata en F1 y avisa con 2 semanas o más de anticipación en el 89 % de los brotes, cuando el canal no anticipa ninguno. Su nivel "bajo" casi no se equivoca: solo el 5 % de esas semanas termina en brote. Pero alerta demasiado: 68 % de las semanas y unas 14 semanas de falsa alarma por municipio al año.
- Necesita los casos notificados hasta t-2, que la API tendría que recibir cada semana (ver `reporte_metricas_pendientes.md`).

Cambios frente al cuaderno v4: se agregó 2025, se usaron 20 pruebas de Optuna y se corrigió una fuga de información. Antes, el entrenamiento final incluía las semanas 49 a 53 del año anterior a la prueba, y su etiqueta mira semanas de la prueba. Lista completa en el docstring de `preparar_cuaderno_2025.py`.

## Modelo B: versión 7.0.0 (la que queda en la app y la API)

**Contrato:** el mismo, con las 10 variables en el mismo orden, entrada `X` y "no sé" = NaN. El ONNX tiene una sola salida, `probabilities`, que la app y la API ya leen. El umbral `prioridad_hoy` pasa de 0,4154 a **0,2852**.

**Cómo se llegó.** Se compararon los dos modelos existentes, la red 2.0.0 de la app y el Gradient Boosting v6, y se buscó lo mejor de ambos. Todo se eligió con la validación combinada: Bucaramanga 2023, la validación de Tuluá y Caldas 2023.

1. **GB v6 solo.** Ordena mejor que la red en las tres pruebas. Pero aprendió un artefacto de los datos: a un hombre de 30 años **sin ningún síntoma** le daba 0,71, es decir "consulta hoy". En los datos, las fichas con todos los síntomas en "no" suelen ser fichas graves mal llenadas.
2. **Restricción monotónica.** El GB se reentrenó con la condición de que cada síntoma solo pueda subir la probabilidad.
3. **Combinación.** Se probó `peso × red + (1 - peso) × GB` con pesos de 0 a 1. La mejor PR-AUC de validación sale con **0,2 para la red y 0,8 para el GB**. La red corrige al GB en los casos raros: la persona sin síntomas pasa a 0,278, que es "consultar y vigilar".
4. **Umbral.** Se tomó el mejor F1 con sensibilidad de al menos 0,80 en validación.

Se descartó el GB con el mismo número de alertas que la app, porque en Bucaramanga baja la seguridad a 85 %. Comparaciones completas en `ml/export/v7_local/`.

| Prueba | Modelo | Sensibilidad | Precisión | F1 | PR-AUC | ROC-AUC |
| --- | --- | --- | --- | --- | --- | --- |
| Bucaramanga 2024+ | App 2.0.0 | 0,699 | 0,375 | 0,488 | 0,599 | 0,644 |
| | **v7 (red 0,2 + GB 0,8)** | 0,859 | 0,390 | **0,537** | **0,617** | **0,688** |
| | Regla OPS | 0,795 | 0,379 | 0,513 | – | – |
| Tuluá (85 % más reciente) | App 2.0.0 | 0,768 | 0,510 | 0,613 | 0,719 | 0,686 |
| | **v7** | 0,998 | 0,457 | **0,627** | **0,750** | **0,731** |
| | Regla OPS | 0,754 | 0,505 | 0,605 | – | – |
| Caldas 2024 | App 2.0.0 | 0,662 | 0,401 | 0,500 | 0,552 | 0,633 |
| | **v7** | 0,964 | 0,358 | **0,522** | **0,589** | **0,678** |
| | Regla OPS | 0,708 | 0,394 | 0,506 | – | – |

Fuente: `ml/export/v7_local/metricas_modelo_b_v7.csv`.

Metas vigentes (`metas_rendimiento.md`), según `metas_modelo_b_v7.csv`:

| Prueba | F1 − F1 OPS (IC 95 %), app 2.0.0 | F1 − F1 OPS (IC 95 %), v7 | Hospitalizados a urgencias o consulta hoy, app 2.0.0 | Hospitalizados a urgencias o consulta hoy, v7 |
| --- | --- | --- | --- | --- |
| Bucaramanga 2024+ | −0,025 (−0,035 a −0,016) ❌ | **+0,024 (0,017 a 0,031)** ✅ | 88,2 % ❌ | **94,0 %** ✅ |
| Tuluá | +0,008 (−0,002 a 0,016) ❌ | **+0,022 (0,017 a 0,029)** ✅ | 88,5 % ❌ | **99,9 %** ✅ |
| Caldas 2024 | −0,006 (−0,024 a 0,014) ❌ | **+0,016 (0,001 a 0,028)** ✅ | 85,9 % ❌ | **97,9 %** ✅ |

**Qué dice:**

- v7 cumple las dos metas del Modelo B en las tres pruebas. La 2.0.0 no cumplía ninguna.
- **Su costo es que manda a "consulta hoy" a muchas más personas.** El porcentaje de fichas que terminan en urgencias o consulta hoy es:
  - Bucaramanga: 77 % (antes 70 %).
  - Tuluá: 99,6 % (antes 76 %).
  - Caldas: 95 % (antes 69 %).

  Todas son personas con dengue notificado, así que "consulta hoy" no es un error grave. Aun así, la precisión es baja (0,36 a 0,46) y hay que decirlo.
- **Advertencias:**
  - Para llegar aquí se miraron las pruebas varias veces (v6, GB con la carga de la app y v7). La regla de elección fue siempre la validación, pero la prueba ya no está del todo intacta.
  - El caso 3 de la demo da 0,274, muy cerca del umbral 0,2852.
- La etiqueta de Caldas se aproxima con "algún signo de alarma o dengue grave". Cuando se arma igual en Bucaramanga y Tuluá, coincide con la clasificación clínica en el 98,7 % y el 97,4 % de los casos.

Datos de entrenamiento del GB:
- Bucaramanga hasta 2022, sin 2017 a 2020.
- El 15 % más antiguo de Tuluá.
- Caldas hasta 2022.

La red 2.0.0 queda igual por dentro.

## Archivos en `ml/export/v6_local/`

Ninguno trae datos personales. Los casos de prueba del Modelo B son sintéticos.

| Archivo | Qué es |
| --- | --- |
| `modelo_riesgo_v6.onnx/.json`, `casos_prueba_riesgo_v6.json` | Base v6 (24 variables): solo como referencia; no mejora al actual |
| `modelo_riesgo_conectado_v6.onnx/.json`, `casos_prueba_riesgo_conectado_v6.json` | Conectado v6 (38 variables) |
| `paquetes_municipios_v6.json`, `vecinos_v6.json` | Variables por municipio y vecinos para el conectado |
| `comparacion_2025_v6.csv`, `metricas_modelo_a_v6.csv` | Métricas del Modelo A |
| `metricas_modelo_b_v6.csv`, `metas_modelo_b_v6.csv`, `reporte_calidad_b_v6.csv`, `resumen_b_v6.json` | Métricas del Modelo B v6 (GB solo, umbral 0,2986), que no se adoptó |
| `../v7_local/*_v7.*` | Métricas, metas y calidad del Modelo B v7. Su ONNX y su JSON están en `ml/export/modelo_sintomas.*` y en la app |

Paridad ONNX frente a scikit-learn, con faltantes: 8e-08 (base), 3e-07 (conectado) y 2e-07 (Modelo B).
