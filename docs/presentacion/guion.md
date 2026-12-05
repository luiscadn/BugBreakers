# Guion de la presentación · Arca

**Presentan:** Juan José Contreras (diapositivas 1 a 5) y Carol Mosquera (diapositivas 6 a 10).
**Duración:** 6:00 exactos, más 4 minutos de preguntas.
**Regla:** una diapositiva, una sola voz. Quien no habla maneja la demo o pasa las diapositivas.

**Diapositivas:** `docs/presentacion/alerta_dengue_presentacion.pptx`. Sus notas del orador traen este mismo guion, con la voz de cada diapositiva.

Lo que va entre corchetes es acción y no se dice.

## Reparto

| | Juan José | Carol |
| --- | --- | --- |
| Diapositivas | 1 a 5 | 6 a 10 |
| Tiempo al micrófono | 0:00 a 2:50 | 2:50 a 6:00 |
| Qué hace mientras habla el otro | Pasa las diapositivas de Carol y deja lista la demo para las preguntas | Maneja el panel en las diapositivas 4 y 5, sin hablar |
| Criterios de la rúbrica | C1 (para quién y qué mejora), C5 (funciona y está desplegado) | C2 (datos), C3 (método y dónde falla), C1 (la cifra frente a lo actual) |

---

## Parte 1 · Juan José

### 1 · Portada · 0:00 a 0:15

> Buenos días. Soy Juan José y ella es Carol, del equipo BugBreakers. Les presentamos Arca: una app para la gente y un panel para la secretaría de salud, conectados entre sí.

### 2 · El problema · 0:15 a 0:50

> Hoy una secretaría de salud sabe que hay un brote de dengue con el canal endémico: compara los casos de esta semana con los de años anteriores. Esa alarma se enciende cuando el brote ya empezó, y además el dato oficial se publica con meses de retraso.
>
> Del otro lado está la gente. En un barrio o una vereda con mala señal, alguien con fiebre no sabe si es urgente, y quien ve un criadero no tiene a quién avisar.
>
> Construimos para esas dos personas: la que vive el dengue y la que decide a dónde mandar la brigada.

### 3 · Arca, la app · 0:50 a 1:40 · con el celular

[El video corre solo detrás. Juan José hace la demo en su celular, ya abierto en Cali.]

> Esta es Arca. Se abre desde un enlace, sin instalar nada y sin registrarse.
>
> [Activa el modo avión.] La pongo en modo avión, porque así la usa mucha gente.
>
> [Síntomas → Empezar → "¿Tienes dolor de estómago fuerte?" → Sí.] Le digo que tengo un dolor de estómago fuerte y me dice de inmediato: ve a urgencias. Eso no lo decide un modelo: lo decide una regla de la Organización Panamericana de la Salud. Y la app nunca dice que tienes dengue; te dice qué hacer.
>
> [Reportar → Criadero de mosquitos → escribe "Llantas con agua en el lote de la esquina" → acepta → Guardar reporte.] Ahora reporto un criadero. Queda guardado en el teléfono, sin mi nombre y con una zona de un kilómetro, nunca mi dirección.

**Ojo:** el texto del reporte debe decir "Llantas con agua", porque Carol lo busca así en el panel.

### 4 · Un reporte, de ida y vuelta · 1:40 a 2:20

[Carol tiene el panel abierto en Reportes, con la sesión iniciada. No habla: solo hace lo que Juan José va diciendo.]

> [Quita el modo avión.] Vuelve la señal y el reporte se envía solo.
>
> [Carol busca "Llantas con agua" y lo abre.] Ahí está, en el panel de la secretaría: es el que acabo de hacer.
>
> [Carol lo verifica y lo marca como atendido, con motivo.] La secretaría lo verifica y lo marca como atendido.
>
> [Juan José abre Mis datos en el celular.] Y en mi celular dice "Atendido". Quien avisó sabe que alguien hizo algo. Eso es lo que no existe hoy: el aviso va y la respuesta vuelve.

### 5 · Arca, el panel · 2:20 a 2:50

[Carol pasa al mapa del panel: primero "Datos reales", después "Predicción del modelo".]

> Este es el panel. La secretaría entra con su usuario y solo ve sus municipios. Tiene dos mapas que nunca se mezclan: los casos reales y la predicción del modelo. Y responde una sola pregunta: ¿a dónde mando la brigada esta semana?
>
> Carol les cuenta de dónde sale esa predicción y qué tan buena es.

[Juan José toma el control de las diapositivas. Carol suelta el panel y pasa al frente.]

---

## Parte 2 · Carol

**Mientras Carol habla, Juan José:**

