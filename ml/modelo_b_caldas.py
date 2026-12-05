"""Modelo B: prueba externa en Caldas y reentrenamiento con Bucaramanga + Tuluá + Caldas (mismas 10 variables).

Uso (desde la raíz del repo, con el entorno de ml/.venv; PYTHONUTF8=1 en Windows):
    ml/.venv/Scripts/python ml/modelo_b_caldas.py

Entradas:
- Bucaramanga (qzc7-jbg3) y Tuluá (dq2k-gub9) por la API de datos.gov.co (caché en data/ml_local/dengue_ml/cache).
- Caldas 2015-2024: "Dengue Surveillance Records from Caldas, Colombia (2015-2024)" (INS, SIVIGILA), zip en ml/data/
  (no se versiona). Trae síntomas y signos de alarma, pero no la clasificación final.
Salidas en data/ml_local/modelo_b_v7/: métricas, comparación y, si el modelo nuevo gana en validación, su ONNX y JSON.

Reglas:
- Mismas 10 variables y mismo orden que el modelo de la app (contrato 1): si se adopta, la app no cambia de código.
- La limpieza de Bucaramanga y Tuluá es la del cuaderno (se ejecutan sus funciones, leídas de modelos_dengue_colab_v4.ipynb).
- Etiqueta de Caldas: algún signo de alarma o dengue grave. Antes de usarla se mide en Bucaramanga cuánto coincide
  esa regla con la clasificación final del médico.
- Partición temporal en las tres fuentes. Modelo, hiperparámetros y umbral se eligen con la validación combinada;
  las pruebas se miran una sola vez, al final.
"""
from __future__ import annotations

import json
import re
import time
import zipfile
from pathlib import Path

import numpy as np
import optuna
import onnxruntime as ort
import pandas as pd
import requests
from skl2onnx import to_onnx
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (average_precision_score, brier_score_loss, f1_score, precision_recall_curve,
                             precision_score, recall_score, roc_auc_score)
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

RAIZ = Path(__file__).resolve().parents[1]
CACHE = RAIZ / 'data' / 'ml_local' / 'dengue_ml' / 'cache'
SALIDA = RAIZ / 'data' / 'ml_local' / 'modelo_b_v7'
APP = RAIZ / 'ml' / 'export'
RED_2 = APP / 'v7_local' / 'red_sintomas_2.0.0'   # la red 2.0.0 (desde el 5-dic, ml/export tiene la 7.0.0)
SEMILLA, TOKEN = 42, None
SINT = ['fiebre', 'cefalea', 'dolrretroo', 'malgias', 'artralgia', 'erupcionr', 'diarrea']
ALARMA = ['dolor_abdo', 'vomito', 'somnolenci', 'hipotensio', 'hepatomeg', 'hem_mucosa', 'hipotermia',
          'aum_hemato', 'caida_plaq', 'acum_liqui']
FEATS_B = SINT + ['dias_enfermedad', 'edad', 'sexo_f']
CALIDAD: list[dict] = []
optuna.logging.set_verbosity(optuna.logging.WARNING)

# mismo parche del cuaderno: skl2onnx pasa True/False donde ONNX espera 0/1 al exportar Gradient Boosting
import onnx.helper as _oh
if not getattr(_oh.make_attribute, 'parche_bool', False):
    _make_attribute_original = _oh.make_attribute

    def _make_attribute(key, value, *a, **k):
        if isinstance(value, (list, tuple)) and any(isinstance(v, (bool, np.bool_)) for v in value):
            value = [int(v) for v in value]
        return _make_attribute_original(key, value, *a, **k)
    _make_attribute.parche_bool = True
    _oh.make_attribute = _make_attribute


def funciones_del_cuaderno(nombres: list[str]) -> None:
    """Ejecuta aquí las funciones del cuaderno v4, para limpiar exactamente igual."""
    nb = json.loads((RAIZ / 'ml' / 'notebooks' / 'modelos_dengue_colab_v4.ipynb').read_text(encoding='utf-8'))
    codigo = '\n'.join(''.join(c['source']) for c in nb['cells'] if c['cell_type'] == 'code')
    for n in nombres:
        m = re.search(rf'^def {n}\(.*?(?=^\S)', codigo, re.S | re.M)
        assert m, n
        exec(m.group(0), globals())


