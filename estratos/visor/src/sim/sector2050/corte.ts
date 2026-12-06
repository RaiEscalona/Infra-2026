// El sector 2050 · etapa ① en el navegador: dado un corte libre (polígono), carga las celdas de 500 m que toca más el anillo de
// contexto de 150 m, expande los objetos con ID estable, genera los hijos (sitios, luminarias, cables, receptores) desde el padre
// COMPLETO y arma el CorteListo con pedazos por comuna (diseño de Grass §2, §3, §5, §8).
// Datos: data/sim/sector2050/web/{snapshot.json, comunas.json, celdas/c<fila>_<col>.json.gz} (scripts/sim/sector2050/generar.py).
// Pertenencia al corte y a la comuna: solo punto (ancla) en polígono. Sin dependencias nuevas.
import type { Polygon, MultiPolygon, Geometry } from 'geojson';
import { lonlatAUtm } from './utm';
import type { Attr, Calidad, Conf, CorteListo, Dominio, EntradasComuna, Objeto, Pedazo, Receptor, TipoObjeto } from './tipos';

type LL = [number, number];
const Q = 1e6;
const GEN_REGLAS = 'sector2050-gen-navegador/0.1';

// ============================== carga ==============================
export interface Snapshot { snapshot_id: string; generador: string; parametros: any; grilla: { paso_m: number; gx0: number; gy0: number; filas: number; columnas: number }; celdas: Record<string, Record<string, number>>; fuentes: Record<string, any>; conf_altura: Record<string, Conf>; pendientes: string[] }
interface ComunasJson { snapshot_id: string; comunas: Record<string, any>; prc_zonas: Record<string, Record<string, any>> }
let base = '/data/';
let snapP: Promise<Snapshot | null> | null = null;
let comP: Promise<ComunasJson> | null = null;
const celdaCache = new Map<string, Promise<any | null>>();

export function ponerBase(b: string) { if (b !== base) { base = b; snapP = null; comP = null; celdaCache.clear(); } }
/** Snapshot de la escena base, o null si el generador no ha corrido (escena_viva usa entonces su camino anterior). */
export function cargarSnapshot(): Promise<Snapshot | null> {
  if (!snapP) snapP = fetch(base + 'sim/sector2050/web/snapshot.json').then(r => (r.ok ? r.json() : null)).catch(() => null);
  return snapP;
}
function cargarComunas(): Promise<ComunasJson> {
  if (!comP) comP = fetch(base + 'sim/sector2050/web/comunas.json').then(r => { if (!r.ok) throw new Error('comunas.json: HTTP ' + r.status); return r.json(); });
  return comP;
}
async function gunzipJson(buf: ArrayBuffer): Promise<any> {
  const u = new Uint8Array(buf);
  if (u[0] === 0x1f && u[1] === 0x8b) {
    const ds = new (globalThis as any).DecompressionStream('gzip');
    const txt = await new Response(new Blob([buf]).stream().pipeThrough(ds)).text();
    return JSON.parse(txt);
  }
  return JSON.parse(new TextDecoder().decode(u));   // el servidor ya lo descomprimió (Content-Encoding)
}
function cargarCelda(id: string) {
  if (!celdaCache.has(id)) {
    celdaCache.set(id, fetch(`${base}sim/sector2050/web/celdas/${id}.json.gz`).then(r => (r.ok ? r.arrayBuffer() : null)).then(b => (b ? gunzipJson(b) : null)).catch(() => null));
    if (celdaCache.size > 160) celdaCache.delete(celdaCache.keys().next().value!);
  }
  return celdaCache.get(id)!;
}

// ============================== geometría ==============================
const anillosDe = (g: Polygon | MultiPolygon): LL[][] => (g.type === 'Polygon' ? [g.coordinates[0] as LL[]] : g.coordinates.map(p => p[0] as LL[]));
function dentro(p: LL, r: LL[]) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const dentroDe = (p: LL, rs: LL[][]) => rs.some(r => dentro(p, r));
function desplano(f: number[]): LL[] { const out: LL[] = []; let x = 0, y = 0; for (let i = 0; i < f.length; i += 2) { x += f[i]; y += f[i + 1]; out.push([x / Q, y / Q]); } return out; }
// metros locales equirectangulares (como generar.py) relativos a un origen
const KY = 110574;
function proyector(o: LL) {
  const kx = 111320 * Math.cos((o[1] * Math.PI) / 180);
  return { a: (p: LL): LL => [(p[0] - o[0]) * kx, (p[1] - o[1]) * KY], de: (q: LL): LL => [q[0] / kx + o[0], q[1] / KY + o[1]] };
}
function distSeg(p: LL, a: LL, b: LL) {
  const dx = b[0] - a[0], dy = b[1] - a[1]; const L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
const largo = (l: LL[]) => { let s = 0; for (let i = 0; i < l.length - 1; i++) s += Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]); return s; };
/** Puntos cada `paso` metros desde el inicio de la línea (k = 0, 1, …), con la dirección local. Línea en metros locales. */
function cadaPaso(l: LL[], paso: number, desde = paso / 2): { k: number; p: LL; t: LL }[] {
  const out: { k: number; p: LL; t: LL }[] = []; let acc = 0, k = 0, sig = desde;
  for (let i = 0; i < l.length - 1; i++) {
    const a = l[i], b = l[i + 1]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L <= 0) continue;
    const t: LL = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    while (sig <= acc + L + 1e-9) { const f = (sig - acc) / L; out.push({ k: k++, p: [a[0] + t[0] * f * L, a[1] + t[1] * f * L], t }); sig += paso; }
    acc += L;
  }
  return out;
}
/** Desplaza una línea (metros locales) a la izquierda (d > 0) o derecha (d < 0) del sentido de digitalización. */
function desplazar(l: LL[], d: number): LL[] {
  const n = l.length; const out: LL[] = [];
  for (let i = 0; i < n; i++) {
    const a = l[Math.max(0, i - 1)], b = l[Math.min(n - 1, i + 1)];
    const tx = b[0] - a[0], ty = b[1] - a[1]; const L = Math.hypot(tx, ty) || 1;
    out.push([l[i][0] - (ty / L) * d, l[i][1] + (tx / L) * d]);
  }
  return out;
}

