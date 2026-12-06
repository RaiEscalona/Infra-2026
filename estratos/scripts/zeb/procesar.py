#!/usr/bin/env python3
"""Zero Extra Budget · IFC → cubicación por elemento → partidas → escenarios con presupuesto neutro.

Uso:
  uv run --with ifcopenshell scripts/zeb/procesar.py MODELO.ifc --id duplex --nombre "Dúplex de prueba" [--ubicacion "..."] [--licencia "..."]

Escribe data/zeb/<id>/modelo.ifc (copia), data/zeb/<id>/resultado.json y actualiza data/zeb/edificios.json.
El visor (visor/src/sim/zeb) recalcula los escenarios con el mismo algoritmo; este script es la fuente precisa para la demo.

Cubicación (cascada, como el prototipo Z10): IfcElementQuantity → Pset de Revit → geometría (ifcopenshell.geom).
Capas: si el material es un IfcMaterialLayerSet, el volumen se reparte por espesor y el área es volumen / espesor total.
Optimización: por partida se elige una opción (base o sustitución permitida por el nivel de viabilidad del escenario),
minimizando kgCO2e con costo ≤ costo base. Enumeración exacta (el catálogo tiene pocas opciones por partida).
"""
import argparse, collections, datetime, itertools, json, multiprocessing, pathlib, re, shutil

import ifcopenshell, ifcopenshell.geom as geom
import ifcopenshell.util.element as UE
import ifcopenshell.util.shape as US

RAIZ = pathlib.Path(__file__).resolve().parents[2]
DATA = RAIZ / "data" / "zeb"
SKIP = ("IfcOpeningElement", "IfcSpace", "IfcFurnishingElement", "IfcAnnotation", "IfcGrid", "IfcVirtualElement")
NIVELES = ["automatico", "revision", "tramite"]
QTO_VOL = ("NetVolume", "GrossVolume", "Volume")


def num(d, keys):
    for k in keys:
        v = d.get(k)
        if isinstance(v, (int, float)) and v > 0:
            return float(v)
    return None


def capas(el):
    mat = UE.get_material(el)
    if mat is None:
        return []
    t = mat.is_a()
    if t == "IfcMaterialLayerSetUsage":
        mat, t = mat.ForLayerSet, "IfcMaterialLayerSet"
    if t == "IfcMaterialLayerSet":
        return [{"material": l.Material.Name if l.Material else "", "espesor": float(l.LayerThickness or 0)} for l in mat.MaterialLayers]
    if t == "IfcMaterial":
        return [{"material": mat.Name, "espesor": None}]
    if t == "IfcMaterialConstituentSet":
        return [{"material": c.Material.Name if c.Material else "", "espesor": None} for c in mat.MaterialConstituents or []]
    if t in ("IfcMaterialProfileSetUsage", "IfcMaterialProfileSet"):
        ps = mat.ForProfileSet if t.endswith("Usage") else mat
        return [{"material": p.Material.Name if p.Material else "", "espesor": None} for p in ps.MaterialProfiles]
    if t == "IfcMaterialList":
        return [{"material": m.Name, "espesor": None} for m in mat.Materials]
    return []


def regla(cat, material, clase):
    for r in cat["reglas"]:
        texto = material if r["campo"] == "material" else clase
        if texto and re.search(r["patron"], texto, re.I) and (not r.get("solo_clases") or re.search(r["solo_clases"], clase, re.I)):
            return r
    return None


