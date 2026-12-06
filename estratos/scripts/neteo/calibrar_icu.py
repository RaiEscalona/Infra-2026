"""Calibra el modelo reducido de isla de calor superficial (ICU) de NETEO con datos propios de Santiago.

LST_verano(px) = b0 + b_ndvi·NDVI + b_lp·λp + b_vial·f_vial + b_alt·h·λp + b_hw·HW + b_elev·z + b_x·x + b_y·y + ε

- LST: mediana verano 2025-26 Landsat 8/9 C2 L2 ST_B10, 30 m (data/ambiente/sat_lst_landsat_verano2026.tif)
- NDVI: Sentinel-2 L2A nov-2026, 10 m promediado a 30 m (data/ambiente/sat_ndvi_s2_2026-11.tif)
- λp: fracción de planta construida (huellas Overture/OSM de data/base/edificios_santiago.parquet), rasterizada a 10 m
- f_vial: fracción de calzada (vialidad_santiago con ancho por clase, supuesto), rasterizada a 10 m
- h·λp: densidad volumétrica (m³ construidos por m² de suelo)
- SVF proxy = cos(atan(2·H/W)) de cañón infinito, con H/W de un arreglo regular de bloques de 10 m (H/W = h·√λp/(10(1-√λp)))
- z: elevación Copernicus GLO-30 (data/sim/fuego-aire/raw/dem_stgo.tif), controla el gradiente Andes-valle
- x, y: coordenadas UTM (km) para tendencia regional residual

Validación: validación cruzada espacial por bloques de 3 km (k=5) para un RMSE honesto, y bootstrap por bloques (200)
para intervalos de los coeficientes. Se ajusta en 30 m y en 90 m (3×3) para ver la sensibilidad a la escala.

Uso: uv run --with rasterio,duckdb,shapely,pyproj,numpy,scikit-learn python scripts/neteo/calibrar_icu.py
Salida: data/neteo/icu_calibracion.json
"""
import json
import os
import time
from pathlib import Path

import duckdb
import numpy as np
import rasterio
from rasterio.features import rasterize
from rasterio.warp import reproject, Resampling
import shapely
from pyproj import Transformer

RAIZ = Path(__file__).resolve().parents[2]
CACHE = Path(os.path.expanduser("~/.cache/claude-tmp/neteo-metricas"))
CACHE.mkdir(parents=True, exist_ok=True)
SAL = RAIZ / "data/neteo/icu_calibracion.json"

# Ancho de calzada por clase (m). Supuesto: OGUC art. 2.3.2 da anchos entre líneas oficiales, no de calzada;
# estos son anchos típicos de calzada pavimentada. Confianza: estimado.
ANCHO_VIA = {"motorway": 24, "trunk": 20, "primary": 16, "secondary": 13, "tertiary": 10, "residential": 7,
             "unclassified": 7, "living_street": 6, "service": 4, "pedestrian": 0, "footway": 0, "track": 0,
             "cycleway": 0, "steps": 0, "path": 0}

t0 = time.time()
lst_src = rasterio.open(RAIZ / "data/ambiente/sat_lst_landsat_verano2026.tif")
lst = lst_src.read(1)
H30, W30 = lst.shape
T30 = lst_src.transform
crs = lst_src.crs
# grilla de 10 m alineada con la de 30 m
from affine import Affine
T10 = Affine(10, 0, T30.c, 0, -10, T30.f)
H10, W10 = H30 * 3, W30 * 3

# NDVI 10 m -> misma grilla (mismo origen; recorte/relleno)
nd_src = rasterio.open(RAIZ / "data/ambiente/sat_ndvi_s2_2026-11.tif")
ndvi10 = np.full((H10, W10), np.nan, dtype="float32")
reproject(nd_src.read(1), ndvi10, src_transform=nd_src.transform, src_crs=nd_src.crs,
          dst_transform=T10, dst_crs=crs, resampling=Resampling.nearest)


def a30(a, f=np.nanmean):
    return f(a.reshape(H30, 3, W30, 3), axis=(1, 3))


