"""Alturas de Google Open Buildings 2.5D Temporal por huella de edificio.

Uso:
    uv run --with duckdb --with rasterio --with numpy --with shapely \
        python scripts/sim/sector2050/google25d.py [--raster-dir DIR] [--tile 4096]

Fuente y licencia (verificado 2026-12-06 en el catálogo de Earth Engine,
https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_Research_open-buildings-temporal_v1):
    Google Open Buildings 2.5D Temporal, ee.ImageCollection("GOOGLE/Research/open-buildings-temporal/v1"),
    Google Research - Open Buildings. Banda de altura: `building_height` (m sobre el terreno, rango 0-100,
    píxel 0,5 m; derivada de Sentinel-2, cobertura anual 2016-2023). Se publica con licencia doble
    CC BY 4.0 u ODbL 1.0 a elección del usuario; aquí se usa CC BY 4.0. Cita:
    "Google Open Buildings 2.5D Temporal (Google Research), CC BY 4.0; contiene datos Copernicus Sentinel-2".

Entrada:
    data/base/raw/google_25d/*.tif   rasters exportados de EE (año 2023). Si tienen varias bandas se usa la
                                     que tenga descripción `building_height`; si no, la banda 1.
    data/base/edificios_santiago.parquet  (id, geometry CRS84, height, height_src)

Salida:
    data/sim/sector2050/alturas_google25d.parquet  bld_id, h_google2023 (mediana, m), h_google2023_p90, n_px
    scripts/sim/sector2050/google25d_validacion.json  error contra alturas reales (overture, pisos)

Cálculo: por cada huella, píxeles cuyo centro cae dentro (rasterio.features.rasterize, all_touched=False);
válidos = finitos, distintos de nodata y > 0 (0 = el modelo no ve edificio). Si ningún centro cae dentro
(huellas pequeñas), se usa el píxel del point-on-surface. Sin píxel válido: h = NaN, n_px = 0.
El raster se recorre en bloques de --tile píxeles; cada edificio se asigna al bloque que contiene su
centroide y se lee solo la ventana que cubre esos edificios. Con varios rasters gana el de más píxeles.

Regla de prioridad para el modelo de alturas:
    h_google2023 reemplaza a ghsl, ghsl_censo, defecto y censo_deptos,
    pero NO a overture ni pisos (alturas medidas o declaradas, que siguen ganando).
"""
from __future__ import annotations

import argparse
import glob
import json
import math
import os
import sys
from pathlib import Path

import duckdb
import numpy as np
import rasterio
from rasterio import features, windows
from rasterio.transform import rowcol
from rasterio.warp import transform_bounds
from shapely import wkb

RAIZ = Path(__file__).resolve().parents[3]
BBOX = (-70.855, -33.654, -70.445, -33.296)  # oeste, sur, este, norte (CRS84)
FUENTES_REALES = ("overture", "pisos")


def args():
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--raster-dir", default=str(RAIZ / "data/base/raw/google_25d"))
    p.add_argument("--edificios", default=str(RAIZ / "data/base/edificios_santiago.parquet"))
    p.add_argument("--salida", default=str(RAIZ / "data/sim/sector2050/alturas_google25d.parquet"))
    p.add_argument("--validacion", default=str(RAIZ / "scripts/sim/sector2050/google25d_validacion.json"))
    p.add_argument("--tile", type=int, default=4096, help="lado del bloque en píxeles")
    return p.parse_args()


def banda_altura(src) -> int:
    for i, d in enumerate(src.descriptions, start=1):
        if d and d.strip().lower() == "building_height":
            return i
    if src.count > 1:
        print(f"  aviso: {src.name} tiene {src.count} bandas sin 'building_height'; uso la banda 1")
    return 1


