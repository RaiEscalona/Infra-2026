// Módulo subsuelo: Resonancia (periodo del suelo vs periodo del edificio), Agua bajo los pies (napas, acuíferos, escasez)
// y Testigo (lecturas de roca, agua y suelo para el sondaje). Datos derivados en data/sim/subsuelo/web (scripts/sim/subsuelo/).
import maplibregl, { type GeoJSONSource, type Map as MLMap } from 'maplibre-gl';
import * as turf from '../../geo';
import { esc } from '../../datalayers';
import { ESTRATOS, type Contexto, type Lectura, type ModuloSim, type Seleccion } from '../contrato';
import { modoAnalisis, ponerCartel, quitarCartel, marcarSeleccion, quitarMarca, centrarEn, nombreSel, alturaSel } from '../_f5a/vista';

const COLOR = Object.fromEntries(ESTRATOS.map((e) => [e.id, e.color])) as Record<string, string>;
const ROCA = COLOR.roca, AGUA = COLOR.agua, SUELO = COLOR.suelo;
// rampa de resonancia que parte del color del estrato roca
const RAMPA: [number, string][] = [[0, '#2a2230'], [0.55, '#3d2a30'], [0.8, '#9a3412'], [0.95, '#fb923c'], [1, '#fde68a']];

// Leyton et al. (2011), Tablas 1 y 2: rangos por unidad geológica superficial de la cuenca de Santiago.
const T_MIN = 0.5, T_MAX = 2.0;
const Q_LO = 0.8, Q_HI = 1.25; // "cociente cercano a 1": criterio del módulo (±20–25 %)
const ZONAS: Record<string, { nombre: string; t: string; vs: string; nivel: number; fill: string; frase: string }> = {
  ceniza: { nombre: 'Cenizas volcánicas (Unidad VI)', t: '≥ 0,5', vs: '150–400', nivel: 0.9, fill: '#c2410c',
    frase: 'Ignimbrita Pudahuel: suelo blando que amplifica; en 1985 tuvo intensidades 7 a 8,5 (MSK).' },
  finos: { nombre: 'Finos con napa somera (≈ Unidad VII)', t: '≥ 0,5', vs: '150–400', nivel: 0.85, fill: '#ea580c',
    frase: 'Sedimento cuaternario donde el PRMS marca napa somera: se trata como limos y arcillas saturados.' },
  grava: { nombre: 'Gravas del Mapocho y Maipo (Unidad II)', t: '< 0,5 (sin peak claro)', vs: '400–800', nivel: 0.35, fill: '#7c3a1d',
    frase: 'Gravas densas y rígidas: casi no amplifican; no se les mide un periodo característico.' },
  sedimento: { nombre: 'Sedimento antiguo (sin clasificar)', t: 's/d', vs: 's/d', nivel: 0.4, fill: '#57341f',
    frase: 'Depósito plio-pleistoceno sin datos de periodo publicados en Leyton et al. (2011).' },
  roca: { nombre: 'Roca (Unidad I)', t: '—', vs: '> 760 (roca)', nivel: 0.1, fill: '#3b2418',
    frase: 'Cerros de roca: sin amplificación por suelo.' },
};
const CUS_NIVEL: Record<string, number> = { I: 1, II: 0.88, III: 0.75, IV: 0.62, V: 0.5, VI: 0.38, VII: 0.25, VIII: 0.12 };

const REFS = [
  'Leyton F., Sepúlveda S.A., Astroza M., Rebolledo S., Acevedo P., Ruiz S., González L., Foncea C. (2011). Seismic zonation of the Santiago Basin, Chile. 5th Int. Conf. on Earthquake Geotechnical Engineering, Santiago, paper SMSLF. https://www.issmge.org/uploads/publications/59/67/5.6.SMSLF.pdf',
  'Bonnefoy-Claudet S., Baize S., Bonilla L.F., Berge-Thierry C., Pasten C., Campos J., Volant P., Verdugo R. (2009). Site effect evaluation in the basin of Santiago de Chile using ambient noise measurements. Geophys. J. Int. 176(3):925–937. doi:10.1111/j.1365-246X.2008.04020.x',
  'ASCE/SEI 7-16 (2017). Minimum Design Loads for Buildings, §12.8.2.1, ec. 12.8-8: periodo aproximado Ta = 0,1·N (marcos, N ≤ 12).',
  'SERNAGEOMIN (2003). Mapa Geológico de Chile 1:1.000.000, versión digital (unidades Q1, Qf, Pl3t).',
  'PRMS (MINVU/SEREMI RM). Art. 8.2.1.1.a.2 Riesgo de inundación por napas freáticas (data/ambiente/web/riesgos_prms_napas.geojson).',
  'DGA (MOP). Áreas de restricción y zonas de prohibición de acuíferos (SHAC); decretos de escasez hídrica 2008–2022; red hidrométrica (control de nivel). IDE DGA, rest-sit.mop.gob.cl.',
  'DGA (2026). Derechos de aprovechamiento de aguas concedidos, Región Metropolitana (Derechos_Concedidos_XIII_Region.xls).',
  'CIREN (2021). Capacidad de uso del suelo, Región Metropolitana.',
  'Vargas G., Klinger Y., Rockwell T.K., et al. (2014). Probing large intraplate earthquakes at the west flank of the Andes. Geology 42(12):1083–1086. doi:10.1130/G35741.1',
  'GEM Global Active Faults / Active Tectonics of the Andes; Falla San Ramón (fallasdechile.sitios.ing.uc.cl).',
];

