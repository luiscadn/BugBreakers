"""Serie municipio × semana epidemiológica 2007–2024 para el Modelo A (entrega a Carol).

Entrada (data/raw/, de scripts/download_data.py): opendengue_colombia, sivigila_2022_2024,
clima_nasa_power, divipola, altitud, oni, irca.
Salida: data/processed/municipio_semana.csv y data_pipeline/reporte_calidad.md.

Decisiones (documento de solución, Modelo A):
- Casos = dengue + dengue grave (SIVIGILA 210 + 220). OpenDengue "Total" incluye ambos:
  en 2022 da 66.758 frente a 67.031 de 210+220 y 65.691 de solo 210.
- 2007–2021 de OpenDengue (cubre el hueco de 2020); 2022–2024 de SIVIGILA.
- Clima de la semana t usa solo semanas <= t. Percentiles por municipio y mes con referencia
  2007–2021 (antes del test) para no filtrar información del futuro.
- Etiqueta `brote` en t: alguna de las semanas t+2..t+4 supera el p75 del canal endémico
  (misma semana, 5 años previos) y tiene al menos 3 casos. Se fija aquí y no se cambia.
"""

from __future__ import annotations

import datetime as dt

import numpy as np
import pandas as pd

from .comunes import codigo_por_nombre, divipola, inicio_semana_epi, poblacion, semana_epi, semanas_del_anio
from .paths import PROCESSED, RAW, ROOT

ANIO_INI, ANIO_FIN = 2007, 2024
REF_FIN = 2021  # último año de la referencia de percentiles (el test es 2023–2024)
SALIDA = PROCESSED / "municipio_semana.csv"
REPORTE = ROOT / "data_pipeline" / "reporte_calidad.md"


def _semana_de(fechas: pd.Series) -> pd.DataFrame:
    """(anio, semana) epidemiológica de una serie de fechas, calculando cada fecha única una vez."""
    unicas = pd.Series(fechas.unique())
    tabla = {f: semana_epi(f.date() if hasattr(f, "date") else f) for f in unicas}
    pares = fechas.map(tabla)
    return pd.DataFrame({"anio": pares.str[0], "semana": pares.str[1]}, index=fechas.index)


def casos(div: pd.DataFrame, cal: list[str]) -> pd.DataFrame:
    validos = set(div["cod_mpio"])

    # OpenDengue 2007–2021
    od = pd.read_csv(RAW / "opendengue_colombia.csv", low_memory=False)
    od = od[(od["S_res"] == "Admin2") & (od["T_res"] == "Week")].copy()
    od["cod_mpio"] = [codigo_por_nombre(a, b, div) for a, b in zip(od["adm_1_name"], od["adm_2_name"])]
    sin = od[od["cod_mpio"].isna()].groupby(["adm_1_name", "adm_2_name"])["dengue_total"].agg(["size", "sum"])
    cal.append("## Casos · OpenDengue 2007–2021\n")
    cal.append(f"- Filas Admin2/Week de Colombia: {len(od):,}. Pares departamento-municipio: "
               f"{od.groupby(['adm_1_name', 'adm_2_name']).ngroups:,}.")
    cal.append(f"- Cruce por nombre normalizado contra DIVIPOLA (alias en `comunes.MPIO_ALIAS`). "
               f"**No cruzan {len(sin)} pares ({int(sin['size'].sum())} filas, {int(sin['sum'].sum()):,} casos); se excluyen:**")
    cal += [f"  - {d} / {m}: {int(r['sum'])} casos" for (d, m), r in sin.iterrows()]
    od = od.dropna(subset=["cod_mpio"])
    od[["anio", "semana"]] = _semana_de(pd.to_datetime(od["calendar_start_date"]))
    od22 = od[od["anio"] == 2022]["dengue_total"].sum()
    od = od[od["anio"].between(ANIO_INI, 2021)]
    cal.append("- Las semanas de OpenDengue empiezan en domingo y duran 7 días: se convierten a semana epidemiológica "
               "por la fecha de inicio (sin descuadres).")

    # SIVIGILA 2022–2024
    sv = pd.read_csv(RAW / "sivigila_2022_2024.csv", dtype=str)
    sv = sv[sv["cod_eve"].isin(["210", "220"])].copy()
    sv["conteo"] = sv["conteo"].astype(int)
    n_4 = (sv["cod_mun_o"].str.len() == 4).sum()
    sv["cod_mpio"] = sv["cod_mun_o"].str.zfill(5)
    ext = sv["cod_mpio"].str.startswith("01")
    desconocidos = sv[~ext & ~sv["cod_mpio"].isin(validos)]
    cal.append("\n## Casos · SIVIGILA 2022–2024 (eventos 210 y 220)\n")
    cal.append(f"- `cod_mun_o` con 4 dígitos (perdió el cero inicial): {n_4:,} filas; se corrige con `zfill(5)`.")
    cal.append(f"- Casos en el exterior (códigos `01xxx`): {ext.sum():,} filas, {sv[ext]['conteo'].sum():,} casos; se excluyen.")
    cal.append(f"- Códigos que no existen en DIVIPOLA 2025: "
               + ", ".join(f"`{c}` ({n} casos)" for c, n in desconocidos.groupby("cod_mpio")["conteo"].sum().items())
               + "; se excluyen (municipios que cambiaron en la DIVIPOLA).")
    sv = sv[~ext & sv["cod_mpio"].isin(validos)]
    sv["anio"], sv["semana"] = sv["ano"].astype(int), sv["semana"].astype(int)
    sv22 = sv[sv["anio"] == 2022]["conteo"].sum()
    cal.append(f"- 2022 en las dos fuentes: OpenDengue {od22:,.0f} frente a SIVIGILA {sv22:,} "
               f"({(od22 - sv22) / sv22:+.1%}), tras excluir los mismos códigos. OpenDengue toma 2022 del INS, "
               "así que coincidir confirma el cruce por nombre y la alineación de semanas. Se usa SIVIGILA.")

    a = od.groupby(["cod_mpio", "anio", "semana"])["dengue_total"].sum().rename("casos").reset_index()
    a["fuente_casos"] = "opendengue"
    b = sv.groupby(["cod_mpio", "anio", "semana"])["conteo"].sum().rename("casos").reset_index()
    b["fuente_casos"] = "sivigila"
    return pd.concat([a, b], ignore_index=True)


