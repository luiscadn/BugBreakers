from fastapi import APIRouter
from sqlalchemy import text

from ...config import get_settings
from ...db import engine
from ..modelos.servicio import cargar

router = APIRouter(tags=["general"])


@router.get("/v1/salud")
def salud() -> dict:
    """Comprueba que la API y la base responden. Abrirla antes de la demo despierta el servicio en Render."""
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        base = "ok"
    except Exception:  # la API debe responder aunque la base esté caída, para diagnosticar
        base = "error"
    return {"estado": "ok", "version": get_settings().version, "base_datos": base,
            "modelos": {n: cargar(n).version for n in ("riesgo", "sintomas")}}
