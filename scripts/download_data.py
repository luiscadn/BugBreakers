"""Descarga los datos crudos del proyecto a data/raw/ desde APIs públicas.

Uso:
    python scripts/download_data.py                 # todo lo que falte
    python scripts/download_data.py --only sivigila_2022_2024,divipola
    python scripts/download_data.py --force         # vuelve a descargar aunque exista
    python scripts/download_data.py --list          # lista las fuentes
    python scripts/download_data.py --max-municipios 20   # clima solo para 20 municipios (prueba rápida)

Las fuentes, columnas y problemas conocidos están documentados en AGENTS.md.
Token opcional: SOCRATA_APP_TOKEN en el entorno o en .env (evita límites de datos.gov.co).
"""

from __future__ import annotations

import argparse
import io
import json
import os
import shutil
import sys
import time
import zipfile
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

import pandas as pd
import requests

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
SOCRATA = "https://www.datos.gov.co/resource"

# Eventos SIVIGILA: dengue, dengue grave, mortalidad por dengue, chikungunya, zika
EVENTOS = "('210','220','580','217','895')"


def _load_dotenv() -> None:
    env = ROOT / ".env"
    if env.exists():
        for line in env.read_text(encoding="utf-8").splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip().strip('"'))


def _get(url: str, *, params=None, headers=None, timeout=180, retries=4) -> requests.Response:
    for attempt in range(retries):
        try:
            r = requests.get(url, params=params, headers=headers, timeout=timeout)
            if r.status_code < 500 and r.status_code != 429:
                r.raise_for_status()
                return r
        except requests.ConnectionError:
            pass
        except requests.Timeout:
            pass
        time.sleep(2 ** attempt * 3)
    r = requests.get(url, params=params, headers=headers, timeout=timeout)
    r.raise_for_status()
    return r


def socrata(dataset_id: str, page: int = 50_000, **soql) -> pd.DataFrame:
    """Descarga un dataset de datos.gov.co paginando. soql: where, select, order (sin '$')."""
    headers = {"X-App-Token": os.environ["SOCRATA_APP_TOKEN"]} if os.getenv("SOCRATA_APP_TOKEN") else {}
    soql.setdefault("order", ":id")  # orden estable para que la paginación no repita filas
    rows, offset = [], 0
    while True:
        params = {f"${k}": v for k, v in soql.items()} | {"$limit": page, "$offset": offset}
        batch = _get(f"{SOCRATA}/{dataset_id}.json", params=params, headers=headers).json()
        rows += batch
        print(f"    {dataset_id}: {len(rows):,} filas", end="\r")
        if len(batch) < page:
            print()
            return pd.DataFrame(rows)
        offset += page


# ---------------------------------------------------------------- fuentes

def sivigila_hist(out: Path) -> pd.DataFrame:
    """SIVIGILA INS, conteo semanal por municipio: 2017, 2018, 2019, 2021 (2020 no está publicado)."""
    parts = []
    for ds in ("84d4-vfax", "xd2n-cu8j", "qvnt-2igj", "fhc4-jjti"):
        df = socrata(ds, where=f"cod_eve in {EVENTOS}")
        df["dataset_id"] = ds
        parts.append(df)
    # Columnas distintas por año; se dejan crudas y se normalizan en el pipeline.
    return pd.concat(parts, ignore_index=True)


def sivigila_2022_2024(out: Path) -> pd.DataFrame:
    return socrata("wns8-p38i", where=f"cod_eve in {EVENTOS}")


def casos_bucaramanga(out: Path) -> pd.DataFrame:
    return socrata("qzc7-jbg3")


def casos_tulua(out: Path) -> pd.DataFrame:
    return socrata("dq2k-gub9")


def casos_casanare(out: Path) -> pd.DataFrame:
    return socrata("3kuf-t86h")


def divipola(out: Path) -> pd.DataFrame:
    df = socrata("gdxc-w37w")
    for c in ("latitud", "longitud"):  # vienen con coma decimal
        df[c] = pd.to_numeric(df[c].str.replace(",", ".", regex=False), errors="coerce")
    return df


def irca(out: Path) -> pd.DataFrame:
    return socrata("nxt2-39c3")


def reps(out: Path) -> pd.DataFrame:
    # Sin cédula, correos ni teléfonos: muchos prestadores son personas naturales.
    cols = ("codigoprestador,nombreprestador,codigohabilitacionsede,nombresede,naturalezajuridica,ese,"
            "municipiosede,municipiosededesc,departamentodededesc,direcci_nsede,claseprestador,fecha_corte_reps")
    return socrata("c36g-9fc2", select=cols)


