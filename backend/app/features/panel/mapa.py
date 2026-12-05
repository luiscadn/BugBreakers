"""GET /v1/mapa/riesgo (contrato 3.1): valores por código para pintar sobre los GeoJSON estáticos."""

from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ...db import get_db
from ...models import CasoSemana, Municipio, PrediccionRiesgo
from .comun import VERSIONES_SIMULADAS, fecha_local, nivel_riesgo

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
    return {"fecha_dato": fecha_local(max(emitidas)).isoformat() if emitidas else None,  # en hora de Colombia
            "version_modelo": sorted(versiones)[-1] if versiones else None,
            "simulado": bool(versiones & VERSIONES_SIMULADAS)}


SEMANAS_RECIENTES = 4


def casos_recientes(db: Session) -> tuple[dict[str, tuple[int, float | None]], dict | None]:
    """Casos e incidencia por municipio en las últimas 4 semanas publicadas, y hasta qué semana llegan.

    El SIVIGILA se publica con meses de retraso: "recientes" son las últimas semanas con dato, no las de hoy.
    Por eso la respuesta dice el corte en `casos_hasta`.
    """
    semanas = db.execute(select(CasoSemana.anio, CasoSemana.semana_epi).distinct()
                         .order_by(CasoSemana.anio.desc(), CasoSemana.semana_epi.desc())
                         .limit(SEMANAS_RECIENTES)).all()
    if not semanas:
        return {}, None
    (anio_fin, sem_fin), (anio_ini, sem_ini) = semanas[0], semanas[-1]
    desde, hasta = anio_ini * 100 + sem_ini, anio_fin * 100 + sem_fin
    clave = CasoSemana.anio * 100 + CasoSemana.semana_epi
    filas = db.execute(select(CasoSemana.cod_divipola, func.sum(CasoSemana.casos),
                              func.sum(CasoSemana.incidencia_100k))
                       .where(clave >= desde, clave <= hasta).group_by(CasoSemana.cod_divipola))
    return ({cod: (int(casos), inc) for cod, casos, inc in filas},
            {"anio": anio_fin, "semana": sem_fin, "semanas": len(semanas)})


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
    recientes, casos_hasta = casos_recientes(db)

    if nivel == "municipio":
        valores = []
        for m in municipios:
            p = preds.get(m.cod_divipola)
            casos, incidencia = recientes.get(m.cod_divipola, (0 if casos_hasta else None, None))
            valores.append({"cod": m.cod_divipola, "nombre": m.nombre,
                            "probabilidad": round(p.probabilidad, 4) if p else None,
                            "nivel_riesgo": p.nivel if p else "sin_datos",
                            "casos_4s": casos,
                            "incidencia_100k": round(incidencia, 1) if incidencia is not None else None})
    else:
        # Promedio de las probabilidades de los municipios, ponderado por población (peso 1 si falta).
        grupos: dict[str, dict] = {}
        for m in municipios:
            g = grupos.setdefault(m.cod_divipola[:2], {"nombre": m.departamento, "suma": 0.0, "peso": 0.0,
                                                       "casos": 0, "poblacion": 0, "sin_poblacion": False})
            p = preds.get(m.cod_divipola)
            if p:
                peso = float(m.poblacion or 1)
                g["suma"] += p.probabilidad * peso
                g["peso"] += peso
            g["casos"] += recientes.get(m.cod_divipola, (0, None))[0]
            g["poblacion"] += m.poblacion or 0
            g["sin_poblacion"] |= not m.poblacion
        valores = []
        for cod, g in sorted(grupos.items()):
            prob = round(g["suma"] / g["peso"], 4) if g["peso"] else None
            # La incidencia del departamento solo se da si todos sus municipios tienen población.
            con_poblacion = casos_hasta and g["poblacion"] and not g["sin_poblacion"]
            valores.append({"cod": cod, "nombre": g["nombre"], "probabilidad": prob,
                            "nivel_riesgo": nivel_riesgo(prob),
                            "casos_4s": g["casos"] if casos_hasta else None,
                            "incidencia_100k": round(1e5 * g["casos"] / g["poblacion"], 1) if con_poblacion else None})

    return {"nivel": nivel,
            "anio": vigente[0] if vigente else None,
            "semana": vigente[1] if vigente else None,
            **resumen(preds),
            "casos_hasta": casos_hasta,
            "valores": valores}