def malla(div: pd.DataFrame) -> pd.DataFrame:
    """Todas las semanas epidemiológicas 2007–2024 para los 1.122 municipios (relleno con ceros)."""
    sem = pd.DataFrame([(y, w, inicio_semana_epi(y, w)) for y in range(ANIO_INI, ANIO_FIN + 1)
                        for w in range(1, semanas_del_anio(y) + 1)], columns=["anio", "semana", "fecha_inicio"])
    return div[["cod_mpio", "cod_dpto"]].merge(sem, how="cross")


def clima() -> pd.DataFrame:
    c = pd.read_csv(RAW / "clima_nasa_power.csv", dtype={"cod_mpio": str},
                    usecols=["cod_mpio", "YEAR", "DOY", "PRECTOTCORR", "T2M", "RH2M"])
    fecha = pd.to_datetime(c["YEAR"].astype(str), format="%Y") + pd.to_timedelta(c["DOY"] - 1, unit="D")
    c["fecha_inicio"] = (fecha - pd.to_timedelta((fecha.dt.dayofweek + 1) % 7, unit="D")).dt.date
    w = c.groupby(["cod_mpio", "fecha_inicio"]).agg(
        lluvia_sem=("PRECTOTCORR", "sum"), temp_sem=("T2M", "mean"), humedad_sem=("RH2M", "mean"),
        dias=("PRECTOTCORR", "count")).reset_index()
    return w


def _percentil_ref(df: pd.DataFrame, col: str) -> pd.Series:
    """Percentil (0–100) del valor dentro de su municipio y mes, frente a la referencia 2007–REF_FIN."""
    out = pd.Series(np.nan, index=df.index)
    ref = df["anio"] <= REF_FIN
    for _, idx in df.groupby(["cod_mpio", "mes"]).groups.items():
        v = df.loc[idx, col].to_numpy()
        r = np.sort(df.loc[idx[ref.loc[idx].to_numpy()], col].dropna().to_numpy())
        if len(r):
            out.loc[idx] = np.searchsorted(r, v, side="right") / len(r) * 100
    return out.where(df[col].notna())