def emergencias_ungrd(out: Path) -> pd.DataFrame:
    cols = "fecha,departamento,municipio,evento,codificaci_n_segun_divipola,personas,familias"
    a = socrata("rgre-6ak4", select=cols)  # 2023-2024
    b = socrata("2343-nuqp", select=cols)  # 2025
    return pd.concat([a, b], ignore_index=True)


def opendengue(out: Path) -> pd.DataFrame:
    url = "https://raw.githubusercontent.com/OpenDengue/master-repo/main/data/releases/V1.3/Spatial_extract_V1_3.zip"
    z = zipfile.ZipFile(io.BytesIO(_get(url, timeout=600).content))
    df = pd.read_csv(z.open("Spatial_extract_V1_3.csv"), low_memory=False)
    return df[df["adm_0_name"] == "COLOMBIA"].reset_index(drop=True)


def oni(out: Path) -> pd.DataFrame:
    txt = _get("https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt").text
    return pd.read_csv(io.StringIO(txt), sep=r"\s+")


def altitud(out: Path) -> pd.DataFrame:
    """Altitud (m) del centroide de cada municipio con Open-Meteo Elevation (Copernicus DEM 90 m), 100 por petición."""
    div_path = RAW / "divipola.csv"
    if not div_path.exists():
        save("divipola", divipola(div_path), div_path)
    muns = pd.read_csv(div_path, dtype={"cod_mpio": str}).dropna(subset=["latitud", "longitud"])
    alts = []
    for i in range(0, len(muns), 100):
        g = muns.iloc[i:i + 100]
        params = {"latitude": ",".join(g.latitud.round(4).astype(str)),
                  "longitude": ",".join(g.longitud.round(4).astype(str))}
        alts += _get("https://api.open-meteo.com/v1/elevation", params=params).json()["elevation"]
    return pd.DataFrame({"cod_mpio": muns.cod_mpio.values, "altitud_m": alts})


# Municipios de la demo con centros de salud georreferenciados (Cali, Tuluá, Bucaramanga) y radio de búsqueda en m.
CENTROS_DEMO = {"76001": 15000, "76834": 10000, "68001": 10000}
OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]


def centros_osm(out: Path) -> pd.DataFrame:
    """Hospitales y clínicas con coordenadas de OpenStreetMap (ODbL) alrededor de los municipios de la demo.

    El REPS no trae coordenadas; esto da "centros cercanos" real para la demo.
    shortcut: solo los municipios de CENTROS_DEMO; para todo el país habría que geocodificar el REPS.
    """
    div_path = RAW / "divipola.csv"
    if not div_path.exists():
        save("divipola", divipola(div_path), div_path)
    div = pd.read_csv(div_path, dtype={"cod_mpio": str}).set_index("cod_mpio")
    filas = []
    for cod, radio in CENTROS_DEMO.items():
        la, lo = div.loc[cod, "latitud"], div.loc[cod, "longitud"]
        q = f'[out:json][timeout:90];nwr["amenity"~"^(hospital|clinic)$"](around:{radio},{la},{lo});out center tags;'
        for url in OVERPASS:
            try:
                elementos = _get(url, params={"data": q}, headers={"User-Agent": "bugbreakers-hackathon/0.1"}).json()["elements"]
                break
            except (requests.RequestException, ValueError):
                continue
        else:
            raise RuntimeError(f"Overpass no respondió para {cod}")
        for e in elementos:
            tg = e.get("tags", {})
            if "name" not in tg:
                continue
            c = e if "lat" in e else e["center"]
            calle = " ".join(x for x in (tg.get("addr:street"), tg.get("addr:housenumber")) if x)
            filas.append({"cod_mpio": cod, "osm_id": f'{e["type"]}/{e["id"]}', "nombre": tg["name"],
                          "amenity": tg["amenity"], "lat": round(c["lat"], 6), "lon": round(c["lon"], 6),
                          "urgencias": tg.get("emergency"), "especialidad": tg.get("healthcare:speciality"),
                          "direccion": calle or None,
                          "telefono": tg.get("phone") or tg.get("contact:phone")})
        time.sleep(2)  # cortesía con el servidor público
    return pd.DataFrame(filas).drop_duplicates("osm_id")


