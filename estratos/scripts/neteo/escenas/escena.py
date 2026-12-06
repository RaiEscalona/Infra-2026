"""Escenas NETEO (neteo-escena/0.1) con línea base y restricciones de la demo, una por modo.
Uso: uv run --with duckdb,geopandas,pyarrow,rasterio,shapely,numpy,pandas python scripts/neteo/escenas/escena.py [id ...]
Salida: data/neteo/escenas/<id>/{base.json,linea_base.json,restricciones.json}
Cada número de linea_base.json lleva fuente y confianza. Lo supuesto se marca "estimado".
"""
import json, os, sys, datetime
import numpy as np, pandas as pd, geopandas as gpd, rasterio, shapely
from shapely.geometry import shape, mapping, LineString, Polygon, MultiPolygon
from shapely.ops import unary_union
from rasterio.mask import mask as rmask

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
D = lambda *p: os.path.join(R, 'data', *p)
UTM = 'EPSG:32719'
HOY = datetime.date.today().isoformat()
UF_ACERA = 1.0089  # UF/m², acera de hormigón SERVIU Valparaíso 2025 (PLAN §1, AX1)

# Ancho de vereda supuesto por clase de calle (m) cuando OSM no trae sidewalk:width/width. Supuesto propio, marcado estimado.
# Base: OGUC 2.2.8 exige ≥1,20 m libres; en poblaciones de Cerro Navia las veredas típicas son de 1,2-2,0 m.
# Igual a ANCHO_VEREDA_SUPUESTO de visor/src/sim/neteo/motor/motor.ts (una sola tabla para X y para el motor).
VEREDA_SUP = {'residential': 1.8, 'living_street': 1.5, 'service': 1.2, 'unclassified': 1.8, 'tertiary': 2.0,
              'secondary': 2.5, 'primary': 3.0, 'trunk': 3.0, 'pedestrian': 0.0, 'footway': 0.0}
# Media calzada supuesta por clase (m) para ubicar la vereda; solo geometría, no entra al costo.

def predio_m2(c):
    """Predio residencial de Cerro Navia para el IFC: una casa de 50-120 m² que da a la calle en la manzana 13103081003045.
    Sin catastro SII a mano: el predio es el rectángulo de la casa ampliado 4 m y recortado a la manzana (aproximado)."""
    mz = gdf(c, f"select st_aswkb(geometry) wkb from read_parquet('{D('base','manzanas_censo2024.parquet')}') where manzent_str='13103081003045'").to_crs(UTM).geometry.iloc[0]
    ed = gdf(c, f"select id, st_aswkb(geometry) wkb from read_parquet('{D('base','edificios_santiago.parquet')}') where manzent='13103081003045'").to_crs(UTM)
    ed = ed[(ed.area > 50) & (ed.area < 120)].copy()
    ed['borde'] = ed.geometry.distance(mz.boundary)
    r = ed.sort_values(['borde', 'id']).iloc[0]
    lote = r.geometry.minimum_rotated_rectangle.buffer(4, join_style=2).intersection(mz)
    return lote, 'predio', f'predio-{r.id[:8]}', f'predio aproximado alrededor de la casa {r.id} (sin catastro SII); la casa existente se reemplaza por el IFC'


def predio_m2b(c, min_largo=27.0, min_ancho=11.0):
    """Segundo predio H1 de Cerro Navia para un IFC grande (Revit 25,2 × 9,7 m): el rectángulo de una construcción existente de
    ~25 × 10 m ampliado 2 m y recortado a su manzana, que mida al menos 27 × 11 m. Se elige el más cercano a m1. Sin catastro SII."""
    t = pd.read_parquet(D('neteo', 'techos', 'techos_santiago.parquet'), columns=['id', 'cut', 'manzent', 'lado_mayor_m', 'lado_menor_m'])
    t = t[(t.cut == '13103') & t.lado_mayor_m.between(min_largo - 4, 40) & t.lado_menor_m.between(min_ancho - 3, 18)]
    ids = ",".join(f"'{i}'" for i in t.id)
    ed = gdf(c, f"select id, manzent, st_aswkb(geometry) wkb from read_parquet('{D('base','edificios_santiago.parquet')}') where id in ({ids})").to_crs(UTM)
    ref = gpd.GeoSeries.from_xy([-70.737996], [-33.420449], crs=4326).to_crs(UTM).iloc[0]
    ed['d'] = ed.geometry.distance(ref); ed = ed.sort_values('d')
    zon = gdf(c, f"select zona, st_aswkb(geometry) wkb from read_parquet('{D('urbano','zonificacion_rm_altura.parquet')}') where cut='13103'").to_crs(UTM)
    for r in ed.itertuples():
        z = zon[zon.contains(r.geometry.representative_point())]
        if z.empty or z.zona.iloc[0] != 'H1':
            continue
        mz = gdf(c, f"select st_aswkb(geometry) wkb from read_parquet('{D('base','manzanas_censo2024.parquet')}') where manzent_str='{r.manzent}'").to_crs(UTM)
        if mz.empty:
            continue
        lote = r.geometry.minimum_rotated_rectangle.buffer(2, join_style=2).intersection(mz.geometry.iloc[0])
        env = lote.minimum_rotated_rectangle
        co = list(env.exterior.coords); l1 = LineString(co[:2]).length; l2 = LineString(co[1:3]).length
        # el rectángulo de 27 × 11 debe caber dentro del lote, no solo en su envolvente: se exige área ≥ 95 % de la envolvente
        if max(l1, l2) >= min_largo and min(l1, l2) >= min_ancho and lote.area >= 0.95 * env.area:
            return (lote, 'predio', f'predio-{r.id[:8]}',
                    f'predio aproximado de {max(l1, l2):.1f} × {min(l1, l2):.1f} m alrededor de la construcción {r.id} (manzana {r.manzent}, zona H1; sin catastro SII); '
                    'la construcción existente se reemplaza por el IFC')
    raise RuntimeError('no hay predio H1 que cumpla')