type FC = GeoJSON.FeatureCollection;
const EMPTY: FC = { type: 'FeatureCollection', features: [] };
const S = { derechos: EMPTY, zonas: EMPTY, napas: EMPTY, shac: EMPTY, escasez: EMPTY, pozos: EMPTY, cus: EMPTY, fallas: EMPTY, amenaza: EMPTY, resumen: {} as any };
let activo = false, raf = 0, corteT0 = 0, corteSel: { punto: [number, number]; capas: { color: string; r: number }[] } | null = null;
let opEdifNucleo: any = null;
const pop = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 8, className: 'ss-pop' });

const fmt = (x: number, d = 1) => x.toLocaleString('es-CL', { maximumFractionDigits: d, minimumFractionDigits: d });
const getJ = async (u: string) => { try { const r = await fetch(u); return r.ok ? r.json() : EMPTY; } catch { return EMPTY; } };
const enPoligono = (fc: FC, p: [number, number]) => fc.features.filter((f) => /Polygon/.test(f.geometry?.type ?? '') && turf.booleanPointInPolygon(p, f));

function distLinea(p: [number, number], f: any): number {
  // distancia mínima (km) punto–polilínea, proyección equirectangular local
  const k = Math.cos((p[1] * Math.PI) / 180) * 111.32, kl = 110.57;
  let best = Infinity;
  const segs = (c: number[][]) => { for (let i = 0; i < c.length - 1; i++) {
    const ax = (c[i][0] - p[0]) * k, ay = (c[i][1] - p[1]) * kl, bx = (c[i + 1][0] - p[0]) * k, by = (c[i + 1][1] - p[1]) * kl;
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy; const t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  } };
  const g = f.geometry; if (g.type === 'LineString') segs(g.coordinates); else if (g.type === 'MultiLineString') g.coordinates.forEach(segs);
  return best;
}

function zonaEn(p: [number, number]) {
  const f = enPoligono(S.zonas, p)[0];
  return f ? { id: String(f.properties!.zona), props: f.properties! } : null;
}

/** Pisos cuyo periodo (0,1·N) cae en el cociente [Q_LO, Q_HI] respecto de algún periodo del suelo en [T_MIN, T_MAX]. */
function pisosEvitar() { return { desde: Math.ceil((Q_LO * T_MIN) / 0.1), hasta: Math.floor((Q_HI * T_MAX) / 0.1), nucleoDesde: T_MIN / 0.1, nucleoHasta: T_MAX / 0.1 }; }
function cociente(N: number) { const T = 0.1 * N; return { T, q: T / Math.min(Math.max(T, T_MIN), T_MAX) }; }

// ---------------------------------------------------------------- capas
const CAPAS = ['ss-zonas', 'ss-zonas-l', 'ss-napas', 'ss-napas-l', 'ss-shac-l', 'ss-der', 'ss-pozos', 'ss-fallas-glow', 'ss-fallas', 'ss-edif', 'ss-edif-res', 'ss-corte', 'ss-corte-l', 'ss-ripple'];

