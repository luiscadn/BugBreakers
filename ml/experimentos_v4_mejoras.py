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
(EXPORT / f'{nombre}.json').write_text(json.dumps(meta, ensure_ascii=False, indent=2, default=str), encoding='utf-8')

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

# %% X6 · Comparación justa del Modelo A: mismas filas, mismo dato disponible, en prueba y en validación
# Lo que se hace hoy (canal endémico en la semana t) ve la semana t; el conectado solo ve hasta t-REZAGO. La comparación
# justa es contra el canal con el mismo rezago. Además se miden la regla simple que aparece con el límite futuro (sin ML)
# y una regresión logística con las mismas variables que el conectado: si el Gradient Boosting no les gana, hay que decirlo.
# Validación = predicciones fuera de muestra (oof) de VAL_ANIOS, años que no se usaron para elegir el criterio de umbral.
# Ojo: los umbrales del conectado se fijan con esas mismas oof, así que en validación la sensibilidad del "medio" es 0,85
# por construcción; lo que sí dice la validación es la precisión y las falsas alarmas a esa sensibilidad.
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline
from sklearn.impute import SimpleImputer

CON41 = res_x['conectado v4 + límite futuro']
BASEX = res_x['base v4 + límite futuro']
VALID = ~np.isnan(CON41['oof'])
u41_medio = umbral_recall(y4[VALID], CON41['oof'][VALID], meta=0.85)                  # mismo criterio que X5
_cand = np.unique(CON41['oof'][VALID]); u41_alto = float(_cand[CON41['iso'].predict(_cand) >= 0.5].min())

# persistencia estacional: la etiqueta del mismo municipio y semana del año anterior (ya conocida en t)
D['pers'] = D.groupby(['cod_mpio', 'semana']).y.shift(1)
D4 = D4.drop(columns=['pers'], errors='ignore').merge(D[['cod_mpio', 'anio', 'semana', 'pers']],
                                                     on=['cod_mpio', 'anio', 'semana'], how='left')
assert (D4.y.values == y4).all(), 'el merge cambió el orden de D4'

# regla simple sin ML: la etiqueta es "casos > límite y >= 3" en t+2..t+4; la regla compara lo último conocido con ese límite
lim_min = np.expm1(D4.log_lim_fut_min.to_numpy())
casos_rez = np.expm1(D4.log_casos_rez.to_numpy())
prom_4s = np.expm1(D4.log_casos_4s_rez.to_numpy()) / 4
with np.errstate(invalid='ignore'):
    regla_1s = ((casos_rez > lim_min) & (casos_rez >= 3)).astype(int)
    regla_4s = ((prom_4s > lim_min) & (prom_4s >= 3)).astype(int)

# regresión logística con las mismas variables, mismo esquema de validación y mismo criterio de umbral que el conectado
def logistica():
    return Pipeline([('imp', SimpleImputer(strategy='median', keep_empty_features=True)), ('esc', StandardScaler()),
                     ('m', LogisticRegression(C=0.5, class_weight='balanced', max_iter=3000))])
X41 = D4[CON41['feats']].to_numpy(np.float32)
t0 = time.time()
oof_lr, _ = cv_temporal(X41, logistica)
pt_lr = logistica().fit(X41[~TEST4], y4[~TEST4]).predict_proba(X41[TEST4])[:, 1]    # igual que evaluar_a
u_lr = umbral_recall(y4[VALID], oof_lr[VALID], meta=0.85)
print(f'Logística: {time.time() - t0:.0f} s')

def completa(oof, pt):
    """Una probabilidad por fila de D4: fuera de muestra en validación y del modelo final en la prueba."""
    p = oof.copy(); p[TEST4] = pt
    return p

n_var = len(CON41['feats'])
P_CON = completa(CON41['oof'], CON41['pt'])
PROBS = {f'Regresión logística ({n_var} variables del conectado)': completa(oof_lr, pt_lr),
         'Base v4 + límite futuro (sin casos recientes)': completa(BASEX['oof'], BASEX['pt']),
         'Conectado 4.1 · "medio" (sensibilidad 85 % en validación)': P_CON,
         'Conectado 4.1 · "alto" (probabilidad calibrada ≥ 0,5)': P_CON}
UMBRAL = {f'Regresión logística ({n_var} variables del conectado)': u_lr,
          'Base v4 + límite futuro (sin casos recientes)': BASEX['u'][0],
          'Conectado 4.1 · "medio" (sensibilidad 85 % en validación)': u41_medio,
          'Conectado 4.1 · "alto" (probabilidad calibrada ≥ 0,5)': u41_alto}
ALERTAS = {'Alertar siempre': np.ones(len(y4), int),
           'Canal endémico, semana t (lo que se hace hoy)': D4.brote_sem.fillna(0).to_numpy().astype(int),
           f'Canal endémico con rezago t-{REZAGO} (mismo dato que el modelo)': D4.sobre_canal_rez.fillna(0).to_numpy().astype(int),
           'Persistencia estacional': D4.pers.fillna(0).to_numpy().astype(int),
           f'Regla simple: casos de t-{REZAGO} > límite futuro (sin ML)': regla_1s,
           'Regla simple: promedio de 4 semanas > límite futuro (sin ML)': regla_4s} | \
          {k: (PROBS[k] >= UMBRAL[k]).astype(int) for k in PROBS}
