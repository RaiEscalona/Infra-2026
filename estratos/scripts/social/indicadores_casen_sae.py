"""Pobreza comunal SAE 2024 (Observatorio Social, MDSF): ingresos y multidimensional.

uv run --with duckdb,pandas,pyarrow,openpyxl,xlrd scripts/social/indicadores_casen_sae.py
"""
import sys, pathlib, time, urllib.request
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import pandas as pd
from indicadores_comun import RAW, UA, attach_cut, save

BASE = "https://observatorio.ministeriodesarrollosocial.gob.cl/storage/docs/pobreza-comunal/2024/"
FILES = {"ingresos": "SAE_ingresos_2024.xlsx", "multi": "SAE_multidimensional_2024.xlsx"}

for f in FILES.values():
    p = RAW / f
    if not p.exists():
        req = urllib.request.Request(BASE + f, headers=UA)
        p.write_bytes(urllib.request.urlopen(req, timeout=60).read()); time.sleep(1)

out = None
for key, f in FILES.items():
    d = pd.read_excel(RAW / f, header=2)
    d = d.rename(columns={d.columns[0]: "codigo", d.columns[2]: "nombre"})
    d = d[pd.to_numeric(d["codigo"], errors="coerce").notna()]
    d = attach_cut(d, "codigo", "nombre", f"sae_{key}")
    cols = list(d.columns)
    # columnas por posición (cut, codigo, region, nombre, pob, n_pobres, pct, li, ls, muestra, tipo)
    sub = pd.DataFrame({
        "cut": d["cut"],
        f"poblacion_proyectada_2024": pd.to_numeric(d[cols[4]], errors="coerce").round().astype("Int64"),
        f"pobreza_{key}_2024_personas": pd.to_numeric(d[cols[5]], errors="coerce").round().astype("Int64"),
        f"pobreza_{key}_2024_pct": pd.to_numeric(d[cols[6]], errors="coerce") * 100,
        f"pobreza_{key}_2024_li_pct": pd.to_numeric(d[cols[7]], errors="coerce") * 100,
        f"pobreza_{key}_2024_ls_pct": pd.to_numeric(d[cols[8]], errors="coerce") * 100,
        f"pobreza_{key}_2024_en_muestra_casen": d[cols[9]].astype(str).str.strip().str.lower().str.startswith("s"),
        f"pobreza_{key}_2024_tipo_estimacion": d[cols[10]].astype(str).str.strip(),
    })
    sub = sub.rename(columns={"pobreza_multi_2024_personas": "pobreza_multidimensional_2024_personas"})
    sub.columns = [c.replace("pobreza_multi_", "pobreza_multidimensional_") for c in sub.columns]
    if out is None:
        out = sub
    else:
        out = out.merge(sub.drop(columns=["poblacion_proyectada_2024"]), on="cut", how="outer")
save(out, "casen_sae_pobreza")
