"""Corre un cuaderno de Colab en este PC, celda por celda, y deja el avance en un log.

Uso (desde la raíz del repo, con el entorno de ml/.venv; fija PYTHONUTF8=1 para que los archivos se lean y escriban en UTF-8 como en Colab):
    ml/.venv/Scripts/python ml/correr_notebook_local.py ml/notebooks/modelos_dengue_colab_v4.ipynb

- Adapta lo propio de Colab: comenta las líneas `!pip`, cambia /content por data/ml_local/ y vuelve
  opcional la descarga con google.colab.files.
- Guarda el cuaderno ejecutado (con salidas) en data/ml_local/<nombre>_ejecutado.ipynb después de cada celda.
- Avance: data/ml_local/avance.log (una línea por celda, con su tiempo). Para verlo en vivo:
      Get-Content data/ml_local/avance.log -Wait -Tail 20
- --extra archivo.py agrega al final las celdas de ese archivo (separadas por "# %%"), p. ej. experimentos.
- Si una celda falla, se registra el error y se sigue con la siguiente (--parar-en-error para detenerse).
"""
import argparse
import os
import json
import re
import sys
import time
from pathlib import Path

import nbformat
from nbclient import NotebookClient
from nbclient.exceptions import CellExecutionError

RAIZ = Path(__file__).resolve().parents[1]
# --rapido: lo que se cambia en el cuaderno (texto exacto de la celda → reemplazo)
RAPIDO = [('USAR_CALI, USAR_SINAN, USAR_TABPFN = True, True, True', 'USAR_CALI, USAR_SINAN, USAR_TABPFN = True, False, False'),
          ('USAR_CHRONOS = True', 'USAR_CHRONOS = False')]
SALIDA = RAIZ / 'data' / 'ml_local'
# --casos-2025: el cuaderno no trae 2025 porque datos.gov.co (wns8-p38i) llega a 2024. Con el CSV de casos 2025
# (cod_eve, ano, semana, cod_dpto_o, cod_mun_o, conteo) la serie llega a 2025 y el cuaderno lo toma como prueba limpia.
ANIO_2025 = ('ANIO_INI, ANIO_FIN = 2007, 2024', 'ANIO_INI, ANIO_FIN = 2007, 2025')
ANCLA_2025 = "print('SIVIGILA 2022-2024:', len(a1_raw), 'filas')"
CODIGO_2025 = '''_c25 = pd.read_csv(r'{ruta}', dtype=str)
_c25 = _c25[_c25.cod_eve.isin(['210', '220']) & (_c25.ano == '2025')]
_c25['cod_mun_o'] = _c25.cod_dpto_o.str.zfill(2) + _c25.cod_mun_o.str.zfill(3)     # DIVIPOLA = departamento + municipio
a1_raw = pd.concat([a1_raw[a1_raw.ano.astype(str) != '2025'], _c25[['cod_eve', 'ano', 'semana', 'cod_mun_o', 'conteo']]], ignore_index=True)
print('Casos 2025 agregados:', len(_c25), 'filas ·', pd.to_numeric(_c25.conteo).sum(), 'casos')
'''


def adaptar(fuente: str) -> str:
    """Quita lo que solo funciona en Colab, sin cambiar la lógica del cuaderno."""
    lineas = []
    for l in fuente.splitlines():
        if l.lstrip().startswith('!'):
            l = re.sub(r'^(\s*)!', r'\1# (local) !', l)
        lineas.append(l)
    s = '\n'.join(lineas)
    s = s.replace("Path('/content/dengue_ml')", f"Path(r'{SALIDA / 'dengue_ml'}')")
    s = s.replace("Path('/content/nuevos')", f"Path(r'{SALIDA / 'nuevos'}')")
    s = s.replace("'/content/nuevos_experimentos'", f"r'{SALIDA / 'nuevos_experimentos'}'")
    # files.download solo existe en Colab
    s = re.sub(r'^(\s*)from google\.colab import files\s*$', r'\1files = None', s, flags=re.M)
    s = re.sub(r'^(\s*)files\.download\((.*)\)\s*$', r'\1print("(local) archivo listo:", \2)', s, flags=re.M)
    return s


