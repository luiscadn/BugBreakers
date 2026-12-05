"""Panel y mapa (contrato 3.1 a 3.7): permisos por rol, regla de menos de 5 y estados de los reportes."""

import datetime as dt
import uuid

import pytest

from app import models as m
from app.db import SessionLocal
from app.features.panel.comun import anio_semana_epi
from app.seguridad import hash_clave

AHORA = dt.datetime.now(dt.timezone.utc)


def _reporte(cod, tipo="criadero"):
    return m.ReporteComunitario(id=str(uuid.uuid4()), creado_en=AHORA, cod_divipola=cod, tipo_reporte=tipo)


def _test(cod, recomienda=True, alarma=False):
    return m.TestSintomas(id=str(uuid.uuid4()), creado_en=AHORA, cod_divipola=cod, rango_edad="15-44", sintomas={},
                          signo_alarma=alarma, recomienda_prueba=recomienda, nivel="consulta_hoy")


@pytest.fixture(scope="module", autouse=True)
def datos_panel():
    """Tuluá (del usuario `sec@demo.co`) con 6 tests y 2 reportes; Cali, ajeno, con 7 reportes y predicción."""
    with SessionLocal() as db:
        for t in (m.Auditoria, m.ReporteComunitario, m.TestSintomas, m.EvaluacionLugar, m.PrediccionRiesgo,
                  m.CasoSemana):
            db.query(t).delete()
        db.merge(m.Municipio(cod_divipola="76001", nombre="CALI", departamento="VALLE DEL CAUCA",
                             lat=3.43, lon=-76.52, poblacion=2_200_000))
        if not db.query(m.UsuarioEntidad).filter_by(email="admin@demo.co").first():
            db.add(m.UsuarioEntidad(email="admin@demo.co", clave_hash=hash_clave("clave-segura-2"), rol="admin"))
        db.add_all([_test("76834") for _ in range(5)] + [_test("76834", recomienda=False, alarma=True)])
        db.add_all([_reporte("76834"), _reporte("76834", tipo="casos_en_zona")])
        db.add_all([_reporte("76001") for _ in range(7)])
        db.add(m.PrediccionRiesgo(cod_divipola="76001", anio=2024, semana_epi=48, probabilidad=0.62, nivel="alto",
                                  version_modelo="1.0.0"))
        db.add(m.PrediccionRiesgo(cod_divipola="76834", anio=2024, semana_epi=48, probabilidad=0.10, nivel="bajo",
                                  version_modelo="1.0.0"))
        # Casos observados: 5 semanas en Cali (la más vieja no cuenta como reciente) y 1 en Tuluá.
        db.add_all([m.CasoSemana(cod_divipola="76001", anio=2024, semana_epi=s, casos=100 + s, incidencia_100k=5.0,
                                 canal_p75=80.0) for s in range(48, 53)])
        db.add(m.CasoSemana(cod_divipola="76834", anio=2024, semana_epi=52, casos=9, incidencia_100k=4.5))
        db.commit()
    yield


