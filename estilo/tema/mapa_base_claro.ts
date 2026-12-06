// Commit de main revisado: `3a3646a` Limpieza final (V5). Ids de capa tomados de estratos/visor/src/basemap.ts.
//
// Estratos · mapa base claro "papel" (09_estilo_visual.md §6).
// AGNÓSTICO A LAS FUNCIONES: solo pinta capas del mapa base por id y define
// estilos de selección y rampas que cualquier capa de datos puede reusar.
// Si un id no existe (porque basemap.ts cambió), esa línea se salta sin error.
//
// Uso:
//   import { pintarMapaBase, ordenarAnclas, SELECCION, RAMPA_CLARA, RAMPA_CALOR_CLARA } from './mapa_base_claro';
//   map.on('load', () => { ordenarAnclas(map); pintarMapaBase(map, 'claro'); });
//   // y donde hoy se alterna satélite/vector (main.ts, VECTOR_ONLY):
//   pintarMapaBase(map, vec ? 'claro' : 'satelite');

import type { Map as MLMap } from 'maplibre-gl';

type Modo = 'claro' | 'satelite';

/** Paleta del mapa base claro. Ninguna vía es amarilla/naranja (son de `luz` y del calor). */
export const MB = {
  tierra: '#f3f2ee', manzana: '#eceae4', edificio: '#e3e0d8', edificioBorde: '#d3cfc5',
  parque: '#d7ebd0', bosque: '#c9e2bf', arena: '#eee9dd',
  agua: '#bcd9ea', rio: '#9ec5dd',
  calle: '#ffffff', calleBorde: '#e2dfd8', avenidaBorde: '#c8c3b8',
  autopista: '#d3d8e0', autopistaBorde: '#aeb5c1',
  riel: '#b9b5ad', limite: '#8e8a82',
  rotComuna: '#3c3a36', rotAvenida: '#4d4a44', rotCalle: '#66635c', rotBarrio: '#6b6862',
  rotAgua: '#2c5a78', rotParque: '#3f6b35', halo: '#ffffff',
  relieveSombra: '#5b5346', relieveAcento: '#7a7062',
} as const;

const set = (map: MLMap, id: string, prop: string, val: unknown) => {
  if (map.getLayer(id)) map.setPaintProperty(id, prop as any, val as any);
};

/** Pinta el mapa base. 'claro' = vector claro; 'satelite' = rótulos blancos sobre imagen, vías solo como contexto. */
export function pintarMapaBase(map: MLMap, modo: Modo): void {
  const claro = modo === 'claro';
  set(map, 'bg', 'background-color', claro ? MB.tierra : '#0b0b10');
  set(map, 'vec-landuse', 'fill-color', MB.manzana);            // sin color por categoría
  set(map, 'vec-landuse', 'fill-opacity', 1);
  set(map, 'vec-landcover', 'fill-color', ['match', ['get', 'class'], ['wood', 'forest'], MB.bosque, 'grass', MB.parque, 'sand', MB.arena, MB.tierra]);
  set(map, 'vec-landcover', 'fill-opacity', 1);
  set(map, 'vec-park', 'fill-color', MB.parque);
  set(map, 'vec-water', 'fill-color', MB.agua);
  set(map, 'vec-waterway', 'line-color', MB.rio);
  set(map, 'vec-waterway', 'line-width', ['interpolate', ['linear'], ['zoom'], 10, 1.5, 16, 4]);

  set(map, 'hillshade', 'hillshade-shadow-color', claro ? MB.relieveSombra : '#000000');
  set(map, 'hillshade', 'hillshade-accent-color', claro ? MB.relieveAcento : '#000000');
  set(map, 'hillshade', 'hillshade-exaggeration', claro ? ['interpolate', ['linear'], ['zoom'], 9, 0.35, 13, 0.2, 15, 0.05] : 0.25);

  // Vías: jerarquía por ancho, no por color.
  set(map, 'roads-minor', 'line-color', claro ? MB.calle : '#ffffff');
  set(map, 'roads-minor', 'line-opacity', claro ? 1 : ['interpolate', ['linear'], ['zoom'], 12, 0.08, 16, 0.22]);
  set(map, 'roads-minor', 'line-width', ['interpolate', ['exponential', 1.5], ['zoom'], 12, 0.6, 14, 3, 18, 18]);
  set(map, 'roads-major', 'line-color', claro ? MB.calle : '#ffffff');
  set(map, 'roads-major', 'line-opacity', claro ? 1 : ['interpolate', ['linear'], ['zoom'], 5, 0.25, 12, 0.35, 16, 0.3]);
  set(map, 'roads-major', 'line-width', ['interpolate', ['exponential', 1.5], ['zoom'], 9, 0.8, 14, 4.5, 18, 22]);
  agregarBordesDeVia(map, claro);

  set(map, 'rail', 'line-color', MB.riel);                       // antes: lila del acento
  set(map, 'rail', 'line-opacity', 1);
  set(map, 'boundary-country', 'line-color', MB.limite);         // antes: lila del acento

  // Rótulos: 4 clases de gris con halo blanco en claro; blanco con halo oscuro en satélite.
  set(map, 'labels-roads', 'text-color', claro ? MB.rotCalle : '#ffffff');
  set(map, 'labels-roads', 'text-halo-color', claro ? MB.halo : 'rgba(0,0,0,.75)');
  set(map, 'labels-roads', 'text-halo-width', claro ? 1.2 : 1.5);
  set(map, 'labels-place', 'text-color', claro
    ? ['match', ['get', 'class'], ['city', 'town', 'state', 'country'], MB.rotComuna, ['suburb', 'neighbourhood'], MB.rotBarrio, MB.rotAvenida]
    : '#ffffff');
  set(map, 'labels-place', 'text-halo-color', claro ? MB.halo : 'rgba(0,0,0,.85)');
  set(map, 'labels-place', 'text-halo-width', claro ? 1.6 : 1.5);
  set(map, 'labels-place', 'text-halo-blur', claro ? 0.5 : 0);

  if (claro) {
    map.setSky({ 'sky-color': '#d6e4ef', 'horizon-color': '#eef2f4', 'fog-color': MB.tierra, 'fog-ground-blend': 0.6, 'sky-horizon-blend': 0.7, 'horizon-fog-blend': 0.6 } as any);
  }
}

