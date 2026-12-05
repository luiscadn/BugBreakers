"""Entrena el clasificador de intención de Zancu y lo exporta para que corra en el teléfono.

Uso (desde la raíz del repo):
    pip install -r ml/requirements.txt        # basta scikit-learn y numpy
    python ml/zancu/entrenar_zancu.py

Qué hace:
- Lee frases_entrenamiento.json y frases_prueba.json (25 intenciones). Son frases redactadas para el proyecto,
  no preguntas de usuarios reales: las cifras miden si el modelo entiende otras formas de decir lo mismo.
- Compara alternativas con validación cruzada (5 pliegues) sobre el entrenamiento y elige por exactitud.
- Fija los dos umbrales con las predicciones fuera de muestra, nunca con la prueba.
- Exporta los pesos a frontend/app/src/chat/modelo_zancu.json (regresión logística sobre n-gramas de letras:
  la app la evalúa en TypeScript puro, sin internet) y casos de paridad para Vitest.
- Escribe ml/export/zancu/metricas_zancu.json con todas las cifras.

El modelo solo elige entre respuestas ya escritas en conocimiento.ts: no genera texto.
"""
import json
import re
import unicodedata
from pathlib import Path

import numpy as np
from sklearn.dummy import DummyClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score
from sklearn.model_selection import StratifiedKFold, cross_val_predict
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import make_pipeline

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parents[1]
SALIDA_APP = RAIZ / 'frontend' / 'app' / 'src' / 'chat' / 'modelo_zancu.json'
SALIDA_CASOS = RAIZ / 'frontend' / 'app' / 'src' / 'tests' / 'app' / 'fixtures' / 'casos_zancu.json'
SALIDA_METRICAS = RAIZ / 'ml' / 'export' / 'zancu' / 'metricas_zancu.json'
SEMILLA = 42
N_MIN, N_MAX = 2, 4
MAX_FALSA_ALARMA = 0.03     # parte de las frases que no son de alarma que se acepta mandar a urgencias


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


def cargar(nombre: str) -> tuple[list[str], np.ndarray]:
    d = json.loads((AQUI / nombre).read_text(encoding='utf-8'))
    return [f for fr in d.values() for f in fr], np.array([c for c, fr in d.items() for _ in fr])


