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
| [`docs/tareas.md`](docs/tareas.md) | Tareas detalladas hora por hora de cada integrante |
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
