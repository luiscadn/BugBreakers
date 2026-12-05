from app.features.evaluacion.router import semana_epi
import datetime as dt

BASE = {"alarma": {}, "variables": {"fiebre": 1, "cefalea": 1, "malgias": 1, "edad": 30}}


def test_signo_alarma_va_a_urgencias_sin_modelo(client):
    r = client.post("/v1/sintomas/evaluar", json={**BASE, "alarma": {"sangrado": "si"}}).json()
    assert r["nivel"] == "urgencias" and r["probabilidad"] is None


def test_no_se_en_alarma_cuenta_como_si(client):
    r = client.post("/v1/sintomas/evaluar", json={**BASE, "alarma": {"mareo_al_pararse": "no_se"}}).json()
    assert r["nivel"] == "urgencias"


def test_regla_de_prueba_y_mensajes_obligatorios(client):
    r = client.post("/v1/sintomas/evaluar", json=BASE).json()
    assert r["recomienda_prueba"] is True and r["probabilidad"] == 0.5
    texto = " ".join(r["mensajes"]).lower()
    assert "no es un diagnóstico" in texto and "ibuprofeno" in texto and "tienes dengue" not in texto
    sin = client.post("/v1/sintomas/evaluar", json={**BASE, "variables": {"fiebre": 1, "cefalea": 1}}).json()
    assert sin["recomienda_prueba"] is False


def test_embarazo_y_edad_suben_a_consulta_hoy(client, monkeypatch):
    from app.features.evaluacion import logica
    monkeypatch.setattr(logica, "UMBRAL_HOY_DEFECTO", 0.9)  # el falso (0,5) queda por debajo
    assert client.post("/v1/sintomas/evaluar", json=BASE).json()["nivel"] == "consulta_vigila"
    for extra, ajuste in [({"embarazo": True}, "embarazo"), ({"variables": {"edad": 0.5}}, "menor_1"),
                          ({"variables": {"edad": 70}}, "mayor_65")]:
        r = client.post("/v1/sintomas/evaluar", json={**BASE, **extra}).json()
        assert (r["nivel"], r["ajuste_regla"]) == ("consulta_hoy", ajuste)


def test_campos_de_mas_se_rechazan(client):
    r = client.post("/v1/sintomas/evaluar", json={**BASE, "nombre": "Ana"})
    assert r.status_code == 422


def test_riesgo_con_reglas_de_entorno(client):
    r = client.post("/v1/riesgo/evaluar", json={"cod_divipola": "76834", "usar_clima_real": False, "respuestas": {
        "agua_almacenada": True, "cortes_agua": True, "llantas": True, "casos_cerca": True}}).json()
    assert r["nivel"] == "alto" and r["ajustes_reglas"] == ["entorno_3_factores", "casos_cerca"]
    assert len(r["factores"]) <= 3


def test_semana_epi():
    assert semana_epi(dt.date(2026, 12, 4)) == 48
    assert semana_epi(dt.date(2024, 12, 29)) == 1  # ya es la semana 1 de 2025
    from app.features.evaluacion.router import anio_semana_epi
    assert anio_semana_epi(dt.date(2024, 12, 29)) == (2025, 1)
    assert anio_semana_epi(dt.date(2021, 1, 2)) == (2020, 53)