// ============================== celdas del corte ==============================
function celdasDe(snap: Snapshot, rs: LL[][], margen_m: number): string[] {
  const g = snap.grilla; let e0 = Infinity, n0 = Infinity, e1 = -Infinity, n1 = -Infinity;
  for (const r of rs) for (const p of r) { const [e, n] = lonlatAUtm(p); e0 = Math.min(e0, e); n0 = Math.min(n0, n); e1 = Math.max(e1, e); n1 = Math.max(n1, n); }
  const c0 = Math.floor((e0 - margen_m) / g.paso_m) - g.gx0, c1 = Math.floor((e1 + margen_m) / g.paso_m) - g.gx0;
  const f0 = Math.floor((n0 - margen_m) / g.paso_m) - g.gy0, f1 = Math.floor((n1 + margen_m) / g.paso_m) - g.gy0;
  const out: string[] = [];
  for (let f = f0; f <= f1; f++) for (let c = c0; c <= c1; c++) { const id = `c${f}_${c}`; if (snap.celdas[id]) out.push(id); }
  return out;
}

/** Filas de un tipo de una celda. Formato 'columnas' (generar.py): columnas → filas, primer vértice relativo al ancla, fachadas con índice en segs. */
const RING_COL: Record<string, number> = { edificio: 3, tramo: 3, estacionamiento: 3, manzana: 3 };
function filasDe(d: any, t: string): any[][] {
  const v = d[t]; if (!v || !v.length) return [];
  if (d.formato !== 'columnas') return v;
  if (d.__filas?.[t]) return d.__filas[t];
  const n = v[0].length; const rows: any[][] = new Array(n); const rc = RING_COL[t];
  for (let i = 0; i < n; i++) {
    const r = v.map((c: any[]) => c[i]);
    if (rc !== undefined && r[rc]?.length >= 2) { const a = r[rc].slice(); a[0] += r[1]; a[1] += r[2]; r[rc] = a; }
    if (t === 'edificio') r[19] = (r[19] as any[]).map((f: any[]) => [f[0], d.segs[f[1]], f[2]]);
    rows[i] = r;
  }
  (d.__filas ??= {})[t] = rows;   // memo por celda (la celda queda en caché)
  return rows;
}

// ============================== expansión de filas a objetos ==============================
const A = <T>(v: T | null | undefined, src: string, conf: Conf): Attr<T> => ({ v: v ?? null, src, conf });
const SRC_H: Record<string, string> = { google25d: 'google25d' };
interface Ctx { snap: Snapshot; P: any; prc: Record<string, Record<string, any>> }