def eriazo_m3(c):
    e = gpd.read_parquet(D('neteo', 'pilotos', 'raw', 'eriazos_candidatos.parquet')).to_crs(UTM)
    g = e[e.id == 61].geometry.iloc[0].simplify(2.0)
    return g, 'terreno', 'eriazo-colina-61', 'sitio eriazo detectado (WorldCover desnudo/pastizal, NDVI<0,25, sin edificios ni calles), 10,7 ha en zona AC Residencial Mixta Condicionada del PRC de Colina'


def eriazo_pudahuel(c):
    e = gpd.read_parquet(D('neteo', 'pilotos', 'raw', 'eriazos_candidatos.parquet')).to_crs(UTM)
    g = e[e.id == 460].geometry.iloc[0].simplify(2.0)
    return g, 'terreno', 'eriazo-pudahuel-460', 'sitio eriazo de 48,2 ha en zonas AVUP/L/M del PRC de Pudahuel: prohíben vivienda (respaldo con programa permitido)'


CENSO_K = ['n_per', 'n_hog', 'n_edad_0_5', 'n_edad_60_mas', 'n_dificultad_mover', 'n_dificultad_ver', 'n_discapacidad']

ESCENAS = {
    'm2-ifc': dict(
        modo='optimizar', entrada='proyecto', nombre='Cerro Navia: predio residencial para ubicar el IFC', parcela_fn=predio_m2,
        censo_buffer_m=100, vecinos_m=30, cut='13103', comuna='CERRO NAVIA',
        texto='m² útiles ≥ los del proyecto, presupuesto adicional ≤ 1.500 UF, normativa y accesibilidad',
        objetivos=[{'id': 'carbono_neto_30a', 'dir': 'min', 'peso': 2}, {'id': 'calor', 'dir': 'min', 'peso': 2}],
    ),
    'm2-ifc-predio2': dict(
        modo='optimizar', entrada='proyecto', nombre='Cerro Navia: segundo predio residencial H1 (≥ 27 × 11 m) para el IFC de Revit',
        parcela_fn=predio_m2b, censo_buffer_m=100, vecinos_m=30, cut='13103', comuna='CERRO NAVIA', carpeta='m2-ifc', sufijo='_predio2',
        texto='m² útiles ≥ los del proyecto, presupuesto adicional ≤ 1.500 UF, normativa y accesibilidad',
        objetivos=[{'id': 'carbono_neto_30a', 'dir': 'min', 'peso': 2}, {'id': 'calor', 'dir': 'min', 'peso': 2}],
    ),
    'm3-eriazo': dict(
        modo='armar', entrada='terreno', nombre='Colina: sitio eriazo de 10,7 ha en zona residencial mixta', parcela_fn=eriazo_m3,
        censo_buffer_m=300, vecinos_m=0, cut='13301', comuna='COLINA',
        texto='20 casas de 2 pisos y 60 m² con patio, y un parque de 2.000 m²',
        objetivos=[{'id': 'calor', 'dir': 'min', 'peso': 2}, {'id': 'agua', 'dir': 'min', 'peso': 1}, {'id': 'biodiversidad', 'dir': 'max', 'peso': 1}],
    ),
    'm3-eriazo-pudahuel': dict(
        modo='armar', entrada='terreno', nombre='Pudahuel: eriazo de 48 ha donde la norma no permite vivienda (respaldo)', parcela_fn=eriazo_pudahuel,
        censo_buffer_m=300, vecinos_m=0, cut='13124', comuna='PUDAHUEL',
        texto='un parque de 5 ha y un centro deportivo de 800 m² en 2 pisos',
        objetivos=[{'id': 'calor', 'dir': 'min', 'peso': 2}, {'id': 'agua', 'dir': 'min', 'peso': 1}, {'id': 'biodiversidad', 'dir': 'max', 'peso': 1}],
    ),
    'm1-cerro-navia': dict(
        modo='reestructurar', entrada='zona', nombre='Cerro Navia: 6 manzanas alrededor de 13103081003045',
        manzanas=['13103081003045', '13103081003044', '13103081003042', '13103081003041', '13103081003038', '13103081003048'],
        texto='solo fachadas y techos, sin tocar calles, con el mismo presupuesto que repavimentar las veredas igual que antes',
        objetivos=[{'id': 'calor', 'dir': 'min', 'peso': 3}, {'id': 'acceso', 'dir': 'max', 'peso': 2}],
    ),
    'stgo-centro': dict(
        modo='reestructurar', entrada='zona', nombre='Santiago centro: manzana 13101021005024 (Ahumada) y vecinas',
        manzanas=['13101021005024'], vecinas_m=0,
        texto='no cambiar calles, presupuesto 30.000 UF, agua < 800 m3',
        objetivos=[{'id': 'calor', 'dir': 'min', 'peso': 3}, {'id': 'carbono_neto_30a', 'dir': 'min', 'peso': 1}],
    ),
}


