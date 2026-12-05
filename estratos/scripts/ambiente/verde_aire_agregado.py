"""Agregado verde + aire + clima por comuna del Gran Santiago y catalogo _verde_aire_catalogo.json.
uv run --with geopandas,pyarrow,pandas scripts/ambiente/verde_aire_agregado.py
"""
import json, sys
from pathlib import Path
import pandas as pd, geopandas as gpd
sys.path.insert(0, str(Path(__file__).parent))
from _comunas import AMB, comunas_gran_santiago, poblacion

tmp = AMB / "_verde_por_comuna_tmp.parquet"
if not tmp.exists():
    raise SystemExit("Corre antes scripts/ambiente/verde_osm.py (genera _verde_por_comuna_tmp.parquet)")
agg = gpd.read_parquet(tmp)
est = gpd.read_parquet(AMB / "sinca_estaciones.parquet").to_crs(32719)
cen = agg.to_crs(32719).copy(); cen["geometry"] = cen.representative_point()
near = gpd.sjoin_nearest(cen[["cut", "geometry"]], est[["estacion_key", "nombre", "mp25_promedio_anual", "n_dias", "geometry"]],
                         how="left", distance_col="dist_estacion_m").drop(columns=["index_right", "geometry"]).drop_duplicates("cut")
near = near.rename(columns={"estacion_key": "sinca_estacion_cercana", "nombre": "sinca_nombre", "n_dias": "sinca_n_dias"})
near["dist_estacion_km"] = (near.pop("dist_estacion_m") / 1000).round(2)
agg = agg.merge(near, on="cut", how="left").rename(columns={"mp25_promedio_anual": "mp25_promedio_anual"})
clima = AMB / "clima_verano_por_comuna.parquet"
if clima.exists():
    c = pd.DataFrame(gpd.read_parquet(clima).drop(columns="geometry"))[["cut", "tmax_media_verano", "tmax_absoluta", "dias_sobre_30", "dias_sobre_33"]]
    agg = agg.merge(c, on="cut", how="left")
agg = agg.to_crs(4326)
agg.to_parquet(AMB / "verde_aire_por_comuna.parquet")
p = AMB / "web/verde_aire_por_comuna.geojson"; p.unlink(missing_ok=True)
w = agg.copy(); w["geometry"] = w.to_crs(32719).simplify(30).to_crs(4326); w.to_file(p, driver="GeoJSON", COORDINATE_PRECISION=5)
print(agg.drop(columns="geometry").to_string())


def n(f):
    f = AMB / f
    return len(gpd.read_parquet(f)) if f.exists() else 0


