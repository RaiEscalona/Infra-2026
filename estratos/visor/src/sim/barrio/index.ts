// Módulo barrio: impacto de un proyecto en su barrio — transporte (carga vs oferta), seguridad vial, servicios vs estándares SIEDU,
// y quién llega y cómo (EOD 2012). Porta scripts/movilidad/06_impacto_barrio.py al navegador sobre capas de data/sim/barrio/web/.
import maplibregl, { type GeoJSONSource, type Map as MLMap } from 'maplibre-gl';
import * as turf from '../../geo';
import { esc } from '../../datalayers';
import type { Contexto, Lectura, ModuloSim, Seleccion } from '../contrato';
import { cargar, cerca, dist, masCercano, zonaEod, slotDe, hhmm, type Datos, type Parada } from './datos';
import { modoAnalisis, ponerCartel, quitarCartel, marcarSeleccion, quitarMarca, centrarEn, nombreSel, type Cartel } from '../_f5a/vista';
import { isocrona } from './isocrona';
import { ESTANDARES, TASAS, REFS, viajesProyecto } from './norma';

const CIUDAD = '#e5e7eb', GENTE = '#f472b6', SUELO = '#84cc16', LILA = '#a78bfa', ROJO = '#ef4444', BICI = '#38bdf8';
const RAMPA_COL = ['#52525b', '#a1a1aa', '#e5e7eb', '#f9a8d4', GENTE];
const RAMPA_VENA: any = ['interpolate', ['linear'], ['get', 'k'], 0, RAMPA_COL[0], 0.35, RAMPA_COL[1], 0.6, RAMPA_COL[2], 0.85, RAMPA_COL[3], 1, RAMPA_COL[4]];
const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
const PROXY = 'http://127.0.0.1:8788'; // scripts/movilidad/proxy_tiempo_real.py --port 8788 (8787 lo usa What If)
const GBFS = 'https://santiago.publicbikesystem.net/customer/gbfs/v2/en';
const CAPAS = ['ba-anillos', 'ba-anillos-l', 'ba-iso-red', 'ba-iso-glow', 'ba-iso-core', 'ba-vena-glow', 'ba-vena-core', 'ba-serv', 'ba-serv-l',
  'ba-esq-halo', 'ba-esq', 'ba-bici', 'ba-par-pulso', 'ba-par', 'ba-par-l'];

const st = {
  d: null as Datos | null, on: false, slot: 17, raf: 0, sel: null as [number, number] | null,
  venas: EMPTY as GeoJSON.FeatureCollection, paradasSel: [] as Parada[],
  venasP: null as [number, number] | null, venasSel: [] as any[], pop: null as maplibregl.Popup | null,
  ultSel: null as Seleccion | null, ultEl: null as HTMLElement | null, ctx: null as Contexto | null, token: 0,
};
// tiempo real de buses: el proxy local (scripts/movilidad/proxy_tiempo_real.py) no existe en la demo; si falla una vez no se reintenta
let proxyOk: boolean | null = null;
const fmt = (n: number, dd = 0) => (Number.isFinite(n) ? n : 0).toLocaleString('es-CL', { maximumFractionDigits: dd, minimumFractionDigits: dd });
const src = (m: MLMap, id: string) => m.getSource(id) as GeoJSONSource | undefined;

