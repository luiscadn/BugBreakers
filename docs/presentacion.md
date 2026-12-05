# Presentación · guion de 6 minutos, demo en vivo y preguntas

Escrito el 5-dic-2026. Las cifras salen de `ml/export/v4_local/` (comparación justa, anticipación y remuestreo), de `ml/export/modelo_riesgo_conectado.json` y de `ml/export/zancu/metricas_zancu.json`. Si se vuelve a correr un modelo, revisar que sigan iguales.

## Archivos de la presentación (`docs/presentacion/`)

| Archivo | Qué es |
| --- | --- |
| `alerta_dengue_presentacion.pptx` | 10 diapositivas sobre la plantilla del equipo, con el guion en las notas del orador. La demo va en tres diapositivas con video: la app (3), el reporte que viaja de la app al panel y vuelve (4) y el panel (5). Los videos arrancan solos, se repiten y van sin sonido. Tipografía DM Sans: si el computador no la tiene, usar el PDF |
| `alerta_dengue_presentacion.pdf` | Respaldo sin video |
| `guion.md` | **Guion vigente** para dos personas, una sola voz por diapositiva: Juan José Contreras (1 a 5: problema y demo) y Carol Mosquera (6 a 10: datos, modelos, límites y cierre). Para cada diapositiva de Carol dice qué hay en pantalla, qué señalar y qué hace Juan José mientras tanto. Tiempos, qué cubre de la rúbrica, quién responde cada pregunta y qué hacer si algo falla. Las notas del orador del PowerPoint traen la versión anterior, con voces compartidas. Usa las cifras del conectado 4.2.0 del README; **la tabla de cifras de más abajo es de la versión 4.1 y ya no se usa** |
| `recorrido_app_arca.mp4` | La app a tamaño de teléfono (1 min 1 s, regrabado el 5-dic): bienvenida e inicio, Mi zona con imágenes y precauciones según las respuestas, la ronda semanal, síntomas hasta un signo de alarma, Zancu, reporte escrito sin internet y Mis datos. **Grabado en local** (app y API de `develop`, base de demostración); no tocó producción |
| `ciclo_completo_app_panel.mp4` | El ciclo completo (1 min 5 s, regrabado el 5-dic), con un subtítulo por paso: el celular reporta "Llantas con agua en el lote de la esquina", el panel lo encuentra, lo verifica y lo marca atendido con motivo, y el celular lo ve "Atendido" en Mis datos. **Grabado en local** con datos de demostración; no tocó producción |
| `recorrido_panel.mp4` | Recorrido del panel Arca (1 min 5 s, regrabado el 5-dic): login, resumen y mapa (datos reales y predicción del Modelo A 4.2.0), **Repe** respondiendo "¿Dónde intervengo primero?" y "¿Qué tan confiable es el modelo?", señales de la comunidad, serie de Cali con canal endémico, estadísticas y reportes. **Grabado en local** con la base cargada por el pipeline y datos de demostración rotulados "Simulado" |
| `qr_app.png`, `qr_panel.png` | Códigos para la demo en vivo |

Falta: probar la reproducción automática en modo presentación y poner nombres a VOZ 1, 2 y 3.

Hallazgos al grabar el ciclo (5-dic):

- El ciclo completo funciona de punta a punta en local: reporte desde la app → panel → "Atendido" en Mis datos.
- Desde "recibido" el panel solo deja verificar o descartar; "Marcar atendido" aparece después de verificar. En la demo son dos cambios de estado, cada uno con motivo.
- **El panel muestra la hora del reporte en UTC:** un reporte hecho a las 2:34 a. m. sale como 7:34 a. m. No se corrigió.
- En la app, el botón del reporte dice "Enviar reporte" con internet y "Guardar reporte" sin internet.

## Un solo nombre y una sola historia

- **Nombre:** se presenta como **Arca**, con dos caras: la app del ciudadano (su asistente es **Zancu**, el mosquito) y el panel de la secretaría (su asistente es **Repe**, el repelente). Después, "la app" y "el panel".
- **Historia en una frase:** "Lo que una persona reporta en su barrio, sin internet, llega a la secretaría; y lo que la secretaría hace, le llega de vuelta a la persona."
- **Dos o tres voces**, no seis. Quien no habla maneja el celular o el panel.
- **No se muestra:** el chat en detalle, la voz, las columnas 3D, las comunas, el riesgo comparado ni el Modelo B (una frase basta).

## Guion

