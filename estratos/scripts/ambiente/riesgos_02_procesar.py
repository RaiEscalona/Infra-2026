"""Normaliza capas de riesgo a GeoParquet EPSG:4326 con CUT + GeoJSON web + agregado por comuna.
uv run --with geopandas,pyarrow,pandas,shapely scripts/ambiente/riesgos_02_procesar.py
"""
import json, pathlib, warnings
import pandas as pd, geopandas as gpd

warnings.filterwarnings("ignore")
BASE = pathlib.Path.home() / "proyectos/infra-futuro/data/ambiente"
RAW, WEB = BASE / "raw/riesgos", BASE / "web"
WEB.mkdir(exist_ok=True)
UTM = 32719
RM_BBOX = (-70.85, -33.65, -70.45, -33.30)
OUT = {}

def comunas():
    ref = BASE / "comunas_ref.parquet"
    if ref.exists():
        c = gpd.read_parquet(ref)[["cut", "comuna", "region", "geometry"]]
    else:
        c = gpd.read_file(BASE / "raw/dpa/fcortes_comunas.geojson")
        c = c.assign(cut=c["cod_comuna"].astype(int).astype(str).str.zfill(5), comuna=c["Comuna"], region=c["Region"])[["cut", "comuna", "region", "geometry"]]
    c = c.to_crs(4326)
    c["geometry"] = c.geometry.make_valid()
    return c

COM = comunas()
COM_U = COM.to_crs(UTM)

def guardar(gdf, nombre, web_simpl=None, web_clip_rm=False):
    gdf = gdf.to_crs(4326).reset_index(drop=True)
    gdf.to_parquet(BASE / f"riesgos_{nombre}.parquet")
    w = gdf
    if web_clip_rm:
        w = w.cx[RM_BBOX[0]:RM_BBOX[2], RM_BBOX[1]:RM_BBOX[3]]
    if web_simpl:
        w = w.copy(); w["geometry"] = w.geometry.simplify(web_simpl, preserve_topology=True)
    p = WEB / f"riesgos_{nombre}.geojson"
    p.unlink(missing_ok=True)
    w.to_file(p, driver="GeoJSON", COORDINATE_PRECISION=6)
    OUT[nombre] = dict(filas=len(gdf), web_filas=len(w), web_mb=round(p.stat().st_size / 1e6, 2),
                       bbox=[round(x, 3) for x in gdf.total_bounds], cut_nulos=int(gdf["cut"].isna().sum()) if "cut" in gdf else None,
                       tipo=sorted(gdf.geom_type.unique().tolist()))
    print(nombre, OUT[nombre])
    return gdf

def asignar_cut_puntos(g):
    """cut de la comuna que contiene el punto; si cae fuera (mar), la más cercana + distancia."""
    gu = g.to_crs(UTM)
    j = gpd.sjoin_nearest(gu, COM_U[["cut", "comuna", "geometry"]], how="left", distance_col="dist_comuna_m")
    j = j[~j.index.duplicated()]
    j["en_tierra"] = j["dist_comuna_m"] == 0
    j["dist_comuna_km"] = (j.pop("dist_comuna_m") / 1000).round(2)
    return j.drop(columns="index_right").to_crs(4326)

def overlay_com(g):
    g = g.to_crs(4326); g["geometry"] = g.geometry.make_valid()
    o = gpd.overlay(g, COM[["cut", "comuna", "geometry"]], how="intersection", keep_geom_type=True)
    return o

# ---------- FIRMS (7 días, VIIRS NOAA-20 + MODIS) ----------
fr = []
for f, sensor in [("viirs_noaa20_sa_7d.csv", "VIIRS NOAA-20"), ("viirs_snpp_sa_7d.csv", "VIIRS S-NPP"), ("modis_sa_7d.csv", "MODIS")]:
    p = RAW / "firms" / f
    if p.exists():
        d = pd.read_csv(p)
        if len(d):
            d["sensor"] = sensor
            d["brillo_k"] = d.get("bright_ti4", d.get("brightness"))
            d["confidence"] = d["confidence"].astype(str)
            fr.append(d[["latitude", "longitude", "acq_date", "acq_time", "sensor", "confidence", "frp", "daynight", "brillo_k"]])
fr = pd.concat(fr)
fr = fr[(fr.latitude.between(-56.5, -17)) & (fr.longitude.between(-76, -66))]
g = gpd.GeoDataFrame(fr, geometry=gpd.points_from_xy(fr.longitude, fr.latitude), crs=4326)
g = gpd.sjoin(g, COM[["cut", "comuna", "geometry"]], predicate="within").drop(columns="index_right")
g["acq_date"] = g["acq_date"].astype(str)
firms = guardar(g, "firms_focos_7d")