// ------------------------------------------------------------------ capas
// Todo lo dibujado es del barrio de la selección (1 km) y tiene tooltip; los anillos son decorativos (rotulados).
const R_BARRIO = 1000;
const SALUD_MAPA = /CESFAM|CECOSF|SAPU|SAR\)|Hospital|Posta|Consultorio|SUR\)|COSAM/;
function capas(map: MLMap) {
  for (const s of ['ba-venas', 'ba-par', 'ba-esq', 'ba-iso', 'ba-iso-red', 'ba-anillos', 'ba-serv', 'ba-bici']) map.addSource(s, { type: 'geojson', data: EMPTY });
  const none = { visibility: 'none' as const };
  const lc = { ...none, 'line-cap': 'round' as const, 'line-join': 'round' as const };
  // venas: carga relativa de la línea en la media hora del escenario (k = fracción del máximo del día)
  map.addLayer({ id: 'ba-vena-glow', type: 'line', source: 'ba-venas', layout: lc,
    paint: { 'line-color': RAMPA_VENA, 'line-width': ['case', ['==', ['get', 'modo'], 'bus'], 6, ['+', 8, ['*', 14, ['get', 'k']]]], 'line-blur': 6, 'line-opacity': 0.4 } }, 'anchor-overlay');
  map.addLayer({ id: 'ba-vena-core', type: 'line', source: 'ba-venas', layout: lc,
    paint: { 'line-color': RAMPA_VENA, 'line-width': ['case', ['==', ['get', 'modo'], 'bus'], 1.6, ['+', 2.5, ['*', 3, ['get', 'k']]]],
      'line-opacity': ['case', ['==', ['get', 'modo'], 'bus'], 0.5, 0.95] } }, 'anchor-overlay');
  // paraderos (bus) y estaciones (Metro/tren) del barrio: tamaño ∝ subidas en la media hora del escenario
  map.addLayer({ id: 'ba-par', type: 'circle', source: 'ba-par', layout: none,
    paint: { 'circle-radius': ['case', ['>=', ['get', 'm'], 1], 9, ['interpolate', ['linear'], ['sqrt', ['get', 's']], 0, 3, 10, 6, 40, 13]],
      'circle-color': ['case', ['>=', ['get', 'm'], 1], '#fafafa', GENTE], 'circle-opacity': ['case', ['>=', ['get', 'm'], 1], 1, 0.8],
      'circle-stroke-color': ['case', ['>=', ['get', 'm'], 1], '#18181b', '#500724'], 'circle-stroke-width': ['case', ['>=', ['get', 'm'], 1], 3, 1], 'circle-pitch-alignment': 'map' } }, 'anchor-overlay');
  map.addLayer({ id: 'ba-par-pulso', type: 'circle', source: 'ba-par', filter: ['all', ['==', ['get', 'en'], true], ['==', ['get', 'm'], 0]], layout: none,
    paint: { 'circle-radius': 6, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': GENTE, 'circle-stroke-width': 1.4, 'circle-stroke-opacity': 0.6, 'circle-pitch-alignment': 'map' } }, 'anchor-overlay');
  map.addLayer({ id: 'ba-par-l', type: 'symbol', source: 'ba-par', filter: ['>=', ['get', 'm'], 1], layout: { ...none,
    'text-field': ['concat', ['case', ['==', ['get', 'm'], 1], 'Metro ', 'Tren '], ['get', 'n']], 'text-font': ['Noto Sans Bold'], 'text-size': 11.5, 'text-offset': [0, 1.2], 'text-anchor': 'top' },
    paint: { 'text-color': '#fff', 'text-halo-color': '#000', 'text-halo-width': 1.6 } }, 'anchor-overlay');
  // esquinas con siniestros del barrio
  map.addLayer({ id: 'ba-esq-halo', type: 'circle', source: 'ba-esq', layout: none,
    paint: { 'circle-radius': ['interpolate', ['linear'], ['get', 'n'], 3, 9, 30, 20, 120, 34], 'circle-color': ROJO, 'circle-blur': 1, 'circle-opacity': 0.45, 'circle-pitch-alignment': 'map' } }, 'anchor-overlay');
  map.addLayer({ id: 'ba-esq', type: 'circle', source: 'ba-esq', layout: none,
    paint: { 'circle-radius': ['interpolate', ['linear'], ['get', 'n'], 3, 4, 30, 6, 120, 9], 'circle-color': ROJO, 'circle-stroke-color': '#fecaca', 'circle-stroke-width': ['case', ['>', ['get', 'f'], 0], 2, 1] } }, 'anchor-overlay');
  // isócrona: red alcanzada tenue + borde luminoso
  map.addLayer({ id: 'ba-iso-red', type: 'line', source: 'ba-iso-red', layout: lc, paint: { 'line-color': LILA, 'line-width': 1.4, 'line-opacity': 0.35 } }, 'anchor-overlay');
  map.addLayer({ id: 'ba-iso-glow', type: 'line', source: 'ba-iso', layout: lc,
    paint: { 'line-color': LILA, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 8, 16, 18], 'line-blur': ['interpolate', ['linear'], ['zoom'], 12, 6, 16, 12], 'line-opacity': 0.5 } }, 'anchor-overlay');
  map.addLayer({ id: 'ba-iso-core', type: 'line', source: 'ba-iso', layout: lc, paint: { 'line-color': '#ede9fe', 'line-width': 2.6, 'line-opacity': 0.95 } }, 'anchor-overlay');
  map.addLayer({ id: 'ba-anillos', type: 'line', source: 'ba-anillos', layout: none,
    paint: { 'line-color': CIUDAD, 'line-width': 1, 'line-dasharray': [2, 3], 'line-opacity': 0.5 } }, 'anchor-overlay');
  map.addLayer({ id: 'ba-anillos-l', type: 'symbol', source: 'ba-anillos', layout: { ...none, 'symbol-placement': 'line', 'text-field': ['get', 't'],
    'text-font': ['Noto Sans Regular'], 'text-size': 11 }, paint: { 'text-color': '#d4d4d8', 'text-halo-color': '#000', 'text-halo-width': 1.4 } }, 'anchor-overlay');
  // servicios: colegio (E), salud (+), área verde (verde ∝ superficie)
  map.addLayer({ id: 'ba-serv', type: 'circle', source: 'ba-serv', layout: none,
    paint: { 'circle-radius': ['match', ['get', 't'], 'v', ['interpolate', ['linear'], ['sqrt', ['get', 'a']], 10, 4, 300, 13], 8], 'circle-color': ['match', ['get', 't'], 'v', SUELO, '#18181b'],
      'circle-opacity': ['match', ['get', 't'], 'v', 0.55, 0.95], 'circle-stroke-width': 1.5,
      'circle-stroke-color': ['match', ['get', 't'], 'e', '#fde68a', 's', '#fda4af', 'v', '#d9f99d', '#a1a1aa'] } }, 'anchor-overlay');
  map.addLayer({ id: 'ba-serv-l', type: 'symbol', source: 'ba-serv', filter: ['!=', ['get', 't'], 'v'], layout: { ...none,
    'text-field': ['match', ['get', 't'], 'e', 'E', 's', '+', ''], 'text-font': ['Noto Sans Bold'], 'text-size': 11, 'text-allow-overlap': true },
    paint: { 'text-color': ['match', ['get', 't'], 's', '#fda4af', '#fde68a'] } }, 'anchor-overlay');
  // Bike Santiago en vivo (GBFS): estaciones del barrio
  map.addLayer({ id: 'ba-bici', type: 'circle', source: 'ba-bici', layout: none,
    paint: { 'circle-radius': 6, 'circle-color': BICI, 'circle-stroke-color': '#082f49', 'circle-stroke-width': 1.5 } }, 'anchor-overlay');

  // tooltips: todo lo dibujado (menos los anillos rotulados) se explica al pasar o hacer clic
  const pop = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 10, className: 'ba-pop', maxWidth: '300px' });
  st.pop = pop;
  for (const id of INTERACTIVAS) {
    map.on('mousemove', id, (e) => {
      if (!st.on) return; const f: any = e.features?.[0]; if (!f) return;
      map.getCanvas().style.cursor = 'pointer';
      pop.setLngLat(e.lngLat).setHTML(`<div class="mono" style="font-size:11px;line-height:1.45;color:#e7e5ee">${tooltip(id, f.properties)}</div>`).addTo(map);
    });
    map.on('mouseleave', id, () => { map.getCanvas().style.cursor = ''; pop.remove(); });
  }
}
const INTERACTIVAS = ['ba-par', 'ba-esq', 'ba-serv', 'ba-bici', 'ba-vena-core', 'ba-iso-core'];
function tooltip(capa: string, p: any): string {
  const h = hhmm(st.slot);
  if (capa === 'ba-par') return p.m >= 1
    ? `<b style="color:#fff">${p.m === 1 ? 'Metro' : 'Tren'} ${esc(p.n)}</b> · ${esc(p.lin)}<br>${fmt(p.s)} subidas a las ${h} (media hora)<br>${fmt(p.of, 0)} trenes/h en punta · carga p${p.pc}<br><span style="opacity:.7">● DTPM abr-2026 · GTFS</span>`
    : `<b style="color:${GENTE}">Paradero ${esc(p.cod)}</b> ${esc(p.n)}<br>${fmt(p.s)} subidas a las ${h} (media hora)<br>${fmt(p.of, 0)} buses/h en punta<br><span style="opacity:.7">● DTPM abr-2026 · GTFS</span>`;
  if (capa === 'ba-esq') return `<b style="color:#fca5a5">${esc(p.c)}</b><br>${p.n} siniestros · ${p.les} lesionados · ${p.f} fallecidos<br><span style="opacity:.7">● CONASET ${st.d?.anios.join('–') ?? ''}</span>`;
  if (capa === 'ba-serv') return p.t === 'e' ? `<b style="color:#fde68a">Colegio</b> ${esc(p.n)}<br>${fmt(p.x)} estudiantes · a ${fmt(p.d)} m<br><span style="opacity:.7">● MINEDUC</span>`
    : p.t === 's' ? `<b style="color:#fda4af">Salud</b> ${esc(p.n)}<br>${esc(p.x)} · a ${fmt(p.d)} m<br><span style="opacity:.7">● DEIS MINSAL</span>`
    : `<b style="color:${SUELO}">Área verde</b> ${esc(p.n || 'sin nombre')}<br>${fmt(p.a)} m² · a ${fmt(p.d)} m<br><span style="opacity:.7">● OpenStreetMap</span>`;
  if (capa === 'ba-bici') return `<b style="color:${BICI}">Bike Santiago</b> ${esc(p.n)}<br><b>${p.b}</b> bicis · ${p.dk} anclajes libres (en vivo)<br>a ${fmt(p.d)} m`;
  if (capa === 'ba-vena-core') return `<b>${p.modo === 'bus' ? 'Bus ' : ''}${esc(p.nombre)}</b><br>carga a las ${h}: ${fmt(100 * p.k)} % del máximo del día<br><span style="opacity:.7">● subidas Bip! por media hora</span>`;
  if (capa === 'ba-iso-core') return `<b style="color:${LILA}">10 min a pie</b><br>hasta aquí se llega caminando 10 min por calles reales (1,25 m/s)<br><span style="opacity:.7">◐ modelado · red Overture</span>`;
  return '';
}

