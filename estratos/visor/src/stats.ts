import type { Map as MLMap } from 'maplibre-gl';
import * as turf from './geo';
import type { Feature, Polygon, MultiPolygon } from 'geojson';
import type { LayerState } from './datalayers';
import type { BuildingSource } from './buildings';

export type Zone = Feature<Polygon | MultiPolygon, any>;

export interface LayerStat {
  st: LayerState;
  n: number; // features que intersectan
  valor?: number; // suma o promedio del campo
  modo?: 'suma' | 'promedio';
  top?: [string, number][]; // categorías
  hist?: number[];
}
export interface ZoneStats {
  areaKm2: number;
  bld: { n: number; hMean: number; hMax: number; footprintM2: number; floorM2: number; hist: number[]; cargados: boolean };
  layers: LayerStat[];
}

const POP_RE = /pob|personas|habit|poblac|viviend|hogar|total|cantidad|conteo|n_|^n$/i;
export const H_BINS = [0, 7, 14, 28, 56, 100];

function featureCenter(f: any): [number, number] | null {
  const g = f.geometry; if (!g) return null;
  if (g.type === 'Point') return g.coordinates;
  try { const c = turf.centroid(f as any).geometry.coordinates; return [c[0], c[1]]; } catch { return null; }
}

function inZone(zone: Zone, bbox: number[], f: any, geom: string): boolean {
  const g = f.geometry; if (!g) return false;
  if (geom === 'line' || geom === 'polygon') {
    const b = turf.bbox(f as any);
    if (b[2] < bbox[0] || b[0] > bbox[2] || b[3] < bbox[1] || b[1] > bbox[3]) return false;
    try { return turf.booleanIntersects(zone as any, f as any); } catch { return false; }
  }
  const c = featureCenter(f); if (!c) return false;
  if (c[0] < bbox[0] || c[0] > bbox[2] || c[1] < bbox[1] || c[1] > bbox[3]) return false;
  return turf.booleanPointInPolygon(c, zone as any);
}

export function buildingStats(map: MLMap, zone: Zone, src: BuildingSource) {
  const bbox = turf.bbox(zone as any);
  const hist = new Array(H_BINS.length).fill(0);
  let n = 0, hs = 0, hMax = 0, fp = 0, fl = 0;
  const seen = new Set<string>();
  let feats: any[] = [];
  try { feats = map.querySourceFeatures(src.sourceId, { sourceLayer: src.sourceLayer }); } catch { /* sin fuente */ }
  for (const f of feats) {
    if ((f.geometry as any).type !== 'Polygon' && (f.geometry as any).type !== 'MultiPolygon') continue;
    const c = featureCenter(f); if (!c) continue;
    if (c[0] < bbox[0] || c[0] > bbox[2] || c[1] < bbox[1] || c[1] > bbox[3]) continue;
    const h = src.height(f.properties);
    const key = `${f.id ?? ''}|${c[0].toFixed(5)}|${c[1].toFixed(5)}|${h}`;
    if (seen.has(key)) continue; seen.add(key);
    if (!turf.booleanPointInPolygon(c, zone as any)) continue;
    const a = turf.area(f as any);
    n++; hs += h; hMax = Math.max(hMax, h); fp += a; fl += a * Math.max(1, Math.round(h / 3));
    let bi = 0; for (let i = 0; i < H_BINS.length; i++) if (h >= H_BINS[i]) bi = i; hist[bi]++;
  }
  return { n, hMean: n ? hs / n : 0, hMax, footprintM2: fp, floorM2: fl, hist, cargados: map.getZoom() >= 13 };
}

/** Fracción aproximada (muestreo en grilla 14×14) de la superficie del polígono f que cae dentro de la zona. */
export function fractionInside(f: any, zone: Zone): number {
  const b = turf.bbox(f); let tot = 0, inn = 0; const N = 14;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const p = [b[0] + ((i + 0.5) * (b[2] - b[0])) / N, b[1] + ((j + 0.5) * (b[3] - b[1])) / N];
    if (!turf.booleanPointInPolygon(p, f)) continue; tot++;
    if (turf.booleanPointInPolygon(p, zone as any)) inn++;
  }
  return tot ? inn / tot : 0;
}

export function layerStats(map: MLMap, zone: Zone, states: LayerState[]): LayerStat[] {
  const bbox = turf.bbox(zone as any);
  const out: LayerStat[] = [];
  for (const st of states) {
    if ((!st.added && !st.soloDatos) || st.geom === 'raster') { out.push({ st, n: -1 }); continue; }
    let feats: any[];
    if (st.geojson) feats = Array.isArray(st.geojson.features) ? st.geojson.features : [];   // F10: un JSON sin FeatureCollection rompía el panel ("reading filter")
    else { try { feats = map.querySourceFeatures(st.sourceId, { sourceLayer: st.sourceLayer }); } catch { feats = []; } }
    const seen = new Set<string>();
    const f2 = feats.filter((f) => {
      if (!st.geojson) {
        const c = featureCenter(f); const k = `${f.id ?? ''}|${c?.[0].toFixed(6)}|${c?.[1].toFixed(6)}|${JSON.stringify(f.properties).length}`;
        if (seen.has(k)) return false; seen.add(k);
      }
      return inZone(zone, bbox, f, st.geom);
    });
    const s: LayerStat = { st, n: f2.length };
    const campo = st.def.campo;
    if (campo && st.kind === 'numeric') {
      const vals0 = f2.map((f) => Number(f.properties?.[campo]));
      const modo = st.def.agregacion === 'suma' || (st.def.agregacion == null && POP_RE.test(campo) && st.geom === 'point') || (st.def.agregacion == null && POP_RE.test(campo) && /manzana|zona|censo/i.test(st.def.id)) ? 'suma' : 'promedio';
      // En polígonos que se suman (ej. población por comuna), se pondera por la fracción del polígono dentro de la zona.
      const w = f2.map((f) => (modo === 'suma' && st.geom === 'polygon' ? fractionInside(f, zone) : 1));
      const vals = vals0.map((v, i) => v * w[i]).filter(Number.isFinite);
      const sum = vals.reduce((a, b) => a + b, 0);
      s.valor = vals.length ? (modo === 'suma' ? sum : sum / vals.length) : undefined; s.modo = modo;
      if (st.domain && vals.length) {
        const h = new Array(6).fill(0); const [a, b] = st.domain;
        vals.forEach((v) => { h[Math.max(0, Math.min(5, Math.floor(((v - a) / (b - a || 1)) * 6)))]++; }); s.hist = h;
      }
    } else if (campo && st.kind === 'categorical') {
      const m = new Map<string, number>();
      f2.forEach((f) => { const v = String(f.properties?.[campo] ?? '—'); m.set(v, (m.get(v) ?? 0) + 1); });
      s.top = [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    }
    out.push(s);
  }
  return out;
}
