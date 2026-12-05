"""Ficha de movilidad "impacto en el barrio" para un punto (proyecto) y un radio.

Uso: uv run --with duckdb,pyarrow python -I scripts/movilidad/06_impacto_barrio.py --lat -33.4569 --lon -70.6483 [--radio 1000] [--json]
Cruza las capas de data/movilidad:
  1. Carga de transporte público: estaciones Metro/tren en el radio con subidas Bip! día laboral y punta AM, trenes/hora;
     paraderos con subidas y buses/hora en punta (oferta vs. demanda).
  2. Seguridad vial: siniestros 2020-2025 en el radio (fallecidos, graves, atropellos, con bicicleta) e intersecciones críticas.
  3. Patrón de viajes de la zona EOD 2012 que contiene el punto: viajes atraídos/generados, partición modal, tiempo medio,
     y top comunas de origen de quienes llegan (para estimar a quién afecta un proyecto).
  + ciclovías (km) y estaciones de bicicletas públicas en el radio.
"""
import argparse, json, os
import duckdb

ROOT = os.path.expanduser("~/proyectos/infra-futuro")
M = f"{ROOT}/data/movilidad"
ap = argparse.ArgumentParser()
ap.add_argument("--lat", type=float, required=True)
ap.add_argument("--lon", type=float, required=True)
ap.add_argument("--radio", type=float, default=1000)
ap.add_argument("--json", action="store_true")
a = ap.parse_args()

con = duckdb.connect()
con.execute("INSTALL spatial; LOAD spatial; SET geometry_always_xy = true;")
P = f"ST_Point({a.lon}, {a.lat})"
NEAR = f"ST_Distance_Sphere(geom, {P}) <= {a.radio}"
q = lambda sql: con.sql(sql).fetchall()
ficha = {"punto": [a.lat, a.lon], "radio_m": a.radio}

ficha["estaciones"] = [dict(zip(["modo", "nombre", "subidas_dia_laboral", "subidas_punta_am", "subidas_punta_pm", "dist_m"], r)) for r in q(f"""
  SELECT modo, nombre, sub_laboral, sub_punta_am, sub_punta_pm, round(ST_Distance_Sphere(geom, {P})) d
  FROM '{M}/bip_subidas_paradas.parquet' WHERE modo<>'BUS' AND {NEAR} ORDER BY d""")]
r = q(f"""SELECT count(*), round(sum(sub_laboral)), round(sum(sub_punta_am)) FROM '{M}/bip_subidas_paradas.parquet' WHERE modo='BUS' AND {NEAR}""")[0]
r2 = q(f"""SELECT round(sum(veh_h_punta_am)), count(DISTINCT stop_id) FROM '{M}/tp_paradas.parquet' WHERE modo='bus' AND {NEAR}""")[0]
ficha["buses"] = {"paraderos": r[0], "subidas_dia_laboral": r[1], "subidas_punta_am_0630_0830": r[2], "buses_hora_punta_am_sum_paraderos": r2[0]}
ficha["paraderos_top"] = [dict(zip(["simt", "nombre", "subidas_dia", "subidas_punta_am"], r)) for r in q(f"""
  SELECT simt, nombre, sub_laboral, sub_punta_am FROM '{M}/bip_subidas_paradas.parquet' WHERE modo='BUS' AND {NEAR}
  ORDER BY sub_laboral DESC LIMIT 5""")]
r = q(f"""SELECT count(*), sum(fallecidos), sum(graves), sum(atropello), sum(bicicleta), sum(moto), min(anio), max(anio)
  FROM '{M}/siniestros.parquet' WHERE {NEAR}""")[0]
ficha["siniestros"] = dict(zip(["total", "fallecidos", "graves", "atropellos", "con_bicicleta", "con_moto", "desde", "hasta"], r))
ficha["intersecciones_criticas"] = [dict(zip(["calle_1", "calle_2", "siniestros", "lesionados"], r)) for r in q(f"""
  SELECT least(calle_1, calle_2), greatest(calle_1, calle_2), count(*) n, sum(lesionados) FROM '{M}/siniestros.parquet'
  WHERE {NEAR} AND calle_2 <> '' AND calle_1 <> ''
  GROUP BY 1,2 ORDER BY n DESC LIMIT 5""")]
r = q(f"""SELECT round(sum(ST_Length_Spheroid(ST_Intersection(geom, ST_Buffer({P}, {a.radio}/111320.0))))/1000, 2)
  FROM '{M}/ciclovias.parquet' WHERE ST_DWithin(geom, {P}, {a.radio}/111320.0*1.3)""")[0]
r2 = q(f"""SELECT count(*), sum(capacidad) FROM '{M}/bike_estaciones.parquet' WHERE {NEAR}""")[0]
ficha["bici"] = {"ciclovias_km_aprox": r[0], "estaciones_bike_santiago": r2[0], "anclajes": r2[1]}
z = q(f"""SELECT zona, comuna, viajes_atraidos, viajes_generados, atraidos_punta_am, pct_tp, pct_auto, pct_caminata, pct_bici, tiempo_medio_min
  FROM '{M}/eod2012_zonas.parquet' WHERE ST_Intersects(geom, {P})""")
if z:
    ficha["zona_eod2012"] = dict(zip(["zona", "comuna", "viajes_atraidos_dia", "viajes_generados_dia", "atraidos_punta_am",
                                      "pct_tp", "pct_auto", "pct_caminata", "pct_bici", "tiempo_medio_min"], z[0]))
    ficha["origen_de_quienes_llegan"] = [dict(zip(["comuna", "viajes"], r)) for r in q(f"""
      SELECT c.comuna, round(sum(o.viajes)) v FROM '{M}/eod2012_od_zona.parquet' o
      JOIN '{M}/eod2012_zonas.parquet' c ON c.zona = o.zona_o
      WHERE o.zona_d = {z[0][0]} GROUP BY 1 ORDER BY v DESC LIMIT 5""")]

if a.json:
    print(json.dumps(ficha, ensure_ascii=False, indent=1, default=str))
else:
    for k, v in ficha.items():
        print(f"## {k}\n  {v}")
