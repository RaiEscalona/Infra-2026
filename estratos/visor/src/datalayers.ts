import type { Map as MLMap, ExpressionSpecification } from 'maplibre-gl';
import { PMTiles } from 'pmtiles';
import type { LayerDef } from './manifest';

export const SEQ = ['#1e1b4b', '#4c1d95', '#7c3aed', '#a78bfa', '#ddd6fe', '#fef3c7'];
export const SEQ_RISK = ['#3f1d1d', '#7f1d1d', '#dc2626', '#f97316', '#fbbf24', '#fef08a'];
export const CAT_PAL = ['#a78bfa', '#38bdf8', '#4ade80', '#fbbf24', '#f87171', '#f472b6', '#2dd4bf', '#fb923c', '#a3e635', '#e879f9', '#94a3b8'];

export interface LayerState {
  def: LayerDef;
  added: boolean;
  visible: boolean;
  opacity: number;
  sourceId: string;
  layerIds: string[];
  sourceLayer?: string;
  geom: LayerDef['geom'];
  kind?: 'numeric' | 'categorical' | 'none';
  domain?: [number, number];
  cats?: string[];
  geojson?: any;
  error?: string;
  /** R4 (T6): GeoJSON cargado solo para estadísticas, sin fuente ni capa MapLibre (no se tesela en el worker ni sube a la GPU). */
  soloDatos?: boolean;
}

const pmCache = new Map<string, PMTiles>();
export function pm(url: string) {
  const abs = url.startsWith('http') ? url : location.origin + url;
  let p = pmCache.get(abs);
  if (!p) { p = new PMTiles(abs); pmCache.set(abs, p); }
  return p;
}

function quantiles(vals: number[]): [number, number] {
  const s = vals.filter(Number.isFinite).sort((a, b) => a - b);
  if (!s.length) return [0, 1];
  const lo = s[Math.floor(s.length * 0.02)], hi = s[Math.min(s.length - 1, Math.floor(s.length * 0.98))];
  return lo === hi ? [lo, lo + 1] : [lo, hi];
}

export function isRisk(def: LayerDef) { return def.disciplina === 'riesgos'; }

function colorExpr(st: LayerState): ExpressionSpecification | string {
  const base = st.def.disciplina === 'riesgos' ? '#f97316' : '#a78bfa';
  const f = st.def.campo;
  if (!f || st.kind === 'none' || !st.kind) return base;
  if (st.kind === 'numeric' && st.domain) {
    const ramp = isRisk(st.def) ? SEQ_RISK : SEQ;
    const [a, b] = st.domain; const stops: any[] = [];
    ramp.forEach((c, i) => stops.push(a + ((b - a) * i) / (ramp.length - 1), c));
    return ['case', ['==', ['typeof', ['get', f]], 'number'], ['interpolate', ['linear'], ['get', f], ...stops], '#555'] as any;
  }
  if (st.kind === 'categorical' && st.cats?.length) {
    const m: any[] = ['match', ['to-string', ['get', f]]];
    st.cats.slice(0, 10).forEach((c, i) => m.push(c, CAT_PAL[i]));
    m.push(CAT_PAL[10]);
    return m as any;
  }
  return base;
}

