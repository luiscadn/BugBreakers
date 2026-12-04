"""GET /v1/mapa/riesgo (contrato 3.1): valores por código para pintar sobre los GeoJSON estáticos."""

from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from ...db import get_db
from ...models import Municipio, PrediccionRiesgo
from .comun import nivel_riesgo

router = APIRouter(prefix="/v1/mapa", tags=["mapa"])


def semana_vigente(db: Session, anio: int | None, semana: int | None) -> tuple[int, int] | None:
    """La semana pedida o, si no se pide, la última con predicciones. `None` si aún no hay ninguna."""
    if anio is not None and semana is not None:
        return anio, semana
    fila = db.execute(select(PrediccionRiesgo.anio, PrediccionRiesgo.semana_epi)
                      .order_by(PrediccionRiesgo.anio.desc(), PrediccionRiesgo.semana_epi.desc()).limit(1)).first()
    return (fila[0], fila[1]) if fila else None


def predicciones_de(db: Session, anio: int, semana: int) -> dict[str, PrediccionRiesgo]:
    """Predicción por municipio para una semana. Si hay varias emisiones, queda la más reciente."""
    filas = db.scalars(select(PrediccionRiesgo)
                       .where(PrediccionRiesgo.anio == anio, PrediccionRiesgo.semana_epi == semana)
                       .order_by(PrediccionRiesgo.emitida_en))
    return {p.cod_divipola: p for p in filas}


def resumen(preds: dict[str, PrediccionRiesgo]) -> dict:
    """Fecha de corte, versión y marca de simulado de un conjunto de predicciones."""
    emitidas = [p.emitida_en for p in preds.values()]
    versiones = {p.version_modelo for p in preds.values()}
    return {"fecha_dato": max(emitidas).date().isoformat() if emitidas else None,
            "version_modelo": sorted(versiones)[-1] if versiones else None,
            # Un modelo "falso" (0,5 fijo) no es una predicción real.
            "simulado": "falso" in versiones}


@router.get("/riesgo")
def riesgo(
    nivel: Literal["departamento", "municipio", "comuna"],
    depto: str | None = Query(None, pattern=r"^\d{2}$"),
    anio: int | None = Query(None, ge=2007, le=2100),
    semana: int | None = Query(None, ge=1, le=53),
    db: Session = Depends(get_db),
) -> dict:
    if nivel == "comuna":
        # shortcut: sin implementar; hace falta ubicar cada celda_geo en su comuna. Es de lo primero que se corta.
        raise HTTPException(501, "el nivel comuna aún no está disponible")

    vigente = semana_vigente(db, anio, semana)
    preds = predicciones_de(db, *vigente) if vigente else {}
    consulta = select(Municipio).order_by(Municipio.cod_divipola)
    if depto and nivel == "municipio":
        consulta = consulta.where(Municipio.cod_divipola.like(f"{depto}%"))
    municipios = list(db.scalars(consulta))

    if nivel == "municipio":
        valores = []
        for m in municipios:
            p = preds.get(m.cod_divipola)
            valores.append({"cod": m.cod_divipola, "nombre": m.nombre,
                            "probabilidad": round(p.probabilidad, 4) if p else None,
                            "nivel_riesgo": p.nivel if p else "sin_datos"})
    else:
        # Promedio de las probabilidades de los municipios, ponderado por población (peso 1 si falta).
        grupos: dict[str, dict] = {}
        for m in municipios:
            g = grupos.setdefault(m.cod_divipola[:2], {"nombre": m.departamento, "suma": 0.0, "peso": 0.0})
            p = preds.get(m.cod_divipola)
            if p:
                peso = float(m.poblacion or 1)
                g["suma"] += p.probabilidad * peso
                g["peso"] += peso
        valores = []
        for cod, g in sorted(grupos.items()):
            prob = round(g["suma"] / g["peso"], 4) if g["peso"] else None
            valores.append({"cod": cod, "nombre": g["nombre"], "probabilidad": prob,
                            "nivel_riesgo": nivel_riesgo(prob)})

    return {"nivel": nivel,
            "anio": vigente[0] if vigente else None,
            "semana": vigente[1] if vigente else None,
            **resumen(preds),
            "valores": valores}
