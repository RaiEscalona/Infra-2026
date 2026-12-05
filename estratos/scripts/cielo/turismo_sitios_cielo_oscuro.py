"""Sitios certificados de cielo oscuro y protección del cielo en Chile (tabla curada).

No existe una capa oficial de polígonos para estos sitios: se registran como puntos aproximados
(salvo Río Hurtado, cuya certificación DarkSky cubre la comuna completa y usa el polígono comunal).
Cada fila lleva URL de fuente y confianza de la ubicación (alta: lugar puntual conocido;
media: centro aproximado de un área; baja: área sin delimitación pública, punto indicativo).
El CUT se asigna por punto-en-polígono contra la DPA y se contrasta con la comuna esperada.

Uso: uv run --with geopandas,pyarrow,shapely python scripts/cielo/turismo_sitios_cielo_oscuro.py
"""
from pathlib import Path

import geopandas as gpd
import pandas as pd
from shapely.geometry import Point

ROOT = Path(__file__).resolve().parents[2]
POLY = ROOT / "data/ambiente/raw/dpa/fcortes_comunas.geojson"
OUT = ROOT / "data/cielo/turismo"
WEB = ROOT / "data/cielo/web"
STARLIGHT = "https://fundacionstarlight.org/docs/files/255_255-1-listado-certificaciones-dtrs-actualizado.pdf"

