"""Endpoints del panel de entidades (contrato 3.2 a 3.7). Todos exigen JWT de rol `entidad` o `admin`.

El panel nunca devuelve personas: solo conteos, y los grupos de 1 a 4 registros salen ocultos (`ocultar`).
"""

from __future__ import annotations

import csv
import datetime as dt
import io
from collections import Counter, defaultdict
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ...db import get_db
from ...models import Auditoria, CasoSemana, EvaluacionLugar, Municipio, PrediccionRiesgo, ReporteComunitario, TestSintomas
from ...seguridad import requiere_rol
from .comun import PREFIJO_DEMO, anio_semana_epi, exigir_municipio, fecha_local, ocultar, permitidos
from .mapa import resumen, vigentes

router = APIRouter(prefix="/v1/panel", tags=["panel"])
_entidad = requiere_rol("entidad", "admin")

Estado = Literal["recibido", "verificado", "atendido", "descartado"]
TipoReporte = Literal["casos_en_zona", "criadero", "fumigacion_pendiente"]
TIPOS_REPORTE: tuple[str, ...] = ("casos_en_zona", "criadero", "fumigacion_pendiente")
TRANSICIONES: dict[str, set[str]] = {
    "recibido": {"verificado", "descartado"},
    "verificado": {"atendido", "descartado"},
    "atendido": set(),
    "descartado": set(),
}
PESOS = {"riesgo": 0.6, "tests": 0.25, "reportes": 0.15}
CRITERIO = ("prioridad = 0,6 × probabilidad de brote + 0,25 × cuestionarios con recomendación de prueba "
            "+ 0,15 × reportes sin descartar; los dos últimos son de 7 días y se dividen por el máximo de la lista")
ACCION_ESTADO = "reporte_estado"
CONTEOS = ("evaluaciones_lugar", "tests", "tests_recomendacion", "signos_alarma")


def _alcance(consulta, columna, usuario: dict, cod: str | None):
    """Limita la consulta al municipio pedido (403 si no es del usuario) o a todos los del usuario."""
    if cod is not None:
        exigir_municipio(usuario, cod)
        return consulta.where(columna == cod)
    p = permitidos(usuario)
    return consulta if p is None else consulta.where(columna.in_(p))


def _hay_demo(*grupos) -> bool:
    return any(str(r.id).startswith(PREFIJO_DEMO) for g in grupos for r in g)


# ---------- 3.2 ranking ----------

@router.get("/ranking")
def ranking(
    depto: str | None = Query(None, pattern=r"^\d{2}$"),
    anio: int | None = Query(None, ge=2007, le=2100),
    semana: int | None = Query(None, ge=1, le=53),
    limite: int = Query(20, ge=1, le=100),
    u: dict = Depends(_entidad),
    db: Session = Depends(get_db),
) -> dict:
    vigente, preds, _ = vigentes(db, anio, semana)
    desde = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=7)

    tests = list(db.scalars(_alcance(select(TestSintomas), TestSintomas.cod_divipola, u, None)
                            .where(TestSintomas.creado_en >= desde, TestSintomas.recomienda_prueba.is_(True))))
    reportes = list(db.scalars(_alcance(select(ReporteComunitario), ReporteComunitario.cod_divipola, u, None)
                               .where(ReporteComunitario.creado_en >= desde,
                                      ReporteComunitario.estado != "descartado")))
    # Los grupos ocultos no suman a la prioridad: así el orden tampoco revela conteos pequeños.
    n_tests = {c: ocultar(n) for c, n in Counter(t.cod_divipola for t in tests).items()}
    n_reportes = {c: ocultar(n) for c, n in Counter(r.cod_divipola for r in reportes).items()}

    municipios = list(db.scalars(_alcance(select(Municipio), Municipio.cod_divipola, u, None)))
    if depto:
        municipios = [m for m in municipios if m.cod_divipola.startswith(depto)]
    max_t = max([n_tests.get(m.cod_divipola) or 0 for m in municipios], default=0)
    max_r = max([n_reportes.get(m.cod_divipola) or 0 for m in municipios], default=0)

    zonas = []
    for m in municipios:
        cod = m.cod_divipola
        p = preds.get(cod)
        if p is None and cod not in n_tests and cod not in n_reportes:
            continue  # sin predicción ni señales: no entra al ranking
        t, r = n_tests.get(cod, 0), n_reportes.get(cod, 0)
        prioridad = (PESOS["riesgo"] * (p.probabilidad if p else 0)
                     + PESOS["tests"] * ((t or 0) / max_t if max_t else 0)
                     + PESOS["reportes"] * ((r or 0) / max_r if max_r else 0))
        zonas.append({"cod": cod, "nombre": m.nombre, "departamento": m.departamento,
                      "prioridad": round(prioridad, 4),
                      "probabilidad": round(p.probabilidad, 4) if p else None,
                      "nivel_riesgo": p.nivel if p else "sin_datos",
                      "tests_recomendacion_7d": t, "reportes_7d": r,
                      "pocos_datos": t is None or r is None})
    zonas.sort(key=lambda z: (-z["prioridad"], z["cod"]))
    info = resumen(preds)
    return {
        "anio": vigente[0] if vigente else None,
        "semana": vigente[1] if vigente else None,
        "fecha_dato": info["fecha_dato"],
        "simulado": info["simulado"] or _hay_demo(tests, reportes),
        "criterio": CRITERIO,
        "zonas": [{"posicion": i, **z} for i, z in enumerate(zonas[:limite], start=1)],
    }


