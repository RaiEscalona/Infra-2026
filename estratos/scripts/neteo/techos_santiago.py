# Superficie de techos del Gran Santiago desde huellas Overture: área, orientación del eje mayor, compacidad y potencial PV/techo verde.
# Supuestos (documentados en data/neteo/techos/README.md): fracción utilizable PV 0,6; 0,18 kWp por m² de módulo.
import numpy as np, geopandas as gpd, shapely, pandas as pd, json
src = 'data/base/edificios_santiago.parquet'
g = gpd.read_parquet(src, columns=['id', 'height', 'height_src', 'num_floors', 'roof_shape', 'class', 'cut', 'manzent', 'geometry'])
g = g.set_crs(4326, allow_override=True)
u = g.geometry.to_crs(32719).values
area = shapely.area(u)
mrr = shapely.oriented_envelope(u)
co = shapely.get_coordinates(mrr)  # 5 coords por rectángulo (algunos degenerados)
n = shapely.get_num_coordinates(mrr)
ok = n == 5
idx = np.cumsum(np.r_[0, n[:-1]])
az = np.full(len(u), np.nan); lado_mayor = np.full(len(u), np.nan); lado_menor = np.full(len(u), np.nan)
i0 = idx[ok]
p0, p1, p2 = co[i0], co[i0 + 1], co[i0 + 2]
d1, d2 = p1 - p0, p2 - p1
l1, l2 = np.hypot(*d1.T), np.hypot(*d2.T)
dm = np.where((l1 >= l2)[:, None], d1, d2)
az[ok] = np.degrees(np.arctan2(dm[:, 0], dm[:, 1])) % 180
lado_mayor[ok] = np.maximum(l1, l2); lado_menor[ok] = np.minimum(l1, l2)
perim = shapely.length(u)
out = pd.DataFrame({'id': g.id, 'cut': g.cut, 'manzent': g.manzent, 'class': g['class'], 'roof_shape': g.roof_shape,
                    'altura_m': g.height.round(1), 'altura_estimada': ~g.height_src.isin(['overture', 'pisos']),
                    'area_techo_m2': area.round(1), 'azimut_eje': az.round(1), 'lado_mayor_m': lado_mayor.round(1), 'lado_menor_m': lado_menor.round(1),
                    'compacidad': (4 * np.pi * area / perim ** 2).round(3)})
# aspecto dominante de los faldones si el techo fuera a dos aguas: perpendicular al eje mayor
out['faldon_norte_posible'] = out.azimut_eje.between(45, 135)  # eje mayor ~E-O: un faldón mira al norte (mejor para PV en el hemisferio sur)
out['apto_pv'] = (out.area_techo_m2 >= 20) & (out.lado_menor_m >= 3)
out['apto_techo_verde'] = (out.area_techo_m2 >= 50) & (out.lado_menor_m >= 5) & ~out.roof_shape.isin(['gabled', 'hipped', 'gambrel', 'saltbox'])
out['pv_kwp'] = np.where(out.apto_pv, out.area_techo_m2 * 0.6 * 0.18, 0).round(2)
gg = gpd.GeoDataFrame(out, geometry=g.geometry.values, crs=4326)
gg.to_parquet('data/neteo/techos/techos_santiago.parquet', compression='zstd')
res = out.groupby('cut').agg(n_edif=('id', 'size'), area_techo_m2=('area_techo_m2', 'sum'), area_apta_pv_m2=('area_techo_m2', lambda s: s[out.loc[s.index, 'apto_pv']].sum()),
                             area_apta_techo_verde_m2=('area_techo_m2', lambda s: s[out.loc[s.index, 'apto_techo_verde']].sum()), pv_kwp=('pv_kwp', 'sum')).reset_index()
res.to_parquet('data/neteo/techos/techos_por_comuna.parquet')
print(len(out), 'edificios;', round(area.sum() / 1e6, 1), 'km2 de techo;', round(out.pv_kwp.sum() / 1e3, 0), 'MWp;',
      'apto PV', round(100 * out.apto_pv.mean(), 1), '%; apto techo verde', round(100 * out.apto_techo_verde.mean(), 1), '%')
print(res.sort_values('pv_kwp', ascending=False).head(5).to_string())
