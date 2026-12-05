# Experimentos de mejora sobre el cuaderno v4. Se agregan como celdas al final con:
#   ml/.venv/Scripts/python ml/correr_notebook_local.py ml/notebooks/modelos_dengue_colab_v4.ipynb --extra ml/experimentos_v4_mejoras.py
# Cada bloque "# %%" es una celda. Usa las variables que deja el cuaderno (D, D4, res4, PAR_BASE, PAR_CON, cand_b...).
# La prueba 2023-2024 ya se miró varias veces: estas cifras sirven para comparar alternativas, no como prueba limpia.

# %% X1 · Variable nueva: límite del canal en las semanas que se predicen (t+2 a t+4)
# La etiqueta es "casos > límite del canal" en t+2..t+4. Ese límite sale de los 5 años anteriores, así que se conoce
# de antemano (en la app iría en el paquete del municipio: 53 valores por año). Sin él, el modelo no sabe que en
# 2023-2024 el canal quedó bajo por 2020-2021 y que por eso casi todo cuenta como brote.
g = D.groupby('cod_mpio')
lim_fut = pd.concat([g.limite.shift(-k) for k in (2, 3, 4)], axis=1)
D['log_lim_fut_min'] = np.log1p(lim_fut.min(axis=1))
D['log_lim_fut_max'] = np.log1p(lim_fut.max(axis=1))
D['lim_fut_bajo3'] = (lim_fut.min(axis=1) < 3).astype(float).where(lim_fut.notna().all(axis=1))  # entonces manda la regla de 3 casos
D['log_lim_vs_hist'] = D.log_lim_fut_min - D.log_casos_hist_semana          # canal bajo frente a lo típico de la semana
D['brecha_fut_rez'] = D.log_casos_rez - D.log_lim_fut_min                    # conectado: casos recientes frente al límite futuro
D['brecha_fut_4s_rez'] = np.log1p(np.expm1(D.log_casos_4s_rez) / 4) - D.log_lim_fut_min
X_BASE = ['log_lim_fut_min', 'log_lim_fut_max', 'lim_fut_bajo3', 'log_lim_vs_hist']
X_CON = X_BASE + ['brecha_fut_rez', 'brecha_fut_4s_rez']

D4_original = D4
D4 = D[(D.anio >= 2012) & D.y.notna()].dropna(subset=FEATS_A).reset_index(drop=True)
D4['y'] = D4.y.astype(int)
assert len(D4) == len(D4_original) and (D4.y.values == y4).all(), 'las filas deben ser las mismas que en la v4'
print('Faltantes en las variables nuevas:', D4[X_CON].isna().mean().round(3).to_dict())

t0 = time.time()
PAR_BASE_X, cv_bx = buscar(FEATS_A4 + X_BASE, n_trials=20)
PAR_CON_X, cv_cx = buscar(FEATS_C4 + X_CON, n_trials=20)
print(f'Optuna X1: {time.time() - t0:.0f} s · PR-AUC val media base {cv_bx:.3f} (v4 {cv_base:.3f}) · conectado {cv_cx:.3f} (v4 {cv_con:.3f})')
res_x = {'base v4 + límite futuro': evaluar_a('base v4 + límite futuro', FEATS_A4 + X_BASE, PAR_BASE_X),
         'conectado v4 + límite futuro': evaluar_a('conectado v4 + límite futuro', FEATS_C4 + X_CON, PAR_CON_X)}
display(pd.DataFrame([r['fila'] for r in list(res4.values()) + list(res_x.values())]).round(3))

# %% X2 · Cómo fijar el umbral sin mirar la prueba
# v4 usa el 35 % de falsos positivos sobre las predicciones fuera de muestra de todos los años de validación.
# Alternativas: solo el año de validación más reciente (2022, el más parecido a la prueba) y una meta de sensibilidad.
def umbrales_alternativos(r):
    oof, ok = r['oof'], ~np.isnan(r['oof'])
    rec = ok & (anios4 == max(VAL_ANIOS))
    return {'FP 35 % · todos los años de validación (v4)': umbral_fp(y4[ok], oof[ok], FP_MAX),
            f'FP 35 % · solo {max(VAL_ANIOS)}': umbral_fp(y4[rec], oof[rec], FP_MAX),
            f'FP 25 % · solo {max(VAL_ANIOS)}': umbral_fp(y4[rec], oof[rec], 0.25),
            'sensibilidad 85 % · todos los años de validación': umbral_recall(y4[ok], oof[ok], meta=0.85),
            # isotónica (aprendida fuera de muestra) y umbral sobre la probabilidad calibrada de 0,5
            'probabilidad calibrada ≥ 0,5': None}

