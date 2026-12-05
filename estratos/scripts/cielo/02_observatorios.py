"""Catálogo curado de observatorios astronómicos en Chile -> GeoParquet + GeoJSON web.

Fuente: compilación manual desde páginas oficiales (ESO, ALMA, NOIRLab, Carnegie, GMTO, CTAO, MPIfR, NAOJ, U. de Tokio,
U. de Chile, UC). Coordenadas WGS84 aproximadas al sitio (precisión ~100-500 m), altitud en m s.n.m.
Inversión: cifras públicas aproximadas de construcción (orden de magnitud, ver `fuente_inversion`), NO auditadas.
CUT se asigna por punto-en-polígono con los límites comunales disponibles.

Uso: python scripts/cielo/02_observatorios.py  (venv con geopandas)
"""
from pathlib import Path
import geopandas as gpd
import pandas as pd
from shapely.geometry import Point

ROOT = Path.home() / "proyectos/infra-futuro"
OUT = ROOT / "data/cielo"

# id, nombre, sitio, lat, lon, alt_m, institucion, paises/consorcio, telescopios_principales, tipo, estado,
# inicio_operacion, inversion_musd_aprox, fuente_inversion, url, confianza_coord
OBS = [
    ("paranal_vlt", "Very Large Telescope (VLT) - Observatorio Paranal", "Cerro Paranal", -24.6275, -70.4044, 2635, "ESO", "ESO (16 estados miembros)",
     "4 UT de 8,2 m + 4 AT de 1,8 m (VLTI), VISTA 4,1 m, VST 2,6 m", "óptico/IR", "operativo", 1998, 500, "ESO: costo VLT ~500 M EUR (orden de magnitud)", "https://www.eso.org/public/teles-instr/paranal-observatory/", "alta"),
    ("elt_armazones", "Extremely Large Telescope (ELT)", "Cerro Armazones", -24.5892, -70.1919, 3046, "ESO", "ESO",
     "Espejo primario segmentado de 39 m", "óptico/IR", "en construcción (primera luz prevista ~2029-2030)", 2029, 1600, "ESO: 1.450 M EUR (precios 2012); ~1.600 MUSD", "https://elt.eso.org/", "alta"),
    ("cta_sur", "Cherenkov Telescope Array Observatory Sur (CTAO-Sur)", "Cerca de Paranal", -24.6833, -70.3167, 2150, "CTAO ERIC / ESO (anfitrión)", "CTAO (consorcio internacional)",
     "~50 telescopios Cherenkov (pequeños, medianos, grandes) para rayos gamma", "rayos gamma (Cherenkov)", "en construcción", 2026, 250, "Estimación pública de construcción CTAO-Sur (orden de magnitud)", "https://www.ctao.org/emission-to-discovery/array-sites/ctao-south/", "media"),
    ("la_silla", "Observatorio La Silla", "Cerro La Silla", -29.2567, -70.7377, 2400, "ESO", "ESO",
     "ESO 3,6 m (HARPS), NTT 3,58 m, MPG/ESO 2,2 m, Danish 1,54 m, BlackGEM, TRAPPIST-Sur", "óptico/IR", "operativo", 1969, None, "", "https://www.eso.org/public/teles-instr/lasilla/", "alta"),
    ("alma", "Atacama Large Millimeter/submillimeter Array (ALMA) - AOS", "Llano de Chajnantor", -23.0293, -67.7549, 5058, "ALMA (ESO, NSF/NRAO, NINS/NAOJ) + Chile", "Europa, EE.UU., Asia del Este, Chile",
     "66 antenas (54 de 12 m + 12 de 7 m) interferómetro", "radio mm/submm", "operativo", 2013, 1400, "ALMA: ~1.400 MUSD construcción", "https://www.almaobservatory.org/", "alta"),
    ("apex", "Atacama Pathfinder Experiment (APEX)", "Llano de Chajnantor", -23.0058, -67.7592, 5064, "MPIfR (operación desde 2023)", "Alemania",
     "Antena submilimétrica de 12 m", "radio submm", "operativo", 2005, None, "", "https://www.apex-telescope.org/", "alta"),
    ("fyst_ccat", "Fred Young Submillimeter Telescope (FYST / CCAT)", "Cerro Chajnantor", -22.9857, -67.7404, 5612, "CCAT Observatory (Cornell, Colonia y otros)", "EE.UU., Alemania, Canadá",
     "Telescopio submilimétrico de 6 m", "radio submm", "en puesta en marcha", 2026, None, "", "https://www.ccatobservatory.org/", "media"),
    ("tao", "University of Tokyo Atacama Observatory (TAO)", "Cumbre Cerro Chajnantor", -22.9867, -67.7422, 5640, "Universidad de Tokio", "Japón",
     "Telescopio IR de 6,5 m (el más alto del mundo)", "óptico/IR", "operativo", 2024, None, "", "https://www.ioa.s.u-tokyo.ac.jp/TAO/en/", "media"),
    ("simons_obs", "Simons Observatory", "Cerro Toco / Parque Astronómico Atacama", -22.9586, -67.7875, 5200, "Simons Observatory (consorcio)", "EE.UU., Reino Unido, Japón y otros",
     "Large Aperture Telescope 6 m + Small Aperture Telescopes (fondo cósmico de microondas)", "microondas (CMB)", "operativo", 2023, None, "", "https://simonsobservatory.org/", "media"),
    ("aste", "Atacama Submillimeter Telescope Experiment (ASTE)", "Pampa La Bola", -22.9713, -67.7031, 4860, "NAOJ", "Japón",
     "Antena submilimétrica de 10 m", "radio submm", "operativo", 2002, None, "", "https://www.nro.nao.ac.jp/~aste/", "media"),
    ("nanten2", "NANTEN2", "Pampa La Bola", -22.9620, -67.7590, 4865, "Universidad de Nagoya", "Japón",
     "Antena submilimétrica de 4 m", "radio submm", "operativo", 2004, None, "", "https://www.a.phys.nagoya-u.ac.jp/nanten2/", "baja"),
    ("rubin", "Vera C. Rubin Observatory (LSST)", "Cerro Pachón", -30.2444, -70.7494, 2663, "NSF NOIRLab / DOE SLAC", "EE.UU. (+ Chile 10% tiempo)",
     "Simonyi Survey Telescope 8,4 m + cámara LSST de 3.200 Mpx", "óptico (rastreo del cielo)", "operativo (LSST desde 2025)", 2025, 800, "NSF+DOE: ~800 MUSD construcción (telescopio+cámara)", "https://rubinobservatory.org/", "alta"),
    ("gemini_sur", "Gemini Sur", "Cerro Pachón", -30.2407, -70.7367, 2722, "NSF NOIRLab (Gemini)", "EE.UU., Canadá, Chile, Brasil, Argentina, Corea",
     "Telescopio de 8,1 m", "óptico/IR", "operativo", 2000, None, "", "https://www.gemini.edu/", "alta"),
    ("soar", "SOAR Telescope", "Cerro Pachón", -30.2381, -70.7337, 2713, "NSF NOIRLab / Brasil / UNC / MSU", "EE.UU., Brasil",
     "Telescopio de 4,1 m", "óptico/IR", "operativo", 2004, None, "", "https://noirlab.edu/public/programs/ctio/soar-telescope/", "alta"),
    ("ctio", "Cerro Tololo Inter-American Observatory (CTIO)", "Cerro Tololo", -30.1690, -70.8063, 2207, "NSF NOIRLab", "EE.UU.",
     "Víctor M. Blanco 4 m (DECam), SMARTS 1,5/1,3/1,0/0,9 m y otros", "óptico/IR", "operativo", 1967, None, "", "https://noirlab.edu/public/programs/ctio/", "alta"),
    ("las_campanas", "Observatorio Las Campanas", "Cerro Las Campanas / Manqui", -29.0146, -70.6926, 2380, "Carnegie Institution for Science", "EE.UU.",
     "Magallanes Baade y Clay 6,5 m, du Pont 2,5 m, Swope 1 m", "óptico/IR", "operativo", 1971, None, "", "https://www.lco.cl/", "alta"),
    ("gmt", "Giant Magellan Telescope (GMT)", "Cerro Las Campanas", -29.0490, -70.6830, 2516, "GMTO Corporation", "EE.UU., Australia, Brasil, Corea, Israel, Taiwán",
     "7 espejos de 8,4 m (apertura equivalente 25,4 m)", "óptico/IR", "en construcción (primera luz prevista ~2030s)", 2032, 2540, "GMTO/NSF: ~2.540 MUSD costo total estimado", "https://giantmagellan.org/", "media"),
    ("oca_armazones", "Observatorio Cerro Armazones (OCA, UCN)", "Cerro Murphy / Armazones", -24.5980, -70.1964, 2817, "Universidad Católica del Norte", "Chile, Alemania (Bochum hasta 2021)",
     "Telescopios de 1,5 m, 0,8 m y 0,25 m", "óptico", "operativo", 1995, None, "", "https://www.astro.ucn.cl/", "media"),
    ("el_sauce", "Observatorio El Sauce (Obstech)", "Río Hurtado", -30.4726, -70.7631, 1600, "Obstech (privado)", "Chile",
     "Granja de telescopios remotos (>50 instrumentos)", "óptico", "operativo", 2015, None, "", "https://obstech.cl/", "media"),
    ("ckoirama", "Observatorio Ckoirama", "Antofagasta", -24.0892, -69.9306, 966, "Universidad de Antofagasta", "Chile",
     "Telescopio de 0,6 m", "óptico", "operativo", 2015, None, "", "https://www.uantof.cl/", "baja"),
    ("cerro_calan", "Observatorio Astronómico Nacional Cerro Calán", "Cerro Calán, Santiago", -33.3963, -70.5370, 860, "Universidad de Chile", "Chile",
     "Telescopios históricos; sede del Depto. de Astronomía (inmerso en la ciudad)", "óptico (histórico/docencia)", "operativo (docencia y divulgación)", 1962, None, "", "https://www.das.uchile.cl/", "media"),
    ("santa_martina", "Observatorio UC Santa Martina", "Lo Barnechea", -33.2690, -70.5340, 1450, "Pontificia Universidad Católica de Chile", "Chile",
     "Telescopio de 0,5 m (docencia)", "óptico", "operativo", 2002, None, "", "https://astro.uc.cl/", "baja"),
    ("mamalluca", "Observatorio Turístico Cerro Mamalluca", "Vicuña", -29.9867, -70.6969, 1150, "Municipalidad de Vicuña", "Chile",
     "Observatorio turístico municipal", "turístico", "operativo", 1998, None, "", "https://www.mamalluca.org/", "baja"),
    ("collowara", "Observatorio Turístico Collowara", "Andacollo", -30.2361, -71.0822, 1300, "Municipalidad de Andacollo", "Chile",
     "Observatorio turístico municipal", "turístico", "operativo", 2004, None, "", "https://www.collowara.cl/", "baja"),
]
COLS = ["id", "nombre", "sitio", "lat", "lon", "altitud_m", "institucion", "consorcio", "telescopios", "tipo", "estado",
        "inicio_operacion", "inversion_musd_aprox", "fuente_inversion", "url", "confianza_coord"]


