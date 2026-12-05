"""Luz nocturna (VIIRS armonizado) por comuna de Chile, 2014-2024.

Fuente: Li, X., Zhou, Y., Zhao, M., Zhao, X. (2020) "A harmonized global nighttime light dataset 1992-2018",
Scientific Data 7:168, actualizado a 2024 en figshare (https://doi.org/10.6084/m9.figshare.9828827).
2014-2024 = "simVIIRS": VIIRS DNB anual (EOG) convertido a escala DMSP (DN 0-63), 30" (~1 km). Licencia CC BY 4.0.
Se usa porque EOG VNL v2 y NASA Black Marble (VNP46A4) exigen cuenta (login), y este producto es descargable abierto.
Limitación: escala DN saturada en 63 en núcleos urbanos muy brillantes y ruido bajo DN ~7; sirve para tendencias
y comparaciones relativas, no para radiancia absoluta (nW/cm²/sr).

Salidas:
  data/cielo/raw/ntl_harmonized/... (crudo global)
  data/cielo/ntl_chile_2014_2024.tif           COG multibanda (banda i = año 2013+i), recorte Chile incl. islas
  data/cielo/ntl_comunas_2014_2024.parquet     GeoParquet comunas con indicadores (ancho)
  data/cielo/ntl_comunas_serie.parquet         tabla larga cut, anio, ...
  data/cielo/web/ntl_comunas.geojson           liviano para visor
  data/cielo/web/ntl_2024.png / ntl_crecimiento_2014_2024.png + .json (bounds) PNG georreferenciados (Chile continental)
Uso: python scripts/cielo/04_ntl_comunas.py  (venv con geopandas, rasterio)
"""
from pathlib import Path
import json
import numpy as np
import pandas as pd
import geopandas as gpd
import rasterio
from rasterio.windows import from_bounds
from rasterio.features import rasterize

ROOT = Path.home() / "proyectos/infra-futuro"
OUT = ROOT / "data/cielo"
RAW = OUT / "raw/ntl_harmonized"
YEARS = list(range(2014, 2025))
BBOX = (-110.0, -56.6, -66.0, -17.0)          # incluye Rapa Nui y Juan Fernández
BBOX_WEB = (-76.0, -56.6, -66.0, -17.0)       # continental para PNG
UMBRAL = 7                                     # DN mínimo para considerar píxel iluminado (ruido simVIIRS)


def comunas():
    p = ROOT / "data/base/limites_comunas.parquet"
    if p.exists():
        g = gpd.read_parquet(p)
        g = (g.set_crs(4326) if g.crs is None else g.to_crs(4326)).rename(columns={"nombre": "comuna"})
        return g[["cut", "comuna", "region", "geometry"]], "INE Censo 2024"
    g = gpd.read_file(ROOT / "data/ambiente/raw/dpa/fcortes_comunas.geojson").to_crs(4326)
    g = g[g["cod_comuna"].astype(int) > 0].copy()
    g["cut"] = g["cod_comuna"].astype(int).astype(str).str.zfill(5)
    g = g.rename(columns={"Comuna": "comuna", "Region": "region"})
    return g[["cut", "comuna", "region", "geometry"]], "fcortes_comunas.geojson (BCN/SUBDERE)"


