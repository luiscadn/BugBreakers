"""GET /v1/mapa/riesgo (contrato 3.1): valores por código para pintar sobre los GeoJSON estáticos."""

from __future__ import annotations

from typing import Literal

import datetime as dt

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ...db import get_db
from ...seguridad import usuario_opcional
from ...models import (CasoSemana, EvaluacionLugar, Municipio, PaqueteMunicipio, PrediccionRiesgo,
                      ReporteComunitario, TestSintomas)
from ..modelos.servicio import cargar
from .backtest import SUFIJO as SUFIJO_BACKTEST
from .comun import PREFIJO_DEMO, VERSIONES_SIMULADAS, fecha_local, nivel_riesgo, ocultar, permitidos

router = APIRouter(prefix="/v1/mapa", tags=["mapa"])


# El backtest 2023-2024 (predicciones sobre el periodo de prueba) vive en la misma tabla: nunca entra al mapa
# como predicción vigente; solo lo usa la serie del municipio para compararlo con los casos reales.
_vigentes = PrediccionRiesgo.version_modelo.not_like(f"%{SUFIJO_BACKTEST}")


def semana_vigente(db: Session, anio: int | None, semana: int | None) -> tuple[int, int] | None:
    """La semana pedida o, si no se pide, la última con predicciones. `None` si aún no hay ninguna."""
    if anio is not None and semana is not None:
        return anio, semana
    fila = db.execute(select(PrediccionRiesgo.anio, PrediccionRiesgo.semana_epi).where(_vigentes)
                      .order_by(PrediccionRiesgo.anio.desc(), PrediccionRiesgo.semana_epi.desc()).limit(1)).first()
    return (fila[0], fila[1]) if fila else None


def predicciones_de(db: Session, anio: int, semana: int) -> dict[str, PrediccionRiesgo]:
    """Predicción por municipio para una semana. Si hay varias emisiones, queda la más reciente."""
    filas = db.scalars(select(PrediccionRiesgo)
                       .where(PrediccionRiesgo.anio == anio, PrediccionRiesgo.semana_epi == semana, _vigentes)
                       .order_by(PrediccionRiesgo.emitida_en))
    return {p.cod_divipola: p for p in filas}


def version_conectado() -> str | None:
    """Versión del Modelo A conectado (v4.1) si sus archivos están en ml/export; None si no."""
    v = cargar("riesgo_conectado").version
    return None if v == "falso" else v


def vigentes(db: Session, anio: int | None, semana: int | None) -> tuple[tuple[int, int] | None, dict[str, PrediccionRiesgo], bool]:
    """Lo que pinta el mapa: (semana, predicción por municipio, ¿es el conectado?).

    El conectado necesita los casos de t-2 y el SIVIGILA abierto llega a 2024, así que no puede predecir la semana de
    hoy: su última emisión posible es la última semana del backtest 2023-2024 (que ya está en `prediccion_riesgo`).
    Sin semana pedida, el mapa muestra esa emisión, que es mejor que el modelo base (docs/contratos.md). Si no está
    cargada, o se pide una semana, sale lo de siempre: las predicciones semanales del modelo base.
    """
    version = version_conectado()
    if version and (anio is None or semana is None):
        etiqueta = f"{version}{SUFIJO_BACKTEST}"[:20]
        fila = db.execute(select(PrediccionRiesgo.anio, PrediccionRiesgo.semana_epi)
                          .where(PrediccionRiesgo.version_modelo == etiqueta)
                          .order_by(PrediccionRiesgo.anio.desc(), PrediccionRiesgo.semana_epi.desc()).limit(1)).first()
        if fila:
            filas = db.scalars(select(PrediccionRiesgo).where(PrediccionRiesgo.version_modelo == etiqueta,
                                                              PrediccionRiesgo.anio == fila[0],
                                                              PrediccionRiesgo.semana_epi == fila[1]))
            return (fila[0], fila[1]), {x.cod_divipola: x for x in filas}, True
    vigente = semana_vigente(db, anio, semana)
    return vigente, (predicciones_de(db, *vigente) if vigente else {}), False


def resumen(preds: dict[str, PrediccionRiesgo]) -> dict:
    """Fecha de corte, versión y marca de simulado de un conjunto de predicciones."""
    emitidas = [p.emitida_en for p in preds.values()]
    versiones = {p.version_modelo.removesuffix(SUFIJO_BACKTEST) for p in preds.values()}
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

    vigente, preds, _ = vigentes(db, anio, semana)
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


def casos_ultimo_anio(db: Session) -> tuple[dict[str, int], int | None]:
    """Casos por municipio en el último año con datos (2024 hoy)."""
    anio = db.scalar(select(func.max(CasoSemana.anio)))
    if anio is None:
        return {}, None
    filas = db.execute(select(CasoSemana.cod_divipola, func.sum(CasoSemana.casos))
                       .where(CasoSemana.anio == anio).group_by(CasoSemana.cod_divipola))
    return {cod: int(c) for cod, c in filas}, anio


def semanas_sobre_canal(db: Session, casos_hasta: dict | None) -> dict[str, int]:
    """Semanas, entre las 4 últimas publicadas, en que el municipio superó su canal endémico (p75 de los 5 años
    previos) con al menos 3 casos: la definición de brote del proyecto aplicada a lo observado, que es lo que
    hacen hoy las secretarías."""
    if not casos_hasta:
        return {}
    semanas = db.execute(select(CasoSemana.anio, CasoSemana.semana_epi).distinct()
                         .order_by(CasoSemana.anio.desc(), CasoSemana.semana_epi.desc())
                         .limit(casos_hasta["semanas"])).all()
    (a1, s1), (a0, s0) = semanas[0], semanas[-1]
    clave = CasoSemana.anio * 100 + CasoSemana.semana_epi
    filas = db.execute(select(CasoSemana.cod_divipola, func.count())
                       .where(clave >= a0 * 100 + s0, clave <= a1 * 100 + s1, CasoSemana.casos >= 3,
                              CasoSemana.canal_p75.is_not(None), CasoSemana.casos > CasoSemana.canal_p75)
                       .group_by(CasoSemana.cod_divipola))
    return {cod: int(n) for cod, n in filas}


