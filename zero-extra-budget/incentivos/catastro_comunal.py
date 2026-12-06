"""Cruza códigos oficiales del Portal IPT con capas PRC referenciales de GeoIDE."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import csv
import json
import re
import unicodedata
from urllib.parse import quote
from urllib.request import urlopen

from generar_catalogo import DATA, CUT_OFF, records

COMUNAS = "https://portalipt-api.minvu.cl/comunas"
GEOIDE = "https://geoide.minvu.cl/server/rest/services/IPT"
PORTAL = "https://portalipt.minvu.cl/instrumentos"
REPORTE_2025 = "https://portalipt-api.minvu.cl/uploads/d5ky71dojvfefmkjnvy4gjdz.pdf"
# Transcripción de la tabla 3.3, p. 38. El informe registra 327 comunas con IPT comunal.
SIN_IPT_2025 = {
    "15202", "15102", "01402", "01403", "03302", "13502", "13504", "13505",
    "07106", "07110", "10103", "10204", "10402", "11302", "11301",
    "12202", "12103", "12303", "12302",
}
BASE_REGIONES = {
    "01": "Tarapaca", "02": "Antofagasta", "03": "Atacama", "04": "Coquimbo",
    "05": "Valparaíso", "06": "OHiggins", "07": "Maule", "08": "Biobio",
    "09": "Araucania", "10": "Los_Lagos", "11": "Aysen", "12": "Magallanes",
    "13": "RM", "14": "Los_Rios", "15": "Arica_y_Parinacota", "16": "Nuble",
}


def obtener(url):
    with urlopen(url, timeout=20) as response:
        data = json.load(response)
    if isinstance(data, dict) and "error" in data:
        raise ValueError(f"Error del servicio {url}: {data['error']}")
    return data


def normalizar(value):
    ascii_text = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]", "", ascii_text.lower())


def leer_servicio(item):
    name = item["name"].split("/", 1)[1]
    url = f"{GEOIDE}/{quote(name)}/MapServer"
    data = obtener(url + "?f=json")
    layers = [(layer["name"], f"{url}/{layer['id']}") for layer in data["layers"]
              if layer.get("geometryType") == "esriGeometryPolygon"]
    return name, url, layers


def exportar():
    communes = [r for r in obtener(COMUNAS) if r["activo"]]
    if len({r["codigoCompuestoComunaINE"] for r in communes}) != 346 or len(communes) != 346:
        raise ValueError("El padrón oficial obtenido no contiene exactamente 346 CUT únicos.")
    services = [item for item in obtener(GEOIDE + "?f=json")["services"]
                if item["name"].startswith("IPT/PRC_") and item["type"] == "MapServer"]
    with ThreadPoolExecutor(max_workers=6) as pool:
        maps = list(pool.map(leer_servicio, services))

    metadata = {}
    for code, region in BASE_REGIONES.items():
        regional = [(url, layers) for name, url, layers in maps
                    if name == f"PRC_{region}" or (region == "RM" and name.startswith("PRC_RM_"))]
        metadata[code] = ([url for url, _ in regional],
                          [(label, href) for _, layers in regional for label, href in layers])

    rows = []
    for commune in sorted(communes, key=lambda row: row["codigoCompuestoComunaINE"]):
        cut = commune["codigoCompuestoComunaINE"]
        name = commune["nombre"]
        urls, layers = metadata[cut[:2]]
        needle = normalizar("PRC_" + name)
        direct = [href for label, href in layers if normalizar(label) == needle]
        local_records = [r for r in records if cut in r["ubicacion"]["cut"]]
        active = [r["id"] for r in local_records if r["categoria"] == "bonificacion_urbanistica" and r["estado"] == "vigente"]
        pending = [r["id"] for r in local_records if r["categoria"] == "bonificacion_urbanistica" and r["estado"] == "por_verificar"]
        other = [r["id"] for r in local_records if r["estado"] in {"futuro", "anteproyecto"}]
        state = "reglas_parciales" if active else ("candidato_documentado" if pending else "pendiente_revision_normativa")
        rows.append({
            "cut": cut, "comuna": name, "region_cut": cut[:2],
            "estado_revision_beneficios": state,
            "ipt_comunal_reporte_2025": "sin_ipt_comunal_al_reporte" if cut in SIN_IPT_2025 else "con_ipt_comunal_al_reporte",
            "fuente_ipt_comunal": REPORTE_2025,
            "reglas_vigentes_catalogadas": "|".join(active),
            "candidatos_pendientes": "|".join(pending),
            "expedientes_no_vigentes": "|".join(other),
            "geoide_coincidencia_nominal": "si" if direct else "sin_coincidencia_nominal",
            "geoide_capa_referencial": "|".join(direct),
            "geoide_servicio_regional": "|".join(urls),
            "portal_expediente": PORTAL, "fuente_cut": COMUNAS, "fecha_corte": CUT_OFF,
        })
    out = DATA / "incentivos_cobertura_comunal_cl.csv"
    with out.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(rows[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
    print(f"{len(rows)} CUT, {len(maps)} servicios, "
          f"{sum(row['geoide_coincidencia_nominal'] == 'si' for row in rows)} coincidencias nominales.")


if __name__ == "__main__":
    argparse.ArgumentParser(description=__doc__).parse_args()
    exportar()
