// Módulo fuego-aire: #6 Interfaz de fuego (WUI, Radeloff) + #8 Corredores de aire (rugosidad de Grimmond & Oke / Macdonald).
// Datos derivados por scripts/sim/fuego-aire/*.py en data/sim/fuego-aire/web/.
import type { GeoJSONSource, Map as MLMap } from 'maplibre-gl';
import type { ModuloSim, Contexto, Seleccion, Lectura } from '../contrato';
import { Animacion, type Foco, type Brasa } from './visual';
import { leyenda } from '../../leyenda';
import { celda, conProyecto, dentro, rumbo, CLASES_AIRE, Z0_CANAL, type Grid } from './calc';

const W = (r: string) => `sim/fuego-aire/web/${r}`;
const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
const AREAS = ['stgo', 'valpo'] as const;
type Area = (typeof AREAS)[number];
const BB: Record<Area, [number, number, number, number]> = { stgo: [-70.85, -33.65, -70.4, -33.3], valpo: [-71.75, -33.15, -71.35, -32.95] };
const AMBAR = '#f59e0b', ROJO = '#ef4444', AIRE = '#5eead4', SUELO = '#84cc16';

const REFS = [
  'Radeloff, V.C. et al. (2005). The wildland-urban interface in the United States. Ecological Applications 15(3):799-805. doi:10.1890/04-1413',
  'Radeloff, V.C. et al. (2018). Rapid growth of the US wildland-urban interface raises wildfire risk. PNAS 115(13):3314-3319. doi:10.1073/pnas.1718850115',
  'Zanaga, D. et al. (2022). ESA WorldCover 10 m 2021 v200. doi:10.5281/zenodo.7254221',
  'Schroeder, W. et al. (2014). The New VIIRS 375 m active fire detection data product. Remote Sens. Environ. 143:85-96. doi:10.1016/j.rse.2013.12.008',
  'INE (2025). Censo de Población y Vivienda 2024, cartografía por manzana y entidad.',
  'Grimmond, C.S.B. & Oke, T.R. (1999). Aerodynamic properties of urban areas derived from analysis of surface form. J. Appl. Meteorol. 38:1262-1292. doi:10.1175/1520-0450(1999)038<1262:APOUAD>2.0.CO;2',
  'Macdonald, R.W., Griffiths, R.F. & Hall, D.J. (1998). An improved method for the estimation of surface roughness of obstacle arrays. Atmos. Environ. 32(11):1857-1864. doi:10.1016/S1352-2310(97)00403-2',
  'Gál, T. & Unger, J. (2009). Detection of ventilation paths using high-resolution roughness parameter mapping in a large urban area. Build. Environ. 44:198-206. doi:10.1016/j.buildenv.2008.02.008',
  'Hersbach, H. et al. (2020). The ERA5 global reanalysis. Q. J. R. Meteorol. Soc. 146:1999-2049. doi:10.1002/qj.3803 (vía Open-Meteo Historical API)',
  'SINCA, Ministerio del Medio Ambiente: MP2,5 por estación (data/ambiente/web/sinca_estaciones.geojson).',
];

interface Resumen { [k: string]: { nombre: string; viv_wui: number; per_wui: number; viv_total: number; manchas_grandes_km2: number; n_focos_2023_2025: number;
  comunas: Record<string, { comuna: string; viv: number; per: number; viv_interface: number; viv_intermix: number; per_wui: number }>;
  evento: Record<string, any> } }

const st = {
  grid: null as Grid | null, resumen: null as Resumen | null, wui: {} as Record<string, GeoJSON.Feature[]>, sinca: [] as GeoJSON.Feature[],
  anim: null as Animacion | null, cargado: false, on: false, modo: 'ambos' as 'fuego' | 'aire' | 'ambos', t0: 0, raf: 0,
};
const fmt = (n: number, d = 0) => (Number.isFinite(n) ? n : 0).toLocaleString('es-CL', { maximumFractionDigits: d, minimumFractionDigits: d });
const enArea = (p: [number, number]): Area | null => AREAS.find((a) => p[0] >= BB[a][0] && p[0] <= BB[a][2] && p[1] >= BB[a][1] && p[1] <= BB[a][3]) ?? null;
const getJ = (ctx: Contexto, r: string) => fetch(ctx.data(r)).then((x) => { if (!x.ok) throw new Error(`${r}: ${x.status}`); return x.json(); });