def main():
    stack = []
    for y in YEARS:
        with rasterio.open(RAW / f"Harmonized_DN_NTL_{y}_simVIIRS.tif") as r:
            win = from_bounds(*BBOX, transform=r.transform).round_offsets().round_lengths()
            a = r.read(1, window=win)
            tr = r.window_transform(win)
            crs = r.crs
        stack.append(np.clip(a, 0, 63).astype(np.uint8))
    stack = np.stack(stack)
    H, W = stack.shape[1:]
    prof = dict(driver="COG", dtype="uint8", count=len(YEARS), width=W, height=H, crs="EPSG:4326", transform=tr,
                compress="deflate", nodata=None)
    with rasterio.open(OUT / "ntl_chile_2014_2024.tif", "w", **prof) as dst:
        dst.write(stack)
        for i, y in enumerate(YEARS, 1):
            dst.set_band_description(i, str(y))

    com, src = comunas()
    com = com.reset_index(drop=True)
    ids = rasterize(((geom, i + 1) for i, geom in enumerate(com.geometry)), out_shape=(H, W), transform=tr,
                    fill=0, dtype="int32", all_touched=False)
    # área de cada fila de píxeles (km²)
    lat = tr.f + tr.e * (np.arange(H) + 0.5)
    px_km2 = (abs(tr.a) * 111.32) * (abs(tr.e) * 111.32) * np.cos(np.radians(lat))
    area = np.broadcast_to(px_km2[:, None], (H, W))
    n = len(com) + 1
    flat_ids = ids.ravel()
    npx = np.bincount(flat_ids, minlength=n)
    akm = np.bincount(flat_ids, weights=area.ravel(), minlength=n)
    rows = []
    for k, y in enumerate(YEARS):
        b = stack[k].astype(np.float64).ravel()
        lit = b >= UMBRAL
        sol = np.bincount(flat_ids, weights=b * lit, minlength=n)          # suma de luces (SOL) sobre umbral
        lit_km2 = np.bincount(flat_ids, weights=area.ravel() * lit, minlength=n)
        sat = np.bincount(flat_ids, weights=(b >= 62).astype(float), minlength=n)
        for i in range(len(com)):
            j = i + 1
            rows.append((com.cut[i], y, sol[j], sol[j] / npx[j] if npx[j] else np.nan,
                         lit_km2[j], lit_km2[j] / akm[j] * 100 if akm[j] else np.nan, sat[j], npx[j]))
    serie = pd.DataFrame(rows, columns=["cut", "anio", "sol_dn", "dn_medio", "area_iluminada_km2",
                                        "pct_area_iluminada", "px_saturados", "n_px"])
    serie.to_parquet(OUT / "ntl_comunas_serie.parquet", index=False)

    wide = serie.pivot(index="cut", columns="anio", values="sol_dn")
    wide.columns = [f"sol_{c}" for c in wide.columns]
    lit = serie.pivot(index="cut", columns="anio", values="area_iluminada_km2")
    ind = pd.DataFrame(index=wide.index)
    ind["sol_2014"] = wide.sol_2014
    ind["sol_2024"] = wide.sol_2024
    # crecimiento usando promedio de 2 años en cada extremo (suaviza ruido interanual)
    a0 = (wide.sol_2014 + wide.sol_2015) / 2
    a1 = (wide.sol_2023 + wide.sol_2024) / 2
    ind["crec_pct_2014_2024"] = np.where(a0 > 0, (a1 / a0 - 1) * 100, np.nan)
    ind["tcac_pct"] = np.where(a0 > 0, ((a1 / a0) ** (1 / 9) - 1) * 100, np.nan)
    # Crecimiento RELATIVO al país: robusto a cambios de procesamiento del producto entre años
    # (la serie nacional salta en 2017 y 2022-2024 por cambio VNL v1->v2 y umbral de fondo; ver CATALOGO).
    ind["cuota_pais_pct_2024"] = a1 / a1.sum() * 100
    ind["crec_relativo_pais_pct"] = np.where(a0 > 0, ((a1 / a1.sum()) / (a0 / a0.sum()) - 1) * 100, np.nan)
    ind["area_iluminada_km2_2014"] = lit[2014]
    ind["area_iluminada_km2_2024"] = lit[2024]
    ind["delta_area_iluminada_km2"] = lit[2024] - lit[2014]
    # pendiente lineal (DN/año) por OLS
    X = np.array(YEARS, float); Xc = X - X.mean()
    M = wide[[f"sol_{y}" for y in YEARS]].to_numpy()
    ind["pendiente_sol_anual"] = (M - M.mean(1, keepdims=True)) @ Xc / (Xc @ Xc)
    ind = ind.join(wide.drop(columns=["sol_2014", "sol_2024"]))
    g = com.merge(ind.reset_index(), on="cut", how="left")
    g["area_km2"] = akm[1:]
    pob = ROOT / "data/social/ref/comunas_cut.csv"
    if pob.exists():
        p = pd.read_csv(pob, dtype={"cut": str})[["cut", "poblacion_censo2024"]]
        g = g.merge(p, on="cut", how="left")
        g["sol_por_1000hab_2024"] = g.sol_2024 / g.poblacion_censo2024 * 1000
    g["fuente_limites"] = src
    g = gpd.GeoDataFrame(g, geometry="geometry", crs=4326)
    g.to_parquet(OUT / "ntl_comunas_2014_2024.parquet", index=False)
    web = g.drop(columns=[c for c in g.columns if c.startswith("sol_20") and c not in ("sol_2014", "sol_2024")] + ["fuente_limites"])
    web["geometry"] = web.geometry.simplify(0.003, preserve_topology=True)
    for c in web.select_dtypes("float").columns:
        web[c] = web[c].round(2)
    (OUT / "web").mkdir(exist_ok=True)
    web.to_file(OUT / "web/ntl_comunas.geojson", driver="GeoJSON")

    # PNG georreferenciados (continental): brillo 2024 y crecimiento píxel a píxel
    from PIL import Image
    win = from_bounds(*BBOX_WEB, transform=tr).round_offsets().round_lengths()
    r0, c0 = int(win.row_off), int(win.col_off)
    s24 = stack[-1, r0:r0 + int(win.height), c0:c0 + int(win.width)].astype(float)
    s14 = stack[0, r0:r0 + int(win.height), c0:c0 + int(win.width)].astype(float)
    wtr = rasterio.windows.transform(win, tr)
    bounds = [wtr.c, wtr.f + wtr.e * s24.shape[0], wtr.c + wtr.a * s24.shape[1], wtr.f]
    v = np.clip(s24 / 63, 0, 1) ** 0.6
    rgba = np.zeros(s24.shape + (4,), np.uint8)
    rgba[..., 0] = 255; rgba[..., 1] = (200 * v + 40).astype(np.uint8); rgba[..., 2] = (90 * v).astype(np.uint8)
    rgba[..., 3] = np.where(s24 >= UMBRAL, (255 * v).astype(np.uint8), 0)
    Image.fromarray(rgba).save(OUT / "web/ntl_2024.png", optimize=True)
    d = s24 - s14
    rgba = np.zeros(s24.shape + (4,), np.uint8)
    pos = d >= 4; neg = d <= -4
    mag = np.clip(np.abs(d) / 30, 0, 1)
    rgba[pos] = np.stack([np.full(pos.sum(), 230), (60 + 0 * mag[pos]), (40 + 0 * mag[pos]), (80 + 175 * mag[pos])], 1).astype(np.uint8)
    rgba[neg] = np.stack([np.full(neg.sum(), 40), np.full(neg.sum(), 120), np.full(neg.sum(), 230), (80 + 175 * mag[neg])], 1).astype(np.uint8)
    Image.fromarray(rgba).save(OUT / "web/ntl_crecimiento_2014_2024.png", optimize=True)
    meta = {"crs": "EPSG:4326", "bounds_lonlat_wsen": [round(b, 6) for b in bounds],
            "ntl_2024.png": "DN simVIIRS 2024 (0-63), alfa=0 bajo DN 7",
            "ntl_crecimiento_2014_2024.png": "rojo = aumento DN>=4, azul = disminución DN<=-4, opacidad ~ magnitud (sat. 30 DN)"}
    (OUT / "web/ntl_png_bounds.json").write_text(json.dumps(meta, indent=1, ensure_ascii=False))
    top = g.sort_values("pendiente_sol_anual", ascending=False)[["cut", "comuna", "sol_2014", "sol_2024", "crec_pct_2014_2024", "delta_area_iluminada_km2"]].head(15)
    print(top.to_string())
    print("Chile SOL 2014 -> 2024:", g.sol_2014.sum(), g.sol_2024.sum())


if __name__ == "__main__":
    main()
