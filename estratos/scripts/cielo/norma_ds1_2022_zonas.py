"""Zonificación por comuna de la norma lumínica DS 1/2022 MMA.

Fuentes (texto verificado, PDFs del Diario Oficial guardados en data/cielo/raw/norma/):
- DS 1/2022 MMA, D.O. 18-10-2023 (CVE 2391423). Art. 2: aplica en todo el territorio nacional.
  Art. 3 j) Áreas Astronómicas = las declaradas según art. 4 r) Ley 21.105; Art. 3 k) Áreas de
  Protección Especial (APE) = Áreas Astronómicas + Áreas de Protección para la Biodiversidad
  (listado anual MMA, con buffer de 5 km) + zonas/comunas de planes RECOGE. Art. 11: plazos
  (existentes en Áreas Astronómicas: máx. 5 años; comunas "lejanas" >=100 km: al recambio).
  Art. 20: vigencia 12 meses tras publicación (19-10-2024); deroga DS 43/2012.
- DS 2/2023 MinCiencia (exento, 8-2-2023; D.O. 27-06-2023, CVE 2334253), artículo único: 29 comunas
  de Antofagasta, Atacama y Coquimbo declaradas "áreas astronómicas", totalidad de su territorio.
- Res. Ex. 455/2024 MMA (D.O. 12-06-2024): comunas astronómicas "lejanas" (>=100 km) y "cercanas".
- Res. Ex. 454/2024 MMA (D.O. 12-06-2024, CVE 2503382): Áreas de Protección para la Biodiversidad:
  PN Archipiélago Juan Fernández, RN Isla Mocha, AMCP-MU Isla Grande de Atacama (afectan parte de comuna).
- DS 43/2012 MMA (derogado): ámbito = regiones de Antofagasta, Atacama y Coquimbo completas.

Uso: uv run --with duckdb,geopandas,pyarrow,shapely python scripts/cielo/norma_ds1_2022_zonas.py
"""
from pathlib import Path
import unicodedata

import geopandas as gpd
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
REF = ROOT / "data/social/ref/comunas_cut.csv"
POLY = ROOT / "data/ambiente/raw/dpa/fcortes_comunas.geojson"
OUT = ROOT / "data/cielo/norma"
WEB = ROOT / "data/cielo/web"

DO_DS1 = "https://www.diariooficial.interior.gob.cl/publicaciones/2023/10/18/43679/01/2391423.pdf"
DO_DS2 = "https://www.diariooficial.interior.gob.cl/publicaciones/2023/06/27/43586/01/2334253.pdf"
DO_R455 = "https://www.diariooficial.interior.gob.cl/publicaciones/2024/06/12/43874/01/2503383.pdf"
DO_R454 = "https://www.diariooficial.interior.gob.cl/publicaciones/2024/06/12/43874/01/2503382.pdf"

# Res. Ex. 455/2024 MMA, resuelvo 1 (lejanas) y 2 (cercanas). Unión = 29 comunas del DS 2/2023.
LEJANAS = ["María Elena", "Mejillones", "Ollagüe", "Sierra Gorda", "Caldera", "Copiapó",
           "Tierra Amarilla", "Canela", "Illapel", "Salamanca"]
CERCANAS = ["Antofagasta", "Calama", "San Pedro de Atacama", "Taltal", "Alto del Carmen", "Freirina",
            "Huasco", "Vallenar", "Andacollo", "Combarbalá", "Coquimbo", "La Higuera", "La Serena",
            "Monte Patria", "Ovalle", "Paihuano", "Punitaqui", "Río Hurtado", "Vicuña"]
# Res. Ex. 454/2024 MMA: área protegida (+5 km) dentro de la comuna (cobertura parcial).
BIODIV = {
    "05104": "PN Archipiélago Juan Fernández (Res. Ex. 454/2024 MMA)",
    "08201": "RN Isla Mocha (Res. Ex. 454/2024 MMA)",
    "03102": "AMCP-MU Isla Grande de Atacama (Res. Ex. 454/2024 MMA)",
}
REG_DS43 = {"02", "03", "04"}
# Propuesta MinCiencia 28-10-2025 (actualización de áreas astronómicas), recomendación 2 de la Comisión
# 2020: pre-Área Astronómica "Atacama Interior" en observación (no declarada).
PRE_AREA = {"03201": "pre_area_astronomica_atacama_interior (en observacion, propuesta MinCiencia 2025)",
            "03202": "pre_area_astronomica_atacama_interior (en observacion, propuesta MinCiencia 2025)"}


