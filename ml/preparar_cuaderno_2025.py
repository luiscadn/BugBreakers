"""Arma ml/notebooks/modelos_dengue_2025.ipynb: el Modelo A del cuaderno v4 con 2025 como prueba limpia.

Uso (desde la raíz del repo):
    python ml/agregar_casos_2025.py                      # una vez: casos 2025 por municipio y semana
    python ml/preparar_cuaderno_2025.py                  # arma el cuaderno
    ml/.venv/Scripts/python ml/correr_notebook_local.py ml/notebooks/modelos_dengue_2025.ipynb

Cambios frente a modelos_dengue_colab_v4.ipynb (todo lo demás es igual):
1. ANIO_FIN = 2025 y los casos 2025 salen de data/ml_local/casos_2025_municipio_semana.csv (microdatos del INS,
   agregados sin datos personales). Con eso la celda V4·A0 elige 2025 como prueba: un año que ningún modelo vio.
2. Solo el Modelo A: los microdatos 2025 no traen síntomas, así que no cambian el Modelo B.
3. El entrenamiento final ya no usa las semanas 49-53 del año anterior a la prueba (su etiqueta mira semanas de la prueba).
4. Optuna con 20 pruebas por modelo (antes 30) para que la corrida quepa en unos 30 minutos.
5. Los archivos exportados se llaman *_v6 y llevan versión 6.0.0.
6. Celda final V6: compara en 2025 el modelo que hoy usa la app (1.0.0) con los reentrenados, el canal endémico y
   "alertar siempre", contra las metas de docs/metas_modelo_a.md.
"""
import json
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
ORIGEN = RAIZ / 'ml' / 'notebooks' / 'modelos_dengue_colab_v4.ipynb'
DESTINO = RAIZ / 'ml' / 'notebooks' / 'modelos_dengue_2025.ipynb'

CASOS_2025 = '''
# ---------------- SIVIGILA 2025: microdatos del INS agregados por ml/agregar_casos_2025.py (no están en la API abierta)
RUTA_2025 = Path('data/ml_local/casos_2025_municipio_semana.csv')
if ANIO_FIN >= 2025:
    assert RUTA_2025.exists(), 'Falta el archivo de 2025: corre python ml/agregar_casos_2025.py'
    c25 = pd.read_csv(RUTA_2025, dtype=str)
    c25['cod_mpio'] = c25.cod_dpto_o.str.zfill(2) + c25.cod_mun_o.str.zfill(3)
    c25['anio'], c25['semana'] = c25.ano.astype(int), c25.semana.astype(int)
    c25['casos'] = c25.conteo.astype(float)
    no_div25 = ~c25.cod_mpio.isin(div.cod_mpio)
    registrar('SIVIGILA 2025 (microdatos INS)', 'código de municipio inexistente en DIVIPOLA (exterior o sin dato)',
              no_div25.sum(), f'se excluyen ({c25.loc[no_div25, "casos"].sum():,.0f} casos)')
    c25 = c25[~no_div25].groupby(['cod_mpio', 'anio', 'semana'], as_index=False).casos.sum()
    a1 = pd.concat([a1[a1.anio < 2025], c25], ignore_index=True)
    print(f'2025: {c25.casos.sum():,.0f} casos en {c25.cod_mpio.nunique()} municipios')
'''

COMPARACION = r'''# ================= V6 · Prueba limpia 2025: el modelo de la app (1.0.0) frente a los reentrenados y a las metas
# Metas de docs/metas_modelo_a.md. Todo se calcula en la misma prueba (2025), que no se usó para elegir nada.
import onnxruntime as ort
t6 = D4[TEST4].reset_index(drop=True)
yt = t6.y.to_numpy()
prev = yt.mean()
print(f'Prueba {ANIO_TEST}: {len(t6):,} semanas-municipio · {t6.cod_mpio.nunique()} municipios · brote en t+2..t+4: {prev:.1%}')

app_meta = json.loads(Path('ml/export/modelo_riesgo.json').read_text(encoding='utf-8'))
app_ses = ort.InferenceSession('ml/export/modelo_riesgo.onnx', providers=['CPUExecutionProvider'])
p_app = app_ses.run(None, {app_ses.get_inputs()[0].name: t6[app_meta['variables']].to_numpy(np.float32)})[-1][:, 1]

def resumen_alerta(nombre, p=None, u=None, alerta=None):
    """u = (medio, alto). Con p y u: nivel por umbrales. Con alerta: regla sin probabilidad."""
    if p is not None:
        nivel = np.where(p >= u[1], 'alto', np.where(p >= u[0], 'medio', 'bajo'))
        alerta = (p >= u[0]).astype(int)
    else:
        nivel = np.where(alerta == 1, 'alto', 'bajo')
    f = {'modelo': nombre} | metricas(yt, alerta, p)
    f |= anticipacion(t6, alerta)
    f['% semanas en alerta'] = 100 * alerta.mean()
    f['precisión en "alto"'] = yt[nivel == 'alto'].mean() if (nivel == 'alto').any() else np.nan
    f['brote en "bajo"'] = yt[nivel == 'bajo'].mean() if (nivel == 'bajo').any() else np.nan
    return f

filas6 = [resumen_alerta('Alertar siempre (control)', alerta=np.ones(len(yt), int)),
          resumen_alerta('Canal endémico (lo actual, semana t)', alerta=t6.brote_sem.fillna(0).astype(int).to_numpy()),
          resumen_alerta('Modelo de la app 1.0.0 (base)', p_app, (app_meta['umbrales']['medio'], app_meta['umbrales']['alto']))]
for clave, nombre in [('base v4 (variables v1)', 'Base v6, 12 variables'), ('base v4', 'Base v6, 24 variables'),
                      ('conectado v4', 'Conectado v6 (casos hasta t-2)')]:
    filas6.append(resumen_alerta(nombre, res4[clave]['pt'], res4[clave]['u']))
comp6 = pd.DataFrame(filas6)
comp6.loc[0, 'Brier'] = prev * (1 - prev)          # decir siempre la proporción de brotes
f1_canal = comp6.loc[1, 'F1']
METAS6 = {'ROC-AUC': ('>=', 0.75), 'PR-AUC': ('>=', prev + 0.10), 'Brier': ('<', prev * (1 - prev)), 'F1': ('>', f1_canal),
          'precisión en "alto"': ('>=', 0.80), 'recall': ('>=', 0.80), '% brotes avisados ≥2 sem.': ('>=', 50),
          '% semanas en alerta': ('<=', 50), 'sem. falsa alarma por mpio-año': ('<=', 6)}
vista6 = comp6.set_index('modelo')[list(METAS6)].copy()
for c, regla in METAS6.items():
    vista6[c] = vista6[c].map(lambda v: marca(v, regla))
vista6['metas cumplidas'] = [sum('✅' in str(v) for v in fila) for fila in vista6.values]
print('Metas: ROC-AUC ≥ 0,75 · PR-AUC ≥ proporción + 0,10 · Brier < p(1-p) · F1 > canal · precisión en alto ≥ 0,80 · '
      'sensibilidad (medio o más) ≥ 0,80 · avisados ≥ 50 % · alerta ≤ 50 % · falsas alarmas ≤ 6')
display(vista6.T)
display(comp6.set_index('modelo')[['brote en "bajo"', 'falsas alarmas (%)']].round(3))
comp6.to_csv(EXPORT / 'comparacion_2025_v6.csv', index=False)

# por año de la validación temporal (fuera de muestra): estabilidad del base v6
oof = res4['base v4']['oof']; ok = ~np.isnan(oof)
print('Base v6, ROC-AUC fuera de muestra por año de validación:',
      {int(a): round(roc_auc_score(y4[ok & (anios4 == a)], oof[ok & (anios4 == a)]), 3) for a in VAL_ANIOS})
'''


