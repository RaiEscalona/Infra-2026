"""Genera data/cielo/manifest.json (capas listas para el visor). Solo incluye archivos web que existen."""
import json
from pathlib import Path

ROOT = Path.home() / "proyectos/infra-futuro/data/cielo"
L = [
    # id, nombre, archivo, tipo_geom, campo_color, unidades, nota
    ("ntl_comunas", "Crecimiento de la luz nocturna por comuna 2014-2024", "web/ntl_comunas.geojson", "Polygon", "crec_relativo_pais_pct", "% cambio de cuota nacional",
     "alternativas: sol_2024 (DN), crec_pct_2014_2024 (%), sol_por_1000hab_2024"),
    ("ntl_2024_png", "Luz nocturna 2024 (VIIRS armonizado)", "web/ntl_2024.png", "raster-png", None, "DN 0-63", "bounds en web/ntl_png_bounds.json"),
    ("ntl_crec_png", "Cambio de luz nocturna 2014-2024", "web/ntl_crecimiento_2014_2024.png", "raster-png", None, "ΔDN", "rojo aumento, azul baja; bounds en web/ntl_png_bounds.json"),
    ("observatorios", "Observatorios astronómicos", "web/observatorios.geojson", "Point", "tipo", "categoría", "tamaño sugerido: inversion_musd_aprox; altura: altitud_m"),
    ("observatorios_buffers", "Radios de influencia de observatorios (30/100/200 km)", "web/observatorios_buffers.geojson", "Polygon", "radio_km", "km", None),
    ("cruce_luz_observatorios", "Luz artificial alrededor de cada observatorio 2014-2024", "web/cruce_luz_observatorios.json", "tabla", "sol_dn", "suma DN", "series por observatorio|radio"),
    ("alerce_transientes", "Supernovas y transientes recientes (ALeRCE)", "web/alerce_transientes_recientes.json", "cielo-radec", "clase", "categoría", "coordenadas celestes RA/Dec"),
    ("alma_objetivos", "Objetivos observados por ALMA 2025-2026", "web/alma_objetivos_2025.json", "cielo-radec", "categoria", "categoría", "coordenadas celestes RA/Dec"),
    ("eso_actividad", "Actividad ESO 2025 por instrumento", "web/eso_actividad_2025.json", "tabla", "n", "cuadros crudos", None),
    ("condiciones_sitio", "Seeing Paranal y vapor de agua APEX", "web/condiciones_sitio.json", "tabla", "seeing_med_arcsec", "arcsec / mm", None),
    ("norma_luminica", "Norma lumínica DS 1/2022 por comuna", "web/norma_luminica_comunas.geojson", "Polygon", "zona_norma", "categoría", None),
    ("sitios_cielo_oscuro", "Santuarios, reservas y sitios de cielo oscuro", "web/sitios_cielo_oscuro.geojson", "Point+Polygon", "tipo_cod", "categoría", None),
    ("sernatur_astro", "Prestadores de astroturismo SERNATUR por comuna", "web/sernatur_astro_comunas.geojson", "Point", "prestadores_astro", "prestadores", "punto = centroide comunal"),
    ("globeatnight", "Mediciones ciudadanas de brillo del cielo (Globe at Night)", "web/globeatnight_chile.geojson", "Point", "sqm_mag_arcsec2", "mag/arcsec²", "si falta, limiting_mag (0-7)"),
    ("meteoritos", "Meteoritos encontrados en Chile", "web/espacio_meteoritos_chile.geojson", "Point", "masa_g", "g", None),
    ("saa_comunas", "Anomalía del Atlántico Sur: campo magnético por comuna", "web/espacio_saa_comunas.geojson", "Point", "F_nT_550km", "nT", None),
    ("saa_isolineas", "Anomalía del Atlántico Sur: isolíneas", "web/espacio_saa_isolineas.geojson", "LineString", "F_nT", "nT", None),
    ("starlink_snapshot", "Starlink: posición sub-satelital (instantánea)", "web/espacio_starlink_snapshot.geojson", "Point", "elev_pachon_deg", "grados", None),
    ("satelites_cielo_chile", "Satélites sobre ciudades y observatorios (24 h)", "web/espacio_satelites_cielo_chile.json", "tabla", "starlink_distintos_sobre_30_en_la_hora", "satélites/hora", None),
    ("aurora_ovation", "Probabilidad de aurora austral (OVATION)", "web/espacio_aurora_ovation_sur.geojson", "Point", "prob_aurora_pct", "%", None),
    ("estaciones_terrenas", "Estaciones terrenas satelitales en Chile", "web/espacio_estaciones_terrenas.geojson", "Point", "operador", "categoría", None),
    ("clima_espacial", "Clima espacial (Kp, Dst, alertas NOAA SWPC)", "web/espacio_clima_espacial.json", "tabla", "kp", "índice Kp", None),
]
OVR = json.loads((ROOT / "manifest_overrides.json").read_text()) if (ROOT / "manifest_overrides.json").exists() else {}
capas = []
for i, n, f, g, c, u, nota in L:
    if not (ROOT / f).exists():
        continue
    d = {"id": i, "nombre": n, "archivo": f"data/cielo/{f}", "tipo_geom": g, "campo_color": c, "unidades": u}
    if nota:
        d["nota"] = nota
    d.update(OVR.get(i, {}))
    capas.append(d)
(ROOT / "manifest.json").write_text(json.dumps({"categoria": "cielo", "generado": "2026-12-05", "capas": capas}, ensure_ascii=False, indent=1))
print(len(capas), "capas")
