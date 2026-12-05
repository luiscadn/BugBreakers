"""Genera los datos provisionales del mapa del panel.

Uso (desde la raíz del repo, después de scripts/download_data.py):
    python frontend/panel/scripts/preparar_mapa_demo.py

Escribe en frontend/panel/public/demo/:
    casos_2024.json         casos reales de dengue por código (SIVIGILA)
    senales_simuladas.json  reportes y cuestionarios FICTICIOS por comuna, para que el panel no esté vacío

Los polígonos son los de frontend/panel/public/geo/, que publica el pipeline
(docs/contratos.md, contrato 7). Los valores definitivos vendrán de GET /v1/mapa/riesgo (contrato 3.1).
"""
import csv
import json
import random
from collections import Counter
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[3]
RAW = RAIZ / "data" / "raw"
PUBLICO = Path(__file__).resolve().parents[1] / "public"
ANIO = "2024"
EVENTOS = {"210", "220"}  # dengue y dengue grave; 580 (muertes) ya está contado en ellos
SEMILLA = 2026


def escribir(nombre: str, objeto) -> None:
    salida = PUBLICO / "demo" / nombre
    salida.parent.mkdir(parents=True, exist_ok=True)
    salida.write_text(json.dumps(objeto, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{salida.relative_to(RAIZ)}  {salida.stat().st_size / 1024:.0f} KB")


def por_departamento(por_mpio: Counter) -> dict:
    total: Counter = Counter()
    for cod, casos in por_mpio.items():
        total[cod[:2]] += casos
    return dict(sorted(total.items()))


def casos() -> None:
    mpios = json.loads((PUBLICO / "geo" / "municipios.geojson").read_text(encoding="utf-8"))
    validos = {f["properties"]["cod_mpio"] for f in mpios["features"]}

    filas = []
    with open(RAW / "sivigila_2022_2024.csv", encoding="utf-8", newline="") as archivo:
        for fila in csv.DictReader(archivo):
            if fila["ano"] == ANIO and fila["cod_eve"] in EVENTOS:
                cod = fila["cod_mun_o"].strip().zfill(5)  # la fuente pierde el cero inicial
                filas.append((cod, int(float(fila["semana"])), int(float(fila["conteo"]))))

    ultimas = sorted({semana for _, semana, _ in filas})[-4:]
    anual: Counter = Counter()
    recientes: Counter = Counter()
    sin_cruce: Counter = Counter()
    for cod, semana, conteo in filas:
        if cod not in validos:  # exterior (01xxx) y códigos que cambiaron en la DIVIPOLA
            sin_cruce[cod] += conteo
            continue
        anual[cod] += conteo
        if semana in ultimas:
            recientes[cod] += conteo

    escribir(
        "casos_2024.json",
        {
            "anio": int(ANIO),
            "fuente": "SIVIGILA (INS), datos.gov.co wns8-p38i, eventos 210 y 220",
            # shortcut: fecha escrita a mano (fin de la semana 52 de 2024); tomarla de la API cuando exista.
            "fecha_dato": "2024-12-28",
            "semanas_4s": f"semanas {ultimas[0]} a {ultimas[-1]} de {ANIO}",
            "municipios": dict(sorted(anual.items())),
            "departamentos": por_departamento(anual),
            "casos_4s": {"municipios": dict(sorted(recientes.items())), "departamentos": por_departamento(recientes)},
        },
    )
    print(f"  Casos {ANIO}: {sum(anual.values()):,} en {len(anual)} municipios")
    print(f"  Sin cruce con el mapa: {sum(sin_cruce.values()):,} casos en {len(sin_cruce)} codigos")


def senales_simuladas() -> None:
    comunas = json.loads((PUBLICO / "geo" / "comunas.geojson").read_text(encoding="utf-8"))
    azar = random.Random(SEMILLA)  # semilla fija: el archivo sale igual en cada corrida
    por_comuna = {}
    por_mpio: dict = {}
    for f in sorted(comunas["features"], key=lambda f: f["properties"]["id"]):
        p = f["properties"]
        tests = azar.choice([0, 1, 2, 3, 6, 9, 14, 20, 28])
        senal = {
            "reportes_7d": azar.choice([0, 0, 1, 2, 4, 7, 11]),
            "tests_7d": tests,
            "tests_recomendacion_7d": round(tests * azar.uniform(0.1, 0.5)),
        }
        por_comuna[p["id"]] = senal
        suma = por_mpio.setdefault(p["cod_mpio"], {k: 0 for k in senal})
        for k, v in senal.items():
            suma[k] += v

    escribir(
        "senales_simuladas.json",
        {
            "simulado": True,
            "nota": "Datos ficticios generados con semilla fija. No son reportes ni cuestionarios reales.",
            "comunas": por_comuna,
            "municipios": dict(sorted(por_mpio.items())),
        },
    )
    print(f"  Senales simuladas: {len(por_comuna)} comunas de {len(por_mpio)} ciudades")


if __name__ == "__main__":
    casos()
    senales_simuladas()