ndvi = a30(ndvi10)
fveg = a30((ndvi10 > 0.3).astype("float32"))
fagua = a30((ndvi10 < 0.0).astype("float32"))
print(f"NDVI listo {time.time()-t0:.0f}s")

tr = Transformer.from_crs("EPSG:4326", crs, always_xy=True)
xmin, ymin, xmax, ymax = lst_src.bounds
lon0, lat0 = Transformer.from_crs(crs, "EPSG:4326", always_xy=True).transform(xmin, ymin)
lon1, lat1 = Transformer.from_crs(crs, "EPSG:4326", always_xy=True).transform(xmax, ymax)

con = duckdb.connect()
con.sql("INSTALL spatial; LOAD spatial;")
edif = con.sql(f"""
  SELECT ST_AsWKB(geometry) AS g, coalesce(height, 6.0) AS h
  FROM '{RAIZ}/data/base/edificios_santiago.parquet'
  WHERE ST_XMax(geometry) > {lon0-0.01} AND ST_XMin(geometry) < {lon1+0.01}
    AND ST_YMax(geometry) > {lat0-0.01} AND ST_YMin(geometry) < {lat1+0.01}
""").fetchnumpy()
geoms = shapely.from_wkb([bytes(b) for b in edif["g"]])
geoms = shapely.transform(geoms, lambda xy: np.column_stack(tr.transform(xy[:, 0], xy[:, 1])))
hs = np.asarray(edif["h"], dtype="float32")
print(f"{len(geoms)} edificios proyectados {time.time()-t0:.0f}s")
lp10 = rasterize(((g, 1) for g in geoms), out_shape=(H10, W10), transform=T10, fill=0, dtype="uint8")
h10 = rasterize(((g, float(h)) for g, h in zip(geoms, hs)), out_shape=(H10, W10), transform=T10, fill=0,
                dtype="float32")
lp = a30(lp10.astype("float32"))
vol = a30(h10)  # m³/m² = media de alturas sobre la celda (0 fuera de edificios)
del geoms, edif
print(f"edificios rasterizados {time.time()-t0:.0f}s")

vias = con.sql(f"""
  SELECT ST_AsWKB(geometry) AS g, class FROM '{RAIZ}/data/base/vialidad_santiago.parquet'
  WHERE subtype='road' AND ST_XMax(geometry) > {lon0-0.01} AND ST_XMin(geometry) < {lon1+0.01}
    AND ST_YMax(geometry) > {lat0-0.01} AND ST_YMin(geometry) < {lat1+0.01}
""").fetchnumpy()
vg = shapely.from_wkb([bytes(b) for b in vias["g"]])
vg = shapely.transform(vg, lambda xy: np.column_stack(tr.transform(xy[:, 0], xy[:, 1])))
anchos = np.array([ANCHO_VIA.get(c, 6) for c in vias["class"]], dtype="float64")
m = anchos > 0
vb = shapely.buffer(vg[m], anchos[m] / 2, cap_style="flat")
via10 = rasterize(((g, 1) for g in vb), out_shape=(H10, W10), transform=T10, fill=0, dtype="uint8")
via10[lp10 == 1] = 0
fvia = a30(via10.astype("float32"))
print(f"vías rasterizadas {time.time()-t0:.0f}s")

dem_src = rasterio.open(RAIZ / "data/sim/fuego-aire/raw/dem_stgo.tif")
z = np.full((H30, W30), np.nan, dtype="float32")
reproject(dem_src.read(1).astype("float32"), z, src_transform=dem_src.transform, src_crs=dem_src.crs,
          dst_transform=T30, dst_crs=crs, resampling=Resampling.bilinear)

cols, rows = np.meshgrid(np.arange(W30), np.arange(H30))
X = (T30.c + (cols + 0.5) * 30) / 1000.0
Y = (T30.f - (rows + 0.5) * 30) / 1000.0

