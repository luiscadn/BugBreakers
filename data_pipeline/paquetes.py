"""Paquete offline por municipio (contrato 2 de docs/contratos.md).

Entrada: data/processed/municipio_semana.csv (paso `serie`), data/raw/reps_sedes.csv y oni.csv.
Salida: data/processed/paquetes/paquete_{cod}.json (1.122). La API los carga con `python -m app.cargar`.
"""

from __future__ import annotations

import datetime as dt
import json

import numpy as np
import pandas as pd

from .comunes import atiende_dengue, divipola, poblacion, semana_epi
from .paths import PROCESSED, RAW
from .serie import REF_FIN, SALIDA

DIR = PROCESSED / "paquetes"
PCT_LLUVIA = [10, 35, 60, 90]  # "nada / poca / normal / mucha"
PCT_TEMP = [25, 50, 75]        # "menos / igual / más"
MAX_CENTROS = 20


def _tabla_pct(g: pd.DataFrame, col: str, pcts: list[int]) -> dict:
    return {f"p{p}": round(float(g[col].quantile(p / 100)), 1) for p in pcts}


def centros(div: pd.DataFrame) -> dict[str, list[dict]]:
    """IPS de cada municipio, primero la red pública. Sin profesionales independientes (personas naturales) ni las
    que no sirven para consultar por dengue (`atiende_dengue`)."""
    r = pd.read_csv(RAW / "reps_sedes.csv", dtype=str)
    r = r[r["claseprestador"].str.startswith("Instituciones Prestadoras", na=False)
          & r["nombresede"].map(atiende_dengue)].copy()
    r["cod"] = r["municipiosede"].str.zfill(5)
    r["publica"] = (r["ese"] == "SI") | r["naturalezajuridica"].str.startswith("P", na=False) & \
        ~r["naturalezajuridica"].str.startswith("Priv", na=False)
    r = r.sort_values(["cod", "publica", "nombresede"], ascending=[True, False, True])
    out: dict[str, list[dict]] = {}
    for cod, g in r.groupby("cod"):
        # shortcut: el REPS no trae coordenadas ni teléfono; lat/lon quedan null hasta geocodificar los municipios de la demo.
        out[cod] = [{"id": x.codigohabilitacionsede, "nombre": x.nombresede.title(),
                     "direccion": x.direcci_nsede if isinstance(x.direcci_nsede, str) else None,
                     "telefono": None, "lat": None, "lon": None,
                     "tipo": "IPS pública" if x.publica else "IPS privada", "tiene_urgencias": None}
                    for x in g.head(MAX_CENTROS).itertuples()]
    return out


MAX_CENTROS_OSM = 60


def centros_osm(div: pd.DataFrame) -> dict[str, list[dict]]:
    """Centros con coordenadas de OpenStreetMap para los municipios de la demo (data/raw/centros_osm.csv), por distancia
    a la cabecera: primero los que marcan urgencias, luego hospitales y luego clínicas."""
    path = RAW / "centros_osm.csv"
    if not path.exists():
        return {}
    o = pd.read_csv(path, dtype={"cod_mpio": str, "telefono": str})
    o = o[o.apply(lambda x: atiende_dengue(x.nombre, x.get("especialidad"), x.urgencias == "yes"), axis=1)]
    cab = div.set_index("cod_mpio")[["latitud", "longitud"]]
    o = o.join(cab, on="cod_mpio")
    o["dist"] = ((o["lat"] - o["latitud"]) ** 2 + (o["lon"] - o["longitud"]) ** 2) ** 0.5
    o["orden"] = (o["urgencias"] != "yes").astype(int) * 2 + (o["amenity"] != "hospital").astype(int)
    o = o.sort_values(["cod_mpio", "orden", "dist"])
    txt = lambda v: v if isinstance(v, str) else None  # noqa: E731  (NaN de pandas -> None)
    return {cod: [{"id": "osm-" + x.osm_id[0] + x.osm_id.split("/")[1], "nombre": x.nombre,
                   "direccion": txt(x.direccion), "telefono": txt(x.telefono), "lat": x.lat, "lon": x.lon,
                   "tipo": "Hospital" if x.amenity == "hospital" else "Clínica",
                   "tiene_urgencias": True if x.urgencias == "yes" else None}
                  for x in g.head(MAX_CENTROS_OSM).itertuples()]
            for cod, g in o.groupby("cod_mpio")}


