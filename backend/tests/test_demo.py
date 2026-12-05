"""Datos de demostración del panel: repetibles, rotulados y sin tocar lo real."""

import datetime as dt

from app import models as m
from app.db import SessionLocal
from app.features.panel import demo


def test_sembrar_es_repetible_y_borra_solo_lo_demo(client):
    with SessionLocal() as db:
        db.query(m.PrediccionRiesgo).delete()
        db.merge(m.CasoSemana(cod_divipola="76834", anio=2024, semana_epi=52, casos=9))
        db.merge(m.ReporteComunitario(id="11111111-1111-4111-8111-111111111111", cod_divipola="76834",
                                      creado_en=dt.datetime.now(dt.timezone.utc), tipo_reporte="criadero"))
        db.commit()

    primero = demo.sembrar()
    segundo = demo.sembrar()
    assert primero["registros_demo"] == segundo["registros_demo"] > 0
    assert primero["predicciones_demo"] == segundo["predicciones_demo"] == 1  # lo demo se reemplaza, no se acumula

    with SessionLocal() as db:
        demos = db.query(m.ReporteComunitario).filter(m.ReporteComunitario.id.like("demo-%")).count()
        assert 0 < demos < primero["registros_demo"]
        assert db.query(m.TestSintomas).filter(~m.TestSintomas.id.like("demo-%")).count() == 0

    mapa = client.get("/v1/mapa/riesgo?nivel=municipio").json()
    assert mapa["simulado"] is True and mapa["version_modelo"] == "demo"

    # Con una predicción de un modelo real, no se crean predicciones demo.
    with SessionLocal() as db:
        demo.borrar(db)
        db.add(m.PrediccionRiesgo(cod_divipola="76834", anio=2026, semana_epi=49, probabilidad=0.4, nivel="medio",
                                  version_modelo="1.0.0"))
        db.commit()
    assert demo.sembrar()["predicciones_demo"] == 0

    with SessionLocal() as db:
        demo.borrar(db)
        db.commit()
        assert db.query(m.ReporteComunitario).count() == 1  # queda el real
        assert db.query(m.PrediccionRiesgo).count() == 1  # y la predicción real
        db.query(m.PrediccionRiesgo).delete()
        db.query(m.ReporteComunitario).delete()
        db.query(m.CasoSemana).delete()
        db.commit()


def test_usuarios_de_prueba_por_rol(client):
    """Admin ve todo; la gobernación, todo su departamento; la secretaría, solo su municipio."""
    from app import models as m
    from app.db import SessionLocal
    from app.features.panel import demo
    with SessionLocal() as db:
        for cod, nombre in (("76001", "CALI"), ("76834", "TULUÁ"), ("76111", "GUADALAJARA DE BUGA"), ("68001", "BUCARAMANGA")):
            if not db.get(m.Municipio, cod):  # sin pisar los que usan otras pruebas
                db.add(m.Municipio(cod_divipola=cod, nombre=nombre, departamento="X", lat=4, lon=-75))
        db.commit()
    hechos = {e: n for e, _, n in demo.crear_usuarios_prueba("clave-de-prueba-1")}
    assert hechos["demo@alertadengue.co"] == 0  # 0 = todos
    with SessionLocal() as db:
        valle = db.query(m.UsuarioEntidad).filter_by(email="gobernacion.valle@alertadengue.co").one()
        assert valle.rol == "entidad" and set(valle.municipios) >= {"76001", "76834", "76111"}
        assert not any(c.startswith("68") for c in valle.municipios)
    yo = lambda email: client.get("/v1/auth/yo", headers={"Authorization": "Bearer " + client.post(
        "/v1/auth/login", json={"email": email, "clave": "clave-de-prueba-1"}).json()["token"]}).json()
    assert yo("demo@alertadengue.co")["rol"] == "admin"
    assert yo("secretaria.cali@alertadengue.co")["municipios"] == ["76001"]
