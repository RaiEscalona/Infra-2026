import type { Map as MLMap, ExpressionSpecification } from 'maplibre-gl';
import { pm } from './datalayers';
import { terrenoAdaptativo } from './render/terreno';

export type ColorMode = 'real' | 'altura' | 'uso' | 'normativa';
export interface BuildingSource {
  nombre: string;
  sourceId: string;
  sourceLayer: string;
  heightExpr: ExpressionSpecification;
  baseExpr: ExpressionSpecification;
  height: (p: any) => number;
  tieneUso: boolean;
  campoPermitida?: string;
  bounds?: [number, number, number, number];
}

export const OSM_BUILDINGS: BuildingSource = {
  nombre: 'OSM · OpenFreeMap', sourceId: 'omt', sourceLayer: 'building',
  heightExpr: ['coalesce', ['get', 'render_height'], 6],
  baseExpr: ['coalesce', ['get', 'render_min_height'], 0],
  height: (p) => Number(p?.render_height ?? 6),
  tieneUso: false,
};

const PERMITIDA_CANDS = ['altura_permitida', 'altura_max', 'altura_maxima', 'h_max', 'altura_max_m'];
const USO_CANDS = ['class', 'clase', 'uso', 'subtype', 'destino'];

/** Edificios de Overture (data/base/web/buildings.pmtiles) si existen. */
export async function detectOverture(url = '/data/base/web/buildings.pmtiles'): Promise<BuildingSource | null> {
  try {
    const head = await fetch(url, { headers: { Range: 'bytes=0-15' } });
    if (!(head.status === 206 || head.status === 200)) return null;
    const p = pm(url); const h = await p.getHeader(); if (h.tileType !== 1) return null;
    const md: any = await p.getMetadata().catch(() => ({}));
    const vl = md?.vector_layers?.[0];
    const fields: string[] = Object.keys(vl?.fields ?? {});
    const sl = vl?.id ?? 'buildings';
    const perm = PERMITIDA_CANDS.find((c) => fields.includes(c));
    const uso = USO_CANDS.find((c) => fields.includes(c));
    const hExpr: ExpressionSpecification = ['coalesce', ['get', 'height'], ['*', ['coalesce', ['get', 'num_floors'], 2], 3.2]];
    return {
      nombre: 'Overture Maps', sourceId: 'bld-overture', sourceLayer: sl,
      heightExpr: hExpr, baseExpr: ['coalesce', ['get', 'min_height'], 0],
      height: (p) => Number(p?.height ?? (p?.num_floors ? p.num_floors * 3.2 : 6.4)),
      tieneUso: !!uso, campoPermitida: perm, bounds: [h.minLon, h.minLat, h.maxLon, h.maxLat], ...(uso ? { campoUso: uso } : {}),
    } as BuildingSource;
  } catch { return null; }
}

export const USO_COLORS: [string[], string, string][] = [
  [['residential', 'apartments', 'house', 'detached', 'terrace', 'semidetached_house', 'dormitory'], 'Residencial', '#a78bfa'],
  [['commercial', 'retail', 'office', 'supermarket', 'hotel', 'kiosk'], 'Comercio/oficinas', '#38bdf8'],
  [['industrial', 'warehouse', 'manufacture', 'factory'], 'Industrial', '#fb923c'],
  [['education', 'school', 'university', 'college', 'kindergarten'], 'Educación', '#4ade80'],
  [['medical', 'hospital', 'clinic'], 'Salud', '#f87171'],
  [['civic', 'government', 'public', 'transportation', 'train_station'], 'Cívico/transporte', '#fbbf24'],
  [['religious', 'church', 'chapel', 'cathedral'], 'Religioso', '#f472b6'],
  [['outbuilding', 'garage', 'garages', 'shed', 'roof', 'parking'], 'Anexo/estac.', '#64748b'],
];
export const H_RAMP: [number, string][] = [[0, '#2e1065'], [8, '#4c1d95'], [20, '#7c3aed'], [45, '#a78bfa'], [90, '#f0abfc'], [180, '#fef3c7']];

