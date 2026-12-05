"""Arma data/ambiente/manifest.json y data/ambiente/CATALOGO.md a partir de:
- entradas satelitales (este archivo), mapas base (este archivo),
- _riesgos_catalogo.json y _verde_aire_catalogo.json (escritos por los scripts de riesgos y verde/aire).
Cuenta filas reales de cada GeoParquet. Uso: uv run --with geopandas,pyarrow scripts/ambiente/build_catalogo.py
"""
import json, os, datetime
import pyarrow.parquet as pq

D = "data/ambiente/"
HOY = datetime.date.today().isoformat()

SAT = [
    {"id": "sat_ndvi_s2", "nombre": "NDVI Sentinel-2 10 m (mosaico mediana nov-2026, Gran Santiago)",
     "fuente": "Copernicus Sentinel-2 L2A vía Element84 earth-search (COGs públicos en AWS)", "url": "https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a",
     "licencia": "Copernicus Sentinel data (uso libre, citar 'Contains modified Copernicus Sentinel data 2026')",
     "cobertura": "bbox -70.85,-33.65,-70.45,-33.30", "fecha": "2026-11-01/2026-12-04",
     "archivo_parquet": D + "sat_ndvi_s2_2026-11.tif", "archivo_web": D + "web/sat_ndvi_s2.pmtiles", "png": D + "web/sat_ndvi_s2.png",
     "campos_clave": ["NDVI (-1..1)"], "tipo_geom": "raster", "campo_color": "rgba (RdYlGn, -0.1..0.8)", "unidades": "NDVI",
     "uso_track": "Uso real de la ciudad: vegetación medida desde satélite, % verde por comuna, desiertos verdes"},
    {"id": "sat_lst_verano", "nombre": "Temperatura superficial Landsat 8/9 30 m (mediana verano 2025-26)",
     "fuente": "USGS Landsat Collection 2 Level-2 (ST_B10) vía Microsoft Planetary Computer", "url": "https://planetarycomputer.microsoft.com/dataset/landsat-c2-l2",
     "licencia": "USGS dominio público (citar 'Landsat imagery courtesy of the U.S. Geological Survey')",
     "cobertura": "bbox -70.85,-33.65,-70.45,-33.30", "fecha": "2025-12-01/2026-03-15",
     "archivo_parquet": D + "sat_lst_landsat_verano2026.tif", "archivo_web": D + "web/sat_lst_verano.pmtiles", "png": D + "web/sat_lst_verano.png",
     "campos_clave": ["LST °C"], "tipo_geom": "raster", "campo_color": "rgba (inferno, 25..55 °C)", "unidades": "°C",
     "uso_track": "Islas de calor urbanas; cruzar con ingreso, áreas verdes y adultos mayores"},
    {"id": "sat_ndbi_cambio", "nombre": "Cambio de NDBI (suelo construido) verano 2017 → verano 2025, Landsat 30 m",
     "fuente": "USGS Landsat 8/9 C2 L2 vía Planetary Computer", "url": "https://planetarycomputer.microsoft.com/dataset/landsat-c2-l2",
     "licencia": "USGS dominio público", "cobertura": "bbox -70.85,-33.65,-70.45,-33.30", "fecha": "2017-01..03 vs 2025-01..03",
     "archivo_parquet": D + "sat_ndbi_cambio_2017_2025.tif", "archivo_web": D + "web/sat_ndbi_cambio.pmtiles", "png": D + "web/sat_ndbi_cambio.png",
     "campos_clave": ["ΔNDBI"], "tipo_geom": "raster", "campo_color": "rgba (PuOr_r, -0.2..0.2)", "unidades": "ΔNDBI",
     "uso_track": "Expansión urbana y pérdida de suelo agrícola/verde en 8 años"},
    {"id": "sat_por_comuna", "nombre": "Indicadores satelitales por comuna (NDVI, % verde, LST, construido 2017/2025)",
     "fuente": "Derivado de las capas satelitales anteriores (zonal por comuna dentro del bbox)", "url": "",
     "licencia": "Derivado (CC BY 4.0 sugerido + licencias de origen)", "cobertura": "Comunas que tocan el bbox del Gran Santiago",
     "fecha": HOY, "archivo_parquet": D + "sat_por_comuna.parquet", "archivo_web": D + "web/sat_por_comuna.geojson",
     "campos_clave": ["cut", "comuna", "ndvi_medio", "pct_verde_ndvi03", "lst_verano_c", "lst_anomalia_c", "pct_construido_2017", "pct_construido_2025", "pct_nuevo_construido_2017_2025", "frac_comuna_en_bbox"],
     "tipo_geom": "MultiPolygon", "campo_color": "lst_anomalia_c", "unidades": "°C vs promedio del área",
     "uso_track": "Coropleta comparable entre comunas; base de los cruces islas de calor × ingreso × verde"},
    {"id": "cruces_por_comuna", "nombre": "Cruces por comuna: calor × verde × pobreza × aire × riesgo (Gran Santiago urbano)",
     "fuente": "Une sat_por_comuna, verde_aire_por_comuna, riesgos_por_comuna y data/social/indicadores/indicadores_comunales (CASEN SAE 2024, SINIM)", "url": "",
     "licencia": "Derivado", "cobertura": "Comunas con >=75 % de su superficie en el bbox", "fecha": HOY,
     "archivo_parquet": D + "cruces_por_comuna.parquet", "archivo_web": D + "web/cruces_por_comuna.geojson",
     "campos_clave": ["cut", "lst_verano_c", "ndvi_medio", "m2_verde_hab", "pobreza_ingresos_2024_pct", "mp25_promedio_anual", "pct_nuevo_construido_2017_2025"],
     "tipo_geom": "MultiPolygon", "campo_color": "lst_verano_c", "unidades": "°C",
     "uso_track": "Historia lista para el pitch: dónde coinciden calor, falta de verde y pobreza"},
]

