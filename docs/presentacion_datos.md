# Diapositiva de ingeniería de datos (C2) · 1 minuto

Contenido para la parte de datos de la presentación (bloque 2:30–3:30 de `docs/tareas.md`). Todas las cifras salen de `data_pipeline/reporte_calidad.md`, que regenera `python -m data_pipeline.run`. Si se corre de nuevo el pipeline, revisar que sigan iguales.

## Texto de la diapositiva

**Título:** Datos públicos, reproducibles con dos comandos

```
19 fuentes públicas ──► download_data.py ──► data_pipeline ──► serie municipio × semana ──► modelos, app y panel
(INS, OpenDengue, NASA,      332 MB, sin           limpieza, cruce,    1.122 municipios × 939 semanas
 DANE, NOAA, MinSalud, OSM)  pasos manuales        validación          (2007–2024) = 1.053.558 filas
```

| Problema encontrado | Qué hicimos |
| --- | --- |
| 2020 no está publicado en datos.gov.co | Lo tomamos de OpenDengue (77.077 casos) |
| OpenDengue no trae código de municipio | Cruce por nombre con 65 alias; solo 2 municipios sin cruzar (45 casos) |
| 7.255 filas de SIVIGILA con el código sin el cero inicial | Corregidas a 5 dígitos |
| El 76,9 % de las semanas no aparece (no hubo casos) | Se rellenan con 0 |
| El clima satelital marca Cali a 16,6 °C (real: 22 °C) | Usamos anomalías por municipio: siguen al clima real (correlación 0,87–0,94) |

**Pie:** Totales validados contra el INS: diferencia de −0,3 % a −1,5 % (2017–2021) y exacta en 2022.

## Guion (unos 50 segundos)

> Todo lo que ven sale de datos públicos y se reproduce con dos comandos: uno descarga 19 fuentes y el otro arma la serie. No subimos datos al repositorio y no hay pasos a mano.
> La base es una tabla de cada municipio del país por semana, desde 2007: más de un millón de filas.
> Los datos no venían limpios. Faltaba 2020 entero y lo completamos con OpenDengue. Una de las fuentes no traía códigos de municipio y los cruzamos por nombre; solo quedaron dos municipios sin cruzar. Y el clima satelital pone a Cali seis grados más fría de lo que es, así que el modelo no usa la temperatura tal cual, sino cuánto se aparta de lo normal en cada municipio.
> Cada problema quedó escrito con cuántas filas afectó y qué decidimos, en el reporte de calidad. Y comprobamos los totales contra el INS: la diferencia es de menos del 1,5 %.

## Preguntas probables

- **¿Por qué no usan datos de 2025 y 2026?** La serie municipal semanal pública llega a 2024. Lo más reciente está en boletines en PDF del INS, sin datos por municipio y semana que se puedan descargar.
- **¿Por qué NASA POWER y no estaciones del IDEAM?** NASA POWER cubre los 1.122 municipios con una serie diaria completa desde 2007. El IDEAM tiene huecos y estaciones apagadas. Comparamos NASA POWER con Open-Meteo en Cali, Tuluá y Bucaramanga: la lluvia semanal coincide con correlación de 0,48 a 0,79 y la anomalía de temperatura de 0,87 a 0,94.
- **¿Por qué no hay riesgo por barrio?** No hay casos públicos por barrio o comuna para todo el país. Por debajo del municipio solo mostramos población expuesta (Censo 2018, grilla de 1 km del DANE), no riesgo predicho.
- **¿La población es la de cada año?** No: es el Censo 2018. Por eso la incidencia de 2024 queda algo alta. Está documentado.
- **¿Cómo lo reproduzco?** `pip install -r scripts/requirements.txt`, `python scripts/download_data.py` y `python -m data_pipeline.run`. Está en la sección "Datos" del `README.md`.
