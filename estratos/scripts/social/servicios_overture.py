"""Overture Maps places (release 2026-11-18.0) Chile -> GeoParquet con cut y grupo.
Requiere: scripts/social/servicios_overture_extract.py (crudo en data/social/raw/servicios/overture/).
CUT: point-in-polygon contra data/social/comunas.parquet; puntos fuera de Chile (bbox incluye AR/PE/BO) se descartan.
uv run --with duckdb,geopandas,pyarrow,pandas scripts/social/servicios_overture.py
"""
import pathlib, re, warnings
warnings.filterwarnings("ignore", "This pattern")
import pandas as pd, geopandas as gpd

ROOT = pathlib.Path(__file__).resolve().parents[2]
df = pd.read_parquet(ROOT / "data/social/raw/servicios/overture/places_chile.parquet")
n_bbox = len(df)

# Orden importa: reglas específicas primero. Se evalúa sobre "basic_category|cat_primary|jerarquía".
REGLAS = [
    ("bomberos", r"fire_station|fire_department"),
    ("seguridad", r"police|law_enforcement"),
    ("biblioteca", r"librar"),
    ("feria_mercado", r"farmers_market|public_market|flea_market|(^|[|>_])market($|[|>])|marketplace"),
    ("salud", r"health_care|hospital|clinic|medical|doctor|dentist|pharmac|emergency_room|urgent_care"),
    ("educacion", r"(^|[|>])education|school|college|universit|kindergarten|preschool|day_care|child_care|place_of_learning"),
    ("culto", r"religio|church|place_of_worship|mosque|temple|synagogue|chapel"),
    ("transporte", r"airport|bus_station|train_station|metro_station|subway|bus_stop|taxi|ferry|transit|railway|rail_station|parking"),
    ("parque_recreacion", r"(^|[|>_])park($|[|>])|playground|recreation|sport_or_fitness|sports_club|gym|stadium|plaza|botanical_garden|beach"),
    ("servicios_publicos", r"community_and_government|public_service|government|post_office|city_hall|community_center|civic|courthouse|embassy|social_or_community"),
    ("comercio", r"shopping|retail|store|restaurant|food_and_drink|eatery|cafe|coffee|(^|[|>_])bar($|[|>])|beauty|supermarket|grocery|bakery|automotive|vehicle|auto_dealer|professional_service|financial|bank|hotel|lodging|real_estate|mall"),
]
txt = (df["basic_category"].fillna("") + "|" + df["cat_primary"].fillna("") + "|" + df["cat_hierarchy"].fillna("")).str.lower()
df["grupo"] = "otros"
asignado = pd.Series(False, index=df.index)
for grupo, pat in REGLAS:
    hit = txt.str.contains(pat, regex=True) & ~asignado
    df.loc[hit, "grupo"] = grupo
    asignado |= hit

g = gpd.GeoDataFrame(df, geometry=gpd.points_from_xy(df.lon, df.lat), crs="EPSG:4326")
com = gpd.read_parquet(ROOT / "data/social/comunas.parquet")[["cut", "cut_region", "geometry"]].to_crs("EPSG:4326")
g = gpd.sjoin(g, com, how="left", predicate="within").drop(columns="index_right")
g = g[~g.index.duplicated()]
cl = g[g["cut"].notna()].copy()
print(f"bbox={n_bbox} en_comuna_chilena={len(cl)} ({len(cl)/n_bbox:.2%}); pais=CL sin cut={((g.pais=='CL') & g.cut.isna()).sum()}")
print(cl["grupo"].value_counts().to_dict())
cl.to_parquet(ROOT / "data/social/servicios/overture_places_chile.parquet", index=False)
# Web: RM, confidence>=0.5, sin grupo "otros", columnas mínimas (para quedar < 20 MB)
rm = cl[(cl["cut_region"] == "13") & (cl["confidence"] >= 0.5) & (cl["grupo"] != "otros")]
rm[["nombre", "grupo", "cut", "geometry"]].to_file(
    ROOT / "data/social/web/overture_places_rm.geojson", driver="GeoJSON", COORDINATE_PRECISION=5)
print(cl[cl.grupo == "otros"].basic_category.value_counts().head(15).to_dict())
print("web RM conf>=0.5 sin otros:", len(rm))
