// Selección de un edificio existente, compartida por la herramienta «Edificio», el menú de clic derecho y las acciones
// «Probar oportunidades» / «Abrir en BIM 3D». Consulta las FUENTES, no solo lo dibujado (con Fotorrealista los extruidos están ocultos):
//   0) lo que se ve bajo el cursor si la capa 'edificios' está visible (en vista inclinada el clic cae en la pared de una torre);
//   1) objetos 'edificio' de la escena base Sector 2050 en un cuadrado de ~80 m (punto en polígono, o el más cercano ≤ 30 m);
//   2) respaldo: teselas cargadas de la capa de edificios, con el mismo criterio.
import type { Map as MLMap } from 'maplibre-gl';
import type { Polygon, MultiPolygon } from 'geojson';
import * as turf from './geo';

export type Conf = 'A' | 'B' | 'C' | 'S';
export interface EdificioSel {
  id: string;                 // estable cuando la fuente lo entrega (bld:… de Sector 2050, id de la tesela); si no, geo:… (derivado de la huella)
  idEstable: boolean;
  fuente: string;             // de dónde salió la huella
  confianza: Conf;            // confianza de la altura (A medida … S supuesta)
  geom: Polygon;              // huella (si la fuente da MultiPolygon, el polígono mayor)
  centro: [number, number];
  area_m2: number;
  altura_m: number | null;
  alturaFuente: string;
  alturaEstimada: boolean;
  pisos: number | null;
  contiene: boolean;          // el punto cae dentro de la huella; si no, es el más cercano y hay que confirmarlo
  distancia_m: number;
  props: Record<string, unknown>;
}

const poli = (g: any) => g && (g.type === 'Polygon' || g.type === 'MultiPolygon');
function mayor(g: Polygon | MultiPolygon): Polygon {
  if (g.type === 'Polygon') return g;
  let best = g.coordinates[0], a = 0;
  for (const c of g.coordinates) { const x = turf.area({ type: 'Feature', geometry: { type: 'Polygon', coordinates: c }, properties: {} } as any); if (x > a) { a = x; best = c; } }
  return { type: 'Polygon', coordinates: best };
}
function distBordeKm(p: [number, number], g: Polygon | MultiPolygon): number {
  const kx = 111.32 * Math.cos((p[1] * Math.PI) / 180), ky = 110.54; let m = Infinity;
  for (const pol of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) for (const r of pol) for (let i = 0; i < r.length - 1; i++) {
    const ax = (r[i][0] - p[0]) * kx, ay = (r[i][1] - p[1]) * ky, dx = (r[i + 1][0] - r[i][0]) * kx, dy = (r[i + 1][1] - r[i][1]) * ky;
    const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return m;
}
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : null; };

interface Cand { geom: any; props: any; fuente: string; id?: string | null; altura?: { v: number | null; fuente: string; conf: Conf } }

export async function resolverEdificio(map: MLMap, p: [number, number], px?: { x: number; y: number } | null): Promise<EdificioSel | null> {
  const elegir = (cands: Cand[]) => {
    const dentro = cands.find((c) => turf.booleanPointInPolygon(p, { type: 'Feature', geometry: c.geom, properties: {} } as any));
    if (dentro) return { c: dentro, contiene: true, d: 0 };
    // Solo un edificio cuyo BORDE esté a ≤ 5 m del clic (clic en la vereda junto a la fachada); un clic en la calle no elige nada (QA3).
    let b: Cand | undefined, dm = 0.005;
    for (const c of cands) { const d = distBordeKm(p, c.geom); if (d < dm) { dm = d; b = c; } }
    return b ? { c: b, contiene: false, d: dm * 1000 } : null;
  };
  let r: { c: Cand; contiene: boolean; d: number } | null = null;
  const L0 = map.getLayer('edificios') as any;
  const visible = L0 && map.getLayoutProperty('edificios', 'visibility') !== 'none';
  if (visible && px) {
    const f = map.queryRenderedFeatures([[px.x - 3, px.y - 3], [px.x + 3, px.y + 3]], { layers: ['edificios'] })[0];
    if (f && poli(f.geometry)) r = { c: { geom: f.geometry, props: f.properties, fuente: 'capa de edificios del mapa (bajo el cursor)', id: f.id != null ? String(f.id) : null }, contiene: true, d: 0 };
  }
  if (!r) try {
    const { cortar } = await import('./sim/sector2050/corte');
    const d = 0.0008, q = { type: 'Polygon', coordinates: [[[p[0] - d, p[1] - d], [p[0] + d, p[1] - d], [p[0] + d, p[1] + d], [p[0] - d, p[1] + d], [p[0] - d, p[1] - d]]] };
    const c = await cortar(q as any);
    const eds = (c ? [...c.objetos, ...c.contexto] : []).filter((o) => o.tipo === 'edificio' && poli(o.geom));
    r = elegir(eds.map((o) => { const a = (o.attrs?.altura_m ?? o.attrs?.altura) as any;
      return { geom: o.geom, props: { id: o.id, height: a?.v, pisos: (o.attrs?.pisos as any)?.v }, fuente: 'escena base Sector 2050 (Overture Buildings)', id: o.id,
        altura: a ? { v: num(a.v), fuente: a.fuente ?? a.src ?? 'Sector 2050', conf: (a.conf ?? 'C') as Conf } : undefined }; }));
  } catch (e) { console.warn('[edificio] sector2050', e); }
  if (!r && L0) {
    r = elegir(map.querySourceFeatures(L0.source, { sourceLayer: L0.sourceLayer }).filter((g) => poli(g.geometry))
      .map((g) => ({ geom: g.geometry, props: g.properties, fuente: 'teselas de la capa de edificios', id: g.id != null ? String(g.id) : null })));
  }
  if (!r) return null;
  const { c } = r, pr = c.props ?? {};
  const geom = mayor(c.geom);
  const area = turf.area({ type: 'Feature', geometry: geom, properties: {} } as any);
  const centro = turf.centroid({ type: 'Feature', geometry: geom, properties: {} } as any).geometry.coordinates as [number, number];
  const idTesela = c.id ?? (pr.id ?? pr.osm_id ?? pr['@id'] ?? pr.gers_id ?? null);
  const idEstable = idTesela != null && idTesela !== '';
  const id = idEstable ? String(idTesela) : `geo:${centro[0].toFixed(6)},${centro[1].toFixed(6)}:${Math.round(area)}`;
  const hTesela = num(pr.height ?? pr.render_height);
  const altura = c.altura?.v ?? hTesela;
  const pisos = num(pr.pisos ?? pr.num_floors ?? pr['building:levels']);
  const conf: Conf = c.altura?.conf ?? (hTesela != null ? 'C' : 'S');
  return {
    id, idEstable, fuente: c.fuente, confianza: altura != null ? conf : 'S', geom, centro, area_m2: area,
    altura_m: altura ?? (pisos ? pisos * 2.6 : null),
    alturaFuente: c.altura?.fuente ?? (hTesela != null ? 'altura de la tesela de edificios' : pisos ? 'pisos × 2,6 m (supuesto)' : 'sin dato de altura'),
    alturaEstimada: c.altura ? c.altura.conf !== 'A' : true, pisos, contiene: r.contiene, distancia_m: Math.round(r.d), props: pr,
  };
}
