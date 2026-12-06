"""Grafo peatonal + paquetes de ruta accesible por escena (PLAN §4, tarea AX1).

Uso:
  uv run --with duckdb,shapely,networkx,pyproj,numpy python scripts/neteo/accesibilidad/paquetes_ruta.py [escena ...]
Escenas: cerro-navia (modo 1), santiago-centro (acceso observado con Project Sidewalk).

Método (AccessChile 11 dentro del motor NETEO):
1. Grafo peatonal: segmentos de Overture Maps transportation (release 2026-11-18, derivado de OSM; data/base/vialidad_santiago.parquet)
   en la caja del piloto + 1.000 m; Overpass no respondió desde este PC (2026-12-05), por eso se usa la copia local de OSM vía Overture.
   Nodos = vértices compartidos (los segmentos de Overture se cortan en conectores). Peso = largo en metros (EPSG:32719).
   Se camina por el eje de la calle: es un supuesto (en las comunas pobres OSM casi no tiene veredas dibujadas).
2. Orígenes: manzanas Censo 2024 con centroide dentro del piloto, agrupadas en celdas de 150 m (privacidad: nunca una manzana sola).
3. Destinos: CESFAM/CECOSF vigentes (DEIS), paradero de bus o metro (DTPM GTFS), plaza o parque OSM ≥ 500 m²; el más cercano por red.
   Umbrales: CESFAM 800 m, paradero y plaza 400 m (AccessChile 11 / SIEDU). Se informa si queda fuera.
4. Obras de cada ruta (la lista COMPLETA que la ruta necesita; el paquete solo vale si se hacen todas, AND):
   - cruce: cada intersección vehicular por la que pasa la ruta = 1 cruce. Calle local a ≤ 100 m del destino -> calle_cruce_elevado;
     si no, 2 × calle_rebaje_accesible (ambos extremos). Project Sidewalk (Santiago) puede marcar un extremo como ya resuelto
     (CurbRamp a ≤ 15 m con severidad ≤ 2) o como faltante observado (NoCurbRamp).
   - vereda: tramo junto a manzanas con vereda MALO o NO EXISTE en el precenso 2011 (GORE RM) o con barrera de Project Sidewalk
     (Obstacle, SurfaceProblem, NoSidewalk a ≤ 10 m) -> calle_ensanche_vereda (m² = largo × ancho supuesto por clase de vía).
     Escenario pesimista: también los tramos REGULAR o sin dato.
   - descanso (opcional, fuera del AND): calle_banca_sombra cada 200 m después de los primeros 200 m en rutas > 400 m.
5. Beneficiarios: suma de n_per, n_dificultad_mover, n_dificultad_ver, n_discapacidad y n_edad_60_mas de las manzanas del origen
   (el Censo 2024 publica 60+, no 65+).
"""
import json, math, pathlib, sys, collections
import duckdb, networkx as nx, numpy as np
from shapely import wkb
from shapely.geometry import Point, LineString, mapping
from shapely.ops import transform
from shapely.strtree import STRtree
from pyproj import Transformer

RAIZ = pathlib.Path(__file__).resolve().parents[3]
OUT = RAIZ / "data/neteo/accesibilidad"
A_UTM = Transformer.from_crs(4326, 32719, always_xy=True).transform
A_GEO = Transformer.from_crs(32719, 4326, always_xy=True).transform
BUF = 1000
ESCENA_NETEO = {"cerro-navia": "m1-cerro-navia", "santiago-centro": "stgo-centro"}  # data/neteo/escenas/<id>/base.json
BUF_ESCENA = {"cerro-navia": 1200, "santiago-centro": 2300}  # Santiago centro: el CESFAM más cercano está a ~1,7 km
CAMINABLE = ("footway", "pedestrian", "path", "steps", "living_street", "residential", "tertiary", "secondary", "primary",
             "unclassified", "service", "cycleway", "track", "trunk")
