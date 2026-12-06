"""Licitaciones NETEO en Mercado Público -> data/neteo/costos/licitaciones_neteo.json

Paso 1: buscador público (www.mercadopublico.cl/BuscarLicitacion) por frase, guarda HTML crudo.
Paso 2: detalle de cada licitación relevante con la API pública v1 (ticket de demostración
        publicado por ChileCompra), guarda JSON crudo y deriva costo unitario cuando la
        licitación trae una sola línea principal con cantidad en m2 / árboles / kWp.
Pocas peticiones y pausadas (1,5 s). Uso:
    uv run --with requests python scripts/neteo/costos_mercadopublico.py
"""
import html
import json
import re
import time
import unicodedata
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "data/neteo/costos"
RAW = OUT / "raw/mercadopublico"
RAW.mkdir(parents=True, exist_ok=True)
UA = {"User-Agent": "Mozilla/5.0 (investigacion hackathon)"}
TICKET = "F8537A18-6766-4DEF-9E59-426B4FEE2844"  # ticket demo público de la doc de ChileCompra
PAUSA = 1.5
SOLO_CACHE = __import__("os").environ.get("SOLO_CACHE") == "1"  # no pedir detalles nuevos (la API respondió 429)

FRASES = {
    "techo_verde": ['"techo verde"', '"techos verdes"', '"cubierta vegetal"'],
    "muro_verde": ['"jardin vertical"', '"muro verde"'],
    "arbolado": ['"plantacion de arboles"', "arborizacion"],
    "pavimento_permeable": ['"pavimento permeable"', '"hormigon permeable"', '"pavimento drenante"'],
    "jardin_lluvia": ['"jardin de lluvia"', '"jardines de lluvia"'],
    "fotovoltaico": ['"paneles fotovoltaicos"', '"sistema fotovoltaico"'],
}
# palabras que debe contener el nombre/descripcion para considerarla relevante
RELEVANTE = {
    "techo_verde": r"techo[s]? verde|cubierta[s]? vegetal|azotea verde",
    "muro_verde": r"jardin(es)? vertical|muro[s]? verde",
    "arbolado": r"arboriz|plantacion de arbol|plantacion de especies|arbolado",
    "pavimento_permeable": r"permeable|drenante|porous|pervio",
    "jardin_lluvia": r"jardin(es)? de lluvia|biofiltr|bioretenc",
    "fotovoltaico": r"fotovoltaic|paneles solares|sistema solar",
}


def norm(s):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode()
    return s.lower()


def buscar(frase, pagina=0):
    body = {"textoBusqueda": frase, "idEstado": "-1", "codigoRegion": "-1", "idTipoLicitacion": "-1",
            "fechaInicio": None, "fechaFin": None, "registrosPorPagina": "50", "idTipoFecha": [],
            "idOrden": "1", "compradores": [], "garantias": None, "rubros": [], "proveedores": [],
            "montoEstimado": None, "esPublicoMontoEstimado": None, "pagina": pagina}
    r = requests.post("https://www.mercadopublico.cl/BuscarLicitacion/Home/Buscar", json=body,
                      headers=UA, timeout=50)
    r.raise_for_status()
    return r.text


def parse_busqueda(txt):
    txt = html.unescape(re.sub(r"<[^>]+>", "\n", txt))
    lines = [l.strip() for l in txt.splitlines() if l.strip()]
    out, cur = [], None
    for i, l in enumerate(lines):
        if l.startswith("ID Licitación:"):
            j = i if re.search(r"\d+-\d+-", l) else i + 1
            cod = re.search(r"(\S+-\S+-\S+)", lines[j]).group(1)
            cur = {"codigo": cod, "tipo": lines[j + 1], "estado": lines[j + 2],
                   "nombre": lines[j + 3], "descripcion": lines[j + 4]}
            out.append(cur)
        elif cur is not None:
            if l.startswith("Monto"):
                cur["monto_txt"] = (l + " " + lines[i + 1]).strip()
            elif l.startswith("Fecha de publicación"):
                cur["fecha_pub"] = lines[i + 1]
            elif l.startswith("Cantidad de compras") and "organismo" not in cur:
                cur["organismo"] = lines[i - 1]
    return out


def detalle(codigo):
    f = RAW / f"api_{codigo}.json"
    if f.exists():
        return json.loads(f.read_text())
    r = requests.get("https://api.mercadopublico.cl/servicios/v1/publico/licitaciones.json",
                     params={"codigo": codigo, "ticket": TICKET}, headers=UA, timeout=50)
    r.raise_for_status()
    f.write_text(r.text)
    time.sleep(PAUSA)
    return r.json()


UNIDADES = {"m2": r"^(m2|mt2|mts2|metro[s]? cuadrado[s]?|m²)$", "arbol": r"^(arbol|arboles|unidad|unidades|un|und|c/u|ejemplar)",
            "kWp": r"^kwp?$"}


REVISION = {
    "5067-217-L126": {"cantidad": 35, "unidad": "arbol", "costo_unitario_clp": 200000, "base_costo_unitario": "estimado",
                      "revision": "item: preparacion de terreno y provision e instalacion de 35 arboles; 7.000.000 estimado / 35. Sin mantencion."},
    "2765-61-L126": {"cantidad": 820, "unidad": "planta", "costo_unitario_clp": 5999, "base_costo_unitario": "adjudicado",
                     "revision": "item 1: 820 arboles, arbustos y cubresuelos a 5.999 CLP c/u (solo suministro); tutores 1.432 CLP c/u."},
    "1037-19-LE26": {"cantidad": 10550, "unidad": "planta", "costo_unitario_clp": 1106, "base_costo_unitario": "adjudicado",
                     "revision": "CONAF: lote 1 10.000 plantas nativas speedling 8.850.000 (885 CLP c/u); lote 2 550 plantas en bolsa 2.815.000 (5.118 CLP c/u). Solo vivero + entrega."},
}


