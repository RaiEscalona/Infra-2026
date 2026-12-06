// Cielo Común: cuánto cielo le deja la ciudad a la calle (SVF), cuánto sol (21 de junio y fecha del escenario), cuánta sombra agrega
// un proyecto a sus vecinos y qué estrellas reales se verían desde esa calle esa noche. Más la ficha de la Norma Lumínica DS 1/2022.
import type { GeoJSONSource, Map as MLMap } from 'maplibre-gl';
import type { ModuloSim, Contexto, Seleccion, Lectura } from '../contrato';
import * as turf from '../../geo';
import { sunPosition } from '../../geo';
import { proyector, indexar, dentro, gammaEn, arcoSolar, tsl, altAz, fechaLocal, DEG, type Obstaculo } from './calc';
import type { Pedido, Respuesta } from './horizonte.worker';
import { domoSvg, type EstrellaVista } from './cupula';
import { fichaNorma, fichaRefrescar, type ZonaNorma } from './norma';
import { entrarCielo } from './inmersion';
import { leyenda } from '../../leyenda';

const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
const LILA = '#a78bfa';
const CAPAS = ['cc-malla', 'cc-vecinos', 'cc-proy', 'cc-domo-cielo', 'cc-domo-tapado', 'cc-domo-sol', 'cc-domo-estrellas', 'cc-domo-halo'];
const R_DOMO = 70; // m: radio de la cúpula dibujada sobre el punto

// ---------------------------------------------------------------- estado
let worker: Worker | null = null;
let pedidoId = 0;
const pendientes = new Map<number, (r: Respuesta) => void>();
let catalogo: { estrellas: [number, number, number, number, string, string][]; lineas: Record<string, [number, number][]>; nombres_con: Record<string, string> } | null = null;
let norma: Map<string, ZonaNorma> | null = null;
let normaGeo: any = null;
let luzCom: Map<string, { dens: number; pct: number; comuna: string }> | null = null;
let panelEl: HTMLElement | null = null;
let activo = false;
let ultimo: { sel: Seleccion; res: Respuesta; extra: Extra } | null = null;
const cacheAB: Record<'A' | 'B', Resumen | null> = { A: null, B: null };
let cacheABKey = '';

interface Resumen { svf: number; sol21: number; solF: number; vis: number; perdidos?: number; afectados1h?: number; afectados2h?: number; maxPerdida?: number; altura: number; descr: string }
interface Extra {
  pt: [number, number]; estrellas: EstrellaVista[]; nocheTxt: string; fechaTxt: string; arco21: { h: number; az: number; alt: number }[]; arcoF: { h: number; az: number; alt: number }[];
  vis6: number; sobre6: number; visBr: number; sobreBr: number; crux: string; zona?: ZonaNorma; luz?: { dens: number; pct: number; comuna: string };
  nEdif: number; fuenteEdif: string; resumen: Resumen; vecinos?: { id: number; con: number; sin: number; f: any }[]; variante?: 'A' | 'B';
}

// ---------------------------------------------------------------- carga de datos
async function cargar(ctx: Contexto) {
  if (!catalogo) catalogo = await fetch(ctx.data('sim/cielo-comun/web/estrellas.json')).then((r) => r.json()).catch(() => null);
  if (!norma) {
    normaGeo = await fetch(ctx.data('cielo/web/norma_luminica_comunas.geojson')).then((r) => r.json()).catch(() => null);
    norma = new Map((normaGeo?.features ?? []).map((f: any) => [f.properties.cut, f.properties as ZonaNorma]));
  }
  if (!luzCom) {
    const g = await fetch(ctx.data('cielo/web/ntl_comunas.geojson')).then((r) => r.json()).catch(() => null);
    const arr = (g?.features ?? []).map((f: any) => ({ cut: f.properties.cut, comuna: f.properties.comuna, dens: (f.properties.sol_2024 ?? 0) / Math.max(0.01, f.properties.area_km2 ?? 1) }));
    const orden = arr.map((a: any) => a.dens).sort((a: number, b: number) => a - b);
    luzCom = new Map(arr.map((a: any) => [a.cut, { dens: a.dens, comuna: a.comuna, pct: orden.findIndex((v: number) => v >= a.dens) / Math.max(1, orden.length - 1) }]));
  }
}

