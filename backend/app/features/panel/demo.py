"""Datos de demostración del panel, siempre rotulados: los registros llevan id `demo-…` y las
predicciones `version_modelo = "demo"`, y con eso la API responde `"simulado": true`.

    python -m app.features.panel.demo                       # siembra (se puede repetir: reemplaza lo demo)
    python -m app.features.panel.demo --usuario demo@alertadengue.co "<clave de 10+>"
    python -m app.features.panel.demo --usuarios-prueba "<clave de 10+>"   # admin, gobernaciones y secretaría
    python -m app.features.panel.demo --borrar              # quita todo lo demo

Qué hace:
1. Reemplaza los reportes, cuestionarios y evaluaciones `demo-…` de 3 ciudades en las últimas 8 semanas.
2. Si no hay ninguna predicción, crea predicciones `demo` de la semana actual para que el mapa tenga 3 niveles.
3. Solo para trabajar en local con una base vacía: carga los municipios desde `municipios_coords.json` y
   los casos desde `data/raw/sivigila_2022_2024.csv` (sin incidencia ni canal endémico).

Nunca toca registros reales ni predicciones de un modelo real.
"""

from __future__ import annotations

import argparse
import csv
import datetime as dt
import json
import random
from collections import Counter
from pathlib import Path

from sqlalchemy import delete, func, insert, select

from ... import models as m
from ...cargar import crear_usuario, municipios_de_departamento
from ...db import SessionLocal, crear_tablas
from .comun import PREFIJO_DEMO, VERSION_DEMO, anio_semana_epi, fecha_local, nivel_riesgo

RAIZ = Path(__file__).resolve().parents[4]
COORDS = RAIZ / "frontend" / "app" / "public" / "municipios_coords.json"
SIVIGILA = RAIZ / "data" / "raw" / "sivigila_2022_2024.csv"
CIUDADES = ["76001", "76834", "68001"]  # Cali, Tuluá y Bucaramanga: las ciudades de la demo
SEMANAS = 8
SEMILLA = 2026
DESCRIPCIONES = {
    "criadero": ["Llantas con agua en el lote de la esquina", "Tanque destapado en el patio vecino",
                 "Canecas con agua lluvia junto a la cancha"],
    "casos_en_zona": ["Varios vecinos con fiebre en la cuadra", "Dos niños con fiebre en el conjunto"],
    "fumigacion_pendiente": ["No han fumigado desde hace meses", "Piden fumigación en el parque"],
}


def _municipios_locales(db) -> int:
    """Carga el catálogo de municipios solo si la tabla está vacía (base local nueva)."""
    if db.scalar(select(func.count()).select_from(m.Municipio)) or not COORDS.exists():
        return 0
    filas = [{"cod_divipola": x["cod"], "nombre": x["nombre"], "departamento": x["depto"],
              "lat": x["lat"], "lon": x["lon"]} for x in json.loads(COORDS.read_text(encoding="utf-8"))]
    db.execute(insert(m.Municipio), filas)
    return len(filas)


def _casos_locales(db) -> int:
    """Casos del SIVIGILA crudo, solo si `caso_semana` está vacía. shortcut: sin incidencia ni canal
    endémico; los completos los carga `python -m app.cargar` desde el pipeline."""
    if db.scalar(select(func.count()).select_from(m.CasoSemana)) or not SIVIGILA.exists():
        return 0
    validos = set(db.scalars(select(m.Municipio.cod_divipola)))
    casos: Counter = Counter()
    with open(SIVIGILA, encoding="utf-8", newline="") as archivo:
        for f in csv.DictReader(archivo):
            cod = f["cod_mun_o"].strip().zfill(5)
            if f["cod_eve"] in ("210", "220") and cod in validos:
                casos[(cod, int(float(f["ano"])), int(float(f["semana"])))] += int(float(f["conteo"]))
    filas = [{"cod_divipola": c, "anio": a, "semana_epi": s, "casos": n} for (c, a, s), n in casos.items()]
    for i in range(0, len(filas), 20_000):
        db.execute(insert(m.CasoSemana), filas[i:i + 20_000])
    return len(filas)


def borrar(db) -> None:
    for tabla in (m.ReporteComunitario, m.TestSintomas, m.EvaluacionLugar):
        db.execute(delete(tabla).where(tabla.id.like(f"{PREFIJO_DEMO}%")))
    db.execute(delete(m.PrediccionRiesgo).where(m.PrediccionRiesgo.version_modelo == VERSION_DEMO))


