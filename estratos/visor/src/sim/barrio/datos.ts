// Carga y consultas en radio de las capas preparadas por scripts/sim/barrio/01_preparar.py (data/sim/barrio/web/).
import type { Contexto } from '../contrato';

export type Parada = [number, number, number, string, string, number, number, number, number, string, number, number[]];
// lon, lat, modo(0 bus,1 metro,2 tren), simt, nombre, sub_laboral, sub_punta_am, percentil, oferta_veh_h, lineas, subidas_por_tren, perfil48 (0..99)
export type Celda = [number, number, number, number, number, number, number, number]; // lon lat n fall graves atrop bici lesionados
export type Esquina = [string, string, number, number, number, number, number, number, number]; // c1 c2 n fall graves lesion atrop lon lat
export interface Servicios {
  colegios: [number, number, string, number, string][];
  salud: [number, number, string, string, number, string][];
  verdes: [number, number, string, string, number][];
  comercio: [number, number, number][];
}
export interface Datos {
  paradas: Parada[]; sin: Celda[]; anios: [number, number]; esquinas: Esquina[]; serv: Servicios;
  pob: [number, number, number][]; eod: GeoJSON.FeatureCollection; venas: GeoJSON.FeatureCollection;
}

const W = (r: string) => `sim/barrio/web/${r}`;
let promesa: Promise<Datos> | null = null;
export function cargar(ctx: Contexto): Promise<Datos> {
  if (promesa) return promesa;
  const j = (r: string) => fetch(ctx.data(W(r))).then((x) => { if (!x.ok) throw new Error(`${r}: ${x.status}`); return x.json(); });
  promesa = Promise.all([j('paradas.json'), j('siniestros.json'), j('esquinas.json'), j('servicios.json'), j('poblacion.json'), j('eod.geojson'), j('venas.geojson')])
    .then(([p, s, e, sv, pb, eod, venas]) => ({ paradas: p.p, sin: s.c, anios: s.anios, esquinas: e.e, serv: sv, pob: pb.c, eod, venas }));
  promesa.catch(() => (promesa = null));
  return promesa;
}

/** distancia en metros (equirectangular, suficiente bajo 5 km) */
export function dist(a: [number, number], lon: number, lat: number) {
  const k = Math.cos((a[1] * Math.PI) / 180);
  return Math.hypot((lon - a[0]) * 111320 * k, (lat - a[1]) * 110540);
}
export function cerca<T extends any[]>(xs: T[], p: [number, number], r: number, ix = 0, iy = 1): (T & { d?: number })[] {
  const dLat = r / 110540, dLon = r / (111320 * Math.cos((p[1] * Math.PI) / 180));
  const out: any[] = [];
  for (const x of xs) {
    const lon = x[ix] as number, lat = x[iy] as number;
    if (Math.abs(lon - p[0]) > dLon || Math.abs(lat - p[1]) > dLat) continue;
    const d = dist(p, lon, lat); if (d <= r) { (x as any).d = d; out.push(x); }
  }
  return out;
}
export function masCercano<T extends any[]>(xs: T[], p: [number, number], rMax: number, ix = 0, iy = 1, filtro: (x: T) => boolean = () => true) {
  let best: T | null = null, bd = Infinity;
  for (const x of cerca(xs, p, rMax, ix, iy)) if (filtro(x) && (x as any).d < bd) { bd = (x as any).d; best = x; }
  return best ? { x: best, d: bd } : null;
}

/** punto en polígono (anillo exterior) para zonas EOD */
function enAnillo(pt: [number, number], ring: number[][]) {
  let ins = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}
export function zonaEod(fc: GeoJSON.FeatureCollection, pt: [number, number]): any | null {
  for (const f of fc.features) {
    const g: any = f.geometry; const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    for (const poly of polys) if (enAnillo(pt, poly[0])) return f.properties;
  }
  return null;
}

/** media hora (0..47) del escenario en hora de Chile continental */
export function slotDe(fecha: Date) {
  const s = fecha.toLocaleString('en-GB', { timeZone: 'America/Santiago', hour: '2-digit', minute: '2-digit', hour12: false });
  const [h, m] = s.split(':').map(Number);
  return Math.max(0, Math.min(47, (h % 24) * 2 + (m >= 30 ? 1 : 0)));
}
export const hhmm = (slot: number) => `${String(Math.floor(slot / 2)).padStart(2, '0')}:${slot % 2 ? '30' : '00'}`;
