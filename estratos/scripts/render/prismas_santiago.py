"""Santiago completo en 3D desde lejos (R4, doc 15 §B.5 opción A): un prisma por celda de 500 m con edificios.

Grilla: la MISMA de materia y sector2050 (EPSG:32719, paso 500 m, celda c<fila>_<col> con fila = floor(N/500) - gy0 y
col = floor(E/500) - gx0; gx0 y gy0 se leen de data/sim/sector2050/web/snapshot.json, no se recalculan).
Entrada: data/base/edificios_santiago.parquet (Overture, 1,29 M edificios con `height`).
Sale:    data/base/web/prismas_santiago.geojson (< 1 MB). Lo dibuja visor/src/render/prismas.ts bajo z13.

Por celda:  h90 = p90 de la altura ponderado por área de huella (lo que se ve desde lejos: el perfil alto de la celda);
            hm  = media de la altura ponderada por área; cob = fracción de la celda cubierta por huellas (0..1); n = edificios.
Se omiten las celdas con menos de 3 edificios o menos de 0,5 % de cobertura. Coordenadas con 4 decimales (~10 m).
El prisma se dibuja con un retranqueo de 30 m por lado (440 m de lado) para que se lea la grilla como "calles".
Uso:  uv run --with duckdb --with numpy python scripts/render/prismas_santiago.py
"""
from __future__ import annotations

import json
import math
import time
from pathlib import Path

import duckdb
import numpy as np

RAIZ = Path(__file__).resolve().parents[2]
SNAP = RAIZ / 'data' / 'sim' / 'sector2050' / 'web' / 'snapshot.json'
PARQ = RAIZ / 'data' / 'base' / 'edificios_santiago.parquet'
OUT = RAIZ / 'data' / 'base' / 'web' / 'prismas_santiago.geojson'
RETRANQUEO = 30.0
T0 = time.time()


def log(*a):
    print(f'[{time.time() - T0:6.1f}s]', *a, flush=True)


# ---------------------------------------------------------------- UTM 19S (Krüger), mismo código que generar.py de sector2050
_A, _F, _K0, _E0, _N0, _LON0 = 6378137.0, 1 / 298.257223563, 0.9996, 500000.0, 10000000.0, -69.0
_n = _F / (2 - _F)
_A_ = (_A / (1 + _n)) * (1 + _n ** 2 / 4 + _n ** 4 / 64)
_al = [_n / 2 - (2 * _n ** 2) / 3 + (5 * _n ** 3) / 16, (13 * _n ** 2) / 48 - (3 * _n ** 3) / 5, (61 * _n ** 3) / 240]
_be = [_n / 2 - (2 * _n ** 2) / 3 + (37 * _n ** 3) / 96, _n ** 2 / 48 + _n ** 3 / 15, (17 * _n ** 3) / 480]
_de = [2 * _n - (2 * _n ** 2) / 3 - 2 * _n ** 3, (7 * _n ** 2) / 3 - (8 * _n ** 3) / 5, (56 * _n ** 3) / 15]


def utm(lon, lat):
    lon = np.asarray(lon, dtype=float); lat = np.asarray(lat, dtype=float)
    phi = np.radians(lat); lam = np.radians(lon - _LON0); e = math.sqrt(_F * (2 - _F))
    t = np.sinh(np.arctanh(np.sin(phi)) - e * np.arctanh(e * np.sin(phi)))
    xi = np.arctan2(t, np.cos(lam)); eta = np.arctanh(np.sin(lam) / np.sqrt(1 + t * t))
    x = eta.copy(); y = xi.copy()
    for j in range(1, 4):
        x = x + _al[j - 1] * np.cos(2 * j * xi) * np.sinh(2 * j * eta)
        y = y + _al[j - 1] * np.sin(2 * j * xi) * np.cosh(2 * j * eta)
    return _E0 + _K0 * _A_ * x, _N0 + _K0 * _A_ * y