function calcular(p: Pedido): Promise<Respuesta> {
  worker ??= new Worker(new URL('./horizonte.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (ev: MessageEvent<Respuesta>) => { const cb = pendientes.get(ev.data.id); pendientes.delete(ev.data.id); cb?.(ev.data); };
  return new Promise((res) => { pendientes.set(p.id, res); worker!.postMessage(p); });
}

// ---------------------------------------------------------------- edificios del barrio (teselas cargadas en el visor)
const FUENTES = [
  { src: 'bld-overture', layer: 'buildings', nombre: 'Overture + altura estimada (data/base)', h: (p: any) => Number(p?.height ?? (p?.num_floors ? p.num_floors * 3.2 : 6.4)) },
  { src: 'omt', layer: 'building', nombre: 'OSM · OpenFreeMap', h: (p: any) => Number(p?.render_height ?? 6) },
];
function edificiosCerca(map: MLMap, c: [number, number], radioM: number) {
  const pj = proyector(c[0], c[1]);
  for (const F of FUENTES) {
    if (!map.getSource(F.src)) continue;
    let feats: any[] = [];
    try { feats = map.querySourceFeatures(F.src, { sourceLayer: F.layer }); } catch { continue; }
    const vistos = new Set<string>(); const obs: (Obstaculo & { ring: number[][] })[] = [];
    for (const f of feats) {
      const g = f.geometry as any; if (!g) continue;
      const polys: number[][][][] = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
      for (const poly of polys) {
        const ring = poly[0]; if (!ring || ring.length < 4) continue;
        const [x0, y0] = pj.xy(ring[0][0], ring[0][1]);
        if (Math.abs(x0) > radioM + 80 || Math.abs(y0) > radioM + 80) continue;
        const k = `${ring[0][0].toFixed(7)},${ring[0][1].toFixed(7)},${ring.length}`; if (vistos.has(k)) continue; vistos.add(k);
        const h = F.h(f.properties); if (!(h > 0)) continue;
        const xy: number[] = []; for (const q of ring) { const [x, y] = pj.xy(q[0], q[1]); xy.push(x, y); }
        obs.push({ xy, h, id: obs.length, ring });
      }
    }
    if (obs.length > 5) return { obs, pj, fuente: F.nombre };
  }
  return { obs: [] as (Obstaculo & { ring: number[][] })[], pj, fuente: 'sin edificios cargados' };
}

/** Variante B (definida por este módulo): podio de 4 pisos en toda la huella + torre al 70 % lineal girada 30°, con la misma superficie edificada. */
function prismasProyecto(sel: Seleccion, pj: ReturnType<typeof proyector>): { prismas: Obstaculo[]; descr: string; altura: number; geo: any[] } {
  const P = sel.proyecto!; const ring = P.poligono.geometry.coordinates[0];
  const xy = ring.map((q) => pj.xy(q[0], q[1]));
  const xa = xy.slice(0, -1); const cx = xa.reduce((s, p) => s + p[0], 0) / xa.length, cy = xa.reduce((s, p) => s + p[1], 0) / xa.length;
  const plano = (pts: number[][]) => pts.flat();
  const geoDe = (pts: number[][], h: number, base = 0) => ({ type: 'Feature', properties: { h, b: base }, geometry: { type: 'Polygon', coordinates: [pts.map((p) => pj.ll(p[0], p[1]))] } });
  const pisos = Math.max(1, P.pisos || Math.round(P.altura / 3));
  const hp = P.altura / pisos;
  if (P.variante !== 'B' || pisos <= 5) return { prismas: [{ xy: plano(xy), h: P.altura, id: -1 }], descr: `${pisos} pisos · ${Math.round(P.altura)} m`, altura: P.altura, geo: [geoDe(xy, P.altura)] };
  const podio = 4, s = 0.7, rot = 30 * DEG;
  const torre = xy.map(([x, y]) => { const dx = (x - cx) * s, dy = (y - cy) * s; return [cx + dx * Math.cos(rot) - dy * Math.sin(rot), cy + dx * Math.sin(rot) + dy * Math.cos(rot)]; });
  const pisosTorre = Math.ceil((pisos - podio) / (s * s));
  const hTorre = (podio + pisosTorre) * hp;
  return {
    prismas: [{ xy: plano(xy), h: podio * hp, id: -1 }, { xy: plano(torre), h: hTorre, id: -2 }],
    descr: `B: podio ${podio} pisos + torre girada 30° al 49 % de la planta, ${podio + pisosTorre} pisos (${Math.round(hTorre)} m), misma superficie`,
    altura: hTorre, geo: [geoDe(xy, podio * hp), geoDe(torre, hTorre)],
  };
}

/** Punto de calle más cercano a c que no cae dentro de un edificio ni del proyecto. */
function puntoCalle(ix: ReturnType<typeof indexar>, x0: number, y0: number, desde = 0): [number, number] {
  if (desde === 0 && dentro(ix, x0, y0) < 0) return [x0, y0];
  // se parte por el sur: en el hemisferio sur la sombra de un edificio cae hacia el sur (lado que pierde sol)
  for (let r = Math.max(2, desde); r < desde + 120; r += 2) for (const a of [180, 165, 195, 150, 210, 135, 225, 120, 240, 105, 255, 90, 270, 75, 285, 60, 300, 45, 315, 30, 330, 15, 345, 0]) {
    const x = x0 + r * Math.sin(a * DEG), y = y0 + r * Math.cos(a * DEG);
    if (dentro(ix, x, y) < 0) return [x, y];
  }
  return [x0, y0];
}

// ---------------------------------------------------------------- estrellas
function nocheDe(fechaTxt: string, hora: number, lon: number, lat: number) {
  // si a la hora del escenario el Sol está sobre −12° (crepúsculo náutico), se usa la primera hora oscura desde las 21:00
  let h = hora; let d = fechaLocal(fechaTxt, h);
  if (sunPosition(d, lat, lon).alt > -12) {
    for (h = 21; h <= 23.75; h += 0.25) { d = fechaLocal(fechaTxt, h); if (sunPosition(d, lat, lon).alt <= -12) break; }
    h = Math.min(h, 23.75); d = fechaLocal(fechaTxt, h);
  }
  const hh = `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
  return { d, txt: `${fechaTxt} ${hh}` };
}

function estrellasVisibles(g: Float32Array, lon: number, lat: number, d: Date) {
  const out: EstrellaVista[] = []; if (!catalogo) return out;
  const lst = tsl(d, lon);
  catalogo.estrellas.forEach((s, i) => {
    const { alt, az } = altAz(s[0], s[1], lat, lst);
    if (alt <= 0) return;
    const tapada = alt * DEG <= gammaEn(g, az);
    out.push({ i, alt, az, v: s[2], k: s[3], nombre: s[4], con: s[5], tapada });
  });
  return out;
}

// ---------------------------------------------------------------- capas del mapa
function initCapas(map: MLMap) {
  for (const s of ['cc-malla', 'cc-vecinos', 'cc-proy', 'cc-domo', 'cc-domo-pts']) if (!map.getSource(s)) map.addSource(s, { type: 'geojson', data: EMPTY });
  const vis = { visibility: 'none' } as any;
  map.addLayer({ id: 'cc-malla', type: 'circle', source: 'cc-malla', layout: vis,
    paint: {
      'circle-radius': ['interpolate', ['exponential', 2], ['zoom'], 14, 2.2, 17, 9, 19, 30],
      'circle-color': ['case', ['has', 'dsol'],
        ['interpolate', ['linear'], ['get', 'dsol'], -4, '#7f1d1d', -2, '#ef4444', -1, '#f59e0b', -0.25, '#fde68a', 0, '#4c1d95'],
        ['interpolate', ['linear'], ['get', 'svf'], 0.1, '#1e1b4b', 0.35, '#4c1d95', 0.6, '#7c3aed', 0.8, LILA, 0.95, '#ede9fe']],
      'circle-opacity': 0.85, 'circle-blur': 0.55, 'circle-pitch-alignment': 'map',
    } }, 'anchor-overlay');
  map.addLayer({ id: 'cc-vecinos', type: 'fill-extrusion', source: 'cc-vecinos', layout: vis,
    paint: { 'fill-extrusion-color': ['interpolate', ['linear'], ['get', 'perdida'], 0.25, '#fde68a', 1, '#f59e0b', 2, '#ef4444', 4, '#7f1d1d'],
      'fill-extrusion-height': ['+', ['get', 'h'], 0.8], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.92 } }, 'anchor-overlay');
  map.addLayer({ id: 'cc-proy', type: 'fill-extrusion', source: 'cc-proy', layout: vis,
    paint: { 'fill-extrusion-color': LILA, 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': ['get', 'b'], 'fill-extrusion-opacity': 0.9 } }, 'anchor-overlay');
  const domo = (id: string, filtro: any, color: any, op: number) => map.addLayer({ id, type: 'fill-extrusion', source: 'cc-domo', layout: vis, filter: filtro,
    paint: { 'fill-extrusion-color': color, 'fill-extrusion-base': ['get', 'b'], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': op, 'fill-extrusion-vertical-gradient': false } } as any, 'anchor-overlay');
  domo('cc-domo-cielo', ['==', ['get', 't'], 'cielo'], ['interpolate', ['linear'], ['get', 'e'], 0, '#4c1d95', 45, '#7c3aed', 90, '#c4b5fd'], 0.2);
  domo('cc-domo-tapado', ['==', ['get', 't'], 'tapado'], '#2b2738', 0.72);
  domo('cc-domo-sol', ['==', ['get', 't'], 'sol'], ['get', 'c'], 0.95);
  domo('cc-domo-estrellas', ['==', ['get', 't'], 'estrella'], ['get', 'c'], 1);
  map.addLayer({ id: 'cc-domo-halo', type: 'circle', source: 'cc-domo-pts', layout: vis,
    paint: { 'circle-radius': ['interpolate', ['exponential', 2], ['zoom'], 14, 8, 18, 90], 'circle-color': LILA, 'circle-opacity': 0.22, 'circle-blur': 1, 'circle-pitch-alignment': 'map' } }, 'anchor-overlay');
}

let animDomo = 0;
function dibujarDomo(map: MLMap, ex: Extra, g: Float32Array) {
  const pj = proyector(ex.pt[0], ex.pt[1]);
  const celdas = (t: number) => {
    const R = R_DOMO * t; const f: any[] = [];
    const dAz = 10, dE = 6;
    for (let az = 0; az < 360; az += dAz) for (let e = 0; e < 90; e += dE) {
      const em = e + dE / 2, gm = gammaEn(g, az + dAz / 2) / DEG;
      const r0 = R * Math.cos((e + dE) * DEG), r1 = R * Math.cos(e * DEG);
      const a0 = (az + 0.6) * DEG, a1 = (az + dAz - 0.6) * DEG;
      const pts = [[r0, a0], [r1, a0], [r1, a1], [r0, a1], [r0, a0]].map(([r, a]) => pj.ll(r * Math.sin(a), r * Math.cos(a)));
      f.push({ type: 'Feature', properties: { t: em <= gm ? 'tapado' : 'cielo', e: em, b: R * Math.sin(e * DEG) + 0.15, h: R * Math.sin((e + dE) * DEG) - 0.15 }, geometry: { type: 'Polygon', coordinates: [pts] } });
    }
    const cubo = (alt: number, az: number, lado: number, props: any) => {
      const r = R * 1.04 * Math.cos(alt * DEG), x = r * Math.sin(az * DEG), y = r * Math.cos(az * DEG), z = R * 1.04 * Math.sin(alt * DEG);
      const s = lado / 2; const pts = [[x - s, y - s], [x + s, y - s], [x + s, y + s], [x - s, y + s], [x - s, y - s]].map(([a, b]) => pj.ll(a, b));
      f.push({ type: 'Feature', properties: { ...props, b: z - s, h: z + s }, geometry: { type: 'Polygon', coordinates: [pts] } });
    };
    for (const s of ex.arcoF.filter((_, i) => i % 2 === 0)) {
      const luz = s.alt * DEG > gammaEn(g, s.az);
      cubo(s.alt, s.az, 1.6 * t, { t: 'sol', c: luz ? '#fbbf24' : '#7c5a12' });
    }
    for (const s of ex.estrellas) {
      if (s.tapada || s.v > 4.5) continue;
      cubo(s.alt, s.az, Math.max(0.5, (2.2 - s.v * 0.35)) * t, { t: 'estrella', c: colorTemp(s.k) });
    }
    return f;
  };
  (map.getSource('cc-domo-pts') as GeoJSONSource)?.setData(turf.featureCollection([turf.point(ex.pt)]) as any);
  cancelAnimationFrame(animDomo); const t0 = performance.now();
  const paso = () => {
    const u = Math.min(1, (performance.now() - t0) / 700), t = 1 - (1 - u) ** 3;
    (map.getSource('cc-domo') as GeoJSONSource)?.setData(turf.featureCollection(celdas(Math.max(0.05, t))) as any);
    if (u < 1) animDomo = requestAnimationFrame(paso);
  };
  paso();
}

export function colorTemp(k: number): string {
  if (!k) return '#ffffff';
  if (k < 3700) return '#ffb46b'; if (k < 5000) return '#ffd9a8'; if (k < 6000) return '#fff4e0'; if (k < 7500) return '#f8f7ff'; if (k < 10000) return '#dfe7ff'; return '#b9ccff';
}

function setVis(map: MLMap, on: boolean) { for (const l of CAPAS) if (map.getLayer(l)) map.setLayoutProperty(l, 'visibility', on ? 'visible' : 'none'); }

// ---------------------------------------------------------------- lectura principal
let ultimaSel: Seleccion | null = null;
async function leer(ctx: Contexto, sel: Seleccion, interno = false): Promise<Lectura[]> {
  if (!interno) ultimaSel = sel;
  await cargar(ctx);
  const map = ctx.map; const esc = ctx.escenario() as any;
  const fechaTxt: string = esc.fechaTxt ?? new Date(esc.fecha).toISOString().slice(0, 10);
  const anio = Number(fechaTxt.slice(0, 4));
  const c = sel.punto;
  const { obs, pj, fuente } = edificiosCerca(map, c, 470);
  if (obs.length < 6) {
    if (panelEl) panelEl.innerHTML = `<div class="note">No hay edificios cargados alrededor de este punto. Acércate (zoom ≥ 15) a una zona urbana y vuelve a sondear.</div>`;
    return [{ estrato: 'cielo', etiqueta: 'Factor de cielo visible', valor: 'acércate', nivel: 0.05, confianza: 'modelado', fuente: 'Cielo Común', detalle: 'Se necesita zoom ≥ 15 para tener las alturas de los edificios del barrio.' }];
  }
  // proyecto: quitar edificios que reemplaza y armar sus prismas (A o B)
  let base = obs, proy: ReturnType<typeof prismasProyecto> | null = null;
  if (sel.tipo === 'proyecto' && sel.proyecto) {
    proy = prismasProyecto(sel, pj);
    const fp = sel.proyecto.poligono;
    base = obs.filter((o) => !turf.booleanPointInPolygon(turf.centroid({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [o.ring] } }), fp));
  }
  const ixBase = indexar(base);
  const ixTodo = proy ? indexar([...base, ...proy.prismas]) : ixBase;
  let principal: [number, number];
  if (proy) {
    const xy = proy.prismas[0].xy; let rmax = 0; for (let k = 0; k < xy.length; k += 2) rmax = Math.max(rmax, Math.hypot(xy[k], xy[k + 1]));
    principal = puntoCalle(ixTodo, 0, 0, rmax + 6);
  } else principal = puntoCalle(ixBase, 0, 0);
  const ptLL = pj.ll(principal[0], principal[1]);

  // fachadas de vecinos (solo proyecto): hasta 260 edificios en 220 m, 4–6 puntos a 1,5 m de cada fachada
  let vecinosPts: Pedido['vecinos'];
  if (proy) {
    const cand = base.map((o, i) => ({ o, i, d: Math.hypot(ixBase.cx[i], ixBase.cy[i]) })).filter((v) => v.d < 220).sort((a, b) => a.d - b.d).slice(0, 260);
    vecinosPts = cand.map(({ o, i }) => {
      const pts: number[] = []; const n = o.xy.length / 2 - 1; const step = Math.max(1, Math.floor(n / 6));
      for (let k = 0; k < n && pts.length < 12; k += step) {
        const ax = o.xy[2 * k], ay = o.xy[2 * k + 1], bx = o.xy[2 * k + 2], by = o.xy[2 * k + 3];
        const ex = bx - ax, ey = by - ay, L = Math.hypot(ex, ey); if (L < 2) continue;
        const mx = (ax + bx) / 2, my = (ay + by) / 2;
        let nx = ey / L, ny = -ex / L; // normal; se orienta hacia afuera del edificio
        if ((mx + nx - ixBase.cx[i]) ** 2 + (my + ny - ixBase.cy[i]) ** 2 < (mx - ixBase.cx[i]) ** 2 + (my - ixBase.cy[i]) ** 2) { nx = -nx; ny = -ny; }
        const px = mx + nx * 1.5, py = my + ny * 1.5;
        const dd = dentro(ixTodo, px, py); if (dd >= 0) continue;
        pts.push(px, py);
      }
      return { id: i, pts };
    }).filter((v) => v.pts.length);
  }
  const res = await calcular({
    id: ++pedidoId, lon: c[0], lat: c[1], obstaculos: base.map(({ xy, h, id }) => ({ xy, h, id })), proyecto: proy?.prismas,
    principal, malla: { paso: proy ? 9 : 8, radio: proy ? 170 : 130 }, vecinos: vecinosPts, fechas: [`${anio}-06-21`, fechaTxt],
  });
  if (res.id !== pedidoId) return []; // llegó una lectura más nueva mientras se calculaba
  const g = Float32Array.from(res.principal.g);

  // estrellas esa noche
  const noche = nocheDe(fechaTxt, esc.hora ?? 22, ptLL[0], ptLL[1]);
  const estrellas = estrellasVisibles(g, ptLL[0], ptLL[1], noche.d);
  const sobre6 = estrellas.filter((s) => s.v <= 6).length, vis6 = estrellas.filter((s) => s.v <= 6 && !s.tapada).length;
  const sobreBr = estrellas.filter((s) => s.v <= 2).length, visBr = estrellas.filter((s) => s.v <= 2 && !s.tapada).length;
  const cr = estrellas.filter((s) => s.con === 'Cru' && s.v <= 3);
  const crux = !cr.length ? 'bajo el horizonte' : cr.every((s) => !s.tapada) ? 'visible' : cr.every((s) => s.tapada) ? 'tapada por edificios' : 'tapada en parte';

  const cut = sel.cut;
  let zona = cut ? norma?.get(cut) : undefined;
  if (!zona && normaGeo) zona = normaGeo.features.find((f: any) => turf.booleanPointInPolygon(c, f))?.properties;
  const luz = zona ? luzCom?.get(zona.cut) : cut ? luzCom?.get(cut) : undefined;

  // vecinos con horas perdidas
  let vecinos: Extra['vecinos'];
  if (proy && res.vecinos) {
    vecinos = res.vecinos.map((v) => ({ ...v, f: { type: 'Feature', properties: { h: base[v.id].h, perdida: Math.max(0, v.sin - v.con) }, geometry: { type: 'Polygon', coordinates: [base[v.id].ring] } } }));
  }
  const perd = (vecinos ?? []).map((v) => v.sin - v.con);
  const resumen: Resumen = {
    svf: res.principal.svf, sol21: res.principal.sol[0], solF: res.principal.sol[1], vis: vis6, altura: proy?.altura ?? 0, descr: proy?.descr ?? '',
    afectados1h: perd.filter((x) => x >= 1).length, afectados2h: perd.filter((x) => x >= 2).length, maxPerdida: perd.length ? Math.max(...perd) : 0,
    perdidos: res.principal.solSin ? res.principal.solSin[0] - res.principal.sol[0] : undefined,
  };
  if (proy && sel.proyecto) {
    const key = JSON.stringify([sel.proyecto.poligono.geometry.coordinates, sel.proyecto.altura, sel.proyecto.pisos, fechaTxt]);
    if (key !== cacheABKey) { cacheAB.A = cacheAB.B = null; cacheABKey = key; }
    cacheAB[sel.proyecto.variante ?? 'A'] = resumen;
  }
  const extra: Extra = {
    pt: ptLL, estrellas, nocheTxt: noche.txt, fechaTxt, arco21: arcoSolar(ptLL[0], ptLL[1], `${anio}-06-21`, 20), arcoF: arcoSolar(ptLL[0], ptLL[1], fechaTxt, 20),
    vis6, sobre6, visBr, sobreBr, crux, zona, luz, nEdif: base.length, fuenteEdif: fuente, resumen, vecinos, variante: sel.proyecto?.variante,
  };
  ultimo = { sel, res, extra };
  if (activo) leyendaCC();

  // visual en el mapa
  const mallaF = res.malla.map((m) => { const [lo, la] = pj.ll(m.x, m.y); const p: any = { svf: m.svf, sol: m.sol }; if (m.dsol !== undefined) p.dsol = m.dsol; return turf.point([lo, la], p); });
  (map.getSource('cc-malla') as GeoJSONSource)?.setData(turf.featureCollection(mallaF) as any);
  (map.getSource('cc-vecinos') as GeoJSONSource)?.setData(turf.featureCollection((vecinos ?? []).filter((v) => v.sin - v.con >= 0.25).map((v) => v.f)) as any);
  (map.getSource('cc-proy') as GeoJSONSource)?.setData(turf.featureCollection(proy ? proy.geo.map((f, i) => (i === 1 ? { ...f, properties: { ...f.properties, b: f.properties.b + 0.01 } } : f)) : []) as any);
  dibujarDomo(map, extra, g);
  if (activo) setVis(map, true);
  renderPanel(extra, res, g);

  // lecturas para la columna
  const conf = 'modelado' as const;
  const fEd = `${fuente}; horizonte por trazado de rayos (${res.principal.g.length} azimuts)`;
  const L: Lectura[] = [
    { estrato: 'cielo', etiqueta: 'Factor de cielo visible (SVF)', valor: res.principal.svf.toFixed(2), nivel: res.principal.svf, confianza: conf, fuente: fEd,
      detalle: `${Math.round(res.principal.svf * 100)} % del cielo llega a la calle${res.principal.svfSin !== undefined ? ` (sin el proyecto: ${Math.round(res.principal.svfSin * 100)} %)` : ''}.` },
    { estrato: 'cielo', etiqueta: 'Sol directo el 21 de junio', valor: res.principal.sol[0].toFixed(1), unidad: 'h', nivel: Math.min(1, res.principal.sol[0] / 9.8), confianza: conf, fuente: 'Posición solar NOAA + horizonte urbano',
      detalle: res.principal.solSin ? `Sin el proyecto: ${res.principal.solSin[0].toFixed(1)} h. No incluye la cordillera ni árboles.` : 'Día más corto del año. No incluye la cordillera ni árboles.' },
    { estrato: 'cielo', etiqueta: `Sol directo el ${fechaTxt.slice(8, 10)}-${fechaTxt.slice(5, 7)}`, valor: res.principal.sol[1].toFixed(1), unidad: 'h', nivel: Math.min(1, res.principal.sol[1] / 14.5), confianza: conf, fuente: 'Posición solar NOAA + horizonte urbano' },
    { estrato: 'cielo', etiqueta: 'Estrellas no tapadas por edificios', valor: `${vis6} de ${sobre6}`, nivel: sobre6 ? vis6 / sobre6 : 0, confianza: conf, fuente: 'Yale Bright Star Catalogue (V ≤ 6)',
      detalle: `${noche.txt}: estrellas a ojo desnudo bajo cielo oscuro que los edificios no tapan. Cruz del Sur: ${crux}. Con el brillo del cielo urbano se ven muchas menos (solo cualitativo).` },
  ];
  if (proy) L.push({ estrato: 'ciudad', etiqueta: 'Vecinos que pierden ≥ 1 h de sol (21-jun)', valor: resumen.afectados1h ?? 0, unidad: 'edif.', nivel: Math.min(1, (resumen.afectados1h ?? 0) / 40), confianza: conf,
    fuente: 'Fachadas de edificios en 220 m, con y sin proyecto', detalle: `${resumen.afectados2h} pierden ≥ 2 h; máximo ${(resumen.maxPerdida ?? 0).toFixed(1)} h. ${proy.descr}.` });
  else L.push({ estrato: 'ciudad', etiqueta: 'Ángulo medio del horizonte urbano', valor: (res.principal.g.reduce((s, x) => s + x, 0) / res.principal.g.length / DEG).toFixed(0), unidad: '°', nivel: Math.min(1, res.principal.g.reduce((s, x) => s + x, 0) / res.principal.g.length / DEG / 45), confianza: conf, fuente: fEd });
  if (zona) L.push({ estrato: 'luz', etiqueta: 'Norma Lumínica: zona', valor: etiquetaZona(zona), nivel: zona.area_astronomica ? 1 : zona.zona_norma === 'resto_pais' ? 0.35 : 0.7, confianza: 'medido', fuente: 'DS 1/2022 MMA; DS 2/2023 MinCiencia; Res. Ex. 455/2024 MMA',
    detalle: zona.area_astronomica || zona.zona_norma !== 'resto_pais' ? 'Área de Protección Especial: TCC ≤ 2.200 K y fachadas ≤ 5 cd/m².' : 'Resto del país: TCC ≤ 2.700 K y fachadas ≤ 10 cd/m².' });
  if (luz) L.push({ estrato: 'luz', etiqueta: 'Luz nocturna de la comuna (percentil país)', valor: Math.round(luz.pct * 100), unidad: 'pct', nivel: luz.pct, confianza: 'medido', fuente: 'Luces nocturnas armonizadas DMSP–VIIRS 2024 (Li et al. 2020)',
    detalle: `Suma de luz por km² en ${luz.comuna}. Más luz = cielo más brillante y menos estrellas (relación cualitativa).` });
  return L;
}

export const etiquetaZona = (z: ZonaNorma) => z.area_astronomica ? `Área astronómica${z.subzona?.includes('<100') ? ' (< 100 km)' : ''}` : z.zona_norma === 'resto_pais' ? 'Resto del país' : 'Protección biodiversidad';

// ---------------------------------------------------------------- panel
function renderPanel(ex: Extra, res: Respuesta, g: Float32Array) {
  if (!panelEl) return;
  const r = res.principal; const f1 = (x: number) => x.toFixed(1).replace('.', ',');
  const card = (lbl: string, v: string, sub = '') => `<div class="cc-card"><div class="cc-v mono">${v}</div><div class="cc-l">${lbl}</div>${sub ? `<div class="cc-s">${sub}</div>` : ''}</div>`;
  const sinTxt = (a?: number, fmt = f1) => (a === undefined ? '' : `sin proyecto ${fmt(a)}`);
  let ab = '';
  if (ex.vecinos) {
    const A = cacheAB.A, B = cacheAB.B; const fila = (n: string, k: (x: Resumen) => string) => `<tr><td>${n}</td><td>${A ? k(A) : '—'}</td><td>${B ? k(B) : '—'}</td></tr>`;
    const top = [...ex.vecinos].map((v) => ({ ...v, p: v.sin - v.con })).filter((v) => v.p >= 0.25).sort((a, b) => b.p - a.p);
    const bins = [0.25, 1, 2, 3, 99]; const hist = bins.slice(0, -1).map((b, i) => top.filter((v) => v.p >= b && v.p < bins[i + 1]).length);
    ab = `<div class="sec">Sombra que agrega el proyecto · 21 de junio</div>
      <div class="note">${ex.resumen.descr}. Horas de sol perdidas en las fachadas de ${ex.vecinos.length} edificios vecinos (promedio de 4–6 puntos a 1,5 m de cada fachada, a 1,6 m del suelo).</div>
      <div class="cc-hist">${hist.map((n, i) => `<div><b class="mono">${n}</b><span>${['¼–1 h', '1–2 h', '2–3 h', '≥ 3 h'][i]}</span><i style="height:${Math.min(60, n * 3)}px;background:${['#fde68a', '#f59e0b', '#ef4444', '#7f1d1d'][i]}"></i></div>`).join('')}</div>
      <div class="sec">Variante A vs B <small>(cambia A/B en la barra global)</small></div>
      <table class="cc-ab"><tr><th></th><th>A</th><th>B</th></tr>
      ${fila('Pisos y forma', (x) => x.descr.replace(/^B: /, ''))}
      ${fila('SVF en la calle', (x) => x.svf.toFixed(2))}
      ${fila('Sol 21-jun en la calle', (x) => f1(x.sol21) + ' h')}
      ${fila('Vecinos −1 h de sol', (x) => String(x.afectados1h))}
      ${fila('Vecinos −2 h de sol', (x) => String(x.afectados2h))}
      ${fila('Pérdida máxima', (x) => f1(x.maxPerdida ?? 0) + ' h')}
      ${fila('Estrellas no tapadas', (x) => String(x.vis))}</table>`;
  }
  const brillantes = ex.estrellas.filter((s) => s.v <= 1.6 && s.nombre).sort((a, b) => a.v - b.v).slice(0, 10);
  panelEl.innerHTML = `
    <div class="cc-grid">
      ${card('cielo visible (SVF)', r.svf.toFixed(2), sinTxt(r.svfSin, (x) => x.toFixed(2)))}
      ${card('h de sol 21-jun', f1(r.sol[0]), sinTxt(r.solSin?.[0]))}
      ${card(`h de sol ${ex.fechaTxt.slice(8, 10)}-${ex.fechaTxt.slice(5, 7)}`, f1(r.sol[1]), sinTxt(r.solSin?.[1]))}
      ${card('estrellas no tapadas', `${ex.vis6}<small>/${ex.sobre6}</small>`, `Cruz del Sur: ${ex.crux}`)}
    </div>
    <div class="sec">La cúpula de cielo desde la calle <small>${ex.nocheTxt}</small></div>
    ${domoSvg(g, ex.arco21, ex.arcoF, ex.estrellas, catalogo?.lineas ?? {}, catalogo?.nombres_con ?? {}, ex.fechaTxt)}
    <div class="note">Ojo de pez mirando hacia arriba (norte arriba, este a la izquierda; centro = cenit). Gris: lo que tapan los edificios.
      Ámbar: arco del Sol el 21-jun (continuo) y en la fecha del escenario (punteado). Estrellas reales del catálogo Yale (V ≤ 6), tamaño según brillo;
      las tapadas se muestran como cruces tenues.</div>
    <ul class="lst">${brillantes.map((s) => `<li><span>${s.tapada ? '◌' : '✦'} ${s.nombre}</span><b>${s.tapada ? 'tapada' : `${Math.round(s.alt)}° alt.`}</b></li>`).join('')}</ul>
    <div class="note">Brillo del cielo: ${ex.luz ? `la comuna está en el percentil ${Math.round(ex.luz.pct * 100)} de luz nocturna del país.` : 'sin dato comunal.'}
      Bajo un cielo urbano iluminado solo se distinguen las estrellas más brillantes; no se convierte el brillo a magnitud límite porque esa conversión
      no está verificada (Crumey 2014 propone un modelo; pendiente calibrar con Globe at Night). Por eso el conteo es de lo que tapan los edificios.</div>
    ${ab}
    ${fichaNorma(ex.zona)}
    <div class="note mono" style="opacity:.7">${ex.nEdif} edificios · ${ex.fuenteEdif} · ${res.malla.length} puntos de calle · ${res.ms} ms en Web Worker</div>`;
  panelEl.querySelectorAll<HTMLInputElement>('.dsn input').forEach((i) => (i.oninput = () => fichaRefrescar(panelEl!, ex.zona)));
  fichaRefrescar(panelEl, ex.zona);
}

// ---------------------------------------------------------------- módulo
const modulo: ModuloSim = {
  id: 'cielo-comun', nombre: 'Cielo Común', orden: 10,
  pregunta: '¿Cuánto cielo, sol y estrellas le deja la ciudad (o este proyecto) a la calle, y cumple la Norma Lumínica?',
  estratos: ['cielo', 'ciudad', 'luz'],
  ciencia: {
    metodo: 'Horizonte urbano γ(φ) por trazado de rayos 2D contra las huellas extruidas de los edificios cargados (180 azimuts en el punto, 36 en la malla y fachadas; ojo a 1,6 m; alcance 450/220 m). '
      + 'SVF = 1 − (1/n)·Σ sin²γ_i (observador en plano horizontal, cielo isótropo). Horas de sol = Σ Δt·[h_sol > γ(az_sol)] cada 10 min con la posición solar NOAA simplificada. '
      + 'Sombra del proyecto: diferencia de horas de sol del 21-jun en puntos de fachada vecinos con y sin el proyecto. '
      + 'Estrellas: catálogo Yale BSC5 (J2000) a altura/azimut por tiempo sidéreo local; visible si h > γ(az). El brillo de cielo urbano se muestra solo cualitativo. '
      + 'Norma Lumínica: artículos 5–9 y 11 del DS 1/2022 MMA según la zona de la comuna.',
    refs: [
      'Johnson, G. T. & Watson, I. D. (1984). The determination of view-factors in urban canyons. J. Climate Appl. Meteor. 23:329–335. doi:10.1175/1520-0450(1984)023<0329:TDOVFI>2.0.CO;2',
      'Zakšek, K., Oštir, K. & Kokalj, Ž. (2011). Sky-View Factor as a relief visualization technique. Remote Sensing 3(2):398–415. doi:10.3390/rs3020398',
      'Oke, T. R. (1981). Canyon geometry and the nocturnal urban heat island. J. Climatology 1:237–254. doi:10.1002/joc.3370010304 (contexto; no se muestran °C)',
      'NOAA Global Monitoring Laboratory. Solar position calculator (algoritmo de Meeus). https://gml.noaa.gov/grad/solcalc/',
      'Hoffleit, D. & Warren, W. H. (1991). The Bright Star Catalogue, 5th rev. ed. VizieR V/50. https://cdsarc.cds.unistra.fr/viz-bin/cat/V/50',
      'Stellarium, cultura celeste "modern" (figuras de constelaciones). https://github.com/Stellarium/stellarium/tree/master/skycultures/modern',
      'Crumey, A. (2014). Human contrast threshold and astronomical visibility. MNRAS 442:2600–2619. doi:10.1093/mnras/stu992 (no aplicado: conversión pendiente)',
      'Li, X., Zhou, Y., Zhao, M. & Zhao, X. (2020). A harmonized global nighttime light dataset 1992–2018. Scientific Data 7:168. doi:10.1038/s41597-020-0510-y',
      'Ministerio del Medio Ambiente (2023). DS N° 1/2022, norma de emisión de luminosidad artificial. Diario Oficial 18-10-2023, CVE 2391423.',
      'Ministerio de Ciencia (2023). DS N° 2/2023, Áreas con valor científico para la observación astronómica; Res. Ex. 455/2024 MMA (comunas a más y menos de 100 km).',
    ],
  },
  async init(ctx) {
    initCapas(ctx.map);
    panelEl = ctx.panel('Cielo Común · cielo, sol y estrellas desde la calle');
    panelEl.innerHTML = `<div class="note">Sondea una calle (zoom ≥ 15) o dibuja un proyecto para ver su cielo y su sol.</div>
      <div class="ctlrow"><button type="button" id="cc-ir">Ir a Providencia</button></div>${fichaNorma(undefined)}`;
    // la cámara es del usuario: solo se mueve con este botón
    const ir = panelEl.querySelector<HTMLButtonElement>('#cc-ir');
    if (ir) ir.onclick = () => ctx.map.easeTo({ center: [-70.6106, -33.4245], zoom: 16.4, pitch: 62, bearing: -25, duration: 1600 });
    estilo();
    ctx.alCambiarEscenario(() => {
      // fecha/hora: re-dibuja estrellas y arco solar sin recalcular el horizonte (barato); A/B se recalcula vía el núcleo
      if (!ultimo || !activo) return;
      clearTimeout(tEsc); tEsc = setTimeout(() => { if (ultimaSel) leer(ctx, ultimaSel, true).catch(console.error); }, 450);
    });
  },
  activar(ctx, on) {
    activo = on; setVis(ctx.map, on && !!ultimo);
    if (on) leyendaCC();
    // datos (estrellas, norma, luz) se cargan al primer uso; leer() también los pide bajo demanda
    if (on) cargar(ctx).catch(() => {});
  },
  leer,
  /** Inmersión: pararse en la calle y mirar el cielo de esa noche (ver ./inmersion.ts y src/inmersion/README.md). */
  entrar: (ctx, sel) => entrarCielo(ctx, sel),
};
let tEsc: any;
/** F9: leyenda común de Cielo Común. */
function leyendaCC() {
  const r = ultimo?.extra.resumen;
  leyenda({ dueno: 'cielo-comun', titulo: 'Cielo Común · cielo y sol que quedan',
    explica: 'Cada punto del suelo se colorea por cuánto cielo se ve desde ahí (lila claro = cielo abierto). Con un proyecto, el rojo muestra horas de sol que pierde el vecino.',
    seleccion: r ? { etiqueta: 'Cielo visible en tu punto', valor: `${Math.round(r.svf * 100)} %`, color: LILA } : undefined,
    escala: { titulo: 'Cielo visible (factor de vista del cielo)', colores: ['#1e1b4b', '#4c1d95', '#7c3aed', LILA, '#ede9fe'], min: '10 %', max: '95 %' },
    items: [{ color: '#f59e0b', etiqueta: 'Vecino que pierde 1 h de sol', forma: 'cuadro' }, { color: '#ef4444', etiqueta: 'Pierde 2 h o más', forma: 'cuadro' }, { color: LILA, etiqueta: 'Tu proyecto', forma: 'cuadro' }],
    nota: r ? 'La cúpula sobre tu punto muestra el cielo tapado (gris), el arco del sol y las estrellas.' : 'Haz clic en el mapa para calcular el cielo de un punto.' });
}

function estilo() {
  if (document.getElementById('cc-style')) return;
  const s = document.createElement('style'); s.id = 'cc-style';
  s.textContent = `
  .cc-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:6px 0 10px}
  .cc-card{background:rgba(167,139,250,.08);border:1px solid rgba(167,139,250,.25);border-radius:8px;padding:7px 9px}
  .cc-v{font-size:20px;color:#ede9fe;line-height:1.1}.cc-v small{font-size:12px;color:#a8a3b8}
  .cc-l{font-size:11px;color:#c4b5fd}.cc-s{font-size:10.5px;color:#8f8a9e;margin-top:2px}
  .cc-domo{width:100%;height:auto;display:block;margin:4px 0}
  .cc-domo .st{transition:opacity .6s ease-out}
  .cc-hist{display:flex;gap:8px;align-items:flex-end;margin:6px 0 10px}.cc-hist div{flex:1;display:flex;flex-direction:column-reverse;align-items:center;gap:2px}
  .cc-hist i{display:block;width:100%;border-radius:3px 3px 0 0;min-height:2px}.cc-hist span{font-size:10px;color:#a8a3b8}
  .cc-ab{width:100%;border-collapse:collapse;font-size:11.5px;margin:4px 0 10px}.cc-ab td,.cc-ab th{padding:3px 4px;border-bottom:1px solid rgba(255,255,255,.07);text-align:left}
  .cc-ab th{color:#c4b5fd;font-family:'IBM Plex Mono',monospace}
  .dsn{list-style:none;padding:0;margin:4px 0}.dsn li{display:flex;gap:8px;padding:5px 0;border-bottom:1px solid rgba(255,255,255,.06);font-size:11.5px;align-items:flex-start}
  .dsn li .ok{width:18px;flex:none;text-align:center;font-weight:700}.dsn li small{display:block;color:#8f8a9e;font-size:10.5px}
  .dsn input{width:62px;background:#15131c;border:1px solid #3b3550;color:#eee;border-radius:4px;padding:1px 4px;font:inherit}
  .dsn .si{color:#4ade80}.dsn .no{color:#f87171}.dsn .na{color:#6b6878}`;
  document.head.appendChild(s);
}

export default modulo;