def norm(s: str) -> str:
    return unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower().strip()


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    WEB.mkdir(parents=True, exist_ok=True)
    ref = pd.read_csv(REF, dtype={"cut": str, "cut_region": str})
    assert len(ref) == 346, len(ref)
    ref["k"] = ref["comuna"].map(norm)
    reg_astro = {"02", "03", "04"}
    sub = ref[ref.cut_region.isin(reg_astro)]
    idx = dict(zip(sub.k, sub.cut))
    lej = {idx[norm(c)] for c in LEJANAS}
    cer = {idx[norm(c)] for c in CERCANAS}
    assert len(lej) == 10 and len(cer) == 19 and not (lej & cer)

    rows = []
    for r in ref.itertuples():
        astro = r.cut in lej or r.cut in cer
        bio = BIODIV.get(r.cut)
        if astro:
            zona = "area_astronomica"
            sub_z = "cercana_<100km" if r.cut in cer else "lejana_>=100km"
            plazo = ("existentes: max 5 anos desde vigencia (19-10-2029)" if r.cut in cer
                     else "existentes: al recambio (art. 11.1 c)")
            fuente = f"DS 1/2022 MMA art. 3 j-k, art. 11; DS 2/2023 MinCiencia art. unico; Res. Ex. 455/2024 MMA"
            url = DO_DS2
        elif bio:
            zona = "area_proteccion_biodiversidad_parcial"
            sub_z = "area_protegida_+5km"
            plazo = "existentes en el area: max 2 anos desde vigencia (19-10-2026); resto de la comuna: regimen general"
            fuente = "DS 1/2022 MMA art. 3 k-l, art. 11; " + bio
            url = DO_R454
        else:
            zona, sub_z = "resto_pais", ""
            plazo = "existentes: al recambio; nuevas: desde 19-10-2026"
            fuente = "DS 1/2022 MMA art. 2 (todo el territorio nacional)"
            url = DO_DS1
        if astro and bio:
            sub_z += "+biodiversidad_parcial"
            fuente += "; " + bio
        rows.append(dict(
            cut=r.cut, comuna=r.comuna, cut_region=r.cut_region, region=r.region,
            poblacion_censo2024=r.poblacion_censo2024,
            zona_norma=zona, subzona=sub_z,
            area_proteccion_especial=bool(astro or bio),
            area_astronomica=bool(astro),
            observacion=PRE_AREA.get(r.cut, ""),
            zona_ds43_2012=("ambito_ds43" if r.cut_region in REG_DS43 else "fuera_ds43"),
            plazo_existentes=plazo, fuente=fuente, url_fuente=url,
            zona_cod={"area_astronomica": 2, "area_proteccion_biodiversidad_parcial": 1, "resto_pais": 0}[zona],
        ))
    df = pd.DataFrame(rows)
    df.to_csv(OUT / "norma_luminica_comunas.csv", index=False)

    g = gpd.read_file(POLY)[["cod_comuna", "geometry"]]
    g["cut"] = g.cod_comuna.astype(int).astype(str).str.zfill(5)
    g = g.drop(columns="cod_comuna").merge(df, on="cut", how="right", validate="1:1")
    # 12202 Antártica no tiene polígono en la capa DPA de fcortes: queda con geometría nula.
    missing = set(g.loc[g.geometry.isna(), "cut"])
    assert missing <= {"12202"}, f"comunas sin poligono: {missing}"
    g = gpd.GeoDataFrame(g, geometry="geometry", crs="EPSG:4326")
    g.to_parquet(OUT / "norma_luminica_comunas.parquet")

    w = g[g.geometry.notna()][["cut", "comuna", "region", "zona_norma", "subzona", "zona_cod", "area_astronomica",
           "zona_ds43_2012", "observacion", "fuente", "geometry"]].copy()
    w["geometry"] = w.geometry.simplify(0.01, preserve_topology=True)
    w.to_file(WEB / "norma_luminica_comunas.geojson", driver="GeoJSON",
              layer_options={"COORDINATE_PRECISION": "4"})
    print(df.zona_norma.value_counts().to_string())
    print(df.subzona.value_counts().to_string())
    print("pob en area astronomica:", df.loc[df.area_astronomica, "poblacion_censo2024"].sum(),
          "de", df.poblacion_censo2024.sum())


if __name__ == "__main__":
    main()