/** Recorta una línea a los tramos dentro de r metros de p (MultiLineString), o null si no entra. */
function recortar(g: any, p: [number, number], r: number): any | null {
  const lines: number[][][] = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
  const out: number[][][] = [];
  for (const l of lines) {
    let run: number[][] = [];
    for (const c of l) { if (dist(p, c[0], c[1]) <= r) run.push(c); else { if (run.length > 1) out.push(run); run = []; } }
    if (run.length > 1) out.push(run);
  }
  return out.length ? { type: 'MultiLineString', coordinates: out } : null;
}

// ------------------------------------------------------------------ dibujo según hora del escenario (solo el barrio de la selección)
function pintarHora(map: MLMap) {
  const d = st.d; if (!d) return;
  const s = st.slot, p = st.sel;
  if (!p) { src(map, 'ba-venas')?.setData(EMPTY); src(map, 'ba-par')?.setData(EMPTY); return; }
  if (st.venasP !== p) { st.venasP = p; st.venasSel = d.venas.features.flatMap((f: any) => { const g = recortar(f.geometry, p, R_BARRIO + 150); return g ? [{ ...f, geometry: g }] : []; }); }
  st.venas = { type: 'FeatureCollection', features: st.venasSel.map((f: any) => ({ ...f, properties: { ...f.properties, perfil: undefined, k: f.properties.perfil[s] } })) };
  src(map, 'ba-venas')?.setData(st.venas);
  const enSel = new Set(st.paradasSel.map((x) => x[3] + x[4]));
  const feats: GeoJSON.Feature[] = [];
  for (const x of cerca(d.paradas, p, R_BARRIO)) {
    const sum = x[11].reduce((a, b) => a + b, 0) || 1; const sub = (x[5] * x[11][s]) / sum;
    feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [x[0], x[1]] },
      properties: { s: sub, m: x[2], en: enSel.has(x[3] + x[4]), n: x[2] === 0 ? nombreParadero(x) : x[4], cod: x[3], of: x[8], pc: x[7], lin: x[9] } });
  }
  // las estaciones al final (se dibujan encima)
  feats.sort((a: any, b: any) => a.properties.m - b.properties.m);
  src(map, 'ba-par')?.setData({ type: 'FeatureCollection', features: feats });
}
/** «PA262-Parada 2 / Av. X» → «Parada 2 / Av. X» (sin repetir el código). */
function nombreParadero(x: Parada) { const n = String(x[4]), c = String(x[3]); return n.startsWith(c) ? n.slice(c.length).replace(/^\s*-\s*/, '') || n : n; }

function latido(map: MLMap) {
  cancelAnimationFrame(st.raf);
  if (!st.on || !st.sel) return;
  let last = 0; const t0 = performance.now();
  const loop = (t: number) => {
    // rendimiento: el latido dura 6 s tras activar/seleccionar y se pausa mientras la cámara se mueve
    if (t - t0 > 6000) { st.raf = 0; return; }
    st.raf = requestAnimationFrame(loop);
    if (t - last < 50 || map.isMoving()) return; last = t;
    const u = (t / 1600) % 1;
    if (map.getLayer('ba-par-pulso')) {
      map.setPaintProperty('ba-par-pulso', 'circle-radius', ['+', 5, ['*', 18 * u, ['min', 1.4, ['/', ['sqrt', ['get', 's']], 8]]]]);
      map.setPaintProperty('ba-par-pulso', 'circle-stroke-opacity', 0.7 * (1 - u) ** 1.5);
    }
  };
  st.raf = requestAnimationFrame(loop);
}

function mostrar(map: MLMap) {
  for (const id of CAPAS) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', st.on ? 'visible' : 'none');
  latido(map);
}

function limpiarMapa(map: MLMap) {
  for (const s of ['ba-venas', 'ba-par', 'ba-esq', 'ba-iso', 'ba-iso-red', 'ba-anillos', 'ba-serv', 'ba-bici']) src(map, s)?.setData(EMPTY);
}

// ------------------------------------------------------------------ cálculo para una selección
interface Ficha {
  p: [number, number]; estaciones: (Parada & { d?: number })[]; bus500: Parada[]; busSub: number; busAm: number; busOferta: number;
  topPar: Parada[]; sin: { n: number; f: number; g: number; at: number; bi: number; les: number; r: number }; sin500: number;
  esquinas: any[]; colegios: any[]; salud: any[]; verdes: any[]; comercio: number; pob1k: number; verdeM2: number;
  dPlaza: number | null; dParque: number | null; dBasica: number | null; dAps: number | null; dParadero: number | null;
  eod: any; proyecto: ReturnType<typeof viajesProyecto> | null; isoAreaM2?: number; isoMetros?: number;
}