def main() -> None:
    X, y = cargar('frases_entrenamiento.json')
    Xt, yt = cargar('frases_prueba.json')
    repetidas = {normalizar(a) for a in X} & {normalizar(b) for b in Xt}
    assert not repetidas, f'frases de prueba que están en el entrenamiento: {repetidas}'
    cv = StratifiedKFold(5, shuffle=True, random_state=SEMILLA)

    def lr(C: float) -> LogisticRegression:
        return LogisticRegression(C=C, max_iter=3000, class_weight='balanced')

    candidatos = {'Clase más frecuente': make_pipeline(TfidfVectorizer(analyzer=palabras), DummyClassifier())}
    candidatos['Naive Bayes sobre palabras'] = make_pipeline(TfidfVectorizer(analyzer=palabras, use_idf=False, norm=None),
                                                             MultinomialNB(alpha=0.3))
    for C in (3, 10, 30):
        candidatos[f'Regresión logística sobre palabras (C={C})'] = make_pipeline(TfidfVectorizer(analyzer=palabras), lr(C))
        candidatos[f'Regresión logística sobre n-gramas de letras (C={C})'] = make_pipeline(
            TfidfVectorizer(analyzer=ngramas, min_df=2), lr(C))

    filas = []
    for nombre, m in candidatos.items():
        oof = cross_val_predict(m, X, y, cv=cv)
        m.fit(X, y)
        pt = m.predict(Xt)
        filas.append({'alternativa': nombre, 'exactitud_validacion': round(accuracy_score(y, oof), 4),
                      'exactitud_prueba': round(accuracy_score(yt, pt), 4),
                      'f1_macro_prueba': round(f1_score(yt, pt, average='macro'), 4)})
        print(f"{nombre:58s} val {filas[-1]['exactitud_validacion']:.3f} · prueba {filas[-1]['exactitud_prueba']:.3f}")

    # Se elige solo entre las de n-gramas de letras (las que aguantan errores de escritura), por validación.
    de_letras = [f for f in filas if 'letras' in f['alternativa']]
    elegida = max(de_letras, key=lambda f: f['exactitud_validacion'])['alternativa']
    modelo = candidatos[elegida]
    clases = list(modelo[-1].classes_)
    i_alarma = clases.index('alarma')

    # Umbrales con las probabilidades fuera de muestra del entrenamiento.
    P = cross_val_predict(modelo, X, y, cv=cv, method='predict_proba')
    # 1) alarma: el umbral más bajo que deja como mucho un 3 % de las frases que no son de alarma en urgencias.
    no_alarma = np.sort(P[y != 'alarma', i_alarma])[::-1]
    u_alarma = float(no_alarma[int(np.floor(MAX_FALSA_ALARMA * len(no_alarma)))]) + 1e-6
    # 2) tema: por debajo de este valor el modelo no decide y siguen las palabras clave. Es el menor con 90 % de aciertos
    #    entre lo que acepta.
    pmax, pred = P.max(axis=1), np.array(clases)[P.argmax(axis=1)]
    u_tema = 0.9
    for u in np.arange(0.15, 0.9, 0.01):
        acepta = pmax >= u
        if acepta.sum() and (pred[acepta] == y[acepta]).mean() >= 0.90:
            u_tema = float(round(u, 2))
            break
    modelo.fit(X, y)
    vec, clf = modelo[0], modelo[-1]

    Pt = modelo.predict_proba(Xt)
    pmax_t, pred_t = Pt.max(axis=1), np.array(clases)[Pt.argmax(axis=1)]
    es_alarma = yt == 'alarma'
    metricas = {
        'nota': 'Frases redactadas para el proyecto, no preguntas de usuarios reales. Las cifras de la app completa '
                '(reglas + modelo + palabras clave) las calcula frontend/app/src/tests/app/zancu_modelo.test.ts.',
        'frases': {'entrenamiento': len(X), 'prueba': len(Xt), 'intenciones': len(clases)},
        'alternativas': filas,
        'elegida': elegida,
        'umbrales': {'tema': u_tema, 'alarma': round(u_alarma, 4),
                     'criterio': 'fijados con las predicciones fuera de muestra del entrenamiento (5 pliegues): tema = menor '
                                 'umbral con 90 % de aciertos entre lo aceptado; alarma = como mucho 3 % de frases que no '
                                 'son de alarma enviadas a urgencias'},
        'solo_modelo_en_prueba': {
            'exactitud': round(accuracy_score(yt, pred_t), 4),
            'acepta_%': round(float((pmax_t >= u_tema).mean() * 100), 1),
            'exactitud_en_lo_que_acepta': round(float((pred_t == yt)[pmax_t >= u_tema].mean()), 4),
            'alarma_detectada_%': round(float((Pt[es_alarma, i_alarma] >= u_alarma).mean() * 100), 1),
            'falsa_alarma_%': round(float((Pt[~es_alarma, i_alarma] >= u_alarma).mean() * 100), 1)},
    }

    vocab = sorted(vec.vocabulary_, key=vec.vocabulary_.get)
    pesos = {'version': '1.0.0', 'tipo': 'regresión logística multinomial sobre TF-IDF de n-gramas de letras',
             'ngramas': [N_MIN, N_MAX], 'clases': clases, 'umbrales': {'tema': u_tema, 'alarma': round(u_alarma, 4)},
             'vocabulario': vocab, 'idf': [round(float(v), 4) for v in vec.idf_],
             'coef': [[round(float(v), 3) for v in fila] for fila in clf.coef_],
             'intercepto': [round(float(v), 4) for v in clf.intercept_]}
    SALIDA_APP.write_text(json.dumps(pesos, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

    # Casos de paridad: la app debe dar la misma clase y casi la misma probabilidad (los pesos van redondeados).
    rng = np.random.default_rng(SEMILLA)
    idx = rng.choice(len(Xt), 40, replace=False)
    casos = [{'texto': Xt[i], 'clase': str(pred_t[i]), 'p': round(float(pmax_t[i]), 4)} for i in idx]
    SALIDA_CASOS.parent.mkdir(parents=True, exist_ok=True)
    SALIDA_CASOS.write_text(json.dumps(casos, ensure_ascii=False, indent=1), encoding='utf-8')
    SALIDA_METRICAS.parent.mkdir(parents=True, exist_ok=True)
    SALIDA_METRICAS.write_text(json.dumps(metricas, ensure_ascii=False, indent=2), encoding='utf-8')

    print(f'\nElegida: {elegida}\nUmbrales: tema {u_tema}, alarma {u_alarma:.4f}')
    print(json.dumps(metricas['solo_modelo_en_prueba'], ensure_ascii=False))
    print(f'Modelo: {SALIDA_APP.stat().st_size / 1024:.0f} kB, {len(vocab)} n-gramas')


if __name__ == '__main__':
    main()
