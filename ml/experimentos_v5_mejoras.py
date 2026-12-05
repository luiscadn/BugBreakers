# Experimentos v5 sobre el cuaderno v4 (los escribió el equipo de ML en Colab y no se alcanzaron a correr).
# Se agregan como celdas al final, después de los de la v4.1 para poder compararlos:
#   ml/.venv/Scripts/python ml/correr_notebook_local.py ml/notebooks/modelos_dengue_colab_v4.ipynb \
#       --extra ml/experimentos_v4_mejoras.py --extra ml/experimentos_v5_mejoras.py
# En Colab: pegar cada bloque "# %%" como una celda al final del cuaderno v4.
#
# Orden: A1 → A2 → A3 → A4. Las celdas B piden volver a correr celdas de la v4 entre medias (ver cada una), así que
# solo funcionan a mano en Colab: B1 (Brasil) → B2 (token TabPFN) → V4·B3, V4·B4, V4·B5 → B3 → V4·B7. Al final, Resumen.
# Regla: todo se decide con la validación temporal; la prueba 2023-2024 ya se miró varias veces y no es una prueba limpia.
# Lo que trae cada celda y qué esperar de ella: COMO_MEJORAR.md, sección "Versión 5".

# %% V5·A1 · Umbral del canal en las semanas que se predicen + entrenamiento final sin fuga
REAFINAR_V5 = False      # True = Optuna de nuevo con las variables nuevas (≈ 10-12 min por modelo con N_TRIALS = 15)
N_TRIALS_V5 = 15

# 1) límite del canal del MISMO año para las semanas w+2, w+3, w+4 (si pasan de la 52 se toma el canal de este año:
#    así no se mira el año siguiente, cuyo canal ya incluiría semanas posteriores a t)
LIM = D.pivot_table(index=['cod_mpio', 'anio'], columns='semana', values='limite').reindex(columns=range(1, 54))
LIM[53] = LIM[53].fillna(LIM[52])
A_LIM = LIM.to_numpy()
pos = LIM.index.get_indexer(pd.MultiIndex.from_arrays([D.cod_mpio, D.anio]))
w = D.semana.to_numpy().astype(int)
lims = np.stack([np.where(pos >= 0, A_LIM[np.clip(pos, 0, None), (w + k - 1) % 52], np.nan) for k in (2, 3, 4)], axis=1)
efectivo = np.maximum(lims, 2.0)          # brote = casos > límite Y casos >= 3  ⇔  casos > max(límite, 2)
with np.errstate(all='ignore'), warnings.catch_warnings():
    warnings.simplefilter('ignore')
    D['log_umbral_fut_min'] = np.log1p(np.nanmin(efectivo, axis=1))
    D['log_umbral_fut_max'] = np.log1p(np.nanmax(efectivo, axis=1))
D['umbral_vs_hist'] = D.log_umbral_fut_min - D.log_casos_hist_semana          # ¿la vara está baja frente a lo típico?
D['anios_covid_en_canal'] = sum(((D.anio - j).isin(list(ANIOS_COVID))).astype(int) for j in range(1, 6))
# conectado: qué tan lejos están los casos recientes de la vara que deben superar
D['brecha_rez'] = np.log1p(np.expm1(D.log_casos_4s_rez) / 4) - D.log_umbral_fut_min
D['brecha_rez1'] = D.log_casos_rez - D.log_umbral_fut_min

NUEVAS_V5_BASE = ['log_umbral_fut_min', 'log_umbral_fut_max', 'umbral_vs_hist', 'anios_covid_en_canal']
NUEVAS_V5_CON = ['brecha_rez', 'brecha_rez1']
FEATS_A5 = FEATS_A4 + NUEVAS_V5_BASE
FEATS_C5 = FEATS_C4 + NUEVAS_V5_BASE + NUEVAS_V5_CON
llaves = ['cod_mpio', 'anio', 'semana']
D4 = D4.drop(columns=NUEVAS_V5_BASE + NUEVAS_V5_CON, errors='ignore').merge(D[llaves + NUEVAS_V5_BASE + NUEVAS_V5_CON], on=llaves, how='left')
assert len(D4) == len(y4) and (D4.y.values == y4).all(), 'el merge cambió el orden de D4'
display(D4[NUEVAS_V5_BASE + NUEVAS_V5_CON].describe().T[['count', 'mean', 'min', 'max']].round(2))

# 2) entrenamiento final sin la fuga de la v4: se quitan las semanas 49-52 del año anterior a la prueba (su etiqueta mira la prueba)
TRAIN_FINAL = (anios4 < ANIO_TEST) & ~((anios4 == ANIO_TEST - 1) & (sem4 > 48))

