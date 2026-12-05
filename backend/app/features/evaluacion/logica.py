"""Reglas OPS + modelos. Debe dar lo mismo que frontend/app/src/logic (Isabella): mismas reglas y umbrales.

Síntomas (documento de solución, "Modelo B"):
1. Signo de alarma, o "no sé" en uno → urgencias, sin modelo.
2. Fiebre + al menos 2 síntomas típicos → recomendar la prueba.
3. Modelo B: probabilidad ≥ umbrales.prioridad_hoy → consulta_hoy; si no, consulta_vigila.
4. Embarazo, menor de 1 año o mayor de 65 → consulta_hoy aunque el modelo dé bajo.
"""

from __future__ import annotations

import math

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


def _mes_de_semana(semana: int) -> int:
    # shortcut: mes aproximado de la semana epidemiológica (±3 días en los cambios de mes); basta para elegir la tabla.
    return min(12, int((semana - 0.5) * 7 // 30.44) + 1)


def variables_lugar(paquete: dict, respuestas: dict, clima: dict | None, semana: int) -> dict:
    """Las 12 variables del Modelo A (contrato 1) con sus nombres; lo que no se pueda calcular queda None (= NaN).

    `clima` es la respuesta de /v1/clima/{cod}/reciente (mm, °C, % y percentiles). Sin clima real, la lluvia y la
    temperatura salen del cuestionario: la respuesta se traduce al valor de ese percentil en el municipio y mes.
    También deja `lluvia_pct` y `temp_pct` para explicar los factores, y los factores del entorno.
    """
    f = paquete["variables_fijas"]
    a = paquete.get("modelo_a") or {}
    sw = str(min(semana, 53))
    normal = (a.get("normales_semana") or {}).get(sw, {})
    tablas = paquete.get("percentiles_clima", {}).get("mes", {}).get(str(_mes_de_semana(semana)), {})
    lp, tp = LLUVIA_PCT.get(respuestas.get("lluvia_2s")), CALOR_PCT.get(respuestas.get("calor"))

    def del_pct(var: str, p: int | None) -> float | None:
        return (tablas.get(var) or {}).get(f"p{p}") if p is not None else None

    if clima:  # clima real de NASA POWER, la misma fuente de las tablas: reemplaza a las respuestas
        l2, l4, t2, h2 = clima.get("lluvia_2s"), clima.get("lluvia_4s"), clima.get("temp_2s"), clima.get("humedad_2s")
        pcts = clima.get("percentiles", {})
        lp, tp = pcts.get("lluvia_2s", lp), pcts.get("temp_2s", tp)
    else:
        l2, l4, t2, h2 = del_pct("lluvia_2s", lp), del_pct("lluvia_4s", lp), del_pct("temp_2s", tp), None

    def menos(x: float | None, ref: float | None) -> float | None:
        return x - ref if x is not None and ref is not None else None

    v = {"sem_sin": math.sin(2 * math.pi * semana / 52), "sem_cos": math.cos(2 * math.pi * semana / 52),
         "lluvia_2s": l2, "lluvia_4s": l4,
         "lluvia_anom_4s": menos(l4, normal.get("lluvia_4s")),
         "temp_anom_2s": menos(t2, normal.get("temp")),
         # el cuestionario no pregunta humedad: 0 = normal (contrato 1)
         "hum_anom_2s": menos(h2, normal.get("hum")) if h2 is not None else 0.0,
         "elevacion": f.get("altitud_m"),
         "log_casos_hist_semana": (a.get("log_casos_hist_semana") or {}).get(sw),
         "log_casos_hist_anual": a.get("log_casos_hist_anual"),
         "oni": (paquete.get("oni") or {}).get("valor"),
         "irca_prev": a.get("irca_prev"),
         "lluvia_pct": lp, "temp_pct": tp, "anios_con_brote_5": f.get("anios_con_brote_5")}
    v |= {k: (1.0 if respuestas[k] else 0.0) for k in ENTORNO if k in respuestas}
    return v


def evaluar_lugar(paquete: dict, respuestas: dict, clima: dict | None, semana: int) -> dict:
    m = cargar("riesgo")
    v = variables_lugar(paquete, respuestas, clima, semana)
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
    if (v.get("lluvia_pct") or 0) >= 60:
        factores.append("lluvia")
    if (v.get("temp_pct") or 0) >= 75:
        factores.append("calor")
    factores += [k for k in ENTORNO if respuestas.get(k)]
    if (v.get("anios_con_brote_5") or 0) >= 2:
        factores.append("antecedentes")
    return {"probabilidad": prob, "nivel": NIVELES[i], "frecuencia": f"{round(prob * 10)} de cada 10",
            "factores": [{"variable": f, "texto": TEXTO_FACTOR[f]} for f in factores[:3]],
            "ajustes_reglas": ajustes, "version_modelo": m.version, "version_reglas": VERSION_REGLAS,
            # con clima real, la lluvia y el calor medidos reemplazan a las respuestas del cuestionario
            "fuente_clima": "nasa-power" if clima else "cuestionario",
            "aviso": "Es una estimación con datos públicos, no una declaración oficial de brote."}
