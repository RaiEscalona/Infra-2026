"""Meteoritos en Chile: NASA Meteorite Landings (Meteoritical Society, ~45.7k registros, cobertura hasta ~2013).
Fuente original data.nasa.gov/resource/gh4g-9sfh (hoy 404); se usa el espejo TidyTuesday 2019-06-11 (copia identica del CSV de NASA).
Asigna CUT por punto-en-poligono con data/ambiente/raw/dpa/fcortes_comunas.geojson.
uv run --with pandas,geopandas,pyarrow,shapely scripts/cielo/espacio_04_meteoritos.py
"""
import json, pathlib
import pandas as pd, geopandas as gpd
ROOT = pathlib.Path(__file__).resolve().parents[2]
RAW = ROOT / "data/cielo/raw/espacio"; OUT = ROOT / "data/cielo/espacio"; WEB = ROOT / "data/cielo/web"
m = pd.read_csv(RAW / "nasa_meteorite_landings_tidytuesday.csv")
m = m.dropna(subset=["lat", "long"])
m = m[~((m.lat == 0) & (m.long == 0))]
m = m[m.lat.between(-57, -17) & m.long.between(-110, -66)]  # bbox Chile (incl. insular)
g = gpd.GeoDataFrame(m, geometry=gpd.points_from_xy(m.long, m.lat), crs="EPSG:4326")
com = gpd.read_file(ROOT / "data/ambiente/raw/dpa/fcortes_comunas.geojson").to_crs("EPSG:4326")
com["cut"] = com["cod_comuna"].astype(int).astype(str).str.zfill(5)
j = gpd.sjoin(g, com[["cut", "Comuna", "Region", "geometry"]], how="left", predicate="within").drop(columns="index_right")
# puntos en costa/fuera de poligono por precision: nearest dentro de 5 km
sin = j.cut.isna()
if sin.any():
    pm = j[sin].drop(columns=["cut", "Comuna", "Region"]).to_crs(32719)
    nn = gpd.sjoin_nearest(pm, com[["cut", "Comuna", "Region", "geometry"]].to_crs(32719), how="left", max_distance=5000).drop(columns="index_right")
    nn = nn[~nn.index.duplicated()]
    j.loc[sin, ["cut", "Comuna", "Region"]] = nn[["cut", "Comuna", "Region"]].values
j = j[j.cut.notna()].copy()  # descarta Argentina/Bolivia/Peru del bbox
j = j.rename(columns={"long": "lon", "Comuna": "comuna", "Region": "region", "mass": "masa_g", "fall": "caida", "year": "anio", "class": "clase"})
j["anio"] = pd.to_numeric(j.anio, errors="coerce").astype("Int64")
j = j[["id", "name", "name_type", "clase", "masa_g", "caida", "anio", "lat", "lon", "cut", "comuna", "region", "geometry"]]
j.to_parquet(OUT / "meteoritos_chile.parquet")
j.to_file(WEB / "espacio_meteoritos_chile.geojson", driver="GeoJSON")
por_com = j.groupby(["cut", "comuna", "region"]).agg(n_meteoritos=("id", "size"), masa_total_kg=("masa_g", lambda s: round(s.sum() / 1000, 2))).reset_index().sort_values("n_meteoritos", ascending=False)
por_com.to_csv(OUT / "meteoritos_por_comuna.csv", index=False)
cg = com.merge(por_com[["cut", "n_meteoritos", "masa_total_kg"]], on="cut", how="inner")[["cut", "Comuna", "Region", "n_meteoritos", "masa_total_kg", "geometry"]]
cg.to_parquet(OUT / "meteoritos_por_comuna.parquet")
por_reg = j.groupby("region").size().sort_values(ascending=False)
print(len(j), "meteoritos en Chile;", (j.caida == "Fell").sum(), "caidas observadas")
print(por_com.head(10).to_string()); print(por_reg.to_string())
print("rango anios", j.anio.min(), j.anio.max())
