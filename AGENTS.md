# AGENTS.md: contexto completo del proyecto BugBreakers (dengue en Colombia)

Punto de entrada para cualquier agente de IA (Claude, Copilot, Cursor, Codex) o persona del equipo. Este archivo tiene dos partes:

- **Parte 1:** contexto, decisiones, tecnologías, equipo y forma de trabajo.
- **Parte 2:** catálogo de datos: fuentes, columnas, consultas probadas y problemas conocidos.

El detalle del producto está en `docs/Proyecto Dengue · Documento de solución y plan de trabajo.md`: funcionalidades, modelos, API, offline, privacidad, mapa, repartición y rúbrica. La guía oficial del reto con la rúbrica está en `docs/guia-hackathon-rubrica.md`. **Si este archivo y el documento de solución se contradicen, manda el documento de solución, y hay que avisar para corregir el otro.**

---

# Parte 1 · Proyecto

## 1. Contexto del reto

- **Evento:** Hackathon "Innovando contra el dengue", Loka × IEEE WIE, Universidad ICESI (Cali), 4 y 5 de diciembre de 2026.
- **Reto:** construir una solución que mejore cómo se detecta, controla o mide el dengue en Colombia, con datos reales e IA/ML.
- **Entrega: sábado 5-dic a las 10:00 a.m.** Repositorio público con README, demo funcionando de principio a fin (desplegada) y presentación de 6 minutos más 4 de preguntas.
- **Rúbrica** (0–5 por criterio, ponderada a 100):

| Criterio | Peso | Qué pide el nivel 5 |
| --- | --- | --- |
| C1 Utilidad e impacto | 25 % | Usuario claro y demostración cuantitativa de mejora frente a lo actual |
| C2 Ingeniería de datos | 20 % | Proceso reproducible por código, calidad revisada y problemas explicados |
| C3 Método y evaluación | 20 % | Varias alternativas con métricas, justificación y dónde falla cada una |
| C4 Presentación | 20 % | Clara sin tecnicismos, dice dónde falla, respeta el tiempo y responde con precisión |
| C5 Código y producto | 15 % | Repo ordenado, README, código por responsabilidades, pruebas y producto desplegado |

- Bonus: hasta +10 si la mayoría del equipo asiste a los dos talleres. Desempate: primero C1 y luego C4.

## 2. Qué estamos construyendo

**Alerta Dengue** (nombre de trabajo), compuesta por:

1. **App móvil ciudadana (PWA, offline-first, sin registro):**
   - Cuestionario del lugar → riesgo de brote (Modelo A) → precauciones a la medida.
   - Cuestionario de síntomas: signos de alarma (reglas OPS) → urgencias; regla de prueba (fiebre + 2 síntomas típicos); Modelo B → prioridad de consulta (hoy, o consultar y vigilar).
   - Centros de salud cercanos, reportes anónimos y mapa del departamento.
2. **Panel web para entidades (con login):**
   - Mapa de riesgo de Colombia por niveles y ranking de prioridad.
   - Estadísticas agregadas, gestión de reportes, serie del municipio y exportación.
3. **API FastAPI + PostgreSQL:** sirve paquetes offline y modelos, recibe la sincronización y alimenta el panel.
4. **Dos modelos de ML** entrenados en Colab y exportados a ONNX, para que corran igual en el teléfono y en la API.

**Usuarios:**
- Personas en zonas con dengue, sobre todo con mala conectividad.
- Secretarías de salud, puestos de salud y líderes comunitarios que deciden dónde intervenir.

## 3. Decisiones tomadas (no reabrir sin hablarlo con el equipo)

| Decisión | Motivo |
| --- | --- |
| PWA en lugar de app nativa | Se instala desde un enlace, el jurado la prueba sin tienda de apps y funciona offline con service worker |
| Modelos en ONNX (skl2onnx → onnxruntime y onnxruntime-web) | La predicción offline y la online son idénticas |
| Reglas OPS antes del Modelo B | Seguridad clínica: un signo de alarma manda a urgencias sin consultar el modelo |
| La app **nunca diagnostica**; recomienda hacerse la prueba | Ética y regulación (INVIMA); textos obligatorios en el documento de solución |
| Sin identidad: sin registro, edad en rangos, celdas de unos 1 km y consentimiento explícito | Ley 1581 de 2012; el panel oculta grupos de menos de 5 |
| Modelo A por **municipio × semana epidemiológica**, 2007–2024 | Es la unidad con datos públicos; partición temporal: entrenar 2012–2021, umbral en 2022, test 2023–2024 |
| Etiqueta de brote = superar el percentil 75 del canal endémico de los 5 años previos, con al menos 3 casos, en t+2 a t+4 | Definida antes de entrenar; no se cambia para mejorar métricas |
| Comparar siempre contra el **canal endémico** (lo que se hace hoy) | Es la cifra de C1 |
| Clima histórico de **NASA POWER**; Open-Meteo solo para clima reciente y validación | La cuota gratuita de Open-Meteo no alcanza para 1.100 municipios |
| Variables de clima **relativas al municipio** (percentiles, anomalías) | NASA POWER sesga la temperatura absoluta en montaña |
| Mapa: riesgo por departamento y municipio; por debajo, solo vulnerabilidad y exposición | No hay casos públicos por comuna o barrio para todo el país |
| Datos por API con `scripts/download_data.py`; **nunca subir datos al repo** | Reproducibilidad (C2) y repo liviano |
| Despliegue en Render (app y panel como Static Site, API como Web Service); base en Supabase o Neon | Gratis y con HTTPS |

**Modelo B, decidido el 4-dic:** no estima si alguien tiene dengue (los datos solo traen casos). Para quien no tiene signos de alarma, estima la probabilidad de evolucionar a dengue con signos de alarma o grave. Plan inicial: entrenar con Bucaramanga y validar con Tuluá. Resultado (versión 2.0.0, Carol): se eligió una red neuronal cuyos pesos salen del 15 % más antiguo de Tuluá, con imputación y escalado de Bucaramanga. Por eso la prueba en Tuluá (85 % más reciente) es temporal, no externa entre ciudades. Mejora poco a la regla de grupos de riesgo OPS (F1 0,61 frente a 0,60 en Tuluá) y en Bucaramanga detecta menos que la regla (sensibilidad 0,70 frente a 0,79). Detalle en `ml/README.md`. 10 variables en orden (`fiebre, cefalea, dolrretroo, malgias, artralgia, erupcionr, diarrea, dias_enfermedad, edad, sexo_f`), "no sé" = `NaN`, entrada `float32 [1, 10]`, columna 1 de la salida y umbral `umbrales.prioridad_hoy`. Embarazo, menor de 1 año o mayor de 65 suben a "consulta hoy". Detalle en el documento de solución, sección "Modelo B".

