// Módulo barrio: impacto de un proyecto en su barrio — transporte (carga vs oferta), seguridad vial, servicios vs estándares SIEDU,
// y quién llega y cómo (EOD 2012). Porta scripts/movilidad/06_impacto_barrio.py al navegador sobre capas de data/sim/barrio/web/.
import type { GeoJSONSource, Map as MLMap } from 'maplibre-gl';
import * as turf from '../../geo';
import { esc } from '../../datalayers';
import type { Contexto, Lectura, ModuloSim, Seleccion } from '../contrato';
import { cargar, cerca, masCercano, zonaEod, slotDe, hhmm, type Datos, type Parada } from './datos';
import { isocrona } from './isocrona';
import { ESTANDARES, TASAS, REFS, viajesProyecto } from './norma';

const CIUDAD = '#e5e7eb', GENTE = '#f472b6', SUELO = '#84cc16', LILA = '#a78bfa', ROJO = '#ef4444';
const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
const PROXY = 'http://127.0.0.1:8788'; // scripts/movilidad/proxy_tiempo_real.py --port 8788 (8787 lo usa What If)
const GBFS = 'https://santiago.publicbikesystem.net/customer/gbfs/v2/en';
const CAPAS = ['ba-vena-glow', 'ba-vena-core', 'ba-par', 'ba-par-pulso', 'ba-esq-halo', 'ba-esq', 'ba-esq-l', 'ba-iso-red', 'ba-iso-glow', 'ba-iso-core',
  'ba-anillos', 'ba-anillos-l', 'ba-serv', 'ba-serv-l'];

const st = {
  d: null as Datos | null, on: false, slot: 17, raf: 0, sel: null as [number, number] | null,
  venas: EMPTY as GeoJSON.FeatureCollection, paradasSel: [] as Parada[],
};
const fmt = (n: number, dd = 0) => (Number.isFinite(n) ? n : 0).toLocaleString('es-CL', { maximumFractionDigits: dd, minimumFractionDigits: dd });
const src = (m: MLMap, id: string) => m.getSource(id) as GeoJSONSource | undefined;