function expandirEdificio(r: any[], C: Ctx): Objeto[] {
  const [id, ax, ay, anillo, h, hsrc, clase, pisos, cut, manzent, pob, pob60, dominio, prcZona, altOcuc, zch, mh, area, orient, fachadas] = r;
  const ring = desplano(anillo); const ancla: LL = [ax / Q, ay / Q];
  const confH = (C.snap.conf_altura[hsrc] ?? 'C') as Conf;
  const bid = `bld:${id}`;
  const prcCut = prcZona ? String(prcZona).split('|')[0] : null;
  const zonaInfo = prcZona && prcCut ? C.prc[prcCut]?.[prcZona] : null;
  const altura = A<number>(h, SRC_H[hsrc] ?? `overture_buildings:${hsrc}`, confH);
  const ed: Objeto = {
    id: bid, tipo: 'edificio', ancla, geom: { type: 'Polygon', coordinates: [ring] }, cut, generado: false,
    attrs: {
      altura, pisos: pisos != null ? A(pisos, 'overture_buildings', 'B') : A(Math.max(1, Math.round(h / 2.6)), 'regla:altura/2,6', 'C'),
      clase: clase != null ? A(clase, 'overture_buildings', 'B') : A<string>(null, 'overture_buildings', 'S'),
      dominio: A<Dominio>(dominio, 'regla:dominio_por_clase(§3.5); SII pendiente', dominio === 'desconocido' ? 'S' : 'C'),
      material: A<string>(null, 'SII detalle catastral (pendiente §0.2)', 'S'),
      zona_prc: A(zonaInfo ? `${zonaInfo.zona} · ${zonaInfo.uso_simpl ?? ''}` : null, 'prc', zonaInfo ? 'A' : 'S'),
      usos_permitidos: A(zonaInfo?.usos_permitidos ?? null, 'prc', zonaInfo?.usos_permitidos ? 'A' : 'S'),
      altura_ocuc_m: A<number>(altOcuc, 'altura_ocuc', altOcuc != null ? 'A' : 'S'),
      zch: A(!!zch, 'zch', 'A'), mh: A(!!mh, 'monumentos', 'A'),
      area_m2: A(area, 'geometria', 'A'),
      manzent: A(manzent, 'overture_buildings (manzana INE por Estratos)', 'C'),
      pob: A(pob, 'regla:pob_por_volumen(§5.3)', 'C'), pob_60: A(pob60, 'regla:pob_por_volumen(§5.3)', 'C'),
    },
  };
  const techo: Objeto = {
    id: `roof:${id}:r1`, tipo: 'techo', ancla, geom: ed.geom, cut, generado: false, padre: bid,
    attrs: {
      area_m2: A(area, 'geometria', 'A'), forma: A('plana', 'parametros', 'S'), orientacion_deg: A(orient, 'geometria:eje_mayor', 'C'),
      albedo: A(C.P.techo_albedo, 'parametros', 'S'), libre_frac: A(C.P.techo_libre_frac, 'parametros', 'S'), material: A<string>(null, 'SII (pendiente)', 'S'),
      dominio: ed.attrs.dominio, zch: ed.attrs.zch, mh: ed.attrs.mh, altura_ocuc_m: ed.attrs.altura_ocuc_m, altura: altura,
    },
  };
  const out = [ed, techo];
  const pr = proyector(ancla);
  const L = (k: number) => { const a = pr.a(ring[k]), b = pr.a(ring[k + 1]); return Math.hypot(b[0] - a[0], b[1] - a[1]); };
  const expuesto = (fachadas as any[]).reduce((s, f) => s + (ring[f[0] + 1] ? L(f[0]) : 0), 0) || 1;
  for (const [k, sid, n] of fachadas as [number, string, number][]) {
    const a = ring[k], b = ring[k + 1]; if (!a || !b) continue;
    const la = L(k); const pa = pr.a(a), pb = pr.a(b);
    const az = ((Math.atan2(pb[1] - pa[1], pb[0] - pa[0]) * 180) / Math.PI + 360) % 360;   // rumbo de la arista; normal exterior a la derecha
    out.push({
      id: `fac:${id}:${sid}${n ? ':' + n : ''}`, tipo: 'fachada', ancla: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], geom: { type: 'LineString', coordinates: [a, b] },
      cut, generado: false, padre: bid,
      attrs: {
        largo_m: A(Math.round(la * 10) / 10, 'geometria', 'A'), altura: altura, rumbo_deg: A(Math.round(az), 'geometria', 'A'),
        tramo: A(`seg:${sid}`, 'geometria:tramo_enfrentado<30m', 'C'),
        residentes: A(Math.round(((pob ?? 0) * la) / expuesto * 100) / 100, 'regla:pob×largo/perímetro_expuesto(§5.3)', 'C'),
        ruido_ld: A<number>(null, 'Mapa de ruido MMA (pendiente)', 'S'), dominio: ed.attrs.dominio, zch: ed.attrs.zch,
      },
    });
  }
  return out;
}