## 4. Tecnologías

| Capa | Tecnología |
| --- | --- |
| Datos | Python 3.12, pandas, requests (`scripts/`, `data_pipeline/`) |
| Modelos | Google Colab, scikit-learn, matplotlib, skl2onnx, onnxruntime |
| App móvil | React + Vite + TypeScript + Tailwind, vite-plugin-pwa (Workbox), Dexie.js (IndexedDB), onnxruntime-web, Leaflet |
| Panel web | React + Vite + TypeScript, Recharts, react-leaflet, TanStack Query |
| API | FastAPI, Uvicorn, Pydantic v2, SQLAlchemy 2, PyJWT, passlib (bcrypt), slowapi |
| Base de datos | PostgreSQL (Supabase o Neon) |
| Pruebas | pytest + httpx (API), Vitest (app y panel) |
| CI y despliegue | GitHub Actions, Render |
| Mapas | GeoJSON del DANE (MGN 2025) + Leaflet, coroplético |

## 5. Estructura del repositorio

```
AGENTS.md          este archivo
CLAUDE.md          apunta a AGENTS.md (para Claude Code)
scripts/           download_data.py + requirements.txt
data/              raw/ y processed/ (no se versionan)
ml/                notebooks + export/ (ONNX, JSON, casos de prueba)
data_pipeline/     limpieza, unión, reporte_calidad.md, paquetes y GeoJSON
backend/           API FastAPI + tests/
frontend/app/      PWA del ciudadano
frontend/panel/    panel de entidades
docs/              documento de solución, guía del reto, contratos.md
```

## 6. Equipo y responsabilidades

| Persona | Equipo | Es dueña de | Carpeta |
| --- | --- | --- | --- |
| Carol Mosquera | ML | Modelos A y B, métricas y exportación ONNX | `ml/` |
| José David Rodríguez | Web | Pipeline de datos, base de datos, API núcleo (sync, modelos, endpoints públicos, login) y despliegue de la API | `scripts/`, `data_pipeline/`, `backend/` |
| María Juliana Marín | Web | Panel, mapa de riesgo, endpoints del panel y del mapa, prueba de punta a punta, README y presentación | `frontend/panel/`, `backend/` (panel), `README.md` |
| Juan José Contreras | Móvil | Pantallas y recorrido de la app, centros, reportes y mapa de la app | `frontend/app/src/pages/`, `components/` |
| Isabella Cuervo | Móvil | Motor de reglas OPS y de precauciones, modelos ONNX en el teléfono, textos obligatorios y Vitest | `frontend/app/src/logic/` |
| Luis Cadena | Móvil | PWA offline, Dexie, sincronización, GPS y despliegue de la app | `frontend/app/src/offline/` |

**Tareas detalladas hora por hora de cada persona:** `docs/tareas.md`. Los contratos entre equipos (variables de los modelos, paquete del municipio, endpoints, lote de sync, reglas y GeoJSON) van en `docs/contratos.md`. Un agente no debe cambiar un contrato sin avisar a quienes lo usan.

## 7. Flujo de trabajo con Git

- `main`: entrega final. Solo recibe merges desde `develop`.
- `develop`: integración. Todos parten de aquí y vuelven aquí.
- `feature/<area>-<descripcion>`: una por funcionalidad, creada desde `develop` (p. ej. `feature/app-offline`, `feature/panel-mapa`, `feature/ml-modelo-sintomas`).
- Antes del pull request: `git pull origin develop`, correr las pruebas de la parte propia y abrir el PR **hacia `develop`**. Otra persona lo revisa.
- Commits cortos con el formato `tipo: qué cambió` (`feat`, `fix`, `docs`, `test`, `chore`).
- Nunca se suben `data/`, `.env`, credenciales ni modelos de más de 50 MB.
- Sí se suben los derivados pequeños que necesita producción: GeoJSON simplificados en `frontend/*/public/geo/`, `municipios_coords.json`, catálogos JSON, ONNX menores de 5 MB en `ml/export/` y JSON de métricas.

## 8. Reglas para agentes de IA que trabajen en este repo

1. Leer este archivo y la sección del documento de solución que toca la tarea antes de escribir código.
2. Trabajar en la rama `feature/...` de la persona, nunca directo en `main` ni en `develop`.
3. Tocar solo la carpeta de quien pidió el trabajo, salvo que la tarea diga otra cosa.
4. Respetar las decisiones de la sección 3 y los contratos de `docs/contratos.md`.
5. Para datos, usar `data/raw/` generado por el script (Parte 2). No descargar por otras vías ni subir datos.
6. Ningún texto de la app puede decir que alguien tiene dengue. Revisar contra los mensajes obligatorios del documento de solución.
7. Lógica nueva con su prueba mínima: pytest en `backend/` y `data_pipeline/`, Vitest en el frontend.
8. No inventar cifras de métricas: los valores salen de los notebooks de Carol.
9. Al terminar una tarea de `docs/tareas.md`, marcar su casilla (`- [ ]` → `- [x]`) en el mismo commit o PR, solo en la sección de la persona dueña, y al final de la línea decir dónde quedó documentada.
10. **Skills de Supabase** (en el repo, no hay que instalar nada): `.claude/skills/` para Claude Code y `.agents/skills/` para Codex, Cursor y otros. `supabase` sirve para todo lo de Supabase (base, auth, CLI, errores) y `supabase-postgres-best-practices` para tablas, índices, consultas y conexiones de PostgreSQL. El MCP de Supabase del proyecto está en `.mcp.json`: Claude Code lo ofrece al abrir el repo y cada persona inicia sesión con su propia cuenta de Supabase (`/mcp`), que debe estar invitada al proyecto. Nunca se pegan claves ni cadenas de conexión en el repo. Para actualizarlas: `npx skills add supabase/agent-skills`; después se reemplazan los enlaces de `.claude/skills/` por copias, porque apuntan a rutas absolutas.
11. **Toda tarea se documenta** en el mismo cambio: cómo se usa, cómo se prueba y qué falta en el README de la carpeta; formatos en `docs/contratos.md`; decisiones en la sección "Decisiones" del README; problemas de datos en `data_pipeline/reporte_calidad.md`. Ver "Cómo marcar el avance y documentar" en `docs/tareas.md`.
12. **Dependencias al día en el mismo cambio.** Quien agrega una librería (un `import` o paquete nuevo) la agrega también, en el mismo commit, al archivo de dependencias de su parte:
    - `backend/requirements.txt`: con versión fija (`paquete==x.y.z`). Es lo único que instala Render, así que la API no puede depender de nada que no esté ahí.
    - `scripts/requirements.txt`: lo usan `scripts/` y `data_pipeline/`.
    - `frontend/app/package.json` y `frontend/panel/package.json`: siempre con `npm install <paquete>`, y se sube también el `package-lock.json`.
    - Notebooks de Colab: una celda `pip install` al inicio con lo que no venga en Colab.
    - Para comprobarlo: crear un entorno limpio (`python -m venv .venv`, instalar el requirements y correr pytest) o borrar `node_modules` y correr `npm ci`. Si algo falla por un import, falta en el archivo.
    - Si se necesita una variable de entorno nueva, va en `.env.example` (sin el valor real) y en `render.yaml`.

