# BugBreakers · Alerta Dengue

Solución para el Hackathon "Innovando contra el dengue" (Loka × IEEE WIE, Universidad ICESI, 4 y 5 de diciembre de 2026).

**Alerta Dengue** tiene dos partes:

- **App móvil para el ciudadano.** Funciona sin internet. Estima el riesgo de brote en su municipio, recomienda precauciones y, según los síntomas, indica si conviene hacerse la prueba de dengue. No diagnostica.
- **Panel web para entidades de salud.** Muestra un mapa de riesgo de Colombia y señales anónimas de la comunidad, para decidir dónde intervenir primero.

Las dos usan dos modelos de machine learning entrenados con datos públicos de Colombia.

> Estado: en desarrollo. Este README se completa con los enlaces desplegados, los resultados y las instrucciones de cada parte antes de la entrega.

## Documentación

| Documento | Contenido |
| --- | --- |
| [`docs/Proyecto Dengue · Documento de solución y plan de trabajo.md`](docs/) | Solución completa: funciones, modelos, API, offline, privacidad, mapa, repartición y rúbrica |
| [`docs/guia-hackathon-rubrica.md`](docs/guia-hackathon-rubrica.md) | Guía oficial del reto y rúbrica |
| [`AGENTS.md`](AGENTS.md) | Contexto completo del proyecto y catálogo de datos (para personas y agentes de IA) |
| [`docs/tareas.md`](docs/tareas.md) | Tareas detalladas de cada integrante y tablero de avance |
| [`docs/contratos.md`](docs/contratos.md) | Contratos entre equipos |

## Empezar

```bash
git clone https://github.com/luiscadn/BugBreakers.git
cd BugBreakers
git checkout develop
pip install -r scripts/requirements.txt
python scripts/download_data.py          # descarga todos los datos públicos a data/raw/ (~15-20 min la primera vez)
```

Los datos no se versionan. Cada persona los genera con el script, que consume APIs públicas: INS/SIVIGILA en datos.gov.co, OpenDengue, NASA POWER, NOAA y DANE.

## Datos

Todo se reproduce desde cero por código, a partir de APIs públicas. Los datos no se suben al repo (`data/` está en `.gitignore`). No hay pasos manuales.

```bash
pip install -r scripts/requirements.txt
python scripts/download_data.py      # 1. descarga a data/raw/ (~335 MB; ~15-20 min la primera vez, por el clima)
python -m data_pipeline.run          # 2. serie, validaciones, paquetes y GeoJSON (~3 min)
python -m pytest -q data_pipeline/tests
cd backend && python -m app.cargar   # 3. opcional: carga paquetes, centros y casos en la base de la API
```

- Si una fuente falla, el script sigue con las demás y al final dice qué repetir con `--only <fuente>`. `--list` muestra las fuentes y `--max-municipios 20` hace una prueba rápida.
- El clima se guarda por municipio mientras descarga. Si se corta, se vuelve a correr y sigue donde iba.

### Fuentes

| Dato | Fuente | Uso |
| --- | --- | --- |
| Casos semanales por municipio, 2007–2021 (incluye 2020) | OpenDengue v1.3 | Serie del Modelo A y canal endémico |
| Casos semanales por municipio, 2022–2024 | INS · SIVIGILA en datos.gov.co (`wns8-p38i`) | Serie del Modelo A |
| Casos 2017–2021 | INS · SIVIGILA en datos.gov.co | Validar los totales de OpenDengue |
| Fichas individuales con síntomas | Alcaldías de Bucaramanga y Tuluá (datos.gov.co) | Modelo B |
| Clima diario por municipio desde 2007 | NASA POWER | Variables de lluvia, temperatura y humedad (relativas al municipio) |
| Clima de validación | Open-Meteo (ERA5) | Contrastar NASA POWER |
| El Niño / La Niña | NOAA (ONI) | Contexto nacional |
| Calidad del agua | INS · IRCA | Perfil del municipio |
| Códigos y centroides | DANE · DIVIPOLA | Llave de cruce (código de 5 dígitos) |
| Polígonos y población | DANE · MGN 2025, comunas y grilla de 1 km (Censo 2018) | Mapa, incidencia y población expuesta |
| Altitud | Open-Meteo Elevation | Variable fija del municipio |
| Centros de salud | MinSalud · REPS y OpenStreetMap | Centros cercanos en la app |

### Qué sale

| Archivo | Para qué |
| --- | --- |
| `data/processed/municipio_semana.csv` | 1.122 municipios × 939 semanas (2007–2024) con casos, canal endémico, etiqueta `brote` y clima. Columnas en [`data_pipeline/README.md`](data_pipeline/README.md) |
| `data/processed/paquetes/paquete_{cod}.json` | Paquete offline de cada municipio para la app y la API (contrato 2) |
| `frontend/*/public/geo/*.geojson` | Departamentos, municipios y comunas para los mapas (contrato 7). Sí se suben al repo |
| [`data_pipeline/reporte_calidad.md`](data_pipeline/reporte_calidad.md) | Problemas encontrados, con filas afectadas y decisión tomada, y validaciones contra otras fuentes |

### Problemas de los datos y qué se hizo

- **2020 no está en datos.gov.co.** Se toma de OpenDengue (77.077 casos).
- **Códigos sin el cero inicial** en SIVIGILA (7.255 filas): se corrigen a 5 dígitos.
- **OpenDengue no trae código DIVIPOLA.** Se cruza por nombre con unos 65 alias. Quedan 2 municipios sin cruzar (45 casos), que se excluyen.
- **Casos en el exterior** (1.012) y dos códigos que ya no existen en la DIVIPOLA (74 casos): se excluyen.
- **Semanas sin registro** (76,9 % de la serie): las fuentes solo publican semanas con casos, así que se rellenan con 0.
- **NASA POWER sesga la temperatura en montaña** (celda de unos 55 km): en Cali da 16,6 °C frente a 22,0 °C de Open-Meteo. Se usan percentiles y anomalías por municipio. La anomalía sí coincide con la de Open-Meteo (correlación de 0,87 a 0,94).
- **Totales validados:** la serie difiere entre −0,3 % y −1,5 % de los totales de SIVIGILA en 2017–2021, y coincide exacto en 2022.
- **Población:** es la del Censo 2018 (grilla del DANE), no la proyección de cada año. Por eso la incidencia de 2024 queda algo alta.

## Estructura

```text
BugBreakers/
├── AGENTS.md          # contexto y catálogo de datos
├── scripts/           # descarga de datos
├── data/              # datos locales (no se versionan)
├── ml/                # modelos (Colab) y export ONNX
├── data_pipeline/     # limpieza, unión, calidad, paquetes y GeoJSON
├── backend/           # API FastAPI
├── frontend/app/      # PWA del ciudadano
├── frontend/panel/    # panel de entidades
└── docs/
```

## Equipo

| Persona | Parte |
| --- | --- |
| Carol Mosquera | Machine learning |
| José David Rodríguez | Datos y API |
| María Juliana Marín | Panel web, mapa y presentación |
| Juan José Contreras | App móvil: pantallas |
| Isabella Cuervo | App móvil: reglas y modelos en el teléfono |
| Luis Cadena | App móvil: offline y sincronización |

## Ramas

- `main`: entrega final.
- `develop`: integración.
- `feature/<area>-<descripcion>`: se crea desde `develop` y vuelve a `develop` por pull request.