# ---------- conteos por semana (3.3, 3.4 y 3.7) ----------

def _fila_vacia() -> dict:
    return {**dict.fromkeys(CONTEOS, 0), "reportes": dict.fromkeys(TIPOS_REPORTE, 0)}


def _semanas(evaluaciones, tests, reportes) -> dict[tuple[str, int, int], dict]:
    """Conteos por (municipio, año, semana epidemiológica). Hace el papel de la vista `estadistica_zona_semana`.

    shortcut: se agrega en Python para que funcione igual en SQLite y PostgreSQL; pasar a una vista SQL
    si el volumen crece más allá de la demostración.
    """
    filas: dict[tuple[str, int, int], dict] = defaultdict(_fila_vacia)

    def clave(r) -> tuple[str, int, int]:
        return (r.cod_divipola, *anio_semana_epi(fecha_local(r.creado_en)))

    for e in evaluaciones:
        filas[clave(e)]["evaluaciones_lugar"] += 1
    for t in tests:
        f = filas[clave(t)]
        f["tests"] += 1
        f["tests_recomendacion"] += bool(t.recomienda_prueba)
        f["signos_alarma"] += bool(t.signo_alarma)
    for r in reportes:
        if r.estado != "descartado" and r.tipo_reporte in TIPOS_REPORTE:
            filas[clave(r)]["reportes"][r.tipo_reporte] += 1
    return filas


def _publica(f: dict) -> dict:
    """Aplica la regla de menos de 5 a una fila de conteos."""
    campos = {k: ocultar(f[k]) for k in CONTEOS}
    reportes = {k: ocultar(v) for k, v in f["reportes"].items()}
    # El porcentaje solo se da si sus dos números se muestran; si no, permitiría deducir el oculto.
    visible = campos["tests"] and campos["tests_recomendacion"] is not None
    pct = round(100 * f["tests_recomendacion"] / f["tests"], 1) if visible else None
    return {**campos, "pct_recomendacion": pct, "reportes": reportes,
            "pocos_datos": None in campos.values() or None in reportes.values()}


def _registros(db: Session, u: dict, cod: str | None, desde: dt.date | None, hasta: dt.date | None) -> list[list]:
    """Evaluaciones, tests y reportes del alcance del usuario, entre dos fechas (hora de Colombia)."""
    salida = []
    for tabla in (EvaluacionLugar, TestSintomas, ReporteComunitario):
        consulta = _alcance(select(tabla), tabla.cod_divipola, u, cod)
        # Margen de un día por la zona horaria; el corte exacto se hace abajo, en fecha local.
        if desde:
            consulta = consulta.where(tabla.creado_en >= dt.datetime.combine(desde, dt.time.min) - dt.timedelta(days=1))
        if hasta:
            consulta = consulta.where(tabla.creado_en <= dt.datetime.combine(hasta, dt.time.max) + dt.timedelta(days=1))
        salida.append([r for r in db.scalars(consulta)
                       if (not desde or fecha_local(r.creado_en) >= desde)
                       and (not hasta or fecha_local(r.creado_en) <= hasta)])
    return salida


def _rango(desde: dt.date | None, hasta: dt.date | None) -> tuple[dt.date, dt.date]:
    hasta = hasta or fecha_local(dt.datetime.now(dt.timezone.utc))
    desde = desde or hasta - dt.timedelta(weeks=8)
    if desde > hasta:
        raise HTTPException(400, "`desde` no puede ser posterior a `hasta`")
    return desde, hasta


