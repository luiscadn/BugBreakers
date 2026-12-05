# Reporte: metas no alcanzadas y cómo mejorar los modelos

Fecha: 4 de diciembre de 2026. Evalúa los modelos reentrenados (**v4**, cuaderno `modelos_dengue_colab_v4`). Los v4 **no están en la app ni en la API**.

## 1. Resumen

| Modelo | Metas incumplidas (de las evaluadas) | Veredicto |
| --- | --- | --- |
| A base v4 (sin casos recientes) | 6 de 9 | No usar como alerta |
| A conectado v4 | 2 de 9 | Detecta bien, pero alerta demasiado |
| B v4 (síntomas) | 4 de 5 | Mejora pequeña, no llega |

Metas del Modelo A: `docs/metas_modelo_a.md`. Metas del Modelo B: `ml/metas_rendimiento.md`.

## 2. Metas no alcanzadas

### Modelo A base v4

| Métrica | Meta | Resultado | Distancia | Qué significa |
| --- | --- | --- | --- | --- |
| ROC-AUC | 0,75 o más | 0,67 | faltan 0,08 | Todavía distingue poco |
| Brier | menor de 0,23 | 0,28 | sobran 0,05 | Las probabilidades no son creíbles |
| F1 | más de 0,82 | 0,63 | faltan 0,19 | Queda por debajo del canal endémico |
| Sensibilidad, "medio o más" | 0,80 o más | 0,54 | faltan 0,26 | Deja escapar casi la mitad de los brotes |
| Brotes avisados 2 semanas antes | 50 % o más | 41 % | faltan 9 puntos | Anticipa menos de lo necesario |
| Falsas alarmas por municipio al año | 6 o menos | 6,1 | sobra 0,1 | Muy cerca |

Sí cumple: PR-AUC (0,78), precisión en "alto" (0,83) y semanas en alerta (47 %).

Además, en "bajo" hubo brote el 55 % de las semanas: **"bajo" no significa bajo**.

### Modelo A conectado v4

| Métrica | Meta | Resultado | Distancia | Qué significa |
| --- | --- | --- | --- | --- |
| Semanas en alerta | 50 % o menos | 79 % | sobran 29 puntos | Está en alerta casi 4 de cada 5 semanas |
| Falsas alarmas por municipio al año | 6 o menos | 9,7 | sobran 3,7 | Cansaría a las brigadas |

Sí cumple: ROC-AUC (0,89), PR-AUC (0,94), Brier (0,13), F1 (0,85), precisión en "alto" (0,84), sensibilidad (0,95) y anticipación (86 %).

La variante con Chronos mejora poco (ROC-AUC 0,91; 9,3 falsas alarmas) y no se exportó.

### Modelo B v4 (prueba en Tuluá)

| Métrica | Meta | Resultado | Distancia |
| --- | --- | --- | --- |
| Sensibilidad | 0,85 o más | 0,77 | faltan 0,08 |
| F1 | 0,65 o más | 0,64 | falta 0,01 |
| ROC-AUC | 0,75 o más | 0,71 | faltan 0,04 |
| Brier | menor de 0,20 | 0,24 | sobran 0,04 |

Sí cumple: precisión (0,55).

Frente al modelo de la app mejora poco en Tuluá (F1 de 0,61 a 0,64) y algo más en Bucaramanga (de 0,49 a 0,54). El Brier de Tuluá empeora (de 0,22 a 0,24).

## 3. Por qué no se alcanzan

| Causa | A quién afecta | Evidencia |
| --- | --- | --- |
| Sin casos recientes falta la señal principal | A base | Con casos, el ROC-AUC sube de 0,67 a 0,89 |
| Los años de prueba tuvieron muchos más brotes | A | 37 % de semanas con brote antes de 2023 y 64 % en 2023–2024 |
| La calibración no se traslada a esos años | A base | Calibrar empeoró el Brier: de 0,28 a 0,32 |
| Los umbrales no se comportan igual fuera de la validación | A conectado | Se fijaron para 35 % de falsos positivos y en prueba dieron 52 % |
| Las preguntas disponibles informan poco | B | Los candidatos v4 y v1 no pasan de 0,71 en ROC-AUC en Tuluá |
| Los datos nuevos no entraron | B | Cali respondió 403, la descarga de Brasil falló y TabPFN no se ejecutó |

## 4. Riesgos del modelo v4

| Riesgo | Detalle |
| --- | --- |
| El base depende de historial que no está disponible | Supone casos con unos 6 meses de rezago; el paquete termina en 2024 |
| Resultado inestable según ese historial | Ver la simulación de abajo |
| El conectado necesita más datos que antes | Casos del municipio, del departamento y de municipios vecinos |
| No es un reemplazo directo | El A base pasa de 12 a 24 variables y el B de 10 a 15 |
| Rendimiento del B sin los datos extra, sin medir | La app hoy no pregunta estrato, gestante ni régimen, y no tiene casos recientes de la ciudad |
| Cifras posiblemente optimistas | La prueba 2023–2024 ya se había mirado |
| Fuga pequeña en el entrenamiento final del A | Incluye las últimas semanas de 2022, cuya etiqueta mira a 2023 |
| Datos faltantes sin comprobar en el A | Sus casos de prueba no incluyen filas con valores vacíos |

