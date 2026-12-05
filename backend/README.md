# Backend · Alerta Dengue API

FastAPI + SQLAlchemy. Contratos de los endpoints en `docs/contratos.md` (contratos 2, 3 y 4). Swagger en `/docs`.

## Correr en local

```bash
# en la raíz: datos y paquetes
python scripts/download_data.py
python -m data_pipeline.run

cd backend
pip install -r requirements.txt
python -m app.cargar                                     # 1.122 municipios, paquetes, centros y casos 2022–2024 (caso_semana)
python -m app.cargar --usuario admin@demo.co "<clave de 10+>" admin
uvicorn app.main:app --reload                            # http://localhost:8000/docs
python -m pytest -q
```

Sin `.env` usa SQLite local (`alerta_dengue.db`). Los ONNX se leen de `ml/export/modelo_{riesgo,sintomas}.onnx` + `.json`; sin ellos, el modelo es falso (0,5).

## Despliegue en Render (Web Service)

**URL:** https://alerta-dengue-api.onrender.com (documentación en `/docs`; la raíz redirige ahí). Lo administra Luis.

Revisión del 4-dic (noche): la base y el login funcionan, pero el servicio corría código viejo (modelos en `falso`, sin los endpoints del panel). Para que quede bien:
- **Branch:** `develop` (y `main` al final), con Auto-Deploy activado. Después de cambiar la rama: *Manual Deploy > Deploy latest commit*.
- **CORS:** la API ya acepta por código cualquier `https://alerta-dengue-*.onrender.com` (`cors_origin_regex` en `app/config.py`). `CORS_ORIGINS` solo hace falta para otros dominios. Si el panel dice "No se pudo conectar con la API" y `/v1/salud` responde, casi siempre es CORS: el nombre del Static Site tiene que empezar por `alerta-dengue-`.
- **Comprobar:** `GET /v1/salud` debe decir `"modelos": {"riesgo": "1.0.0", "sintomas": "7.0.0"}`.
- **Plan gratis:** se duerme tras 15 min sin uso y tarda unos 50 s en despertar. Abrir `/v1/salud` unos minutos antes de la demo.

- **Root directory:** `backend`
- **Build command:** `pip install -r requirements.txt`
- **Start command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Health check path:** `/v1/salud`
- **Variables de entorno:** `DATABASE_URL` (Supabase por el **Session pooler**: `postgresql+psycopg://postgres.nzezodouazqjwsgaqcwt:<clave>@aws-1-us-east-2.pooler.supabase.com:5432/postgres`; el host directo `db.<ref>.supabase.co` solo tiene IPv6 y Render no llega), `JWT_SECRET` (32+ caracteres al azar) y `CORS_ORIGINS` (dominios de la app y del panel).
- Para llenar la base de producción: correr `python -m app.cargar` en local con `DATABASE_URL` de producción en `backend/.env`.

## Estructura

```
app/
  main.py       app, CORS, manejo de errores {"detalle": ...} y routers
  config.py     variables de entorno
  db.py         motor SQLAlchemy y sesión
  models.py     tablas
  seguridad.py  bcrypt, JWT, roles y límite de peticiones (slowapi)
  cargar.py     carga desde el pipeline y usuarios del panel
  features/
    salud/ municipios/ centros/ clima/ modelos/ evaluacion/ sync/ auth/   (José David)
    panel/ admin/                                                         (María Juliana)
tests/          pytest (base SQLite temporal, modelos falsos)
```

## Decisiones

- **Supabase por el Session pooler** (IPv4): el host directo `db.<ref>.supabase.co` solo tiene IPv6.
- **RLS activado sin políticas en todas las tablas** (`crear_tablas`): la API de datos de Supabase (claves anon/authenticated) no ve nada. El backend entra como `postgres`, que se salta RLS.
- **La carga reemplaza paquetes y centros, pero no borra municipios**, porque `PrediccionRiesgo` apunta a ellos.
- Las pruebas activan las llaves foráneas en SQLite para fallar igual que PostgreSQL.
- **Recálculo de predicciones en segundo plano** (`POST /v1/admin/predicciones/recalcular`, `202`): pide el clima reciente de toda Colombia a NASA POWER (API regional: 4 bloques × 3 variables) y asigna a cada municipio la celda más cercana. Tarda menos de 1 minuto; el avance se ve en `GET /v1/admin/predicciones/estado`. Hasta tener el Modelo A real, todas las predicciones dan 0,5 (`version_modelo` = `falso`).
- **Despliegue:** `render.yaml` en la raíz (New > Blueprint). Pide `DATABASE_URL` y `CORS_ORIGINS`; `JWT_SECRET` lo genera Render.
- **CI:** `.github/workflows/pruebas.yml` corre pytest de la API y del pipeline en cada PR y push a `develop` o `main`.
- **Clima reciente de NASA POWER, no de Open-Meteo:** es la fuente de los percentiles del paquete. Open-Meteo da otra escala (validación en `data_pipeline/reporte_calidad.md`).
- Probado contra Supabase (4-dic): salud, municipios, paquete, centros, `/v1/sync` dos veces sin duplicar (rama `ON CONFLICT` de PostgreSQL) y login.

Para el panel: proteger rutas con `Depends(requiere_rol("entidad", "admin"))` de `app.seguridad`.

## Cierre del ciclo con la app (María Juliana, 5-dic)