def evaluar_v5(nombre, feats, params):
    X = D4[feats].to_numpy(np.float32)
    oof, prs = cv_temporal(X, lambda: hgb_v4(params))
    ok = ~np.isnan(oof)
    u_medio, u_alto = umbral_fp(y4[ok], oof[ok], FP_MAX), umbral_fp(y4[ok], oof[ok], FP_ALTO)
    iso = IsotonicRegression(out_of_bounds='clip').fit(oof[ok], y4[ok])
    m = hgb_v4(params).fit(X[TRAIN_FINAL], y4[TRAIN_FINAL])
    pt = m.predict_proba(X[TEST4])[:, 1]
    fila = {'modelo': nombre, 'variables': len(feats), 'PR-AUC val (media)': np.mean(prs),
            'ROC-AUC val': roc_auc_score(y4[ok], oof[ok]), 'umbral': u_medio} | \
           metricas(y4[TEST4], (pt >= u_medio).astype(int), pt) | {'Brier calibrado': brier_score_loss(y4[TEST4], iso.predict(pt))}
    return {'m': m, 'pt': pt, 'oof': oof, 'u': (u_medio, u_alto), 'iso': iso, 'fila': fila, 'feats': feats, 'params': params}

PAR_BASE5, PAR_CON5 = PAR_BASE, PAR_CON
if REAFINAR_V5:
    PAR_BASE5, _ = buscar(FEATS_A5, n_trials=N_TRIALS_V5)
    PAR_CON5, _ = buscar(FEATS_C5, n_trials=N_TRIALS_V5)

t0 = time.time()
res5 = {'base v4 (sin fuga)': evaluar_v5('base v4 · sin fuga', FEATS_A4, PAR_BASE),
        'base v5': evaluar_v5('base v5 · + umbral del canal', FEATS_A5, PAR_BASE5),
        'conectado v4 (sin fuga)': evaluar_v5('conectado v4 · sin fuga', FEATS_C4, PAR_CON),
        'conectado v5': evaluar_v5('conectado v5 · + umbral y brecha', FEATS_C5, PAR_CON5)}
print(f'Entrenamiento V5·A1: {time.time() - t0:.0f} s')
tabla_a5 = pd.DataFrame([r['fila'] for r in res5.values()])
display(tabla_a5.round(3))
# se elige con validación (PR-AUC media de la validación temporal), nunca con la prueba
MEJOR_BASE5 = max(['base v4 (sin fuga)', 'base v5'], key=lambda k: res5[k]['fila']['PR-AUC val (media)'])
MEJOR_CON5 = max(['conectado v4 (sin fuga)', 'conectado v5'], key=lambda k: res5[k]['fila']['PR-AUC val (media)'])
print('Elegidos con validación →', MEJOR_BASE5, '·', MEJOR_CON5)

# Mezcla con la v4.1: X1 (experimentos_v4_mejoras.py) es la misma idea con otra implementación (límite tomado de las
# filas futuras, con Optuna propio). Si se corrió antes en la sesión, se comparan en validación, que es lo que decide.
if 'res_x' in globals():
    comp_x = pd.DataFrame([r['fila'] for r in res_x.values()] + [r['fila'] for r in res5.values()])
    print('X1 (v4.1, en producción el conectado) frente a V5·A1 · decide la columna "PR-AUC val (media)":')
    display(comp_x[['modelo', 'variables', 'PR-AUC val (media)', 'ROC-AUC', 'PR-AUC', 'F1', 'falsas alarmas (%)']].round(3))

# %% V5·A2 · Reglas de alerta que no dependen de la prevalencia (se eligen en validación)
# Ojo: en la prueba 2023-2024 el 64,6 % de las semanas termina en brote. Alertar en a lo sumo el 50 % de las semanas
# limita la sensibilidad a 0,50 / 0,646 ≈ 0,77 aunque el modelo fuera perfecto: esta meta choca con la de sensibilidad 0,85.
CUPO = 0.50              # alertar como máximo a este % de municipios por semana (meta: ≤ 50 % de semanas en alerta)
MAX_FALSAS = 6           # meta: semanas de falsa alarma por municipio al año
MAX_ALERTA = 50          # meta: % de semanas en alerta

def aplicar(politica, p, t, u_m, u_a, u_pres):
    """Devuelve 1/0 por fila. t trae cod_mpio, anio y semana en el mismo orden que p."""
    p = np.asarray(p)
    sem = pd.Series(p).groupby([t.anio.values, t.semana.values])
    rango = sem.rank(ascending=False, pct=True).values           # 0-1: 0 = municipio con más riesgo esa semana
    base = {'umbral FP 35 %': p >= u_m,
            'presupuesto fijo': p >= u_pres,
            'cupo semanal': (rango <= CUPO) & (p >= u_m),
            }
    if politica in base:
        return base[politica].astype(int)
    raw = (p >= u_m) if politica.startswith('histéresis') else ((rango <= CUPO) & (p >= u_m))
    # t viene ordenado por municipio, año y semana. En validación hay saltos de año (2019 → 2022): la primera semana
    # de cada año de validación "hereda" la última del anterior; afecta a pocas filas.
    prev = pd.Series(raw).groupby(t.cod_mpio.values).shift(1, fill_value=False).astype(bool).values
    return ((raw & prev) | ((p >= u_a) & raw)).astype(int)       # encender con 2 semanas seguidas o si el riesgo es alto

