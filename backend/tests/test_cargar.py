import json

from sqlalchemy import func, select

from app import models as m
from app.cargar import cargar_paquetes
from app.db import SessionLocal
from tests.conftest import PAQUETE, sembrar


def test_carga_de_casos(tmp_path):
    from app.cargar import cargar_casos
    f = tmp_path / "serie.csv"
    f.write_text("cod_mpio,anio,semana,casos,incidencia_100k,canal_p75,brote\n"
                 "76834,2021,1,9,1.0,2.0,0\n76834,2024,1,7,3.8,,1\n76834,2024,2,0,0.0,1.5,\n", encoding="utf-8")
    assert cargar_casos(f, desde=2022) == 2
    with SessionLocal() as db:
        c = db.get(m.CasoSemana, ("76834", 2024, 1))
        assert c.casos == 7 and c.canal_p75 is None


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