CONJUNTOS = {f'prueba {ANIO_TEST}+': TEST4, f'validación {VAL_ANIOS}': VALID}

filas6 = []
for conj, m in CONJUNTOS.items():
    for nombre, a in ALERTAS.items():
        p = PROBS.get(nombre)
        filas6.append({'conjunto': conj, 'alternativa': nombre, 'umbral': UMBRAL.get(nombre, np.nan),
                       '% semanas en alerta': 100 * a[m].mean()} | metricas(y4[m], a[m], None if p is None else p[m]))
tabla6 = pd.DataFrame(filas6)
tabla6.to_csv(EXPORT / 'comparacion_justa_modelo_a.csv', index=False)
pd.set_option('display.width', 250); pd.set_option('display.max_colwidth', 70)
for conj in CONJUNTOS:
    print('\n' + conj)
    display(tabla6[tabla6.conjunto == conj].drop(columns='conjunto').round(3))

# %% X7 · Anticipación y falsas alarmas de las mismas alternativas
# El inicio de brote es la primera semana sobre el canal, así que el canal de la semana t nunca puede avisar antes (0 %
# por construcción). Las comparaciones que sí dicen algo son contra el canal con rezago, la persistencia y la regla simple.
filas7 = []
for conj, m in CONJUNTOS.items():
    t_ = D4[m].reset_index(drop=True)
    for nombre, a in ALERTAS.items():
        filas7.append({'conjunto': conj, 'alternativa': nombre, '% semanas en alerta': 100 * a[m].mean()} | anticipacion(t_, a[m]))
tabla7 = pd.DataFrame(filas7)
tabla7.to_csv(EXPORT / 'anticipacion_comparacion_modelo_a.csv', index=False)
for conj in CONJUNTOS:
    print('\n' + conj)
    display(tabla7[tabla7.conjunto == conj].drop(columns='conjunto').round(2))

# %% X8 · Incertidumbre: remuestreo por municipio de la diferencia frente al canal endémico (prueba)
# Se remuestrean municipios enteros (las semanas de un municipio no son independientes). Para cada repetición se suman
# los aciertos y errores de los municipios elegidos y se recalculan las métricas de cada alternativa.
N_BOOT = 1000
yt_, mun = y4[TEST4], D4.loc[TEST4, 'cod_mpio'].to_numpy()
_, inv = np.unique(mun, return_inverse=True)
n_m = inv.max() + 1
W = np.random.default_rng(SEMILLA).multinomial(n_m, np.full(n_m, 1 / n_m), size=N_BOOT).astype(float)

def conteos(a):
    a = a[TEST4]
    return np.stack([np.bincount(inv, weights=((a == 1) & (yt_ == v1)).astype(float), minlength=n_m) for v1 in (1, 0)] +
                    [np.bincount(inv, weights=((a == 0) & (yt_ == 1)).astype(float), minlength=n_m)], axis=1)   # tp, fp, fn

def met(C):
    tp, fp, fn = C[..., 0], C[..., 1], C[..., 2]
    with np.errstate(all='ignore'):
        return {'F1': 2 * tp / (2 * tp + fp + fn), 'sensibilidad': tp / (tp + fn), 'precisión': tp / (tp + fp)}

REFS = ['Canal endémico, semana t (lo que se hace hoy)', f'Canal endémico con rezago t-{REZAGO} (mismo dato que el modelo)']
MODS = ['Conectado 4.1 · "medio" (sensibilidad 85 % en validación)', 'Conectado 4.1 · "alto" (probabilidad calibrada ≥ 0,5)',
        f'Regla simple: casos de t-{REZAGO} > límite futuro (sin ML)', f'Regresión logística ({n_var} variables del conectado)']
filas8 = []
for mod in MODS:
    Cm = conteos(ALERTAS[mod])
    for ref in REFS:
        Cr = conteos(ALERTAS[ref])
        punto = {k: met(Cm.sum(0))[k] - met(Cr.sum(0))[k] for k in ('F1', 'sensibilidad', 'precisión')}
        bm, br = met(W @ Cm), met(W @ Cr)
        for k in punto:
            d = bm[k] - br[k]
            filas8.append({'alternativa': mod, 'frente a': ref, 'métrica': k, 'diferencia': punto[k],
                           'IC 95 % inf': np.nanpercentile(d, 2.5), 'IC 95 % sup': np.nanpercentile(d, 97.5),
                           '% repeticiones a favor': 100 * np.nanmean(d > 0)})
tabla8 = pd.DataFrame(filas8)
tabla8.to_csv(EXPORT / 'bootstrap_diferencias_modelo_a.csv', index=False)
print(f'Diferencias en la prueba con intervalo del 95 % ({N_BOOT} remuestreos de {n_m} municipios). Positivo = mejor que la referencia,')
print('salvo que la diferencia de sensibilidad se paga con precisión: hay que leer las tres métricas juntas.')
display(tabla8.round(3))