POLITICAS = ['umbral FP 35 %', 'presupuesto fijo', 'cupo semanal', 'histéresis 2 semanas', 'cupo semanal + histéresis']

def medir_politicas(r, t, p, y, u_pres):
    filas = []
    for pol in POLITICAS:
        a = aplicar(pol, p, t, r['u'][0], r['u'][1], u_pres)
        filas.append({'regla': pol, '% semanas en alerta': 100 * a.mean()} |
                     {k: v for k, v in metricas(y, a, p).items() if k in ('recall', 'precisión', 'F1', 'falsas alarmas (%)')} |
                     anticipacion(t, a))
    return pd.DataFrame(filas)

t_test = D4[TEST4].reset_index(drop=True)
politica_elegida = {}
for clave in [MEJOR_BASE5, MEJOR_CON5]:
    r = res5[clave]
    ok = ~np.isnan(r['oof'])
    t_val = D4[ok].reset_index(drop=True)
    u_pres = float(np.quantile(r['oof'][ok], 1 - CUPO))             # alerta en el CUPO % de las semanas de validación
    val = medir_politicas(r, t_val, r['oof'][ok], y4[ok], u_pres)
    # criterio escrito ANTES de mirar la prueba: cumplir las dos metas de alerta en validación y, entre esas,
    # la que más brotes avisa con 2 semanas; si ninguna cumple, la de menos falsas alarmas
    cumple = val[(val['% semanas en alerta'] <= MAX_ALERTA) & (val['sem. falsa alarma por mpio-año'] <= MAX_FALSAS)]
    fila = (cumple.sort_values('% brotes avisados ≥2 sem.', ascending=False) if len(cumple)
            else val.sort_values('sem. falsa alarma por mpio-año')).iloc[0]
    politica_elegida[clave] = {'regla': fila.regla, 'u_presupuesto': u_pres}
    print(f'\n{clave} · VALIDACIÓN (años {VAL_ANIOS}) → regla elegida: {fila.regla}')
    display(val.round(3))
    prueba = medir_politicas(r, t_test, r['pt'], y4[TEST4], u_pres)
    print(f'{clave} · PRUEBA {ANIO_TEST}+ (se mira una vez):')
    display(prueba.round(3))
    r['prueba_politicas'] = prueba
    # niveles para la persona usuaria con la regla elegida: medio = alerta, alto = alerta y p >= umbral alto
    a = aplicar(fila.regla, r['pt'], t_test, r['u'][0], r['u'][1], u_pres)
    nivel = np.where(a == 0, 'bajo', np.where(r['pt'] >= r['u'][1], 'alto', 'medio'))
    print('Brote real por nivel en la prueba (meta: "bajo" < 20 %, "alto" > 80 %):',
          pd.Series(y4[TEST4]).groupby(nivel).agg(['size', 'mean']).round(3).to_dict('index'))

# %% V5·A3 · Forecasting: Gradient Boosting por cuantiles (directo a t+2, t+3, t+4) con abanico
from sklearn.ensemble import HistGradientBoostingRegressor
CUANTILES = [0.05, 0.25, 0.5, 0.75, 0.95]
HORIZONTES = (2, 3, 4)
FEATS_F = res5[MEJOR_CON5]['feats']            # el pronóstico usa lo mismo que el conectado (casos hasta t-REZAGO)

gD = D.groupby('cod_mpio')
for k in HORIZONTES:
    D[f'obj_log_t{k}'] = np.log1p(gD.casos.shift(-k))
    D[f'snaive_t{k}'] = gD.casos.shift(52 - k)          # naive estacional: lo de hace un año en esa semana
D['naive'] = gD.casos.shift(REZAGO)                    # naive: el último dato conocido (t-REZAGO)
cols_f = [f'obj_log_t{k}' for k in HORIZONTES] + [f'snaive_t{k}' for k in HORIZONTES] + ['naive']
D4 = D4.drop(columns=cols_f, errors='ignore').merge(D[llaves + cols_f], on=llaves, how='left')
XF = D4[FEATS_F].to_numpy(np.float32)