filas_u = []
for nombre, r in list(res4.items()) + list(res_x.items()):
    for criterio, u in umbrales_alternativos(r).items():
        if u is None:
            pred = (r['iso'].predict(r['pt']) >= 0.5).astype(int)
        else:
            pred = (r['pt'] >= u).astype(int)
        filas_u.append({'modelo': nombre, 'criterio del umbral': criterio} | metricas(y4[TEST4], pred))
tabla_u = pd.DataFrame(filas_u)
METAS_MIN = {'recall': 0.75, 'precisión': 0.78, 'F1': 0.82, 'falsas alarmas (%)': 35}
tabla_u['cumple mínimos'] = ((tabla_u.recall >= 0.75) & (tabla_u['precisión'] >= 0.78) & (tabla_u.F1 >= 0.82)
                             & (tabla_u['falsas alarmas (%)'] <= 35))
pd.set_option('display.width', 250); pd.set_option('display.max_colwidth', 60)
display(tabla_u.round(3))

# %% X3 · Modelo B: umbrales y combinación con la v1
# El umbral de v4 sale de una meta de sensibilidad del 85 % en validación y en Tuluá dio 0,77.
nombre_v1 = next(k for k in cand_b if k.startswith('v1'))
class Promedio:
    def __init__(self, a, b): self.a, self.b = a, b
    def predict_proba(self, X):
        p = (self.a.predict_proba(X)[:, 1] + self.b.predict_proba(X)[:, 1]) / 2
        return np.c_[1 - p, p]
cand_x = {'GB Colombia v4': cand_b['GB Colombia v4'], nombre_v1: cand_b[nombre_v1],
          'promedio GB v4 + v1': Promedio(cand_b['GB Colombia v4'], cand_b[nombre_v1])}
if cali4 is not None:
    print('Cali quedó disponible y entró al entrenamiento de GB Colombia v4.')
filas_bx = []
for nombre, m in cand_x.items():
    pv = pred_b(m, X_val)
    for meta in (0.85, 0.90, 0.92):
        u = umbral_recall(y_val, pv, meta=meta)
        for conj, (X, y, d) in PRUEBAS_B.items():
            p = pred_b(m, X)
            filas_bx.append({'modelo': nombre, 'meta sensibilidad (val)': meta, 'conjunto': conj} | metricas(y, (p >= u).astype(int), p))
tabla_bx = pd.DataFrame(filas_bx)
tabla_bx['cumple mínimos'] = ((tabla_bx.recall >= 0.85) & (tabla_bx['precisión'] >= 0.50) & (tabla_bx.F1 >= 0.65)
                              & (tabla_bx['ROC-AUC'] >= 0.75) & (tabla_bx.Brier < 0.20))
display(tabla_bx.round(3))

# %% X4 · Guardar las tablas de los experimentos
tabla_u.to_csv(EXPORT / 'experimentos_umbral_modelo_a.csv', index=False)
tabla_bx.to_csv(EXPORT / 'experimentos_modelo_b.csv', index=False)
pd.DataFrame([r['fila'] for r in list(res4.values()) + list(res_x.values())]).to_csv(EXPORT / 'experimentos_limite_futuro.csv', index=False)
print('Guardado en', EXPORT)

# %% X5 · Exportar el ganador: conectado v4 + límite futuro, umbral por sensibilidad del 85 % (fuera de muestra)
# Niveles: "medio" = umbral que detecta el 85 % de los brotes en la validación temporal (cumple los mínimos en 2023-2024).
#          "alto"  = probabilidad calibrada (isotónica fuera de muestra) >= 0,5 (15 % de falsos positivos en 2023-2024).
r = dict(res_x['conectado v4 + límite futuro'])
oof, ok = r['oof'], ~np.isnan(r['oof'])
u_medio = umbral_recall(y4[ok], oof[ok], meta=0.85)
cand = np.unique(oof[ok]); u_alto = float(cand[r['iso'].predict(cand) >= 0.5].min())
r['u'] = (u_medio, u_alto)
nombre = 'modelo_riesgo_conectado'
exportar_v4(r, nombre, f'requiere casos hasta t-{REZAGO} del municipio, su departamento y vecinos, y el límite del canal de t+2 a t+4')

