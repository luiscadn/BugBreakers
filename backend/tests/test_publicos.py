from app.features.clima.router import percentil, resumir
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


def test_resumen_clima_descarta_pronostico():
    dias = [f"2026-11-{d:02d}" for d in range(5, 30)] + ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"]
    daily = {"time": dias, "precipitation_sum": [1.0] * 29 + [500.0],
             "temperature_2m_mean": [24.0] * 30, "relative_humidity_2m_mean": [80.0] * 30}
    r = resumir(daily, PAQUETE)
    assert r["hasta"] == "2026-12-03" and r["lluvia_2s"] == 14 and r["lluvia_4s"] == 28


def test_manifiesto_sin_modelos(client):
    assert client.get("/v1/modelos/manifiesto").json()["sintomas"]["version"] == "falso"