# %% X9 · Dónde falla: por año y por tamaño del municipio
CLAVE = ['Canal endémico, semana t (lo que se hace hoy)', f'Canal endémico con rezago t-{REZAGO} (mismo dato que el modelo)',
         f'Regla simple: casos de t-{REZAGO} > límite futuro (sin ML)', 'Conectado 4.1 · "medio" (sensibilidad 85 % en validación)',
         'Conectado 4.1 · "alto" (probabilidad calibrada ≥ 0,5)']
# tamaño: tercios de municipios según sus casos anuales típicos (promedio de los 5 años previos, en todas sus filas)
tam_m = D4.groupby('cod_mpio').casos_hist_anual.mean()
tercio = pd.qcut(tam_m, 3, labels=['pocos casos', 'casos medios', 'muchos casos'])
D4['tamano'] = D4.cod_mpio.map(tercio).astype(str)
filas9 = []
for anio in sorted(set(anios4[VALID | TEST4])):
    m = (anios4 == anio) & (VALID | TEST4)
    for nombre in CLAVE:
        filas9.append({'corte': 'año', 'grupo': str(anio), 'conjunto': 'prueba' if anio >= ANIO_TEST else 'validación',
                       'alternativa': nombre, 'semanas': int(m.sum()), '% brote': 100 * y4[m].mean()} |
                      metricas(y4[m], ALERTAS[nombre][m]))
for grupo in ['pocos casos', 'casos medios', 'muchos casos']:
    m = TEST4 & (D4.tamano.to_numpy() == grupo)
    for nombre in CLAVE:
        filas9.append({'corte': 'tamaño (prueba)', 'grupo': grupo, 'conjunto': 'prueba', 'alternativa': nombre,
                       'semanas': int(m.sum()), '% brote': 100 * y4[m].mean()} | metricas(y4[m], ALERTAS[nombre][m]))
tabla9 = pd.DataFrame(filas9)
tabla9.to_csv(EXPORT / 'metricas_por_anio_tamano_modelo_a.csv', index=False)
display(tabla9.pivot_table(index=['corte', 'grupo'], columns='alternativa', values='F1', sort=False).round(3))
print('Tablas X6-X9 guardadas en', EXPORT)

# %% X10 · Menos falsas alarmas: umbral por tamaño del municipio e histéresis, elegidos con validación anidada
# Las falsas alarmas del umbral "medio" se concentran en municipios con pocos casos y en años con pocos brotes (X9).
# Políticas sobre la MISMA probabilidad del conectado 4.1 (no se reentrena nada):
#   - umbral por tamaño: un umbral por tercio de municipios (pocos, medios, muchos casos), con sensibilidad 85 % o F1 máximo
#   - histéresis: "medio" solo con dos semanas seguidas sobre el umbral (el "alto" enciende de inmediato)
# Validación anidada: para cada año de validación, los umbrales se fijan con los OTROS años y se mide en ese año.
# REGLA, escrita antes de ver resultados: una política reemplaza al 4.1 solo si en validación anidada
#   (a) su F1 no es menor que el del 4.1, (b) deja al menos 10 % menos semanas de falsa alarma por municipio-año y
#   (c) no pierde más de 5 puntos en brotes avisados con 2 semanas. Entre las que cumplan, la de menos falsas alarmas.
#   La prueba 2023-2024 solo se mira después, para reportar.
from sklearn.isotonic import IsotonicRegression
from sklearn.metrics import precision_recall_curve

# tamaño con datos anteriores a la prueba (casos_hist_anual de las filas de entrenamiento y validación)
_tam = D4[anios4 < ANIO_TEST].groupby('cod_mpio').casos_hist_anual.mean()
GRUPOS = ['pocos casos', 'casos medios', 'muchos casos']
TERCIO_X10 = pd.qcut(_tam, 3, labels=GRUPOS).astype(str)
GRUPO = D4.cod_mpio.map(TERCIO_X10).fillna('casos medios').to_numpy()
# la fila anterior es la semana anterior del mismo municipio (52/53 → 1 también cuenta)
_isem, _cod = (D4.anio * 53 + D4.semana).to_numpy(), D4.cod_mpio.to_numpy()
PREV_OK = np.r_[False, (_cod[1:] == _cod[:-1]) & np.isin(np.diff(_isem), [1, 2])]

def umbral_f1(y, p):
    prec, rec, thr = precision_recall_curve(y, p)
    with np.errstate(all='ignore'):
        f1 = np.nan_to_num(2 * prec[:-1] * rec[:-1] / (prec[:-1] + rec[:-1]))
    return float(thr[np.argmax(f1)])

def umbrales_desde(F, p):
    """Umbrales fijados con las filas F (predicciones fuera de muestra)."""
    iso = IsotonicRegression(out_of_bounds='clip').fit(p[F], y4[F])
    c = np.unique(p[F]); sobre = c[iso.predict(c) >= 0.5]
    return {'medio': umbral_recall(y4[F], p[F], meta=0.85),
            'alto': float(sobre.min()) if len(sobre) else float(c.max()),
            'tam85': {g: umbral_recall(y4[F & (GRUPO == g)], p[F & (GRUPO == g)], meta=0.85) for g in GRUPOS},
            'tamF1': {g: umbral_f1(y4[F & (GRUPO == g)], p[F & (GRUPO == g)]) for g in GRUPOS}}