def cubicar(path, cat):
    m = ifcopenshell.open(path)
    els = [e for e in m.by_type("IfcElement") if not any(e.is_a(s) for s in SKIP)]
    st = geom.settings(); st.set("use-world-coords", True)
    shp = {}
    it = geom.iterator(st, m, multiprocessing.cpu_count(), include=els)
    if it.initialize():
        while True:
            s = it.get()
            try:
                g = s.geometry; v = US.get_vertices(g); bb = US.get_bbox(v)
                shp[s.id] = {"vol": abs(float(US.get_volume(g))), "dims": sorted([float(bb[1][i] - bb[0][i]) for i in range(3)])}
            except Exception:
                pass
            if not it.next():
                break
    ids = {e.id() for e in els}
    unidad = 1.0
    try:
        import ifcopenshell.util.unit as UU
        unidad = UU.calculate_unit_scale(m)
    except Exception:
        pass
    filas, avisos = [], collections.Counter()
    for e in els:
        lay = capas(e)
        padre = next((r.RelatingObject for r in (getattr(e, "Decomposes", None) or []) if r.RelatingObject.id() in ids), None)
        if padre is not None and not lay and capas(padre):
            avisos["parte agregada sin material omitida (el padre ya cuenta su volumen)"] += 1
            continue
        s = shp.get(e.id())
        q = {}
        for d in UE.get_psets(e, qtos_only=True).values():
            q.update(d)
        rev = {}
        for n, d in UE.get_psets(e, psets_only=True).items():
            if n.lower().startswith("pset_revit") and "dimension" in n.lower():
                rev.update(d)
        vol, fuente = num(q, QTO_VOL), "IfcElementQuantity"
        if vol is None and num(rev, ("Volume",)):
            vol, fuente = num(rev, ("Volume",)) * unidad ** 3, "Pset de Revit"
        if vol is None and s:
            vol, fuente = s["vol"], "geometría"
        if vol is None:
            avisos["elemento sin volumen"] += 1
            continue
        dims = s["dims"] if s else [0, 0, 0]
        comun = next((v for k, v in UE.get_psets(e).items() if k.endswith("Common") and isinstance(v, dict)), {})
        cont = UE.get_container(e)
        clase = e.is_a().upper()
        esp_total = sum((c["espesor"] or 0) for c in lay) * unidad
        partidas = []
        fuentes_mat = lay if lay else [{"material": "", "espesor": None}]
        for c in fuentes_mat:
            r = regla(cat, c["material"], clase) if c["material"] else None
            if r is None or (r["campo"] == "material" and r["partida"] is None):
                if c["material"] and r is not None:
                    continue
                r = regla(cat, "", clase)
            if r is None or r["partida"] is None:
                avisos[f"sin partida: {c['material'] or clase}"] += 1
                continue
            frac = ((c["espesor"] or 0) * unidad / esp_total) if esp_total > 0 and c["espesor"] else (1.0 / len(fuentes_mat))
            b = r["base"]
            if b == "volumen":
                cant = vol * frac
            elif b == "masa_acero":
                cant = vol * frac * 7850
            elif b == "area_ventana":
                cant = dims[2] * dims[1]
            else:  # area: volumen / espesor total; sin espesor, la cara mayor de la caja
                cant = vol / esp_total if esp_total > 0 else dims[2] * dims[1]
            cant *= r.get("fraccion", 1.0)
            if cant <= 0:
                continue
            partidas.append({"partida": r["partida"], "cantidad": round(cant, 4), "material": c["material"] or None,
                             "inferido": bool(r.get("inferido")) or not c["material"]})
        filas.append({"guid": e.GlobalId, "clase": clase, "nombre": e.Name, "piso": cont.Name if cont else None,
                      "portante": comun.get("LoadBearing"), "externo": comun.get("IsExternal"),
                      "volumen_m3": round(vol, 4), "fuente_volumen": fuente, "partidas": partidas})
    return filas, dict(avisos), m.schema


def cantidades(filas, cat):
    q = collections.defaultdict(float)
    for f in filas:
        for p in f["partidas"]:
            q[p["partida"]] += p["cantidad"]
    for k, p in cat["partidas"].items():
        cd = p.get("cantidad_desde")
        if not cd:
            continue
        mult, rx = cd.get("kg_por_m3", cd.get("factor", 1)), cd.get("nombre")
        v = sum(pp["cantidad"] for f in filas if not rx or re.search(rx, f["nombre"] or "", re.I) for pp in f["partidas"] if pp["partida"] == cd["partida"]) * mult
        if v > 0:
            q[k] = v
    return dict(q)


