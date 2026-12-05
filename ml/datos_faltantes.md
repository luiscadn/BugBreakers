# Datos que faltan para respaldar la alerta temprana

Análisis del 5-dic-2026. No es un resultado: es la lista de datos que habría que conseguir, y lo que probaría cada uno. Ninguno está descargado ni se usa hoy en los modelos.

## Por qué hacen falta

El modelo conectado (`modelo_riesgo_conectado`) es el que mejor avisa, pero necesita los casos de las últimas semanas, y los datos públicos por municipio y semana llegan hasta 2024 (ver "Qué falta para usar el conectado en vivo" en `README.md`).

La propuesta es que la app aporte esa señal reciente: cuestionarios de síntomas y reportes de criaderos, anónimos y por zona. **Hoy eso es una hipótesis.** No tenemos ningún dato que muestre que una señal temprana de este tipo se adelanta a los casos notificados. Los datos de abajo son los que permitirían comprobarlo o descartarlo.

## Datos que se necesitan

Ordenados por cuánto ayudan a comprobar la hipótesis.

| # | Dato | Columnas mínimas | Qué permitiría comprobar | Palabras para buscarlo |
| --- | --- | --- | --- | --- |
| 1 | Señal temprana de síntomas, anterior a la notificación | Municipio o departamento, semana, conteo; años dentro de 2015–2024 | Si la gente "avisa" antes de que el caso llegue al SIVIGILA | Consultas por fiebre o síndrome febril (RIPS), llamadas a la línea 123 o a líneas de salud, búsquedas de "dengue" (Google Trends por departamento), ventas de acetaminofén |
| 2 | Casos recientes por municipio y semana, 2025–2026 | Código de municipio, año, semana, conteo | Si el modelo conectado se puede alimentar hoy, y no solo hasta 2024 | SIVIGILA 2025, "dengue semana epidemiológica 2025", portales de alcaldías y secretarías |
| 3 | Índices entomológicos (criaderos medidos en campo) | Municipio o barrio, fecha, índice de vivienda, de depósito o de Breteau | Si los reportes de criaderos corresponden a algo que las secretarías ya miden y que se relaciona con los casos | "Índice aédico", "levantamiento entomológico", "Aedes", "ETV", "control vectorial" |
| 4 | Casos por barrio o comuna con fecha | Barrio o comuna, fecha o semana, conteo | Si el reporte por celda de 1 km sirve para priorizar dentro de la ciudad | "Dengue barrio", "dengue comuna"; portales de Cali, Medellín, Bucaramanga, Ibagué y Neiva |
| 5 | Acciones de control (fumigación, visitas, jornadas) | Municipio o barrio, fecha, tipo de acción | Qué hace hoy la secretaría y con cuánto retraso frente al brote | "Fumigación", "control de vectores", "intervenciones ETV" |
| 6 | Conectividad por municipio | Código de municipio, accesos a internet o cobertura móvil | Si el modo sin conexión responde a una necesidad medible en los municipios con más dengue | "Internet fijo penetración municipios", "cobertura móvil por municipio" (MinTIC) |

## Condiciones para que un dataset sirva

- Trae fecha o semana. Con totales anuales no se puede medir si una señal se adelanta.
- Trae código DIVIPOLA o nombre de municipio, para cruzarlo con la serie del Modelo A.
- Cubre al menos dos años que se crucen con 2007–2024.
- Se puede descargar por API o enlace directo, para agregarlo a `scripts/download_data.py`. Nada de pasos manuales ni de datos subidos al repo.

## Lo que ya tenemos y no hemos usado

Los casos individuales de Bucaramanga y Tuluá (`data/raw/casos_bucaramanga.csv` y `casos_tulua.csv`) traen tres fechas por caso: inicio de síntomas (`ini_sin_`), consulta (`fec_con_`) y notificación (`fec_not`).

- Con ellas se puede calcular cuántos días pasan entre que alguien se enferma y el caso queda notificado. Esa cifra mide cuánto tiempo podría ganar una señal tomada el día en que empiezan los síntomas.
- Tuluá llega hasta septiembre de 2026, así que cubre en parte el dato 2 para un municipio.
- **Este cálculo no se ha hecho.** No hay cifra todavía; cuando se haga, va en un cuaderno de `notebooks/` y el resultado en `README.md`.

## Orden sugerido

1. Calcular el retraso entre síntomas y notificación con Bucaramanga y Tuluá. No requiere datos nuevos.
2. Buscar el dato 1. Es el único que convierte la idea en algo más que una hipótesis.
3. Buscar el dato 6. Es rápido de encontrar en datos.gov.co y describe al usuario de la app.
4. Buscar el dato 3, aunque sea de una sola ciudad.

## Qué no se puede afirmar mientras falten

- Que las señales de la app predicen brotes.
- Que los reportes de criaderos se relacionan con los casos.
- Que el modelo conectado funciona en vivo con datos de 2025 o 2026.

En la presentación esto se dice como hipótesis, con un piloto para medirla: un municipio, ocho semanas, y comparar si las señales de la app suben antes que los casos notificados.
