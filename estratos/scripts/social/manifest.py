"""Genera data/social/manifest.json con las capas web listas para el visor (solo las que existen).

Uso: python3 -I scripts/social/manifest.py
"""
import json
from pathlib import Path

R = Path(__file__).resolve().parents[2] / "data/social"

CAPAS = [
    # id, nombre, archivo web, geom, campo a colorear, unidades, descripción
    ("comunas_social", "Indicadores sociales por comuna", "web/comunas.geojson", "polygon", "censo_pct_viv_hacinadas", "%",
     "Tabla maestra: Censo 2024, agentes What If, Casen/SAE, CEAD, SINIM, electoral y conteos de servicios por CUT"),
    ("comunas_poblacion", "Población Censo 2024 por comuna", "web/comunas.geojson", "polygon", "censo_n_per", "personas", "INE Censo 2024"),
    ("comunas_densidad", "Densidad de población", "web/comunas.geojson", "polygon", "censo_densidad_hab_km2", "hab/km²", "Censo 2024 / área DPA"),
    ("comunas_nse_whatif", "NSE medio de los agentes What If", "web/comunas.geojson", "polygon", "whatif_nse_quintil_medio", "quintil 1-5", "Casen imputado sobre Censo"),
    ("zonas_censo_rm", "Zonas censales RM (Censo 2024)", "web/censo2024_zonas_rm.geojson", "polygon", "pct_viv_hacinadas", "%", "INE Censo 2024, zona censal urbana"),
    ("manzanas_censo_rm", "Manzanas RM (Censo 2024)", "web/censo2024_manzanas_rm.geojson", "polygon", "n_per", "personas", "INE Censo 2024, manzana (extruir por n_per o n_vp)"),
    ("osm_servicios_rm", "Comisarías, bomberos, bibliotecas y ferias RM (OSM)", "web/osm_rm_servicios_publicos.geojson", "point", "grupo", "categoría", "OpenStreetMap vía Overpass"),
    ("comunas_pobreza", "Pobreza por ingresos 2024 (SAE)", "web/comunas.geojson", "polygon", "pobreza_ingresos_2024_pct", "%", "MDSF, estimación de áreas pequeñas Casen 2024"),
    ("comunas_pobreza_multi", "Pobreza multidimensional 2024 (SAE)", "web/comunas.geojson", "polygon", "pobreza_multidimensional_2024_pct", "%", "MDSF SAE 2024"),
    ("comunas_delitos", "Casos policiales 2025 por 100 mil hab.", "web/comunas.geojson", "polygon", "delitos_total_tasa100k_2025", "casos/100k hab", "CEAD (taxonomía nueva, no DMCS)"),
    ("comunas_robos_violentos", "Robos violentos 2025 por 100 mil hab.", "web/comunas.geojson", "polygon", "delitos_robos_violentos_tasa100k_2025", "casos/100k hab", "CEAD"),
    ("comunas_areas_verdes", "Áreas verdes por habitante (SINIM 2024)", "web/comunas.geojson", "polygon", "m2_areas_verdes_por_hab_2024", "m²/hab", "SINIM, parques+plazas / población Censo 2024"),
    ("comunas_presupuesto", "Disponibilidad presupuestaria municipal por habitante", "web/comunas.geojson", "polygon", "disponibilidad_presupuestaria_por_hab_2024_mclp", "miles CLP/hab", "SINIM 2024"),
    ("comunas_kast_2025", "Kast 2ª vuelta 2025 (% válidos)", "web/comunas.geojson", "polygon", "pres2025_v2_kast_pct", "%", "SERVEL, cómputo preliminar"),
    ("comunas_pleb2022", "Rechazo plebiscito 2022", "web/comunas.geojson", "polygon", "pleb2022_rechazo_pct", "%", "SERVEL"),
    ("comunas_colegios", "Colegios por 10 mil hab.", "web/comunas.geojson", "polygon", "colegios_x10k", "por 10k hab", "MINEDUC 2026 / Censo 2024"),
    ("comunas_whatif_confianza", "Confianza en el gobierno (agentes What If)", "web/comunas.geojson", "polygon", "whatif_pct_confia_gobierno", "%", "CEP 96 imputada; no representativa por comuna"),
    ("establecimientos_educacion", "Establecimientos educacionales (MINEDUC)", "web/mineduc_establecimientos.geojson", "point", "matricula_total", "alumnos", "Directorio oficial MINEDUC 2026 (en funcionamiento)"),
    ("establecimientos_salud", "Establecimientos de salud (DEIS)", "web/deis_establecimientos_salud.geojson", "point", "nivel_atencion", "categoría", "DEIS MINSAL (vigentes)"),
    ("pois_overture", "Puntos de interés RM (Overture Places)", "web/overture_places_rm.geojson", "point", "grupo", "categoría", "Overture Maps places 2026-11-18.0, confianza >= 0,5"),
]

capas = []
for cid, nombre, archivo, geom, campo, unidades, desc in CAPAS:
    p = R / archivo
    if not p.exists():
        continue
    capas.append({"id": cid, "nombre": nombre, "archivo": f"data/social/{archivo}", "tipo_geom": geom, "campo_color": campo,
                  "unidades": unidades, "descripcion": desc, "mb": round(p.stat().st_size / 1e6, 2), "clave": "cut"})
# Capas web que dejaron los demás scripts y no están en la lista anterior.
conocidas = {c["archivo"] for c in capas}
for p in sorted((R / "web").glob("*")):
    a = f"data/social/web/{p.name}"
    if a not in conocidas and p.suffix in (".geojson", ".pmtiles"):
        capas.append({"id": p.stem, "nombre": p.stem.replace("_", " "), "archivo": a, "tipo_geom": "ver archivo", "campo_color": None,
                      "unidades": None, "descripcion": "ver CATALOGO.md", "mb": round(p.stat().st_size / 1e6, 2), "clave": "cut"})
(R / "manifest.json").write_text(json.dumps({"categoria": "social", "crs": "EPSG:4326", "capas": capas}, ensure_ascii=False, indent=1))
print(len(capas), "capas")