def optimizar(q, cat, nivel_max, tolerancia=0.0):
    """Exacto por enumeración: min CO2 s.a. costo ≤ costo base·(1+tol); empate → menor costo."""
    permitido = NIVELES[: NIVELES.index(nivel_max) + 1]
    slots = []
    for k, cant in q.items():
        p = cat["partidas"][k]
        ops = [{"id": "base", "costo": p["costo"]["valor"], "co2": p["co2"]["valor"], "qty_mult": 1.0}]
        ops += [{"id": o["id"], "costo": o["costo"]["valor"], "co2": o["co2"]["valor"], "qty_mult": o["qty_mult"]}
                for o in p["opciones"] if o["viabilidad"]["nivel"] in permitido]
        slots.append((k, cant, ops))
    base_c = sum(c * ops[0]["costo"] for _, c, ops in slots)
    base_e = sum(c * ops[0]["co2"] for _, c, ops in slots)
    mejor = None
    for combo in itertools.product(*[range(len(s[2])) for s in slots]):
        c = e = 0.0
        for (k, cant, ops), j in zip(slots, combo):
            o = ops[j]; c += cant * o["qty_mult"] * o["costo"]; e += cant * o["qty_mult"] * o["co2"]
        if c <= base_c * (1 + tolerancia) + 1e-6 and (mejor is None or (e, c) < (mejor[1], mejor[0])):
            mejor = (c, e, combo)
    c, e, combo = mejor
    elec = {k: ops[j]["id"] for (k, _, ops), j in zip(slots, combo)}
    return {"nivel_max": nivel_max, "eleccion": elec, "costo_base": round(base_c), "costo": round(c), "co2_base_kg": round(base_e), "co2_kg": round(e),
            "delta_costo": round(c - base_c), "delta_co2_kg": round(e - base_e), "delta_co2_pct": round(100 * (e - base_e) / base_e, 2) if base_e else 0}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("ifc"); ap.add_argument("--id", required=True); ap.add_argument("--nombre", required=True)
    ap.add_argument("--ubicacion", default=None); ap.add_argument("--licencia", default=None); ap.add_argument("--origen", default=None)
    a = ap.parse_args()
    cat = json.load(open(DATA / "catalogo.json"))
    filas, avisos, esquema = cubicar(a.ifc, cat)
    q = cantidades(filas, cat)
    esc = {n: optimizar(q, cat, n) for n in NIVELES}
    sin = sum(1 for f in filas if not f["partidas"])
    inf = sum(1 for f in filas for p in f["partidas"] if p["inferido"])
    dst = DATA / a.id; dst.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(a.ifc, dst / "modelo.ifc")
    res = {"version": "zeb-resultado/0.1", "generado": datetime.datetime.now().isoformat(timespec="seconds"), "id": a.id, "nombre": a.nombre,
           "archivo": "modelo.ifc", "esquema": esquema, "catalogo": cat["version"],
           "calidad": {"elementos": len(filas), "sin_partida": sin, "partidas_inferidas": inf,
                       "fuente_volumen": dict(collections.Counter(f["fuente_volumen"] for f in filas)), "avisos": avisos},
           "cantidades": {k: round(v, 3) for k, v in q.items()}, "escenarios": esc, "elementos": filas}
    json.dump(res, open(dst / "resultado.json", "w"), ensure_ascii=False, indent=1)
    idx_p = DATA / "edificios.json"
    idx = json.load(open(idx_p)) if idx_p.exists() else {"version": "zeb-edificios/0.1", "edificios": []}
    idx["edificios"] = [x for x in idx["edificios"] if x["id"] != a.id] + [{
        "id": a.id, "nombre": a.nombre, "ubicacion": a.ubicacion, "licencia": a.licencia, "origen": a.origen,
        "ifc": f"zeb/{a.id}/modelo.ifc", "resultado": f"zeb/{a.id}/resultado.json", "elementos": len(filas)}]
    json.dump(idx, open(idx_p, "w"), ensure_ascii=False, indent=1)
    print(json.dumps(res["calidad"], ensure_ascii=False, indent=1))
    for n, s in esc.items():
        print(f"{n:11s} costo {s['delta_costo']:+,} CLP | CO2 {s['delta_co2_kg']:+,} kg ({s['delta_co2_pct']:+.1f} %) | {s['eleccion']}")


if __name__ == "__main__":
    main()
