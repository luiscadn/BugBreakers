"""Clima reciente del municipio (NASA POWER) convertido a percentil del municipio con su paquete.

Se usa NASA POWER, la misma fuente de las tablas de percentiles del paquete. Open-Meteo no sirve para esto:
en 2023 dio entre 1,4 y 2,5 veces más lluvia anual que NASA POWER y unos 5 °C más en Cali
(ver data_pipeline/reporte_calidad.md, "Validaciones"), así que siempre caería en los percentiles altos.
"""

from __future__ import annotations

import datetime as dt
import time

import httpx
import numpy as np
import pandas as pd
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ...db import get_db
from ..municipios.router import paquete_de

router = APIRouter(prefix="/v1/clima", tags=["clima"])
_CACHE: dict[str, tuple[float, dict]] = {}  # cod -> (momento, respuesta); 24 h
_TTL = 24 * 3600
NASA = "https://power.larc.nasa.gov/api/temporal/daily"
PARAMS = {"PRECTOTCORR": "lluvia", "T2M": "temp", "RH2M": "humedad"}
# Colombia en bloques de máximo 10° × 10° (límite de la API regional, que además acepta 1 variable por petición).
BLOQUES = [(-4.5, 5.5, -82.0, -72.0), (5.5, 13.5, -82.0, -72.0), (-4.5, 5.5, -72.0, -66.5), (5.5, 13.5, -72.0, -66.5)]


def _fechas() -> dict:
    hoy = dt.date.today()
    return {"start": (hoy - dt.timedelta(days=45)).strftime("%Y%m%d"), "end": hoy.strftime("%Y%m%d"),
            "community": "AG", "format": "JSON", "time-standard": "LST"}


def _a_tabla(parametros: dict[str, dict[str, float]]) -> pd.DataFrame:
    """{PRECTOTCORR: {"20261101": 3.2, ...}, ...} -> tabla diaria lluvia/temp/humedad sin los días aún sin dato (-999)."""
    df = pd.DataFrame({PARAMS[k]: v for k, v in parametros.items() if k in PARAMS})
    df.index = pd.to_datetime(df.index, format="%Y%m%d")
    return df.sort_index().replace(-999.0, np.nan).dropna()


def nasa_punto(lat: float, lon: float) -> pd.DataFrame:
    r = httpx.get(f"{NASA}/point", timeout=60, params={
        **_fechas(), "parameters": ",".join(PARAMS), "latitude": lat, "longitude": lon})
    r.raise_for_status()
    return _a_tabla(r.json()["properties"]["parameter"])


def nasa_regional() -> list[tuple[float, float, pd.DataFrame]]:
    """Celdas de 0,5° de toda Colombia: [(lat, lon, tabla diaria)]. 12 peticiones, unos 30 s."""
    celdas: dict[tuple[float, float], dict] = {}
    for la0, la1, lo0, lo1 in BLOQUES:
        for p in PARAMS:
            r = httpx.get(f"{NASA}/regional", timeout=180, params={
                **_fechas(), "parameters": p, "latitude-min": la0, "latitude-max": la1,
                "longitude-min": lo0, "longitude-max": lo1})
            r.raise_for_status()
            for f in r.json()["features"]:
                lon, lat = f["geometry"]["coordinates"][:2]
                celdas.setdefault((lat, lon), {})[p] = f["properties"]["parameter"][p]
            time.sleep(1)  # cortesía con el servicio público
    return [(lat, lon, _a_tabla(v)) for (lat, lon), v in celdas.items() if len(v) == len(PARAMS)]


def percentil(valor: float, tabla: dict[str, float]) -> float:
    """Interpola el percentil de `valor` en una tabla {"p10": x, "p35": y, ...} del paquete.

    shortcut: fuera del rango de la tabla se queda en el extremo (p10 o p90); basta para el nivel del cuestionario.
    """
    pares = sorted((float(v), int(k[1:])) for k, v in tabla.items())
    return round(float(np.interp(valor, [v for v, _ in pares], [p for _, p in pares])), 0)


def resumir(diario: pd.DataFrame, paquete: dict) -> dict:
    """Acumulados de las últimas 2 y 4 semanas con dato, y su percentil en el municipio para ese mes."""
    if len(diario) < 28:
        raise ValueError("menos de 28 días con dato")
    d = diario.tail(28)
    v = {"lluvia_2s": float(d["lluvia"].tail(14).sum()), "lluvia_4s": float(d["lluvia"].sum()),
         "temp_2s": float(d["temp"].tail(14).mean()), "humedad_2s": float(d["humedad"].tail(14).mean())}
    hasta = d.index[-1].date()
    tablas = paquete["percentiles_clima"]["mes"][str(hasta.month)]
    return {"cod_divipola": paquete["cod_divipola"], "hasta": hasta.isoformat(),
            **{k: round(x, 1) for k, x in v.items()},
            "percentiles": {k: percentil(x, tablas[k]) for k, x in v.items()}, "fuente": "nasa-power"}


@router.get("/{cod}/reciente")
def reciente(cod: str, db: Session = Depends(get_db)) -> dict:
    hit = _CACHE.get(cod)
    if hit and time.time() - hit[0] < _TTL:
        return hit[1]
    p = paquete_de(cod, db)
    try:
        out = resumir(nasa_punto(p["lat"], p["lon"]), p)
    except (httpx.HTTPError, ValueError, KeyError):
        raise HTTPException(503, "clima no disponible; la app usa las respuestas del cuestionario")
    _CACHE[cod] = (time.time(), out)
    return out
