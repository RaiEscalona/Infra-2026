"""Procesa las fuentes extra crudas (data/extra/raw) a GeoParquet + GeoJSON web.
uv run --with duckdb scripts/extra/01_procesar.py   (desde la raíz del proyecto)"""
import duckdb, json, os, glob
R = 'data/extra/raw'; O = 'data/extra'; W = 'data/extra/web'
c = duckdb.connect(); c.sql("install spatial; load spatial; set geometry_always_xy = true")
c.sql("create table com as select cut, comuna, region, geometry from 'data/ambiente/comunas_ref.parquet'")

def join_cut(src):
    # asigna CUT por punto en polígono; los puntos fuera de Chile continental/insular quedan con cut NULL
    # dedup: un punto en el borde de dos comunas queda solo una vez (CUT menor)
    return f"""select * exclude (_rid) from (select p.*, c.cut, c.comuna from (select row_number() over () _rid, * from ({src})) p
               left join com c on st_contains(c.geometry, p.geometry)) qualify row_number() over (partition by _rid order by cut) = 1"""

def save(name, sql, web_cols=None):
    c.sql(f"create or replace table {name} as {sql}")
    c.sql(f"copy {name} to '{O}/{name}.parquet' (format parquet)")
    if web_cols is not None:
        c.sql(f"copy (select {web_cols}, geometry from {name}) to '{W}/{name}.geojson' with (format gdal, driver 'GeoJSON', layer_creation_options 'COORDINATE_PRECISION=5')")
    print(name, c.sql(f"select count(*) from {name}").fetchall()[0][0])

# 1) Globe at Night: observaciones ciudadanas de brillo del cielo en Chile 2006-2025
files = sorted(glob.glob(f'{R}/globeatnight/GaN*.csv'))
c.sql(f"""create table gan_raw as select * from read_csv({files}, union_by_name=true, all_varchar=true, filename=true, ignore_errors=true)""")
save('globeatnight_chile', join_cut("""
  select try_cast("ID" as bigint) id, try_cast(Latitude as double) lat, try_cast(Longitude as double) lon,
         try_cast(LocalDate as date) fecha, try_cast(LimitingMag as double) mag_limite,
         try_cast(SQMReading as double) sqm_mag_arcsec2, CloudCover nubosidad, LocationComment entorno, Country pais,
         st_point(try_cast(Longitude as double), try_cast(Latitude as double)) geometry
  from gan_raw where Country ilike 'Chile'
    and try_cast(Latitude as double) between -56.5 and -17 and try_cast(Longitude as double) between -110 and -66"""),
  "id, fecha::varchar fecha, mag_limite, sqm_mag_arcsec2, entorno, cut")

# 2) NASA FIRMS VIIRS S-NPP: detecciones de fuego/calor 2023-2025
files = sorted(glob.glob(f'{R}/firms/viirs-snpp_*_Chile.csv'))
save('firms_viirs_chile_2023_2025', join_cut(f"""
  select acq_date::date fecha, acq_time hora_utc, daynight dia_noche, confidence confianza, frp frp_mw, bright_ti4, type tipo,
         st_point(longitude, latitude) geometry from read_csv({files}, union_by_name=true)"""),
  None)
# web: solo detecciones de confianza nominal/alta y tipo 0 (vegetación presunta), para quedar < 20 MB
c.sql(f"copy (select fecha::varchar fecha, frp_mw, cut, geometry from firms_viirs_chile_2023_2025 where confianza in ('n','h') and tipo = 0) to '{W}/firms_viirs_chile_2023_2025.geojson' with (format gdal, driver 'GeoJSON', layer_creation_options 'COORDINATE_PRECISION=4')")

# 3) USGS: sismos M>=4.5 2000-2026 en caja de Chile
save('sismos_usgs_m45_2000_2026', join_cut(f"""
  select mag, place lugar, to_timestamp(time/1000) fecha_utc,
         st_z(geom) prof_km, id, st_setcrs(st_force2d(geom), 'EPSG:4326') geometry
  from st_read('{R}/sismos/usgs_chile_m45_2000_2026.geojson')"""),
  "mag, prof_km, fecha_utc::varchar fecha_utc, lugar")