function ficha(d: Datos, sel: Seleccion): Ficha {
  const p = sel.punto;
  const est = cerca(d.paradas, p, 1000).filter((x) => x[2] >= 1).sort((a: any, b: any) => a.d - b.d);
  const bus = cerca(d.paradas, p, 500).filter((x) => x[2] === 0);
  const c1 = cerca(d.sin, p, 1000); const c5 = c1.filter((c: any) => c.d <= 500);
  const sum = (xs: any[], i: number) => xs.reduce((a, x) => a + x[i], 0);
  const esq = cerca(d.esquinas, p, 1000, 7, 8).sort((a, b) => b[2] - a[2]).slice(0, 8);
  const cols = cerca(d.serv.colegios, p, 1000).sort((a: any, b: any) => a.d - b.d);
  const sal = cerca(d.serv.salud, p, 1500).sort((a: any, b: any) => a.d - b.d);
  const ver = cerca(d.serv.verdes, p, 1000);
  const pob = sum(cerca(d.pob, p, 1000), 2);
  const verdeM2 = sum(ver, 4);
  const plaza = masCercano(d.serv.verdes, p, 3000, 0, 1, (v) => v[4] >= 500); // plaza: área verde pública ≥ 500 m² (criterio del módulo; excluye bandejones)
  const parque = masCercano(d.serv.verdes, p, 8000, 0, 1, (v) => v[4] >= ESTANDARES.parqueAreaMin);
  const aps = masCercano(d.serv.salud, p, 6000, 0, 1, (s) => s[4] === 1 && /CESFAM|CECOSF|Consultorio/i.test(s[3]));
  const par = masCercano(d.paradas, p, 3000, 0, 1, (x) => x[2] === 0);
  let proyecto = null;
  if (sel.proyecto) {
    const area = turf.area(sel.proyecto.poligono); const sup = area * Math.max(1, sel.proyecto.pisos);
    proyecto = viajesProyecto(sel.proyecto.uso, sup);
  }
  return {
    p, estaciones: est.slice(0, 4), bus500: bus, busSub: sum(bus, 5), busAm: sum(bus, 6), busOferta: sum(bus, 8),
    topPar: [...bus].sort((a, b) => b[6] - a[6]).slice(0, 5),
    sin: { n: sum(c1, 2), f: sum(c1, 3), g: sum(c1, 4), at: sum(c1, 5), bi: sum(c1, 6), les: sum(c1, 7), r: 1000 }, sin500: sum(c5, 2),
    esquinas: esq, colegios: cols, salud: sal, verdes: ver, comercio: sum(cerca(d.serv.comercio, p, 500), 2), pob1k: pob, verdeM2,
    dPlaza: plaza?.d ?? null, dParque: parque?.d ?? null, dBasica: cols[0] ? (cols[0] as any).d : null, dAps: aps?.d ?? null, dParadero: par?.d ?? null,
    eod: zonaEod(d.eod, p), proyecto,
  };
}

const cacheF = new WeakMap<Seleccion, Promise<Ficha>>();
function fichaDe(ctx: Contexto, sel: Seleccion) {
  let f = cacheF.get(sel);
  if (!f) { f = cargar(ctx).then((d) => ficha(d, sel)); cacheF.set(sel, f); }
  return f;
}

// dibuja en el mapa lo propio de la selección (radios, esquinas, servicios, paradas y venas del barrio); la isócrona llega después
function dibujarSeleccion(ctx: Contexto, sel: Seleccion, f: Ficha) {
  const map = ctx.map; const d = st.d!; st.sel = sel.punto;
  src(map, 'ba-anillos')?.setData(turf.featureCollection([500, 1000].map((r) => {
    const c = turf.circle(sel.punto, r / 1000, { steps: 96 }); return turf.lineString(c.geometry.coordinates[0], { t: r === 500 ? '500 m' : '1 km' });
  })));
  src(map, 'ba-esq')?.setData({ type: 'FeatureCollection', features: f.esquinas.map((e) => ({
    type: 'Feature', geometry: { type: 'Point', coordinates: [e[7], e[8]] }, properties: { n: e[2], f: e[3], les: e[5], c: `${e[0]} / ${e[1]}` } })) });
  const sv: GeoJSON.Feature[] = [
    ...f.colegios.map((c: any) => turf.point([c[0], c[1]], { t: 'e', n: c[2], x: c[3], d: c.d })),
    // salud en el mapa: solo atención pública o de urgencia y hospitales (sin laboratorios, dentales ni vacunatorios: saturaban el centro)
    ...f.salud.filter((x: any) => x.d <= 1000 && SALUD_MAPA.test(x[3])).map((x: any) => turf.point([x[0], x[1]], { t: 's', n: x[2], x: x[3], d: x.d })),
    ...f.verdes.map((v: any) => turf.point([v[0], v[1]], { t: 'v', a: v[4], n: v[2], d: v.d })),
  ];
  src(map, 'ba-serv')?.setData(turf.featureCollection(sv));
  st.paradasSel = [...f.bus500, ...f.estaciones];
  pintarHora(map);
  latido(map);
  void d;
}

const isoCache = new Map<string, Promise<any>>();
function isoDe(ctx: Contexto, p: [number, number]) {
  const k = p.map((x) => x.toFixed(5)).join(',');
  let r = isoCache.get(k);
  if (!r) { r = isocrona(ctx.data, p[0], p[1], 10, 1.25).catch((e) => { console.warn('[barrio] isócrona', e); isoCache.delete(k); return null; }); isoCache.set(k, r); }
  return r;
}

// ------------------------------------------------------------------ cartel y pin en el mapa
function cartelBase(): Cartel {
  return {
    titulo: 'Impacto en el barrio',
    linea: `Lo que rodea tu selección en 1 km: transporte a las ${hhmm(st.slot)}, esquinas peligrosas y servicios. Pasa el cursor por cada punto.`,
    leyenda: [
      { color: '#fafafa', texto: 'Metro / tren', forma: 'punto' }, { color: GENTE, texto: 'paradero (∝ subidas/30 min)', forma: 'punto' },
      { color: ROJO, texto: 'esquina con siniestros', forma: 'punto' }, { color: LILA, texto: '10 min a pie', forma: 'linea' },
      { color: '#fde68a', texto: 'colegio E', forma: 'anillo' }, { color: '#fda4af', texto: 'salud pública/urgencia +', forma: 'anillo' },
      { color: SUELO, texto: 'área verde', forma: 'punto' }, { color: BICI, texto: 'Bike Santiago (en vivo)', forma: 'punto' },
    ],
    rampa: { titulo: `Carga de cada línea a las ${hhmm(st.slot)} (% del máximo del día)`, colores: RAMPA_COL, marcas: ['0 %', '50 %', '100 %'] },
  };
}
function resumenSel(sel: Seleccion, f: Ficha): { pin: string; cartel: string } {
  const e0: any = f.estaciones[0];
  const quien = nombreSel(sel);
  const metro = e0 ? `${e0[2] === 1 ? 'Metro' : 'Tren'} ${esc(e0[4])} a ${fmt(e0.d)} m · carga <b>p${e0[7]}</b>` : 'sin Metro a 1 km';
  const bus = `${fmt(f.busOferta)} buses/h en 500 m`;
  const ok5 = [f.dPlaza != null && f.dPlaza <= ESTANDARES.plaza.distancia!, f.dParque != null && f.dParque <= ESTANDARES.parque.distancia!,
    f.dBasica != null && f.dBasica <= ESTANDARES.basica.distancia!].filter(Boolean).length;
  return {
    pin: `<b>${esc(quien)}</b> · ${e0 ? metro : `sin Metro a 1 km · ${bus}`}`,
    cartel: `<b>${esc(quien)}:</b> ${metro} · ${bus} · ${fmt(f.sin500)} siniestros en 500 m · ${ok5}/3 estándares de plaza, parque y colegio`,
  };
}