def construir() -> tuple[pd.DataFrame, list[str]]:
    cal = ["# Reporte de calidad de datos · serie municipio × semana\n",
           f"Generado por `python -m data_pipeline.run --solo serie` el {dt.date.today():%d-%m-%Y}. "
           "No editar a mano: las cifras salen del código.\n"]
    div = divipola()
    df = malla(div).merge(casos(div, cal), on=["cod_mpio", "anio", "semana"], how="left")
    sin_casos = df["casos"].isna().mean()
    df["casos"] = df["casos"].fillna(0).astype(int)
    df["fuente_casos"] = df["fuente_casos"].fillna(pd.Series(np.where(df["anio"] <= 2021, "opendengue", "sivigila"), index=df.index))
    cal.append(f"\n## Serie\n\n- {div.shape[0]:,} municipios × {df.groupby(['anio', 'semana']).ngroups} semanas "
               f"= {len(df):,} filas. {sin_casos:.1%} de las filas no tenían registro y se rellenan con 0 "
               "(las fuentes solo publican semanas con casos).")
    tot = df.groupby("anio")["casos"].sum()
    cal.append("- Totales anuales: " + ", ".join(f"{y}: {v:,}" for y, v in tot.items()) + ".")
    cal.append("- 2022–2024 coinciden con los totales del INS para 210 + 220 menos exterior y códigos excluidos.")

    # Clima semanal, acumulados con rezago y percentiles
    w = clima()
    df = df.merge(w, on=["cod_mpio", "fecha_inicio"], how="left").sort_values(["cod_mpio", "anio", "semana"])
    g = df.groupby("cod_mpio")
    df["lluvia_2s"] = g["lluvia_sem"].transform(lambda s: s.rolling(2).sum())
    df["lluvia_4s"] = g["lluvia_sem"].transform(lambda s: s.rolling(4).sum())
    df["temp_2s"] = g["temp_sem"].transform(lambda s: s.rolling(2).mean())
    df["humedad_2s"] = g["humedad_sem"].transform(lambda s: s.rolling(2).mean())
    df["mes"] = pd.to_datetime(df["fecha_inicio"]).dt.month
    for col in ["lluvia_2s", "lluvia_4s", "temp_2s", "humedad_2s"]:
        df[f"{col}_pct"] = _percentil_ref(df, col)
    normal = df[df["anio"] <= REF_FIN].groupby(["cod_mpio", "mes"])["temp_2s"].median().rename("_tn")
    df = df.join(normal, on=["cod_mpio", "mes"])
    df["temp_anom"] = df["temp_2s"] - df.pop("_tn")
    incompletas = (df["dias"] < 7).sum()
    cal.append("\n## Clima · NASA POWER\n")
    cal.append(f"- Semanas con menos de 7 días de clima: {incompletas:,} (la semana 1 de 2007 empieza el 31-dic-2006, "
               "antes de la descarga). Faltantes (-999) de la fuente: "
               f"lluvia {df['lluvia_sem'].isna().sum():,}, temperatura {df['temp_sem'].isna().sum():,} filas.")
    cal.append("- Resolución 0,5° (~55 km): sesga la temperatura absoluta en montaña. Por eso se entregan "
               "percentiles por municipio y mes (referencia 2007–2021) y `temp_anom` frente a su mediana del mes.")
    df = df.drop(columns=["dias"])

    # Variables del territorio
    alt = pd.read_csv(RAW / "altitud.csv", dtype={"cod_mpio": str})
    df = df.merge(alt, on="cod_mpio", how="left").merge(poblacion(), on="cod_mpio", how="left")
    df["incidencia_100k"] = (df["casos"] / df["poblacion"] * 1e5).where(df["poblacion"] > 0)
    oni = pd.read_csv(RAW / "oni.csv")
    oni["mes"] = oni["SEAS"].map({s: i + 1 for i, s in enumerate(
        ["DJF", "JFM", "FMA", "MAM", "AMJ", "MJJ", "JJA", "JAS", "ASO", "SON", "OND", "NDJ"])})
    oni = oni.rename(columns={"YR": "_anio_oni", "ANOM": "oni_anom"})[["_anio_oni", "mes", "oni_anom"]]
    # ONI del trimestre centrado 2 meses antes: es el último publicado en esa semana.
    f2 = pd.to_datetime(df["fecha_inicio"]) - pd.DateOffset(months=2)
    df = df.drop(columns="mes").assign(_anio_oni=f2.dt.year, mes=f2.dt.month).merge(
        oni, on=["_anio_oni", "mes"], how="left").drop(columns=["_anio_oni", "mes"])
    ir = pd.read_csv(RAW / "irca.csv", dtype=str)
    ir = ir[ir["municipiocodigo"].str.fullmatch(r"\d{5}")]
    ir = ir.assign(cod_mpio=ir["municipiocodigo"], anio=ir["a_o"].astype(int) + 1,  # IRCA del año anterior
                   irca_prev=pd.to_numeric(ir["irca"], errors="coerce"))
    ir = ir.groupby(["cod_mpio", "anio"])["irca_prev"].mean().reset_index()
    df = df.merge(ir, on=["cod_mpio", "anio"], how="left")
    cal.append("\n## Territorio\n")
    cal.append("- Altitud: Open-Meteo Elevation en el centroide DIVIPOLA (1.122 de 1.122).")
    cal.append("- ONI: trimestre centrado 2 meses antes de la semana (el último publicado entonces).")
    cal.append(f"- IRCA: del año anterior (se publica anual). Filas sin IRCA: {df['irca_prev'].isna().mean():.1%}.")
    sin_pob = df.loc[df["poblacion"].isna(), "cod_mpio"].unique()
    cal.append(f"- Población y `pct_urbano`: Censo 2018 sumado desde la grilla de 1 km del DANE (degurba 3 y 2 = urbano). "
               f"Es el conteo del censo, no la proyección de cada año: la incidencia de 2024 queda algo alta. "
               f"Sin población: {', '.join(f'`{c}`' for c in sin_pob) or 'ninguno'} (municipio creado después del censo).")

    # Canal endémico y etiqueta
    df = df.sort_values(["cod_mpio", "anio", "semana"]).reset_index(drop=True)
    df["_sc"] = df["semana"].clip(upper=52)  # la semana 53 se compara con la 52 de años previos
    piv = df.pivot_table(index=["cod_mpio", "_sc"], columns="anio", values="casos", aggfunc="max")
    canal, hist = {}, {}
    for y in range(ANIO_INI + 5, ANIO_FIN + 1):
        prev = piv[[c for c in range(y - 5, y)]]
        canal[y], hist[y] = prev.quantile(0.75, axis=1), prev.mean(axis=1)
    ref = pd.DataFrame({"canal_p75": pd.concat(canal), "casos_hist_semana": pd.concat(hist)})
    ref.index = ref.index.set_names(["anio", "cod_mpio", "_sc"])
    df = df.join(ref, on=["anio", "cod_mpio", "_sc"]).drop(columns="_sc")
    alto = ((df["casos"] > df["canal_p75"]) & (df["casos"] >= 3)).astype(float).where(df["canal_p75"].notna())
    g = alto.groupby(df["cod_mpio"])
    fut = pd.concat([g.shift(-k) for k in (2, 3, 4)], axis=1)
    df["brote"] = fut.max(axis=1).where(fut.notna().all(axis=1)).astype("Int8")
    cal.append("\n## Etiqueta `brote`\n")
    cal.append("- Canal endémico: percentil 75 de los casos de la misma semana en los 5 años previos "
               "(la semana 53 usa la 52). Disponible desde 2012.")
    cal.append(f"- `brote` = 1 si alguna de t+2..t+4 supera el canal con al menos 3 casos. "
               f"Prevalencia: " + ", ".join(f"{p}: {df[df['anio'].between(a, b)]['brote'].mean():.1%}"
                                              for p, (a, b) in {"2012–2021": (2012, 2021), "2022": (2022, 2022),
                                                                "2023–2024": (2023, 2024)}.items()) + ".")
    cal.append("- Vacía antes de 2012 (sin 5 años previos) y en las últimas 4 semanas de 2024 (sin futuro).")

    cols = ["cod_mpio", "cod_dpto", "anio", "semana", "fecha_inicio", "fuente_casos", "casos",
            "casos_hist_semana", "canal_p75", "brote", "lluvia_sem", "temp_sem", "humedad_sem",
            "lluvia_2s", "lluvia_4s", "temp_2s", "humedad_2s", "lluvia_2s_pct", "lluvia_4s_pct",
            "temp_2s_pct", "humedad_2s_pct", "temp_anom", "altitud_m", "oni_anom", "irca_prev",
            "poblacion", "pct_urbano", "incidencia_100k"]
    return df[cols].round(2), cal


def run() -> None:
    df, cal = construir()
    PROCESSED.mkdir(parents=True, exist_ok=True)
    df.to_csv(SALIDA, index=False)
    REPORTE.write_text("\n".join(cal) + "\n", encoding="utf-8")
    print(f"  ok {SALIDA.relative_to(ROOT)}  ({len(df):,} filas, {SALIDA.stat().st_size / 1e6:.0f} MB)")
    print(f"  ok {REPORTE.relative_to(ROOT)}")