# altura media de los edificios de la celda y H/W proxy de cañón
hmed = np.where(lp > 0.02, vol / np.maximum(lp, 1e-6), 0.0)
# arreglo regular de bloques de lado b=10 m: λp=b²/(b+W)² -> W=b(1-√λp)/√λp -> H/W = h·√λp/(b(1-√λp))
sq = np.sqrt(np.clip(lp, 0, 0.95))
hw = np.where(lp > 0.02, hmed * sq / (10.0 * np.maximum(1 - sq, 0.05)), 0.0)
hw = np.clip(hw, 0, 3)
svf = np.cos(np.arctan(2 * hw))

np.savez_compressed(CACHE / "capas30.npz", lst=lst, ndvi=ndvi, fveg=fveg, fagua=fagua, lp=lp, vol=vol, fvia=fvia,
                    z=z, svf=svf)


def ajustar(cap, escala, solo_urbano=False):
    nombres = ["ndvi", "lambda_p", "f_vial", "vol_m3m2", "svf_proxy", "elev_100m", "x_km", "y_km"]
    A = np.column_stack([cap[k].ravel() for k in ["ndvi", "lp", "fvia", "vol", "svf", "z100", "X", "Y"]])
    yv = cap["lst"].ravel()
    ok = np.isfinite(yv) & np.all(np.isfinite(A), axis=1) & (cap["fagua"].ravel() < 0.5)
    # dominio urbano-periurbano: excluir montaña (z>1000 m) para no calibrar con cerros
    ok &= cap["z100"].ravel() < 10
    if solo_urbano:  # tejido urbano: al menos 25 % de la celda es edificio o calzada (excluye campo seco y cerros)
        ok &= (cap["lp"].ravel() + cap["fvia"].ravel()) >= 0.25
    A, yv = A[ok], yv[ok]
    xb, yb = cap["X"].ravel()[ok], cap["Y"].ravel()[ok]
    bloque = (np.floor(xb / 3).astype(int) * 1000 + np.floor(yb / 3).astype(int))
    Ad = np.column_stack([np.ones(len(yv)), A])
    beta, *_ = np.linalg.lstsq(Ad, yv, rcond=None)
    pred = Ad @ beta
    r2 = 1 - np.sum((yv - pred) ** 2) / np.sum((yv - yv.mean()) ** 2)
    rmse_in = float(np.sqrt(np.mean((yv - pred) ** 2)))
    # CV espacial por bloques
    ub = np.unique(bloque)
    rng = np.random.default_rng(42)
    fold = dict(zip(ub, rng.integers(0, 5, len(ub))))
    fb = np.array([fold[b] for b in bloque])
    res = np.empty_like(yv)
    for k in range(5):
        tr_, te = fb != k, fb == k
        bk, *_ = np.linalg.lstsq(Ad[tr_], yv[tr_], rcond=None)
        res[te] = yv[te] - Ad[te] @ bk
    rmse_cv = float(np.sqrt(np.mean(res ** 2)))
    r2_cv = float(1 - np.sum(res ** 2) / np.sum((yv - yv.mean()) ** 2))
    # bootstrap por bloques
    idx_por_b = {b: np.where(bloque == b)[0] for b in ub}
    boots = []
    for _ in range(200):
        sel = rng.choice(ub, len(ub), replace=True)
        ii = np.concatenate([idx_por_b[b] for b in sel])
        bb, *_ = np.linalg.lstsq(Ad[ii], yv[ii], rcond=None)
        boots.append(bb)
    boots = np.array(boots)
    lo, hi = np.percentile(boots, [2.5, 97.5], axis=0)
    # modelo sólo NDVI (para comparar con la literatura)
    b1, *_ = np.linalg.lstsq(np.column_stack([np.ones(len(yv)), A[:, 0]]), yv, rcond=None)
    r2_1 = 1 - np.sum((yv - np.column_stack([np.ones(len(yv)), A[:, 0]]) @ b1) ** 2) / np.sum((yv - yv.mean()) ** 2)
    return {
        "escala_m": escala, "dominio": "urbano (λp+f_vial≥0,25, z<1000 m, sin agua)" if solo_urbano else "todo el bbox (z<1000 m, sin agua)", "n_pixeles": int(len(yv)), "n_bloques_3km": int(len(ub)),
        "lst_media_c": float(yv.mean()), "lst_p5_p95_c": [float(np.percentile(yv, 5)), float(np.percentile(yv, 95))],
        "coeficientes": {n: {"valor": float(beta[i + 1]), "ic95": [float(lo[i + 1]), float(hi[i + 1])]}
                         for i, n in enumerate(nombres)} | {"intercepto": {"valor": float(beta[0])}},
        "r2": float(r2), "rmse_c": rmse_in, "r2_cv_bloques": r2_cv, "rmse_cv_bloques_c": rmse_cv,
        "solo_ndvi": {"pendiente_c_por_ndvi": float(b1[1]), "intercepto": float(b1[0]), "r2": float(r2_1)},
        "rangos_entrenamiento": {n: [float(np.percentile(A[:, i], 1)), float(np.percentile(A[:, i], 99))]
                                 for i, n in enumerate(nombres)},
    }


