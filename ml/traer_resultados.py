"""Copia al repositorio lo que dejó una corrida local (data/ml_local/dengue_ml/export) y muestra el resumen.

Uso (desde la raíz del repo):  ml/.venv/bin/python ml/traer_resultados.py

- Solo copia el modelo conectado 4.1 (lo exporta la celda X5) y las tablas de los experimentos.
- Nunca toca modelo_riesgo.* ni modelo_sintomas.*: son los que usa la app sin internet, y cambiarlos exige
  actualizar el paquete del municipio y avisar a Isabella (COMO_MEJORAR.md, sección 5).
- Si la corrida no llegó a X5 (el JSON no dice 4.1.x), no copia el modelo y lo avisa.
"""
import json
import shutil
import sys
from pathlib import Path

import pandas as pd

RAIZ = Path(__file__).resolve().parents[1]
ORIGEN = RAIZ / 'data' / 'ml_local' / 'dengue_ml' / 'export'
EXPORT = RAIZ / 'ml' / 'export'

CONECTADO = ['modelo_riesgo_conectado.onnx', 'modelo_riesgo_conectado.json', 'casos_prueba_riesgo_conectado.json',
             'backtest_conectado_2023_2024.csv', 'variables_conectado_muestra.csv', 'vecinos.json']
TABLAS_V4 = ['experimentos_limite_futuro.csv', 'experimentos_umbral_modelo_a.csv', 'experimentos_modelo_b.csv',
             'metricas_modelo_a_v4.csv', 'comparacion_justa_modelo_a.csv', 'anticipacion_comparacion_modelo_a.csv',
             'bootstrap_diferencias_modelo_a.csv', 'metricas_por_anio_tamano_modelo_a.csv',
             'politicas_alerta_modelo_a.csv', 'validacion_anidada_modelo_a.csv', 'bootstrap_validacion_modelo_a.csv',
             'niveles_politica_modelo_a.csv', 'fase_nacional_modelo_a.csv']
TABLAS_V5 = ['metricas_modelo_a_v5.csv', 'pronostico_2023_2024_v5.csv', 'canal_umbral_semana.json']
MAX_MB = 5


def copiar(nombres, destino):
    destino.mkdir(parents=True, exist_ok=True)
    hechos = []
    for n in nombres:
        f = ORIGEN / n
        if f.exists():
            shutil.copy2(f, destino / n)
            hechos.append(n)
        else:
            print(f'  falta {n} (la celda que lo crea no corrió o falló: revisar data/ml_local/avance.log)')
    return hechos


def main() -> int:
    if not ORIGEN.exists():
        print(f'No hay corrida en {ORIGEN}. Primero: bash ml/correr_mejoras_mac.sh')
        return 1

    meta = ORIGEN / 'modelo_riesgo_conectado.json'
    version = json.loads(meta.read_text(encoding='utf-8')).get('version', '?') if meta.exists() else '?'
    onnx = ORIGEN / 'modelo_riesgo_conectado.onnx'
    mb = onnx.stat().st_size / 1e6 if onnx.exists() else 0
    if not version.startswith(('4.1', '4.2', '4.3', '4.4')):
        print(f'⚠ El conectado de la corrida es la versión {version}, no la de X5 a X13 (4.1 a 4.4): no se copia el modelo.')
    elif mb >= MAX_MB:
        print(f'⚠ modelo_riesgo_conectado.onnx pesa {mb:.1f} MB (máximo {MAX_MB}): no se copia el modelo.')
    else:
        print(f'Conectado {version} ({mb:.2f} MB) → ml/export/')
        copiar(CONECTADO, EXPORT)

    print('Tablas v4.1 y comparación justa → ml/export/v4_local/')
    copiar(TABLAS_V4, EXPORT / 'v4_local')
    if any((ORIGEN / n).exists() for n in TABLAS_V5):
        print('Tablas v5 → ml/export/v5_local/')
        copiar(TABLAS_V5, EXPORT / 'v5_local')

    resumen(EXPORT / 'v4_local')
    return 0


def resumen(carpeta: Path) -> None:
    """Lo que hay que mirar primero: la comparación justa en prueba y en validación, y los intervalos."""
    pd.set_option('display.width', 220)
    pd.set_option('display.max_colwidth', 62)
    comp = carpeta / 'comparacion_justa_modelo_a.csv'
    if comp.exists():
        t = pd.read_csv(comp)
        for conj, g in t.groupby('conjunto', sort=False):
            print(f'\n=== {conj}')
            print(g[['alternativa', 'recall', 'precisión', 'F1', 'falsas alarmas (%)', '% semanas en alerta']]
                  .round(3).to_string(index=False))
    ant = carpeta / 'anticipacion_comparacion_modelo_a.csv'
    if ant.exists():
        t = pd.read_csv(ant)
        print('\n=== Anticipación (prueba)')
        print(t[t.conjunto.str.startswith('prueba')].drop(columns='conjunto').round(2).to_string(index=False))
    pol = carpeta / 'politicas_alerta_modelo_a.csv'
    if pol.exists():
        t = pd.read_csv(pol)
        print('\n=== X10 · Políticas de alerta (la decisión sale de "validación anidada")')
        print(t[['conjunto', 'política', 'recall', 'precisión', 'F1', '% brotes avisados ≥2 sem.',
                 'sem. falsa alarma por mpio-año']].round(3).to_string(index=False))
    anid = carpeta / 'validacion_anidada_modelo_a.csv'
    if anid.exists():
        print('\n=== X11 · Validación anidada (umbral de cada año fijado con los otros)')
        print(pd.read_csv(anid)[['alternativa', 'recall', 'precisión', 'F1', '% brotes avisados ≥2 sem.',
                                 'sem. falsa alarma por mpio-año']].round(3).to_string(index=False))
    for archivo, titulo in [('niveles_politica_modelo_a.csv', 'X12 · Niveles (la decisión sale de "validación anidada")'),
                            ('fase_nacional_modelo_a.csv', 'X13 · Fase epidémica nacional')]:
        if (carpeta / archivo).exists():
            t = pd.read_csv(carpeta / archivo)
            cols = [c for c in ['variante', 'modelo', 'conjunto', 'PR-AUC val (media)', 'recall', 'precisión', 'F1',
                                '"bajo" que terminó en brote', '% brotes avisados ≥2 sem.', 'sem. falsa alarma por mpio-año'] if c in t]
            print(f'\n=== {titulo}')
            print(t[cols].round(3).to_string(index=False))
    boot = carpeta / 'bootstrap_diferencias_modelo_a.csv'
    if boot.exists():
        t = pd.read_csv(boot)
        print('\n=== Diferencia de F1 frente al canal, con intervalo del 95 % (remuestreo por municipio)')
        print(t[t['métrica'] == 'F1'].drop(columns='métrica').round(3).to_string(index=False))


if __name__ == '__main__':
    sys.exit(main())