def centros_osm_colombia(out: Path) -> pd.DataFrame:
    """Hospitales y clínicas de OpenStreetMap (ODbL) en todo Colombia, para la capa de puntos del mapa nacional.

    Una sola consulta por el área del país (unos 3.300 elementos el 4-dic-2026). Overpass responde vacío sin User-Agent.
    No guarda teléfonos ni direcciones: el mapa solo muestra nombre y tipo.
    """
    q = ('[out:json][timeout:240];area["ISO3166-1"="CO"]["admin_level"="2"]->.co;'
         'nwr["amenity"~"^(hospital|clinic)$"](area.co);out center tags;')
    for url in OVERPASS:
        try:
            elementos = _get(url, params={"data": q}, timeout=300,
                             headers={"User-Agent": "bugbreakers-hackathon/0.1"}).json()["elements"]
            break
        except (requests.RequestException, ValueError):
            continue
    else:
        raise RuntimeError("Overpass no respondió para Colombia")
    filas = []
    for e in elementos:
        tg, c = e.get("tags", {}), e if "lat" in e else e.get("center")
        if c:
            filas.append({"osm_id": f'{e["type"]}/{e["id"]}', "nombre": tg.get("name"), "amenity": tg["amenity"],
                          "lat": round(c["lat"], 5), "lon": round(c["lon"], 5), "urgencias": tg.get("emergency"),
                          "especialidad": tg.get("healthcare:speciality")})
    return pd.DataFrame(filas).drop_duplicates("osm_id")


def clima_nasa_power(out: Path, max_municipios: int | None = None, desde: str = "20070101",
                     force: bool = False) -> pd.DataFrame:
    """Lluvia, temperatura y humedad diarias por centroide de municipio (NASA POWER, MERRA-2 0.5°).

    Reutiliza los municipios que ya están en el CSV combinado y solo baja los que faltan.
    Mientras descarga, cachea un CSV por municipio en data/raw/clima_nasa_power/ para poder
    reanudar; main() borra esa caché cuando todo salió bien (evita duplicar ~255 MB).
    shortcut: resolución 0.5° (~55 km) sesga la temperatura en zonas de montaña; usar Open-Meteo para validar.
    """
    div_path = RAW / "divipola.csv"
    if not div_path.exists():
        save("divipola", divipola(div_path), div_path)
    muns = pd.read_csv(div_path, dtype={"cod_mpio": str}).dropna(subset=["latitud", "longitud"])
    if max_municipios:
        muns = muns.head(max_municipios)
    previo = pd.DataFrame()
    if out.exists() and not force:
        previo = pd.read_csv(out, dtype={"cod_mpio": str})
        muns = muns[~muns["cod_mpio"].isin(set(previo["cod_mpio"]))]
    cache = RAW / "clima_nasa_power"
    cache.mkdir(parents=True, exist_ok=True)
    hasta = (pd.Timestamp.today() - pd.Timedelta(days=7)).strftime("%Y%m%d")

    def one(row) -> Path:
        f = cache / f"{row.cod_mpio}.csv"
        if f.exists():
            return f
        params = {"parameters": "PRECTOTCORR,T2M,RH2M", "community": "AG", "format": "CSV",
                  "latitude": round(row.latitud, 4), "longitude": round(row.longitud, 4),
                  "start": desde, "end": hasta, "time-standard": "LST"}
        txt = _get("https://power.larc.nasa.gov/api/temporal/daily/point", params=params).text
        body = txt.split("-END HEADER-", 1)[-1].strip()
        d = pd.read_csv(io.StringIO(body)).replace(-999, pd.NA)
        d.insert(0, "cod_mpio", row.cod_mpio)
        d.to_csv(f, index=False)
        return f

    files, fails = [], []
    with ThreadPoolExecutor(max_workers=4) as pool:
        futs = {pool.submit(one, r): r.cod_mpio for r in muns.itertuples()}
        for i, fut in enumerate(as_completed(futs), 1):
            try:
                files.append(fut.result())
            except Exception as e:  # un municipio caído no detiene el resto; se reintenta en la próxima corrida
                fails.append((futs[fut], str(e)[:80]))
            print(f"    clima: {i}/{len(futs)} municipios", end="\r")
    print()
    if fails:
        print(f"    ! {len(fails)} municipios fallaron (vuelva a correr para reintentar): {fails[:3]}")
    df = pd.concat([previo, *(pd.read_csv(f, dtype={"cod_mpio": str}) for f in files)], ignore_index=True)
    df.attrs["fails"] = len(fails)
    return df


