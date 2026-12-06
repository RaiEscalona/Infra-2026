"""POI turísticos de la Región Metropolitana: OSM (Overpass) + Wikidata (+ pageviews es.wikipedia 2025).

Uso: uv run --with duckdb,geopandas,shapely,pyarrow scripts/neteo/turismo_procesar.py
Requiere raw/osm_poi.json (Overpass, consulta en raw/q.overpass) y raw/wikidata_rm.json (SPARQL en raw/wikidata.rq).
Pageviews: se descargan (4 en paralelo, con reintento) para los top 100 por sitelinks con artículo en es.wikipedia y se cachean en raw/pageviews_2025.json.
"""
import json, re, subprocess, time, urllib.parse
from pathlib import Path

import geopandas as gpd
import pandas as pd
from shapely.geometry import Point

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "data/neteo/turismo"
RAW = OUT / "raw"
UA = "neteo-hackathon-data/0.1 (research)"

# ---------- OSM ----------
rows = []
for e in json.loads((RAW / "osm_poi.json").read_text())["elements"]:
    t = e.get("tags", {})
    lat, lon = (e["lat"], e["lon"]) if e["type"] == "node" else (e.get("center", {}).get("lat"), e.get("center", {}).get("lon"))
    if lat is None or not t.get("name"):
        continue
    if "tourism" in t:
        tipo = "tourism=" + t["tourism"]
    elif "historic" in t:
        tipo = "historic=" + t["historic"]
    else:
        tipo = "leisure=" + t.get("leisure", "")
    rows.append(dict(id=f"osm:{e['type'][0]}{e['id']}", nombre=t["name"], tipo=tipo, fuente="osm",
                     wikidata=(t.get("wikidata") or "").split(";")[0] or None, lon=lon, lat=lat))
osm = pd.DataFrame(rows)

# ---------- Wikidata ----------
wd = {}
for b in json.loads((RAW / "wikidata_rm.json").read_text())["results"]["bindings"]:
    q = b["item"]["value"].rsplit("/", 1)[-1]
    m = re.match(r"Point\(([-\d.eE]+) ([-\d.eE]+)\)", b["coord"]["value"])
    if not m:
        continue
    r = wd.setdefault(q, dict(wikidata=q, nombre=b.get("itemLabel", {}).get("value", q), sitelinks=int(b["sitelinks"]["value"]),
                              eswiki=b.get("eswiki", {}).get("value"), lon=float(m[1]), lat=float(m[2]), tipos=set()))
    if "instLabel" in b:
        r["tipos"].add(b["instLabel"]["value"])
wdf = pd.DataFrame(wd.values())
wdf["tipo_wd"] = wdf["tipos"].apply(lambda s: ";".join(sorted(s)))
# Ítems solo-Wikidata: lista blanca de tipos turísticos/patrimoniales/naturales (excluye países, eventos,
# temporadas deportivas, editoriales, personas, calles, estaciones, colegios, etc.)
TUR = (r"museo|parque|monumento|iglesia|parroquia|capilla|basílica|catedral|templo|santuario|monasterio|convento|palacio|"
       r"cerro|montaña|volcán|glaciar|colina|mirador|plaza|jardín|zoológico|acuario|teatro|centro cultural|biblioteca|"
       r"cementerio|mausoleo|estatua|escultura|memorial|sitio de memoria|centro clandestino|sitio arqueológico|yacimiento|"
       r"edificio|rascacielos|torre|casa|hacienda|viña|bodega|mercado|barrio|puente|observatorio|estadio|"
       r"reserva|área protegida|laguna|lago|embalse|cascada|salto|río|estero|humedal|centro de esquí|estación de esquí|"
       r"galería|atracción|monumento nacional|zona típica|patrimonio|castillo|fuerte|ruina|centro comercial|hito")
wdf["excluir"] = ~wdf["tipo_wd"].str.contains(TUR, case=False) | wdf["tipo_wd"].str.contains(
    r"estado soberano|país|ciudad|capital|comuna|localidad|área metropolitana|temporada|Copa|edición|editor|empresa|equipo|club deportivo|organización|persona|ser humano", case=False)
print("wikidata items:", len(wdf), "excluidos (no turísticos):", int(wdf.excluir.sum()))