# ---------- Sismos USGS ----------
for f, nombre in [("sismos_m4_1a.geojson", "sismos_m4_1a"), ("sismos_m6_hist.geojson", "sismos_m6_historico")]:
    s = gpd.read_file(RAW / "usgs" / f)
    s["prof_km"] = s.geometry.apply(lambda p: p.z if p.has_z else None)
    s["fecha"] = pd.to_datetime(s["time"], unit="ms", utc=True).dt.strftime("%Y-%m-%dT%H:%M:%SZ")
    s["geometry"] = gpd.points_from_xy(s.geometry.x, s.geometry.y)
    s = s[["ids", "mag", "magType", "place", "fecha", "prof_km", "tsunami", "url", "geometry"]].rename(columns={"ids": "id_usgs"})
    s = asignar_cut_puntos(s.set_crs(4326, allow_override=True))
    if nombre == "sismos_m4_1a":
        sismos = s
    guardar(s, nombre)

# ---------- Fallas activas GEM (Chile) ----------
fa = gpd.read_file(RAW / "gem/gem_active_faults.geojson")
fa = fa[fa.intersects(gpd.GeoSeries.from_wkt(["POLYGON((-76 -56.5,-66 -56.5,-66 -17,-76 -17,-76 -56.5))"], crs=4326).iloc[0])]
keep = [c for c in ["catalog_id", "catalog_name", "name", "slip_type", "average_dip", "dip_dir", "net_slip_rate", "geometry"] if c in fa]
fa = fa[keep].copy()
fa["falla_san_ramon"] = fa["name"].fillna("").str.contains("San Ramon", case=False)
fo = overlay_com(fa)
fo["largo_km"] = (fo.to_crs(UTM).length / 1000).round(3)
guardar(fo, "fallas_activas_gem")
san_ramon = fa[fa.falla_san_ramon].to_crs(UTM).union_all()

# ---------- Amenaza Falla San Ramón (polígono) ----------
p = RAW / "sernageomin/amenaza_falla_san_ramon_anl.geojson"
if p.exists():
    a = gpd.read_file(p)[["Amenaza", "Origen", "geometry"]].rename(columns=str.lower)
    guardar(overlay_com(a), "amenaza_falla_san_ramon")

# ---------- PRMS riesgos (SEREMI MINVU RM, PGIOT) ----------
prms = {}
for k in ["inundacion", "remocion", "napas", "derrumbes", "act_peligrosas", "quebradas"]:
    p = RAW / f"minvu/prms_riesgo_{k}.geojson"
    if not p.exists() or p.stat().st_size < 100:
        print("falta", k); continue
    r = gpd.read_file(p)
    r = r.drop(columns=[c for c in r.columns if c.lower().startswith(("shape", "st_area", "st_length", "globalid"))])
    r["tipo_riesgo"] = k
    o = overlay_com(r)
    o["area_ha"] = (o.to_crs(UTM).area / 1e4).round(3) if k != "quebradas" else None
    if k == "quebradas":
        o["largo_km"] = (o.to_crs(UTM).length / 1000).round(3)
    prms[k] = guardar(o, f"prms_{k}", web_simpl=0.00005)

# ---------- Agregado por comuna ----------
ag = COM.copy()
au = COM_U.copy()
ag["area_km2"] = (au.area / 1e6).round(3)
ag["n_focos_firms_7d"] = ag["cut"].map(firms.groupby("cut").size()).fillna(0).astype(int)
ag["frp_total_firms_7d"] = ag["cut"].map(firms.groupby("cut")["frp"].sum()).fillna(0).round(1)
st = sismos[sismos.en_tierra]
ag["n_sismos_m4_1a"] = ag["cut"].map(st.groupby("cut").size()).fillna(0).astype(int)
ag["mag_max_sismo_1a"] = ag["cut"].map(st.groupby("cut")["mag"].max())
# sismos M4+ a menos de 50 km del centroide
cen = au.geometry.centroid
su = sismos.to_crs(UTM)
ag["n_sismos_m4_1a_50km"] = [int(su.distance(c).lt(50_000).sum()) for c in cen]
ag["dist_km_falla_san_ramon"] = (cen.distance(san_ramon) / 1000).round(2).values
for k, o in prms.items():
    if k == "quebradas":
        ag["km_quebradas_prms"] = ag["cut"].map(o.groupby("cut")["largo_km"].sum()).fillna(0).round(2)
    else:
        u = o.to_crs(UTM).dissolve("cut")
        ag[f"pct_area_prms_{k}"] = (ag["cut"].map(u.area) / au.set_index("cut").area.reindex(ag["cut"]).values * 100).fillna(0).round(2).values
pd.DataFrame(ag.drop(columns="geometry")).to_parquet(BASE / "riesgos_por_comuna.parquet", index=False)
OUT["por_comuna"] = dict(filas=len(ag), cut_nulos=int(ag.cut.isna().sum()), columnas=list(ag.columns.drop("geometry")))
print(OUT["por_comuna"])
(RAW / "_resumen_procesado.json").write_text(json.dumps(OUT, indent=1, default=str))