/** Borde (casing) bajo las vías principales y secundarias, solo en modo claro. */
function agregarBordesDeVia(map: MLMap, visible: boolean): void {
  const pares: Array<[string, string, unknown, string]> = [
    ['roads-minor', 'roads-minor-borde', ['interpolate', ['exponential', 1.5], ['zoom'], 12, 1.4, 14, 4.5, 18, 19.5], MB.calleBorde],
    ['roads-major', 'roads-major-borde', ['interpolate', ['exponential', 1.5], ['zoom'], 9, 2.3, 14, 6, 18, 23.5], MB.avenidaBorde],
  ];
  for (const [base, id, ancho, color] of pares) {
    const capa = map.getLayer(base) as any;
    if (!capa) continue;
    if (!map.getLayer(id)) {
      map.addLayer({
        id, type: 'line', source: capa.source, 'source-layer': capa.sourceLayer,
        minzoom: capa.minzoom, filter: map.getFilter(base) as any,
        paint: { 'line-color': color, 'line-width': ancho as any },
      } as any, base); // justo debajo de su vía
    }
    map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none');
  }
}

/**
 * Orden de capas: los DATOS van bajo las vías y los rótulos, la SELECCIÓN sobre los datos.
 * Llamar al cargar el estilo, ANTES de agregar capas de datos (que se insertan con `before` en un ancla).
 * Equivale a mover, en baseStyle(), la línea de 'anchor-data' justo encima de 'vec-waterway'.
 */
export function ordenarAnclas(map: MLMap): void {
  if (map.getLayer('anchor-data') && map.getLayer('roads-minor')) map.moveLayer('anchor-data', 'roads-minor'); // queda justo bajo las calles
  if (!map.getLayer('anchor-seleccion') && map.getLayer('labels-roads')) {
    map.addLayer({ id: 'anchor-seleccion', type: 'background', layout: { visibility: 'none' }, paint: {} }, 'labels-roads');
  }
}

/** Selección (punto, zona, edificio): tinta con halo blanco. Nunca el acento ni un color de estrato. */
export const SELECCION = {
  tinta: '#202124', halo: '#ffffff', relleno: 'rgba(32,33,36,0.08)',
  lineaHalo: { 'line-color': '#ffffff', 'line-width': 5.5 },             // capa 1 (abajo)
  lineaTinta: { 'line-color': '#202124', 'line-width': 2.5 },            // capa 2 (encima)
  lineaDibujando: { 'line-color': '#202124', 'line-width': 2, 'line-dasharray': [2, 2] },
  relleno_: { 'fill-color': 'rgba(32,33,36,0.08)' },
  punto: { 'circle-radius': 7, 'circle-color': '#202124', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 3 },
  hover: { 'line-color': '#202124', 'line-width': 1.5, 'line-opacity': 0.5 },
} as const;

/** Rampas para fondo claro: más valor = más oscuro; el primer tramo va transparente (sin dato, sin tinta). */
export const RAMPA_CLARA = ['#eeeaf8', '#cfc6ee', '#a897dd', '#7d66c6', '#5638a5', '#341c73'];
export const RAMPA_CALOR_CLARA = ['#fdf0d5', '#fad08c', '#f4a257', '#e2672f', '#b8361c', '#7a1a10'];
/** Opacidades sugeridas sobre el mapa claro. La de confianza (1 / .85 / .6 / .4) de 06 se multiplica encima. */
export const OPACIDAD = { raster: 0.6, poligono: 0.55, puntos: 0.9 } as const;
