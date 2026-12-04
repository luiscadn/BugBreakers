# Backend · Alerta Dengue API

FastAPI + SQLAlchemy. Contratos de los endpoints en `docs/contratos.md` (contratos 3 y 4).

## Correr en local

```bash
cd backend
pip install -r requirements.txt
cp .env.example .env            # opcional: sin .env usa SQLite local
uvicorn app.main:app --reload   # http://localhost:8000/docs
python -m pytest -q
```

## Despliegue en Render (Web Service)

- **Root directory:** `backend`
- **Build command:** `pip install -r requirements.txt`
- **Start command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Variables de entorno:** `DATABASE_URL` (Supabase o Neon, formato `postgresql+psycopg://...`), `JWT_SECRET` y `CORS_ORIGINS` (dominios de la app y del panel).
- **Health check path:** `/v1/salud`

## Estructura

```
app/
  main.py     app FastAPI, CORS y /v1/salud
  config.py   variables de entorno
  db.py       motor SQLAlchemy y sesión
tests/        pytest
```

Pendiente (docs/tareas.md, José David): modelos SQL, carga desde el pipeline, endpoints públicos, `/v1/sync`, login JWT y modelos ONNX.
