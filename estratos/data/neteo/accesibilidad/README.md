# data/neteo/accesibilidad (AX1, agente H)

Insumos de accesibilidad universal para el motor NETEO (PLAN §4). Se regeneran con:

```
python3 scripts/neteo/accesibilidad/project_sidewalk.py
python3 scripts/neteo/accesibilidad/construir_reglas.py
python3 scripts/neteo/accesibilidad/construir_costos_intervenciones.py
uv run --with duckdb,shapely,networkx,pyproj,numpy python scripts/neteo/accesibilidad/paquetes_ruta.py
```

| Archivo | Qué es | Fuente |
|---|---|---|
| `reglas.json` | 18 reglas ACC con cifra, artículo, cita literal y vigencia | OGUC vigente (BCN idNorma 8201), DS 30/2023 (idNorma 1192183), en `raw/bcn/` |
| `reglas_rai_54.json` | Las 54 reglas EP/ED de Rai, sin modificar | AccessChile 01, Anexo A |
| `costos.json` | Partidas unitarias verificadas contra el PDF | SERVIU Valparaíso Res. Ex. 3803/2025; MINVU DS 27 Valparaíso 2026 (`raw/serviu/`) |
| `intervenciones_accesibles.json` | 4 tipologías en el esquema de `intervenciones.json` + reconciliación con `data/accesschile` | lo anterior |
| `project_sidewalk.geojson` | 749 clusters de barreras de Santiago, sin el campo `users` | Project Sidewalk Santiago API v3, CC0 |
| `grafo_<escena>.geojson` | Aristas del grafo peatonal | Overture Maps 2026-11-18 (derivado de OSM, ODbL) |
| `paquetes_<escena>.json` | Rutas a CESFAM, paradero y plaza por origen, con la lista completa de obras (AND), costo y beneficiarios | Censo 2024 por manzana, precenso 2011 (GORE RM), DEIS, DTPM, OSM |

Escenas: `cerro-navia` = `escenas/m1-cerro-navia` (modo escenario, sin Project Sidewalk); `santiago-centro` = `escenas/stgo-centro` (observado).
Limitaciones: se camina por el eje de la calle; anchos de vereda supuestos por clase (los de `motor.ts`); estado de vereda de 2011;
el Censo por manzana publica 60+, no 65+; beneficiarios siempre agregados (nunca una manzana sola).
