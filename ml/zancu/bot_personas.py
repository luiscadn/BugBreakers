"""Bot de personas: reescribe una frase como la diría gente distinta de Colombia.

Sirve para entrenar y probar a Zancu con muchas formas de decir lo mismo: muletillas de cada región, otras palabras
para la misma cosa (zancudo, mosco, plaga; niño, pelao, chino, guagua), abreviaturas de chat y errores de escritura.

Uso (desde la raíz del repo):
    python ml/zancu/bot_personas.py                      # conversación simulada: 3 frases por persona
    python ml/zancu/bot_personas.py --persona cali -n 15 # solo una persona
    python ml/zancu/bot_personas.py --frase "mi hijo tiene fiebre"   # la misma frase dicha por cada persona

Límite: son variaciones hechas con reglas sobre frases escritas por el equipo. Imitan cómo escribe la gente, pero
no son preguntas de usuarios reales. `entrenar_zancu.py` lo usa para ampliar el entrenamiento y medir la robustez.
"""
import argparse
import json
import random
import re
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent

# Palabras que cualquier persona puede cambiar, sin importar de dónde sea.
COMUN = {
    'para': ['pa', 'para'], 'zancudo': ['zancudo', 'mosquito', 'sancudo'], 'zancudos': ['zancudos', 'mosquitos', 'sancudos'],
    'mosquito': ['mosquito', 'zancudo'], 'mosquitos': ['mosquitos', 'zancudos'], 'estomago': ['estomago', 'barriga', 'panza'],
    'barriga': ['barriga', 'estomago', 'panza'], 'vomitando': ['vomitando', 'trasbocando', 'devolviendo'],
    'medico': ['medico', 'doctor'], 'pastilla': ['pastilla', 'pasta', 'tableta'], 'mucho': ['mucho', 'harto', 'demasiado'],
    'fiebre': ['fiebre', 'fiebre', 'calentura'], 'hospital': ['hospital', 'clinica'],
}

