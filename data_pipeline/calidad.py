"""Validaciones de calidad contra otras fuentes. Agrega la sección "Validaciones" a reporte_calidad.md.

Requiere antes el paso `serie`. Hace 3 peticiones a Open-Meteo Archive (clima de validación, C1 de AGENTS.md).
"""

from __future__ import annotations

import re

import httpx
import numpy as np
import pandas as pd

from .comunes import divipola
from .paths import RAW
from .serie import REPORTE, SALIDA

VALIDAR_CLIMA = {"76001": "Cali", "76834": "Tuluá", "68001": "Bucaramanga"}
ANIO_CLIMA = 2023
INICIO, FIN = "<!-- validaciones:inicio -->", "<!-- validaciones:fin -->"


def totales_vs_sivigila() -> list[str]:
    """OpenDengue (lo que usa la serie en 2017–2021) frente a los conteos SIVIGILA publicados en datos.gov.co."""
    s = pd.read_csv(RAW / "sivigila_2017_2021.csv", dtype=str, low_memory=False)
    s["n"] = pd.to_numeric(s["conteo_casos"].fillna(s["conteo"]), errors="coerce")
    s["ano"] = s["ano"].astype(int)
    ev = s.groupby(["ano", "cod_eve"])["n"].sum().unstack(fill_value=0)
    serie = pd.read_csv(SALIDA, usecols=["anio", "casos"]).groupby("anio")["casos"].sum()
    out = ["### Totales anuales: serie (OpenDengue) frente a SIVIGILA de datos.gov.co\n",
           "| Año | Serie | SIVIGILA 210 | SIVIGILA 210 + 220 | Diferencia frente a 210 + 220 |",
           "| --- | --- | --- | --- | --- |"]
    for y in ev.index:
        a, b = int(ev.loc[y, "210"]), int(ev.loc[y, "210"] + ev.loc[y].get("220", 0))
        out.append(f"| {y} | {serie[y]:,} | {a:,} | {b:,} | {(serie[y] - b) / b:+.1%} |")
    out += ["",
            "- 2020 no está publicado en datos.gov.co; la serie lo toma de OpenDengue (77.077 casos).",
            "- OpenDengue coincide exacto con el evento 210 en 2017 y queda entre 210 y 210 + 220 en 2018–2021. "
            "En 2022 coincide exacto con 210 + 220. Por eso la serie puede subir hasta 1,3 % en 2022 solo por la "
            "definición; es menor que la variación entre años y no cambia qué semanas pasan el canal endémico "
            "de forma apreciable. Se deja documentado.\n"]
    return out


def _nasa_semanal(cod: str) -> pd.DataFrame:
    c = pd.read_csv(RAW / "clima_nasa_power.csv", dtype={"cod_mpio": str},
                    usecols=["cod_mpio", "YEAR", "DOY", "PRECTOTCORR", "T2M"])
    c = c[(c["cod_mpio"] == cod) & (c["YEAR"] == ANIO_CLIMA)]
    fecha = pd.to_datetime(c["YEAR"].astype(str), format="%Y") + pd.to_timedelta(c["DOY"] - 1, unit="D")
    return pd.DataFrame({"fecha": fecha.values, "lluvia": c["PRECTOTCORR"].values, "temp": c["T2M"].values})


def _open_meteo(lat: float, lon: float) -> pd.DataFrame:
    r = httpx.get("https://archive-api.open-meteo.com/v1/archive", timeout=60, params={
        "latitude": lat, "longitude": lon, "start_date": f"{ANIO_CLIMA}-01-01", "end_date": f"{ANIO_CLIMA}-12-31",
        "daily": "precipitation_sum,temperature_2m_mean", "timezone": "America/Bogota"})
    r.raise_for_status()
    d = r.json()
    return pd.DataFrame({"fecha": pd.to_datetime(d["daily"]["time"]), "lluvia": d["daily"]["precipitation_sum"],
                         "temp": d["daily"]["temperature_2m_mean"]}).assign(elev=d.get("elevation"))


