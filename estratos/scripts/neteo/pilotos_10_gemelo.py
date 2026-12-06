# Gemelo base de las zonas piloto NETEO: un GeoJSON por zona con edificios, calles, árboles, áreas verdes,
# normativa, manzanas con población y una grilla de 10 m con cobertura, NDVI, LST, altura de copa, albedo e impermeabilidad.
# Uso: uv run --with duckdb,rasterio,geopandas,pyarrow,scipy,numpy,shapely python scripts/neteo/pilotos_10_gemelo.py
import json, os, datetime
import numpy as np, pandas as pd, geopandas as gpd, rasterio, shapely
from shapely.geometry import box, mapping
from rasterio.warp import reproject, Resampling
from rasterio.transform import from_origin
from scipy import ndimage

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
D = lambda *p: os.path.join(R, 'data', *p)
OUT = D('neteo', 'pilotos')

# Zonas (lon/lat del centro y medio lado en m, o polígono). Elegidas con pilotos_01_celdas.py y pilotos_02_eriazos.py.
ZONAS = [
    dict(id='santiago-centro', nombre='Santiago centro: Paseo Ahumada / Huérfanos / Plaza de Armas', tipo='zona_existente',
         lon=-70.6505, lat=-33.4390, half=250,
         por_que='Manzanas densas del casco histórico, edificios en altura, poco arbolado, alto flujo peatonal.'),
    dict(id='cerro-navia', nombre='Cerro Navia: barrio residencial caliente', tipo='zona_existente',
         lon=-70.7359, lat=-33.4182, half=250,
         por_que='Celda de 400 m más caliente de Cerro Navia (LST verano media ~41 °C, NDVI 0,15) con >2500 habitantes; comuna con alta pobreza.'),
    dict(id='eriazo-pudahuel', nombre='Sitio eriazo de ~48 ha en Pudahuel', tipo='terreno_vacio',
         eriazo_id=460, half=None,
         por_que='Mayor mancha continua dentro del límite urbano PRMS con WorldCover suelo desnudo/pastizal, NDVI<0,25, sin edificios, calles ni áreas verdes OSM.'),
]

CELL = 10.0
UTM = 'EPSG:32719'


def zona_bbox_utm(z):
    if z.get('eriazo_id') is not None:
        e = gpd.read_parquet(os.path.join(OUT, 'raw', 'eriazos_candidatos.parquet'))
        poly = e[e.id == z['eriazo_id']].to_crs(UTM).geometry.iloc[0]
        z['poligono_eriazo'] = gpd.GeoSeries([poly], crs=UTM).to_crs(4326).iloc[0]
        z['ha'] = float(e[e.id == z['eriazo_id']].ha.iloc[0])
        x0, y0, x1, y1 = poly.buffer(60).bounds
    else:
        p = gpd.GeoSeries([shapely.Point(z['lon'], z['lat'])], crs=4326).to_crs(UTM).iloc[0]
        x0, y0, x1, y1 = p.x - z['half'], p.y - z['half'], p.x + z['half'], p.y + z['half']
    # alinear a la grilla del NDVI (múltiplos de 10 m)
    x0, y0 = np.floor(x0 / CELL) * CELL, np.floor(y0 / CELL) * CELL
    x1, y1 = np.ceil(x1 / CELL) * CELL, np.ceil(y1 / CELL) * CELL
    return x0, y0, x1, y1


def grid_layer(path, x0, y0, nx, ny, how=Resampling.bilinear, dtype=np.float32):
    if not os.path.exists(path):
        return None
    with rasterio.open(path) as s:
        dst = np.full((ny, nx), np.nan if np.issubdtype(dtype, np.floating) else 0, dtype)
        reproject(rasterio.band(s, 1), dst, dst_transform=from_origin(x0, y0 + ny * CELL, CELL, CELL), dst_crs=UTM,
                  resampling=how, dst_nodata=np.nan if np.issubdtype(dtype, np.floating) else 0)
    return dst