/** Analiza metadatos (pmtiles) o datos (geojson) para saber geometría, source-layer y dominio del campo. */
async function inspect(st: LayerState) {
  const d = st.def;
  if (d.formato === 'xyz') { st.geom = 'raster'; return; }
  if (d.formato === 'pmtiles') {
    const p = pm(d.url);
    const h = await p.getHeader();
    if (h.tileType !== 1) { st.geom = 'raster'; return; }
    const md: any = await p.getMetadata().catch(() => ({}));
    const vl = md?.vector_layers ?? [];
    st.sourceLayer = d.sourceLayer ?? vl[0]?.id ?? d.id;
    const ts = md?.tilestats?.layers?.find((l: any) => l.layer === st.sourceLayer) ?? md?.tilestats?.layers?.[0];
    if (st.geom === 'unknown' && ts?.geometry) st.geom = /point/i.test(ts.geometry) ? 'point' : /line/i.test(ts.geometry) ? 'line' : 'polygon';
    if (st.geom === 'unknown') st.geom = 'polygon';
    if (d.campo) {
      const at = ts?.attributes?.find((a: any) => a.attribute === d.campo);
      if (d.dominio) { st.kind = 'numeric'; st.domain = d.dominio; }
      else if (d.categorias) { st.kind = 'categorical'; st.cats = Array.isArray(d.categorias) ? d.categorias.map(String) : Object.keys(d.categorias); }
      else if (at?.type === 'number') { st.kind = 'numeric'; st.domain = [at.min, at.max]; }
      else if (at?.values) { st.kind = 'categorical'; st.cats = at.values.map(String); }
      else st.kind = 'none';
    }
  } else {
    if (!st.geojson) {   // R4: ya cargado como soloDatos → no se vuelve a bajar al hacerlo visible
      const r = await fetch(d.url);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      st.geojson = await r.json();
    }
    const feats: any[] = st.geojson.features ?? [];
    if (st.geom === 'unknown') {
      const t = feats[0]?.geometry?.type ?? '';
      st.geom = /Point/.test(t) ? 'point' : /Line/.test(t) ? 'line' : 'polygon';
    }
    if (d.campo) {
      const vals = feats.map((f) => f.properties?.[d.campo!]).filter((v) => v != null);
      if (vals.length && vals.every((v) => typeof v === 'number' || (!isNaN(Number(v)) && v !== ''))) {
        st.kind = 'numeric'; st.domain = d.dominio ?? quantiles(vals.map(Number));
      } else if (vals.length) {
        st.kind = 'categorical';
        const cnt = new Map<string, number>(); vals.forEach((v) => cnt.set(String(v), (cnt.get(String(v)) ?? 0) + 1));
        st.cats = [...cnt.entries()].sort((a, b) => b[1] - a[1]).map((e) => e[0]);
      } else st.kind = 'none';
    }
  }
}

/** R4 (T6, doc 15 §B.3): las capas GeoJSON que solo se necesitan para las estadísticas de zona no se agregan al mapa
 *  (las PMTiles sí: querySourceFeatures necesita una capa para cargar teselas). `layerStats` lee `st.geojson` directo. */
export async function cargarSoloDatos(st: LayerState) {
  if (st.added || st.soloDatos) return;
  await inspect(st); st.soloDatos = true;
}

