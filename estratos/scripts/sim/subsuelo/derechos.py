"""Derechos de aprovechamiento de agua concedidos (DGA) -> GeoJSON para el Gran Santiago.

Fuente: planilla oficial DGA "Derechos Concedidos" por región, XIII Región Metropolitana
(data/territorio/raw/dga_derechos/Derechos_Concedidos_XIII_Region.xls). El bbox de trabajo
(lon -70.95..-70.35, lat -33.75..-33.15) cae completo dentro de la RM, así que basta esa hoja.
El archivo nacional DerechosConcedidos.xlsx sigue truncado (DerechosConcedidos_truncado.xlsx).

Uso:
  uv run --with pandas,xlrd,pyproj python -I scripts/sim/subsuelo/derechos.py

Decisiones (ver también 'notas' en agua_derechos_resumen.json):
- Números con coma decimal ("69,5000") -> se reemplaza la coma por punto.
- Coordenadas: UTM Norte/Este de captación + columnas Huso y Datum.
  Datum 1956 -> PSAD56, 1969 -> SAD69, 1984 -> WGS84. Datum vacío -> se asume PSAD56
  (datum histórico de la DGA y el más frecuente en la planilla) y se marca datum_asumido.
  Huso 18 en la RM es un error de digitación (las coordenadas solo son coherentes con la
  comuna declarada en huso 19) -> se usa 19 y se marca. Huso vacío -> 19.
  Sin UTM pero con Latitud/Longitud DMS (ej. 334802 / 703925 = 33°48'02" S 70°39'25" O)
  -> se usan esas, con el datum de la columna junto a ellas o WGS84 si viene vacío (marcado).
- Caudal: 'Caudal Anual Prom' en su 'Unidad de Caudal', normalizado a l/s. Si viene vacío
  se usa el promedio de los 12 meses (marcado caudal_de_meses). Unidades no volumétricas
  (Acciones, Regadores, %, Partes) no se convierten: caudal_ls = null y se guarda el original.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import pandas as pd
from pyproj import Transformer

ROOT = Path(__file__).resolve().parents[3]
SRC = ROOT / "data/territorio/raw/dga_derechos/Derechos_Concedidos_XIII_Region.xls"
OUT = ROOT / "data/sim/subsuelo/web"
BBOX = (-70.95, -33.75, -70.35, -33.15)  # lon_min, lat_min, lon_max, lat_max

SEG_ANO = 365.25 * 86400
# factor para pasar a l/s
UNIDADES = {
    "Lt/s": 1.0,
    "Lt/min": 1 / 60,
    "Lt/h": 1 / 3600,
    "m3/s": 1000.0,
    "m3/min": 1000 / 60,
    "m3/h": 1000 / 3600,
    "m3/dia": 1000 / 86400,
    "m3/mes": 1000 / (SEG_ANO / 12),
    "m3/año": 1000 / SEG_ANO,
    "Mm3/año": 1e9 / SEG_ANO,
}
DATUM_EPSG = {  # (datum, huso 19 sur)
    "1956": 24879,  # PSAD56 / UTM 19S
    "1969": 29189,  # SAD69 / UTM 19S
    "1984": 32719,  # WGS84 / UTM 19S
}
DATUM_GEO = {"1956": 4248, "1969": 4618, "1984": 4326}
MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto",
         "Septiembre", "Octubre", "Noviembre", "Diciembre"]


def num(s: pd.Series) -> pd.Series:
    return pd.to_numeric(s.fillna("").str.replace(",", ".", regex=False), errors="coerce")


def dms(v: str) -> float | None:
    v = re.sub(r"\D", "", v or "")
    if len(v) < 5:
        return None
    v = v.zfill(6)[-6:]
    g, m, s = int(v[:2]), int(v[2:4]), int(v[4:6])
    if m >= 60 or s >= 60:
        return None
    return -(g + m / 60 + s / 3600)


def main() -> int:
    d = pd.read_excel(SRC, header=6, dtype=str)
    d.columns = [" ".join(str(c).split()) for c in d.columns]
    d = d.apply(lambda s: s.str.strip()).replace({"": None})
    d = d[d["N°"].notna()].copy()
    total_filas = len(d)

    nat = d["Naturaleza del Agua"].fillna("")
    d["clase"] = nat.map(lambda x: "subterranea" if x == "Subterranea"
                         else ("superficial" if x.startswith("Superficial") else "sin_dato"))

    # --- coordenadas ---
    N, E = num(d["UTM Norte Captación (m)"]), num(d["UTM Este Captación (m)"])
    datum = d["Datum"].fillna("")
    huso = d["Huso"].fillna("")
    lon = pd.Series(float("nan"), index=d.index)
    lat = pd.Series(float("nan"), index=d.index)
    flag = pd.Series("", index=d.index)
    ok_utm = (N > 0) & (E > 0)
    sin_datum = ok_utm & ~datum.isin(list(DATUM_EPSG))
    for dat, epsg in DATUM_EPSG.items():
        m = ok_utm & (datum == dat)
        if dat == "1956":
            m = m | sin_datum
        if not m.any():
            continue
        tr = Transformer.from_crs(epsg, 4326, always_xy=True)
        x, y = tr.transform(E[m].values, N[m].values)
        lon[m], lat[m] = x, y
    flag[sin_datum] += "datum_asumido_PSAD56;"
    flag[ok_utm & (huso == "18")] += "huso18_tratado_como_19;"
    flag[ok_utm & (huso == "")] += "huso_asumido_19;"
    # fallback lat/lon DMS
    fb = ~ok_utm & d["Latitud Captación"].notna() & d["Longitud Captación"].notna()
    for i in d.index[fb]:
        la, lo = dms(d.at[i, "Latitud Captación"]), dms(d.at[i, "Longitud Captación"])
        if la is None or lo is None:
            continue
        dg = d.at[i, "Datum.1"] or ""
        src = DATUM_GEO.get(dg, 4326)
        x, y = Transformer.from_crs(src, 4326, always_xy=True).transform(lo, la)
        lon[i], lat[i] = x, y
        flag[i] += "coord_geo_dms;" + ("" if dg in DATUM_GEO else "datum_geo_asumido_WGS84;")
    d["lon"], d["lat"], d["flags"] = lon, lat, flag
    tiene_coord = lat.notna() & lon.notna()

    # --- caudal ---
    unidad = d["Unidad de Caudal"].fillna("")
    q = num(d["Caudal Anual Prom"])
    qm = pd.concat([num(d[m]) for m in MESES], axis=1).mean(axis=1)
    usa_meses = q.isna() & qm.notna()
    q = q.where(~usa_meses, qm)
    d.loc[usa_meses, "flags"] += "caudal_de_meses;"
    # Errores de digitación detectados: anual 10120 con meses = 120 (VPC-1303-332, volumen
    # 3.784.320 m3/año = 120 l/s); anual 10963 con un mes "130130,2" y el resto 130,2
    # (ND-1306-1047). Si el anual supera 10 veces la mediana mensual, se usa la mediana.
    qmed = pd.concat([num(d[m]) for m in MESES], axis=1).median(axis=1)
    incons = (q > 0) & (qmed > 0) & (q / qmed > 10)
    q = q.where(~incons, qmed)
    d.loc[incons, "flags"] += "caudal_anual_inconsistente_usa_mediana_meses;"
    fac = unidad.map(UNIDADES)
    d["caudal_ls"] = (q * fac).where(fac.notna())
    d["caudal_orig"] = q
    d["anio"] = pd.to_numeric(
        d["Fecha de Resolución/ Envío al Juez/ Inscripción C.B.R."].fillna("").str[-4:], errors="coerce")
    d["volumen_m3_anio"] = num(d["Volumen"])

    lo0, la0, lo1, la1 = BBOX
    en_bbox = tiene_coord & lon.between(lo0, lo1) & lat.between(la0, la1)
    sub = d["clase"] == "subterranea"
    sel = d[sub & en_bbox]

    def txt(v):
        return None if v is None or (isinstance(v, float) and pd.isna(v)) else v

    feats = []
    for _, r in sel.iterrows():
        p = {
            "expediente": txt(r["Código de Expediente"]),
            "comuna": txt(r["Comuna"]),
            "naturaleza": txt(r["Naturaleza del Agua"]),
            "tipo": txt(r["Tipo Derecho"]),
            "uso": txt(r["Uso del Agua"]),
            "ejercicio": txt(r["Ejercicio del Derecho"]),
            "caudal_ls": None if pd.isna(r["caudal_ls"]) else round(float(r["caudal_ls"]), 3),
            "anio": None if pd.isna(r["anio"]) else int(r["anio"]),
            "acuifero": txt(r["Fuente"]),
        }
        if pd.isna(r["caudal_ls"]):
            p["caudal_orig"] = None if pd.isna(r["caudal_orig"]) else float(r["caudal_orig"])
            p["unidad_orig"] = txt(r["Unidad de Caudal"])
        if pd.notna(r["volumen_m3_anio"]) and r["volumen_m3_anio"] > 0:
            p["volumen_m3_anio"] = round(float(r["volumen_m3_anio"]))
        if r["flags"]:
            p["flags"] = r["flags"].rstrip(";")
        feats.append({"type": "Feature",
                      "geometry": {"type": "Point", "coordinates": [round(r["lon"], 5), round(r["lat"], 5)]},
                      "properties": p})

    OUT.mkdir(parents=True, exist_ok=True)
    gj = OUT / "agua_derechos_dga.geojson"
    gj.write_text(json.dumps({"type": "FeatureCollection", "features": feats},
                             ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    sup = d["clase"] == "superficial"
    def cnt(m): return int(m.sum())
    sel_q = sel["caudal_ls"]
    resumen = {
        "fuente": str(SRC.relative_to(ROOT)),
        "bbox": {"lon": [lo0, lo1], "lat": [la0, la1]},
        "filas_planilla_RM": total_filas,
        "subterraneos": {
            "total_RM": cnt(sub),
            "con_coordenadas": cnt(sub & tiene_coord),
            "en_bbox": cnt(sub & en_bbox),
            "en_bbox_con_caudal_ls": int(sel_q.notna().sum()),
            "en_bbox_sin_caudal_convertible": int(sel_q.isna().sum()),
            "caudal_total_ls": round(float(sel_q.sum()), 1),
            "caudal_total_m3s": round(float(sel_q.sum()) / 1000, 3),
            "caudal_total_ls_solo_permanentes": round(float(
                sel.loc[sel["Ejercicio del Derecho"].fillna("").str.startswith("Perm"), "caudal_ls"].sum()), 1),
            "por_uso": {k: int(v) for k, v in sel["Uso del Agua"].fillna("sin dato").value_counts().items()},
            "por_ejercicio": {k: int(v) for k, v in sel["Ejercicio del Derecho"].fillna("sin dato").value_counts().items()},
            "caudal_ls_por_comuna": {k: round(float(v), 1) for k, v in
                                     sel.groupby(sel["Comuna"].fillna("sin dato"))["caudal_ls"].sum()
                                     .sort_values(ascending=False).items()},
            "expedientes_unicos_en_bbox": int(sel["Código de Expediente"].nunique()),
            "con_datum_asumido": int(sel["flags"].str.contains("datum_asumido").sum()),
        },
        "superficiales": {
            "total_RM": cnt(sup),
            "con_coordenadas": cnt(sup & tiene_coord),
            "en_bbox": cnt(sup & en_bbox),
            "caudal_total_ls_en_bbox": round(float(d.loc[sup & en_bbox, "caudal_ls"].sum()), 1),
        },
        "naturaleza_sin_dato": cnt(d["clase"] == "sin_dato"),
        "conversion_caudal_a_ls": {k: v for k, v in UNIDADES.items()},
        "crs": {"1956": "PSAD56 UTM19S EPSG:24879", "1969": "SAD69 UTM19S EPSG:29189",
                "1984": "WGS84 UTM19S EPSG:32719", "vacio": "asumido PSAD56 EPSG:24879"},
        "notas": [
            "Cada fila de la planilla es un punto de captación; un expediente puede repetirse (varios puntos o solicitudes).",
            "caudal_ls es el caudal medio anual concedido (no el extraído real); suma de derechos, no de uso efectivo.",
            "Unidades Acciones/Regadores/%/Partes no son convertibles a l/s: caudal_ls null, se guarda caudal_orig y unidad_orig.",
            "anio = año de la fecha de resolución/envío al juez/inscripción CBR.",
            "acuifero = columna Fuente (sector hidrogeológico de aprovechamiento común, ej. Santiago Central); a veces dice solo \"Acuífero\" o viene vacía.",
        ],
    }
    (OUT / "agua_derechos_resumen.json").write_text(json.dumps(resumen, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(resumen["subterraneos"] | {"sup": resumen["superficiales"]}, ensure_ascii=False, indent=1))
    print("geojson", gj.stat().st_size, "bytes,", len(feats), "features")
    return 0


if __name__ == "__main__":
    sys.exit(main())