def _registros(db, ahora: dt.datetime) -> int:
    azar = random.Random(SEMILLA)  # semilla fija: los mismos datos en cada corrida
    ciudades = [c for c in db.scalars(select(m.Municipio).where(m.Municipio.cod_divipola.in_(CIUDADES)))]
    n = 0

    def base(prefijo: str, ciudad: m.Municipio, semana: int) -> dict:
        nonlocal n
        n += 1
        cuando = ahora - dt.timedelta(weeks=semana, hours=azar.randint(1, 160))
        return {"id": f"{PREFIJO_DEMO}{prefijo}-{n:06d}", "creado_en": cuando, "cod_divipola": ciudad.cod_divipola,
                "celda_geo": f"{ciudad.lat + azar.uniform(-0.04, 0.04):.2f},{ciudad.lon + azar.uniform(-0.04, 0.04):.2f}"}

    for ciudad in ciudades:
        for semana in range(SEMANAS):
            for _ in range(azar.randint(5, 16)):
                db.add(m.EvaluacionLugar(**base("lugar", ciudad, semana), respuestas={},
                                         nivel=azar.choice(["bajo", "medio", "alto"])))
            for _ in range(azar.randint(6, 18)):
                alarma = azar.random() < 0.12
                db.add(m.TestSintomas(
                    **base("test", ciudad, semana), rango_edad=azar.choice(["5-14", "15-44", "45-64", "65+"]),
                    sintomas={}, signo_alarma=alarma, recomienda_prueba=alarma or azar.random() < 0.35,
                    nivel="urgencias" if alarma else azar.choice(["consulta_hoy", "consulta_vigila"])))
            for _ in range(azar.randint(2, 9)):
                tipo = azar.choice(list(DESCRIPCIONES))
                db.add(m.ReporteComunitario(**base("rep", ciudad, semana), tipo_reporte=tipo,
                                            descripcion=azar.choice(DESCRIPCIONES[tipo])))
    return n


def _predicciones(db, ahora: dt.datetime) -> int:
    """Predicciones `demo` de la semana actual, solo si no hay ninguna. La probabilidad sigue el orden de
    los casos recientes de cada municipio: sirve para ver el mapa con 3 niveles, no es el Modelo A."""
    if db.scalar(select(func.count()).select_from(m.PrediccionRiesgo)):
        return 0
    from .mapa import casos_recientes

    recientes, _ = casos_recientes(db)
    orden = sorted(recientes, key=lambda c: recientes[c][0])
    anio, semana = anio_semana_epi(fecha_local(ahora))
    for i, cod in enumerate(orden):
        prob = round(0.05 + 0.8 * i / max(len(orden) - 1, 1), 4)
        db.add(m.PrediccionRiesgo(cod_divipola=cod, anio=anio, semana_epi=semana, probabilidad=prob,
                                  nivel=nivel_riesgo(prob), version_modelo=VERSION_DEMO))
    return len(orden)


def sembrar() -> dict:
    crear_tablas()
    ahora = dt.datetime.now(dt.timezone.utc)
    with SessionLocal() as db:
        resumen = {"municipios_locales": _municipios_locales(db)}
        db.flush()
        resumen["casos_locales"] = _casos_locales(db)
        borrar(db)
        db.flush()
        resumen["registros_demo"] = _registros(db, ahora)
        resumen["predicciones_demo"] = _predicciones(db, ahora)
        db.commit()
    return resumen


# Usuarios para probar cada rol (5-dic). Todos con la misma clave, que se pasa al correr el comando y no se guarda.
USUARIOS_PRUEBA = [
    ("demo@alertadengue.co", "admin", None, "administrador: todo el país"),
    ("gobernacion.valle@alertadengue.co", "entidad", "76", "gobernación: todo el Valle del Cauca"),
    ("gobernacion.santander@alertadengue.co", "entidad", "68", "gobernación: todo Santander"),
    ("secretaria.cali@alertadengue.co", "entidad", ["76001"], "secretaría municipal: Cali"),
    ("secretaria.tulua@alertadengue.co", "entidad", ["76834"], "secretaría municipal: Tuluá"),
]


def crear_usuarios_prueba(clave: str) -> list[tuple[str, str, int]]:
    """Crea o actualiza los usuarios de prueba. Devuelve (correo, descripción, municipios; 0 = todos)."""
    hechos = []
    for email, rol, alcance, texto in USUARIOS_PRUEBA:
        cods = [] if alcance is None else municipios_de_departamento(alcance) if isinstance(alcance, str) else alcance
        crear_usuario(email, clave, rol, cods)
        hechos.append((email, texto, len(cods)))
    return hechos


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--usuario", nargs=2, metavar=("EMAIL", "CLAVE"), help="crea un usuario entidad de las 3 ciudades")
    ap.add_argument("--borrar", action="store_true", help="quita los datos demo y no siembra")
    ap.add_argument("--usuarios-prueba", metavar="CLAVE", help="solo crea los usuarios de prueba de cada rol (no siembra)")
    a = ap.parse_args()
    if a.usuarios_prueba:
        for email, texto, n in crear_usuarios_prueba(a.usuarios_prueba):
            print(f"ok {email}: {texto} ({'todos los municipios' if n == 0 else f'{n} municipio' + ('s' if n > 1 else '')})")
        return
    if a.borrar:
        crear_tablas()
        with SessionLocal() as db:
            borrar(db)
            db.commit()
        print("ok datos demo borrados")
        return
    for clave, valor in sembrar().items():
        print(f"ok {clave}: {valor:,}")
    if a.usuario:
        crear_usuario(*a.usuario, "entidad", CIUDADES)
        print(f"ok usuario {a.usuario[0]} (entidad: {', '.join(CIUDADES)})")


if __name__ == "__main__":
    main()
