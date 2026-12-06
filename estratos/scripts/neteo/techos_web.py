# Versión web de los techos por comuna (GeoJSON simplificado) para el visor.
import geopandas as gpd, pandas as pd
r = pd.read_parquet('data/neteo/techos/techos_por_comuna.parquet')
c = gpd.read_parquet('data/base/limites_comunas.parquet', columns=['cut', 'geometry']).to_crs(4326)
g = c.merge(r, on='cut')
g['pct_apto_pv'] = (100 * g.area_apta_pv_m2 / g.area_techo_m2).round(1)
g['pv_mwp'] = (g.pv_kwp / 1000).round(1)
g['gwh_anio_pv'] = (g.pv_kwp * 1587 / 1e6).round(1)  # 1587 kWh/kWp/año techo plano (PVGIS, data/neteo/solar)
g['geometry'] = g.geometry.simplify(0.0005)
g.to_file('data/neteo/techos/web/techos_por_comuna.geojson', driver='GeoJSON')
print(len(g), g[['cut','pv_mwp','gwh_anio_pv']].sort_values('pv_mwp').tail(3).to_string())
