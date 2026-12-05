# Guion de la presentación · Arca

**Presentan:** Juan José Contreras (convence: problema, personas, demo e impacto) y Carol Mosquera (explica: datos, modelos y límites técnicos).
**Duración:** 6:00 exactos, más 4 minutos de preguntas.
**Diapositivas:** `docs/presentacion/alerta_dengue_presentacion.pptx` (10 diapositivas; en la 3, 4 y 5 hay video de respaldo).

## Cómo se reparte y por qué

| | Juan José | Carol |
| --- | --- | --- |
| Papel | Cuenta la historia y hace la demo en el celular | Responde "¿cómo lo sabemos?" y maneja el panel en la demo |
| Diapositivas | 1 a 5, el límite 3 de la 8, 9 y 10 | 6, 7 y los límites 1 y 2 de la 8 |
| Tiempo al micrófono | 3:40 | 2:20 |
| Criterios de la rúbrica | C1 (problema, a quién ayuda, mejora frente a lo actual), C4 (claridad y tiempo), C5 (desplegado y funcionando) | C2 (datos reproducibles y calidad), C3 (alternativas, métricas, dónde falla), C4 (respuestas precisas) |

Juan José no da cifras de modelos y Carol no vende: si Juan José necesita un número, se lo pasa a Carol ("Carol, ¿cuánto mejor?"). Así cada uno habla de lo que domina y el jurado oye dos voces distintas, no dos personas diciendo lo mismo.

## Qué cubre cada parte de la rúbrica

| Criterio | Dónde se cumple | Qué tiene que oír el jurado |
| --- | --- | --- |
| C1 Utilidad e impacto (25 %) | 2, 4, 5, 7, 9 | Para quién es; qué hace hoy la secretaría (canal endémico); la cifra frente a eso: detecta 89 % de los brotes frente a 73 % y avisa antes en el 72 % de los inicios |
| C2 Ingeniería de datos (20 %) | 6 | Fuentes públicas, dos comandos, sin pasos a mano, problemas encontrados y cómo se resolvieron, validación contra el INS |
| C3 Método y evaluación (20 %) | 7, 8 | Tres alternativas más simples con métricas, por qué se eligió el modelo y dónde falla cada una |
| C4 Presentación (20 %) | Todas | Sin tecnicismos, los tres límites dichos por nosotros, seis minutos |
| C5 Código y producto (15 %) | 3, 4, 5, 9 | Funciona de punta a punta, está desplegado, el código es público y tiene pruebas |

## El guion

Lo que va entre corchetes es acción, no se dice. Los tiempos son acumulados.

### 1 · Portada · 0:00 a 0:15 · Juan José

> Buenos días. Soy Juan José y ella es Carol, del equipo BugBreakers. Les presentamos Arca: una app para la gente, con Zancu, y un panel para la secretaría de salud, con Repe, conectados entre sí.

### 2 · El problema · 0:15 a 0:50 · Juan José

> Hoy, en Colombia, una secretaría de salud sabe que hay un brote de dengue con el canal endémico: compara los casos de esta semana con los de años anteriores. El problema es que esa alarma se enciende cuando el brote ya empezó.
>
> Y del otro lado está la gente. En un barrio o una vereda con mala señal, alguien con fiebre no sabe si es urgente, y quien ve un criadero no tiene a quién avisar.
>
> Y hay un problema más: el dato oficial llega tarde también para cualquier modelo. Los casos públicos se publican con meses de retraso.
>
> Construimos para esas dos personas: la que vive el dengue y la que decide a dónde mandar la brigada.

### 3 · Arca, la app · 0:50 a 1:40 · Juan José, con el celular

[El video corre solo detrás. Juan José hace la demo en vivo en su celular, ya abierto en Cali.]

> Esta es Arca. Pueden escanear el código: se abre desde un enlace, sin instalar nada y sin registrarse.
>
> [Activa el modo avión.] La pongo en modo avión, porque así la usa mucha gente.
>
> [Síntomas → Empezar → "¿Dolor de estómago fuerte?" → Sí.] Le digo que tengo un dolor de estómago fuerte, y me dice de inmediato: ve a urgencias. Eso no lo decide un modelo: lo decide una regla de la Organización Panamericana de la Salud. Y fíjense que la app nunca dice que tienes dengue; te dice qué hacer.
>
> [Reportar → Criadero → Llantas con agua → acepta → Guardar.] Ahora reporto un criadero: llantas con agua. Queda guardado en el teléfono, sin mi nombre y con una zona de un kilómetro, nunca mi dirección.

### 4 · Un reporte, de ida y vuelta · 1:40 a 2:20 · Juan José y Carol

[Carol ya tiene el panel abierto en Reportes, con la sesión iniciada.]

> **Juan José:** [Quita el modo avión.] Vuelve la señal y el reporte se envía solo. Carol, ¿llegó?
>
> **Carol:** [Busca "Llantas con agua".] Aquí está, en el panel de la secretaría, sin la etiqueta de simulado: es el que acabas de hacer. Lo verifico… [cambia el estado con motivo] y lo marco como atendido.
>
> **Juan José:** [Abre Mis datos y muestra la pantalla.] Y en mi celular dice "Atendido". La persona que avisó sabe que alguien hizo algo. Eso es lo que no existe hoy: el aviso va y la respuesta vuelve.

