"""GeoJSON livianos y coordenadas de municipios para el panel y la app (contrato 7 de docs/contratos.md).

Entrada: data/raw/geo/*.geojson y data/raw/divipola.csv (los baja scripts/download_data.py).
Salida (se versiona, es estático de producción):
  frontend/panel/public/geo/{departamentos,municipios,comunas}.geojson
  frontend/panel/public/geo/centros_salud.geojson  (OSM de todo el país, con su municipio)
  frontend/panel/public/geo/agua.geojson           (inundaciones y crecientes de la UNGRD por municipio)
  frontend/app/public/geo/{departamentos,municipios}.geojson
  frontend/app/public/municipios_coords.json
"""

from __future__ import annotations

import json
import math
from pathlib import Path

import pandas as pd

from .comunes import atiende_dengue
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
    feats = list(por_id.values())
    _exposicion(feats)
    return {"type": "FeatureCollection", "features": feats}


def _exposicion(feats: list[dict]) -> None:
    """Agrega a cada comuna `personas`, `viviendas` y `densidad_km2` (Censo 2018), sumando las celdas de 1 km de la
    grilla DANE cuyo centroide cae dentro. Es exposición (cuánta gente vive ahí), no riesgo predicho.

    shortcut: asigna cada celda entera por su centroide; en los bordes reparte mal algunas celdas. Basta para colorear.
    """
    path = RAW / "geo" / "geo_grilla_comunas.geojson"
    if not path.exists():
        return
    from shapely.geometry import Point, shape
    from shapely.strtree import STRtree

    celdas = json.loads(path.read_text(encoding="utf-8"))["features"]
    formas = [shape(f["geometry"]) for f in feats]
    arbol = STRtree(formas)
    suma = [{"personas": 0, "viviendas": 0, "celdas": 0} for _ in feats]
    for c in celdas:
        pt = Point(c["geometry"]["coordinates"])
        for i in arbol.query(pt, predicate="within"):
            if feats[i]["properties"]["cod_mpio"] == c["properties"]["mpio_cod"]:
                s = suma[i]
                s["personas"] += int(c["properties"]["personas"] or 0)
                s["viviendas"] += int(c["properties"]["viviendas"] or 0)
                s["celdas"] += 1
                break
    for f, s, forma in zip(feats, suma, formas):
        # área aproximada en km² (1° ≈ 111 km; corrige la longitud por la latitud)
        lat = forma.centroid.y
        area = forma.area * 111.32 ** 2 * math.cos(math.radians(lat))
        f["properties"].update(personas=s["personas"] or None, viviendas=s["viviendas"] or None,
                               densidad_km2=round(s["personas"] / area) if s["personas"] and area else None)


def _municipio_de(puntos: list[tuple[float, float]], mun: dict) -> list[str | None]:
    """Código del municipio que contiene cada punto (lon, lat); None si cae fuera de Colombia."""
    from shapely import STRtree
    from shapely.geometry import Point, shape

    formas = [shape(f["geometry"]) for f in mun["features"]]
    codigos = [f["properties"]["cod_mpio"] for f in mun["features"]]
    arbol = STRtree(formas)
    salida = []
    for lon, lat in puntos:
        pt = Point(lon, lat)
        salida.append(next((codigos[i] for i in arbol.query(pt) if formas[i].covers(pt)), None))
    return salida


def centros_salud(mun: dict) -> dict:
    """Hospitales y clínicas de OSM como puntos, con el municipio que los contiene (para contarlos en la ficha).
    Sin los que no sirven para consultar por dengue (odontología, salud mental, estética…: `atiende_dengue`) ni las
    clínicas sin nombre, que no se pueden comprobar."""
    path = RAW / "centros_osm_colombia.csv"
    if not path.exists():
        raise FileNotFoundError(f"Falta {path}. Corra: python scripts/download_data.py --only centros_osm_colombia")
    c = pd.read_csv(path)
    c = c[c.apply(lambda x: atiende_dengue(x.nombre, x.get("especialidad"), x.urgencias == "yes"), axis=1)
          & (c.nombre.notna() | (c.amenity == "hospital"))]
    cods = _municipio_de(list(zip(c.lon, c.lat)), mun)
    return {"type": "FeatureCollection", "features": [
        {"type": "Feature",
         "properties": {"nombre": r.nombre if isinstance(r.nombre, str) else None,
                        "tipo": "Clínica" if r.amenity == "clinic" else "Hospital",
                        "urgencias": r.urgencias == "yes", "cod_mpio": cod},
         "geometry": {"type": "Point", "coordinates": [r.lon, r.lat]}}
        for r, cod in zip(c.itertuples(), cods) if cod]}


EVENTOS_AGUA = {"INUNDACION", "CRECIENTE SUBITA", "AVENIDA TORRENCIAL"}


def agua(coords: list[dict], meses: int = 12) -> dict:
    """Inundaciones, crecientes súbitas y avenidas torrenciales de los últimos `meses` con dato (UNGRD), por municipio.

    Agua que queda quieta después de una inundación = criaderos. Se pinta en el centroide del municipio.
    """
    path = RAW / "emergencias_ungrd.csv"
    if not path.exists():
        raise FileNotFoundError(f"Falta {path}. Corra: python scripts/download_data.py --only emergencias_ungrd")
    e = pd.read_csv(path, dtype=str)
    e["evento"] = e.evento.str.upper().str.normalize("NFKD").str.encode("ascii", "ignore").str.decode("ascii").str.strip()
    e["fecha"] = pd.to_datetime(e.fecha, errors="coerce")
    e["cod"] = e.codificaci_n_segun_divipola.str.extract(r"(\d+)")[0].str.zfill(5)
    e["personas"] = pd.to_numeric(e.personas, errors="coerce").fillna(0)
    hasta = e.fecha.max()
    e = e[e.evento.isin(EVENTOS_AGUA) & (e.fecha > hasta - pd.DateOffset(months=meses))]
    por = {c["cod"]: c for c in coords}
    g = e.groupby("cod").agg(eventos=("evento", "size"), personas=("personas", "sum"), ultima=("fecha", "max"))
    return {"type": "FeatureCollection", "desde": (hasta - pd.DateOffset(months=meses)).date().isoformat(),
            "hasta": hasta.date().isoformat(), "features": [
        {"type": "Feature",
         "properties": {"cod_mpio": cod, "eventos": int(r.eventos), "personas": int(r.personas),
                        "ultima": r.ultima.date().isoformat()},
         "geometry": {"type": "Point", "coordinates": [por[cod]["lon"], por[cod]["lat"]]}}
        for cod, r in g.iterrows() if cod in por]}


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
    _escribir(PANEL_PUBLIC / "geo" / "centros_salud.geojson", centros_salud(mun))
    _escribir(PANEL_PUBLIC / "geo" / "agua.geojson", agua(coords))