- Pasa las diapositivas cuando Carol lo mira o hace una pausa. No habla.
- Deja el panel abierto en la serie de Cali y el celular en Mis datos, por si el jurado pide verlos en las preguntas.
- En estas cuatro diapositivas no hay demo en vivo: la pantalla es la diapositiva. Carol la señala con la mano; cada frase corresponde a algo que el jurado está viendo.

### 6 · Los datos · 2:50 a 3:40

**En pantalla:** a la izquierda, cuatro problemas numerados. A la derecha, en morado, tres números grandes: 19, 2 y 1,5.
**Idea que debe quedar:** los datos son públicos, cualquiera puede repetir el proceso, y los miramos antes de modelar.

> [Señala la columna morada, de arriba abajo.] Todo lo que vieron sale de datos públicos. Diecinueve fuentes, entre ellas el Instituto Nacional de Salud, el DANE y la NASA, y dos comandos que cualquiera puede correr: uno descarga y el otro arma una tabla de cada municipio del país, semana por semana, desde 2007.
>
> [Pasa a la lista de la izquierda.] Antes de entrenar nada, miramos los datos. Y no venían limpios: faltaba todo el año 2020, había siete mil filas con el código del municipio dañado, y el clima del satélite ponía a Cali seis grados más fría de lo que es.
>
> También vimos que el dengue va por olas: en tres de cada cuatro semanas un municipio no reporta ni un caso, y 2024 tuvo casi cinco veces los casos de 2022.
>
> [Señala el 1,5.] Arreglamos cada problema, lo dejamos escrito y comparamos con las cifras oficiales: la diferencia es de 1,5 % como máximo.

**Cómo decirlo:** no leer los cuatro puntos; nombrar tres y seguir. "Miramos los datos antes de entrenar" es el análisis exploratorio, dicho sin el nombre técnico.

### 7 · Los modelos · 3:40 a 4:45

**En pantalla:** tres filas (HOY, SIN IA, MODELO) y una gráfica con barras moradas (brotes que detecta) y naranjas (avisos con dos semanas).
**Idea que debe quedar:** el modelo ve más brotes que lo que se hace hoy y, sobre todo, avisa antes.

> La pregunta que le hicimos al modelo es sencilla: ¿en este municipio habrá un brote dentro de dos a cuatro semanas? Lo probamos con 2023 y 2024, dos años que el modelo nunca vio.
>
> [Señala la primera fila y las barras de la izquierda.] Lo que se hace hoy, el canal endémico: de cada diez brotes, ve siete. Pero miren la barra naranja: cero. Avisa cuando el brote ya empezó.
>
> [Segunda fila.] También probamos una regla simple, sin inteligencia artificial: ve casi lo mismo y avisa antes en un tercio de los casos.
>
> [Tercera fila y barras de la derecha.] Nuestro modelo ve nueve de cada diez brotes, y en siete de cada diez avisa con dos semanas o más. Dos semanas es el tiempo para mandar una brigada antes del pico. Y de cada cien alertas que da, ochenta y cinco son ciertas.
>
> Tiene un costo: unas cinco semanas de falsa alarma al año por municipio; el canal, dos. Y aprendimos algo: lo que hace la diferencia no es el algoritmo, es tener los casos de hace dos semanas.

**Cómo decirlo:** siempre "de cada diez", nunca "sensibilidad" ni "F1". Si preguntan por las métricas técnicas: sensibilidad 0,89, precisión 0,85, F1 0,87 frente a 0,82 del canal.

### 8 · Dónde puede fallar · 4:45 a 5:20

**En pantalla:** tres tarjetas numeradas y, abajo, "Lo que sigue: confirmar el modelo con los casos de 2025".
**Idea que debe quedar:** el equipo conoce sus límites y los dice antes de que se los pregunten.

> Y les decimos nosotros dónde falla.
>
> [Tarjeta 1.] Uno: el modelo que corre en la app no tiene casos recientes y exagera el riesgo. Por eso en la app el nivel es comparativo: dice si tu municipio está entre los de más o menos riesgo del país esta semana. No declara un brote.
>
> [Tarjeta 2.] Dos: el resultado bueno es una prueba con años pasados. Para usarlo en vivo hacen falta los casos semanales de la secretaría, y falta confirmarlo con 2025.
>
> [Tarjeta 3.] Tres: el cuestionario de síntomas no se ha probado con pacientes. Orienta, no diagnostica. Por eso las señales de peligro las decide una regla médica, no el modelo.

**Cómo decirlo:** despacio y sin disculparse. Una tarjeta, una frase, y a la siguiente.

### 9 · En una frase · 5:20 a 5:50

**En pantalla:** "La gente no recibe la alerta: la alimenta" y un recuadro oscuro: "De cada 10 brotes, avisamos 7 con dos semanas de anticipación". La comparación con el método actual solo se dice.
**Idea que debe quedar:** la app y el panel son una sola cosa, y hay una cifra medida que lo respalda.