// ------------------------------------------------------------------ capas
function capas(map: MLMap) {
  for (const s of ['ba-venas', 'ba-par', 'ba-esq', 'ba-iso', 'ba-iso-red', 'ba-anillos', 'ba-serv']) map.addSource(s, { type: 'geojson', data: EMPTY });
  const none = { visibility: 'none' as const };
  const lc = { ...none, 'line-cap': 'round' as const, 'line-join': 'round' as const };
  // venas: rampa desde el color del estrato ciudad hacia gente (más carga = más gente apretada)
  const rampa: any = ['interpolate', ['linear'], ['get', 'k'], 0, '#3f3f46', 0.35, '#a1a1aa', 0.6, CIUDAD, 0.85, '#f9a8d4', 1, GENTE];
  const dentro = (b: number, a: number, z: number): any => ['*', z,
    ['case', ['==', ['get', 'modo'], 'bus'], ['+', 0.3, ['*', a * 0.35, ['get', 'k'], ['min', 1, ['/', ['get', 'veh'], 30]]]], ['+', b, ['*', a, ['get', 'k']]]]];
  const ancho = (b: number, a: number): any => ['interpolate', ['linear'], ['zoom'], 10, dentro(b, a, 0.5), 15, dentro(b, a, 1.6)];
  map.addLayer({ id: 'ba-vena-glow', type: 'line', source: 'ba-venas', layout: lc,
    paint: { 'line-color': rampa, 'line-width': ancho(7, 22), 'line-blur': ancho(4, 12), 'line-opacity': 0.45 } }, 'anchor-overlay');
  map.addLayer({ id: 'ba-vena-core', type: 'line', source: 'ba-venas', layout: lc,
    paint: { 'line-color': rampa, 'line-width': ancho(2, 4), 'line-opacity': ['case', ['==', ['get', 'modo'], 'bus'], 0.45, 0.95] } }, 'anchor-overlay');
  // paraderos: punto según subidas en la media hora del escenario; pulso solo en el radio de la selección
  map.addLayer({ id: 'ba-par', type: 'circle', source: 'ba-par', layout: none,
    paint: { 'circle-radius': ['interpolate', ['linear'], ['sqrt', ['get', 's']], 0, 1.5, 10, 4, 40, 11], 'circle-color': ['case', ['>=', ['get', 'm'], 1], CIUDAD, '#d4d4d8'],
      'circle-opacity': 0.85, 'circle-stroke-color': GENTE, 'circle-stroke-width': ['case', ['get', 'en'], 1.2, 0], 'circle-pitch-alignment': 'map' } }, 'anchor-overlay');
  map.addLayer({ id: 'ba-par-pulso', type: 'circle', source: 'ba-par', filter: ['==', ['get', 'en'], true], layout: none,
    paint: { 'circle-radius': 6, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': GENTE, 'circle-stroke-width': 1.4, 'circle-stroke-opacity': 0.6, 'circle-pitch-alignment': 'map' } }, 'anchor-overlay');
  // esquinas críticas: puntos rojos con halo
  map.addLayer({ id: 'ba-esq-halo', type: 'circle', source: 'ba-esq', layout: none,
    paint: { 'circle-radius': ['interpolate', ['linear'], ['get', 'n'], 3, 8, 30, 26, 120, 46], 'circle-color': ROJO, 'circle-blur': 1,
      'circle-opacity': ['case', ['get', 'en'], 0.55, 0.18], 'circle-pitch-alignment': 'map' } }, 'anchor-overlay');
  map.addLayer({ id: 'ba-esq', type: 'circle', source: 'ba-esq', layout: none,
    paint: { 'circle-radius': ['interpolate', ['linear'], ['get', 'n'], 3, 2.5, 30, 5, 120, 8], 'circle-color': ['case', ['>', ['get', 'f'], 0], '#fecaca', ROJO],
      'circle-stroke-color': '#450a0a', 'circle-stroke-width': 1 } }, 'anchor-overlay');
  map.addLayer({ id: 'ba-esq-l', type: 'symbol', source: 'ba-esq', filter: ['all', ['get', 'en'], ['>=', ['get', 'rk'], 0]], minzoom: 14, layout: { ...none,
    'text-field': ['concat', ['get', 'c'], '\n', ['to-string', ['get', 'n']], ' siniestros'], 'text-font': ['Noto Sans Regular'], 'text-size': 10.5, 'text-offset': [0, 1.3], 'text-anchor': 'top' },
    paint: { 'text-color': '#fecaca', 'text-halo-color': '#000', 'text-halo-width': 1.3 } }, 'anchor-overlay');
  // isócrona: red alcanzada tenue + borde luminoso
  map.addLayer({ id: 'ba-iso-red', type: 'line', source: 'ba-iso-red', layout: lc, paint: { 'line-color': LILA, 'line-width': 1.4, 'line-opacity': 0.4 } }, 'anchor-overlay');
  map.addLayer({ id: 'ba-iso-glow', type: 'line', source: 'ba-iso', layout: lc,
    paint: { 'line-color': LILA, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 8, 16, 22], 'line-blur': ['interpolate', ['linear'], ['zoom'], 12, 6, 16, 16], 'line-opacity': 0.5 } }, 'anchor-overlay');
  map.addLayer({ id: 'ba-iso-core', type: 'line', source: 'ba-iso', layout: lc, paint: { 'line-color': '#ede9fe', 'line-width': 2.4, 'line-opacity': 0.95 } }, 'anchor-overlay');
  map.addLayer({ id: 'ba-anillos', type: 'line', source: 'ba-anillos', layout: none,
    paint: { 'line-color': CIUDAD, 'line-width': 1, 'line-dasharray': [2, 3], 'line-opacity': 0.45 } }, 'anchor-overlay');
  map.addLayer({ id: 'ba-anillos-l', type: 'symbol', source: 'ba-anillos', layout: { ...none, 'symbol-placement': 'line', 'text-field': ['get', 't'],
    'text-font': ['Noto Sans Regular'], 'text-size': 10 }, paint: { 'text-color': '#a1a1aa', 'text-halo-color': '#000', 'text-halo-width': 1 } }, 'anchor-overlay');
  // servicios: íconos sobrios (glifo en círculo oscuro)
  map.addLayer({ id: 'ba-serv', type: 'circle', source: 'ba-serv', layout: none,
    paint: { 'circle-radius': ['match', ['get', 't'], 'v', ['interpolate', ['linear'], ['sqrt', ['get', 'a']], 10, 3, 300, 12], 7], 'circle-color': ['match', ['get', 't'], 'v', SUELO, '#18181b'],
      'circle-opacity': ['match', ['get', 't'], 'v', 0.35, 0.92], 'circle-stroke-width': 1.2,
      'circle-stroke-color': ['match', ['get', 't'], 'e', CIUDAD, 's', '#fda4af', 'v', SUELO, '#a1a1aa'] } }, 'anchor-overlay');
  map.addLayer({ id: 'ba-serv-l', type: 'symbol', source: 'ba-serv', filter: ['!=', ['get', 't'], 'v'], layout: { ...none,
    'text-field': ['match', ['get', 't'], 'e', 'E', 's', '+', ''], 'text-font': ['Noto Sans Bold'], 'text-size': 10, 'text-allow-overlap': true },
    paint: { 'text-color': ['match', ['get', 't'], 's', '#fda4af', CIUDAD] } }, 'anchor-overlay');
}

// ------------------------------------------------------------------ dibujo según hora del escenario
function pintarHora(map: MLMap) {
  const d = st.d; if (!d) return;
  const s = st.slot;
  st.venas = { type: 'FeatureCollection', features: d.venas.features.map((f: any) => ({ ...f, properties: { ...f.properties, k: f.properties.perfil[s] } })) };
  src(map, 'ba-venas')?.setData(st.venas);
  const enSel = new Set(st.paradasSel.map((p) => p[3] + p[4]));
  const feats: GeoJSON.Feature[] = [];
  for (const p of d.paradas) {
    // subidas estimadas en esa media hora = subidas del día × forma relativa del perfil (normalizada a la suma)
    const sum = p[11].reduce((a, b) => a + b, 0) || 1; const sub = (p[5] * p[11][s]) / sum;
    if (sub < 3 && !enSel.has(p[3] + p[4])) continue;
    feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [p[0], p[1]] }, properties: { s: sub, m: p[2], en: enSel.has(p[3] + p[4]) } });
  }
  src(map, 'ba-par')?.setData({ type: 'FeatureCollection', features: feats });
}

