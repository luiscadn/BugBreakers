from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_salud_responde_ok():
    r = client.get("/v1/salud")
    assert r.status_code == 200
    body = r.json()
    assert body["estado"] == "ok"
    assert body["base_datos"] == "ok"


def test_swagger_disponible():
    assert client.get("/docs").status_code == 200
