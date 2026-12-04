"""Utilidades compartidas: semana epidemiológica, normalización de nombres y DIVIPOLA."""

from __future__ import annotations

import datetime as dt
import re
import unicodedata

import pandas as pd

from .paths import RAW


def _inicio_anio_epi(anio: int) -> dt.date:
    """Domingo en que empieza la semana 1: la semana (dom-sáb) que contiene el 4 de enero (MMWR, usada por el INS)."""
    ene4 = dt.date(anio, 1, 4)
    return ene4 - dt.timedelta(days=(ene4.weekday() + 1) % 7)


def semana_epi(fecha: dt.date) -> tuple[int, int]:
    """(año epidemiológico, semana 1-53) de una fecha."""
    anio = fecha.year
    if fecha < _inicio_anio_epi(anio):
        anio -= 1
    elif fecha >= _inicio_anio_epi(anio + 1):
        anio += 1
    return anio, (fecha - _inicio_anio_epi(anio)).days // 7 + 1


def inicio_semana_epi(anio: int, semana: int) -> dt.date:
    return _inicio_anio_epi(anio) + dt.timedelta(weeks=semana - 1)


def semanas_del_anio(anio: int) -> int:
    return (_inicio_anio_epi(anio + 1) - _inicio_anio_epi(anio)).days // 7


def normalizar(nombre: str) -> str:
    """Mayúsculas, sin tildes ni signos, espacios simples: 'Bogotá, D.C.' -> 'BOGOTA DC'."""
    s = unicodedata.normalize("NFKD", str(nombre)).encode("ascii", "ignore").decode()
    s = re.sub(r"[^A-Z0-9 ]", " ", s.upper())
    return re.sub(r"\s+", " ", s).strip()


# Nombre de departamento en SIVIGILA/OpenDengue -> nombre normalizado de DIVIPOLA
DEPTO_ALIAS = {
    "BOGOTA": "BOGOTA D C",
    "SAN ANDRES": "ARCHIPIELAGO DE SAN ANDRES PROVIDENCIA Y SANTA CATALINA",
    "GUAJIRA": "LA GUAJIRA",
    "NORTE SANTANDER": "NORTE DE SANTANDER",
    "VALLE": "VALLE DEL CAUCA",
}


def poblacion() -> pd.DataFrame:
    """Personas (Censo 2018, grilla DANE) y pct_urbano por municipio. pct_urbano = personas en celdas de ciudad o
    intermedias (degurba_l1 3 o 2) sobre el total. Vacío si no se ha corrido download_data.py --only poblacion_grilla."""
    path = RAW / "poblacion_grilla.csv"
    if not path.exists():
        return pd.DataFrame(columns=["cod_mpio", "poblacion", "pct_urbano"])
    p = pd.read_csv(path, dtype={"cod_mpio": str, "degurba_l1": str})
    tot = p.groupby("cod_mpio")["personas"].sum()
    urb = p[p["degurba_l1"].isin(["2", "3"])].groupby("cod_mpio")["personas"].sum().reindex(tot.index, fill_value=0)
    return pd.DataFrame({"poblacion": tot.astype(int), "pct_urbano": (urb / tot).round(3)}).reset_index()


def divipola() -> pd.DataFrame:
    d = pd.read_csv(RAW / "divipola.csv", dtype={"cod_mpio": str, "cod_dpto": str})
    d["cod_mpio"] = d["cod_mpio"].str.zfill(5)
    d["cod_dpto"] = d["cod_dpto"].str.zfill(2)
    d["dpto_norm"] = d["dpto"].map(normalizar)
    d["mpio_norm"] = d["nom_mpio"].map(normalizar)
    return d