function latido(map: MLMap) {
  cancelAnimationFrame(st.raf);
  if (!st.on) return;
  let last = 0; const t0 = performance.now();
  const loop = (t: number) => {
    // rendimiento: el latido dura 8 s tras activar/seleccionar y se pausa mientras la cámara se mueve
    if (t - t0 > 8000) { st.raf = 0; return; }
    st.raf = requestAnimationFrame(loop);
    if (t - last < 50 || map.isMoving()) return; last = t;
    // pulso cardíaco suave (~0,8 Hz): sube rápido y decae; amplitud fija, el brillo base lo da la carga (k)
    const ph = (t / 1250) % 1; const beat = Math.exp(-6 * ph) * (1 - Math.exp(-40 * ph));
    if (map.getLayer('ba-vena-glow')) map.setPaintProperty('ba-vena-glow', 'line-opacity', ['*', 0.22 + 0.3 * beat, ['+', 0.4, ['get', 'k']]]);
    const u = (t / 1600) % 1;
    if (map.getLayer('ba-par-pulso')) {
      map.setPaintProperty('ba-par-pulso', 'circle-radius', ['+', 5, ['*', 22 * u, ['min', 1.4, ['/', ['sqrt', ['get', 's']], 8]]]]);
      map.setPaintProperty('ba-par-pulso', 'circle-stroke-opacity', 0.7 * (1 - u) ** 1.5);
    }
    if (map.getLayer('ba-iso-glow')) map.setPaintProperty('ba-iso-glow', 'line-opacity', 0.38 + 0.18 * Math.sin(t / 900));
  };
  st.raf = requestAnimationFrame(loop);
}

