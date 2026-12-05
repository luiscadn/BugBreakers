from app.features.clima.router import _a_tabla, percentil, resumir
from tests.conftest import PAQUETE


def test_municipios_y_paquete(client):
    assert "76834" in {x["cod_divipola"] for x in client.get("/v1/municipios").json()}
    assert client.get("/v1/municipios/76834/paquete").json()["version"] == "2026-W49"
    r = client.get("/v1/municipios/99999/paquete")
    assert r.status_code == 404 and "detalle" in r.json()


def test_centros_por_distancia_y_municipio(client):
    c = client.get("/v1/centros", params={"lat": 4.08, "lon": -76.19}).json()
    assert c[0]["id"] == "768340465201" and c[0]["distancia_km"] < 2
    assert c[1]["distancia_km"] is None  # del REPS sin coordenadas, por municipio
    assert client.get("/v1/centros", params={"lat": 4.08, "lon": -76.19, "radio_km": 80}).status_code == 422


def test_percentil_interpola_y_satura():
    t = {"p10": 10, "p35": 20, "p60": 40, "p90": 80}
    assert percentil(30, t) == 48 and percentil(0, t) == 10 and percentil(999, t) == 90


def test_resumen_clima_nasa_sin_dias_pendientes():
    fechas = {f"202611{d:02d}": 1.0 for d in range(1, 31)} | {f"202612{d:02d}": 1.0 for d in range(1, 5)}
    datos = {"PRECTOTCORR": dict(fechas), "T2M": dict(fechas), "RH2M": dict(fechas)}
    for p in datos:  # los 2 últimos días aún sin dato (-999) se descartan
        datos[p]["20261203"] = datos[p]["20261204"] = -999.0
    r = resumir(_a_tabla(datos), PAQUETE)
    assert r["hasta"] == "2026-12-02" and r["lluvia_2s"] == 14 and r["lluvia_4s"] == 28 and r["fuente"] == "nasa-power"
    assert 10 < r["percentiles"]["lluvia_2s"] < 35  # 14 mm queda entre p10 (9,5) y p35 (23,1)


def test_manifiesto_sin_modelos(client):
    assert client.get("/v1/modelos/manifiesto").json()["sintomas"]["version"] == "falso"


def test_paquete_sin_prediccion_usa_la_ultima_de_la_base(client):
    """Tras recargar paquetes, `prediccion_vigente` llega en null: la API la completa con la última predicción real."""
    import datetime as dt
    from app.db import SessionLocal
    from app.models import PaqueteMunicipio, PrediccionRiesgo
    with SessionLocal() as db:
        antes = db.get(PaqueteMunicipio, "76834").json
        db.get(PaqueteMunicipio, "76834").json = {**antes, "prediccion_vigente": None}
        db.query(PrediccionRiesgo).filter(PrediccionRiesgo.cod_divipola == "76834").delete()
        db.commit()
    assert client.get("/v1/municipios/76834/paquete").json()["prediccion_vigente"] is None
    ahora = dt.datetime(2026, 12, 4, tzinfo=dt.timezone.utc)
    with SessionLocal() as db:
        db.add(PrediccionRiesgo(cod_divipola="76834", anio=2026, semana_epi=48, probabilidad=0.65, nivel="alto",
                                factores=[], version_modelo="1.0.0", emitida_en=ahora))
        db.add(PrediccionRiesgo(cod_divipola="76834", anio=2099, semana_epi=1, probabilidad=0.1, nivel="bajo",
                                factores=[], version_modelo="4.1.0-backtest", emitida_en=ahora))   # el backtest no cuenta
        db.commit()
    p = client.get("/v1/municipios/76834/paquete").json()["prediccion_vigente"]
    assert (p["nivel"], p["probabilidad"], p["semana_epi"], p["horizonte"]) == ("alto", 0.65, 48, "t+2 a t+4")
    with SessionLocal() as db:
        db.query(PrediccionRiesgo).filter(PrediccionRiesgo.cod_divipola == "76834").delete()
        db.get(PaqueteMunicipio, "76834").json = antes
        db.commit()
