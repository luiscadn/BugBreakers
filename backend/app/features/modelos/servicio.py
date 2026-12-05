"""Carga los ONNX de Carol (ml/export) y predice igual que el teléfono.

Cada modelo es `modelo_<nombre>.onnx` + `modelo_<nombre>.json` con `variables` (orden), `entrada_onnx`,
`version` y `umbrales`. Sin archivos, se usa un modelo falso que siempre da 0,5 (versión "falso").
"""

from __future__ import annotations

import json
import math
from dataclasses import dataclass, field
from functools import lru_cache

import numpy as np

from ...config import get_settings


@dataclass
class Modelo:
    nombre: str
    version: str
    variables: list[str]
    umbrales: dict = field(default_factory=dict)
    entrada: str | None = None
    sesion: object | None = None
    metricas: dict = field(default_factory=dict)  # metricas_test del JSON (prueba 2023-2024)

    def probabilidad(self, valores: dict) -> float:
        """Vector float32 [1, n] en el orden de `variables`; faltantes o None = NaN. Devuelve la columna 1."""
        if self.sesion is None:
            return 0.5
        x = np.array([[np.nan if valores.get(v) is None else float(valores[v]) for v in self.variables]],
                     dtype=np.float32)
        salidas = self.sesion.run(None, {self.entrada: x})
        # skl2onnx con zipmap=False: [etiquetas, probabilidades]
        prob = salidas[-1] if len(salidas) > 1 else salidas[0]
        p = float(np.asarray(prob)[0, 1])
        return p if math.isfinite(p) else 0.5


@lru_cache
def cargar(nombre: str) -> Modelo:
    d = get_settings().modelos_dir
    onnx, meta = d / f"modelo_{nombre}.onnx", d / f"modelo_{nombre}.json"
    if not (onnx.exists() and meta.exists()):
        return Modelo(nombre, "falso", [])
    import onnxruntime as ort

    m = json.loads(meta.read_text(encoding="utf-8"))
    sesion = ort.InferenceSession(str(onnx), providers=["CPUExecutionProvider"])
    entrada = m.get("entrada_onnx") or sesion.get_inputs()[0].name
    return Modelo(nombre, m.get("version", "?"), m["variables"], m.get("umbrales", {}), entrada, sesion,
                  m.get("metricas_test", {}))


def manifiesto() -> dict:
    out = {}
    # riesgo_conectado: Modelo A con casos recientes (v4.1). Solo lo usa quien tenga casos semanales; la app no lo descarga
    for nombre in ("riesgo", "sintomas", "riesgo_conectado"):
        m = cargar(nombre)
        archivos = m.version != "falso"
        out[nombre] = {"version": m.version,
                       "onnx": f"/static/modelos/modelo_{nombre}.onnx" if archivos else None,
                       "meta": f"/static/modelos/modelo_{nombre}.json" if archivos else None}
    return out