def main() -> None:
    nb = json.loads(ORIGEN.read_text(encoding='utf-8'))
    celdas = nb['cells']
    texto = lambda c: ''.join(c['source'])
    # solo Modelo A: hasta la exportación de A (celda "muestra_c = ...") y luego las celdas V4·A
    fin_a = next(i for i, c in enumerate(celdas) if texto(c).startswith('muestra_c = XC[TE][:20]'))
    ini_v4 = next(i for i, c in enumerate(celdas) if '# V4 · Plan para mejorar' in texto(c))
    fin_v4 = next(i for i, c in enumerate(celdas) if texto(c).startswith('# ================= V4·A6'))
    nuevas = celdas[:fin_a + 1] + celdas[ini_v4:fin_v4 + 1]

    def cambiar(viejo, nuevo, veces=1):
        hits = [c for c in nuevas if c['cell_type'] == 'code' and viejo in texto(c)]
        n = sum(texto(c).count(viejo) for c in hits)
        assert n == veces, (viejo[:60], n)
        for c in hits:
            c['source'] = texto(c).replace(viejo, nuevo).splitlines(keepends=True)

    cambiar('ANIO_INI, ANIO_FIN = 2007, 2024', 'ANIO_INI, ANIO_FIN = 2007, 2025')
    cambiar("a1[['anio', 'semana']] = a1[['anio', 'semana']].astype(int)\n",
            "a1[['anio', 'semana']] = a1[['anio', 'semana']].astype(int)\n" + CASOS_2025)
    cambiar('N_TRIALS = 30 ', 'N_TRIALS = 20 ')
    sin_fuga = '(~TEST4) & ~((anios4 == ANIO_TEST - 1) & (sem4 > 48))'
    cambiar('.fit(X[~TEST4], y4[~TEST4])', f'.fit(X[{sin_fuga}], y4[{sin_fuga}])', veces=2)
    cambiar("'version': '4.0.0'", "'version': '6.0.0'")
    for viejo in ('modelo_riesgo_v4', 'modelo_riesgo_conectado_v4', 'paquetes_municipios_v4', 'metricas_modelo_a_v4',
                  'V4_A_importancia_base'):
        n = sum(texto(c).count(viejo) for c in nuevas if c['cell_type'] == 'code')
        cambiar(viejo, viejo.replace('v4', 'v6').replace('V4', 'V6'), veces=n)
    cambiar("'vecinos.json'", "'vecinos_v6.json'")
    for c in nuevas:
        if c['cell_type'] == 'code':
            c['outputs'], c['execution_count'] = [], None
    encabezado = {'cell_type': 'markdown', 'metadata': {}, 'source': (
        '# Modelo A con 2025 como prueba limpia\n\n'
        'Generado por `ml/preparar_cuaderno_2025.py` a partir de `modelos_dengue_colab_v4.ipynb`. '
        'Ver el docstring de ese script para la lista de cambios.\n').splitlines(keepends=True)}
    final = {'cell_type': 'code', 'metadata': {}, 'execution_count': None, 'outputs': [],
             'source': COMPARACION.splitlines(keepends=True)}
    nb['cells'] = [encabezado] + nuevas + [final]
    DESTINO.write_text(json.dumps(nb, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'{DESTINO.relative_to(RAIZ)}: {len(nb["cells"])} celdas')


if __name__ == '__main__':
    main()
