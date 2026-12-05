from app.features.admin import router as admin
from app.seguridad import crear_token


def test_recalcular_solo_admin_y_actualiza_paquete(client, monkeypatch):
    monkeypatch.setattr(admin, "_clima_por_municipio", lambda paquetes: {"76834": {"lluvia_2s": 70.0, "lluvia_4s": 140.0, "temp_2s": 19.0, "humedad_2s": 85.0, "percentiles": {"lluvia_2s": 90, "lluvia_4s": 80, "temp_2s": 70, "humedad_2s": 60}}})
    entidad, _ = crear_token(1, "entidad", ["76834"])
    assert client.post("/v1/admin/predicciones/recalcular",
                       headers={"Authorization": f"Bearer {entidad}"}).status_code == 403
    token, _ = crear_token(_admin_id(), "admin", [])
    h = {"Authorization": f"Bearer {token}"}
    for _ in range(2):  # repetir en la misma semana no duplica; TestClient corre la tarea antes de volver
        assert client.post("/v1/admin/predicciones/recalcular", headers=h).status_code == 202
    r = client.get("/v1/admin/predicciones/estado", headers=h).json()
    assert r["estado"] == "listo" and r["municipios"] == 1 and r["con_clima_real"] == 1
    from app.db import SessionLocal
    from app.models import PrediccionRiesgo
    with SessionLocal() as db:
        assert db.query(PrediccionRiesgo).count() == 1
    p = client.get("/v1/municipios/76834/paquete").json()["prediccion_vigente"]
    assert p["probabilidad"] == 0.5 and p["factores"][0]["variable"] == "lluvia"


def _admin_id() -> int:
    from app.db import SessionLocal
    from app.models import UsuarioEntidad
    with SessionLocal() as db:
        return db.query(UsuarioEntidad).first().id
