"""Comunas de referencia con CUT (5 dígitos) para agregados de ambiente.
Fuente: geojson derivados de la DPA BCN (github caracena/chile-geojson para RM, fcortes/Chile-GeoJSON nacional simplificado).
Si data/base publica una capa oficial de comunas, reemplazar esta."""
import geopandas as gpd, pandas as pd
R = "data/ambiente/raw/dpa/"
rm = gpd.read_file(R + "caracena_13.geojson")
nac = gpd.read_file(R + "fcortes_comunas.geojson")
def norm(g):
    g = g.rename(columns={"Comuna": "comuna", "Provincia": "provincia", "Region": "region"})
    g["cut"] = g["cod_comuna"].astype(int).astype(str).str.zfill(5)
    g["cod_region"] = g["codregion"].astype(int).astype(str).str.zfill(2)
    return g[["cut", "comuna", "provincia", "region", "cod_region", "geometry"]].to_crs(4326)
rm, nac = norm(rm), norm(nac)
out = pd.concat([nac[nac.cod_region != "13"], rm], ignore_index=True)
out["geometry"] = out.geometry.make_valid()
out = gpd.GeoDataFrame(out, crs=4326)
out.to_parquet("data/ambiente/comunas_ref.parquet")
print(len(out), out.cut.nunique(), out[out.cod_region == "13"].shape)