async function panel(ctx: Contexto, sel: Seleccion, el: HTMLElement) {
  const my = ++st.token;
  st.ultSel = sel; st.ultEl = el; st.ctx = ctx;
  const c = ctx.panel('Impacto en el barrio');
  if (!st.on) return;
  centrarEn(ctx.map, sel, 14.5, 16.5);
  c.innerHTML = '<div class="note">Leyendo el barrio (1 km)…</div>';
  const d = await cargar(ctx); st.d = d; const f = await fichaDe(ctx, sel);
  if (my !== st.token || !st.on) return;
  dibujarSeleccion(ctx, sel, f);
  const r = resumenSel(sel, f);
  marcarSeleccion('barrio', ctx.map, sel.punto, r.pin);
  ponerCartel('barrio', cartelBase(), r.cartel);
  pintarPanel(c, el, sel, f, d);
  // isócrona y bicis en vivo: no bloquean el panel
  isoDe(ctx, sel.punto).then((iso) => {
    if (my !== st.token || !st.on) return;
    src(ctx.map, 'ba-iso')?.setData(iso ? iso.borde : EMPTY); src(ctx.map, 'ba-iso-red')?.setData(iso ? iso.tramos : EMPTY);
    if (iso) { f.isoAreaM2 = iso.borde.properties?.area_m2 ?? turf.area(iso.borde); f.isoMetros = iso.metros; }
    const n = el.querySelector('#ba-iso-n'); if (n && f.isoAreaM2) n.textContent = `${fmt(f.isoAreaM2 / 1e4, 0)} ha (${fmt((f.isoMetros ?? 0) / 1000, 1)} km de calles)`;
  });
  tiempoReal(f, el.querySelector('#ba-rt') as HTMLElement | null, ctx.map, my);
}

