"""Casos de dengue 2025 por municipio de ocurrencia y semana, desde los microdatos del INS.

Uso (desde la raíz del repo; solo librería estándar):
    python ml/agregar_casos_2025.py

Entrada: ml/data/Datos_2025_210.xlsx y Datos_2025_220.xlsx (microdatos SIVIGILA descargados a mano del portal del INS;
no se versionan: traen una fila por paciente, con fecha de nacimiento, etnia y ocupación).
Salida: data/ml_local/casos_2025_municipio_semana.csv con cod_eve, ano, semana, cod_dpto_o, cod_mun_o, conteo.
Solo conteos: ningún dato personal sale del archivo original.

Se cuentan todas las filas, igual que el dataset abierto wns8-p38i: en 2024 su conteo del evento 210 (309.627)
coincide con el número de filas de Datos_2024_210.xlsx.
"""
import collections
import csv
import sys
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
ENTRADAS = [RAIZ / 'ml' / 'data' / f'Datos_2025_{e}.xlsx' for e in ('210', '220')]
SALIDA = RAIZ / 'data' / 'ml_local' / 'casos_2025_municipio_semana.csv'
NS = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'


def filas(ruta: Path):
    """Lee la primera hoja de un .xlsx fila por fila (sin cargarla entera en memoria)."""
    z = zipfile.ZipFile(ruta)
    textos = []
    if 'xl/sharedStrings.xml' in z.namelist():
        for _, e in ET.iterparse(z.open('xl/sharedStrings.xml')):
            if e.tag == NS + 'si':
                textos.append(''.join(t.text or '' for t in e.iter(NS + 't')))
                e.clear()
    cabecera = None
    for _, e in ET.iterparse(z.open('xl/worksheets/sheet1.xml')):
        if e.tag != NS + 'row':
            continue
        d = {}
        for c in e.findall(NS + 'c'):
            col, v = c.get('r').rstrip('0123456789'), c.find(NS + 'v')
            if c.get('t') == 's':
                d[col] = textos[int(v.text)]
            elif v is not None:
                d[col] = v.text
            else:
                d[col] = ''.join(t.text or '' for t in c.iter(NS + 't'))
        e.clear()
        if cabecera is None:
            cabecera = d
            continue
        yield {nombre: d.get(col, '') for col, nombre in cabecera.items()}


def main() -> None:
    faltan = [str(p) for p in ENTRADAS if not p.exists()]
    if faltan:
        sys.exit(f'No están {faltan}. Descárgalos del portal del INS (microdatos SIVIGILA 2025) en ml/data/.')
    entero = lambda x: str(int(float(x)))
    conteo = collections.Counter()
    for ruta in ENTRADAS:
        for r in filas(ruta):
            conteo[(entero(r['COD_EVE']), int(float(r['ANO'])), int(float(r['SEMANA'])),
                    entero(r['COD_DPTO_O']).zfill(2), entero(r['COD_MUN_O']).zfill(3))] += 1
    SALIDA.parent.mkdir(parents=True, exist_ok=True)
    with SALIDA.open('w', newline='', encoding='utf-8') as f:
        w = csv.writer(f)
        w.writerow(['cod_eve', 'ano', 'semana', 'cod_dpto_o', 'cod_mun_o', 'conteo'])
        for k, n in sorted(conteo.items()):
            w.writerow([*k, n])
    total = {e: sum(n for k, n in conteo.items() if k[0] == e) for e in ('210', '220')}
    print(f'{SALIDA}: {len(conteo):,} filas · casos {total}')


if __name__ == '__main__':
    main()
