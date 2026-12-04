from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ...db import get_db
from ...models import Municipio, PaqueteMunicipio

router = APIRouter(prefix="/v1/municipios", tags=["municipios"])


@router.get("")
def listar(db: Session = Depends(get_db)) -> list[dict]:
    filas = db.scalars(select(Municipio).order_by(Municipio.cod_divipola))
    return [{"cod_divipola": m.cod_divipola, "nombre": m.nombre, "departamento": m.departamento,
             "lat": m.lat, "lon": m.lon} for m in filas]


def paquete_de(cod: str, db: Session) -> dict:
    p = db.get(PaqueteMunicipio, cod)
    if p is None:
        raise HTTPException(404, f"municipio {cod} no existe")
    return p.json


@router.get("/{cod}/paquete")
def paquete(cod: str, db: Session = Depends(get_db)) -> dict:
    """Paquete offline del contrato 2: variables fijas, percentiles de clima, predicción vigente y centros."""
    return paquete_de(cod, db)
