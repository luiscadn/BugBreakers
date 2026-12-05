"""Tablas de la base (documento de solución, "Entidades de la base de datos")."""

from __future__ import annotations

import datetime as dt

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base


def _ahora() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


class Municipio(Base):
    __tablename__ = "municipio"
    cod_divipola: Mapped[str] = mapped_column(String(5), primary_key=True)
    nombre: Mapped[str] = mapped_column(String(120))
    departamento: Mapped[str] = mapped_column(String(120))
    lat: Mapped[float] = mapped_column(Float)
    lon: Mapped[float] = mapped_column(Float)
    altitud_m: Mapped[float | None] = mapped_column(Float)
    poblacion: Mapped[int | None] = mapped_column(Integer)
    pct_urbano: Mapped[float | None] = mapped_column(Float)


class PaqueteMunicipio(Base):
    __tablename__ = "paquete_municipio"
    cod_divipola: Mapped[str] = mapped_column(ForeignKey("municipio.cod_divipola"), primary_key=True)
    version: Mapped[str] = mapped_column(String(20))
    json: Mapped[dict] = mapped_column(JSON)
    actualizado_en: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_ahora)


class PrediccionRiesgo(Base):
    __tablename__ = "prediccion_riesgo"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    cod_divipola: Mapped[str] = mapped_column(ForeignKey("municipio.cod_divipola"), index=True)
    anio: Mapped[int] = mapped_column(Integer)
    semana_epi: Mapped[int] = mapped_column(Integer)
    probabilidad: Mapped[float] = mapped_column(Float)
    nivel: Mapped[str] = mapped_column(String(10))
    factores: Mapped[list] = mapped_column(JSON, default=list)
    version_modelo: Mapped[str] = mapped_column(String(20))
    emitida_en: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_ahora)


class CasoSemana(Base):
    """Casos observados (dengue + dengue grave) por municipio y semana epidemiológica, desde municipio_semana.csv.
    Para el mapa y la serie del panel: casos recientes, incidencia y comparación con el canal endémico."""
    __tablename__ = "caso_semana"
    cod_divipola: Mapped[str] = mapped_column(ForeignKey("municipio.cod_divipola"), primary_key=True)
    anio: Mapped[int] = mapped_column(Integer, primary_key=True)
    semana_epi: Mapped[int] = mapped_column(Integer, primary_key=True)
    casos: Mapped[int] = mapped_column(Integer)
    incidencia_100k: Mapped[float | None] = mapped_column(Float)
    canal_p75: Mapped[float | None] = mapped_column(Float)


class _RegistroCiudadano:
    """Campos comunes de lo que llega por /v1/sync. `id` es el UUID creado en el teléfono (idempotencia)."""
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    creado_en: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True))
    recibido_en: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    cod_divipola: Mapped[str] = mapped_column(String(5), index=True)
    celda_geo: Mapped[str | None] = mapped_column(String(20))


class EvaluacionLugar(_RegistroCiudadano, Base):
    __tablename__ = "evaluacion_lugar"
    respuestas: Mapped[dict] = mapped_column(JSON)
    probabilidad: Mapped[float | None] = mapped_column(Float)
    nivel: Mapped[str] = mapped_column(String(10))
    version_modelo: Mapped[str | None] = mapped_column(String(20))
    version_reglas: Mapped[str | None] = mapped_column(String(20))


class TestSintomas(_RegistroCiudadano, Base):
    __tablename__ = "test_sintomas"
    rango_edad: Mapped[str | None] = mapped_column(String(6), nullable=True)  # None = no sabe la edad
    sintomas: Mapped[dict] = mapped_column(JSON)
    dias_enfermedad: Mapped[int | None] = mapped_column(Integer)
    signo_alarma: Mapped[bool] = mapped_column(Boolean)
    recomienda_prueba: Mapped[bool] = mapped_column(Boolean)
    nivel: Mapped[str] = mapped_column(String(16))
    probabilidad: Mapped[float | None] = mapped_column(Float)
    version_modelo: Mapped[str | None] = mapped_column(String(20))
    version_reglas: Mapped[str | None] = mapped_column(String(20))


class ReporteComunitario(_RegistroCiudadano, Base):
    __tablename__ = "reporte_comunitario"
    tipo_reporte: Mapped[str] = mapped_column(String(24))
    descripcion: Mapped[str | None] = mapped_column(String(280))
    estado: Mapped[str] = mapped_column(String(16), default="recibido")


class CentroSalud(Base):
    __tablename__ = "centro_salud"
    id: Mapped[str] = mapped_column(String(20), primary_key=True)  # codigohabilitacionsede del REPS
    cod_divipola: Mapped[str] = mapped_column(ForeignKey("municipio.cod_divipola"), index=True)
    nombre: Mapped[str] = mapped_column(String(200))
    direccion: Mapped[str | None] = mapped_column(String(200))
    telefono: Mapped[str | None] = mapped_column(String(40))
    lat: Mapped[float | None] = mapped_column(Float)
    lon: Mapped[float | None] = mapped_column(Float)
    tipo: Mapped[str] = mapped_column(String(20))
    tiene_urgencias: Mapped[bool | None] = mapped_column(Boolean)


class Precaucion(Base):
    __tablename__ = "precaucion"
    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    texto: Mapped[str] = mapped_column(Text)
    condiciones: Mapped[dict] = mapped_column(JSON, default=dict)
    prioridad: Mapped[int] = mapped_column(Integer, default=0)
    version: Mapped[str] = mapped_column(String(20))


class UsuarioEntidad(Base):
    __tablename__ = "usuario_entidad"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(160), unique=True)
    clave_hash: Mapped[str] = mapped_column(String(80))
    rol: Mapped[str] = mapped_column(String(10))  # entidad | admin
    municipios: Mapped[list] = mapped_column(JSON, default=list)  # vacío = todos (admin)
    activo: Mapped[bool] = mapped_column(Boolean, default=True)


class Auditoria(Base):
    __tablename__ = "auditoria"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    usuario_id: Mapped[int | None] = mapped_column(ForeignKey("usuario_entidad.id"))
    accion: Mapped[str] = mapped_column(String(60))
    detalle: Mapped[dict] = mapped_column(JSON, default=dict)
    en: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_ahora)
