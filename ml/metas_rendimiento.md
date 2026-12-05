# Rendimiento de los modelos frente a sus metas

Actualizado el 5 de diciembre de 2026 con la corrida de los experimentos X6 a X13 (`ml/experimentos_v4_mejoras.py`). Todas las cifras de la tabla principal las calcula `python ml/metas_reformuladas.py` y quedan en `export/v4_local/metas_reformuladas.csv`.

## Resumen

| Modelo | Dónde se usa | ¿Cumple sus metas? | En una frase |
| --- | --- | --- | --- |
| **A conectado 4.2.0** (con casos hasta t-2) | API: manifiesto y backtest de la serie del municipio en el panel | **7 de 8** | Le gana al canal endémico con el mismo dato y avisa antes. Le falta poco en semanas de falsa alarma en validación |
| A base 1.0.0 (sin casos recientes) | App sin internet | Su única meta, ordenar mejor que el azar | No sirve para alertar, y no se presenta como alerta |
| B síntomas 2.0.0 | App | Sin medir con intervalo | Empata con la regla OPS; por eso mandan las reglas |

## Por qué se reformularon las metas

Las metas del 4 de diciembre (por ejemplo, precisión de 0,85 o "bajo" con menos del 20 % de brotes) tenían tres problemas:

1. **Dependían de cuántos brotes hubo en el periodo.** En la prueba 2023–2024 el 64 % de las semanas termina en brote. Ahí, "alertar siempre" ya saca precisión 0,64 y F1 0,78, y la meta mínima de F1 (0,82) quedaba apenas por encima de no hacer nada. En validación (2016–2019 y 2022) solo el 30 % son brote, y las mismas metas son mucho más difíciles. Una misma vara no servía para los dos periodos.
2. **Las ideales chocan entre sí.** Pocas falsas alarmas y mucha anticipación a la vez no se logran con un solo umbral. El límite está en la información de los datos, no en la cantidad de filas.
3. **Se fijaron después de ver los resultados** y sin un estándar oficial detrás.

Las metas nuevas comparan contra una referencia (el canal endémico, la regla OPS o el promedio de brotes) o usan métricas que no cambian con la proporción de brotes: sensibilidad, falsos positivos, ROC-AUC y anticipación. Cada cifra va con su intervalo cuando se puede calcular. Las metas originales quedan al final de este documento, para que se vea qué cambió.

## Modelo A conectado 4.2.0

Modelo de la corrida del 5 de diciembre (150 municipios). Política de alerta: el nivel "medio" se enciende solo con dos semanas seguidas sobre el umbral, y el "alto" enciende de inmediato (elegida en X10). "Validación anidada" quiere decir que, para cada año de validación, los umbrales se fijaron con los otros años.

| # | Meta | Conjunto | Valor | Referencia | ¿Cumple? |
| --- | --- | --- | --- | --- | --- |
| 1 | **Le gana al canal con el mismo dato:** diferencia de F1 > 0, con el intervalo del 95 % por encima de 0 | Validación anidada | +0,046 [0,032; 0,060] | Canal con rezago t-2 | ✅ |
| 2 | **Avisa antes:** brotes avisados con 2 semanas o más, al menos el doble que el canal con rezago | Validación anidada | 67,5 % | 23,4 % | ✅ |
| | | Prueba 2023–2024 | 72,2 % | 26,1 % | ✅ |
| 3 | **Distingue riesgo de no riesgo:** ROC-AUC de 0,85 o más | Validación | 0,914 | 0,50 es azar | ✅ |
| | | Prueba 2023–2024 | 0,909 | | ✅ |
| 4 | **Sensibilidad de 0,80 o más con falsos positivos de 30 % o menos** | Validación anidada | 0,824 y 16,7 % | | ✅ |
| | | Prueba 2023–2024 | 0,891 y 29,1 % | | ✅ |
| 5 | **Costo para la secretaría:** 6 semanas de falsa alarma por municipio al año o menos | Validación anidada | 6,11 | | ❌ por poco |
| | | Prueba 2023–2024 | 5,40 | | ✅ |
| 6 | **Probabilidades útiles:** índice de habilidad de Brier > 0 frente a predecir siempre el promedio de brotes | Validación | 0,51 | Promedio 29,5 % | ✅ |
| | | Prueba 2023–2024 | 0,47 | Promedio 64,4 % | ✅ |
| 7 | **Niveles que separan:** "alto" termina en brote al menos 1,25 veces más que el promedio, y "bajo" la mitad o menos | Prueba 2023–2024 | Alto 1,40 veces · bajo 0,34 veces | Promedio 64,4 % | ✅ |
| 8 | **Estable entre años:** F1 no menor que el canal con rezago en al menos 4 de 5 años | Validación anidada por año | 4 de 5 | Pierde en 2016 | ✅ |

Notas:

- La meta 5 es absoluta a propósito: es cuántas veces una secretaría se movilizaría por nada.
- Las metas 3 y 6 usan la misma probabilidad del modelo; la política de alerta no las cambia.
- La meta 7 falta medirla en validación, porque necesita las predicciones fuera de muestra por nivel.
- En 2016 (26 % de semanas con brote) el umbral "medio" alerta de más: 41,5 % de falsos positivos. Ese es el caso que más falla.

### Lo que no cambió el modelo, y por qué

Cada experimento tenía su regla de decisión escrita en la celda antes de ver resultados, y se decidió con validación anidada, nunca con la prueba.

