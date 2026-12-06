// NETEO · V6 capa de cobertura: donde no hay evidencia observada de la vereda (Project Sidewalk), la zona se raya y no se
// califica ("ausencia de dato no es ausencia de accesibilidad", AccessChile). Dueño: agente C · visor.
import type { Map as MLMap, GeoJSONSource } from 'maplibre-gl';
import type { EscenaNeteo } from './motor/tipos';
import { aLonlat } from './porque';

const SRC = 'ne-cob', CAPAS = ['ne-cob-f', 'ne-cob-l', 'ne-cob-t'];
let evidencia: { lon: number; lat: number }[] | null | undefined;

function patron(map: MLMap) {
  if (map.hasImage('ne-rayado')) return;
  const n = 16, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d')!; g.strokeStyle = 'rgba(244,114,182,.55)'; g.lineWidth = 2;   // color del estrato gente
  g.beginPath(); g.moveTo(0, n); g.lineTo(n, 0); g.moveTo(-n / 2, n / 2); g.lineTo(n / 2, -n / 2); g.moveTo(n / 2, n * 1.5); g.lineTo(n * 1.5, n / 2); g.stroke();
  map.addImage('ne-rayado', g.getImageData(0, 0, n, n));
}

/** Raya las manzanas de la escena sin etiquetas observadas a ≤ 300 m. Devuelve cuántas etiquetas hay cerca. */
export async function montarCobertura(map: MLMap, escena: EscenaNeteo, data: (r: string) => string): Promise<number> {
  if (evidencia === undefined) {
    const j = await fetch(data('neteo/accesibilidad/project_sidewalk.geojson')).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    evidencia = j ? (j.features ?? []).filter((f: any) => f.geometry?.type === 'Point').map((f: any) => ({ lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] })) : null;
  }
  const ll = aLonlat(escena);
  const polys = (escena.parcelas ?? []).filter((p) => p.poligono?.[0]?.length).map((p) => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: p.poligono.map((r) => r.map((q) => ll(q))) } }));
  if (!polys.length) return 0;
  const [lon0, lat0] = ll([0, 0]); const kx = 111320 * Math.cos(lat0 * Math.PI / 180), ky = 110540;
  const cerca = (evidencia ?? []).filter((e) => Math.hypot((e.lon - lon0) * kx, (e.lat - lat0) * ky) < 300 + 200).length;
  patron(map);
  const fc: any = { type: 'FeatureCollection', features: cerca ? [] : polys };
  const centro = { type: 'Feature', properties: { t: evidencia ? 'sin evidencia observada · no se califica' : 'sin capa de evidencia · no se califica' }, geometry: { type: 'Point', coordinates: [lon0, lat0] } };
  if (!cerca) fc.features.push(centro);
  if (map.getSource(SRC)) (map.getSource(SRC) as GeoJSONSource).setData(fc);
  else {
    map.addSource(SRC, { type: 'geojson', data: fc });
    map.addLayer({ id: 'ne-cob-f', type: 'fill', source: SRC, filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-pattern': 'ne-rayado', 'fill-opacity': 0.7 } });
    map.addLayer({ id: 'ne-cob-l', type: 'line', source: SRC, filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'line-color': '#f472b6', 'line-opacity': 0.6, 'line-width': 1, 'line-dasharray': [2, 2] } });
    map.addLayer({ id: 'ne-cob-t', type: 'symbol', source: SRC, filter: ['==', ['geometry-type'], 'Point'],
      layout: { 'text-field': ['get', 't'], 'text-size': 11, 'text-font': ['Noto Sans Regular'], 'text-allow-overlap': true },
      paint: { 'text-color': '#f9a8d4', 'text-halo-color': '#000', 'text-halo-width': 1.4 } });
  }
  for (const id of CAPAS) map.setLayoutProperty(id, 'visibility', 'visible');
  return cerca;
}
export function quitarCobertura(map: MLMap) { for (const id of CAPAS) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'none'); }
