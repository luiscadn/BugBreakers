"""Figura para la presentación: casos reales, semanas en brote y avisos del Modelo A conectado (backtest 2023-2024).

Uso (desde la raíz del repo):
    pip install pandas matplotlib
    python ml/figura_aviso_conectado.py                    # Cali, Tuluá y Bucaramanga (los de la entidad de demostración)
    python ml/figura_aviso_conectado.py 05001 08001        # otros municipios, por código DIVIPOLA

Lee ml/export/backtest_conectado_2023_2024.csv (predicciones del conectado 4.1 sobre años que no vio) y escribe
ml/figuras/A10_aviso_conectado.png. No calcula nada nuevo: dibuja lo que ya está en el backtest.
- "Brote": semanas en que los casos superaron el canal endémico (columna brote_semana).
- "Aviso alto" y "aviso medio": nivel que dio el modelo esa semana, mirando 2 a 4 semanas adelante.
Los tres municipios se muestran siempre juntos, salga bien o mal el modelo en cada uno.
"""
import sys
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import pandas as pd

RAIZ = Path(__file__).resolve().parents[1]
NOMBRES = {'76001': 'Cali', '76834': 'Tuluá', '68001': 'Bucaramanga'}
TINTA, SUAVE, REJILLA = '#103E43', '#4A6A6B', '#DDE5E3'
C_BROTE, C_ALTO, C_MEDIO = '#8A979B', '#D95335', '#F4D35E'


def tramos(marcas: pd.Series) -> list[tuple[int, int]]:
    """Posiciones seguidas en True → [(inicio, ancho)] para broken_barh."""
    salida, inicio = [], None
    for i, v in enumerate(list(marcas) + [False]):
        if v and inicio is None:
            inicio = i
        if not v and inicio is not None:
            salida.append((inicio, i - inicio)); inicio = None
    return salida


def main() -> None:
    cods = sys.argv[1:] or list(NOMBRES)
    df = pd.read_csv(RAIZ / 'ml' / 'export' / 'backtest_conectado_2023_2024.csv', dtype={'cod_divipola': str})
    df['cod_divipola'] = df.cod_divipola.str.zfill(5)
    plt.rcParams.update({'font.family': 'DejaVu Sans', 'font.size': 11, 'axes.edgecolor': REJILLA, 'text.color': TINTA,
                         'axes.labelcolor': SUAVE, 'xtick.color': SUAVE, 'ytick.color': SUAVE})
    fig = plt.figure(figsize=(11, 3.3 * len(cods) + 0.9), facecolor='white')
    gs = fig.add_gridspec(len(cods) * 3, 1, height_ratios=[4, 1.1, 1.0] * len(cods), hspace=0.12)   # la tercera fila separa
    for k, cod in enumerate(cods):
        d = df[df.cod_divipola == cod].sort_values(['anio', 'semana_epi']).reset_index(drop=True)
        if d.empty:
            raise SystemExit(f'El backtest no trae el municipio {cod}')
        x = range(len(d))
        ax = fig.add_subplot(gs[3 * k])
        ax.plot(x, d.casos_reales, color=TINTA, lw=2)
        ax.set_ylim(0, None); ax.set_xlim(-0.5, len(d) - 0.5)
        ax.grid(axis='y', color=REJILLA, lw=0.8); ax.set_axisbelow(True)
        for lado in ('top', 'right', 'left'):
            ax.spines[lado].set_visible(False)
        ax.tick_params(length=0, labelbottom=False)
        ax.set_ylabel('Casos por semana')
        brote, alto, medio = d.brote_semana == 1, d.nivel == 'alto', d.nivel == 'medio'
        ax.set_title(f"{NOMBRES.get(cod, cod)}  ·  {int(brote.sum())} semanas en brote, {int(alto.sum())} con aviso alto",
                     loc='left', fontsize=13, fontweight='bold', pad=8)

        tira = fig.add_subplot(gs[3 * k + 1], sharex=ax)
        tira.broken_barh(tramos(alto), (1.1, 0.7), color=C_ALTO)
        tira.broken_barh(tramos(medio), (1.1, 0.7), color=C_MEDIO)
        tira.broken_barh(tramos(brote), (0.1, 0.7), color=C_BROTE)
        tira.set_ylim(0, 1.95); tira.set_yticks([0.45, 1.45]); tira.set_yticklabels(['Brote real', 'Aviso del modelo'])
        for lado in ('top', 'right', 'left', 'bottom'):
            tira.spines[lado].set_visible(False)
        tira.tick_params(length=0)
        pos = [i for i in x if d.semana_epi[i] in (1, 14, 27, 40)]
        tira.set_xticks(pos); tira.set_xticklabels([f"sem. {d.semana_epi[i]}\n{d.anio[i]}" if d.semana_epi[i] == 1 else f"sem. {d.semana_epi[i]}" for i in pos])
        if k < len(cods) - 1:
            tira.tick_params(labelbottom=False)
    marcas = [plt.Rectangle((0, 0), 1, 1, color=c) for c in (C_ALTO, C_MEDIO, C_BROTE)]
    fig.legend(marcas, ['Aviso alto (el modelo espera brote en 2 a 4 semanas)', 'Aviso medio', 'Semana en brote (casos sobre el canal endémico)'],
               loc='lower center', ncol=3, frameon=False, bbox_to_anchor=(0.5, 0.005), fontsize=10)
    fig.suptitle('Modelo A conectado frente a lo que pasó · 2023 y 2024, años que el modelo no vio', x=0.065, ha='left', fontsize=14, y=0.985)
    fig.subplots_adjust(left=0.13, right=0.98, top=0.93, bottom=0.07)
    salida = RAIZ / 'ml' / 'figuras' / 'A10_aviso_conectado.png'
    fig.savefig(salida, dpi=150)
    print('Guardada', salida)


if __name__ == '__main__':
    main()