# OSM enriquecido con sitelinks
osm = osm.merge(wdf[["wikidata", "sitelinks", "eswiki"]], on="wikidata", how="left")
# Ítems Wikidata no presentes en OSM (y no excluidos) se agregan como fuente wikidata
extra = wdf[~wdf.excluir & ~wdf.wikidata.isin(osm.wikidata.dropna())].copy()
extra["id"] = "wd:" + extra["wikidata"]
extra["tipo"] = "wikidata:" + extra["tipo_wd"].str.split(";").str[0].fillna("")
extra["fuente"] = "wikidata"
poi = pd.concat([osm, extra[["id", "nombre", "tipo", "fuente", "wikidata", "sitelinks", "eswiki", "lon", "lat"]]], ignore_index=True)
poi["sitelinks"] = poi["sitelinks"].fillna(0).astype(int)
poi.loc[poi.wikidata.notna() & poi.fuente.eq("osm"), "fuente"] = "osm+wikidata"

# ---------- Pageviews 2025 (top 100 por sitelinks con es.wikipedia) ----------
cache_f = RAW / "pageviews_2025.json"
cache = json.loads(cache_f.read_text()) if cache_f.exists() else {}
top = (poi[poi.eswiki.notna()].sort_values("sitelinks", ascending=False).drop_duplicates("wikidata").head(100))
def pageviews(title):
    api = ("https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/es.wikipedia/all-access/user/"
           f"{title}/monthly/20250101/20251201")
    for _ in range(2):  # un reintento; el endpoint responde lento (5-20 s)
        r = subprocess.run(["curl", "-s", "--max-time", "40", "-A", UA, api], capture_output=True, text=True)
        try:
            return title, sum(i["views"] for i in json.loads(r.stdout)["items"])
        except Exception:
            time.sleep(2)
    return title, None

from concurrent.futures import ThreadPoolExecutor
pend = [u.rsplit("/wiki/", 1)[-1] for u in top.eswiki if u.rsplit("/wiki/", 1)[-1] not in cache]
with ThreadPoolExecutor(4) as ex:  # 4 en paralelo, suave con la API
    for title, v in ex.map(pageviews, pend):
        if v is not None:
            cache[title] = v
print("pageviews:", len(cache), "artículos con datos;", sum(1 for t in pend if t not in cache), "fallaron")
cache_f.write_text(json.dumps(cache, ensure_ascii=False, indent=0))
pv = {f"https://es.wikipedia.org/wiki/{k}": v for k, v in cache.items()}
poi["pageviews_2025"] = poi["eswiki"].map(pv).astype("Int64")

# ---------- CUT ----------
g = gpd.GeoDataFrame(poi, geometry=[Point(xy) for xy in zip(poi.lon, poi.lat)], crs=4326)
com = gpd.read_parquet(ROOT / "data/base/limites_comunas.parquet")[["cut", "geometry"]].to_crs(4326)
com = com[com.cut.str.startswith("13")]
g = gpd.sjoin(g, com, how="inner", predicate="within").drop(columns=["index_right", "lon", "lat"])
g = g.drop_duplicates("id")
g = g[["id", "nombre", "tipo", "fuente", "wikidata", "sitelinks", "pageviews_2025", "eswiki", "cut", "geometry"]].sort_values(["cut", "id"]).reset_index(drop=True)
g.to_parquet(OUT / "poi_turismo.parquet", index=False)
(OUT / "web").mkdir(exist_ok=True)
g.to_file(OUT / "web/poi_turismo.geojson", driver="GeoJSON", COORDINATE_PRECISION=6)

# ---------- Resumen por comuna ----------
# sitelinks y pageviews: una vez por ítem Wikidata por comuna (evita doble conteo OSM duplicado)
u = g.copy(); u.loc[u.wikidata.notna() & u.duplicated(["cut", "wikidata"]), ["sitelinks", "pageviews_2025"]] = [0, pd.NA]
res = u.groupby("cut").agg(n_poi=("id", "size"), n_con_wikidata=("wikidata", "count"),
                           suma_sitelinks=("sitelinks", "sum"), pageviews=("pageviews_2025", "sum")).reset_index()
allc = com[["cut"]].merge(res, on="cut", how="left").fillna({"n_poi": 0, "n_con_wikidata": 0, "suma_sitelinks": 0, "pageviews": 0})
for c in ["n_poi", "n_con_wikidata", "suma_sitelinks", "pageviews"]:
    allc[c] = allc[c].astype("int64")
allc.to_parquet(OUT / "poi_por_comuna.parquet", index=False)

print(len(g), "POI en RM;", g.fuente.value_counts().to_dict())
print(g.sort_values("sitelinks", ascending=False).head(15)[["nombre", "tipo", "sitelinks", "pageviews_2025", "cut"]].to_string())
print(allc.sort_values("suma_sitelinks", ascending=False).head(10).to_string())