# 4) OSM: luminarias públicas mapeadas (highway=street_lamp)
save('osm_luminarias_chile', join_cut(f"""
  select "@id" osm_id, lamp_type tipo, "light:colour" color_luz, "light:method" tecnologia, lamp_mount montaje,
         st_point("@lon", "@lat") geometry from read_csv('{R}/osm/street_lamps_cl.csv', all_varchar=false)"""),
  "osm_id, tipo, color_luz, tecnologia, cut")

# 5) Agregado por comuna (polígonos para el visor)
c.sql("""create or replace table extra_por_comuna as
 select com.cut, com.comuna, com.region,
   (select count(*) from globeatnight_chile g where g.cut=com.cut) gan_n_obs,
   (select median(mag_limite) from globeatnight_chile g where g.cut=com.cut and mag_limite between 0 and 7) gan_mag_limite_mediana,
   (select case when count(*) >= 20 then median(sqm_mag_arcsec2) end from globeatnight_chile g where g.cut=com.cut and sqm_mag_arcsec2 between 15 and 23) gan_sqm_mediana,
   (select count(*) from globeatnight_chile g where g.cut=com.cut and sqm_mag_arcsec2 between 15 and 23) gan_sqm_n,
   (select count(*) from firms_viirs_chile_2023_2025 f where f.cut=com.cut and year(fecha)=2023) fuego_n_2023,
   (select count(*) from firms_viirs_chile_2023_2025 f where f.cut=com.cut and year(fecha)=2024) fuego_n_2024,
   (select count(*) from firms_viirs_chile_2023_2025 f where f.cut=com.cut and year(fecha)=2025) fuego_n_2025,
   (select count(*) from sismos_usgs_m45_2000_2026 s where s.cut=com.cut) sismos_m45_epicentro_n,
   (select count(*) from osm_luminarias_chile l where l.cut=com.cut) osm_luminarias_n,
   com.geometry
 from com""")
c.sql(f"copy extra_por_comuna to '{O}/extra_por_comuna.parquet' (format parquet)")
c.sql(f"copy (select * exclude geometry, st_simplifypreservetopology(geometry, 0.003) geometry from extra_por_comuna) to '{W}/extra_por_comuna.geojson' with (format gdal, driver 'GeoJSON', layer_creation_options 'COORDINATE_PRECISION=4')")

# 6) Clima espacial (serie diaria GFZ desde 1932; sin geometría)
rows = []
for line in open(f'{R}/espacio/Kp_ap_Ap_SN_F107_since_1932.txt'):
    if line.startswith('#') or not line.strip(): continue
    p = line.split()
    kp = [float(x) for x in p[7:15]]
    rows.append(dict(fecha=f"{p[0]}-{p[1]}-{p[2]}", kp_max=max(kp), kp_sum=round(sum(kp),3), ap=int(p[23]),
                     sn_manchas=int(p[24]), f107_obs=float(p[25]), f107_adj=float(p[26])))
json.dump(rows, open(f'{O}/raw/espacio/_kp_diario.json', 'w'))
c.sql(f"""copy (select fecha::date fecha, kp_max, kp_sum, ap, nullif(sn_manchas,-1) sn_manchas, nullif(f107_obs,-1) f107_obs, nullif(f107_adj,-1) f107_adj
          from read_json('{O}/raw/espacio/_kp_diario.json')) to '{O}/clima_espacial_diario_1932_2026.parquet' (format parquet)""")
c.sql(f"""copy (select strftime(date_trunc('month', fecha::date), '%Y-%m') mes, max(kp_max) kp_max, round(avg(ap),1) ap_medio, round(avg(nullif(sn_manchas,-1)),1) manchas_solares
          from read_json('{O}/raw/espacio/_kp_diario.json') where fecha >= '2000-01-01' group by 1 order by 1) to '{W}/clima_espacial_mensual_2000_2026.json' (format json, array true)""")
print('kp dias', len(rows))
