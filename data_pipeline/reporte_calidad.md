# Reporte de calidad de datos · serie municipio × semana

Generado por `python -m data_pipeline.run --solo serie` el 04-12-2026. No editar a mano: las cifras salen del código.

## Casos · OpenDengue 2007–2021

- Filas Admin2/Week de Colombia: 199,458. Pares departamento-municipio: 1,071.
- Cruce por nombre normalizado contra DIVIPOLA (alias en `comunes.MPIO_ALIAS`). **No cruzan 2 pares (41 filas, 45 casos); se excluyen:**
  - CHOCO / BELEN DE BAJIRA: 42 casos
  - GUAINIA / MAPIRIPANA (CD): 3 casos
- Las semanas de OpenDengue empiezan en domingo y duran 7 días: se convierten a semana epidemiológica por la fecha de inicio (sin descuadres).

## Casos · SIVIGILA 2022–2024 (eventos 210 y 220)

- `cod_mun_o` con 4 dígitos (perdió el cero inicial): 7,255 filas; se corrige con `zfill(5)`.
- Casos en el exterior (códigos `01xxx`): 478 filas, 1,012 casos; se excluyen.
- Códigos que no existen en DIVIPOLA 2025: `27086` (73 casos), `94663` (1 casos); se excluyen (municipios que cambiaron en la DIVIPOLA).
- 2022 en las dos fuentes: OpenDengue 66,736 frente a SIVIGILA 66,736 (+0.0%). Se usa SIVIGILA.

## Serie

- 1,122 municipios × 939 semanas = 1,053,558 filas. 76.9% de las filas no tenían registro y se rellenan con 0 (las fuentes solo publican semanas con casos).
- Totales anuales: 2007: 40,974, 2008: 36,492, 2009: 51,946, 2010: 155,254, 2011: 29,878, 2012: 53,489, 2013: 124,693, 2014: 107,239, 2015: 95,841, 2016: 99,976, 2017: 25,048, 2018: 43,504, 2019: 124,218, 2020: 77,077, 2021: 50,101, 2022: 66,736, 2023: 127,830, 2024: 312,154.
- 2022–2024 coinciden con los totales del INS para 210 + 220 menos exterior y códigos excluidos.

## Clima · NASA POWER

- Semanas con menos de 7 días de clima: 1,122 (la semana 1 de 2007 empieza el 31-dic-2006, antes de la descarga). Faltantes (-999) de la fuente: lluvia 0, temperatura 0 filas.
- Resolución 0,5° (~55 km): sesga la temperatura absoluta en montaña. Por eso se entregan percentiles por municipio y mes (referencia 2007–2021) y `temp_anom` frente a su mediana del mes.

## Territorio

- Altitud: Open-Meteo Elevation en el centroide DIVIPOLA (1.122 de 1.122).
- ONI: trimestre centrado 2 meses antes de la semana (el último publicado entonces).
- IRCA: del año anterior (se publica anual). Filas sin IRCA: 12.9%.
- **Pendiente:** población y `pct_urbano` (Excel manual del DANE). Sin ellos no hay incidencia; `casos_hist_semana` usa casos, no tasa.

## Etiqueta `brote`

- Canal endémico: percentil 75 de los casos de la misma semana en los 5 años previos (la semana 53 usa la 52). Disponible desde 2012.
- `brote` = 1 si alguna de t+2..t+4 supera el canal con al menos 3 casos. Prevalencia: 2012–2021: 10.8%, 2022: 10.7%, 2023–2024: 24.8%.
- Vacía antes de 2012 (sin 5 años previos) y en las últimas 4 semanas de 2024 (sin futuro).