/** F9: leyenda común de Fuego y aire. */
function leyendaFA() {
  leyenda({ dueno: 'fuego-aire', titulo: 'Fuego y aire',
    explica: 'Fuego: manzanas habitadas junto a vegetación que puede arder (interfaz urbano-forestal). Aire: cuánto frenan el viento los edificios (verde agua claro = corredor de aire).',
    items: [{ color: ROJO, etiqueta: 'Mezcla con el bosque (más riesgo)' }, { color: AMBAR, etiqueta: 'Interfaz de fuego (≤ 2,4 km de vegetación)' },
      { color: '#fca5a5', etiqueta: 'Huella de incendios grandes', forma: 'linea' }, { color: '#fde68a', etiqueta: 'Borde ciudad–cerro', forma: 'linea' },
      { color: '#f0abfc', etiqueta: 'Estación SINCA (MP2,5, µg/m³)', forma: 'punto' }],
    escala: { titulo: 'Rugosidad del viento (z0)', colores: ['#5eead4', '#14b8a6', '#115e59', '#0b1f24'], min: '0 m · corre', max: '2 m · se frena' },
    nota: 'Haz clic en un punto: el panel dice si cae en la interfaz y cómo circula el aire ahí. Las capas de fuego se ven mejor alejándose (z11–13).' });
}
const CAPAS_FUEGO = ['fa-wui-fill', 'fa-wui-line', 'fa-huella', 'fa-huella-l', 'fa-borde-glow', 'fa-borde-core'];
const CAPAS_AIRE = ['fa-grid', 'fa-grid-canal', 'fa-sinca-halo', 'fa-sinca', 'fa-sinca-l'];