def _token(client, email, clave):
    token = client.post("/v1/auth/login", json={"email": email, "clave": clave}).json()["token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def entidad(client):
    return _token(client, "sec@demo.co", "clave-segura-1")


@pytest.fixture
def admin(client):
    return _token(client, "admin@demo.co", "clave-segura-2")


def test_semana_epidemiologica():
    assert anio_semana_epi(dt.date(2024, 12, 28)) == (2024, 52)
    assert anio_semana_epi(dt.date(2024, 12, 29)) == (2025, 1)  # domingo: empieza la semana 1 de 2025
    assert anio_semana_epi(dt.date(2026, 1, 3)) == (2025, 53)


def test_panel_exige_token(client):
    for ruta in ("/v1/panel/ranking", "/v1/panel/estadisticas", "/v1/panel/reportes", "/v1/panel/exportar.csv",
                 "/v1/panel/zonas/76834/serie"):
        assert client.get(ruta).status_code == 401, ruta


def test_entidad_solo_ve_sus_municipios(client, entidad, admin):
    assert client.get("/v1/panel/estadisticas?cod=76001", headers=entidad).status_code == 403
    assert client.get("/v1/panel/zonas/76001/serie", headers=entidad).status_code == 403
    assert client.get("/v1/panel/reportes?cod=76001", headers=entidad).status_code == 403
    propios = client.get("/v1/panel/reportes", headers=entidad).json()
    assert propios["total"] == 2 and {r["cod_divipola"] for r in propios["reportes"]} == {"76834"}
    assert [z["cod"] for z in client.get("/v1/panel/ranking", headers=entidad).json()["zonas"]] == ["76834"]
    assert client.get("/v1/panel/reportes", headers=admin).json()["total"] == 9


def test_grupos_de_menos_de_5_salen_ocultos(client, entidad):
    semanas = client.get("/v1/panel/estadisticas?cod=76834", headers=entidad).json()["semanas"]
    assert len(semanas) == 1
    s = semanas[0]
    assert s["tests"] == 6 and s["tests_recomendacion"] == 5 and s["pct_recomendacion"] == 83.3
    assert s["signos_alarma"] is None  # 1 caso: oculto
    assert s["reportes"] == {"casos_en_zona": None, "criadero": None, "fumigacion_pendiente": 0}
    assert s["evaluaciones_lugar"] == 0 and s["pocos_datos"] is True


def test_ranking_ordena_por_prioridad(client, admin):
    r = client.get("/v1/panel/ranking", headers=admin).json()
    assert (r["anio"], r["semana"]) == (2024, 48) and "prioridad" in r["criterio"]
    cali, tulua = r["zonas"]
    assert cali["cod"] == "76001" and cali["posicion"] == 1 and cali["reportes_7d"] == 7
    assert cali["prioridad"] > tulua["prioridad"]
    # Tuluá: sus 5 tests con recomendación se muestran; sus 2 reportes no.
    assert tulua["tests_recomendacion_7d"] == 5 and tulua["reportes_7d"] is None and tulua["pocos_datos"] is True


def test_serie_del_municipio(client, entidad):
    s = client.get("/v1/panel/zonas/76834/serie", headers=entidad).json()
    assert s["nombre"] == "TULUÁ"
    pred = next(p for p in s["puntos"] if (p["anio"], p["semana"]) == (2024, 48))
    assert pred["probabilidad"] == 0.1 and pred["nivel_riesgo"] == "bajo" and pred["tests"] == 0
    assert pred["casos"] is None  # Tuluá solo tiene casos en la semana 52
    con_casos = next(p for p in s["puntos"] if (p["anio"], p["semana"]) == (2024, 52))
    assert con_casos["casos"] == 9 and con_casos["incidencia_100k"] == 4.5
    assert con_casos["limite_canal_endemico"] is None and s["casos_hasta"] == {"anio": 2024, "semana": 52}
    actual = s["puntos"][-1]
    assert actual["tests"] == 6 and actual["reportes"] is None and actual["probabilidad"] is None
    assert client.get("/v1/panel/zonas/99999/serie", headers=entidad).status_code == 403


def test_cambio_de_estado_de_un_reporte(client, entidad, admin):
    rep = client.get("/v1/panel/reportes?estado=recibido", headers=entidad).json()["reportes"][0]
    ruta = f"/v1/panel/reportes/{rep['id']}"
    assert client.patch(ruta, json={"estado": "verificado"}, headers=entidad).status_code == 422  # falta el motivo
    salto = client.patch(ruta, json={"estado": "atendido", "motivo": "salto de estado"}, headers=entidad)
    assert salto.status_code == 409
    ok = client.patch(ruta, json={"estado": "verificado", "motivo": "Confirmado en visita"}, headers=entidad)
    assert ok.status_code == 200 and ok.json()["estado"] == "verificado"
    assert ok.json()["motivo_estado"] == "Confirmado en visita"
    listado = client.get("/v1/panel/reportes?estado=verificado", headers=entidad).json()["reportes"]
    assert listado[0]["motivo_estado"] == "Confirmado en visita" and listado[0]["actualizado_en"]
    with SessionLocal() as db:
        assert db.query(m.Auditoria).filter_by(accion="reporte_estado").count() == 1
        ajeno = db.query(m.ReporteComunitario).filter_by(cod_divipola="76001").first().id
    assert client.patch(f"/v1/panel/reportes/{ajeno}", json={"estado": "verificado", "motivo": "no es mío"},
                        headers=entidad).status_code == 403
    assert client.patch("/v1/panel/reportes/no-existe", json={"estado": "verificado", "motivo": "no existe"},
                        headers=admin).status_code == 404


def test_exportar_csv(client, entidad):
    r = client.get("/v1/panel/exportar.csv?cod=76834", headers=entidad)
    assert r.status_code == 200 and r.headers["content-type"].startswith("text/csv")
    assert "attachment" in r.headers["content-disposition"]
    lineas = r.text.lstrip("﻿").strip().split("\n")
    assert lineas[0].startswith("cod_divipola,municipio,anio,semana")
    campos = lineas[1].split(",")
    assert campos[0] == "76834" and campos[5] == "6" and campos[8] == "" and campos[-1] == "si"


def test_mapa_riesgo(client):
    r = client.get("/v1/mapa/riesgo?nivel=municipio&depto=76").json()
    assert (r["anio"], r["semana"], r["simulado"]) == (2024, 48, False)
    valores = {v["cod"]: v for v in r["valores"]}
    assert valores["76001"]["nivel_riesgo"] == "alto" and valores["76834"]["probabilidad"] == 0.1
    # Casos recientes: las últimas 4 semanas publicadas (49 a 52 de 2024), no la 48.
    assert r["casos_hasta"] == {"anio": 2024, "semana": 52, "semanas": 4}
    assert valores["76001"]["casos_4s"] == 149 + 150 + 151 + 152 and valores["76001"]["incidencia_100k"] == 20.0
    assert valores["76834"]["casos_4s"] == 9 and valores["76834"]["incidencia_100k"] == 4.5
    deptos = client.get("/v1/mapa/riesgo?nivel=departamento").json()["valores"]
    valle = next(v for v in deptos if v["cod"] == "76")
    assert 0.6 < valle["probabilidad"] <= 0.62 and valle["nivel_riesgo"] == "alto"  # pesa la población de Cali
    assert valle["casos_4s"] == 611 and valle["incidencia_100k"] is None  # Tuluá no tiene población cargada
    vacia = client.get("/v1/mapa/riesgo?nivel=municipio&anio=2020&semana=1").json()
    assert all(v["nivel_riesgo"] == "sin_datos" and v["probabilidad"] is None for v in vacia["valores"])
    assert client.get("/v1/mapa/riesgo?nivel=comuna").status_code == 501
    assert client.get("/v1/mapa/riesgo?nivel=barrio").status_code == 422


def test_mapa_nacional(client):
    r = client.get("/v1/mapa/nacional")
    assert r.json()["senales_simuladas"] is False  # los registros de esta prueba no son demo-…
    assert r.status_code == 200 and "max-age" in r.headers["cache-control"]
    d = r.json()
    assert d["observado"]["anio_casos"] == 2024 and d["observado"]["casos_hasta"]["semana"] == 52
    assert (d["modelo"]["anio"], d["modelo"]["semana"]) == (2024, 48) and "umbrales" in d["modelo"]
    mun = {x["cod"]: x for x in d["municipios"]}
    cali, tulua = mun["76001"], mun["76834"]
    # Lo observado, lo estimado, el contexto y la comunidad van en bloques separados.
    assert set(cali) >= {"observado", "modelo", "contexto", "comunidad"}
    assert cali["modelo"] == {"nivel": "alto", "probabilidad": 0.62}
    assert cali["observado"]["casos_4s"] == 149 + 150 + 151 + 152 and cali["observado"]["casos_anio"] == sum(range(148, 153))
    assert cali["observado"]["semanas_sobre_canal_4s"] == 4  # 149-152 casos sobre un canal de 80
    assert tulua["observado"]["semanas_sobre_canal_4s"] == 0  # sin canal calculado
    assert cali["contexto"]["poblacion"] == 2_200_000 and cali["contexto"]["irca"] is None
    # Señales de 7 días: Cali 7 reportes; Tuluá 6 tests + 2 reportes. De 1 a 4 saldría null.
    assert cali["comunidad"]["senales_7d"] == 7 and tulua["comunidad"]["senales_7d"] == 8
    assert tulua["observado"]["anios_con_brote_5"] == 4


def test_mapa_nacional_segun_rol(client, entidad, admin):
    """Con token de entidad, las señales de la app salen solo en sus municipios; los casos siguen para todos."""
    r = client.get("/v1/mapa/nacional", headers=entidad)
    assert r.status_code == 200 and r.headers["cache-control"].startswith("private")
    mun = {x["cod"]: x for x in r.json()["municipios"]}
    assert mun["76834"]["comunidad"]["senales_7d"] == 8  # Tuluá es suyo
    assert mun["76001"]["comunidad"]["senales_7d"] is None  # Cali no
    assert mun["76001"]["observado"]["casos_anio"] == sum(range(148, 153))  # datos abiertos
    todos = {x["cod"]: x for x in client.get("/v1/mapa/nacional", headers=admin).json()["municipios"]}
    assert todos["76001"]["comunidad"]["senales_7d"] == 7
    assert client.get("/v1/mapa/nacional", headers={"Authorization": "Bearer malo"}).status_code == 401


def test_backtest_no_entra_al_mapa(client):
    """Una predicción del backtest más reciente que la vigente no puede salir como predicción del mapa."""
    with SessionLocal() as db:
        db.add(m.PrediccionRiesgo(cod_divipola="76834", anio=2025, semana_epi=1, probabilidad=0.99, nivel="alto",
                                  version_modelo="1.0.0-backtest"))
        db.commit()
    try:
        d = client.get("/v1/mapa/nacional").json()
        assert (d["modelo"]["anio"], d["modelo"]["semana"]) == (2024, 48)
        tulua = next(x for x in d["municipios"] if x["cod"] == "76834")
        assert tulua["modelo"]["probabilidad"] == 0.1
        assert client.get("/v1/mapa/riesgo?nivel=municipio").json()["semana"] == 48
    finally:
        with SessionLocal() as db:
            db.query(m.PrediccionRiesgo).filter(m.PrediccionRiesgo.version_modelo.like("%-backtest")).delete(
                synchronize_session=False)
            db.commit()


def test_mapa_prefiere_la_ultima_emision_del_conectado(client, admin, monkeypatch):
    """Con el conectado en ml/export y su backtest cargado, el mapa y el ranking muestran su última semana,
    aunque haya predicciones del modelo base más recientes. Sin backtest, vuelve al base."""
    from app.features.panel import mapa
    monkeypatch.setattr(mapa, "version_conectado", lambda: "4.1.0")
    with SessionLocal() as db:
        for s, p in ((47, 0.2), (48, 0.81)):
            db.add(m.PrediccionRiesgo(cod_divipola="76834", anio=2024, semana_epi=s, probabilidad=p, nivel="alto",
                                      version_modelo="4.1.0-backtest"))
        db.add(m.PrediccionRiesgo(cod_divipola="76834", anio=2026, semana_epi=49, probabilidad=0.5, nivel="medio",
                                  version_modelo="1.0.0"))
        db.commit()
    try:
        d = client.get("/v1/mapa/nacional").json()["modelo"]
        assert (d["anio"], d["semana"], d["version_modelo"], d["conectado"]) == (2024, 48, "4.1.0", True)
        assert d["municipios_con_prediccion"] == 1 and d["nombre"] == "Modelo A conectado"
        r = client.get("/v1/mapa/riesgo?nivel=municipio").json()
        assert next(v for v in r["valores"] if v["cod"] == "76834")["probabilidad"] == 0.81
        assert client.get("/v1/panel/ranking", headers=admin).json()["semana"] == 48
        # Una semana pedida a mano sigue saliendo de las predicciones semanales.
        assert client.get("/v1/mapa/nacional?anio=2026&semana=49").json()["modelo"]["conectado"] is False
    finally:
        with SessionLocal() as db:
            db.query(m.PrediccionRiesgo).filter(m.PrediccionRiesgo.version_modelo.in_(["4.1.0-backtest"])).delete(
                synchronize_session=False)
            db.query(m.PrediccionRiesgo).filter_by(anio=2026).delete(synchronize_session=False)
            db.commit()


def test_exportar_xlsx(client, entidad):
    """Mismas filas que el CSV, en Excel: números como números, ocultos vacíos y hoja de notas."""
    import io
    from openpyxl import load_workbook
    r = client.get("/v1/panel/exportar.xlsx?cod=76834", headers=entidad)
    assert r.status_code == 200 and "spreadsheetml" in r.headers["content-type"]
    assert r.headers["content-disposition"].endswith('.xlsx"')
    libro = load_workbook(io.BytesIO(r.content))
    assert libro.sheetnames == ["Estadísticas", "Notas"]
    filas = list(libro["Estadísticas"].iter_rows(values_only=True))
    assert filas[0][:4] == ("cod_divipola", "municipio", "anio", "semana")
    assert filas[1][0] == "76834" and filas[1][5] == 6 and filas[1][8] is None and filas[1][-1] == "si"
    assert client.get("/v1/panel/exportar.xlsx?cod=76001", headers=entidad).status_code == 403  # Cali no es suyo
