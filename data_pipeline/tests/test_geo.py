import pytest

from data_pipeline import geo
from data_pipeline.paths import RAW

pytestmark = pytest.mark.skipif(not (RAW / "geo" / "geo_comunas.geojson").exists(),
                                reason="faltan datos: python scripts/download_data.py")


def test_comunas_ids_unicos():
    ids = [f["properties"]["id"] for f in geo.comunas()["features"]]
    assert len(ids) == len(set(ids)) == 465


def test_municipios_contrato():
    feats = geo.municipios()["features"]
    assert len(feats) == 1122
    assert set(feats[0]["properties"]) == {"cod_mpio", "cod_dpto", "nombre"}
    assert all(len(f["properties"]["cod_mpio"]) == 5 for f in feats)


def test_coords_con_cero_inicial():
    coords = {c["cod"]: c for c in geo.municipios_coords()}
    assert "05001" in coords and "76001" in coords
    assert 3 < coords["76001"]["lat"] < 4


@pytest.mark.skipif(not (RAW / "centros_osm_colombia.csv").exists(), reason="falta centros_osm_colombia")
def test_centros_salud_con_municipio():
    feats = geo.centros_salud(geo.municipios())["features"]
    assert 2500 < len(feats) < 3333  # de 3.333 en OSM salen odontología, salud mental, estética, etc.
    assert not any("odontolog" in (f["properties"]["nombre"] or "").lower() for f in feats)
    assert all(len(f["properties"]["cod_mpio"]) == 5 for f in feats)
    assert any(f["properties"]["cod_mpio"] == "76834" for f in feats)  # Tuluá


@pytest.mark.skipif(not (RAW / "emergencias_ungrd.csv").exists(), reason="falta emergencias_ungrd")
def test_agua_por_municipio():
    fc = geo.agua(geo.municipios_coords())
    assert fc["features"] and fc["hasta"] >= fc["desde"]
    p = fc["features"][0]["properties"]
    assert p["eventos"] >= 1 and len(p["cod_mpio"]) == 5
