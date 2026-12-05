"""QA: cobertura de CUT y cruces básicos de los GeoParquet de data/urbano."""
import glob, os
import pandas as pd, geopandas as gpd
os.chdir(os.path.expanduser("~/proyectos/infra-futuro/data/urbano"))
for f in sorted(glob.glob("*.parquet")):
    try:
        d = gpd.read_parquet(f)
    except Exception:
        d = pd.read_parquet(f)
    cut = d["cut"] if "cut" in d else None
    msg = f"{f:50s} filas={len(d):6d}"
    if cut is not None:
        msg += f" cut_nulo={cut.isna().mean():.1%} comunas={cut.nunique()} rm={cut.astype(str).str.startswith('13').mean():.0%}"
    print(msg)
z = gpd.read_parquet("prc_rm_zonificacion.parquet")
import unicodedata, re
n = lambda s: re.sub(r"[^a-z]", "", unicodedata.normalize("NFKD", str(s)).encode("ascii","ignore").decode().lower())
mm = z[z.comuna_prc.map(n) != z.comuna_cut.map(n)]
print("PRC filas comuna_prc != comuna_cut:", len(mm), mm[["comuna_prc","comuna_cut"]].value_counts().head(8).to_dict())
print(z.uso_simpl.value_counts().to_dict())
print(z.groupby("comuna_cut").size().sort_values().to_dict())