> [Lee el título.] La gente no solo recibe la alerta: la alimenta. Los datos oficiales llegan tarde; la app produce señales al día, anónimas y por zona, que le llegan a la secretaría.
>
> Somos honestos: todavía no medimos si esas señales se adelantan a los casos. Lo que sí medimos está en el recuadro: [señala] de cada diez brotes, el modelo avisa siete con dos semanas de anticipación; el método actual, con los mismos datos, menos de tres.
>
> Y todo está desplegado y funcionando hoy, con el código público y más de quinientas pruebas.

### 10 · Gracias · 5:50 a 6:00

> Gracias. La app y el repositorio son públicos, y les dejamos la clave del panel para que lo prueben.

---

## Cómo decirlo sin tecnicismos

El criterio C4 pide que se entienda sin saber del tema. Si sale una palabra técnica, se dice la versión simple; el término exacto, solo si el jurado lo pide.

| En vez de | Decir |
| --- | --- |
| Canal endémico | El método actual: compara los casos de esta semana con los de años anteriores |
| Sensibilidad 0,89 | Detecta 9 de cada 10 brotes |
| Precisión 0,85 | De cada 100 alertas, 85 son brotes reales |
| Avisa antes en el 72 % | De cada 10 brotes, avisa 7 con dos semanas de anticipación |
| F1 | Una sola nota que junta "cuántos brotes detecta" y "cuántas alertas son reales" |
| Falsos positivos | Falsas alarmas: unas 5 semanas al año por municipio, frente a 2 del método actual |
| Backtest | Lo probamos con años pasados que el modelo no había visto |
| ROC-AUC 0,56 | Ordena los municipios apenas mejor que al azar; por eso en la app solo compara |
| Sobrealerta | Exagera el riesgo |
| Anomalías de clima | Comparamos cada municipio con su propio clima normal |
| Offline, PWA | Funciona sin internet y se abre desde un enlace, sin instalar nada |
| ONNX | El mismo modelo corre igual en el celular y en el servidor |

## Preguntas del jurado: quién responde y qué decir

Regla: responde quien sabe. Si la pregunta es mixta, empieza Juan José con el "para qué" y Carol cierra con el número. Respuestas de 20 a 30 segundos; si no se sabe algo, se dice "no lo medimos" y qué haría falta.

