"""Tareas de administración. Solo rol `admin`."""

from __future__ import annotations

import datetime as dt

import httpx
import numpy as np
from fastapi import APIRouter, BackgroundTasks, Depends
from sqlalchemy import delete, select

from ...db import SessionLocal
from ...models import Auditoria, PaqueteMunicipio, PrediccionRiesgo
from ...seguridad import requiere_rol
from ..clima.router import nasa_regional, resumir
from ..evaluacion.logica import NIVELES, UMBRALES_LUGAR_DEFECTO, TEXTO_FACTOR, variables_lugar
from ..evaluacion.router import anio_semana_epi
from ..modelos.servicio import cargar

router = APIRouter(prefix="/v1/admin", tags=["admin"])


def _clima_por_municipio(paquetes: list[PaqueteMunicipio]) -> dict[str, dict]:
    """Percentiles de clima reciente por municipio con la celda NASA POWER más cercana a su cabecera.
    Si NASA POWER falla, nadie tiene clima real y la predicción usa solo las variables fijas."""
    try:
        celdas = nasa_regional()
    except httpx.HTTPError:
        return {}
    if not celdas:
        return {}
    coords = np.array([(la, lo) for la, lo, _ in celdas])
    out = {}
    for p in paquetes:
        k = int(np.argmin(((coords - (p.json["lat"], p.json["lon"])) ** 2).sum(axis=1)))
        try:
            out[p.cod_divipola] = resumir(celdas[k][2], p.json)["percentiles"]
        except (ValueError, KeyError):
            continue
    return out


def predecir(paquete: dict, clima_pct: dict | None, semana: int) -> dict:
    """Predicción del municipio sin cuestionario: solo variables fijas y clima real."""
    m = cargar("riesgo")
    v = variables_lugar(paquete, {}, clima_pct, semana)
    prob = round(m.probabilidad(v), 4)
    u = {**UMBRALES_LUGAR_DEFECTO, **{k: x for k, x in m.umbrales.items() if k in ("medio", "alto")}}
    nivel = NIVELES[2 if prob >= u["alto"] else 1 if prob >= u["medio"] else 0]
    factores = [f for f, ok in (("lluvia", (v.get("lluvia_2s_pct") or 0) >= 60),
                                ("antecedentes", (v.get("anios_con_brote_5") or 0) >= 2)) if ok]
    return {"probabilidad": prob, "nivel": nivel, "version_modelo": m.version,
            "factores": [{"variable": f, "texto": TEXTO_FACTOR[f]} for f in factores]}


_ESTADO: dict = {"estado": "sin_correr"}  # último recálculo (en memoria; se pierde al reiniciar)


def recalcular_todo(usuario_id: int | None) -> dict:
    """Predicción de la semana epidemiológica actual para todos los municipios.

    Clima reciente de NASA POWER (misma fuente que los percentiles). Guarda en `prediccion_riesgo` (lo que pinta el mapa) y actualiza `prediccion_vigente` de cada paquete.
    Repetirlo en la misma semana reemplaza las predicciones de esa semana.
    """
    anio, semana = anio_semana_epi(dt.date.today())
    with SessionLocal() as db:
        paquetes = list(db.scalars(select(PaqueteMunicipio)))
        clima = _clima_por_municipio(paquetes)
        ahora = dt.datetime.now(dt.timezone.utc)
        db.execute(delete(PrediccionRiesgo).where(PrediccionRiesgo.anio == anio, PrediccionRiesgo.semana_epi == semana))
        for p in paquetes:
            r = predecir(p.json, clima.get(p.cod_divipola), semana)
            db.add(PrediccionRiesgo(cod_divipola=p.cod_divipola, anio=anio, semana_epi=semana, emitida_en=ahora, **r))
            p.json = {**p.json, "prediccion_vigente": {**r, "anio": anio, "semana_epi": semana, "horizonte": "t+2 a t+4",
                                                       "emitida_en": ahora.isoformat(timespec="seconds")}}
        resumen = {"anio": anio, "semana_epi": semana, "municipios": len(paquetes), "con_clima_real": len(clima),
                   "version_modelo": cargar("riesgo").version}
        db.add(Auditoria(usuario_id=usuario_id, accion="recalcular_predicciones", detalle=resumen))
        db.commit()
    return resumen


def _tarea(usuario_id: int | None) -> None:
    _ESTADO.update(estado="en_curso", inicio=dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"))
    try:
        _ESTADO.update(estado="listo", **recalcular_todo(usuario_id))
    except Exception as e:  # el estado debe mostrar el error en vez de quedarse "en_curso"
        _ESTADO.update(estado="error", detalle=str(e)[:200])


@router.post("/predicciones/recalcular", status_code=202)
def recalcular(tareas: BackgroundTasks, u: dict = Depends(requiere_rol("admin"))) -> dict:
    """Lanza el recálculo en segundo plano (menos de un minuto: 12 peticiones regionales a NASA POWER). Ver GET .../estado."""
    if _ESTADO.get("estado") == "en_curso":
        return _ESTADO
    tareas.add_task(_tarea, int(u["sub"]))
    return {"estado": "en_curso"}


@router.get("/predicciones/estado")
def estado(_: dict = Depends(requiere_rol("admin"))) -> dict:
    return _ESTADO
