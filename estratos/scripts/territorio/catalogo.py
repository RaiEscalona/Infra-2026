"""Genera data/territorio/CATALOGO.md con conteos reales de cada GeoParquet. Uso: uv run --with pyarrow scripts/territorio/catalogo.py"""
import json
from pathlib import Path

import pyarrow.parquet as pq

ROOT = Path(__file__).resolve().parents[2]
T = ROOT / "data/territorio"
SG = "https://services1.arcgis.com/OyjvVdFTl5hfSdX3/arcgis/rest/services"
CI = "https://esri.ciren.cl/server/rest/services"
MOP = "https://rest-sit.mop.gob.cl/arcgis/rest/services"
LIC_PUB = "Dato público del Estado de Chile (Ley 20.285); citar fuente"

# archivo: (nombre, fuente+URL, licencia, cobertura, fecha, campos clave, para qué sirve)
D = {
 "relaves.parquet": ("Catastro Nacional de Depósitos de Relaves 2026 (puntos)", f"SERNAGEOMIN, {SG}/Catastro_Relaves_Dashboard/FeatureServer/30 (visor https://www.sernageomin.cl/catastro-relaves.html)", LIC_PUB, "Chile", "2026", "id_relave, estado (ACTIVO/INACTIVO/ABANDONADO…), recurso, ton_autorizado, cut", "Riesgo tóxico/geotécnico cerca de barrios; cruce con escuelas"),
 "relaves_poligonos.parquet": ("Huella de los depósitos de relaves", f"SERNAGEOMIN, {SG}/Catastro_Relaves_Dashboard/FeatureServer/31", LIC_PUB, "Chile", "2026", "id_relave, estado, cut", "Superficie real del depósito en el visor 3D"),
 "relaves_geoquimica.parquet": ("Geoquímica de relaves (55 elementos, muestras)", f"SERNAGEOMIN, {SG}/GQ_RELAVES_UNIFICADA2/FeatureServer/0", LIC_PUB, "Chile", "2020-2026", "con_as, con_pb, con_cu, con_hg… (ppm), por_* (%)", "Qué metales hay en cada relave (As, Pb, Hg) y potencial de tierras raras"),
 "instalaciones_mineras.parquet": ("Instalaciones mineras catastradas", f"SERNAGEOMIN, {SG}/INSTALACIONES_MINERAS_20251126/FeatureServer/0", LIC_PUB, "Chile", "2025-11-26", "faena, tipo_instalacion, recurso, estado, cut", "Faenas, plantas, botaderos, rajos: presión minera por comuna"),
 "pasivos_ambientales_mineros.parquet": ("Pasivos ambientales mineros con riesgo AHP", f"SERNAGEOMIN, {SG}/Pasivos_Ambientales_Mineros/FeatureServer/0", LIC_PUB, "Chile", "2024-2026", "nivel_riesgo, pct_riesgo_normalizado, localidad_mas_cercana, distancia_a_localidad (km), cut", "Faenas abandonadas y su riesgo para localidades"),
 "minerales_criticos_depositos.parquet": ("Depósitos de minerales críticos", f"SERNAGEOMIN, {SG}/Minerales_Criticos_Chile/FeatureServer/0", LIC_PUB, "Chile", "2026", "MINERALES_CRITICOS, ESTADO_DEPOSITO, cut", "Litio, cobalto, tierras raras: transición energética y territorio"),
 "comunas_fondo_mineras.parquet": ("Comunas del Fondo de Comunas Mineras (indicador de actividad minera)", f"SERNAGEOMIN, {SG}/Indicador_De_Actividad_Minera_Y_Fondo_De_Comunas_Mineras_2025_vista/FeatureServer/1", LIC_PUB, "45 comunas", "2025 (entrega 2026)", "N_REL, N_YAC, SUBIN_IMP_*, cut", "Royalty minero que llega a comunas (Ley 21.591)"),
 "propiedad_minera.parquet": ("Concesiones mineras (Propiedad Minera)", f"SERNAGEOMIN, {SG}/PM_CHILE_0804202/FeatureServer/0 (geometría generalizada ~30 m)", LIC_PUB, "Chile", "2025-04-08", "rol, concesion, titular, hectareas, estado_rol, cut (centroide)", "Dónde el subsuelo ya tiene dueño minero vs. expansión urbana"),
 "geologia_1m.parquet": ("Mapa Geológico de Chile 1:1.000.000 (SERNAGEOMIN 2003)", "Copia pública en ArcGIS Online: https://services1.arcgis.com/Jv4ezovgAQ6StsZU/arcgis/rest/services/Mapa_Geologico_de_Chile/FeatureServer/0 (original SERNAGEOMIN, Publ. Geol. Digital N°4)", "SERNAGEOMIN; copia de terceros, verificar con original", "Chile", "2003", "geo (código unidad), composicio, era, periodo, area_ha, cut (punto repr.; nulos=mar/lagos)", "Sustrato: rocas vs. sedimentos (amplificación sísmica, acuíferos)"),
 "geologia_hoja_santiago.parquet": ("Geología Hoja Santiago (detalle)", "Compilación Stanford en ArcGIS Online: https://services.arcgis.com/7CRlmWNEbeCqEJ6a/arcgis/rest/services/Chile_Geology/FeatureServer/509 (origen cartas SERNAGEOMIN)", "Verificar con SERNAGEOMIN", "Santiago", "s/f", "ver columnas", "Geología de mayor detalle para el Gran Santiago"),
 "geologia_10k_sngm.parquet": ("Geología 1:10.000 SERNAGEOMIN (sector)", f"SERNAGEOMIN, {SG}/Geolog%C3%ADa_10k/FeatureServer/0", LIC_PUB, "sector puntual", "s/f", "UNIDAD, Cod, cut", "Detalle local"),
 "suelos_capacidad_uso_ciren.parquet": ("Capacidad de uso del suelo, estudios agrológicos CIREN (clases I-VIII)", f"CIREN, {CI}/ESTUDIO_AGROLOGICO_SUELOS/FeatureServer/0..11 (geometría generalizada ~8 m)", "CIREN/IDE Minagri, uso con cita", "Atacama a Aysén (zonas con estudio)", "2010-2020 según región", "clase (I..VIII, N.C.), clase_num, agricola_I_III, area_ha, estudio, cut", "Suelo agrícola de alto valor amenazado por la ciudad"),
 "suelos_capacidad_uso_por_comuna.parquet": ("Hectáreas por clase de capacidad de uso y comuna", "Derivado de suelos_capacidad_uso_ciren", "idem", "idem", "idem", "cut, ha_clase_*, ha_I_III", "Indicador comunal de suelo agrícola"),
 "uso_suelo_conaf_2001_2019.parquet": ("Catastro de uso de suelo y vegetación CONAF, cambio 2001→2019", f"CONAF vía IDE Minagri, {CI}/IDEMINAGRI/USO_DE_LA_TIERRA_CUT_CONAF/MapServer/6 (RM) y /5 (Valparaíso)", "CONAF, uso con cita", "RM y Valparaíso", "2001-2019", "uso_ipcc01, uso_ipcc19, des_uso_*, agro_a_urbano, nuevo_urbano, sup_ha, cut", "Expansión urbana medida sobre el catastro oficial"),
 "censo_agropecuario_2021_por_comuna.parquet": ("VIII Censo Agropecuario y Forestal 2021 (agregado de distrito a comuna)", f"INE/ODEPA vía IDE Minagri, {CI}/IDEMINAGRI/CENSO_AGROPECUARIO_MINIS_INSTI/FeatureServer (capas cc_*)", "INE/ODEPA, uso con cita", "Chile", "2021", "cut, riego__sup_riego, riego__goteo, frutales_mayores__*, vinas__*, bovinos__* …", "Economía agrícola comunal (riego, frutales, ganado)"),
 "dga_escasez_hidrica.parquet": ("Decretos de escasez hídrica", f"DGA, {MOP}/DGA/Decretos_Escasez_Hidrica/MapServer/0", LIC_PUB, "Chile", "2008-2026", "NUM_DECRETO, FECHA_DECRETO, ANO_DECRETO, VIGENTE, cut", "Sequía administrativa por comuna"),
 "dga_red_hidrometrica.parquet": ("Red hidrométrica DGA (fluviométricas, pozos, meteorológicas, calidad)", f"DGA, {MOP}/DGA/Red_Hidrometrica/MapServer/0", LIC_PUB, "Chile", "2022+", "COD_BNA, TIPO_ESTACION, VIGENCIA, cut", "Dónde se mide el agua; enlace a series DGA por COD_BNA"),
 "dga_agotamiento.parquet": ("Declaraciones de agotamiento de cauces", f"DGA, {MOP}/DGA/Declaracion_de_Agotamiento/MapServer/0", LIC_PUB, "Chile", "vigente", "—", "Ríos sin agua disponible para nuevos derechos"),
 "dga_restriccion_prohibicion.parquet": ("Áreas de restricción y zonas de prohibición de acuíferos", f"DGA, {MOP}/DGA/Areas_de_Restriccion_y_Zonas_de_Prohibicion/MapServer/0", LIC_PUB, "Chile", "vigente", "—", "Acuíferos sobreexplotados"),
 "dga_acuiferos_protegidos.parquet": ("Acuíferos que alimentan vegas y bofedales (protegidos)", f"DGA, {MOP}/DGA/Acuiferos_Protegidos/MapServer/0", LIC_PUB, "Norte", "vigente", "—", "Humedales altoandinos vs. minería"),
 "dga_caudales_reserva.parquet": ("Decretos de caudales de reserva", f"DGA, {MOP}/DGA/Decretos_Caudales_de_Reserva/MapServer/0", LIC_PUB, "Chile", "vigente", "—", "Agua reservada para consumo humano"),
 "apr.parquet": ("Agua Potable Rural (APR)", f"MOP-DOH, {MOP}/DOH/APR/MapServer/0", LIC_PUB, "Chile", "vigente", "ver columnas, cut", "Ruralidad y vulnerabilidad hídrica"),
 "ssr_ley20998.parquet": ("Servicios Sanitarios Rurales (Ley 20.998)", f"MOP-DOH, {MOP}/DOH/SSR_Clasificados_Ley_20998/MapServer/0", LIC_PUB, "Chile", "vigente", "ver columnas, cut", "Idem"),
 "embalses.parquet": ("Catastro de embalses", f"MOP-DOH, {MOP}/DOH/Embalses/MapServer/0", LIC_PUB, "Chile", "vigente", "ver columnas, cut", "Infraestructura hídrica"),
 "derechos_agua.parquet": ("Derechos de aprovechamiento de aguas concedidos (DGA)", "DGA, xls regionales https://dga.mop.gob.cl/uploads/sites/13/2026/11/Derechos_Concedidos_<REGION>_Region.xls", LIC_PUB, "Regiones descargadas al cierre (ver campo region y manifest.regiones); el resto quedó pendiente por lentitud del servidor DGA", "2026-11", "naturaleza, uso, tipo_derecho, caudal_ls (convertido desde l/s, m3/s, m3/año…; NaN si unidad = acciones/regadores), coord_ok (UTM PSAD56/SAD69/WGS84 → WGS84), cut (punto o nombre de comuna)", "Quién tiene el agua y dónde"),
 "cuencas_bna.parquet": ("Cuencas hidrográficas BNA", "DGA, https://dga.mop.gob.cl/uploads/sites/13/2025/02/Cuencas_BNA.zip", LIC_PUB, "Chile", "2025", "COD_CUEN, NOM_CUEN, cut (punto repr.)", "Unidad natural del agua para cruzar con comunas"),
 "subcuencas_bna.parquet": ("Subcuencas BNA", "DGA, https://dga.mop.gob.cl/uploads/sites/13/2024/07/SubcuencasBNA.zip", LIC_PUB, "Chile", "2024", "COD_SUBC, NOM_SUBC", "Idem, más detalle"),
 "glaciares_2022.parquet": ("Inventario Público de Glaciares 2022", "DGA, https://dga.mop.gob.cl/uploads/sites/13/2024/07/Inventario-Publico-de-Glaciares-2022-v2.zip", LIC_PUB, "Chile", "2022", "ver columnas", "Reserva hídrica de las ciudades; glaciares vs. minería"),
 "energia_plantas_osm.parquet": ("Centrales de generación eléctrica (OSM)", "OpenStreetMap vía Overpass (power=plant)", "ODbL (OSM)", "Chile", "2026-12", "name, plant_source, plant_output_mw, operator, cut", "Matriz energética en el territorio (solar en Atacama)"),
 "energia_lineas_osm.parquet": ("Líneas de transmisión ≥66 kV (OSM)", "OpenStreetMap vía Overpass (power=line)", "ODbL (OSM)", "Chile", "2026-12", "voltage, operator, name", "Corredores de transmisión"),
 "cruce_relaves_escuelas.parquet": ("CRUCE: relaves vs. escuelas y población", "Derivado: relaves + data/social/servicios/mineduc_establecimientos + data/base/manzanas_censo2024 (solo regiones 05, 08, 13)", "Derivado", "Chile", "2026", "escuelas_1/2/5km, matricula_*km, dist_escuela_m, poblacion_manzanas_2/5km (parcial)", "Exposición escolar a relaves"),
 "cruce_suelo_agricola_urbanizado_por_comuna.parquet": ("CRUCE: suelo clase I-III urbanizado 2001→2019", "Derivado: CIREN capacidad de uso × CONAF uso 2001/2019", "Derivado", "RM y Valparaíso", "2001-2019", "ha_I_III_estudio, ha_I_III_urbanizado_2001_2019, pct_I_III_perdido_2001_2019, cut", "Pérdida de suelo agrícola por expansión urbana"),
 "cruce_suelo_I_III_urbanizado_2001_2019.parquet": ("CRUCE: polígonos de suelo I-III urbanizado 2001→2019", "Derivado", "Derivado", "RM y Valparaíso", "2001-2019", "clase, uso_ipcc01, ha, cut", "Mapa de la pérdida"),
 "agua_por_comuna.parquet": ("CRUCE: tabla hídrica comunal", "Derivado: DGA escasez + red + APR/SSR + Censo Agro + derechos + población Censo 2024", "Derivado", "Chile (346 comunas)", "2026", "decretos_escasez_total, decreto_escasez_vigente, n_apr, ha_riego_censo2021, derechos_*, poblacion_censo2024", "Estrés hídrico por comuna"),
}
RASTER = {
 "soilgrids_soc_0-5cm.tif": ("SoilGrids 2.0 carbono orgánico del suelo 0-5 cm (dg/kg), 1 km", "ISRIC https://files.isric.org/soilgrids/latest/data_aggregated/1000m/", "CC BY 4.0", "Chile continental (-76,-56,-66,-17.4)", "2020", "COG EPSG:4326"),
 "soilgrids_clay_0-5cm.tif": ("SoilGrids 2.0 arcilla 0-5 cm (g/kg), 1 km", "ISRIC WCS https://maps.isric.org (producto 250 m remuestreado a ~1 km en servidor; puede diferir del agregado oficial usado para soc)", "CC BY 4.0", "idem", "2020", "COG, nodata -32768"),
 "soilgrids_sand_0-5cm.tif": ("SoilGrids 2.0 arena 0-5 cm (g/kg), 1 km", "ISRIC WCS https://maps.isric.org (producto 250 m remuestreado a ~1 km en servidor; puede diferir del agregado oficial usado para soc)", "CC BY 4.0", "idem", "2020", "COG, nodata -32768"),
 "soilgrids_phh2o_0-5cm.tif": ("SoilGrids 2.0 pH en agua ×10, 0-5 cm, 1 km", "ISRIC WCS https://maps.isric.org (producto 250 m remuestreado a ~1 km en servidor; puede diferir del agregado oficial usado para soc)", "CC BY 4.0", "idem", "2020", "COG, nodata -32768"),
}
NO = [
 ("Microzonificación sísmica de Santiago (tipo de suelo sísmico)", "https://www.sernageomin.cl/ (estudios Leyton et al. 2010-2011; PRMS)", "No hay servicio abierto descargable; se publica en PDFs/estudios. Proxy: geologia_hoja_santiago + data/ambiente (riesgos PRMS)."),
 ("Producción minera por región (Cochilco)", "https://www.cochilco.cl/estadisticas (Anuario de Estadísticas del Cobre y Otros Minerales, xlsx)", "No alcanzó el plazo de 90 min; descarga manual de xlsx, sin coordenadas (nivel regional)."),
 ("Proyectos mineros en SEIA", "https://seia.sea.gob.cl/busqueda/buscarProyecto.php", "Sin API abierta; requiere scraping de formularios (fuera de la regla de scraping no agresivo)."),
 ("Catastro frutícola CIREN/ODEPA (superficie por especie)", "https://www.odepa.gob.cl/estadisticas-del-sector/catastros-fruticolas ; servicio de agroindustrias: " + f"{CI}/IDEMINAGRI/CATASTRO_FRUTICOLA/MapServer", "Las superficies están en xlsx regionales; el servicio solo expone agroindustrias y cámaras de frío (puntos). Pendiente."),
 ("Estaciones de embalse DGA", f"{MOP}/DGA/ESTACION_EMBALSE/MapServer/0", "El servicio devuelve error en /query."),
 ("Derechos de agua: regiones faltantes y archivo nacional", "https://dga.mop.gob.cl/uploads/sites/13/2026/11/DerechosConcedidos.xlsx", "El servidor DGA corta la conexión a los ~6 min (~25 KB/s): el xlsx nacional quedó truncado (raw/dga_derechos/DerechosConcedidos_truncado.xlsx). Se bajan los xls regionales en serie; re-ejecutar `procesar.py derechos` cuando terminen."),
 ("Líneas de transmisión (OSM)", "https://overpass-api.de (consulta en raw/osm/q_lineas.overpassql)", "Overpass respondió 502/at capacity en 3 intentos; reintentar o usar extracto Geofabrik Chile con osmium."),
 ("Sequía CR2 (índices SPI/SPEI, CR2MET)", "https://www.cr2.cl/datos-productos-grillados/", "Grillas NetCDF grandes; no priorizado. data/ambiente cubre clima."),
 ("Centrales de generación oficiales (CEN/Energía Abierta) y potencial solar (Explorador Solar / Global Solar Atlas)", "https://energiaabierta.cl ; https://solarexplorer.minenergia.cl ; https://globalsolaratlas.info/download/chile", "Energía Abierta requiere API key; la URL de descarga del GSA respondió 404. Se usó OSM como sustituto para plantas/líneas."),
 ("Mapa geológico 1:1.000.000 original SERNAGEOMIN", "https://tiendadigital.sernageomin.cl (M61, gratuito con registro)", "Requiere registro; se usó una copia pública en ArcGIS Online (verificar)."),
]


