"""Anticipación y falsas alarmas del Modelo A base entregado, calculadas desde el backtest.

Uso:  python ml/anticipacion.py      (solo usa la librería estándar)
Inicio de brote: semana en brote cuya semana anterior no lo estaba. "Aviso con 2 semanas": en alerta
las dos semanas anteriores al inicio. Falsa alarma: en alerta sin brote entre t+2 y t+4.
"""
import csv
import json
from itertools import groupby
from pathlib import Path

EXPORT = Path(__file__).resolve().parent / 'export'


def resumen(municipios, alerta):
    """municipios: lista de series (listas de filas) ordenadas en el tiempo; alerta: fila -> bool."""
    semanas = en_alerta = falsas = inicios = avisados = 0
    for serie in municipios:
        a = [alerta(f) for f in serie]
        semanas += len(serie)
        en_alerta += sum(a)
        falsas += sum(x and int(f['brote_t2_t4']) == 0 for x, f in zip(a, serie))
        for j in range(1, len(serie)):
            if float(serie[j]['brote_semana']) == 1 and float(serie[j - 1]['brote_semana']) == 0:
                inicios += 1
                avisados += j >= 2 and a[j - 1] and a[j - 2]
    return {'inicios': inicios, '% semanas en alerta': 100 * en_alerta / semanas,
            '% inicios con aviso >= 2 semanas': 100 * avisados / inicios if inicios else 0.0,
            'semanas de falsa alarma por municipio-año': falsas / (semanas / 52)}


def main():
    filas = list(csv.DictReader((EXPORT / 'backtest_2023_2024.csv').open(encoding='utf-8')))
    filas.sort(key=lambda f: (f['cod_divipola'], int(f['anio']), int(f['semana_epi'])))
    municipios = [list(g) for _, g in groupby(filas, key=lambda f: f['cod_divipola'])]
    umbral = json.loads((EXPORT / 'modelo_riesgo.json').read_text(encoding='utf-8'))['umbrales']['medio']
    alternativas = {
        'Alertar siempre (control)': lambda f: True,
        'Canal endémico (actual)': lambda f: float(f['brote_semana']) == 1,
        'Modelo A base entregado': lambda f: float(f['probabilidad']) >= umbral,
    }
    for nombre, alerta in alternativas.items():
        r = resumen(municipios, alerta)
        print(f"{nombre:<28}" + ' · '.join(f'{k}: {v:.1f}' for k, v in r.items()))


if __name__ == '__main__':
    main()