POLITICAS_X10 = {'4.1 actual (un umbral, sensibilidad 85 %)': (None, False),
                 'umbral por tamaño (sensibilidad 85 % en cada tercio)': ('tam85', False),
                 'umbral por tamaño (F1 máximo en cada tercio)': ('tamF1', False),
                 'histéresis: dos semanas seguidas': (None, True),
                 'umbral por tamaño (F1 máximo) + histéresis': ('tamF1', True)}

def alertas_politica(pol, u, p):
    """1 = nivel medio o alto. p con NaN fuera de las filas evaluadas."""
    por_tam, hist = POLITICAS_X10[pol]
    q = np.nan_to_num(p, nan=-1.0)
    thr = pd.Series(GRUPO).map(u[por_tam]).to_numpy() if por_tam else np.full(len(q), u['medio'])
    a = q >= thr
    if hist:
        a = (a & np.r_[False, a[:-1]] & PREV_OK) | (q >= u['alto'])
    return a.astype(int)

def anidadas(pol, p):
    """Alertas de validación con umbrales fijados en los otros años de validación; NaN fuera de validación."""
    out = np.full(len(y4), np.nan)
    for v in VAL_ANIOS:
        m = VALID & (anios4 == v)
        out[m] = alertas_politica(pol, umbrales_desde(VALID & (anios4 != v), p), p)[m]
    return out

U_VAL = umbrales_desde(VALID, P_CON)          # umbrales finales: toda la validación (como el 4.1)
filas10, ALERTAS_X10 = [], {}
for pol in POLITICAS_X10:
    a_val = anidadas(pol, P_CON)
    a_te = alertas_politica(pol, U_VAL, P_CON)
    ALERTAS_X10[pol] = (a_val, a_te)
    for conj, m, a in [('validación anidada', VALID, a_val), (f'prueba {ANIO_TEST}+', TEST4, a_te)]:
        a_m = a[m].astype(int)
        fila = {'conjunto': conj, 'política': pol, '% semanas en alerta': 100 * a_m.mean()} | metricas(y4[m], a_m) | \
               anticipacion(D4[m].reset_index(drop=True), a_m)
        for g in GRUPOS:
            mg = (GRUPO[m] == g) & (y4[m] == 0)
            fila[f'falsas alarmas (%) · {g}'] = 100 * a_m[mg].mean()
        filas10.append(fila)
tabla10 = pd.DataFrame(filas10)
tabla10.to_csv(EXPORT / 'politicas_alerta_modelo_a.csv', index=False)
for conj in tabla10.conjunto.unique():
    print('\n' + conj)
    display(tabla10[tabla10.conjunto == conj].drop(columns='conjunto').round(3))
print('Umbrales finales (fijados con toda la validación):', {k: (round(v, 4) if isinstance(v, float) else
      {g: round(x, 4) for g, x in v.items()}) for k, v in U_VAL.items()})

# decisión con la regla de arriba, solo con validación anidada
va10 = tabla10[tabla10.conjunto == 'validación anidada'].set_index('política')
ACT = va10.loc['4.1 actual (un umbral, sensibilidad 85 %)']
cumplen = va10[(va10.F1 >= ACT.F1) &
               (va10['sem. falsa alarma por mpio-año'] <= 0.9 * ACT['sem. falsa alarma por mpio-año']) &
               (va10['% brotes avisados ≥2 sem.'] >= ACT['% brotes avisados ≥2 sem.'] - 5)]
GANADORA_X10 = cumplen['sem. falsa alarma por mpio-año'].idxmin() if len(cumplen) else None
print('\nPolítica elegida con validación anidada:', GANADORA_X10 or 'ninguna cumple la regla → se queda el 4.1')

