"""Genera data/urbano/manifest.json y data/urbano/CATALOGO.md desde los GeoParquet/GeoJSON existentes.
Uso: uv run --with geopandas,pyarrow,pandas scripts/urbano/make_catalog.py
"""
import json
from datetime import date
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "data/urbano"
MINVU = "https://geoide.minvu.cl/server/rest/services"
OCUC = "https://services9.arcgis.com/kKJR3Qt68ohAWuet/arcgis/rest/services"
L_MINVU = "Datos abiertos MINVU (IDE MINVU, uso libre con atribución)"
L_OCUC = "ArcGIS Online público, Observatorio de Ciudades UC (citar fuente)"

# id: (nombre, fuente+url, licencia, cobertura, fecha, campos clave, uso en el track, geom, campo_color, unidades)
D = {
 "zonificacion_rm_altura": ("ZONIFICACIÓN RM UNIFICADA con altura máxima (PRC + PRMS donde no hay PRC; altura/densidad/constructibilidad OCUC por traslape)", "Derivado: scripts/urbano/zonificacion_altura.py (prc_rm_zonificacion + prms_uso_suelo + normativa_ams_densidad_altura)", "Mixta MINVU + OCUC", "51 comunas RM, 21.262 zonas; altura en 427 zonas de 16 comunas", "PRC vigente / normas ~2010", "cut, fuente_zona, zona, usos_permitidos, uso_simpl, altura_max_m, densidad_max_hab_ha, coef_constructibilidad, coef_ocupacion, fuente_altura, cobertura_altura, altura_nota", "Capa principal para módulos normativa y cielo-común", "polygon", "altura_max_m", "m"),
 "prc_rm_zonificacion": ("Zonificación Planes Reguladores Comunales RM (usos permitidos/prohibidos)", f"MINVU IDE {MINVU}/IPT/PRC_RM_Norte y PRC_RM_Sur (FeatureServer, 60 capas)", L_MINVU, "43 comunas RM (falta p.ej. Lampa, Tiltil, Buin, Calera de Tango, San José de Maipo, Vitacura/La Pintana/Peñaflor parciales)", "decretos 1989-2024, descarga 2026-12", "cut, zona, nombre_zona, usos_permitidos, usos_prohibidos, uso_simpl, tipo_doc/num_doc/fecha_publicacion", "Qué se puede construir dónde (usos); base para normativa vs realidad", "polygon", "uso_simpl", "categoría"),
 "prc_rm_riesgo_restriccion": ("Áreas de riesgo / restricción / ZCH de PRC RM", f"MINVU IDE {MINVU}/IPT/PRC_RM_*", L_MINVU, "12 comunas RM", "vigente 2026", "cut, capa, ZONA, NOM", "Riesgos e impacto en barrio", "polygon", "capa", "categoría"),
 "prc_rm_limite_urbano": ("Límite urbano PRC RM", f"MINVU IDE {MINVU}/IPT/PRC_RM_*/Limite_urbano", L_MINVU, "43 comunas RM", "vigente 2026", "cut", "Urbano vs rural", "polygon", None, None),
 "normativa_ams_densidad_altura": ("Normas urbanísticas PRC/PRMS: densidad, constructibilidad, ocupación, altura (AMS)", f"OCUC {OCUC}/Normativa_vigente_PRMS_junto_las_manzanas_próximas_al_metro", L_OCUC, "25 comunas Gran Santiago, 633 zonas (entorno Metro)", "base ECO ~2010 (desactualizada en parte, ver chequeo_vigencia)", "cut, cod_prc, densidad_max_hab_ha, coef_constructibilidad_viv, coef_ocupacion_viv, altura_max_m", "ÚNICA fuente abierta hallada con altura/densidad/constructibilidad; cruce normativa vs altura real", "polygon", "altura_max_m", "m"),
 "prms_uso_suelo": ("PRMS: zonificación de uso de suelo metropolitano", f"MINVU IDE {MINVU}/IPT/PRMS/FeatureServer/5", L_MINVU, "RM (51 comunas)", "PRMS 1994 + modificaciones", "cut, zona, uso_preferente, usos_permitidos, norma, SUP_HA", "Normativa intercomunal", "polygon", "uso_preferente", "categoría"),
 "prms_riesgo": ("PRMS: áreas de riesgo", f"MINVU IDE {MINVU}/IPT/PRMS/FeatureServer/3", L_MINVU, "RM", "vigente", "cut + atributos PRMS", "Riesgo", "polygon", None, None),
 "prms_riesgo_quebradas": ("PRMS: quebradas (riesgo, líneas)", f"MINVU IDE {MINVU}/IPT/PRMS/FeatureServer/2", L_MINVU, "RM", "vigente", "cut", "Riesgo", "line", None, None),
 "prms_rural": ("PRMS: área rural", f"MINVU IDE {MINVU}/IPT/PRMS/FeatureServer/4", L_MINVU, "RM", "vigente", "cut", "Normativa", "polygon", None, None),
 "prms_lu": ("PRMS: límite urbano", f"MINVU IDE {MINVU}/IPT/PRMS/FeatureServer/6", L_MINVU, "RM", "vigente", "cut", "Urbano vs rural", "polygon", None, None),
 "prms_resguardo_poligono": ("PRMS: resguardo infraestructura (polígonos)", f"MINVU IDE {MINVU}/IPT/PRMS/FeatureServer/1", L_MINVU, "RM", "vigente", "cut", "Restricciones", "polygon", None, None),
 "prms_resguardo_linea": ("PRMS: resguardo infraestructura (líneas)", f"MINVU IDE {MINVU}/IPT/PRMS/FeatureServer/0", L_MINVU, "RM", "vigente", "cut", "Restricciones", "line", None, None),
 "prms_2010": ("PRMS 2010 (versión OCUC)", f"OCUC {OCUC}/Plan_Regulador_Metropolitano_de_Santiago_(2010)", L_OCUC, "RM", "2010", "cut + atributos", "Normativa histórica", "polygon", None, None),
 "ipt_patrimonio_zch": ("Zonas de Conservación Histórica (IPT)", f"MINVU IDE {MINVU}/IPT/Patrimonio/FeatureServer/1", L_MINVU, "Nacional (72 comunas)", "vigente", "cut, ZONA, NOM, decreto", "Protección patrimonial", "polygon", None, None),
 "ipt_patrimonio_ich": ("Inmuebles de Conservación Histórica (IPT)", f"MINVU IDE {MINVU}/IPT/Patrimonio/FeatureServer/0", L_MINVU, "Nacional (101 comunas)", "vigente", "cut, NOM", "Protección patrimonial", "polygon", None, None),
 "cmn_monumentos_poligonos": ("Monumentos Nacionales oficiales CMN (polígonos: MH, ZT, SN)", "CMN ArcGIS https://services2.arcgis.com/mQ0T5ijzGExuCc9o/arcgis/rest/services/Polígonos_Oficiales_Monumentos_Nacionales_1/FeatureServer/0", "CMN, público", "Nacional", "vigente 2026", "cut, CODIGO, NOMBRE, CATEGORIA, NUM_DEC, FCH_DEC, URL_DEC", "Zonas típicas/monumentos: protección", "polygon", "CATEGORIA", "categoría"),
 "cmn_monumentos_puntos": ("Monumentos Nacionales oficiales CMN (puntos)", "CMN ArcGIS .../Puntos_Oficiales_Monumentos_Nacionales_(Vista)/FeatureServer/0", "CMN, público", "Nacional", "vigente 2026", "cut, CODIGO, NOMBRE, CATEGORIA", "Patrimonio", "point", "CATEGORIA", "categoría"),
 "campamentos_2026": ("Catastro de campamentos MINVU (capa 'Catastro 2026')", f"MINVU IDE {MINVU}/Catastros/Catastros_campamentos/FeatureServer/1", L_MINVU, "Nacional", "2026", "cut, NOM, HOGARESCAT, SUPERFIC_1, PROPIEDADD, ESTRATEGIA", "Asentamientos precarios", "polygon", "HOGARESCAT", "hogares"),
 "campamentos_2024": ("Catastro de campamentos MINVU 2024", f"MINVU IDE {MINVU}/Catastros/Catastros_campamentos/FeatureServer/2", L_MINVU, "Nacional", "2024", "cut, NOM, hogares", "Asentamientos precarios", "polygon", None, "hogares"),
 "deficit_cualitativo_comunal": ("Déficit habitacional cualitativo por comuna (Censo 2024) + polígonos comunales", f"MINVU IDE {MINVU}/Otros/Map/FeatureServer/1", L_MINVU, "Nacional 345 comunas", "Censo 2024", "cut, viviendas, deficit_cualitativo_viv, deficit_cualitativo_pct", "Déficit habitacional; también referencia comunal", "polygon", "deficit_cualitativo_pct", "%"),
 "permisos_edificacion_2010_2018_rm": ("Permisos de edificación georreferenciados RM 2010-2018 (INE geocodificado)", f"OCUC {OCUC}/Permisos_edificacion_2010_2018/FeatureServer/0", L_OCUC, "RM 44 comunas (nacional en permisos_edificacion_2010_2018.parquet, 98.825)", "2010-2018", "cut, anio, unidades, destino, uso, pisos, superficie_m2", "Dónde y cuánto se construye", "point", "pisos", "pisos"),
 "permisos_edificacion_grandes_2015_2022": ("Permisos de edificación de proyectos grandes con rol SII (polígonos)", "geoinmobiliaria ArcGIS https://services6.arcgis.com/JSnebVJOiF6K3DXF/arcgis/rest/services/Permisos_edificacion_Junio_2022/FeatureServer/0", "ArcGIS público (fuente secundaria, verificar)", "27 comunas, mayoría Gran Santiago", "2015-jun 2022", "cut, rol_sii, titular, viviendas, pisos, m2_construidos, destino1", "Proyectos inmobiliarios concretos (altura, viviendas)", "polygon", "pisos", "pisos"),
 "seia_proyectos_aprobados": ("Proyectos aprobados SEIA 1996-2024 (espejo, NO incluye RM)", "andesdelsurlab ArcGIS https://services3.arcgis.com/WVBPIs5P5P9qvbbo/arcgis/rest/services/Proyectos_aprobados_en_el_SEIA_1996_a_2024/FeatureServer/0", "ArcGIS público (copia de SEIA)", "Regiones del sur (35 comunas), sin RM", "1996-2024", "cut, NOMBRE, TIPO, TIPOLOGIA, inversion_musd, SECTOR, fecha_calificacion", "Proyectos con RCA (parcial)", "point", "inversion_musd", "MMUSD"),
 "mop_concesiones_rca_poligonos": ("Obras concesionadas MOP con RCA (polígonos)", "CCOP SIT Ministerial https://services3.arcgis.com/aSoEm9TBK2shtWjP/arcgis/rest/services/RCA_POL/FeatureServer/0", "ArcGIS público MOP", "Nacional 51 obras", "2024", "cut, NOM_PRO_SE, TIPO_SEA, INVER_DOLA, ETAPA, MANDANTE", "Infraestructura pública mayor", "polygon", "INVER_DOLA", "USD"),
 "icvu_2023": ("ICVU 2023 Índice de Calidad de Vida Urbana (CChC/OCUC)", f"OCUC {OCUC}/ICVU2023/FeatureServer/0", L_OCUC, "99 comunas >50 mil hab", "2023", "cut, ICVU_2023, CON_LAB, AMB_NEG, CON_SOC, CON_MOV, SAL_AMB, VIV_EN", "Calidad de vida comunal (sponsor CChC)", "polygon", "ICVU_2023", "índice 0-100"),
 "icvu_2011_2020": ("ICVU 2011 y 2020 por dimensión", f"OCUC {OCUC}/ICVU_FINAL_2020_2011_AUC/FeatureServer/0", L_OCUC, "99 comunas", "2011, 2020", "cut, ICVU2011, ICVU2020 + dimensiones", "Evolución calidad de vida", "polygon", "ICVU2020", "índice 0-100"),
 "siedu_indicadores_comuna": ("SIEDU indicadores urbanos (último año por indicador, ancho)", "INE https://services5.arcgis.com/hUyD8u3TeZLKPe4T/arcgis/rest/services/BBDD_SIEDU_CONSOLIDADO_FINAL/FeatureServer/2", "INE/CNDU, público", "117 comunas urbanas", "2018-2022", "cut + columnas por COD_INDICADOR (ver siedu_diccionario.json)", "Estándares de desarrollo urbano", "polygon", "BPU_20", "según indicador"),
 "vivienda_social_1936_2013": ("Vivienda social en Chile 1936-2013", f"OCUC {OCUC}/Vivienda_Social_en_Chile_de_1936_a_2013", L_OCUC, "Nacional", "1936-2013", "cut + atributos", "Historia de política habitacional", None, None, None),
 "quiero_mi_barrio_gran_santiago": ("Programa Quiero Mi Barrio Gran Santiago", f"OCUC {OCUC}/Programa_Quiero_Mi_Barrio_Gran_Santiago", L_OCUC, "Gran Santiago", "s/f", "cut", "Inversión de barrio", None, None, None),
 "densidad_viviendas_ams_2016": ("Densidad de viviendas AMS 2016", f"OCUC {OCUC}/Densidad_Viviendas_Santiago_2016", L_OCUC, "AMS", "2016", "cut", "Densidad real vs normativa", "polygon", None, "viv/ha"),
 "limite_urbano_prc": ("Límites urbanos de PRC (nacional)", f"MINVU IDE {MINVU}/IPT/Limites_Urbanos/FeatureServer/0", L_MINVU, "Nacional", "vigente", "cut + decreto", "Urbano vs rural", "polygon", None, None),
 "limite_urbano_prms": ("Límite urbano PRMS", f"MINVU IDE {MINVU}/IPT/Limites_Urbanos/FeatureServer/2", L_MINVU, "RM", "vigente", "cut", "Urbano vs rural", "polygon", None, None),
 "ipt_area_riesgo_prc": ("Áreas de riesgo de PRC (nacional)", f"MINVU IDE {MINVU}/IPT/IPT_AREA_RIESGO/FeatureServer/0", L_MINVU, "Nacional", "vigente", "cut, tipo de riesgo", "Riesgos normados", "polygon", None, None),
 "areas_verdes_ipt": ("Áreas verdes de IPT", f"MINVU IDE {MINVU}/IPT/Áreas_verdes_IPT/FeatureServer/0", L_MINVU, "Nacional", "vigente", "cut", "Áreas verdes normadas", "polygon", None, None),
 "condominios_sociales": ("Catastro de condominios sociales MINVU", f"MINVU IDE {MINVU}/Catastros/Catastro_de_condominios_sociales/FeatureServer/0", L_MINVU, "Nacional", "vigente", "cut, VIV_TOT, BLOQUES, AGNO_P_EDIF, ASBESTO", "Stock de vivienda social en altura, regeneración", "polygon", "VIV_TOT", "viviendas"),
 "viviendas_sociales_catastro": ("Catastro Nacional de Viviendas Sociales", f"MINVU IDE {MINVU}/Catastros/Catastro_Nacional_Viviendas_Sociales/FeatureServer/0", L_MINVU, "Nacional 5.424 conjuntos", "vigente", "cut, Total_viviendas, A_PER_ED, Asbesto_cemento", "Stock de vivienda social", "polygon", "Total_viviendas", "viviendas"),
 "barrios_historicos_pqmb": ("Barrios del Programa Quiero Mi Barrio (MINVU)", f"MINVU IDE {MINVU}/Planes_Programas/Barrios_Historicos/FeatureServer/0", L_MINVU, "Nacional", "histórico", "cut", "Inversión de barrio", "polygon", None, None),
}
TABLAS = {
 "mercado/sii_avaluos_comuna": ("Avalúos fiscales SII por comuna (predios, avalúo total/exento, agrícola/no agrícola, contribuciones)", "SII https://www.sii.cl/sobre_el_sii/estadisticas/estadisticas_bienes_raices_por_comuna.html (csv/ebbrrc_1..16.csv)", "Nacional 345 comunas, 2º sem 2026"),
 "mercado/ine_permisos_comuna": ("Permisos de edificación INE por comuna (permisos, viviendas, m2)", "INE Base Edificación https://www.ine.gob.cl/estadisticas-por-tema/industria-energia-y-construccion/permisos-de-edificacion (base-edificación-AAAA.zip)", "Nacional 343 comunas; 2019, 2020, 2022, 2023, 2024 (falta 2021: descarga INE muy lenta; 2019 cuenta más permisos, revisar esquema)"),
 "cruce_permisos_vs_altura_normativa": ("CRUCE: permisos RM 2010-2018 (pisos×2,6 m) vs altura máxima normativa OCUC", "scripts/urbano/cruce_altura.py", "555 permisos en 25 comunas"),
 "permisos_edificacion_2010_2018": ("Permisos de edificación georreferenciados nacional 2010-2018 (solo parquet)", "OCUC Permisos_edificacion_2010_2018", "nacional 123 comunas"),
 "siedu_indicadores_largo": ("SIEDU formato largo (comuna x indicador x año)", "INE BBDD_SIEDU_CONSOLIDADO_FINAL capa 2", "117 comunas"),
 "mop_concesiones_contratos": ("Contratos adjudicados Concesiones MOP 1993-2026 (tabla)", "datos.gob.cl DGC https://datos.gob.cl/dataset/contratos-adjudicados-concesiones-de-infraestructura-publica-01-01-1993-10-07-2026 (CC0)", "Nacional"),
}
NO = [
 ("SEIA oficial (todos los proyectos, estado, inversión)", "https://seia.sea.gob.cl/busqueda/buscarProyectoResumen.php", "Protegido por un desafío anti-bot (JS ofuscado); no se eludió. Alternativa: pedir export al SEA o usar navegador manual; espejos ArcGIS parciales (Atacama IDE_GOREATACAMA, Coquimbo TerrenoIII)."),
 ("PRC_Metropolitana (MINVU consolidado RM)", f"{MINVU}/IPT/PRC_Metropolitana/FeatureServer", "Token requerido (499). Se usó PRC_RM_Norte/Sur, que son públicos."),
 ("Indicadores SIEDU en IDE MINVU", f"{MINVU}/Informacion_Externa/Indicadores_SIEDU/FeatureServer", "Token requerido; se usó la capa INE."),
 ("Permisos de edificación INE georreferenciados 2023-2024 (Sistema_PE)", "https://geodatos.ine.cl/server/rest/services/Geografia/Sistema_PE/FeatureServer/0", "Token requerido. Pedir al INE o usar tabulados en https://www.ine.gob.cl/estadisticas/economia/edificacion-y-construccion/permisos-de-edificacion"),
 ("Permisos de edificación SERVIU RM", "https://services5.arcgis.com/PlpnQOhdBXGD4BOq/arcgis/rest/services/Permisos_de_edificacion/FeatureServer", "Token requerido."),
 ("Banco Integrado de Proyectos (BIP, MDSF)", "https://bip.mideso.cl / datos.gob.cl dataset 1709 (solo 2006-2013 xlsx)", "Sin API pública vigente; datos.gob.cl solo tiene 2006-2013. Pendiente."),
 ("Inversión histórica MOP 2010-2022 (xls)", "https://datos.gob.cl/dataset/104d1ebf-4d1b-4c3d-af9e-e85e5bbf1fc9", "Descargado en raw/mop/ (17 MB), sin procesar por tiempo."),
 ("Altura/densidad normativa vigente completa por PRC", "Ordenanzas PRC (PDF) en sitios municipales / Observatorio Urbano MINVU", "Las capas MINVU solo traen usos; normas numéricas están en PDFs de ordenanza. Solo se halló la base OCUC/ECO 2010 (25 comunas)."),
 ("Avalúos SII por destino (habitacional/no habitacional) a nivel comunal", "https://www.sii.cl/sobre_el_sii/estadisticas/ebbrrn_bbrr_por_destino.html", "SII solo publica destino a nivel nacional; por comuna solo agrícola/no agrícola (ya en mercado/sii_avaluos_comuna)."),
 ("CChC: informes MACh, precios de vivienda", "https://cchc.cl/centro-de-informacion", "Publicaciones PDF, sin datos estructurados abiertos. ICVU sí se obtuvo (OCUC)."),
 ("Déficit habitacional cuantitativo Censo 2024", f"{MINVU}/Hosted/Deficit_habitacional_2024/FeatureServer", "Token requerido (499)."),
 ("Áreas verdes MINVU-INE 2023 (18.173) / Continuo de Construcciones Urbanas 1993-2019", f"{MINVU}/Catastros/Áreas_Verdes_MINVU_INE_2023 y {MINVU}/Otros/CCU_1993_2019", "Públicos; no descargados por tiempo (servidor MINVU lento). Siguiente prioridad."),
]


