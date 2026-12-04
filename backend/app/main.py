from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from .config import get_settings
from .db import engine

settings = get_settings()

app = FastAPI(
    title="Alerta Dengue API",
    version=settings.version,
    description="API de la app ciudadana y del panel de entidades. Contratos en docs/contratos.md.",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_list,
    allow_methods=["GET", "POST", "PATCH"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.get("/v1/salud", tags=["general"])
def salud() -> dict:
    """Comprueba que la API y la base responden. Abrirla antes de la demo despierta el servicio en Render."""
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        base = "ok"
    except Exception:  # la API debe responder aunque la base esté caída, para diagnosticar
        base = "error"
    # shortcut: versiones de modelos fijas hasta cargar los ONNX reales (bloque 4)
    return {"estado": "ok", "version": settings.version, "base_datos": base,
            "modelos": {"riesgo": None, "sintomas": None}}
