// R4 · Santiago completo en 3D desde lejos (doc 15 §B.5, opción A). Un prisma por celda de 500 m (la grilla de materia y
// sector2050) con la altura p90 ponderada por área de los edificios de la celda; color por esa altura.
// Datos: data/base/web/prismas_santiago.geojson (~0,9 MB, 4.103 celdas), generado por scripts/render/prismas_santiago.py.
// Capa nativa fill-extrusion con maxzoom 13: culling por tesela gratis, opaca (una pasada) y 0 repintados en reposo.
// Fundido con la capa `edificios` (buildings.ts, minzoom 13, altura que sube entre z13 y z13,3): los prismas bajan a 0 entre
// z12,5 y z13, así que al acercarse la "ciudad en bloques" se hunde justo antes de que suban los edificios reales.
// La altura se exagera ×4 en z10 y ×2,5 en z11 (y vuelve a ×1 en z12,5), igual que se exagera el relieve: a z10 un prisma de 7 m sobre
// 440 m de lado no se ve. Es solo vista; ningún cálculo lee esta capa.
import type { Map as MLMap } from 'maplibre-gl';

export const ID_PRISMAS = 'santiago-prismas';
const URL = '/data/base/web/prismas_santiago.geojson';

/** Agrega (o vuelve a agregar tras un setStyle) la capa de prismas debajo de `antesDe` si existe. Idempotente. */
export function agregarPrismas(map: MLMap, antesDe = 'anchor-buildings') {
  const poner = () => {
    try {
      if (!map.getSource(ID_PRISMAS)) map.addSource(ID_PRISMAS, { type: 'geojson', data: URL, maxzoom: 12, buffer: 0, tolerance: 0 } as any);
      if (map.getLayer(ID_PRISMAS)) return;
      map.addLayer({
        id: ID_PRISMAS, type: 'fill-extrusion', source: ID_PRISMAS, maxzoom: 13,
        paint: {
          'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'],
            10, ['*', 4, ['get', 'h90']], 11, ['*', 2.5, ['get', 'h90']], 12.5, ['get', 'h90'], 13, 0],
          'fill-extrusion-base': 0,
          // color por altura p90 (de casas de 1 piso a torres)
          'fill-extrusion-color': ['interpolate', ['linear'], ['get', 'h90'],
            4, '#e6dccb', 8, '#d3b98f', 14, '#c28a5c', 25, '#a65a42', 50, '#7a3446', 90, '#4a2350'],
          'fill-extrusion-opacity': 1,
          'fill-extrusion-vertical-gradient': true,
        },
      } as any, map.getLayer(antesDe) ? antesDe : undefined);
    } catch (e) { if (n > 70) console.warn('[prismas] no se pudo agregar la capa', e); }
  };
  // el estilo puede estar "cargando" (teselas, relieve) aunque ya pasó `load`, y `idle` puede no volver a dispararse con el mapa
  // quieto: se reintenta cada 400 ms (máx. 30 s) hasta que exista la capa
  let n = 0; const intentar = () => { poner(); if (!map.getLayer(ID_PRISMAS) && ++n < 75) setTimeout(intentar, 400); };
  intentar();
  // con el modo fotorrealista (Google 3D Tiles) main.ts oculta `edificios`: los prismas lo siguen, para no atravesar la malla real
  const seguir = () => {
    try {
      // en fotorrealista (__fotoOn) se ocultan siempre: de lejos se ve el satélite limpio, como lo prefiere Jean
      const vis = (map as any).__fotoOn ? 'none' : map.getLayer('edificios') ? (map.getLayoutProperty('edificios', 'visibility') ?? 'visible') : 'visible';
      if (map.getLayer(ID_PRISMAS) && (map.getLayoutProperty(ID_PRISMAS, 'visibility') ?? 'visible') !== vis) map.setLayoutProperty(ID_PRISMAS, 'visibility', vis);
    } catch { /* estilo cargando */ }
  };
  if (!(map as any).__r4PrismasVis) { (map as any).__r4PrismasVis = true; map.on('styledata', seguir); }
  // setStyle (cambio de mapa base) borra fuentes y capas: se vuelven a poner
  if (!(map as any).__r4Prismas) { (map as any).__r4Prismas = true; map.on('style.load', () => setTimeout(poner, 0)); }
}

export function visibilidadPrismas(map: MLMap, visible: boolean) {
  try { if (map.getLayer(ID_PRISMAS)) map.setLayoutProperty(ID_PRISMAS, 'visibility', visible ? 'visible' : 'none'); } catch { /* estilo cargando */ }
}
