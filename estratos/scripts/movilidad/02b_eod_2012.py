"""EOD 2012 Santiago (SECTRA) -> zonas, resumen por comuna y matrices OD agregadas.

Uso: uv run --with duckdb,pyarrow python -I scripts/movilidad/02b_eod_2012.py
Requiere 02a_eod_export_access.py (tablas en raw/eod/tablas) y raw/eod/zon/Zonificacion_EOD2012.shp (UTM 19S).
Ponderador: Persona.Factor_LaboralNormal x Viaje.FactorLaboralNormal (día laboral temporada normal). Viajes sin factor laboral (fin de semana) se excluyen.
Clave territorial: CUT tomado de la zona EOD (campo Com del shapefile de zonificación).
Salida (data/movilidad/):
  eod2012_zonas.parquet + web/eod2012_zonas.geojson : 866 zonas con viajes generados/atraídos, partición modal,
      tiempo medio, viajes en punta mañana.
  eod2012_comunas.parquet : resumen por comuna (CUT) de origen.
  eod2012_od_comuna.parquet : matriz OD comuna x comuna x modo agregado x periodo (viajes/día laboral expandidos).
  eod2012_od_zona.parquet  : matriz OD zona x zona (total y punta mañana), solo pares con viajes.
  web/eod2012_od_comuna_lineas.geojson : deseos de viaje entre comunas (>2000 viajes/día), líneas centroide-centroide.
"""
import os
import duckdb

ROOT = os.path.expanduser("~/proyectos/infra-futuro")
M = f"{ROOT}/data/movilidad"
T = f"{M}/raw/eod/tablas"
con = duckdb.connect()
con.execute("INSTALL spatial; LOAD spatial; SET geometry_always_xy = true;")
con.execute(f"""CREATE TABLE zonas AS SELECT ID::INT zona, Com AS cut, Comuna AS comuna,
  ST_SetCRS(ST_MakeValid(ST_Transform(geom, 'EPSG:32719', 'EPSG:4326')), 'OGC:CRS84') geom FROM ST_Read('{M}/raw/eod/zon/Zonificacion_EOD2012.shp')""")
con.execute(f"CREATE TABLE md AS SELECT ID::INT id, ModoDifusion modo FROM '{T}/ModoDifusion.parquet'")
con.execute(f"CREATE TABLE ma AS SELECT ID::INT id, trim(Modo) modo FROM '{T}/Modo_Agregado.parquet'")
con.execute(f"""
CREATE TABLE v AS
SELECT v.Viaje::BIGINT viaje, v.Persona::BIGINT persona, v.ZonaOrigen::INT zo, v.ZonaDestino::INT zd,
  v.Periodo::INT periodo, v.TiempoViaje::DOUBLE tiempo, p.Factor_LaboralNormal::DOUBLE * v.FactorLaboralNormal::DOUBLE f,
  v.PropositoAgregado::INT prop, md.modo modo_dif, ma.modo modo_agr
FROM '{T}/Viaje.parquet' v
JOIN '{T}/Persona.parquet' p ON p.Persona = v.Persona
LEFT JOIN '{T}/ViajesDifusion.parquet' vd ON vd.Viaje = v.Viaje
LEFT JOIN md ON md.id = vd.ModoDifusion::INT
LEFT JOIN ma ON ma.id = v.ModoAgregado::INT
WHERE v.FactorLaboralNormal IS NOT NULL AND p.Factor_LaboralNormal IS NOT NULL
""")
print(con.sql("SELECT count(*), round(sum(f)) viajes_dia FROM v"))
print(con.sql("SELECT modo_dif, round(sum(f)) n, round(100*sum(f)/sum(sum(f)) over (),1) pct FROM v GROUP BY 1 ORDER BY 2 DESC"))

# Modo simplificado para partición: transporte público (Bip! y combinaciones), auto, caminata, bicicleta, otros
con.execute("""CREATE MACRO grupo(m) AS CASE
  WHEN m LIKE 'Bip!%' THEN 'tp' WHEN m='Auto' THEN 'auto' WHEN m='Caminata' THEN 'caminata'
  WHEN m='Bicicleta' THEN 'bici' WHEN m IN ('Taxi','Taxi Colectivo') THEN 'taxi' ELSE 'otro' END""")

con.execute("""
CREATE TABLE z_out AS
WITH g AS (SELECT zo zona, sum(f) gen, sum(f) FILTER (periodo IN (1,2)) gen_pam,
  sum(f*tiempo)/sum(f) t_medio_min,
  sum(f) FILTER (grupo(modo_dif)='tp')/sum(f) pct_tp, sum(f) FILTER (grupo(modo_dif)='auto')/sum(f) pct_auto,
  sum(f) FILTER (grupo(modo_dif)='caminata')/sum(f) pct_caminata, sum(f) FILTER (grupo(modo_dif)='bici')/sum(f) pct_bici
  FROM v GROUP BY 1),
a AS (SELECT zd zona, sum(f) atr, sum(f) FILTER (periodo IN (1,2)) atr_pam,
  sum(f) FILTER (prop=1) atr_trabajo, sum(f) FILTER (prop=2) atr_estudio FROM v GROUP BY 1)
SELECT z.zona, z.cut, z.comuna, round(g.gen) viajes_generados, round(a.atr) viajes_atraidos,
  round(g.gen_pam) generados_punta_am, round(a.atr_pam) atraidos_punta_am,
  round(a.atr_trabajo) atraidos_trabajo, round(a.atr_estudio) atraidos_estudio,
  round(g.t_medio_min,1) tiempo_medio_min,
  round(100*coalesce(g.pct_tp,0),1) pct_tp, round(100*coalesce(g.pct_auto,0),1) pct_auto,
  round(100*coalesce(g.pct_caminata,0),1) pct_caminata, round(100*coalesce(g.pct_bici,0),1) pct_bici,
  round((coalesce(a.atr,0)) / nullif(ST_Area_Spheroid(z.geom)/1e6,0)) atraidos_por_km2,
  z.geom
FROM zonas z LEFT JOIN g USING (zona) LEFT JOIN a USING (zona)
""")
con.execute(f"COPY z_out TO '{M}/eod2012_zonas.parquet' (FORMAT parquet, COMPRESSION zstd)")
con.execute(f"""COPY (SELECT * REPLACE (ST_SimplifyPreserveTopology(geom, 0.0001) AS geom) FROM z_out)
  TO '{M}/web/eod2012_zonas.geojson' WITH (FORMAT gdal, DRIVER 'GeoJSON', LAYER_CREATION_OPTIONS 'COORDINATE_PRECISION=5')""")