PERSONAS = {
    'campo': {
        'inicio': ['buenas', 'vea', 'oiga', 'buenos dias', 'oiga don', 'una pregunta'], 'fin': ['', '', 'aca en la vereda', 'aca en la finca', 'pues'],
        'lexico': {'zancudo': ['mosco', 'plaga', 'zancudo'], 'zancudos': ['moscos', 'plaga', 'zancudos'], 'mosquito': ['mosco', 'zancudo'],
                   'mosquitos': ['moscos', 'zancudos'], 'barrio': ['vereda', 'caserio'], 'casa': ['finca', 'rancho', 'casa'],
                   'hijo': ['muchachito', 'muchacho', 'hijo'], 'nino': ['muchachito', 'chino', 'nino'], 'tanque': ['tanque', 'pila', 'alberca'],
                   'centro de salud': ['puesto de salud'], 'ciudad': ['pueblo'], 'municipio': ['pueblo', 'municipio'], 'fiebre': ['calentura', 'fiebre']},
        'errores': 0.18},
    'ciudad': {
        'inicio': ['hola', 'buenas', 'una pregunta', 'hola una consulta', 'buenas tardes', 'disculpa'], 'fin': ['', '', '', 'por favor', 'gracias'],
        'lexico': {'casa': ['casa', 'apartamento', 'apto'], 'barrio': ['barrio', 'conjunto', 'sector'], 'centro de salud': ['centro de salud', 'ips', 'centro medico']},
        'errores': 0.08},
    'cali': {
        'inicio': ['ve', 'oi', 'mira ve', 'mira', 've una pregunta', 'quiubo ve'], 'fin': ['', '', 've', 'o que', 'ois'],
        'lexico': {'hijo': ['pelado', 'peladito', 'hijo'], 'nino': ['pelado', 'peladito', 'nino'], 'ninos': ['pelados', 'ninos'],
                   'para': ['pa'], 'muy': ['muy', 'mas', 'bien'], 'ciudad': ['cali'], 'municipio': ['cali', 'distrito', 'municipio']},
        'errores': 0.12},
    'costa': {
        'inicio': ['eche', 'aja', 'aja y', 'mi llave', 'compa', 'oye'], 'fin': ['', '', 'eche', 'mi llave', 'compa'],
        'lexico': {'hijo': ['pelao', 'hijo'], 'nino': ['pelao', 'pelaito', 'nino'], 'nina': ['pelaa', 'nina'], 'ninos': ['pelaos', 'ninos'],
                   'para': ['pa'], 'zancudo': ['mosquito', 'plaga'], 'zancudos': ['mosquitos', 'la plaga'], 'mucho': ['full', 'bastante', 'mucho'],
                   'tanque': ['tanque', 'alberca', 'caneca']},
        'errores': 0.14},
    'paisa': {
        'inicio': ['parce', 'ey parce', 'quiubo', 'home', 'mijo', 'ave maria'], 'fin': ['', 'pues', 'pues', 'parce', 'home'],
        'lexico': {'vomitando': ['trasbocando', 'vomitando'], 'enfermo': ['maluco', 'enfermo'], 'mal': ['maluco', 'mal'], 'tanque': ['tanque', 'poceta'],
                   'pastilla': ['pastica', 'pastilla'], 'hijo': ['nino', 'pelao', 'hijo']},
        'errores': 0.10},
    'bogota_boyaca': {
        'inicio': ['sumerce', 'buenas sumerce', 'quiubo', 'buen dia', 'una preguntica', 'disculpe'], 'fin': ['', '', 'sumerce', 'por favor', 'si senor'],
        'lexico': {'hijo': ['chino', 'hijo'], 'nino': ['chino', 'chinito', 'nino'], 'ninos': ['chinos', 'ninos'], 'mucho': ['harto', 'mucho']},
        'errores': 0.08},
    'narino_cauca': {
        'inicio': ['vera', 'buenas', 'buen dia', 'vera pues', 'oiga'], 'fin': ['', '', 'pues', 'no mas', 'vera'],
        'lexico': {'bebe': ['guagua'], 'nino': ['guagua', 'nino'], 'nina': ['guagua', 'nina'], 'hijo': ['guagua', 'hijo'], 'fiebre': ['calentura', 'fiebre']},
        'errores': 0.12},
    'joven_chat': {
        'inicio': ['', '', 'hola', 'ola', 'hey', 'oye'], 'fin': ['', '', 'xfa', 'porfa', 'ayuda', 'bro'],
        'lexico': {'que': ['q', 'k', 'que'], 'por': ['x'], 'porque': ['xq', 'pq'], 'por que': ['xq', 'pq'], 'donde': ['dnd', 'donde'], 'como': ['cmo', 'como'],
                   'bien': ['bn'], 'con': ['cn', 'con'], 'de': ['d', 'de'], 'tambien': ['tb', 'tmb'], 'para': ['pa', 'xa'], 'gracias': ['grax', 'gracias'],
                   'estoy': ['toy', 'estoy'], 'mucho': ['muxo', 'mucho']},
        'errores': 0.16},
    'adulto_mayor': {
        'inicio': ['disculpe', 'buenas tardes', 'muy buenas', 'me hace el favor', 'joven una pregunta', 'perdone la molestia'],
        'fin': ['', '', 'por favor', 'muchas gracias', 'si es tan amable', 'dios lo bendiga'],
        'lexico': {'hijo': ['hijo', 'nieto'], 'pastilla': ['pastilla', 'remedio'], 'medicamento': ['remedio', 'droga'], 'medico': ['doctor', 'medico']},
        'errores': 0.10},
}

VECINAS = {'a': 'sq', 'e': 'wr', 'i': 'uo', 'o': 'ip', 'u': 'yi', 's': 'ad', 'n': 'bm', 'r': 'et', 'l': 'k', 'c': 'xv', 'd': 'sf', 't': 'ry', 'm': 'n'}