function expandirTramo(r: any[], C: Ctx): { objs: Objeto[]; lineaLoc: LL[]; pr: ReturnType<typeof proyector> } {
  const [id, ax, ay, linea, clase, nombre, superficie, cut, comunas, largoM, vereda, lumOsm] = r;
  const l = desplano(linea); const ancla: LL = [ax / Q, ay / Q];
  const sid = `seg:${id}`;
  const tramo: Objeto = {
    id: sid, tipo: 'tramo', ancla, geom: { type: 'LineString', coordinates: l }, cut, ...(comunas ? { comunas } : {}), generado: false,
    attrs: {
      clase: A(clase, 'overture_transportation', 'A'), nombre: A(nombre, 'overture_transportation', nombre ? 'B' : 'S'),
      superficie: superficie ? A(superficie, 'overture_transportation', 'B') : A<string>(null, 'overture_transportation', 'S'),
      carriles: A(C.P.carriles[clase] ?? null, 'parametros', 'S'), velocidad_kmh: A(C.P.velocidad_kmh[clase] ?? null, 'parametros', 'S'),
      largo_m: A(largoM, 'geometria', 'A'), buses_h: A<number>(null, 'GTFS DTPM (pendiente)', 'S'), dominio: A<Dominio>('bnup', 'regla:calle=BNUP', 'A'),
      luminaria_osm_20m: A(!!lumOsm, 'osm_luminarias', 'B'),
    },
  };
  const pr = proyector(l[0]); const lineaLoc = l.map(pr.a);
  const objs: Objeto[] = [tramo];
  if (vereda) {
    const [wL, cutL, wR, cutR] = vereda as [number, string, number, string];
    const cal = C.P.calzada_ancho_m[clase] ?? 7;
    for (const [lado, w, c, s] of [['L', wL, cutL, 1], ['R', wR, cutR, -1]] as [string, number, string, number][]) {
      const off = desplazar(lineaLoc, s * (cal / 2 + w / 2));
      // ancla: punto medio del eje desplazado en la normal del punto medio (igual que generar.py)
      const med = cadaPaso(lineaLoc, Math.max(1e-6, largo(lineaLoc)), largo(lineaLoc) / 2)[0];
      const am: LL = med ? [med.p[0] - med.t[1] * s * (cal / 2 + w / 2), med.p[1] + med.t[0] * s * (cal / 2 + w / 2)] : off[0];
      objs.push({
        id: `side:${id}:${lado}`, tipo: 'vereda', ancla: pr.de(am), geom: { type: 'LineString', coordinates: off.map(pr.de) }, cut: c ?? cut, generado: false, padre: sid,
        attrs: {
          ancho_m: A(w, 'parametros:vereda_ancho_m', 'S'), existe_osm: A<boolean>(null, 'OSM footway=sidewalk (no cargado)', 'S'),
          largo_m: A(Math.round(largo(off) * 10) / 10, 'geometria', 'C'), dominio: A<Dominio>('bnup', 'regla:vereda=BNUP', 'A'),
          clase_calle: A(clase, 'overture_transportation', 'A'),
        },
      });
    }
  }
  return { objs, lineaLoc, pr };
}

/** Hijos generados de una vereda completa (sitios, luminarias, cables) y sus receptores cada 2 m, siempre contados desde el inicio. */
function generarHijos(v: Objeto, tramo: Objeto, C: Ctx): { objs: Objeto[]; rec: Receptor[] } {
  const l = (v.geom as any).coordinates as LL[]; const pr = proyector(l[0]); const lo = l.map(pr.a);
  const P = C.P; const lado = v.id.endsWith(':L') ? 'L' : 'R'; const segId = tramo.id.slice(4);
  const gen = (regla: string) => ({ regla, version: GEN_REGLAS });
  const objs: Objeto[] = [];
  const w = (v.attrs.ancho_m.v as number) ?? 0;
  if (w >= P.sitio_ancho_min_vereda_m) for (const { k, p } of cadaPaso(lo, P.sitio_paso_m)) {
    objs.push({ id: `sitio:${v.id}:${k}`, tipo: 'sitio', ancla: pr.de(p), geom: { type: 'Point', coordinates: pr.de(p) }, cut: v.cut, generado: true, gen: gen(`cada ${P.sitio_paso_m} m de vereda`), padre: v.id,
      attrs: { ancho_libre_m: A(Math.max(0, w - 1.2), 'parametros', 'S'), conflicto_red_aerea: A(true, 'regla:cable generado en el mismo lado', 'C'), dominio: A<Dominio>('bnup', 'regla:vereda=BNUP', 'A') } });
  }
  const postes = cadaPaso(lo, P.cable_paso_m, 0);
  if (!tramo.attrs.luminaria_osm_20m?.v) for (const { k, p } of cadaPaso(lo, P.luminaria_paso_m)) {
    objs.push({ id: `lamp:gen:${segId}:${lado}:${k}`, tipo: 'luminaria', ancla: pr.de(p), geom: { type: 'Point', coordinates: pr.de(p) }, cut: v.cut, generado: true, gen: gen(`cada ${P.luminaria_paso_m} m por lado`), padre: v.id,
      attrs: { tecnologia: A<string>(null, 'parametros', 'S'), temperatura_k: A<number>(null, 'parametros', 'S'), fhs_pct: A<number>(null, 'parametros', 'S'), dominio: A<Dominio>('bnup', 'regla', 'A') } });
  }
  for (let i = 0; i + 1 < postes.length; i++) {
    const a = pr.de(postes[i].p), b = pr.de(postes[i + 1].p);
    objs.push({ id: `cab:gen:${v.id}:${postes[i].k}`, tipo: 'cable', ancla: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], geom: { type: 'LineString', coordinates: [a, b] }, cut: v.cut, generado: true, gen: gen(`entre postes cada ${P.cable_paso_m} m`), padre: v.id,
      attrs: { en_desuso: A<boolean>(null, 'parametros', 'S'), soterrado: A<boolean>(null, 'sin catastro', 'S'), dominio: A<Dominio>('bnup', 'regla', 'A') } });
  }
  const pesoClase: Record<string, number> = { primary: 3, trunk: 3, secondary: 2, tertiary: 1.5, residential: 1, living_street: 1, service: 0.5, unclassified: 1, unknown: 1 };
  const rec: Receptor[] = cadaPaso(lo, P.receptor_paso_m).map(({ k, p }) => ({ id: `rec:${v.id}:${k}`, tipo: 'vereda' as const, pos: pr.de(p), cut: v.cut, ref: v.id,
    peso: A(pesoClase[String(tramo.attrs.clase.v)] ?? 1, 'regla:peatones_por_clase_de_via', 'C') }));
  return { objs, rec };
}