### 5 · Arca, el panel · 2:20 a 2:50 · Juan José

[Carol pasa al mapa del panel mientras Juan José habla.]

> Este es el panel. La secretaría entra con su usuario y solo ve sus municipios. Tiene dos mapas que nunca se mezclan: los casos reales que se notificaron y la predicción del modelo. Ordena los municipios por prioridad y muestra la historia de cada uno.
>
> Responde una sola pregunta: ¿a dónde mando la brigada esta semana? Y tiene a Repe, un asistente que responde sobre los datos del panel; en la app, el asistente es Zancu. Carol, cuéntales de dónde sale esa predicción.

### 6 · Los datos · 2:50 a 3:35 · Carol

> Todo sale de datos públicos. Un comando descarga diecinueve fuentes: los casos del Instituto Nacional de Salud y de OpenDengue, el clima de la NASA, la población del DANE. Otro comando arma una tabla de cada municipio del país por semana desde 2007: más de un millón de filas. No hay pasos a mano.
>
> Los datos no venían limpios. Faltaba todo 2020, una fuente no traía los códigos de los municipios y el clima satelital pone a Cali seis grados más fría de lo que es. Cada problema quedó escrito con las filas que afectó y lo que decidimos. Y comparamos los totales con los del Instituto: la diferencia es menor al 1,5 %.

### 7 · Los modelos · 3:35 a 4:40 · Carol

> La pregunta es: ¿habrá brote en este municipio en dos a cuatro semanas? Lo probamos con 2023 y 2024, años que el modelo no vio, en 150 municipios, contra lo que se hace hoy y contra alternativas más simples.
>
> El canal endémico, lo de hoy, detecta el 73 % de los brotes. Acierta mucho cuando alerta, pero llega tarde: por definición no avisa antes.
>
> Una regla simple, sin inteligencia artificial y con los mismos datos, detecta el 75 % y avisa antes en un tercio de los casos.
>
> Nuestro modelo detecta el 89 %, acierta el 85 % de las veces que alerta y avisa con dos semanas o más de anticipación en el 72 % de los brotes. Dos semanas es el tiempo de mandar una brigada antes del pico.
>
> El costo son más falsas alarmas: unas cinco semanas al año por municipio, frente a dos del canal. Y algo que aprendimos: probamos varios algoritmos y rinden parecido. Lo que hace la diferencia es tener los casos recientes.

### 8 · Dónde puede fallar · 4:40 a 5:20 · Carol y Juan José

> **Carol:** Les decimos dónde falla. Uno: el modelo necesita el conteo semanal de casos, y los datos públicos llegan hasta 2024. Por eso hoy lo mostramos sobre 2023 y 2024, y hay que confirmarlo con 2025.
>
> Dos: la app, cuando no tiene esos datos, usa solo el clima y la historia, y así pone a casi todo el país en riesgo alto. Por eso ahí lo usamos para comparar municipios, no para declarar brotes.
>
> **Juan José:** Y tres: el cuestionario de síntomas no está validado con pacientes. Orienta, no diagnostica. Antes de usarlo en serio necesita revisión médica.

### 9 · En una frase · 5:20 a 5:50 · Juan José

> En una frase: Arca no es una app y un panel; es vigilancia participativa. Los datos oficiales llegan tarde, y Arca produce señales al día: cuestionarios de síntomas y reportes, anónimos y por zona, que alimentan la alerta temprana. La gente no solo recibe la alerta: la alimenta.
>
> Todavía no hemos medido si esas señales se adelantan a los casos: eso necesita semanas de uso real. Lo que sí está medido es el modelo del panel: con los casos recientes, avisa con dos semanas o más en el 72 % de los brotes, frente al 26 % del canal endémico con el mismo dato. Está desplegado y funciona hoy, con el código público y más de cuatrocientas pruebas automáticas.

### 10 · Gracias · 5:50 a 6:00 · Juan José

> Gracias. La app y el repositorio son públicos, y les dejamos la clave del panel para que lo prueben.

## Preguntas del jurado: quién responde y qué decir

Regla: responde quien sabe. Si la pregunta es mixta, empieza Juan José con el "para qué" y Carol cierra con el número. Respuestas de 20 a 30 segundos; si no se sabe algo, se dice "no lo medimos" y qué haría falta.