VEHIC = {"living_street", "residential", "tertiary", "secondary", "primary", "unclassified", "service", "trunk", "motorway"}
LOCAL = {"living_street", "residential", "service", "unclassified"}
RANGO = {"trunk": 6, "primary": 5, "secondary": 4, "tertiary": 3, "residential": 2, "unclassified": 2, "living_street": 1, "service": 1}
# vehiculares = ANCHO_VEREDA_SUPUESTO de visor/src/sim/neteo/motor/motor.ts (una sola tabla)
ANCHO_SUP = {"living_street": 1.5, "residential": 1.8, "unclassified": 1.8, "service": 1.2, "tertiary": 2.0, "secondary": 2.5,
             "primary": 3.0, "trunk": 3.0, "footway": 1.5, "pedestrian": 3.0, "path": 1.2, "steps": 1.2, "cycleway": 1.5, "track": 1.2}
UMBRAL = {"cesfam": 800, "paradero": 400, "plaza": 400}
COSTOS = json.load(open(OUT / "intervenciones_accesibles.json"))
C = {i["id"]: i["costo"]["central"] for i in COSTOS["intervenciones"]}
c = duckdb.connect(); c.sql("install spatial; load spatial")


def caja(escena):
    d = json.load(open(RAIZ / f"data/neteo/pilotos/{escena}.geojson"))
    w, s, e, n = d["neteo"]["bbox_4326"]
    buf = BUF_ESCENA.get(escena, BUF)
    dlat = buf / 111320; dlon = buf / (111320 * math.cos(math.radians((s + n) / 2)))
    return (w, s, e, n), (w - dlon, s - dlat, e + dlon, n + dlat), d["neteo"]


def q(sql):
    return c.sql(sql).fetchall()


