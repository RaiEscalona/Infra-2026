"""Clima espacial NOAA SWPC: Kp 3 h (7 dias + pronostico), Kp 1 min, Kp diario 30 dias (DGD), Dst, alertas,
aurora OVATION recortada a Sudamerica/Antartica (lon -100..-20, lat -90..0).
uv run --with pandas,geopandas,pyarrow,shapely scripts/cielo/espacio_05_clima_espacial.py
"""
import json, pathlib, re
import pandas as pd, geopandas as gpd
ROOT = pathlib.Path(__file__).resolve().parents[2]
RAW = ROOT / "data/cielo/raw/espacio"; OUT = ROOT / "data/cielo/espacio"; WEB = ROOT / "data/cielo/web"

def escala_g(kp):  # NOAA G-scale
    return None if pd.isna(kp) else ("G0" if kp < 5 else f"G{min(5, int(kp) - 4)}")

kp = pd.DataFrame(json.load(open(RAW / "swpc_kp_forecast.json")))  # incluye observado (7 dias) + estimado + pronostico
kp = kp.rename(columns={"kp": "Kp", "observed": "tipo"}); kp["Kp"] = kp.Kp.astype(float)
kp["escala_G"] = kp.Kp.map(escala_g); kp["serie"] = "kp_3h"
kp1 = pd.DataFrame(json.load(open(RAW / "swpc_kp_1m.json")))[["time_tag", "estimated_kp"]].rename(columns={"estimated_kp": "Kp"})
kp1["tipo"] = "estimado_1min"; kp1["serie"] = "kp_1min"
# DGD 30 dias: Kp planetario por bloque de 3 h
filas = []
for l in open(RAW / "swpc_daily_geomag_30d.txt"):
    if re.match(r"^\d{4} \d\d \d\d", l):
        p = l.split(); fecha = pd.Timestamp(f"{p[0]}-{p[1]}-{p[2]}")
        for i, v in enumerate(p[-8:]):
            filas.append({"time_tag": (fecha + pd.Timedelta(hours=3 * i)).isoformat(), "Kp": float(v), "tipo": "observado_dgd", "serie": "kp_3h_30d", "Ap_dia": int(p[-9])})
dgd = pd.DataFrame(filas); dgd["escala_G"] = dgd.Kp.map(escala_g)
dst = pd.DataFrame(json.load(open(RAW / "swpc_dst.json")))
if isinstance(dst.iloc[0, 0], str) and dst.iloc[0, 0] == "time_tag": dst.columns = dst.iloc[0]; dst = dst.iloc[1:]
dst = dst.rename(columns={"dst": "Dst_nT"}); dst["Dst_nT"] = pd.to_numeric(dst.Dst_nT, errors="coerce")
serie = pd.concat([dgd, kp, kp1], ignore_index=True)
serie.to_parquet(OUT / "clima_espacial_kp.parquet"); dst.to_parquet(OUT / "clima_espacial_dst.parquet")
al = pd.DataFrame(json.load(open(RAW / "swpc_alerts.json")))
al["codigo"] = al.message.str.extract(r"Message Code: (\w+)"); al["titulo"] = al.message.str.extract(r"(?m)^((?:WARNING|ALERT|WATCH|SUMMARY|EXTENDED WARNING|CANCEL|CONTINUED ALERT)[^\r\n]*)")
al[["product_id", "issue_datetime", "codigo", "titulo", "message"]].to_parquet(OUT / "clima_espacial_alertas.parquet")
# OVATION: [lon(0..359), lat, prob%]
ov = json.load(open(RAW / "swpc_ovation.json"))
o = pd.DataFrame(ov["coordinates"], columns=["lon360", "lat", "prob_aurora_pct"])
o["lon"] = o.lon360.where(o.lon360 <= 180, o.lon360 - 360)
o = o[o.lon.between(-100, -20) & (o.lat <= 0)]
og = gpd.GeoDataFrame(o[["lon", "lat", "prob_aurora_pct"]], geometry=gpd.points_from_xy(o.lon, o.lat), crs="EPSG:4326")
og["obs_utc"] = ov["Observation Time"]; og["pronostico_utc"] = ov["Forecast Time"]
og.to_parquet(OUT / "aurora_ovation_sudamerica.parquet")
og[og.prob_aurora_pct > 0].to_file(WEB / "espacio_aurora_ovation_sur.geojson", driver="GeoJSON")
web = {"generado": ov["Observation Time"],
       "kp_3h": json.loads(pd.concat([dgd, kp]).drop_duplicates("time_tag", keep="last")[["time_tag", "Kp", "tipo", "escala_G"]].to_json(orient="records")),
       "kp_1min_ultimas6h": json.loads(kp1[["time_tag", "Kp"]].to_json(orient="records")),
       "dst": json.loads(dst[["time_tag", "Dst_nT"]].to_json(orient="records")),
       "alertas": json.loads(al[["issue_datetime", "codigo", "titulo"]].head(20).to_json(orient="records"))}
json.dump(web, open(WEB / "espacio_clima_espacial.json", "w"), ensure_ascii=False)
print("Kp max 30d", dgd.Kp.max(), dgd.loc[dgd.Kp.idxmax(), "time_tag"], "| bloques G1+ 30d:", (dgd.Kp >= 5).sum())
print("Kp pronostico max", kp[kp.tipo == "predicted"].Kp.max(), "| Dst min", dst.Dst_nT.min())
print("aurora prob max lat > -60 (Chile continental):", o[o.lat >= -56].prob_aurora_pct.max(), "| puntos con prob>0:", (og.prob_aurora_pct > 0).sum())
print(al[["issue_datetime", "codigo", "titulo"]].head(8).to_string())
