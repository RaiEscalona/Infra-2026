// El sector 2050 · etapa ① · capa de diagnóstico de la escena (diseño de Grass §7.3, criterio 9.5).
// Pinta un CorteListo en MapLibre: color por tipo, trama distinta si generado = true, opacidad por la peor
// confianza de los atributos y ficha al clic con cada atributo, su fuente y su confianza (S marcado como supuesto).
import maplibregl from 'maplibre-gl';
import type { Map as MLMap, MapMouseEvent, ExpressionSpecification, FilterSpecification, LayerSpecification } from 'maplibre-gl';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import type { Conf, CorteListo, Objeto, TipoObjeto } from './tipos';

const FUENTE = 's2050-diag';
const P = 's2050-diag-';

/** Paleta fija, legible sobre mapa oscuro. */
const COLOR: Record<TipoObjeto, string> = {
  edificio: '#9aa7ff',
  techo: '#ff7ad9',
  fachada: '#ff9f43',
  tramo: '#e8e8e8',
  vereda: '#4dd0e1',
  arbol: '#5ee36a',
  estacionamiento: '#c792ea',
  manzana: '#ffd54f',
  sitio: '#a5d6a7',
  luminaria: '#fff176',
  cable: '#ef5350',
};
const GRIS_CTX = '#7a7a7a';
const OP_CONF: Record<Conf, number> = { A: 1, B: 0.85, C: 0.6, S: 0.4 };
const NIVELES = [1, 0.85, 0.6, 0.4];
const OP_CTX = 0.3;

const LINEAS: TipoObjeto[] = ['tramo', 'vereda', 'cable', 'fachada'];
const PUNTOS: TipoObjeto[] = ['arbol', 'luminaria', 'sitio', 'techo'];

interface Estado {
  capas: string[];
  clicables: string[];
  popup: maplibregl.Popup | null;
  marcadores: maplibregl.Marker[];
  leyenda: HTMLDivElement | null;
  onClick: (e: MapMouseEvent) => void;
  onMove: (e: MapMouseEvent) => void;
  objetos: Map<string, Objeto>;
}
const estados = new WeakMap<MLMap, Estado>();

/** Peor confianza de los atributos → opacidad. Sin atributos: 1. */
function opacidad(o: Objeto): number {
  let op = 1;
  for (const a of Object.values(o.attrs ?? {})) {
    const v = OP_CONF[a?.conf as Conf];
    if (v !== undefined && v < op) op = v;
  }
  return op;
}

function altura(o: Objeto): number {
  const v = o.attrs?.altura?.v;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) && v !== null && v !== '' && n > 0 ? n : 6;
}

function feat(o: Objeto, ctx: boolean): Feature {
  // El techo se dibuja como su ancla (la huella ya la pinta el edificio).
  const geom: Geometry = o.tipo === 'techo' ? { type: 'Point', coordinates: o.ancla } : o.geom;
  return {
    type: 'Feature',
    geometry: geom,
    properties: {
      k: 'obj', id: o.id, tipo: o.tipo, gen: o.generado ? 1 : 0, ctx: ctx ? 1 : 0,
      op: ctx ? OP_CTX : opacidad(o), h: o.tipo === 'edificio' ? altura(o) : 0,
    },
  };
}

function datos(corte: CorteListo, conContexto: boolean): FeatureCollection {
  const fs: Feature[] = [];
  if (conContexto) for (const o of corte.contexto ?? []) fs.push(feat(o, true));
  for (const o of corte.objetos ?? []) fs.push(feat(o, false));
  fs.push({ type: 'Feature', geometry: corte.corte, properties: { k: 'corte' } });
  for (const p of corte.pedazos ?? []) {
    fs.push({
      type: 'Feature', geometry: { type: 'Point', coordinates: p.ancla },
      properties: { k: 'pedazo', etiqueta: `${p.nombre}\n${fmtPob(p.pob)} hab.` },
    });
  }
  return { type: 'FeatureCollection', features: fs };
}

const fmtPob = (n: number) => Math.round(n ?? 0).toLocaleString('es-CL');

const colorTipo: ExpressionSpecification = [
  'case', ['==', ['get', 'ctx'], 1], GRIS_CTX,
  ['match', ['get', 'tipo'], ...Object.entries(COLOR).flat(), '#ffffff'],
] as unknown as ExpressionSpecification;

