import uuid


def reg(**extra):
    return {"tipo": "reporte", "id": str(uuid.uuid4()), "creado_en": "2026-12-05T01:15:00-05:00",
            "cod_divipola": "76834", "celda_geo": "4.08,-76.19", "tipo_reporte": "criadero", **extra}


def test_mismo_lote_dos_veces_no_duplica(client):
    from app.db import SessionLocal
    from app.models import ReporteComunitario
    lote = {"registros": [reg(), reg(descripcion="Llantas con agua")]}
    for _ in range(2):
        r = client.post("/v1/sync", json=lote).json()
        assert len(r["aceptados"]) == 2 and r["rechazados"] == []
    with SessionLocal() as db:
        ids = {x["id"] for x in lote["registros"]}
        assert db.query(ReporteComunitario).filter(ReporteComunitario.id.in_(ids)).count() == 2


def test_rechazo_por_registro(client):
    malo = [reg(telefono="3001234567"), reg(celda_geo="4.08123,-76.19456"), reg(cod_divipola="99999"),
            reg(descripcion="x" * 281)]
    r = client.post("/v1/sync", json={"registros": [reg(), *malo]}).json()
    assert len(r["aceptados"]) == 1 and len(r["rechazados"]) == 4


def test_tipos_lugar_y_sintomas(client):
    base = {"id": None, "creado_en": "2026-12-05T01:10:00-05:00", "cod_divipola": "76834"}
    lugar = {**base, "id": str(uuid.uuid4()), "tipo": "evaluacion_lugar", "nivel": "medio", "probabilidad": 0.41,
             "respuestas": {"agua_almacenada": True, "lluvia_2s": "mucha"}}
    sint = {**base, "id": str(uuid.uuid4()), "tipo": "test_sintomas", "rango_edad": "<1", "signo_alarma": False,
            "recomienda_prueba": True, "nivel": "consulta_hoy", "sintomas": {"fiebre": "si", "cefalea": "no_se"}}
    r = client.post("/v1/sync", json={"registros": [lugar, sint]}).json()
    assert len(r["aceptados"]) == 2, r


def test_lote_grande_413(client):
    r = client.post("/v1/sync", json={"registros": [reg() for _ in range(51)]})
    assert r.status_code == 413 and r.json() == {"detalle": "máximo 50 registros por lote"}


def test_limite_de_peticiones(client):
    codigos = [client.post("/v1/sync", json={"registros": []}).status_code for _ in range(31)]
    assert codigos[-1] == 429


def test_sync_acepta_edad_desconocida(client):
    import datetime as dt
    r = {"id": str(uuid.uuid4()), "creado_en": dt.datetime.now(dt.timezone.utc).isoformat(), "cod_divipola": "76834",
         "celda_geo": None, "tipo": "test_sintomas", "rango_edad": None, "sintomas": {"fiebre": "si"},
         "dias_enfermedad": None, "signo_alarma": False, "recomienda_prueba": False, "nivel": "consulta_vigila",
         "probabilidad": 0.2, "version_modelo": "2.0.0", "version_reglas": "ops-2026.1"}
    assert client.post("/v1/sync", json={"registros": [r]}).json()["aceptados"] == [r["id"]]


def test_estado_de_mis_reportes(client):
    """El teléfono ve en qué va su reporte; lo que cambia la entidad en el panel le llega."""
    from app.db import SessionLocal
    from app.models import ReporteComunitario
    from app.seguridad import limiter
    limiter.reset()
    mio, otro = reg(descripcion="Lote con llantas"), str(uuid.uuid4())
    client.post("/v1/sync", json={"registros": [mio]})
    r = client.post("/v1/reportes/estado", json={"ids": [mio["id"], otro]}).json()
    assert r == {"estados": {mio["id"]: "recibido"}}          # el id desconocido no aparece; solo sale el estado
    with SessionLocal() as db:
        db.get(ReporteComunitario, mio["id"]).estado = "atendido"
        db.commit()
    assert client.post("/v1/reportes/estado", json={"ids": [mio["id"]]}).json()["estados"][mio["id"]] == "atendido"
    assert client.post("/v1/reportes/estado", json={"ids": []}).json() == {"estados": {}}
    assert client.post("/v1/reportes/estado", json={"ids": ["no-es-uuid"]}).status_code == 422
    assert client.post("/v1/reportes/estado", json={"ids": [str(uuid.uuid4()) for _ in range(51)]}).status_code == 422
