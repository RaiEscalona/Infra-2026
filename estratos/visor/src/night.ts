import type { Map as MLMap, GeoJSONSource } from 'maplibre-gl';
import * as turf from './geo';
import type { LayerState } from './datalayers';
import { addLayer } from './datalayers';

// Luces nocturnas VIIRS Black Marble (NASA GIBS, sin key) como respaldo si data/cielo aún no publica su capa.
const GIBS_VIIRS = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png';

// Observatorios de referencia (coordenadas públicas aproximadas) — se reemplazan por data/cielo si trae una capa de observatorios.
const OBS_REF: [string, number, number][] = [
  ['VLT · Paranal (ESO)', -70.4044, -24.6275], ['ELT · Armazones (ESO)', -70.1922, -24.5893], ['ALMA · Chajnantor', -67.7532, -23.0193],
  ['Vera C. Rubin · Pachón', -70.7494, -30.2446], ['Gemini Sur · Pachón', -70.7367, -30.2407], ['La Silla (ESO)', -70.738, -29.2563],
  ['Las Campanas · GMT', -70.6926, -29.0146], ['Cerro Tololo (CTIO)', -70.8063, -30.169], ['CTAO Sur', -70.316, -24.683],
];

const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
let stars: HTMLCanvasElement | null = null;

