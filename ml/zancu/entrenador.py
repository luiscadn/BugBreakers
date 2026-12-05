"""Bot entrenador de Zancu: le escribes como lo haría una persona, te dice qué entendió y lo corriges.

Uso (desde la raíz del repo):
    python ml/zancu/entrenador.py                       # conversación: una frase por línea
    python ml/zancu/entrenador.py --archivo frases.txt  # revisa un archivo con una frase por línea

En cada frase muestra las tres intenciones más probables del modelo que corre en el teléfono
(frontend/app/src/chat/modelo_zancu.json). Respondes:
    Enter      acertó la primera: la frase se guarda con esa intención
    2 o 3      la correcta es la segunda o la tercera
    nombre     la correcta es otra (por ejemplo: vacuna). "?" lista las 25
    s          saltar: no se guarda
    salir      termina (también Ctrl+D)

Al terminar agrega las frases nuevas a frases_entrenamiento.json, vuelve a entrenar y compara las cifras
de antes y después. Las frases de prueba nunca se tocan: si escribes una que ya está ahí, no se guarda.
No guardes frases con nombres, teléfonos ni direcciones.
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import entrenar_zancu as ez  # noqa: E402

ENTRENAMIENTO = ez.AQUI / 'frases_entrenamiento.json'
PRUEBA = ez.AQUI / 'frases_prueba.json'


class Modelo:
    """El mismo cálculo que hace clasificador.ts con modelo_zancu.json."""

    def __init__(self) -> None:
        p = json.loads(ez.SALIDA_APP.read_text(encoding='utf-8'))
        self.clases, self.umbrales = p['clases'], p['umbrales']
        self.indice = {g: i for i, g in enumerate(p['vocabulario'])}
        self.idf, self.coef, self.b = np.array(p['idf']), np.array(p['coef']), np.array(p['intercepto'])

    def probabilidades(self, frase: str) -> np.ndarray | None:
        x = np.zeros(len(self.idf))
        for g in ez.ngramas(frase):
            if g in self.indice:
                x[self.indice[g]] += 1
        if not x.any():
            return None
        x *= self.idf
        z = self.coef @ (x / np.linalg.norm(x)) + self.b
        e = np.exp(z - z.max())
        return e / e.sum()


def leer_metricas() -> dict:
    m = json.loads(ez.SALIDA_METRICAS.read_text(encoding='utf-8'))
    return {'frases de entrenamiento': m['frases']['entrenamiento']} | m['solo_modelo_en_prueba']


def frases_de(args) -> 'list[str] | None':
    if args.archivo:
        return [l.strip() for l in args.archivo.read_text(encoding='utf-8').splitlines() if l.strip()]
    return None


def preguntar(texto: str) -> 'str | None':
    try:
        return input(texto).strip()
    except EOFError:
        return None


def main() -> None:
    ap = argparse.ArgumentParser(description='Bot entrenador de Zancu')
    ap.add_argument('--archivo', type=Path, help='archivo de texto con una frase por línea')
    ap.add_argument('--no-entrenar', action='store_true', help='solo guarda las frases; no vuelve a entrenar')
    args = ap.parse_args()

    modelo = Modelo()
    datos = json.loads(ENTRENAMIENTO.read_text(encoding='utf-8'))
    ya = {ez.normalizar(f) for fr in datos.values() for f in fr}
    de_prueba = {ez.normalizar(f) for fr in json.loads(PRUEBA.read_text(encoding='utf-8')).values() for f in fr}
    cola = frases_de(args)
    nuevas, corregidas, vistas = [], 0, 0

    print('Zancu: escríbeme como me escribiría alguien. Enter si acerté; 2, 3 o el nombre de la intención si no; '
          '"s" salta; "salir" termina.\n')
    while True:
        if cola is not None:
            if not cola:
                break
            frase = cola.pop(0)
            print(f'Tú: {frase}')
        else:
            frase = preguntar('Tú: ')
            if frase is None or frase.lower() in ('salir', 'exit', 'q'):
                break
        norma = ez.normalizar(frase)
        if not norma:
            continue
        p = modelo.probabilidades(frase)
        if p is None:
            top = []
            print('Zancu: no reconozco ninguna letra de eso.')
        else:
            top = [modelo.clases[i] for i in np.argsort(p)[::-1][:3]]
            seguro = '' if p.max() >= modelo.umbrales['tema'] else '  (no estoy seguro: en la app decidirían las palabras clave)'
            alarma = '  ⚠ lo trataría como signo de alarma' if p[modelo.clases.index('alarma')] >= modelo.umbrales['alarma'] else ''
            print('Zancu: ' + ' · '.join(f'{k + 1}) {c} {p[modelo.clases.index(c)]:.0%}' for k, c in enumerate(top)) + seguro + alarma)
        if norma in de_prueba:
            print('       (esa frase es de la prueba: no se guarda)\n')
            continue
        if norma in ya:
            print('       (ya la tenía)\n')
            continue

        while True:
            r = preguntar('¿Correcta? ')
            if r is None:
                r = 's'
            if r == '?':
                print('       ' + ', '.join(modelo.clases))
                continue
            if r == '' and top:
                clase = top[0]
            elif r in ('2', '3') and len(top) >= int(r):
                clase = top[int(r) - 1]
            elif r.lower() in ('s', 'saltar', 'salir'):
                clase = None
            elif r in datos:
                clase = r
            else:
                print('       No conozco esa intención. "?" las lista.')
                continue
            break
        if clase is None:
            print()
            continue
        vistas += 1
        corregidas += int(not top or clase != top[0])
        datos[clase].append(norma)
        ya.add(norma)
        nuevas.append((norma, clase))
        print(f'       guardada como {clase}\n')

    if not nuevas:
        print('\nNo hay frases nuevas. No cambia nada.')
        return
    print(f'\n{len(nuevas)} frases nuevas; en {corregidas} de {vistas} el modelo se había equivocado.')
    ENTRENAMIENTO.write_text(json.dumps(datos, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    if args.no_entrenar:
        print('Guardadas. Para entrenar: python ml/zancu/entrenar_zancu.py')
        return
    antes = leer_metricas()
    print('Entrenando de nuevo...\n')
    ez.main()
    despues = leer_metricas()
    print('\nAntes y después (solo el modelo, frases de prueba):')
    for k in antes:
        print(f'  {k:28s} {antes[k]:>8} → {despues[k]:>8}')
    print('\nFalta: cd frontend/app && npm test   (paridad con el teléfono, seguridad y comparación con las palabras clave)')
    print('Si las cifras empeoran, deshaz con: git checkout ml/zancu frontend/app/src/chat/modelo_zancu.json '
          'frontend/app/src/tests/app/fixtures ml/export/zancu')


if __name__ == '__main__':
    main()
