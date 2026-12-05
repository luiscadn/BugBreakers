"""Calcula las metas reformuladas (ml/metas_rendimiento.md) desde los archivos que exporta la corrida.

Uso (desde la raíz del repo):  python ml/metas_reformuladas.py
Escribe ml/export/v4_local/metas_reformuladas.csv e imprime la tabla. Ninguna cifra se escribe a mano: cada fila dice
de qué archivo sale. Las metas comparan contra una referencia (canal endémico, regla OPS, el promedio de brotes) o usan
métricas que no dependen de la proporción de brotes del periodo.
"""
import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.metrics import roc_auc_score

RAIZ = Path(__file__).resolve().parents[1]
EXP = RAIZ / 'ml' / 'export'
V4 = EXP / 'v4_local'
CANAL_T = 'Canal endémico, semana t (lo que se hace hoy)'
CANAL_REZ = 'Canal endémico con rezago t-2 (mismo dato que el modelo)'
SEMILLA, N_BOOT = 42, 1000


def leer(nombre):
    return pd.read_csv(V4 / nombre)


def fila(modelo, meta, criterio, conjunto, valor, referencia, cumple, fuente):
    return {'modelo': modelo, 'meta': meta, 'criterio': criterio, 'conjunto': conjunto, 'valor': valor,
            'referencia': referencia, 'cumple': cumple, 'fuente': fuente}


def auc_por_municipio(df, prob, y):
    """ROC-AUC con intervalo del 95 % remuestreando municipios enteros."""
    cods = df.cod_divipola.unique()
    grupos = {c: np.where(df.cod_divipola.values == c)[0] for c in cods}
    rng = np.random.default_rng(SEMILLA)
    aucs = []
    for _ in range(N_BOOT):
        idx = np.concatenate([grupos[c] for c in rng.choice(cods, len(cods), replace=True)])
        if len(np.unique(y[idx])) == 2:
            aucs.append(roc_auc_score(y[idx], prob[idx]))
    return roc_auc_score(y, prob), np.percentile(aucs, 2.5), np.percentile(aucs, 97.5)


