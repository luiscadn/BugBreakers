"""Verifica los modelos exportados en ml/export.

Uso:  python ml/verificar_modelos.py      (o: pytest ml/verificar_modelos.py)
Revisa que cada .onnx abra, que su JSON describa bien la entrada y que reproduzca
las probabilidades de casos_prueba_*.json (las calculadas en Colab).
"""
import json
from pathlib import Path

import numpy as np
import onnxruntime as ort

EXPORT = Path(__file__).resolve().parent / 'export'
MODELOS = {  # onnx: casos de prueba
    'modelo_riesgo': 'casos_prueba_riesgo.json',
    'modelo_riesgo_conectado': 'casos_prueba_riesgo_conectado.json',
    'modelo_sintomas': 'casos_prueba_sintomas.json',
    # v4 (cuaderno modelos_dengue_colab_v4): se verifican si están en ml/export
    'modelo_riesgo_v4': 'casos_prueba_riesgo_v4.json',
    'modelo_riesgo_conectado_v4': 'casos_prueba_riesgo_conectado_v4.json',
    'modelo_sintomas_v4': 'casos_prueba_sintomas_v4.json',
}
TOLERANCIA = 1e-4
MAX_MB = 5  # AGENTS.md: ONNX menores de 5 MB en ml/export/


def probabilidad(sess, entrada, X):
    """Igual que backend/app/features/modelos/servicio.py: última salida si hay varias, columna 1."""
    salidas = sess.run(None, {entrada: X})
    prob = salidas[-1] if len(salidas) > 1 else salidas[0]
    return np.asarray(prob)[:, 1]


def verificar(nombre, archivo_casos):
    meta = json.loads((EXPORT / f'{nombre}.json').read_text(encoding='utf-8'))
    casos = json.loads((EXPORT / archivo_casos).read_text(encoding='utf-8'))
    ruta = EXPORT / f'{nombre}.onnx'
    mb = ruta.stat().st_size / 1e6
    assert mb < MAX_MB, f'{nombre}: pesa {mb:.1f} MB y el repo solo admite ONNX de menos de {MAX_MB} MB'
    sess = ort.InferenceSession(str(ruta), providers=['CPUExecutionProvider'])

    entrada = sess.get_inputs()[0]
    assert entrada.name == meta['entrada_onnx'], f'{nombre}: entrada ONNX {entrada.name} ≠ JSON {meta["entrada_onnx"]}'
    n_var = len(meta['variables'])
    assert entrada.shape[-1] in (n_var, None) or isinstance(entrada.shape[-1], str), \
        f'{nombre}: el ONNX espera {entrada.shape[-1]} variables y el JSON lista {n_var}'

    X = np.array([[np.nan if v is None else v for v in c['x']] for c in casos], dtype=np.float32)
    assert X.shape[1] == n_var, f'{nombre}: casos de prueba con {X.shape[1]} columnas, JSON con {n_var}'
    esperado = np.array([c['p_esperada'] for c in casos])
    p = probabilidad(sess, entrada.name, X)
    dif = float(np.abs(p - esperado).max())
    assert dif < TOLERANCIA, f'{nombre}: diferencia {dif:.2e} con Colab'
    assert np.all((p >= 0) & (p <= 1)), f'{nombre}: probabilidades fuera de [0, 1]'

    if any(v is None for c in casos for v in c['x']):     # los v4 traen filas con NaN a propósito
        print(f'    {nombre}: incluye casos con datos faltantes (NaN) y los reproduce')
    umbrales = ', '.join(f'{k}={v}' for k, v in meta.get('umbrales', {}).items())
    print(f'OK  {nombre:<26} {mb:4.1f} MB · {n_var:>2} variables · {len(casos)} casos · dif. máx {dif:.1e} · umbrales: {umbrales}')
    return dif


def test_modelos():
    for nombre, casos in MODELOS.items():
        if (EXPORT / f'{nombre}.onnx').exists():
            verificar(nombre, casos)


def test_paquetes_municipios():
    if not (EXPORT / 'paquetes_municipios.json').exists():
        return
    paq = json.loads((EXPORT / 'paquetes_municipios.json').read_text(encoding='utf-8'))
    assert len(paq) > 0
    for cod, p in paq.items():
        assert len(cod) == 5 and cod.isdigit(), f'código DIVIPOLA inválido: {cod}'
        assert len(p['log_casos_hist_semana']) >= 52, f'{cod}: faltan semanas en log_casos_hist_semana'
    print(f'OK  paquetes_municipios.json  {len(paq)} municipios')


def test_backtest():
    ruta = EXPORT / 'backtest_2023_2024.csv'
    if not ruta.exists():
        return
    import csv
    filas = list(csv.DictReader(ruta.open(encoding='utf-8')))
    assert filas and {'cod_divipola', 'anio', 'semana_epi', 'probabilidad', 'nivel', 'casos_reales'} <= set(filas[0])
    assert {f['nivel'] for f in filas} <= {'bajo', 'medio', 'alto'}
    print(f'OK  backtest_2023_2024.csv     {len(filas):,} filas')


if __name__ == '__main__':
    test_modelos()
    test_backtest()
    test_paquetes_municipios()
    print('Todo en orden.')