def main():
    man, rows = [], []
    for did, (nom, src, lic, cob, fecha, campos, uso, geom, color, un) in D.items():
        pq = OUT / f"{did}.parquet"
        if not pq.exists():
            continue
        n = len(pd.read_parquet(pq, columns=["cut"]) if "cut" in pd.read_parquet(pq).columns else pd.read_parquet(pq))
        web = OUT / "web" / f"{did}.geojson"
        rows.append(f"| {did} — {nom} | {src} | {lic} | {cob} | {fecha} | `{did}.parquet`, `web/{did}.geojson` ({web.stat().st_size/1e6:.1f} MB) | {n} | {campos} | {uso} |" if web.exists()
                    else f"| {did} — {nom} | {src} | {lic} | {cob} | {fecha} | `{did}.parquet` | {n} | {campos} | {uso} |")
        if web.exists():
            g = geom
            if g is None:
                import geopandas as gpd
                t = gpd.read_parquet(pq).geom_type.mode()[0].lower()
                g = "point" if "point" in t else "line" if "line" in t else "polygon"
            man.append({"id": did, "nombre": nom, "archivo": f"data/urbano/web/{did}.geojson", "parquet": f"data/urbano/{did}.parquet",
                        "tipo_geom": g, "campo_color": color, "unidades": un, "clave": "cut", "filas": n})
    for did, (nom, src, cob) in TABLAS.items():
        pq = OUT / f"{did}.parquet"
        if pq.exists():
            rows.append(f"| {did} — {nom} | {src} | ver fuente | {cob} | | `{did}.parquet` (tabla) | {len(pd.read_parquet(pq))} | cut | |")
    pm = {"normativa_rm": ("Normativa RM (multi-capa: zonificacion_altura, prms_uso_suelo, normas_densidad_altura, prc_riesgo, prms_riesgo, zch, monumentos)", "polygon", "uso_simpl / altura_max_m"),
          "permisos_edificacion_rm": ("Permisos de edificación RM 2010-2018 (capa permisos)", "point", "pisos"),
          "densidad_viviendas_ams_2016": ("Densidad de viviendas AMS 2016 (capa densidad)", "polygon", None)}
    for k, (nom, g, c) in pm.items():
        f = OUT / "web" / f"{k}.pmtiles"
        if f.exists():
            man.append({"id": k + "_pmtiles", "nombre": nom, "archivo": f"data/urbano/web/{k}.pmtiles", "formato": "pmtiles", "tipo_geom": g, "campo_color": c, "clave": "cut"})
            rows.append(f"| {k}.pmtiles — {nom} | derivado (scripts/urbano/tiles.sh) | según capas | RM | | `web/{k}.pmtiles` ({f.stat().st_size/1e6:.1f} MB) | | | Visor 3D/web |")
    (OUT / "manifest.json").write_text(json.dumps({"categoria": "urbano", "generado": str(date.today()), "capas": man}, ensure_ascii=False, indent=1))
    md = [f"# Catálogo data/urbano (generado {date.today()} por scripts/urbano/make_catalog.py)", "",
          "Clave territorial: `cut` (5 dígitos, string) asignado por código de comuna, nombre normalizado o punto representativo dentro de la comuna "
          "(referencia: polígonos comunales MINVU de deficit_cualitativo_comunal, 345 comunas). `comuna_cut` = nombre oficial. Todo en EPSG:4326.",
          "Web: GeoJSON simplificado (<20 MB) por capa, y PMTiles (tippecanoe en docker, scripts/urbano/tiles.sh) para normativa RM multi-capa, permisos y densidad.", "",
          "Scripts: `arcgis_dl.py` (descarga ArcGIS REST paginada por objectIds, ~1 req/s), `capas_*.json` (listas de capas), `process.py` (normaliza a GeoParquet + web), `qa.py`, `make_catalog.py`.", "",
          "## Listos", "", "| dataset | fuente + URL | licencia | cobertura | fecha | archivo | filas | campos clave | para qué sirve |", "|---|---|---|---|---|---|---|---|---|", *rows, "",
          "## Encontrado pero no bajado / bloqueado", "", "| dataset | URL | por qué |", "|---|---|---|", *[f"| {a} | {b} | {c} |" for a, b, c in NO], "",
          "## Notas de calidad", "",
          "- PRC MINVU trae solo usos permitidos/prohibidos (texto); `uso_simpl` es una clasificación heurística por palabras clave para colorear, no oficial.",
          "- La Pintana y Peñaflor tienen 1 polígono en la capa MINVU (cobertura pobre); Lo Espejo, San Ramón y Quilicura pocas zonas.",
          "- normativa_ams_densidad_altura viene de una base de ~2010 (ECO/OCUC); `chequeo_vigencia` marca zonas desactualizadas. Valores -99 → nulo.",
          "- zonificacion_rm_altura: `altura_max_m` solo existe donde una zona OCUC/ECO cubre >=50% de la zona PRC (427 de 21.262; 16 comunas, sobre todo entorno Metro). El resto queda nulo: la altura vigente de cada PRC está en las ordenanzas PDF, no en datos abiertos. Altura 0 en la fuente se interpreta como 'sin altura fija (rasantes)' y queda nula con `altura_nota`.",
          "- cruce_permisos_vs_altura_normativa: 555 permisos 2010-2018 dentro de zonas con altura normada; 20% superan la altura (pisos×2,6 m), con Ñuñoa 71%, Providencia 46%, La Florida 28%, Las Condes 27%. Indica normas desactualizadas o beneficios (conjunto armónico, fusión predial).",
          "- seia_proyectos_aprobados es un espejo de terceros sin la RM; no usar como SEIA completo.",
          "- permisos_edificacion_grandes_2015_2022 es una capa de terceros (geoinmobiliaria) con roles SII: útil pero verificar.",
          ]
    (OUT / "CATALOGO.md").write_text("\n".join(md) + "\n")
    print(len(man), "capas en manifest;", len(rows), "filas en catálogo")


main()