if GANADORA_X10 and (EXPORT / 'modelo_riesgo_conectado.json').exists():
    # el ONNX no cambia: cambian los niveles. El backtest del panel ya trae el nivel calculado, así que la API no cambia.
    por_tam, hist = POLITICAS_X10[GANADORA_X10]
    a_te = ALERTAS_X10[GANADORA_X10][1][TEST4]
    pt_ = P_CON[TEST4]; yt10 = y4[TEST4]
    nivel10 = np.where(pt_ >= U_VAL['alto'], 'alto', np.where(a_te == 1, 'medio', 'bajo'))
    m_pol = metricas(yt10, a_te, pt_)
    meta = json.loads((EXPORT / 'modelo_riesgo_conectado.json').read_text(encoding='utf-8'))
    meta |= {'version': '4.2.0',
             'politica_alerta': {'nombre': GANADORA_X10,
                                 'umbral_medio_por_tamano': {g: round(x, 4) for g, x in U_VAL[por_tam].items()} if por_tam else None,
                                 'tamano_municipio': TERCIO_X10.to_dict() if por_tam else None,
                                 'histeresis': 'medio solo si la semana anterior también estaba sobre el umbral; alto enciende de inmediato' if hist else None,
                                 'criterio': 'elegida con validación anidada por año (X10); la prueba no se usó para elegir'},
             'metricas_test': {k: round(float(v), 4) for k, v in m_pol.items()} | {'Brier calibrado': meta['metricas_test'].get('Brier calibrado')},
             'niveles_test': {n: {'semanas_%': round(float((nivel10 == n).mean() * 100), 1),
                                  'terminaron_en_brote': round(float(yt10[nivel10 == n].mean()), 3)} for n in ('bajo', 'medio', 'alto')}}
    (EXPORT / 'modelo_riesgo_conectado.json').write_text(json.dumps(meta, ensure_ascii=False, indent=2, default=str), encoding='utf-8')
    dt_ = D4[TEST4]
    pd.DataFrame({'cod_divipola': dt_.cod_mpio.values, 'anio': dt_.anio.values, 'semana_epi': dt_.semana.values,
                  'probabilidad': np.round(pt_, 4), 'nivel': nivel10, 'casos_reales': dt_.casos.values,
                  'brote_semana': dt_.brote_sem.values, 'brote_t2_t4': yt10}).to_csv(EXPORT / 'backtest_conectado_2023_2024.csv', index=False)
    print('Exportado el conectado 4.2.0 (mismo ONNX, política nueva) y su backtest.', meta['niveles_test'])

# %% X11 · Validación anidada de todas las alternativas, con intervalo del 95 % por municipio
# En X6 los umbrales del conectado se fijaron con las mismas predicciones de validación en que se midieron.
# Aquí cada año de validación se mide con umbrales fijados en los otros años, para el conectado y para la logística.
# Las reglas sin umbral (canal, regla simple) no cambian.
def anidadas_simple(p, nivel):
    out = np.full(len(y4), np.nan)
    for v in VAL_ANIOS:
        m = VALID & (anios4 == v)
        u = umbrales_desde(VALID & (anios4 != v), p)[nivel]
        out[m] = (np.nan_to_num(p[m], nan=-1.0) >= u).astype(int)
    return out

P_LR = completa(oof_lr, pt_lr)
ANID = {'Canal endémico, semana t (lo que se hace hoy)': ALERTAS['Canal endémico, semana t (lo que se hace hoy)'],
        f'Canal endémico con rezago t-{REZAGO} (mismo dato que el modelo)': ALERTAS[f'Canal endémico con rezago t-{REZAGO} (mismo dato que el modelo)'],
        f'Regla simple: casos de t-{REZAGO} > límite futuro (sin ML)': ALERTAS[f'Regla simple: casos de t-{REZAGO} > límite futuro (sin ML)'],
        f'Regresión logística ({n_var} variables) · sensibilidad 85 %': anidadas_simple(P_LR, 'medio'),
        'Conectado 4.1 · "medio" (sensibilidad 85 %)': anidadas_simple(P_CON, 'medio'),
        'Conectado 4.1 · "alto" (probabilidad calibrada ≥ 0,5)': anidadas_simple(P_CON, 'alto')}
if GANADORA_X10:
    ANID[f'Conectado · {GANADORA_X10}'] = ALERTAS_X10[GANADORA_X10][0]
t_val = D4[VALID].reset_index(drop=True)
filas11 = []
for nombre, a in ANID.items():
    a_v = np.asarray(a)[VALID].astype(int)
    filas11.append({'alternativa': nombre, '% semanas en alerta': 100 * a_v.mean()} | metricas(y4[VALID], a_v) | anticipacion(t_val, a_v))
tabla11 = pd.DataFrame(filas11)
tabla11.to_csv(EXPORT / 'validacion_anidada_modelo_a.csv', index=False)
print(f'Validación anidada {VAL_ANIOS} (umbral de cada año fijado con los otros):')
display(tabla11.round(3))

# intervalo del 95 %: se remuestrean municipios enteros, igual que X8 pero en validación
_, inv_v = np.unique(D4.loc[VALID, 'cod_mpio'].to_numpy(), return_inverse=True)
nv = inv_v.max() + 1
Wv = np.random.default_rng(SEMILLA).multinomial(nv, np.full(nv, 1 / nv), size=N_BOOT).astype(float)
yv_ = y4[VALID]
def conteos_val(a):
    a = np.asarray(a)[VALID].astype(int)
    return np.stack([np.bincount(inv_v, weights=((a == 1) & (yv_ == 1)).astype(float), minlength=nv),
                     np.bincount(inv_v, weights=((a == 1) & (yv_ == 0)).astype(float), minlength=nv),
                     np.bincount(inv_v, weights=((a == 0) & (yv_ == 1)).astype(float), minlength=nv)], axis=1)