cap30 = dict(lst=lst, ndvi=ndvi, lp=lp, fvia=fvia, vol=vol, svf=svf, z100=z / 100.0, X=X, Y=Y, fagua=fagua)
r30 = ajustar(cap30, 30)
print(json.dumps({k: r30[k] for k in ["r2", "rmse_c", "r2_cv_bloques", "rmse_cv_bloques_c"]}))


def b90(a):
    h, w = (a.shape[0] // 3) * 3, (a.shape[1] // 3) * 3
    return np.nanmean(a[:h, :w].reshape(h // 3, 3, w // 3, 3), axis=(1, 3))


cap90 = {k: b90(v) for k, v in cap30.items()}
r90 = ajustar(cap90, 90)
print(json.dumps({k: r90[k] for k in ["r2", "rmse_c", "r2_cv_bloques", "rmse_cv_bloques_c"]}))
u30 = ajustar(cap30, 30, True)
u90 = ajustar(cap90, 90, True)
for r in (u30, u90):
    print(json.dumps({k: r[k] for k in ["r2", "rmse_c", "r2_cv_bloques", "rmse_cv_bloques_c", "solo_ndvi"]}))

salida = {
    "id": "icu_lst_santiago_v1",
    "descripcion": "Modelo reducido de LST de verano (°C, mediana dic-2025 a mar-2026, Landsat 8/9 30 m) en el Gran Santiago, "
                   "regresión lineal OLS con controles de elevación y tendencia regional. Se usa para estimar ΔLST de una "
                   "intervención como Σ b_k·Δvariable_k (efecto marginal, ceteris paribus).",
    "fecha": time.strftime("%Y-%m-%d"),
    "script": "scripts/neteo/calibrar_icu.py",
    "entradas": {
        "lst": "data/ambiente/sat_lst_landsat_verano2026.tif", "ndvi": "data/ambiente/sat_ndvi_s2_2026-11.tif",
        "edificios": "data/base/edificios_santiago.parquet (altura height; λp por rasterizado 10 m)",
        "vias": "data/base/vialidad_santiago.parquet (ancho de calzada por clase, supuesto)",
        "dem": "data/sim/fuego-aire/raw/dem_stgo.tif (Copernicus GLO-30)"},
    "limitaciones": [
        "LST es temperatura de superficie (piel), no del aire: el ΔT del aire suele ser 1/3 a 1/2 del ΔLST de día.",
        "Sin albedo en la regresión (no hay reflectancias en data/): el efecto de pavimentos/techos fríos se toma de literatura.",
        "Asociación transversal, no causal; los coeficientes de λp y NDVI absorben efectos de variables omitidas (materiales, riego).",
        "NDVI de noviembre (primavera) vs LST de verano: desfase estacional; en verano el pasto sin riego se seca.",
        "Fuera del rango de entrenamiento (rangos_entrenamiento) no extrapolar.",
        "Pasada de Landsat ~10:30-11:00 hora local: es ICU diurna de media mañana, no máxima de la tarde ni nocturna."],
    "modelo_recomendado": "urbano_90m",
    "urbano_30m": u30, "urbano_90m": u90, "todo_30m": r30, "todo_90m": r90,
}
SAL.write_text(json.dumps(salida, indent=2, ensure_ascii=False))
print(f"escrito {SAL} en {time.time()-t0:.0f}s")
