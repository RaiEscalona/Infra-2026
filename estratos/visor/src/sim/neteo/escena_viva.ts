// NETEO · escena en vivo (agente Z). Arma una escena `neteo-escena/0.1` para CUALQUIER selección del mapa (punto, polígono,
// radio, edificio o lista de manzanas) en el navegador, en < 3 s para ~6 manzanas, sin pasar por Python.
// Es el port a TypeScript de scripts/neteo/escenas/escena.py (misma lógica, distinta fuente de datos):
// - Manzanas + Censo 2024 + veredas 2011 + copa NDVI: data/neteo/escena_viva/censo_manzanas_rm.json (derivado del parquet INE por
//   scripts/neteo/pruebas/escena_viva_prep_censo.py; el GeoJSON del visor no trae manzent ni dificultad para moverse).
// - Edificios con altura: data/base/web/buildings.pmtiles (Overture, z16). Calles: data/base/web/roads.pmtiles (Overture, z15).
// - Normativa PRC/PRMS y patrimonio (ZCH, monumentos): data/urbano/web/normativa_rm.pmtiles.
// - LST y NDVI: teselas raster RGBA de data/ambiente/web/sat_*.pmtiles, invirtiendo la paleta (inferno / RdYlGn, sat_imagenes.json).
// - Servicios: DEIS (CESFAM, CECOSF, SAPU, SAR), MINEDUC y paraderos GTFS (data/social/web, data/movilidad/web).
// Los datos se leen por rango directo de los PMTiles (no dependen del zoom ni de lo visible); `map` es opcional.
// Referencia X = m² de vereda × 1,0089 UF/m² (acera SERVIU Valparaíso 2025), con la misma tabla de anchos que el motor.
import { PMTiles } from 'pmtiles';
import { VectorTile } from '@mapbox/vector-tile';
import Pbf from 'pbf';
import type { Map as MLMap } from 'maplibre-gl';
import type { Seleccion } from '../contrato';
import type { CalleNeteo, Confianza, EdificioNeteo, EscenaNeteo, ModoNeteo, P, ParcelaNeteo, RestriccionesNeteo } from './motor/tipos';
import { MUTABLE_POR_MODO } from './motor/tipos';
import { ANCHO_VEREDA_SUPUESTO } from './motor/motor';
import { lonlatAUtm } from './ifc/ubicar';
import { paquetesEstimados, FACTOR_DESVIO, type DestinoEstimado } from './motor/acceso';
// Sector 2050 (agente S): escena base con objetos e ID estable precalculada para Gran Santiago. Si existe, los edificios salen de ahí
// (bld:<id Overture>, altura con fuente y confianza, dominio, población por edificio, fachadas por tramo enfrentado); si no, se usa
// el camino anterior (PMTiles). Ver visor/src/sim/sector2050/ y data/sim/sector2050/web/snapshot.json.
import { cortar } from '../sector2050/corte';
import { edificiosNeteo, resumenCorte } from '../sector2050/aneteo';
import type { CorteListo } from '../sector2050/tipos';

// ============================== contrato ==============================
export type LonLat = [number, number];
export type SeleccionViva =
  | { tipo: 'punto'; lonlat: LonLat }
  | { tipo: 'poligono'; anillo: LonLat[] }
  | { tipo: 'radio'; centro: LonLat; radio_m: number }
  | { tipo: 'edificio'; lonlat: LonLat }
  | { tipo: 'manzanas'; manzents: string[] };
export interface ItemCobertura { dato: string; estado: 'ok' | 'estimado' | 'falta'; detalle: string }
export interface EscenaViva {
  escena: EscenaNeteo;
  lineaBase: any;                               // neteo-linea-base/0.1 (misma forma que data/neteo/escenas/<id>/linea_base.json)
  restriccionesPorDefecto: RestriccionesNeteo;
  cobertura: ItemCobertura[];
  /** Paquetes de acceso ESTIMADOS (`paquetesEstimados` de motor/acceso.ts): pásalos en `extras.paquetesAcceso` del mensaje `cargar`. */
  paquetesAcceso: any;
  ms: number;
  tiempos: Record<string, number>;
  /** Corte del sector 2050 (objetos con ID, pedazos por comuna, receptores, calidad de datos), si existe la escena base. */
  corte?: CorteListo | null;
}
export interface OpcionesViva { base?: string; alSaber?: (paso: string) => void; maxManzanas?: number }

export const UF_ACERA = 1.0089;   // UF/m², acera de hormigón SERVIU Valparaíso 2025 (PLAN §1, AX1)
/** Tabla de anchos supuestos: la del motor (ANCHO_VEREDA_SUPUESTO) + las clases que escena.py agrega (peatonales sin vereda). */
export const VEREDA_SUP: Record<string, number> = { ...ANCHO_VEREDA_SUPUESTO, trunk: 3.0, pedestrian: 0, footway: 0 };
const VEREDA_DEF = 1.5;