t0 = time.time()
cuant = {}
for k in HORIZONTES:
    yk = D4[f'obj_log_t{k}'].to_numpy()
    tr = TRAIN_FINAL & ~np.isnan(yk)
    for q in CUANTILES:
        mq = HistGradientBoostingRegressor(loss='quantile', quantile=q, learning_rate=0.05, max_leaf_nodes=31,
                                           min_samples_leaf=100, max_iter=300, random_state=SEMILLA).fit(XF[tr], yk[tr])
        cuant[(k, q)] = mq.predict(XF[TEST4])
    Q = np.sort(np.stack([cuant[(k, q)] for q in CUANTILES], 1), axis=1)    # evita cuantiles cruzados
    for i, q in enumerate(CUANTILES):
        cuant[(k, q)] = Q[:, i]
print(f'Forecasting: {len(HORIZONTES) * len(CUANTILES)} modelos en {time.time() - t0:.0f} s')

# ---- métricas de pronóstico (en casos). El MAPE no se usa: hay muchas semanas con 0 casos (división por cero)
filas_f = []
te = D4[TEST4].reset_index(drop=True)
for k in HORIZONTES:
    real = np.expm1(te[f'obj_log_t{k}'].to_numpy()); okk = ~np.isnan(real)
    preds = {'naive (último dato, t-2)': te.naive.to_numpy(), 'naive estacional (hace 52 semanas)': te[f'snaive_t{k}'].to_numpy(),
             'promedio histórico de la semana': te.casos_hist_semana.to_numpy() if 'casos_hist_semana' in te else np.expm1(te.log_casos_hist_semana.to_numpy()),
             'GB cuantil 0,5': np.expm1(cuant[(k, 0.5)])}
    for nombre, p in preds.items():
        m_ = okk & ~np.isnan(p)
        e = p[m_] - real[m_]
        filas_f.append({'horizonte': f't+{k}', 'modelo': nombre, 'MAE (casos)': np.abs(e).mean(), 'RMSE (casos)': np.sqrt((e ** 2).mean())})
    lo, hi = np.expm1(cuant[(k, 0.05)]), np.expm1(cuant[(k, 0.95)])
    filas_f.append({'horizonte': f't+{k}', 'modelo': 'GB cuantiles: cobertura del intervalo 90 %',
                    'MAE (casos)': np.nan, 'RMSE (casos)': np.nan, 'cobertura 90 %': ((real >= lo) & (real <= hi))[okk].mean()})
tabla_f = pd.DataFrame(filas_f)
display(tabla_f.round(2))

# ---- del pronóstico a la probabilidad de brote: P(casos_t+k > umbral efectivo) interpolando los cuantiles
lim_te = np.stack([np.log1p(np.maximum(lims[:, i], 2.0)) for i in range(3)], 1)
lim_te = pd.DataFrame(lim_te, columns=HORIZONTES).assign(**{c: D[c] for c in llaves}).merge(te[llaves], on=llaves, how='right')
prob_k = []
for i, k in enumerate(HORIZONTES):
    Qk = np.stack([cuant[(k, q)] for q in CUANTILES], 1)
    u = lim_te[k].to_numpy()
    cdf = np.array([np.interp(u_, Qk[j], CUANTILES, left=0.0, right=1.0) if not np.isnan(u_) else np.nan
                    for j, u_ in enumerate(u)])
    prob_k.append(1 - cdf)
# Combinar las tres semanas como si fueran independientes exagera la probabilidad (t+2, t+3 y t+4 se mueven juntas)
# y el corte de 0,5 no se fijó en validación como el del conectado: esta comparación es orientativa, no una prueba justa.
p_fore = 1 - np.prod(1 - np.clip(np.nan_to_num(np.stack(prob_k, 1), nan=0.0), 0, 1), axis=1)
fila_fore = {'modelo': 'Forecasting GB cuantiles → P(brote)'} | metricas(y4[TEST4], (p_fore >= 0.5).astype(int), p_fore)
display(pd.DataFrame([fila_fore, res5[MEJOR_CON5]['fila']])[['modelo', 'recall', 'precisión', 'F1', 'PR-AUC', 'ROC-AUC', 'Brier']].round(3))

