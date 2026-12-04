def test_salud_responde_ok(client):
    body = client.get("/v1/salud").json()
    assert body["estado"] == "ok" and body["base_datos"] == "ok"
    assert body["modelos"] == {"riesgo": "falso", "sintomas": "falso"}


def test_swagger_disponible(client):
    assert client.get("/docs").status_code == 200
