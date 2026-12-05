from __future__ import annotations

import datetime as dt
from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from ...db import get_db
from ..clima.router import reciente
from ..municipios.router import paquete_de
from .logica import evaluar_lugar, evaluar_sintomas

router = APIRouter(prefix="/v1", tags=["evaluación"])
Resp = Literal["si", "no", "no_se"]
Bin = Literal[0, 1] | None


class Alarma(BaseModel):
    model_config = ConfigDict(extra="forbid")
    dolor_abdominal_intenso: Resp = "no"
    vomito_persistente: Resp = "no"
    sangrado: Resp = "no"
    somnolencia: Resp = "no"
    mareo_al_pararse: Resp = "no"
    dificultad_respirar: Resp = "no"


class VariablesSintomas(BaseModel):
    """Las 10 variables del Modelo B (contrato 1). `null` = "no sé"."""
    model_config = ConfigDict(extra="forbid")
    fiebre: Bin = None
    cefalea: Bin = None
    dolrretroo: Bin = None
    malgias: Bin = None
    artralgia: Bin = None
    erupcionr: Bin = None
    diarrea: Bin = None
    dias_enfermedad: int | None = Field(None, ge=0, le=30)
    edad: float | None = Field(None, ge=0, le=120)
    sexo_f: Bin = None


class EntradaSintomas(BaseModel):
    model_config = ConfigDict(extra="forbid")
    cod_divipola: str | None = Field(None, pattern=r"^\d{5}$")
    alarma: Alarma
    variables: VariablesSintomas
    embarazo: bool | Literal["si", "no", "no_se"] = False  # la app manda si/no/no_se; solo "si" cuenta


@router.post("/sintomas/evaluar")
def sintomas(e: EntradaSintomas) -> dict:
    return evaluar_sintomas(e.alarma.model_dump(), e.variables.model_dump(), e.embarazo in (True, "si"))


class RespuestasLugar(BaseModel):
    model_config = ConfigDict(extra="forbid")
    zona: Literal["urbana", "rural"] | None = None
    agua_almacenada: bool = False
    cortes_agua: bool = False
    llantas: bool = False
    basura: bool = False
    recipientes: bool = False
    vegetacion: bool = False
    lluvia_2s: Literal["nada", "poca", "normal", "mucha"] | None = None
    calor: Literal["menos", "igual", "mas"] | None = None
    casos_cerca: bool = False


class EntradaLugar(BaseModel):
    model_config = ConfigDict(extra="forbid")
    cod_divipola: str = Field(pattern=r"^\d{5}$")
    respuestas: RespuestasLugar
    usar_clima_real: bool = True


def anio_semana_epi(fecha: dt.date) -> tuple[int, int]:
    """(año, semana) epidemiológica: domingo a sábado; la semana 1 contiene el 4 de enero. Igual que data_pipeline.comunes."""
    def inicio(a: int) -> dt.date:
        e4 = dt.date(a, 1, 4)
        return e4 - dt.timedelta(days=(e4.weekday() + 1) % 7)
    a = fecha.year + (fecha >= inicio(fecha.year + 1)) - (fecha < inicio(fecha.year))
    return a, (fecha - inicio(a)).days // 7 + 1


def semana_epi(fecha: dt.date) -> int:
    return anio_semana_epi(fecha)[1]


@router.post("/riesgo/evaluar")
def riesgo(e: EntradaLugar, db: Session = Depends(get_db)) -> dict:
    paquete = paquete_de(e.cod_divipola, db)
    clima_pct = None
    if e.usar_clima_real:
        try:
            clima_pct = reciente(e.cod_divipola, db)
        except Exception:  # sin clima real se usan las respuestas del cuestionario
            clima_pct = None
    return evaluar_lugar(paquete, e.respuestas.model_dump(), clima_pct, semana_epi(dt.date.today()))
