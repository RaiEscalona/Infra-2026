import type { Map as MLMap, GeoJSONSource } from 'maplibre-gl';
import * as turf from './geo';
import { sunPosition } from './geo';
import type { BuildingSource } from './buildings';

export interface Proyecto {
  footprint: GeoJSON.Feature<GeoJSON.Polygon>;
  altura: number;
  fecha: string; // yyyy-mm-dd
  hora: number; // decimal, hora local Chile
}

const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

export function initProjectLayers(map: MLMap) {
  map.addSource('proj-shadow', { type: 'geojson', data: EMPTY });
  map.addSource('nb-shadow', { type: 'geojson', data: EMPTY });
  map.addSource('proj', { type: 'geojson', data: EMPTY });
  map.addSource('proj-rings', { type: 'geojson', data: EMPTY });
  map.addSource('proj-hit', { type: 'geojson', data: EMPTY });
  map.addLayer({ id: 'nb-shadow', type: 'fill', source: 'nb-shadow', paint: { 'fill-color': '#000', 'fill-opacity': 0.28 } }, 'anchor-buildings');
  map.addLayer({ id: 'proj-shadow', type: 'fill', source: 'proj-shadow', paint: { 'fill-color': '#1a0b3d', 'fill-opacity': 0.55 } }, 'anchor-buildings');
  map.addLayer({ id: 'proj-hit', type: 'fill-extrusion', source: 'proj-hit',
    paint: { 'fill-extrusion-color': '#fbbf24', 'fill-extrusion-height': ['+', ['get', 'h'], 0.6], 'fill-extrusion-base': ['get', 'h'], 'fill-extrusion-opacity': 0.9 } }, 'anchor-overlay');
  map.addLayer({ id: 'proj-rings', type: 'line', source: 'proj-rings', paint: { 'line-color': '#a78bfa', 'line-width': 1.5, 'line-dasharray': [3, 2], 'line-opacity': 0.9 } }, 'anchor-overlay');
  map.addLayer({ id: 'proj-rings-l', type: 'symbol', source: 'proj-rings',
    layout: { 'symbol-placement': 'line', 'text-field': ['get', 'label'], 'text-font': ['Noto Sans Regular'], 'text-size': 11 },
    paint: { 'text-color': '#ddd6fe', 'text-halo-color': '#000', 'text-halo-width': 1.4 } }, 'anchor-overlay');
  map.addLayer({ id: 'proj', type: 'fill-extrusion', source: 'proj',
    paint: { 'fill-extrusion-color': '#a78bfa', 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.92 } }, 'anchor-overlay');
}

export function clearProject(map: MLMap) {
  for (const s of ['proj-shadow', 'nb-shadow', 'proj', 'proj-rings', 'proj-hit']) (map.getSource(s) as GeoJSONSource)?.setData(EMPTY);
}

/** Posición del sol (azimut desde el norte, en grados; altitud en grados) para una fecha/hora local de Chile continental (UTC-3 en verano, -4 en invierno aprox.). */
export function sunAt(lon: number, lat: number, fecha: string, hora: number) {
  const [y, m, d] = fecha.split('-').map(Number);
  const off = m >= 4 && m <= 8 ? 4 : 3; // horario de invierno abr–sep aprox.
  const t = new Date(Date.UTC(y, m - 1, d, Math.floor(hora) + off, Math.round((hora % 1) * 60)));
  return sunPosition(t, lat, lon); // { alt, az desde el norte, horario }
}

/** Sombra de un prisma vertical: casco convexo de la planta y su proyección en la dirección opuesta al sol. */
export function shadowOf(poly: GeoJSON.Feature<GeoJSON.Polygon | GeoJSON.MultiPolygon> | any, h: number, sun: { alt: number; az: number }) {
  if (sun.alt <= 0.5 || h <= 0) return null;
  const L = Math.min(h / Math.tan((sun.alt * Math.PI) / 180), 2500) / 1000; // km
  const bearing = (sun.az + 180) % 360;
  const pts: number[][] = [];
  turf.coordEach(poly, (c) => {
    pts.push(c);
    const p = turf.destination(c as any, L, bearing, { units: 'kilometers' }).geometry.coordinates;
    pts.push(p);
  });
  if (pts.length < 3) return null;
  return turf.convex(turf.featureCollection(pts.map((p) => turf.point(p))));
}

export interface Impacto {
  sombra: GeoJSON.Feature | null;
  sol: { alt: number; az: number };
  afectados: { n: number; horas: number[]; maxHoras: number; feats: GeoJSON.Feature[] };
  vecinos: number;
}

