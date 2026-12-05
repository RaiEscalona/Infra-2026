"""Clima: temperatura maxima diaria verano 2025-2026 (2025-12-01..2026-03-31) en el centroide
(representative_point) de cada comuna del Gran Santiago, Open-Meteo Archive (ERA5, sin key).
Una llamada multi-coordenada (lista de lat/lon) para no saturar la API.
uv run --with geopandas,pyarrow,requests,pandas scripts/ambiente/clima_openmeteo.py
"""
import json, sys, time
from pathlib import Path
import requests, pandas as pd, geopandas as gpd
sys.path.insert(0, str(Path(__file__).parent))
from _comunas import AMB, comunas_gran_santiago

RAW = AMB / "raw/openmeteo"; RAW.mkdir(parents=True, exist_ok=True)
com = comunas_gran_santiago().reset_index(drop=True)
pts = com.to_crs(32719).representative_point().to_crs(4326)
com["lon"], com["lat"] = pts.x.round(4), pts.y.round(4)
datos = []
for i in range(0, len(com), 10):
    sub = com.iloc[i:i + 10]
    f = RAW / f"verano_2025_2026_{i:02d}.json"
    if not f.exists():
        r = requests.get("https://archive-api.open-meteo.com/v1/archive", timeout=90, params={
            "latitude": ",".join(map(str, sub.lat)), "longitude": ",".join(map(str, sub.lon)),
            "start_date": "2025-12-01", "end_date": "2026-03-31",
            "daily": "temperature_2m_max,temperature_2m_min,temperature_2m_mean", "timezone": "America/Santiago"})
        r.raise_for_status(); f.write_text(r.text); time.sleep(3)
    js = json.loads(f.read_text()); js = js if isinstance(js, list) else [js]
    for (_, c), j in zip(sub.iterrows(), js):
        dd = pd.DataFrame(j["daily"]); dd["cut"] = c.cut; dd["comuna"] = c.comuna; dd["lon"] = c.lon; dd["lat"] = c.lat
        dd["elevacion_m"] = j.get("elevation"); datos.append(dd)
d = pd.concat(datos).rename(columns={"time": "fecha", "temperature_2m_max": "tmax_c", "temperature_2m_min": "tmin_c", "temperature_2m_mean": "tmean_c"})
d["fecha"] = pd.to_datetime(d["fecha"])
g = gpd.GeoDataFrame(d, geometry=gpd.points_from_xy(d.lon, d.lat), crs=4326)
g.to_parquet(AMB / "clima_tmax_diaria_verano.parquet")
res = d.groupby(["cut", "comuna"]).agg(tmax_media_verano=("tmax_c", "mean"), tmax_absoluta=("tmax_c", "max"),
                                       dias_sobre_30=("tmax_c", lambda x: int((x >= 30).sum())),
                                       dias_sobre_33=("tmax_c", lambda x: int((x >= 33).sum())),
                                       tmin_media_verano=("tmin_c", "mean"), elevacion_m=("elevacion_m", "first")).reset_index().round(2)
res = com[["cut", "geometry"]].merge(res, on="cut")
res.to_parquet(AMB / "clima_verano_por_comuna.parquet")
print(res.drop(columns="geometry").sort_values("tmax_media_verano").to_string()); print("diario", len(g))