# ---- abanico de un municipio (pronóstico hecho 3 semanas antes) para el panel
cod_ej = te.groupby('cod_mpio').casos.sum().idxmax()
sel_ej = (te.cod_mpio == cod_ej).to_numpy()
fecha = pd.to_datetime([Week(int(a), int(s)).startdate() for a, s in zip(te.anio[sel_ej], te.semana[sel_ej])]) + pd.Timedelta(weeks=3)
fig, ax = plt.subplots(figsize=(13, 4.5))
ax.fill_between(fecha, np.expm1(cuant[(3, 0.05)][sel_ej]), np.expm1(cuant[(3, 0.95)][sel_ej]), alpha=0.2, color='#1baf7a', label='intervalo 90 %')
ax.fill_between(fecha, np.expm1(cuant[(3, 0.25)][sel_ej]), np.expm1(cuant[(3, 0.75)][sel_ej]), alpha=0.35, color='#1baf7a', label='intervalo 50 %')
ax.plot(fecha, np.expm1(cuant[(3, 0.5)][sel_ej]), color='#0d6b4b', label='pronóstico (mediana)')
ax.plot(fecha, np.expm1(te.obj_log_t3[sel_ej]), color='#222', lw=1.2, label='casos reales')
ax.plot(fecha, np.expm1(lim_te[3].to_numpy()[sel_ej]), color='#d1495b', ls='--', label='umbral del canal (efectivo)')
try:
    nombre_ej = div.drop_duplicates('cod_mpio').set_index('cod_mpio').nom_mpio.get(cod_ej, cod_ej)
except Exception:
    nombre_ej = cod_ej
ax.set_title(f'Abanico de pronóstico a 3 semanas · {nombre_ej} ({cod_ej}) · prueba {ANIO_TEST}+'); ax.legend(ncol=5, fontsize=8)
guardar('V5_A_abanico_pronostico')

# backtest con intervalos para el panel (María Juliana)
bt5 = te[llaves].copy()
for k in HORIZONTES:
    for q in (0.05, 0.5, 0.95):
        bt5[f'casos_t{k}_q{int(q * 100):02d}'] = np.round(np.expm1(cuant[(k, q)]), 1)
    bt5[f'casos_reales_t{k}'] = np.expm1(te[f'obj_log_t{k}'])
bt5['p_brote_pronostico'] = np.round(p_fore, 4)
bt5.rename(columns={'cod_mpio': 'cod_divipola', 'semana': 'semana_epi'}).to_csv(EXPORT / 'pronostico_2023_2024_v5.csv', index=False)
print('pronostico_2023_2024_v5.csv listo (casos esperados con intervalos 90 % a 2, 3 y 4 semanas)')

# %% V5·A4 · Exportar el modelo A v5 (solo si ganó en validación) + umbral del canal para el paquete
DEF_V5 = {'log_umbral_fut_min': 'log(1 + max(límite del canal, 2)) mínimo de las semanas w+2..w+4, con el canal del año en curso',
          'log_umbral_fut_max': 'lo mismo, máximo de las tres semanas',
          'umbral_vs_hist': 'log_umbral_fut_min - log_casos_hist_semana',
          'anios_covid_en_canal': 'cuántos de los 5 años del canal son 2020 o 2021 (0, 1 o 2)',
          'brecha_rez': f'log(1 + promedio semanal de casos de t-{REZAGO + 3} a t-{REZAGO}) - log_umbral_fut_min',
          'brecha_rez1': f'log_casos_rez - log_umbral_fut_min'}

def exportar_v5(clave, nombre, descripcion):
    r = res5[clave]
    exportar_v4(r, nombre, descripcion)
    ruta = EXPORT / f'{nombre}.json'
    meta = json.loads(ruta.read_text())
    pe = politica_elegida.get(clave, {})
    meta.update({'version': '5.0.0', 'etiqueta': ETIQUETA,
                 'politica_alerta': {'regla': pe.get('regla'), 'cupo_semanal': CUPO, 'umbral_presupuesto': round(pe.get('u_presupuesto', np.nan), 4),
                                     'uso': 'App sin internet: "medio" si p >= umbrales.medio. API/panel (ve todos los municipios): '
                                            'aplicar la regla, p. ej. cupo semanal = alertar solo al CUPO % de municipios con mayor p esa semana.'},
                 'particion': f'entrenamiento 2012-{ANIO_TEST - 1} sin las semanas 49-52 de {ANIO_TEST - 1}, prueba {ANIO_TEST}+'})
    meta.setdefault('definicion_variables_nuevas', {}).update({k: v for k, v in DEF_V5.items() if k in r['feats']})
    ruta.write_text(json.dumps(meta, ensure_ascii=False, indent=2, default=str))

if MEJOR_BASE5 == 'base v5':
    exportar_v5('base v5', 'modelo_riesgo_v5', 'sin casos recientes; requiere el umbral del canal del año (canal_umbral_semana.json)')
if MEJOR_CON5 == 'conectado v5':
    exportar_v5('conectado v5', 'modelo_riesgo_conectado_v5', f'requiere casos hasta t-{REZAGO} del municipio, su departamento y vecinos')

