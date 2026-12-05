"""Escribe data/ambiente/_riesgos_catalogo.json a partir de los parquet generados.
uv run --with geopandas,pyarrow scripts/ambiente/riesgos_03_catalogo.py
"""
import json, pathlib, geopandas as gpd, pandas as pd
BASE = pathlib.Path.home() / "proyectos/infra-futuro/data/ambiente"
PG = "https://services3.arcgis.com/cTnMkBRk4HWkUCRo/arcgis/rest/services/PGIOT_RIESGOS_RM_/FeatureServer"
LIC_PRMS = "Datos públicos SEREMI MINVU RM (ArcGIS Online, servicio público); sin licencia explícita"
USO = "Impacto en el barrio: riesgos de un proyecto / normativa (qué se puede construir dónde)"
C = [
 ("firms_focos_7d", "Focos de incendio activos (7 días)", "NASA FIRMS (VIIRS NOAA-20 C2 + MODIS C6.1; S-NPP vino vacío)", "https://firms.modaps.eosdis.nasa.gov/data/active_fire/", "NASA open data (uso libre, citar FIRMS)", "Chile continental (recorte por comunas)", "frp", "MW (frp)", "Incendios recientes cerca de zonas habitadas / interfaz urbano-forestal"),
 ("sismos_m4_1a", "Sismos M>=4 último año", "USGS FDSN event service", "https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&minlatitude=-56&maxlatitude=-17&minlongitude=-76&maxlongitude=-66&starttime=2025-12-05&minmagnitude=4", "Dominio público (USGS)", "Chile y mar adyacente; cut = comuna que contiene o más cercana (en_tierra, dist_comuna_km)", "mag", "Mw/mb", "Contexto sísmico de la zona"),
 ("sismos_m6_historico", "Sismos M>=6 históricos (1900-hoy)", "USGS FDSN event service", "https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&minlatitude=-56&maxlatitude=-17&minlongitude=-76&maxlongitude=-66&starttime=1900-01-01&minmagnitude=6", "Dominio público (USGS)", "Chile y mar adyacente; cut más cercana", "mag", "Mw", "Historia sísmica por territorio"),
 ("fallas_activas_gem", "Fallas activas (incl. Falla San Ramón)", "GEM Global Active Faults (catálogo SARA para Chile)", "https://github.com/GEMScienceTools/gem-global-active-faults", "CC BY-SA 4.0", "Chile, recortado por comuna (segmentos en tierra)", "slip_type", "km (largo_km)", "Cercanía de proyectos a fallas activas; falla_san_ramon=True marca la Falla San Ramón"),
 ("amenaza_falla_san_ramon", "Zona de amenaza tectónica Falla San Ramón", "Capa ArcGIS Online 'AMENAZA_FALLA_SAN_RAMON_ANL' (cuenta individual, origen no oficial verificado)", "https://services6.arcgis.com/pAwYMiMuuKmsliUU/arcgis/rest/services/AMENAZA_FALLA_SAN_RAMON_ANL/FeatureServer/0", "Sin licencia declarada; usar como referencial", "Piedemonte oriente Gran Santiago", "amenaza", "-", "Franja de amenaza de la Falla San Ramón (referencial)"),
 ("prms_inundacion", "PRMS Riesgo de Inundación (Art. 8.2.1.1)", "SEREMI MINVU RM - PGIOT_RIESGOS_RM_", f"{PG}/1", LIC_PRMS, "Región Metropolitana (PRMS)", "ZONA", "ha (area_ha)", USO),
 ("prms_remocion", "PRMS Riesgo por Remoción en Masa (Art. 8.2.1.4)", "SEREMI MINVU RM - PGIOT_RIESGOS_RM_", f"{PG}/4", LIC_PRMS, "Región Metropolitana (PRMS)", "SECTOR", "ha (area_ha)", USO),
 ("prms_napas", "PRMS Riesgo por Napas Freáticas", "SEREMI MINVU RM - PGIOT_RIESGOS_RM_", f"{PG}/2", LIC_PRMS, "Región Metropolitana (PRMS)", "RIESGO", "ha (area_ha)", USO),
 ("prms_derrumbes", "PRMS Riesgo de Derrumbes y Asentamientos del Suelo (Art. 8.2.1.2)", "SEREMI MINVU RM - PGIOT_RIESGOS_RM_ (descargado con generalización ~1 m)", f"{PG}/3", LIC_PRMS, "Región Metropolitana (PRMS)", "ORD_2", "ha (area_ha)", USO),
 ("prms_act_peligrosas", "PRMS Riesgo por Actividades Peligrosas (Art. 8.2.2)", "SEREMI MINVU RM - PGIOT_RIESGOS_RM_", f"{PG}/5", LIC_PRMS, "Región Metropolitana (PRMS)", "RIESGO", "ha (area_ha)", USO),
 ("prms_quebradas", "PRMS Riesgo por Quebradas (líneas)", "SEREMI MINVU RM - PGIOT_RIESGOS_RM_", f"{PG}/0", LIC_PRMS, "Región Metropolitana (PRMS)", "RIESGO", "km (largo_km)", USO),
]
out = {"generado": pd.Timestamp.now().isoformat(timespec="seconds"), "capas": [], "no_descargable": []}
for id_, nom, fte, url, lic, cob, color, uni, uso in C:
    p = BASE / f"riesgos_{id_}.parquet"
    g = gpd.read_parquet(p)
    out["capas"].append(dict(id=f"riesgos_{id_}", nombre=nom, fuente=fte, url=url, licencia=lic, cobertura=cob,
        fecha="descargado 2026-12-05", archivo_parquet=str(p.relative_to(BASE.parent.parent)),
        archivo_web=f"data/ambiente/web/riesgos_{id_}.geojson", filas=len(g),
        campos_clave=[c for c in g.columns if c != "geometry"][:14], tipo_geom="/".join(sorted(g.geom_type.unique())),
        campo_color=color if color in g.columns else next((c for c in g.columns if c.lower() == color.lower()), color),
        unidades=uni, uso_track=uso))