---

# Parte 2 · Catálogo de datos

Todos los endpoints de esta parte se probaron el 4-dic-2026. Los conteos y años son de esa fecha.

## Primer paso obligatorio: descargar los datos

Cada colaborador, y cada agente que vaya a trabajar con datos, **descarga primero los datos en su máquina**. Los datos no están en el repo.

```bash
pip install -r scripts/requirements.txt
python scripts/download_data.py                       # todo; la primera vez tarda unos 15-20 min por el clima
python scripts/download_data.py --max-municipios 20   # prueba rápida: clima solo para 20 municipios
python scripts/download_data.py --only casos_tulua,irca   # solo algunas fuentes
python scripts/download_data.py --list                # nombres de las fuentes
python scripts/download_data.py --force               # volver a descargar todo
```

- Escribe en `data/raw/`, que está en `.gitignore`. Si un archivo ya existe, lo omite; `--force` lo repite.
- Clima: mientras descarga, guarda una caché por municipio (`data/raw/clima_nasa_power/<cod_mpio>.csv`). Si se corta, se vuelve a correr y sigue donde iba. Al terminar sin fallas, borra la caché y deja solo `clima_nasa_power.csv`. Las corridas siguientes solo bajan los municipios que falten.
- **Tamaño total con la descarga completa: unos 335 MB** (clima unos 255 MB, el resto unos 77 MB).
- Si una fuente falla, las demás siguen, y al final el script dice qué repetir con `--only`.
- El script valida que cada fuente traiga las columnas esperadas. Si una fuente cambia, falla con un mensaje claro.
- **Sin pasos manuales:** la población sale de la grilla del DANE (`poblacion_grilla`). Ver B2.
- Agentes de IA: antes de analizar, comprobar que exista `data/raw/<fuente>.csv`. Si no existe, correr el script; no descargar por otra vía.

### Archivos que deja el script

| Archivo en `data/raw/` | Fuente (sección) | Filas (4-dic-2026) |
|---|---|---|
| `divipola.csv` | B1. `latitud` y `longitud` ya vienen convertidas a número | 1.122 |
| `sivigila_2022_2024.csv` | A1, eventos 210, 220, 580, 217 y 895 | 61.542 |
| `sivigila_2017_2021.csv` | A2 crudo; columna `dataset_id` indica el año de origen | 51.814 |
| `opendengue_colombia.csv` | A6, Colombia en todas las resoluciones | 202.808 |
| `casos_bucaramanga.csv` | A3 | 28.626 |
| `casos_tulua.csv` | A3 | 24.547 |
| `casos_casanare.csv` | A3 | 2.010 |
| `irca.csv` | B3 | 20.212 |
| `reps_sedes.csv` | D1, sin cédulas, correos ni teléfonos | 76.821 |
| `emergencias_ungrd.csv` | B4, 2023–2025 | 22.542 |
| `oni.csv` | C4 | 922 |
| `altitud.csv` | Open-Meteo Elevation en el centroide de B1 | 1.122 |
| `centros_osm_colombia.csv` | Hospitales y clínicas de OpenStreetMap (ODbL) en todo el país, para el mapa nacional | 3.333 |
| `centros_osm.csv` | Hospitales y clínicas con coordenadas de OpenStreetMap (ODbL) en Cali, Tuluá y Bucaramanga | 513 |
| `poblacion_grilla.csv` | G3 sumada en el servidor: personas y viviendas (Censo 2018) por municipio y `degurba_l1` (3 = ciudad, 2 = intermedio, 1 = rural). Reemplaza al paso manual de B2 | 1.794 |
| `geo/geo_grilla_comunas.geojson` | G3: centroides de las celdas de 1 km pobladas de los 53 municipios con comunas | 12.949 |
| `clima_nasa_power.csv` | C2, diario por municipio desde 2007 | ~6.580 por municipio |
| `geo/geo_departamentos.geojson` | G1, polígonos WGS84 | 33 |
| `geo/geo_municipios.geojson` | G1, polígonos WGS84 | 1.122 |
| `geo/geo_comunas.geojson` | G2, comunas y localidades de 53 ciudades | 466 |

## Reglas para trabajar con los datos

1. **No subir datos crudos al repo.** Se consumen por API y se guardan en `data/raw/` y `data/processed/`, que deben estar en `.gitignore`. El repo guarda el código que descarga y transforma, no los archivos.
2. **Llave de cruce: código DIVIPOLA del municipio, 5 dígitos con ceros a la izquierda** (`76001` = Cali, `05001` = Medellín). Algunas fuentes lo traen sin ceros o partido en departamento + municipio: hay que normalizarlo.
3. **Unidad de análisis del modelo de riesgo: municipio × año × semana epidemiológica.**
4. **Eventos SIVIGILA de dengue:** `210` dengue, `220` dengue grave, `580` mortalidad por dengue.
5. **Paginar siempre.** Socrata devuelve 1.000 filas por defecto. Usar `$limit` y `$offset`, o agregar en el servidor con `$select` + `$group`.
6. **Token opcional:** sin token, Socrata limita las peticiones por IP. Cada persona puede crear su app token gratis en datos.gov.co y ponerlo en `.env` como `SOCRATA_APP_TOKEN`. Nunca se sube `.env`.
7. **Datos personales:** el REPS trae correos y teléfonos de prestadores que son personas naturales. No mostrarlos en la app ni en la presentación.