function pintarPanel(c: HTMLElement, _el: HTMLElement, sel: Seleccion, f: Ficha, d: Datos) {
  const s = st.slot; const e0: any = f.estaciones[0];
  const est = f.estaciones.map((x: any) => [esc(`${x[2] === 1 ? 'M' : 'T'} ${x[4]}`) + `<br><small style="color:#71717a">${esc(x[9])} · ${fmt(x.d)} m</small>`, fmt(x[6]), fmt(x[8]), `p${x[7]}`]);
  const pars = f.topPar.map((x) => [esc(`${x[3]} · ${nombreParadero(x)}`), fmt(x[6]), fmt(x[8]), `p${x[7]}`]);
  const vh = f.pob1k ? f.verdeM2 / f.pob1k : 0;
  const mat = f.colegios.reduce((a, x) => a + x[3], 0);
  const z = f.eod; const pr = f.proyecto;
  const quien = nombreSel(sel);
  const kpi = (v: string, l: string, col = '#fff') => `<div style="border:1px solid var(--line-2);border-radius:8px;padding:6px 8px"><div class="mono" style="font-size:16px;color:${col}">${v}</div><div style="font-size:11px;color:var(--tx-2)">${l}</div></div>`;
  const subE0 = e0 ? (e0[5] * e0[11][s]) / (e0[11].reduce((a: number, b: number) => a + b, 0) || 1) : 0;
  c.innerHTML = `
    <div class="sec" style="color:var(--acc)">${esc(quien)} · a las ${hhmm(s)}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:4px 0 8px">
      ${kpi(e0 ? `p${e0[7]}` : '—', e0 ? `carga en punta de ${e0[2] === 1 ? 'Metro' : 'Tren'} ${esc(e0[4])} (${fmt(e0.d)} m)` : 'sin Metro ni tren a 1 km')}
      ${kpi(e0 ? fmt(subE0) : fmt(f.busOferta), e0 ? `subidas en ${esc(e0[4])} a las ${hhmm(s)} (30 min)` : 'buses/h en punta (500 m)')}
      ${kpi(fmt(f.sin500), 'siniestros a 500 m (' + d.anios.join('–') + ')', f.sin500 > 100 ? '#fca5a5' : '#fff')}
      ${kpi(`${fmt(vh, 1)}`, `m² de área verde por habitante (estándar ${ESTANDARES.verdeHab.valor})`, vh >= ESTANDARES.verdeHab.valor ? SUELO : '#fca5a5')}
    </div>
    <div class="note">Borde lila: lo que se alcanza caminando 10 min por calles reales: <span id="ba-iso-n">calculando…</span>. Mueve la hora abajo para ver la carga en otro momento.</div>
    ${pr ? `<div class="kv" style="border:1px solid #3f3f46;border-radius:6px;padding:6px;margin:6px 0"><b style="color:${GENTE}">Lo que agrega el proyecto</b><br>
      ${pr.viajes == null ? esc(pr.detalle) : `≈ <b>${fmt(pr.viajes)}</b> ${esc(pr.unidad)} en punta AM (◐ modelado). ${esc(pr.detalle)}`}
      ${pr.viajes != null && z && z.pct_auto > 5 ? (() => { const tot = pr.viajes! / (z.pct_auto / 100); const tp = tot * (z.pct_tp / 100);
        return `<br>Si el proyecto replica la partición de su zona EOD (${fmt(z.pct_auto, 0)} % auto, ${fmt(z.pct_tp, 0)} % TP; supuesto: 1 persona por auto): ≈ ${fmt(tot)} viajes de personas, ≈ <b>${fmt(tp)}</b> en TP en la hora punta${e0 ? ` (${fmt(tp / Math.max(1, e0[8]), 1)} personas más por tren de ${esc(e0[4])} si todas usaran esa estación, que hoy sube ${fmt(e0[10])} por tren)` : ''}. ◐ modelado.`; })() : ''}</div>` : ''}
    <div class="sec">1 · Transporte: carga vs oferta</div>
    ${e0 ? `<div class="note">Subidas por media hora en <b>${esc(e0[4])}</b> (día laboral, abril 2026); en rosa, las ${hhmm(s)}:</div>${spark(e0[11], s, CIUDAD)}` : ''}
    ${est.length ? tabla(est, ['Estación (1 km)', 'sub. 6:30–8:30', 'trenes/h', 'carga']) : '<div class="note">Sin Metro ni tren en 1 km.</div>'}
    ${pars.length ? tabla(pars, ['Paradero (500 m)', 'sub. punta', 'buses/h', 'pct']) : ''}
    <div class="note">Carga = percentil de subidas por tren en punta AM frente a las 126 estaciones (◐ derivado); en buses, subidas en punta frente a todos los paraderos.</div>
    <div id="ba-rt"><div class="note">Bicis en vivo: consultando…</div></div>
    <div class="sec">2 · Seguridad vial (1 km, ${d.anios[0]}–${d.anios[1]})</div>
    <div class="kv">${fmt(f.sin.n)} siniestros · <b style="color:${ROJO}">${f.sin.f} fallecidos</b> · ${f.sin.g} graves · ${f.sin.at} atropellos · ${f.sin.bi} con bicicleta · en 500 m: ${fmt(f.sin500)}</div>
    ${f.esquinas.length ? tabla(f.esquinas.slice(0, 6).map((e) => [esc(`${e[0]} / ${e[1]}`), String(e[2]), String(e[5]), String(e[3])]), ['Esquina crítica', 'sin.', 'lesion.', 'fallec.']) : ''}
    <div class="sec">3 · Servicios frente a estándares SIEDU</div>
    ${tabla([
      ['Plaza (área verde pública ≥ 500 m²)', ok(f.dPlaza, ESTANDARES.plaza.distancia!), `≤ ${fmt(ESTANDARES.plaza.distancia!)} m`],
      ['Parque (≥ 2 ha)', ok(f.dParque, ESTANDARES.parque.distancia!), `≤ ${fmt(ESTANDARES.parque.distancia!)} m`],
      ['Colegio (educación básica)', ok(f.dBasica, ESTANDARES.basica.distancia!), `≤ ${fmt(ESTANDARES.basica.distancia!)} m*`],
      ['Salud primaria (CESFAM/CECOSF)', f.dAps == null ? 's/d' : `${fmt(f.dAps)} m`, 'no verif.'],
      ['Paradero de bus', f.dParadero == null ? 's/d' : `${fmt(f.dParadero)} m`, 'no verif.'],
      ['Áreas verdes por habitante (1 km)', `<span style="color:${vh >= ESTANDARES.verdeHab.valor ? SUELO : ROJO}">${fmt(vh, 1)} m²/hab</span>`, `≥ ${ESTANDARES.verdeHab.valor}`],
    ], ['Servicio', 'más cercano', 'estándar'])}
    <div class="kv">En 1 km: ${f.colegios.length} colegios con ${fmt(mat)} estudiantes · ${f.salud.filter((x: any) => x.d <= 1000).length} centros de salud · ${f.verdes.length} áreas verdes públicas (${fmt(f.verdeM2 / 1e4, 1)} ha) · ${fmt(f.pob1k)} habitantes (Censo 2024) · ${fmt(f.comercio)} comercios en 500 m (Overture).</div>
    <div class="note">Distancias en línea recta (○ estimado; a pie son ~20–30 % más). ${esc(ESTANDARES.nota)}</div>
    <div class="sec">4 · Quién llega y cómo (EOD 2012)</div>
    ${z ? `<div class="kv">Zona ${z.zona} · ${esc(z.comuna)}: ${fmt(z.atraidos)} viajes atraídos/día (${fmt(z.atraidos_am)} en punta AM), viaje medio ${fmt(z.tiempo_min, 0)} min.</div>
      ${barraModal(z)}
      ${tabla((z.origen ?? []).map((o: any) => [esc(o.comuna), `${fmt(o.pct, 1)} %`, fmt(o.v)]), ['Vienen desde', '%', 'viajes/día'])}
      <div class="note">● medido en 2012: la ciudad cambió; úsese como patrón, no como cifra actual.</div>` : '<div class="note">Fuera de las zonas EOD 2012.</div>'}
    <div class="note" style="margin-top:6px">Método y referencias: ${esc(MOD.ciencia.metodo)}</div>`;
  if (f.isoAreaM2) { const n = c.querySelector('#ba-iso-n'); if (n) n.textContent = `${fmt(f.isoAreaM2 / 1e4, 0)} ha (${fmt((f.isoMetros ?? 0) / 1000, 1)} km de calles)`; }
}