- **`POST /v1/reportes/estado`** (`features/sync/router.py`, contrato 4.1): el teléfono manda los ids de sus reportes y recibe el estado de cada uno. Sin sesión; solo devuelve el estado. Prueba: `tests/test_sync.py::test_estado_de_mis_reportes`.
- **El paquete nunca sale sin predicción si la base tiene una** (`features/municipios/router.py`): al recargar los paquetes del pipeline (`python -m app.cargar`), `prediccion_vigente` queda en `null` y la app mostraba "Aún sin estimación" en todos los municipios, aunque el mapa sí tuviera la predicción. Pasó en producción el 5-dic a las 00:54. Ahora el endpoint del paquete usa la última predicción de `prediccion_riesgo`. Sigue siendo mejor recalcular después de cargar: `POST /v1/admin/predicciones/recalcular`. Prueba: `tests/test_publicos.py::test_paquete_sin_prediccion_usa_la_ultima_de_la_base`.

## Panel y mapa (María Juliana)

Código en `app/features/panel/` (`mapa.py`, `router.py`, `comun.py`); pruebas en `tests/test_panel.py`. Formatos en el contrato 3 de `docs/contratos.md`, secciones 3.1 a 3.7.

| Ruta | Quién | Qué da |
| --- | --- | --- |
| `GET /v1/mapa/riesgo` | Público | Probabilidad y nivel por municipio o departamento, con casos recientes e incidencia |
| `GET /v1/panel/ranking` | Entidad | Municipios ordenados por prioridad, con el criterio |
| `GET /v1/panel/zonas/{cod}/serie` | Entidad | Casos, canal endémico, predicción y señales de la app por semana |
| `GET /v1/panel/estadisticas` | Entidad | Conteos por semana epidemiológica |
| `GET /v1/panel/reportes`, `PATCH /v1/panel/reportes/{id}` | Entidad | Lista de reportes y cambio de estado con motivo |
| `GET /v1/panel/exportar.csv` | Entidad | Las estadísticas en CSV |
| `GET /v1/panel/exportar.xlsx` | Entidad | Las mismas filas en Excel, con una hoja «Notas» |

Decisiones:

- **Permisos:** un usuario `entidad` solo ve los municipios de su token; pedir otro responde `403`. `admin` (o lista vacía) ve todos.
- **Privacidad:** los conteos de 1 a 4 registros salen en `null` con `pocos_datos`. El porcentaje se oculta si alguno de sus dos números está oculto, y los conteos ocultos no suman a la prioridad del ranking.
- **El motivo de un cambio de estado vive en `Auditoria`**, no en el reporte, para no cambiar la tabla ya creada en Supabase.
- **La agregación por semana se hace en Python**, para que dé lo mismo en SQLite y en PostgreSQL.
- **`simulado`:** `true` si hay registros con id `demo-…` o predicciones del modelo falso.

- **"Casos recientes" son las últimas 4 semanas publicadas en `caso_semana`**, no las de hoy: el SIVIGILA llega con retraso. La respuesta dice el corte en `casos_hasta`.

Datos de demostración (`app/features/panel/demo.py`, prueba en `tests/test_demo.py`):

```bash
python -m app.features.panel.demo --usuario demo@alertadengue.co "<clave de 10+>"   # siembra; se puede repetir
python -m app.features.panel.demo --borrar                                          # quita todo lo demo
python -m app.features.panel.demo --usuarios-prueba "<clave de 10+>"                # solo crea los usuarios de prueba por rol
```

Usuarios de prueba por rol (`USUARIOS_PRUEBA` en `demo.py`; no siembra datos y se puede repetir: actualiza clave, rol y municipios):

| Usuario | Rol | Municipios |
| --- | --- | --- |
| `demo@alertadengue.co` | `admin` | todos |
| `gobernacion.valle@alertadengue.co` | `entidad` | departamento 76 (42) |
| `gobernacion.santander@alertadengue.co` | `entidad` | departamento 68 (87) |
| `secretaria.cali@alertadengue.co` | `entidad` | 76001 |
| `secretaria.tulua@alertadengue.co` | `entidad` | 76834 |

Una gobernación es un usuario `entidad` con todos los municipios de su departamento. Para crear otra a mano: `python -m app.cargar --usuario gob@x.co "<clave>" entidad --departamento 76` (se puede combinar con `--municipios`). Quien ya tenía la sesión abierta debe volver a entrar para ver el rol nuevo.

- Crea reportes, cuestionarios y evaluaciones con id `demo-…` en Cali, Tuluá y Bucaramanga (8 semanas) y un usuario `entidad` de esas tres ciudades.
- Si no hay ninguna predicción, crea predicciones con `version_modelo = "demo"` para que el mapa tenga tres niveles. Con cualquiera de las dos cosas, la API responde `"simulado": true`. Nunca toca registros ni predicciones reales.
- En una base local vacía carga además los municipios (de `municipios_coords.json`) y los casos (de `data/raw/sivigila_2022_2024.csv`, sin incidencia ni canal endémico), para poder trabajar sin correr el pipeline.

Backtest del Modelo A (`app/features/panel/backtest.py`, prueba en `tests/test_backtest.py`):

```bash
python -m app.features.panel.backtest            # carga ml/export/backtest_2023_2024.csv en prediccion_riesgo
python -m app.features.panel.backtest --borrar
```

- Con esto la serie del municipio muestra lo que el modelo predijo en 2023–2024 junto a los casos reales (142 municipios, 14.200 filas).
- Son predicciones del modelo real, no simuladas. Van con `version_modelo = "1.0.0-backtest"`, así se reemplazan sin tocar las predicciones semanales del recálculo.
- **Falta correrlo contra la base de producción.** Mientras no haya recálculo de la semana actual, el mapa toma la última semana del backtest (48 de 2024).

Qué falta: el nivel comuna del mapa (`501`).