// ============================== geometría ==============================
type Anillo = P[];
// relativo al primer vértice: en lon/lat (|x·y| ≈ 2.400 frente a áreas de 1e-8) el cálculo directo pierde precisión y mueve el centro decenas de metros
const areaFirmada = (r: Anillo) => { if (!r.length) return 0; const [ox, oy] = r[0]; let s = 0; for (let i = 0; i < r.length - 1; i++) s += (r[i][0] - ox) * (r[i + 1][1] - oy) - (r[i + 1][0] - ox) * (r[i][1] - oy); return s / 2; };
function dentro(p: P, r: Anillo) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function centroide(r: Anillo): P {
  const [ox, oy] = r[0]; let a = 0, cx = 0, cy = 0;
  for (let i = 0; i < r.length - 1; i++) {
    const x0 = r[i][0] - ox, y0 = r[i][1] - oy, x1 = r[i + 1][0] - ox, y1 = r[i + 1][1] - oy;
    const f = x0 * y1 - x1 * y0; a += f; cx += (x0 + x1) * f; cy += (y0 + y1) * f;
  }
  if (Math.abs(a) < 1e-20) { const n = r.length; return [r.reduce((s, q) => s + q[0], 0) / n, r.reduce((s, q) => s + q[1], 0) / n]; }
  return [ox + cx / (3 * a), oy + cy / (3 * a)];
}
function distSeg(p: P, a: P, b: P) {
  const dx = b[0] - a[0], dy = b[1] - a[1]; const L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
const distLinea = (p: P, l: P[]) => { let d = Infinity; for (let i = 0; i < l.length - 1; i++) d = Math.min(d, distSeg(p, l[i], l[i + 1])); return d; };
/** Distancia de un punto a un conjunto de polígonos (0 si cae dentro de alguno). */
const distZona = (p: P, rs: Anillo[]) => { let d = Infinity; for (const r of rs) { if (dentro(p, r)) return 0; d = Math.min(d, distLinea(p, r)); } return d; };
/** Douglas-Peucker (como shapely simplify en anillos simples). */
function simplificar(r: Anillo, tol: number): Anillo { const out = dp(r, tol); return out.length >= 4 ? out : r; }
function dp(r: P[], tol: number): P[] {
  if (r.length <= 2) return r;
  const keep = new Uint8Array(r.length); keep[0] = keep[r.length - 1] = 1;
  const pila: [number, number][] = [[0, r.length - 1]];
  while (pila.length) {
    const [i, j] = pila.pop()!; let dm = -1, k = -1;
    for (let m = i + 1; m < j; m++) { const d = distSeg(r[m], r[i], r[j]); if (d > dm) { dm = d; k = m; } }
    if (dm > tol && k > 0) { keep[k] = 1; pila.push([i, k], [k, j]); }
  }
  return r.filter((_, i) => keep[i]);
}
const redondo = (v: number, nd = 2) => Math.round(v * 10 ** nd) / 10 ** nd;
const largoLinea = (l: P[]) => { let s = 0; for (let i = 0; i < l.length - 1; i++) s += Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]); return s; };
const haversine = (a: LonLat, b: LonLat) => { const R = 6371008.8, r = Math.PI / 180; const dLa = (b[1] - a[1]) * r, dLo = (b[0] - a[0]) * r; const h = Math.sin(dLa / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
function circulo(c: LonLat, radio: number, n = 48): LonLat[] {
  const dLat = radio / 111320, dLon = radio / (111320 * Math.cos((c[1] * Math.PI) / 180));
  const r: LonLat[] = []; for (let i = 0; i <= n; i++) { const a = (2 * Math.PI * i) / n; r.push([c[0] + dLon * Math.cos(a), c[1] + dLat * Math.sin(a)]); } return r;
}

// ============================== carga y caché ==============================
const cacheJson = new Map<string, Promise<any>>();
const json = (url: string) => { if (!cacheJson.has(url)) cacheJson.set(url, fetch(url).then(r => { if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`); return r.json(); }).catch(e => { cacheJson.delete(url); throw e; })); return cacheJson.get(url)!; };
const cachePm = new Map<string, PMTiles>();
const pm = (url: string) => { if (!cachePm.has(url)) cachePm.set(url, new PMTiles(url)); return cachePm.get(url)!; };
const cacheTesela = new Map<string, Promise<ArrayBuffer | null>>();
function tesela(url: string, z: number, x: number, y: number) {
  const k = `${url}|${z}/${x}/${y}`;
  if (!cacheTesela.has(k)) {
    cacheTesela.set(k, pm(url).getZxy(z, x, y).then(r => r?.data ?? null).catch(() => null));
    if (cacheTesela.size > 400) cacheTesela.delete(cacheTesela.keys().next().value!);
  }
  return cacheTesela.get(k)!;
}

// --- Censo por manzana (índice por bbox) ---
interface Manzana { manzent: string; cut: string; comuna: string; v: Record<string, number>; v2011: string | null; p2011: number | null; copa: number | null; anillo: LonLat[]; bb: [number, number, number, number]; c: LonLat }
interface IndiceCenso { campos: string[]; manzanas: Manzana[]; celdas: Map<string, number[]>; fuente: string; completo: boolean }
const CELDA = 0.01;
let censoP: Promise<IndiceCenso> | null = null;
function cargarCenso(base: string): Promise<IndiceCenso> {
  if (censoP) return censoP;
  censoP = (async () => {
    let mz: Manzana[] = []; let campos: string[] = []; let fuente = ''; let completo = true;
    try {
      const j = await json(base + 'neteo/escena_viva/censo_manzanas_rm.json');
      campos = j.campos; fuente = j.fuente;
      for (const [manzent, cut, comuna, vals, v2011, p2011, copa, flat] of j.manzanas) {
        const anillo: LonLat[] = []; let x = 0, y = 0;
        for (let i = 0; i < flat.length; i += 2) { x += flat[i]; y += flat[i + 1]; anillo.push([x / 1e5, y / 1e5]); }
        const v: Record<string, number> = {}; campos.forEach((k, i) => (v[k] = vals[i]));
        mz.push(armarManzana(manzent, cut, comuna, v, v2011, p2011, copa, anillo));
      }
    } catch {
      // respaldo: el GeoJSON del visor (solo n_per y n_vp; sin manzent ni dificultad)
      completo = false; fuente = 'INE Censo 2024 (data/social/web/censo2024_manzanas_rm.geojson: solo n_per y n_vp)';
      const g = await json(base + 'social/web/censo2024_manzanas_rm.geojson'); campos = ['n_per', 'n_vp'];
      g.features.forEach((f: any, i: number) => {
        const geo = f.geometry; if (!geo) return;
        const polys = geo.type === 'Polygon' ? [geo.coordinates] : geo.coordinates;
        const ring = polys.map((p: any) => p[0]).sort((a: any, b: any) => Math.abs(areaFirmada(b)) - Math.abs(areaFirmada(a)))[0];
        mz.push(armarManzana(`geo-${i}`, f.properties.cut, '', { n_per: f.properties.n_per ?? 0, n_vp: f.properties.n_vp ?? 0 }, null, null, null, ring));
      });
    }
    const celdas = new Map<string, number[]>();
    mz.forEach((m, i) => {
      for (let cx = Math.floor(m.bb[0] / CELDA); cx <= Math.floor(m.bb[2] / CELDA); cx++)
        for (let cy = Math.floor(m.bb[1] / CELDA); cy <= Math.floor(m.bb[3] / CELDA); cy++) {
          const k = `${cx},${cy}`; let a = celdas.get(k); if (!a) celdas.set(k, (a = [])); a.push(i);
        }
    });
    return { campos, manzanas: mz, celdas, fuente, completo };
  })();
  censoP.catch(() => (censoP = null));
  return censoP;
}
function armarManzana(manzent: string, cut: string, comuna: string, v: Record<string, number>, v2011: string | null, p2011: number | null, copa: number | null, anillo: LonLat[]): Manzana {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of anillo) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
  return { manzent, cut, comuna, v, v2011, p2011, copa, anillo, bb: [x0, y0, x1, y1], c: centroide(anillo as P[]) as LonLat };
}
function manzanasEnBbox(I: IndiceCenso, bb: [number, number, number, number]) {
  const vistos = new Set<number>();
  for (let cx = Math.floor(bb[0] / CELDA); cx <= Math.floor(bb[2] / CELDA); cx++)
    for (let cy = Math.floor(bb[1] / CELDA); cy <= Math.floor(bb[3] / CELDA); cy++)
      for (const i of I.celdas.get(`${cx},${cy}`) ?? []) { const m = I.manzanas[i]; if (m.bb[2] >= bb[0] && m.bb[0] <= bb[2] && m.bb[3] >= bb[1] && m.bb[1] <= bb[3]) vistos.add(i); }
  return [...vistos].map(i => I.manzanas[i]);
}

// --- teselas vectoriales ---
const lon2x = (lon: number, z: number) => ((lon + 180) / 360) * 2 ** z;
const lat2y = (lat: number, z: number) => { const r = (lat * Math.PI) / 180; return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z; };
const x2lon = (x: number, z: number) => (x / 2 ** z) * 360 - 180;
const y2lat = (y: number, z: number) => { const n = Math.PI - (2 * Math.PI * y) / 2 ** z; return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))); };
function teselasBbox(bb: [number, number, number, number], z: number) {
  const out: [number, number][] = [];
  for (let x = Math.floor(lon2x(bb[0], z)); x <= Math.floor(lon2x(bb[2], z)); x++)
    for (let y = Math.floor(lat2y(bb[3], z)); y <= Math.floor(lat2y(bb[1], z)); y++) out.push([x, y]);
  return out;
}
interface FeatVT { props: Record<string, any>; geom: any; tx: number; ty: number; z: number }
async function leerVector(url: string, capa: string, bb: [number, number, number, number], z: number): Promise<FeatVT[]> {
  const out: FeatVT[] = [];
  await Promise.all(teselasBbox(bb, z).map(async ([x, y]) => {
    const buf = await tesela(url, z, x, y); if (!buf) return;
    const vt = new VectorTile(new Pbf(new Uint8Array(buf)));
    const L = vt.layers[capa]; if (!L) return;
    for (let i = 0; i < L.length; i++) { const f = L.feature(i); out.push({ props: f.properties as any, geom: f.toGeoJSON(x, y, z).geometry, tx: x, ty: y, z }); }
  }));
  return out;
}
const dentroTesela = (ll: LonLat, f: FeatVT) => { const x = lon2x(ll[0], f.z), y = lat2y(ll[1], f.z); return x >= f.tx && x < f.tx + 1 && y >= f.ty && y < f.ty + 1; };
const anilloMayor = (g: any): LonLat[] | null => {
  if (!g) return null;
  if (g.type === 'Polygon') return g.coordinates[0];
  if (g.type === 'MultiPolygon') return g.coordinates.map((p: any) => p[0]).sort((a: any, b: any) => Math.abs(areaFirmada(b)) - Math.abs(areaFirmada(a)))[0];
  return null;
};
const anillosDe = (g: any): LonLat[][] => g?.type === 'Polygon' ? [g.coordinates[0]] : g?.type === 'MultiPolygon' ? g.coordinates.map((p: any) => p[0]) : [];
/** Recorta una línea (lon/lat) al rectángulo exacto de su tesela (sin el búfer), para no duplicar tramos entre teselas. */
function recortarATesela(l: LonLat[], f: FeatVT): LonLat[][] {
  const x0 = x2lon(f.tx, f.z), x1 = x2lon(f.tx + 1, f.z), y1 = y2lat(f.ty, f.z), y0 = y2lat(f.ty + 1, f.z);
  const runs: LonLat[][] = []; let cur: LonLat[] = [];
  for (let i = 0; i < l.length - 1; i++) {
    let [ax, ay] = l[i]; let [bx, by] = l[i + 1]; let t0 = 0, t1 = 1; const dx = bx - ax, dy = by - ay; let ok = true;
    for (const [p, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dy, ay - y0], [dy, y1 - ay]] as [number, number][]) {
      if (p === 0) { if (q < 0) { ok = false; break; } continue; }
      const t = q / p; if (p < 0) { if (t > t1) { ok = false; break; } if (t > t0) t0 = t; } else { if (t < t0) { ok = false; break; } if (t < t1) t1 = t; }
    }
    if (!ok) { if (cur.length > 1) runs.push(cur); cur = []; continue; }
    const A: LonLat = [ax + t0 * dx, ay + t0 * dy], B: LonLat = [ax + t1 * dx, ay + t1 * dy];
    if (!cur.length) cur.push(A); cur.push(B);
    if (t1 < 1) { if (cur.length > 1) runs.push(cur); cur = []; }
  }
  if (cur.length > 1) runs.push(cur);
  return runs;
}

// --- raster RGBA (LST, NDVI): se invierte la paleta de matplotlib (32 paradas, interpoladas a 256) ---
const PALETAS: Record<string, string> = {
  inferno: '0000040403120b0724150b37230c4c310a5c3e09664c0c6b5a116e67166e741a6e801f6c8f24699b2964a82e5fb43359c13a50cc4248d74b3fe05536e9612bef6e21f57b17f8890cfb9906fca80dfbb81df9c72ff5d949f2e865f3f586fcffa4',
  RdYlGn: 'a50026b50f26c41e27d42d27e0422fe95538f26841f67c4af99355fca85efdb96afec877feda86fee695fff0a6fffab6f8fcb6ecf7a6e0f295d3ec87c1e57bb1de71a0d6698ccd6775c46560ba6248ae5c30a35618954f10864708773f006837',
};
const lutCache = new Map<string, Float32Array>();
function lut(nombre: string) {
  if (lutCache.has(nombre)) return lutCache.get(nombre)!;
  const h = PALETAS[nombre]; const st: number[][] = [];
  for (let i = 0; i < h.length; i += 6) st.push([parseInt(h.slice(i, i + 2), 16), parseInt(h.slice(i + 2, i + 4), 16), parseInt(h.slice(i + 4, i + 6), 16)]);
  const L = new Float32Array(256 * 3);
  for (let i = 0; i < 256; i++) { const t = (i / 255) * (st.length - 1), k = Math.min(st.length - 2, Math.floor(t)), f = t - k; for (let c = 0; c < 3; c++) L[i * 3 + c] = st[k][c] * (1 - f) + st[k + 1][c] * f; }
  lutCache.set(nombre, L); return L;
}
function invertir(L: Float32Array, r: number, g: number, b: number) {
  let best = 0, bd = Infinity;
  for (let i = 0; i < 256; i++) { const d = (L[i * 3] - r) ** 2 + (L[i * 3 + 1] - g) ** 2 + (L[i * 3 + 2] - b) ** 2; if (d < bd) { bd = d; best = i; } }
  return bd < 900 ? best / 255 : NaN;   // color lejos de la paleta (borde, etiqueta): sin dato
}
async function muestrearRaster(url: string, paleta: string, vmin: number, vmax: number, z: number, bb: [number, number, number, number], incluir: (ll: LonLat) => boolean): Promise<number[] | null> {
  const g = globalThis as any;
  if (typeof g.createImageBitmap !== 'function' || typeof g.OffscreenCanvas !== 'function') return null;
  const L = lut(paleta); const vals: number[] = []; const memo = new Map<number, number>();
  await Promise.all(teselasBbox(bb, z).map(async ([x, y]) => {
    const buf = await tesela(url, z, x, y); if (!buf) return;
    const bmp = await g.createImageBitmap(new Blob([buf]));
    const cv = new g.OffscreenCanvas(bmp.width, bmp.height); const ctx = cv.getContext('2d'); ctx.drawImage(bmp, 0, 0);
    const W = bmp.width, H = bmp.height; const d = ctx.getImageData(0, 0, W, H).data;
    const px0 = Math.max(0, Math.floor((lon2x(bb[0], z) - x) * W)), px1 = Math.min(W - 1, Math.ceil((lon2x(bb[2], z) - x) * W));
    const py0 = Math.max(0, Math.floor((lat2y(bb[3], z) - y) * H)), py1 = Math.min(H - 1, Math.ceil((lat2y(bb[1], z) - y) * H));
    for (let py = py0; py <= py1; py++) for (let px = px0; px <= px1; px++) {
      const ll: LonLat = [x2lon(x + (px + 0.5) / W, z), y2lat(y + (py + 0.5) / H, z)];
      if (!incluir(ll)) continue;
      const o = (py * W + px) * 4; if (d[o + 3] < 128) continue;
      const key = (d[o] << 16) | (d[o + 1] << 8) | d[o + 2];
      let t = memo.get(key); if (t === undefined) { t = invertir(L, d[o], d[o + 1], d[o + 2]); memo.set(key, t); }
      if (Number.isFinite(t)) vals.push(vmin + t * (vmax - vmin));
    }
  }));
  return vals;
}
const pct = (a: number[], q: number) => { const s = [...a].sort((x, y) => x - y); const i = (s.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };
const stats = (a: number[] | null, nd = 1) => !a || !a.length ? null : { media: redondo(a.reduce((s, v) => s + v, 0) / a.length, nd), p10: redondo(pct(a, 0.1), nd), p90: redondo(pct(a, 0.9), nd) };

// ============================== selección → manzanas ==============================
function normalizarSel(sel: SeleccionViva | Seleccion): SeleccionViva {
  if ('lonlat' in sel || 'anillo' in sel || 'centro' in sel || 'manzents' in sel) return sel as SeleccionViva;
  const s = sel as Seleccion;
  if (s.zona?.geometry) { const r = anilloMayor(s.zona.geometry); if (r) return { tipo: 'poligono', anillo: r }; }
  return { tipo: 'punto', lonlat: s.punto };
}
function elegirManzanas(I: IndiceCenso, sel: SeleccionViva): Manzana[] {
  const dentroLL = (p: LonLat, r: LonLat[]) => dentro(p as P, r as P[]);
  if (sel.tipo === 'manzanas') { const set = new Set(sel.manzents); return I.manzanas.filter(m => set.has(m.manzent)); }
  if (sel.tipo === 'punto' || sel.tipo === 'edificio') {
    const p = sel.lonlat; const d = 0.0005;
    const cand = manzanasEnBbox(I, [p[0] - d, p[1] - d, p[0] + d, p[1] + d]);
    const hit = cand.find(m => dentroLL(p, m.anillo)); if (hit) return [hit];
    // en la calle: la manzana más cercana (≤ ~30 m)
    let best: Manzana | null = null, bd = Infinity;
    for (const m of cand) { const pu = lonlatAUtm(p as P); const dd = distLinea(pu, m.anillo.map(q => lonlatAUtm(q as P))); if (dd < bd) { bd = dd; best = m; } }
    return best && bd <= 30 ? [best] : [];
  }
  const anillo = sel.tipo === 'radio' ? circulo(sel.centro, sel.radio_m) : sel.anillo;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of anillo) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const cand = manzanasEnBbox(I, [x0, y0, x1, y1]);
  const porCentro = cand.filter(m => dentroLL(m.c, anillo));
  if (porCentro.length) return porCentro;
  // polígono más chico que una manzana: las que lo tocan (su centro cae dentro de la manzana)
  const c = centroide(anillo as P[]) as LonLat;
  const porCentroide = cand.filter(m => dentroLL(c, m.anillo));
  if (porCentroide.length) return porCentroide;
  // issue #8 (Grass): zona chica con el centro en la calle → las manzanas que contienen algún vértice; si no, la más
  // cercana al centroide (≤ ~30 m), igual que Punto
  const porVertice = cand.filter(m => anillo.some(v => dentroLL(v as LonLat, m.anillo)));
  if (porVertice.length) return porVertice;
  const cu = lonlatAUtm(c as P); let best: Manzana | null = null, bd = Infinity;
  const cand2 = cand.length ? cand : manzanasEnBbox(I, [c[0] - 0.0005, c[1] - 0.0005, c[0] + 0.0005, c[1] + 0.0005]);
  for (const m of cand2) { const d = distLinea(cu, m.anillo.map(q => lonlatAUtm(q as P))); if (d < bd) { bd = d; best = m; } }
  return best && bd <= 30 ? [best] : [];
}

// ============================== escena ==============================
const CENSO_K = ['n_per', 'n_hog', 'n_edad_0_5', 'n_edad_60_mas', 'n_dificultad_mover', 'n_dificultad_ver', 'n_discapacidad'];
const CENSO_TOT = ['n_per', 'n_hog', 'n_vp', 'n_edad_0_5', 'n_edad_60_mas', 'n_dificultad_mover', 'n_dificultad_ver', 'n_discapacidad', 'n_tipo_viv_casa', 'n_tipo_viv_depto'];
const conf = (c: 'alta' | 'media' | 'baja'): Confianza => (c === 'alta' ? 'medido' : c === 'media' ? 'modelado' : 'estimado');
const dato = (valor: unknown, unidad: string, fuente: string, c: 'alta' | 'media' | 'baja', extra: Record<string, unknown> = {}) => ({ valor, unidad, fuente, confianza: conf(c), ...extra });
const listaUsos = (t: unknown) => (t ? String(t).replace(/:/g, ';').split(';').map(x => x.trim()).filter(Boolean) : []);
let contadorViva = 0;
const hashId = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };

/**
 * Escena NETEO en vivo para una selección del mapa. Ver PEDIDOS.md (## Para U) para la firma y el uso con el Worker.
 * @param map  opcional (no se usa para leer datos: todo sale por rango de los PMTiles/JSON; se acepta por compatibilidad con U).
 */
export async function escenaDesdeSeleccion(map: MLMap | null, sel: SeleccionViva | Seleccion, modo: ModoNeteo, opts: OpcionesViva = {}): Promise<EscenaViva> {
  void map;
  const t0 = performance.now(); const T: Record<string, number> = {}; const marca = (k: string) => { T[k] = Math.round(performance.now() - t0); opts.alSaber?.(k); };
  const base = opts.base ?? '/data/';
  const cob: ItemCobertura[] = [];
  const S = normalizarSel(sel);

  // servicios y censo en paralelo (caché entre llamadas)
  const pSalud = json(base + 'social/web/deis_establecimientos_salud.geojson').catch(() => null);
  const pCole = json(base + 'social/web/mineduc_establecimientos.geojson').catch(() => null);
  const pPara = json(base + 'movilidad/web/tp_paradas.geojson').catch(() => null);
  const pVerde = json(base + 'ambiente/web/areas_verdes_gran_santiago.geojson').catch(() => null);
  const I = await cargarCenso(base); marca('censo');
  let mzs = elegirManzanas(I, S);
  if (!mzs.length) throw new Error('La selección no cae sobre manzanas del Censo 2024 de la RM: no hay base para armar la escena (fuera de la RM o en un área sin manzanas).');
  const maxM = opts.maxManzanas ?? 30;
  if (mzs.length > maxM) { cob.push({ dato: 'tamaño', estado: 'estimado', detalle: `la selección tenía ${mzs.length} manzanas; se usan las ${maxM} más cercanas al centro para mantener la escena en vivo bajo 3 s` }); }
  const cSel: LonLat = S.tipo === 'radio' ? S.centro : 'lonlat' in S ? S.lonlat : [mzs.reduce((s, m) => s + m.c[0], 0) / mzs.length, mzs.reduce((s, m) => s + m.c[1], 0) / mzs.length];
  if (mzs.length > maxM) mzs = mzs.sort((a, b) => haversine(a.c, cSel) - haversine(b.c, cSel)).slice(0, maxM);
  mzs.sort((a, b) => a.manzent.localeCompare(b.manzent));

  // UTM y origen = centroide de la unión (manzanas no se traslapan: centroide ponderado por área)
  const mzU = mzs.map(m => m.anillo.map(q => lonlatAUtm(q as P)));
  let A = 0, CX = 0, CY = 0;
  mzU.forEach(r => { const a = Math.abs(areaFirmada(r)); const c = centroide(r); A += a; CX += c[0] * a; CY += c[1] * a; });
  const cx = CX / A, cy = CY / A;
  const loc = (ll: LonLat): P => { const u = lonlatAUtm(ll as P); return [u[0] - cx, u[1] - cy]; };
  const r2 = (q: P): P => [redondo(q[0]), redondo(q[1])];
  const mzL: Anillo[] = mzU.map(r => r.map(q => [q[0] - cx, q[1] - cy] as P));
  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
  for (const m of mzs) { bx0 = Math.min(bx0, m.bb[0]); by0 = Math.min(by0, m.bb[1]); bx1 = Math.max(bx1, m.bb[2]); by1 = Math.max(by1, m.bb[3]); }
  const pad = (m: number) => [bx0 - m / 93000, by0 - m / 111320, bx1 + m / 93000, by1 + m / 111320] as [number, number, number, number];
  const zonaLL = mzs.map(m => m.anillo);
  const enZona = (ll: LonLat) => zonaLL.some(r => dentro(ll as P, r as P[]));

  // datos vectoriales por rango, en paralelo
  const [fEd, fCa, fNo, fZch, fMon] = await Promise.all([
    leerVector(base + 'base/web/buildings.pmtiles', 'buildings', pad(5), 16).catch(() => [] as FeatVT[]),
    leerVector(base + 'base/web/roads.pmtiles', 'roads', pad(70), 15).catch(() => [] as FeatVT[]),
    leerVector(base + 'urbano/web/normativa_rm.pmtiles', 'zonificacion_altura', pad(0), 14).catch(() => [] as FeatVT[]),
    leerVector(base + 'urbano/web/normativa_rm.pmtiles', 'zch', pad(0), 14).catch(() => [] as FeatVT[]),
    leerVector(base + 'urbano/web/normativa_rm.pmtiles', 'monumentos', pad(0), 14).catch(() => [] as FeatVT[]),
  ]);
  marca('teselas');

  // ---------- normativa por manzana (zona PRC/PRMS que contiene el centro de la manzana) ----------
  const zonasNorma = fNo.map(f => ({ p: f.props, rs: anillosDe(f.geom) }));
  const norma = (c: LonLat) => {
    const z = zonasNorma.find(z => z.rs.some(r => dentro(c as P, r as P[]))); if (!z) return null;
    const v = (k: string) => (z.p[k] === undefined || z.p[k] === '' ? null : z.p[k]);
    const per = String(v('usos_permitidos') ?? ''), pro = String(v('usos_prohibidos') ?? '');
    return { zona: v('zona'), nombre_zona: v('nombre_zona'), uso_simpl: v('uso_simpl'), usos_permitidos: listaUsos(v('usos_permitidos')), usos_prohibidos: listaUsos(v('usos_prohibidos')),
      usos_permitidos_texto: v('usos_permitidos'), usos_prohibidos_texto: v('usos_prohibidos'), altura_max_m: v('altura_max_m'), densidad_max_hab_ha: v('densidad_max_hab_ha'),
      constructibilidad: v('coef_constructibilidad'), ocupacion: v('coef_ocupacion'),
      residencial_permitido: per.includes('esidencial') && !pro.includes('esidencial (todos)') && !pro.slice(0, 40).includes('Residencial'),
      fuente: `PRC/PRMS RM vía MINVU IDE (data/urbano/web/normativa_rm.pmtiles, capa zonificacion_altura, fuente_zona=${v('fuente_zona')})`,
      nota_altura: v('altura_max_m') ? null : 'sin altura máxima abierta para esta zona (ordenanza PRC en PDF); el motor no debe inventarla' };
  };
  const censoMz = (m: Manzana) => ({ ...Object.fromEntries(CENSO_K.map(k => [k, m.v[k] ?? 0])), n_65_mas: m.v.n_edad_60_mas ?? 0 });
  const parcelas: (ParcelaNeteo & Record<string, unknown>)[] = mzs.map((m, i) => ({
    id: `mz-${m.manzent}`, tipo: 'manzana', poligono: [mzL[i].map(r2)], area_m2: redondo(Math.abs(areaFirmada(mzL[i])), 1), manzent: m.manzent,
    normativa: (norma(m.c) ?? undefined) as any, censo: censoMz(m),
  }));
  const sinNorma = parcelas.filter(p => !p.normativa).length;
  cob.push(sinNorma === parcelas.length ? { dato: 'normativa PRC', estado: 'falta', detalle: 'ninguna manzana cae en una zona de zonificacion_rm_altura (fuera de la RM o sin PRC digitalizado)' }
    : { dato: 'normativa PRC', estado: parcelas.some(p => (p.normativa as any)?.altura_max_m) ? 'ok' : 'estimado', detalle: `zona en ${parcelas.length - sinNorma} de ${parcelas.length} manzanas; altura máxima ${parcelas.some(p => (p.normativa as any)?.altura_max_m) ? 'publicada' : 'sin dato abierto (no se inventa)'}` });

  // ---------- edificios: los que tienen su centro dentro de alguna manzana elegida (como manzent en escena.py) ----------
  const patr = [...fZch, ...fMon].flatMap(f => anillosDe(f.geom));
  let edificios: (EdificioNeteo & Record<string, unknown>)[] = [];
  let nEstim = 0;
  // ---- sector 2050: corte = manzanas elegidas (pertenencia por ancla) ----
  let corte: CorteListo | null = null;
  try { corte = await cortar({ type: 'MultiPolygon', coordinates: zonaLL.map(r => [r]) }, { base, receptores: true }); } catch (e) { cob.push({ dato: 'escena base sector 2050', estado: 'falta', detalle: `error al cortar: ${(e as Error).message}` }); }
  marca('sector2050');
  if (corte && corte.objetos.some(o => o.tipo === 'edificio')) {
    edificios = edificiosNeteo(corte, (ll) => loc(ll as LonLat)).filter(e => e.en_parcela);
    nEstim = edificios.filter(e => e.altura_estimada).length;
    cob.push({ dato: 'escena base sector 2050', estado: 'ok', detalle: `snapshot ${corte.snapshot_id}: ${corte.objetos.length} objetos con ID estable (${corte.receptores.length} receptores) en ${corte.pedazos.length} pedazo(s) comunal(es), ${corte.ms} ms` });
  } else {
    if (!corte) cob.push({ dato: 'escena base sector 2050', estado: 'falta', detalle: 'sin data/sim/sector2050/web (generador no corrido): edificios desde buildings.pmtiles' });
    const vistos = new Set<string>();
    for (const f of fEd) {
      const ring = anilloMayor(f.geom); if (!ring || ring.length < 4) continue;
      const c = centroide(ring as P[]) as LonLat;
      if (!dentroTesela(c, f)) continue;                // la pieza recortada pertenece a la tesela que tiene su centro
      if (!enZona(c)) continue;
      const k = `${c[0].toFixed(6)},${c[1].toFixed(6)}`; if (vistos.has(k)) continue; vistos.add(k);
      const r = ring.map(loc); const a = Math.abs(areaFirmada(r)); if (a < 2) continue;
      const hNum = Number(f.props.height); const h = Number.isFinite(hNum) && hNum > 0 ? hNum : 6.0;
      const fuente = f.props.height_src ?? (Number.isFinite(hNum) ? 'overture' : 'supuesto 6 m');
      const est = !['overture', 'pisos'].includes(fuente); if (est) nEstim++;
      const mzIdx = zonaLL.findIndex(z => dentro(c as P, z as P[]));
      edificios.push({
        id: `vt-${hashId(k)}`, clase: f.props.class ?? null as any, huella: [r.map(r2)], area_m2: redondo(a, 1), altura_m: redondo(h, 1),
        pisos: Math.max(1, Math.round(h / 2.6)), altura_fuente: fuente, altura_estimada: est,
        patrimonio: patr.some(z => dentro(c as P, z as P[])), manzent: mzs[mzIdx]?.manzent, en_parcela: true,
        techo: { tipo: 'plano', area_m2: redondo(a, 1), apto_pv: a >= 22, apto_techo_verde: a >= 22, kwp_max: redondo(a >= 22 ? a * 0.6 * 0.18 : 0, 2) } as any,
        fachadas: [], intervenciones: [],
      });
    }
  }
  cob.push(edificios.length ? { dato: 'edificios', estado: nEstim ? 'estimado' : 'ok', detalle: `${edificios.length} edificios Overture (teselas z16); ${nEstim} con altura estimada (GHSL o supuesto 6 m); aptitud de techo por área ≥ 22 m² (estimada, sin data/neteo/techos en vivo)` }
    : { dato: 'edificios', estado: 'falta', detalle: 'no hay edificios Overture en la selección (buildings.pmtiles cubre Santiago, Valparaíso y Concepción)' });

  // ---------- calles (Overture, recortadas a su tesela y a 60 m de la zona) ----------
  const callesTodas: { clase: string; nombre: string | null; l: P[] }[] = [];
  for (const f of fCa) {
    const g = f.geom; const lineas: LonLat[][] = g?.type === 'LineString' ? [g.coordinates] : g?.type === 'MultiLineString' ? g.coordinates : [];
    for (const l of lineas) for (const run of recortarATesela(l, f)) callesTodas.push({ clase: f.props.class ?? 'unknown', nombre: f.props.name ?? null, l: run.map(loc) });
  }
  const calles: (CalleNeteo & Record<string, unknown>)[] = [];
  callesTodas.forEach((c, i) => {
    // densificar a 5 m y quedarse con el tramo continuo más largo a ≤ 60 m de la zona (como intersection(zona.buffer(60)))
    const pts: P[] = [];
    for (let k = 0; k < c.l.length - 1; k++) { const [a, b] = [c.l[k], c.l[k + 1]]; const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5)); for (let j = 0; j < n; j++) pts.push([a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n]); }
    pts.push(c.l[c.l.length - 1]);
    let mejor: P[] = [], cur: P[] = [];
    for (const p of pts) { if (distZona(p, mzL) <= 60) cur.push(p); else { if (largoLinea(cur) > largoLinea(mejor)) mejor = cur; cur = []; } }
    if (largoLinea(cur) > largoLinea(mejor)) mejor = cur;
    if (mejor.length < 2 || largoLinea(mejor) < 1) return;
    calles.push({ id: `calle-${i}`, clase: c.clase, nombre: c.nombre ?? undefined, eje: simplificarLinea(mejor).map(r2), bloqueada: true, recortada_a_m: 60 });
  });

  // ---------- veredas: franja exterior en cada lado de manzana que da a calle (escena.py) ----------
  const veredas: any[] = [];
  mzs.forEach((m, mi) => {
    let r = simplificar(mzL[mi], 1.0);
    if (areaFirmada(r) < 0) r = [...r].reverse();   // antihorario: el exterior queda a la derecha
    for (let i = 0; i < r.length - 1; i++) {
      const a = r[i], b = r[i + 1]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 3) continue;
      const mid: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      let dmin = 99, cl: (typeof callesTodas)[number] | null = null;
      for (const c of callesTodas) { const d = distLinea(mid, c.l); if (d < dmin) { dmin = d; cl = c; } }
      if (!cl || dmin > 25) continue;              // el lado no da a una calle (pasaje interior, deslinde)
      const w = VEREDA_SUP[cl.clase] ?? VEREDA_DEF; if (w <= 0) continue;
      const nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L;   // normal a la derecha = exterior
      const poly: P[] = [a, b, [b[0] + nx * w, b[1] + ny * w], [a[0] + nx * w, a[1] + ny * w], a];
      veredas.push({ id: `v-${m.manzent}-${i}`, manzent: m.manzent, calle: cl.nombre, clase_calle: cl.clase, ancho_m: w, ancho_fuente: 'estimado',
        largo_m: redondo(L, 1), area_m2: redondo(L * w, 1), eje: [r2(a), r2(b)], poligono: [poly.map(r2)] });
    }
  });
  const areaVeredas = veredas.reduce((s, v) => s + v.area_m2, 0);
  for (const cl of calles) {
    const vs = veredas.filter(v => cl.nombre && v.calle === cl.nombre);
    if (vs.length) { cl.ancho_vereda_m = Math.min(...vs.map(v => v.ancho_m)); cl.ancho_vereda_fuente = 'estimado'; }
  }
  cob.push({ dato: 'calles', estado: calles.length ? 'ok' : 'falta', detalle: `${calles.length} tramos Overture (roads.pmtiles z15) a ≤ 60 m` });
  cob.push({ dato: 'ancho de vereda', estado: veredas.length ? 'estimado' : 'falta', detalle: `${veredas.length} tramos, ${Math.round(areaVeredas)} m²; ancho supuesto por clase de calle (tabla ANCHO_VEREDA_SUPUESTO del motor; sin dato OSM de ancho)` });
  marca('geometria');

  // ---------- LST y NDVI (teselas raster), servicios ----------
  const cercaZona = (ll: LonLat) => { if (enZona(ll)) return true; return distZona(loc(ll), mzL) <= 3; };   // manzanas + su franja de vereda
  const [lst, ndvi, salud, cole, para, verde] = await Promise.all([
    muestrearRaster(base + 'ambiente/web/sat_lst_verano.pmtiles', 'inferno', 25, 55, 13, pad(5), cercaZona).catch(() => null),
    muestrearRaster(base + 'ambiente/web/sat_ndvi_s2.pmtiles', 'RdYlGn', -0.1, 0.8, 14, pad(5), cercaZona).catch(() => null),
    pSalud, pCole, pPara, pVerde,
  ]);
  marca('raster');
  cob.push(lst?.length ? { dato: 'LST verano', estado: 'ok', detalle: `${lst.length} píxeles de la tesela z13 (Landsat 30 m), valor reconstruido de la paleta inferno 25-55 °C (±0,5 °C por cuantización)` }
    : { dato: 'LST verano', estado: 'falta', detalle: lst === null ? 'este entorno no decodifica imágenes (sin createImageBitmap)' : 'la selección está fuera de la imagen Landsat del Gran Santiago' });
  cob.push(ndvi?.length ? { dato: 'NDVI', estado: 'ok', detalle: `${ndvi.length} píxeles z14 (Sentinel-2 10 m), reconstruido de la paleta RdYlGn −0,1-0,8 (±0,02)` }
    : { dato: 'NDVI', estado: 'falta', detalle: ndvi === null ? 'este entorno no decodifica imágenes' : 'fuera de la imagen Sentinel-2 del Gran Santiago' });

  const zc = utmInv(cx, cy, mzs);
  const cerca = (gj: any, radio: number, filtro: (p: any) => boolean, extra: string[]) => {
    if (!gj) return [];
    const dLat = (radio + 300) / 111320, dLon = (radio + 300) / 93000; const res: any[] = [];
    for (const f of gj.features) {
      const c = f.geometry?.coordinates; if (!c || f.geometry.type !== 'Point') continue;
      if (Math.abs(c[0] - zc[0]) > dLon + (bx1 - bx0) || Math.abs(c[1] - zc[1]) > dLat + (by1 - by0)) continue;
      if (!filtro(f.properties)) continue;
      const p = loc(c); const d = distZona(p, mzL); if (d > radio) continue;
      const o: any = { nombre: f.properties.nombre, dist_m: Math.round(d), pos: [redondo(p[0], 1), redondo(p[1], 1)], lonlat: c };
      for (const e of extra) o[e] = f.properties[e] ?? null;
      res.push(o);
    }
    return res.sort((a, b) => a.dist_m - b.dist_m);
  };
  const lSalud = cerca(salud, 1000, p => /CESFAM|CECOSF|SAPU|SAR/i.test(`${p.tipo} ${p.nombre}`), ['tipo', 'codigo']);
  const lCole = cerca(cole, 1000, () => true, ['rbd', 'matricula_total', 'dependencia']);
  const lPara = cerca(para, 500, () => true, ['stop_id', 'n_rutas', 'veh_h_punta_am']);
  cob.push({ dato: 'servicios cercanos', estado: salud && cole && para ? 'ok' : 'falta', detalle: `${lSalud.length} de salud a 1 km, ${lCole.length} colegios a 1 km, ${lPara.length} paraderos a 500 m` });

  // ---------- censo agregado ----------
  const suma = (k: string) => mzs.reduce((s, m) => s + (m.v[k] ?? 0), 0);
  const censo: Record<string, number> = Object.fromEntries(CENSO_TOT.filter(k => I.campos.includes(k)).map(k => [k, suma(k)]));
  cob.push(I.completo ? { dato: 'censo 2024 por manzana', estado: 'ok', detalle: `${mzs.length} manzanas, ${censo.n_per} personas (60+ como proxy de 65+: el Censo por manzana no publica 65+)` }
    : { dato: 'censo 2024 por manzana', estado: 'estimado', detalle: 'solo personas y viviendas (sin dificultad para moverse ni edades): falta data/neteo/escena_viva/censo_manzanas_rm.json' });
  cob.push({ dato: 'alcance geográfico', estado: 'ok', detalle: 'solo Región Metropolitana: fuera de la RM no hay censo por manzana y la escena no se arma' });

  // ---------- árboles existentes: sin CHM en vivo ----------
  const copaPond = mzs.filter(m => m.copa != null); const aCopa = copaPond.reduce((s, m, ) => s + Math.abs(areaFirmada(mzL[mzs.indexOf(m)])), 0);
  const copaPct = copaPond.length ? redondo(copaPond.reduce((s, m) => s + (m.copa as number) * Math.abs(areaFirmada(mzL[mzs.indexOf(m)])), 0) / aCopa, 1) : null;
  cob.push({ dato: 'árboles existentes', estado: 'falta', detalle: `ninguno en vegetacion: el CHM de Meta 1 m solo existe para los pilotos (data/neteo/arbolado/raw, no servido)${copaPct != null ? `; copa NDVI por manzana ${copaPct} % (data/neteo/arbolado)` : ''}. La sombra base de árboles no se cuenta.` });

  // ---------- plazas públicas a 500 m (OSM áreas verdes; centro del polígono) ----------
  const lPlaza: any[] = [];
  if (verde) for (const f of verde.features) {
    if (f.properties?.publico === false) continue;
    const r = anilloMayor(f.geometry); if (!r) continue; const c = centroide(r as P[]) as LonLat;
    if (Math.abs(c[0] - zc[0]) > 0.01 || Math.abs(c[1] - zc[1]) > 0.008) continue;
    const p = loc(c); const d = distZona(p, mzL); if (d > 500) continue;
    lPlaza.push({ nombre: f.properties?.nombre ?? 'área verde', dist_m: Math.round(d), lonlat: c, id: f.properties?.osm_id });
  }
  lPlaza.sort((a, b) => a.dist_m - b.dist_m);

  // ---------- paquetes de acceso ESTIMADOS (motor/acceso.ts: línea recta × FACTOR_DESVIO, obras supuestas) ----------
  const per = { n_dificultad_mover: censo.n_dificultad_mover ?? 0, n_edad_60_mas: censo.n_edad_60_mas ?? 0, n_per: censo.n_per ?? 0 };
  const destinos: DestinoEstimado[] = [
    ...lSalud.filter(s => /CESFAM/i.test(`${s.tipo} ${s.nombre}`)).map(s => ({ tipo: 'cesfam' as const, lonlat: s.lonlat, nombre: s.nombre, id: String(s.codigo ?? '') })),
    ...lPara.map(s => ({ tipo: 'paradero' as const, lonlat: s.lonlat, nombre: s.nombre, id: String(s.stop_id ?? '') })),
    ...lPlaza.map(s => ({ tipo: 'plaza' as const, lonlat: s.lonlat, nombre: s.nombre, id: String(s.id ?? '') })),
  ];
  if (!destinos.some(d => d.tipo === 'cesfam') && lSalud[0]) destinos.push({ tipo: 'cesfam', lonlat: lSalud[0].lonlat, nombre: lSalud[0].nombre });
  const id = `viva-${hashId(mzs.map(m => m.manzent).join(','))}-${(++contadorViva).toString(36)}${Date.now().toString(36).slice(-4)}`;
  const paquetesAcceso = destinos.length ? paquetesEstimados(zc, per, destinos, id) : null;
  const rutas: NonNullable<EscenaNeteo['rutas_accesibles']> = (paquetesAcceso?.paquetes ?? []).map((k: any) => ({
    id: k.id, destino: `${k.destino_tipo} (estimada): ${k.destino?.nombre ?? ''}`, largo_m: k.largo_m, personas: k.personas, geometria: k.geometria?.coordinates }));
  cob.push(rutas.length
    ? { dato: 'acceso (paquetes de ruta)', estado: 'estimado', detalle: `${rutas.length} paquetes ESTIMADOS (línea recta × ${FACTOR_DESVIO}, sin grafo peatonal; obras supuestas): ${rutas.map(r => `${r.destino} ${r.largo_m} m`).join('; ')}. Pásalos en extras.paquetesAcceso al cargar.` }
    : { dato: 'acceso (paquetes de ruta)', estado: 'falta', detalle: 'sin CESFAM a 1 km, paraderos ni plazas a 500 m: el eje acceso queda sin paquetes' });

  // ---------- escena ----------
  // ISS2 (#7): todas las huellas del mapa (Overture, z16) que tocan la zona, para que el suelo plantable excluya construcciones reales
  // aunque el corte de sector 2050 no las traiga (el motor les aplica un retranqueo)
  const huellas_ocupadas: P[][] = [];
  for (const f of fEd) {
    const ring = anilloMayor(f.geom); if (!ring || ring.length < 4) continue;
    if (!(ring as LonLat[]).some(ll => enZona(ll)) && !enZona(centroide(ring as P[]) as LonLat)) continue;
    huellas_ocupadas.push(ring.map(loc).map(r2) as P[]);
  }
  const escena: EscenaNeteo & Record<string, unknown> = {
    version: 'neteo-escena/0.1', id, entrada: modo === 'armar' ? 'terreno' : modo === 'optimizar' ? 'proyecto' : 'zona',
    nombre: `${mzs[0].comuna || 'RM'}: ${mzs.length} manzana${mzs.length > 1 ? 's' : ''} (escena en vivo)`,
    origen: { manzent: mzs[0].manzent, manzanas: mzs.map(m => m.manzent), cut: mzs[0].cut, comuna: mzs[0].comuna, crs_local: 'EPSG:32719 relativo a origen_utm',
      origen_utm: [redondo(cx), redondo(cy)], lonlat: [redondo(zc[0], 6), redondo(zc[1], 6)] } as any,
    censo, parcelas, edificios, huellas_ocupadas, calles, veredas, superficies: [], vegetacion: [], rutas_accesibles: rutas,
    ...(corte ? { sector2050: resumenCorte(corte) } : {}),
    fuentes: { manzanas: 'INE Censo 2024', edificios: corte ? `sector 2050 ${corte.snapshot_id} (Overture con ID estable bld:<id>)` : 'Overture (data/base/web/buildings.pmtiles, z16)', calles: 'Overture (data/base/web/roads.pmtiles, z15)',
      veredas: 'derivadas del borde de manzana; ancho supuesto por clase de calle (estimado)', normativa: 'PRC/PRMS RM (normativa_rm.pmtiles)', vegetacion: 'sin CHM en vivo' },
    avisos: cob.filter(c => c.estado !== 'ok').map(c => `${c.dato}: ${c.detalle}`), confianza: 'escena en vivo (navegador); ver cobertura', generado: new Date().toISOString().slice(0, 10),
  };

  // ---------- línea base ----------
  const X = redondo(areaVeredas * UF_ACERA, 1);
  const v2011 = mzs.map(m => ({ manzent: m.manzent, estado: m.v2011, puntaje: m.p2011 }));
  const cuenta2011: Record<string, number> = {}; v2011.forEach(v => (cuenta2011[v.estado ?? 'sin dato'] = (cuenta2011[v.estado ?? 'sin dato'] ?? 0) + 1));
  const lineaBase = {
    version: 'neteo-linea-base/0.1', escena: id, generado: escena.generado, en_vivo: true,
    nota: 'Escena en vivo (escena_viva.ts). Cada número trae fuente y confianza (medido / modelado / estimado).',
    calor: { lst_verano_c: dato(stats(lst), '°C', 'Landsat 8/9 verano 2026, teselas de data/ambiente/web/sat_lst_verano.pmtiles (paleta invertida)', lst?.length ? 'media' : 'baja', { nota: 'temperatura de superficie, no del aire' }),
      albedo: dato(null, 'fracción 0-1', 'no disponible en vivo', 'baja') },
    verde: {
      ndvi: dato(stats(ndvi, 3), 'NDVI', 'Sentinel-2 nov-2026, teselas de data/ambiente/web/sat_ndvi_s2.pmtiles (paleta invertida)', ndvi?.length ? 'media' : 'baja'),
      copa_pct: dato(copaPct, '% del área con copa (NDVI)', 'data/neteo/arbolado/copa_ndvi_por_manzana.parquet', 'media'),
      arboles_existentes: dato(0, 'árboles', 'sin CHM en vivo: no se detectan copas individuales', 'baja'),
    },
    poblacion: {
      ...Object.fromEntries(['n_per', 'n_hog', 'n_edad_60_mas', 'n_edad_0_5', 'n_dificultad_mover', 'n_dificultad_ver', 'n_discapacidad', 'n_viv_hacinadas'].filter(k => I.campos.includes(k))
        .map(k => [k, dato(suma(k), k === 'n_hog' ? 'hogares' : k === 'n_viv_hacinadas' ? 'viviendas' : 'personas', 'INE Censo 2024 por manzana', 'alta', k === 'n_edad_60_mas' ? { nota: 'el Censo por manzana publica 60+, no 65+' } : {})])),
      por_manzana: mzs.map(m => ({ manzent: m.manzent, ...Object.fromEntries(['n_per', 'n_edad_60_mas', 'n_dificultad_mover', 'n_dificultad_ver', 'n_discapacidad', 'n_edad_0_5'].map(k => [k, m.v[k] ?? null])) })),
    },
    edificios: {
      n: dato(edificios.length, 'edificios', 'Overture (buildings.pmtiles)', 'alta'),
      huella_m2: dato(Math.round(edificios.reduce((s, e) => s + e.area_m2, 0)), 'm²', 'Overture', 'alta'),
      altura_media_m: dato(edificios.length ? redondo(edificios.reduce((s, e) => s + e.altura_m, 0) / edificios.length, 1) : null, 'm', 'Overture + GHSL', 'baja', { nota: `${nEstim} de ${edificios.length} alturas son estimadas` }),
      techo_kwp_max: dato(redondo(edificios.reduce((s, e) => s + ((e.techo as any)?.kwp_max ?? 0), 0), 1), 'kWp', '0,6 del techo × 0,18 kWp/m², techos ≥ 22 m²', 'baja'),
      patrimonio: dato(edificios.filter(e => e.patrimonio).length, 'edificios en ZCH o monumento', 'normativa_rm.pmtiles (zch, monumentos)', 'alta'),
    },
    veredas: {
      area_m2: dato(Math.round(areaVeredas), 'm²', 'borde de manzana × ancho de vereda', 'baja', { nota: `${veredas.length} tramos con ancho estimado por clase de calle` }),
      largo_m: dato(Math.round(veredas.reduce((s, v) => s + v.largo_m, 0)), 'm', 'perímetro de manzanas INE que da a calle Overture', 'media'),
      supuesto_ancho_por_clase_m: VEREDA_SUP,
      tramos_bajo_1_2m: dato(veredas.filter(v => v.ancho_m < 1.2).length, 'tramos', 'OGUC 2.2.8: ruta accesible ≥ 1,20 m libres', 'baja'),
    },
    veredas_estado_2011: dato(cuenta2011, 'manzanas por estado', 'Precenso 2011 (INE) vía GORE RM, traspasado a manzanas 2024 (AccessChile)', 'alta', { medido: '2011', por_manzana: v2011 }),
    referencia_X: { id: 'repavimentacion_convencional', descripcion: 'Repavimentar todas las veredas de la escena igual que antes (hormigón), sin ningún otro cambio',
      capex_uf: dato(X, 'UF', `área de veredas × ${UF_ACERA} UF/m² (acera de hormigón, SERVIU Valparaíso 2025; PLAN §1)`, 'baja', { calculo: `${Math.round(areaVeredas)} m² × ${UF_ACERA} UF/m²` }) },
    servicios: {
      salud_1km: dato(lSalud, 'establecimientos', 'DEIS MINSAL (CESFAM, CECOSF, SAPU, SAR) a 1 km del borde', 'alta'),
      colegios_1km: dato(lCole, 'establecimientos', 'MINEDUC a 1 km del borde', 'alta'),
      paraderos_500m: dato(lPara, 'paraderos', 'GTFS DTPM a 500 m', 'alta'),
      plazas_500m: dato(lPlaza, 'áreas verdes públicas', 'OSM áreas verdes (data/ambiente/web/areas_verdes_gran_santiago.geojson) a 500 m', 'media'),
    },
  };

  // ---------- restricciones por defecto según el modo ----------
  const R: RestriccionesNeteo = {
    version: 'neteo-restricciones/0.2', modo, mutable: [...MUTABLE_POR_MODO[modo]], referencias: { base: { tipo: 'linea_base' } },
    restricciones: [{ regla: 'normativa' }, { regla: 'accesibilidad_oguc_2_2_8' }, { regla: 'solo_nativas' }, { metrica: 'acceso.tramos_empeorados', op: '==', valor: 0 }],
    objetivos: [{ id: 'calor', dir: 'min', peso: 3 }, { id: 'acceso', dir: 'max', peso: 2 }],
    paquetes_acceso: paquetesAcceso ? true : false,
    notas: [paquetesAcceso ? 'escena en vivo: eje acceso con paquetes ESTIMADOS (línea recta, sin grafo peatonal)' : 'escena en vivo: sin paquetes de acceso'],
  };
  if (modo === 'reestructurar') {
    R.referencias!.X = { tipo: 'repavimentar', id: 'repavimentacion_convencional', uf_m2: UF_ACERA, m2_vereda: Math.round(areaVeredas), valores: { 'costo.capex_uf': X } };
    R.restricciones.unshift({ metrica: 'costo.capex_uf', op: '==', relativo_a: 'X', factor: 1.0, tol: 0.02 });
    // el texto dice exactamente lo que se puede cambiar (V2 7a: decía "solo fachadas y techos" con Suelo ✓); mismo criterio que el ejemplo
    // F11 (decisión del coordinador): en vivo, el encargo por defecto suma árboles en las veredas que dejan 1,20 m libres, sin tocar
    // calzadas; texto y mutables dicen lo mismo. El ejemplo congelado de Cerro Navia (demo/) no pasa por aquí y conserva sus cifras.
    R.mutable = ['arboles_vereda', 'fachadas', 'techos', 'suelo'];
    R.texto_original = 'Fachadas, techos, suelo y árboles en veredas (sin tocar calzadas), con el mismo presupuesto que repavimentar las veredas igual que antes';
    R.notas!.push(`X = ${X} UF (${Math.round(areaVeredas)} m² × ${UF_ACERA}), anchos de vereda estimados`);
  } else if (modo === 'optimizar') {
    R.objetivos = [{ id: 'carbono_neto_30a', dir: 'min', peso: 2 }, { id: 'calor', dir: 'min', peso: 2 }];
    R.restricciones.unshift({ metrica: 'costo.capex_uf', op: '<=', valor: Math.max(1500, X), nota: 'presupuesto supuesto: el mayor entre 1.500 UF y X' });
    R.edificios_excluidos = edificios.filter(e => e.patrimonio).map(e => e.id);
    R.texto_original = `optimizar edificios, fachadas, techos y suelo, presupuesto hasta ${Math.round(Math.max(1500, X)).toLocaleString('es-CL')} UF`;
  } else {
    // el sitio del programa es parcelas[0]: se pone primero la manzana con más suelo libre (en una manzana llena no cabe nada)
    const libreDe = (k: number) => parcelas[k].area_m2 - edificios.filter(e => e.manzent === mzs[k].manzent).reduce((s, e) => s + e.area_m2, 0);
    let kMejor = 0; parcelas.forEach((_, k) => { if (libreDe(k) > libreDe(kMejor)) kMejor = k; });
    const libre = libreDe(kMejor);
    if (kMejor) { const [p0] = parcelas.splice(kMejor, 1); parcelas.unshift(p0); }
    R.programa = [{ pieza: 'parque', cantidad: 1, caracteristicas: { m2_min: Math.round(Math.max(200, Math.min(2000, 0.3 * Math.max(0, libre)))) } }];
    R.restricciones.unshift({ metrica: 'costo.capex_uf', op: '<=', valor: 60000 });
    R.objetivos = [{ id: 'calor', dir: 'min', peso: 2 }, { id: 'agua', dir: 'min', peso: 1 }, { id: 'biodiversidad', dir: 'max', peso: 1 }];
    R.texto_original = `un parque de ${(R.programa[0].caracteristicas as any).m2_min.toLocaleString('es-CL')} m² en la manzana con más suelo libre (30 % de su suelo libre), se pueden cambiar fachadas, techos y suelo, presupuesto hasta 60.000 UF`;
    R.notas!.push(`modo armar: el sitio es parcelas[0] = ${parcelas[0].id} (${Math.round(libre)} m² libres); presupuesto supuesto para la demo, editable`);
    cob.push({ dato: 'sitio del programa', estado: 'estimado', detalle: `modo armar usa una sola manzana (${parcelas[0].id}, ${Math.round(libre)} m² libres según huellas Overture); en manzanas llenas el programa puede no caber` });
  }
  marca('total');
  return { escena, lineaBase, restriccionesPorDefecto: R, cobertura: cob, paquetesAcceso, ms: Math.round(performance.now() - t0), tiempos: T, corte };
}

/** Lon/lat del centro (promedio de los centros de manzana, ponderado por área; basta para servicios y rutas). */
function utmInv(_cx: number, _cy: number, mzs: Manzana[]): LonLat {
  let a = 0, x = 0, y = 0;
  for (const m of mzs) { const w = Math.abs(areaFirmada(m.anillo as P[])); a += w; x += m.c[0] * w; y += m.c[1] * w; }
  return [x / a, y / a];
}
const simplificarLinea = (l: P[]): P[] => dp(l, 0.3);
