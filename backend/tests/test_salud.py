def test_salud_responde_ok(client):
    body = client.get("/v1/salud").json()
    assert body["estado"] == "ok" and body["base_datos"] == "ok"
    assert body["modelos"] == {"riesgo": "falso", "sintomas": "falso"}


def test_swagger_disponible(client):
    assert client.get("/docs").status_code == 200


def test_raiz_lleva_a_docs(client):
    r = client.get("/", follow_redirects=False)
    assert r.status_code == 307 and r.headers["location"] == "/docs"


def test_cors_acepta_app_y_panel_en_render(client):
    h = {"Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type"}
    ok = client.options("/v1/auth/login", headers={**h, "Origin": "https://alerta-dengue-panel.onrender.com"})
    assert ok.headers.get("access-control-allow-origin") == "https://alerta-dengue-panel.onrender.com"
    otro = client.options("/v1/auth/login", headers={**h, "Origin": "https://otra-cosa.onrender.com"})
    assert "access-control-allow-origin" not in otro.headers