con.execute("CREATE TABLE vz AS SELECT v.*, zo_.cut cut_o, zd_.cut cut_d FROM v LEFT JOIN zonas zo_ ON zo_.zona=v.zo LEFT JOIN zonas zd_ ON zd_.zona=v.zd")
con.execute(f"""COPY (SELECT cut_o, cut_d, modo_agr AS modo, grupo(modo_dif) AS modo_grupo, periodo,
   round(sum(f),1) viajes, round(sum(f*tiempo)/sum(f),1) tiempo_medio_min
   FROM vz WHERE cut_o IS NOT NULL AND cut_d IS NOT NULL GROUP BY ALL)
  TO '{M}/eod2012_od_comuna.parquet' (FORMAT parquet, COMPRESSION zstd)""")
con.execute(f"""COPY (SELECT zo zona_o, zd zona_d, round(sum(f),1) viajes, round(sum(f) FILTER (periodo IN (1,2)),1) viajes_punta_am,
   round(sum(f) FILTER (grupo(modo_dif)='tp'),1) viajes_tp
   FROM v WHERE zo IS NOT NULL AND zd IS NOT NULL GROUP BY ALL)
  TO '{M}/eod2012_od_zona.parquet' (FORMAT parquet, COMPRESSION zstd)""")
con.execute(f"""
COPY (
 WITH o AS (SELECT cut_o cut, sum(f) gen, sum(f*tiempo)/sum(f) t,
   sum(f) FILTER (grupo(modo_dif)='tp')/sum(f) tp, sum(f) FILTER (grupo(modo_dif)='auto')/sum(f) auto,
   sum(f) FILTER (grupo(modo_dif)='caminata')/sum(f) cam, sum(f) FILTER (grupo(modo_dif)='bici')/sum(f) bici,
   sum(f) FILTER (cut_d = cut_o)/sum(f) intra
   FROM vz WHERE cut_o IS NOT NULL GROUP BY 1),
 d AS (SELECT cut_d cut, sum(f) atr FROM vz WHERE cut_d IS NOT NULL GROUP BY 1),
 c AS (SELECT cut, any_value(comuna) comuna, ST_Union_Agg(ST_Buffer(geom, 0)) geom FROM zonas GROUP BY 1)
 SELECT c.cut, c.comuna, round(o.gen) viajes_generados, round(d.atr) viajes_atraidos, round(o.t,1) tiempo_medio_min,
   round(100*o.tp,1) pct_tp, round(100*o.auto,1) pct_auto, round(100*o.cam,1) pct_caminata, round(100*o.bici,1) pct_bici,
   round(100*o.intra,1) pct_intracomunal, c.geom
 FROM c LEFT JOIN o USING (cut) LEFT JOIN d USING (cut)
) TO '{M}/eod2012_comunas.parquet' (FORMAT parquet, COMPRESSION zstd)""")
con.execute(f"""
COPY (
 WITH c AS (SELECT cut, comuna, ST_Centroid(geom) p FROM '{M}/eod2012_comunas.parquet'),
 od AS (SELECT cut_o, cut_d, sum(viajes) viajes, sum(viajes) FILTER (modo_grupo='tp') viajes_tp
        FROM '{M}/eod2012_od_comuna.parquet' WHERE cut_o<>cut_d GROUP BY ALL HAVING sum(viajes) > 2000)
 SELECT od.cut_o, co.comuna comuna_o, od.cut_d, cd.comuna comuna_d, round(od.viajes) viajes, round(od.viajes_tp) viajes_tp,
   ST_MakeLine(co.p, cd.p) geom
 FROM od JOIN c co ON co.cut=od.cut_o JOIN c cd ON cd.cut=od.cut_d
) TO '{M}/web/eod2012_od_comuna_lineas.geojson' WITH (FORMAT gdal, DRIVER 'GeoJSON', LAYER_CREATION_OPTIONS 'COORDINATE_PRECISION=5')""")
print(con.sql(f"SELECT cut, comuna, viajes_generados, viajes_atraidos, pct_tp, pct_auto, pct_caminata FROM '{M}/eod2012_comunas.parquet' ORDER BY viajes_atraidos DESC LIMIT 8"))
print(con.sql(f"SELECT count(*), round(sum(viajes)) FROM '{M}/eod2012_od_comuna.parquet'"))
