"""Carga el backtest del Modelo A (ml/export/backtest_2023_2024.csv) en `prediccion_riesgo`.

    python -m app.features.panel.backtest                  # carga el del conectado v4.1 (si está) o el del base
    python -m app.features.panel.backtest --modelo base    # carga el del modelo base
    python -m app.features.panel.backtest --borrar         # lo quita

Con esto la serie del municipio muestra lo que el modelo predijo en 2023–2024 junto a los casos reales.
Son predicciones del modelo real sobre el periodo de prueba, no datos simulados. Se guardan con
`version_modelo = "<versión>-backtest"` para distinguirlas de las predicciones semanales y poder reemplazarlas
sin tocar las demás.
"""

from __future__ import annotations

import argparse
import csv
import datetime as dt
import json
from pathlib import Path

from sqlalchemy import delete, insert, select

from ... import models as m
from ...config import get_settings
from ...db import SessionLocal, crear_tablas

SUFIJO = "-backtest"
ARCHIVO = "backtest_2023_2024.csv"
# Cada modelo con su archivo de predicciones 2023-2024 y su JSON (de ahí sale la versión). Solo se carga uno a la vez.
ARCHIVOS = {"conectado": ("backtest_conectado_2023_2024.csv", "modelo_riesgo_conectado.json"),
            "base": (ARCHIVO, "modelo_riesgo.json")}


def borrar(db) -> None:
    db.execute(delete(m.PrediccionRiesgo).where(m.PrediccionRiesgo.version_modelo.like(f"%{SUFIJO}")))


def cargar_backtest(carpeta: Path | None = None, modelo: str = "conectado") -> dict:
    carpeta = carpeta or get_settings().modelos_dir
    if modelo == "conectado" and not (carpeta / ARCHIVOS["conectado"][0]).exists():
        modelo = "base"
    archivo, json_modelo = ARCHIVOS[modelo]
    ruta = carpeta / archivo
    if not ruta.exists():
        raise SystemExit(f"No está {ruta}. Lo exporta el notebook del Modelo A (ml/).")
    meta = carpeta / json_modelo
    version = json.loads(meta.read_text(encoding="utf-8")).get("version", "?") if meta.exists() else "?"
    ahora = dt.datetime.now(dt.timezone.utc)

    crear_tablas()
    with SessionLocal() as db:
        validos = set(db.scalars(select(m.Municipio.cod_divipola)))
        filas, sin_municipio = [], set()
        with open(ruta, encoding="utf-8", newline="") as archivo:
            for f in csv.DictReader(archivo):
                cod = f["cod_divipola"].strip().zfill(5)
                if cod not in validos:
                    sin_municipio.add(cod)
                    continue
                filas.append({"cod_divipola": cod, "anio": int(f["anio"]), "semana_epi": int(f["semana_epi"]),
                              "probabilidad": float(f["probabilidad"]), "nivel": f["nivel"], "factores": [],
                              "version_modelo": f"{version}{SUFIJO}"[:20], "emitida_en": ahora})
        borrar(db)
        for i in range(0, len(filas), 5_000):
            db.execute(insert(m.PrediccionRiesgo), filas[i:i + 5_000])
        db.commit()
    return {"modelo": modelo, "version": f"{version}{SUFIJO}"[:20], "filas": len(filas), "municipios": len({f["cod_divipola"] for f in filas}),
            "sin_municipio_en_la_base": len(sin_municipio)}


def sincronizar(carpeta: Path | None = None) -> dict | None:
    """Al arrancar la API: si el backtest cargado no es de la versión del conectado que está en ml/export, lo carga.

    Así, cambiar de modelo es exportar `modelo_riesgo_conectado.{onnx,json}` con otra `version` y
    `backtest_conectado_2023_2024.csv`, y desplegar: el mapa pasa al modelo nuevo sin correr nada a mano.
    Devuelve el resumen de la carga, o None si no hizo falta (ya cargado o sin archivos del conectado).
    """
    carpeta = carpeta or get_settings().modelos_dir
    archivo, json_modelo = ARCHIVOS["conectado"]
    if not ((carpeta / archivo).exists() and (carpeta / json_modelo).exists()):
        return None
    version = json.loads((carpeta / json_modelo).read_text(encoding="utf-8")).get("version", "?")
    with SessionLocal() as db:
        if db.query(m.PrediccionRiesgo).filter_by(version_modelo=f"{version}{SUFIJO}"[:20]).first():
            return None
    return cargar_backtest(carpeta, "conectado")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--borrar", action="store_true")
    ap.add_argument("--modelo", choices=list(ARCHIVOS), default="conectado")
    args = ap.parse_args()
    if args.borrar:
        crear_tablas()
        with SessionLocal() as db:
            borrar(db)
            db.commit()
        print("ok backtest borrado")
        return
    for clave, valor in cargar_backtest(modelo=args.modelo).items():
        print(f"ok {clave}: {valor:,}" if isinstance(valor, int) else f"ok {clave}: {valor}")


if __name__ == "__main__":
    main()
