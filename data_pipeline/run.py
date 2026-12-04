"""Corre el pipeline completo o un paso.

Uso:
    python -m data_pipeline.run              # todos los pasos implementados
    python -m data_pipeline.run --solo geo   # solo un paso

Requiere antes: python scripts/download_data.py
"""

from __future__ import annotations

import argparse
import sys

from . import geo

# Orden de ejecución. Pasos pendientes (docs/tareas.md, José David):
#   serie   -> data/processed/municipio_semana.csv (dengue + clima + variables)  [entrega a Carol 20:00]
#   paquetes -> paquete_{cod}.json (contrato 2)
#   calidad -> data_pipeline/reporte_calidad.md
PASOS = {
    "geo": geo.run,
}


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--solo", choices=list(PASOS), help="correr solo este paso")
    args = ap.parse_args()
    for nombre in [args.solo] if args.solo else list(PASOS):
        print(f"> {nombre}")
        PASOS[nombre]()
    return 0


if __name__ == "__main__":
    sys.exit(main())
