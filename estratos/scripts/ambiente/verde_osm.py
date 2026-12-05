"""Areas verdes y arbolado OSM (Overpass, bbox Gran Santiago) -> GeoParquet + agregado por comuna.
Requiere raw/osm/verde.json y raw/osm/arboles.json (queries q_*.overpassql en la misma carpeta,
POST a https://overpass-api.de/api/interpreter o un mirror).
uv run --with geopandas,pyarrow,pandas,shapely scripts/ambiente/verde_osm.py
"""
import json, sys
from pathlib import Path
import pandas as pd, geopandas as gpd
from shapely.geometry import Polygon, LineString, Point
from shapely.ops import polygonize, unary_union
sys.path.insert(0, str(Path(__file__).parent))
from _comunas import AMB, comunas_gran_santiago, comunas_rm, poblacion

RAW = AMB / "raw/osm"
PUBLICO = {"park", "garden", "playground", "village_green", "recreation_ground"}


def clase(t):
    for k in ("leisure", "landuse", "natural"):
        if k in t:
            return k, t[k]
    return None, None


rows = []
import os
for e in json.loads(Path(os.environ.get("VERDE_JSON", RAW / "verde.json")).read_text())["elements"]:
    t = e.get("tags", {}); geom = None
    if e["type"] == "way" and "geometry" in e:
        c = [(p["lon"], p["lat"]) for p in e["geometry"]]
        if len(c) >= 4 and c[0] == c[-1]:
            geom = Polygon(c)
    elif e["type"] == "relation":
        outer, inner = [], []
        for m in e.get("members", []):
            if m["type"] == "way" and "geometry" in m:
                ls = LineString([(p["lon"], p["lat"]) for p in m["geometry"]])
                (inner if m.get("role") == "inner" else outer).append(ls)
        if outer:
            o = unary_union(list(polygonize(unary_union(outer))))
            if inner:
                o = o.difference(unary_union(list(polygonize(unary_union(inner)))))
            geom = o if not o.is_empty else None
    if geom is None:
        continue
    k, v = clase(t)
    # leisure=garden privado (jardines de casas) excluido de lo publico si access=private
    acceso = t.get("access")
    rows.append({"osm_id": f"{e['type'][0]}{e['id']}", "clave": k, "valor": v, "nombre": t.get("name"),
                 "access": acceso, "geometry": geom.buffer(0)})
g = gpd.GeoDataFrame(rows, crs=4326)
g["tipo"] = g["clave"] + "=" + g["valor"]
g["publico"] = g["valor"].isin(PUBLICO) & (g["clave"].isin(["leisure", "landuse"])) & ~g["access"].isin(["private", "no"])
com = comunas_rm()
gm = g.to_crs(32719)
# Asignar cada poligono a comunas por interseccion (recorte) para que el area sume bien
inter = gpd.overlay(gm, com.to_crs(32719), how="intersection", keep_geom_type=True)
inter["area_m2"] = inter.area
# Evitar doble conteo: disolver por comuna (publico y total) antes de medir
def area_disuelta(df):
    return df.groupby("cut").geometry.apply(lambda s: unary_union(s.values).area)
pub = area_disuelta(inter[inter.publico]).rename("m2_verde_publico")
tot = area_disuelta(inter).rename("m2_verde_total")
n_parques = inter[inter.valor == "park"].groupby("cut").osm_id.nunique().rename("n_parques_osm")
# Salida poligonal: un registro por poligono x comuna (con cut)
out = inter.to_crs(4326)[["osm_id", "tipo", "clave", "valor", "nombre", "publico", "cut", "comuna", "area_m2", "geometry"]]
out = out[out.area_m2 > 1]
out.to_parquet(AMB / "areas_verdes_osm.parquet")
print("areas_verdes", len(out), out.groupby("tipo").area_m2.sum().div(1e6).round(2).to_dict())