// ------------------------------------------------------------------ lecturas para la columna
function lecturas(f: Ficha, anios: [number, number]): Lectura[] {
  const L: Lectura[] = [];
  const e0 = f.estaciones[0];
  if (e0) L.push({ estrato: 'ciudad', etiqueta: `${e0[2] === 1 ? 'Metro' : 'Tren'} ${e0[4]}: carga en punta`, valor: `p${e0[7]}`, nivel: e0[7] / 100, confianza: 'medido',
    fuente: 'DTPM subidas Bip! abr-2026 ÷ trenes/h GTFS', detalle: `${fmt(e0[6])} subidas 06:30–08:30, ${fmt(e0[8])} trenes/h; más cargada que el ${e0[7]} % de las estaciones. A ${fmt((e0 as any).d)} m.` });
  L.push({ estrato: 'ciudad', etiqueta: 'Subidas a buses en 500 m (punta AM)', valor: fmt(f.busAm), unidad: 'pax', nivel: Math.min(1, f.busAm / 4000), confianza: 'medido',
    fuente: 'DTPM subidas Bip! abr-2026', detalle: `${f.bus500.length} paraderos, ${fmt(f.busSub)} subidas en el día laboral; ${fmt(f.busOferta)} pasadas de bus/h sumando paraderos.` });
  L.push({ estrato: 'ciudad', etiqueta: `Siniestros en 1 km (${anios[0]}–${anios[1]})`, valor: fmt(f.sin.n), nivel: Math.min(1, Math.log10(1 + f.sin.n) / Math.log10(1500)), confianza: 'medido',
    fuente: 'CONASET/Carabineros', detalle: `${f.sin.f} fallecidos, ${f.sin.g} graves, ${f.sin.at} atropellos, ${f.sin.bi} con bicicleta. Escala del nivel: logarítmica hasta 1.500.` });
  if (f.esquinas[0]) L.push({ estrato: 'ciudad', etiqueta: 'Esquina más crítica (1 km)', valor: `${f.esquinas[0][2]} siniestros`, nivel: Math.min(1, f.esquinas[0][2] / 80), confianza: 'medido',
    fuente: 'CONASET/Carabineros', detalle: `${f.esquinas[0][0]} con ${f.esquinas[0][1]}: ${f.esquinas[0][5]} lesionados, ${f.esquinas[0][3]} fallecidos.` });
  const vh = f.pob1k > 0 ? f.verdeM2 / f.pob1k : 0;
  L.push({ estrato: 'ciudad', etiqueta: 'Áreas verdes públicas por habitante (1 km)', valor: fmt(vh, 1), unidad: 'm²/hab', nivel: Math.max(0, Math.min(1, 1 - vh / (2 * ESTANDARES.verdeHab.valor))),
    confianza: 'estimado', fuente: 'OSM + Censo 2024', detalle: `Estándar SIEDU ${ESTANDARES.verdeHab.valor} m²/hab. Suma de parques y plazas públicas cuyo centro cae en 1 km ÷ ${fmt(f.pob1k)} personas.` });
  const dist = (k: keyof typeof ESTANDARES, dd: number | null, nombre: string) => {
    const std = ESTANDARES[k] as any; if (dd == null || !std.distancia) return;
    L.push({ estrato: 'ciudad', etiqueta: `Distancia a ${nombre}`, valor: fmt(dd), unidad: 'm', nivel: Math.min(1, dd / (2 * std.distancia)), confianza: 'estimado',
      fuente: `en línea recta · ${std.fuente}`, detalle: `${dd <= std.distancia ? 'Cumple' : 'No cumple'} el estándar de ${fmt(std.distancia)} m (${std.texto}).` });
  };
  dist('plaza', f.dPlaza, 'plaza'); dist('parque', f.dParque, 'parque'); dist('basica', f.dBasica, 'colegio'); dist('aps', f.dAps, 'CESFAM'); dist('paradero', f.dParadero, 'paradero');
  if (f.eod) {
    const z = f.eod; const o = z.origen?.[0];
    L.push({ estrato: 'gente', etiqueta: 'Llegan en transporte público', valor: fmt(z.pct_tp, 0), unidad: '%', nivel: (z.pct_tp ?? 0) / 100, confianza: 'medido',
      fuente: 'EOD 2012 SECTRA', detalle: `Zona ${z.zona} (${z.comuna}): ${fmt(z.pct_auto, 0)} % auto, ${fmt(z.pct_caminata, 0)} % a pie, ${fmt(z.pct_bici, 1)} % bici. Dato de 2012.` });
    if (o) L.push({ estrato: 'gente', etiqueta: 'Principal comuna de origen de quienes llegan', valor: `${o.comuna} ${fmt(o.pct, 0)} %`, nivel: o.pct / 100, confianza: 'medido',
      fuente: 'EOD 2012 SECTRA (matriz OD por zona)', detalle: `${fmt(z.atraidos)} viajes atraídos al día; ${z.origen.slice(1, 4).map((x: any) => `${x.comuna} ${fmt(x.pct, 0)} %`).join(', ')}.` });
  }
  if (f.proyecto) {
    const pr = f.proyecto;
    L.push({ estrato: 'gente', etiqueta: 'Viajes que agregaría el proyecto (punta AM)', valor: pr.viajes == null ? 's/d' : fmt(pr.viajes), unidad: pr.viajes == null ? '' : pr.unidad,
      nivel: pr.viajes == null ? 0.05 : Math.min(1, pr.viajes / 600), confianza: 'modelado', fuente: pr.fuente, detalle: pr.detalle });
  }
  return L;
}

// ------------------------------------------------------------------ panel
function spark(perfil: number[], slot: number, color: string) {
  const W = 300, H = 46; const mx = Math.max(1, ...perfil); const bw = W / 48;
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H + 12}" style="width:100%">`;
  perfil.forEach((v, i) => { const h = (v / mx) * H; s += `<rect x="${i * bw + 0.5}" y="${H - h}" width="${bw - 1}" height="${h}" fill="${i === slot ? GENTE : color}" opacity="${i === slot ? 1 : 0.55}"/>`; });
  for (const h of [0, 6, 12, 18, 23]) s += `<text x="${h * 2 * bw}" y="${H + 10}" fill="#6b6878" font-size="8" font-family="IBM Plex Mono">${h}h</text>`;
  return s + '</svg>';
}
const tabla = (rows: string[][], cab: string[]) => `<table class="tbl" style="width:100%;font-size:11px;border-collapse:collapse"><tr>${cab.map((c) => `<th style="text-align:left;color:#a1a1aa;font-weight:400">${c}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c, i) => `<td style="padding:2px 4px 2px 0;${i ? 'text-align:right;font-family:IBM Plex Mono' : ''}">${c}</td>`).join('')}</tr>`).join('')}</table>`;
const ok = (v: number | null, std: number) => (v == null ? '<span style="color:#71717a">s/d</span>' : v <= std ? `<span style="color:${SUELO}">✓ ${fmt(v)} m</span>` : `<span style="color:${ROJO}">✗ ${fmt(v)} m</span>`);

function barraModal(z: any) {
  const xs = [['TP', z.pct_tp, CIUDAD], ['auto', z.pct_auto, '#71717a'], ['a pie', z.pct_caminata, GENTE], ['bici', z.pct_bici, SUELO]] as [string, number, string][];
  const tot = xs.reduce((a, x) => a + (x[1] || 0), 0) || 1;
  return `<div style="display:flex;height:14px;border-radius:4px;overflow:hidden;margin:4px 0">${xs.map(([n, v, c]) => `<div title="${n} ${fmt(v, 1)} %" style="width:${(100 * (v || 0)) / tot}%;background:${c}"></div>`).join('')}</div>
    <div class="note">${xs.map(([n, v, c]) => `<span style="color:${c}">■</span> ${n} ${fmt(v, 0)} %`).join(' · ')} (resto: otros modos)</div>`;
}