| Experimento | Qué probó | Resultado | Decisión |
| --- | --- | --- | --- |
| X10 · umbral por tamaño de municipio | Un umbral por tercio de municipios | Con sensibilidad de 85 % por grupo, igual que el umbral único. Con F1 máximo, menos falsas alarmas pero 16 puntos menos de anticipación | No entra |
| X10 · histéresis | "Medio" solo con dos semanas seguidas | Validación anidada: 6,1 semanas de falsa alarma frente a 7,1, con F1 0,742 frente a 0,736 | **Entra: es el 4.2.0** |
| X12 · histéresis con umbral más sensible | Umbral "medio" con sensibilidad de 87,5 %, 90 % y 92,5 % | Ninguna variante deja "bajo" tan limpio como el 4.1 sin subir las falsas alarmas (`niveles_politica_modelo_a.csv`) | No entra |
| X13 · fase epidémica nacional | Cuatro variables con los casos del país en t-2 | PR-AUC de validación igual (0,777 frente a 0,777); la regla pedía +0,005. Mejora un poco 2016 y 2017 y las falsas alarmas (5,9 frente a 6,1 en validación anidada) (`fase_nacional_modelo_a.csv`) | No entra. Candidata para evaluarla en 2025 |

### Límites

- **La prueba 2023–2024 ya se miró varias veces.** La validación anidada reduce ese problema, pero no lo elimina. La prueba limpia será 2025, cuando el INS publique sus datos.
- **El modelo necesita los casos semanales recientes** del municipio, su departamento y sus vecinos. Hoy el panel lo muestra con el backtest 2023–2024, no con datos en vivo.
- **El algoritmo aporta poco frente a una regresión logística** con las mismas variables (F1 0,730 frente a 0,736 en validación anidada). Lo que da el valor son los datos recientes y las variables nuevas, no la complejidad del modelo.

## Modelo A base 1.0.0, sin casos recientes

| Meta | Conjunto | Valor | ¿Cumple? |
| --- | --- | --- | --- |
| **Ordena mejor que el azar:** ROC-AUC > 0,5 con el intervalo del 95 % por encima de 0,5 (remuestreo por municipio) | Prueba 2023–2024 | 0,560 [0,530; 0,590] | ✅ |

Ya no se le pide alertar: está medido que sin casos recientes ninguna variante pasa de ROC-AUC 0,70. Se usa para comparar municipios entre sí ("riesgo comparado") y para las precauciones según el lugar. No se presenta como una alerta de brote.

En producción, el 4 de diciembre, el mapa desplegado ponía 1.119 de 1.122 municipios en "alto". La app usaba el modelo correctamente; el problema está en el modelo y sus umbrales.

## Modelo B, síntomas

| Meta | Conjunto | Valor | Referencia | ¿Cumple? |
| --- | --- | --- | --- | --- |
| **Aporta frente a la regla OPS:** diferencia de F1 > 0 con intervalo | Tuluá (externa) | F1 0,613 · sensibilidad 0,769 | OPS: F1 0,605 · sensibilidad 0,754 | Sin intervalo. Con una diferencia tan pequeña, lo más probable es que no aporte |
| **Seguridad del recorrido completo** (reglas y modelo): al menos 90 % de los casos graves u hospitalizados en "urgencias" o "consulta hoy" | Fichas reales | Sin medir | | Pendiente |

Ninguna alternativa probada pasa de ROC-AUC 0,72. Faltan variables (comorbilidades, más ciudades), no otro algoritmo. Por eso en la app mandan las reglas clínicas, y el modelo solo ajusta la prioridad dentro de lo que las reglas permiten.

## Metas originales (4 de diciembre) y por qué se cambiaron

| Modelo | Meta original | Problema |
| --- | --- | --- |
| A | F1 de 0,82 o más | En la prueba, alertar siempre ya da 0,78: dependía del porcentaje de brotes |
| A | Precisión de 0,78 (mínima) y 0,85 (ideal) | La precisión sube sola cuando hay más brotes |
| A | Brier menor de 0,20 | Predecir siempre el promedio ya da 0,23 en la prueba y 0,21 en validación |
| A | "Bajo" con menos del 20 % de brotes | Casi imposible cuando el 64 % de las semanas son brote; en validación es fácil |
| A | Falsos positivos de 15 % y 3 semanas de falsa alarma (ideales), con 75 % de anticipación | No se pueden cumplir a la vez con un solo umbral |
| B | Sensibilidad de 0,85 y ROC-AUC de 0,75 | Sin variables nuevas, ningún algoritmo pasa de 0,72. La prueba en Tuluá tiene pocas fichas y la sensibilidad se mide con varios puntos de margen |

Con las metas originales, el conectado 4.2.0 en la prueba cumplía todas las mínimas salvo "bajo" con menos del 20 % (dio 21,8 %).

## De dónde salen las cifras

| Cifra | Fuente |
| --- | --- |
| Tabla de metas reformuladas | `python ml/metas_reformuladas.py` → `export/v4_local/metas_reformuladas.csv` |
| Comparación con el canal, la regla simple y la logística | `export/v4_local/comparacion_justa_modelo_a.csv` (X6) y `validacion_anidada_modelo_a.csv` (X11) |
| Intervalos del 95 % | `export/v4_local/bootstrap_diferencias_modelo_a.csv` (prueba, X8) y `bootstrap_validacion_modelo_a.csv` (validación, X11) |
| Políticas de alerta, niveles y fase nacional | `export/v4_local/politicas_alerta_modelo_a.csv` (X10), `niveles_politica_modelo_a.csv` (X12) y `fase_nacional_modelo_a.csv` (X13) |
| Por año y por tamaño | `export/v4_local/metricas_por_anio_tamano_modelo_a.csv` (X9) |
| Modelo base y Modelo B | `export/backtest_2023_2024.csv`, `export/modelo_sintomas.json` y `export/metricas_modelos.csv` |
