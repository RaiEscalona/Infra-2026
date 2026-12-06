# El sector 2050 · escena base con objetos (etapa ①)

Diseño: `investigacion/equipo/13_escena_base_diseno_grass.md`. Generador: `generar.py` (uv + DuckDB + shapely), parámetros versionados en `parametros.json` (todo supuesto S vive ahí y entra al `snapshot_id`).

```
uv run --with duckdb --with shapely --with numpy python scripts/sim/sector2050/generar.py   # ~5 min, ~6 GB de RAM
node scripts/sim/sector2050/pruebas/criterios.mjs                                           # criterios §9.2–9.8
python3 scripts/sim/sector2050/pruebas/hash_celdas.py                                       # §9.1: comparar dos corridas
```

## Salidas (`data/sim/sector2050/web/`)
- `snapshot.json`: `snapshot_id`, generador, parámetros, grilla (UTM 19S, 500 m, `c<fila>_<col>` desde la esquina suroeste del bbox), esquema de columnas por tipo, fuentes con huella, conteos, peso y pendientes.
- `comunas.json`: entradas por comuna (§5.6): población Censo, SINIM 2024, inversión y mantención de referencia (S), zona lumínica DS 1, aporte mínimo (transcripción parcial), geometría simplificada; y las zonas PRC (`prc_zonas`).
- `celdas/c<fila>_<col>.json.gz`: objetos con ancla o geometría en la celda (los largos van en todas las celdas que toca su bbox). Formato en columnas, coordenadas enteras en 1e-6°, primer vértice relativo al ancla.

## Objetos guardados y derivados
| Tipo | ID | Dónde se arma |
|---|---|---|
| edificio | `bld:<id Overture>` | generador (huella, altura con `height_src`, clase, pisos, dominio, zona PRC, altura OCUC, ZCH/MH, población por volumen §5.3) |
| techo | `roof:<bld>:r1` | navegador, desde la fila del edificio (área A, orientación C, resto S) |
| fachada | `fac:<bld>:<seg_id>[:n]` | generador decide qué arista enfrenta qué tramo (< 30 m, normal hacia la calle, cos ≥ 0,5, sin autopistas); navegador arma el objeto |
| tramo | `seg:<id Overture>` | generador (clase, superficie, `cut` o `compartido` §5.2, lado de cada vereda con su comuna) |
| vereda | `side:<seg>:L|R` | navegador, desplazando el eje (anchos por clase S) |
| arbol | `tree:osm:<osm_id>` | generador (OSM; sin copas NDVI aún) |
| luminaria | `lamp:osm:<id>` / `lamp:gen:<seg>:<L|R>:<k>` | OSM en el generador; generadas en el navegador cada 30 m por lado si no hay luminaria OSM a 20 m del tramo |
| estacionamiento | `park:osm:<w|r id>` | generador (OSM `amenity=parking` de superficie, bajado por Overpass) |
| manzana | `mz:<manzent>` | generador (Censo 2024) |
| sitio, cable, receptores | `sitio:<side>:<k>`, `cab:gen:<side>:<k>`, `rec:<side>:<k>` | navegador, desde la vereda completa (índices contados desde su inicio) |

## Alturas Google Open Buildings 2.5D (§0.1)
`google25d.py` muestrea `data/base/raw/google_25d/*.tif` por huella (mediana y p90) y escribe `data/sim/sector2050/alturas_google25d.parquet`; `generar.py` la usa como `height_src='google25d'` (conf B) solo donde la fuente era ghsl, ghsl_censo, censo_deptos o defecto. Validación en `google25d_validacion.json` cuando exista el raster. Licencia: CC BY 4.0 (u ODbL 1.0), banda `building_height`.
