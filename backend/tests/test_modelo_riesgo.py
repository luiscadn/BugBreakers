"""Modelo A real de ml/export: paridad con Colab y que la API le pase variables que sí cambian la respuesta."""

import copy
import json
import math
from pathlib import Path

import pytest

from app.config import get_settings
from app.features.evaluacion import logica
from app.features.modelos import servicio
from tests.conftest import PAQUETE

EXPORT = Path(__file__).resolve().parents[2] / "ml" / "export"
pytestmark = pytest.mark.skipif(not (EXPORT / "modelo_riesgo.onnx").exists(), reason="sin el ONNX del Modelo A")


@pytest.fixture
def modelo_real(monkeypatch):
    monkeypatch.setattr(get_settings(), "modelos_dir", EXPORT)
    servicio.cargar.cache_clear()
    yield servicio.cargar("riesgo")
    servicio.cargar.cache_clear()


def test_paridad_con_colab(modelo_real):
    casos = json.loads((EXPORT / "casos_prueba_riesgo.json").read_text(encoding="utf-8"))
    for c in casos:
        v = {k: (None if x is None or (isinstance(x, float) and math.isnan(x)) else x)
             for k, x in zip(modelo_real.variables, c["x"])}
        assert abs(modelo_real.probabilidad(v) - c["p_esperada"]) < 1e-4


def test_variables_completas_y_respuesta_cambia(modelo_real):
    p = copy.deepcopy(PAQUETE)
    p["modelo_a"] = {
        "irca_prev": 5.0, "log_casos_hist_anual": 7.0,
        "log_casos_hist_semana": {str(w): 2.5 for w in range(1, 54)},
        "normales_semana": {str(w): {"lluvia_4s": 88.0, "temp": 18.3, "hum": 80.0} for w in range(1, 54)}}
    v = logica.variables_lugar(p, {"lluvia_2s": "mucha", "calor": "mas"}, None, 20)
    faltan = [k for k in modelo_real.variables if v.get(k) is None]
    assert faltan == []
    alto = logica.evaluar_lugar(p, {"lluvia_2s": "mucha", "calor": "mas"}, None, 20)["probabilidad"]
    bajo = logica.evaluar_lugar(p, {"lluvia_2s": "nada", "calor": "menos"}, None, 20)["probabilidad"]
    assert alto != bajo


def test_paridad_conectado(monkeypatch):
    """El conectado (v4.1, con casos recientes y límite del canal futuro) reproduce las probabilidades del cuaderno."""
    if not (EXPORT / "modelo_riesgo_conectado.onnx").exists():
        pytest.skip("sin el ONNX del conectado")
    monkeypatch.setattr(get_settings(), "modelos_dir", EXPORT)
    servicio.cargar.cache_clear()
    m = servicio.cargar("riesgo_conectado")
    casos = json.loads((EXPORT / "casos_prueba_riesgo_conectado.json").read_text(encoding="utf-8"))
    for c in casos:
        assert abs(m.probabilidad(dict(zip(m.variables, c["x"]))) - c["p_esperada"]) < 1e-4
    assert servicio.manifiesto()["riesgo_conectado"]["version"] == m.version
    servicio.cargar.cache_clear()