| Tiempo | Qué se dice y qué se ve |
| --- | --- |
| 0:00–0:35 | **Problema.** "En Colombia la alerta de dengue se enciende con el canal endémico: avisa cuando los casos ya pasaron lo normal, es decir, cuando el brote ya empezó. Y la secretaría decide con datos que llegan tarde." Para quién: la persona en una zona con mala señal y quien decide dónde mandar la brigada. |
| 0:35–2:20 | **Demo: el ciclo completo.** Ver "Demo en vivo". |
| 2:20–3:05 | **Datos.** Guion de `docs/presentacion_datos.md`, recortado a 45 segundos: dos comandos, sin pasos a mano, tres problemas resueltos, totales validados contra el INS. |
| 3:05–4:25 | **Modelos.** Tabla de "Cifras". "Sin casos recientes, el modelo no le gana al canal endémico y no lo usamos como alerta. Con los casos de hace dos semanas, sí." |
| 4:25–5:20 | **Dónde falla.** Los tres límites, dichos por el equipo. |
| 5:20–6:00 | **Cierre.** "Arca es vigilancia participativa: los datos oficiales llegan tarde y la app produce señales al día, anónimas y por zona, que alimentan la alerta temprana. La gente no solo recibe la alerta: la alimenta. Lo medido: de cada 10 brotes, el modelo del panel avisa 7 con dos semanas de anticipación; el método actual, menos de 3." |

## Demo en vivo (1:45)

Preparación: `docs/presentacion/qr_app.png` en la diapositiva. El panel abierto en "Reportes", con el usuario demo (ve Cali, Tuluá y Bucaramanga). La API despierta (`/v1/salud`) diez minutos antes. Un celular del equipo ya con la app abierta en Cali, por si el del jurado falla.

1. **(20 s)** "Escaneen este código. Se abre sin instalar nada." Elegir **Cali** (el usuario demo solo ve Cali, Tuluá y Bucaramanga).
2. **(25 s)** En el celular del equipo, **modo avión**. "Tengo síntomas" → vómito que no para: Sí. Pantalla "Ve a urgencias ahora". "Esto lo decide una regla de la OPS, no un modelo, y funciona sin internet. No diagnostica."
3. **(20 s)** "Reportar" → criadero, una frase, aceptar. "Quedó guardado en el teléfono."
4. **(15 s)** Quitar el modo avión. El reporte se envía solo.
5. **(15 s)** En el panel, recargar "Reportes": aparece el reporte, **sin la etiqueta «Simulado»**. "Este es real; los que tienen la etiqueta son de demostración."
6. **(10 s)** En el panel, marcarlo como **atendido**, con motivo.
7. **(10 s)** En el celular, abrir **Mis datos**: el reporte dice "Atendido". "La persona sabe que alguien lo vio."

Si falla el wifi: video de respaldo con estos mismos siete pasos. Hay que grabarlo antes.

**Ensayar los pasos 5 a 7 al menos dos veces.** El estado de los reportes en "Mis datos" es nuevo (5-dic) y solo está probado con pruebas automáticas, no en un celular.

## Cifras (prueba 2023–2024, 150 municipios, años que el modelo no vio)

| Alternativa | Brotes que detecta | Alertas que se confirman | Inicios de brote avisados 2 semanas antes o más | Semanas de falsa alarma por municipio al año |
| --- | --- | --- | --- | --- |
| Canal endémico (lo que se hace hoy) | 73 % | 93 % | 0 % (por definición) | 1,8 |
| Canal endémico con el dato de hace 2 semanas | 71 % | 91 % | 26 % | 2,3 |
| Regla simple, sin ML (casos de hace 2 semanas sobre el límite que viene) | 75 % | 91 % | 34 % | 2,4 |
| **Modelo conectado, aviso alto** | **81 %** | **90 %** | **51 %** | **3,0** |
| Modelo conectado, aviso medio | 91 % | 83 % | 76 % | 6,3 |