| Pregunta | Responde | Respuesta |
| --- | --- | --- |
| ¿Quién usaría esto y por qué lo instalaría? | Juan José | La secretaría usa el panel aunque nadie tenga la app: funciona con los casos oficiales. La app suma señales; se reparte con las campañas que ya hacen las secretarías y no pide registro. |
| ¿Por qué esto no existe ya? | Juan José | Existen tableros y existe el canal endémico, pero llegan tarde y en un solo sentido. Lo nuevo es avisar antes y que la respuesta vuelva a quien reportó. |
| ¿Un reporte con la ubicación a 1 km sirve para mandar una brigada? | Juan José | Hoy sirve para ver en qué zona se juntan los avisos, no para llegar a un lote. Lo siguiente es pedir la ubicación exacta, con permiso, solo para reportes de lugares, no de personas. |
| ¿Qué pasa con la privacidad? | Juan José | No pedimos nombre, documento ni dirección; la ubicación va redondeada a 1 km y con consentimiento. El panel no muestra grupos de menos de cinco registros. |
| ¿Qué tan bueno es el cuestionario de síntomas? | Juan José, y Carol si piden cifras | No diagnostica. Un signo de alarma manda a urgencias por regla de la OPS, sin modelo. El modelo de síntomas (versión 7.0.0) le gana poco a la regla de la OPS, pero en las tres pruebas (Bucaramanga, Tuluá y Caldas; F1 0,63 frente a 0,61 en Tuluá), y manda a urgencias o consulta hoy al 94-99 % de quienes terminaron hospitalizados. A cambio, manda a consulta hoy a muchas personas sin complicación; por eso mandan las reglas. |
| ¿El modelo que usa la app le gana al canal endémico? | Carol | No. Sin casos recientes no le gana (F1 0,78 frente a 0,82) y alerta casi siempre. Por eso en la app el nivel es comparativo (dice si el municipio está en el tercio de más o menos riesgo del país) y por encima de 2.200 m es bajo por regla, porque ahí el mosquito casi no vive. El que gana es el que usa los casos de hace dos semanas. |
| ¿Una regla simple no hace lo mismo? | Carol | La medimos. Con los mismos datos, la regla detecta 75 % y avisa antes en 34 % de los inicios; el modelo, 89 % y 72 %. La regla empata con el canal. |
| El 64 % de las semanas de prueba fueron brote. ¿No está inflada la etiqueta? | Carol | El canal quedó bajo por 2020 y 2021, años con pocos casos. Por eso no nos quedamos con el F1: alertar siempre ya da 0,78. Miramos sensibilidad, precisión y falsas alarmas por separado. |
| ¿Hay fuga de información? | Carol | El modelo usa casos hasta dos semanas antes y el límite del canal de las semanas que predice, que sale de los cinco años anteriores: todo se conoce de antemano. |
| ¿Miraron la prueba más de una vez? | Carol | Sí, y está escrito en el repositorio. Por eso cada decisión se tomó en validación, con años de 2016 a 2022, y la prueba limpia será 2025. |
| ¿Cómo manejan el retraso de notificación del SIVIGILA? | Carol | El modelo solo usa casos de hasta dos semanas antes. No simulamos datos incompletos en tiempo real, así que la cifra es optimista; está en los límites. |
| ¿Dónde falla el modelo? | Carol | En años con pocos brotes, como 2016, alerta de más y queda por debajo del canal. Y en municipios con pocos casos tiene más falsas alarmas. |
| ¿Los datos del panel son reales? | Carol | Los casos y la predicción, sí. Las señales de la comunidad son de demostración y van rotuladas "Simulado". El reporte de la demo es real. |
| ¿Las señales de la app predicen brotes? | Juan José, y Carol si piden detalle | Todavía no lo sabemos y no lo afirmamos. Para saberlo hay que comparar, durante varias semanas, los cuestionarios con prueba recomendada o signos de alarma contra los casos notificados. Hoy sirven para que la secretaría vea dónde revisar primero. Lo que sí está medido es el modelo del panel: de cada 10 brotes, avisa 7 con dos semanas; el método actual, con los mismos datos, menos de 3. |
| ¿Por qué Zancu en la app y Repe en el panel? | Juan José | Zancu es el mosquito que le enseña a la gente a no dejarlo vivir; Repe, el repelente, ayuda a la secretaría a leer sus datos. Comparten el mismo conocimiento de dengue (OPS y MinSalud). |
| ¿Por qué en la app Cartagena sale bajo, si allá hay dengue? | Carol | Porque el riesgo de la app es comparativo y sale solo de clima e historia: ordena los municipios apenas mejor que al azar, y lo decimos en la diapositiva 8. El modelo fuerte es el del panel, que usa los casos recientes. |
| ¿Por qué no hay riesgo por barrio ni datos de 2026? | Carol | No hay casos públicos por barrio ni serie municipal después de 2024. Por debajo del municipio solo mostramos población expuesta. |
| ¿Hicieron análisis exploratorio? | Carol | Sí, antes de entrenar. Ahí vimos que el 77 % de las semanas por municipio no tiene casos, que 2020 no estaba publicado y que el clima satelital sesga la temperatura en montaña. Cada hallazgo quedó en el reporte de calidad con las filas afectadas y lo que decidimos. |
| ¿Cuáles son las métricas exactas? | Carol | En 2023–2024, 150 municipios: sensibilidad 0,89, precisión 0,85, F1 0,87. Canal endémico: 0,73, 0,93 y 0,82. Inicios de brote avisados con dos semanas: 72 % frente a 26 % del canal con el mismo dato. Falsas alarmas: 5,4 semanas por municipio al año frente a 1,8. |
| ¿Ya lo probaron con 2025? | Carol | Solo si Carol confirma la fuente del archivo de 2025: hicimos una corrida esta mañana y el modelo sigue por encima del canal (F1 0,81 frente a 0,75), pero alerta de más: 7,4 semanas de falsa alarma. No está en producción. Si no se confirma, la respuesta es la de la diapositiva: falta 2025. |

## Si algo falla

| Si pasa esto | Hacer esto |
| --- | --- |
| No hay internet o la app no abre | Juan José narra sobre el video de la diapositiva 3; no se espera más de 5 segundos |
| El reporte no llega al panel | Carol pasa a la diapositiva 4 y Juan José narra sobre el video del ciclo: "así se ve cuando llega" |
| El panel pide clave otra vez | Mismo video de la diapositiva 4 |
| Van tarde al minuto 4:40 | Carol dice solo los límites 1 y 3 y pasa directo a la diapositiva 9 |

## Antes de subir

- [ ] Ensayar una vez con cronómetro. Juan José entrega a los 2:50; si llega tarde, Carol recorta la regla simple en la diapositiva 7.
- [ ] Carol ensaya la 4 y la 5 en silencio: buscar "Llantas con agua", verificar, marcar atendido con motivo, pasar al mapa.
- [ ] Juan José ensaya pasar las diapositivas 6 a 10 sin que Carol se lo pida en voz alta.
- [ ] Despertar la API diez minutos antes: https://alerta-dengue-api.onrender.com/v1/salud
- [ ] Revisar con F5 que los tres videos arranquen solos.