# umbral del canal del año siguiente al último con datos, por municipio y semana (p75 de w-1..w+1 de los 5 años previos)
ult = int(serie.anio.max()); M5 = serie[serie.anio.between(ult - 4, ult)]
canal_sig = {}
for cod, gm in M5.groupby('cod_mpio'):
    Mx = np.full((5, 55), np.nan); Mx[gm.anio.values - (ult - 4), gm.semana.values] = gm.casos.values
    if (np.nansum(Mx[:, 1:54], axis=1) > 0).sum() < 3:
        continue
    ven = np.stack([Mx[:, 0:53], Mx[:, 1:54], Mx[:, 2:55]], axis=2).transpose(1, 0, 2).reshape(53, 15)
    with np.errstate(all='ignore'), warnings.catch_warnings():
        warnings.simplefilter('ignore')
        canal_sig[cod] = {int(s): round(float(v), 2) for s, v in zip(range(1, 54), np.nanpercentile(ven, 75, axis=1)) if pd.notna(v)}
(EXPORT / 'canal_umbral_semana.json').write_text(json.dumps({'anio': ult + 1, 'fuente_anios': [ult - 4, ult], 'limite': canal_sig}))
print(f'canal_umbral_semana.json: límite del canal {ult + 1} para {len(canal_sig)} municipios')
tabla_a5.to_csv(EXPORT / 'metricas_modelo_a_v5.csv', index=False)

# %% V5·B1 · SINAN de Brasil con PySUS 2.x (y espejo S3 del FTP de DATASUS si la API falla)
# Después de esta celda vuelve a correr V4·B3 → V4·B4 → V4·B5 → V5·B3 → V4·B7 (usan la variable `bra`).
# Solo en Colab o Linux: en Windows con el control de aplicaciones activo pysus no carga (ver COMO_MEJORAR.md).
import importlib, subprocess, sys

def _a_df(r):
    """PySUS devuelve un DataFrame, una ruta o una lista de archivos según la versión."""
    if isinstance(r, pd.DataFrame):
        return r
    if isinstance(r, (list, tuple)):
        partes = [_a_df(x) for x in r]
        partes = [p for p in partes if p is not None]
        return pd.concat(partes, ignore_index=True) if partes else None
    ruta = getattr(r, 'path', None) or getattr(r, 'local', None) or r
    ruta = str(ruta)
    if ruta.endswith('.parquet') or Path(ruta).is_dir():
        return _leer_parquet(ruta, COLS_SINAN)
    if hasattr(r, 'to_dataframe'):
        return r.to_dataframe()
    return None

def _espejo_dbc(anio):
    """Espejo público del FTP de DATASUS (rfsaldanha). Archivo .dbc → DataFrame con pyreaddbc."""
    subprocess.run([sys.executable, '-m', 'pip', '-q', 'install', 'pyreaddbc'], check=False)
    from pyreaddbc import read_dbc
    yy = str(anio)[-2:]
    for carpeta in ('FINAIS', 'PRELIM'):
        for raiz in ('dissemin/publicos/SINAN/DADOS', 'SINAN/DADOS'):
            url = f'https://datasus-ftp-mirror.nyc3.cdn.digitaloceanspaces.com/{raiz}/{carpeta}/DENGBR{yy}.dbc'
            try:
                r = requests.get(url, timeout=600)
                if r.status_code != 200:
                    continue
                destino = CACHE / f'DENGBR{yy}.dbc'
                destino.write_bytes(r.content)
                return read_dbc(str(destino), encoding='iso-8859-1')
            except Exception as e:
                print('   espejo', url, '→', e)
    return None

def sinan_dengue_v5(anio):
    ruta = CACHE / f'sinan_deng_{anio}.parquet'
    if ruta.exists():
        return pd.read_parquet(ruta)
    pysus = importlib.import_module('pysus')
    intentos = [('pysus.ftp.sinan', lambda: pysus.ftp.sinan(disease='deng', year=anio)),
                ('pysus.sinan', lambda: pysus.sinan(disease='deng', year=anio)),
                ('pysus.api.sinan', lambda: importlib.import_module('pysus.api').sinan(disease='deng', year=anio)),
                ('espejo S3 DATASUS', lambda: _espejo_dbc(anio))]
    d = None
    for nombre, f in intentos:
        try:
            d = _a_df(f())
            if d is not None and len(d):
                print(f'   {anio}: leído con {nombre} ({len(d):,} filas)')
                break
        except Exception as e:
            print(f'   {anio}: {nombre} falló → {str(e)[:120]}')
            d = None
    if d is None:
        raise RuntimeError(f'SINAN {anio} no disponible por ninguna vía')
    d.columns = [c.upper() for c in d.columns]
    d = d[[c for c in COLS_SINAN if c in d]]
    cf = pd.to_numeric(d.CLASSI_FIN, errors='coerce')
    d = d[cf.isin([5, 10, 11, 12])]
    if len(d) > SINAN_MAX:
        cf = pd.to_numeric(d.CLASSI_FIN, errors='coerce')
        raros = d[cf.isin([11, 12])]
        d = pd.concat([raros, d[~cf.isin([11, 12])].sample(max(SINAN_MAX - len(raros), 0), random_state=SEMILLA)])
    d = d.astype(str)
    d.to_parquet(ruta)
    return d

