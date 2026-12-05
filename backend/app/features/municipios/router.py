from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ...db import get_db
from ...models import Municipio, PaqueteMunicipio, PrediccionRiesgo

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
    if p.json.get("prediccion_vigente") is None:
        return {**p.json, "prediccion_vigente": _ultima_prediccion(cod, db)}
    return p.json


def _ultima_prediccion(cod: str, db: Session) -> dict | None:
    """Predicción más reciente del municipio en `prediccion_riesgo`, con la forma de `prediccion_vigente` (contrato 2).

    Al volver a cargar los paquetes del pipeline, `prediccion_vigente` llega en null hasta el siguiente recálculo.
    Sin esto la app mostraría "Aún sin estimación" aunque el mapa sí tenga la predicción. No usa las del backtest.
    """
    r = db.scalars(select(PrediccionRiesgo)
                   .where(PrediccionRiesgo.cod_divipola == cod, PrediccionRiesgo.version_modelo.not_like("%-backtest"))
                   .order_by(PrediccionRiesgo.anio.desc(), PrediccionRiesgo.semana_epi.desc()).limit(1)).first()
    if r is None:
        return None
    return {"probabilidad": r.probabilidad, "nivel": r.nivel, "version_modelo": r.version_modelo, "factores": r.factores or [],
            "anio": r.anio, "semana_epi": r.semana_epi, "horizonte": "t+2 a t+4",
            "emitida_en": r.emitida_en.isoformat(timespec="seconds")}


@router.get("/{cod}/paquete")
def paquete(cod: str, db: Session = Depends(get_db)) -> dict:
    """Paquete offline del contrato 2: variables fijas, percentiles de clima, predicción vigente y centros."""
    return paquete_de(cod, db)
