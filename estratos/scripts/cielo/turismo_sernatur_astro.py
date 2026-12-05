"""Prestadores turísticos astronómicos del Registro Nacional de SERNATUR, conteo por CUT.

Fuente: Buscador de Servicios Turísticos SERNATUR (https://serviciosturisticos.sernatur.cl/),
registro vigente. No hay descarga masiva ni API pública: se recorre la paginación del tipo
"Servicios Culturales" (tipo_servicio=12), cuya clase "Centros astronómicos" es la categoría de
observación astronómica, más búsquedas por nombre (astro, observatorio, estrella, cosmo, cielo) para
captar tour operadores, alojamientos y guías con oferta astronómica. Luego lee la ficha de cada
prestador para obtener "Localidad" (comuna) y dirección. Ritmo: ~1,5 req/s.

Uso: uv run --with beautifulsoup4,requests,pandas python scripts/cielo/turismo_sernatur_astro.py
"""
import json
import re
import time
import unicodedata
from pathlib import Path

import pandas as pd
import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data/cielo/raw/turismo"
OUT = ROOT / "data/cielo/turismo"
REF = ROOT / "data/social/ref/comunas_cut.csv"
BASE = "https://serviciosturisticos.sernatur.cl"
S = requests.Session()
S.headers["User-Agent"] = "Mozilla/5.0 (datos abiertos; hackathon)"
NAME_QUERIES = ["astro", "observatorio", "estrella", "cosmo", "cielo", "planetario", "telescopio"]
ASTRO_RE = re.compile(r"astro|observatori|estrell|cosmo|planetari|telescop|star|stellar|galax|cielo", re.I)


def get(url, params=None):
    time.sleep(0.65)
    for i in range(3):
        try:
            r = S.get(url, params=params, timeout=30)
            r.raise_for_status()
            return r.text
        except requests.RequestException:
            time.sleep(2 * (i + 1))
    return ""


def cards(html):
    soup = BeautifulSoup(html, "html.parser")
    out = []
    for a in soup.select("a[href]"):
        box = a.select_one("div.caja-resultado")
        if not box:
            continue
        clase = box.select_one(".clase-b")
        nombre = box.select_one("h3.nombre")
        reg = box.select_one("p.mb-1")
        out.append(dict(href=a["href"], clase=clase.get_text(strip=True) if clase else "",
                        nombre=nombre.get_text(strip=True) if nombre else "",
                        region=reg.get_text(strip=True) if reg else ""))
    return out


def crawl(params, max_pages=400):
    res = []
    for p in range(1, max_pages + 1):
        c = cards(get(f"{BASE}/resultado.php", dict(params, page=p)))
        if not c:
            break
        res += c
    return res


def detalle(href):
    soup = BeautifulSoup(get(BASE + href), "html.parser")
    t = re.sub(r"\|+", "|", soup.get_text("|", strip=True))
    def campo(k):
        m = re.search(rf"{k}:\|([^|]*)", t)
        return m.group(1).strip() if m else ""
    return dict(direccion=campo("Dirección"), localidad=campo("Localidad"),
                vigente="Registro vigente" in t)


def norm(s):
    s = unicodedata.normalize("NFKD", str(s)).encode("ascii", "ignore").decode().lower().strip()
    return re.sub(r"\s+", " ", s)


