"""Red peatonal en teselas para la isócrona a pie del módulo barrio.

Uso: timeout 600 uv run --with duckdb,pyarrow,numpy python -I scripts/sim/barrio/02_red_peatonal.py

Entrada: data/base/vialidad_santiago.parquet (Overture transportation segments, CRS84).
Salida:  data/sim/barrio/web/red/<ix>_<iy>.json + meta.json

Filtro: subtype='road' sin class motorway / motorway_link (autopistas urbanas sin vereda).
Se deja trunk (40 tramos en Santiago, la mayoría con vereda) y se excluye todo subtype='rail'.
Grafo: cada vértice (incluidos los interiores) se redondea a 1e-5° (~1 m); vértices iguales
son el mismo nodo, así se cosen segmentos en conectores y cruces. Arcos = pares consecutivos
de vértices, longitud en metros (equirectangular local, error < 0,1 % a esta escala).
No se considera `level` (puentes/pasos bajo nivel): si dos vías a distinto nivel comparten un
vértice exacto quedan conectadas; es raro en Overture porque los conectores solo van en cruces reales.

Formato de tesela (ix = floor(lon*100), iy = floor(lat*100)):
  { "o": [ox, oy],              # origen en enteros 1e-5°: ox = ix*1000, oy = iy*1000
    "n": [dx0, dy0, dx1, ...],  # coordenadas de nodo relativas al origen (enteros 1e-5°)
    "e": [a, b, len_dm, ...] }  # índices locales y largo en decímetros (entero)
Nodo global = (ox+dx, oy+dy). Un arco cuyos extremos caen en teselas distintas se escribe en
ambas (con el nodo externo incluido, dx/dy fuera de 0..999). El cliente lo cuenta una sola vez:
lo toma de la tesela del extremo con menor clave global.
"""
import json
import math
import os
import time
from pathlib import Path

import duckdb
import numpy as np

RAIZ = Path(__file__).resolve().parents[3]
ENTRADA = RAIZ / "data/base/vialidad_santiago.parquet"
SALIDA = RAIZ / "data/sim/barrio/web/red"
ESCALA = 100_000  # 1e-5 grados
TESELA = 1000  # en unidades de 1e-5 grados = 0,01 grados
EXCLUIR = ("motorway", "motorway_link")