def cargar_edificios(con, ruta, crs_epsg, limites):
    """Devuelve ids, WKB (en CRS del raster), centroides y bounds de los edificios del bbox que tocan el raster."""
    o, s, e, n = BBOX
    o, s, e, n = max(o, limites[0]), max(s, limites[1]), min(e, limites[2]), min(n, limites[3])
    geom = "geometry::GEOMETRY"
    if crs_epsg and crs_epsg != 4326:
        geom = f"ST_Transform(geometry::GEOMETRY, 'EPSG:4326', 'EPSG:{crs_epsg}', always_xy := true)"
    q = f"""
        with b as (
            select id, {geom} as g from read_parquet('{ruta}')
            where ST_XMax(geometry::GEOMETRY) >= {o} and ST_XMin(geometry::GEOMETRY) <= {e}
              and ST_YMax(geometry::GEOMETRY) >= {s} and ST_YMin(geometry::GEOMETRY) <= {n}
        )
        select id, ST_AsWKB(g) as w, ST_X(ST_Centroid(g)) cx, ST_Y(ST_Centroid(g)) cy,
               ST_XMin(g) x0, ST_YMin(g) y0, ST_XMax(g) x1, ST_YMax(g) y1
        from b
    """
    r = con.sql(q).fetchnumpy()
    return r


def estadisticas(labels, vals, n):
    """Mediana, p90 y conteo por etiqueta (1..n) en arrays planos ya filtrados a válidos."""
    med = np.full(n, np.nan)
    p90 = np.full(n, np.nan)
    cnt = np.zeros(n, dtype=np.int64)
    if labels.size == 0:
        return med, p90, cnt
    orden = np.lexsort((vals, labels))
    labels, vals = labels[orden], vals[orden]
    cortes = np.flatnonzero(np.diff(labels)) + 1
    inicios = np.r_[0, cortes]
    fines = np.r_[cortes, labels.size]
    for a, b in zip(inicios, fines):
        k = labels[a] - 1
        v = vals[a:b]  # ya ordenado
        med[k] = np.median(v)
        p90[k] = np.quantile(v, 0.9)
        cnt[k] = b - a
    return med, p90, cnt