export async function addLayer(map: MLMap, st: LayerState, opts: { analysisOnly?: boolean } = {}) {
  if (st.added) return;
  await inspect(st);
  const d = st.def; const sid = st.sourceId;
  if (!map.getSource(sid)) {
    if (d.formato === 'xyz') map.addSource(sid, { type: 'raster', tiles: [d.url], tileSize: 256, maxzoom: 15 });
    else if (st.geom === 'raster') map.addSource(sid, { type: 'raster', url: `pmtiles://${location.origin}${d.url}`, tileSize: 256 } as any);
    else if (d.formato === 'pmtiles') map.addSource(sid, { type: 'vector', url: `pmtiles://${d.url.startsWith('http') ? d.url : location.origin + d.url}` });
    else map.addSource(sid, { type: 'geojson', data: st.geojson, generateId: true });
  }
  const sl = d.formato === 'pmtiles' && st.geom !== 'raster' ? { 'source-layer': st.sourceLayer! } : {};
  const color = colorExpr(st);
  const o = opts.analysisOnly || !st.visible ? 0 : st.opacity;
  const before = st.geom === 'polygon' || st.geom === 'raster' ? 'anchor-data' : 'anchor-overlay';
  const ids: string[] = [];
  if (st.geom === 'raster') {
    map.addLayer({ id: `${sid}-r`, type: 'raster', source: sid, paint: { 'raster-opacity': o } }, before); ids.push(`${sid}-r`);
  } else if (st.geom === 'point') {
    map.addLayer({ id: `${sid}-c`, type: 'circle', source: sid, ...sl,
      paint: { 'circle-color': color as any, 'circle-opacity': o, 'circle-stroke-color': '#000', 'circle-stroke-width': 0.6, 'circle-stroke-opacity': o,
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 1.5, 12, 3.5, 16, 7] } } as any, before); ids.push(`${sid}-c`);
  } else if (st.geom === 'line') {
    map.addLayer({ id: `${sid}-l`, type: 'line', source: sid, ...sl,
      paint: { 'line-color': color as any, 'line-opacity': o, 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.6, 14, 2.2, 18, 5] } } as any, before); ids.push(`${sid}-l`);
  } else {
    map.addLayer({ id: `${sid}-f`, type: 'fill', source: sid, ...sl, paint: { 'fill-color': color as any, 'fill-opacity': o * 0.6 } } as any, before);
    map.addLayer({ id: `${sid}-o`, type: 'line', source: sid, ...sl, minzoom: 11, paint: { 'line-color': color as any, 'line-opacity': o * 0.9, 'line-width': 0.6 } } as any, before);
    ids.push(`${sid}-f`, `${sid}-o`);
  }
  st.layerIds = ids; st.added = true;
}

export function setOpacity(map: MLMap, st: LayerState, o: number) {
  st.opacity = o;
  if (st.visible) applyOpacity(map, st, o);
}

function applyOpacity(map: MLMap, st: LayerState, o: number) {
  for (const id of st.layerIds) {
    const t = map.getLayer(id)?.type;
    if (t === 'raster') map.setPaintProperty(id, 'raster-opacity', o);
    if (t === 'circle') { map.setPaintProperty(id, 'circle-opacity', o); map.setPaintProperty(id, 'circle-stroke-opacity', o); }
    if (t === 'line') map.setPaintProperty(id, 'line-opacity', id.endsWith('-o') ? o * 0.9 : o);
    if (t === 'fill') map.setPaintProperty(id, 'fill-opacity', o * 0.6);
  }
}

export function setVisible(map: MLMap, st: LayerState, v: boolean) {
  st.visible = v;
  if (!st.added) return;
  // Oculta con opacidad 0 (no visibility:none) para que las teselas sigan disponibles al análisis de zona.
  applyOpacity(map, st, v ? st.opacity : 0);
}

export function legendHtml(st: LayerState): string {
  const u = st.def.unidades ? ` ${st.def.unidades}` : '';
  if (st.kind === 'numeric' && st.domain) {
    const ramp = isRisk(st.def) ? SEQ_RISK : SEQ;
    return `<div class="ramp" style="background:linear-gradient(90deg,${ramp.join(',')})"></div>
      <div class="ramp-l"><span>${fmt(st.domain[0])}${u}</span><span>${st.def.campo}</span><span>${fmt(st.domain[1])}${u}</span></div>`;
  }
  if (st.kind === 'categorical' && st.cats) {
    return `<div class="cats">${st.cats.slice(0, 10).map((c, i) => `<span style="--c:${CAT_PAL[i]}">${esc(c)}</span>`).join('')}${st.cats.length > 10 ? `<span style="--c:${CAT_PAL[10]}">otros</span>` : ''}</div>`;
  }
  return '';
}

export const fmt = (n: number, d = 1) => {
  if (!Number.isFinite(n)) return '—';
  const a = Math.abs(n);
  if (a >= 1e6) return (n / 1e6).toLocaleString('es-CL', { maximumFractionDigits: 1 }) + ' M';
  if (a >= 1e4) return Math.round(n).toLocaleString('es-CL');
  return n.toLocaleString('es-CL', { maximumFractionDigits: a < 10 ? d + 1 : d });
};
export const esc = (s: any) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
