"""Cifras clave de astroturismo en Chile extraídas de PDFs oficiales (tabla con fuente y página).

No hay serie estructurada pública de visitantes a observatorios turísticos por región o comuna;
las cifras oficiales están en PDFs. Páginas = página del PDF (no la impresa).
PDFs en data/cielo/raw/turismo/.

Uso: uv run --with pandas python scripts/cielo/turismo_cifras_astroturismo.py
"""
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "data/cielo/turismo"
HR = "https://www.subturismo.gob.cl/wp-content/uploads/2020/07/Hoja-de-Ruta-Resumen.pdf"
HR_N = "Hoja de Ruta Astroturismo Chile 2016-2025 (Subsecretaría de Turismo / CORFO, resumen, marzo 2016)"
SN = "https://portalserviciosturisticos.sernatur.cl/wp-content/uploads/2023/11/Turismo-Astronomico.pdf"
SN_N = "SERNATUR, ficha Turismo Astronómico (2023)"
DS = "https://www.diariooficial.interior.gob.cl/publicaciones/2023/06/27/43586/01/2334253.pdf"

ROWS = [
    ("visitas_astroturismo", "Chile", 2014, 262000, "visitas/año", "Visitas totales a oferta de astroturismo (sin escolares)", HR_N, HR, "7; 38", "alta"),
    ("meta_visitas_astroturismo", "Chile", 2025, 750000, "visitas/año", "Meta 2025 de visitas (preliminar, el propio documento advierte datos incompletos)", HR_N, HR, "7", "alta"),
    ("ingresos_astroturismo", "Chile", 2014, 5.0, "millones USD/año", "Ingresos estimados por astroturismo (estimación VERDE, datos de oferentes)", HR_N, HR, "7", "media"),
    ("meta_ingresos_astroturismo", "Chile", 2025, 20.0, "millones USD/año", "Meta 2025 de ingresos por astroturismo", HR_N, HR, "7", "alta"),
    ("tipos_producto_astroturistico", "Chile", 2015, 9, "tipos", "Tipos de productos astroturísticos ofrecidos (meta 2025: 14)", HR_N, HR, "8", "alta"),
    ("territorios_cielo_oscuro_certificados", "Antofagasta (3) y Coquimbo (2)", 2015, 5, "territorios", "Territorios con certificación de cielos oscuros", HR_N, HR, "19", "alta"),
    ("dias_despejados", "Norte de Chile", 2023, 300, "días/año", "Días despejados al año (cifra divulgativa)", SN_N, SN, "1", "media"),
    ("comunas_area_astronomica", "Antofagasta, Atacama, Coquimbo", 2023, 29, "comunas", "Comunas declaradas áreas astronómicas (DS 2/2023 MinCiencia)", "DS 2/2023 MinCiencia, D.O. 27-06-2023", DS, "3", "alta"),
]


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    df = pd.DataFrame(ROWS, columns=["indicador", "territorio", "anio", "valor", "unidad", "descripcion",
                                     "fuente", "url_fuente", "pagina_pdf", "confianza"])
    df.to_csv(OUT / "astroturismo_cifras_clave.csv", index=False)
    print(df[["indicador", "anio", "valor", "unidad", "pagina_pdf"]].to_string())


if __name__ == "__main__":
    main()