a = pd.read_parquet(BASE / "riesgos_por_comuna.parquet")
out["capas"].append(dict(id="riesgos_por_comuna", nombre="Indicadores de riesgo por comuna", fuente="Derivado (FIRMS, USGS, GEM, PRMS SEREMI MINVU RM)",
    url=None, licencia="Derivado; heredan licencias de fuentes", cobertura="346 comunas (PRMS solo RM; resto = 0)", fecha="2026-12-05",
    archivo_parquet="data/ambiente/riesgos_por_comuna.parquet", archivo_web=None, filas=len(a), campos_clave=list(a.columns),
    tipo_geom="tabla (sin geometría, unir por cut)", campo_color="dist_km_falla_san_ramon", unidades="ver nombre de columna (n_, pct_, km)",
    uso_track="Ficha de riesgo por comuna; ranking y cruce con otras capas"))
out["no_descargable"] = [
 dict(nombre="SHOA Cartas de Inundación por Tsunami (CITSU)", url="https://www.shoa.cl/php/citsu.php", motivo="Responde 403 a clientes automáticos; se publican como PDF/imagen por localidad, sin servicio vectorial nacional. En ArcGIS Online solo hay copias parciales de terceros (Coquimbo, Los Vilos, Tongoy, Valparaíso índice) no integradas."),
 dict(nombre="SENAPRED geoportal (áreas de inundación/tsunami)", url="https://geoportal.senapred.cl/server/rest/services", motivo="Servidor no responde (timeout/sin conexión) al momento de la descarga."),
 dict(nombre="SERNAGEOMIN geoportal (fallas, peligros geológicos RM)", url="https://geoportal.sernageomin.cl/arcgis/rest/services", motivo="El endpoint REST no devolvió catálogo (respuesta vacía); se usó GEM Global Active Faults (catálogo SARA) como respaldo abierto para fallas y PRMS para remoción en masa."),
 dict(nombre="CONAF cicatrices y ocurrencia de incendios / interfaz urbano-forestal", url="https://sit.conaf.cl/", motivo="SIT CONAF es visor; sin servicio de descarga directo encontrado dentro del plazo. Se usó NASA FIRMS para focos recientes."),
 dict(nombre="FIRMS VIIRS S-NPP 7d", url="https://firms.modaps.eosdis.nasa.gov/data/active_fire/suomi-npp-viirs-c2/csv/SUOMI_VIIRS_C2_South_America_7d.csv", motivo="El archivo vino solo con encabezado (0 filas) en esta fecha; se usaron VIIRS NOAA-20 y MODIS."),
 dict(nombre="CSN sismologia.cl catálogo", url="https://www.sismologia.cl", motivo="No intentado por plazo; USGS FDSN cubre M>=4 con API abierta."),
]
(BASE / "_riesgos_catalogo.json").write_text(json.dumps(out, ensure_ascii=False, indent=1))
print(len(out["capas"]), "capas;", len(out["no_descargable"]), "no descargables")
