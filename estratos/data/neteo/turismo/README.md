# Puntos de interés turístico, Región Metropolitana

- **Fuentes**:
  - OpenStreetMap vía Overpass (espejo `maps.mail.ru/osm/tools/overpass`, overpass-api.de no respondía), consulta en `raw/q.overpass`:
    `tourism` (attraction, museum, viewpoint, gallery, zoo, theme_park, artwork, picnic_site, aquarium, information), `historic=*` y
    `leisure` (park, nature_reserve, garden), todos con nombre, bbox -34.3,-71.7,-32.9,-69.8. Licencia ODbL. Descarga 05-12-2026.
  - Wikidata SPARQL (`raw/wikidata.rq`): ítems con coordenadas en el bbox y ≥1 sitelink. CC0. Los ítems solo-Wikidata se filtran con lista blanca
    de tipos turísticos/patrimoniales/naturales (museos, iglesias, cerros, plazas, edificios, estadios, sitios de memoria, ríos, etc.);
    se descartan países, ciudades, comunas, eventos, temporadas, organizaciones.
  - Pageviews 2025 (ene-nov, usuarios, todos los accesos) de es.wikipedia vía Wikimedia REST, solo para los top 100 POI por sitelinks con artículo en español
    (caché en `raw/pageviews_2025.json`; 7 consultas fallaron por timeout y quedan nulas).
- **Script**: `scripts/neteo/turismo_procesar.py` (lee raw/, pide pageviews faltantes, asigna CUT por punto en polígono INE 2024, solo comunas 13xxx).

## Archivos
- `poi_turismo.parquet` / `web/poi_turismo.geojson` (1,7 MB): 5.201 puntos (osm 3.412, osm+wikidata 376, wikidata 1.413).
  Campos: `id` (`osm:n123`/`osm:w123`/`wd:Q123`), `nombre`, `tipo` (`tourism=museum`, `historic=memorial`, `wikidata:<clase>`...), `fuente`,
  `wikidata`, `sitelinks` (0 si no tiene), `pageviews_2025` (solo top 100), `eswiki`, `cut`, geometry (punto; vías/relaciones OSM como centroide).
- `poi_por_comuna.parquet`: las 52 comunas de la RM con `cut`, `n_poi`, `n_con_wikidata`, `suma_sitelinks`, `pageviews`
  (sitelinks y pageviews contados una vez por ítem Wikidata por comuna). Sin geometría: unir con `data/base/limites_comunas.parquet` por `cut`.

## Ojo
- `leisure=park` domina el conteo (plazas de barrio); para "atractivo" usar `suma_sitelinks` o filtrar `tipo`.
- Wikidata tiene coordenadas de ítems grandes (ríos, cerros) en un punto; algunos artículos de es.wikipedia ligados son del evento, no del lugar
  (p. ej. "Monumento a la Batalla de Chacabuco" hereda las visitas de la batalla).
- Varios elementos OSM pueden apuntar al mismo Q (Palacio y Museo de Bellas Artes); en el parquet aparecen ambos.
