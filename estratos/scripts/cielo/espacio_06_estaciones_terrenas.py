"""Estaciones terrenas de seguimiento satelital en Chile: tabla manual (no hay fuente estructurada abierta).
Cada fila lleva URL de fuente y confianza (alta/media/baja) en existencia y en coordenadas por separado.
uv run --with pandas,geopandas,pyarrow scripts/cielo/espacio_06_estaciones_terrenas.py
"""
import pathlib, pandas as pd, geopandas as gpd
ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "data/cielo/espacio"; WEB = ROOT / "data/cielo/web"
E = [
 # nombre, operador, lat, lon, cut, comuna, uso, fuente, conf_existencia, conf_coord
 ("Estacion Satelital Santiago (AGO, Peldehue)", "Universidad de Chile / SSC (red NASA NEN, ESA)", -33.151, -70.667, "13301", "Colina",
  "TT&C y descarga LEO/lanzamientos; historica estacion STDN de NASA", "https://en.wikipedia.org/wiki/Santiago_Satellite_Station", "alta", "media"),
 ("GARS O'Higgins (German Antarctic Receiving Station)", "DLR (Alemania) en Base Gral. Bernardo O'Higgins", -63.321, -57.901, "12202", "Antártica",
  "Recepcion de datos de observacion terrestre (TanDEM-X, etc.)", "https://www.dlr.de/en/eoc/about-us/remote-sensing-data-center/international-ground-stations/gars-o-higgins", "alta", "media"),
 ("KSAT Punta Arenas", "Kongsberg Satellite Services", -52.94, -70.85, "12101", "Punta Arenas",
  "Estacion polar sur para LEO (KSATlite)", "https://www.ksat.no/ground-network-services/the-ksat-global-ground-station-network/", "media", "baja"),
 ("AWS Ground Station Punta Arenas", "Amazon Web Services", -53.0, -70.9, "12101", "Punta Arenas",
  "Ground station as a service (antenas compartidas)", "https://aws.amazon.com/ground-station/locations/", "media", "baja"),
 ("Centro de Operaciones Espaciales FACh (FASat-Charlie / SSOT)", "Fuerza Aerea de Chile", -33.56, -70.68, "13401", "San Bernardo",
  "Control y descarga del satelite FASat-Charlie y constelacion SNSat", "https://es.wikipedia.org/wiki/FASat-Charlie", "media", "baja"),
]
df = pd.DataFrame(E, columns=["nombre", "operador", "lat", "lon", "cut", "comuna", "uso", "fuente_url", "confianza_existencia", "confianza_coordenadas"])
g = gpd.GeoDataFrame(df, geometry=gpd.points_from_xy(df.lon, df.lat), crs="EPSG:4326")
g.to_parquet(OUT / "estaciones_terrenas_chile.parquet"); g.to_file(WEB / "espacio_estaciones_terrenas.geojson", driver="GeoJSON")
print(g.drop(columns="geometry").to_string())