function capas(map: MLMap) {
  for (const s of ['fa-wui', 'fa-borde', 'fa-huella', 'fa-grid', 'fa-sinca']) map.addSource(s, { type: 'geojson', data: EMPTY });
  const none = { visibility: 'none' as const };
  // ---- suelo: interfaz urbano-forestal
  map.addLayer({ id: 'fa-wui-fill', type: 'fill', source: 'fa-wui', layout: none,
    paint: { 'fill-color': ['match', ['get', 'c'], 2, ROJO, AMBAR], 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 10, 0.38, 13, 0.2, 15, 0.16] } }, 'anchor-data');
  map.addLayer({ id: 'fa-wui-line', type: 'line', source: 'fa-wui', minzoom: 13, layout: none,
    paint: { 'line-color': ['match', ['get', 'c'], 2, '#fca5a5', '#fcd34d'], 'line-width': 0.6, 'line-opacity': 0.5 } }, 'anchor-data');
  map.addLayer({ id: 'fa-huella', type: 'fill', source: 'fa-huella', layout: none, paint: { 'fill-color': '#7f1d1d', 'fill-opacity': 0.35 } }, 'anchor-data');
  map.addLayer({ id: 'fa-huella-l', type: 'line', source: 'fa-huella', layout: none,
    paint: { 'line-color': '#fca5a5', 'line-width': 1.2, 'line-dasharray': [2, 2], 'line-opacity': 0.8 } }, 'anchor-overlay');
  map.addLayer({ id: 'fa-borde-glow', type: 'line', source: 'fa-borde', layout: { ...none, 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#f97316', 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 8, 14, 28], 'line-blur': ['interpolate', ['linear'], ['zoom'], 9, 6, 14, 18], 'line-opacity': 0.55 } }, 'anchor-overlay');
  map.addLayer({ id: 'fa-borde-core', type: 'line', source: 'fa-borde', layout: { ...none, 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#fde68a', 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1, 14, 2.6], 'line-blur': 0.6, 'line-opacity': 0.9 } }, 'anchor-overlay');
  // ---- aire: rugosidad y corredores
  map.addLayer({ id: 'fa-grid', type: 'fill', source: 'fa-grid', layout: none,
    paint: { 'fill-color': ['interpolate', ['linear'], ['get', 'z0'], 0, '#5eead4', 0.5, '#14b8a6', 1, '#115e59', 2, '#0b1f24'],
      'fill-opacity': ['match', ['get', 'c'], 1, 0.16, 4, 0.55, 3, 0.38, 0.22], 'fill-antialias': false } }, 'anchor-data');
  map.addLayer({ id: 'fa-grid-canal', type: 'line', source: 'fa-grid', filter: ['==', ['get', 'c'], 4], layout: none,
    paint: { 'line-color': '#042f2e', 'line-width': 0.5, 'line-opacity': 0.6 } }, 'anchor-data');
  map.addLayer({ id: 'fa-sinca-halo', type: 'circle', source: 'fa-sinca', layout: none,
    paint: { 'circle-radius': ['interpolate', ['linear'], ['get', 'mp'], 10, 18, 30, 46], 'circle-color': AIRE, 'circle-blur': 1, 'circle-opacity': 0.35, 'circle-pitch-alignment': 'map' } }, 'anchor-overlay');
  map.addLayer({ id: 'fa-sinca', type: 'circle', source: 'fa-sinca', layout: none,
    paint: { 'circle-radius': 5, 'circle-color': ['interpolate', ['linear'], ['get', 'mp'], 10, '#ccfbf1', 20, '#5eead4', 30, '#f0abfc'], 'circle-stroke-color': '#042f2e', 'circle-stroke-width': 1.5 } }, 'anchor-overlay');
  map.addLayer({ id: 'fa-sinca-l', type: 'symbol', source: 'fa-sinca', layout: { ...none, 'text-field': ['concat', ['get', 'nom'], '\n', ['to-string', ['get', 'mp']], ' µg/m³'],
    'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-offset': [0, 1.4], 'text-anchor': 'top' },
    paint: { 'text-color': '#ccfbf1', 'text-halo-color': '#000', 'text-halo-width': 1.4 } }, 'anchor-overlay');
}

function gridGeojson(g: Grid): GeoJSON.FeatureCollection {
  const feats: GeoJSON.Feature[] = [];
  for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
    const k = j * g.nx + i; if (!g.nb[k]) continue;
    const x0 = g.bbox[0] + i * g.dlon, y0 = g.bbox[1] + j * g.dlat;
    feats.push({ type: 'Feature', properties: { z0: g.z0[k], c: g.clase[k] },
      geometry: { type: 'Polygon', coordinates: [[[x0, y0], [x0 + g.dlon, y0], [x0 + g.dlon, y0 + g.dlat], [x0, y0 + g.dlat], [x0, y0]]] } });
  }
  return { type: 'FeatureCollection', features: feats };
}

async function cargar(ctx: Contexto) {
  if (st.cargado) return; st.cargado = true;
  const map = ctx.map;
  const [grid, resumen, sinca, f7, ...rest] = await Promise.all([
    getJ(ctx, W('aire_grid.json')).catch(() => null), getJ(ctx, W('fuego_resumen.json')).catch(() => null),
    getJ(ctx, 'ambiente/web/sinca_estaciones.geojson').catch(() => EMPTY), getJ(ctx, 'ambiente/web/riesgos_firms_focos_7d.geojson').catch(() => EMPTY),
    ...AREAS.map((a) => getJ(ctx, W(`wui_${a}.geojson`)).catch(() => EMPTY)),
    ...AREAS.map((a) => getJ(ctx, W(`borde_${a}.geojson`)).catch(() => EMPTY)),
    ...AREAS.map((a) => getJ(ctx, W(`firms_${a}.geojson`)).catch(() => EMPTY)),
    getJ(ctx, W('huella_vina2024.geojson')).catch(() => EMPTY),
  ]);
  st.grid = grid; st.resumen = resumen;
  const wuis = rest.slice(0, 2), bordes = rest.slice(2, 4), firms = rest.slice(4, 6), huella = rest[6];
  AREAS.forEach((a, i) => (st.wui[a] = wuis[i].features));
  (map.getSource('fa-wui') as GeoJSONSource).setData({ type: 'FeatureCollection', features: wuis.flatMap((w: any) => w.features) });
  (map.getSource('fa-borde') as GeoJSONSource).setData({ type: 'FeatureCollection', features: bordes.flatMap((b: any) => b.features) });
  (map.getSource('fa-huella') as GeoJSONSource).setData(huella);
  st.sinca = sinca.features;
  (map.getSource('fa-sinca') as GeoJSONSource).setData({ type: 'FeatureCollection', features: sinca.features
    .filter((f: any) => f.properties.mp25_promedio_anual != null)
    .map((f: any) => ({ ...f, properties: { mp: f.properties.mp25_promedio_anual, nom: String(f.properties.nombre).replace(/\s*\(.*\)$/, '') } })) });
  if (grid) (map.getSource('fa-grid') as GeoJSONSource).setData(gridGeojson(grid));
  // animación: focos y brasas
  const an = st.anim!;
  const ph = () => Math.random() * Math.PI * 2;
  const focos: Foco[] = [];
  for (const f of f7.features as any[]) focos.push({ lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], tipo: 0, frp: Number(f.properties.frp ?? 1), ph: ph() });
  for (const fc of firms as any[]) for (const f of fc.features) {
    const d = String(f.properties.f); const vina = d >= '2024-02-02' && d <= '2024-02-06';
    focos.push({ lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], tipo: vina ? 1 : 2, frp: Number(f.properties.frp ?? 1), ph: ph() });
  }
  focos.sort((a, b) => b.tipo - a.tipo); // recientes al final (encima)
  an.focos = focos;
  const brasas: Brasa[] = [];
  for (const b of bordes as any[]) for (const f of b.features) {
    const c: number[][] = f.geometry.coordinates;
    for (let i = 0; i < c.length - 1; i++) {
      const dx = (c[i + 1][0] - c[i][0]) * 93000, dy = (c[i + 1][1] - c[i][1]) * 111320; const L = Math.hypot(dx, dy);
      const n = Math.max(1, Math.round(L / 70));
      for (let s = 0; s < n; s++) { const u = s / n; brasas.push({ lon: c[i][0] + u * (c[i + 1][0] - c[i][0]), lat: c[i][1] + u * (c[i + 1][1] - c[i][1]), ph: ph() }); }
    }
  }
  an.brasas = brasas;
  an.grid = grid; an.thetaFuera = grid?.viento?.valpo?.dir_tarde ?? 225;
}

function mostrar(map: MLMap) {
  const f = st.on && st.modo !== 'aire', a = st.on && st.modo !== 'fuego';
  for (const id of CAPAS_FUEGO) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', f ? 'visible' : 'none');
  for (const id of CAPAS_AIRE) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', a ? 'visible' : 'none');
  st.anim?.set(f, a);
  // Halo del borde estático: la "respiración" repintaba el mapa a 12 Hz y con terreno costaba ~80 ms por cuadro (5 fps).
  cancelAnimationFrame(st.raf); st.raf = 0;
  if (f && map.getLayer('fa-borde-glow')) { map.setPaintProperty('fa-borde-glow', 'line-opacity', 0.55); map.setPaintProperty('fa-borde-glow', 'line-color', '#f97316'); }
}

function rosaSvg(v: Grid['viento'][string]) {
  const R = 52, c = 62; let s = `<svg viewBox="0 0 124 124" width="124" height="124" class="chart">`;
  s += `<circle cx="${c}" cy="${c}" r="${R}" fill="none" stroke="#2a2833"/><circle cx="${c}" cy="${c}" r="${R / 2}" fill="none" stroke="#2a2833"/>`;
  const mx = Math.max(...v.frecuencia);
  v.frecuencia.forEach((f, k) => {
    const a0 = ((k * 22.5 - 9) * Math.PI) / 180, a1 = ((k * 22.5 + 9) * Math.PI) / 180, r = (R * f) / mx;
    s += `<path d="M${c},${c} L${c + r * Math.sin(a0)},${c - r * Math.cos(a0)} A${r},${r} 0 0 1 ${c + r * Math.sin(a1)},${c - r * Math.cos(a1)} Z" fill="${AIRE}" fill-opacity="${0.25 + 0.65 * (f / mx)}"/>`;
  });
  s += `<text x="${c}" y="9" fill="#6b6878" font-size="8" text-anchor="middle">N</text></svg>`;
  return s;
}

function renderPanel(ctx: Contexto) {
  const el = ctx.panel('Fuego y aire · suelo + aire');
  const r = st.resumen, g = st.grid;
  const ev = r?.valpo?.evento ?? {};
  const vs = g?.viento?.stgo;
  el.innerHTML = `
    <div class="seg" id="fa-modo" style="margin-bottom:8px"><button data-m="fuego">Fuego</button><button data-m="aire">Aire</button><button data-m="ambos">Ambos</button></div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">
      <button class="btn" data-go="vina">Viña 2024</button><button class="btn sec2" data-go="pre">Precordillera Stgo</button><button class="btn sec2" data-go="centro">Corredores Stgo</button></div>
    <div class="note"><i style="display:inline-block;width:10px;height:10px;background:${AMBAR};border-radius:2px"></i> interfaz ·
      <i style="display:inline-block;width:10px;height:10px;background:${ROJO};border-radius:2px"></i> mezcla (intermix) ·
      <span style="color:#fde68a">━</span> borde ciudad-bosque · <span style="color:#fb923c">●</span> focos VIIRS</div>
    <div class="kpis">
      ${AREAS.map((a) => r?.[a] ? `<div class="kpi warn"><div class="v">${fmt(r[a].viv_wui)} <small>viv.</small></div><div class="l">en interfaz de fuego · ${r[a].nombre} (${fmt(100 * r[a].viv_wui / Math.max(1, r[a].viv_total), 1)} %) ◐</div></div>` : '').join('')}
    </div>
    ${ev.huella_ha ? `<div class="note">Viña 2024: ${fmt(ev.detecciones)} detecciones VIIRS (2–6 feb) cubren ~${fmt(ev.huella_ha)} ha de píxeles; ahí vivían ${fmt(ev.per_en_huella)} personas en ${fmt(ev.viv_en_huella)} viviendas (Censo 2024). Con cobertura de 2021 (antes del fuego), el ${fmt(ev.pct_viv_huella_primera_linea, 1)} % de esas viviendas estaba en primera línea (≤ 500 m del bosque o en mezcla), contra ${fmt(ev.pct_viv_area_primera_linea, 1)} % del resto de la conurbación. ○ huella de píxeles de 375 m, no perímetro oficial.</div>` : ''}
    <div class="sec">Aire · Gran Santiago</div>
    ${vs ? `<div style="display:flex;flex-direction:column;gap:6px;align-items:stretch"><div style="display:flex;justify-content:center">${rosaSvg(vs)}</div><ul class="lst" style="width:100%">
      <li><span>Viento de la tarde (desde)</span><b>${rumbo(vs.dir_tarde)} ${vs.dir_tarde}°</b></li>
      <li><span>Capa de mezcla invierno, tarde</span><b>${vs.blh_invierno_tarde_m ?? '–'} m</b></li>
      <li><span>Capa de mezcla invierno, noche</span><b>${vs.blh_invierno_noche_m ?? '–'} m</b></li>
      <li><span>Capa de mezcla verano, tarde</span><b>${vs.blh_verano_tarde_m ?? '–'} m</b></li></ul></div>
      <div class="note">◐ ERA5 2024 en (${vs.lat}, ${vs.lon}). La capa de mezcla es un sustituto de la altura de inversión (no hay sondeo abierto procesado).</div>` : ''}
    <div class="note"><span style="color:${AIRE}">━</span> partículas: más rápidas donde la rugosidad z0 es baja (canales), lentas donde los edificios frenan (ilustrativo, no CFD). Celdas oscuras: z0 &gt; 1 m (bloqueo).</div>`;
  const seg = el.querySelector('#fa-modo')!;
  const pint = () => seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', (b as HTMLElement).dataset.m === st.modo));
  pint();
  seg.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; st.modo = b.dataset.m as any; pint(); mostrar(ctx.map); });
  el.querySelectorAll<HTMLElement>('[data-go]').forEach((b) => (b.onclick = () => {
    const go = b.dataset.go;
    if (go === 'vina') { st.modo = 'fuego'; ctx.map.flyTo({ center: [-71.5, -33.055], zoom: 12.6, pitch: 60, bearing: 35, duration: 3500, essential: true }); }
    if (go === 'pre') { st.modo = 'fuego'; ctx.map.flyTo({ center: [-70.52, -33.48], zoom: 12.2, pitch: 62, bearing: 70, duration: 3500, essential: true }); }
    if (go === 'centro') { st.modo = 'aire'; ctx.map.flyTo({ center: [-70.62, -33.43], zoom: 13.4, pitch: 58, bearing: 60, duration: 3500, essential: true }); }
    pint(); mostrar(ctx.map);
  }));
}