## Cómo se consume cada tipo de fuente

### Socrata (datos.gov.co): la mayoría de las fuentes

```
GET https://www.datos.gov.co/resource/<ID>.json?$select=...&$where=...&$group=...&$order=...&$limit=50000&$offset=0
Encabezado opcional: X-App-Token: <SOCRATA_APP_TOKEN>
Metadatos y columnas: https://www.datos.gov.co/api/views/<ID>.json
CSV completo:         https://www.datos.gov.co/resource/<ID>.csv?$limit=1000000
Buscar datasets:      https://api.us.socrata.com/api/catalog/v1?domains=www.datos.gov.co&q=<texto>
```

Con Python (`pandas` y `requests`, sin librerías extra):

```python
import os, requests, pandas as pd

def socrata(dataset_id: str, **params) -> pd.DataFrame:
    """Descarga todas las filas paginando. params usa nombres SoQL sin '$': where, select, group, order."""
    url = f"https://www.datos.gov.co/resource/{dataset_id}.json"
    headers = {"X-App-Token": os.environ["SOCRATA_APP_TOKEN"]} if os.getenv("SOCRATA_APP_TOKEN") else {}
    rows, offset, page = [], 0, 50_000
    while True:
        q = {f"${k}": v for k, v in params.items()} | {"$limit": page, "$offset": offset}
        r = requests.get(url, params=q, headers=headers, timeout=120)
        r.raise_for_status()
        batch = r.json()
        rows += batch
        if len(batch) < page:
            return pd.DataFrame(rows)
        offset += page

# Ejemplo: dengue semanal por municipio 2022-2024
df = socrata("wns8-p38i", where="cod_eve='210'", order="ano,semana")
```

### CKAN (datos.cali.gov.co)

```
https://datos.cali.gov.co/api/3/action/package_show?id=<nombre-del-dataset>   -> lista recursos y URLs de CSV
```

Ese portal devolvió `502 Bad Gateway` varias veces el 4-dic-2026. No depender solo de él.

### APIs de clima (sin llave)

Open-Meteo y NASA POWER; detalle en la sección C.

---

## A. Casos de dengue

### A1. SIVIGILA nacional: conteo semanal por municipio, 2022–2024 (fuente principal del modelo de riesgo)

- **ID:** `wns8-p38i`. Publica: INS. Actualizado el 4-nov-2026. Tiene 671.766 filas con todos los eventos.
- **Columnas:** `cod_eve, nombre_evento, semana, ano, cod_dpto_o, cod_mun_o, departamento_ocurrencia, municipio_ocurrencia, conteo`
- **Granularidad:** evento × municipio de ocurrencia × año × semana. Solo trae semanas con casos: **las semanas en cero no aparecen y hay que rellenarlas.**
- **Dengue (210):** 65.691 casos en 2022, 126.411 en 2023 y 309.627 en 2024. En 2024 hay 986 municipios con casos.
- **Consulta:**
  ```
  https://www.datos.gov.co/resource/wns8-p38i.json?$where=cod_eve in('210','220','580')&$limit=50000
  ```
- **Uso:** variable objetivo del modelo A, canal endémico (referencia de comparación) y totales para el chequeo de calidad.
- **Problemas:**
  - No trae 2025 ni 2026.
  - **`cod_mun_o` pierde el cero inicial**: 7.338 de 61.542 filas tienen 4 dígitos (`5045` = Apartadó, `8638` = Sabanalarga). Normalizar con `str.zfill(5)`.
  - Los códigos `1xxx` (departamento `1`, p. ej. `1076 EXTERIOR_BRASIL`) son casos ocurridos en el exterior: excluirlos del mapa y del modelo.

### A2. SIVIGILA años anteriores (para alargar la serie y construir el canal endémico)

| ID | Año | Columnas | Dengue 210 |
|---|---|---|---|
| `84d4-vfax` | 2017 | `cod_eve, nombre, ano, semana, cod_dpto, nom_mun, cod_mun, conteo_casos` | 25.048 |
| `xd2n-cu8j` | 2018 | `cod_eve, nombre, ano, semana, cod_dpto_o, nom_mun, cod_mun_o, conteo_casos` | 43.652 |
| `qvnt-2igj` | 2019 | igual que 2018 | 123.641 |
| `fhc4-jjti` | 2021 | `cod_eve, nombre_evento, semana, ano, municipio_ocurrencia, departamento_ocurrencia, conteo` (**sin códigos**) | 49.325 |

- **Problemas a resolver en el pipeline:**
  - **2020 no está publicado** en datos.gov.co. Es un hueco, y además es el año COVID con subregistro. Documentarlo.
  - En 2017–2019, `cod_mun_o` / `cod_mun` es el código del municipio **sin el departamento** (ej. `250` para El Bagre, departamento `5`). DIVIPOLA = `cod_dpto` con 2 dígitos + `cod_mun` con 3 dígitos.
  - 2021 solo trae nombres: cruzar por nombre normalizado (sin tildes, mayúsculas) contra DIVIPOLA (D1).
  - Los nombres de columnas cambian entre años: renombrar a un esquema único.

### A3. Casos individuales con síntomas (para el modelo B de triaje / severidad)

Tienen el esquema completo de la ficha SIVIGILA de dengue: síntomas, signos de alarma, hospitalización, `clasfinal` y `conducta`.

| ID | Municipio | Filas | Años | Notas |
|---|---|---|---|---|
| `qzc7-jbg3` | Bucaramanga (Alcaldía) | 28.626 | 2015–2025 (210, 220, 580) | **El más completo y largo.** Incluye `cod_eve` |
| `dq2k-gub9` | Tuluá, Valle (Alcaldía) | 24.547 | `fec_not` va de ene-2023 a sep-2026 (**el más reciente**). `a_o` vacío en 18.830 filas: usar `fec_not` | `clasfinal` mezcla `1`/`1.0` y `2`/`2.0`. No hay casos grave (`3`) |
| `3kuf-t86h` | Casanare (ESE Salud Yopal) | 2.010 | 2011–2023, sobre todo 2022 | Sin `somnolenci`, `choque` |