filas11b = []
REFS11 = list(ANID)[:2]
for mod in [k for k in ANID if k not in REFS11]:
    Cm = conteos_val(ANID[mod])
    for ref in REFS11:
        Cr = conteos_val(ANID[ref])
        bm, br = met(Wv @ Cm), met(Wv @ Cr)
        for k in ('F1', 'sensibilidad', 'precisión'):
            d = bm[k] - br[k]
            filas11b.append({'alternativa': mod, 'frente a': ref, 'métrica': k, 'diferencia': met(Cm.sum(0))[k] - met(Cr.sum(0))[k],
                             'IC 95 % inf': np.nanpercentile(d, 2.5), 'IC 95 % sup': np.nanpercentile(d, 97.5),
                             '% repeticiones a favor': 100 * np.nanmean(d > 0)})
tabla11b = pd.DataFrame(filas11b)
tabla11b.to_csv(EXPORT / 'bootstrap_validacion_modelo_a.csv', index=False)
print(f'Diferencias en validación anidada con intervalo del 95 % ({N_BOOT} remuestreos de {nv} municipios):')
display(tabla11b[tabla11b['métrica'] == 'F1'].round(3))

# %% X12 · Niveles: histéresis con un umbral "medio" más sensible, para que "bajo" vuelva a ser confiable
# Con la histéresis (X10) bajaron las falsas alarmas, pero las semanas sueltas sobre el umbral pasaron a "bajo" y el
# 21,8 % de "bajo" terminó en brote (meta: menos del 20 %). Aquí se prueba bajar el umbral "medio" (más sensibilidad)
# manteniendo la histéresis. Mismo modelo y misma probabilidad: no se reentrena. Validación anidada por año.
# REGLA, escrita antes de ver resultados. Referencia: el 4.1 sin histéresis (cumplía la meta de "bajo" en la prueba).
#   Una variante es válida si en validación anidada (a) su "bajo" no termina en brote más que el del 4.1,
#   (b) deja al menos 10 % menos semanas de falsa alarma que el 4.1 y (c) no pierde más de 5 puntos de anticipación.
#   Entre las válidas, la de mayor F1 (empate: menos falsas alarmas). Si ninguna es válida, se queda la política de X10.
def umbrales_meta(F, p, meta_rec):
    u = umbrales_desde(F, p)
    u['medio'] = umbral_recall(y4[F], p[F], meta=meta_rec)
    return u

def aplicar_niveles(p, u, hist):
    """1 = nivel medio o alto. El alto enciende de inmediato; con histéresis el medio pide dos semanas seguidas."""
    q = np.nan_to_num(p, nan=-1.0)
    a = q >= u['medio']
    if hist:
        a = a & np.r_[False, a[:-1]] & PREV_OK
    return (a | (q >= u['alto'])).astype(int)

def evaluar_niveles(p, meta_rec, hist):
    """Alertas en validación anidada y en la prueba (umbrales de toda la validación) + métricas de ambas."""
    a_val = np.full(len(y4), np.nan)
    for v in VAL_ANIOS:
        m = VALID & (anios4 == v)
        a_val[m] = aplicar_niveles(p, umbrales_meta(VALID & (anios4 != v), p, meta_rec), hist)[m]
    a_te = aplicar_niveles(p, umbrales_meta(VALID, p, meta_rec), hist)
    filas = []
    for conj, m, a in [('validación anidada', VALID, a_val), (f'prueba {ANIO_TEST}+', TEST4, a_te)]:
        a_m = a[m].astype(int)
        filas.append({'conjunto': conj, '% semanas en "bajo"': 100 * (a_m == 0).mean(),
                      '"bajo" que terminó en brote': y4[m][a_m == 0].mean() if (a_m == 0).any() else np.nan} |
                     metricas(y4[m], a_m) | anticipacion(D4[m].reset_index(drop=True), a_m))
    return filas

VARIANTES_X12 = {'4.1 sin histéresis (referencia)': (0.85, False)} | \
                {f'histéresis · umbral medio con sensibilidad {int(r * 1000) / 10:g} %': (r, True) for r in (0.85, 0.875, 0.90, 0.925)}
filas12 = []
for nombre, (meta_rec, hist) in VARIANTES_X12.items():
    filas12 += [{'variante': nombre, 'sensibilidad objetivo': meta_rec, 'histéresis': hist} | f for f in evaluar_niveles(P_CON, meta_rec, hist)]
tabla12 = pd.DataFrame(filas12)
tabla12.to_csv(EXPORT / 'niveles_politica_modelo_a.csv', index=False)
for conj in tabla12.conjunto.unique():
    print('\n' + conj)
    display(tabla12[tabla12.conjunto == conj].drop(columns='conjunto').round(3))

v12 = tabla12[tabla12.conjunto == 'validación anidada'].set_index('variante')
REF12 = v12.loc['4.1 sin histéresis (referencia)']
validas = v12[(v12.index != '4.1 sin histéresis (referencia)') &
              (v12['"bajo" que terminó en brote'] <= REF12['"bajo" que terminó en brote']) &
              (v12['sem. falsa alarma por mpio-año'] <= 0.9 * REF12['sem. falsa alarma por mpio-año']) &
              (v12['% brotes avisados ≥2 sem.'] >= REF12['% brotes avisados ≥2 sem.'] - 5)]
