import type { StyleSpecification, ExpressionSpecification } from 'maplibre-gl';

export const TERRARIUM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
export const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
export const OFM = 'https://tiles.openfreemap.org/planet';
const FONT = ['Noto Sans Regular'];
const FONT_B = ['Noto Sans Bold'];

/** Estilo base: satélite + vector (OpenFreeMap/OpenMapTiles) + terreno terrarium. Las capas "vec-*" se muestran en modo vector. */
// Se resuelve el TileJSON antes de crear el mapa (con plazo) para que una red lenta no bloquee el evento 'load'.
const OFM_FALLBACK = ['https://tiles.openfreemap.org/planet/20261122_124456_pt/{z}/{x}/{y}.pbf'];
export async function ofmTiles(): Promise<string[]> {
  try {
    const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 3500);
    const j = await (await fetch(OFM, { signal: ctrl.signal })).json(); clearTimeout(t);
    return j.tiles?.length ? j.tiles : OFM_FALLBACK;
  } catch { return OFM_FALLBACK; }
}

export function baseStyle(tiles: string[] = OFM_FALLBACK): StyleSpecification {
  const name: ExpressionSpecification = ['coalesce', ['get', 'name:es'], ['get', 'name']];
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    projection: { type: ['interpolate', ['linear'], ['zoom'], 7, 'vertical-perspective', 9, 'mercator'] } as any,
    sky: {
      'sky-color': '#07060d', 'horizon-color': '#2b2148', 'fog-color': '#0a0910',
      'sky-horizon-blend': 0.7, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.35,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 7, 1, 10, 0],
    } as any,
    light: { anchor: 'map', position: [1.4, 210, 40], intensity: 0.45, color: '#ffffff' },
    sources: {
      sat: { type: 'raster', tiles: [ESRI], tileSize: 256, maxzoom: 19, attribution: 'Esri World Imagery' },
      omt: { type: 'vector', tiles, minzoom: 0, maxzoom: 14, attribution: '© OpenStreetMap · OpenFreeMap' },
      // tileSize 512 con teselas de 256 px: pide un nivel menos → 4× menos teselas de terreno (el terreno era el 75 % del costo al mover)
      dem: { type: 'raster-dem', tiles: [TERRARIUM], encoding: 'terrarium', tileSize: 512, maxzoom: 13 },
      demhs: { type: 'raster-dem', tiles: [TERRARIUM], encoding: 'terrarium', tileSize: 256, maxzoom: 14 },
    },
    terrain: { source: 'dem', exaggeration: 1 },   // R1: exageración 1 (real); el relieve se apaga solo sobre z15 en zonas planas (render/terreno.ts)
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': '#0b0b10' } },
      // ---- modo vector
      { id: 'vec-landcover', type: 'fill', source: 'omt', 'source-layer': 'landcover', layout: { visibility: 'none' },
        paint: { 'fill-color': ['match', ['get', 'class'], ['wood', 'forest'], '#13201a', 'grass', '#141c16', ['ice', 'glacier'], '#1c1f26', 'sand', '#1d1b16', '#111116'], 'fill-opacity': 0.9 } },
      { id: 'vec-landuse', type: 'fill', source: 'omt', 'source-layer': 'landuse', layout: { visibility: 'none' },
        paint: { 'fill-color': ['match', ['get', 'class'], 'residential', '#15141b', ['commercial', 'retail'], '#1a1622', 'industrial', '#1b1a1a', ['school', 'university', 'hospital'], '#1d1726', '#131318'], 'fill-opacity': 0.9 } },
      { id: 'vec-park', type: 'fill', source: 'omt', 'source-layer': 'park', layout: { visibility: 'none' }, paint: { 'fill-color': '#132018' } },
      { id: 'vec-water', type: 'fill', source: 'omt', 'source-layer': 'water', layout: { visibility: 'none' }, paint: { 'fill-color': '#0a1724' } },
      // ---- satélite
      { id: 'sat', type: 'raster', source: 'sat', paint: { 'raster-saturation': -0.15, 'raster-contrast': 0.08, 'raster-brightness-max': 0.92, 'raster-fade-duration': 150 } },
      { id: 'hillshade', type: 'hillshade', source: 'demhs',
        paint: { 'hillshade-exaggeration': 0.25, 'hillshade-shadow-color': '#000000', 'hillshade-highlight-color': '#ffffff', 'hillshade-accent-color': '#000000', 'hillshade-illumination-direction': 315 } },
      { id: 'vec-waterway', type: 'line', source: 'omt', 'source-layer': 'waterway', layout: { visibility: 'none' }, paint: { 'line-color': '#12304a', 'line-width': 1 } },
      // DS (Grass §6): los DATOS van bajo las vías y los rótulos: datos → vías → selección → rótulos
      { id: 'anchor-data', type: 'background', layout: { visibility: 'none' }, paint: {} },
      { id: 'roads-minor', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 12,
        filter: ['in', ['get', 'class'], ['literal', ['minor', 'service', 'tertiary', 'secondary']]],
        paint: { 'line-color': '#c9c3d9', 'line-opacity': ['interpolate', ['linear'], ['zoom'], 12, 0.08, 16, 0.22], 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 12, 0.4, 18, 6] } },
      { id: 'roads-major', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 5,
        filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary']]],
        paint: { 'line-color': '#e8deff', 'line-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0.25, 12, 0.35, 16, 0.3], 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 5, 0.4, 18, 10] } },
      { id: 'rail', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 10, filter: ['==', ['get', 'class'], 'rail'],
        paint: { 'line-color': '#b9b5ad', 'line-opacity': 0.6, 'line-width': 1, 'line-dasharray': [3, 2] } },   // DS: gris (MB.riel), ya no el lila del acento
      { id: 'boundary-country', type: 'line', source: 'omt', 'source-layer': 'boundary', filter: ['<=', ['get', 'admin_level'], 4],
        paint: { 'line-color': '#8e8a82', 'line-opacity': ['match', ['get', 'admin_level'], 2, 0.8, 0.35], 'line-width': ['match', ['get', 'admin_level'], 2, 1.4, 0.8], 'line-dasharray': [2, 1] } },
      // anclas para insertar capas de datos y edificios
      { id: 'anchor-buildings', type: 'background', layout: { visibility: 'none' }, paint: {} },
      { id: 'anchor-overlay', type: 'background', layout: { visibility: 'none' }, paint: {} },
      // DS: la selección (punto, zona, edificio) se dibuja aquí, en tinta, sobre los datos y bajo los rótulos
      { id: 'anchor-seleccion', type: 'background', layout: { visibility: 'none' }, paint: {} },
      { id: 'labels-roads', type: 'symbol', source: 'omt', 'source-layer': 'transportation_name', minzoom: 14,
        layout: { 'symbol-placement': 'line', 'text-field': name, 'text-font': FONT, 'text-size': 11 },
        paint: { 'text-color': '#ddd6fe', 'text-halo-color': '#000', 'text-halo-width': 1.4 } },
      { id: 'labels-place', type: 'symbol', source: 'omt', 'source-layer': 'place',
        filter: ['in', ['get', 'class'], ['literal', ['city', 'town', 'village', 'suburb', 'neighbourhood', 'state', 'country']]],
        layout: {
          'text-field': name, 'text-font': ['match', ['get', 'class'], ['city', 'country', 'state'], ['literal', FONT_B], ['literal', FONT]],
          'text-size': ['match', ['get', 'class'], 'country', 15, 'state', 12, 'city', 14, 'town', 12, 11],
          'text-transform': ['match', ['get', 'class'], ['country', 'state'], 'uppercase', 'none'], 'text-letter-spacing': 0.05,
          'symbol-sort-key': ['get', 'rank'],
        },
        paint: { 'text-color': ['match', ['get', 'class'], ['country', 'state'], '#c4b5fd', '#f4f2fa'], 'text-halo-color': 'rgba(0,0,0,0.85)', 'text-halo-width': 1.5 } },
    ],
  };
}

export const VECTOR_ONLY = ['vec-landcover', 'vec-landuse', 'vec-park', 'vec-water', 'vec-waterway'];