/** Calcula sombra del proyecto, sombras del barrio y edificios sombreados por el proyecto a lo largo del día (8–20 h). */
export function computeProject(map: MLMap, p: Proyecto, bsrc: BuildingSource): Impacto {
  const c = turf.centroid(p.footprint).geometry.coordinates as [number, number];
  const sol = sunAt(c[0], c[1], p.fecha, p.hora);
  (map.getSource('proj') as GeoJSONSource).setData(turf.featureCollection([{ ...p.footprint, properties: { h: p.altura } }]) as any);
  const rings = [500, 1000].map((r) => ({ ...turf.lineString(turf.circle(c, r / 1000, { steps: 96 }).geometry.coordinates[0]), properties: { label: r === 500 ? '500 m' : '1 km' } }));
  (map.getSource('proj-rings') as GeoJSONSource).setData(turf.featureCollection(rings) as any);
  const sombra = shadowOf(p.footprint, p.altura, sol);
  (map.getSource('proj-shadow') as GeoJSONSource).setData(turf.featureCollection(sombra ? [sombra] : []) as any);

  // Edificios vecinos (teselas cargadas) dentro de 350 m → sombras del barrio y huellas para impacto.
  const near = turf.circle(c, 0.35, { steps: 48 });
  const nb = turf.bbox(near);
  let feats: any[] = [];
  try { feats = map.querySourceFeatures(bsrc.sourceId, { sourceLayer: bsrc.sourceLayer }); } catch { /* */ }
  const seen = new Set<string>(); const vecinos: any[] = [];
  for (const f of feats) {
    if (vecinos.length > 2500) break;
    const g = f.geometry as any; if (g.type !== 'Polygon' && g.type !== 'MultiPolygon') continue;
    const c0 = g.type === 'Polygon' ? g.coordinates[0][0] : g.coordinates[0][0][0];
    if (c0[0] < nb[0] || c0[0] > nb[2] || c0[1] < nb[1] || c0[1] > nb[3]) continue;
    const k = `${c0[0].toFixed(6)},${c0[1].toFixed(6)}`; if (seen.has(k)) continue; seen.add(k);
    if (turf.booleanIntersects(f as any, p.footprint)) continue; // reemplazado por el proyecto
    vecinos.push({ type: 'Feature', geometry: g, properties: { h: bsrc.height(f.properties) } });
  }
  const nbSh = vecinos.map((v) => shadowOf(v, v.properties.h, sol)).filter(Boolean) as any[];
  (map.getSource('nb-shadow') as GeoJSONSource).setData(turf.featureCollection(nbSh) as any);

  // Horas de sombra que agrega el proyecto sobre cada vecino durante el día seleccionado.
  const horas = new Array(13).fill(0); // 8..20
  const hitCount = new Map<number, number>();
  for (let hh = 8; hh <= 20; hh++) {
    const s = shadowOf(p.footprint, p.altura, sunAt(c[0], c[1], p.fecha, hh)); if (!s) continue;
    const sb = turf.bbox(s);
    vecinos.forEach((v, i) => {
      const vb = turf.bbox(v); if (vb[2] < sb[0] || vb[0] > sb[2] || vb[3] < sb[1] || vb[1] > sb[3]) return;
      if (turf.booleanIntersects(v, s)) { hitCount.set(i, (hitCount.get(i) ?? 0) + 1); horas[hh - 8]++; }
    });
  }
  const hitFeats = [...hitCount.entries()].map(([i, n]) => ({ ...vecinos[i], properties: { ...vecinos[i].properties, horas: n } }));
  (map.getSource('proj-hit') as GeoJSONSource).setData(turf.featureCollection(hitFeats.filter((f) => sombra && turf.booleanIntersects(f, sombra))) as any);
  return { sombra, sol, vecinos: vecinos.length, afectados: { n: hitFeats.length, horas, maxHoras: Math.max(0, ...hitCount.values()), feats: hitFeats } };
}

/** Luz de MapLibre (fill-extrusion) alineada con el sol. */
export function lightFromSun(map: MLMap, sol: { alt: number; az: number }) {
  const polar = Math.max(10, Math.min(85, 90 - sol.alt));
  map.setLight({ anchor: 'map', position: [1.4, sol.az, polar], intensity: sol.alt > 0 ? 0.55 : 0.15, color: sol.alt > 8 ? '#ffffff' : '#ffd4a8' });
}
