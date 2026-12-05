import datetime as dt

import pandas as pd
import pytest

from data_pipeline.comunes import codigo_por_nombre, divipola, semana_epi, semanas_del_anio
from data_pipeline.paths import PROCESSED, RAW


def test_semana_epi_bordes():
    assert semana_epi(dt.date(2006, 12, 31)) == (2007, 1)
    assert semana_epi(dt.date(2020, 12, 31)) == (2020, 53)
    assert semana_epi(dt.date(2024, 12, 28)) == (2024, 52)
    assert semanas_del_anio(2020) == 53 and semanas_del_anio(2024) == 52


@pytest.mark.skipif(not (RAW / "divipola.csv").exists(), reason="faltan datos")
def test_cruce_por_nombre():
    d = divipola()
    assert codigo_por_nombre("VALLE", "CALI", d) == "76001"
    assert codigo_por_nombre("ANTIOQUIA", "ANTIOQUIA", d) == "05042"
    assert codigo_por_nombre("GUAINIA", "BARRANCO MINAS (CD)", d) == "94343"
    assert codigo_por_nombre("CHOCO", "BELEN DE BAJIRA", d) is None


@pytest.mark.skipif(not (PROCESSED / "municipio_semana.csv").exists(), reason="corra python -m data_pipeline.run --solo serie")
def test_serie_completa():
    d = pd.read_csv(PROCESSED / "municipio_semana.csv", dtype={"cod_mpio": str},
                    usecols=["cod_mpio", "anio", "semana", "casos", "brote"])
    assert not d.duplicated(["cod_mpio", "anio", "semana"]).any()
    assert d["cod_mpio"].nunique() == 1122 and d["cod_mpio"].str.len().eq(5).all()
    assert d.groupby("anio")["casos"].sum()[2024] > 300_000
    # t+2..t+4 de las semanas 51-52 de 2011 ya caen en 2012, que tiene canal
    assert d.loc[d["anio"] < 2011, "brote"].isna().all()
    assert d.loc[d["anio"].between(2012, 2023), "brote"].notna().all()


@pytest.mark.skipif(not (PROCESSED / "paquetes" / "paquete_76001.json").exists(), reason="corra --solo paquetes")
def test_paquete_contrato_2():
    import json
    p = json.loads((PROCESSED / "paquetes" / "paquete_76001.json").read_text(encoding="utf-8"))
    assert set(p["percentiles_clima"]["mes"]) == {str(m) for m in range(1, 13)}
    t = p["percentiles_clima"]["mes"]["1"]["lluvia_2s"]
    assert t["p10"] <= t["p35"] <= t["p60"] <= t["p90"]
    reps = [c for c in p["centros"] if not c["id"].startswith("osm-")]
    assert len(reps) <= 20 and all(c["telefono"] is None for c in reps)  # del REPS nunca se publica teléfono
    osm = [c for c in p["centros"] if c["id"].startswith("osm-")]
    assert all(c["lat"] is not None and len(c["id"]) <= 20 for c in osm)