function wuiEn(p: [number, number]) {
  const a = enArea(p); if (!a) return null;
  for (const f of st.wui[a] ?? []) {
    const g: any = f.geometry; const c0 = g.type === 'Polygon' ? g.coordinates[0][0] : g.coordinates[0][0][0];
    if (Math.abs(c0[0] - p[0]) > 0.02 || Math.abs(c0[1] - p[1]) > 0.02) continue;
    if (dentro(p, g)) return f.properties as any;
  }
  return null;
}

const modulo: ModuloSim = {
  id: 'fuego-aire',
  nombre: 'Fuego y aire',
  pregunta: '¿Dónde la ciudad toca el bosque y cuántas casas quedan expuestas al fuego? ¿Un edificio nuevo tapa un corredor de viento del valle?',
  estratos: ['suelo', 'aire'],
  orden: 30,
  ciencia: {
    metodo: 'Interfaz urbano-forestal según Radeloff et al. (2005, 2018): manzanas y entidades del Censo 2024 con ≥ 6,17 viviendas/km²; '
      + '"mezcla" si la vegetación silvestre (ESA WorldCover 2021: árboles, matorral, pastizal, humedal) supera 50 %, "interfaz" si no, pero está a ≤ 2,4 km de '
      + 'una mancha ≥ 5 km² con > 75 % de vegetación. Grilla de 100 m; pendiente del Copernicus DEM. Focos VIIRS 375 m de NASA FIRMS. '
      + 'Rugosidad urbana en grilla de 250 m: λp y λf (Grimmond & Oke 1999) para el viento de la tarde de ERA5 2024, z0 y zd de Macdonald et al. (1998, '
      + 'arreglo escalonado, Cd 1,2). Canal de ventilación: tramo ≥ 1 km alineado con el viento con z0 ≤ 0,5 m (Gál & Unger 2009); bloqueo: z0 > 1 m. '
      + 'Para un proyecto se suma su área de planta y frontal a su celda y se recalcula z0.',
    refs: REFS,
  },

  init(ctx) {
    capas(ctx.map);
    st.anim = new Animacion(ctx.map);
  },

  activar(ctx, on) {
    st.on = on;
    if (on) {
      cargar(ctx).then(() => { renderPanel(ctx); mostrar(ctx.map); }).catch((e) => console.error('[fuego-aire]', e));
      renderPanel(ctx);
      leyendaFA();
    }
    mostrar(ctx.map);
  },

  async leer(ctx: Contexto, sel: Seleccion): Promise<Lectura[]> {
    await cargar(ctx);
    const out: Lectura[] = [];
    const p = sel.punto; const area = enArea(p);
    // ---------------- suelo: interfaz de fuego
    if (area && st.resumen) {
      const w = wuiEn(p);
      if (w) {
        out.push({ estrato: 'suelo', etiqueta: w.c === 2 ? 'Manzana en mezcla con el bosque' : 'Manzana en interfaz de fuego', valor: w.c === 2 ? 'mezcla' : 'interfaz',
          nivel: w.c === 2 ? 1 : 0.75, confianza: 'modelado', fuente: 'Radeloff 2005 · Censo 2024 · WorldCover 2021',
          detalle: `${fmt(w.viv)} viviendas y ${fmt(w.per)} personas; ${fmt(w.veg * 100)} % de vegetación silvestre${w.pend != null ? `, pendiente ${fmt(w.pend, 1)}°` : ''}, a ${fmt(w.dist)} m de una mancha de bosque o matorral ≥ 5 km².` });
      } else {
        out.push({ estrato: 'suelo', etiqueta: 'Interfaz de fuego', valor: 'fuera', nivel: 0.08, confianza: 'modelado', fuente: 'Radeloff 2005 · Censo 2024 · WorldCover 2021',
          detalle: 'Este punto no cae en una manzana habitada de la interfaz urbano-forestal.' });
      }
      const cut = (w?.cut as string) ?? sel.cut;
      const cm = cut ? st.resumen[area]?.comunas?.[cut] : undefined;
      if (cm && cm.viv > 0) {
        const vw = cm.viv_interface + cm.viv_intermix;
        out.push({ estrato: 'suelo', etiqueta: `Viviendas expuestas · ${cm.comuna}`, valor: fmt(vw), unidad: 'viv.', nivel: Math.min(1, vw / Math.max(1, cm.viv)),
          confianza: 'modelado', fuente: 'Censo 2024 · Radeloff 2005', detalle: `${fmt(100 * vw / cm.viv, 1)} % de las viviendas de la comuna dentro del área de estudio; ${fmt(cm.per_wui)} personas.` });
      }
      // focos VIIRS a ≤ 2 km (2023-2025 + últimos 7 días)
      const cos = Math.cos((p[1] * Math.PI) / 180);
      const n = (st.anim?.focos ?? []).filter((f) => Math.hypot((f.lon - p[0]) * cos, f.lat - p[1]) * 111.32 <= 2).length;
      out.push({ estrato: 'suelo', etiqueta: 'Focos de calor VIIRS a ≤ 2 km', valor: n, unidad: 'detecc.', nivel: Math.min(1, n / 60), confianza: 'medido',
        fuente: 'NASA FIRMS VIIRS 375 m (2023–2025 y 7 días)', detalle: 'Cada detección es un píxel de 375 m con anomalía térmica en una pasada del satélite, no un incendio.' });
    }
    // ---------------- aire: rugosidad, corredor y proyecto
    const g = st.grid;
    const k = g ? celda(g, p[0], p[1]) : -1;
    if (g && k >= 0) {
      const z0 = g.z0[k]; const c = g.clase[k];
      out.push({ estrato: 'aire', etiqueta: 'Rugosidad aerodinámica z0', valor: fmt(z0, 2), unidad: 'm', nivel: Math.min(1, z0 / 2), confianza: 'modelado',
        fuente: 'Macdonald 1998 · Grimmond & Oke 1999 · Overture', detalle: `Celda de 250 m: ${CLASES_AIRE[c]} para viento del ${rumbo(g.theta)}; λf ${fmt(g.af[k] / 62500, 2)}, λp ${fmt(g.ap[k] / 62500, 2)}.` });
      const pr = sel.proyecto;
      if (pr) {
        const ring = pr.poligono.geometry.coordinates[0];
        const r = conProyecto(g, k, ring, pr.altura);
        out.push({ estrato: 'aire', etiqueta: `Rugosidad con proyecto ${pr.variante}`, valor: `${fmt(r.antes.z0, 2)} → ${fmt(r.despues.z0, 2)}`, unidad: 'm',
          nivel: Math.min(1, r.despues.z0 / 2), confianza: 'modelado', fuente: 'Macdonald 1998 (cálculo en vivo)',
          detalle: `Agrega ${fmt(r.frontal)} m² de fachada frente al viento (ancho ${fmt(r.ancho)} m × ${fmt(pr.altura)} m); λf ${fmt(r.antes.lf, 2)} → ${fmt(r.despues.lf, 2)}, altura de desplazamiento ${fmt(r.antes.zd, 1)} → ${fmt(r.despues.zd, 1)} m.${r.despues.z0 < r.antes.z0 ? ' Con la cuadra ya tan llena, el viento pasa por encima de los techos (flujo rasante): z0 baja pero el aire a nivel de calle queda más encerrado.' : ''}` });
        out.push({ estrato: 'aire', etiqueta: '¿Bloquea un corredor de ventilación?', valor: r.bloquea ? 'sí' : c === 1 ? 'no' : 'no hay corredor', nivel: r.bloquea ? 1 : 0.1,
          confianza: 'modelado', fuente: 'Gál & Unger 2009 (z0 ≤ 0,5 m)',
          detalle: r.bloquea ? `La celda era canal (z0 ≤ ${Z0_CANAL} m) y con el proyecto queda en ${fmt(r.despues.z0, 2)} m: corta el tramo alineado con el viento.`
            : c === 1 ? `La celda sigue bajo ${Z0_CANAL} m de rugosidad.` : 'La celda no era parte de un canal de ventilación.' });
      }
    }
    // MP2,5: estación SINCA más cercana (≤ 8 km)
    if (st.sinca.length) {
      const cos = Math.cos((p[1] * Math.PI) / 180);
      let best: any = null, bd = Infinity;
      for (const f of st.sinca as any[]) {
        if (f.properties.mp25_promedio_anual == null) continue;
        const d = Math.hypot((f.geometry.coordinates[0] - p[0]) * cos, f.geometry.coordinates[1] - p[1]) * 111.32;
        if (d < bd) { bd = d; best = f; }
      }
      if (best && bd <= 8) {
        const mp = best.properties.mp25_promedio_anual;
        out.push({ estrato: 'aire', etiqueta: `MP2,5 anual · ${String(best.properties.nombre).replace(/\s*\(.*\)$/, '')}`, valor: fmt(mp, 1), unidad: 'µg/m³', nivel: Math.min(1, mp / 40),
          confianza: 'medido', fuente: 'SINCA (MMA)', detalle: `Estación a ${fmt(bd, 1)} km; norma anual chilena 20 µg/m³; ${best.properties.dias_sobre_norma_50 ?? '–'} días sobre 50 µg/m³ en el último año.` });
      }
    }
    if (g && k >= 0 && g.viento?.stgo?.blh_invierno_tarde_m) {
      const b = g.viento.stgo.blh_invierno_tarde_m;
      out.push({ estrato: 'aire', etiqueta: 'Techo de mezcla en invierno (tarde)', valor: fmt(b), unidad: 'm', nivel: Math.max(0.05, 1 - b / 1500), confianza: 'modelado',
        fuente: 'ERA5 2024 (Open-Meteo)', detalle: `Mediana may–ago 13–17 h; en verano sube a ${fmt(g.viento.stgo.blh_verano_tarde_m ?? 0)} m. Sustituto de la altura de inversión.` });
    }
    return out;
  },
};

export default modulo;