- **Frase de impacto:** "Con los casos de hace dos semanas, el modelo acierta casi tanto como el canal endémico cuando alerta (90 % frente a 93 %), detecta más brotes (81 % frente a 73 %) y avisa con dos semanas o más de adelanto en la mitad de los inicios. La regla sin ML, con el mismo dato, avisa en un tercio."
- **Con incertidumbre** (remuestreo por municipio): frente al canal, el aviso alto gana 8 puntos de sensibilidad (intervalo del 95 %: 6,5 a 9,6) y pierde 3 de precisión (2,1 a 4,1).
- **El costo:** 3,0 semanas de falsa alarma por municipio al año frente a 1,8.
- **No decir "74 % frente a 0 %".** El canal no puede anticipar por definición; la comparación justa es contra el canal con rezago y la regla simple.
- **Figura** `ml/figuras/A10_aviso_conectado.png` (Cali, Tuluá y Bucaramanga): sirve para mostrar que el aviso alto acompaña el brote casi sin falsas alarmas. **No sirve para decir que avisa antes:** en esas tres ciudades el aviso alto se adelantó al inicio en 0 de 1, 3 de 6 y 1 de 4 casos. Si se muestra, se dice así.
- **Zancu** (una frase, si hay tiempo): "El chat entiende otras formas de decir lo mismo: pasó de 54 % a 86 % en nuestras frases de prueba. Son frases simuladas de distintas regiones, no de usuarios reales."

## Los tres límites que decimos nosotros

1. **El modelo que corre hoy en la app sobrealerta.** Sin casos recientes pone casi todo el país en alto. Sirve para ordenar, no para declarar brotes.
2. **La mejora es un backtest.** El modelo bueno necesita los casos semanales de la secretaría, y los datos públicos terminan en 2024. Además, la prueba 2023–2024 se miró más de una vez: hay que confirmarlo con 2025.
3. **El cuestionario de síntomas no está validado con pacientes.** Las reglas salen de la guía de la OPS y un signo de alarma nunca pasa por el modelo; antes de un uso real falta revisión clínica.

## Preguntas difíciles

| Pregunta | Respuesta | Quién |
| --- | --- | --- |
| ¿El modelo desplegado le gana al canal endémico? | No. Sin casos recientes no pasa de ROC-AUC 0,70 y lo rotulamos "fiabilidad baja". Gana el que usa los casos de hace dos semanas. | |
| ¿Y por qué ese no está en vivo? | No hay casos semanales públicos después de 2024. Se ve en el panel como backtest de 2023–2024. | |
| ¿Una regla simple no hace lo mismo? | La medimos. Con el mismo dato, la regla detecta el 75 % y avisa antes en un tercio de los inicios; el modelo, 81 % y la mitad. La regla empata con el canal. | |
| El 64 % de las semanas de prueba son "brote". ¿No está inflada la etiqueta? | El canal quedó bajo por 2020 y 2021. Por eso no nos quedamos con el F1: alertar siempre da 0,78. Miramos sensibilidad, precisión y falsas alarmas por separado. | |
| ¿El "límite futuro" no es fuga de información? | No. Es el límite del canal de las semanas que se predicen, y sale de los cinco años anteriores: se conoce de antemano. | |
| ¿Miraron la prueba más de una vez? | Sí, y está escrito. Por eso reportamos también los años de validación, y falta confirmar con 2025. | |
| ¿Los datos del panel son reales? | Los casos y la predicción, sí. Las señales de la comunidad son de demostración y van rotuladas "Simulado". El reporte que acaban de ver entrar es real. | |
| ¿Un reporte con la ubicación a 1 km sirve para mandar una brigada? | Hoy sirve para saber en qué zona hay más avisos, no para llegar a un lote. Lo que sigue es pedir ubicación exacta, con permiso, solo para reportes de lugares. | |
| ¿Qué pasa si nadie usa la app? | El panel funciona con los casos oficiales aunque no haya un solo reporte. La app suma señales; no es condición. | |
| ¿El Modelo B sirve? | Le gana poco a la regla de la OPS, pero en las tres pruebas (Bucaramanga, Tuluá y Caldas; F1 0,63 frente a 0,61 en Tuluá) y manda a urgencias o consulta hoy al 94-99 % de quienes terminaron hospitalizados. A cambio, manda a consulta hoy a muchas personas sin complicación. Por eso mandan las reglas. | |
| ¿Por qué no hay riesgo por barrio ni datos de 2026? | No hay casos públicos por barrio, ni serie municipal después de 2024. | |

## Antes de salir

- [ ] Recalcular predicciones si se recargaron los paquetes; abrir la app y ver que el inicio muestra el riesgo de Cali.
- [ ] `main` al día con `develop`; abrir el repo en una ventana privada.
- [ ] Ensayar la demo completa dos veces, una con el celular de alguien de fuera.
- [ ] Video de respaldo grabado.
- [ ] Clave del usuario demo en una tarjeta para el jurado.
- [ ] Ningún push a `develop` después de las 8:30: cada uno vuelve a desplegar.