@router.get("/estadisticas")
def estadisticas(
    cod: str | None = Query(None, pattern=r"^\d{5}$"),
    desde: dt.date | None = None,
    hasta: dt.date | None = None,
    u: dict = Depends(_entidad),
    db: Session = Depends(get_db),
) -> dict:
    desde, hasta = _rango(desde, hasta)
    evaluaciones, tests, reportes = _registros(db, u, cod, desde, hasta)
    # Sin `cod` se suman los municipios del usuario: se agrupa solo por semana.
    total: dict[tuple[int, int], dict] = defaultdict(_fila_vacia)
    for (_, anio, semana), f in _semanas(evaluaciones, tests, reportes).items():
        t = total[(anio, semana)]
        for k in CONTEOS:
            t[k] += f[k]
        for tipo, n in f["reportes"].items():
            t["reportes"][tipo] += n
    return {
        "cod": cod, "desde": desde.isoformat(), "hasta": hasta.isoformat(),
        "fecha_dato": hasta.isoformat(),
        "simulado": _hay_demo(evaluaciones, tests, reportes),
        "semanas": [{"anio": a, "semana": s, **_publica(f)} for (a, s), f in sorted(total.items())],
    }


COLUMNAS_CSV = ["cod_divipola", "municipio", "anio", "semana", "evaluaciones_lugar", "tests", "tests_recomendacion",
                "pct_recomendacion", "signos_alarma", "reportes_casos_en_zona", "reportes_criadero",
                "reportes_fumigacion_pendiente", "pocos_datos"]


def _filas_exportar(db: Session, u: dict, cod: str | None, desde: dt.date, hasta: dt.date) -> list[list]:
    """Una fila por municipio y semana, en el orden de COLUMNAS_CSV. Los conteos ocultos (1 a 4) van en None."""
    nombres = {m.cod_divipola: m.nombre for m in db.scalars(select(Municipio))}
    filas = []
    for (c, anio, semana), f in sorted(_semanas(*_registros(db, u, cod, desde, hasta)).items()):
        p = _publica(f)
        filas.append([c, nombres.get(c, ""), anio, semana, p["evaluaciones_lugar"], p["tests"], p["tests_recomendacion"],
                      p["pct_recomendacion"], p["signos_alarma"], *(p["reportes"][t] for t in TIPOS_REPORTE),
                      "si" if p["pocos_datos"] else "no"])
    return filas


def _auditar_exportacion(db: Session, u: dict, formato: str, cod: str | None, desde: dt.date, hasta: dt.date) -> None:
    db.add(Auditoria(usuario_id=int(u["sub"]), accion=f"exportar_{formato}",
                     detalle={"cod": cod, "desde": desde.isoformat(), "hasta": hasta.isoformat()}))
    db.commit()


@router.get("/exportar.csv")
def exportar(
    cod: str | None = Query(None, pattern=r"^\d{5}$"),
    desde: dt.date | None = None,
    hasta: dt.date | None = None,
    u: dict = Depends(_entidad),
    db: Session = Depends(get_db),
) -> Response:
    desde, hasta = _rango(desde, hasta)
    salida = io.StringIO()
    w = csv.writer(salida, lineterminator="\n")
    w.writerow(COLUMNAS_CSV)
    for fila in _filas_exportar(db, u, cod, desde, hasta):
        w.writerow(["" if x is None else x for x in fila])  # los conteos ocultos van vacíos
    _auditar_exportacion(db, u, "csv", cod, desde, hasta)
    archivo = f"estadisticas_{cod or 'todos'}_{desde}_{hasta}.csv"
    # BOM para que Excel abra bien las tildes.
    return Response("﻿" + salida.getvalue(), media_type="text/csv; charset=utf-8",
                    headers={"Content-Disposition": f'attachment; filename="{archivo}"'})


XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


