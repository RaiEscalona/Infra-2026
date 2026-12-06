// Visual del módulo asamblea (estrato gente, rosa #f472b6): cada agente es un punto de luz en su comuna; al responder,
// un cubo de luz vuela en arco y se suma a la columna de apoyo o de rechazo de su comuna. Al pasar de A a B, los que
// cambian de opinión vuelan de una columna a la otra y las columnas se transforman con suavidad.
import type { Map as MLMap, GeoJSONSource } from 'maplibre-gl';
import * as turf from '../../geo';
import type { Agente } from './adaptador';

export type Postura = 0 | 1 | 2 | 3; // 0 sin responder, 1 a favor, 2 indeciso, 3 en contra
// F5b: colores que se distinguen (antes tres rosados): verde a favor, gris neutral, rojo en contra; rosado = aún sin opinión
export const COLOR = { favor: '#34d399', indeciso: '#cbd5e1', contra: '#f43f5e', sin: '#f9a8d4', chispa: '#ffffff' };
const COL_POST: Record<Exclude<Postura, 0>, string> = { 1: COLOR.favor, 2: COLOR.indeciso, 3: COLOR.contra };
const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
const S = ['asm-area', 'asm-pts', 'asm-cubos', 'asm-cols', 'asm-lbl'];

let map: MLMap;
let agentes: Agente[] = [];
const idx = new Map<number, number>();           // i → posición en `agentes`
let postura: Postura[] = [];
let flash: number[] = [];
let anclas = new Map<string, [number, number]>(); // cut → base de sus columnas
let lado = 40, hPor = 10;                         // m
const objetivo = new Map<string, number>();       // `${cut}|${p}` → n
const actual = new Map<string, number>();
interface Cubo { de: [number, number]; a: [number, number]; z0: number; z1: number; t0: number; dur: number; c: string; cut: string; p: Postura }
let cubos: Cubo[] = [];
const cola: (() => void)[] = [];
let raf = 0, ultimaCola = 0, ultimaPts = 0, ptsSucios = false;

