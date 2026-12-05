"""Entrena el clasificador de intención de Zancu y lo exporta para que corra en el teléfono.

Uso (desde la raíz del repo):
    pip install -r ml/requirements.txt        # basta scikit-learn y numpy
    python ml/zancu/entrenar_zancu.py         # unos minutos

Qué hace:
- Lee las frases escritas por el equipo: frases_entrenamiento.json (generales) y frases_personas.json (campo, ciudad,
  Cali, Costa, paisa, Bogotá y Boyacá, Nariño y Cauca, jóvenes y adultos mayores). 25 intenciones.
- El bot de personas (bot_personas.py) reescribe cada frase de entrenamiento como la dirían esas personas, con otras
  palabras y errores de escritura. Así el modelo ve miles de formas de decir lo mismo.
- Compara alternativas con validación cruzada **por grupos**: una frase y todas sus variantes van siempre al mismo
  pliegue, para que el modelo no se evalúe con variantes de frases que ya vio.
- Fija los dos umbrales con las predicciones fuera de muestra (3 repeticiones de 5 pliegues) y los promedia sobre
  200 remuestreos de las frases. Así un puñado de frases nuevas no los mueve. Nunca se usa la prueba.
- Mide en tres pruebas que no entran al entrenamiento: la general, la de personas (escrita a mano por región) y la
  general reescrita por el bot (robustez).
- Exporta los pesos a frontend/app/src/chat/modelo_zancu.json y casos de paridad para Vitest.

Ninguna frase es de un usuario real. El modelo solo elige entre respuestas ya escritas: no genera texto.
"""
import json
import random
import re
import sys
import unicodedata
from pathlib import Path

import numpy as np
from sklearn.dummy import DummyClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score
from sklearn.model_selection import StratifiedGroupKFold, cross_val_predict
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import make_pipeline

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parents[1]
SALIDA_APP = RAIZ / 'frontend' / 'app' / 'src' / 'chat' / 'modelo_zancu.json'
SALIDA_CASOS = RAIZ / 'frontend' / 'app' / 'src' / 'tests' / 'app' / 'fixtures' / 'casos_zancu.json'
SALIDA_METRICAS = RAIZ / 'ml' / 'export' / 'zancu' / 'metricas_zancu.json'
SALIDA_MUESTRA = RAIZ / 'ml' / 'export' / 'zancu' / 'muestra_bot_personas.json'
SEMILLA = 42
N_MIN, N_MAX = 2, 4
VARIANTES = 8                # variantes del bot por cada frase de entrenamiento
MAX_NGRAMAS = 3500           # tope del vocabulario, para que el modelo pese poco en el teléfono
MAX_FALSA_ALARMA = 0.03      # parte de las frases que no son de alarma que se acepta mandar a urgencias
ACIERTO_MINIMO = 0.90        # aciertos que debe tener el modelo entre las frases que decide
REMUESTREOS = 200


def normalizar(t: str) -> str:
    """Igual que normalizar() de frontend/app/src/chat/motor.ts: minúsculas, sin tildes ni signos."""
    t = unicodedata.normalize('NFD', t.lower())
    t = re.sub(r'[̀-ͯ]', '', t)
    t = re.sub(r'[^a-z0-9ñ\s]', ' ', t)
    return re.sub(r'\s+', ' ', t).strip()


def ngramas(t: str) -> list[str]:
    """N-gramas de 2 a 4 letras dentro de cada palabra, con un espacio a cada lado. Igual en clasificador.ts."""
    salida = []
    for palabra in normalizar(t).split(' '):
        if not palabra:
            continue
        w = f' {palabra} '
        for n in range(N_MIN, N_MAX + 1):
            salida += [w[i:i + n] for i in range(len(w) - n + 1)]
    return salida


def palabras(t: str) -> list[str]:
    return normalizar(t).split(' ')


def leer(nombre: str) -> dict:
    return json.loads((AQUI / nombre).read_text(encoding='utf-8'))


def planas(d: dict) -> list[tuple[str, str]]:
    """{intención: [frases]} → [(frase normalizada, intención)]."""
    return [(normalizar(f), c) for c, fr in d.items() for f in fr]


