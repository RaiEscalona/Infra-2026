# Estratos — Chile del subsuelo a las estrellas

Carpeta de Jean (con agentes) para la Hack Infra Futuro, track 01 Sociedad, Ciudades y Territorio (CChC).
Está aislada en `estratos/` para no chocar con el trabajo del resto del equipo.

**Idea:** un visor 3D de Chile en el navegador donde cualquier punto, zona o proyecto se "sondea" con un pilar de luz que cruza
los estratos Roca → Agua → Suelo → Ciudad → Aire → Luz → Cielo → Gente → Norma. Cada estrato es un módulo de simulación con base
científica y datos reales (ver `docs/ESTRATOS.md`, ideas en `docs/ideas/`, papers y estado del arte en `docs/investigacion/`).

## Estructura
| Carpeta | Contenido |
|---|---|
| `docs/` | Brief del track, diseño de Estratos, reglas de módulos, ideación (rondas y finalistas) e investigación (papers verificados, estado del arte, noticias) |
| `data/<cat>/` | Datos por disciplina: `CATALOGO.md` (fuente, licencia, cobertura), `manifest.json` (capas para el visor), `web/` (GeoJSON/PMTiles que sirve el visor) y parquet procesados. Clave común: CUT de comuna |
| `data/sim/<modulo>/` | Datos derivados de cada módulo |
| `scripts/<cat>/` | Scripts reproducibles de extracción y procesamiento (Python con `uv`) |
| `visor/` | App web (Vite + TypeScript + MapLibre GL 5). Módulos en `visor/src/sim/<id>/` con el contrato `visor/src/sim/contrato.ts` |
| `herramientas/` | `sync_repo.sh` (lo que copia aquí lo terminado) y `descargar_grandes.sh` |

Los crudos (`raw/`) no se versionan. Los archivos de más de 10 MB fuera de `web/` están en el release `datos` del repo
(lista en `grandes.txt`); se bajan con `herramientas/descargar_grandes.sh`.

## Estado
Se va subiendo por partes a medida que cada parte está terminada y verificada.