@router.get("/exportar.xlsx")
def exportar_xlsx(
    cod: str | None = Query(None, pattern=r"^\d{5}$"),
    desde: dt.date | None = None,
    hasta: dt.date | None = None,
    u: dict = Depends(_entidad),
    db: Session = Depends(get_db),
) -> Response:
    """Lo mismo que exportar.csv, en Excel: números como números, encabezado fijo y una hoja «Notas»."""
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill

    desde, hasta = _rango(desde, hasta)
    filas = _filas_exportar(db, u, cod, desde, hasta)
    libro = Workbook()
    hoja = libro.active
    hoja.title = "Estadísticas"
    hoja.append(COLUMNAS_CSV)
    for celda in hoja[1]:
        celda.font = Font(bold=True, color="FFFFFF")
        celda.fill = PatternFill("solid", fgColor="02484B")
    for fila in filas:
        hoja.append(fila)  # None queda como celda vacía: conteo oculto
    hoja.freeze_panes = "A2"
    hoja.auto_filter.ref = hoja.dimensions
    for i, nombre in enumerate(COLUMNAS_CSV, start=1):
        largo = max([len(nombre)] + [len(str(f[i - 1])) for f in filas if f[i - 1] is not None])
        hoja.column_dimensions[hoja.cell(1, i).column_letter].width = min(largo + 2, 40)
    notas = libro.create_sheet("Notas")
    for linea in (
        ["Alerta Dengue · estadísticas del panel"],
        ["Periodo", f"{desde} a {hasta}"],
        ["Municipio", cod or "todos los permitidos para tu usuario"],
        ["Generado", dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")],
        [],
        ["Una fila por municipio y semana epidemiológica. Solo conteos: sin datos de personas ni ubicaciones."],
        ["Los grupos de 1 a 4 registros van vacíos y la columna pocos_datos dice «si», para que nadie sea identificado."],
        ["Si el periodo incluye datos de demostración (rotulados SIMULADO en el panel), van mezclados: no usar en un informe oficial."],
    ):
        notas.append(linea)
    notas["A1"].font = Font(bold=True, size=13)
    notas.column_dimensions["A"].width = 18
    salida = io.BytesIO()
    libro.save(salida)
    _auditar_exportacion(db, u, "xlsx", cod, desde, hasta)
    archivo = f"estadisticas_{cod or 'todos'}_{desde}_{hasta}.xlsx"
    return Response(salida.getvalue(), media_type=XLSX, headers={"Content-Disposition": f'attachment; filename="{archivo}"'})


# ---------- 3.3 serie del municipio ----------

def _anio_semana(texto: str | None) -> tuple[int, int] | None:
    if texto is None:
        return None
    anio, _, semana = texto.partition("-")
    return int(anio), int(semana)


@router.get("/zonas/{cod}/serie")
def serie(
    cod: str,
    desde: str | None = Query(None, pattern=r"^\d{4}-\d{1,2}$", description="AAAA-SS"),
    hasta: str | None = Query(None, pattern=r"^\d{4}-\d{1,2}$", description="AAAA-SS"),
    u: dict = Depends(_entidad),
    db: Session = Depends(get_db),
) -> dict:
    exigir_municipio(u, cod)
    municipio = db.get(Municipio, cod)
    if municipio is None:
        raise HTTPException(404, f"municipio {cod} no existe")

    preds: dict[tuple[int, int], PrediccionRiesgo] = {}
    for p in db.scalars(select(PrediccionRiesgo).where(PrediccionRiesgo.cod_divipola == cod)
                        .order_by(PrediccionRiesgo.emitida_en)):
        preds[(p.anio, p.semana_epi)] = p
    evaluaciones, tests, reportes = _registros(db, u, cod, None, None)
    senales = {(a, s): f for (_, a, s), f in _semanas(evaluaciones, tests, reportes).items()}
    casos = {(c.anio, c.semana_epi): c for c in db.scalars(select(CasoSemana).where(CasoSemana.cod_divipola == cod))}

    ini, fin = _anio_semana(desde), _anio_semana(hasta)
    puntos = []
    for clave in sorted(set(preds) | set(senales) | set(casos)):
        if (ini and clave < ini) or (fin and clave > fin):
            continue
        p, c = preds.get(clave), casos.get(clave)
        f = senales.get(clave) or _fila_vacia()
        pub = _publica(f)
        puntos.append({
            "anio": clave[0], "semana": clave[1],
            # Casos observados del SIVIGILA; null en las semanas que aún no se publican.
            "casos": c.casos if c else None,
            "incidencia_100k": round(c.incidencia_100k, 1) if c and c.incidencia_100k is not None else None,
            # Límite superior del canal endémico (percentil 75 de los 5 años previos): lo que se usa hoy.
            "limite_canal_endemico": round(c.canal_p75, 1) if c and c.canal_p75 is not None else None,
            "probabilidad": round(p.probabilidad, 4) if p else None,
            "nivel_riesgo": p.nivel if p else "sin_datos",
            "tests": pub["tests"], "tests_recomendacion": pub["tests_recomendacion"],
            "reportes": ocultar(sum(f["reportes"].values())),
        })
    info = resumen({str(k): p for k, p in preds.items()})
    con_casos = sorted(casos)
    return {"cod": cod, "nombre": municipio.nombre, "fecha_dato": info["fecha_dato"],
            "casos_hasta": {"anio": con_casos[-1][0], "semana": con_casos[-1][1]} if con_casos else None,
            "simulado": info["simulado"] or _hay_demo(evaluaciones, tests, reportes),
            "puntos": puntos}


# ---------- 3.5 y 3.6 reportes ----------

def _ultimos_cambios(db: Session, ids: set[str]) -> dict[str, Auditoria]:
    """Último cambio de estado de cada reporte. El motivo vive en `Auditoria`, no en el reporte.

    shortcut: recorre toda la auditoría de cambios de estado; pasar el motivo a una columna del reporte
    cuando la tabla se pueda migrar.
    """
    cambios: dict[str, Auditoria] = {}
    for a in db.scalars(select(Auditoria).where(Auditoria.accion == ACCION_ESTADO).order_by(Auditoria.id)):
        if a.detalle.get("reporte_id") in ids:
            cambios[a.detalle["reporte_id"]] = a
    return cambios


def _reporte(r: ReporteComunitario, municipio: str | None, cambio: Auditoria | None) -> dict:
    return {"id": r.id, "tipo": r.tipo_reporte, "cod_divipola": r.cod_divipola, "municipio": municipio,
            "celda_geo": r.celda_geo, "descripcion": r.descripcion, "creado_en": r.creado_en.isoformat(),
            "estado": r.estado, "motivo_estado": cambio.detalle.get("motivo") if cambio else None,
            "actualizado_en": cambio.en.isoformat() if cambio else None,
            "simulado": r.id.startswith(PREFIJO_DEMO)}


@router.get("/reportes")
def reportes(
    cod: str | None = Query(None, pattern=r"^\d{5}$"),
    estado: Estado | None = None,
    tipo: TipoReporte | None = None,
    pagina: int = Query(1, ge=1),
    tamano: int = Query(50, ge=1, le=200),
    u: dict = Depends(_entidad),
    db: Session = Depends(get_db),
) -> dict:
    consulta = _alcance(select(ReporteComunitario), ReporteComunitario.cod_divipola, u, cod)
    if estado:
        consulta = consulta.where(ReporteComunitario.estado == estado)
    if tipo:
        consulta = consulta.where(ReporteComunitario.tipo_reporte == tipo)
    todos = list(db.scalars(consulta.order_by(ReporteComunitario.creado_en.desc(), ReporteComunitario.id)))
    pagina_actual = todos[(pagina - 1) * tamano: pagina * tamano]
    nombres = {m.cod_divipola: m.nombre for m in db.scalars(
        select(Municipio).where(Municipio.cod_divipola.in_({r.cod_divipola for r in pagina_actual})))}
    cambios = _ultimos_cambios(db, {r.id for r in pagina_actual})
    return {"total": len(todos), "pagina": pagina, "tamano": tamano, "simulado": _hay_demo(pagina_actual),
            "reportes": [_reporte(r, nombres.get(r.cod_divipola), cambios.get(r.id)) for r in pagina_actual]}


class CambioEstado(BaseModel):
    model_config = ConfigDict(extra="forbid")
    estado: Estado
    motivo: str = Field(min_length=5, max_length=280)


@router.patch("/reportes/{id}")
def cambiar_estado(id: str, cambio: CambioEstado, u: dict = Depends(_entidad), db: Session = Depends(get_db)) -> dict:
    r = db.get(ReporteComunitario, id)
    if r is None:
        raise HTTPException(404, f"reporte {id} no existe")
    exigir_municipio(u, r.cod_divipola)
    if cambio.estado not in TRANSICIONES[r.estado]:
        raise HTTPException(409, f"no se puede pasar de {r.estado} a {cambio.estado}")
    registro = Auditoria(usuario_id=int(u["sub"]), accion=ACCION_ESTADO,
                         detalle={"reporte_id": r.id, "de": r.estado, "a": cambio.estado,
                                  "motivo": cambio.motivo.strip()})
    r.estado = cambio.estado
    db.add(registro)
    db.commit()
    municipio = db.get(Municipio, r.cod_divipola)
    return _reporte(r, municipio.nombre if municipio else None, registro)