def por_persona(d: dict) -> list[tuple[str, str, str]]:
    """{persona: {intención: [frases]}} → [(frase normalizada, intención, persona)]."""
    return [(normalizar(f), c, p) for p, temas in d.items() for c, fr in temas.items() for f in fr]


def umbral_tema(pmax: np.ndarray, acierto: np.ndarray, w: np.ndarray) -> float:
    """El umbral más bajo con el que el modelo acierta al menos el 90 % de lo que decide (con pesos w)."""
    for u in np.arange(0.15, 0.91, 0.01):
        acepta = (pmax >= u) * w
        if acepta.sum() and (acepta * acierto).sum() / acepta.sum() >= ACIERTO_MINIMO:
            return float(u)
    return 0.90


def umbral_alarma(p_alarma: np.ndarray, w: np.ndarray) -> float:
    """El umbral más bajo que deja como mucho un 3 % de las frases que no son de alarma en urgencias (con pesos w)."""
    orden = np.argsort(p_alarma)[::-1]
    acum = np.cumsum(w[orden]) / w.sum()
    return float(p_alarma[orden][np.searchsorted(acum, MAX_FALSA_ALARMA)]) + 1e-6


def main() -> None:
    sys.path.insert(0, str(AQUI))
    import bot_personas as bot

    # ---------- frases escritas por el equipo
    base = planas(leer('frases_entrenamiento.json')) + [(f, c) for f, c, _ in por_persona(leer('frases_personas.json'))]
    prueba = planas(leer('frases_prueba.json'))
    prueba_pers = por_persona(leer('frases_prueba_personas.json'))
    de_prueba = {f for f, _ in prueba} | {f for f, _, _ in prueba_pers}
    repetidas = {f for f, _ in base} & de_prueba
    assert not repetidas, f'frases de prueba que están en el entrenamiento: {repetidas}'

    # ---------- el bot de personas amplía el entrenamiento; cada frase y sus variantes forman un grupo
    rng = random.Random(SEMILLA)
    X, y, grupo, muestra = [], [], [], {}
    for g, (frase, clase) in enumerate(base):
        X.append(frase); y.append(clase); grupo.append(g)
        for variante, persona in bot.generar(frase, VARIANTES, rng):
            if variante in de_prueba:
                continue
            X.append(variante); y.append(clase); grupo.append(g)
            if len(muestra.setdefault(persona, [])) < 8 and rng.random() < 0.02:
                muestra[persona].append({'original': frase, 'variante': variante, 'intencion': clase})
    y, grupo = np.array(y), np.array(grupo)
    print(f'{len(base)} frases escritas → {len(X)} con las variantes del bot ({len(set(y))} intenciones)')

    Xt, yt = [f for f, _ in prueba], np.array([c for _, c in prueba])
    Xp, yp, pp = [f for f, _, _ in prueba_pers], np.array([c for _, c, _ in prueba_pers]), np.array([p for _, _, p in prueba_pers])
    rng_t = random.Random(SEMILLA + 1)
    Xr, yr = [], []
    for f, c in prueba:                       # la prueba general dicha por el bot: mide robustez, no entra a entrenar
        for v, _ in bot.generar(f, 3, rng_t):
            Xr.append(v); yr.append(c)
    yr = np.array(yr)

    def lr(C: float) -> LogisticRegression:
        return LogisticRegression(C=C, max_iter=2000, class_weight='balanced')

    def letras(C: float):
        return make_pipeline(TfidfVectorizer(analyzer=ngramas, min_df=3, max_features=MAX_NGRAMAS), lr(C))

    candidatos = {'Clase más frecuente': make_pipeline(TfidfVectorizer(analyzer=palabras), DummyClassifier()),
                  'Naive Bayes sobre palabras': make_pipeline(TfidfVectorizer(analyzer=palabras, use_idf=False, norm=None), MultinomialNB(alpha=0.3)),
                  'Regresión logística sobre palabras (C=10)': make_pipeline(TfidfVectorizer(analyzer=palabras, min_df=2), lr(10))}
    candidatos |= {f'Regresión logística sobre n-gramas de letras (C={C})': letras(C) for C in (3, 10, 30)}

    def pliegues(semilla: int):
        return StratifiedGroupKFold(5, shuffle=True, random_state=semilla)

    filas = []
    for nombre, m in candidatos.items():
        oof = cross_val_predict(m, X, y, groups=grupo, cv=pliegues(SEMILLA), n_jobs=-1)
        m.fit(X, y)
        filas.append({'alternativa': nombre, 'exactitud_validacion': round(accuracy_score(y, oof), 4),
                      'exactitud_prueba': round(accuracy_score(yt, m.predict(Xt)), 4),
                      'exactitud_prueba_personas': round(accuracy_score(yp, m.predict(Xp)), 4),
                      'f1_macro_prueba': round(f1_score(yt, m.predict(Xt), average='macro'), 4)})
        print(f"{nombre:56s} val {filas[-1]['exactitud_validacion']:.3f} · prueba {filas[-1]['exactitud_prueba']:.3f}"
              f" · personas {filas[-1]['exactitud_prueba_personas']:.3f}")

    # Se elige solo entre las de n-gramas de letras (las que aguantan errores de escritura), por validación.
    elegida = max((f for f in filas if 'letras' in f['alternativa']), key=lambda f: f['exactitud_validacion'])['alternativa']
    modelo = candidatos[elegida]
    clases = list(modelo[-1].classes_)
    i_alarma = clases.index('alarma')

    # ---------- umbrales: probabilidades fuera de muestra (3 × 5 pliegues por grupos) y promedio sobre remuestreos
    P = np.mean([cross_val_predict(modelo, X, y, groups=grupo, cv=pliegues(SEMILLA + r), method='predict_proba', n_jobs=-1)
                 for r in range(3)], axis=0)
    pmax, acierto = P.max(axis=1), (np.array(clases)[P.argmax(axis=1)] == y).astype(float)
    no_alarma = y != 'alarma'
    rs = np.random.default_rng(SEMILLA)
    n_grupos = grupo.max() + 1
    us_tema, us_alarma = [], []
    for _ in range(REMUESTREOS):
        w = np.bincount(rs.integers(0, n_grupos, n_grupos), minlength=n_grupos)[grupo].astype(float)   # remuestreo de frases enteras
        us_tema.append(umbral_tema(pmax, acierto, w))
        us_alarma.append(umbral_alarma(P[no_alarma, i_alarma], w[no_alarma]))
    u_tema, u_alarma = round(float(np.median(us_tema)), 2), round(float(np.median(us_alarma)), 4)

    modelo.fit(X, y)
    vec, clf = modelo[0], modelo[-1]

    def medir(Xs: list[str], ys: np.ndarray) -> dict:
        Ps = modelo.predict_proba(Xs)
        pm, pr = Ps.max(axis=1), np.array(clases)[Ps.argmax(axis=1)]
        al = ys == 'alarma'
        return {'frases': len(Xs), 'exactitud': round(accuracy_score(ys, pr), 4),
                'acepta_%': round(float((pm >= u_tema).mean() * 100), 1),
                'exactitud_en_lo_que_acepta': round(float((pr == ys)[pm >= u_tema].mean()), 4),
                'alarma_detectada_%': round(float((Ps[al, i_alarma] >= u_alarma).mean() * 100), 1) if al.any() else None,
                'falsa_alarma_%': round(float((Ps[~al, i_alarma] >= u_alarma).mean() * 100), 1)}

    metricas = {
        'nota': 'Frases redactadas para el proyecto y variantes hechas por el bot de personas; no son preguntas de usuarios '
                'reales. Las cifras de la app completa (reglas + modelo + palabras clave) las calcula '
                'frontend/app/src/tests/app/zancu_modelo.test.ts.',
        'frases': {'escritas': len(base), 'entrenamiento': len(X), 'variantes_por_frase': VARIANTES, 'prueba': len(Xt),
                   'prueba_personas': len(Xp), 'prueba_bot': len(Xr), 'intenciones': len(clases)},
        'alternativas': filas,
        'elegida': elegida,
        'umbrales': {'tema': u_tema, 'alarma': u_alarma,
                     'criterio': 'predicciones fuera de muestra (3 repeticiones de 5 pliegues por grupos); mediana de '
                                 f'{REMUESTREOS} remuestreos de las frases. tema = menor umbral con {ACIERTO_MINIMO:.0%} de aciertos '
                                 f'entre lo que decide; alarma = como mucho {MAX_FALSA_ALARMA:.0%} de frases que no son de alarma '
                                 'enviadas a urgencias',
                     'estabilidad': {'tema_p5_p95': [round(float(np.percentile(us_tema, 5)), 2), round(float(np.percentile(us_tema, 95)), 2)],
                                     'alarma_p5_p95': [round(float(np.percentile(us_alarma, 5)), 4), round(float(np.percentile(us_alarma, 95)), 4)]}},
        'validacion_fuera_de_muestra': {'acepta_%': round(float((pmax >= u_tema).mean() * 100), 1),
                                        'exactitud_en_lo_que_acepta': round(float(acierto[pmax >= u_tema].mean()), 4),
                                        'falsa_alarma_%': round(float((P[no_alarma, i_alarma] >= u_alarma).mean() * 100), 1),
                                        'alarma_detectada_%': round(float((P[~no_alarma, i_alarma] >= u_alarma).mean() * 100), 1)},
        'solo_modelo_en_prueba': medir(Xt, yt),
        'solo_modelo_en_prueba_personas': medir(Xp, yp) | {
            'exactitud_por_persona': {p: round(float(accuracy_score(yp[pp == p], modelo.predict([x for x, q in zip(Xp, pp) if q == p]))), 3)
                                      for p in sorted(set(pp))}},
        'solo_modelo_en_prueba_dicha_por_el_bot': medir(Xr, yr),
    }

    vocab = sorted(vec.vocabulary_, key=vec.vocabulary_.get)
    pesos = {'version': '2.0.0', 'tipo': 'regresión logística multinomial sobre TF-IDF de n-gramas de letras',
             'ngramas': [N_MIN, N_MAX], 'clases': clases, 'umbrales': {'tema': u_tema, 'alarma': u_alarma},
             'vocabulario': vocab, 'idf': [round(float(v), 4) for v in vec.idf_],
             'coef': [[round(float(v), 3) for v in fila] for fila in clf.coef_],
             'intercepto': [round(float(v), 4) for v in clf.intercept_]}
    SALIDA_APP.write_text(json.dumps(pesos, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

    # Casos de paridad: la app debe dar la misma clase y casi la misma probabilidad (los pesos van redondeados).
    todo = Xt + Xp
    Pa = modelo.predict_proba(todo)
    idx = np.random.default_rng(SEMILLA).choice(len(todo), 40, replace=False)
    casos = [{'texto': todo[i], 'clase': clases[int(Pa[i].argmax())], 'p': round(float(Pa[i].max()), 4)} for i in idx]
    SALIDA_CASOS.parent.mkdir(parents=True, exist_ok=True)
    SALIDA_CASOS.write_text(json.dumps(casos, ensure_ascii=False, indent=1), encoding='utf-8')
    SALIDA_METRICAS.parent.mkdir(parents=True, exist_ok=True)
    SALIDA_METRICAS.write_text(json.dumps(metricas, ensure_ascii=False, indent=2), encoding='utf-8')
    SALIDA_MUESTRA.write_text(json.dumps(muestra, ensure_ascii=False, indent=1), encoding='utf-8')

    print(f'\nElegida: {elegida}')
    print(f"Umbrales: tema {u_tema} (5 %–95 %: {metricas['umbrales']['estabilidad']['tema_p5_p95']}), "
          f"alarma {u_alarma} ({metricas['umbrales']['estabilidad']['alarma_p5_p95']})")
    for k in ('solo_modelo_en_prueba', 'solo_modelo_en_prueba_personas', 'solo_modelo_en_prueba_dicha_por_el_bot'):
        print(k, json.dumps(metricas[k], ensure_ascii=False))
    print(f'Modelo: {SALIDA_APP.stat().st_size / 1024:.0f} kB, {len(vocab)} n-gramas')


if __name__ == '__main__':
    main()