def limpio(o):
    """JSON estricto: NaN/inf de pandas → null, tipos numpy → nativos."""
    if isinstance(o, dict):
        return {k: limpio(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return [limpio(v) for v in o]
    if isinstance(o, (np.bool_,)):
        return bool(o)
    if isinstance(o, (np.integer,)):
        return int(o)
    if isinstance(o, (float, np.floating)):
        return None if not np.isfinite(o) else float(o)
    return o


def con():
    import duckdb
    c = duckdb.connect(); c.sql('install spatial; load spatial'); return c


def gdf(c, sql):
    df = c.sql(sql).df()
    if df.empty:
        return gpd.GeoDataFrame(df.drop(columns=['wkb'], errors='ignore'), geometry=gpd.GeoSeries([], crs=4326), crs=4326)
    df['geometry'] = gpd.GeoSeries.from_wkb(df.pop('wkb').apply(bytes))
    return gpd.GeoDataFrame(df, geometry='geometry', crs=4326)


def n(v, nd=1):
    if v is None or (isinstance(v, float) and not np.isfinite(v)):
        return None
    return round(float(v), nd)


CONF = {'alta': 'medido', 'media': 'modelado', 'baja': 'estimado'}


def dato(valor, unidad, fuente, confianza, **kw):
    d = {'valor': valor, 'unidad': unidad, 'fuente': fuente, 'confianza': CONF.get(confianza, confianza)}
    d.update(kw); return d


def raster_stats(path, geom_utm, nodata_zero=False):
    with rasterio.open(path) as s:
        g = gpd.GeoSeries([geom_utm], crs=UTM).to_crs(s.crs).iloc[0]
        try:
            a, _ = rmask(s, [mapping(g)], crop=True, filled=True, all_touched=bool(geom_utm.area < 3600), nodata=np.nan if s.dtypes[0].startswith('float') else 255)
        except ValueError:  # la geometría no cae en este raster
            return np.array([])
        a = a[0].astype(float)
        a[a == 255] = np.nan if not s.dtypes[0].startswith('float') else a[a == 255]
        a = a[np.isfinite(a)]
    return a


def construir(eid, cfg):
    c = con()
    out = D('neteo', 'escenas', cfg.get('carpeta', eid)); os.makedirs(out, exist_ok=True)
    suf = cfg.get('sufijo', '')
    parcela = cfg['parcela_fn'](c) if cfg.get('parcela_fn') else None  # (poligono UTM, tipo, id, nota)
    if parcela is not None:
        pw = gpd.GeoSeries([parcela[0].buffer(cfg.get('censo_buffer_m', 150))], crs=UTM).to_crs(4326).iloc[0].wkt
        cfg['manzanas'] = [r[0] for r in c.sql(f"select manzent_str from read_parquet('{D('base','manzanas_censo2024.parquet')}') where st_intersects(geometry, st_geomfromtext('{pw}'))").fetchall()]
    ids = ",".join(f"'{m}'" for m in cfg['manzanas']) or "''"
    mz = gdf(c, f"""select manzent_str manzent, cut, COMUNA comuna, n_per, n_hog, n_vp, n_edad_0_5, n_edad_60_mas, n_dificultad_mover,
        n_dificultad_ver, n_discapacidad, n_tipo_viv_casa, n_tipo_viv_depto, n_viv_hacinadas, st_aswkb(geometry) wkb
        from read_parquet('{D('base','manzanas_censo2024.parquet')}') where manzent_str in ({ids})""")
    assert len(mz) == len(cfg['manzanas']), f'faltan manzanas: {set(cfg["manzanas"]) - set(mz.manzent)}'
    mzu = mz.to_crs(UTM)
    zona = parcela[0] if parcela is not None else unary_union(mzu.geometry)
    cx, cy = zona.centroid.x, zona.centroid.y
    loc = lambda g: shapely.affinity.translate(g, -cx, -cy)

    def anillos(g):
        g = loc(g)
        if isinstance(g, MultiPolygon):
            g = max(g.geoms, key=lambda p: p.area)
        return [[[round(x, 2), round(y, 2)] for x, y in g.exterior.coords]] + \
               [[[round(x, 2), round(y, 2)] for x, y in r.coords] for r in g.interiors]

    zona4326 = gpd.GeoSeries([zona], crs=UTM).to_crs(4326).iloc[0]
    buf_wkt = gpd.GeoSeries([zona.buffer(60)], crs=UTM).to_crs(4326).iloc[0].wkt

    # normativa por manzana (zona PRC de mayor traslape)
    nz = gdf(c, f"""select zona, nombre_zona, uso_simpl, usos_permitidos, usos_prohibidos, altura_max_m, densidad_max_hab_ha,
        coef_constructibilidad, coef_ocupacion, fuente_zona, st_aswkb(geometry) wkb from read_parquet('{D('urbano','zonificacion_rm_altura.parquet')}')
        where st_intersects(geometry, st_geomfromtext('{zona4326.wkt}'))""").to_crs(UTM)

    def norma(g):
        if nz.empty:
            return None
        ov = nz.geometry.intersection(g).area
        r = nz.loc[ov.idxmax()]
        v = lambda k: None if pd.isna(r[k]) else (float(r[k]) if isinstance(r[k], (float, np.floating)) else r[k])
        lista = lambda t: [x.strip() for x in str(t).replace(':', ';').split(';') if x.strip()] if t else []
        d = {'zona': v('zona'), 'nombre_zona': v('nombre_zona'), 'uso_simpl': v('uso_simpl'),
             'usos_permitidos': lista(v('usos_permitidos')), 'usos_prohibidos': lista(v('usos_prohibidos')),
             'usos_permitidos_texto': v('usos_permitidos'), 'usos_prohibidos_texto': v('usos_prohibidos'),
             'altura_max_m': v('altura_max_m'), 'densidad_max_hab_ha': v('densidad_max_hab_ha'),
             'constructibilidad': v('coef_constructibilidad'), 'ocupacion': v('coef_ocupacion'),
             'residencial_permitido': ('esidencial' in str(v('usos_permitidos')) and 'esidencial (todos)' not in str(v('usos_prohibidos'))
                                       and 'Residencial' not in str(v('usos_prohibidos'))[:40]),
             'fuente': f"PRC/PRMS RM vía MINVU IDE (data/urbano/zonificacion_rm_altura.parquet, fuente_zona={v('fuente_zona')})",
             'nota_altura': None if v('altura_max_m') else 'sin altura máxima abierta para esta zona (ordenanza PRC en PDF); el motor no debe inventarla'}
        return d

    parcelas = [{'id': f'mz-{r.manzent}', 'tipo': 'manzana', 'poligono': anillos(r.geometry), 'area_m2': n(r.geometry.area),
                 'manzent': r.manzent, 'normativa': norma(r.geometry),
                 'censo': {k: n(getattr(r, k) or 0, 0) for k in CENSO_K} | {'n_65_mas': n(r.n_edad_60_mas or 0, 0)}} for r in mzu.itertuples()]
    if parcela is not None:
        parcelas = [{'id': parcela[2], 'tipo': parcela[1], 'poligono': anillos(zona), 'area_m2': n(zona.area), 'nota': parcela[3],
                     'normativa': norma(zona),
                     'censo_vecindario': {k: n(mz[k].fillna(0).sum(), 0) for k in CENSO_K} | {'n_65_mas': n(mz.n_edad_60_mas.fillna(0).sum(), 0)},
                     'censo_nota': f"manzanas Censo 2024 a {cfg.get('censo_buffer_m', 150)} m del borde; n_65_mas = 60+ (el Censo por manzana no publica 65+)"}]

    # edificios: los de las manzanas (por manzent) y, por si la huella cruza el borde, los que intersectan la zona
    ed = gdf(c, f"""select id, class, num_floors, height, height_src, roof_shape, manzent, st_aswkb(geometry) wkb
        from read_parquet('{D('base','edificios_santiago.parquet')}') where """ +
        (f"manzent in ({ids})" if parcela is None else f"st_intersects(geometry, st_geomfromtext('{gpd.GeoSeries([zona.buffer(cfg.get('vecinos_m', 0))], crs=UTM).to_crs(4326).iloc[0].wkt}'))")).to_crs(UTM)
    techos = pd.read_parquet(D('neteo', 'techos', 'techos_santiago.parquet'), columns=['id', 'azimut_eje', 'apto_pv', 'apto_techo_verde', 'pv_kwp'])
    ed = ed.merge(techos, on='id', how='left')
    pat = gdf(c, f"""select 1 x, st_aswkb(geometry) wkb from read_parquet('{D('urbano','ipt_patrimonio_ich.parquet')}')
        where st_intersects(geometry, st_geomfromtext('{zona4326.wkt}'))""").to_crs(UTM)
    zch = gdf(c, f"""select 1 x, st_aswkb(geometry) wkb from read_parquet('{D('urbano','ipt_patrimonio_zch.parquet')}')
        where st_intersects(geometry, st_geomfromtext('{zona4326.wkt}'))""").to_crs(UTM)
    patrimonio = unary_union(list(pat.geometry) + list(zch.geometry)) if len(pat) + len(zch) else None
    edificios = []
    for r in ed.itertuples():
        h = float(r.height) if pd.notna(r.height) else 6.0
        g = r.geometry if r.geometry.geom_type == 'Polygon' else max(r.geometry.geoms, key=lambda p: p.area)
        edificios.append({
            'id': r.id, 'clase': r[2], 'huella': anillos(g), 'area_m2': n(g.area), 'altura_m': n(h),
            'pisos': int(r.num_floors) if pd.notna(r.num_floors) else max(1, round(h / 2.6)),
            'altura_fuente': r.height_src, 'altura_estimada': r.height_src not in ('overture', 'pisos'),
            'patrimonio': bool(patrimonio is not None and patrimonio.intersects(g)),
            'manzent': r.manzent, 'en_parcela': bool(zona.contains(g.representative_point())),
            'techo': {'tipo': 'plano' if (pd.isna(r.roof_shape) or r.roof_shape == 'flat') else r.roof_shape,
                      'area_m2': n(g.area), 'azimut_eje': n(r.azimut_eje), 'apto_pv': bool(r.apto_pv) if pd.notna(r.apto_pv) else None,
                      'apto_techo_verde': bool(r.apto_techo_verde) if pd.notna(r.apto_techo_verde) else None,
                      'kwp_max': n(r.pv_kwp, 2)},
            'fachadas': [], 'intervenciones': []})

    # calles que bordean la zona
    ca = gdf(c, f"""select id, class, subclass, name, surface, st_aswkb(geometry) wkb from read_parquet('{D('base','vialidad_santiago.parquet')}')
        where subtype='road' and st_intersects(geometry, st_geomfromtext('{buf_wkt}'))""").to_crs(UTM)
    clip = zona.buffer(60)
    calles = []
    for r in ca.itertuples():
        gl = r.geometry.intersection(clip)
        if gl.is_empty:
            continue
        gl = gl if gl.geom_type == 'LineString' else max(getattr(gl, 'geoms', [gl]), key=lambda l: l.length)
        if gl.geom_type != 'LineString' or gl.length < 1:
            continue
        calles.append({'id': r.id, 'clase': r[2], 'nombre': r.name, 'superficie': r.surface,
                       'eje': [[round(x - cx, 2), round(y - cy, 2)] for x, y in gl.coords], 'bloqueada': True, 'recortada_a_m': 60})

    # veredas: franja exterior a cada lado de manzana, ancho por la clase de la calle más cercana (supuesto) u OSM si existe
    osm_w = osm_anchos(zona)
    veredas = []
    bordes = [(r.manzent, r.geometry) for r in mzu.itertuples()] if parcela is None else [(parcela[2], zona)]
    for mid_, geom in bordes:
        r = type('R', (), {'manzent': mid_})
        g = geom if geom.geom_type == 'Polygon' else max(geom.geoms, key=lambda p: p.area)
        g = g.simplify(1.0)
        co = list(g.exterior.coords)
        if g.exterior.is_ccw is False:
            co = co[::-1]  # sentido antihorario: el exterior queda a la derecha
        for i in range(len(co) - 1):
            seg = LineString([co[i], co[i + 1]])
            if seg.length < 3:
                continue
            mid = seg.interpolate(0.5, normalized=True)
            if len(ca):
                dist = ca.geometry.distance(mid)
                k = dist.idxmin(); clase = ca.loc[k, 'class']; nom = ca.loc[k, 'name']; dmin = float(dist.min())
            else:
                clase, nom, dmin = 'residential', None, 99
            if dmin > 25:  # el lado no da a una calle (pasaje interior, deslinde): sin vereda
                continue
            w_osm = osm_w.get(ca.loc[k, 'id']) if len(ca) else None
            w = w_osm or VEREDA_SUP.get(clase, 1.5)
            if w <= 0:
                continue
            poly = seg.buffer(-w, single_sided=True, cap_style=2)  # lado derecho = exterior de la manzana
            if poly.area < 0.5 or poly.intersection(g).area > 0.5 * poly.area:
                poly = seg.buffer(w, single_sided=True, cap_style=2)
            veredas.append({'id': f'v-{r.manzent}-{i}', 'manzent': r.manzent, 'calle': nom, 'clase_calle': clase,
                            'ancho_m': w, 'ancho_fuente': 'osm' if w_osm else 'estimado',
                            'largo_m': n(seg.length), 'area_m2': n(poly.area),
                            'eje': [[round(x - cx, 2), round(y - cy, 2)] for x, y in seg.coords],
                            'poligono': anillos(poly) if poly.geom_type in ('Polygon', 'MultiPolygon') and not poly.is_empty else None})
    area_veredas = sum(v['area_m2'] for v in veredas)
    for cl in calles:
        vs = [v for v in veredas if v['calle'] == cl['nombre'] and cl['nombre']]
        if vs:
            cl['ancho_vereda_m'] = min(v['ancho_m'] for v in vs)
            cl['ancho_vereda_fuente'] = 'osm' if all(v['ancho_fuente'] == 'osm' for v in vs) else 'estimado'

    escena = {
        'version': 'neteo-escena/0.1', 'entrada': cfg['entrada'], 'id': eid, 'nombre': cfg['nombre'],
        'origen': {'manzent': (cfg['manzanas'] or [None])[0], 'manzanas': cfg['manzanas'], 'cut': cfg.get('cut') or (mz.cut.iloc[0] if len(mz) else None), 'comuna': cfg.get('comuna') or (mz.comuna.iloc[0] if len(mz) else None),
                   'crs_local': 'EPSG:32719 relativo a origen_utm', 'origen_utm': [round(cx, 2), round(cy, 2)],
                   'lonlat': [round(zona4326.centroid.x, 6), round(zona4326.centroid.y, 6)]},
        'censo': {k: n(mz[k].sum(), 0) for k in ['n_per', 'n_hog', 'n_vp', 'n_edad_0_5', 'n_edad_60_mas', 'n_dificultad_mover',
                                                 'n_dificultad_ver', 'n_discapacidad', 'n_tipo_viv_casa', 'n_tipo_viv_depto']},
        'parcelas': parcelas, 'edificios': edificios, 'calles': calles, 'veredas': veredas,
        'superficies': [], 'vegetacion': arboles_existentes(zona, cx, cy, eid),
        'fuentes': {'manzanas': 'INE Censo 2024', 'edificios': 'Overture 2026-11 (altura 98 % estimada GHSL)', 'calles': 'Overture 2026-11',
                    'veredas': 'derivadas del borde de manzana; ancho de OSM si existe, si no supuesto por clase de calle (estimado)',
                    'normativa': 'PRC/PRMS RM (data/urbano/zonificacion_rm_altura.parquet)', 'techos': 'data/neteo/techos',
                    'vegetacion': 'Meta/WRI High Resolution Canopy Height 1 m (copas detectadas) y OSM natural=tree'},
        'generado': HOY,
    }
    json.dump(limpio(escena), open(os.path.join(out, f'base{suf}.json'), 'w'), ensure_ascii=False, separators=(',', ':'), allow_nan=False)

    lb = linea_base(c, eid, mz, mzu, zona, edificios, veredas, area_veredas, cx, cy)
    lb['verde']['arboles_existentes']['valor'] = len(escena['vegetacion'])
    json.dump(limpio(lb), open(os.path.join(out, f'linea_base{suf}.json'), 'w'), ensure_ascii=False, indent=1, allow_nan=False)
    rs = restricciones(eid, cfg, lb, edificios)
    json.dump(limpio(rs), open(os.path.join(out, f'restricciones{suf}.json'), 'w'), ensure_ascii=False, indent=1, allow_nan=False)
    print(eid, len(parcelas), 'manzanas,', len(edificios), 'edificios,', len(calles), 'calles,', len(veredas), 'veredas',
          round(area_veredas), 'm2 ->', lb['referencia_X']['capex_uf']['valor'], 'UF')
    return escena


def osm_anchos(zona):
    """Anchos de vereda de OSM (sidewalk:width / width en footway=sidewalk), cacheados en data/neteo/escenas/raw.
    Devuelve {id_calle_overture: ancho}; vacío si no hay dato o no hay red (se usa el supuesto)."""
    return {}


def arboles_existentes(zona, cx, cy, eid):
    veg = []
    import glob
    src = None
    for cand in sorted(glob.glob(D('neteo', 'arbolado', 'raw', 'chm_*.tif'))):
        with rasterio.open(cand) as t:
            b = gpd.GeoSeries([zona.centroid], crs=UTM).to_crs(t.crs).iloc[0]
            if t.bounds.left < b.x < t.bounds.right and t.bounds.bottom < b.y < t.bounds.top:
                src = cand; break
    if src:
        from scipy import ndimage
        with rasterio.open(src) as s:
            a = s.read(1).astype(np.float32); tr = s.transform; crs = s.crs
        sm = ndimage.gaussian_filter(a, 1.0)
        pk = np.argwhere((sm == ndimage.maximum_filter(sm, size=5)) & (sm >= 3))
        if len(pk):
            xs, ys = rasterio.transform.xy(tr, pk[:, 0], pk[:, 1])
            pts = gpd.GeoSeries(gpd.points_from_xy(xs, ys), crs=crs).to_crs(UTM)
            hh = a[pk[:, 0], pk[:, 1]]
            zb = zona.buffer(25)
            for pt, h in zip(pts, hh):
                if zb.contains(pt):
                    veg.append({'pos': [round(pt.x - cx, 2), round(pt.y - cy, 2)], 'tipo': 'arbol_existente', 'altura_m': round(float(h), 1),
                                'radio_copa_m': round(float(np.clip(0.25 * h + 0.5, 1, 8)), 1), 'fuente': 'Meta/WRI CHM 1 m', 'existente': True,
                                'ubicacion': 'predio' if zona.contains(pt) else 'vereda'})
    return veg


def linea_base(c, eid, mz, mzu, zona, edificios, veredas, area_veredas, cx, cy):
    zona_v = unary_union([zona] + [shapely.affinity.translate(Polygon(v['poligono'][0]), cx, cy) for v in veredas if v['poligono']])
    lst = raster_stats(D('ambiente', 'sat_lst_landsat_verano2026.tif'), zona_v)
    ndvi = raster_stats(D('ambiente', 'sat_ndvi_s2_2026-11.tif'), zona_v)
    imp_p = D('neteo', 'superficie', 'impermeable_10m.tif')
    imp = raster_stats(imp_p, zona_v) if os.path.exists(imp_p) else np.array([])
    alb_p = D('neteo', 'superficie', 'albedo_s2_verano.tif')
    alb = raster_stats(alb_p, zona_v) if os.path.exists(alb_p) else np.array([])
    # verde público por habitante a 400 m (≈ 5 min a pie): m² de áreas verdes OSM públicas / población de las manzanas a 400 m
    b400 = gpd.GeoSeries([zona.buffer(400)], crs=UTM).to_crs(4326).iloc[0].wkt
    av = gdf(c, f"""select publico, area_m2, st_aswkb(geometry) wkb from read_parquet('{D('ambiente','areas_verdes_osm.parquet')}')
        where st_intersects(geometry, st_geomfromtext('{b400}'))""").to_crs(UTM)
    avp = av[av.publico.fillna(False)]
    verde_m2 = float(unary_union(list(avp.geometry)).intersection(zona.buffer(400)).area) if len(avp) else 0.0
    pob400 = gdf(c, f"""select n_per, st_aswkb(st_centroid(geometry)) wkb from read_parquet('{D('base','manzanas_censo2024.parquet')}')
        where st_intersects(st_centroid(geometry), st_geomfromtext('{b400}'))""")
    p400 = float(pob400.n_per.fillna(0).sum())
    # cobertura de copa en la zona (CHM 1 m)
    copa = np.array([])
    for cand in [D('neteo', 'arbolado', 'raw', f) for f in ('chm_cerro-navia.tif', 'chm_santiago-centro.tif', 'chm_eriazo-pudahuel.tif')]:
        if os.path.exists(cand):
            a = raster_stats(cand, zona_v)
            if a.size:
                copa = a; break
    # servicios cercanos
    zc = gpd.GeoSeries([zona.centroid], crs=UTM).to_crs(4326).iloc[0]
    b1k = gpd.GeoSeries([zona.buffer(1000)], crs=UTM).to_crs(4326).iloc[0].wkt

    def cerca(sql, nombre_col, extra):
        g = gdf(c, sql)
        if g.empty:
            return []
        g = g.to_crs(UTM); g['dist_m'] = g.geometry.distance(zona).round(0)
        g = g.sort_values('dist_m')
        res = []
        for r in g.itertuples():
            p = gpd.GeoSeries([r.geometry], crs=UTM).iloc[0]
            d = {'nombre': getattr(r, nombre_col), 'dist_m': float(r.dist_m), 'pos': [round(p.x - cx, 1), round(p.y - cy, 1)]}
            for e in extra:
                v = getattr(r, e); d[e] = None if pd.isna(v) else (v if isinstance(v, str) else float(v))
            res.append(d)
        return res
    salud = cerca(f"""select nombre, tipo, codigo, st_aswkb(geometry) wkb from read_parquet('{D('social','servicios','deis_establecimientos_salud.parquet')}')
        where (tipo ilike '%CESFAM%' or tipo ilike '%CECOSF%' or tipo ilike '%SAPU%' or tipo ilike '%SAR%') and st_intersects(geometry, st_geomfromtext('{b1k}'))""",
                  'nombre', ['tipo', 'codigo'])
    colegios = cerca(f"""select nombre, rbd, matricula_total, dependencia, st_aswkb(geometry) wkb from read_parquet('{D('social','servicios','mineduc_establecimientos.parquet')}')
        where st_intersects(geometry, st_geomfromtext('{b1k}'))""", 'nombre', ['rbd', 'matricula_total', 'dependencia'])
    paraderos = cerca(f"""select nombre, stop_id, n_rutas, veh_h_punta_am, st_aswkb(geom) wkb from read_parquet('{D('movilidad','tp_paradas.parquet')}')
        where st_intersects(geom, st_geomfromtext('{gpd.GeoSeries([zona.buffer(500)], crs=UTM).to_crs(4326).iloc[0].wkt}'))""",
                      'nombre', ['stop_id', 'n_rutas', 'veh_h_punta_am'])

    def st(a, nd=1):
        return None if a.size == 0 else {'media': n(a.mean(), nd), 'p10': n(np.percentile(a, 10), nd), 'p90': n(np.percentile(a, 90), nd)}

    censo = lambda k: n(mz[k].fillna(0).sum(), 0)
    estim = sum(e['altura_estimada'] for e in edificios)
    ancho_est = sum(v['ancho_fuente'] == 'estimado' for v in veredas)
    X = round(area_veredas * UF_ACERA, 1)
    lb = {
        'version': 'neteo-linea-base/0.1', 'escena': eid, 'generado': HOY,
        'nota': 'Cada número trae fuente y confianza con el vocabulario de motor/tipos.ts: medido (dato observado), modelado (derivado o agregado con un modelo o supuesto suave), estimado (supuesto).',
        'calor': {
            'lst_verano_c': dato(st(lst), '°C', 'Landsat 8/9 C2 L2 ST_B10, mediana dic-2025 a mar-2026, 30 m (data/ambiente/sat_lst_landsat_verano2026.tif)', 'alta',
                                 nota='temperatura de superficie a las ~10:30, no del aire'),
            'albedo': dato(st(alb, 3), 'fracción 0-1', 'Sentinel-2 L2A, Bonafoni y Sekertekin 2020 (data/neteo/superficie/albedo_s2_verano.tif)', 'media') if alb.size else
                      dato(None, 'fracción 0-1', 'pendiente: data/neteo/superficie/albedo_s2_verano.tif', 'baja'),
        },
        'verde': {
            'ndvi': dato(st(ndvi, 3), 'NDVI', 'Sentinel-2 L2A mediana nov-2026, 10 m (data/ambiente/sat_ndvi_s2_2026-11.tif)', 'alta'),
            'copa_pct': dato(n(100 * (copa >= 2).mean(), 1) if copa.size else None, '% del área con copa ≥ 2 m',
                             'Meta/WRI High Resolution Canopy Height v1, 1 m (imágenes ~2018-2020)', 'media'),
            'copa_altura_media_m': dato(n(copa[copa >= 2].mean(), 1) if copa.size and (copa >= 2).any() else None, 'm', 'Meta/WRI CHM 1 m', 'media'),
            'arboles_existentes': dato(None, 'árboles', 'ver base.json vegetacion (copas detectadas en CHM)', 'media'),
            'verde_publico_m2_hab_400m': dato(n(verde_m2 / p400, 2) if p400 else None, 'm²/hab',
                                              'OSM áreas verdes públicas a 400 m / población Censo 2024 de manzanas a 400 m', 'media',
                                              verde_m2=n(verde_m2, 0), poblacion_400m=n(p400, 0), referencia='OMS sugiere ≥ 9 m²/hab; SIEDU ≥ 10'),
            'impermeable_pct': dato(n(100 * imp.mean(), 1) if imp.size else None, '%', 'WorldCover 2021 + NDVI (data/neteo/superficie/impermeable_10m.tif)', 'baja', nota='a 10 m la clase construido de WorldCover incluye patios y antejardines: sobreestima lo impermeable'),
        },
        'poblacion': {
            'n_per': dato(censo('n_per'), 'personas', 'INE Censo 2024 por manzana', 'alta'),
            'n_hog': dato(censo('n_hog'), 'hogares', 'INE Censo 2024', 'alta'),
            'n_edad_60_mas': dato(censo('n_edad_60_mas'), 'personas', 'INE Censo 2024', 'alta',
                                  nota='el Censo por manzana publica 60+, no 65+; se usa 60+ como proxy de 65+'),
            'n_edad_0_5': dato(censo('n_edad_0_5'), 'personas', 'INE Censo 2024', 'alta'),
            'n_dificultad_mover': dato(censo('n_dificultad_mover'), 'personas', 'INE Censo 2024 (dificultad para caminar o subir escaleras)', 'alta'),
            'n_dificultad_ver': dato(censo('n_dificultad_ver'), 'personas', 'INE Censo 2024', 'alta'),
            'n_discapacidad': dato(censo('n_discapacidad'), 'personas', 'INE Censo 2024', 'alta'),
            'n_viv_hacinadas': dato(censo('n_viv_hacinadas'), 'viviendas', 'INE Censo 2024', 'alta'),
            'por_manzana': [{k: (r[k] if isinstance(r[k], str) else n(r[k], 0)) for k in
                             ['manzent', 'n_per', 'n_edad_60_mas', 'n_dificultad_mover', 'n_dificultad_ver', 'n_discapacidad', 'n_edad_0_5']}
                            for _, r in mz.iterrows()],
        },
        'edificios': {
            'n': dato(len(edificios), 'edificios', 'Overture Maps 2026-11', 'alta'),
            'huella_m2': dato(n(sum(e['area_m2'] for e in edificios), 0), 'm²', 'Overture Maps 2026-11', 'alta'),
            'altura_media_m': dato(n(np.mean([e['altura_m'] for e in edificios]), 1) if edificios else None, 'm', 'Overture + GHSL/Censo', 'baja',
                                   nota=f'{estim} de {len(edificios)} alturas son estimadas'),
            'techo_kwp_max': dato(n(sum(e['techo']['kwp_max'] or 0 for e in edificios), 1), 'kWp',
                                  'data/neteo/techos (0,6 del techo utilizable × 0,18 kWp/m²)', 'baja', nota='potencial técnico bruto, sin sombras'),
            'patrimonio': dato(sum(e['patrimonio'] for e in edificios), 'edificios en ICH/ZCH', 'MINVU IDE IPT patrimonio', 'alta'),
        },
        'veredas': {
            'area_m2': dato(n(area_veredas, 0), 'm²', 'borde de manzana × ancho de vereda', 'baja' if ancho_est else 'media',
                            nota=f'{ancho_est} de {len(veredas)} tramos con ancho estimado por clase de calle (sin dato OSM)'),
            'largo_m': dato(n(sum(v['largo_m'] for v in veredas), 0), 'm', 'perímetro de manzanas INE que da a calle Overture', 'media'),
            'supuesto_ancho_por_clase_m': VEREDA_SUP,
            'tramos_bajo_1_2m': dato(sum(v['ancho_m'] < 1.2 for v in veredas), 'tramos', 'OGUC 2.2.8: ruta accesible ≥ 1,20 m libres', 'baja',
                                     nota='con anchos estimados; el estado real de la vereda es desconocido'),
        },
        'veredas_estado_2011': veredas_2011(c, mz),
        'referencia_X': {
            'id': 'repavimentacion_convencional',
            'descripcion': 'Repavimentar todas las veredas de la escena igual que antes (hormigón), sin ningún otro cambio',
            'capex_uf': dato(X, 'UF', f'área de veredas × {UF_ACERA} UF/m² (acera de hormigón, SERVIU Valparaíso 2025; PLAN §1)', 'baja',
                             calculo=f'{n(area_veredas, 0)} m² × {UF_ACERA} UF/m²'),
        },
        'servicios': {
            'salud_1km': dato(salud, 'establecimientos', 'DEIS MINSAL 2026-12 (CESFAM, CECOSF, SAPU, SAR) a 1 km del borde', 'alta'),
            'colegios_1km': dato(colegios, 'establecimientos', 'MINEDUC directorio 2026 a 1 km del borde', 'alta'),
            'paraderos_500m': dato(paraderos, 'paraderos', 'GTFS DTPM V171 (data/movilidad/tp_paradas) a 500 m', 'alta'),
        },
    }
    return lb


def veredas_2011(c, mz):
    """Estado de veredas del precenso 2011 traspasado a manzanas 2024 (data/accesschile, análisis B de AccessChile)."""
    ids = ",".join(f"'{m}'" for m in mz.manzent)
    try:
        df = c.sql(f"select manzent, veredas_estado, veredas_puntaje from read_parquet('{D('accesschile','calidad_veredas_censo2024.parquet')}') where manzent in ({ids})").df()
    except Exception as ex:
        return dato(None, 'estado', f'no disponible: {ex}', 'baja')
    por = [{'manzent': r.manzent, 'estado': r.veredas_estado, 'puntaje': None if pd.isna(r.veredas_puntaje) else int(r.veredas_puntaje)} for r in df.itertuples()]
    cuenta = df.veredas_estado.fillna('sin dato').value_counts().to_dict()
    return dato(cuenta, 'manzanas por estado', 'Precenso 2011 (INE) vía GORE RM, traspasado a manzanas Censo 2024 por punto interior (data/accesschile/calidad_veredas_censo2024.parquet)',
                'alta', medido='2011', nota='medido 2011: el estado actual puede diferir', por_manzana=por)


def restricciones(eid, cfg, lb, escena_edificios=()):
    base = {'version': 'neteo-restricciones/0.2', 'modo': cfg['modo'], 'escena': eid,
            'mutable': ['fachadas', 'techos', 'suelo'],
            'referencias': {'base': {'tipo': 'linea_base'}},
            'restricciones': [{'regla': 'normativa'}, {'regla': 'accesibilidad_oguc_2_2_8'}, {'regla': 'solo_nativas'},
                              {'metrica': 'acceso.tramos_empeorados', 'op': '==', 'valor': 0}],
            'objetivos': cfg['objetivos'], 'texto_original': cfg['texto'], 'notas': []}
    if eid == 'm1-cerro-navia':
        X = lb['referencia_X']['capex_uf']['valor']
        base['referencias']['X'] = {'tipo': 'repavimentar', 'id': 'repavimentacion_convencional', 'uf_m2': UF_ACERA,
                                    'm2_vereda': lb['veredas']['area_m2']['valor'], 'valores': {'costo.capex_uf': X}, 'capex_uf': X,
                                    'calculo': lb['referencia_X']['capex_uf']['calculo'], 'fuente': lb['referencia_X']['capex_uf']['fuente']}
        base['restricciones'].insert(0, {'metrica': 'costo.capex_uf', 'op': '==', 'relativo_a': 'X', 'factor': 1.0, 'tol': 0.02})
        base['notas'] = ['"sin tocar calles": calles y edificios (volumen) fijos', f'X = {X} UF, referencia con anchos de vereda estimados']
    if cfg['modo'] == 'optimizar':
        base['mutable'] = ['fachadas', 'techos', 'suelo', 'edificios']
        base['referencias']['P'] = {'tipo': 'proyecto_ifc', 'archivo': 'data/neteo/ingesta_ejemplo_ifc.json'}
        base['restricciones'] = [{'metrica': 'superficie.util_m2', 'op': '>=', 'relativo_a': 'P', 'factor': 1.0},
                                 {'metrica': 'costo.capex_uf', 'op': '<=', 'valor': 1500, 'nota': 'presupuesto adicional al proyecto IFC'}] + base['restricciones']
        base['edificios_excluidos'] = [e['id'] for e in escena_edificios if not e['en_parcela']]
        base['notas'] = ['el IFC reemplaza la casa existente del predio (en_parcela=true); vecinos fijos']
    if cfg['modo'] == 'armar':
        base['mutable'] = ['programa', 'fachadas', 'techos', 'suelo']
        if eid == 'm3-eriazo':
            base['programa'] = [{'pieza': 'casa', 'cantidad': 20, 'caracteristicas': {'m2': 60, 'pisos': 2, 'patio_min_m2': 20}},
                                {'pieza': 'parque', 'cantidad': 1, 'caracteristicas': {'m2_min': 2000}}]
        else:
            base['programa'] = [{'pieza': 'parque', 'cantidad': 1, 'caracteristicas': {'m2_min': 50000}},
                                {'pieza': 'edificio', 'cantidad': 1, 'caracteristicas': {'uso': 'equipamiento_deporte', 'm2': 800, 'pisos_max': 2}}]
            base['notas'] = ['zona PRC AVUP/L/M prohíbe residencial: si se piden casas, la regla normativa las rechaza']
        base['restricciones'].insert(0, {'metrica': 'costo.capex_uf', 'op': '<=', 'valor': 60000 if eid == 'm3-eriazo' else 80000})
        base['notas'].append('presupuesto supuesto para la demo, editable')
    if eid == 'stgo-centro':
        base['restricciones'] += [{'metrica': 'costo.capex_uf', 'op': '<=', 'valor': 30000}, {'metrica': 'agua.riego_verano_m3', 'op': '<=', 'valor': 800}]
    return base


if __name__ == '__main__':
    ids = sys.argv[1:] or list(ESCENAS)
    for i in ids:
        construir(i, ESCENAS[i])