def main():
    RAW.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    cache = RAW / "sernatur_cards.json"
    if cache.exists():
        allc = json.loads(cache.read_text())
    else:
        allc = [dict(c, origen="tipo12") for c in crawl({"nombre": "", "tipo_servicio": 12})]
        for q in NAME_QUERIES:
            allc += [dict(c, origen=f"nombre:{q}") for c in crawl({"nombre": q, "tipo_servicio": 0}, 30)]
        cache.write_text(json.dumps(allc, ensure_ascii=False, indent=0))
    df = pd.DataFrame(allc)
    print("tarjetas:", len(df), "| clases tipo12:", df[df.origen == "tipo12"].clase.value_counts().to_dict())
    astro = df[(df.clase.str.contains("astron", case=False)) | df.nombre.str.contains(ASTRO_RE)]
    astro = astro.groupby("href", as_index=False).agg(
        clase=("clase", "first"), nombre=("nombre", "first"), region=("region", "first"),
        origen=("origen", lambda s: ";".join(sorted(set(s)))))
    det_cache = RAW / "sernatur_detalles.json"
    det = json.loads(det_cache.read_text()) if det_cache.exists() else {}
    for h in astro.href:
        if h not in det:
            det[h] = detalle(h)
    det_cache.write_text(json.dumps(det, ensure_ascii=False, indent=0))
    astro = astro.join(pd.DataFrame.from_dict(det, orient="index"), on="href")
    astro["es_centro_astronomico"] = astro.clase.str.contains("astron", case=False)
    # Nombre con "cielo"/"estrella" solo cuenta si además es centro astronómico o el nombre es claramente astro.
    strict = re.compile(r"astro|observatori|planetari|telescop|cosmo|stargaz|star ?tour", re.I)
    astro["es_oferta_astronomica"] = astro.es_centro_astronomico | astro.nombre.str.contains(strict)
    ref = pd.read_csv(REF, dtype={"cut": str, "cut_region": str})
    ref["kc"] = ref.comuna.map(norm)
    ref["kr"] = ref.region.map(norm)
    alias = {"paiguano": "paihuano", "isla de pascua": "rapa nui", "aysen": "aisen",
             "o'higgins": "o'higgins", "llay-llay": "llaillay", "llay llay": "llaillay"}
    look = dict(zip(ref.kc, ref.cut))
    look.update({"rapa nui": look.get("isla de pascua", look.get("rapa nui")),
                 "paiguano": look.get("paihuano"), "llay llay": look.get("llaillay")})
    def cut_de(row):
        k = norm(row.localidad)
        k = alias.get(k, k)
        if k in look:
            return look[k], "localidad"
        for c, cu in look.items():  # comuna nombrada dentro de la dirección
            if c and len(c) > 4 and c in norm(row.direccion):
                return cu, "direccion"
        return None, "sin_match"
    astro[["cut", "metodo_cut"]] = astro.apply(lambda r: pd.Series(cut_de(r)), axis=1)
    astro["url_ficha"] = BASE + astro.href
    astro = astro.merge(ref[["cut", "comuna", "region"]].rename(columns={"region": "region_cut"}),
                        on="cut", how="left")
    astro.drop(columns="href").to_csv(OUT / "sernatur_prestadores_astro.csv", index=False)
    astro.drop(columns="href").to_parquet(OUT / "sernatur_prestadores_astro.parquet")
    a = astro[astro.es_oferta_astronomica & astro.cut.notna()]
    cnt = a.groupby("cut").agg(prestadores_astro=("nombre", "size"),
                               centros_astronomicos=("es_centro_astronomico", "sum")).reset_index()
    tab = ref[["cut", "comuna", "cut_region", "region", "poblacion_censo2024", "lon", "lat"]].merge(cnt, on="cut", how="left")
    tab[["prestadores_astro", "centros_astronomicos"]] = tab[["prestadores_astro", "centros_astronomicos"]].fillna(0).astype(int)
    tab["fuente"] = "SERNATUR Buscador de Servicios Turísticos (registro vigente), consultado 2026-12-05"
    tab.to_csv(OUT / "sernatur_astro_por_comuna.csv", index=False)
    print("prestadores astro:", len(astro), "| oferta astronomica:", int(astro.es_oferta_astronomica.sum()),
          "| centros astronomicos:", int(astro.es_centro_astronomico.sum()),
          "| sin cut:", int(astro.cut.isna().sum()))
    print(tab.sort_values("prestadores_astro", ascending=False).head(12)[["cut", "comuna", "prestadores_astro", "centros_astronomicos"]].to_string())


if __name__ == "__main__":
    main()