- **Columnas clave (Bucaramanga y Tuluá):**
  - Síntomas: `fiebre, cefalea, dolrretroo, malgias, artralgia, erupcionr`
  - Signos de alarma: `dolor_abdo, vomito, diarrea, somnolenci, hipotensio, hepatomeg, hem_mucosa, hipotermia, aum_hemato, caida_plaq, acum_liqui`
  - Grave: `extravasac, hemorr_hem, choque, da_o_organ`
  - Contexto: `grup_etario` / `grupo_etario`, `sexo_`, `estrato_`, `tip_ss_`, `gp_gestan` (Bucaramanga)
  - Caso: `semana, a_o, fec_not, ini_sin_, fec_con_, pac_hos_` (hospitalizado), `con_fin_` (condición final: vivo / muerto), `tip_cas_`
  - Etiquetas: `clasfinal`, `conducta`
- **Codificación SIVIGILA:** en síntomas, `1` = sí y `2` = no. En `clasfinal` de la ficha 210: `1` = sin signos de alarma, `2` = con signos de alarma, `3` = grave.
- **Valores reales observados el 4-dic-2026:**
  - **Bucaramanga `clasfinal`:** códigos y texto mezclados según el año. `1` = 11.702, `2` = 6.615, `3` = 136, `DENGUE-89CON-89SIGNOS-89DE-89ALARMA` = 6.102, `DENGUE-89SIN-89SIGNOS-89DE-89ALARMA` = 4.031, `DENGUE-89GRAVE` = 26, `0` = 12, `-89` = 2. El `-89` funciona como separador o valor nulo. Mapear el texto a 1, 2 o 3 y descartar `0` y `-89`.
  - **Bucaramanga `fiebre`:** `1` = 23.900, `2` = 4.725, `3` = 1 (valor inválido).
  - **Tuluá `clasfinal`:** `1` o `1.0` y `2` o `2.0`.
- **Consulta:**
  ```
  https://www.datos.gov.co/resource/qzc7-jbg3.json?$limit=50000
  ```
- **Uso:** modelo B. Etiqueta: con signos de alarma o grave frente a sin signos. Se entrena en un municipio y se valida en el otro (Bucaramanga frente a Tuluá) para medir si generaliza.
- **Problemas:** son casos notificados, no hay "no dengue". El modelo distingue severidad, no hace diagnóstico. Hay variables que se conocen después de la consulta (`pac_hos_`, `conducta`, `con_fin_`, `caida_plaq`, `aum_hemato`): **excluirlas de las features para evitar fuga de información.**

### A4. Otros conteos municipales o departamentales (respaldo y validación)

| ID | Fuente | Columnas útiles | Años |
|---|---|---|---|
| `tm62-e28n` | Pereira | `semana, ano, edad, sexo, area` | 2017–2024. `ano` tiene valores dañados (`2.02`, `2.023`) |
| `fhz2-4x64` | Caquetá | `a_o_reporte, mes_reporte, semana_epidemiol_gica, edad, sexo, municipio_reporte` | 2018–2023 |
| `gz5n-asgw` | Risaralda (incidencia de TB, dengue y VIH) | no revisado | — |

### A5. Cali (CKAN; portal inestable)

- `datos.cali.gov.co`, paquete `casos-notificados-en-sivigila-para-dengue-en-el-distrito-de-santiago-de-cali`. Casos de 2022 con síntomas. Licencia CC-BY.
- CSV: `https://datos.cali.gov.co/dataset/e75cfe93-b69a-4eeb-8736-a34fa8eec729/resource/5dea10be-a29b-45f5-97c4-605a71625f9e/download/bd_dengue.csv`
- También hay paquetes de dengue grave y de mortalidad por dengue.
- Las copias en datos.gov.co (`fapv-a47d`, `j54k-ga2k`, `q5zz-jp7g`) son "non-tabular": no sirven por API.
- **Estado:** el portal respondió 502 durante las pruebas. Preferir A3.

### A6. OpenDengue v1.3: serie municipal semanal 2007–2022 (incluye 2020)

- ZIP con CSV en GitHub (raw). El script usa el extracto espacial (55 MB) y se queda solo con Colombia:
  - `https://raw.githubusercontent.com/OpenDengue/master-repo/main/data/releases/V1.3/Spatial_extract_V1_3.zip`
  - También existen `National_extract_V1_3.zip` y `Temporal_extract_V1_3.zip`.
- **Columnas:** `adm_0_name, adm_1_name, adm_2_name, full_name, ISO_A0, FAO_GAUL_code, RNE_iso_code, IBGE_code, calendar_start_date, calendar_end_date, Year, dengue_total, case_definition_standardised, S_res, T_res, UUID`
- **Colombia, `S_res='Admin2'` y `T_res='Week'`:** 199.458 filas, de 2007 a 2022, con entre 629 y 841 municipios por año.
  - Casos: 2019 = 125.670 (el INS reporta 123.641) y **2020 = 73.981, el año que falta en datos.gov.co**.
  - También hay filas `Admin1/Week` (3.168) y `Admin0/Year` (desde 1960).
- **Uso:** alargar la serie del modelo A a 2007–2024 juntándola con A1, y llenar el hueco de 2020.
- **Problemas:**
  - **Sin código DIVIPOLA**: solo `adm_1_name` y `adm_2_name` en mayúsculas sin tildes. Cruzar por nombre normalizado de departamento + municipio contra B1, y registrar los que no crucen.
  - Las semanas empiezan en domingo (`calendar_start_date`) y deben alinearse con la semana epidemiológica del INS.
  - En 2022 se solapa con A1: usar A1 para 2022 y documentar la diferencia como chequeo de calidad.

### A7. Fuentes oficiales no-API (solo validación manual documentada)