function addCapas(ctx: Contexto) {
  const map = ctx.map;
  map.addSource('ss-zonas', { type: 'geojson', data: S.zonas });
  map.addSource('ss-napas', { type: 'geojson', data: S.napas });
  map.addSource('ss-shac', { type: 'geojson', data: S.shac });
  map.addSource('ss-der', { type: 'geojson', data: S.derechos });
  map.addSource('ss-pozos', { type: 'geojson', data: S.pozos });
  map.addSource('ss-fallas', { type: 'geojson', data: S.fallas });
  map.addSource('ss-corte', { type: 'geojson', data: EMPTY });
  map.addSource('ss-edif', { type: 'vector', url: `pmtiles://${location.origin}${ctx.data('sim/subsuelo/web/edificios_resonancia.pmtiles')}` });
  const vis = { visibility: 'none' } as const;
  map.addLayer({ id: 'ss-zonas', type: 'fill', source: 'ss-zonas', layout: vis,
    paint: { 'fill-color': ['match', ['get', 'zona'], ...Object.entries(ZONAS).flatMap(([k, z]) => [k, z.fill]), '#3b2418'] as any,
      'fill-opacity': ['match', ['get', 'zona'], 'ceniza', 0.5, 'finos', 0.45, 'grava', 0.32, 'roca', 0.3, 0.22] } }, 'anchor-data');
  map.addLayer({ id: 'ss-zonas-l', type: 'line', source: 'ss-zonas', layout: vis,
    paint: { 'line-color': ['match', ['get', 'zona'], 'ceniza', '#fb923c', 'finos', '#fb923c', '#d6a77a'], 'line-width': 1.4, 'line-opacity': 0.8, 'line-blur': 0.4 } }, 'anchor-data');
  map.addLayer({ id: 'ss-napas', type: 'fill', source: 'ss-napas', layout: vis, paint: { 'fill-color': AGUA, 'fill-opacity': 0.16 } }, 'anchor-data');
  map.addLayer({ id: 'ss-napas-l', type: 'line', source: 'ss-napas', layout: vis,
    paint: { 'line-color': AGUA, 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 0.8, 15, 2.4], 'line-blur': 1.2, 'line-opacity': 0.85 } }, 'anchor-overlay');
  map.addLayer({ id: 'ss-shac-l', type: 'line', source: 'ss-shac', layout: vis,
    paint: { 'line-color': AGUA, 'line-width': 1, 'line-dasharray': [3, 2], 'line-opacity': ['match', ['get', 'tipo'], 'Zona de Prohibicion', 0.75, 'Area de Restriccion', 0.55, 0.25] } }, 'anchor-overlay');
  map.addLayer({ id: 'ss-der', type: 'circle', source: 'ss-der', layout: vis,
    paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, ['interpolate', ['linear'], ['coalesce', ['get', 'caudal_ls'], 0], 0, 1, 100, 4, 1000, 9],
      15, ['interpolate', ['linear'], ['coalesce', ['get', 'caudal_ls'], 0], 0, 3, 100, 10, 1000, 22]],
      'circle-color': AGUA, 'circle-opacity': 0.18, 'circle-blur': 0.6, 'circle-pitch-alignment': 'map' } }, 'anchor-data');
  map.addLayer({ id: 'ss-pozos', type: 'circle', source: 'ss-pozos', layout: vis,
    paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 2.5, 15, 6], 'circle-color': AGUA, 'circle-opacity': 0.85,
      'circle-stroke-color': '#0c4a6e', 'circle-stroke-width': 1, 'circle-blur': 0.2 } }, 'anchor-overlay');
  map.addLayer({ id: 'ss-fallas-glow', type: 'line', source: 'ss-fallas', layout: vis,
    paint: { 'line-color': ROCA, 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 6, 15, 22], 'line-blur': 10, 'line-opacity': 0.45 } }, 'anchor-overlay');
  map.addLayer({ id: 'ss-fallas', type: 'line', source: 'ss-fallas', layout: vis,
    paint: { 'line-color': '#fdba74', 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1.2, 15, 3], 'line-opacity': 0.95 } }, 'anchor-overlay');
  const hExpr: any = ['interpolate', ['linear'], ['zoom'], 13, 0, 14.5, ['get', 'h']];
  map.addLayer({ id: 'ss-edif', type: 'fill-extrusion', source: 'ss-edif', 'source-layer': 'edif', minzoom: 13, layout: vis,
    paint: { 'fill-extrusion-color': ['interpolate', ['linear'], ['get', 'i'], ...RAMPA.flat()], 'fill-extrusion-height': hExpr,
      'fill-extrusion-base': ['get', 'b'], 'fill-extrusion-opacity': 0.92, 'fill-extrusion-vertical-gradient': true } } as any, 'anchor-buildings');
  map.addLayer({ id: 'ss-edif-res', type: 'fill-extrusion', source: 'ss-edif', 'source-layer': 'edif', minzoom: 13, layout: vis, filter: ['==', ['get', 'r'], 1],
    paint: { 'fill-extrusion-color': '#fde68a', 'fill-extrusion-height': hExpr, 'fill-extrusion-base': ['get', 'b'],
      'fill-extrusion-opacity': 0.9, 'fill-extrusion-vertical-gradient': true } } as any, 'anchor-buildings');
  // corte de terreno: anillos concéntricos (suelo afuera → agua → roca al centro) y una onda que se expande
  map.addLayer({ id: 'ss-corte', type: 'fill', source: 'ss-corte', layout: vis, filter: ['==', ['get', 't'], 'anillo'],
    paint: { 'fill-color': ['get', 'color'], 'fill-opacity': ['get', 'op'] } }, 'anchor-overlay');
  map.addLayer({ id: 'ss-corte-l', type: 'line', source: 'ss-corte', layout: vis, filter: ['==', ['get', 't'], 'anillo'],
    paint: { 'line-color': ['get', 'color'], 'line-width': 2, 'line-blur': 1.5, 'line-opacity': 0.9 } }, 'anchor-overlay');
  map.addLayer({ id: 'ss-ripple', type: 'line', source: 'ss-corte', layout: vis, filter: ['==', ['get', 't'], 'onda'],
    paint: { 'line-color': ROCA, 'line-width': 3, 'line-blur': 3, 'line-opacity': ['get', 'op'] } }, 'anchor-overlay');

  map.on('mousemove', 'ss-edif', (e) => {
    const p: any = e.features?.[0]?.properties; if (!p || !activo) return;
    map.getCanvas().style.cursor = 'pointer';
    const z = ZONAS[p.z] ?? ZONAS.finos;
    pop.setLngLat(e.lngLat).setHTML(`<div class="mono" style="font-size:11px;line-height:1.45">
      <b style="color:${p.r ? '#fde68a' : '#fdba74'}">${p.r ? 'Posible resonancia' : 'Fuera de resonancia'}</b><br>${p.n === 0 ? 'Sin pisos confiables (nave o altura satelital GHSL): no se evalúa.<br>' : ''}
      ${p.n} pisos · T ≈ ${fmt(p.t, 1)} s · cociente ${fmt(p.q, 2)}<br>suelo: ${esc(z.nombre)} · T suelo 0,5–2 s<br><span style="opacity:.7">○ estimado · Leyton 2011 · ASCE 7-16</span></div>`).addTo(map);
  });
  map.on('mouseleave', 'ss-edif', () => { map.getCanvas().style.cursor = ''; pop.remove(); });
  const tip = (capa: string, html: (p: any) => string) => {
    map.on('mousemove', capa, (e) => { const p: any = e.features?.[0]?.properties; if (!p || !activo) return;
      map.getCanvas().style.cursor = 'pointer'; pop.setLngLat(e.lngLat).setHTML(`<div class="mono" style="font-size:11px;line-height:1.45">${html(p)}</div>`).addTo(map); });
    map.on('mouseleave', capa, () => { map.getCanvas().style.cursor = ''; pop.remove(); });
  };
  tip('ss-pozos', (p) => `<b style="color:${AGUA}">Pozo DGA de control de nivel</b><br>${esc(String(p.nombre ?? ''))}<br><span style="opacity:.7">medido · DGA red hidrométrica</span>`);
  tip('ss-der', (p) => `<b style="color:${AGUA}">Derecho de agua subterránea</b><br>${fmt(Number(p.caudal_ls ?? 0), 1)} l/s concedidos<br><span style="opacity:.7">medido · DGA 2026 (caudal concedido, no bombeado)</span>`);
  tip('ss-fallas', (p) => `<b style="color:#fdba74">Falla activa</b><br>${esc(String(p.name ?? p.Name ?? p.nombre ?? 'sin nombre'))}<br><span style="opacity:.7">medido · GEM / UC</span>`);
  tip('ss-zonas', (p) => { const z = ZONAS[p.zona]; return z ? `<b style="color:#fdba74">${esc(z.nombre)}</b><br>Período del suelo: ${esc(z.t)} s · Vs30 ${esc(z.vs)} m/s<br><span style="opacity:.7">estimado · Leyton et al. 2011</span>` : ''; });
}