funciones_del_cuaderno(['socrata', 'registrar', 'clasificar', 'edad_anios', 'limpiar_ficha', 'quitar_anios_una_clase',
                        'metricas', 'umbral_recall', 'regla_ops'])


def caldas() -> pd.DataFrame:
    ruta = next((RAIZ / 'ml' / 'data').glob('Dengue Surveillance*/*.zip'))
    z = zipfile.ZipFile(ruta)
    d = pd.read_csv(z.open(next(n for n in z.namelist() if n.endswith('.csv'))), dtype=str, encoding='utf-8',
                    sep=None, engine='python')
    nombres = {'FIEBRE': 'fiebre', 'CEFALEA': 'cefalea', 'DOLOR_RETROCULAR': 'dolrretroo', 'MIALGIA': 'malgias',
               'ARTRALGIA': 'artralgia', 'ERUPCION_CUT': 'erupcionr', 'DIARREA': 'diarrea',
               'DOLOR_ABDOMINAL': 'dolor_abdo', 'VOMITO': 'vomito', 'SOMNOLENCIA': 'somnolenci',
               'HIPOTENSION': 'hipotensio', 'HEPTOMEGALIA': 'hepatomeg', 'HEMORRAGIA_MUCOSA': 'hem_mucosa',
               'HIPOTERMIA': 'hipotermia', 'CAIDA_PLAQUETAS': 'caida_plaq', 'ACUMULACION_LIQUIDOS': 'acum_liqui',
               # la columna se llama "aumento de hematomas", pero es la casilla de aumento del hematocrito de la ficha
               'AUMENTO_HEMATOMAS': 'aum_hemato'}
    out = pd.DataFrame({v: d[k].astype(str).str.strip().str.upper().map({'SI': 1.0, 'NO': 0.0}) for k, v in nombres.items()})
    invalidos = int(sum((d[k].notna() & out[v].isna()).sum() for k, v in nombres.items()))
    registrar('Caldas', 'síntoma o signo con valor distinto de SI/NO', invalidos, 'se deja vacío')
    dias = pd.to_numeric(d['TIEMPO DE CONSULTA'], errors='coerce')      # días entre el inicio de síntomas y la consulta
    registrar('Caldas', 'días de enfermedad negativos o > 30', int((dias.notna() & ~dias.between(0, 30)).sum()), 'se dejan vacíos')
    out['dias_enfermedad'] = dias.where(dias.between(0, 30))
    out['edad'] = pd.to_numeric(d['EDAD'], errors='coerce')
    out['sexo_f'] = d['SEXO'].astype(str).str.upper().str[0].map({'F': 1.0, 'M': 0.0})
    out['anio'] = pd.to_numeric(d[next(c for c in d.columns if c.startswith('A') and c.endswith('O') and len(c) == 3)],
                                errors='coerce')
    out['hosp'] = d['HOSPITALIZADO'].astype(str).str.upper().str.strip().map({'SI': 1, 'NO': 0})
    out['grave'] = d['EVENTO'].astype(str).str.upper().str.contains('GRAVE')
    out['y'] = ((out[ALARMA].fillna(0).max(axis=1) == 1) | out.grave).astype(int)
    out['fuente'] = 'Caldas'
    dup = out.duplicated()
    registrar('Caldas', 'filas iguales en todas las variables usadas', int(dup.sum()),
              'se conservan: sin identificador no se sabe si son la misma persona')
    return out.reset_index(drop=True)


def etiqueta_aproximada(d: pd.DataFrame) -> pd.Series:
    return ((d[ALARMA].fillna(0).max(axis=1) == 1) | (d.clase == 3)).astype(int)


def hgb(p: dict) -> HistGradientBoostingClassifier:
    return HistGradientBoostingClassifier(learning_rate=p['lr'], max_leaf_nodes=p['hojas'], min_samples_leaf=p['min_hoja'],
                                          l2_regularization=p['l2'], max_iter=p['iters'], class_weight=p['cw'],
                                          early_stopping=False, random_state=SEMILLA,
                                          # cada síntoma solo puede subir la probabilidad: sin esto, una ficha con todos los
                                          # síntomas en "no" (en los datos, casi siempre fichas graves mal llenadas) daba 0,7
                                          monotonic_cst=[1] * len(SINT) + [0, 0, 0])