function expandirSimple(tipo: TipoObjeto, r: any[], P?: any): Objeto {
  if (tipo === 'arbol') { const [id, x, y, esp, cut] = r; const p: LL = [x / Q, y / Q];
    return { id, tipo, ancla: p, geom: { type: 'Point', coordinates: p }, cut, generado: false, attrs: { especie: A(esp, 'osm_arbolado', esp ? 'B' : 'S'), altura_m: A(P?.altura_arbol_osm_m ?? 7.5, 'parametros:altura_arbol_osm_m (catastro Las Condes 7,51 m, doc 17 A §3)', 'B'), copa_m: A(P?.copa_arbol_osm_m ?? 6, 'parametros:copa_arbol_osm_m', 'S'), dominio: A<Dominio>('desconocido', 'OSM sin dominio', 'S') } }; }
  if (tipo === 'luminaria') { const [id, x, y, tec, col, ti, cut] = r; const p: LL = [x / Q, y / Q];
    return { id, tipo, ancla: p, geom: { type: 'Point', coordinates: p }, cut, generado: false, attrs: { tecnologia: A(tec, 'osm_luminarias', tec ? 'B' : 'S'), color_luz: A(col, 'osm_luminarias', col ? 'B' : 'S'), tipo: A(ti, 'osm_luminarias', ti ? 'B' : 'S'), dominio: A<Dominio>('bnup', 'regla', 'C') } }; }
  if (tipo === 'estacionamiento') { const [id, ax, ay, anillo, area, cut, dom, acc, op] = r;
    return { id, tipo, ancla: [ax / Q, ay / Q], geom: { type: 'Polygon', coordinates: [desplano(anillo)] }, cut, generado: false,
      attrs: { area_m2: A(area, 'geometria', 'A'), dominio: A<Dominio>(dom, 'regla:access/operator OSM', dom === 'desconocido' ? 'S' : 'C'), access: A(acc, 'osm_parking', acc ? 'B' : 'S'), operator: A(op, 'osm_parking', op ? 'B' : 'S') } }; }
  // manzana
  const [id, ax, ay, anillo, cut, nper, n60, nvp, nhac, nmov, ndis] = r;
  return { id, tipo: 'manzana', ancla: [ax / Q, ay / Q], geom: { type: 'Polygon', coordinates: [desplano(anillo)] }, cut, generado: false,
    attrs: { n_per: A(nper, 'ine_censo2024_manzanas', 'A'), n_60: A(n60, 'ine_censo2024_manzanas', 'A'), n_vp: A(nvp, 'ine_censo2024_manzanas', 'A'), n_viv_hacinadas: A(nhac, 'ine_censo2024_manzanas', 'A'),
      n_dificultad_mover: A(nmov, 'ine_censo2024_manzanas', 'A'), n_discapacidad: A(ndis, 'ine_censo2024_manzanas', 'A'), cut: A(cut, 'ine_censo2024_manzanas', 'A') } };
}

// ============================== corte ==============================
export interface OpcionesCorte { base?: string; anillo_m?: number; anios_ventana?: number; receptores?: boolean }
let ultimoCorte: { geom: Polygon | MultiPolygon; listo: CorteListo } | null = null;
/** El último corte armado (respaldo del bug del pilar §7.2: las llamadas por comuna filtran por ancla en este corte). */
export const corteActual = () => ultimoCorte;