def construir(escena):
    piloto, (W, S, E, N), meta = caja(escena)
    env = f"ST_MakeEnvelope({W},{S},{E},{N})"
    # 1. grafo
    filas = q(f"""select id, class, coalesce(name,''), ST_AsWKB(geometry) from 'data/base/vialidad_santiago.parquet'
                 where subtype='road' and class in {CAMINABLE} and ST_Intersects(geometry, {env})""")
    G = nx.Graph(); key = lambda p: (round(p[0], 2), round(p[1], 2))
    for sid, cls, name, g in filas:
        geo = wkb.loads(bytes(g)); u = transform(A_UTM, geo)
        cs = list(u.coords)
        for a, b in zip(cs, cs[1:]):
            ka, kb = key(a), key(b)
            if ka == kb: continue
            L = math.dist(a, b)
            if G.has_edge(ka, kb) and G[ka][kb]["len"] <= L: continue
            G.add_edge(ka, kb, len=L, cls=cls, name=name, sid=sid)
    comp = max(nx.connected_components(G), key=len); G = G.subgraph(comp).copy()
    nodos = list(G.nodes); arr = np.array(nodos); arbol_n = STRtree([Point(p) for p in nodos])

    def snap(pt_utm):
        return nodos[arbol_n.nearest(Point(pt_utm))]

    # grado vehicular por nodo
    veh = {n: [d["cls"] for _, _, d in G.edges(n, data=True) if d["cls"] in VEHIC] for n in G.nodes}

    # 2. orígenes
    pw, ps, pe, pn = piloto
    man = q(f"""select MANZENT, n_per, n_dificultad_mover, n_dificultad_ver, n_discapacidad, n_edad_60_mas,
                ST_X(ST_Centroid(geometry)), ST_Y(ST_Centroid(geometry))
                from 'data/social/censo/censo2024_manzanas_rm.parquet'
                where ST_Within(ST_Centroid(geometry), ST_MakeEnvelope({pw},{ps},{pe},{pn})) and n_per > 0""")
    grupos = collections.defaultdict(list)
    for m in man:
        x, y = A_UTM(m[6], m[7]); grupos[(int(x // 150), int(y // 150))].append((m, (x, y)))
    # origen extra: las manzanas exactas de la escena NETEO (base.json origen.manzanas), aunque caigan fuera del piloto
    esc_id = ESCENA_NETEO.get(escena); esc_mz = []
    bj = RAIZ / f"data/neteo/escenas/{esc_id}/base.json"
    if esc_id and bj.exists():
        esc_mz = json.load(open(bj))["origen"]["manzanas"]
        lst = ",".join(f"'{m}'" for m in esc_mz)
        me = q(f"""select MANZENT, n_per, n_dificultad_mover, n_dificultad_ver, n_discapacidad, n_edad_60_mas,
                ST_X(ST_Centroid(geometry)), ST_Y(ST_Centroid(geometry)) from 'data/social/censo/censo2024_manzanas_rm.parquet' where MANZENT in ({lst})""")
        grupos[("escena", esc_id)] = [(m, A_UTM(m[6], m[7])) for m in me]
    origenes = []
    for k, ms in sorted(grupos.items(), key=lambda kv: str(kv[0])):
        tot = lambda i: int(sum((mm[i] or 0) for mm, _ in ms))
        cx = sum(p[0] * (mm[1] or 1) for mm, p in ms) / sum((mm[1] or 1) for mm, _ in ms)
        cy = sum(p[1] * (mm[1] or 1) for mm, p in ms) / sum((mm[1] or 1) for mm, _ in ms)
        origenes.append({"id": ("escena" if k[0] == "escena" else f"o{len(origenes)+1:02d}"), "es_escena_neteo": k[0] == "escena", "manzanas": [mm[0] for mm, _ in ms], "n_manzanas": len(ms),
                         "personas": {"n_per": tot(1), "n_dificultad_mover": tot(2), "n_dificultad_ver": tot(3), "n_discapacidad": tot(4), "n_edad_60_mas": tot(5)},
                         "utm": (cx, cy), "nodo": snap((cx, cy))})
    # 3. destinos
    dest = {"cesfam": [], "paradero": [], "plaza": []}
    for cod, nom, tipo, lon, lat in q(f"""select codigo, nombre, tipo, lon, lat from 'data/social/servicios/deis_establecimientos_salud.parquet'
                     where vigente and (tipo ilike '%CESFAM%' or tipo ilike '%CECOSF%') and ST_Intersects(geometry, {env})"""):
        dest["cesfam"].append({"id": str(cod), "nombre": nom, "tipo": tipo, "lonlat": [lon, lat], "fuente": "DEIS MINSAL (data/social/servicios)"})
    for sid, nom, modo, nr, lon, lat in q(f"""select stop_id, nombre, modo, n_rutas, ST_X(geom), ST_Y(geom) from 'data/movilidad/tp_paradas.parquet'
                     where modo in ('bus','metro') and ST_Intersects(geom, {env})"""):
        dest["paradero"].append({"id": sid, "nombre": nom, "tipo": modo, "n_rutas": nr, "lonlat": [lon, lat], "fuente": "DTPM GTFS (data/movilidad/tp_paradas)"})
    for oid, nom, tipo, area, g in q(f"""select osm_id, coalesce(nombre,''), tipo, area_m2, ST_AsWKB(ST_Boundary(geometry)) from 'data/ambiente/areas_verdes_osm.parquet'
                     where tipo in ('leisure=park','leisure=playground','leisure=garden','landuse=village_green') and area_m2 >= 500 and ST_Intersects(geometry, {env})"""):
        b = transform(A_UTM, wkb.loads(bytes(g)))
        pts = [b.interpolate(t, normalized=True) for t in np.linspace(0, 1, 12, endpoint=False)]
        lon, lat = A_GEO(*b.centroid.coords[0])
        dest["plaza"].append({"id": f"osm{oid}", "nombre": nom or "(sin nombre)", "tipo": tipo, "area_m2": round(area), "lonlat": [lon, lat],
                              "fuente": "OSM (data/ambiente/areas_verdes_osm)", "nodos": list({snap((p.x, p.y)) for p in pts})})
    for t in ("cesfam", "paradero"):
        for d_ in dest[t]: d_["nodos"] = [snap(A_UTM(*d_["lonlat"]))]

    # evidencias: Project Sidewalk y precenso 2011
    ps_pts = []
    psf = OUT / "project_sidewalk.geojson"
    if psf.exists():
        for f in json.load(open(psf))["features"]:
            lon, lat = f["geometry"]["coordinates"]
            if W <= lon <= E and S <= lat <= N:
                ps_pts.append((Point(A_UTM(lon, lat)), f["properties"]))
    ps_tree = STRtree([p for p, _ in ps_pts]) if ps_pts else None
    ver = q(f"""select veredas_estado, ST_AsWKB(geom) from 'data/accesschile/calidad_veredas_manzana_2011.parquet' where ST_Intersects(geom, {env})""")
    ver_g = [transform(A_UTM, wkb.loads(bytes(g))) for _, g in ver]; ver_e = [e for e, _ in ver]
    ver_tree = STRtree(ver_g) if ver_g else None

    def estado_tramo(mid):
        if not ver_tree: return "SIN DATO"
        idx = ver_tree.query(mid.buffer(25))
        est = [ver_e[i] for i in idx if ver_g[i].distance(mid) <= 25]
        for e in ("NO EXISTE", "MALO", "REGULAR", "BUENO", "EXCELENTE"):
            if e in est: return e
        return "SIN DATO"

    def ps_cerca(pt, r, tipos):
        if not ps_tree: return []
        return [ps_pts[i][1] for i in ps_tree.query(pt.buffer(r)) if ps_pts[i][1]["label_type"] in tipos and ps_pts[i][0].distance(pt) <= r]

    obras = {}

    def obra(oid, **kw):
        if oid not in obras: obras[oid] = {"id": oid, **kw}
        return oid

    def lonlat(p):
        x, y = A_GEO(*p); return [round(x, 7), round(y, 7)]

    paquetes = []
    for o in origenes:
        dist, camino = nx.single_source_dijkstra(G, o["nodo"], weight="len")
        for tipo, lista in dest.items():
            mejor = None
            for d_ in lista:
                for n in d_["nodos"]:
                    if n in dist and (mejor is None or dist[n] < mejor[0]): mejor = (dist[n], d_, n)
            if not mejor: continue
            L, d_, nfin = mejor; ruta = camino[nfin]
            base, pes, opc, evid = [], [], [], collections.Counter()
            # tramos
            for a, b in zip(ruta, ruta[1:]):
                e = G[a][b]; mid = Point((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
                est = estado_tramo(mid); barreras = ps_cerca(mid, 10, {"Obstacle", "SurfaceProblem", "NoSidewalk"})
                tid = f"v_{e['sid']}"
                if est in ("MALO", "NO EXISTE") or barreras:
                    ev = "observado_project_sidewalk" if barreras else "precenso_2011"
                    oid = obra(tid, tipologia="calle_ensanche_vereda", unidad="m2", cantidad=0.0, largo_m=0.0, ancho_supuesto_m=ANCHO_SUP.get(e["cls"], 1.5),
                               clase_via=e["cls"], calle=e["name"], estado_vereda_2011=est, evidencia=ev,
                               project_sidewalk=[{"label_cluster_id": p["label_cluster_id"], "label_type": p["label_type"], "median_severity": p.get("median_severity")} for p in barreras] or None,
                               lonlat=lonlat((mid.x, mid.y)), escenario="base")
                    if oid not in base: base.append(oid)
                    obras[oid]["_largo"] = obras[oid].get("_largo", {}); obras[oid]["_largo"][frozenset((a, b))] = e["len"]
                    evid[ev] += 1
                elif est in ("REGULAR", "SIN DATO"):
                    oid = obra(tid, tipologia="calle_ensanche_vereda", unidad="m2", cantidad=0.0, largo_m=0.0, ancho_supuesto_m=ANCHO_SUP.get(e["cls"], 1.5),
                               clase_via=e["cls"], calle=e["name"], estado_vereda_2011=est, evidencia="supuesto_pesimista", lonlat=lonlat((mid.x, mid.y)), escenario="pesimista")
                    if oid not in pes: pes.append(oid)
                    obras[oid]["_largo"] = obras[oid].get("_largo", {}); obras[oid]["_largo"][frozenset((a, b))] = e["len"]
            # cruces
            ultimo = None
            for i in range(1, len(ruta) - 1):
                n = ruta[i]; cls_v = veh[n]
                if len(cls_v) < 3: continue
                if ultimo is not None and math.dist(ultimo, n) < 12: continue  # misma intersección (calzadas dobles, conectores cercanos)
                ultimo = n
                en_ruta = {G[ruta[i - 1]][n]["sid"], G[n][ruta[i + 1]]["sid"]}
                cruzada = [d["cls"] for _, _, d in G.edges(n, data=True) if d["cls"] in VEHIC and d["sid"] not in en_ruta] or cls_v
                cl = max(cruzada, key=lambda k: RANGO.get(k, 0))
                pt = Point(n); dfin = math.dist(n, nfin)
                cr = ps_cerca(pt, 15, {"CurbRamp", "NoCurbRamp"})
                ok = [p for p in cr if p["label_type"] == "CurbRamp" and (p.get("median_severity") or 0) <= 2]
                falta = [p for p in cr if p["label_type"] == "NoCurbRamp" or (p["label_type"] == "CurbRamp" and (p.get("median_severity") or 0) >= 3)]
                nid = f"x_{int(n[0])}_{int(n[1])}"
                if cl in LOCAL and dfin <= 100 and tipo != "paradero":
                    oid = obra(nid + "_ce", tipologia="calle_cruce_elevado", unidad="cruce", cantidad=1, clase_via_cruzada=cl, evidencia="inferido_red", lonlat=lonlat(n), escenario="base")
                    base.append(oid) if oid not in base else None; evid["inferido_red"] += 1
                else:
                    n_reb = max(0, 2 - len(ok))
                    ev = "observado_project_sidewalk" if (ok or falta) else "inferido_red"
                    if n_reb:
                        oid = obra(nid + "_rb", tipologia="calle_rebaje_accesible", unidad="dispositivo", cantidad=n_reb, clase_via_cruzada=cl, evidencia=ev,
                                   project_sidewalk=[{"label_cluster_id": p["label_cluster_id"], "label_type": p["label_type"], "median_severity": p.get("median_severity")} for p in cr] or None,
                                   lonlat=lonlat(n), escenario="base", nota=("extremo(s) ya con rebaje observado en Project Sidewalk" if ok else None))
                        base.append(oid) if oid not in base else None
                    evid[ev] += 1
            # descanso opcional
            if L > 400:
                acum = 0.0
                for a, b in zip(ruta, ruta[1:]):
                    acum += G[a][b]["len"]
                    if acum >= 200 and (acum - 200) // 200 > len([x for x in opc]) - 1 and acum < L - 50:
                        oid = obra(f"b_{int(b[0])}_{int(b[1])}", tipologia="calle_banca_sombra", unidad="banca", cantidad=1, evidencia="buena_practica", lonlat=lonlat(b), escenario="opcional")
                        opc.append(oid)
            coords = [lonlat(p) for p in ruta]
            paquetes.append({"id": f"p_{o['id']}_{tipo}", "origen": o["id"], "destino_tipo": tipo,
                             "destino": {k: v for k, v in d_.items() if k != "nodos"}, "largo_m": round(L), "umbral_m": UMBRAL[tipo],
                             "dentro_de_umbral": L <= UMBRAL[tipo], "nota_umbral": None if L <= UMBRAL[tipo] else f"el {tipo} más cercano por la red está a {round(L)} m, sobre el umbral de {UMBRAL[tipo]} m: la ruta se calcula igual, pero no cuenta como acceso cercano", "obras": base, "obras_pesimista": pes, "obras_opcionales": opc,
                             "evidencia": dict(evid), "personas": o["personas"], "geometria": {"type": "LineString", "coordinates": coords}})
    # cantidades de obras de vereda (largo único por obra, sin contar dos veces el mismo tramo)
    for ob in obras.values():
        if "_largo" in ob:
            ob["largo_m"] = round(sum(ob.pop("_largo").values()), 1)
            ob["cantidad"] = round(ob["largo_m"] * ob["ancho_supuesto_m"], 1)
        ob["costo_clp"] = round(ob["cantidad"] * C[ob["tipologia"]])
        for k in [k for k, v in ob.items() if v is None]: ob.pop(k)
    for p in paquetes:
        p["costo_clp"] = sum(obras[i]["costo_clp"] for i in p["obras"])
        p["costo_pesimista_clp"] = p["costo_clp"] + sum(obras[i]["costo_clp"] for i in p["obras_pesimista"])
        p["costo_opcional_clp"] = sum(obras[i]["costo_clp"] for i in p["obras_opcionales"])
        p["n_obras"] = len(p["obras"])
    orig_out = [{k: v for k, v in o.items() if k not in ("utm", "nodo")} | {"lonlat": lonlat(o["utm"])} for o in origenes]
    priv = [o["id"] for o in origenes if o["personas"]["n_per"] < 10]
    hay_ps = bool(ps_pts)
    doc = {
        "version": "neteo-paquetes-acceso/0.1", "escena": escena, "generado": "2026-12-05", "generado_por": "scripts/neteo/accesibilidad/paquetes_ruta.py",
        "modo_evidencia": "observado" if hay_ps else "escenario",
        "nota_evidencia": ("Project Sidewalk Santiago cubre esta zona: cruces y barreras con etiqueta son observados; el resto, inferido." if hay_ps else
                           "Sin etiquetas de Project Sidewalk en esta zona (la más cercana está a varios km): las obras son inferidas de la red y del precenso 2011. "
                           "Mostrar como escenario (base = optimista razonable; pesimista = rehacer también tramos REGULAR o sin dato) y la zona como 'sin evidencia, auditar aquí'."),
        "metodo": __doc__.strip().split("\n\n", 2)[2] if __doc__.count("\n\n") >= 2 else "",
        "fuentes": {
            "grafo": "Overture Maps transportation 2026-11-18 (derivado de OpenStreetMap, ODbL), data/base/vialidad_santiago.parquet",
            "censo": "INE Censo 2024 por manzana, data/social/censo/censo2024_manzanas_rm.parquet",
            "veredas": "INE Precenso 2011 vía GORE RM (BAS_calidad_veredas), data/accesschile/calidad_veredas_manzana_2011.parquet — dato 2011",
            "project_sidewalk": "Project Sidewalk Santiago, API v3 labelClusters (CC0), data/neteo/accesibilidad/project_sidewalk.geojson",
            "destinos": "DEIS MINSAL (CESFAM/CECOSF vigentes); DTPM GTFS (paraderos); OSM áreas verdes ≥ 500 m²",
            "costos": "data/neteo/accesibilidad/costos.json e intervenciones_accesibles.json",
        },
        "supuestos": {"camina_por_eje_de_calle": True, "celda_origen_m": 150, "ancho_vereda_supuesto_m_por_clase": ANCHO_SUP,
                      "cruce_elevado_si": "calle local cruzada a ≤ 100 m del destino (CESFAM o plaza)", "banca_cada_m": 200, "censo_edad": "60+ (el Censo 2024 por manzana no publica 65+)"},
        "privacidad": {"regla": "beneficiarios agregados por origen (celda de 150 m); no mostrar manzanas sueltas", "origenes_bajo_10_personas": priv},
        "como_usar": {
            "bitset": "obras[] en orden fijo; cada paquete es el conjunto de índices de obras base; suma solo si TODAS están compradas (AND)",
            "demanda": "personas.n_dificultad_mover + beta · personas.n_edad_60_mas (beta lo fija el motor; PLAN §4)",
            "completar_o_soltar": "si la propuesta compra ≥ 70 % de las obras de un paquete, completar; si no, devolver",
            "escenarios": "obras_pesimista se suman solo en el escenario pesimista; obras_opcionales (bancas) no condicionan el paquete"},
        "escena_neteo": {"id": esc_id, "manzanas": esc_mz, "origen": "escena", "nota": "el origen 'escena' son las manzanas de data/neteo/escenas/<id>/base.json; los demás orígenes cubren el piloto completo"},
        "piloto": {"id": meta["id"], "nombre": meta["nombre"], "bbox_4326": meta["bbox_4326"]},
        "grafo": {"nodos": G.number_of_nodes(), "aristas": G.number_of_edges(), "km": round(sum(d["len"] for *_, d in G.edges(data=True)) / 1000, 1), "caja_4326": [W, S, E, N]},
        "origenes": orig_out, "destinos": {k: [{kk: vv for kk, vv in d_.items() if kk != "nodos"} for d_ in v] for k, v in dest.items()},
        "obras": sorted(obras.values(), key=lambda x: x["id"]), "paquetes": paquetes,
    }
    # resumen
    tot = collections.Counter();
    for p in paquetes:
        tot[p["destino_tipo"]] += 1
    doc["resumen"] = {
        "n_origenes": len(origenes), "n_paquetes": len(paquetes), "paquetes_por_tipo": dict(tot), "n_obras": len(obras),
        "obras_por_tipologia": dict(collections.Counter(o["tipologia"] for o in obras.values())),
        "costo_todos_los_paquetes_clp": sum(o["costo_clp"] for o in obras.values() if o["escenario"] == "base"),
        "costo_pesimista_clp": sum(o["costo_clp"] for o in obras.values() if o["escenario"] in ("base", "pesimista")),
        "personas_piloto": {k: sum(o["personas"][k] for o in origenes if not o["es_escena_neteo"]) for k in origenes[0]["personas"]} if origenes else {},
        "obras_por_paquete": {"min": min(p["n_obras"] for p in paquetes), "max": max(p["n_obras"] for p in paquetes), "media": round(sum(p["n_obras"] for p in paquetes) / len(paquetes), 1)} if paquetes else {},
    }
    (OUT / f"paquetes_{escena}.json").write_text(json.dumps(doc, ensure_ascii=False, indent=1))
    # grafo para el visor/motor (GeoJSON compacto de aristas)
    feats = [{"type": "Feature", "properties": {"clase": d["cls"], "calle": d["name"], "largo_m": round(d["len"], 1)},
              "geometry": {"type": "LineString", "coordinates": [lonlat(a), lonlat(b)]}} for a, b, d in G.edges(data=True)]
    (OUT / f"grafo_{escena}.geojson").write_text(json.dumps({"type": "FeatureCollection", "fuente": doc["fuentes"]["grafo"], "features": feats}, ensure_ascii=False))
    print(escena, json.dumps(doc["resumen"], ensure_ascii=False))
    for p in paquetes:
        print(" ", p["id"], p["destino"]["nombre"][:30], p["largo_m"], "m", "obras", p["n_obras"], "pes", len(p["obras_pesimista"]), "CLP", p["costo_clp"], "mover", p["personas"]["n_dificultad_mover"], dict(p["evidencia"]))


for esc in sys.argv[1:] or ["cerro-navia", "santiago-centro"]:
    construir(esc)