def _error(palabra: str, rng: random.Random) -> str:
    """Un error de escritura de los que se cometen en un celular."""
    if len(palabra) < 4:
        return palabra
    i = rng.randrange(1, len(palabra) - 1)
    tipo = rng.choice(['borra', 'repite', 'cambia', 'vecina', 'ortografia', 'ortografia'])
    if tipo == 'borra':
        return palabra[:i] + palabra[i + 1:]
    if tipo == 'repite':
        return palabra[:i] + palabra[i] + palabra[i:]
    if tipo == 'cambia':
        return palabra[:i] + palabra[i + 1] + palabra[i] + palabra[i + 2:]
    if tipo == 'vecina' and palabra[i] in VECINAS:
        return palabra[:i] + rng.choice(VECINAS[palabra[i]]) + palabra[i + 1:]
    for a, b in rng.sample([('v', 'b'), ('b', 'v'), ('z', 's'), ('ce', 'se'), ('ci', 'si'), ('h', ''), ('ll', 'y'), ('y', 'll'), ('qu', 'k'), ('gu', 'g'), ('mb', 'nb')], 11):
        if a in palabra:
            return palabra.replace(a, b, 1)
    return palabra


def _cambiar(texto: str, lexico: dict, rng: random.Random, prob: float) -> str:
    for clave in sorted(lexico, key=len, reverse=True):
        if rng.random() < prob:
            texto = re.sub(rf'\b{re.escape(clave)}\b', lambda _: rng.choice(lexico[clave]), texto)
    return texto


def variar(frase: str, persona: str, rng: random.Random) -> str:
    """Una variante de la frase (ya normalizada: minúsculas y sin tildes) dicha por esa persona."""
    p = PERSONAS[persona]
    t = _cambiar(frase, p['lexico'], rng, 0.7)
    t = _cambiar(t, COMUN, rng, 0.25)
    if rng.random() < 0.45:
        t = f"{rng.choice(p['inicio'])} {t}"
    if rng.random() < 0.35:
        t = f"{t} {rng.choice(p['fin'])}"
    t = ' '.join(_error(w, rng) if rng.random() < p['errores'] else w for w in t.split())
    return re.sub(r'\s+', ' ', t).strip()


def generar(frase: str, n: int, rng: random.Random, personas: 'list[str] | None' = None) -> list[tuple[str, str]]:
    """Hasta n variantes distintas de la frase, repartidas entre las personas: [(variante, persona)]."""
    personas = personas or list(PERSONAS)
    salida, vistas = [], {frase}
    orden = rng.sample(personas, len(personas))
    for k in range(n * 3):
        if len(salida) >= n:
            break
        persona = orden[k % len(orden)]
        v = variar(frase, persona, rng)
        if v and v not in vistas:
            vistas.add(v)
            salida.append((v, persona))
    return salida


def main() -> None:
    sys.path.insert(0, str(AQUI))
    import entrenar_zancu as ez
    from entrenador import Modelo

    ap = argparse.ArgumentParser(description='Bot de personas para Zancu')
    ap.add_argument('--persona', choices=list(PERSONAS))
    ap.add_argument('-n', type=int, default=3, help='frases por persona')
    ap.add_argument('--frase', help='frase para decir como cada persona')
    ap.add_argument('--semilla', type=int, default=7)
    a = ap.parse_args()
    rng = random.Random(a.semilla)
    modelo = Modelo()
    base = json.loads((AQUI / 'frases_prueba.json').read_text(encoding='utf-8'))
    pares = [(f, c) for c, fr in base.items() for f in fr]
    for persona in ([a.persona] if a.persona else list(PERSONAS)):
        print(f'\n— {persona} —')
        for _ in range(a.n):
            frase, clase = (a.frase, None) if a.frase else rng.choice(pares)
            v = variar(ez.normalizar(frase), persona, rng)
            p = modelo.probabilidades(v)
            entendio = '(nada)' if p is None else f'{modelo.clases[int(p.argmax())]} {p.max():.0%}'
            marca = '' if clase is None else ('  ✓' if p is not None and modelo.clases[int(p.argmax())] == clase else f'  ✗ era {clase}')
            print(f'  {persona}: {v}\n     Zancu entiende: {entendio}{marca}')


if __name__ == '__main__':
    main()
