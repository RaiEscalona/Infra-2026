"""Datos livianos para el módulo asamblea (sin LLM, sin costo).

1. data/sim/asamblea/web/perfil_comunas.json: perfil de los agentes de What If por comuna (346 comunas), tomado de
   data/social/whatif_agentes_por_comuna.parquet (agregado ponderado por `representa`; ver WHATIF_INTEGRACION.md §6).
2. data/sim/asamblea/web/hogares_rm.json: puntos "dónde vive la gente" por comuna de la RM, sorteados entre las
   manzanas del Censo 2024 con probabilidad proporcional a su población (n_per) y un punto al azar dentro de cada
   manzana. Sirven para dibujar cada agente en un lugar plausible de su comuna (What If solo da el centroide comunal):
   NO son domicilios. Semilla fija (reproducible).

Uso: uv run --with pyarrow --with pandas --with geopandas --with shapely python scripts/sim/asamblea/preparar.py
"""
import json
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
from shapely.geometry import Point

RAIZ = Path(__file__).resolve().parents[3]
SOC = RAIZ / "data/social"
OUT = RAIZ / "data/sim/asamblea/web"
OUT.mkdir(parents=True, exist_ok=True)
PUNTOS_POR_COMUNA = 700

perfil = pd.read_parquet(SOC / "whatif_agentes_por_comuna.parquet")
cols = ["comuna", "region", "n_agentes", "personas_14mas", "edad_media", "pct_mujeres", "pct_extranjeros", "pct_educ_superior",
        "nse_quintil_medio", "pct_quintil_1", "pct_quintil_5", "pct_pobreza_ingresos", "pct_vivienda_propia", "pct_hogar_con_vehiculo",
        "pct_izquierda", "pct_centro", "pct_derecha", "pct_no_se_ubica", "pct_aprueba_gobierno", "pct_confia_municipalidad",
        "pct_confia_gobierno", "pct_participa_organizacion", "traslado_trabajo_min_medio"]
out = {}
for _, r in perfil.iterrows():
    d = {}
    for c in cols:
        v = r[c]
        d[c] = (round(float(v), 2) if isinstance(v, (float, np.floating)) else int(v) if isinstance(v, (int, np.integer)) else str(v)) if pd.notna(v) else None
    out[str(r["cut"]).zfill(5)] = d
# voto real 2ª vuelta presidencial 2025 (SERVEL, data/social/electoral) para la corrección opcional por voto
el = pd.read_parquet(SOC / "electoral/electoral_comunas.parquet", columns=["cut", "pres2025_v2_jara_pct", "pres2025_v2_kast_pct"])
for _, r in el.iterrows():
    c = str(r["cut"]).zfill(5)
    if c in out and pd.notna(r["pres2025_v2_kast_pct"]):
        out[c]["kast_real"] = round(float(r["pres2025_v2_kast_pct"]), 2)
        out[c]["jara_real"] = round(float(r["pres2025_v2_jara_pct"]), 2)
(OUT / "perfil_comunas.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
print("perfil_comunas.json", len(out))

mz = gpd.read_parquet(SOC / "censo/censo2024_manzanas_rm.parquet", columns=["CUT", "n_per", "geometry"])
mz = mz[mz["n_per"].fillna(0) > 0].to_crs(4326)
rng = np.random.default_rng(20261205)
hog = {}
for cut, g in mz.groupby("CUT"):
    w = g["n_per"].to_numpy(dtype=float)
    idx = rng.choice(len(g), size=PUNTOS_POR_COMUNA, p=w / w.sum())
    geoms = g.geometry.to_numpy()
    pts = []
    for i in idx:
        geom = geoms[i]
        minx, miny, maxx, maxy = geom.bounds
        p = None
        for _ in range(12):
            q = Point(rng.uniform(minx, maxx), rng.uniform(miny, maxy))
            if geom.contains(q):
                p = q
                break
        p = p or geom.representative_point()
        pts += [round(p.x, 5), round(p.y, 5)]
    hog[str(int(cut)).zfill(5)] = pts
(OUT / "hogares_rm.json").write_text(json.dumps(hog, separators=(",", ":")))
print("hogares_rm.json", len(hog), "comunas")