- Boletín Epidemiológico Semanal (BES) e informes de evento del INS, en PDF en `ins.gov.co`. Sirven para contrastar totales anuales y las semanas de 2025–2026, que no están en A1.
- Portal SIVIGILA (`portalsivigila.ins.gov.co`): microdatos, descarga manual.
- INS EpiModelling Hub: entrega datos solo con convenio. La convocatoria cerró el 13-nov-2026.

---

## B. Territorio y población

### B1. DIVIPOLA municipios (llave maestra y coordenadas)

- **ID:** `gdxc-w37w`. Publica: DANE. Columnas: `cod_dpto, dpto, cod_mpio, nom_mpio, tipo_municipio, longitud, latitud`.
- `cod_mpio` ya viene con 5 dígitos.
- **Ojo:** `latitud` y `longitud` usan **coma decimal** (`"6,246631"`). Hay que reemplazarla antes de convertir a número.
- **Uso:** normalizar nombres y códigos, y dar un centroide por municipio para pedir el clima (C1).
- Relacionados: `vcjz-niiq` (departamentos), `xaxy-8nri` (centros poblados), `pqwj-3fi4` (Divipola de MinSalud).

### B2. Población municipal (para calcular incidencia por 100 mil)

- **En uso:** `poblacion_grilla.csv`, Censo 2018 sumado por municipio desde la grilla G3 (lo descarga el script). Lo de abajo, el Excel de proyecciones, queda como alternativa manual que no se usa.

- No hay serie nacional municipal del DANE en datos.gov.co. Descargar el Excel de proyecciones municipales 2018–2042 (agosto de 2025) desde la página del DANE "Proyecciones de población" y guardarlo como `data/raw/dane_poblacion_municipal.xlsx`. Es manual y se hace una sola vez; el script imprime la URL al final.

### B3. IRCA: calidad del agua para consumo humano por municipio y año (INS)

- **ID:** `nxt2-39c3`. Actualizado el 4-nov-2026. Va de 2007 a 2025, con unos 1.000 a 1.100 municipios por año.
- **Columnas:** `departamentocodigo, departamento, municipiocodigo, municipio, a_o, irca, nivel_de_riesgo, ircaurbano, nivel_de_riesgo_urbano, ircarural, nivel_de_riesgo_rural`
- Hay filas resumen con `municipiocodigo='#TODOS'` (totales por departamento): excluirlas.
- **Uso:** variable del perfil del territorio. Un agua de mala calidad o intermitente se asocia con almacenamiento en tanques, que son criaderos. También ayuda a explicar dónde falla el modelo.

### B4. Emergencias UNGRD: inundaciones, avenidas torrenciales, sequía y desabastecimiento

- **IDs:** `rgre-6ak4` (2023–2024, 16.036 filas) y `2343-nuqp` (2025, 6.506 filas). Hay años anteriores en `4fd8-ptcr` (2019) y `4t8v-ywmw` (2020), sin revisar.
- **Columnas usadas:** `fecha, departamento, municipio, evento, codificaci_n_segun_divipola, personas, familias`
- **Eventos frecuentes en 2025:** incendio forestal, movimiento en masa, inundación (721), vendaval, creciente súbita, avenida torrencial y sequía.
- **Uso:** variable "inundación en las últimas N semanas" por municipio, que deja agua quieta. También alimenta la ficha del municipio en el mapa.

### B5. Medición de Desempeño Municipal (DNP)

- **ID:** `nkjx-rsq7`. Tiene 22.020 filas con indicadores por entidad y año. No lo descarga el script.
- **Columnas:** `codigo_entidad, entidad, indicador, dato, anio`. Contexto de capacidad institucional del municipio.

---

## C. Clima

### C1. Open-Meteo Historical (validación puntual; mejor resolución, cuota limitada)

- No necesita llave. Trae datos diarios por coordenada (reanálisis ERA5), sin huecos.
- **Probado:**
  ```
  https://archive-api.open-meteo.com/v1/archive?latitude=3.4516&longitude=-76.532&start_date=2024-01-01&end_date=2024-01-03&daily=precipitation_sum,temperature_2m_mean,relative_humidity_2m_mean&timezone=America/Bogota
  ```
  Respuesta: `{"daily":{"time":[...],"precipitation_sum":[7.8,4.5,5.3],"temperature_2m_mean":[21.8,22.3,22.4],"relative_humidity_2m_mean":[89,84,87]}}`
- **Uso:** comparar contra C2 en pocos municipios clave (Cali, Bucaramanga, Tuluá). Su resolución es mejor: para Cali da elevación de 1.009 m y unos 22 °C.
- **Límites:** es reanálisis, no medición en estación. Hay límite de uso gratuito diario: hacer caché local y no repetir peticiones.

### C2. NASA POWER (el que usa el script para todos los municipios)

- No necesita llave ni tiene cuota diaria publicada. Tarda unos 3 s por municipio para todo 2007–2024 (probado).
  ```
  https://power.larc.nasa.gov/api/temporal/daily/point?parameters=PRECTOTCORR,T2M,RH2M&community=AG&latitude=3.45&longitude=-76.53&start=20070101&end=20241231&format=CSV&time-standard=LST
  ```
- **Columnas en `clima_nasa_power.csv`:**
  - `cod_mpio`: DIVIPOLA.
  - `YEAR` y `DOY`: año y día del año.
  - `PRECTOTCORR`: lluvia en mm/día.
  - `T2M`: temperatura en °C.
  - `RH2M`: humedad relativa en %.
  - Los faltantes de la fuente (`-999`) quedan vacíos.
- **Límite importante:** resolución de 0,5° (unos 55 km). En montaña, la temperatura sale sesgada. Ejemplo: para Cali usa una elevación de 2.112 m y da unos 17 °C, cuando la real ronda los 24 °C. Sirve para variaciones relativas y lags de lluvia, no para valores absolutos. Validar contra C1 o C3 y documentarlo.
- **Por qué no Open-Meteo para todo:** su plan gratuito cobra cada petición larga como muchas llamadas (unas 200 por municipio para 8 años). No alcanza para más de unos 50 municipios por día.

### C3. IDEAM en datos.gov.co (oficial; contraste de calidad)

| ID | Variable |
|---|---|
| `s54a-sgyg` | Precipitación (mm) |
| `sbwg-7ju4` | Temperatura del aire a 2 m (°C) |
| `ccvq-rp9s` / `afdg-3zpb` | Temperatura máxima / mínima |
| `uext-mhny` | Humedad del aire (%) |
| `57sv-p2fu` | Catálogo de estaciones de IDEAM y de terceros |
| `nsz2-kzcq` | Normales climatológicas |