def lr_modelo() -> Pipeline:
    return Pipeline([('imp', SimpleImputer(strategy='median', add_indicator=True)), ('esc', StandardScaler()),
                     ('m', LogisticRegression(max_iter=2000, class_weight='balanced'))])


class ModeloApp:
    """El ONNX que usa hoy la app (modelo_sintomas 2.0.0)."""
    def __init__(self):
        self.meta = json.loads((RED_2.parent / (RED_2.name + '.json')).read_text(encoding='utf-8'))
        self.s = ort.InferenceSession(str(RED_2.parent / (RED_2.name + '.onnx')), providers=['CPUExecutionProvider'])
        self.entrada = self.meta.get('entrada_onnx') or self.s.get_inputs()[0].name

    def predict_proba(self, X):
        p = np.asarray(self.s.run(None, {self.entrada: X.astype(np.float32)})[-1])
        return p if p.ndim == 2 and p.shape[1] == 2 else np.c_[1 - p.ravel(), p.ravel()]


class Combinado:
    """Lo mejor de los dos: w × red de la app (menos falsas alarmas) + (1 - w) × Gradient Boosting (ordena mejor)."""
    def __init__(self, red: ModeloApp, gb, w: float):
        self.red, self.gb, self.w = red, gb, w

    def predict_proba(self, X):
        return self.w * self.red.predict_proba(X) + (1 - self.w) * self.gb.predict_proba(X)


def onnx_combinado(gb_onx, w: float):
    """Un solo ONNX: entrada X → red de la app y Gradient Boosting → probabilities = w·red + (1-w)·GB."""
    import onnx
    from onnx import TensorProto, compose, helper, numpy_helper
    red = onnx.load(str(RED_2.parent / (RED_2.name + '.onnx')))
    a, b = compose.add_prefix(gb_onx, 'gb_'), compose.add_prefix(red, 'red_')
    sal_gb = 'gb_' + next(o.name for o in gb_onx.graph.output if o.name.startswith('prob'))
    sal_red = 'red_' + red.graph.output[-1].name
    nodos = [helper.make_node('Identity', ['X'], [a.graph.input[0].name]),
             helper.make_node('Identity', ['X'], [b.graph.input[0].name]),
             *a.graph.node, *b.graph.node,
             helper.make_node('Mul', [sal_red, 'peso_red'], ['p_red']),
             helper.make_node('Mul', [sal_gb, 'peso_gb'], ['p_gb']),
             helper.make_node('Add', ['p_red', 'p_gb'], ['probabilities'])]
    pesos = [numpy_helper.from_array(np.array(w, np.float32), 'peso_red'),
             numpy_helper.from_array(np.array(1 - w, np.float32), 'peso_gb')]
    g = helper.make_graph(nodos, 'modelo_sintomas_combinado',
                          [helper.make_tensor_value_info('X', TensorProto.FLOAT, [None, len(FEATS_B)])],
                          [helper.make_tensor_value_info('probabilities', TensorProto.FLOAT, [None, 2])],
                          [*a.graph.initializer, *b.graph.initializer, *pesos])
    ops = {}
    for o in [*gb_onx.opset_import, *red.opset_import]:
        ops[o.domain] = max(ops.get(o.domain, 0), o.version)
    m = helper.make_model(g, opset_imports=[helper.make_opsetid(d, v) for d, v in ops.items()])
    m.ir_version = min(gb_onx.ir_version, red.ir_version)
    onnx.checker.check_model(m)
    return m


def umbral_f1(y, p, recall_min: float = 0.80) -> float:
    """Umbral con el mejor F1 entre los que mantienen la sensibilidad >= recall_min (en validación)."""
    prec, rec, u = precision_recall_curve(y, p)
    f1 = 2 * prec[:-1] * rec[:-1] / np.maximum(prec[:-1] + rec[:-1], 1e-9)
    f1[rec[:-1] < recall_min] = -1
    return float(u[int(np.argmax(f1))])


