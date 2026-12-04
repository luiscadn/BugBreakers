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
