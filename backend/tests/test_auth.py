def test_login_y_token(client):
    r = client.post("/v1/auth/login", json={"email": "SEC@demo.co", "clave": "clave-segura-1"})
    assert r.status_code == 200 and r.json()["rol"] == "entidad"
    token = r.json()["token"]
    yo = client.get("/v1/auth/yo", headers={"Authorization": f"Bearer {token}"}).json()
    assert yo["municipios"] == ["76834"]


def test_login_incorrecto_y_sin_token(client):
    assert client.post("/v1/auth/login", json={"email": "sec@demo.co", "clave": "mala"}).status_code == 401
    assert client.get("/v1/auth/yo").status_code == 401
    assert client.get("/v1/auth/yo", headers={"Authorization": "Bearer basura"}).status_code == 401