def main():
    meta_c = json.loads((EXP / 'modelo_riesgo_conectado.json').read_text(encoding='utf-8'))
    pol = (meta_c.get('politica_alerta') or {}).get('nombre')
    nombre_c = f"Conectado {meta_c['version']}"
    fila_anid = f'Conectado · {pol}' if pol else 'Conectado 4.1 · "medio" (sensibilidad 85 %)'
    filas = []

    # ---- Modelo A conectado
    boot = leer('bootstrap_validacion_modelo_a.csv')
    b = boot[(boot.alternativa == fila_anid) & (boot['frente a'] == CANAL_REZ) & (boot['métrica'] == 'F1')].iloc[0]
    filas.append(fila(nombre_c, '1 · Le gana al canal con el mismo dato', 'diferencia de F1 > 0 con IC 95 % por encima de 0',
                      'validación anidada', f"{b.diferencia:+.3f} [{b['IC 95 % inf']:.3f}; {b['IC 95 % sup']:.3f}]",
                      'canal con rezago t-2', bool(b['IC 95 % inf'] > 0), 'bootstrap_validacion_modelo_a.csv'))

    anid = leer('validacion_anidada_modelo_a.csv').set_index('alternativa')
    pols = leer('politicas_alerta_modelo_a.csv')
    p_te = pols[(pols.conjunto.str.startswith('prueba')) & (pols['política'] == pol)].iloc[0] if pol else None
    ant = leer('anticipacion_comparacion_modelo_a.csv')
    ant_rez_te = ant[(ant.conjunto.str.startswith('prueba')) & (ant.alternativa == CANAL_REZ)].iloc[0]
    av = '% brotes avisados ≥2 sem.'
    for conj, mod, ref in [('validación anidada', anid.loc[fila_anid, av], anid.loc[CANAL_REZ, av]),
                           ('prueba 2023-2024', p_te[av], ant_rez_te[av])]:
        filas.append(fila(nombre_c, '2 · Avisa antes', 'brotes avisados con ≥ 2 semanas: al menos el doble que el canal con rezago',
                          conj, f'{mod:.1f} %', f'{ref:.1f} %', bool(mod >= 2 * ref),
                          'validacion_anidada / politicas_alerta / anticipacion_comparacion'))

    comp = leer('comparacion_justa_modelo_a.csv')
    con = comp[comp.alternativa.str.startswith('Conectado 4.1 · "medio"')].set_index('conjunto')
    siempre = comp[comp.alternativa == 'Alertar siempre'].set_index('conjunto')
    for conj in con.index:
        filas.append(fila(nombre_c, '3 · Distingue riesgo de no riesgo', 'ROC-AUC ≥ 0,85 (no depende de la proporción de brotes)',
                          conj, f"{con.loc[conj, 'ROC-AUC']:.3f}", '0,50 = azar', bool(con.loc[conj, 'ROC-AUC'] >= 0.85),
                          'comparacion_justa_modelo_a.csv'))

    for conj, r in [('validación anidada', anid.loc[fila_anid]), ('prueba 2023-2024', p_te)]:
        filas.append(fila(nombre_c, '4 · Sensibilidad con pocos falsos positivos', 'sensibilidad ≥ 0,80 y falsos positivos ≤ 30 %',
                          conj, f"{r['recall']:.3f} y {r['falsas alarmas (%)']:.1f} %", '–',
                          bool(r['recall'] >= 0.80 and r['falsas alarmas (%)'] <= 30), 'validacion_anidada / politicas_alerta'))
        filas.append(fila(nombre_c, '5 · Costo para la secretaría', '≤ 6 semanas de falsa alarma por municipio al año',
                          conj, f"{r['sem. falsa alarma por mpio-año']:.2f}", '–', bool(r['sem. falsa alarma por mpio-año'] <= 6),
                          'validacion_anidada / politicas_alerta'))

    for conj in con.index:
        prev = siempre.loc[conj, 'precisión']
        bss = 1 - con.loc[conj, 'Brier'] / (prev * (1 - prev))
        filas.append(fila(nombre_c, '6 · Probabilidades útiles', 'índice de habilidad de Brier > 0 frente a predecir siempre el promedio',
                          conj, f'{bss:.2f}', f'promedio de brotes {prev:.1%}', bool(bss > 0), 'comparacion_justa_modelo_a.csv'))

    bt = pd.read_csv(EXP / 'backtest_conectado_2023_2024.csv')
    prev = bt.brote_t2_t4.mean()
    alto, bajo = bt[bt.nivel == 'alto'].brote_t2_t4.mean() / prev, bt[bt.nivel == 'bajo'].brote_t2_t4.mean() / prev
    filas.append(fila(nombre_c, '7 · Niveles que separan', '"alto" ≥ 1,25 veces el promedio de brotes y "bajo" ≤ 0,5 veces',
                      'prueba 2023-2024', f'alto {alto:.2f}× · bajo {bajo:.2f}×', f'promedio {prev:.1%}',
                      bool(alto >= 1.25 and bajo <= 0.5), 'backtest_conectado_2023_2024.csv'))

    fase = leer('fase_nacional_modelo_a.csv')
    anios = fase[(fase.modelo == 'conectado 4.1 (X1)') & fase.conjunto.str.match(r'validación anidada \d{4}')]
    x9 = leer('metricas_por_anio_tamano_modelo_a.csv')
    gana = []
    for _, r in anios.iterrows():
        anio = r.conjunto[-4:]
        ref = x9[(x9.corte == 'año') & (x9.grupo.astype(str) == anio) & (x9.alternativa == CANAL_REZ)].F1.iloc[0]
        gana.append((anio, r.F1 >= ref))
    n = sum(g for _, g in gana)
    filas.append(fila(nombre_c, '8 · Estable entre años', 'F1 no menor que el canal con rezago en al menos 4 de 5 años',
                      'validación anidada por año', f'{n} de {len(gana)}', 'pierde en ' + (', '.join(a for a, g in gana if not g) or 'ninguno'),
                      bool(n >= 4), 'fase_nacional_modelo_a.csv (política final) y metricas_por_anio_tamano_modelo_a.csv'))

    # ---- Modelo A base (el de la app sin internet)
    meta_b = json.loads((EXP / 'modelo_riesgo.json').read_text(encoding='utf-8'))
    bb = pd.read_csv(EXP / 'backtest_2023_2024.csv', dtype={'cod_divipola': str})
    auc, lo, hi = auc_por_municipio(bb, bb.probabilidad.to_numpy(), bb.brote_t2_t4.to_numpy())
    filas.append(fila(f"Base {meta_b['version']} (app)", 'Ordena mejor que el azar (no es una alerta)',
                      'ROC-AUC > 0,5 con IC 95 % por encima de 0,5', 'prueba 2023-2024', f'{auc:.3f} [{lo:.3f}; {hi:.3f}]',
                      '0,50 = azar', bool(lo > 0.5), 'backtest_2023_2024.csv (remuestreo por municipio)'))

    # ---- Modelo B
    meta_s = json.loads((EXP / 'modelo_sintomas.json').read_text(encoding='utf-8'))
    mm = pd.read_csv(EXP / 'metricas_modelos.csv')
    ops = mm[(mm.modelo == 'Regla grupos de riesgo OPS') & (mm.conjunto == 'Tuluá (externa)')].iloc[0]
    tu = meta_s['metricas_tulua_prueba']
    filas.append(fila(f"Síntomas {meta_s['version']} (app)", 'Aporta frente a la regla OPS',
                      'diferencia de F1 > 0 con IC 95 % por encima de 0', 'Tuluá (externa)',
                      f"F1 {tu['F1']:.3f} · sensibilidad {tu['recall']:.3f}", f"OPS: F1 {ops.F1:.3f} · sensibilidad {ops.recall:.3f}",
                      'sin intervalo: hay que calcularlo con las fichas', 'modelo_sintomas.json y metricas_modelos.csv'))
    filas.append(fila('Recorrido de síntomas (reglas + modelo)', 'Seguridad', '≥ 90 % de los casos graves u hospitalizados en '
                      '"urgencias" o "consulta hoy"', 'fichas reales', 'sin medir', '–', 'sin medir',
                      'pendiente: validación retrospectiva con fichas'))

    t = pd.DataFrame(filas)
    t.to_csv(V4 / 'metas_reformuladas.csv', index=False)
    pd.set_option('display.width', 250)
    pd.set_option('display.max_colwidth', 70)
    print(t.drop(columns='fuente').to_string(index=False))


if __name__ == '__main__':
    main()