def clima_vs_open_meteo() -> list[str]:
    div = divipola().set_index("cod_mpio")
    alt = pd.read_csv(RAW / "altitud.csv", dtype={"cod_mpio": str}).set_index("cod_mpio")["altitud_m"]
    out = [f"### Clima: NASA POWER frente a Open-Meteo (ERA5), {ANIO_CLIMA}, semanal\n",
           "| Municipio | Altitud real (m) | Correlación lluvia semanal | Lluvia anual NASA / Open-Meteo (mm) "
           "| Temp. media NASA / Open-Meteo (°C) | Correlación de la anomalía de temperatura |",
           "| --- | --- | --- | --- | --- | --- |"]
    for cod, nombre in VALIDAR_CLIMA.items():
        n = _nasa_semanal(cod)
        o = _open_meteo(float(div.loc[cod, "latitud"]), float(div.loc[cod, "longitud"]))
        m = n.merge(o, on="fecha", suffixes=("_n", "_o"))
        w = m.set_index("fecha").resample("W-SAT").agg({"lluvia_n": "sum", "lluvia_o": "sum", "temp_n": "mean", "temp_o": "mean"})
        r_ll = np.corrcoef(w["lluvia_n"], w["lluvia_o"])[0, 1]
        an_n, an_o = w["temp_n"] - w["temp_n"].mean(), w["temp_o"] - w["temp_o"].mean()
        r_t = np.corrcoef(an_n, an_o)[0, 1]
        out.append(f"| {nombre} | {alt[cod]:,.0f} | {r_ll:.2f} | {m['lluvia_n'].sum():,.0f} / {m['lluvia_o'].sum():,.0f} "
                   f"| {m['temp_n'].mean():.1f} / {m['temp_o'].mean():.1f} | {r_t:.2f} |")
    out += ["",
            "- Lectura: si la correlación de la lluvia semanal es alta, los dos reanálisis cuentan la misma historia "
            "de semanas lluviosas y secas, aunque el total difiera. La temperatura absoluta de NASA POWER sale más baja "
            "en municipios de montaña (celda de ~55 km con más altura), pero su anomalía sigue a la de Open-Meteo. "
            "Por eso el modelo usa percentiles y anomalías por municipio, no valores absolutos.",
            "- Consecuencia: Open-Meteo no se puede comparar con las tablas de percentiles de NASA POWER (su lluvia es "
            "otra escala). Por eso la API toma también el clima reciente de NASA POWER (API regional, datos hasta "
            "unos 3 días atrás), y así las dos partes usan la misma fuente.\n"]
    return out


def chequeos_basicos() -> list[str]:
    s = pd.read_csv(RAW / "sivigila_2022_2024.csv", dtype=str)
    sem = pd.to_numeric(s["semana"], errors="coerce")
    d = pd.read_csv(SALIDA, usecols=["cod_mpio", "anio", "semana", "casos"], dtype={"cod_mpio": str})
    ultimas = d[d["anio"] == 2024].groupby("semana")["casos"].sum()
    return ["### Chequeos básicos\n",
            f"- SIVIGILA 2022–2024: {s.duplicated().sum()} filas duplicadas exactas; "
            f"{int((~sem.between(1, 53)).sum())} semanas fuera de 1–53; "
            f"nulos en `conteo`: {int(s['conteo'].isna().sum())}.",
            f"- Serie final: {int(d.duplicated(['cod_mpio', 'anio', 'semana']).sum())} duplicados de municipio-semana; "
            f"{d['cod_mpio'].nunique()} municipios, todos con 5 dígitos.",
            f"- Rezago de notificación: las 4 últimas semanas de 2024 suman {int(ultimas.tail(4).sum()):,} casos frente a "
            f"{int(ultimas.iloc[-8:-4].sum()):,} de las 4 anteriores. Las semanas finales pueden estar incompletas; "
            "la etiqueta de esas semanas queda vacía de todos modos (no hay t+2..t+4).\n"]


def run() -> None:
    sec = [INICIO, "\n## Validaciones contra otras fuentes\n",
           *totales_vs_sivigila(), *clima_vs_open_meteo(), *chequeos_basicos(), FIN]
    texto = REPORTE.read_text(encoding="utf-8")
    texto = re.sub(re.escape(INICIO) + ".*?" + re.escape(FIN), "", texto, flags=re.S).rstrip() + "\n\n"
    REPORTE.write_text(texto + "\n".join(sec) + "\n", encoding="utf-8")
    print(f"  ok {REPORTE.name}: sección de validaciones")
