"""Globe at Night (NOIRLab/NSF): observaciones ciudadanas de brillo del cielo en Chile, con CUT.

Fuente: https://globeatnight.org/maps-data/ (CSV anuales 2006-2025, descargados a
data/cielo/raw/norma/globeatnight/). Campos clave:
- LimitingMag: magnitud límite estimada comparando con cartas de constelación (0-7; mayor = cielo más oscuro).
- SQMReading: lectura de Sky Quality Meter en mag/arcsec² (mayor = más oscuro; ~22 cielo prístino, <18 urbano).
Filtro: país "Chile" o punto dentro de los polígonos comunales de Chile. Se descartan coordenadas
inválidas y LimitingMag/SQM fuera de rango (-9999 = sin dato).

Uso: uv run --with duckdb,geopandas,pyarrow,shapely python scripts/cielo/norma_globeatnight_chile.py
"""
from pathlib import Path

import geopandas as gpd
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data/cielo/raw/norma/globeatnight"
POLY = ROOT / "data/ambiente/raw/dpa/fcortes_comunas.geojson"
OUT = ROOT / "data/cielo/norma"
WEB = ROOT / "data/cielo/web"


def main() -> None:
    frames = []
    for f in sorted(RAW.glob("GaN*.csv")):
        d = pd.read_csv(f, dtype=str, on_bad_lines="skip", encoding_errors="replace")
        d.columns = [c.strip() for c in d.columns]
        d["archivo"] = f.name
        frames.append(d)
    raw = pd.concat(frames, ignore_index=True)
    print("filas globales:", len(raw), "archivos:", len(frames))
    for c in ["Latitude", "Longitude", "LimitingMag", "SQMReading", "Elevation(m)"]:
        raw[c] = pd.to_numeric(raw.get(c), errors="coerce")
    bbox = raw.Latitude.between(-56.5, -17.0) & raw.Longitude.between(-110.0, -66.0)
    cand = raw[bbox | raw.Country.str.strip().str.lower().eq("chile")].copy()
    g = gpd.GeoDataFrame(cand, geometry=gpd.points_from_xy(cand.Longitude, cand.Latitude), crs="EPSG:4326")
    com = gpd.read_file(POLY)
    com["cut"] = com.cod_comuna.astype(int).astype(str).str.zfill(5)
    com = com[com.cut != "00000"][["cut", "Comuna", "Region", "geometry"]]
    j = gpd.sjoin(g, com, how="inner", predicate="within").drop(columns="index_right")
    j = j[~j.index.duplicated()]
    j["limiting_mag"] = j.LimitingMag.where(j.LimitingMag.between(0, 8))
    j["sqm_mag_arcsec2"] = j.SQMReading.where(j.SQMReading.between(10, 23))
    j = j[j.limiting_mag.notna() | j.sqm_mag_arcsec2.notna()]
    out = gpd.GeoDataFrame(dict(
        id=j.ID, obs_type=j.ObsType, fecha_local=j.LocalDate, hora_local=j.LocalTime,
        anio=j.LocalDate.str[:4], limiting_mag=j.limiting_mag, sqm_mag_arcsec2=j.sqm_mag_arcsec2,
        sqm_serial=j.SQMSerial, nubosidad=j.CloudCover, constelacion=j.Constellation,
        elevacion_m=j["Elevation(m)"], comentario_sitio=j.LocationComment, pais_reportado=j.Country,
        cut=j.cut, comuna=j.Comuna, region=j.Region, archivo=j.archivo,
    ), geometry=j.geometry, crs="EPSG:4326").reset_index(drop=True)
    OUT.mkdir(parents=True, exist_ok=True)
    out.to_parquet(OUT / "globeatnight_chile.parquet")
    w = out[["id", "anio", "fecha_local", "limiting_mag", "sqm_mag_arcsec2", "nubosidad", "cut", "comuna", "geometry"]]
    w.to_file(WEB / "globeatnight_chile.geojson", driver="GeoJSON", layer_options={"COORDINATE_PRECISION": "4"})
    agg = out.groupby(["cut", "comuna", "region"]).agg(
        n_obs=("id", "size"), n_sqm=("sqm_mag_arcsec2", "count"),
        limiting_mag_mediana=("limiting_mag", "median"), sqm_mediana=("sqm_mag_arcsec2", "median"),
        anio_min=("anio", "min"), anio_max=("anio", "max")).reset_index()
    agg.to_csv(OUT / "globeatnight_chile_por_comuna.csv", index=False)
    print("obs Chile:", len(out), "| con SQM:", out.sqm_mag_arcsec2.notna().sum(), "| comunas:", out.cut.nunique())
    print(out.anio.value_counts().sort_index().to_string())
    print(agg.sort_values("n_obs", ascending=False).head(10).to_string())


if __name__ == "__main__":
    main()