- **Columnas:** `codigoestacion, codigosensor, fechaobservacion, valorobservado, nombreestacion, departamento, municipio, zonahidrografica, latitud, longitud, descripcionsensor, unidadmedida`
- Son datos crudos de cada 5 a 10 minutos, de 2003 a hoy. **El dataset es enorme: un `$group` sin filtro tarda más de 120 s y falla.** Filtrar siempre por `codigoestacion` y rango de fechas, y agregar en el servidor:
  ```
  https://www.datos.gov.co/resource/s54a-sgyg.json?$select=date_trunc_ymd(fechaobservacion) as dia,sum(valorobservado) as mm,count(*) as n&$where=codigoestacion='0016015502' AND fechaobservacion between '2020-03-20' and '2020-03-23'&$group=dia&$order=dia
  ```
  (Probado: 288 lecturas por día, lluvia en mm.)
- **Uso:** comparar Open-Meteo contra estaciones reales en algunos municipios y documentarlo en la auditoría de calidad (C2 de la rúbrica). Usar `n` para detectar días incompletos.
- **Problemas:** IDEAM declara que los datos son preliminares. Hay huecos y estaciones que se apagan.

### C4. NOAA ONI (El Niño / La Niña)

- Texto plano: `https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt` (probado). Va de 1950 a hoy; el último dato es SON-2026, con anomalía de +2,73 (El Niño fuerte).
- **Columnas:** `SEAS` (trimestre móvil, p. ej. `DJF`), `YR`, `TOTAL`, `ANOM`. Una anomalía ≥ +0,5 indica El Niño y ≤ −0,5 indica La Niña. Variable de contexto nacional.

---

## D. Red de salud

### D1. REPS: prestadores y sedes (MinSalud)

- **ID:** `c36g-9fc2`. Actualizado el 17-abr-2026.
- **Columnas:** `codigoprestador, nombreprestador, codigohabilitacionsede, nombresede, naturalezajuridica, ese, municipiosede, municipiosededesc, departamentodededesc, direcci_nsede, t_lefonosede, claseprestador, fecha_corte_reps` (y más).
- **No trae coordenadas.** Para el "centro de salud más cercano" en el MVP basta con listar las IPS del municipio (`municipiosede`) y filtrar `ese='SI'` para la red pública. Geocodificar direcciones queda para después.
- **Privacidad:** trae correo, teléfono y cédula de prestadores que son personas naturales. No exponerlos.
- Directorios locales georreferenciados: `7r2w-27jm` (Buga, REPS georreferenciado), `bvpy-6cm7` (Risaralda), `b4dp-ximh` (Antioquia).

---

## G. Datos geoespaciales (para el mapa de riesgo)

**Fuente principal: servidor ArcGIS del DANE** (`https://portalgis.dane.gov.co/mparcgis/rest/services`). Es oficial, no necesita llave y exporta GeoJSON.

Patrón de consulta, probado:
```
<servicio>/FeatureServer/<capa>/query?where=<filtro>&outFields=*&outSR=4326&maxAllowableOffset=0.002&geometryPrecision=5&f=geojson
```
- `outSR=4326`: coordenadas lat/lon (WGS84), que es lo que usan Leaflet, MapLibre y deck.gl. El servidor guarda en 3857.
- `maxAllowableOffset=0.002`: simplifica a unos 200 m. Así el GeoJSON de municipios pesa 3 MB en lugar de decenas. Para un acercamiento a nivel de ciudad, bajarlo a `0.0002`.
- **Tope de 2.000 registros por petición y sin paginación** (`supportsPagination: false`). Las capas grandes (manzanas, grilla) se filtran con `where=` por municipio.
- Los textos vienen en UTF-8 correcto. Si en la consola de Windows se ve `BOYAC�`, es la consola, no el dato.

### G1. Departamentos y municipios: MGN 2025 (lo descarga el script)

| Capa | URL | Registros | Llave |
|---|---|---|---|
| Departamento | `Divipola/Serv_DIVIPOLA_MGN_2025/FeatureServer/319` | 33 | `DPTO_CCDGO` (2 dígitos) |
| Municipio | `Divipola/Serv_DIVIPOLA_MGN_2025/FeatureServer/317` | 1.122 | `MPIO_CDPMP` (DIVIPOLA, 5 dígitos) |

- Propiedades del municipio: `DPTO_CCDGO, MPIO_CCDGO, MPIO_CDPMP, MPIO_TIPO, MPIO_NAREA` (área en km², útil para densidad), `MPIO_NANO, DPTO_CNMBRE, MPIO_CNMBRE, MPIO_CRSLCION`.
- **Cruce verificado:** los 1.122 códigos de B1 están en la capa. De SIVIGILA A1, después de `zfill(5)` y de quitar los `01xxx` (exterior), solo dos códigos no cruzan: `27086` (Belén de Bajirá, Chocó) y `94663` (Mapiripana, Guainía). Son entidades que cambiaron en la DIVIPOLA. Documentarlas y asignarlas a mano o excluirlas.
- Grilla de Cali (G3): 563 celdas, 334 de ellas con población.
- También existe `Serv_DIVIPOLA_MGN_2024` y la capa 305, centros poblados.
- Alternativa: geoBoundaries (CC BY 4.0), `https://www.geoboundaries.org/api/current/gbOpen/COL/ADM2/`. Tiene versión simplificada, pero no trae código DIVIPOLA en las propiedades: preferir el DANE.

### G2. Comunas y localidades: 53 ciudades (lo descarga el script)

- `Comuna_Localidad/Serv_Comuna_Localidad_2018/FeatureServer/0`. Tiene 466 polígonos con `COD_DPTO, COD_MPIO, COD_CPOB, COD_LOC_COM, NOM_LOC_COM, Tipo_Localidad_Comuna` (comuna, localidad o corregimiento).
- Cubre 53 municipios, entre ellos:
  - Cali `76001` (22), Medellín `05001` (22), Bogotá `11001` (20 localidades), Cartagena `13001` (30).
  - Pereira `66001` (19), Bucaramanga `68001` (17), Tuluá `76834` (9).
  - También Barranquilla, Ibagué, Neiva, Villavicencio, Pasto, Cúcuta, Armenia, Santa Marta, Valledupar, Montería y Sincelejo.