def main() -> None:
    t0 = time.time()
    con = duckdb.connect()
    con.execute("INSTALL spatial; LOAD spatial;")
    excl = ",".join(f"'{c}'" for c in EXCLUIR)
    q = f"""
    WITH s AS (
      SELECT row_number() OVER () AS rid, geometry AS g
      FROM '{ENTRADA}'
      WHERE subtype = 'road' AND coalesce(class, '') NOT IN ({excl})
        AND ST_GeometryType(geometry) = 'LINESTRING'
    ), p AS (
      SELECT rid, unnest(generate_series(1, ST_NPoints(g))) AS i, g FROM s
    )
    SELECT rid, i, ST_X(ST_PointN(g, i::INTEGER)) AS x, ST_Y(ST_PointN(g, i::INTEGER)) AS y
    FROM p ORDER BY rid, i
    """
    t = con.sql(q).to_arrow_table()
    rid = t.column("rid").to_numpy()
    x = t.column("x").to_numpy()
    y = t.column("y").to_numpy()
    nseg = int(len(np.unique(rid)))
    print(f"vértices {len(x):,} de {nseg:,} segmentos ({time.time()-t0:.1f}s)")

    gx = np.round(x * ESCALA).astype(np.int64)
    gy = np.round(y * ESCALA).astype(np.int64)
    clave = (gx + 18_000_000) * 36_000_000 + (gy + 9_000_000)
    uniq, nodo = np.unique(clave, return_inverse=True)
    ux = (uniq // 36_000_000) - 18_000_000
    uy = (uniq % 36_000_000) - 9_000_000

    mismo = rid[1:] == rid[:-1]
    a = nodo[:-1][mismo]
    b = nodo[1:][mismo]
    xa, ya, xb, yb = x[:-1][mismo], y[:-1][mismo], x[1:][mismo], y[1:][mismo]
    lat0 = math.radians(-33.45)
    dx = (xb - xa) * math.cos(lat0) * 111_320.0
    dy = (yb - ya) * 110_574.0
    largo = np.hypot(dx, dy)
    ok = a != b
    a, b, largo = a[ok], b[ok], largo[ok]
    # arcos duplicados (mismo par) -> el más corto
    lo, hi = np.minimum(a, b), np.maximum(a, b)
    orden = np.lexsort((largo, hi, lo))
    lo, hi, largo = lo[orden], hi[orden], largo[orden]
    primero = np.ones(len(lo), bool)
    primero[1:] = (lo[1:] != lo[:-1]) | (hi[1:] != hi[:-1])
    a, b, largo = lo[primero], hi[primero], largo[primero]
    ldm = np.maximum(1, np.round(largo * 10)).astype(np.int64)
    print(f"nodos {len(uniq):,}  arcos {len(a):,}  red {largo.sum()/1000:,.0f} km")

    tx = np.floor_divide(ux, TESELA)
    ty = np.floor_divide(uy, TESELA)
    # cada arco va a la tesela de a y a la de b (si difiere)
    ta = tx[a] * 100_000 + ty[a]
    tb = tx[b] * 100_000 + ty[b]
    ei = np.concatenate([np.arange(len(a)), np.nonzero(ta != tb)[0]])
    et = np.concatenate([ta, tb[ta != tb]])
    orden = np.argsort(et, kind="stable")
    ei, et = ei[orden], et[orden]
    cortes = np.nonzero(np.diff(et))[0] + 1
    SALIDA.mkdir(parents=True, exist_ok=True)
    for f in SALIDA.glob("*.json"):
        f.unlink()  # solo archivos generados por este script
    total = 0
    n_teselas = 0
    mayor = 0
    for grupo in np.split(np.arange(len(ei)), cortes):
        if len(grupo) == 0:
            continue
        tkey = int(et[grupo[0]])
        ix = int(round(tkey / 100_000))
        iy = tkey - ix * 100_000
        es = ei[grupo]
        na, nb = a[es], b[es]
        ns, loc = np.unique(np.concatenate([na, nb]), return_inverse=True)
        la, lb = loc[: len(es)], loc[len(es):]
        ox, oy = ix * TESELA, iy * TESELA
        n = np.empty(2 * len(ns), np.int64)
        n[0::2] = ux[ns] - ox
        n[1::2] = uy[ns] - oy
        e = np.empty(3 * len(es), np.int64)
        e[0::3], e[1::3], e[2::3] = la, lb, ldm[es]
        txt = json.dumps({"o": [ox, oy], "n": n.tolist(), "e": e.tolist()}, separators=(",", ":"))
        (SALIDA / f"{ix}_{iy}.json").write_text(txt)
        total += len(txt)
        mayor = max(mayor, len(txt))
        n_teselas += 1

    bbox = [float(ux.min()) / ESCALA, float(uy.min()) / ESCALA, float(ux.max()) / ESCALA, float(uy.max()) / ESCALA]
    meta = {
        "tesela_grados": 0.01,
        "escala": ESCALA,
        "nombre": "<ix>_<iy>.json con ix=floor(lon*100), iy=floor(lat*100)",
        "bbox": bbox,
        "teselas": n_teselas,
        "nodos": int(len(uniq)),
        "arcos": int(len(a)),
        "km_red": round(float(largo.sum()) / 1000, 1),
        "formato": {
            "o": "origen de la tesela en enteros 1e-5 grados [ix*1000, iy*1000]",
            "n": "pares dx,dy relativos a o (enteros 1e-5 grados); nodo global = o + (dx,dy)",
            "e": "tríos a,b,largo_dm con índices locales a n; largo en decímetros",
            "costura": "arcos entre teselas aparecen en ambas; contar una vez (tesela del extremo de menor clave global)",
        },
        "metodo": (
            "Overture transportation segments, subtype road sin class motorway/motorway_link (trunk incluido), "
            "sin rail. Todos los vértices redondeados a 1e-5 grados son nodos; arcos entre vértices consecutivos; "
            "largo equirectangular a lat -33,45. Sin niveles (puentes) ni sentido: red peatonal bidireccional."
        ),
        "fuente": "data/base/vialidad_santiago.parquet",
    }
    (SALIDA / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1))
    print(f"teselas {n_teselas}  total {total/1e6:.1f} MB  mayor {mayor/1e3:.0f} kB  ({time.time()-t0:.1f}s)")


if __name__ == "__main__":
    main()
