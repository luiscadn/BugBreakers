"""Genera los casos de dengue de 2024 por código, para el primer mapa del panel.

Uso (desde la raíz del repo, después de scripts/download_data.py):
    python frontend/panel/scripts/preparar_mapa_demo.py

Escribe frontend/panel/public/demo/casos_2024.json. Los polígonos son los de
frontend/panel/public/geo/, que publica el pipeline (docs/contratos.md, contrato 7).

Es provisional: los valores vendrán de GET /v1/mapa/riesgo (contrato 3.1).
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


def main() -> None:
    mpios = json.loads((PUBLICO / "geo" / "municipios.geojson").read_text(encoding="utf-8"))
    validos = {f["properties"]["cod_mpio"] for f in mpios["features"]}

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

    salida = PUBLICO / "demo" / "casos_2024.json"
    salida.parent.mkdir(parents=True, exist_ok=True)
    salida.write_text(
        json.dumps(
            {
                "anio": int(ANIO),
                "fuente": "SIVIGILA (INS), datos.gov.co wns8-p38i, eventos 210 y 220",
                "fecha_dato": "2024-12-28",
                "municipios": dict(sorted(por_mpio.items())),
                "departamentos": dict(sorted(por_depto.items())),
            },
            ensure_ascii=False,
            separators=(",", ":"),
        ),
        encoding="utf-8",
    )
    print(f"{salida.relative_to(RAIZ)}: {sum(por_mpio.values()):,} casos en {len(por_mpio)} municipios")
    print(f"Sin cruce con el mapa: {sum(sin_cruce.values()):,} casos en {len(sin_cruce)} codigos")


if __name__ == "__main__":
    main()
