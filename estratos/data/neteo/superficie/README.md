# data/neteo/superficie — albedo y superficie impermeable (Gran Santiago)

Bbox -70.85,-33.65,-70.45,-33.30. Rasters en EPSG:32719, alineados a la grilla del NDVI
(`data/ambiente/sat_ndvi_s2_2026-11.tif`, origen 327750, 6314520). Generado el 2026-12-05.

| archivo | qué es | formato |
|---|---|---|
| `albedo_s2_verano.tif` | Albedo de banda ancha, mediana de 5 fechas de verano 2025-26 (18-12, 23-12, 17-01, 11-02 y 21-02; tiles 19HCC + 19HCD, 10 escenas con <0,2 % de nubes). Fórmula de Bonafoni & Sekertekin (2020): 0.2266·B2 + 0.1236·B3 + 0.1573·B4 + 0.3417·B8 + 0.1170·B11 + 0.0338·B12 | COG float32, 0-1, NaN = sin dato, 20 m, 1890 × 1971 |
| `impermeable_10m.tif` | Impermeable = WorldCover 50 (construido) **o** (NDVI < 0,2 y WorldCover ≠ 60 suelo desnudo, 70 nieve o 80 agua) | COG uint8 0/1, 255 = sin dato, 10 m, grilla del NDVI exacta |
| `impermeable_frac_100m.tif` | Fracción impermeable (promedio de bloques de 10 × 10 px) | COG float32 0-1, 100 m, 378 × 395 |
| `ghsl_built_frac_2020_100m.tif` | GHSL GHS_BUILT_S 2020 R2023A (m² construidos / 10 000 m²), reproyectado desde Mollweide | COG float32 0-1, 100 m |
| `superficie_por_comuna.parquet` | 43 comunas que tocan el bbox: `albedo_medio`, `albedo_p10`, `albedo_p90`, `frac_impermeable`, `ghsl_frac_construida_2020`, `pct_wc_<clase>`, `km2_en_bbox`, `frac_comuna_en_bbox` | GeoParquet EPSG:4326, clave `cut` |
| `material_techos_calles.json` | Cobertura de `roof_shape` (edificios Overture) y de `surface` (vialidad) | JSON |
| `web/` | PNG en EPSG:3857 (~60 m; esquinas para la fuente `image` de MapLibre en `superficie_imagenes.json`), GeoTIFF float de 60 m y `superficie_por_comuna.geojson` | — |
| `raw/` | IDs de las escenas y estadísticas (`albedo_s2_items.json`, `impermeable_stats.json`), recorte GHSL original | — |

## Notas de método
- **Offset de la baseline 05.xx:** todas las escenas traen `earthsearch:boa_offset_applied=True`, es decir, los DN ya
  vienen con el −0,1 aplicado. Por eso la reflectancia es DN × 0,0001, sin volver a sumar el offset. El script solo
  aplicaría el offset en una escena que no tuviera esa marca.
- Las bandas de 10 m (B2, B3, B4, B8) se leen del primer overview del COG, que está a 20 m. B11, B12 y SCL se leen a
  20 m nativos. La lectura es por ventana directa, sin remuestrear, porque la grilla de los tiles calza con la nuestra.
- La máscara SCL acepta las clases 4, 5, 6, 7 y 11 y descarta nubes, sombras, cirros, saturados y terreno oscuro.
  El 1,5 % que queda sin dato son sombras topográficas de la cordillera.
- La grilla de 20 m tiene una fila más que la del NDVI: esa fila sobresale 10 m al sur porque los 39 410 m de alto
  no son múltiplo de 20.
- Limitaciones de la fracción impermeable: WorldCover es de 2021 y el NDVI es de noviembre de 2026. La regla del NDVI
  < 0,2 puede marcar como impermeables pastizales secos de los cerros. GHSL BUILT_S mide solo **superficie construida
  (techos)**, no calles, por eso sale bastante más baja (0,24 contra 0,61 en las comunas urbanas). GHSL a 10 m solo
  existe para la época 2018 (tile R14_C12, 83 MB) y no se descargó porque el servidor de JRC iba demasiado lento.
- Material de techos y calles: el extracto de Overture no trae `roof_material` ni `roof_color`. `roof_shape` tiene
  dato en el 0,2 % de los edificios (2515 de 1 288 362). `surface` tiene dato en el 76,9 % de los tramos de calle,
  pero Overture lo normaliza (`paved`, `unpaved`, `paving_stones`…), así que no distingue asfalto de hormigón. Ese
  conteo incluye 53 tramos con `surface='unknown'`.

## Valores clave
- Albedo, todo el bbox: media 0,174, mediana 0,167, p1–p99 0,093–0,340.
- Albedo en las 29 comunas urbanas (≥ 95 % de su superficie dentro del bbox), ponderado por área: 0,180.
  Va de 0,148 en Vitacura a 0,204 en Lo Espejo: el oriente arbolado es más oscuro y el sur poniente, seco y
  pavimentado, es más claro.
- Impermeable: 41,8 % del bbox (WorldCover 50 solo: 38,4 %). En las comunas urbanas, 61,3 %; va de 0,25 en
  Huechuraba a 0,97 en San Ramón.

Scripts: `scripts/neteo/superficie_albedo_s2.py`, `superficie_impermeable.py`, `superficie_por_comuna.py`,
`superficie_material_techos_calles.py`, `superficie_web.py`. Se corren desde la raíz del proyecto con
`uv run --with ...` (las dependencias están en el docstring de cada script).
