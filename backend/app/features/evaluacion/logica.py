"""Reglas OPS + modelos. Debe dar lo mismo que frontend/app/src/logic (Isabella): mismas reglas y umbrales.

Síntomas (documento de solución, "Modelo B"):
1. Signo de alarma, o "no sé" en uno → urgencias, sin modelo.
2. Fiebre + al menos 2 síntomas típicos → recomendar la prueba.
3. Modelo B: probabilidad ≥ umbrales.prioridad_hoy → consulta_hoy; si no, consulta_vigila.
4. Embarazo, menor de 1 año o mayor de 65 → consulta_hoy aunque el modelo dé bajo.
"""

from __future__ import annotations

from ..modelos.servicio import cargar

VERSION_REGLAS = "ops-2026.1"
ALARMA = ["dolor_abdominal_intenso", "vomito_persistente", "sangrado", "somnolencia",
          "mareo_al_pararse", "dificultad_respirar"]
TIPICOS = ["cefalea", "dolrretroo", "malgias", "artralgia", "erupcionr"]
NO_DIAGNOSTICO = "Esto no es un diagnóstico. Solo una prueba de laboratorio hecha por personal de salud confirma el dengue."
NO_AINES = "No tomes ibuprofeno, naproxeno ni aspirina. Para la fiebre, solo acetaminofén y mucho suero oral."
MENSAJE_NIVEL = {
    "urgencias": "Ve a urgencias ahora. Si no puedes llegar, llama al 123.",
    "consulta_hoy": "Consulta hoy en un centro de salud.",
    "consulta_vigila": "Consulta en un centro de salud y vigila los signos de alarma; si aparece uno, ve a urgencias.",
}
MENSAJE_PRUEBA = "Te recomendamos hacerte la prueba de dengue en un centro de salud."
UMBRAL_HOY_DEFECTO = 0.30


def evaluar_sintomas(alarma: dict[str, str], variables: dict[str, float | None], embarazo: bool) -> dict:
    m = cargar("sintomas")
    signo = any(alarma.get(k, "no") in ("si", "no_se") for k in ALARMA)
    prueba = variables.get("fiebre") == 1 and sum(variables.get(k) == 1 for k in TIPICOS) >= 2
    prob, ajuste = None, None
    if signo:
        nivel = "urgencias"
    else:
        prob = round(m.probabilidad(variables), 4)
        nivel = "consulta_hoy" if prob >= m.umbrales.get("prioridad_hoy", UMBRAL_HOY_DEFECTO) else "consulta_vigila"
        edad = variables.get("edad")
        ajuste = ("embarazo" if embarazo else "menor_1" if edad is not None and edad < 1
                  else "mayor_65" if edad is not None and edad > 65 else None)
        if ajuste:
            nivel = "consulta_hoy"
    mensajes = [MENSAJE_NIVEL[nivel]] + ([MENSAJE_PRUEBA] if prueba and not signo else []) + [NO_DIAGNOSTICO, NO_AINES]
    return {"nivel": nivel, "signo_alarma": signo, "recomienda_prueba": bool(prueba), "probabilidad": prob,
            "ajuste_regla": ajuste, "mensajes": mensajes, "version_modelo": m.version, "version_reglas": VERSION_REGLAS}


# --- Lugar (Modelo A) ---
LLUVIA_PCT = {"nada": 10, "poca": 35, "normal": 60, "mucha": 90}
CALOR_PCT = {"menos": 25, "igual": 50, "mas": 75}
ENTORNO = ["agua_almacenada", "cortes_agua", "llantas", "basura", "recipientes", "vegetacion"]
NIVELES = ["bajo", "medio", "alto"]
UMBRALES_LUGAR_DEFECTO = {"medio": 0.30, "alto": 0.60}
TEXTO_FACTOR = {
    "lluvia": "Lluvias por encima de lo normal en las últimas semanas",
    "calor": "Más calor de lo normal para tu municipio",
    "antecedentes": "Tu municipio ha tenido brotes en los últimos años",
    **{k: t for k, t in zip(ENTORNO, ["Agua guardada en tanques o recipientes", "Cortes de agua frecuentes",
                                       "Llantas que acumulan agua", "Basura acumulada cerca",
                                       "Recipientes destapados", "Vegetación con agua quieta"])},
}


def variables_lugar(paquete: dict, respuestas: dict, clima_pct: dict | None, semana: int) -> dict:
    """Junta en un dict todo lo que puede pedir el Modelo A; el modelo toma las de su JSON (faltantes = NaN)."""
    fijas = paquete["variables_fijas"]
    v = {"altitud_m": fijas.get("altitud_m"), "pct_urbano": fijas.get("pct_urbano"),
         "anios_con_brote_5": fijas.get("anios_con_brote_5"),
         "casos_hist_semana": fijas.get("casos_hist_semana", {}).get(str(semana)),
         "oni_anom": (paquete.get("oni") or {}).get("valor")}
    lp = LLUVIA_PCT.get(respuestas.get("lluvia_2s"))
    v |= {"lluvia_2s_pct": lp, "lluvia_4s_pct": lp, "temp_2s_pct": CALOR_PCT.get(respuestas.get("calor"))}
    if clima_pct:
        # Solo la lluvia real: la temperatura de Open-Meteo no es comparable con los percentiles de NASA POWER
        # (en Tuluá 24,5 °C frente a p75 = 19,1 °C), así que la de las respuestas manda.
        v |= {f"{k}_pct": clima_pct[k] for k in ("lluvia_2s", "lluvia_4s") if k in clima_pct}
    v |= {k: (1.0 if respuestas[k] else 0.0) for k in ENTORNO if k in respuestas}
    return v


def evaluar_lugar(paquete: dict, respuestas: dict, clima_pct: dict | None, semana: int) -> dict:
    m = cargar("riesgo")
    v = variables_lugar(paquete, respuestas, clima_pct, semana)
    prob = round(m.probabilidad(v), 4)
    u = {**UMBRALES_LUGAR_DEFECTO, **{k: x for k, x in m.umbrales.items() if k in ("medio", "alto")}}
    i = 2 if prob >= u["alto"] else 1 if prob >= u["medio"] else 0
    ajustes = []
    if sum(bool(respuestas.get(k)) for k in ENTORNO) >= 3:
        ajustes.append("entorno_3_factores")
    if respuestas.get("casos_cerca"):
        ajustes.append("casos_cerca")
    i = min(2, i + len(ajustes))  # cada regla sube un escalón; es regla, no IA
    factores = []
    if (v.get("lluvia_2s_pct") or 0) >= 60:
        factores.append("lluvia")
    if (v.get("temp_2s_pct") or 0) >= 75:
        factores.append("calor")
    factores += [k for k in ENTORNO if respuestas.get(k)]
    if (v.get("anios_con_brote_5") or 0) >= 2:
        factores.append("antecedentes")
    return {"probabilidad": prob, "nivel": NIVELES[i], "frecuencia": f"{round(prob * 10)} de cada 10",
            "factores": [{"variable": f, "texto": TEXTO_FACTOR[f]} for f in factores[:3]],
            "ajustes_reglas": ajustes, "version_modelo": m.version, "version_reglas": VERSION_REGLAS,
            "aviso": "Es una estimación con datos públicos, no una declaración oficial de brote."}