export async function cortar(geom: Polygon | MultiPolygon, opts: OpcionesCorte = {}): Promise<CorteListo | null> {
  const t0 = performance.now(); const T: Record<string, number> = {}; const marca = (k: string) => (T[k] = Math.round(performance.now() - t0));
  if (opts.base) ponerBase(opts.base);
  const snap = await cargarSnapshot(); if (!snap) return null;
  const com = await cargarComunas();
  const P = snap.parametros; const C: Ctx = { snap, P, prc: com.prc_zonas };
  const anilloM = opts.anillo_m ?? P.anillo_contexto_m;
  const rs = anillosDe(geom);
  const ids = celdasDe(snap, rs, anilloM);
  const docs = (await Promise.all(ids.map(cargarCelda))).filter(Boolean);
  marca('celdas');
  // dedup por id (los objetos largos se guardan en todas las celdas que tocan)
  const filas = new Map<string, { tipo: string; r: any[] }>();
  for (const d of docs) for (const t of ['edificio', 'tramo', 'arbol', 'luminaria', 'estacionamiento', 'manzana']) for (const r of filasDe(d, t)) { const k = `${t}|${r[0]}`; if (!filas.has(k)) filas.set(k, { tipo: t, r }); }
  // clasificación por ancla: dentro / anillo / fuera
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of rs) for (const [x, y] of r) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const o: LL = [(x0 + x1) / 2, (y0 + y1) / 2]; const pr = proyector(o); const rsLoc = rs.map(r => r.map(pr.a));
  const dLon = anilloM / (111320 * Math.cos((o[1] * Math.PI) / 180)), dLat = anilloM / KY;
  const clase = (p: LL): 0 | 1 | 2 => {
    if (p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1 && dentroDe(p, rs)) return 0;
    if (p[0] < x0 - dLon || p[0] > x1 + dLon || p[1] < y0 - dLat || p[1] > y1 + dLat) return 2;
    const q = pr.a(p); for (const r of rsLoc) for (let i = 0; i < r.length - 1; i++) if (distSeg(q, r[i], r[i + 1]) <= anilloM) return 1;
    return 2;
  };
  const objetos: Objeto[] = [], contexto: Objeto[] = [], receptores: Receptor[] = [];
  const meter = (ob: Objeto) => { const c = clase(ob.ancla); if (c === 0) objetos.push(ob); else if (c === 1) contexto.push(ob); };
  for (const { tipo, r } of filas.values()) {
    const ax = r[1] / Q, ay = r[2] / Q;
    if (tipo === 'edificio') { const c = clase([ax, ay]); if (c === 2) continue; for (const ob of expandirEdificio(r, C)) meter(ob); continue; }
    if (tipo === 'tramo') {
      const l = desplano(r[3]); let lx0 = Infinity, ly0 = Infinity, lx1 = -Infinity, ly1 = -Infinity;
      for (const [x, y] of l) { lx0 = Math.min(lx0, x); ly0 = Math.min(ly0, y); lx1 = Math.max(lx1, x); ly1 = Math.max(ly1, y); }
      const m = 3 * dLat;   // margen: veredas desplazadas y anillo
      if (lx1 < x0 - dLon - m || lx0 > x1 + dLon + m || ly1 < y0 - m - dLat || ly0 > y1 + dLat + m) continue;
      const { objs } = expandirTramo(r, C);
      for (const ob of objs) {
        meter(ob);
        if (ob.tipo === 'vereda') {
          // los hijos se generan desde la vereda COMPLETA (índices estables) y se quedan los que tienen ancla en el corte o el anillo
          const { objs: hijos, rec } = generarHijos(ob, objs[0], C);
          for (const h of hijos) meter(h);
          if (opts.receptores !== false) for (const re of rec) if (re.pos && clase(re.pos) === 0) receptores.push(re);
        }
      }
      continue;
    }
    meter(expandirSimple(tipo as TipoObjeto, r, C.P));
  }
  objetos.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)); contexto.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  marca('objetos');

  // ---------- pedazos por comuna ----------
  const comunas = com.comunas;
  const anios = opts.anios_ventana ?? P.anios_ventana;
  const porCut = new Map<string, Objeto[]>(); const compartidos: string[] = [];
  for (const ob of objetos) { if (ob.cut === 'compartido') { compartidos.push(ob.id); continue; } const k = ob.cut ?? 'sin_comuna'; if (!porCut.has(k)) porCut.set(k, []); porCut.get(k)!.push(ob); }
  // área del pedazo (solo para mostrar): grilla de puntos dentro del corte, clasificados por comuna
  const areaKm2 = rsLoc.reduce((s, r) => { let a = 0; for (let i = 0; i < r.length - 1; i++) a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return s + Math.abs(a) / 2; }, 0) / 1e6;
  const paso = Math.max(10, Math.sqrt((areaKm2 * 1e6) / 40000));
  const comRs: [string, LL[][]][] = Object.values(comunas).map((c: any) => [c.cut, c.geom.type === 'Polygon' ? [c.geom.coordinates[0]] : c.geom.coordinates.map((p: any) => p[0])]);
  const grid = new Map<string, { n: number; sx: number; sy: number; pts: LL[] }>();
  const [gx0, gy0] = pr.a([x0, y0]), [gx1, gy1] = pr.a([x1, y1]);
  for (let gx = gx0 + paso / 2; gx < gx1; gx += paso) for (let gy = gy0 + paso / 2; gy < gy1; gy += paso) {
    const p = pr.de([gx, gy]); if (!dentroDe(p, rs)) continue;
    const c = comRs.find(([, r]) => dentroDe(p, r))?.[0] ?? 'sin_comuna';
    let g = grid.get(c); if (!g) grid.set(c, (g = { n: 0, sx: 0, sy: 0, pts: [] })); g.n++; g.sx += p[0]; g.sy += p[1]; g.pts.push(p);
  }
  for (const c of grid.keys()) if (!porCut.has(c) && c !== 'sin_comuna') porCut.set(c, []);
  const pedazos: Pedazo[] = [];
  for (const cut of [...porCut.keys()].sort()) {
    const obs = porCut.get(cut)!; const cm = comunas[cut];
    const pob = obs.reduce((s, ob) => s + (ob.tipo === 'edificio' ? Number(ob.attrs.pob.v ?? 0) : 0), 0);
    const pob60 = obs.reduce((s, ob) => s + (ob.tipo === 'edificio' ? Number(ob.attrs.pob_60.v ?? 0) : 0), 0);
    const frac = cm?.pob ? pob / cm.pob : 0;
    const B = cm?.inversion_anual_ref_mclp != null ? cm.inversion_anual_ref_mclp * frac * anios : 0;
    const M = cm?.mantencion_anual_ref_mclp != null ? cm.mantencion_anual_ref_mclp * frac : 0;
    const calidad: Calidad = {};
    for (const ob of obs) { const q = (calidad[ob.tipo] ??= { A: 0, B: 0, C: 0, S: 0 }); for (const a of Object.values(ob.attrs)) q[a.conf]++; }
    const g = grid.get(cut);
    let ancla: LL = obs[0]?.ancla ?? [o[0], o[1]];
    if (g && g.n) { const m: LL = [g.sx / g.n, g.sy / g.n]; ancla = g.pts.reduce((b, p) => (Math.hypot(p[0] - m[0], p[1] - m[1]) < Math.hypot(b[0] - m[0], b[1] - m[1]) ? p : b), g.pts[0]); }
    const entradas: EntradasComuna = {
      cut, nombre: cm?.nombre ?? cut,
      zona_luminica: A(cm?.zona_luminica ?? null, 'luminica_ds1', cm?.zona_luminica ? 'A' : 'S'),
      ruido_mapa_mma: A<boolean>(cm?.ruido_mapa_mma ?? null, 'Mapa de ruido MMA 2023 (pendiente)', 'S'),
      aporte_min_espacio_publico_pct: A<number>(cm?.aporte_min_ep_pct ?? null, 'Res. Ex. 1323/2025 SEREMI MINVU RM, Anexo N° 1 (52 comunas)', cm?.aporte_min_ep_pct != null ? 'A' : 'S'),
      pob_comuna: A(cm?.pob ?? null, 'ine_censo2024_manzanas', 'A'),
      // Procedencia desde comunas.json (generar.py, doc 17 C §1): SINIM IADM22×IADM15 e ITER008 por comuna (A) o respaldo con mediana (B).
      inversion_anual_ref_mclp: A(cm?.inversion_anual_ref_mclp ?? null, cm?.inversion_src ?? `sinim2024 disponibilidad × pob × f_inv=${P.f_inv}`, (cm?.inversion_conf as Conf) ?? 'S'),
      mantencion_anual_ref_mclp: A(cm?.mantencion_anual_ref_mclp ?? null, cm?.mantencion_src ?? `sinim2024 m² áreas verdes × ${P.mant_clp_m2_anio} CLP/m²`, (cm?.mantencion_conf as Conf) ?? 'S'),
      anios_ventana: anios,
    };
    pedazos.push({ cut, nombre: entradas.nombre, objetos_ids: obs.map(x => x.id), pob: Math.round(pob * 100) / 100, pob_60: Math.round(pob60 * 100) / 100,
      B_ref: Math.round(B * 10) / 10, Mant_ref: Math.round(M * 10) / 10,
      B_ref_attr: A(Math.round(B * 10) / 10, `referencia: inversión comunal anual × pob_pedazo/pob_comuna × ${anios} años (§5.4)`, 'S'),
      Mant_ref_attr: A(Math.round(M * 10) / 10, 'mantención anual × pob_pedazo/pob_comuna (§5.4)', 'S'),
      entradas, calidad, area_m2: Math.round((g?.n ?? 0) * paso * paso), ancla });
  }
  // cielo: un receptor por corte
  receptores.push({ id: `sky:${hashCorte(rs)}`, tipo: 'cielo', cut: pedazos[0]?.cut ?? 'sin_comuna', peso: A(1, 'regla', 'S') });
  for (const ob of objetos) if (ob.tipo === 'fachada') receptores.push({ id: ob.id, tipo: 'fachada', pos: ob.ancla, cut: ob.cut, ref: ob.id, peso: ob.attrs.residentes as Attr<number> });
  for (const ob of objetos) if (ob.tipo === 'manzana') receptores.push({ id: `${ob.id}@${hashCorte(rs)}`, tipo: 'manzana', pos: ob.ancla, cut: ob.cut, ref: ob.id, peso: ob.attrs.n_per as Attr<number> });
  marca('pedazos');

  const avisos: string[] = [...snap.pendientes];
  const nCand = objetos.filter(o => ['techo', 'fachada', 'tramo', 'sitio', 'luminaria', 'cable', 'estacionamiento'].includes(o.tipo)).length;
  const sobre = nCand > P.tope_candidatos || areaKm2 > P.tope_area_km2;
  if (sobre) avisos.push(`corte sobre el tope para optimizar (${nCand} objetos candidatos, ${areaKm2.toFixed(2)} km²; tope ${P.tope_candidatos} o ${P.tope_area_km2} km²): solo diagnóstico, achicar para optimizar`);
  for (const t of ['edificio', 'tramo', 'vereda', 'manzana'] as TipoObjeto[]) if (!objetos.some(x => x.tipo === t)) avisos.push(`sin objetos de tipo ${t} en el corte`);
  for (const t of ['arbol', 'estacionamiento'] as TipoObjeto[]) if (!objetos.some(x => x.tipo === t)) avisos.push(`sin ${t === 'arbol' ? 'árboles OSM' : 'estacionamientos OSM'} en el corte (OSM incompleto)`);
  const corte: Polygon = geom.type === 'Polygon' ? geom : { type: 'Polygon', coordinates: [geom.coordinates[0][0]] };
  const listo: CorteListo = { snapshot_id: snap.snapshot_id, corte, objetos, contexto, receptores, pedazos, compartidos, avisos, ms: Math.round(performance.now() - t0), tiempos: T, sobre_tope: sobre };
  ultimoCorte = { geom, listo };
  return listo;
}
function hashCorte(rs: LL[][]) { let h = 2166136261; const s = JSON.stringify(rs.map(r => r.map(p => [Math.round(p[0] * Q), Math.round(p[1] * Q)]))); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }

// ============================== respaldo del bug del pilar (§7.2) ==============================
/**
 * Objetos del pedazo corte ∩ comuna, sin intersecar polígonos: los del último corte cuya ancla cae en el corte y cuyo `cut` es la comuna.
 * Úsalo en las llamadas por comuna del núcleo (que hoy pasan la comuna ENTERA) en vez de medir la comuna completa.
 */
export function pedazoDe(cut: string): Pedazo | null { return ultimoCorte?.listo.pedazos.find(p => p.cut === cut) ?? null; }
export function objetosDelPedazo(cut: string): Objeto[] { const L = ultimoCorte?.listo; if (!L) return []; return L.objetos.filter(o => o.cut === cut); }
/** ¿Esta zona es una comuna entera mientras hay un corte activo? Entonces hay que medir solo el pedazo (devuelve el pedazo). */
export function corregirZonaComunal(zona: { cut?: string } | null | undefined): Pedazo | null { return zona?.cut ? pedazoDe(zona.cut) : null; }

export type { Geometry };

/**
 * Pilares por pedazo (bug del pilar §7.2) sin cargar celdas: solo comunas.json. Para cada comuna que toca el corte devuelve el punto
 * dentro de corte ∩ comuna (punto de grilla más cercano al centro del pedazo) y su área aproximada. El núcleo puede usar `punto` para
 * dibujar el pilar y pasar `{ tipo: 'zona', zona: corte, cut, punto }` a los módulos: la zona sigue siendo el corte (no la comuna entera)
 * y `cut` dice qué pedazo medir (filtrando por ancla y `cut`, como hace este módulo).
 */