def main() -> None:
    os.environ.setdefault('PYTHONUTF8', '1')  # el kernel hereda: archivos en UTF-8 como en Colab (en Windows sería cp1252)
    ap = argparse.ArgumentParser()
    ap.add_argument('cuaderno', type=Path)
    ap.add_argument('--desde', type=int, default=0, help='primera celda (las anteriores no se corren)')
    ap.add_argument('--parar-en-error', action='store_true')
    ap.add_argument('--timeout', type=int, default=4 * 3600, help='segundos máximos por celda')
    ap.add_argument('--extra', type=Path, action='append', default=[],
                    help='archivo .py con celdas "# %%" que se agregan al final (se puede repetir; van en ese orden)')
    ap.add_argument('--saltar', action='append', default=[],
                    help='expresión regular: no se corren las celdas cuya primera línea la contenga (se puede repetir)')
    ap.add_argument('--rapido', action='store_true',
                    help='apaga SINAN Brasil, TabPFN y Chronos (descargas y modelos pesados que no cambian el conectado)')
    ap.add_argument('--casos-2025', type=Path,
                    help='CSV con los casos de 2025 por municipio y semana: la serie llega a 2025 y ese año es la prueba')
    a = ap.parse_args()

    SALIDA.mkdir(parents=True, exist_ok=True)
    nb = nbformat.read(a.cuaderno, as_version=4)
    for c in nb.cells:
        if c.cell_type == 'code':
            c.source = adaptar(c.source)
            c.outputs, c.execution_count = [], None
    for extra in a.extra:
        bloques = extra.read_text(encoding='utf-8').split('\n# %%')[1:]
        nb.cells += [nbformat.v4.new_code_cell('# %%' + b) for b in bloques]
    if a.rapido:
        for viejo, nuevo in RAPIDO:
            hits = [c for c in nb.cells if c.cell_type == 'code' and viejo in c.source]
            for c in hits:
                c.source = c.source.replace(viejo, nuevo)
            print(f'--rapido: {nuevo}' if hits else f'⚠ --rapido no encontró «{viejo}»: esa parte corre completa')
    if a.casos_2025:
        ruta = a.casos_2025.resolve()
        if not ruta.exists():
            sys.exit(f'No existe {ruta}')
        cambios = [ANIO_2025, (ANCLA_2025, CODIGO_2025.format(ruta=ruta) + ANCLA_2025)]
        for viejo, nuevo in cambios:
            hits = [c for c in nb.cells if c.cell_type == 'code' and viejo in c.source]
            if not hits:
                sys.exit(f'--casos-2025 no encontró «{viejo}» en el cuaderno')
            for c in hits:
                c.source = c.source.replace(viejo, nuevo)
        print(f'--casos-2025: serie hasta 2025 con {ruta.name}')
    destino = SALIDA / f'{a.cuaderno.stem}_ejecutado.ipynb'
    log = (SALIDA / 'avance.log').open('a', encoding='utf-8')

    def escribir(msg: str) -> None:
        linea = f'{time.strftime("%H:%M:%S")} {msg}'
        print(linea, flush=True)
        log.write(linea + '\n'); log.flush()

    def primera_linea(c) -> str:
        return next((l for l in c.source.splitlines() if l.strip()), '')

    saltadas = [i for i, c in enumerate(nb.cells)
                if c.cell_type == 'code' and any(re.search(p, primera_linea(c)) for p in a.saltar)]
    codigo = [i for i, c in enumerate(nb.cells) if c.cell_type == 'code' and i >= a.desde and i not in saltadas]
    for i in saltadas:
        print(f'se salta la celda {i}: {primera_linea(nb.cells[i])[:90]}')
    cliente = NotebookClient(nb, timeout=a.timeout, kernel_name='python3', resources={'metadata': {'path': str(RAIZ)}})
    t_total = time.time()
    escribir(f'INICIO {a.cuaderno.name}: {len(codigo)} celdas de código · cuaderno ejecutado en {destino}')
    with cliente.setup_kernel():
        for n, i in enumerate(codigo, 1):
            primera = next((l for l in nb.cells[i].source.splitlines() if l.strip()), '')[:90]
            escribir(f'[{n}/{len(codigo)}] celda {i} · empieza · {primera}')
            t0 = time.time()
            try:
                cliente.execute_cell(nb.cells[i], i)
                estado = 'ok'
            except CellExecutionError as e:
                estado = 'ERROR ' + str(e).strip().splitlines()[-1][:200]
            escribir(f'[{n}/{len(codigo)}] celda {i} · {estado} · {time.time() - t0:.0f} s · total {(time.time() - t_total) / 60:.1f} min')
            nbformat.write(nb, destino)
            if estado != 'ok' and a.parar_en_error:
                break
    escribir(f'FIN · {(time.time() - t_total) / 60:.1f} min')
    tiempos = SALIDA / 'tiempos.json'
    tiempos.write_text(json.dumps({'cuaderno': a.cuaderno.name, 'minutos': round((time.time() - t_total) / 60, 1)}))


if __name__ == '__main__':
    sys.exit(main())