BASEMAPS = [
    {"id": "esri_world_imagery", "nombre": "Esri World Imagery", "tipo": "raster", "tileSize": 256, "maxzoom": 19,
     "tiles": ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
     "attribution": "Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community",
     "licencia": "Esri Terms of Use: uso con atribución; para producción comercial Esri exige cuenta ArcGIS (gratis con límite). Sin API key para demo."},
    {"id": "eox_s2cloudless_2025", "nombre": "EOX Sentinel-2 cloudless 2025", "tipo": "raster", "tileSize": 256, "maxzoom": 15,
     "tiles": ["https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/g/{z}/{y}/{x}.jpg"],
     "attribution": "Sentinel-2 cloudless - https://s2maps.eu by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2025)",
     "licencia": "CC BY-NC-SA 4.0 (no comercial; uso comercial requiere licencia EOX). Versión 2016 es CC BY 4.0: s2cloudless_3857. También 2020..2024 cambiando el año."},
    {"id": "eox_terrain_light", "nombre": "EOX Terrain Light", "tipo": "raster", "tileSize": 256, "maxzoom": 16,
     "tiles": ["https://tiles.maps.eox.at/wmts/1.0.0/terrain-light_3857/default/g/{z}/{y}/{x}.jpg"],
     "attribution": "Terrain Light { Data © OpenStreetMap contributors and others, Rendering © EOX }", "licencia": "CC BY-NC-SA 4.0 / ODbL datos OSM"},
    {"id": "aws_terrarium_dem", "nombre": "AWS Terrain Tiles (Terrarium) — DEM para relieve 3D", "tipo": "raster-dem", "encoding": "terrarium", "tileSize": 256, "maxzoom": 15,
     "tiles": ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"],
     "attribution": "Terrain Tiles: Mapzen/AWS Open Data (SRTM, GMTED, ETOPO1 y otros)", "licencia": "Abierto (atribución a fuentes; ver github.com/tilezen/joerd/blob/master/docs/attribution.md)"},
    {"id": "openfreemap_liberty", "nombre": "OpenFreeMap Liberty (vectorial, estilo completo)", "tipo": "style",
     "style": "https://tiles.openfreemap.org/styles/liberty", "attribution": "OpenFreeMap © OpenMapTiles Data from OpenStreetMap",
     "licencia": "Gratis sin key ni límite declarado; datos ODbL"},
    {"id": "carto_positron", "nombre": "CARTO Positron (vectorial)", "tipo": "style",
     "style": "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json", "attribution": "© CARTO © OpenStreetMap contributors",
     "licencia": "Gratis para uso no comercial / hasta 75k vistas/mes; comercial requiere licencia CARTO"},
    {"id": "nasa_gibs_black_marble", "nombre": "NASA Black Marble (luces nocturnas VIIRS 2016) — capa visual", "tipo": "raster", "tileSize": 256, "maxzoom": 8,
     "tiles": ["https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png"],
     "attribution": "NASA Earth Observatory / GIBS (Black Marble)", "licencia": "NASA, uso libre con atribución"},
]


def filas(p):
    try:
        return pq.ParquetFile(p).metadata.num_rows if p.endswith(".parquet") and os.path.exists(p) else None
    except Exception:
        return None


capas, nodesc = list(SAT), []
for f in ("_riesgos_catalogo.json", "_verde_aire_catalogo.json"):
    if os.path.exists(D + f):
        j = json.load(open(D + f))
        capas += j.get("capas") or j.get("datasets") or []
        nodesc += j.get("no_descargable", [])
