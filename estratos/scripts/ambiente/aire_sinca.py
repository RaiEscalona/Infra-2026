"""SINCA (MMA): estaciones Red MACAM RM y MP2.5 diario del ultimo anio.
uv run --with geopandas,pyarrow,requests,pandas scripts/ambiente/aire_sinca.py
"""
import io, json, sys, time
from datetime import date, timedelta
from pathlib import Path
import requests, pandas as pd, geopandas as gpd
sys.path.insert(0, str(Path(__file__).parent))
from _comunas import AMB, comunas_rm

RAW = AMB / "raw/sinca"; RAW.mkdir(parents=True, exist_ok=True)
lst = RAW / "listadomapa.json"
if not lst.exists():
    r = requests.get("https://sinca.mma.gob.cl/index.php/json/listadomapa2k19/", timeout=120)
    lst.write_bytes(r.content)
d = json.loads(lst.read_text())
rm = [s for s in d if "Metropolitana" in s["region"]]
hoy = date(2026, 12, 5)
desde = hoy - timedelta(days=365)
URL = ("https://sinca.mma.gob.cl/cgi-bin/APUB-MMA/apub.tsindico2.cgi?outtype=xcl&macro=./RM/{key}/Cal/PM25//PM25.diario.diario.ic"
       "&from={f}&to={t}&path=/usr/airviro/data/CONAMA/&lang=esp&rsrc=&macropath=")
filas = []
for s in rm:
    f = RAW / f"pm25_diario_{s['key']}.csv"
    if not f.exists():
        url = URL.format(key=s["key"], f=desde.strftime("%y%m%d"), t=hoy.strftime("%y%m%d"))
        try:
            r = requests.get(url, timeout=60)
            f.write_bytes(r.content)
        except Exception as e:
            print("fallo", s["key"], e); continue
        time.sleep(1.5)
    df = pd.read_csv(f, sep=";", dtype=str)
    df.columns = ["fecha", "hora", "validado", "preliminar", "no_validado"] + list(df.columns[5:])
    for _, r in df.iterrows():
        for est in ("validado", "preliminar", "no_validado"):
            v = r[est]
            if isinstance(v, str) and v.strip():
                filas.append({"estacion_key": s["key"], "fecha": pd.to_datetime(r["fecha"], format="%y%m%d").date(),
                              "mp25_ugm3": float(v.replace(",", ".")), "estado": est})
                break
serie = pd.DataFrame(filas)
est = pd.DataFrame([{"estacion_key": s["key"], "nombre": s["nombre"], "comuna_sinca": s["comuna"], "red": s["red"],
                     "empresa": s.get("empresa"), "lon": s["longitud"], "lat": s["latitud"],
                     "parametros": ",".join(x["code"] for x in s.get("realtime", []))} for s in rm])
est = gpd.GeoDataFrame(est, geometry=gpd.points_from_xy(est.lon, est.lat), crs=4326)
est = gpd.sjoin(est, comunas_rm(), how="left", predicate="within").drop(columns="index_right")
agg = serie.groupby("estacion_key").agg(mp25_promedio_anual=("mp25_ugm3", "mean"), n_dias=("mp25_ugm3", "size"),
                                         dias_sobre_norma_50=("mp25_ugm3", lambda x: int((x > 50).sum())),
                                         fecha_min=("fecha", "min"), fecha_max=("fecha", "max")).reset_index()
ult = serie.sort_values("fecha").groupby("estacion_key").tail(30).groupby("estacion_key")["mp25_ugm3"].mean().rename("mp25_ultimos30d").reset_index()
est = est.merge(agg, on="estacion_key", how="left").merge(ult, on="estacion_key", how="left")
est["mp25_promedio_anual"] = est["mp25_promedio_anual"].round(1); est["mp25_ultimos30d"] = est["mp25_ultimos30d"].round(1)
est["fecha_min"] = est["fecha_min"].astype(str); est["fecha_max"] = est["fecha_max"].astype(str)
est.to_parquet(AMB / "sinca_estaciones.parquet")
serie = serie.merge(est[["estacion_key", "cut", "lon", "lat"]], on="estacion_key")
serie = gpd.GeoDataFrame(serie, geometry=gpd.points_from_xy(serie.lon, serie.lat), crs=4326)
serie["fecha"] = pd.to_datetime(serie["fecha"])
serie.to_parquet(AMB / "sinca_mp25_diario.parquet")
(AMB / "web").mkdir(exist_ok=True)
w = est[["estacion_key", "nombre", "cut", "comuna", "mp25_promedio_anual", "mp25_ultimos30d", "n_dias", "dias_sobre_norma_50", "fecha_max", "geometry"]]
p = AMB / "web/sinca_estaciones.geojson"; p.unlink(missing_ok=True); w.to_file(p, driver="GeoJSON")
print(est.drop(columns="geometry").to_string()); print("serie", len(serie))
