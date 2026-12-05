"""Validación externa del Modelo B (síntomas) con las fichas de Caldas 2015-2024. No reentrena nada.

Uso (desde la raíz del repo):
    python ml/validacion_caldas_modelo_b.py data/ml_local/Dengue_Caldas_2015_2024_Original_Spanish.csv

El CSV es el de "Dengue Surveillance Records from Caldas, Colombia (2015-2024)" (microdatos SIVIGILA del INS,
8.294 fichas). No se versiona. Caldas no entró en el entrenamiento ni en la elección del umbral: es otra región.

Límite: el archivo no trae `clasfinal`. La etiqueta se arma con la definición de la ficha: caso "DENGUE GRAVE"
o al menos un signo de alarma marcado. Se reportan dos versiones, con y sin diarrea entre los signos, porque la
diarrea también es una pregunta del modelo. Las cifras no son comparables una a una con las de Tuluá y Bucaramanga.
"""
import json
import sys
from pathlib import Path

import numpy as np
import onnxruntime as ort
import pandas as pd
from sklearn.metrics import average_precision_score, brier_score_loss, roc_auc_score

EXPORT = Path(__file__).resolve().parent / 'export'
SINTOMAS = {'fiebre': 'FIEBRE', 'cefalea': 'CEFALEA', 'dolrretroo': 'DOLOR_RETROCULAR', 'malgias': 'MIALGIA',
            'artralgia': 'ARTRALGIA', 'erupcionr': 'ERUPCION_CUT', 'diarrea': 'DIARREA'}
ALARMA = ['DOLOR_ABDOMINAL', 'VOMITO', 'DIARREA', 'SOMNOLENCIA', 'HIPOTENSION', 'HEPTOMEGALIA', 'HEMORRAGIA_MUCOSA',
          'HIPOTERMIA', 'CAIDA_PLAQUETAS', 'ACUMULACION_LIQUIDOS', 'AUMENTO_HEMATOMAS']
SI_NO = {'SI': 1.0, 'NO': 0.0}


def cargar(ruta: Path) -> pd.DataFrame:
    d = pd.read_csv(ruta, dtype=str)
    x = pd.DataFrame({k: d[c].str.strip().str.upper().map(SI_NO) for k, c in SINTOMAS.items()})
    dias = pd.to_numeric(d['TIEMPO DE CONSULTA'], errors='coerce')
    x['dias_enfermedad'] = dias.where(dias.between(0, 30))
    x['edad'] = pd.to_numeric(d['EDAD'], errors='coerce')
    x['sexo_f'] = d['SEXO'].str.upper().str[0].map({'F': 1.0, 'M': 0.0})
    x['anio'] = pd.to_numeric(d['AÑO'], errors='coerce')
    grave = d['EVENTO'].str.strip().str.upper().eq('DENGUE GRAVE')
    signos = d[ALARMA].apply(lambda s: s.str.strip().str.upper().eq('SI'))
    x['y_ficha'] = (grave | signos.any(axis=1)).astype(int)
    x['y_sin_diarrea'] = (grave | signos.drop(columns='DIARREA').any(axis=1)).astype(int)
    return x


def metricas(y, p, alerta) -> dict:
    vp, fp, fn = ((alerta == 1) & (y == 1)).sum(), ((alerta == 1) & (y == 0)).sum(), ((alerta == 0) & (y == 1)).sum()
    sens, prec = vp / max(vp + fn, 1), vp / max(vp + fp, 1)
    m = {'sensibilidad': sens, 'precision': prec, 'F1': 2 * sens * prec / max(sens + prec, 1e-9)}
    if p is not None:
        m |= {'ROC-AUC': roc_auc_score(y, p), 'PR-AUC': average_precision_score(y, p), 'Brier': brier_score_loss(y, p)}
    return m


def intervalo_auc(y, p, n=1000, semilla=42):
    rng, vals = np.random.default_rng(semilla), []
    for _ in range(n):
        i = rng.integers(0, len(y), len(y))
        if 0 < y[i].sum() < len(i):
            vals.append(roc_auc_score(y[i], p[i]))
    return np.percentile(vals, [2.5, 97.5])


def main() -> None:
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    x = cargar(Path(sys.argv[1]))
    meta = json.loads((EXPORT / 'modelo_sintomas.json').read_text(encoding='utf-8'))
    umbral = meta['umbrales']['prioridad_hoy']
    sesion = ort.InferenceSession(str(EXPORT / 'modelo_sintomas.onnx'))
    X = x[meta['variables']].to_numpy(np.float32)
    salidas = sesion.run(None, {meta['entrada_onnx']: X})
    p = np.asarray(next(s for s in salidas if getattr(s, 'ndim', 0) == 2))[:, 1].astype(float)
    regla = ((x.edad < 5) | (x.edad >= 65) | x.dias_enfermedad.between(3, 7)).astype(int).to_numpy()

    print(f'Modelo B {meta["version"]} · umbral {umbral} · {len(x):,} fichas de Caldas ({int(x.anio.min())}-{int(x.anio.max())})')
    filas = []
    for etiqueta in ('y_ficha', 'y_sin_diarrea'):
        y = x[etiqueta].to_numpy()
        lo, hi = intervalo_auc(y, p)
        filas.append({'etiqueta': etiqueta, 'quien': f'Modelo B {meta["version"]}', 'n': len(y), 'positivos': y.mean(),
                      **metricas(y, p, (p >= umbral).astype(int)), 'ROC-AUC IC95 inf': lo, 'ROC-AUC IC95 sup': hi})
        filas.append({'etiqueta': etiqueta, 'quien': 'Regla grupos de riesgo OPS', 'n': len(y), 'positivos': y.mean(),
                      **metricas(y, None, regla)})
        for nombre, m in (('2015-2023', x.anio <= 2023), ('2024', x.anio == 2024)):
            mm = m.to_numpy()
            filas.append({'etiqueta': etiqueta, 'quien': f'Modelo B {meta["version"]} · {nombre}', 'n': int(mm.sum()),
                          'positivos': y[mm].mean(), **metricas(y[mm], p[mm], (p[mm] >= umbral).astype(int))})
    t = pd.DataFrame(filas).round(3)
    destino = EXPORT / 'validacion_caldas_modelo_b.csv'
    t.to_csv(destino, index=False)
    print(t.to_string(index=False))
    print('Guardado en', destino)


if __name__ == '__main__':
    main()