if len(validas):
    GANADORA_X12 = validas.sort_values(['F1', 'sem. falsa alarma por mpio-año'], ascending=[False, True]).index[0]
    POL_FINAL = VARIANTES_X12[GANADORA_X12]
else:
    GANADORA_X12 = None
    POL_FINAL = (0.85, bool(GANADORA_X10 and POLITICAS_X10[GANADORA_X10][1]))      # lo que dejó X10
print('\nVariante elegida con validación anidada:', GANADORA_X12 or f'ninguna cumple la regla → se queda {POL_FINAL}')

def exportar_politica(p, meta_rec, hist, version, nombre_pol, extra=None):
    """Reescribe el JSON y el backtest del conectado con la política de niveles (el ONNX no cambia aquí)."""
    U = umbrales_meta(VALID, p, meta_rec)
    pt_, yt_ = p[TEST4], y4[TEST4]
    a_ = aplicar_niveles(p, U, hist)[TEST4]
    nivel_ = np.where(pt_ >= U['alto'], 'alto', np.where(a_ == 1, 'medio', 'bajo'))
    meta = json.loads((EXPORT / 'modelo_riesgo_conectado.json').read_text(encoding='utf-8'))
    meta |= {'version': version,
             'umbrales': {'medio': round(U['medio'], 4), 'alto': round(U['alto'], 4)},
             'politica_alerta': {'nombre': nombre_pol, 'sensibilidad_objetivo_medio': meta_rec,
                                 'histeresis': 'medio solo si la semana anterior también estaba sobre el umbral; alto enciende de inmediato' if hist else None,
                                 'criterio': 'elegida con validación anidada por año (X10-X13); la prueba no se usó para elegir'},
             'metricas_test': {k: round(float(v), 4) for k, v in metricas(yt_, a_, pt_).items()} |
                              {'Brier calibrado': round(float(brier_score_loss(yt_, IsotonicRegression(out_of_bounds='clip').fit(
                                  p[VALID], y4[VALID]).predict(pt_))), 4)},
             'metricas_test_umbral_alto': {k: round(float(v), 4) for k, v in metricas(yt_, (pt_ >= U['alto']).astype(int)).items()},
             'niveles_test': {n: {'semanas_%': round(float((nivel_ == n).mean() * 100), 1),
                                  'terminaron_en_brote': round(float(yt_[nivel_ == n].mean()), 3)} for n in ('bajo', 'medio', 'alto')}}
    meta |= (extra or {})
    (EXPORT / 'modelo_riesgo_conectado.json').write_text(json.dumps(meta, ensure_ascii=False, indent=2, default=str), encoding='utf-8')
    dt_ = D4[TEST4]
    pd.DataFrame({'cod_divipola': dt_.cod_mpio.values, 'anio': dt_.anio.values, 'semana_epi': dt_.semana.values,
                  'probabilidad': np.round(pt_, 4), 'nivel': nivel_, 'casos_reales': dt_.casos.values,
                  'brote_semana': dt_.brote_sem.values, 'brote_t2_t4': yt_}).to_csv(EXPORT / 'backtest_conectado_2023_2024.csv', index=False)
    print(f'Exportado el conectado {version}:', meta['niveles_test'])

if GANADORA_X12 and POL_FINAL != (0.85, True) and (EXPORT / 'modelo_riesgo_conectado.json').exists():
    exportar_politica(P_CON, *POL_FINAL, '4.3.0', GANADORA_X12)

# %% X13 · Variable nueva: fase epidémica nacional (casos del país en t-2 frente a su historia)
# El conectado falla en años con pocos brotes (2016-2017, X9). El país entero dice en qué fase está la temporada.
# En producción sale del Boletín Epidemiológico Semanal del INS, igual que los casos del departamento.
# REGLA, escrita antes de ver resultados (la misma que se usó con Chronos): la variable entra solo si sube el PR-AUC medio
# de la validación temporal en más de 0,005 frente a X1 Y, con la política de niveles elegida en X12, su F1 en
# validación anidada no baja. Si entra, se reentrena, se exporta un ONNX nuevo y se reporta la prueba una vez.
nac = serie.groupby(['anio', 'semana'], as_index=False).casos.sum().sort_values(['anio', 'semana']).reset_index(drop=True)
nac['c_rez'] = nac.casos.shift(REZAGO)
nac['c_4s_rez'] = nac.casos.shift(REZAGO).rolling(4).sum()
nac['c_rez_ant'] = nac.casos.shift(REZAGO + 4)
# historia: el mismo indicador en la misma semana de los 5 años anteriores (sin mirar el año actual)
nac['hist_4s'] = nac.groupby('semana').c_4s_rez.transform(lambda s: s.shift(1).rolling(5, min_periods=3).mean())
nac['log_casos_pais_rez'] = np.log1p(nac.c_rez)
nac['log_casos_pais_4s_rez'] = np.log1p(nac.c_4s_rez)
nac['fase_pais_rez'] = np.log1p(nac.c_4s_rez) - np.log1p(nac.hist_4s)
nac['tendencia_pais_rez'] = np.log1p(nac.c_rez) - np.log1p(nac.c_rez_ant)
X_PAIS = ['log_casos_pais_rez', 'log_casos_pais_4s_rez', 'fase_pais_rez', 'tendencia_pais_rez']
D = D.drop(columns=X_PAIS, errors='ignore').merge(nac[['anio', 'semana'] + X_PAIS], on=['anio', 'semana'], how='left')
D4 = D4.drop(columns=X_PAIS, errors='ignore').merge(nac[['anio', 'semana'] + X_PAIS], on=['anio', 'semana'], how='left')
assert (D4.y.values == y4).all(), 'el merge cambió el orden de D4'
print('Faltantes en las variables del país:', D4[X_PAIS].isna().mean().round(3).to_dict())

