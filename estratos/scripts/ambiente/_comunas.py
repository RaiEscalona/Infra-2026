"""Carga comunas de referencia (CUT string 5 digitos) para la categoria ambiente."""
from pathlib import Path
import geopandas as gpd

ROOT = Path.home() / "proyectos/infra-futuro"
AMB = ROOT / "data/ambiente"
BBOX = (-70.85, -33.65, -70.45, -33.30)


def comunas_rm():
    ref = AMB / "comunas_ref.parquet"
    if ref.exists():
        g = gpd.read_parquet(ref)
        g = g[g["cut"].astype(str).str.startswith("13")].copy()
        g["cut"] = g["cut"].astype(str).str.zfill(5)
        return g[["cut", "comuna", "geometry"]].to_crs(4326)
    g = gpd.read_file(AMB / "raw/dpa/caracena_13.geojson")
    g["cut"] = g["cod_comuna"].astype(int).astype(str).str.zfill(5)
    g = g.rename(columns={"Comuna": "comuna"})
    return g[["cut", "comuna", "geometry"]].to_crs(4326)


def comunas_gran_santiago():
    """Comunas RM que intersectan el bbox del Gran Santiago."""
    from shapely.geometry import box
    g = comunas_rm()
    return g[g.intersects(box(*BBOX))].copy()


def poblacion():
    import pandas as pd
    p = ROOT / "data/social/ref/comunas_cut.csv"
    if not p.exists():
        return None
    df = pd.read_csv(p, dtype={"cut": str})
    df["cut"] = df["cut"].str.zfill(5)
    return df[["cut", "poblacion_censo2024"]].rename(columns={"poblacion_censo2024": "poblacion"})
