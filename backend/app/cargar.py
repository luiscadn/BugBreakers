"""Carga municipios, paquetes y centros desde el pipeline, y crea usuarios del panel.

Uso (desde backend/, con DATABASE_URL apuntando a la base que se quiere llenar):
    python -m app.cargar                                  # lee ../data/processed/paquetes
    python -m app.cargar --usuario correo@x.co clave admin
    python -m app.cargar --usuario sec@x.co clave entidad --municipios 76001,76834
Antes: python -m data_pipeline.run (en la raíz) para generar los paquetes.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from sqlalchemy import delete, select

from . import models as m
from .db import Base, SessionLocal, engine
from .seguridad import hash_clave

PAQUETES = Path(__file__).resolve().parents[2] / "data" / "processed" / "paquetes"


def cargar_paquetes(carpeta: Path = PAQUETES) -> int:
    archivos = sorted(carpeta.glob("paquete_*.json"))
    if not archivos:
        raise SystemExit(f"No hay paquetes en {carpeta}. Corra: python -m data_pipeline.run --solo paquetes")
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        db.execute(delete(m.CentroSalud))
        db.execute(delete(m.PaqueteMunicipio))
        for f in archivos:
            p = json.loads(f.read_text(encoding="utf-8"))
            cod = p["cod_divipola"]
            db.merge(m.Municipio(cod_divipola=cod, nombre=p["nombre"], departamento=p["departamento"],
                                 lat=p["lat"], lon=p["lon"], altitud_m=p["variables_fijas"].get("altitud_m"),
                                 pct_urbano=p["variables_fijas"].get("pct_urbano")))
            db.add(m.PaqueteMunicipio(cod_divipola=cod, version=p["version"], json=p))
            vistos = set()
            for c in p["centros"]:
                if c["id"] in vistos:
                    continue
                vistos.add(c["id"])
                db.add(m.CentroSalud(cod_divipola=cod, **{k: c[k] for k in (
                    "id", "nombre", "direccion", "telefono", "lat", "lon", "tipo", "tiene_urgencias")}))
        db.commit()
    return len(archivos)


def crear_usuario(email: str, clave: str, rol: str, municipios: list[str]) -> None:
    if rol not in ("entidad", "admin"):
        raise SystemExit("rol debe ser 'entidad' o 'admin'")
    if len(clave) < 10:
        raise SystemExit("la clave debe tener al menos 10 caracteres")
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        u = db.scalar(select(m.UsuarioEntidad).where(m.UsuarioEntidad.email == email.lower()))
        u = u or m.UsuarioEntidad(email=email.lower())
        u.clave_hash, u.rol, u.municipios, u.activo = hash_clave(clave), rol, municipios, True
        db.add(u)
        db.commit()


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--usuario", nargs=3, metavar=("EMAIL", "CLAVE", "ROL"))
    ap.add_argument("--municipios", default="", help="códigos separados por coma (solo rol entidad)")
    ap.add_argument("--paquetes", type=Path, default=PAQUETES)
    a = ap.parse_args()
    if a.usuario:
        crear_usuario(*a.usuario, [c for c in a.municipios.split(",") if c])
        print(f"ok usuario {a.usuario[0]} ({a.usuario[2]})")
    else:
        print(f"ok {cargar_paquetes(a.paquetes)} municipios con paquete y centros")


if __name__ == "__main__":
    main()