def procesar_raster(path, con, edif_path, tile):
    with rasterio.open(path) as src:
        epsg = src.crs.to_epsg() if src.crs else None
        if src.crs and epsg is None:
            raise SystemExit(f"{path}: CRS sin código EPSG ({src.crs}); reproyecta el raster antes")
        b = banda_altura(src)
        nodata = src.nodatavals[b - 1]
        print(f"- {os.path.basename(path)}: {src.width}x{src.height} px, EPSG:{epsg}, banda {b}, nodata={nodata}")
        lim = transform_bounds(src.crs, "EPSG:4326", *src.bounds) if src.crs else tuple(src.bounds)
        e = cargar_edificios(con, edif_path, epsg, lim)
        ids = e["id"]
        geoms = e["w"]
        cx, cy = e["cx"], e["cy"]
        x0, y0, x1, y1 = e["x0"], e["y0"], e["x1"], e["y1"]
        # bloque de cada edificio según su centroide
        fil, col = rowcol(src.transform, cx, cy)
        fil, col = np.asarray(fil), np.asarray(col)
        dentro = (fil >= 0) & (fil < src.height) & (col >= 0) & (col < src.width)
        idx_dentro = np.flatnonzero(dentro)
        print(f"  {len(ids)} edificios en bbox, {idx_dentro.size} con centroide dentro del raster")
        med = np.full(len(ids), np.nan)
        p90 = np.full(len(ids), np.nan)
        cnt = np.zeros(len(ids), dtype=np.int64)
        clave = (fil[idx_dentro] // tile) * (src.width // tile + 1) + (col[idx_dentro] // tile)
        orden = np.argsort(clave, kind="stable")
        clave_o = clave[orden]
        cortes = np.flatnonzero(np.diff(clave_o)) + 1
        full = windows.Window(0, 0, src.width, src.height)
        for grupo in np.split(idx_dentro[orden], cortes):
            if grupo.size == 0:
                continue
            w = windows.from_bounds(x0[grupo].min(), y0[grupo].min(), x1[grupo].max(), y1[grupo].max(), src.transform)
            w = w.round_offsets(op="floor").round_lengths(op="ceil")
            w = windows.Window(w.col_off - 1, w.row_off - 1, w.width + 2, w.height + 2).intersection(full)
            arr = src.read(b, window=w, masked=False).astype(np.float64)
            wt = windows.transform(w, src.transform)
            shapes_ = [(wkb.loads(bytes(geoms[i])), k + 1) for k, i in enumerate(grupo)]
            lab = features.rasterize(shapes_, out_shape=arr.shape, transform=wt, fill=0, dtype="int32",
                                     all_touched=False)
            valido = np.isfinite(arr) & (arr > 0)
            if nodata is not None and not (isinstance(nodata, float) and math.isnan(nodata)):
                valido &= arr != nodata
            m = (lab > 0) & valido
            gm, gp, gc = estadisticas(lab[m], arr[m], grupo.size)
            # huellas sin ningún centro de píxel dentro: píxel del point-on-surface
            sin_px = np.flatnonzero(np.bincount(lab.ravel(), minlength=grupo.size + 1)[1:] == 0)
            for k in sin_px:
                p = wkb.loads(bytes(geoms[grupo[k]])).point_on_surface()
                r, c = rowcol(wt, p.x, p.y)
                if 0 <= r < arr.shape[0] and 0 <= c < arr.shape[1] and valido[r, c]:
                    gm[k] = gp[k] = arr[r, c]
                    gc[k] = 1
            med[grupo], p90[grupo], cnt[grupo] = gm, gp, gc
        return ids, med, p90, cnt


def validar(con, edif_path, salida, ruta_json, rasters):
    o, s, e, n = BBOX
    fr = ",".join(f"'{f}'" for f in FUENTES_REALES)
    base = f"""
        with v as (
            select e.height h, g.h_google2023 hg, e.height_src src
            from read_parquet('{edif_path}') e join read_parquet('{salida}') g on g.bld_id = e.id
            where e.height_src in ({fr}) and g.n_px > 0 and e.height > 0
        )
    """
    def met(filtro):
        r = con.execute(base + f"""
            select count(*), median(abs(hg - h)), median(hg - h), avg(hg - h), median(abs(hg - h) / h)
            from v where {filtro}""").fetchone()
        return {"n": r[0], "error_abs_mediano_m": r[1], "sesgo_mediano_m": r[2], "sesgo_medio_m": r[3],
                "error_rel_mediano": r[4]}
    res = {
        "fuente": "Google Open Buildings 2.5D Temporal (GOOGLE/Research/open-buildings-temporal/v1), banda building_height, CC BY 4.0",
        "rasters": [os.path.basename(r) for r in rasters],
        "referencia": list(FUENTES_REALES),
        "sesgo": "h_google2023 - height (positivo = Google sobreestima)",
        "todos": met("true"),
        "torres_30m_o_mas": met("h >= 30"),
        "por_fuente": {f: met(f"src = '{f}'") for f in FUENTES_REALES},
        "cobertura": dict(zip(("n_edificios", "con_altura_google"),
                              con.execute(f"select count(*), count(*) filter (n_px > 0) from read_parquet('{salida}')").fetchone())),
    }
    Path(ruta_json).write_text(json.dumps(res, ensure_ascii=False, indent=2))
    return res


def main():
    a = args()
    rasters = sorted(glob.glob(os.path.join(a.raster_dir, "*.tif")))
    if not rasters:
        print("sin raster google_25d: se mantiene height_src")
        return 0
    con = duckdb.connect()
    con.sql("install spatial; load spatial")
    partes = []
    for r in rasters:
        partes.append(procesar_raster(r, con, a.edificios, a.tile))
    ids = np.concatenate([p[0] for p in partes])
    med = np.concatenate([p[1] for p in partes])
    p90 = np.concatenate([p[2] for p in partes])
    cnt = np.concatenate([p[3] for p in partes])
    d = {"bld_id": ids.astype(object), "h": med, "p": p90, "c": cnt}  # noqa: F841 (lo lee duckdb)
    Path(a.salida).parent.mkdir(parents=True, exist_ok=True)
    con.sql(f"""
        copy (
            select bld_id, arg_max(h, c) as h_google2023, arg_max(p, c) as h_google2023_p90, max(c) as n_px
            from (select bld_id, case when c > 0 then h end h, case when c > 0 then p end p, c from d)
            group by bld_id order by bld_id
        ) to '{a.salida}' (format parquet, compression zstd)
    """)
    print(f"escrito {a.salida}")
    res = validar(con, a.edificios, a.salida, a.validacion, rasters)
    print(json.dumps({k: res[k] for k in ("todos", "torres_30m_o_mas", "cobertura")}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