# Arbolado
# q_arboles.overpassql devuelve CSV (::id,::lat,::lon,species,genus,leaf_type)
try:
    a = pd.read_csv(RAW / "arboles.csv", dtype=str).rename(columns={"@id": "osm_id", "@lat": "lat", "@lon": "lon", "species": "especie", "genus": "genero"})
    a = a.dropna(subset=["osm_id", "lat", "lon"]); a["osm_id"] = "n" + a["osm_id"]; a["lat"] = a.lat.astype(float); a["lon"] = a.lon.astype(float)
    el = len(a) > 0
except Exception as ex:  # Overpass saturado: dejar arbolado vacio y avisar
    print("SIN arboles.csv valido:", ex); el = False
    a = pd.DataFrame(columns=["osm_id", "lon", "lat", "especie", "genero", "leaf_type"])
a = gpd.GeoDataFrame(a, geometry=gpd.points_from_xy(a.lon, a.lat), crs=4326)
a = gpd.sjoin(a, com, how="inner", predicate="within").drop(columns="index_right")
a.to_parquet(AMB / "arbolado_osm.parquet")
n_arb = a.groupby("cut").size().rename("n_arboles_osm")
print("arboles", len(a))

# Agregado
gs = comunas_gran_santiago()
gs["area_comuna_km2"] = gs.to_crs(32719).area / 1e6
agg = gs.merge(pub, on="cut", how="left").merge(tot, on="cut", how="left").merge(n_parques, on="cut", how="left").merge(n_arb, on="cut", how="left")
for c in ("m2_verde_publico", "m2_verde_total", "n_parques_osm", "n_arboles_osm"):
    agg[c] = agg[c].fillna(0)
pop = poblacion()
if pop is not None:
    agg = agg.merge(pop, on="cut", how="left")
else:
    agg["poblacion"] = pd.NA
agg["m2_verde_hab"] = (agg.m2_verde_publico / agg.poblacion).round(2)
agg["m2_verde_total_hab"] = (agg.m2_verde_total / agg.poblacion).round(2)
agg["arboles_osm_km2"] = (agg.n_arboles_osm / agg.area_comuna_km2).round(1)
agg["pct_superficie_verde_total"] = (100 * agg.m2_verde_total / (agg.area_comuna_km2 * 1e6)).round(2)
# Bbox parcial: comunas grandes (S.J. Maipo, Lo Barnechea, Colina, Lampa...) solo cubiertas en parte
from shapely.geometry import box
bb = gpd.GeoSeries([box(-70.85, -33.65, -70.45, -33.30)], crs=4326).to_crs(32719).iloc[0]
agg["frac_en_bbox"] = (agg.to_crs(32719).intersection(bb).area / agg.to_crs(32719).area).round(3)
# Comunas con menos de 75% de su superficie dentro del bbox: metricas de verde no comparables -> nulas
parcial = agg.frac_en_bbox < 0.75
agg["cobertura_parcial_bbox"] = parcial
for c in ("m2_verde_publico", "m2_verde_total", "m2_verde_hab", "m2_verde_total_hab", "pct_superficie_verde_total", "n_parques_osm", "n_arboles_osm", "arboles_osm_km2"):
    agg[c] = agg[c].astype("float64").where(~parcial)
if not el:
    agg[["n_arboles_osm", "arboles_osm_km2"]] = float("nan")
agg.to_parquet(AMB / "_verde_por_comuna_tmp.parquet")
print(agg.drop(columns="geometry").sort_values("m2_verde_hab").to_string())

# Web: areas verdes simplificadas (disueltas por osm_id)
w = out.drop_duplicates("osm_id").copy()
w = w[w.area_m2 > 200]
w["geometry"] = w.to_crs(32719).simplify(3).to_crs(4326)
w["area_m2"] = w.area_m2.round(0)
p = AMB / "web/areas_verdes_gran_santiago.geojson"; p.unlink(missing_ok=True)
w[["osm_id", "tipo", "nombre", "publico", "cut", "area_m2", "geometry"]].to_file(p, driver="GeoJSON", COORDINATE_PRECISION=6)
print("web", len(w), round(p.stat().st_size / 1e6, 1), "MB")