FEATS_X13 = CON41['feats'] + X_PAIS
t0 = time.time()
PAR_X13, cv_x13 = buscar(FEATS_X13, n_trials=20)
print(f'Optuna X13: {time.time() - t0:.0f} s · PR-AUC val media {cv_x13:.3f} (X1: {cv_cx:.3f})')
r13 = evaluar_a('conectado + fase epidémica nacional', FEATS_X13, PAR_X13)
P13 = completa(r13['oof'], r13['pt'])

filas13 = []
for nombre, p in [('conectado 4.1 (X1)', P_CON), ('conectado + fase epidémica nacional (X13)', P13)]:
    filas13 += [{'modelo': nombre, 'PR-AUC val (media)': cv_cx if p is P_CON else cv_x13} | f for f in evaluar_niveles(p, *POL_FINAL)]
tabla13 = pd.DataFrame(filas13)
# por año en validación anidada: ¿ayuda en los años con pocos brotes?
for nombre, p in [('conectado 4.1 (X1)', P_CON), ('conectado + fase epidémica nacional (X13)', P13)]:
    for v in VAL_ANIOS:
        m = VALID & (anios4 == v)
        a = aplicar_niveles(p, umbrales_meta(VALID & (anios4 != v), p, POL_FINAL[0]), POL_FINAL[1])[m]
        tabla13 = pd.concat([tabla13, pd.DataFrame([{'modelo': nombre, 'conjunto': f'validación anidada {v}'} | metricas(y4[m], a)])])
tabla13.to_csv(EXPORT / 'fase_nacional_modelo_a.csv', index=False)
display(tabla13.round(3))

f_x1 = tabla13[(tabla13.modelo == 'conectado 4.1 (X1)') & (tabla13.conjunto == 'validación anidada')].F1.iloc[0]
f_13 = tabla13[(tabla13.modelo == 'conectado + fase epidémica nacional (X13)') & (tabla13.conjunto == 'validación anidada')].F1.iloc[0]
ENTRA_X13 = (cv_x13 > cv_cx + 0.005) and (f_13 >= f_x1)
print(f'\nFase nacional: PR-AUC val {cv_x13:.3f} frente a {cv_cx:.3f}; F1 validación anidada {f_13:.3f} frente a {f_x1:.3f} →',
      'ENTRA (se exporta un ONNX nuevo)' if ENTRA_X13 else 'no entra: se queda el modelo de X1')

if ENTRA_X13 and (EXPORT / 'modelo_riesgo_conectado.json').exists():
    defs = json.loads((EXPORT / 'modelo_riesgo_conectado.json').read_text(encoding='utf-8')).get('definicion_variables_nuevas', {})
    exportar_v4(r13, 'modelo_riesgo_conectado', f'requiere casos hasta t-{REZAGO} del municipio, su departamento, sus vecinos '
                                                 'y el país, y el límite del canal de t+2 a t+4')
    defs |= {'log_casos_pais_rez': f'log(1 + casos del país en t-{REZAGO}) (Boletín Epidemiológico Semanal del INS)',
             'log_casos_pais_4s_rez': f'log(1 + casos del país de t-{REZAGO + 3} a t-{REZAGO})',
             'fase_pais_rez': 'log_casos_pais_4s_rez - log(1 + promedio del mismo indicador en esa semana de los 5 años anteriores)',
             'tendencia_pais_rez': f'log(1 + casos del país en t-{REZAGO}) - log(1 + casos del país en t-{REZAGO + 4})'}
    exportar_politica(P13, *POL_FINAL, '4.4.0', GANADORA_X12 or str(POL_FINAL),
                      extra={'modelo': 'HistGradientBoosting (Optuna, validación temporal) con el límite del canal futuro y la fase epidémica nacional',
                             'definicion_variables_nuevas': defs,
                             'advertencia': 'La prueba 2023-2024 ya se había mirado varias veces: las cifras pueden ser optimistas. La prueba limpia es 2025.'})
    idx = np.random.default_rng(SEMILLA).choice(np.where(TEST4)[0], 300, replace=False)
    D4.iloc[idx][['cod_mpio', 'anio', 'semana'] + FEATS_X13].assign(p_esperada=r13['m'].predict_proba(
        D4.iloc[idx][FEATS_X13].to_numpy(np.float32))[:, 1]).to_csv(EXPORT / 'variables_conectado_muestra.csv', index=False)
