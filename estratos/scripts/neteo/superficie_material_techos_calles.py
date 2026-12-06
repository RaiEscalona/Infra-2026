"""Cobertura de atributos de material en Overture/OSM ya descargados (sin bajar OSM):
- edificios_santiago.parquet: roof_shape (Overture no trae roof:material ni roof:colour en este extracto).
- vialidad_santiago.parquet: surface (de OSM vía Overture), conteo por valor y por clase de vía.
Salida: data/neteo/superficie/material_techos_calles.json
Uso: uv run --with duckdb scripts/neteo/superficie_material_techos_calles.py
"""
import json, duckdb

E, V = "data/base/edificios_santiago.parquet", "data/base/vialidad_santiago.parquet"
c = duckdb.connect()
cols_e = [r[0] for r in c.sql(f"describe select * from '{E}'").fetchall()]
cols_v = [r[0] for r in c.sql(f"describe select * from '{V}'").fetchall()]
ne = c.sql(f"select count(*) from '{E}'").fetchall()[0][0]
nr = c.sql(f"select count(*) from '{E}' where roof_shape is not null and roof_shape<>''").fetchall()[0][0]
shapes = dict(c.sql(f"select roof_shape, count(*) n from '{E}' where roof_shape is not null group by 1 order by n desc").fetchall())
nv = c.sql(f"select count(*) from '{V}'").fetchall()[0][0]
roads = f"from '{V}' where subtype='road'"
nroad = c.sql(f"select count(*) {roads}").fetchall()[0][0]
ns = c.sql(f"select count(*) {roads} and surface is not null and surface<>''").fetchall()[0][0]
surf = dict(c.sql(f"select surface, count(*) n {roads} and surface is not null group by 1 order by n desc").fetchall())
por_clase = [dict(clase=r[0], tramos=r[1], con_surface=r[2], pct=round(100 * r[2] / r[1], 1)) for r in
             c.sql(f"select class, count(*), count(surface) {roads} group by 1 order by 2 desc").fetchall()]
IMP = {"asphalt", "paved", "concrete", "paving_stones", "concrete:plates", "sett", "cobblestone", "concrete:lanes", "metal", "unhewn_cobblestone", "bricks"}
imp = sum(v for k, v in surf.items() if k in IMP)
out = {
    "fuente": "Overture Maps (buildings, transportation segments; surface y roof_shape heredados de OSM) ya en data/base/",
    "edificios": {"archivo": E, "total": ne, "roof_shape_con_dato": nr, "roof_shape_pct": round(100 * nr / ne, 2),
                  "roof_shape_valores": shapes,
                  "roof_material_disponible": "roof_material" in cols_e, "roof_color_disponible": "roof_color" in cols_e,
                  "nota": "El extracto no incluye roof_material ni roof_color de Overture; habría que releer Overture buildings con esas columnas (cobertura OSM en Santiago se espera <1 %)."},
    "calles": {"archivo": V, "segmentos_total": nv, "segmentos_road": nroad, "surface_con_dato": ns, "surface_pct_road": round(100 * ns / nroad, 2),
               "surface_valores": surf, "surface_impermeable_de_los_con_dato_pct": round(100 * imp / ns, 1) if ns else None,
               "por_clase": por_clase},
}
json.dump(out, open("data/neteo/superficie/material_techos_calles.json", "w"), indent=1, ensure_ascii=False)
print(json.dumps({k: {kk: vv for kk, vv in v.items() if not isinstance(vv, (dict, list))} for k, v in out.items() if isinstance(v, dict)}, indent=1))
print(list(surf.items())[:12]); print(shapes)
