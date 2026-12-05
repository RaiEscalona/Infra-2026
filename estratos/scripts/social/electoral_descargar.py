"""Descarga los archivos crudos electorales (SERVEL + GitHub bastianolea/plebiscitos_chile).

Uso: uv run scripts/social/electoral_descargar.py
Usa curl con reanudación (-C -) porque servel.cl corta las descargas largas; ~1 req/s.
"""
import subprocess
import time
import zipfile
from pathlib import Path

RAW = Path(__file__).resolve().parents[2] / "data/social/raw/electoral"
S = "https://www.servel.cl/wp-content/uploads/"
URLS = {
    "Resultados-Plebiscito-Constitucion-Politica-2020.xlsx": S + "2022/12/Resultados-Plebiscito-Constitucion-Politica-2020.xlsx",
    "Resultados_Plebiscito_Tipo_Organo_2020.zip": S + "2022/12/Resultados_Plebiscito_Tipo_Organo_2020.zip",
    "Resultados-Plebiscito-Constitucional-2022.xlsx": S + "2023/01/Resultados-Plebiscito-Constitucional-2022.xlsx",
    "2023_PlebiscitoConstitucional_DatosPlebiscito.xlsx":
        "https://raw.githubusercontent.com/bastianolea/plebiscitos_chile/main/datos/originales/2023_PlebiscitoConstitucional_DatosPlebiscito.xlsx",
    "gh_bastianolea_plebiscito_2023_comunas.parquet":
        "https://raw.githubusercontent.com/bastianolea/plebiscitos_chile/main/datos/plebiscito_2023_comunas.parquet",
    "Locales_Plebiscito_2023.xlsx": S + "2023/11/Locales_Plebiscito_2023.xlsx",
    "PRELIMINARES_PRESIDENTE_DE_LA_REPUBLICA.zip": S + "2025/11/PRELIMINARES_PRESIDENTE_DE_LA_REPUBLICA.zip",
    "Datos_SegundaVotacion-1.zip": S + "2025/12/Datos_SegundaVotacion-1.zip",
}
UNZIP = {
    "Resultados_Plebiscito_Tipo_Organo_2020.zip": "org2020",
    "PRELIMINARES_PRESIDENTE_DE_LA_REPUBLICA.zip": "pres2025_v1",
    "Datos_SegundaVotacion-1.zip": "segvot2025",
}


def size_remote(url):
    h = subprocess.run(["timeout", "20", "curl", "-sIL", "-A", "Mozilla/5.0", url], capture_output=True, text=True).stdout
    ls = [l for l in h.lower().splitlines() if l.startswith("content-length")]
    return int(ls[-1].split(":")[1]) if ls else None


def get(name, url):
    f = RAW / name
    want = size_remote(url)
    for _ in range(40):
        if f.exists() and want and f.stat().st_size == want:
            return True
        subprocess.run(["timeout", "120", "curl", "-sL", "-A", "Mozilla/5.0", "-C", "-", "-o", str(f), url])
        time.sleep(1)
    return False


def main():
    RAW.mkdir(parents=True, exist_ok=True)
    for name, url in URLS.items():
        ok = get(name, url)
        print(("OK  " if ok else "FAIL"), name)
        if ok and name in UNZIP:
            zipfile.ZipFile(RAW / name).extractall(RAW / UNZIP[name])


if __name__ == "__main__":
    main()