| Pregunta | Responde | Respuesta |
| --- | --- | --- |
| ¿Quién usaría esto y por qué lo instalaría? | Juan José | La secretaría usa el panel aunque nadie tenga la app: funciona con los casos oficiales. La app suma señales; se reparte con las campañas que ya hacen las secretarías y no pide registro. |
| ¿Por qué esto no existe ya? | Juan José | Existen tableros y existe el canal endémico, pero llegan tarde y en un solo sentido. Lo nuevo es avisar antes y que la respuesta vuelva a quien reportó. |
| ¿Un reporte con la ubicación a 1 km sirve para mandar una brigada? | Juan José | Hoy sirve para ver en qué zona se juntan los avisos, no para llegar a un lote. Lo siguiente es pedir la ubicación exacta, con permiso, solo para reportes de lugares, no de personas. |
| ¿Qué pasa con la privacidad? | Juan José | No pedimos nombre, documento ni dirección; la ubicación va redondeada a 1 km y con consentimiento. El panel no muestra grupos de menos de cinco registros. |
| ¿Qué tan bueno es el cuestionario de síntomas? | Juan José, y Carol si piden cifras | No diagnostica. Un signo de alarma manda a urgencias por regla de la OPS, sin modelo. El modelo de síntomas (versión 7.0.0) le gana poco a la regla de la OPS, pero en las tres pruebas (Bucaramanga, Tuluá y Caldas; F1 0,63 frente a 0,61 en Tuluá), y manda a urgencias o consulta hoy al 94-99 % de quienes terminaron hospitalizados. A cambio, manda a consulta hoy a muchas personas sin complicación; por eso mandan las reglas. |
| ¿El modelo que usa la app le gana al canal endémico? | Carol | No. Sin casos recientes no le gana (F1 0,78 frente a 0,82) y alerta casi siempre. Por eso en la app sirve para comparar municipios, no para alertar. El que gana es el que usa los casos de hace dos semanas. |
| ¿Una regla simple no hace lo mismo? | Carol | La medimos. Con los mismos datos, la regla detecta 75 % y avisa antes en 34 % de los inicios; el modelo, 89 % y 72 %. La regla empata con el canal. |
| El 64 % de las semanas de prueba fueron brote. ¿No está inflada la etiqueta? | Carol | El canal quedó bajo por 2020 y 2021, años con pocos casos. Por eso no nos quedamos con el F1: alertar siempre ya da 0,78. Miramos sensibilidad, precisión y falsas alarmas por separado. |
| ¿Hay fuga de información? | Carol | El modelo usa casos hasta dos semanas antes y el límite del canal de las semanas que predice, que sale de los cinco años anteriores: todo se conoce de antemano. |
| ¿Miraron la prueba más de una vez? | Carol | Sí, y está escrito en el repositorio. Por eso cada decisión se tomó en validación, con años de 2016 a 2022, y la prueba limpia será 2025. |
| ¿Cómo manejan el retraso de notificación del SIVIGILA? | Carol | El modelo solo usa casos de hasta dos semanas antes. No simulamos datos incompletos en tiempo real, así que la cifra es optimista; está en los límites. |
| ¿Dónde falla el modelo? | Carol | En años con pocos brotes, como 2016, alerta de más y queda por debajo del canal. Y en municipios con pocos casos tiene más falsas alarmas. |
| ¿Los datos del panel son reales? | Carol | Los casos y la predicción, sí. Las señales de la comunidad son de demostración y van rotuladas "Simulado". El reporte de la demo es real. |
| ¿Las señales de la app predicen brotes? | Juan José, y Carol si piden detalle | Todavía no lo sabemos y no lo afirmamos. Para saberlo hay que comparar, durante varias semanas, los cuestionarios con prueba recomendada o signos de alarma contra los casos notificados. Hoy sirven para que la secretaría vea dónde revisar primero. Lo que sí está medido es el modelo del panel (72 % de brotes avisados con 2 semanas o más, frente al 26 % del canal). |
| ¿Por qué Zancu en la app y Repe en el panel? | Juan José | Zancu es el mosquito que le enseña a la gente a no dejarlo vivir; Repe, el repelente, ayuda a la secretaría a leer sus datos. Comparten el mismo conocimiento de dengue (OPS y MinSalud). |
| ¿Por qué no hay riesgo por barrio ni datos de 2026? | Carol | No hay casos públicos por barrio ni serie municipal después de 2024. Por debajo del municipio solo mostramos población expuesta. |

## Si algo falla

| Si pasa esto | Hacer esto |
| --- | --- |
| No hay internet o la app no abre | Juan José narra sobre el video de la diapositiva 3; no se espera más de 5 segundos |
| El reporte no llega al panel | Carol pasa a la diapositiva 4 y narran sobre el video del ciclo: "así se ve cuando llega" |
| El panel pide clave otra vez | Mismo video de la diapositiva 4 |
| Van tarde al minuto 4:40 | Carol dice solo los límites 1 y 3 y Juan José pasa directo a la diapositiva 9 |

## Antes de subir

- [ ] Ensayar dos veces con cronómetro, una con alguien de fuera del equipo.
- [ ] Celular de Juan José con la app abierta en Cali, brillo al máximo y sin notificaciones.
- [ ] Panel abierto por Carol en Reportes, con la sesión iniciada en otro computador o pestaña.
- [ ] Despertar la API diez minutos antes: abrir https://alerta-dengue-api.onrender.com/v1/salud
- [ ] Revisar con F5 que los tres videos arranquen solos.
- [ ] Tarjeta con la clave del panel para el jurado.
- [x] Videos regrabados el 5-dic con lo último: la app con Zancu, la ronda y el reporte escrito; el panel con **Repe**; y el ciclo completo con un subtítulo por paso. Detalle en `docs/presentacion.md`.