def chm_layers(x0, y0, x1, y1, nx, ny, zid=None):
    """Altura de copa Meta/WRI 1 m: máxima y fracción de copa >=2 m por celda de 10 m, y árboles detectados por máximos locales."""
    p = D('neteo', 'arbolado', 'raw', f'chm_{zid}.tif')
    if not os.path.exists(p):
        p = D('neteo', 'arbolado', 'raw', '210231031.tif')
    if not os.path.exists(p):
        return None, None, None
    res = 1.0
    w, h = int((x1 - x0) / res), int((y1 - y0) / res)
    with rasterio.open(p) as s:
        a = np.zeros((h, w), np.float32)
        reproject(rasterio.band(s, 1), a, dst_transform=from_origin(x0, y1, res, res), dst_crs=UTM, resampling=Resampling.bilinear)
    blk = a.reshape(ny, 10, nx, 10)
    hmax = blk.max(axis=(1, 3))
    frac = (blk >= 2).mean(axis=(1, 3))
    # árboles: máximos locales >=3 m en ventana de 5 m (radio de copa típico urbano)
    sm = ndimage.gaussian_filter(a, 1)
    mx = ndimage.maximum_filter(sm, size=5)
    pk = np.argwhere((sm == mx) & (sm >= 3))
    trees = []
    for r, c in pk:
        # radio de copa aproximado: extensión de >=2 m alrededor (área del componente/max)
        trees.append((x0 + (c + 0.5) * res, y1 - (r + 0.5) * res, float(a[r, c])))
    return hmax[::-1], frac[::-1], trees  # [::-1]: filas de sur a norte como el resto de la grilla