const esTipo = (ts: TipoObjeto[]): FilterSpecification =>
  ['all', ['==', ['get', 'k'], 'obj'], ['in', ['get', 'tipo'], ['literal', ts]]] as FilterSpecification;
const conGen = (f: FilterSpecification, g: 0 | 1): FilterSpecification =>
  ['all', f, ['==', ['get', 'gen'], g]] as FilterSpecification;

function capas(conGlifos: boolean): LayerSpecification[] {
  const L: LayerSpecification[] = [];
  const src = FUENTE;
  // Polígonos planos: manzana solo línea fina; estacionamiento relleno + borde.
  L.push({ id: P + 'manzana', type: 'line', source: src, filter: esTipo(['manzana']),
    paint: { 'line-color': colorTipo, 'line-width': 0.8, 'line-opacity': ['get', 'op'] } });
  L.push({ id: P + 'manzana-gen', type: 'line', source: src, filter: conGen(esTipo(['manzana']), 1),
    paint: { 'line-color': colorTipo, 'line-width': 2, 'line-dasharray': [2, 2], 'line-opacity': ['get', 'op'] } });
  L.push({ id: P + 'estac', type: 'fill', source: src, filter: esTipo(['estacionamiento']),
    paint: { 'fill-color': colorTipo, 'fill-opacity': ['*', 0.45, ['get', 'op']], 'fill-outline-color': colorTipo } });
  L.push({ id: P + 'estac-gen', type: 'line', source: src, filter: conGen(esTipo(['estacionamiento']), 1),
    paint: { 'line-color': '#ffffff', 'line-width': 1.5, 'line-dasharray': [2, 2], 'line-opacity': ['get', 'op'] } });
  // Líneas: tramo, vereda, cable, fachada (gruesa); trama discontinua si es generado.
  const ancho: ExpressionSpecification = ['match', ['get', 'tipo'], 'fachada', 5, 'tramo', 3, 'vereda', 2, 'cable', 1.5, 2];
  L.push({ id: P + 'lineas', type: 'line', source: src, filter: conGen(esTipo(LINEAS), 0),
    layout: { 'line-cap': 'butt' },
    paint: { 'line-color': colorTipo, 'line-width': ancho, 'line-opacity': ['get', 'op'] } });
  L.push({ id: P + 'lineas-gen', type: 'line', source: src, filter: conGen(esTipo(LINEAS), 1),
    layout: { 'line-cap': 'butt' },
    paint: { 'line-color': colorTipo, 'line-width': ancho, 'line-dasharray': [1.5, 1.5], 'line-opacity': ['get', 'op'] } });
  // Edificios: fill-extrusion-opacity no admite expresiones por objeto → una capa por nivel de confianza.
  const edif = esTipo(['edificio']);
  L.push({ id: P + 'edif-ctx', type: 'fill-extrusion', source: src, filter: ['all', edif, ['==', ['get', 'ctx'], 1]] as FilterSpecification,
    paint: { 'fill-extrusion-color': GRIS_CTX, 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': OP_CTX } });
  for (const n of NIVELES) {
    L.push({ id: P + 'edif-' + n, type: 'fill-extrusion', source: src,
      filter: ['all', edif, ['==', ['get', 'ctx'], 0], ['==', ['get', 'op'], n]] as FilterSpecification,
      paint: { 'fill-extrusion-color': colorTipo, 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': n } });
  }
  L.push({ id: P + 'edif-gen', type: 'line', source: src, filter: conGen(edif, 1),
    paint: { 'line-color': '#ffffff', 'line-width': 1.5, 'line-dasharray': [2, 2] } });
  // Puntos: lleno si es de fuente; hueco, con borde y más chico si es generado.
  L.push({ id: P + 'puntos', type: 'circle', source: src, filter: esTipo(PUNTOS),
    paint: {
      'circle-radius': ['case', ['==', ['get', 'gen'], 1], 3.5, ['==', ['get', 'tipo'], 'arbol'], 6, 5],
      'circle-color': colorTipo,
      'circle-opacity': ['case', ['==', ['get', 'gen'], 1], 0, ['get', 'op']],
      'circle-stroke-color': ['case', ['==', ['get', 'gen'], 1], colorTipo, '#111111'] as ExpressionSpecification,
      'circle-stroke-width': ['case', ['==', ['get', 'gen'], 1], 1.8, 0.8],
      'circle-stroke-opacity': ['get', 'op'],
    } });
  // Corte y pedazos.
  L.push({ id: P + 'corte', type: 'line', source: src, filter: ['==', ['get', 'k'], 'corte'],
    paint: { 'line-color': '#ffffff', 'line-width': 2.5 } });
  if (conGlifos) {
    L.push({ id: P + 'pedazos', type: 'symbol', source: src, filter: ['==', ['get', 'k'], 'pedazo'],
      layout: { 'text-field': ['get', 'etiqueta'], 'text-font': ['Noto Sans Regular'], 'text-size': 12,
        'text-allow-overlap': true, 'text-ignore-placement': true },
      paint: { 'text-color': '#ffffff', 'text-halo-color': '#000000', 'text-halo-width': 1.6 } });
  }
  return L;
}

const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const valor = (v: unknown) => (v === null || v === undefined ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v));

const TD = 'padding:2px 8px 2px 3px;vertical-align:top';

function ficha(o: Objeto, ctx: boolean): string {
  const filas = Object.entries(o.attrs ?? {}).map(([k, a]) => {
    const s = a?.conf === 'S';
    return `<tr style="${s ? 'background:#ffc107;color:#000;font-weight:600' : ''}">` +
      `<td style="${TD}">${esc(k)}</td><td style="${TD}">${esc(valor(a?.v))}</td><td style="${TD}">${esc(a?.src ?? '')}</td>` +
      `<td style="${TD}">${esc(a?.conf ?? '')}${s ? ' · supuesto' : ''}</td></tr>`;
  }).join('');
  const gen = o.generado ? `sí (${esc(o.gen?.regla ?? '?')} · v${esc(o.gen?.version ?? '?')})` : 'no';
  const cut = o.cut === 'compartido' ? `compartido (${esc((o.comunas ?? []).join(', '))})` : esc(o.cut);
  return `<div style="font:12px/1.35 system-ui,sans-serif;color:#111;max-width:420px">` +
    `<div style="font-weight:700;word-break:break-all">${esc(o.id)}</div>` +
    `<div>tipo <b>${esc(o.tipo)}</b> · cut <b>${cut}</b>${ctx ? ' · <i>contexto</i>' : ''}</div>` +
    `<div>generado: <b>${gen}</b>${o.padre ? ` · padre ${esc(o.padre)}` : ''}</div>` +
    `<div style="max-height:260px;overflow:auto;margin-top:4px">` +
    `<table style="border-collapse:collapse;width:100%"><thead><tr style="text-align:left;border-bottom:1px solid #999">` +
    `<th style="${TD}">atributo</th><th style="${TD}">valor</th><th style="${TD}">fuente</th><th style="${TD}">conf.</th></tr></thead><tbody>${filas || '<tr><td colspan="4">sin atributos</td></tr>'}</tbody></table></div></div>`;
}

function leyenda(map: MLMap): HTMLDivElement {
  const d = document.createElement('div');
  d.className = 's2050-diag-leyenda';
  d.style.cssText = 'position:absolute;left:10px;bottom:28px;z-index:5;background:#fff;color:#202124;box-shadow:0 2px 8px rgba(60,64,67,.3);' +
    'font:11px/1.4 system-ui,sans-serif;padding:8px 10px;border-radius:6px;pointer-events:none;max-width:200px';
  const tipos = (Object.keys(COLOR) as TipoObjeto[]).map((t) =>
    `<div><span style="display:inline-block;width:10px;height:10px;background:${COLOR[t]};margin-right:6px;vertical-align:-1px"></span>${t}</div>`).join('');
  const conf = (['A', 'B', 'C', 'S'] as Conf[]).map((c) =>
    `<span style="display:inline-block;width:14px;height:10px;background:#9aa7ff;opacity:${OP_CONF[c]};margin:0 2px 0 6px;vertical-align:-1px"></span>${c}`).join('');
  d.innerHTML = `<div style="font-weight:700;margin-bottom:3px">Diagnóstico escena</div>${tipos}` +
    `<div style="margin-top:4px"><span style="display:inline-block;width:18px;border-top:2px dashed #eee;margin-right:6px;vertical-align:3px"></span>generado (línea)</div>` +
    `<div><span style="display:inline-block;width:8px;height:8px;border:1.8px solid #eee;border-radius:50%;margin-right:6px"></span>generado (punto)</div>` +
    `<div style="margin-top:4px">confianza:${conf}</div>` +
    `<div style="color:#aaa">A oficial · B abierto · C inferido · S supuesto</div>` +
    `<div><span style="display:inline-block;width:10px;height:10px;background:${GRIS_CTX};margin-right:6px"></span>contexto (anillo)</div>`;
  map.getContainer().appendChild(d);
  return d;
}

/** Agrega (o actualiza con setData) la capa de diagnóstico del corte. */
export function mostrarDiagnostico(map: MLMap, corte: CorteListo, opts?: { contexto?: boolean }): void {
  const conCtx = !!opts?.contexto;
  const fc = datos(corte, conCtx);
  const objetos = new Map<string, Objeto>();
  for (const o of corte.objetos ?? []) objetos.set(o.id, o);
  if (conCtx) for (const o of corte.contexto ?? []) if (!objetos.has(o.id)) objetos.set(o.id, o);

  const prev = estados.get(map);
  const src = map.getSource(FUENTE) as maplibregl.GeoJSONSource | undefined;
  if (prev && src) {
    src.setData(fc);
    prev.objetos = objetos;
    prev.popup?.remove(); prev.popup = null;
    for (const m of prev.marcadores) m.remove();
    prev.marcadores = prev.capas.includes(P + 'pedazos') ? [] : marcadores(map, corte);
    return;
  }
  if (prev) quitarDiagnostico(map);

  const conGlifos = !!map.getStyle()?.glyphs;
  map.addSource(FUENTE, { type: 'geojson', data: fc });
  const ls = capas(conGlifos);
  for (const l of ls) map.addLayer(l);
  const clicables = ls.filter((l) => l.id !== P + 'corte' && l.id !== P + 'pedazos').map((l) => l.id);

  const st: Estado = {
    capas: ls.map((l) => l.id), clicables, popup: null,
    marcadores: conGlifos ? [] : marcadores(map, corte),
    leyenda: leyenda(map), objetos,
    onClick: (e) => {
      const f = map.queryRenderedFeatures(e.point, { layers: st.clicables })[0];
      if (!f) return;
      // Los atributos viajan fuera de las properties (MapLibre aplana objetos); se buscan por id.
      const o = st.objetos.get(String(f.properties?.id));
      if (!o) return;
      st.popup?.remove();
      st.popup = new maplibregl.Popup({ maxWidth: '440px', closeButton: true })
        .setLngLat(e.lngLat).setHTML(ficha(o, f.properties?.ctx === 1)).addTo(map);
    },
    onMove: (e) => {
      const hay = map.queryRenderedFeatures(e.point, { layers: st.clicables }).length > 0;
      map.getCanvas().style.cursor = hay ? 'pointer' : '';
    },
  };
  map.on('click', st.onClick);
  map.on('mousemove', st.onMove);
  estados.set(map, st);
}

function marcadores(map: MLMap, corte: CorteListo): maplibregl.Marker[] {
  return (corte.pedazos ?? []).map((p) => {
    const el = document.createElement('div');
    el.style.cssText = 'color:#fff;font:600 12px/1.2 system-ui,sans-serif;text-align:center;white-space:nowrap;' +
      'text-shadow:0 0 3px #000,0 0 3px #000;pointer-events:none';
    el.innerHTML = `${esc(p.nombre)}<br>${esc(fmtPob(p.pob))} hab.`;
    return new maplibregl.Marker({ element: el }).setLngLat(p.ancla).addTo(map);
  });
}

/** Quita capas, fuente, popup, marcadores, leyenda y handlers del diagnóstico. */
export function quitarDiagnostico(map: MLMap): void {
  const st = estados.get(map);
  if (st) {
    map.off('click', st.onClick);
    map.off('mousemove', st.onMove);
    st.popup?.remove();
    for (const m of st.marcadores) m.remove();
    st.leyenda?.remove();
    map.getCanvas().style.cursor = '';
    estados.delete(map);
  }
  for (const l of map.getStyle()?.layers ?? []) if (l.id.startsWith(P)) map.removeLayer(l.id);
  if (map.getSource(FUENTE)) map.removeSource(FUENTE);
}
