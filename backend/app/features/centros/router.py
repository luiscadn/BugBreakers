import math

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from ...db import get_db
from ...models import CentroSalud, Municipio

router = APIRouter(prefix="/v1/centros", tags=["centros"])


def km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Distancia haversine en km."""
    p1, p2 = math.radians(lat1), math.radians(lat2)
    a = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lon2 - lon1) / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(a))


@router.get("")
def cercanos(lat: float = Query(ge=-5, le=14), lon: float = Query(ge=-82, le=-66),
             radio_km: float = Query(10, gt=0, le=50), db: Session = Depends(get_db)) -> list[dict]:
    """Centros ordenados por distancia.

    Los centros con coordenadas se filtran por radio. Los del REPS sin coordenadas se devuelven
    para el municipio más cercano al punto, con `distancia_km` = null.
    """
    out = []
    for c in db.scalars(select(CentroSalud).where(CentroSalud.lat.is_not(None))):
        d = km(lat, lon, c.lat, c.lon)
        if d <= radio_km:
            out.append(_dict(c, round(d, 2)))
    out.sort(key=lambda c: c["distancia_km"])
    # shortcut: municipio más cercano por centroide, recorre los 1.122; si crece, usar índice espacial (PostGIS).
    mun = min(db.scalars(select(Municipio)), key=lambda m: km(lat, lon, m.lat, m.lon), default=None)
    if mun is not None:
        ya = {c["id"] for c in out}
        out += [_dict(c, None) for c in db.scalars(select(CentroSalud).where(
            CentroSalud.cod_divipola == mun.cod_divipola, CentroSalud.lat.is_(None))) if c.id not in ya]
    return out


def _dict(c: CentroSalud, distancia: float | None) -> dict:
    return {"id": c.id, "nombre": c.nombre, "direccion": c.direccion, "telefono": c.telefono,
            "lat": c.lat, "lon": c.lon, "distancia_km": distancia, "tipo": c.tipo,
            "tiene_urgencias": c.tiene_urgencias, "cod_divipola": c.cod_divipola}
