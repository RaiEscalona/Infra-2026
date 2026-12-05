"""Anomalia del Atlantico Sur (SAA): intensidad total del campo geomagnetico F (nT) con IGRF-14 (paquete ppigrf),
grilla 0.5 grados lon -90..-30, lat -60..0, a nivel del mar (0 km) y a 550 km (altura orbital tipica de Starlink/LEO).
Salidas: GeoTIFF (2 bandas), isolineas GeoJSON, valor por comuna (centroide) con CUT.
uv run --with ppigrf,numpy,pandas,geopandas,pyarrow,rasterio,matplotlib,shapely scripts/cielo/espacio_03_saa_igrf.py
"""
import datetime, json, pathlib
import numpy as np, pandas as pd, geopandas as gpd, ppigrf, rasterio
from rasterio.transform import from_origin
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
from shapely.geometry import LineString, Point

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "data/cielo/espacio"; WEB = ROOT / "data/cielo/web"
OUT.mkdir(parents=True, exist_ok=True); WEB.mkdir(parents=True, exist_ok=True)
FECHA = datetime.datetime(2026, 12, 5)
RE = 6371.2

def F(lon, lat, h_km):
    # ppigrf.igrf usa coordenadas geodesicas; h en km
    Be, Bn, Bu = ppigrf.igrf(lon, lat, h_km, FECHA)
    return np.sqrt(Be**2 + Bn**2 + Bu**2).reshape(np.shape(lon))

lons = np.arange(-90, -30 + 0.001, 0.5); lats = np.arange(0, -60 - 0.001, -0.5)  # norte->sur para raster
LON, LAT = np.meshgrid(lons, lats)
F0 = F(LON.ravel(), LAT.ravel(), 0.0).reshape(LON.shape)
F550 = F(LON.ravel(), LAT.ravel(), 550.0).reshape(LON.shape)

# GeoTIFF: pixel centrado en el punto de la grilla
tr = from_origin(lons[0] - 0.25, lats[0] + 0.25, 0.5, 0.5)
with rasterio.open(OUT / "saa_igrf_F_sudamerica.tif", "w", driver="GTiff", height=F0.shape[0], width=F0.shape[1], count=2,
                   dtype="float32", crs="EPSG:4326", transform=tr, compress="deflate") as ds:
    ds.write(F0.astype("float32"), 1); ds.write(F550.astype("float32"), 2)
    ds.set_band_description(1, "F_nT_0km"); ds.set_band_description(2, "F_nT_550km")

# grilla como puntos (GeoParquet)
g = gpd.GeoDataFrame({"lon": LON.ravel(), "lat": LAT.ravel(), "F_nT_0km": F0.ravel().round(1), "F_nT_550km": F550.ravel().round(1)},
                     geometry=gpd.points_from_xy(LON.ravel(), LAT.ravel()), crs="EPSG:4326")
g.to_parquet(OUT / "saa_igrf_grilla.parquet")

# isolineas
feats = []
for name, arr, levels in [("0km", F0, range(20000, 40001, 1000)), ("550km", F550, range(16000, 32001, 1000))]:
    cs = plt.contour(LON, LAT, arr, levels=list(levels))
    for lev, segs in zip(cs.levels, cs.allsegs):
        for s in segs:
            if len(s) < 2: continue
            feats.append({"altura": name, "F_nT": int(lev), "geometry": LineString(np.round(s, 3))})
    plt.close("all")
iso = gpd.GeoDataFrame(feats, crs="EPSG:4326")
iso.to_parquet(OUT / "saa_igrf_isolineas.parquet")
iso.to_file(WEB / "espacio_saa_isolineas.geojson", driver="GeoJSON")

# por comuna
c = pd.read_csv(ROOT / "data/social/ref/comunas_cut.csv", dtype={"cut": str, "cut_region": str, "cut_provincia": str})
c["cut"] = c["cut"].str.zfill(5)
c["F_nT_0km"] = F(c.lon.values, c.lat.values, 0.0).round(1)
c["F_nT_550km"] = F(c.lon.values, c.lat.values, 550.0).round(1)
# minimo global de la SAA a 550 km (busqueda gruesa en grilla amplia)
glon, glat = np.meshgrid(np.arange(-100, 21, 1.0), np.arange(-60, 11, 1.0))
gF = F(glon.ravel(), glat.ravel(), 550.0)
i = int(np.argmin(gF)); saa_min = dict(lon=float(glon.ravel()[i]), lat=float(glat.ravel()[i]), F_nT_550km=float(gF[i]))
c["pct_vs_minimo_saa_550km"] = (100 * (c.F_nT_550km / saa_min["F_nT_550km"] - 1)).round(1)
cg = gpd.GeoDataFrame(c[["cut", "comuna", "cut_region", "region", "lon", "lat", "F_nT_0km", "F_nT_550km", "pct_vs_minimo_saa_550km"]],
                      geometry=gpd.points_from_xy(c.lon, c.lat), crs="EPSG:4326")
cg.to_parquet(OUT / "saa_igrf_comunas.parquet")
cg.to_file(WEB / "espacio_saa_comunas.geojson", driver="GeoJSON")
json.dump({"modelo": "IGRF-14 (ppigrf)", "epoca": FECHA.isoformat(), "minimo_saa_550km": saa_min,
           "F0_chile_min": float(c.F_nT_0km.min()), "F0_chile_max": float(c.F_nT_0km.max()),
           "comuna_F0_min": c.loc[c.F_nT_0km.idxmin(), "comuna"], "comuna_F0_max": c.loc[c.F_nT_0km.idxmax(), "comuna"]},
          open(OUT / "saa_resumen.json", "w"), indent=1, ensure_ascii=False)
print(open(OUT / "saa_resumen.json").read()); print(len(iso), "isolineas")