function drawStars(c: HTMLCanvasElement) {
  const dpr = Math.min(2, devicePixelRatio || 1);
  c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  // banda de la Vía Láctea
  const grd = g.createLinearGradient(0, c.height, c.width, 0);
  grd.addColorStop(0.3, 'rgba(0,0,0,0)'); grd.addColorStop(0.5, 'rgba(120,100,180,0.10)'); grd.addColorStop(0.7, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, c.width, c.height);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const n = Math.round((c.width * c.height) / 1400);
  for (let i = 0; i < n; i++) {
    const x = rnd() * c.width, y = rnd() * c.height, r = rnd() ** 6 * 1.8 * dpr + 0.3 * dpr;
    const t = rnd(); g.fillStyle = t > 0.92 ? 'rgba(196,181,253,0.95)' : t > 0.85 ? 'rgba(255,220,180,0.9)' : `rgba(255,255,255,${0.35 + rnd() * 0.6})`;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
}

export function initNight(map: MLMap) {
  // Cielo estrellado detrás del canvas del mapa (visible alrededor del globo y sobre el horizonte).
  stars = document.createElement('canvas');
  stars.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none';
  document.body.prepend(stars); drawStars(stars);
  addEventListener('resize', () => stars && drawStars(stars));
  (document.getElementById('map') as HTMLElement).style.zIndex = '1';
  map.setPaintProperty('bg', 'background-color', '#0b0b10');

  map.addSource('viirs', { type: 'raster', tiles: [GIBS_VIIRS], tileSize: 256, maxzoom: 8, attribution: 'NASA Black Marble' });
  map.addLayer({ id: 'viirs', type: 'raster', source: 'viirs', layout: { visibility: 'none' },
    paint: { 'raster-opacity': 0.95, 'raster-contrast': 0.3, 'raster-saturation': 0.2, 'raster-resampling': 'linear' } }, 'hillshade');

  map.addSource('obs', { type: 'geojson', data: EMPTY });
  map.addSource('obs-pt', { type: 'geojson', data: EMPTY });
  // "Haz" 3D de cada observatorio: columna luminosa visible desde lejos.
  map.addLayer({ id: 'obs-beam', type: 'fill-extrusion', source: 'obs', minzoom: 3,
    paint: { 'fill-extrusion-color': '#c4b5fd', 'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 3, 90000, 8, 25000, 12, 3000],
      'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.75 } }, 'anchor-overlay');
  map.addLayer({ id: 'obs-dot', type: 'circle', source: 'obs-pt',
    paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 3, 3, 10, 7], 'circle-color': '#a78bfa', 'circle-blur': 0.4, 'circle-stroke-color': '#fff', 'circle-stroke-width': 1 } }, 'anchor-overlay');
  map.addLayer({ id: 'obs-lbl', type: 'symbol', source: 'obs-pt', minzoom: 4,
    layout: { 'text-field': ['get', 'nombre'], 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-radial-offset': 1.1, 'text-variable-anchor': ['top', 'bottom', 'left', 'right'] },
    paint: { 'text-color': '#ddd6fe', 'text-halo-color': '#000', 'text-halo-width': 1.5 } }, 'anchor-overlay');
  setObs(map, OBS_REF.map(([nombre, lon, lat]) => turf.point([lon, lat], { nombre, fuente: 'referencial' })));
  for (const id of ['obs-beam', 'obs-dot', 'obs-lbl']) map.setLayoutProperty(id, 'visibility', 'none');
  map.on('zoom', () => applySky(map));
  map.on('pitch', () => applySky(map));
}

function setObs(map: MLMap, pts: GeoJSON.Feature<GeoJSON.Point>[]) {
  (map.getSource('obs-pt') as GeoJSONSource).setData(turf.featureCollection(pts) as any);
  (map.getSource('obs') as GeoJSONSource).setData(turf.featureCollection(pts.map((p) => turf.circle(p, 1.2, { steps: 24, properties: p.properties }))) as any);
}

/** Si data/cielo publica una capa de observatorios (puntos), la usa para los marcadores 3D. */
export async function updateObservatorios(map: MLMap, states: LayerState[]) {
  const st = states.find((s) => s.def.cat === 'cielo' && /observ/i.test(s.def.id + s.def.nombre));
  if (!st || !map.getSource('obs')) return;
  try {
    if (!st.added) await addLayer(map, st, { analysisOnly: true });
    let feats: any[] = st.geojson?.features ?? map.querySourceFeatures(st.sourceId, { sourceLayer: st.sourceLayer });
    feats = feats.filter((f) => f.geometry?.type === 'Point');
    if (!feats.length) return;
    setObs(map, feats.map((f) => turf.point(f.geometry.coordinates, { nombre: f.properties?.nombre ?? f.properties?.name ?? 'Observatorio', fuente: 'data/cielo' })));
  } catch { /* deja la referencia */ }
}

let isNight = false;
function applySky(map: MLMap) {
  if (!isNight) return;
  const z = map.getZoom(), pitch = map.getPitch();
  // cielo transparente → se ven las estrellas sobre el horizonte; con zoom cercano se agrega bruma violeta sutil
  const a = z > 12 ? 0.35 : 0;
  map.setSky({ 'sky-color': `rgba(7,6,13,${a})`, 'horizon-color': `rgba(60,40,110,${pitch > 50 ? 0.45 : 0.25})`, 'fog-color': 'rgba(8,6,16,0.9)',
    'sky-horizon-blend': 0.5, 'horizon-fog-blend': 0.5, 'fog-ground-blend': 0.6, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.8, 8, 0.5, 11, 0] } as any);
}

export function setNight(map: MLMap, on: boolean, states: LayerState[]) {
  isNight = on;
  const own = states.find((s) => s.def.cat === 'cielo' && /viirs|luz|lumin|noct/i.test(s.def.id + s.def.nombre) && s.geom === 'raster');
  map.setLayoutProperty('viirs', 'visibility', on && !own ? 'visible' : 'none');
  if (own) { own.visible = on; addLayer(map, own).catch(() => {}); }
  map.setPaintProperty('sat', 'raster-brightness-max', on ? 0.22 : 0.92);
  map.setPaintProperty('sat', 'raster-saturation', on ? -0.7 : -0.15);
  map.setPaintProperty('bg', 'background-color', on ? 'rgba(0,0,0,0)' : '#0b0b10');
  if (map.getLayer('edificios')) map.setPaintProperty('edificios', 'fill-extrusion-opacity', on ? 0.85 : 0.94);
  map.setLight({ anchor: 'map', position: [1.4, 210, on ? 80 : 40], intensity: on ? 0.15 : 0.45, color: on ? '#b9a8ff' : '#ffffff' });
  for (const id of ['obs-beam', 'obs-dot', 'obs-lbl']) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
  if (on) applySky(map);
  else map.setSky({ 'sky-color': '#07060d', 'horizon-color': '#2b2148', 'fog-color': '#0a0910', 'sky-horizon-blend': 0.7, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.35,
    'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 7, 1, 10, 0] } as any);
}