def irca_ultimo() -> dict[str, float]:
    """IRCA más reciente publicado de cada municipio (para la predicción de hoy es el "año anterior")."""
    ir = pd.read_csv(RAW / "irca.csv", dtype=str)
    ir = ir[ir["municipiocodigo"].str.fullmatch(r"\d{5}", na=False)]
    ir = ir.assign(anio=ir["a_o"].astype(int), irca=pd.to_numeric(ir["irca"], errors="coerce")).dropna(subset=["irca"])
    ult = ir[ir["anio"] == ir.groupby("municipiocodigo")["anio"].transform("max")]
    return ult.groupby("municipiocodigo")["irca"].mean().round(2).to_dict()


def modelo_riesgo(s: pd.DataFrame, ref: pd.DataFrame) -> dict[str, dict]:
    """Insumos del Modelo A de Carol (contrato 1), calculados como en su cuaderno:
    normales por semana con los años de entrenamiento (≤ 2021), antecedentes con los últimos 5 años de la serie
    (promedio por semana suavizado con las semanas vecinas) y ln(1 + x)."""
    normales = ref.groupby(["cod_mpio", "semana"]).agg(
        lluvia_4s=("lluvia_4s", "mean"), temp=("temp_2s", "mean"), hum=("humedad_2s", "mean")).round(3)
    ult5 = s[s["anio"] > s["anio"].max() - 5]
    sem = ult5.groupby(["cod_mpio", "semana"])["casos"].mean().unstack().reindex(columns=range(1, 54), fill_value=0)
    v = sem.fillna(0).to_numpy()
    suav = pd.DataFrame((np.roll(v, 1, axis=1) + v + np.roll(v, -1, axis=1)) / 3, index=sem.index, columns=sem.columns)
    anual = ult5.groupby(["cod_mpio", "anio"])["casos"].sum().groupby("cod_mpio").mean()
    out = {}
    for cod, n in normales.groupby(level=0):
        out[cod] = {"log_casos_hist_semana": {str(w): round(float(np.log1p(v)), 4) for w, v in suav.loc[cod].items()},
                    "log_casos_hist_anual": round(float(np.log1p(anual[cod])), 4),
                    "normales_semana": {str(w): r for w, r in n.droplevel(0).to_dict(orient="index").items()}}
    return out


