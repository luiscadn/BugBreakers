# Backend · Alerta Dengue API

FastAPI + SQLAlchemy. Contratos de los endpoints en `docs/contratos.md` (contratos 2, 3 y 4). Swagger en `/docs`.

## Correr en local

```bash
# en la raíz: datos y paquetes
python scripts/download_data.py
python -m data_pipeline.run

cd backend
pip install -r requirements.txt
python -m app.cargar                                     # 1.122 municipios, paquetes y centros
python -m app.cargar --usuario admin@demo.co "<clave de 10+>" admin
uvicorn app.main:app --reload                            # http://localhost:8000/docs
python -m pytest -q
```

Sin `.env` usa SQLite local (`alerta_dengue.db`). Los ONNX se leen de `ml/export/modelo_{riesgo,sintomas}.onnx` + `.json`; sin ellos, el modelo es falso (0,5).

## Despliegue en Render (Web Service)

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

Para el panel: proteger rutas con `Depends(requiere_rol("entidad", "admin"))` de `app.seguridad`.