def rows(p):
    try:
        return pq.ParquetFile(p).metadata.num_rows
    except Exception:  # noqa: BLE001
        return "?"


COLOR = {"glaciares_2022": ("CLASIFICA", "tipo de glaciar"), "apr": ("CLAS_OP", "categoría"), "embalses": ("TIPO_EMBAL", "categoría"),
         "dga_restriccion_prohibicion": ("NOM_ACUIF", "acuífero"), "dga_acuiferos_protegidos": ("AREA_KM2", "km²"),
         "dga_agotamiento": ("AREA_KM2", "km²"), "dga_caudales_reserva": ("TIPO_RESERVA", "categoría"), "cuencas_bna": ("NOM_CUEN", "cuenca"),
         "subcuencas_bna": ("NOM_SUBC", "subcuenca"), "geologia_hoja_santiago": ("INT_ORIG", "categoría")}
CRUCES = [
 dict(id="cruce_relaves_escuelas", nombre="CRUCE: relaves y escuelas a 1/2/5 km", archivo="web/cruce_relaves_escuelas.geojson", tipo_geom="Point", campo_color="matricula_2km", unidades="estudiantes a <2 km"),
 dict(id="cruce_suelo_I_III_urbanizado_2001_2019", nombre="CRUCE: suelo clase I-III urbanizado 2001-2019 (RM, Valparaíso)", archivo="web/cruce_suelo_I_III_urbanizado_2001_2019.geojson", tipo_geom="Polygon", campo_color="clase", unidades="clase CIREN"),
 dict(id="agua_por_comuna", nombre="CRUCE: estrés hídrico por comuna", archivo="web/agua_por_comuna.geojson", tipo_geom="Polygon", campo_color="decretos_escasez_total", unidades="n° decretos 2008-2023"),
]