export function init(m: MLMap) {
  map = m;
  const antes = m.getLayer('anchor-overlay') ? 'anchor-overlay' : undefined;
  for (const s of S) m.addSource(s, { type: 'geojson', data: EMPTY });
  m.addLayer({ id: 'asm-area', type: 'line', source: 'asm-area', layout: { visibility: 'none' },
    paint: { 'line-color': COLOR.favor, 'line-width': 1.6, 'line-opacity': 0.55, 'line-dasharray': [2, 2], 'line-blur': 0.6 } }, antes);
  m.addLayer({ id: 'asm-pt-halo', type: 'circle', source: 'asm-pts', layout: { visibility: 'none' },
    paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, ['+', 3.5, ['*', 6, ['get', 'f']]], 16, ['+', 11, ['*', 14, ['get', 'f']]]],
      'circle-color': ['get', 'c'], 'circle-blur': 1, 'circle-opacity': ['+', 0.12, ['*', 0.45, ['get', 'f']]], 'circle-pitch-alignment': 'map' } }, antes);
  m.addLayer({ id: 'asm-pt', type: 'circle', source: 'asm-pts', layout: { visibility: 'none' },
    paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 2.6, 16, 6], 'circle-color': ['get', 'c'],
      'circle-opacity': ['case', ['==', ['get', 'p'], 0], 0.55, 0.95], 'circle-stroke-color': '#0b0b10', 'circle-stroke-width': 1, 'circle-pitch-alignment': 'map' } }, antes);
  m.addLayer({ id: 'asm-cols', type: 'fill-extrusion', source: 'asm-cols', layout: { visibility: 'none' },
    paint: { 'fill-extrusion-color': ['get', 'c'], 'fill-extrusion-base': ['get', 'b'], 'fill-extrusion-height': ['get', 'h'],
      'fill-extrusion-opacity': 0.9, 'fill-extrusion-vertical-gradient': true } }, antes);
  m.addLayer({ id: 'asm-cubos', type: 'fill-extrusion', source: 'asm-cubos', layout: { visibility: 'none' },
    paint: { 'fill-extrusion-color': ['get', 'c'], 'fill-extrusion-base': ['get', 'b'], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': 0.95 } }, antes);
  m.addLayer({ id: 'asm-lbl', type: 'symbol', source: 'asm-lbl', layout: { visibility: 'none', 'text-field': ['get', 't'], 'text-font': ['Noto Sans Regular'],
      'text-size': 11.5, 'text-offset': [0, 1.3], 'text-anchor': 'top', 'text-allow-overlap': false },
    paint: { 'text-color': '#fce7f3', 'text-halo-color': '#1a0612', 'text-halo-width': 1.6 } });
}

export function visible(on: boolean) {
  for (const id of ['asm-area', 'asm-pt-halo', 'asm-pt', 'asm-cols', 'asm-cubos', 'asm-lbl']) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
}

const src = (s: string) => map.getSource(s) as GeoJSONSource | undefined;

export function area(f: any | null, radioKm: number) {
  src('asm-area')?.setData(f ? turf.featureCollection([f]) : EMPTY);
  lado = Math.max(18, Math.min(90, radioKm * 1000 * 0.035));
}

/** Pone a los agentes en el mapa (sin responder) y calcula la base de las columnas por comuna. */
export function ponerAgentes(a: Agente[], radioKm: number, centro?: [number, number]) {
  agentes = a; idx.clear(); a.forEach((x, k) => idx.set(x.i, k));
  postura = a.map(() => 0); flash = a.map(() => 0);
  anclas = new Map(); const acc = new Map<string, [number, number, number]>();
  for (const x of a) { const v = acc.get(x.cut) ?? [0, 0, 0]; v[0] += x.lon; v[1] += x.lat; v[2]++; acc.set(x.cut, v); }
  acc.forEach((v, cut) => anclas.set(cut, [v[0] / v[2], v[1] / v[2]]));
  separarAnclas(centro);
  const maxN = Math.max(1, ...[...acc.values()].map((v) => v[2]));
  hPor = Math.min(14, (radioKm * 1000 * 0.75) / maxN);
  objetivo.clear(); actual.clear(); cubos = []; cola.length = 0;
  // aparición escalonada: los puntos se encienden en ~700 ms
  const orden = a.map((_, k) => k).sort((p, q) => ((p * 7919) % 101) - ((q * 7919) % 101));
  orden.forEach((k, n) => { flash[k] = -1; setTimeout(() => { flash[k] = 1; ptsSucios = true; arrancar(); }, (n / orden.length) * 700); });
  dibujarPts(); dibujarCols(); arrancar();
}

/** Columnas de comunas vecinas no se pisan: se empujan si están a menos de 4 lados. */
function separarAnclas(centro?: [number, number]) {
  const arr = [...anclas.entries()];
  // el pilar de estratos del núcleo ocupa el centro de la selección: las columnas se corren hacia afuera
  if (centro) for (const e of arr) {
    const d = turf.distance(centro, e[1]) * 1000; const min = Math.max(260, lado * 7);
    if (d < min) { const b = d < 1 ? 0 : (Math.atan2(e[1][0] - centro[0], e[1][1] - centro[1]) * 180) / Math.PI; e[1] = turf.destination(centro, min / 1000, b).geometry.coordinates as [number, number]; }
  }
  for (let it = 0; it < 30; it++) for (let p = 0; p < arr.length; p++) for (let q = p + 1; q < arr.length; q++) {
    const d = turf.distance(arr[p][1], arr[q][1]) * 1000; const min = lado * 5;
    if (d >= min) continue;
    const dx = arr[q][1][0] - arr[p][1][0] || 1e-6, dy = arr[q][1][1] - arr[p][1][1];
    const k = ((min - d) / 2 / Math.max(d, 1)) * 0.5;
    arr[p][1] = [arr[p][1][0] - dx * k, arr[p][1][1] - dy * k]; arr[q][1] = [arr[q][1][0] + dx * k, arr[q][1][1] + dy * k];
  }
  anclas = new Map(arr);
}

const OFF: Record<Exclude<Postura, 0>, number> = { 1: 1.25, 2: 0, 3: -1.25 };
function centroCol(cut: string, p: Exclude<Postura, 0>): [number, number] {
  const a = anclas.get(cut)!; return turf.destination(a, (OFF[p] * lado) / 1000, 90).geometry.coordinates as [number, number];
}
const cuadro = (c: [number, number], l: number) => {
  const d = l / 2 / 1000; const n = turf.destination(c, d, 0).geometry.coordinates[1] - c[1]; const e = turf.destination(c, d, 90).geometry.coordinates[0] - c[0];
  return [[[c[0] - e, c[1] - n], [c[0] + e, c[1] - n], [c[0] + e, c[1] + n], [c[0] - e, c[1] + n], [c[0] - e, c[1] - n]]];
};

/** Registra una respuesta (postura nueva). Si el agente ya tenía otra, su cubo vuela de una columna a la otra. */
export function responder(i: number, p: Exclude<Postura, 0>) {
  const k = idx.get(i); if (k === undefined) return;
  const a = agentes[k];
  if (postura[k] === p && !cola.length) { flash[k] = 0.6; ptsSucios = true; arrancar(); return; }
  cola.push(() => {
    const ant = postura[k]; if (ant === p) return;
    postura[k] = p; flash[k] = 1; ptsSucios = true;
    const de: [number, number] = ant ? centroCol(a.cut, ant) : [a.lon, a.lat];
    if (ant) sumar(a.cut, ant, -1);
    const kk = `${a.cut}|${p}`; const z1 = (objetivo.get(kk) ?? 0) * hPor;
    cubos.push({ de, a: centroCol(a.cut, p), z0: ant ? (objetivo.get(`${a.cut}|${ant}`) ?? 0) * hPor : 0, z1, t0: performance.now(), dur: 900, c: COL_POST[p], cut: a.cut, p });
    objetivo.set(kk, (objetivo.get(kk) ?? 0) + 1); // se reserva el lugar; la columna sube cuando llega el cubo
  });
  arrancar();
}
function sumar(cut: string, p: Postura, d: number) { const kk = `${cut}|${p}`; objetivo.set(kk, Math.max(0, (objetivo.get(kk) ?? 0) + d)); }

/** Cambia de vista (A↔B) con todas las posturas de una vez: los que cambian vuelan (hasta 140), el resto se ajusta suave. */
export function vista(p: Map<number, Exclude<Postura, 0>>) {
  let vuelan = 0;
  agentes.forEach((a, k) => {
    const n = p.get(a.i); if (!n || n === postura[k]) return;
    if (vuelan++ < 140) responder(a.i, n);
    else { if (postura[k]) sumar(a.cut, postura[k], -1); postura[k] = n; sumar(a.cut, n, 1); ptsSucios = true; }
  });
  arrancar();
}

export function limpiar() {
  agentes = []; postura = []; flash = []; idx.clear(); anclas.clear(); objetivo.clear(); actual.clear(); cubos = []; cola.length = 0;
  for (const s of S) src(s)?.setData(EMPTY);
}

function dibujarPts() {
  src('asm-pts')?.setData({ type: 'FeatureCollection', features: agentes.map((a, k) => ({ type: 'Feature', properties: {
    i: a.i, p: postura[k], f: Math.max(0, flash[k]), c: postura[k] ? COL_POST[postura[k] as 1] : COLOR.sin }, geometry: { type: 'Point', coordinates: flash[k] < 0 ? [0, -89] : [a.lon, a.lat] } })) } as any);
}

function dibujarCols() {
  const feats: any[] = []; const lbl: any[] = [];
  anclas.forEach((_, cut) => {
    let tot = 0, fav = 0;
    for (const p of [1, 2, 3] as const) {
      const kk = `${cut}|${p}`; const h = actual.get(kk) ?? 0; tot += objetivo.get(kk) ?? 0; if (p === 1) fav = objetivo.get(kk) ?? 0;
      if (h < 0.05) continue;
      const g = cuadro(centroCol(cut, p), lado * (p === 2 ? 0.6 : 1));
      const top = h * hPor;
      feats.push({ type: 'Feature', properties: { b: 0, h: Math.max(0, top - 3), c: COL_POST[p] }, geometry: { type: 'Polygon', coordinates: g } });
      feats.push({ type: 'Feature', properties: { b: Math.max(0, top - 3), h: top, c: COLOR.chispa }, geometry: { type: 'Polygon', coordinates: g } });
    }
    if (tot) lbl.push({ type: 'Feature', properties: { t: `${agentes.find((a) => a.cut === cut)?.comuna ?? cut} · ${Math.round((fav / tot) * 100)} % a favor` }, geometry: { type: 'Point', coordinates: anclas.get(cut)! } });
  });
  src('asm-cols')?.setData({ type: 'FeatureCollection', features: feats } as any);
  src('asm-lbl')?.setData({ type: 'FeatureCollection', features: lbl } as any);
}

function arrancar() { if (!raf) raf = requestAnimationFrame(paso); }
let tPrev = 0;
function paso(now: number) {
  raf = 0; let vivo = false;
  const kSuave = 1 - Math.exp(-Math.min(500, now - (tPrev || now - 16)) / 220); tPrev = now; // suavizado por tiempo, no por cuadro
  // lanza cubos de la cola de a uno cada ~28 ms (los lotes llegan de a 20)
  if (cola.length && now - ultimaCola > 28) {
    // con pocos fps se lanzan varios por cuadro para no atrasarse respecto del flujo real
    const n = Math.min(40, Math.max(1, Math.floor((now - ultimaCola) / 28)));
    for (let k = 0; k < n && cola.length; k++) cola.shift()!();
    ultimaCola = now;
  }
  if (cola.length) vivo = true;
  // cubos en vuelo: arco que sube y baja sobre la columna
  const fc: any[] = []; const quedan: Cubo[] = [];
  for (const c of cubos) {
    const u = Math.min(1, (now - c.t0) / c.dur); const e = 1 - (1 - u) ** 3;
    const pos: [number, number] = [c.de[0] + (c.a[0] - c.de[0]) * e, c.de[1] + (c.a[1] - c.de[1]) * e];
    const z = c.z0 + (c.z1 - c.z0) * e + Math.sin(Math.PI * e) * (120 + lado * 2);
    const s = Math.max(8, lado * 0.32);
    fc.push({ type: 'Feature', properties: { b: z, h: z + s, c: c.c }, geometry: { type: 'Polygon', coordinates: cuadro(pos, s) } });
    if (u < 1) quedan.push(c); else { const kk = `${c.cut}|${c.p}`; actual.set(kk, actual.get(kk) ?? 0); }
  }
  const cambiaron = quedan.length !== cubos.length || cubos.length > 0;
  cubos = quedan; if (cubos.length) vivo = true;
  if (cambiaron) src('asm-cubos')?.setData({ type: 'FeatureCollection', features: fc } as any);
  // columnas: se acercan a su objetivo (contando solo los cubos que ya llegaron)
  let mov = false;
  const enVuelo = new Map<string, number>(); for (const c of cubos) enVuelo.set(`${c.cut}|${c.p}`, (enVuelo.get(`${c.cut}|${c.p}`) ?? 0) + 1);
  const claves = new Set([...objetivo.keys(), ...actual.keys()]);
  claves.forEach((kk) => {
    const meta = Math.max(0, (objetivo.get(kk) ?? 0) - (enVuelo.get(kk) ?? 0)); const h = actual.get(kk) ?? 0;
    if (Math.abs(meta - h) > 0.01) { actual.set(kk, h + (meta - h) * kSuave); mov = true; } else if (h !== meta) { actual.set(kk, meta); mov = true; }
  });
  if (mov) { dibujarCols(); vivo = true; }
  // destellos que se apagan
  let fl = false; for (let k = 0; k < flash.length; k++) if (flash[k] > 0) { flash[k] = Math.max(0, flash[k] - 0.025 * Math.max(1, kSuave / 0.07)); fl = true; }
  if (fl) ptsSucios = true;
  if (ptsSucios && now - ultimaPts > 60) { dibujarPts(); ptsSucios = false; ultimaPts = now; }
  if (fl || ptsSucios) vivo = true;
  if (vivo) arrancar();
}

/** Encuadre oblicuo para ver crecer las columnas. */
export function encuadrar(centro: [number, number], radioKm: number) {
  const z = Math.max(11.5, Math.min(15.2, 14.6 - Math.log2(Math.max(0.3, radioKm) / 0.6)));
  map.easeTo({ center: centro, zoom: z, pitch: 62, bearing: -18, duration: 1400 });
}

/** Conteo por postura (para la leyenda). */
export function conteo() { const n = [0, 0, 0, 0]; for (const p of postura) n[p]++; return { sin: n[0], favor: n[1], indeciso: n[2], contra: n[3], total: postura.length }; }
export const agenteDe = (i: number) => { const k = idx.get(i); return k === undefined ? undefined : { a: agentes[k], p: postura[k] }; };