- **Límite clave:** no hay casos de dengue públicos por comuna para todo el país. Los datasets A3 traen municipio, no comuna. Esta capa sirve para mostrar variables de vulnerabilidad (G3, G4) y, a futuro, reportes ciudadanos o datos de una secretaría.

### G3. Grilla DANE de 1 km² con población (microterritorios, como Dengue.IA)

- `Grilla_DANE/Serv_Grilla_DANE/FeatureServer/1` (`N6_1K`). Tiene 1.144.869 celdas en todo el país; descargar por municipio con `where=mpio_cod='76001'`.
- **Campos:** `n6_cod, degurba_l1, degurba_l2` (grado de urbanización), `dpto_cod, mpio_cod, mpio_cnmbr, viviendas, vivienda_o` (ocupadas), `hogares, personas`.
- También hay celdas de 5 km (capa 2, `N5_5K`, 46.653 celdas) y de 10 km (capa 3, `N4_10K`, 11.912 celdas), solo con conteos.
- **Uso:** mapa de calor de exposición (población × riesgo del municipio) y priorización dentro de la ciudad. No lo descarga el script.

### G4. Pobreza multidimensional por manzana (vulnerabilidad urbana)

- `POBREZA_MULTIDIMENSIONAL/Serv_MGN2020_Integrado_IPM/FeatureServer/325`. Tiene 504.996 manzanas con `COD_DPTO, COD_MPIO, COD_DANE` (código de manzana de 22 dígitos), `CATEGORIA, LABEL, ipm`.
- Hay que filtrar por `COD_MPIO`. Las capas 0 y 1 del mismo servicio son municipio y departamento (MGN 2020).
- **Ojo:** en la muestra, `ipm` = 39,4 aparece con `LABEL` = "Vulnerabilidad baja". Revisar qué significa la escala antes de usarla.

### G5. Otras capas del DANE disponibles (no revisadas a fondo)

- `MGN2025/Serv_CapasMGN_2025/FeatureServer`, con estas capas:
  - 214: sección urbana.
  - 215: manzana (541.929).
  - 246: sector urbano (12.452).
  - 286 y 287: sector y sección rural.
  - 305: zona urbana.
- `NIVEL_DE_REFERENCIA_DE_VEREDAS/Serv_CapasNivelReferenciaVeredas_2025`: veredas, para la parte rural.

### G6. Barrios (solo por ciudad; no hay capa nacional)

| Ciudad | Fuente | Estado |
|---|---|---|
| Bogotá | datosabiertos.bogota.gov.co, "Barrio legalizado" GeoJSON: `https://datosabiertos.bogota.gov.co/dataset/36a80ef3-02c1-4a48-b3c7-c285e1de4323/resource/ba69f395-13ed-4071-802d-3808e2ba9062/download/barriolegalizado.json` (CC BY 4.0, 30-jun-2026) | URL verificada por la API CKAN |
| Cali | IDESC: capa oficial de barrios y sectores (Acuerdo 0636 de 2026), en datos.cali.gov.co (shapefile) y WFS de idesc.cali.gov.co | Portal inestable (502). Descarga manual |
| Medellín | GeoMedellín, capa "Limite Barrio_Vereda Catastral" (`servidormapas/.../Base_Catastral/MapServer/1`) | Responde 403 a peticiones automáticas. Descarga manual desde el portal |
| Barranquilla, Pereira, Valledupar, Bello, Villavicencio, Tunja | datos.gov.co: `qui6-qeux`, `ebsr-7cb7`, `emp6-672w`, `pnhh-ccwd`, `x5yx-u8uk`, `4ryc-k7fx` | Listados de barrios; no se revisó si traen geometría |

### Cómo se arma el mapa (para cuando se desarrolle)

| Nivel | Polígonos | Datos que se pueden pintar |
|---|---|---|
| País → departamento | G1 departamentos | Suma de casos A1/A6, incidencia (B2), ONI |
| Departamento → municipio | G1 municipios | Riesgo del modelo A, casos, clima C2, IRCA B3, emergencias B4 |
| Ciudad → comuna o localidad | G2 | Vulnerabilidad (G4 agregada a comuna), población (G3) |
| Ciudad → 1 km² | G3 | Población expuesta × riesgo del municipio |
| Ciudad → manzana o barrio | G4 / G6 | Solo vulnerabilidad; no hay casos públicos a ese nivel |

**Para la presentación:** el riesgo se modela por municipio. Lo submunicipal muestra vulnerabilidad y exposición, no casos predichos. Decirlo así evita afirmar más de lo que los datos permiten.

---

## E. Qué fuente usar para cada pieza

| Pieza | Fuente principal | Respaldo / validación |
|---|---|---|
| Serie municipio-semana (modelo A, canal endémico) | A6 (2007–2021, incluye 2020) + A1 (2022–2024) | A2 para contrastar 2017–2021; A7 para totales |
| Clima por municipio-semana | C2 con centroides de B1 (script) | C1 y C3 en pocos municipios |
| Perfil del territorio y variables extra | B3 IRCA, B4 inundaciones, C4 ONI | B5 |
| Incidencia | B2 | — |
| Triaje / severidad (modelo B) | A3 Bucaramanga (imputación, escalado y comparación) + Tuluá (pesos con el 15 % más antiguo; prueba con el resto) | A5 Cali |
| Centro de salud | D1 | directorios locales |
| Contexto El Niño | C4 | — |
| Mapa (polígonos) | G1 departamentos y municipios, G2 comunas | G3 grilla 1 km, G4 manzanas, G6 barrios por ciudad |

## F. Calidad: qué revisar y dejar registrado

- Filas duplicadas, nulos por columna, semanas fuera del rango 1–53 y códigos DIVIPOLA que no existen en B1.
- Totales anuales de A1 y A2 frente al BES e informes del INS (A7).
- Rezago de notificación: las últimas semanas publicadas pueden estar incompletas.
- Hueco de 2020 y cambio de esquema entre años.
- Días incompletos en IDEAM (`n` bajo) y diferencia entre IDEAM y Open-Meteo.
- Registrar cada problema con cantidad de filas afectadas y la decisión que se tomó.
