"""Piezas comunes del panel y del mapa: semana epidemiológica, permisos por municipio y privacidad."""

from __future__ import annotations

import datetime as dt

from fastapi import HTTPException

from ..evaluacion.logica import UMBRALES_LUGAR_DEFECTO
from ..modelos.servicio import cargar

# Privacidad: un grupo con menos de 5 registros no devuelve el número (contrato 3, reglas comunes).
MINIMO_GRUPO = 5
# Los registros de demostración se insertan con este prefijo en el id; así la respuesta puede decir "simulado".
PREFIJO_DEMO = "demo-"
# Predicciones que no salen de un modelo real: el modelo falso (0,5 fijo) y las de demostración.
VERSION_DEMO = "demo"
VERSIONES_SIMULADAS = {"falso", VERSION_DEMO}
_COLOMBIA = dt.timezone(dt.timedelta(hours=-5))


def anio_semana_epi(fecha: dt.date) -> tuple[int, int]:
    """Año y semana epidemiológica (domingo a sábado; la semana 1 contiene el 4 de enero).
    Misma convención que `semana_epi` de evaluacion y que data_pipeline."""
    def inicio(a: int) -> dt.date:
        e4 = dt.date(a, 1, 4)
        return e4 - dt.timedelta(days=(e4.weekday() + 1) % 7)
    a = fecha.year + (fecha >= inicio(fecha.year + 1)) - (fecha < inicio(fecha.year))
    return a, (fecha - inicio(a)).days // 7 + 1


def fecha_local(momento: dt.datetime) -> dt.date:
    """Fecha en hora de Colombia. SQLite devuelve la hora sin zona: se toma como UTC."""
    if momento.tzinfo is None:
        momento = momento.replace(tzinfo=dt.timezone.utc)
    return momento.astimezone(_COLOMBIA).date()


def ocultar(conteo: int) -> int | None:
    """El número, o `None` si el grupo es de 1 a 4 registros. El cero sí se muestra: no identifica a nadie."""
    return None if 0 < conteo < MINIMO_GRUPO else conteo


def permitidos(usuario: dict) -> set[str] | None:
    """Municipios que el usuario puede ver. `None` = todos (admin, o lista vacía en el token)."""
    if usuario["rol"] == "admin" or not usuario.get("municipios"):
        return None
    return set(usuario["municipios"])


def exigir_municipio(usuario: dict, cod: str) -> None:
    p = permitidos(usuario)
    if p is not None and cod not in p:
        raise HTTPException(403, f"sin permiso para el municipio {cod}")


def nivel_riesgo(probabilidad: float | None) -> str:
    """bajo, medio o alto con los umbrales del JSON del Modelo A (o los de defecto); `sin_datos` sin probabilidad."""
    if probabilidad is None:
        return "sin_datos"
    u = {**UMBRALES_LUGAR_DEFECTO, **{k: x for k, x in cargar("riesgo").umbrales.items() if k in ("medio", "alto")}}
    return "alto" if probabilidad >= u["alto"] else "medio" if probabilidad >= u["medio"] else "bajo"
