import os
import tempfile

# Base SQLite temporal antes de importar la app (la URL se lee al importar app.db).
_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_db.name}"
os.environ["MODELOS_DIR"] = tempfile.mkdtemp()  # sin ONNX: modelo falso (0,5)

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app import models as m  # noqa: E402
from app.db import SessionLocal  # noqa: E402
from app.main import app  # noqa: E402
from sqlalchemy import event  # noqa: E402
from app.db import engine  # noqa: E402


@event.listens_for(engine, "connect")
def _fk_sqlite(conn, _):  # que SQLite revise llaves foráneas como PostgreSQL
    conn.execute("PRAGMA foreign_keys=ON")
from app.seguridad import hash_clave, limiter  # noqa: E402

PAQUETE = {
    "cod_divipola": "76834", "nombre": "TULUÁ", "departamento": "VALLE DEL CAUCA", "version": "2026-W49",
    "lat": 4.08, "lon": -76.19,
    "variables_fijas": {"altitud_m": 978, "pct_urbano": None, "anios_con_brote_5": 4,
                        "casos_hist_semana": {str(w): 5.0 for w in range(1, 54)}, "temp_normal": {}},
    "percentiles_clima": {"mes": {str(mes): {
        "lluvia_2s": {"p10": 9.5, "p35": 23.1, "p60": 41.5, "p90": 66.6},
        "lluvia_4s": {"p10": 33.6, "p35": 50.9, "p60": 88.6, "p90": 156.9},
        "temp_2s": {"p25": 17.7, "p50": 18.3, "p75": 19.1},
        "humedad_2s": {"p25": 82.9, "p50": 86.1, "p75": 88.2}} for mes in range(1, 13)}},
    "oni": {"valor": 2.73, "trimestre": "SON", "anio": 2026}, "prediccion_vigente": None, "centros": [],
}


def sembrar():
    """Datos base de las pruebas; idempotente para poder reponerlos tras una prueba que los borre."""
    with SessionLocal() as db:
        for t in (m.CentroSalud, m.PaqueteMunicipio, m.UsuarioEntidad):
            db.query(t).delete()
        db.merge(m.Municipio(cod_divipola="76834", nombre="TULUÁ", departamento="VALLE DEL CAUCA", lat=4.08, lon=-76.19))
        db.merge(m.PaqueteMunicipio(cod_divipola="76834", version="2026-W49", json=PAQUETE))
        db.add(m.CentroSalud(id="768340465201", cod_divipola="76834", nombre="Hospital Tomás Uribe",
                             tipo="IPS pública", lat=4.09, lon=-76.20))
        db.add(m.CentroSalud(id="768340170801", cod_divipola="76834", nombre="Hospital Rubén Cruz", tipo="IPS pública"))
        db.add(m.UsuarioEntidad(email="sec@demo.co", clave_hash=hash_clave("clave-segura-1"), rol="entidad",
                                municipios=["76834"]))
        db.commit()


@pytest.fixture
def client():
    limiter.reset()
    return TestClient(app)


@pytest.fixture(scope="session", autouse=True)
def datos():
    sembrar()