function radioCorte(map: MLMap) { return Math.max(80, Math.min(6000, 320 * 2 ** (15.5 - map.getZoom()))); } // m

function dibujarCorte(map: MLMap) {
  const src = map.getSource('ss-corte') as GeoJSONSource | undefined; if (!src) return;
  if (!corteSel || !activo) { src.setData(EMPTY); return; }
  const R = radioCorte(map) / 1000; const t = (performance.now() - corteT0) / 1000;
  const grow = 1 - (1 - Math.min(1, t / 0.8)) ** 3;
  const feats: any[] = [];
  // del borde al centro: suelo, agua, roca. Cada anillo es una corona.
  const capas = corteSel.capas; const n = capas.length;
  capas.forEach((c, i) => {
    const r0 = R * grow * (n - i) / n, r1 = R * grow * (n - i - 1) / n;
    const outer = turf.circle(corteSel!.punto, Math.max(0.001, r0), { steps: 72 }).geometry.coordinates[0];
    const rings = [outer];
    if (r1 > 0.001) rings.push([...turf.circle(corteSel!.punto, r1, { steps: 72 }).geometry.coordinates[0]].reverse());
    feats.push(turf.polygon(rings, { t: 'anillo', color: c.color, op: 0.22 + 0.4 * (i / Math.max(1, n - 1)) }));
  });
  // ondas sísmicas: 3 frentes que se expanden desde el centro (periodo de 2,4 s)
  for (let k = 0; k < 3; k++) {
    const u = ((t / 2.4 + k / 3) % 1);
    feats.push({ ...turf.circle(corteSel.punto, Math.max(0.001, R * (0.15 + 1.9 * u)), { steps: 72 }), properties: { t: 'onda', op: 0.55 * (1 - u) * grow } });
    feats[feats.length - 1].geometry = { type: 'LineString', coordinates: feats[feats.length - 1].geometry.coordinates[0] };
  }
  src.setData(turf.featureCollection(feats) as any);
}