def construir() -> dict[str, dict]:
    s = pd.read_csv(SALIDA, dtype={"cod_mpio": str})
    s["mes"] = pd.to_datetime(s["fecha_inicio"]).dt.month
    ultimo = s["anio"].max()
    hoy = dt.date.today()
    anio_epi, sem_epi = semana_epi(hoy)
    oni = pd.read_csv(RAW / "oni.csv").iloc[-1]
    div = divipola().set_index("cod_mpio")
    cen = centros(div.reset_index())
    for cod, lista in centros_osm(div.reset_index()).items():  # con coordenadas primero; luego las IPS del REPS
        cen[cod] = lista + cen.get(cod, [])
    ref = s[s["anio"] <= REF_FIN]
    rec = s[s["anio"] > ultimo - 5]
    alto = (rec["casos"] > rec["canal_p75"]) & (rec["casos"] >= 3)
    brotes5 = rec[alto].groupby("cod_mpio")["anio"].nunique()
    hist = rec.groupby(["cod_mpio", "semana"])["casos"].mean()
    incid = rec.groupby(["cod_mpio", "semana"])["incidencia_100k"].mean()
    pob = poblacion().set_index("cod_mpio")
    tnorm = ref.groupby(["cod_mpio", "semana"])["temp_2s"].median()
    pct = {cod: g for cod, g in ref.groupby("cod_mpio")}
    mra = modelo_riesgo(s, ref)
    irca = irca_ultimo()

    paquetes = {}
    for cod, d in div.iterrows():
        g = pct[cod]
        paquetes[cod] = {
            "cod_divipola": cod, "nombre": d["nom_mpio"], "departamento": d["dpto"],
            "version": f"{anio_epi}-W{sem_epi:02d}", "generado_en": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
            "lat": round(float(d["latitud"]), 5), "lon": round(float(d["longitud"]), 5),
            "variables_fijas": {
                "altitud_m": float(g["altitud_m"].iloc[0]),
                "poblacion": int(pob.loc[cod, "poblacion"]) if cod in pob.index else None,
                "pct_urbano": float(pob.loc[cod, "pct_urbano"]) if cod in pob.index else None,
                "anios_con_brote_5": int(brotes5.get(cod, 0)),
                "casos_hist_semana": {str(w): round(float(v), 2) for w, v in hist.loc[cod].items()},
                "incid_hist_semana": {str(w): round(float(v), 2) for w, v in incid.loc[cod].dropna().items()},
                "temp_normal": {str(w): round(float(v), 1) for w, v in tnorm.loc[cod].items()},
            },
            # Insumos del Modelo A (contrato 1) con la forma de ml/export/paquetes_municipios.json de Carol,
            # que es la que lee la app (DatosModeloA en frontend/app/src/logic/tipos.ts).
            "modelo_a": {
                "elevacion": float(g["altitud_m"].iloc[0]),
                "irca_prev": irca.get(cod),
                "oni_ultimo": float(oni["ANOM"]),
                **mra[cod],
                "percentiles_mes": {str(m): {
                    "lluvia_2s": _tabla_pct(gm, "lluvia_2s", PCT_LLUVIA),
                    "lluvia_4s": _tabla_pct(gm, "lluvia_4s", PCT_LLUVIA),
                    "temp_2s": _tabla_pct(gm, "temp_2s", PCT_TEMP),
                    "hum_2s": _tabla_pct(gm, "humedad_2s", PCT_TEMP),
                } for m, gm in g.groupby("mes")},
            },
            "percentiles_clima": {"mes": {str(m): {
                "lluvia_2s": _tabla_pct(gm, "lluvia_2s", PCT_LLUVIA),
                "lluvia_4s": _tabla_pct(gm, "lluvia_4s", PCT_LLUVIA),
                "temp_2s": _tabla_pct(gm, "temp_2s", PCT_TEMP),
                "humedad_2s": _tabla_pct(gm, "humedad_2s", PCT_TEMP),
            } for m, gm in g.groupby("mes")}},
            "oni": {"valor": float(oni["ANOM"]), "trimestre": oni["SEAS"], "anio": int(oni["YR"])},
            "prediccion_vigente": None,  # la llena la API al recalcular con el Modelo A
            "centros": cen.get(cod, []),
            "version_precauciones": None,
        }
    return paquetes


def run() -> None:
    paquetes = construir()
    DIR.mkdir(parents=True, exist_ok=True)
    for cod, p in paquetes.items():
        # allow_nan=False: PostgreSQL no acepta NaN en JSON; si aparece uno, que falle aquí y no en la carga.
        (DIR / f"paquete_{cod}.json").write_text(
            json.dumps(p, ensure_ascii=False, separators=(",", ":"), allow_nan=False), encoding="utf-8")
    tam = sum(f.stat().st_size for f in DIR.glob("*.json"))
    print(f"  ok {DIR}  ({len(paquetes)} paquetes, {tam / 1e6:.1f} MB en total)")
