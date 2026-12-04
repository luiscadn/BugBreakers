from fastapi import APIRouter

from .servicio import manifiesto

router = APIRouter(prefix="/v1/modelos", tags=["modelos"])


@router.get("/manifiesto")
def ver_manifiesto() -> dict:
    """Versión y URL de cada ONNX y su JSON. La app descarga de nuevo solo si cambió la versión."""
    return manifiesto()
