import json

from sqlalchemy import func, select

from app import models as m
from app.cargar import cargar_paquetes
from app.db import SessionLocal
from tests.conftest import PAQUETE, sembrar


def test_carga_respeta_llaves_y_se_puede_repetir(tmp_path):
    p = {**PAQUETE, "cod_divipola": "05001", "nombre": "MEDELLÍN", "departamento": "ANTIOQUIA",
         "centros": [{"id": "050010217842", "nombre": "Centro", "direccion": "KR 70", "telefono": None,
                      "lat": None, "lon": None, "tipo": "IPS pública", "tiene_urgencias": None}]}
    (tmp_path / "paquete_05001.json").write_text(json.dumps(p), encoding="utf-8")
    try:
        for _ in range(2):
            assert cargar_paquetes(tmp_path) == 1
        with SessionLocal() as db:
            assert db.get(m.Municipio, "05001").nombre == "MEDELLÍN"
            assert db.scalar(select(func.count()).select_from(m.CentroSalud)) == 1
    finally:
        sembrar()  # la carga reemplaza paquetes y centros; se reponen para las demás pruebas