pt = r['pt']; yt = y4[TEST4]
nivel_t = np.where(pt >= u_alto, 'alto', np.where(pt >= u_medio, 'medio', 'bajo'))
m_medio = metricas(yt, (pt >= u_medio).astype(int), pt)
m_alto = metricas(yt, (pt >= u_alto).astype(int))
por_nivel = {n: {'semanas_%': round(float((nivel_t == n).mean() * 100), 1), 'terminaron_en_brote': round(float(yt[nivel_t == n].mean()), 3)}
             for n in ('bajo', 'medio', 'alto')}
meta = json.loads((EXPORT / f'{nombre}.json').read_text(encoding='utf-8'))
meta |= {'version': '4.1.0',
         'modelo': 'HistGradientBoosting (Optuna, validación temporal) con el límite del canal futuro',
         'criterio_umbrales': f'medio = sensibilidad del 85 % y alto = probabilidad calibrada >= 0,5, ambos fijados con las '
                              f'predicciones fuera de muestra de {VAL_ANIOS}',
         'metricas_test': {k: round(float(v), 4) for k, v in m_medio.items()} | {'Brier calibrado': round(float(r['fila']['Brier calibrado']), 4)},
         'metricas_test_umbral_alto': {k: round(float(v), 4) for k, v in m_alto.items()},
         'niveles_test': por_nivel,
         'advertencia': 'La prueba 2023-2024 ya se había mirado y el criterio de umbral se eligió comparando 5 opciones en ella: '
                        'las cifras pueden ser optimistas. La prueba limpia es 2025.'}
meta['definicion_variables_nuevas'] |= {
    'log_lim_fut_min': 'log(1 + mínimo del límite del canal endémico en t+2, t+3 y t+4); el límite sale de los 5 años anteriores',
    'log_lim_fut_max': 'log(1 + máximo del límite del canal en t+2..t+4)',
    'lim_fut_bajo3': '1 si el mínimo del límite en t+2..t+4 es menor que 3 (entonces manda la regla de 3 casos), si no 0',
    'log_lim_vs_hist': 'log_lim_fut_min - log_casos_hist_semana',
    'brecha_fut_rez': 'log_casos_rez - log_lim_fut_min',
    'brecha_fut_4s_rez': 'log(1 + casos de t-5 a t-2 / 4) - log_lim_fut_min'}
(EXPORT / f'{nombre}.json').write_text(json.dumps(meta, ensure_ascii=False, indent=2, default=str))

# backtest 2023-2024 con el mismo formato que backtest_2023_2024.csv (lo carga la API en la serie del municipio)
dt_ = D4[TEST4]
pd.DataFrame({'cod_divipola': dt_.cod_mpio.values, 'anio': dt_.anio.values, 'semana_epi': dt_.semana.values,
              'probabilidad': np.round(pt, 4), 'nivel': nivel_t, 'casos_reales': dt_.casos.values,
              'brote_semana': dt_.brote_sem.values, 'brote_t2_t4': yt}).to_csv(EXPORT / 'backtest_conectado_2023_2024.csv', index=False)
# muestra de variables con su llave para comprobar una implementación de las variables en la API o el pipeline
idx = np.random.default_rng(SEMILLA).choice(np.where(TEST4)[0], 300, replace=False)
D4.iloc[idx][['cod_mpio', 'anio', 'semana'] + r['feats']].assign(p_esperada=r['m'].predict_proba(
    D4.iloc[idx][r['feats']].to_numpy(np.float32))[:, 1]).to_csv(EXPORT / 'variables_conectado_muestra.csv', index=False)
print('umbrales', round(u_medio, 4), round(u_alto, 4), '· medio', {k: round(float(v), 3) for k, v in m_medio.items()})
print('alto', {k: round(float(v), 3) for k, v in m_alto.items()}, '· niveles', por_nivel)
