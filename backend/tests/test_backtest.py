"""Carga del backtest del Modelo A en `prediccion_riesgo`."""

import json

from app import models as m
from app.db import SessionLocal
from app.features.panel import backtest


def test_cargar_backtest_reemplaza_y_no_toca_otras_predicciones(tmp_path):
    (tmp_path / "modelo_riesgo.json").write_text(json.dumps({"version": "1.0.0"}), encoding="utf-8")
    (tmp_path / backtest.ARCHIVO).write_text(
        "cod_divipola,anio,semana_epi,probabilidad,nivel,casos_reales,brote_semana,brote_t2_t4\n"
        "76834,2023,1,0.10,bajo,3.0,0.0,0\n"
        "76834,2023,2,0.40,alto,6.0,0.0,1\n"
        "99999,2023,1,0.50,alto,1.0,0.0,0\n",  # municipio que no está en la base: se salta
        encoding="utf-8")
    with SessionLocal() as db:
        db.query(m.PrediccionRiesgo).delete()
        db.add(m.PrediccionRiesgo(cod_divipola="76834", anio=2026, semana_epi=48, probabilidad=0.3, nivel="medio",
                                  version_modelo="1.0.0"))
        db.commit()

    for _ in range(2):  # repetirlo no duplica
        r = backtest.cargar_backtest(tmp_path)
        assert r == {"modelo": "base", "version": "1.0.0-backtest", "filas": 2, "municipios": 1,
                     "sin_municipio_en_la_base": 1}

    with SessionLocal() as db:
        versiones = sorted(p.version_modelo for p in db.query(m.PrediccionRiesgo))
        assert versiones == ["1.0.0", "1.0.0-backtest", "1.0.0-backtest"]
        backtest.borrar(db)
        db.commit()
        assert db.query(m.PrediccionRiesgo).count() == 1
        db.query(m.PrediccionRiesgo).delete()
        db.commit()


def test_prefiere_el_backtest_del_conectado(tmp_path):
    fila = "cod_divipola,anio,semana_epi,probabilidad,nivel,casos_reales,brote_semana,brote_t2_t4\n76834,2023,1,0.9,alto,9,1,1\n"
    (tmp_path / "modelo_riesgo.json").write_text(json.dumps({"version": "1.0.0"}), encoding="utf-8")
    (tmp_path / backtest.ARCHIVO).write_text(fila, encoding="utf-8")
    (tmp_path / "modelo_riesgo_conectado.json").write_text(json.dumps({"version": "4.1.0"}), encoding="utf-8")
    (tmp_path / "backtest_conectado_2023_2024.csv").write_text(fila, encoding="utf-8")
    with SessionLocal() as db:
        db.query(m.PrediccionRiesgo).delete()
        db.commit()
    assert backtest.cargar_backtest(tmp_path)["version"] == "4.1.0-backtest"
    assert backtest.cargar_backtest(tmp_path, modelo="base")["version"] == "1.0.0-backtest"  # reemplaza, no suma
    with SessionLocal() as db:
        assert [p.version_modelo for p in db.query(m.PrediccionRiesgo)] == ["1.0.0-backtest"]
        db.query(m.PrediccionRiesgo).delete()
        db.commit()


def test_sincronizar_carga_solo_si_cambia_la_version(tmp_path):
    """Al arrancar: carga el backtest si su versión no está en la base; si ya está, no hace nada."""
    fila = "cod_divipola,anio,semana_epi,probabilidad,nivel,casos_reales,brote_semana,brote_t2_t4\n76834,2024,48,0.7,alto,9,1,1\n"
    assert backtest.sincronizar(tmp_path) is None  # sin archivos del conectado
    (tmp_path / "backtest_conectado_2023_2024.csv").write_text(fila, encoding="utf-8")
    (tmp_path / "modelo_riesgo_conectado.json").write_text(json.dumps({"version": "4.2.0"}), encoding="utf-8")
    with SessionLocal() as db:
        db.query(m.PrediccionRiesgo).delete()
        db.add(m.PrediccionRiesgo(cod_divipola="76834", anio=2024, semana_epi=48, probabilidad=0.3, nivel="bajo",
                                  version_modelo="4.1.0-backtest"))
        db.commit()
    assert backtest.sincronizar(tmp_path)["version"] == "4.2.0-backtest"  # modelo nuevo: reemplaza al 4.1.0
    assert backtest.sincronizar(tmp_path) is None  # ya cargado
    with SessionLocal() as db:
        assert [p.version_modelo for p in db.query(m.PrediccionRiesgo)] == ["4.2.0-backtest"]
        db.query(m.PrediccionRiesgo).delete()
        db.commit()
