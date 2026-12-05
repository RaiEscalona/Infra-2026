"""Versión web liviana (<20 MB) de las manzanas RM: pocas columnas, 5 decimales, geometría simplificada.
Uso: uv run --with geopandas,pyarrow python -I scripts/social/censo_03_manzanas_web.py"""
from pathlib import Path
import geopandas as gpd
R = Path(__file__).resolve().parents[2] / "data/social"
mz = gpd.read_parquet(R / "censo/censo2024_manzanas_rm.parquet", columns=["cut", "n_per", "n_vp", "pct_viv_hacinadas", "geometry"])
mz = mz[mz.n_per.fillna(0) > 0].copy()
mz["geometry"] = mz.geometry.simplify(0.00006, preserve_topology=True)
mz[["n_per", "n_vp"]] = mz[["n_per", "n_vp"]].astype("Int64")
mz.to_file(R / "web/censo2024_manzanas_rm.geojson", driver="GeoJSON", COORDINATE_PRECISION=5)
print(len(mz), round((R / "web/censo2024_manzanas_rm.geojson").stat().st_size / 1e6, 1), "MB")