subprocess.run([sys.executable, '-m', 'pip', '-q', 'install', '-U', 'pysus'], check=False)
partes = []
for a in SINAN_ANIOS:
    try:
        t0 = time.time(); partes.append(armonizar_sinan(sinan_dengue_v5(a)))
        print(f'SINAN {a}: {len(partes[-1]):,} fichas en {time.time() - t0:.0f} s')
    except Exception as e:
        print(f'SINAN {a} falló: {e}')
bra = pd.concat(partes, ignore_index=True) if partes else None
if bra is not None:
    print(f'Brasil: {len(bra):,} fichas · con signos/grave entre confirmados: {bra.y.mean():.1%} · descartados: {(bra.dengue == 0).sum():,}')
    print('→ Ahora corre V4·B3, V4·B4, V4·B5, luego V5·B3 y V4·B7.')
else:
    print('Brasil no disponible: el modelo B sigue solo con Colombia.')

# %% V5·B2 · TabPFN con token (corre ANTES de volver a ejecutar V4·B5)
# 1) Entra a https://ux.priorlabs.ai, crea la cuenta, acepta la licencia (pestaña Licenses) y copia tu API key.
# 2) En Colab: ícono de la llave (Secretos) → nuevo secreto TABPFN_TOKEN con esa key → activa "acceso del cuaderno".
# La licencia de los pesos 2.5+ es de investigación/no comercial: por eso V4·B7 lo DESTILA a Gradient Boosting para el ONNX.
try:
    from google.colab import userdata
    os.environ['TABPFN_TOKEN'] = userdata.get('TABPFN_TOKEN')
    os.environ['TABPFN_NO_BROWSER'] = '1'
    USAR_TABPFN = True
    print('TABPFN_TOKEN cargado: vuelve a correr V4·B5.')
except Exception as e:
    print('No encontré el secreto TABPFN_TOKEN:', e)

# %% V5·B3 · Ensamble, umbral con margen y calibración (corre después de V4·B5; luego V4·B7 exporta)
from sklearn.isotonic import IsotonicRegression
from sklearn.pipeline import Pipeline
from sklearn.impute import SimpleImputer

class Promedio:
    """Promedia las probabilidades de varios modelos. V4·B7 lo destila a un Gradient Boosting para el ONNX."""
    def __init__(self, modelos): self.modelos = modelos
    def predict_proba(self, X):
        p = np.mean([m.predict_proba(X)[:, 1] for m in self.modelos], axis=0)
        return np.c_[1 - p, p]

# candidatos simples y distintos entre sí para que el ensamble tenga variedad (se entrenan con los mismos datos de V4·B4)
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
if 'RF Colombia v4' not in cand_b:
    cand_b['RF Colombia v4'] = Pipeline([('imp', SimpleImputer(strategy='median', keep_empty_features=True)),
                                         ('m', RandomForestClassifier(n_estimators=400, min_samples_leaf=20, max_features=0.5,
                                                                      class_weight='balanced', n_jobs=-1, random_state=SEMILLA))]).fit(X_col, y_col)
    cand_b['Logística Colombia v4'] = Pipeline([('imp', SimpleImputer(strategy='median', keep_empty_features=True)),
                                                ('esc', StandardScaler()),
                                                ('m', LogisticRegression(C=0.5, class_weight='balanced', max_iter=2000))]).fit(X_col, y_col)
cands = {k: m for k, m in cand_b.items() if not k.startswith('v1') and not k.startswith('Ensamble')}
orden = sorted(cands, key=lambda k: average_precision_score(y_val, pred_b(cands[k], X_val)), reverse=True)
if len(orden) >= 2:
    for n in (2, 3):
        if len(orden) >= n:
            cand_b[f'Ensamble top-{n}: ' + ' + '.join(orden[:n])] = Promedio([cands[k] for k in orden[:n]])

META_RECALL_VAL = 0.90      # regla escrita antes: recall 0,90 en validación para llegar a ≥ 0,85 en otra ciudad
filas = []
calib_b = {}
for nombre, m in cand_b.items():
    pv = pred_b(m, X_val)
    u90 = umbral_recall(y_val, pv, meta=META_RECALL_VAL)
    iso = IsotonicRegression(out_of_bounds='clip').fit(pv, y_val)
    calib_b[nombre] = (u90, iso)
    for conj, (X, y, d) in PRUEBAS_B.items():
        p = pred_b(m, X)
        filas.append({'modelo': nombre, 'conjunto': conj, 'PR-AUC val': average_precision_score(y_val, pv), 'umbral (recall val 0,90)': u90} |
                     metricas(y, (p >= u90).astype(int), p) | {'Brier calibrado': brier_score_loss(y, iso.predict(p))})