def casos_sinteticos(n: int = 20, semilla: int = 7) -> np.ndarray:
    """Casos de prueba inventados (síntomas 0/1, días 1-10, edad 0-85, sexo 0/1); la mitad con algún "no sé" (NaN)."""
    r = np.random.default_rng(semilla)
    X = np.column_stack([r.integers(0, 2, (n, len(SINT))), r.integers(1, 11, n), r.integers(0, 86, n),
                         r.integers(0, 2, n)]).astype(np.float32)
    for i in range(n // 2):
        X[i, r.choice(X.shape[1], size=r.integers(1, 4), replace=False)] = np.nan
    return X


def bootstrap_dif(y, p_a, p_b, n=500):
    """IC 95 % de PR-AUC(a) - PR-AUC(b) remuestreando fichas."""
    r = np.random.default_rng(SEMILLA)
    v = []
    for _ in range(n):
        i = r.integers(0, len(y), len(y))
        if y[i].min() != y[i].max():
            v.append(average_precision_score(y[i], p_a[i]) - average_precision_score(y[i], p_b[i]))
    return np.percentile(v, [2.5, 97.5])


def main() -> None:
    SALIDA.mkdir(parents=True, exist_ok=True)
    CACHE.mkdir(parents=True, exist_ok=True)
    t0 = time.time()
    buc = quitar_anios_una_clase(limpiar_ficha(socrata('qzc7-jbg3', 'bucaramanga'), 'Bucaramanga'))
    tul = quitar_anios_una_clase(limpiar_ficha(socrata('dq2k-gub9', 'tulua'), 'Tuluá'))
    cal = caldas()

    # ---- 1. ¿La etiqueta de Caldas (algún signo de alarma o grave) se parece a la clasificación final?
    acuerdo = {}
    for d in (buc, tul):
        aprox = etiqueta_aproximada(d)
        acuerdo[d.fuente.iloc[0]] = {'coincidencia': float((aprox == d.y).mean()), 'sensibilidad': float(aprox[d.y == 1].mean()),
                                     'especificidad': float(1 - aprox[d.y == 0].mean())}
    print('Etiqueta aproximada frente a la clasificación final:', json.dumps(acuerdo, indent=1))
    print('Caldas por año:', cal.groupby('anio').y.agg(['size', 'mean']).round(2).to_dict('index'))

    # ---- 2. Particiones (temporales)
    trB, vaB, teB = (buc.anio <= 2022).values, (buc.anio == 2023).values, (buc.anio >= 2024).values
    orden = tul.fec_not.rank(method='first').values
    ad = orden <= 0.15 * len(tul)
    sub = np.random.default_rng(SEMILLA).random(len(tul)) < 0.8
    adT, avT, teT = ad & sub, ad & ~sub, ~ad                       # igual que el cuaderno (modelo de la app)
    trC, vaC, teC = (cal.anio <= 2022).values, (cal.anio == 2023).values, (cal.anio == 2024).values
    X = {n: d[FEATS_B].to_numpy(np.float32) for n, d in (('B', buc), ('T', tul), ('C', cal))}
    Y = {'B': buc.y.values, 'T': tul.y.values, 'C': cal.y.values}
    X_tr = np.vstack([X['B'][trB], X['T'][adT], X['C'][trC]]); y_tr = np.r_[Y['B'][trB], Y['T'][adT], Y['C'][trC]]
    X_va = np.vstack([X['B'][vaB], X['T'][avT], X['C'][vaC]]); y_va = np.r_[Y['B'][vaB], Y['T'][avT], Y['C'][vaC]]
    pruebas = {'Bucaramanga 2024+': (X['B'][teB], Y['B'][teB], buc[teB]),
               'Tuluá (85 % más reciente)': (X['T'][teT], Y['T'][teT], tul[teT]),
               'Caldas 2024': (X['C'][teC], Y['C'][teC], cal[teC]),
               'Caldas 2015-2024 (solo vale para el modelo de la app: el nuevo entrenó con años previos)': (X['C'], Y['C'], cal)}
    print(f'Entrenamiento {len(y_tr):,} ({y_tr.mean():.0%} con signos) · validación {len(y_va):,} ({y_va.mean():.0%}) · '
          + ' · '.join(f'{k} {len(v[1]):,} ({v[1].mean():.0%})' for k, v in pruebas.items()))

    # ---- 3. Candidatos (todos con las 10 variables del contrato 1)
    def objetivo(trial):
        p = {'lr': trial.suggest_float('lr', 0.01, 0.2, log=True), 'hojas': trial.suggest_int('hojas', 4, 63, log=True),
             'min_hoja': trial.suggest_int('min_hoja', 10, 400, log=True), 'l2': trial.suggest_float('l2', 1e-3, 30, log=True),
             'iters': trial.suggest_int('iters', 50, 600, step=50), 'cw': trial.suggest_categorical('cw', [None, 'balanced'])}
        return average_precision_score(y_va, hgb(p).fit(X_tr, y_tr).predict_proba(X_va)[:, 1])
    est = optuna.create_study(direction='maximize', sampler=optuna.samplers.TPESampler(seed=SEMILLA))
    est.optimize(objetivo, n_trials=40)
    PAR = est.best_params
    candidatos = {'Modelo de la app 2.0.0 (red, Tuluá)': ModeloApp(),
                  'Gradient Boosting 3 fuentes': hgb(PAR).fit(X_tr, y_tr),
                  'Regresión logística 3 fuentes': lr_modelo().fit(X_tr, y_tr)}
    sin_caldas = np.r_[np.ones(trB.sum() + adT.sum(), bool), np.zeros(trC.sum(), bool)]
    candidatos['Gradient Boosting sin Caldas (control)'] = hgb(PAR).fit(X_tr[sin_caldas], y_tr[sin_caldas])
    print('Hiperparámetros elegidos en validación:', PAR)
    # lo mejor de los dos: peso de la red elegido con la PR-AUC de la validación (la prueba no se mira)
    red, gb = candidatos['Modelo de la app 2.0.0 (red, Tuluá)'], candidatos['Gradient Boosting 3 fuentes']
    p_red_va, p_gb_va = red.predict_proba(X_va)[:, 1], gb.predict_proba(X_va)[:, 1]
    pr_w = {round(w, 2): average_precision_score(y_va, w * p_red_va + (1 - w) * p_gb_va) for w in np.linspace(0, 1, 21)}
    W = max(pr_w, key=pr_w.get)
    print('PR-AUC de validación por peso de la red:', {k: round(v, 4) for k, v in pr_w.items()}, '→ w =', W)
    COMB = f'Combinado red {W:.2f} + GB {1 - W:.2f}'
    candidatos[COMB] = Combinado(red, gb, W)
    # la otra forma de juntarlos: el orden del GB con la misma carga de "consulta hoy" que hoy tiene la app
    GB_CARGA = 'GB con la carga de alertas de la app'
    candidatos[GB_CARGA] = Combinado(red, gb, 0.0)
    carga_app = float((p_red_va >= red.meta['umbrales']['prioridad_hoy']).mean())

    # ---- 4. Elección y umbral con la validación combinada; la prueba se mira una vez
    filas, umbrales, pv_ = [], {}, {}
    for nombre, m in candidatos.items():
        pv = m.predict_proba(X_va)[:, 1]
        pv_[nombre] = pv
        if isinstance(m, ModeloApp):
            u = float(m.meta['umbrales']['prioridad_hoy'])
        elif nombre == GB_CARGA:            # mismo % de "consulta hoy" que la app en validación
            u = float(np.quantile(pv, 1 - carga_app))
        elif isinstance(m, Combinado):      # menos falsas alarmas: mejor F1 con sensibilidad >= 0,80 en validación
            u = umbral_f1(y_va, pv, 0.80)
        else:
            u = umbral_recall(y_va, pv, meta=0.85)
        umbrales[nombre] = u
        val = {'PR-AUC val': average_precision_score(y_va, pv), 'ROC-AUC val': roc_auc_score(y_va, pv), 'umbral': u}
        for conj, (Xt, yt, _) in pruebas.items():
            p = m.predict_proba(Xt)[:, 1]
            filas.append({'modelo': nombre, 'conjunto': conj} | val | metricas(yt, (p >= u).astype(int), p))
    for conj, (_, yt, d) in pruebas.items():
        filas.append({'modelo': 'Regla grupos de riesgo OPS', 'conjunto': conj} | metricas(yt, regla_ops(d)))
    tabla = pd.DataFrame(filas)
    nuevos = [k for k in candidatos if not k.startswith('Modelo de la app') and 'control' not in k]
    MEJOR = max(nuevos, key=lambda k: average_precision_score(y_va, pv_[k]))
    if MEJOR in ('Gradient Boosting 3 fuentes', COMB) and W == 0:
        # el orden del GB es el mejor (la red no suma con ningún peso); de la red se toma su carga de "consulta hoy"
        MEJOR = GB_CARGA
    app = 'Modelo de la app 2.0.0 (red, Tuluá)'
    print(f'\nElegido en validación: {MEJOR} (PR-AUC val {average_precision_score(y_va, pv_[MEJOR]):.3f} '
          f'frente a {average_precision_score(y_va, pv_[app]):.3f} del modelo de la app)')
    pd.set_option('display.width', 250); pd.set_option('display.max_columns', 30)
    cols = ['modelo', 'PR-AUC val', 'umbral', 'recall', 'precisión', 'F1', 'falsas alarmas (%)', 'PR-AUC', 'ROC-AUC', 'Brier']
    for conj in pruebas:
        print(f'\n== {conj}')
        print(tabla[tabla.conjunto == conj][cols].round(3).to_string(index=False))
    dif = {}
    for conj, (Xt, yt, _) in pruebas.items():
        lo, hi = bootstrap_dif(yt, candidatos[MEJOR].predict_proba(Xt)[:, 1], candidatos[app].predict_proba(Xt)[:, 1])
        dif[conj] = (round(float(lo), 3), round(float(hi), 3))
    print('\nIC 95 % de la diferencia de PR-AUC (elegido - app):', dif)
    tabla.to_csv(SALIDA / 'metricas_modelo_b_v7.csv', index=False)

    # ---- 4b. Metas vigentes (ml/metas_rendimiento.md): F1 frente a la regla OPS con intervalo, y seguridad del recorrido
    #      completo: signos de alarma que pregunta la app -> urgencias; luego modelo (consulta hoy) y ajuste por edad.
    alarma_app = ['dolor_abdo', 'vomito', 'hem_mucosa', 'somnolenci', 'hipotensio', 'acum_liqui']
    seguridad = []
    r = np.random.default_rng(SEMILLA)
    for conj, (Xt, yt, d) in pruebas.items():
        ops = regla_ops(d)
        hosp = d['hosp'] if 'hosp' in d else pd.to_numeric(d.get('pac_hos_'), errors='coerce').eq(1).astype(int)
        grave = d['grave'] if 'grave' in d else (d.clase == 3)
        urg = (d[alarma_app].fillna(0).max(axis=1) == 1).values
        edad = d.edad.values
        for nombre in dict.fromkeys((app, 'Gradient Boosting 3 fuentes', COMB, GB_CARGA, MEJOR)):
            if 'solo vale' in conj and nombre != app:
                continue
            p = candidatos[nombre].predict_proba(Xt)[:, 1]
            pred = (p >= umbrales[nombre]).astype(int)
            difs = []
            for _ in range(500):
                i = r.integers(0, len(yt), len(yt))
                difs.append(f1_score(yt[i], pred[i]) - f1_score(yt[i], ops[i]))
            hoy = urg | (pred == 1) | (edad < 1) | (edad > 65)
            seguridad.append({'conjunto': conj, 'modelo': nombre, 'F1 - F1 OPS': f1_score(yt, pred) - f1_score(yt, ops),
                              'IC95 bajo': np.percentile(difs, 2.5), 'IC95 alto': np.percentile(difs, 97.5),
                              'hospitalizados': int(hosp.sum()),
                              '% hospitalizados a urgencias o consulta hoy': 100 * hoy[hosp.values == 1].mean(),
                              '% graves a urgencias o consulta hoy': 100 * hoy[grave.values].mean() if grave.sum() else np.nan,
                              '% de todas las fichas a urgencias o consulta hoy': 100 * hoy.mean()})
    seg = pd.DataFrame(seguridad)
    print('\nMetas vigentes del Modelo B (F1 frente a OPS con intervalo; seguridad del recorrido >= 90 %):')
    print(seg.round(3).to_string(index=False))
    seg.to_csv(SALIDA / 'metas_modelo_b_v7.csv', index=False)
    pd.DataFrame(CALIDAD).to_csv(SALIDA / 'reporte_calidad_b_v7.csv', index=False)

    # ---- 5. Exportar el elegido (mismo contrato que la app), con casos de prueba que incluyen faltantes
    m = candidatos[MEJOR]
    Xs = casos_sinteticos()  # casos inventados: ninguna fila de los microdatos sale en los casos de prueba
    m_skl = m.gb if isinstance(m, Combinado) else m
    final = m_skl.steps[-1][1] if isinstance(m_skl, Pipeline) else m_skl
    onx = to_onnx(m_skl, Xs[:1], options={id(final): {'zipmap': False}}, target_opset={'': 17, 'ai.onnx.ml': 3})
    if isinstance(m, Combinado) and m.w > 0:
        onx = onnx_combinado(onx, m.w)
    ruta = SALIDA / 'modelo_sintomas_v7.onnx'
    ruta.write_bytes(onx.SerializeToString())
    s = ort.InferenceSession(str(ruta), providers=['CPUExecutionProvider'])
    p_onnx = np.asarray(s.run(None, {s.get_inputs()[0].name: Xs})[-1])[:, 1]
    dif_onnx = float(np.abs(p_onnx - m.predict_proba(Xs)[:, 1]).max())
    print(f'{ruta.name}: {ruta.stat().st_size / 1e6:.2f} MB · diferencia ONNX vs scikit-learn {dif_onnx:.1e} (con faltantes)')
    claves = ['recall', 'precisión', 'F1', 'PR-AUC', 'ROC-AUC', 'Brier']
    fila = lambda conj: {k: round(float(tabla[(tabla.modelo == MEJOR) & (tabla.conjunto == conj)].iloc[0][k]), 4) for k in claves}
    meta = {'nombre': 'modelo_sintomas', 'version': '7.0.0', 'modelo': MEJOR, 'entrada_onnx': s.get_inputs()[0].name,
            'variables': FEATS_B, 'codificacion': ModeloApp().meta.get('codificacion'),
            'salida': 'probabilidades[:, 1] = caso con signos de alarma o grave',
            'umbrales': {'prioridad_hoy': round(umbrales[MEJOR], 4)},
            'criterio_umbral': ('mismo % de "consulta hoy" que el modelo 2.0.0 de la app' if MEJOR == GB_CARGA else
                                'mejor F1 con sensibilidad >= 0,80' if isinstance(m, Combinado) else 'sensibilidad 0,85')
                               + ' en la validación combinada (Bucaramanga 2023, validación de Tuluá, Caldas 2023)',
            'peso_red_app': m.w if isinstance(m, Combinado) else None,
            'datos': 'Bucaramanga <=2022 (sin 2017-2020), 15 % más antiguo de Tuluá y Caldas <=2022; Caldas con etiqueta '
                     'aproximada (algún signo de alarma o dengue grave)',
            'hiperparametros': PAR, 'uso': 'solo si NO hay signos de alarma; las reglas OPS van primero. No es diagnóstico.',
            'metricas_test_bucaramanga': fila('Bucaramanga 2024+'), 'metricas_tulua_prueba': fila('Tuluá (85 % más reciente)'),
            'metricas_test_caldas_2024': fila('Caldas 2024')}
    (SALIDA / 'modelo_sintomas_v7.json').write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding='utf-8')
    (SALIDA / 'casos_prueba_sintomas_v7.json').write_text(json.dumps(
        [{'x': [None if np.isnan(v) else float(v) for v in f], 'p_esperada': float(p)} for f, p in zip(Xs, p_onnx)], indent=1))
    (SALIDA / 'resumen_b_v7.json').write_text(json.dumps({'elegido': MEJOR, 'acuerdo_etiqueta': acuerdo, 'ic_dif_pr_auc': dif,
                                                          'diferencia_onnx': dif_onnx}, ensure_ascii=False, indent=1))
    print(f'Listo en {time.time() - t0:.0f} s · salidas en {SALIDA}')


if __name__ == '__main__':
    main()
