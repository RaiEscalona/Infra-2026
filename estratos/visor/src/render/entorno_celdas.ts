// R1 · entorno completo de la primera persona, independiente de lo que muestre el mapa. Antes el entorno salía de las teselas
// que el mapa tenía cargadas (querySourceFeatures): con la cámara lejos (z < 15) Overture trae pocas huellas y alrededor del
// observador quedaban 3 o 4 cajas. Aquí se leen TODOS los edificios en un radio (400–800 m) desde las celdas de 500 m de
// sector2050 (data/sim/sector2050/web/celdas/c<fila>_<col>.json.gz), en un Web Worker: descarga, gunzip, JSON y
// decodificación a metros locales fuera del hilo principal; vuelve en buffers transferibles.
import { lonlatAUtm } from '../sim/sector2050/utm';
import type { Edificio } from '../inmersion/entorno';

const CODIGO_WORKER = `
const Q = 1e6;
const USO = [[/resid|apart|house|detached|terrace|dormitory/, 0], [/commerc|retail|office|supermarket|hotel|kiosk|civic|government|public/, 1],
  [/industr|warehouse|manufact|factory|educat|school|univers|hospital|medical|religio|church|transport|outbuild|garage|shed|roof|parking/, 2]];
async function json(url) {
  const r = await fetch(url); if (!r.ok) return null; const b = await r.arrayBuffer(); const u = new Uint8Array(b);
  if (u[0] === 0x1f && u[1] === 0x8b) { const t = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); return JSON.parse(t); }
  return JSON.parse(new TextDecoder().decode(u));
}
onmessage = async (ev) => {
  const { base, ids, lon, lat, radio } = ev.data;
  const kx = 111320 * Math.cos(lat * Math.PI / 180), ky = 110540;
  const docs = await Promise.all(ids.map((id) => json(base + 'sim/sector2050/web/celdas/' + id + '.json.gz').catch(() => null)));
  const vistos = new Set(); const offs = [0]; const xy = []; const hs = []; const usos = [];
  for (const d of docs) {
    const v = d && d.edificio; if (!v || !v.length) continue;
    const n = v[0].length;
    for (let i = 0; i < n; i++) {
      const id = v[0][i]; if (vistos.has(id)) continue; vistos.add(id);
      const ax = v[1][i], ay = v[2][i]; const a = v[3][i]; if (!a || a.length < 6) continue;
      const cx = (ax / Q - lon) * kx, cy = (ay / Q - lat) * ky; if (cx * cx + cy * cy > radio * radio) continue;
      let x = 0, y = 0;
      for (let k = 0; k < a.length; k += 2) { x += a[k] + (k === 0 ? ax : 0); y += a[k + 1] + (k === 0 ? ay : 0); xy.push((x / Q - lon) * kx, (y / Q - lat) * ky); }
      offs.push(xy.length / 2);
      hs.push(Number(v[4][i]) || 6.4);
      const cls = String(v[6] ? v[6][i] ?? '' : '').toLowerCase(); let uso = 3; for (const [re, u] of USO) if (re.test(cls)) { uso = u; break; } usos.push(uso);
    }
  }
  const o = new Int32Array(offs), c = new Float32Array(xy), h = new Float32Array(hs), u = new Uint8Array(usos);
  postMessage({ o, c, h, u }, [o.buffer, c.buffer, h.buffer, u.buffer]);
};`;

let snapP: Promise<any> | null = null;
let worker: Worker | null = null;

/** Edificios en metros locales (x este, y norte) con origen en (lon, lat), hasta `radio` m. Promesa con plazo; [] si no hay datos. */
export async function edificiosCeldas(lon: number, lat: number, radio = 700, base = '/data/', plazoMs = 4000): Promise<Edificio[]> {
  snapP ??= fetch(base + 'sim/sector2050/web/snapshot.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const snap = await snapP; if (!snap?.grilla) return [];
  const g = snap.grilla; const [e, n] = lonlatAUtm([lon, lat]);
  const ids: string[] = [];
  for (let f = Math.floor((n - radio) / g.paso_m) - g.gy0; f <= Math.floor((n + radio) / g.paso_m) - g.gy0; f++)
    for (let c = Math.floor((e - radio) / g.paso_m) - g.gx0; c <= Math.floor((e + radio) / g.paso_m) - g.gx0; c++) { const id = `c${f}_${c}`; if (!snap.celdas || snap.celdas[id]) ids.push(id); }
  if (!ids.length) return [];
  worker ??= new Worker(URL.createObjectURL(new Blob([CODIGO_WORKER], { type: 'text/javascript' })));
  const w = worker;
  const r: any = await new Promise((res) => {
    const t = setTimeout(() => res(null), plazoMs);
    w.onmessage = (ev) => { clearTimeout(t); res(ev.data); };
    w.onerror = () => { clearTimeout(t); res(null); };
    w.postMessage({ base, ids, lon, lat, radio });
  });
  if (!r) return [];
  const out: Edificio[] = [];
  for (let i = 0; i < r.h.length; i++) {
    const ring: [number, number][] = []; for (let k = r.o[i]; k < r.o[i + 1]; k++) ring.push([r.c[k * 2], r.c[k * 2 + 1]]);
    out.push({ ring, holes: [], h: r.h[i], base: 0, uso: r.u[i] });
  }
  return out;
}
/** Precarga (snapshot y worker) en un momento ocioso. */
export function prepararCeldas(base = '/data/') {
  snapP ??= fetch(base + 'sim/sector2050/web/snapshot.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  worker ??= new Worker(URL.createObjectURL(new Blob([CODIGO_WORKER], { type: 'text/javascript' })));
}