def ajustar_manifest():
    mf = T / "manifest.json"
    m = json.loads(mf.read_text())
    caps = {c["id"]: c for c in m["capas"]}
    for k, (col, u) in COLOR.items():
        if k in caps:
            caps[k]["campo_color"], caps[k]["unidades"] = col, u
    for c in CRUCES:
        if (T / c["archivo"]).exists():
            caps[c["id"]] = c
    for c in caps.values():
        if not (T / c["archivo"]).exists():
            print("OJO falta", c["archivo"])
    m["capas"] = list(caps.values())
    m["categoria"] = "territorio"
    mf.write_text(json.dumps(m, ensure_ascii=False, indent=1))


def main():
    ajustar_manifest()
    man = json.loads((T / "manifest.json").read_text()) if (T / "manifest.json").exists() else {"capas": []}
    webmap = {c["id"]: c["archivo"] for c in man["capas"]}
    L = ["# CATÁLOGO — data/territorio (tierra: suelos, geología, minería, agricultura, agua, energía)", "",
         "Generado por `scripts/territorio/catalogo.py`. GeoParquet EPSG:4326; `cut` = código comuna (5 dígitos, string). "
         "Crudo en `raw/` (no versionar). Web en `web/` (GeoJSON <15 MB o PMTiles). Scripts: `scripts/territorio/`.", "",
         "| dataset | fuente + URL | licencia | cobertura | fecha | formato/archivo | filas | campos clave | para qué sirve en el track |",
         "|---|---|---|---|---|---|---|---|---|"]
    for f, (n, src, lic, cov, fecha, campos, uso) in D.items():
        p = T / f
        if not p.exists():
            continue
        w = webmap.get(f.replace(".parquet", ""), "")
        L.append(f"| {n} | {src} | {lic} | {cov} | {fecha} | `{f}`{' + `' + w + '`' if w else ''} | {rows(p)} | {campos} | {uso} |")
    for f, (n, src, lic, cov, fecha, fmt) in RASTER.items():
        if (T / f).exists():
            L.append(f"| {n} | {src} | {lic} | {cov} | {fecha} | `{f}` ({fmt}) | raster | valor por píxel | Calidad de suelo para agricultura urbana / infiltración |")
    L += ["", "## No descargado (o parcial) y por qué", "", "| dataset | URL | motivo |", "|---|---|---|"]
    L += [f"| {a} | {b} | {c} |" for a, b, c in NO]
    L += ["", "## Notas", "",
          "- Los servicios ArcGIS de SERNAGEOMIN (org `OyjvVdFTl5hfSdX3`) tienen ~216 capas abiertas más (geoquímica de sedimentos, fuentes termales, salares, franjas metalogénicas, remociones en masa); listado en `raw/_probe/sngm_layers.txt`.",
          "- www.sernageomin.cl sirve una cadena TLS incompleta: la página del visor de relaves se bajó con `curl -k` (dato público, solo lectura).",
          "- `cut` de capas poligonales grandes (geología, concesiones, suelos) se asigna por punto representativo: es referencial.",
          "- Falla San Ramón y riesgos geológicos están en data/ambiente (no duplicados aquí).",
          "- Cruces y su base científica: ver `INFORME.md`."]
    (T / "CATALOGO.md").write_text("\n".join(L) + "\n")
    print("ok CATALOGO.md")


if __name__ == "__main__":
    main()