export function colorExpr(src: BuildingSource, mode: ColorMode): any {
  const h = src.heightExpr;
  if (mode === 'altura') return ['interpolate', ['linear'], h, ...H_RAMP.flat()];
  if (mode === 'uso' && src.tieneUso) {
    const f = (src as any).campoUso;
    return ['match', ['coalesce', ['get', f], ''], ...USO_COLORS.flatMap(([k, , c]) => [k, c]), '#8a8796'];
  }
  if (mode === 'normativa' && src.campoPermitida) {
    const r = ['/', h, ['max', ['to-number', ['get', src.campoPermitida], 0.0001], 0.0001]];
    return ['case', ['!', ['has', src.campoPermitida]], '#55525e',
      ['interpolate', ['linear'], r, 0.5, '#22c55e', 0.9, '#a3e635', 1.0, '#fbbf24', 1.3, '#ef4444', 2, '#991b1b']];
  }
  // Realista: tonos de hormigón/arena que varían levemente con la altura.
  return ['interpolate', ['linear'], h, 0, '#a59d90', 12, '#bfb8ac', 40, '#d3cec5', 120, '#e4e1dc'];
}

export function legendHtml(src: BuildingSource, mode: ColorMode): string {
  if (mode === 'altura') return `<div class="ramp" style="background:linear-gradient(90deg,${H_RAMP.map((s) => s[1]).join(',')})"></div><div class="ramp-l"><span>0 m</span><span>45</span><span>180+ m</span></div>`;
  if (mode === 'uso') return src.tieneUso ? `<div class="cats">${USO_COLORS.map(([, n, c]) => `<span style="--c:${c}">${n}</span>`).join('')}</div>`
    : `<div class="note">La fuente ${src.nombre} no trae uso. Se activa al existir data/base/web/buildings.pmtiles (Overture, campo class).</div>`;
  if (mode === 'normativa') return src.campoPermitida
    ? `<div class="ramp" style="background:linear-gradient(90deg,#22c55e,#a3e635,#fbbf24,#ef4444,#991b1b)"></div><div class="ramp-l"><span>50%</span><span>100% permitido</span><span>200%</span></div>`
    : `<div class="note">Falta la altura permitida por edificio (campo altura_permitida en buildings.pmtiles, cruzado con normativa de data/urbano). Se usará apenas exista.</div>`;
  return '';
}

export function addBuildings(map: MLMap, src: BuildingSource, mode: ColorMode) {
  for (const id of ['edificios']) if (map.getLayer(id)) map.removeLayer(id);
  if (src.sourceId !== 'omt' && !map.getSource(src.sourceId))
    map.addSource(src.sourceId, { type: 'vector', url: `pmtiles://${location.origin}/data/base/web/buildings.pmtiles` });
  map.addLayer({
    id: 'edificios', type: 'fill-extrusion', source: src.sourceId, 'source-layer': src.sourceLayer, minzoom: 13,
    // R1: bajo z14,5 solo edificios de 12 m o más (las teselas z13–14 cubren mucha ciudad y casi todo es de 1–2 pisos)
    filter: ['all', src.sourceId === 'omt' ? ['!=', ['get', 'hide_3d'], true] : true, ['any', ['>=', ['zoom'], 14.5], ['>=', src.heightExpr, 12]]],
    paint: {
      'fill-extrusion-color': colorExpr(src, mode),
      'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13, 0, 13.3, src.heightExpr],
      'fill-extrusion-base': src.baseExpr,
      // R1: opaco. Con opacidad < 1 MapLibre dibuja las extrusiones en dos pasadas (profundidad y color); opaco es una sola
      'fill-extrusion-opacity': 1,
      // gradiente vertical: oclusión ambiental barata hecha en el shader (más oscuro al pie del muro), sin costo extra
      'fill-extrusion-vertical-gradient': true,
    },
  } as any, 'anchor-buildings');
  // R1: render 3D compartido (relieve adaptativo). Se instala una sola vez por mapa; U puede mover esta llamada a main.ts.
  terrenoAdaptativo(map);
  // R1: el contexto WebGL de la inmersión se crea en un momento ocioso (no al hacer clic en «Mirar desde aquí»)
  if (!(map as any).__r1Inm) { (map as any).__r1Inm = true; map.once('idle', () => { const ric = (window as any).requestIdleCallback ?? ((f: any) => setTimeout(f, 2000)); ric(() => { import('./inmersion/motor').then((m) => m.prepararInmersion()); import('./sim/neteo/inmersion').catch(() => {}); import('./render/entorno_celdas').then((c) => c.prepararCeldas()).catch(() => {}); import('./render/precarga').then((m) => m.instalarPrecarga()).catch(() => {}); import('./render/fotorreal_arboles').then(async (a) => a.atlasArboles(await (await import('./inmersion/motor')).cargarThree())).catch(() => {}); }, { timeout: 8000 }); }); }
  // (también deja evaluado el módulo de «Mirar desde aquí»: su primera evaluación costaba un cuadro de ~700 ms)
}