def utm_inv(E, N):
    """Inversa de Krüger (series de 3 términos): error < 1 mm en la zona."""
    xi = (np.asarray(N, dtype=float) - _N0) / (_K0 * _A_); eta = (np.asarray(E, dtype=float) - _E0) / (_K0 * _A_)
    xp = xi.copy(); ep = eta.copy()
    for j in range(1, 4):
        xp = xp - _be[j - 1] * np.sin(2 * j * xi) * np.cosh(2 * j * eta)
        ep = ep - _be[j - 1] * np.cos(2 * j * xi) * np.sinh(2 * j * eta)
    chi = np.arcsin(np.sin(xp) / np.cosh(ep))
    phi = chi.copy()
    for j in range(1, 4):
        phi = phi + _de[j - 1] * np.sin(2 * j * chi)
    lam = np.arctan2(np.sinh(ep), np.cos(xp))
    return _LON0 + np.degrees(lam), np.degrees(phi)


def main():
    g = json.loads(SNAP.read_text())['grilla']
    paso, gx0, gy0 = float(g['paso_m']), int(g['gx0']), int(g['gy0'])
    assert paso == 500, paso
    log('grilla', g['filas'], 'x', g['columnas'], 'gx0', gx0, 'gy0', gy0)

    con = duckdb.connect()
    con.sql('INSTALL spatial; LOAD spatial;')
    # centroide y área de huella (grados² → m² con la escala local; solo se usa para ponderar y para la cobertura)
    t = con.sql(f"""
        SELECT ST_X(c) AS lon, ST_Y(c) AS lat, a AS a, h AS h FROM (
          SELECT ST_Centroid(geometry) AS c, ST_Area(geometry) AS a, greatest(coalesce(height, 3.0), 2.5) AS h
          FROM read_parquet('{PARQ}') WHERE geometry IS NOT NULL)
    """).fetchnumpy()
    lon, lat, a, h = t['lon'], t['lat'], t['a'].astype(float), t['h'].astype(float)
    kx = 111320.0 * np.cos(np.radians(lat)); a = a * kx * 110574.0
    log('edificios', len(lon))

    E, N = utm(lon, lat)
    col = np.floor(E / paso).astype(np.int64) - gx0; fil = np.floor(N / paso).astype(np.int64) - gy0
    clave = fil * 100000 + col
    orden = np.lexsort((h, clave))                      # por celda y, dentro, por altura
    clave, h, a = clave[orden], h[orden], a[orden]
    cortes = np.flatnonzero(np.diff(clave)) + 1
    ini = np.concatenate([[0], cortes]); fin = np.concatenate([cortes, [len(clave)]])

    feats = []
    for i0, i1 in zip(ini, fin):
        k = int(clave[i0]); f, c = (k + 50000) // 100000, (k + 50000) % 100000 - 50000
        hh, aa = h[i0:i1], a[i0:i1]
        n = i1 - i0
        if n < 3:
            continue
        w = np.cumsum(aa); tot = w[-1]
        h90 = float(hh[np.searchsorted(w, 0.9 * tot)]) if tot > 0 else float(np.percentile(hh, 90))
        hm = float((hh * aa).sum() / tot) if tot > 0 else float(hh.mean())
        cob = min(1.0, float(tot) / (paso * paso))
        if cob < 0.005:                                 # celdas rurales casi vacías: no se leen desde lejos y pesan
            continue
        e0, n0 = (c + gx0) * paso + RETRANQUEO, (f + gy0) * paso + RETRANQUEO
        e1, n1 = e0 + paso - 2 * RETRANQUEO, n0 + paso - 2 * RETRANQUEO
        xs, ys = utm_inv([e0, e1, e1, e0, e0], [n0, n0, n1, n1, n0])
        anillo = [[round(float(x), 4), round(float(y), 4)] for x, y in zip(xs, ys)]
        feats.append({'type': 'Feature', 'properties': {'c': f'c{f}_{c}', 'h90': round(h90, 1), 'hm': round(hm, 1), 'cob': round(cob, 3), 'n': int(n)},
                      'geometry': {'type': 'Polygon', 'coordinates': [anillo]}})
    fc = {'type': 'FeatureCollection', 'generador': 'scripts/render/prismas_santiago.py', 'grilla': {'paso_m': paso, 'gx0': gx0, 'gy0': gy0},
          'features': feats}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(fc, separators=(',', ':')))
    h90s = np.array([q['properties']['h90'] for q in feats])
    log('celdas', len(feats), 'KB', OUT.stat().st_size // 1024, 'h90 p50/p90/max', np.percentile(h90s, 50), np.percentile(h90s, 90), h90s.max())


if __name__ == '__main__':
    main()