tabla_b5 = pd.DataFrame(filas).rename(columns={'falsas alarmas (%)': 'falsos positivos (%)'})
tabla_b4 = tabla_b5.copy()       # V4·B7 y el resumen leen tabla_b4
MEJOR_B4 = max((k for k in cand_b if not k.startswith('v1')), key=lambda k: average_precision_score(y_val, pred_b(cand_b[k], X_val)))
# V4·B7 llama umbral_recall(meta=0.85): se cambia a 0,90 para exportar. Solo se envuelve la primera vez: si la celda
# se corre de nuevo y se vuelve a guardar, umbral_recall_085 apuntaría a la lambda y se llamaría a sí misma sin fin.
if 'umbral_recall_085' not in globals():
    umbral_recall_085 = umbral_recall
umbral_recall = lambda y, p, meta=0.85: umbral_recall_085(y, p, meta=META_RECALL_VAL)
print('Modelo B elegido con validación:', MEJOR_B4, '· umbral con recall 0,90 en validación')
for conj in PRUEBAS_B:
    display(tabla_b5[tabla_b5.conjunto == conj].sort_values('PR-AUC val', ascending=False)
            [['modelo', 'PR-AUC val', 'recall', 'precisión', 'F1', 'ROC-AUC', 'Brier', 'Brier calibrado', 'falsos positivos (%)']].round(3))
tabla_b5.to_csv(EXPORT / 'metricas_modelo_b_v5.csv', index=False)
print('→ Ahora corre V4·B7 para exportar (si el elegido es un ensamble, se destila).')

# %% V5·Resumen · v5 frente a las metas y descarga de todo lo nuevo
import shutil
print('MODELO A · prueba', f'{ANIO_TEST}+', '(con la regla de alerta elegida en validación)')
filas = []
for clave in [MEJOR_BASE5, MEJOR_CON5]:
    r = res5[clave]; pol = politica_elegida[clave]['regla']
    fp = r['prueba_politicas'].set_index('regla').loc[pol]
    filas.append({'modelo': f"{r['fila']['modelo']} · regla: {pol}", 'ROC-AUC': r['fila']['ROC-AUC'], 'PR-AUC': r['fila']['PR-AUC'],
                  'Brier calibrado': r['fila']['Brier calibrado'], 'F1': fp['F1'], 'recall': fp['recall'], 'precisión': fp['precisión'],
                  '% semanas en alerta': fp['% semanas en alerta'], '% brotes avisados ≥2 sem.': fp['% brotes avisados ≥2 sem.'],
                  'sem. falsa alarma por mpio-año': fp['sem. falsa alarma por mpio-año']})
METAS_A5 = {k: v for k, v in METAS_A.items() if k in filas[0]} | {'% semanas en alerta': ('<=', 50)}
va5 = pd.DataFrame(filas).set_index('modelo')[list(METAS_A5)]
for c, regla in METAS_A5.items():
    va5[c] = va5[c].map(lambda v: marca(v, regla))
display(va5.T)

print('MODELO B · Tuluá (prueba externa), umbral con recall 0,90 en validación')
vb5 = tabla_b5[tabla_b5.conjunto == 'Tuluá (externa)'].set_index('modelo')
vb5 = vb5.assign(Brier=vb5['Brier calibrado'])[list(METAS_B)].copy()
for c, regla in METAS_B.items():
    vb5[c] = vb5[c].map(lambda v: marca(v, regla))
display(vb5)

NUEVOS5 = BASE / 'export_v5'; shutil.rmtree(NUEVOS5, ignore_errors=True); NUEVOS5.mkdir()
for f in list(EXPORT.glob('*_v5*')) + [EXPORT / 'canal_umbral_semana.json', EXPORT / 'vecinos.json'] + list(FIGS.glob('V5_*')):
    if f.exists():
        shutil.copy(f, NUEVOS5 / f.name)
for viejo, nuevo in [('modelo_sintomas_v4.onnx', 'modelo_sintomas_v5.onnx'), ('modelo_sintomas_v4.json', 'modelo_sintomas_v5.json'),
                     ('casos_prueba_sintomas_v4.json', 'casos_prueba_sintomas_v5.json')]:
    if (EXPORT / viejo).exists():             # V4·B7 exporta con nombre v4: se copia como v5
        shutil.copy(EXPORT / viejo, NUEVOS5 / nuevo)
zip5 = shutil.make_archive(str(BASE / 'export_v5'), 'zip', NUEVOS5)
print('Archivos v5:', sorted(p.name for p in NUEVOS5.iterdir()))
try:
    from google.colab import files
    files.download(zip5)
except Exception:
    print('Descarga el zip desde:', zip5)