DANE_GIS = "https://portalgis.dane.gov.co/mparcgis/rest/services"


def _arcgis_geojson(layer: str) -> dict:
    """Capa ArcGIS del DANE como GeoJSON WGS84, simplificada (~200 m).

    shortcut: una sola petición (el servidor no pagina; tope 2000 registros). Sirve para
    departamentos, municipios y comunas; manzanas o grilla requieren filtrar por municipio.
    """
    params = {"where": "1=1", "outFields": "*", "outSR": 4326, "f": "geojson",
              "maxAllowableOffset": 0.002, "geometryPrecision": 5}
    data = _get(f"{DANE_GIS}/{layer}/query", params=params).json()
    assert "features" in data, f"respuesta inesperada del DANE: {str(data)[:200]}"
    assert not data.get("properties", {}).get("exceededTransferLimit"), "capa truncada a 2000 registros"
    return data


def geo_departamentos(out: Path) -> dict:
    return _arcgis_geojson("Divipola/Serv_DIVIPOLA_MGN_2025/FeatureServer/319")


def geo_municipios(out: Path) -> dict:
    return _arcgis_geojson("Divipola/Serv_DIVIPOLA_MGN_2025/FeatureServer/317")


def geo_comunas(out: Path) -> dict:
    return _arcgis_geojson("Comuna_Localidad/Serv_Comuna_Localidad_2018/FeatureServer/0")


GRILLA = f"{DANE_GIS}/Grilla_DANE/Serv_Grilla_DANE/FeatureServer/1"


def poblacion_grilla(out: Path) -> pd.DataFrame:
    """Personas y viviendas (Censo 2018) por municipio y grado de urbanización, sumadas en el servidor del DANE
    desde la grilla de 1 km (G3). degurba_l1 (verificado con Cali y Bogotá): 3 = ciudad, 2 = intermedio, 1 = rural.

    Reemplaza al Excel manual de proyecciones: es el conteo del censo, no la proyección de cada año.
    """
    stats = json.dumps([{"statisticType": "sum", "onStatisticField": c, "outStatisticFieldName": c}
                        for c in ("personas", "viviendas")])
    filas = []
    for where in ("dpto_cod < '50'", "dpto_cod >= '50'"):  # dos mitades: el servidor devuelve máximo 2.000 filas
        j = _get(f"{GRILLA}/query", params={"where": where, "groupByFieldsForStatistics": "mpio_cod,degurba_l1",
                                            "outStatistics": stats, "f": "json"}).json()
        assert "features" in j and not j.get("exceededTransferLimit"), str(j)[:200]
        filas += [f["attributes"] for f in j["features"]]
    return pd.DataFrame(filas).rename(columns={"mpio_cod": "cod_mpio"})


def grilla_comunas(out: Path) -> dict:
    """Celdas de 1 km con población (G3) de los municipios que tienen comunas (G2), para la exposición por comuna."""
    comunas = json.loads(_path("geo_comunas").read_text(encoding="utf-8")) if _path("geo_comunas").exists()         else geo_comunas(_path("geo_comunas"))
    cods = sorted({f["properties"]["COD_MPIO"] for f in comunas["features"]})
    feats = []
    for cod in cods:
        j = _get(f"{GRILLA}/query", params={"where": f"mpio_cod = '{cod}' AND personas > 0",
                                            "outFields": "n6_cod,mpio_cod,personas,viviendas,degurba_l1",
                                            "returnGeometry": "false", "returnCentroid": "true", "outSR": 4326,
                                            "f": "json"}).json()
        assert "features" in j and not j.get("exceededTransferLimit"), (cod, str(j)[:200])
        for f in j["features"]:
            c = f.get("centroid") or {}
            if "x" in c:
                feats.append({"type": "Feature", "properties": f["attributes"],
                              "geometry": {"type": "Point", "coordinates": [round(c["x"], 5), round(c["y"], 5)]}})
    return {"type": "FeatureCollection", "features": feats}


# nombre -> (función, columnas/propiedades que deben existir). Las geo_* se guardan como .geojson