def main():
    import duckdb
    c = duckdb.connect(); c.sql('install spatial; load spatial')
    wc_path = D('sim', 'fuego-aire', 'raw', 'worldcover_stgo.tif')
    for z in ZONAS:
        x0, y0, x1, y1 = zona_bbox_utm(z)
        nx, ny = int((x1 - x0) / CELL), int((y1 - y0) / CELL)
        bb = gpd.GeoSeries([box(x0, y0, x1, y1)], crs=UTM).to_crs(4326).iloc[0]
        lo0, la0, lo1, la1 = bb.bounds
        wkt = bb.wkt
        feats = []

        def add(gdf, capa, props):
            gdf = gdf.copy()
            for _, r in gdf.iterrows():
                pr = {'capa': capa}
                for k in props:
                    v = r[k]
                    if v is None or (not isinstance(v, (list, np.ndarray)) and pd.isna(v)):
                        v = None
                    elif isinstance(v, np.bool_):
                        v = bool(v)
                    elif isinstance(v, (np.floating, float)):
                        v = None if np.isnan(v) else round(float(v), 3)
                    elif isinstance(v, (np.integer,)):
                        v = int(v)
                    elif isinstance(v, (list, np.ndarray)):
                        v = list(map(str, v))
                    pr[k] = v if isinstance(v, (str, int, float, bool, list, type(None))) else str(v)
                feats.append({'type': 'Feature', 'properties': pr, 'geometry': mapping(r.geometry)})

        def q(sql):
            df = c.sql(sql).df()
            if df.empty:
                return gpd.GeoDataFrame(df, geometry=[], crs=4326)
            df['geometry'] = gpd.GeoSeries.from_wkb(df.pop('wkb').apply(bytes))
            return gpd.GeoDataFrame(df, geometry='geometry', crs=4326)

        flt = f"st_intersects(geometry, st_geomfromtext('{wkt}'))"
        # edificios
        e = q(f"""select id, height, height_src, num_floors, min_height, roof_shape, class, cut, manzent,
                 st_aswkb(geometry) wkb from read_parquet('{D('base','edificios_santiago.parquet')}') where {flt}""")
        if len(e):
            eu = e.to_crs(UTM)
            e['area_m2'] = eu.area.round(1)
            # orientación del eje mayor (azimut 0-180) del rectángulo mínimo: insumo para techos y fachadas
            def az(g):
                r = g.minimum_rotated_rectangle
                pts = list(r.exterior.coords)
                d = [(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) for i in range(2)]
                dx, dy = max(d, key=lambda v: v[0] ** 2 + v[1] ** 2)
                return round(float(np.degrees(np.arctan2(dx, dy)) % 180), 1)
            e['azimut_eje'] = [az(g) for g in eu.geometry]
            e['altura_estimada'] = ~e.height_src.isin(['overture', 'pisos'])
        add(e, 'edificio', ['id', 'height', 'height_src', 'altura_estimada', 'num_floors', 'min_height', 'roof_shape', 'class', 'area_m2', 'azimut_eje', 'cut', 'manzent'])
        # calles
        v = q(f"""select id, subtype, class, subclass, name, surface, st_aswkb(st_intersection(geometry, st_geomfromtext('{wkt}'))) wkb
                 from read_parquet('{D('base','vialidad_santiago.parquet')}') where {flt}""")
        add(v, 'calle', ['id', 'subtype', 'class', 'subclass', 'name', 'surface'])
        # árboles OSM
        t = q(f"""select osm_id, especie, genero, leaf_type, st_aswkb(geometry) wkb from read_parquet('{D('ambiente','arbolado_osm.parquet')}') where {flt}""")
        add(t, 'arbol_osm', ['osm_id', 'especie', 'genero', 'leaf_type'])
        # áreas verdes OSM e IPT
        av = q(f"""select osm_id, tipo, valor, nombre, publico, area_m2, st_aswkb(geometry) wkb from read_parquet('{D('ambiente','areas_verdes_osm.parquet')}') where {flt}""")
        add(av, 'area_verde_osm', ['osm_id', 'tipo', 'valor', 'nombre', 'publico', 'area_m2'])
        # normativa
        n = q(f"""select cut, comuna, zona, nombre_zona, uso_simpl, usos_permitidos, usos_prohibidos, altura_max_m, densidad_max_hab_ha,
                 coef_constructibilidad, coef_ocupacion, fuente_zona, fuente_altura, chequeo_vigencia,
                 st_aswkb(st_intersection(geometry, st_geomfromtext('{wkt}'))) wkb from read_parquet('{D('urbano','zonificacion_rm_altura.parquet')}') where {flt}""")
        add(n, 'normativa', ['cut', 'comuna', 'zona', 'nombre_zona', 'uso_simpl', 'usos_permitidos', 'usos_prohibidos', 'altura_max_m',
                             'densidad_max_hab_ha', 'coef_constructibilidad', 'coef_ocupacion', 'fuente_zona', 'fuente_altura', 'chequeo_vigencia'])
        # patrimonio (ZCH, ICH, monumentos): restricción dura para el generador
        for f, capa, cols in [('ipt_patrimonio_zch.parquet', 'patrimonio_zch', None), ('ipt_patrimonio_ich.parquet', 'patrimonio_ich', None),
                              ('cmn_monumentos_poligonos.parquet', 'monumento_cmn', None)]:
            try:
                pg = q(f"select * exclude(geometry), st_aswkb(geometry) wkb from read_parquet('{D('urbano', f)}') where {flt}")
                keep = [k for k in pg.columns if k != 'geometry' and pg[k].dtype == object][:6]
                add(pg, capa, keep)
            except Exception as ex:
                print('patrimonio', f, ex)
        # puntos de interés turístico y humedales urbanos (data/neteo/turismo, data/neteo/humedales)
        try:
            pt = q(f"select id, nombre, tipo, fuente, wikidata, sitelinks, pageviews_2025, st_aswkb(geometry) wkb from read_parquet('{D('neteo','turismo','poi_turismo.parquet')}') where {flt}")
            add(pt, 'poi_turismo', ['id', 'nombre', 'tipo', 'fuente', 'wikidata', 'sitelinks', 'pageviews_2025'])
            hu = q(f"select nombre, cut, fecha_declaracion, estado_vigencia, superficie_ha, st_aswkb(geometry) wkb from read_parquet('{D('neteo','humedales','humedales_urbanos.parquet')}') where {flt}")
            add(hu, 'humedal_urbano', ['nombre', 'cut', 'fecha_declaracion', 'estado_vigencia', 'superficie_ha'])
        except Exception as ex:
            print('poi/humedales', ex)
        # manzanas con población (Censo 2024)
        m = q(f"""select manzent_str manzent, cut, COMUNA comuna, n_per, n_hog, n_vp, n_edad_0_5, n_edad_60_mas, n_tipo_viv_casa, n_tipo_viv_depto,
                 n_viv_hacinadas, st_aswkb(geometry) wkb from read_parquet('{D('base','manzanas_censo2024.parquet')}') where {flt}""")
        add(m, 'manzana_censo', ['manzent', 'cut', 'comuna', 'n_per', 'n_hog', 'n_vp', 'n_edad_0_5', 'n_edad_60_mas', 'n_tipo_viv_casa',
                                  'n_tipo_viv_depto', 'n_viv_hacinadas'])
        if z.get('poligono_eriazo') is not None:
            feats.append({'type': 'Feature', 'properties': {'capa': 'sitio_eriazo', 'ha_detectadas': z.get('ha')}, 'geometry': mapping(z['poligono_eriazo'])})

        # grilla de 10 m (filas de sur a norte, columnas de oeste a este)
        layers = {}
        def put(name, arr, nd=2):
            if arr is None:
                return
            a = arr[::-1]  # reproject entrega norte->sur; guardamos sur->norte
            layers[name] = [None if not np.isfinite(x) else round(float(x), nd) for x in a.ravel()]
        put('ndvi', grid_layer(D('ambiente', 'sat_ndvi_s2_2026-11.tif'), x0, y0, nx, ny), 3)
        put('lst_verano_c', grid_layer(D('ambiente', 'sat_lst_landsat_verano2026.tif'), x0, y0, nx, ny), 1)
        wc = grid_layer(wc_path, x0, y0, nx, ny, Resampling.nearest, np.uint8)
        if wc is not None:
            layers['worldcover'] = [int(x) for x in wc[::-1].ravel()]
        put('albedo', grid_layer(D('neteo', 'superficie', 'albedo_s2_verano.tif'), x0, y0, nx, ny), 3)
        imp = grid_layer(D('neteo', 'superficie', 'impermeable_10m.tif'), x0, y0, nx, ny, Resampling.nearest, np.uint8)
        if imp is not None:
            layers['impermeable'] = [int(x) for x in imp[::-1].ravel()]
        hmax, frac, trees = chm_layers(x0, y0, x1, y1, nx, ny, z['id'])
        if hmax is not None:
            layers['copa_hmax_m'] = [round(float(x), 1) for x in hmax.ravel()]
            layers['copa_frac'] = [round(float(x), 2) for x in frac.ravel()]
            tg = gpd.GeoDataFrame({'altura_m': [round(h, 1) for *_, h in trees]},
                                  geometry=gpd.points_from_xy([a for a, *_ in trees], [b for _, b, _ in trees]), crs=UTM).to_crs(4326)
            add(tg, 'arbol_chm', ['altura_m'])

        def stat(k):
            a = np.array([x for x in layers.get(k, []) if x is not None], float)
            return None if a.size == 0 else dict(media=round(float(a.mean()), 3), p10=round(float(np.percentile(a, 10)), 3), p90=round(float(np.percentile(a, 90)), 3))
        wcl = np.array(layers.get('worldcover', []))
        resumen = dict(
            area_ha=round((x1 - x0) * (y1 - y0) / 1e4, 2),
            n_edificios=int(len(e)), huella_edificios_m2=round(float(e.area_m2.sum()), 0) if len(e) else 0,
            pct_altura_estimada=round(100 * float(e.altura_estimada.mean()), 1) if len(e) else None,
            altura_media_m=round(float(e.height.mean()), 1) if len(e) else None,
            n_arboles_osm=int(len(t)), n_arboles_chm=len(trees) if trees is not None else None,
            poblacion_manzanas_tocadas=int(m.n_per.fillna(0).sum()) if len(m) else 0,
            ndvi=stat('ndvi'), lst_verano_c=stat('lst_verano_c'), albedo=stat('albedo'),
            copa_frac_media=stat('copa_frac'), impermeable_frac=stat('impermeable'),
            worldcover_pct={str(k): round(100 * float((wcl == k).mean()), 1) for k in np.unique(wcl)} if wcl.size else None,
        )
        fc = {
            'type': 'FeatureCollection',
            'neteo': dict(id=z['id'], nombre=z['nombre'], tipo_entrada=z['tipo'], por_que=z['por_que'],
                          generado=datetime.date.today().isoformat(), bbox_4326=[lo0, la0, lo1, la1], resumen=resumen,
                          capas_vectoriales=sorted({f['properties']['capa'] for f in feats})),
            'grilla': dict(crs=UTM, origen_xy_suroeste=[x0, y0], celda_m=CELL, nx=nx, ny=ny,
                           orden='fila mayor, filas de sur a norte, columnas de oeste a este; indice = fila*nx + col',
                           leyenda_worldcover={10: 'árboles', 20: 'matorral', 30: 'pastizal', 40: 'cultivo', 50: 'construido', 60: 'suelo desnudo',
                                               70: 'nieve', 80: 'agua', 90: 'humedal', 95: 'manglar', 100: 'musgo'},
                           fuentes=dict(ndvi='Sentinel-2 L2A mediana nov-2026 (data/ambiente)', lst_verano_c='Landsat 8/9 ST_B10 mediana verano 2025-26, 30 m remuestreado',
                                        worldcover='ESA WorldCover 2021 v200', albedo='Sentinel-2, Bonafoni & Sekertekin 2020 (data/neteo/superficie)',
                                        impermeable='WorldCover+NDVI (data/neteo/superficie)', copa_hmax_m='Meta/WRI High Resolution Canopy Height v1 (1 m, ~2018-2020)',
                                        copa_frac='fracción de píxeles de 1 m con copa >=2 m'),
                           capas=layers),
            'features': feats,
        }
        p = os.path.join(OUT, f"{z['id']}.geojson")
        with open(p, 'w') as fh:
            json.dump(fc, fh, ensure_ascii=False, separators=(',', ':'))
        print(z['id'], nx, ny, len(feats), 'features', round(os.path.getsize(p) / 1e6, 2), 'MB', json.dumps(resumen, ensure_ascii=False)[:600])


if __name__ == '__main__':
    main()