nodesc += [
    {"nombre": "VIIRS Black Marble VNP46A4 (radiancia anual, datos numéricos)", "url": "https://ladsweb.modaps.eosdis.nasa.gov/missions-and-measurements/products/VNP46A4/",
     "motivo": "Requiere login Earthdata (token); no se descargó. Se documenta la capa visual GIBS Black Marble en mapas base."},
    {"nombre": "EOG VIIRS Nighttime Lights anual (VNL v2)", "url": "https://eogdata.mines.edu/products/vnl/", "motivo": "Requiere registro/login en EOG."},
]
for c in capas:
    p = c.get("archivo_parquet") or ""
    p = p.replace(os.path.expanduser("~/proyectos/infra-futuro/"), "")
    c["archivo_parquet"] = p
    n = filas(p)
    if n is not None:
        c["filas"] = n
    c["existe"] = os.path.exists(p) and (not c.get("archivo_web") or os.path.exists(c["archivo_web"].replace(os.path.expanduser("~/proyectos/infra-futuro/"), "")))

manifest = {"categoria": "ambiente", "generado": HOY, "clave_territorial": "cut (string 5 dígitos)",
            "capas": [{k: c.get(k) for k in ("id", "nombre", "archivo_web", "png", "tipo_geom", "campo_color", "unidades") if c.get(k) is not None}
                      | ({"coordinates": json.load(open(D + "web/sat_imagenes.json")).get(c["id"], {}).get("coordinates")} if c.get("png") and os.path.exists(D + "web/sat_imagenes.json") else {})
                      for c in capas if c.get("existe")],
            "mapas_base": BASEMAPS}
json.dump(manifest, open(D + "manifest.json", "w"), indent=1, ensure_ascii=False)


def cell(v):
    if isinstance(v, list):
        v = ", ".join(map(str, v))
    return str(v if v is not None else "").replace("|", "/").replace("\n", " ")


L = ["# CATALOGO — data/ambiente", "", f"Generado {HOY} por `scripts/ambiente/build_catalogo.py`. Clave territorial: `cut` (string 5 dígitos). "
     "CRS: GeoParquet en EPSG:4326; rasters COG en EPSG:32719 (UTM 19S); versiones web PNG/PMTiles en EPSG:3857.", "",
     "Comunas de referencia: `comunas_ref.parquet` (346 comunas, DPA BCN vía github caracena/chile-geojson para RM y fcortes/Chile-GeoJSON simplificado para el resto).", "",
     "## Capas", "", "| dataset | fuente + URL | licencia | cobertura | fecha | archivo | filas | campos clave | para qué sirve en el track |", "|---|---|---|---|---|---|---|---|---|"]
for c in capas:
    arch = cell(c.get("archivo_parquet")) + ((" · web: " + cell(c.get("archivo_web"))) if c.get("archivo_web") else "") + ("" if c.get("existe", True) else " **(pendiente)**")
    L.append("| " + " | ".join(cell(x) for x in (c.get("nombre"), f"{c.get('fuente','')} {c.get('url','')}", c.get("licencia"), c.get("cobertura"), c.get("fecha"))) +
             f" | {arch} | {cell(c.get('filas'))} | {cell(c.get('campos_clave'))} | {cell(c.get('uso_track'))} |")
L += ["", "## Mapas base satelitales y de relieve (para MapLibre, sin API key)", "", "| id | nombre | URL de tiles / estilo | atribución | licencia |", "|---|---|---|---|---|"]
for b in BASEMAPS:
    L.append(f"| {b['id']} | {b['nombre']} | `{(b.get('tiles') or [b.get('style')])[0]}` | {cell(b['attribution'])} | {cell(b['licencia'])} |")
L += ["", "Ejemplo MapLibre: `map.addSource('esri', {type:'raster', tiles:[URL], tileSize:256, maxzoom:19, attribution:...})`; "
      "relieve 3D: `map.addSource('dem', {type:'raster-dem', tiles:[terrarium], encoding:'terrarium', tileSize:256}); map.setTerrain({source:'dem', exaggeration:1.3})`. "
      "Raster propios: fuente `image` con `web/<id>.png` y `coordinates` de `web/sat_imagenes.json`, o PMTiles raster (`pmtiles://.../web/<id>.pmtiles`) con el protocolo pmtiles.", "",
      "## No descargable / no integrado", "", "| dataset | URL | motivo |", "|---|---|---|"]
for n in nodesc:
    L.append(f"| {cell(n.get('nombre'))} | {cell(n.get('url'))} | {cell(n.get('motivo'))} |")
open(D + "CATALOGO.md", "w").write("\n".join(L) + "\n")
print(len(capas), "capas;", len(manifest["capas"]), "en manifest;", len(nodesc), "no descargables")