cat = {"datasets": [
    {"id": "areas_verdes_osm", "nombre": "Áreas verdes OSM Gran Santiago (parques, plazas, jardines, juegos, bosques, pasto, matorral)",
     "fuente": "OpenStreetMap vía Overpass API", "url": "https://overpass-api.de/api/interpreter", "licencia": "ODbL 1.0",
     "cobertura": "Gran Santiago bbox -70.85,-33.65,-70.45,-33.30 recortado por comuna", "fecha": "2026-12-05",
     "archivo_parquet": "data/ambiente/areas_verdes_osm.parquet", "archivo_web": "data/ambiente/web/areas_verdes_gran_santiago.geojson",
     "filas": n("areas_verdes_osm.parquet"), "campos_clave": ["osm_id", "cut", "tipo", "publico", "area_m2"], "tipo_geom": "Polygon",
     "campo_color": "tipo", "unidades": "m²", "uso_track": "Déficit de áreas verdes por barrio/comuna, impacto en el barrio"},
    {"id": "arbolado_osm", "nombre": "Árboles OSM (natural=tree) — proxy INCOMPLETO de arbolado urbano",
     "fuente": "OpenStreetMap vía Overpass API", "url": "https://overpass-api.de/api/interpreter", "licencia": "ODbL 1.0",
     "cobertura": "Gran Santiago bbox; mapeo muy desigual entre comunas (no es catastro)", "fecha": "2026-12-05",
     "archivo_parquet": "data/ambiente/arbolado_osm.parquet", "archivo_web": None, "filas": n("arbolado_osm.parquet"),
     "campos_clave": ["osm_id", "cut", "especie"], "tipo_geom": "Point", "campo_color": "leaf_type", "unidades": "árboles",
     "uso_track": "Densidad de arbolado (indicativa), islas de calor"},
    {"id": "sinca_estaciones", "nombre": "Estaciones SINCA Red MACAM RM con MP2,5 promedio último año",
     "fuente": "SINCA, Ministerio del Medio Ambiente", "url": "https://sinca.mma.gob.cl/index.php/json/listadomapa2k19/",
     "licencia": "Datos públicos MMA (sin licencia explícita; citar fuente)", "cobertura": "10 estaciones RM", "fecha": "2025-12-05 a 2026-12-04",
     "archivo_parquet": "data/ambiente/sinca_estaciones.parquet", "archivo_web": "data/ambiente/web/sinca_estaciones.geojson",
     "filas": n("sinca_estaciones.parquet"), "campos_clave": ["estacion_key", "cut", "mp25_promedio_anual", "dias_sobre_norma_50"],
     "tipo_geom": "Point", "campo_color": "mp25_promedio_anual", "unidades": "µg/m³", "uso_track": "Calidad del aire por zona"},
    {"id": "sinca_mp25_diario", "nombre": "MP2,5 diario por estación SINCA RM (último año)",
     "fuente": "SINCA apub.tsindico2.cgi (PM25.diario.diario.ic)", "url": "https://sinca.mma.gob.cl/cgi-bin/APUB-MMA/apub.tsindico2.cgi",
     "licencia": "Datos públicos MMA", "cobertura": "10 estaciones RM", "fecha": "2025-12-05 a 2026-12-04",
     "archivo_parquet": "data/ambiente/sinca_mp25_diario.parquet", "archivo_web": None, "filas": n("sinca_mp25_diario.parquet"),
     "campos_clave": ["estacion_key", "fecha", "mp25_ugm3", "estado", "cut"], "tipo_geom": "Point", "campo_color": "mp25_ugm3",
     "unidades": "µg/m³ (promedio 24 h)", "uso_track": "Series de contaminación, episodios críticos (norma diaria 50 µg/m³)"},
    {"id": "clima_tmax_diaria_verano", "nombre": "Temperatura diaria verano 2025-2026 por comuna (modelo)",
     "fuente": "Open-Meteo Historical Weather API (reanálisis ERA5/ERA5-Land)", "url": "https://archive-api.open-meteo.com/v1/archive",
     "licencia": "CC BY 4.0 (Open-Meteo)", "cobertura": "Comunas RM que tocan el bbox; punto representativo de cada comuna; resolución ~9-25 km (comunas vecinas comparten celda)",
     "fecha": "2025-12-01 a 2026-03-31", "archivo_parquet": "data/ambiente/clima_tmax_diaria_verano.parquet", "archivo_web": None,
     "filas": n("clima_tmax_diaria_verano.parquet"), "campos_clave": ["cut", "fecha", "tmax_c", "tmin_c"], "tipo_geom": "Point",
     "campo_color": "tmax_c", "unidades": "°C", "uso_track": "Calor extremo / islas de calor (grueso)"},
    {"id": "clima_verano_por_comuna", "nombre": "Resumen verano 2025-2026 por comuna (tmax media, días ≥30 y ≥33 °C)",
     "fuente": "Open-Meteo Archive", "url": "https://archive-api.open-meteo.com/v1/archive", "licencia": "CC BY 4.0",
     "cobertura": "Gran Santiago", "fecha": "2025-12-01 a 2026-03-31", "archivo_parquet": "data/ambiente/clima_verano_por_comuna.parquet",
     "archivo_web": None, "filas": n("clima_verano_por_comuna.parquet"), "campos_clave": ["cut", "tmax_media_verano", "dias_sobre_30"],
     "tipo_geom": "MultiPolygon", "campo_color": "tmax_media_verano", "unidades": "°C / días", "uso_track": "Calor por comuna"},
    {"id": "verde_aire_por_comuna", "nombre": "Verde, arbolado, aire y calor por comuna (Gran Santiago)",
     "fuente": "Agregado propio (OSM + SINCA + Open-Meteo + Censo 2024 de data/social/ref/comunas_cut.csv)", "url": None,
     "licencia": "ODbL (por componente OSM)", "cobertura": "Comunas RM que intersectan bbox Gran Santiago", "fecha": "2026-12-05",
     "archivo_parquet": "data/ambiente/verde_aire_por_comuna.parquet", "archivo_web": "data/ambiente/web/verde_aire_por_comuna.geojson",
     "filas": n("verde_aire_por_comuna.parquet"), "campos_clave": ["cut", "comuna", "poblacion", "m2_verde_publico", "m2_verde_hab", "n_arboles_osm", "mp25_promedio_anual", "tmax_media_verano"],
     "tipo_geom": "MultiPolygon", "campo_color": "m2_verde_hab", "unidades": "m²/hab", "uso_track": "Comparar comunas: déficit verde, aire, calor"},
], "no_descargable": [
    {"nombre": "SIEDU INE/CNDU — Superficie de áreas verdes públicas por habitante (BUA)", "url": "https://siedu.ine.gob.cl/",
     "motivo": "El sitio no respondió (timeout de conexión, HTTP 000) el 2026-12-05; sin descarga directa por comuna verificada. Reintentar o pedir el xlsx de indicadores comunales."},
    {"nombre": "Catastros municipales de arbolado (Providencia, Santiago, Las Condes, Vitacura)", "url": "https://datos.gob.cl/",
     "motivo": "No buscado/descargado por plazo de 45 min; OSM natural=tree se usa como proxy incompleto."},
    {"nombre": "Estaciones DMC (climatologia.meteochile.gob.cl)", "url": "https://climatologia.meteochile.gob.cl/",
     "motivo": "Requiere navegación/registro por estación; por plazo se usó Open-Meteo (reanálisis) como respaldo."},
    {"nombre": "OpenAQ v3", "url": "https://api.openaq.org/v3", "motivo": "Requiere API key; no usado por regla."},
    {"nombre": "SINCA estación Independencia y otras MACAM", "url": "https://sinca.mma.gob.cl/index.php/region/index/id/M",
     "motivo": "El listado JSON solo publica 10 estaciones RM (D12,D13,D14,D15,D17,D18,D27,D28,D30,D35); El Bosque solo tiene datos desde 2026-05 (promedio sesgado a invierno)."},
]}
(AMB / "_verde_aire_catalogo.json").write_text(json.dumps(cat, ensure_ascii=False, indent=1))
print("catalogo ok")