export async function pilaresPorPedazo(geom: Polygon | MultiPolygon, opts: { base?: string } = {}): Promise<{ cut: string; nombre: string; punto: LL; area_m2: number }[]> {
  if (opts.base) ponerBase(opts.base);
  const com = await cargarComunas().catch(() => null); if (!com) return [];
  const rs = anillosDe(geom);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of rs) for (const [x, y] of r) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const pr = proyector([(x0 + x1) / 2, (y0 + y1) / 2]);
  const [gx0, gy0] = pr.a([x0, y0]), [gx1, gy1] = pr.a([x1, y1]);
  const paso = Math.max(10, Math.sqrt(((gx1 - gx0) * (gy1 - gy0)) / 40000));
  const comRs: [string, string, LL[][]][] = Object.values(com.comunas).map((c: any) => [c.cut, c.nombre, c.geom.type === 'Polygon' ? [c.geom.coordinates[0]] : c.geom.coordinates.map((p: any) => p[0])]);
  const g = new Map<string, { nombre: string; pts: LL[]; sx: number; sy: number }>();
  for (let gx = gx0 + paso / 2; gx < gx1; gx += paso) for (let gy = gy0 + paso / 2; gy < gy1; gy += paso) {
    const p = pr.de([gx, gy]); if (!dentroDe(p, rs)) continue;
    const c = comRs.find(([, , r]) => dentroDe(p, r)); if (!c) continue;
    let q = g.get(c[0]); if (!q) g.set(c[0], (q = { nombre: c[1], pts: [], sx: 0, sy: 0 })); q.pts.push(p); q.sx += p[0]; q.sy += p[1];
  }
  return [...g.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([cut, q]) => {
    const m: LL = [q.sx / q.pts.length, q.sy / q.pts.length];
    const punto = q.pts.reduce((b, p) => (Math.hypot(p[0] - m[0], p[1] - m[1]) < Math.hypot(b[0] - m[0], b[1] - m[1]) ? p : b), q.pts[0]);
    return { cut, nombre: q.nombre, punto, area_m2: Math.round(q.pts.length * paso * paso) };
  });
}
