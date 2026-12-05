# Guion · Alerta Dengue (6 minutos)

Este guion es el mismo que está en las notas del orador de cada diapositiva.

- **Orden de la demo:** primero la app (diapositiva 3), luego el reporte que viaja de la app al panel y vuelve (4), y al final el panel (5). Las tres van de 0:40 a 2:20.
- **Voces:** tres. VOZ 1 abre, dice los límites y cierra. VOZ 2 hace la demo en el celular. VOZ 3 maneja el panel y explica datos y modelos.
- **Videos:** en las diapositivas 3, 4 y 5 arrancan solos y se repiten, sin sonido. Son el respaldo si falla la red; la demo se hace en vivo.
  - El de la app se grabó sobre la app desplegada.
  - El del ciclo y el del panel se grabaron en local, con datos de demostración: el panel real tiene el mapa con color y más datos.
- **Cifras:** salen de `ml/export/v4_local/` del repositorio. Las preguntas difíciles con su respuesta están en `docs/presentacion.md`.

## 1. Portada

[0:00–0:10 · VOZ 1]
Buenos días. Somos BugBreakers y les presentamos Alerta Dengue. Tiene dos caras: Arca, la app para la gente, y Dengue en Claro, el panel para la secretaría de salud.

## 2. El problema

[0:10–0:40 · VOZ 1]
En Colombia la alerta de dengue se enciende con el canal endémico: avisa cuando los casos ya pasaron lo normal, es decir, cuando el brote ya empezó. Y la secretaría decide con datos que llegan tarde.
Hicimos esto para dos personas: quien vive en una zona con dengue y mala señal, y quien decide a dónde mandar la brigada.

## 3. Arca: la app, en un minuto (video)

[0:40–2:20 · VOZ 2, con el celular en la mano]
El video corre solo; la demo se hace en vivo con el celular.
1. "Escaneen el código. Se abre sin instalar nada." Elegir Cali.
2. Modo avión. Síntomas: dolor de estómago fuerte, Sí. "Ve a urgencias ahora." Esto lo decide una regla de la OPS, no un modelo, y funciona sin internet. No diagnostica.
3. Reportar: criadero, llantas con agua, aceptar. Queda guardado en el teléfono.
4. Quitar el modo avión: se envía solo.
Si falla la red, se narra sobre el video.

## 4. Un reporte, de ida y vuelta (video del ciclo completo)

[sigue la demo · VOZ 2 en el celular y VOZ 3 en el panel]
El video muestra el ciclo completo; en vivo se hace igual.
5. En el panel, abrir Reportes y buscar el reporte: aparece sin la etiqueta "Simulado". Este es real.
6. Verificarlo y luego marcarlo como atendido, con motivo. Queda en la auditoría.
7. En el celular, abrir Mis datos: dice "Atendido". La persona sabe que alguien lo vio.

## 5. Dengue en Claro: el panel (video)

[cierra la demo, hasta 2:20 · VOZ 3]
Este es el panel de la secretaría. Entra con usuario y clave, y cada entidad ve solo sus municipios.
El mapa tiene dos vistas que no se mezclan: los casos reales notificados y la predicción del modelo. Los municipios salen en orden de prioridad.
Además de los reportes: estadísticas por semana de lo que registra la comunidad, la serie de cada municipio con sus casos, el canal endémico y la predicción, y exportación a CSV.
Lo que lleva la etiqueta "Simulado" son datos de demostración; lo demás es real.

## 6. Datos

[2:20–3:05 · VOZ 3]
Todo sale de datos públicos y se reproduce con dos comandos: uno descarga 19 fuentes y el otro arma una tabla de cada municipio del país por semana, desde 2007. Más de un millón de filas.
Los datos no venían limpios. Faltaba 2020 entero, una fuente no traía códigos de municipio y el clima satelital pone a Cali seis grados más fría de lo que es. Cada problema quedó escrito con cuántas filas afectó y qué decidimos. Y comprobamos los totales contra el INS: menos de 1,5 % de diferencia.

## 7. Modelos

[3:05–4:25 · VOZ 3]
Probamos el modelo con 2023 y 2024, años que no vio, en 150 municipios.
Sin casos recientes, el modelo no le gana al canal endémico: alerta casi siempre. No lo usamos como alerta.
Con los casos de hace dos semanas, sí. Acierta casi tanto como el canal cuando alerta, 90 frente a 93 por ciento; detecta más brotes, 81 frente a 73; y avisa con dos semanas o más de adelanto en la mitad de los inicios. Una regla sin inteligencia artificial, con el mismo dato, avisa en un tercio.
El costo: 3 semanas de falsa alarma por municipio al año, frente a 1,8 del canal.
El canal marca 0 % porque por definición no puede avisar antes.

## 8. Dónde puede fallar

[4:25–5:20 · VOZ 1]
Tres cosas que decimos nosotros antes de que nos las pregunten.
Una: el modelo que corre hoy en la app, sin casos recientes, pone casi todo el país en riesgo alto. Sirve para ordenar municipios, no para declarar brotes.
Dos: la mejora que mostramos es sobre datos de 2023 y 2024. El modelo bueno necesita el conteo semanal de la secretaría, y miramos esa prueba más de una vez: hay que confirmarlo con 2025.
Tres: el cuestionario de síntomas no está validado con pacientes. Las reglas salen de la guía de la OPS y un signo de alarma nunca pasa por el modelo, pero antes de un uso real falta revisión clínica y un piloto.

## 9. En una frase

[5:20–5:50 · VOZ 1]
Lo que una persona reporta en su barrio, sin internet, llega a la secretaría. Y lo que la secretaría hace, le llega de vuelta a la persona.
Para usarlo el lunes, una secretaría solo tiene que compartir su conteo semanal de casos.

## 10. Gracias

[5:50–6:00 · VOZ 1]
Gracias. El repositorio es público y la app está desplegada: pueden seguir probándola. Tenemos una tarjeta con la clave del panel para el jurado.

Preguntas: las respuestas con cifras están en docs/presentacion.md.