SITIOS = [
    # id, nombre, tipo, organismo, anio, lon, lat, cut_esperado, confianza_ubicacion, url, nota
    ("ida_gabriela_mistral", "Santuario Internacional de Cielo Oscuro Gabriela Mistral (AURA, Cerro Tololo y Cerro Pachón)",
     "dark_sky_sanctuary", "DarkSky International (ex IDA)", 2015, -70.78, -30.21, "04106", "media",
     "https://darksky.org/places/gabriela-mistral-dark-sky-sanctuary/",
     "Primer Dark Sky Sanctuary del mundo; terreno de AURA en el valle de Elqui (~34.000 ha, aprox.). Punto entre Tololo y Pachón."),
    ("ida_rio_hurtado", "Comunidad Internacional de Cielo Oscuro Río Hurtado",
     "dark_sky_community", "DarkSky International", 2025, None, None, "04305", "alta",
     "https://darksky.org/places/rio-hurtado-chile/",
     "Certificación de toda la comuna (2117,2 km² según ficha DarkSky); ordenanza lumínica comunal 2025. Geometría = polígono comunal."),
    ("starlight_fray_jorge", "Reserva Starlight Parque Nacional Bosque Fray Jorge",
     "reserva_starlight", "Fundación Starlight", 2013, -71.66, -30.66, "04301", "media", STARLIGHT,
     "Única Reserva Starlight de Chile (listado julio 2026)."),
    ("starlight_alto_loa", "Destino Turístico Starlight Alto Loa",
     "destino_turistico_starlight", "Fundación Starlight", 2014, -68.45, -21.95, "02201", "baja", STARLIGHT,
     "Área del Alto Loa (Región de Antofagasta); sin delimitación pública, punto indicativo."),
    ("starlight_pampa_joya", "Destino Turístico Starlight Pampa Joya",
     "destino_turistico_starlight", "Fundación Starlight", 2014, -68.95, -22.70, "02201", "baja", STARLIGHT,
     "Pampa La Joya (Región de Antofagasta); sin delimitación pública, punto indicativo."),
    ("starlight_mano_desierto", "Destino Turístico Starlight Mano del Desierto",
     "destino_turistico_starlight", "Fundación Starlight", 2014, -70.157, -24.158, "02101", "alta", STARLIGHT,
     "Escultura Mano del Desierto, Ruta 5 km 1.309."),
    ("starlight_pica", "Pueblo Starlight San Andrés de Pica",
     "destino_turistico_starlight", "Fundación Starlight", 2022, -69.331, -20.490, "01405", "alta", STARLIGHT,
     "Certificado mayo 2022 (bloque de destinos/pueblos Starlight)."),
    ("opcc_la_serena", "Oficina de Protección de la Calidad del Cielo del Norte de Chile (OPCC)",
     "oficina_proteccion_cielo", "OPCC (AURA, ESO, Carnegie/LCO, apoyo MMA)", 1998, -71.240, -29.913, "04101", "media",
     "https://opcc.cl/",
     "Apoyo técnico a la norma lumínica en Antofagasta, Atacama y Coquimbo; sede referencial en La Serena."),
    ("obs_mamalluca", "Observatorio turístico Mamalluca",
     "observatorio_turistico", "Municipalidad de Vicuña", 1998, -70.684, -29.985, "04106", "media",
     "https://en.fundacionstarlight.org/noticias/news/335-three-chilean-astrotouristic-observatories-earn-starlight-certification-for-dark-sky-commitment.html",
     "Certificación Starlight de observatorio astroturístico (mayo 2025); 9 km al NO de Vicuña."),
    ("obs_collowara", "Observatorio turístico Collowara (Ruta del Peregrino, Andacollo)",
     "observatorio_turistico", "Municipalidad de Andacollo", 2004, -71.075, -30.235, "04103", "baja",
     "https://www.meteored.cl/noticias/actualidad/chile-tiene-nuevo-destino-starlight-la-ruta-del-peregrino-en-andacollo.html",
     "Reportado como nuevo destino Starlight (Ruta del Peregrino); no aparece en el listado Starlight de julio 2026."),
    ("obs_cruz_del_sur", "Observatorio turístico Cruz del Sur (Combarbalá)",
     "observatorio_turistico", "Municipalidad de Combarbalá", 2009, -71.03, -31.18, "04302", "baja",
     "https://www.chile.travel/",
     "Parte de la Ruta de los Observatorios de la Región de Coquimbo; ubicación aproximada."),
]


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    WEB.mkdir(parents=True, exist_ok=True)
    com = gpd.read_file(POLY)
    com["cut"] = com.cod_comuna.astype(int).astype(str).str.zfill(5)
    com = com[["cut", "Comuna", "Region", "geometry"]]
    cols = ["id", "nombre", "tipo", "organismo", "anio_certificacion", "lon", "lat", "cut_esperado",
            "confianza_ubicacion", "url_fuente", "nota"]
    df = pd.DataFrame(SITIOS, columns=cols)
    geoms = []
    for r in df.itertuples():
        if r.lon is None or pd.isna(r.lon):
            geoms.append(com.loc[com.cut == r.cut_esperado, "geometry"].iloc[0])
        else:
            geoms.append(Point(r.lon, r.lat))
    g = gpd.GeoDataFrame(df, geometry=geoms, crs="EPSG:4326")
    pts = g.copy()
    pts["geometry"] = pts.geometry.representative_point()
    j = gpd.sjoin(pts, com, how="left", predicate="within")
    g["cut"] = j["cut"].values
    g["comuna"] = j["Comuna"].values
    g["region"] = j["Region"].values
    bad = g[g.cut != g.cut_esperado]
    if len(bad):
        print("AVISO cut asignado distinto del esperado:\n", bad[["id", "cut", "cut_esperado"]])
    g["tipo_cod"] = g.tipo.map({"dark_sky_sanctuary": 5, "dark_sky_community": 4, "reserva_starlight": 3,
                                "destino_turistico_starlight": 2, "oficina_proteccion_cielo": 1,
                                "observatorio_turistico": 0})
    g.to_parquet(OUT / "sitios_cielo_oscuro.parquet")
    g.drop(columns="geometry").to_csv(OUT / "sitios_cielo_oscuro.csv", index=False)
    w = g.copy()
    w["geometry"] = w.geometry.simplify(0.005, preserve_topology=True)
    w.to_file(WEB / "sitios_cielo_oscuro.geojson", driver="GeoJSON",
              layer_options={"COORDINATE_PRECISION": "5"})
    print(g[["id", "tipo", "cut", "comuna", "confianza_ubicacion"]].to_string())


if __name__ == "__main__":
    main()