# Nombres de municipio que no cruzan tras normalizar: (depto normalizado, nombre de la fuente) -> nombre DIVIPOLA normalizado.
MPIO_ALIAS = {
    ("VALLE DEL CAUCA", "CALI"): "SANTIAGO DE CALI",
    ("VALLE DEL CAUCA", "BUGA"): "GUADALAJARA DE BUGA",
    ("VALLE DEL CAUCA", "DARIEN"): "CALIMA",
    ("BOLIVAR", "CARTAGENA"): "CARTAGENA DE INDIAS",
    ("BOLIVAR", "MOMPOS"): "SANTA CRUZ DE MOMPOX",
    ("BOLIVAR", "TIQUISIO"): "TIQUISIO",
    ("TOLIMA", "MARIQUITA"): "SAN SEBASTIAN DE MARIQUITA",
    ("TOLIMA", "ARMERO"): "ARMERO",
    ("NARINO", "SANTA CRUZ"): "SANTACRUZ",
    ("GUAINIA", "BARRANCO MINAS"): "BARRANCOMINAS",
    ("TOLIMA", "VILLARICA"): "VILLARRICA",
    ("MAGDALENA", "SANTA MARTHA"): "SANTA MARTA",
    ("MAGDALENA", "CERRO SAN ANTONIO"): "CERRO DE SAN ANTONIO",
    ("MAGDALENA", "SITIO NUEVO"): "SITIONUEVO",
    ("MAGDALENA", "PIJINO DEL CARMEN"): "PIJINO DEL CARMEN",
    ("NORTE DE SANTANDER", "CUCUTA"): "SAN JOSE DE CUCUTA",
    ("SUCRE", "TOLU"): "SANTIAGO DE TOLU",
    ("SUCRE", "SINCE"): "SAN LUIS DE SINCE",
    ("SUCRE", "TOLUVIEJO"): "SAN JOSE DE TOLUVIEJO",
    ("SUCRE", "GALERAS"): "GALERAS",
    ("SUCRE", "COLOSO"): "COLOSO",
    ("NARINO", "TUMACO"): "SAN ANDRES DE TUMACO",
    ("NARINO", "EL TABLON"): "EL TABLON DE GOMEZ",
    ("NARINO", "OLAYA HERRERA BOCAS DE SATINGA"): "OLAYA HERRERA",
    ("NARINO", "SANTA BARBARA"): "SANTA BARBARA",
    ("NARINO", "LOS ANDES"): "LOS ANDES",
    ("CAUCA", "PATIA"): "PATIA",
    ("CAUCA", "VILLARICA"): "VILLA RICA",
    ("CAUCA", "LOPEZ"): "LOPEZ DE MICAY",
    ("CAUCA", "SOTARA"): "SOTARA PAISPAMBA",
    ("CAUCA", "PIENDAMO"): "PIENDAMO TUNIA",
    ("CORDOBA", "SAN ANDRES SOTAVENTO"): "SAN ANDRES DE SOTAVENTO",
    ("CORDOBA", "PURISIMA"): "PURISIMA DE LA CONCEPCION",
    ("ATLANTICO", "POLO NUEVO"): "POLONUEVO",
    ("CESAR", "ROBLES"): "LA PAZ",
    ("ANTIOQUIA", "YONDO"): "YONDO",
    ("ANTIOQUIA", "BOLIVAR"): "CIUDAD BOLIVAR",
    ("ANTIOQUIA", "SAN VICENTE"): "SAN VICENTE FERRER",
    ("ANTIOQUIA", "ANTIOQUIA"): "SANTA FE DE ANTIOQUIA",
    ("ANTIOQUIA", "PUERTO NARE"): "PUERTO NARE",
    ("ANTIOQUIA", "CARMEN DE VIBORAL"): "EL CARMEN DE VIBORAL",
    ("ANTIOQUIA", "SAN PEDRO"): "SAN PEDRO DE LOS MILAGROS",
    ("ANTIOQUIA", "SANTUARIO"): "EL SANTUARIO",
    ("ANTIOQUIA", "DON MATIAS"): "DONMATIAS",
    ("ANTIOQUIA", "SAN ANDRES"): "SAN ANDRES DE CUERQUIA",
    ("CUNDINAMARCA", "SAN JUAN DE RIO SECO"): "SAN JUAN DE RIOSECO",
    ("CUNDINAMARCA", "RAFAEL REYES"): "APULO",
    ("CUNDINAMARCA", "OSPINA PEREZ"): "VENECIA",
    ("CUNDINAMARCA", "SAN ANTONIO DE TEQUENDAMA"): "SAN ANTONIO DEL TEQUENDAMA",
    ("CUNDINAMARCA", "UBATE"): "VILLA DE SAN DIEGO DE UBATE",
    ("GUAINIA", "PUERTO INIRIDA"): "INIRIDA",
    ("META", "LA URIBE"): "URIBE",
    ("HUILA", "ISNOS"): "ISNOS",
    ("CHOCO", "BAHIA SOLANO"): "BAHIA SOLANO",
    ("CHOCO", "RIOQUITO"): "RIO QUITO",
    ("CHOCO", "ITSMINA"): "ISTMINA",
    ("CHOCO", "MEDIO BAUDO"): "MEDIO BAUDO",
    ("CHOCO", "ALTO BAUDO"): "ALTO BAUDO",
    ("CHOCO", "BOJAYA"): "BOJAYA",
    ("CHOCO", "CANTON DE SAN PABLO"): "EL CANTON DEL SAN PABLO",
    ("CHOCO", "BAJO BAUDO"): "BAJO BAUDO",
    ("CHOCO", "LITORAL DEL BAJO SAN JUAN"): "EL LITORAL DEL SAN JUAN",
    ("SANTANDER", "PALMAS SOCORRO"): "PALMAS DEL SOCORRO",
    ("BOGOTA D C", "BOGOTA"): "BOGOTA D C",
    ("PUTUMAYO", "SAN MIGUEL"): "SAN MIGUEL",
}


def limpiar_mpio(nombre: str) -> str:
    """Normaliza y quita lo que va entre paréntesis y el sufijo (CD) de corregimientos departamentales."""
    s = re.sub(r"\(.*?(\)|$)", " ", str(nombre))
    return normalizar(s)


def codigo_por_nombre(dpto: str, mpio: str, div: pd.DataFrame) -> str | None:
    """DIVIPOLA de 5 dígitos a partir de nombres de departamento y municipio; None si no cruza."""
    if not hasattr(codigo_por_nombre, "_idx"):
        codigo_por_nombre._idx = {(r.dpto_norm, r.mpio_norm): r.cod_mpio for r in div.itertuples()}
    idx = codigo_por_nombre._idx
    d = DEPTO_ALIAS.get(normalizar(dpto), normalizar(dpto))
    for m in (normalizar(mpio), limpiar_mpio(mpio)):
        m = MPIO_ALIAS.get((d, m), m)
        if (d, m) in idx:
            return idx[(d, m)]
    return None
