"""Prepara los archivos del primer mapa del panel a partir de data/raw/.

Uso (desde la raíz del repo, después de scripts/download_data.py):
    python frontend/panel/scripts/preparar_mapa_demo.py

Escribe en frontend/panel/public/:
    geo/departamentos.geojson, geo/municipios.geojson  -> solo código y nombre
    demo/casos_2024.json                               -> casos de dengue por código

Es provisional: los GeoJSON definitivos los publica el pipeline (contrato 7) y los
valores vendrán de GET /v1/mapa/riesgo (contrato 3).
"""
import csv
import json
from collections import Counter
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[3]
RAW = RAIZ / "data" / "raw"
PUBLICO = Path(__file__).resolve().parents[1] / "public"
ANIO = "2024"
EVENTOS = {"210", "220"}  # dengue y dengue grave; 580 (muertes) ya está contado en ellos


def escribir(ruta: Path, objeto) -> None:
    ruta.parent.mkdir(parents=True, exist_ok=True)
    ruta.write_text(json.dumps(objeto, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{ruta.relative_to(RAIZ)}  {ruta.stat().st_size / 1024:.0f} KB")


def geojson(origen: str, propiedades) -> dict:
    datos = json.loads((RAW / "geo" / origen).read_text(encoding="utf-8"))
    for f in datos["features"]:
        f["properties"] = propiedades(f["properties"])
    return {"type": "FeatureCollection", "features": datos["features"]}


def main() -> None:
    deptos = geojson(
        "geo_departamentos.geojson",
        lambda p: {"cod": p["DPTO_CCDGO"], "nombre": p["DPTO_CNMBRE"].title()},
    )
    mpios = geojson(
        "geo_municipios.geojson",
        lambda p: {
            "cod": p["MPIO_CDPMP"],
            "nombre": p["MPIO_CNMBRE"].title(),
            "cod_depto": p["DPTO_CCDGO"],
            "departamento": p["DPTO_CNMBRE"].title(),
        },
    )
    escribir(PUBLICO / "geo" / "departamentos.geojson", deptos)
    escribir(PUBLICO / "geo" / "municipios.geojson", mpios)

    validos = {f["properties"]["cod"] for f in mpios["features"]}
    por_mpio: Counter = Counter()
    sin_cruce: Counter = Counter()
    with open(RAW / "sivigila_2022_2024.csv", encoding="utf-8", newline="") as archivo:
        for fila in csv.DictReader(archivo):
            if fila["ano"] != ANIO or fila["cod_eve"] not in EVENTOS:
                continue
            cod = fila["cod_mun_o"].strip().zfill(5)  # la fuente pierde el cero inicial
            casos = int(float(fila["conteo"]))
            if cod in validos:
                por_mpio[cod] += casos
            else:  # exterior (01xxx) y códigos que cambiaron en la DIVIPOLA
                sin_cruce[cod] += casos

    por_depto: Counter = Counter()
    for cod, casos in por_mpio.items():
        por_depto[cod[:2]] += casos

    escribir(
        PUBLICO / "demo" / "casos_2024.json",
        {
            "anio": int(ANIO),
            "fuente": "SIVIGILA (INS), datos.gov.co wns8-p38i, eventos 210 y 220",
            "fecha_dato": "2024-12-28",
            "municipios": dict(sorted(por_mpio.items())),
            "departamentos": dict(sorted(por_depto.items())),
        },
    )
    print(f"Casos {ANIO}: {sum(por_mpio.values()):,} en {len(por_mpio)} municipios")
    print(f"Sin cruce con el mapa: {sum(sin_cruce.values()):,} casos en {len(sin_cruce)} códigos {sorted(sin_cruce)[:8]}")


if __name__ == "__main__":
    main()
