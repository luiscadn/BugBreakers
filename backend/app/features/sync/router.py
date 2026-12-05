"""POST /v1/sync (contrato 4): lote de registros anónimos del teléfono, idempotente por UUID.

POST /v1/reportes/estado (contrato 4.1): el teléfono pregunta en qué va cada reporte que envió.
"""

from __future__ import annotations

import datetime as dt
from typing import Annotated, Literal, Union

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field, TypeAdapter, ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from ...db import get_db
from ...models import EvaluacionLugar, Municipio, ReporteComunitario, TestSintomas
from ...seguridad import limiter
from ..evaluacion.router import RespuestasLugar

router = APIRouter(prefix="/v1", tags=["sync"])
MAX_LOTE = 50
Resp = Literal["si", "no", "no_se"]


class _Base(BaseModel):
    # extra="forbid": un nombre, documento, teléfono o dirección hace que el registro se rechace.
    model_config = ConfigDict(extra="forbid")
    id: str = Field(pattern=r"^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$")
    creado_en: dt.datetime
    cod_divipola: str = Field(pattern=r"^\d{5}$")
    # Exactamente 2 decimales (~1 km): no se aceptan ubicaciones exactas.
    celda_geo: str | None = Field(None, pattern=r"^-?\d{1,2}\.\d{2},-?\d{1,3}\.\d{2}$")


class RegLugar(_Base):
    tipo: Literal["evaluacion_lugar"]
    respuestas: RespuestasLugar
    probabilidad: float | None = Field(None, ge=0, le=1)
    nivel: Literal["bajo", "medio", "alto"]
    version_modelo: str | None = Field(None, max_length=20)
    version_reglas: str | None = Field(None, max_length=20)


class RegSintomas(_Base):
    tipo: Literal["test_sintomas"]
    rango_edad: Literal["<1", "1-4", "5-14", "15-44", "45-64", "65+"] | None  # None = no sabe la edad
    sintomas: dict[Annotated[str, Field(pattern=r"^[a-z_]{3,30}$")], Resp] = Field(max_length=25)
    dias_enfermedad: int | None = Field(None, ge=0, le=30)
    signo_alarma: bool
    recomienda_prueba: bool = False
    nivel: Literal["urgencias", "consulta_hoy", "consulta_vigila"]
    probabilidad: float | None = Field(None, ge=0, le=1)
    version_modelo: str | None = Field(None, max_length=20)
    version_reglas: str | None = Field(None, max_length=20)


class RegReporte(_Base):
    tipo: Literal["reporte"]
    tipo_reporte: Literal["casos_en_zona", "criadero", "fumigacion_pendiente"]
    descripcion: str | None = Field(None, max_length=280)


Registro = TypeAdapter(Annotated[Union[RegLugar, RegSintomas, RegReporte], Field(discriminator="tipo")])
TABLA = {"evaluacion_lugar": EvaluacionLugar, "test_sintomas": TestSintomas, "reporte": ReporteComunitario}


class Lote(BaseModel):
    model_config = ConfigDict(extra="forbid")
    registros: list[dict]


def _motivo(e: ValidationError) -> str:
    err = e.errors()[0]
    return f"{'.'.join(str(x) for x in err['loc'][1:] or err['loc'])}: {err['msg']}"[:200]


def _insertar_sin_duplicar(db: Session, modelo, filas: list[dict]) -> None:
    """INSERT … ON CONFLICT (id) DO NOTHING, en PostgreSQL y en SQLite."""
    if not filas:
        return
    if db.get_bind().dialect.name == "postgresql":
        from sqlalchemy.dialects.postgresql import insert
    else:
        from sqlalchemy.dialects.sqlite import insert
    db.execute(insert(modelo).values(filas).on_conflict_do_nothing(index_elements=["id"]))


@router.post("/sync")
@limiter.limit("30/minute")
def sync(request: Request, lote: Lote, db: Session = Depends(get_db)) -> dict:
    """Valida registro por registro: uno inválido va a `rechazados` y no tumba el lote."""
    if len(lote.registros) > MAX_LOTE:
        raise HTTPException(413, f"máximo {MAX_LOTE} registros por lote")
    validos, rechazados = [], []
    for crudo in lote.registros:
        try:
            validos.append(Registro.validate_python(crudo))
        except ValidationError as e:
            rechazados.append({"id": crudo.get("id") if isinstance(crudo, dict) else None, "motivo": _motivo(e)})
    codigos = set(db.scalars(select(Municipio.cod_divipola).where(
        Municipio.cod_divipola.in_({r.cod_divipola for r in validos}))))
    por_tabla: dict[str, list[dict]] = {}
    aceptados = []
    for r in validos:
        if r.cod_divipola not in codigos:
            rechazados.append({"id": r.id, "motivo": f"cod_divipola {r.cod_divipola} no existe"})
            continue
        fila = r.model_dump(exclude={"tipo"}, mode="python")
        if isinstance(r, RegLugar):
            fila["respuestas"] = r.respuestas.model_dump()
        por_tabla.setdefault(r.tipo, []).append(fila)
        aceptados.append(r.id)  # un id ya recibido cuenta como aceptado (idempotencia)
    for tipo, filas in por_tabla.items():
        _insertar_sin_duplicar(db, TABLA[tipo], filas)
    db.commit()
    return {"aceptados": aceptados, "rechazados": rechazados}


UUID4 = r"^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$"


class ConsultaEstados(BaseModel):
    model_config = ConfigDict(extra="forbid")
    ids: list[Annotated[str, Field(pattern=UUID4)]] = Field(max_length=MAX_LOTE)


@router.post("/reportes/estado")
@limiter.limit("30/minute")
def estado_reportes(request: Request, consulta: ConsultaEstados, db: Session = Depends(get_db)) -> dict:
    """Estado de los reportes cuyo id conoce el teléfono (recibido, verificado, atendido o descartado).

    Sin sesión: el id es un UUID al azar que solo existe en el teléfono que hizo el reporte, así que conocerlo es la
    llave. Solo devuelve el estado: ni la descripción, ni la zona, ni el motivo que escribió la entidad. Un id que no
    existe simplemente no aparece en la respuesta.
    """
    filas = db.execute(select(ReporteComunitario.id, ReporteComunitario.estado)
                       .where(ReporteComunitario.id.in_(consulta.ids))) if consulta.ids else []
    return {"estados": {i: e for i, e in filas}}
