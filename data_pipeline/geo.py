"""GeoJSON livianos y coordenadas de municipios para el panel y la app (contrato 7 de docs/contratos.md).

Entrada: data/raw/geo/*.geojson y data/raw/divipola.csv (los baja scripts/download_data.py).
Salida (se versiona, es estático de producción):
  frontend/panel/public/geo/{departamentos,municipios,comunas}.geojson
  frontend/app/public/geo/{departamentos,municipios}.geojson
  frontend/app/public/municipios_coords.json
"""

from __future__ import annotations

import json
from pathlib import Path

import pandas as pd

from .paths import APP_PUBLIC, PANEL_PUBLIC, RAW


def _cargar(nombre: str) -> dict:
    path = RAW / "geo" / f"{nombre}.geojson"
    if not path.exists():
        raise FileNotFoundError(f"Falta {path}. Corra: python scripts/download_data.py --only {nombre}")
    return json.loads(path.read_text(encoding="utf-8"))


def _redondear(coords, nd: int = 5):
    if isinstance(coords[0], (int, float)):
        return [round(c, nd) for c in coords]
    return [_redondear(c, nd) for c in coords]


def _reducir(fc: dict, props) -> dict:
    """Deja solo las propiedades del contrato; `props(p)` recibe las originales y devuelve las nuevas."""
    return {"type": "FeatureCollection", "features": [
        {"type": "Feature",
         "properties": props(f["properties"]),
         "geometry": {"type": f["geometry"]["type"], "coordinates": _redondear(f["geometry"]["coordinates"])}}
        for f in fc["features"] if f.get("geometry")
    ]}


def departamentos() -> dict:
    return _reducir(_cargar("geo_departamentos"),
                    lambda p: {"cod_dpto": p["DPTO_CCDGO"], "nombre": p["DPTO_CNMBRE"]})


def municipios() -> dict:
    return _reducir(_cargar("geo_municipios"),
                    lambda p: {"cod_mpio": p["MPIO_CDPMP"], "cod_dpto": p["DPTO_CCDGO"], "nombre": p["MPIO_CNMBRE"]})


def comunas() -> dict:
    fc = _reducir(_cargar("geo_comunas"),
                  lambda p: {"id": f'{p["COD_MPIO"]}-{p["COD_LOC_COM"]}', "cod_mpio": p["COD_MPIO"],
                             "nombre": p["NOM_LOC_COM"], "tipo": p["Tipo_Localidad_Comuna"]})
    # El DANE trae algunas comunas partidas en varios polígonos (p. ej. 05001-13 San Javier): se unen en uno.
    por_id: dict[str, dict] = {}
    for f in fc["features"]:
        g = f["geometry"]
        polys = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
        if f["properties"]["id"] in por_id:
            por_id[f["properties"]["id"]]["geometry"]["coordinates"].extend(polys)
        else:
            por_id[f["properties"]["id"]] = {**f, "geometry": {"type": "MultiPolygon", "coordinates": polys}}
    return {"type": "FeatureCollection", "features": list(por_id.values())}


def municipios_coords() -> list[dict]:
    d = pd.read_csv(RAW / "divipola.csv", dtype={"cod_mpio": str, "cod_dpto": str})
    d["cod_mpio"] = d["cod_mpio"].str.zfill(5)
    return [{"cod": r.cod_mpio, "nombre": r.nom_mpio, "depto": r.dpto,
             "lat": round(float(r.latitud), 5), "lon": round(float(r.longitud), 5)}
            for r in d.dropna(subset=["latitud", "longitud"]).itertuples()]


def _escribir(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"  ok {path.relative_to(PANEL_PUBLIC.parents[2])}  ({path.stat().st_size / 1e6:.1f} MB)")


def run() -> None:
    dep, mun, com = departamentos(), municipios(), comunas()
    assert len(dep["features"]) == 33, "se esperaban 33 departamentos"
    assert len(mun["features"]) == 1122, "se esperaban 1.122 municipios"
    assert all(len(f["properties"]["cod_mpio"]) == 5 for f in mun["features"])
    coords = municipios_coords()
    assert len(coords) == 1122, "DIVIPOLA sin las 1.122 coordenadas"

    for base in (PANEL_PUBLIC, APP_PUBLIC):
        _escribir(base / "geo" / "departamentos.geojson", dep)
        _escribir(base / "geo" / "municipios.geojson", mun)
    _escribir(PANEL_PUBLIC / "geo" / "comunas.geojson", com)
    _escribir(APP_PUBLIC / "municipios_coords.json", coords)
