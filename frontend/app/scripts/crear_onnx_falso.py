"""Crea ONNX FALSOS con la misma forma que los de Carol, para trabajar mientras llegan los reales.

Uso (desde frontend/app):  python scripts/crear_onnx_falso.py
Requiere: pip install onnx onnxruntime

Cada modelo falso es una logística sencilla: p = sigmoide(w · x + b), donde los NaN ("no sé") valen 0.
Entrada: float32 [N, n_variables] con el nombre de `entrada_onnx`.
Salidas: `label` (int64 [N]) y `probabilities` (float32 [N, 2]), igual que skl2onnx con zipmap=False.
El JSON lleva version = "falso" para que nunca se confunda con un modelo real.
Cuando Carol publique los reales en ml/export/, `npm run modelos` los copia encima de estos.
"""
import json
from pathlib import Path

import numpy as np
import onnx
from onnx import TensorProto, helper, numpy_helper

SALIDA = Path(__file__).resolve().parents[1] / "public" / "modelos"

MODELOS = {
    "sintomas": {
        # Contrato 1: orden exacto del Modelo B
        "variables": ["fiebre", "cefalea", "dolrretroo", "malgias", "artralgia", "erupcionr",
                      "diarrea", "dias_enfermedad", "edad", "sexo_f"],
        "pesos": [0.3, 0.2, 0.3, 0.2, 0.2, 0.4, 0.3, 0.08, -0.005, 0.1],
        "sesgo": -1.6,
        "umbrales": {"prioridad_hoy": 0.30},
    },
    "riesgo": {
        # Provisional: las variables que arma la app (mismas que backend/app/features/evaluacion/logica.py).
        # El Modelo A real trae su propio orden en modelo_riesgo.json y la app lo respeta.
        "variables": ["altitud_m", "pct_urbano", "anios_con_brote_5", "casos_hist_semana", "oni_anom",
                      "sem_sin", "sem_cos", "lluvia_2s_pct", "lluvia_4s_pct", "temp_2s_pct"],
        "pesos": [-0.0008, 0.5, 0.35, 0.02, 0.2, 0.0, 0.0, 0.015, 0.01, 0.01],
        "sesgo": -2.2,
        "umbrales": {"medio": 0.30, "alto": 0.60},
        "importancias": {"lluvia_2s_pct": 0.30, "lluvia_4s_pct": 0.20, "anios_con_brote_5": 0.20,
                         "temp_2s_pct": 0.15, "casos_hist_semana": 0.10, "altitud_m": 0.05},
    },
}


def crear(nombre: str, cfg: dict) -> None:
    n = len(cfg["variables"])
    w = numpy_helper.from_array(np.array(cfg["pesos"], dtype=np.float32).reshape(n, 1), "w")
    b = numpy_helper.from_array(np.array([cfg["sesgo"]], dtype=np.float32), "b")
    cero = numpy_helper.from_array(np.zeros((1, n), dtype=np.float32), "cero")
    uno = numpy_helper.from_array(np.array([1.0], dtype=np.float32), "uno")
    medio = numpy_helper.from_array(np.array([0.5], dtype=np.float32), "medio")
    forma = numpy_helper.from_array(np.array([-1], dtype=np.int64), "forma")
    nodos = [
        helper.make_node("IsNaN", ["float_input"], ["es_nan"]),
        helper.make_node("Where", ["es_nan", "cero", "float_input"], ["x"]),
        helper.make_node("MatMul", ["x", "w"], ["z0"]),
        helper.make_node("Add", ["z0", "b"], ["z"]),
        helper.make_node("Sigmoid", ["z"], ["p1"]),
        helper.make_node("Sub", ["uno", "p1"], ["p0"]),
        helper.make_node("Concat", ["p0", "p1"], ["probabilities"], axis=1),
        helper.make_node("GreaterOrEqual", ["p1", "medio"], ["mayor"]),
        helper.make_node("Cast", ["mayor"], ["label2d"], to=TensorProto.INT64),
        helper.make_node("Reshape", ["label2d", "forma"], ["label"]),
    ]
    grafo = helper.make_graph(
        nodos, f"modelo_{nombre}_falso",
        [helper.make_tensor_value_info("float_input", TensorProto.FLOAT, [None, n])],
        [helper.make_tensor_value_info("label", TensorProto.INT64, [None]),
         helper.make_tensor_value_info("probabilities", TensorProto.FLOAT, [None, 2])],
        [w, b, cero, uno, medio, forma],
    )
    modelo = helper.make_model(grafo, opset_imports=[helper.make_opsetid("", 13)])
    modelo.ir_version = 8  # compatible con onnxruntime-web
    onnx.checker.check_model(modelo)
    SALIDA.mkdir(parents=True, exist_ok=True)
    onnx.save(modelo, SALIDA / f"modelo_{nombre}.onnx")

    meta = {"version": "falso", "nota": "Modelo FALSO para desarrollo. No usar para la demo.",
            "variables": cfg["variables"], "entrada_onnx": "float_input", "umbrales": cfg["umbrales"]}
    if "importancias" in cfg:
        meta["importancias"] = cfg["importancias"]
    (SALIDA / f"modelo_{nombre}.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")

    # Casos de prueba con el mismo formato que entregará Carol (para la prueba de paridad)
    import onnxruntime as ort
    rng = np.random.default_rng(7)
    s = ort.InferenceSession(str(SALIDA / f"modelo_{nombre}.onnx"))
    casos = []
    for _ in range(20):
        x = rng.integers(0, 2, n).astype(np.float32) * rng.uniform(0.5, 3, n).astype(np.float32)
        x = np.round(x, 4).astype(np.float32)
        x[rng.random(n) < 0.15] = np.nan
        p = float(s.run(["probabilities"], {"float_input": x.reshape(1, n)})[0][0, 1])
        casos.append({"entrada": [None if np.isnan(v) else round(float(v), 4) for v in x], "probabilidad": p})
    (SALIDA / f"casos_prueba_{nombre}.json").write_text(json.dumps(casos, indent=1), encoding="utf-8")
    print(f"ok {nombre}: {n} variables")


if __name__ == "__main__":
    for nombre, cfg in MODELOS.items():
        crear(nombre, cfg)
