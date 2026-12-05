"""Carga municipios, paquetes y centros desde el pipeline, y crea usuarios del panel.

Uso (desde backend/, con DATABASE_URL apuntando a la base que se quiere llenar):
    python -m app.cargar                                  # lee ../data/processed/paquetes
    python -m app.cargar --usuario correo@x.co clave admin
    python -m app.cargar --usuario sec@x.co clave entidad --municipios 76001,76834
    python -m app.cargar --usuario gob@x.co clave entidad --departamento 76   # gobernación: todo el Valle
Antes: python -m data_pipeline.run (en la raíz) para generar los paquetes.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from sqlalchemy import delete, insert, select

from . import models as m
from .db import SessionLocal, crear_tablas
from .seguridad import hash_clave

PAQUETES = Path(__file__).resolve().parents[2] / "data" / "processed" / "paquetes"
SERIE = PAQUETES.parent / "municipio_semana.csv"
ANIO_CASOS = 2022  # desde este año se cargan los casos observados (2022–2024: ~176 mil filas)


def cargar_paquetes(carpeta: Path = PAQUETES) -> int:
    archivos = sorted(carpeta.glob("paquete_*.json"))
    if not archivos:
        raise SystemExit(f"No hay paquetes en {carpeta}. Corra: python -m data_pipeline.run --solo paquetes")
    crear_tablas()
    paquetes = [json.loads(f.read_text(encoding="utf-8")) for f in archivos]
    with SessionLocal() as db:
        db.execute(delete(m.CentroSalud))
        db.execute(delete(m.PaqueteMunicipio))
        # Municipios primero (los demás tienen llave foránea hacia ellos); se actualizan sin borrar,
        # porque PrediccionRiesgo también apunta a ellos.
        existentes = {x.cod_divipola: x for x in db.scalars(select(m.Municipio))}
        for p in paquetes:
            vf = p["variables_fijas"]
            datos = dict(nombre=p["nombre"], departamento=p["departamento"], lat=p["lat"], lon=p["lon"],
                         altitud_m=vf.get("altitud_m"), poblacion=vf.get("poblacion"), pct_urbano=vf.get("pct_urbano"))
            if p["cod_divipola"] in existentes:
                for k, v in datos.items():
                    setattr(existentes[p["cod_divipola"]], k, v)
            else:
                db.add(m.Municipio(cod_divipola=p["cod_divipola"], **datos))
        db.flush()
        db.execute(insert(m.PaqueteMunicipio), [
            {"cod_divipola": p["cod_divipola"], "version": p["version"], "json": p} for p in paquetes])
        centros = {c["id"]: {"cod_divipola": p["cod_divipola"], **{k: c[k] for k in (
            "id", "nombre", "direccion", "telefono", "lat", "lon", "tipo", "tiene_urgencias")}}
            for p in paquetes for c in p["centros"]}
        db.execute(insert(m.CentroSalud), list(centros.values()))
        db.commit()
    return len(archivos)


def cargar_casos(serie: Path = SERIE, desde: int = ANIO_CASOS) -> int:
    """Reemplaza `caso_semana` con los casos observados desde `desde` (requiere los municipios ya cargados)."""
    import pandas as pd

    if not serie.exists():
        raise SystemExit(f"No está {serie}. Corra: python -m data_pipeline.run --solo serie")
    d = pd.read_csv(serie, dtype={"cod_mpio": str},
                    usecols=["cod_mpio", "anio", "semana", "casos", "incidencia_100k", "canal_p75"])
    d = d[d["anio"] >= desde].rename(columns={"cod_mpio": "cod_divipola", "semana": "semana_epi"})
    d = d.astype(object).where(d.notna(), None)
    crear_tablas()
    with SessionLocal() as db:
        db.execute(delete(m.CasoSemana))
        filas = d.to_dict("records")
        for i in range(0, len(filas), 20_000):
            db.execute(insert(m.CasoSemana), filas[i:i + 20_000])
        db.commit()
    return len(d)


def crear_usuario(email: str, clave: str, rol: str, municipios: list[str]) -> None:
    if rol not in ("entidad", "admin"):
        raise SystemExit("rol debe ser 'entidad' o 'admin'")
    if len(clave) < 10:
        raise SystemExit("la clave debe tener al menos 10 caracteres")
    crear_tablas()
    with SessionLocal() as db:
        u = db.scalar(select(m.UsuarioEntidad).where(m.UsuarioEntidad.email == email.lower()))
        u = u or m.UsuarioEntidad(email=email.lower())
        u.clave_hash, u.rol, u.municipios, u.activo = hash_clave(clave), rol, municipios, True
        db.add(u)
        db.commit()


def municipios_de_departamento(dpto: str) -> list[str]:
    """Códigos DIVIPOLA de los municipios de un departamento (2 dígitos), para una gobernación."""
    if not (len(dpto) == 2 and dpto.isdigit()):
        raise SystemExit("el departamento son 2 dígitos (76 = Valle del Cauca)")
    with SessionLocal() as db:
        cods = list(db.scalars(select(m.Municipio.cod_divipola).where(m.Municipio.cod_divipola.like(f"{dpto}%"))
                               .order_by(m.Municipio.cod_divipola)))
    if not cods:
        raise SystemExit(f"no hay municipios del departamento {dpto} en la base; carga primero los municipios")
    return cods


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--usuario", nargs=3, metavar=("EMAIL", "CLAVE", "ROL"))
    ap.add_argument("--municipios", default="", help="códigos separados por coma (solo rol entidad)")
    ap.add_argument("--departamento", default="", help="2 dígitos: todos los municipios del departamento (gobernación)")
    ap.add_argument("--paquetes", type=Path, default=PAQUETES)
    a = ap.parse_args()
    if a.usuario:
        cods = [c for c in a.municipios.split(",") if c]
        if a.departamento:
            cods = sorted(set(cods) | set(municipios_de_departamento(a.departamento)))
        crear_usuario(*a.usuario, cods)
        print(f"ok usuario {a.usuario[0]} ({a.usuario[2]}, {len(cods) or 'todos los'} municipios)")
    else:
        print(f"ok {cargar_paquetes(a.paquetes)} municipios con paquete y centros")
        print(f"ok {cargar_casos():,} filas de casos observados desde {ANIO_CASOS}")


if __name__ == "__main__":
    main()
