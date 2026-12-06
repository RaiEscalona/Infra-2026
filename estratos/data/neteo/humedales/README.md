# Humedales urbanos declarados (Ley 21.202)

- **Fuente**: polígonos de humedales urbanos declarados por el Ministerio del Medio Ambiente (resoluciones Ley 21.202), compilados por UdeC-CEDEUS en la capa ArcGIS Online
  "VF Humedales Urbanos Declarados Septiembre 2025" (item `43b8a9e2fd1c496db5f02f44b932e9b4`,
  https://services7.arcgis.com/E3jtTJdOystZPWd6/arcgis/rest/services/VF_Humedales_Urbanos_Declarados_Septiembre_2025/FeatureServer/0).
  El servicio oficial del MMA (`arcgis.mma.gob.cl/server/rest/services/SIMBIO/SIMBIO_HUMEDALES/MapServer/1`, "Humedales Urbanos Declarados")
  respondía 503 el 05-12-2026 y la IDE MMA no expone la capa por WFS; si vuelve, conviene contrastar.
- **Cobertura**: todo Chile, 126 humedales declarados (12 en la RM). Corte: septiembre 2025 (no incluye declaraciones posteriores).
- **Script**: `scripts/neteo/humedales_procesar.py` (descarga raw si falta, limpia, asigna CUT, simplifica para web).

## Archivos
- `raw/humedales_urbanos_udec_sep2025.geojson`: descarga cruda (EPSG:4326).
- `humedales_urbanos.parquet`: GeoParquet EPSG:4326, un polígono por humedal.
- `web/humedales_urbanos.geojson`: simplificado a 5 m (~0,9 MB).

## Campos
`id` (Cod_Hu, a veces vacío), `nombre`, `nombre_mma`, `comuna` (texto de la fuente, puede listar varias), `region`,
`fecha_declaracion` (fecha de la resolución MMA), `anio_declaracion`, `fecha_estado` (último estado, p. ej. tras fallo de Tribunal Ambiental),
`tipo_declaracion` (Reconocido / Reconocido - Judicializado), `origen_solicitud` (Municipal / De oficio), `estado_vigencia` (Vigente / Anulada / Anulada parcialmente),
`tribunal`, `superficie_ha_declarada`, `superficie_ha_vigente` (según MMA), `superficie_ha` (área del polígono publicado, UTM 19S),
`cut` (comuna con mayor superficie del humedal, límites INE 2024), `comuna_ine`, `cuts` (todas las comunas con >1% del humedal), `en_rm`, `fuente`.

## Ojo
- 13 humedales tienen la declaración anulada total o parcialmente (`estado_vigencia`); filtrar `Vigente` para "protegido hoy".
- La resolución exacta (número) no viene en la capa; la fecha sí.