function mostrar(map: MLMap) {
  for (const id of CAPAS) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', st.on ? 'visible' : 'none');
  latido(map);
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

// dibuja en el mapa lo propio de la selección (radios, esquinas, servicios, isócrona, paradas en pulso)
async function dibujarSeleccion(ctx: Contexto, sel: Seleccion, f: Ficha) {
  const map = ctx.map; const d = st.d!; st.sel = sel.punto;
  src(map, 'ba-anillos')?.setData(turf.featureCollection([500, 1000].map((r) => {
    const c = turf.circle(sel.punto, r / 1000, { steps: 96 }); return turf.lineString(c.geometry.coordinates[0], { t: `${r === 500 ? '500 m' : '1 km'}` });
  })));
  const enEsq = new Set(f.esquinas.map((e) => e[0] + '|' + e[1]));
  src(map, 'ba-esq')?.setData({ type: 'FeatureCollection', features: d.esquinas.filter((e) => e[2] >= 30 || enEsq.has(e[0] + '|' + e[1])).map((e) => ({
    type: 'Feature', geometry: { type: 'Point', coordinates: [e[7], e[8]] },
    properties: { n: e[2], f: e[3], en: enEsq.has(e[0] + '|' + e[1]), rk: enEsq.has(e[0] + '|' + e[1]) ? 1 : -1, c: `${e[0]} / ${e[1]}` } })) });
  const sv: GeoJSON.Feature[] = [
    ...f.colegios.map((c) => turf.point([c[0], c[1]], { t: 'e' })),
    ...f.salud.filter((s: any) => s.d <= 1000).map((s) => turf.point([s[0], s[1]], { t: 's' })),
    ...f.verdes.map((v) => turf.point([v[0], v[1]], { t: 'v', a: v[4] })),
  ];
  src(map, 'ba-serv')?.setData(turf.featureCollection(sv));
  st.paradasSel = [...f.bus500, ...f.estaciones];
  pintarHora(map);
  try {
    const iso = await isocrona(ctx.data, sel.punto[0], sel.punto[1], 10, 1.25);
    src(map, 'ba-iso')?.setData(iso ? iso.borde : EMPTY); src(map, 'ba-iso-red')?.setData(iso ? iso.tramos : EMPTY);
    if (iso) { f.isoAreaM2 = iso.borde.properties?.area_m2 ?? turf.area(iso.borde); f.isoMetros = iso.metros; }
  } catch (e) { console.warn('[barrio] isócrona', e); }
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

async function panel(ctx: Contexto, sel: Seleccion, el: HTMLElement) {
  const c = ctx.panel('Impacto en el barrio');
  c.innerHTML = '<div class="note">Calculando radio de 500 m y 1 km…</div>';
  const d = await cargar(ctx); const f = await fichaDe(ctx, sel);
  await dibujarSeleccion(ctx, sel, f);
  const s = st.slot; const e0 = f.estaciones[0];
  const est = f.estaciones.map((x: any) => [esc(`${x[2] === 1 ? 'M' : 'T'} ${x[4]}`) + `<br><small style="color:#71717a">${esc(x[9])} · ${fmt(x.d)} m</small>`, fmt(x[6]), fmt(x[8]), `p${x[7]}`]);
  const pars = f.topPar.map((x) => [esc(`${x[3]} ${x[4]}`), fmt(x[6]), fmt(x[8]), `p${x[7]}`]);
  const vh = f.pob1k ? f.verdeM2 / f.pob1k : 0;
  const mat = f.colegios.reduce((a, x) => a + x[3], 0);
  const z = f.eod; const pr = f.proyecto;
  c.innerHTML = `
    <div class="note">Radios de 500 m y 1 km en el mapa; borde lila = lo que se alcanza caminando 10 min por la red vial real${f.isoAreaM2 ? ` (${fmt(f.isoAreaM2 / 1e4, 0)} ha, ${fmt((f.isoMetros ?? 0) / 1000, 1)} km de calles)` : ''}.
      Las venas laten con la carga de la media hora del escenario (<b>${hhmm(s)}</b>; mueve la hora abajo).</div>
    <div class="sec">1 · Transporte: carga vs oferta</div>
    ${e0 ? `<div class="note">Perfil diario de subidas en <b>${esc(e0[4])}</b> (día laboral, abril 2026):</div>${spark(e0[11], s, CIUDAD)}` : ''}
    ${est.length ? tabla(est, ['Estación (1 km)', 'sub. 6:30–8:30', 'trenes/h', 'carga']) : '<div class="note">Sin Metro ni tren en 1 km.</div>'}
    ${pars.length ? tabla(pars, ['Paradero (500 m)', 'sub. punta', 'buses/h', 'pct']) : ''}
    <div class="note">Percentil de Metro = subidas por tren en punta AM frente a las 126 estaciones (◐ derivado). Percentil de bus = subidas en punta frente a todos los paraderos.</div>
    ${pr ? `<div class="kv" style="border:1px solid #3f3f46;border-radius:6px;padding:6px;margin:6px 0"><b style="color:${GENTE}">Lo que agrega el proyecto</b><br>
      ${pr.viajes == null ? esc(pr.detalle) : `≈ <b>${fmt(pr.viajes)}</b> ${esc(pr.unidad)} en punta AM (◐ modelado). ${esc(pr.detalle)}`}
      ${pr.viajes != null && z && z.pct_auto > 5 ? (() => { const tot = pr.viajes! / (z.pct_auto / 100); const tp = tot * (z.pct_tp / 100);
        return `<br>Si el proyecto replica la partición de su zona EOD (${fmt(z.pct_auto, 0)} % auto, ${fmt(z.pct_tp, 0)} % TP; supuesto: 1 persona por auto): ≈ ${fmt(tot)} viajes de personas, ≈ <b>${fmt(tp)}</b> en TP en la hora punta${e0 ? ` (${fmt(tp / Math.max(1, e0[8]), 1)} personas más por tren de ${esc(e0[4])} si todas usaran esa estación, que hoy sube ${fmt(e0[10])} por tren)` : ''}. ◐ modelado.`; })() : ''}</div>` : '<div class="note">Dibuja un proyecto (herramienta Proyecto) para estimar los viajes que agregaría.</div>'}
    <div id="ba-rt"><div class="note">Tiempo real: consultando…</div></div>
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
      <div class="note">● medido en 2012: la ciudad cambió (L3, L6, L4A ya existían o no); úsese como patrón, no como cifra actual.</div>` : '<div class="note">Fuera de las zonas EOD 2012.</div>'}
    <div class="note" style="margin-top:6px">Método y referencias: ${esc(MOD.ciencia.metodo)}</div>`;
  tiempoReal(f, el.querySelector('#ba-rt') as HTMLElement | null);
}

function barraModal(z: any) {
  const xs = [['TP', z.pct_tp, CIUDAD], ['auto', z.pct_auto, '#71717a'], ['a pie', z.pct_caminata, GENTE], ['bici', z.pct_bici, SUELO]] as [string, number, string][];
  const tot = xs.reduce((a, x) => a + (x[1] || 0), 0) || 1;
  return `<div style="display:flex;height:14px;border-radius:4px;overflow:hidden;margin:4px 0">${xs.map(([n, v, c]) => `<div title="${n} ${fmt(v, 1)} %" style="width:${(100 * (v || 0)) / tot}%;background:${c}"></div>`).join('')}</div>
    <div class="note">${xs.map(([n, v, c]) => `<span style="color:${c}">■</span> ${n} ${fmt(v, 0)} %`).join(' · ')} (resto: otros modos)</div>`;
}

async function tiempoReal(f: Ficha, el: HTMLElement | null) {
  if (!el) return;
  const par = [...f.bus500].sort((a: any, b: any) => a.d - b.d)[0];
  const partes: string[] = [];
  const ctl = (ms: number) => { const a = new AbortController(); setTimeout(() => a.abort(), ms); return a.signal; };
  if (par) {
    try {
      const r = await fetch(`${PROXY}/red/prediccion?paradero=${encodeURIComponent(par[3])}`, { signal: ctl(8000) }).then((x) => x.json());
      const its = (r?.servicios?.item ?? []).filter((i: any) => i.horaprediccionbus1).slice(0, 5);
      partes.push(`<b>${esc(par[3])}</b> ${esc(par[4])}: ${its.length ? its.map((i: any) => `<span style="color:${GENTE}">${esc(i.servicio)}</span> ${esc(i.horaprediccionbus1)}`).join(' · ') : 'sin buses próximos informados'}`);
    } catch { partes.push(`<span style="color:#71717a">Llegadas de buses: levanta el proxy en 8788 (python3 scripts/movilidad/proxy_tiempo_real.py --port 8788).</span>`); }
  }
  try {
    const [info, stat] = await Promise.all([fetch(`${GBFS}/station_information`, { signal: ctl(8000) }).then((x) => x.json()), fetch(`${GBFS}/station_status`, { signal: ctl(8000) }).then((x) => x.json())]);
    const byId = new Map((stat?.data?.stations ?? []).map((s: any) => [s.station_id, s]));
    const near = (info?.data?.stations ?? []).map((s: any) => ({ s, d: Math.hypot((s.lon - f.p[0]) * 93000, (s.lat - f.p[1]) * 110540) })).filter((x: any) => x.d <= 1000).sort((a: any, b: any) => a.d - b.d).slice(0, 3);
    partes.push(near.length ? 'Bike Santiago: ' + near.map((x: any) => { const s: any = byId.get(x.s.station_id); return `${esc(x.s.name)} <b>${s?.num_bikes_available ?? '?'}</b> bicis / ${s?.num_docks_available ?? '?'} anclajes (${fmt(x.d)} m)`; }).join(' · ') : 'Bike Santiago: sin estaciones en 1 km.');
  } catch { partes.push('<span style="color:#71717a">Bike Santiago: sin respuesta del GBFS.</span>'); }
  el.innerHTML = `<div class="note">● en vivo · ${partes.join('<br>')}</div>`;
}

// ------------------------------------------------------------------ módulo
const MOD: ModuloSim = {
  id: 'barrio', nombre: 'Impacto en el barrio', orden: 45,
  pregunta: '¿Cuánto aprieta este proyecto al transporte, qué tan seguras son sus esquinas, qué servicios le faltan y quién llega al barrio?',
  estratos: ['ciudad', 'gente'],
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
    ctx.alCambiarEscenario((e) => { const s = slotDe(e.fecha); if (s !== st.slot) { st.slot = s; if (st.on) pintarHora(ctx.map); } });
  },
  activar(ctx, on) {
    st.on = on;
    if (on) cargar(ctx).then((d) => { st.d = d; pintarHora(ctx.map); }).catch((e) => console.error('[barrio]', e));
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