### Simulación del A base (semana 48 de 2026, 150 municipios, clima normal)

| Entrada | Bajo | Medio | Alto |
| --- | --- | --- | --- |
| Modelo que está en la app | 0 | 0 | 150 |
| v4 con historial de 2024 | 52 | 85 | 13 |
| v4 sin historial reciente | 1 | 51 | 98 |

Es aproximada: las variables nuevas de clima y El Niño se estimaron, y no hay casos reales de 2026 para saber cuál fila acierta. La fila sin historial depende de un manejo de datos faltantes no comprobado.

## 5. Recomendaciones

### Antes de la entrega (sin reentrenar)

| # | Acción | Responsable sugerido |
| --- | --- | --- |
| 1 | Mantener en la app los modelos actuales | ML |
| 2 | Presentar el Modelo A como orden de prioridad, no como alerta | Panel y app |
| 3 | Quitar de la app "X de cada 10 semanas parecidas terminaron en brote" | App |
| 4 | Contar v4 como experimento: más variables suben el ROC-AUC del base de 0,58 a 0,67, y aun así no basta | Presentación |
| 5 | No afirmar que se usó transferencia desde Brasil | Presentación |

### Mejorar el Modelo A

| Prioridad | Acción | Qué se espera | Esfuerzo |
| --- | --- | --- | --- |
| 1 | Conseguir casos semanales recientes (secretaría de salud o INS) y usar el conectado | Es la mejora con evidencia más fuerte | Alto: depende de un tercero |
| 2 | En el conectado, subir los umbrales con una regla fijada en validación, por ejemplo "en alerta como máximo el 50 % de las semanas" | Menos falsas alarmas, a cambio de algo de sensibilidad y anticipación | Bajo |
| 3 | Evaluar el base con el rezago real de los datos, no con 6 meses | Saber cuánto rinde de verdad en producción | Medio |
| 4 | Usar clima medido (por ejemplo Open-Meteo) en la app en vez de las respuestas | Entradas más cercanas a las del entrenamiento | Medio |
| 5 | Comparar el modelo con y sin altitud, o con variables relativas a cada municipio | Que no dependa de dónde queda el municipio | Medio |
| 6 | Calibrar con una ventana móvil de años recientes | Probabilidades más creíbles; no está garantizado | Bajo |
| 7 | Ampliar de 150 municipios o mostrar "sin estimación" en los demás | No aplicar el modelo fuera de lo que aprendió | Medio |

No se recomienda cambiar la definición de brote para mejorar cifras. La opción sin años COVID que trae el cuaderno casi no cambia la proporción de brotes de 2023–2024.

### Mejorar el Modelo B

| Prioridad | Acción | Qué se espera | Esfuerzo |
| --- | --- | --- | --- |
| 1 | Arreglar la descarga de Brasil (la librería cambió; probar con archivos de DATASUS bajados a mano) | Muchos más casos para entrenar; falta comprobar si ayuda | Medio |
| 2 | Conseguir las fichas de Cali | Una tercera ciudad para entrenar o probar | Bajo, si el portal responde |
| 3 | Probar preguntas nuevas que la persona sepa responder: enfermedades previas, dengue anterior | Más información por persona; requiere datos que las traigan | Alto |
| 4 | Medir v4 sin estrato, gestante, régimen ni casos de la ciudad | Saber si vale la pena pedirlos | Bajo |
| 5 | Elegir el umbral en validación priorizando la sensibilidad y declarar cuánta precisión se pierde | Menos casos graves sin priorizar | Bajo |

Cambiar solo el umbral no basta: el ROC-AUC no depende de él. Cualquier pregunta nueva debe respetar la privacidad (Ley 1581): sin identidad y con consentimiento.

El modelo B0 ("¿hacerse la prueba?") no conviene usarlo: ROC-AUC 0,55, cerca del azar.

## 6. Cómo evaluar la próxima versión

1. Escribir las metas y la regla de los umbrales **antes** de entrenar.
2. Probar con datos que nadie haya mirado, idealmente 2025.
3. Validar por varios años, sin que el entrenamiento vea semanas del año que se evalúa.
4. Reportar por nivel, por año y por tamaño de municipio. Para v4 faltan estos dos últimos y el peso de cada variable.
5. Comparar siempre con "alertar siempre", el canal endémico y la regla de la OPS.
6. Incluir filas con datos faltantes en los casos de prueba de cada ONNX.
7. Publicar un modelo solo si cumple las metas y las mismas entradas existen en producción.
