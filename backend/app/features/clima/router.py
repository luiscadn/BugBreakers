"""Clima reciente del municipio (Open-Meteo) convertido a percentil del municipio con su paquete."""

from __future__ import annotations

import datetime as dt
import time

import httpx
import numpy as np
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ...db import get_db
from ..municipios.router import paquete_de

router = APIRouter(prefix="/v1/clima", tags=["clima"])
_CACHE: dict[str, tuple[float, dict]] = {}  # cod -> (momento, respuesta); 24 h
_TTL = 24 * 3600


def percentil(valor: float, tabla: dict[str, float]) -> float:
    """Interpola el percentil de `valor` en una tabla {"p10": x, "p35": y, ...} del paquete.

    shortcut: fuera del rango de la tabla se queda en el extremo (p10 o p90); basta para el nivel del cuestionario.
    """
    pares = sorted((float(v), int(k[1:])) for k, v in tabla.items())
    return round(float(np.interp(valor, [v for v, _ in pares], [p for _, p in pares])), 0)


def open_meteo_lote(coords: list[tuple[float, float]]) -> list[dict]:
    """Últimos 28 días para varias coordenadas en una sola petición (hasta 100). Devuelve un `daily` por punto."""
    r = httpx.get("https://api.open-meteo.com/v1/forecast", timeout=60, params={
        "latitude": ",".join(str(la) for la, _ in coords), "longitude": ",".join(str(lo) for _, lo in coords),
        "past_days": 28, "forecast_days": 1, "timezone": "America/Bogota",
        "daily": "precipitation_sum,temperature_2m_mean,relative_humidity_2m_mean"})
    r.raise_for_status()
    j = r.json()
    return [x["daily"] for x in (j if isinstance(j, list) else [j])]


def _open_meteo(lat: float, lon: float) -> dict:
    return open_meteo_lote([(lat, lon)])[0]


def resumir(daily: dict, paquete: dict) -> dict:
    # Se descarta el último día (pronóstico de hoy): solo días ya ocurridos.
    lluvia = np.array(daily["precipitation_sum"][:-1], dtype=float)
    temp = np.array(daily["temperature_2m_mean"][:-1], dtype=float)
    hum = np.array(daily["relative_humidity_2m_mean"][:-1], dtype=float)
    v = {"lluvia_2s": float(np.nansum(lluvia[-14:])), "lluvia_4s": float(np.nansum(lluvia[-28:])),
         "temp_2s": float(np.nanmean(temp[-14:])), "humedad_2s": float(np.nanmean(hum[-14:]))}
    mes = str(dt.date.fromisoformat(daily["time"][-2]).month)
    tablas = paquete["percentiles_clima"]["mes"][mes]
    # Ojo: los percentiles salen de NASA POWER; Open-Meteo puede dar valores absolutos distintos (reporte de calidad).
    return {"cod_divipola": paquete["cod_divipola"], "hasta": daily["time"][-2],
            **{k: round(x, 1) for k, x in v.items()},
            "percentiles": {k: percentil(x, tablas[k]) for k, x in v.items()}, "fuente": "open-meteo"}


@router.get("/{cod}/reciente")
def reciente(cod: str, db: Session = Depends(get_db)) -> dict:
    hit = _CACHE.get(cod)
    if hit and time.time() - hit[0] < _TTL:
        return hit[1]
    p = paquete_de(cod, db)
    try:
        out = resumir(_open_meteo(p["lat"], p["lon"]), p)
    except httpx.HTTPError:
        raise HTTPException(503, "clima no disponible; la app usa las respuestas del cuestionario")
    _CACHE[cod] = (time.time(), out)
    return out