SOURCES = {
    "divipola": (divipola, {"cod_mpio", "latitud", "longitud"}),
    "sivigila_2022_2024": (sivigila_2022_2024, {"cod_eve", "ano", "semana", "cod_mun_o", "conteo"}),
    "sivigila_2017_2021": (sivigila_hist, {"cod_eve", "ano", "semana", "dataset_id"}),
    "opendengue_colombia": (opendengue, {"adm_1_name", "adm_2_name", "calendar_start_date", "dengue_total"}),
    "casos_bucaramanga": (casos_bucaramanga, {"clasfinal", "fiebre", "semana"}),
    "casos_tulua": (casos_tulua, {"clasfinal", "fiebre", "fec_not"}),
    "casos_casanare": (casos_casanare, {"clasfinal", "fiebre"}),
    "irca": (irca, {"municipiocodigo", "a_o", "irca"}),
    "reps_sedes": (reps, {"codigohabilitacionsede", "municipiosede"}),
    "emergencias_ungrd": (emergencias_ungrd, {"fecha", "evento", "codificaci_n_segun_divipola"}),
    "oni": (oni, {"SEAS", "YR", "ANOM"}),
    "altitud": (altitud, {"cod_mpio", "altitud_m"}),
    "centros_osm": (centros_osm, {"cod_mpio", "osm_id", "nombre", "lat", "lon"}),
    "centros_osm_colombia": (centros_osm_colombia, {"osm_id", "amenity", "lat", "lon"}),
    "clima_nasa_power": (clima_nasa_power, {"cod_mpio", "YEAR", "DOY", "PRECTOTCORR", "T2M", "RH2M"}),
    "geo_departamentos": (geo_departamentos, {"DPTO_CCDGO", "DPTO_CNMBRE"}),
    "geo_municipios": (geo_municipios, {"MPIO_CDPMP", "MPIO_CNMBRE", "DPTO_CCDGO"}),
    "geo_comunas": (geo_comunas, {"COD_MPIO", "COD_LOC_COM", "NOM_LOC_COM"}),
    "poblacion_grilla": (poblacion_grilla, {"cod_mpio", "degurba_l1", "personas", "viviendas"}),
    "geo_grilla_comunas": (grilla_comunas, {"mpio_cod", "personas"}),
}


def _path(name: str) -> Path:
    return RAW / "geo" / f"{name}.geojson" if name.startswith("geo_") else RAW / f"{name}.csv"


def save(name: str, data, path: Path) -> None:
    if isinstance(data, dict):  # GeoJSON
        n, cols = len(data["features"]), set(data["features"][0]["properties"]) if data["features"] else set()
    else:
        n, cols = len(data), set(data.columns)
    missing = SOURCES[name][1] - cols
    assert not missing, f"{name}: faltan columnas {missing}; la fuente cambió, revisar AGENTS.md"
    assert n > 0, f"{name}: 0 filas"
    path.parent.mkdir(parents=True, exist_ok=True)
    if isinstance(data, dict):
        path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    else:
        data.to_csv(path, index=False)
    print(f"  ok {path.relative_to(ROOT)}  ({n:,} filas)")


def main() -> int:
    _load_dotenv()
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--only", help="fuentes separadas por coma")
    ap.add_argument("--force", action="store_true", help="volver a descargar aunque exista")
    ap.add_argument("--list", action="store_true", help="listar fuentes")
    ap.add_argument("--max-municipios", type=int, help="limitar el clima a N municipios")
    args = ap.parse_args()

    if args.list:
        print("\n".join(SOURCES))
        return 0
    names = args.only.split(",") if args.only else list(SOURCES)
    unknown = set(names) - set(SOURCES)
    if unknown:
        print(f"Fuentes desconocidas: {unknown}. Use --list.")
        return 2

    errors = []
    for name in names:
        path = _path(name)
        # El clima siempre corre: su caché por municipio hace que solo baje lo que falte.
        if path.exists() and not args.force and name != "clima_nasa_power":
            print(f"  -- {name}: ya existe, se omite (--force para repetir)")
            continue
        print(f"> {name}")
        try:
            fn = SOURCES[name][0]
            if name == "clima_nasa_power":
                df = fn(path, args.max_municipios, force=args.force)
            else:
                df = fn(path)
            save(name, df, path)
            if name == "clima_nasa_power" and not df.attrs.get("fails"):
                shutil.rmtree(RAW / "clima_nasa_power", ignore_errors=True)  # ya está todo en el CSV combinado
        except Exception as e:  # una fuente caída no debe impedir descargar las demás
            errors.append(name)
            print(f"  ! {name} falló: {e}")

    if errors:
        print(f"\nFallaron: {', '.join(errors)}. Vuelva a correr con --only {','.join(errors)}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