def main():
    vistos = {}
    for cat, frases in FRASES.items():
        for fr in frases:
            f = RAW / f"busqueda_{cat}_{norm(fr).strip(chr(34)).replace(' ', '_')}.html"
            if f.exists():
                txt = f.read_text()
            else:
                txt = buscar(fr)
                f.write_text(txt)
                time.sleep(PAUSA)
            for it in parse_busqueda(txt):
                if re.search(RELEVANTE[cat], norm(it["nombre"] + " " + it["descripcion"])):
                    it["categoria"] = cat
                    it["frase"] = fr
                    vistos.setdefault(it["codigo"], it)
    print("relevantes en buscador:", len(vistos))

    filas = []
    for cod, it in list(vistos.items())[:60]:
        if not (RAW / f"api_{cod}.json").exists() and SOLO_CACHE:
            continue
        try:
            d = detalle(cod)
        except Exception as e:  # noqa: BLE001
            print("detalle falla", cod, e)
            continue
        L = (d.get("Listado") or [{}])[0]
        comp = L.get("Comprador") or {}
        items = (L.get("Items") or {}).get("Listado") or []
        adj = L.get("Adjudicacion") or {}
        monto_adj = sum((x.get("Adjudicacion") or {}).get("MontoUnitario", 0) * (x.get("Adjudicacion") or {}).get("Cantidad", 0)
                        for x in items if x.get("Adjudicacion"))
        monto_est = L.get("MontoEstimado")
        # cantidad: suma de items con unidad física reconocible
        cant, unidad = None, None
        for u, rx in UNIDADES.items():
            sel = [x for x in items if re.match(rx, norm(x.get("UnidadMedida", "")).strip())]
            if sel and sum(x.get("Cantidad") or 0 for x in sel) <= 1:
                continue
            if sel and u != "arbol":
                cant, unidad = sum(x.get("Cantidad") or 0 for x in sel), u
                break
            if sel and u == "arbol" and it["categoria"] == "arbolado" and len(items) <= 3:
                cant, unidad = sum(x.get("Cantidad") or 0 for x in sel), "arbol"
                break
        fuente_cant = "items API" if cant else None
        if not cant:  # cantidad escrita en nombre/descripcion (ej. "10 kWp", "500 m2", "300 árboles")
            txt = norm((L.get("Nombre") or "") + " " + (L.get("Descripcion") or ""))
            for u, rx in (("kWp", r"(\d+(?:[.,]\d+)?)\s*kwp?\b"), ("m2", r"(\d+(?:[.,]\d+)?)\s*(?:m2|mt2|mts2|metros cuadrados)"),
                          ("arbol", r"(\d+(?:\.\d{3})*)\s*(?:arboles|ejemplares)")):
                m = re.search(rx, txt)
                if m:
                    v = m.group(1).replace(".", "").replace(",", ".") if u == "arbol" else m.group(1).replace(",", ".")
                    cant, unidad, fuente_cant = float(v), u, "texto de nombre/descripcion"
                    break
        monto = monto_adj or monto_est or None
        filas.append({
            "codigo": cod, "categoria": it["categoria"], "nombre": L.get("Nombre") or it["nombre"],
            "descripcion": (L.get("Descripcion") or it["descripcion"])[:500],
            "organismo": comp.get("NombreOrganismo") or it.get("organismo"),
            "unidad_compra": comp.get("NombreUnidad"), "comuna": comp.get("ComunaUnidad"),
            "region": comp.get("RegionUnidad"), "estado": L.get("Estado") or it["estado"],
            "fecha_publicacion": (L.get("Fechas") or {}).get("FechaPublicacion") or it.get("fecha_pub"),
            "fecha_adjudicacion": (L.get("Fechas") or {}).get("FechaAdjudicacion"),
            "monto_estimado_clp": monto_est, "monto_adjudicado_clp": monto_adj or None,
            "monto_txt_buscador": it.get("monto_txt"),
            "items": [{"producto": x.get("NombreProducto"), "descripcion": (x.get("Descripcion") or "")[:200],
                       "cantidad": x.get("Cantidad"), "unidad": x.get("UnidadMedida"),
                       "adj_monto_unitario": (x.get("Adjudicacion") or {}).get("MontoUnitario"),
                       "adj_cantidad": (x.get("Adjudicacion") or {}).get("Cantidad"),
                       "proveedor": (x.get("Adjudicacion") or {}).get("NombreProveedor")} for x in items],
            "cantidad": cant, "unidad": unidad, "fuente_cantidad": fuente_cant,
            "costo_unitario_clp": round(monto / cant) if (monto and cant) else None,
            "base_costo_unitario": ("adjudicado" if monto_adj else "estimado") if (monto and cant) else None,
            "url": f"https://www.mercadopublico.cl/Procurement/Modules/RFB/DetailsAcquisition.aspx?idlicitacion={cod}",
            "fuente": "Mercado Público: buscador público + API v1 (ticket demo)",
        })
    for f in filas:  # revision manual de cada costo unitario (lectura de items y descripcion)
        r = REVISION.get(f["codigo"])
        if r:
            f.update(r)
        elif f["costo_unitario_clp"]:
            f.update({"costo_unitario_clp": None, "cantidad": None, "unidad": None, "fuente_cantidad": None,
                      "revision": "descartado: cantidad detectada no corresponde a la intervencion"})
    (OUT / "licitaciones_neteo.json").write_text(json.dumps(filas, ensure_ascii=False, indent=1))
    print("filas:", len(filas), "con costo unitario:", sum(1 for f in filas if f["costo_unitario_clp"]))


if __name__ == "__main__":
    main()