const PULSO_MS = 7000;
function loop(map: MLMap) {
  cancelAnimationFrame(raf);
  let last = 0;
  const t0 = performance.now();
  const step = (now: number) => {
    if (!activo) return;
    // el pulso dura unos segundos tras activar o sondear; luego se detiene para que el mapa quede en reposo (0 renders)
    if (now - Math.max(t0, corteT0) > PULSO_MS) { raf = 0; return; }
    if (now - last >= 40) { // ≤25 Hz de actualización de propiedades: suave y barato
      last = now;
      const s = Math.sin(now / 1000 * Math.PI * 2 / 1.6); // oscilación de 1,6 s
      if (map.getLayer('ss-edif-res')) {
        map.setPaintProperty('ss-edif-res', 'fill-extrusion-opacity', 0.72 + 0.22 * (0.5 + 0.5 * s));
        map.setPaintProperty('ss-edif-res', 'fill-extrusion-height',
          ['interpolate', ['linear'], ['zoom'], 13, 0, 14.5, ['*', ['get', 'h'], 1 + 0.025 * s]] as any);
      }
      if (corteSel) dibujarCorte(map);
    }
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}

function leyendaHtml() {
  return `<div class="note">Elige un edificio o haz clic en el mapa: verás su tipo de suelo, el período del suelo y si su altura entra en resonancia.</div>`;
}

// ---------------------------------------------------------------- lecturas
function lecturas(sel: Seleccion): { ls: Lectura[]; capas: { color: string; r: number }[] } {
  const p = sel.punto; const ls: Lectura[] = [];
  const z = zonaEn(p); const zi = z ? ZONAS[z.id] : null;
  const fuenteZ = 'Leyton et al. 2011 · SERNAGEOMIN 1:1M';
  // ROCA
  if (z && zi) {
    ls.push({ estrato: 'roca', etiqueta: 'Tipo de suelo sísmico', valor: zi.nombre.replace(/^(\S+).*\((.*)\)$/, '$1 ($2)').replace('Unidad ', ''), nivel: zi.nivel, confianza: 'estimado', fuente: fuenteZ, detalle: `${zi.nombre}. ${zi.frase}` });
    ls.push({ estrato: 'roca', etiqueta: 'Periodo del suelo', valor: zi.t, unidad: zi.t === '—' || zi.t === 's/d' ? '' : 's', nivel: zi.nivel, confianza: 'estimado', fuente: 'Leyton et al. 2011, Tabla 1 (H/V)',
      detalle: z.id === 'grava' ? 'Sobre grava no se identificó un periodo característico: bajo contraste con la roca.' : z.id === 'roca' ? 'Roca: no aplica periodo de sitio.' : 'Medido con microtrepidaciones H/V en esta unidad: entre 0,5 y 2 segundos.' });
    const g = z.props;
    ls.push({ estrato: 'roca', etiqueta: 'Geología superficial', valor: String(g.geo), nivel: zi.nivel * 0.8, confianza: 'medido', fuente: 'SERNAGEOMIN 1:1M (2003)', detalle: `${g.composicion ?? ''}, ${g.epoca ?? ''}.` });
    if (z.id === 'ceniza' || z.id === 'finos') {
      const pe = pisosEvitar();
      ls.push({ estrato: 'roca', etiqueta: 'Pisos en posible resonancia', valor: `${pe.nucleoDesde}–${pe.nucleoHasta}`, unidad: 'pisos', nivel: 0.8, confianza: 'estimado', fuente: 'T=0,1·N (ASCE 7-16) vs Leyton 2011',
        detalle: `Un edificio de ${pe.nucleoDesde} a ${pe.nucleoHasta} pisos vibra con un periodo parecido al del suelo (margen hasta ${pe.desde}–${pe.hasta}). Pide estudio de sitio con H/V.` });
    }
  }
  if (sel.proyecto && z) {
    const N = sel.proyecto.pisos; const { T, q } = cociente(N);
    const blando = z.id === 'ceniza' || z.id === 'finos';
    const res = blando && q >= Q_LO && q <= Q_HI;
    ls.push({ estrato: 'roca', etiqueta: `Resonancia del proyecto (${N} pisos)`, valor: blando ? (res ? 'posible' : 'improbable') : 'no aplica', nivel: res ? 1 : 0.2,
      confianza: 'estimado', fuente: 'T=0,1·N (ASCE 7-16) · Leyton 2011',
      detalle: blando ? `Periodo del edificio ≈ ${fmt(T, 1)} s frente a 0,5–2 s del suelo (cociente ${fmt(q, 2)}).` : 'Suelo rígido o roca: sin periodo de suelo que amplifique.' });
  }
  let dSR = Infinity; for (const f of S.fallas.features) if ((f.properties as any)?.falla_san_ramon || (f.properties as any)?.Name) dSR = Math.min(dSR, distLinea(p, f));
  let dAny = Infinity; for (const f of S.fallas.features) dAny = Math.min(dAny, distLinea(p, f));
  if (isFinite(dSR)) ls.push({ estrato: 'roca', etiqueta: 'Distancia a la Falla San Ramón', valor: fmt(dSR, 1), unidad: 'km', nivel: Math.max(0.05, 1 - dSR / 25), confianza: 'medido',
    fuente: 'Traza Falla San Ramón (UC) · GEM', detalle: enPoligono(S.amenaza, p).length ? 'Dentro de la franja de amenaza tectónica de la falla.' : 'Falla activa cortical al pie de la cordillera, capaz de sismos de M 6,9 a 7,5 (Vargas et al. 2014).' });
  else if (isFinite(dAny)) ls.push({ estrato: 'roca', etiqueta: 'Falla activa más cercana', valor: fmt(dAny, 1), unidad: 'km', nivel: Math.max(0.05, 1 - dAny / 25), confianza: 'medido', fuente: 'GEM Global Active Faults' });

  // AGUA
  const napa = enPoligono(S.napas, p)[0];
  ls.push({ estrato: 'agua', etiqueta: 'Napa freática somera', valor: napa ? 'somera' : 'no mapeada', nivel: napa ? 0.9 : 0.15, confianza: 'medido', fuente: 'PRMS Art. 8.2.1.1.a.2',
    detalle: napa ? `El PRMS marca riesgo de inundación por napa freática en ${(napa.properties as any)?.comuna ?? 'esta zona'}: el agua está cerca de la superficie; ojo con subterráneos.` : 'El plan regulador no marca napa somera aquí (no significa que no haya agua).' });
  const sh = enPoligono(S.shac, p)[0]?.properties as any;
  if (sh) ls.push({ estrato: 'agua', etiqueta: 'Acuífero (sector DGA)', valor: sh.tipo === 'Abierto' ? 'abierto' : sh.tipo.replace('Zona de Prohibicion', 'prohibición').replace('Area de Restriccion', 'restricción'),
    nivel: sh.tipo === 'Zona de Prohibicion' ? 0.95 : sh.tipo === 'Area de Restriccion' ? 0.7 : 0.25, confianza: 'medido', fuente: `DGA · SHAC ${sh.shac}`,
    detalle: sh.tipo === 'Abierto' ? `Sector ${sh.shac}: aún se pueden pedir derechos nuevos.` : `Sector ${sh.shac} (${sh.acuifero}): no hay agua subterránea disponible para derechos nuevos permanentes${sh.anio_res ? ` desde ${sh.anio_res}` : ''}.` });
  const anios = [...new Set(enPoligono(S.escasez, p).map((f) => (f.properties as any).anio))].sort();
  ls.push({ estrato: 'agua', etiqueta: 'Años con decreto de escasez', valor: anios.length, unidad: anios.length === 1 ? 'año' : 'años', nivel: Math.min(1, anios.length / 8), confianza: 'medido', fuente: 'DGA decretos 2008–2022',
    detalle: anios.length ? `Decretos de escasez hídrica que cubren este punto: ${anios.join(', ')}.` : 'Ningún decreto de escasez cubrió este punto entre 2008 y 2022.' });
  let dp = Infinity, np = '';
  for (const f of S.pozos.features) { const d = turf.distance(p, (f.geometry as any).coordinates); if (d < dp) { dp = d; np = (f.properties as any).nombre; } }
  if (isFinite(dp)) ls.push({ estrato: 'agua', etiqueta: 'Pozo DGA de control de nivel', valor: fmt(dp, 1), unidad: 'km', nivel: Math.max(0.05, 1 - dp / 10), confianza: 'medido', fuente: 'DGA red hidrométrica',
    detalle: `El más cercano es «${np}». Ahí la DGA mide la profundidad del agua; este visor aún no trae la serie.` });

  let nd = 0, qd = 0;
  for (const f of S.derechos.features) { if (turf.distance(p, (f.geometry as any).coordinates) <= 1) { nd++; qd += Number((f.properties as any).caudal_ls ?? 0); } }
  if (S.derechos.features.length) ls.push({ estrato: 'agua', etiqueta: 'Agua subterránea concedida (1 km)', valor: fmt(qd, 0), unidad: 'l/s', nivel: Math.min(1, qd / 500), confianza: 'medido',
    fuente: 'DGA derechos concedidos RM (2026)', detalle: `${nd} derechos de pozo a menos de 1 km. Es caudal concedido, no lo que se bombea.` });

  // SUELO
  const cus = enPoligono(S.cus, p)[0]?.properties as any;
  if (cus?.clase === 'N.C.') ls.push({ estrato: 'suelo', etiqueta: 'Capacidad de uso del suelo', valor: 'no clasificado', nivel: 0.1, confianza: 'medido', fuente: 'CIREN 2021',
    detalle: 'CIREN no clasifica este suelo (zona urbana o sin estudio agrológico).' });
  else if (cus?.clase) ls.push({ estrato: 'suelo', etiqueta: 'Capacidad de uso del suelo', valor: `clase ${cus.clase}`, nivel: CUS_NIVEL[cus.clase] ?? 0.3, confianza: 'medido', fuente: 'CIREN 2021',
    detalle: CUS_NIVEL[cus.clase] >= 0.75 ? 'Suelo agrícola de los mejores del país: urbanizarlo es irreversible.' : 'Suelo con limitaciones para la agricultura.' });
  if (zi && zi.vs !== 's/d') ls.push({ estrato: 'suelo', etiqueta: 'Rigidez del suelo (Vs30)', valor: zi.vs, unidad: 'm/s', nivel: zi.nivel * 0.9, confianza: 'estimado', fuente: 'Leyton et al. 2011, Tabla 2',
    detalle: 'Velocidad de onda de corte en los primeros 30 m: menos de 360 m/s es suelo blando.' });

  // corte en superficie: del borde al centro suelo → agua → roca
  const capas = [{ color: SUELO, r: 1 }];
  if (napa || sh) capas.push({ color: AGUA, r: 0.66 });
  capas.push({ color: zi ? zi.fill : ROCA, r: 0.4 });
  capas.push({ color: ROCA, r: 0.2 });
  return { ls, capas };
}

let ultSel: Seleccion | null = null;

/** Veredicto de la selección: suelo + período del suelo frente al período de su altura. */
function veredicto(sel: Seleccion): { corto: string; largo: string; etiqueta: string; color: string } {
  const z = zonaEn(sel.punto); const zi = z ? ZONAS[z.id] : null;
  const h = alturaSel(sel); const N = sel.proyecto?.pisos ?? (h ? Math.max(1, Math.round(h / 3)) : null);
  const T = N ? 0.1 * N : null;
  if (!z || !zi) return { corto: 'Fuera de la cuenca mapeada', largo: 'El mapa de suelos sísmicos (Leyton et al. 2011) cubre la cuenca de Santiago; aquí no hay unidad asignada.', etiqueta: 'sin dato de suelo', color: '#9b98a8' };
  const suelo = zi.nombre.replace(/^(\S+).*\((.*)\)$/, '$1 ($2)').replace('Unidad ', '');
  const blando = z.id === 'ceniza' || z.id === 'finos';
  const alt = h ? `${fmt(h, 0)} m (≈ ${N} pisos, T ≈ ${fmt(T!, 1)} s)` : N ? `${N} pisos (T ≈ ${fmt(T!, 1)} s)` : '';
  if (!blando) {
    const largo = `Suelo ${suelo}, período ${zi.t}${zi.t.includes('s/d') || zi.t === '—' ? '' : ' s'}: rígido, casi no amplifica.${alt ? ` Para ${alt}: baja resonancia.` : ' Cualquier altura: baja resonancia.'}`;
    return { corto: `${suelo} · baja resonancia`, largo, etiqueta: `${suelo} · T ${zi.t} s → baja resonancia${h ? ` para ${fmt(h, 0)} m` : ''}`, color: '#84cc16' };
  }
  if (T == null) return { corto: `${suelo} · suelo blando`, largo: `Período del suelo ${zi.t} s (0,5–2 s). Resuenan edificios de 5 a 20 pisos; elige un edificio para ver el suyo.`, etiqueta: `${suelo} · T ≥ 0,5 s · resuenan 5–20 pisos`, color: '#fb923c' };
  const { q } = cociente(N!);
  const res = q >= Q_LO && q <= Q_HI;
  return res
    ? { corto: `${suelo} · posible resonancia`, largo: `Período del suelo 0,5–2 s y el de ${alt}: cociente ${fmt(q, 2)} (≈ 1). Pide estudio de sitio H/V.`, etiqueta: `${suelo} · T suelo ≈ T edificio → posible resonancia`, color: '#fde68a' }
    : { corto: `${suelo} · resonancia improbable`, largo: `Suelo blando (0,5–2 s), pero ${alt} queda lejos (cociente ${fmt(q, 2)}).`, etiqueta: `${suelo} · T edificio ${fmt(T, 1)} s → resonancia improbable`, color: '#fb923c' };
}

function cartel(ctx: Contexto, sel?: Seleccion) {
  const v = sel ? veredicto(sel) : null;
  ponerCartel('subsuelo', {
    titulo: 'Subsuelo · resonancia y agua',
    linea: 'El color del suelo dice cuánto amplifica un sismo; los edificios en amarillo vibran al ritmo del suelo.',
    leyenda: [
      { color: ZONAS.ceniza.fill, texto: 'Cenizas · T ≥ 0,5 s' }, { color: ZONAS.finos.fill, texto: 'Finos + napa · T ≥ 0,5 s' },
      { color: ZONAS.grava.fill, texto: 'Gravas · T < 0,5 s' }, { color: ZONAS.roca.fill, texto: 'Roca' },
      { color: '#fde68a', texto: 'Edificio en resonancia' }, { color: AGUA, texto: 'Napa somera / pozo DGA', forma: 'punto' },
      { color: '#fdba74', texto: 'Falla activa', forma: 'linea' },
    ],
  }, v ? `<b>${esc(nombreSel(sel!))}</b> · ${esc(v.etiqueta)}` : 'Elige un edificio o haz clic en el mapa para leer su suelo.',
  sel ? () => ctx.map.easeTo({ center: sel.punto, zoom: Math.max(15, Math.min(17, ctx.map.getZoom())), duration: 900 }) : undefined);
}

function pintarSel(ctx: Contexto, sel: Seleccion) {
  const v = veredicto(sel);
  marcarSeleccion('subsuelo', ctx.map, sel.punto, `<b>${esc(nombreSel(sel))}</b> · ${esc(v.corto)}`);
  cartel(ctx, sel);
}

function leyendaResumen() {
  const r = S.resumen ?? {}; const pe = pisosEvitar();
  return r.edificios_suelo_blando ? `<div class="note mono" style="margin-top:8px">Cuenca: ${fmt(r.edificios_suelo_blando, 0)} edificios sobre suelo blando ·
      <b style="color:#fde68a">${fmt(r.edificios_posible_resonancia, 0)}</b> en posible resonancia (${pe.nucleoDesde}–${pe.nucleoHasta} pisos) · estimado</div>` : '';
}

const subsuelo: ModuloSim = {
  id: 'subsuelo',
  escala: { zoomMin: 13.5, zoomMax: 17 },
  nombre: 'Subsuelo: resonancia y agua',
  pregunta: '¿Este suelo hace vibrar más a un edificio de esta altura, y hay agua (o falta) bajo mis pies?',
  estratos: ['roca', 'agua', 'suelo'],
  orden: 10,
  ciencia: {
    metodo: 'Unidad sísmica de Leyton et al. (2011) asignada desde la geología SERNAGEOMIN 1:1M (Pl3t = cenizas, Unidad VI; Q1/Qf = gravas, Unidad II; '
      + 'Q1/Qf dentro de napa somera PRMS = finos saturados ≈ Unidad VII, estimado). Periodo del suelo por unidad (Tabla 1: ≥ 0,5 s en VI/VII, < 0,5 s en II; rango 0,05–2 s) '
      + 'y Vs30 (Tabla 2). Periodo del edificio T ≈ 0,1·N (ASCE 7-16 ec. 12.8-8). Cociente q = T / T_suelo más cercano en [0,5; 2] s; posible resonancia si 0,8 ≤ q ≤ 1,25 '
      + '(criterio del módulo). Agua: intersección con napas PRMS, sectores DGA (SHAC), decretos de escasez 2008–2022 y pozos de control de nivel DGA. Suelo: capacidad de uso CIREN.',
    refs: REFS,
  },
  async init(_ctx) {
    // Lo pesado (10 GeoJSON y capas) se carga en el primer activar(true) o leer(): ver cargar().
  },
  activar(ctx, on) {
    activo = on; const map = ctx.map;
    // los edificios del núcleo bajan de protagonismo (se restauran al salir)
    if (map.getLayer('edificios')) {
      if (on) { opEdifNucleo = map.getPaintProperty('edificios', 'fill-extrusion-opacity'); map.setPaintProperty('edificios', 'fill-extrusion-opacity', 0.35); }
      else if (opEdifNucleo != null) map.setPaintProperty('edificios', 'fill-extrusion-opacity', opEdifNucleo);
    }
    const el = ctx.panel('Subsuelo · roca, agua y suelo');
    el.innerHTML = on ? leyendaHtml() : '';
    modoAnalisis('subsuelo', on);
    if (on) cartel(ctx); else { quitarCartel('subsuelo'); quitarMarca('subsuelo'); }
    if (on && !cargado) { cargar(ctx).then(() => { mostrar(map); if (ultSel && activo) pintarSel(ctx, ultSel); }).catch(console.error); return; }
    mostrar(map);
  },
  async leer(ctx, sel) {
    await cargar(ctx);
    const { ls, capas } = lecturas(sel);
    if (activo) { corteSel = { punto: sel.punto, capas }; corteT0 = performance.now(); dibujarCorte(ctx.map); if (!raf) loop(ctx.map); }
    return ls;
  },
  async panel(ctx, sel, el) {
    await cargar(ctx);
    ultSel = sel;
    const { ls } = lecturas(sel);
    const v = veredicto(sel);
    if (activo) { pintarSel(ctx, sel); centrarEn(ctx.map, sel, 14.5, 17); }
    el.innerHTML = `<div class="kpis" style="margin:4px 0 8px"><div class="kpi" style="grid-column:1/-1;border-left:3px solid ${v.color}">
        <div class="mono" style="font-size:11px;letter-spacing:.1em;color:var(--tx-2);text-transform:uppercase">${esc(nombreSel(sel))}</div>
        <div style="font-size:14px;margin-top:3px"><b style="color:${v.color}">${esc(v.corto)}</b></div>
        <div style="color:var(--tx-2);margin-top:3px">${esc(v.largo)}</div></div></div>
      <div class="sec" style="margin-top:6px">Contexto del subsuelo</div>
      <ul class="lst">${ls.map((l) => `<li><span>${esc(l.etiqueta)}<small> ${esc(l.confianza)} · ${esc(l.fuente)}</small></span><b>${esc(typeof l.valor === 'number' ? l.valor.toLocaleString('es-CL') : String(l.valor))} ${esc(l.unidad ?? '')}</b></li>`).join('')}</ul>
      ${leyendaResumen()}`;
  },
};

function mostrar(map: MLMap) {
  for (const id of CAPAS) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', activo ? 'visible' : 'none');
  if (activo) loop(map); else { cancelAnimationFrame(raf); corteSel = null; dibujarCorte(map); }
}

let cargado = false, carga: Promise<void> | null = null;
/** Carga datos y capas una sola vez (promesa cacheada); se reintenta si falló. */
function cargar(ctx: Contexto): Promise<void> {
  carga ??= cargarDatos(ctx).then(() => { cargado = true; }).catch((e) => { carga = null; throw e; });
  return carga;
}

async function cargarDatos(ctx: Contexto) {
    const d = (r: string) => getJ(ctx.data(r));
    const [zonas, napas, shac, escasez, pozos, cus, fallas, amenaza, resumen, derechos] = await Promise.all([
      d('sim/subsuelo/web/zonas_suelo.geojson'), d('ambiente/web/riesgos_prms_napas.geojson'), d('sim/subsuelo/web/agua_shac_dga.geojson'),
      d('sim/subsuelo/web/agua_escasez_dga.geojson'), d('sim/subsuelo/web/agua_pozos_nivel_dga.geojson'), d('sim/subsuelo/web/suelo_cus_ciren.geojson'),
      d('ambiente/web/riesgos_fallas_activas_gem.geojson'), d('ambiente/web/riesgos_amenaza_falla_san_ramon.geojson'), d('sim/subsuelo/web/resumen.json'), d('sim/subsuelo/web/agua_derechos_dga.geojson'),
    ]);
    // fallas: solo las de la zona central (las 190 de Chile son irrelevantes al sondear Santiago)
    const fall = { ...fallas, features: (fallas as FC).features.filter((f) => { const b = turf.bbox(f); return b[3] > -35 && b[1] < -32; }) } as FC;
    Object.assign(S, { derechos, zonas, napas, shac, escasez, pozos, cus, fallas: fall, amenaza, resumen });
    const map = ctx.map;
    const add = () => { if (!map.getSource('ss-zonas')) addCapas(ctx); };
    // initSims corre tras 'load'; isStyleLoaded() puede dar false mientras cargan teselas, así que se intenta directo
    const intentar = () => { try { add(); return true; } catch (e) { console.warn('[subsuelo] capas, reintento', e); return false; } };
    if (!intentar()) map.once('idle', intentar);
}
export default subsuelo;