def comunas():
    """Polígonos comunales nacionales con CUT 5 dígitos (prefiere data/base oficial INE)."""
    p = ROOT / "data/base/limites_comunas.parquet"
    if p.exists():
        g = gpd.read_parquet(p)
        if g.crs is None:
            g = g.set_crs(4326)
        g = g.rename(columns={"nombre": "comuna"})
        return g[["cut", "comuna", "geometry"]].to_crs(4326), "INE Censo 2024 (data/base/limites_comunas.parquet)"
    g = gpd.read_file(ROOT / "data/ambiente/raw/dpa/fcortes_comunas.geojson")
    cutcol = next(c for c in g.columns if c.lower() in ("cut", "cod_comuna", "codigo_comuna", "cod_com"))
    namecol = next(c for c in g.columns if c.lower() in ("comuna", "nom_comuna", "nombre"))
    g["cut"] = g[cutcol].astype(float).astype(int).astype(str).str.zfill(5)
    g = g.rename(columns={namecol: "comuna"})
    return g[["cut", "comuna", "geometry"]].to_crs(4326), "fcortes_comunas.geojson"


def main():
    df = pd.DataFrame(OBS, columns=COLS)
    gdf = gpd.GeoDataFrame(df, geometry=[Point(xy) for xy in zip(df.lon, df.lat)], crs=4326)
    com, src = comunas()
    j = gpd.sjoin(gdf, com, how="left", predicate="within").drop(columns="index_right")
    # Puntos que caen fuera por imprecisión del límite: comuna más cercana
    miss = j["cut"].isna()
    if miss.any():
        near = gpd.sjoin_nearest(gdf[miss].to_crs(32719), com.to_crs(32719), how="left").to_crs(4326)
        j.loc[miss, ["cut", "comuna"]] = near[["cut", "comuna"]].values
    j["fuente_comunas"] = src
    j.to_parquet(OUT / "observatorios.parquet", index=False)
    (OUT / "web").mkdir(exist_ok=True)
    j.to_file(OUT / "web/observatorios.geojson", driver="GeoJSON")
    # Zonas de influencia (buffers geodésicos aprox.) para cruces con ciudades: 30, 100 y 200 km
    mayores = j[j.tipo != "turístico"].to_crs(32719)
    bufs = []
    for km in (30, 100, 200):
        b = mayores[["id", "nombre", "geometry"]].copy()
        b["geometry"] = b.buffer(km * 1000)
        b["radio_km"] = km
        bufs.append(b)
    bz = gpd.GeoDataFrame(pd.concat(bufs), crs=32719).to_crs(4326)
    bz.to_parquet(OUT / "observatorios_buffers.parquet", index=False)
    bz.assign(geometry=bz.simplify(0.005)).to_file(OUT / "web/observatorios_buffers.geojson", driver="GeoJSON")
    print(j[["id", "cut", "comuna", "altitud_m", "estado"]].to_string())


if __name__ == "__main__":
    main()