def senales_7d(db: Session) -> dict[str, int]:
    """Evaluaciones, cuestionarios y reportes de la app en los últimos 7 días, por municipio."""
    desde = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=7)
    total: dict[str, int] = {}
    for tabla in (EvaluacionLugar, TestSintomas, ReporteComunitario):
        for cod, n in db.execute(select(tabla.cod_divipola, func.count()).where(tabla.creado_en >= desde)
                                 .group_by(tabla.cod_divipola)):
            total[cod] = total.get(cod, 0) + n
    return total


def hay_senales_demo(db: Session) -> bool:
    """¿Alguna señal de los últimos 7 días es un registro de demostración (id `demo-…`)?"""
    desde = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=7)
    return any(db.scalar(select(tabla.id).where(tabla.creado_en >= desde, tabla.id.like(f"{PREFIJO_DEMO}%")).limit(1))
               for tabla in (EvaluacionLugar, TestSintomas, ReporteComunitario))


def _redondo(valor, nd: int = 1):
    return round(float(valor), nd) if valor is not None else None



@router.get("/nacional")
def nacional(
    response: Response,
    anio: int | None = Query(None, ge=2007, le=2100),
    semana: int | None = Query(None, ge=1, le=53),
    db: Session = Depends(get_db),
    usuario: dict | None = Depends(usuario_opcional),
) -> dict:
    """Todo lo que pinta el mapa nacional, en una respuesta (contrato 3.0, docs/mapa_nacional.md).

    Cada municipio separa lo observado (casos notificados), lo estimado por el modelo, el contexto del territorio
    y las señales de la app, para que el panel nunca muestre una predicción como si fuera un dato real.
    """
    # Los casos son datos abiertos; las señales de la app son del territorio de cada entidad: con token de
    # entidad, `senales_7d` va en null fuera de sus municipios. Sin token sale todo, como antes (contrato 3.0).
    propios = permitidos(usuario) if usuario else None
    response.headers["Cache-Control"] = "private, max-age=600" if usuario else "public, max-age=600"
    response.headers["Vary"] = "Authorization"  # que el navegador no sirva la copia de otro usuario
    vigente, preds, conectado = vigentes(db, anio, semana)
    recientes, casos_hasta = casos_recientes(db)
    sobre_canal = semanas_sobre_canal(db, casos_hasta)
    del_anio, anio_casos = casos_ultimo_anio(db)
    senales = senales_7d(db)
    # Solo dos valores de cada paquete (no el JSON entero, que pesa unos 30 kB por municipio).
    paquete = {cod: (irca, brotes) for cod, irca, brotes in db.execute(select(
        PaqueteMunicipio.cod_divipola,
        PaqueteMunicipio.json[("modelo_a", "irca_prev")].as_float(),
        PaqueteMunicipio.json[("variables_fijas", "anios_con_brote_5")].as_float()))}
    modelo = cargar("riesgo_conectado" if conectado else "riesgo")

    municipios = []
    for m in db.scalars(select(Municipio).order_by(Municipio.cod_divipola)):
        cod = m.cod_divipola
        p = preds.get(cod)
        casos, incidencia = recientes.get(cod, (0 if casos_hasta else None, None))
        irca, brotes = paquete.get(cod, (None, None))
        municipios.append({
            "cod": cod, "cod_dpto": cod[:2], "nombre": m.nombre, "departamento": m.departamento,
            "lat": _redondo(m.lat, 5), "lon": _redondo(m.lon, 5),
            "contexto": {"poblacion": m.poblacion, "pct_urbano": _redondo(m.pct_urbano, 3),
                         "altitud_m": _redondo(m.altitud_m, 0), "irca": _redondo(irca)},
            "observado": {"casos_4s": casos, "incidencia_4s": _redondo(incidencia),
                          "semanas_sobre_canal_4s": sobre_canal.get(cod, 0) if casos_hasta else None,
                          "casos_anio": del_anio.get(cod, 0) if anio_casos else None,
                          "anios_con_brote_5": int(brotes) if brotes is not None else None},
            "modelo": {"nivel": p.nivel if p else "sin_datos",
                       "probabilidad": _redondo(p.probabilidad, 4) if p else None},
            "comunidad": {"senales_7d": ocultar(senales.get(cod, 0)) if propios is None or cod in propios else None},
        })
    return {
        "observado": {"fuente": "SIVIGILA (INS) y OpenDengue", "casos_hasta": casos_hasta, "anio_casos": anio_casos},
        "modelo": {"nombre": "Modelo A conectado" if conectado else "Modelo A", "anio": vigente[0] if vigente else None,
                   "semana": vigente[1] if vigente else None, **resumen(preds),
                   # conectado: emisión de la última semana con casos publicados; solo cubre los municipios del modelo
                   "conectado": conectado, "municipios_con_prediccion": len(preds),
                   "umbrales": {k: modelo.umbrales[k] for k in ("medio", "alto") if k in modelo.umbrales},
                   "metricas_test": modelo.metricas},
        # Las señales de la app de los últimos 7 días incluyen registros de demostración (id demo-…).
        "senales_simuladas": hay_senales_demo(db),
        "municipios": municipios,
    }