const gbfsCache: { t: number; p: Promise<[any, any]> | null } = { t: 0, p: null };
async function tiempoReal(f: Ficha, el: HTMLElement | null, map: MLMap, my: number) {
  if (!el) return;
  const partes: string[] = [];
  const ctl = (ms: number) => { const a = new AbortController(); setTimeout(() => a.abort(), ms); return a.signal; };
  const par = [...f.bus500].sort((a: any, b: any) => a.d - b.d)[0];
  if (par && proxyOk !== false) {
    try {
      const r = await fetch(`${PROXY}/red/prediccion?paradero=${encodeURIComponent(par[3])}`, { signal: ctl(proxyOk ? 6000 : 1500) }).then((x) => x.json());
      proxyOk = true;
      const its = (r?.servicios?.item ?? []).filter((i: any) => i.horaprediccionbus1).slice(0, 5);
      partes.push(`<span style="color:${GENTE}">●</span> Buses en vivo · <b>${esc(par[3])}</b> ${esc(nombreParadero(par))}: ${its.length ? its.map((i: any) => `<span style="color:${GENTE}">${esc(i.servicio)}</span> ${esc(i.horaprediccionbus1)}`).join(' · ') : 'sin buses próximos informados'}`);
    } catch { proxyOk = false; }
  }
  if (proxyOk === false) partes.push('<span style="color:var(--tx-2)">Buses en vivo no disponibles en esta demo; se muestran frecuencias GTFS programadas (buses/h).</span>');
  try {
    if (!gbfsCache.p || Date.now() - gbfsCache.t > 60000) {
      gbfsCache.t = Date.now();
      gbfsCache.p = Promise.all([fetch(`${GBFS}/station_information`, { signal: ctl(8000) }).then((x) => x.json()), fetch(`${GBFS}/station_status`, { signal: ctl(8000) }).then((x) => x.json())]) as Promise<[any, any]>;
      gbfsCache.p.catch(() => { gbfsCache.p = null; });
    }
    const [info, stat] = await gbfsCache.p;
    const byId = new Map((stat?.data?.stations ?? []).map((s: any) => [s.station_id, s]));
    const near = (info?.data?.stations ?? []).map((s: any) => ({ s, d: dist(f.p, s.lon, s.lat) })).filter((x: any) => x.d <= R_BARRIO).sort((a: any, b: any) => a.d - b.d);
    if (my === st.token && st.on) src(map, 'ba-bici')?.setData({ type: 'FeatureCollection', features: near.map((x: any) => { const s: any = byId.get(x.s.station_id);
      return { type: 'Feature', geometry: { type: 'Point', coordinates: [x.s.lon, x.s.lat] }, properties: { n: x.s.name, b: s?.num_bikes_available ?? '?', dk: s?.num_docks_available ?? '?', d: x.d } }; }) });
    partes.push(near.length ? `<span style="color:${BICI}">●</span> Bike Santiago en vivo: ` + near.slice(0, 3).map((x: any) => { const s: any = byId.get(x.s.station_id); return `${esc(x.s.name)} <b>${s?.num_bikes_available ?? '?'}</b> bicis / ${s?.num_docks_available ?? '?'} anclajes (${fmt(x.d)} m)`; }).join(' · ') : 'Bike Santiago: sin estaciones en 1 km.');
  } catch { partes.push('<span style="color:var(--tx-2)">Bike Santiago: sin respuesta ahora.</span>'); }
  if (my === st.token) el.innerHTML = `<div class="note">${partes.join('<br>')}</div>`;
}

// ------------------------------------------------------------------ módulo
const MOD: ModuloSim = {
  id: 'barrio', nombre: 'Impacto en el barrio', orden: 45,
  pregunta: '¿Cuánto aprieta este proyecto al transporte, qué tan seguras son sus esquinas, qué servicios le faltan y quién llega al barrio?',
  estratos: ['ciudad', 'gente'],
  // el barrio = 1 km alrededor de la selección: de z14,5 (se ve el radio entero) a z17
  escala: { zoomMin: 14.5, zoomMax: 17 },
  ciencia: {
    metodo: 'Radios de 500 m y 1 km. Transporte: subidas Bip! por paradero y media hora (DTPM abr-2026) frente a la oferta GTFS (buses y trenes por hora en punta AM 07–09); ' +
      'percentil de carga del Metro = subidas por tren en punta. Venas: perfil de 48 medias horas por línea (suma de sus estaciones) y del sistema de buses. ' +
      'Seguridad: siniestros CONASET 2020–2025 en celdas de ~40 m y cruces de calles con ≥3 siniestros. Servicios: distancia en línea recta al más cercano frente a los ' +
      'estándares SIEDU (CNDU); m² de áreas verdes públicas OSM en 1 km ÷ personas Censo 2024. Quién llega: zona EOD 2012 que contiene el punto (partición modal, matriz OD). ' +
      'Isócrona: Dijkstra sobre la red vial Overture (sin autopistas) a 1,25 m/s por 10 min (velocidad: supuesto). Viajes del proyecto: superficie construida × tasa publicada por uso (ver refs).',
    refs: REFS,
  },
  async init(ctx) {
    capas(ctx.map);
    st.slot = slotDe(ctx.escenario().fecha);
    ctx.alCambiarEscenario((e) => {
      const s = slotDe(e.fecha); if (s === st.slot) return;
      st.slot = s; if (!st.on) return;
      pintarHora(ctx.map);
      // M6: el texto del panel y el cartel también siguen a la hora
      if (st.ultSel && st.ultEl && st.ctx) panel(st.ctx, st.ultSel, st.ultEl).catch((er) => console.error('[barrio] panel', er));
      else ponerCartel('barrio', cartelBase());
    });
  },
  activar(ctx, on) {
    st.on = on; st.ctx = ctx;
    if (on) {
      modoAnalisis('barrio', true);
      ponerCartel('barrio', { ...cartelBase(), linea: 'Haz clic en un edificio o punto: verás su barrio (1 km) con transporte, esquinas peligrosas y servicios.' });
      cargar(ctx).then((d) => { st.d = d; }).catch((e) => console.error('[barrio]', e));   // precarga mientras el usuario elige
    } else {
      st.token++; st.sel = null; st.venasP = null; st.ultSel = null;
      modoAnalisis('barrio', false); quitarCartel('barrio'); quitarMarca('barrio'); st.pop?.remove();
      limpiarMapa(ctx.map);
    }
    mostrar(ctx.map);
  },
  async leer(ctx, sel) {
    const d = await cargar(ctx); st.d = d;
    const f = await fichaDe(ctx, sel);
    return lecturas(f, d.anios);
  },
  panel,
};
export default MOD;
export { TASAS };
