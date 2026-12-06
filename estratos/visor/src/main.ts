import './render/prioridad_red';   // F13: antes que cualquier fetch
import maplibregl, { type GeoJSONSource, type MapMouseEvent } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import './style.css';
import { Protocol } from 'pmtiles';
import * as turf from './geo';
import { baseStyle, ofmTiles, VECTOR_ONLY } from './basemap';
import { loadAllManifests, DISCIPLINAS, CATS, type LayerDef } from './manifest';
import { addLayer, cargarSoloDatos, setOpacity, setVisible, legendHtml, fmt, esc, type LayerState } from './datalayers';
import { OSM_BUILDINGS, detectOverture, addBuildings, colorExpr, legendHtml as bldLegend, type BuildingSource, type ColorMode } from './buildings';
import { buildingStats, layerStats, H_BINS, type Zone, type LayerStat } from './stats';
import { hbars, columns, stack } from './charts';
import { initProjectLayers, computeProject, clearProject, lightFromSun, type Proyecto } from './project';
import { whatIf, type PropuestaProyecto } from './whatif';
import { GOOGLE_KEY, enablePhotoreal, disablePhotoreal, inicioFotorreal } from './photoreal';
import { initNight, setNight, updateObservatorios } from './night';
import { initSims, sondear, setFechaHora, limpiarColumna, getEscenario } from './sim-core';
import { initShell } from './shell/shell';
import { pintarMapaBase, ordenarAnclas, SELECCION } from './tema/mapa_base_claro';   // DS: mapa base claro de Grass (§6)

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

const protocol = new Protocol();
maplibregl.addProtocol('pmtiles', protocol.tile);

const params = new URLSearchParams(location.search);
// Parte en Santiago centro, salvo un enlace con vista (#z/lat/lon/rumbo/pitch): un enlace abierto o pegado restaura su vista;
// al RECARGAR (o volver con atrás/adelante) se parte de nuevo en Santiago. ?vista=hash fuerza respetar el hash siempre.
// ?intro=1 vuela desde el espacio.
// F13 (Jean 06-12): la vista de inicio es Santiago centro en 3D fotorrealista: desde z15 se dibuja la malla de Google.
const SANTIAGO = { center: [-70.6478, -33.4395] as [number, number], zoom: 15.6, pitch: 60, bearing: -35 };
const INTRO = params.get('intro') === '1';
const tipoNav = (() => { try { return (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type ?? 'navigate'; } catch { return 'navigate'; } })();
const hashVista = /^#\d+(\.\d+)?\/-?\d+(\.\d+)?\/-?\d+(\.\d+)?(\/-?\d+(\.\d+)?){0,2}$/.test(location.hash);
if (params.get('vista') !== 'hash' && location.hash && (!hashVista || tipoNav !== 'navigate')) history.replaceState(null, '', location.pathname + location.search);
const hasHash = location.hash.length > 3;
const map = new maplibregl.Map({
  container: 'map',
  style: baseStyle(await ofmTiles()),
  center: INTRO ? [-72, -30] : SANTIAGO.center,
  zoom: INTRO ? 0.9 : SANTIAGO.zoom,
  pitch: INTRO ? 0 : SANTIAGO.pitch,
  bearing: INTRO ? 0 : SANTIAGO.bearing,
  maxPitch: 85,
  hash: true,
  attributionControl: false,
  // MSAA solo en pantallas de baja densidad (issue #2): con DPR ≥ 1,5 el buffer ya es ≥ 2,25× y el MSAA casi no se nota pero
  // multiplica el costo de GPU. Las capas three.js comparten este contexto, así que esto decide el antialias de todo el mapa.
  // ?aa lo fuerza y ?sinaa lo apaga (para comparar). Se fija al crear el contexto: cambiar de monitor requiere recargar.
  canvasContextAttributes: { antialias: params.has('aa') || (!params.has('sinaa') && (window.devicePixelRatio || 1) < 1.5) },
} as any);
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
(window as any).__visor = { map };
(window as any).__intro = () => { (map as any)._userMoved = false; introFlight(); };

// ---------------------------------------------------------------- estado
let bsrc: BuildingSource = OSM_BUILDINGS;
let colorMode: ColorMode = 'real';
type Tool = 'explorar' | 'sondear' | 'poligono' | 'radio' | 'proyecto' | 'edificio';
let tool: Tool = 'explorar';
const states = new Map<string, LayerState>();
let zone: { feature: Zone; titulo: string; sub?: string; cut?: string } | null = null;
let proyecto: Proyecto | null = null;
let comunasIndex: { cut: string; nombre: string; region: string; bbox: [number, number, number, number] }[] = [];

// ---------------------------------------------------------------- carga
map.on('load', async () => {
  map.addSource('comunas', { type: 'geojson', data: '/fallback/comunas.geojson', promoteId: 'cut' } as any);
  ordenarAnclas(map); pintarMapaBase(map, 'satelite');   // DS: datos → vías → selección → rótulos; riel y límites en gris
  map.addLayer({ id: 'comunas-fill', type: 'fill', source: 'comunas', paint: { 'fill-color': SELECCION.tinta, 'fill-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.08, 0] } }, 'anchor-data');
  map.addLayer({ id: 'comunas-line', type: 'line', source: 'comunas', minzoom: 6,
    paint: { 'line-color': '#ffffff', 'line-opacity': ['interpolate', ['linear'], ['zoom'], 6, 0.25, 12, 0.45], 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.4, 14, 1.4] } }, 'anchor-overlay');
  map.addSource('zone', { type: 'geojson', data: EMPTY });
  // DS: la selección va en tinta con halo blanco (Grass §6, SELECCION), en su ancla bajo los rótulos; nunca el acento ni un color de estrato
  map.addLayer({ id: 'zone-fill', type: 'fill', source: 'zone', paint: { 'fill-color': SELECCION.tinta, 'fill-opacity': 0.08 } }, 'anchor-seleccion');
  map.addLayer({ id: 'zone-halo', type: 'line', source: 'zone', paint: { ...SELECCION.lineaHalo } as any }, 'anchor-seleccion');
  map.addLayer({ id: 'zone-line', type: 'line', source: 'zone', paint: { ...SELECCION.lineaTinta } as any }, 'anchor-seleccion');
  // SEL 06-12: con Fotorrealista la selección se dibuja anclada a la malla (render/seleccion3d.ts); sin él, estas capas 2D
  import('./render/seleccion3d').then((m) => m.instalarSeleccion3d(map)).catch((e) => console.warn('[sel3d]', e));
  map.addSource('draw', { type: 'geojson', data: EMPTY });
  map.addLayer({ id: 'draw-fill', type: 'fill', source: 'draw', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': SELECCION.tinta, 'fill-opacity': 0.12 } }, 'anchor-overlay');
  map.addLayer({ id: 'draw-line', type: 'line', source: 'draw', paint: { 'line-color': '#fff', 'line-width': 1.5, 'line-dasharray': [2, 1.5] } }, 'anchor-overlay');
  map.addLayer({ id: 'draw-pt', type: 'circle', source: 'draw', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 5, 'circle-color': SELECCION.tinta, 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } }, 'anchor-overlay');
  initProjectLayers(map);
  if (params.has('sinterreno')) { map.setTerrain(null); ($('#chk-terrain') as HTMLInputElement).checked = false; }
  if (params.has('sinhill')) map.setLayoutProperty('hillshade', 'visibility', 'none');
  initNight(map);
  addBuildings(map, bsrc, colorMode);
  import('./render/prismas').then((m) => m.agregarPrismas(map)).catch(() => {});   // R4: Santiago entero en 3D bajo z13 (prismas por celda de 500 m)
  refreshBldUi();
  (window as any).__visor.ready = true;
  initSims(map, (e) => { if (proyecto) { proyecto.fecha = e.fechaTxt; proyecto.hora = e.hora; schedule(); } })
    .catch((e) => console.error('[sim] registro', e));

  fetch('/fallback/comunas_index.json').then((r) => r.json()).then((d) => (comunasIndex = d));
  // Overture (data/base) cubre solo su bbox; fuera de él se usan los edificios OSM de OpenFreeMap.
  detectOverture().then((o) => { if (o) { overture = o; pickBuildings(); map.on('moveend', pickBuildings); } });
  await reloadManifests();
  setInterval(reloadManifests, 60_000); // otros agentes siguen publicando capas

  const vista = params.get('vista');
  if (INTRO && !hasHash) introFlight();
  void hasHash;
  if (vista === 'santiago') jumpSantiago();
  if (params.get('noche') === '1') toggleNight(true);
});

function introFlight() {
  // espacio → Chile → ciudad, interrumpible con cualquier interacción
  setTimeout(() => {
    if (map.getZoom() > 3) map.jumpTo({ center: [-72, -30], zoom: 0.9, pitch: 0, bearing: 0 });
    map.flyTo({ center: [-71.2, -36.5], zoom: 3.6, pitch: 0, bearing: 0, duration: 4200, curve: 1.2, essential: true });
    map.once('moveend', () => {
      if ((map as any)._userMoved) return;
      setTimeout(() => map.flyTo({ ...SANTIAGO, duration: 9000, curve: 1.6, essential: true }), 700);
    });
  }, 900);
}
function jumpSantiago() { map.jumpTo({ center: [-70.6065, -33.4175], zoom: 15.3, pitch: 64, bearing: -32 }); }
for (const ev of ['mousedown', 'wheel', 'touchstart'] as const) map.getCanvas().addEventListener(ev, () => ((map as any)._userMoved = true), { passive: true });

$('#btn-intro').addEventListener('click', () => (window as any).__intro());

// ---------------------------------------------------------------- onboarding (3 pasos, se puede cerrar)
const ONB = 'visor.onboarding.ok';
let onbVisto = false; try { onbVisto = localStorage.getItem(ONB) === '1'; } catch { /* sin storage */ }
if (onbVisto || params.has('sinvuelo')) $('#info-panel').classList.add('hidden');
$('#onb-ok').addEventListener('click', () => {
  try { localStorage.setItem(ONB, '1'); } catch { /* */ }
  $('#info-panel').classList.add('hidden');
});

// ---------------------------------------------------------------- cámara: es del usuario
const PAD = { top: 70, bottom: 90, left: 330, right: 390 };
/** Si la zona ya se ve completa no se mueve; si no, encuadre suave que nunca acerca y aleja como máximo 1,5 niveles. */
function encuadrarSiHaceFalta(b: [number, number, number, number]) {
  const vb = map.getBounds();
  if (vb.contains([b[0], b[1]]) && vb.contains([b[2], b[3]])) return;
  const cam = map.cameraForBounds(b, { padding: PAD, bearing: map.getBearing() });
  if (!cam || cam.zoom == null) return;
  const z = map.getZoom();
  if (cam.zoom < z - 1.5) return; // zona muy grande: no se dispara un zoom out automático
  map.easeTo({ center: cam.center, zoom: Math.min(z, cam.zoom), duration: 900 });
}
// Historial de vistas: toda vez que algo que no es el usuario mueve la cámara, se guarda la vista previa (máx. 3).
const vistas: { center: maplibregl.LngLat; zoom: number; pitch: number; bearing: number }[] = [];
let restaurando = false;
map.on('movestart', (e: any) => {
  if (e.originalEvent || restaurando || !(window as any).__visor?.ready) return;
  const v = { center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() };
  const u = vistas[vistas.length - 1];
  if (u && Math.abs(u.zoom - v.zoom) < 0.01 && u.center.distanceTo(v.center) < 1) return;
  vistas.push(v); if (vistas.length > 3) vistas.shift();
  $('#btn-volver').classList.remove('hidden');
});
document.body.insertAdjacentHTML('beforeend', '<button id="btn-volver" class="hidden" title="Vuelve a la vista anterior">Volver a mi vista</button>');
$('#btn-volver').addEventListener('click', () => {
  const v = vistas.pop(); if (!v) return;
  restaurando = true; map.easeTo({ ...v, duration: 900 }); map.once('moveend', () => (restaurando = false));
  $('#btn-volver').classList.toggle('hidden', !vistas.length);
});

// ---------------------------------------------------------------- edificios / terreno
let overture: BuildingSource | null = null;
let fotoOn = false;
/** Visibilidad de los edificios extruidos, tolerante a que la capa aún no exista (se re-agrega al cambiar de fuente). */
function setEdificios(vis: 'visible' | 'none') { if (map.getLayer('edificios')) map.setLayoutProperty('edificios', 'visibility', vis); }
/** Fotorrealista: la malla de Google solo se dibuja desde z15 (con histéresis, ver Z_MALLA_ON/OFF en render/fotorreal.ts).
 *  Mientras no se ve, la ciudad sigue en 3D con los edificios extruidos; cuando la malla entra, los extruidos (y los prismas,
 *  que siguen su visibilidad) se ocultan antes de su fundido. Fuera del modo se restaura su rango original. */
let rangoEdif: [number, number] | null = null;
/** Única fuente de verdad del rango de 'edificios' en modo foto. La capa fotorrealista (render/fotorreal.ts) llama
 *  `map.__edificiosFoto(mallaVisible)` desde su única variable de estado: con malla visible los extruidos se ocultan a TODO zoom
 *  (rango vacío, antes de que la malla empiece su fundido); sin malla vuelven a su rango. Nunca se ven los dos a la vez, ni
 *  queda un rango huérfano al cambiar de fuente (pickBuildings). */
let edifOcultosPorMalla = false;
(map as any).__edificiosFoto = (mallaVisible: boolean) => { if (mallaVisible === edifOcultosPorMalla) return; edifOcultosPorMalla = mallaVisible; if (fotoOn) edificiosModoFoto(true); };
function edificiosModoFoto(on: boolean) {
  (map as any).__fotoOn = on;
  const L: any = map.getLayer('edificios'); if (!L) return;
  if (!rangoEdif || !on) rangoEdif = rangoEdif ?? [L.minzoom ?? 0, L.maxzoom ?? 24];
  map.setLayerZoomRange('edificios', rangoEdif[0], on && (edifOcultosPorMalla || r3Cubre()) ? rangoEdif[0] : rangoEdif[1]);
  if (on) setEdificios(($('#chk-buildings') as HTMLInputElement).checked ? 'visible' : 'none');
}
// ---------------------------------------------------------------- base R3 en modo Fotorrealista (producción)
// La ciudad 3D propia de Gran Santiago (3D Tiles en /data/render/tiles3d/santiago, servida desde nuestro CloudFront) es la base
// inmediata mientras llega la malla de Google: reemplaza a los extruidos grises dentro de su cobertura, se ve hasta que la malla
// quedó entera (opacidad 1, con fundido encima, ver fotorreal.ts) y vuelve en cuanto la malla empieza a irse. Nada de Google se
// precarga ni se guarda: esto solo usa datos nuestros.
const R3_BBOX = [-70.88, -33.69, -70.35, -33.21];   // caja del tileset R3 (root.boundingVolume) en lon/lat
// F13 (Jean 06-12): R3 solo es respaldo CERCA (desde z15, donde también entra la malla) y mientras la malla no está entera.
// De lejos se ven satélite y extruidos, sin R3: antes cubría toda la ciudad de cajas grises y su precarga saturaba la red.
// Se crea recién cuando hace falta (y nunca durante el velo de inicio, que espera solo la malla de Google).
const R3_Z_ON = 15.0, R3_Z_OFF = 14.95;
let r3: import('./render/ciudad3d').CapaCiudad3D | null = null, r3Pidiendo = false, r3Falla = false, mallaEntera = false, r3Cerca = false;
function r3Quiere() {
  if (!fotoOn) return false;
  const z = map.getZoom();
  r3Cerca = r3Cerca ? z >= R3_Z_OFF : z >= R3_Z_ON;
  const c = map.getCenter();
  return r3Cerca && c.lng >= R3_BBOX[0] && c.lng <= R3_BBOX[2] && c.lat >= R3_BBOX[1] && c.lat <= R3_BBOX[3];
}
/** R3 se está dibujando (reemplaza a los extruidos). */
function r3Cubre() { return !!r3 && fotoOn && !!(map as any).__r3Visible; }
function r3Sync() {
  const on = r3Quiere() && !mallaEntera;
  if (on && !r3) void baseR3();
  r3?.ponerVisible(on); (map as any).__r3Visible = !!r3 && on;
  avisoR3(!!r3 && on);
}
/** F13: mientras R3 tapa el hueco, un aviso discreto dice que es un respaldo y que la ciudad real está cargando. */
function avisoR3(on: boolean) {
  let d = document.getElementById('r3-aviso');
  if (!d) {
    if (!on) return;
    d = document.createElement('div'); d.id = 'r3-aviso'; d.setAttribute('role', 'status');
    // UI3: aviso como toast abajo al centro (Grass), nunca entre las herramientas
    d.setAttribute('data-ui', 'toast'); d.className = 'ds-toast';
    d.textContent = 'Cargando ciudad real…'; document.body.appendChild(d);
  }
  d.style.opacity = on ? '1' : '0';
}
async function baseR3() {
  if (r3 || r3Pidiendo || r3Falla || new URLSearchParams(location.search).get('r3') === 'off') return;
  r3Pidiendo = true;
  try {
    await inicioFotorreal;
    const m = await import('./render/ciudad3d');
    if (await m.hayCiudad3D()) {
      const t0 = performance.now();
      r3 = await m.crearCapaCiudad3D(map, { antesDe: map.getLayer('fotorreal-3d') ? 'fotorreal-3d' : undefined, ocultarCapas: [], radioPrecarga: 0, maxDescargas: 3 });
      (window as any).__r3 = r3; (window as any).__r3Creada = { ms: Math.round(performance.now() - t0), t: Math.round(performance.now()) };
    } else r3Falla = true;
  } catch (e) { r3Falla = true; console.warn('[r3] base no disponible', e); }
  r3Pidiendo = false;
  r3Sync(); if (fotoOn) edificiosModoFoto(true);
}
(map as any).__mallaOpac = (o: number, objetivo: number) => {
  const entera = objetivo === 1 && o >= 1;
  if (entera !== mallaEntera) {
    mallaEntera = entera; (map as any).__mallaEntera = entera; const antes = (map as any).__r3Visible; r3Sync();
    if (fotoOn && antes !== (map as any).__r3Visible) edificiosModoFoto(true);
    if (entera) (window as any).__tMallaEntera = Math.round(performance.now());   // medición
  }
};
map.on('moveend', () => { if (!fotoOn) return; const antes = (map as any).__r3Visible; r3Sync(); if (antes !== (map as any).__r3Visible) edificiosModoFoto(true); });
function pickBuildings() {
  if (!overture?.bounds) return;
  // Bajo z13 los edificios no se ven: no se cambia de fuente (quitar y volver a poner la capa al alejarse y volver
  // dejaba 0 edificios consultables justo al llegar, p. ej. en la inmersión).
  if (map.getZoom() < 13) return;
  const c = map.getCenter(), b = overture.bounds;
  const want = c.lng >= b[0] && c.lng <= b[2] && c.lat >= b[1] && c.lat <= b[3] ? overture : OSM_BUILDINGS;
  if (want === bsrc) return;
  const vis = map.getLayer('edificios') ? map.getLayoutProperty('edificios', 'visibility') : 'visible';
  bsrc = want; rangoEdif = null; addBuildings(map, bsrc, colorMode); if (vis === 'none') setEdificios('none'); if (fotoOn) edificiosModoFoto(true);
  refreshBldUi();
}
function refreshBldUi() {
  $('#bld-source').textContent = bsrc.nombre;
  $('#bld-legend').innerHTML = bldLegend(bsrc, colorMode);
}
$('#chk-buildings').addEventListener('change', (e) => map.setLayoutProperty('edificios', 'visibility', (e.target as HTMLInputElement).checked ? 'visible' : 'none'));
$('#bld-color').addEventListener('change', (e) => {
  colorMode = (e.target as HTMLSelectElement).value as ColorMode;
  map.setPaintProperty('edificios', 'fill-extrusion-color', colorExpr(bsrc, colorMode));
  refreshBldUi();
});
$('#chk-terrain').addEventListener('change', (e) => {
  const on = (e.target as HTMLInputElement).checked;
  map.setTerrain(on ? { source: 'dem', exaggeration: Number(($('#exag') as HTMLInputElement).value) } : null);
});
$('#exag').addEventListener('input', (e) => { if (map.getTerrain()) map.setTerrain({ source: 'dem', exaggeration: Number((e.target as HTMLInputElement).value) }); });
$('#chk-comunas').addEventListener('change', (e) => map.setLayoutProperty('comunas-line', 'visibility', (e.target as HTMLInputElement).checked ? 'visible' : 'none'));

// ---------------------------------------------------------------- fondo
let night = false;
function toggleNight(on = !night) {
  night = on; setNight(map, on, [...states.values()]);
  document.querySelectorAll('#basemap-seg button[data-base=noche]').forEach((b) => b.classList.toggle('on', on));
}
const seg = $('#basemap-seg');
seg.insertAdjacentHTML('beforeend', '<button data-base="noche" title="Cielo, luces nocturnas (VIIRS) y observatorios">Noche ✦</button>');
if (!GOOGLE_KEY) ($('#btn-foto') as HTMLButtonElement).disabled = true;
// ---------------------------------------------------------------- atribución: refleja lo que realmente se dibuja
// Base: Esri (satélite, siempre debajo, también bajo la malla) y OSM/OpenFreeMap; el terreno solo si está activo; la malla 3D
// (créditos que da el propio tileset) solo mientras se ve. En móvil (#attrib oculto por CSS) va una versión corta en la barra.
let atrib3d = '';
function pintarAtrib() {
  const base = 'Imágenes © Esri · Mapa © OpenStreetMap, OpenFreeMap' + ((() => { try { return !!map.getTerrain(); } catch { return false; } })() ? ' · Terreno AWS Terrain Tiles' : '');
  const a = document.getElementById('attrib'); if (a) a.textContent = base + (atrib3d ? ` · 3D © ${atrib3d}` : '');
  let m = document.getElementById('attrib-m');
  const st = document.getElementById('status');
  if (!m && st) {
    m = document.createElement('span'); m.id = 'attrib-m';
    m.style.cssText = 'margin-left:auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:9.5px;opacity:.85';
    st.appendChild(m);
  }
  // términos de Google: con la malla visible, su logo junto al mapa y las atribuciones de las teselas en una línea
  let g = document.getElementById('atrib-google');
  if (!g) {
    g = document.createElement('div'); g.id = 'atrib-google'; g.setAttribute('aria-label', 'Google');
    g.style.cssText = 'position:fixed;z-index:6;pointer-events:none;display:none;filter:drop-shadow(0 1px 2px #000a)';
    document.body.appendChild(g);
  }
  const logos: string[] = atrib3d ? ((window as any).__fotorreal?.__logos ?? []) : [];
  const claveG = atrib3d ? logos.join('|') || 'texto' : '';
  if (g.dataset.k !== claveG) {
    g.dataset.k = claveG; g.textContent = '';
    for (const src of logos) { const i = document.createElement('img'); i.src = src; i.alt = 'Google'; i.style.cssText = 'height:16px;display:block'; g.appendChild(i); }
    if (atrib3d && !logos.length) { g.textContent = 'Google'; g.style.font = '500 15px/1 Roboto,Arial,sans-serif'; g.style.color = '#fff'; }
    g.style.display = atrib3d ? 'block' : 'none';
  }
  if (m) {
    m.style.display = a && a.offsetParent === null ? '' : 'none';
    m.textContent = '© Esri · © OSM' + (atrib3d ? ` · ${atrib3d}` : '');
    m.title = a?.textContent ?? '';
  }
}
map.on('terrain', pintarAtrib);
window.addEventListener('resize', pintarAtrib);
pintarAtrib();
seg.addEventListener('click', async (e) => {
  const b = (e.target as HTMLElement).closest('button'); if (!b || (b as HTMLButtonElement).disabled) return;
  const base = b.dataset.base!;
  if (base === 'noche') return toggleNight();
  seg.querySelectorAll('button:not([data-base=noche])').forEach((x) => x.classList.toggle('on', x === b));
  const vec = base === 'vector';
  disablePhotoreal(map);
  map.setLayoutProperty('sat', 'visibility', vec || base === 'foto' ? 'none' : 'visible');
  VECTOR_ONLY.forEach((id) => map.setLayoutProperty(id, 'visibility', vec ? 'visible' : 'none'));
  map.setPaintProperty('hillshade', 'hillshade-exaggeration', vec ? 0.6 : 0.25);
  // DS (Grass §10 paso 2): después del hillshade, para no pisarlo. Vector = mapa base claro; el resto, rótulos blancos sobre imagen
  pintarMapaBase(map, vec ? 'claro' : 'satelite');
  if (!vec) map.setSky(baseStyle().sky as any);
  if (map.getLayer('comunas-line')) map.setPaintProperty('comunas-line', 'line-color', vec ? '#5f6368' : '#ffffff');
  if (base === 'foto') {
    fotoOn = true; document.body.classList.add('modo-foto'); map.setTerrain(null); edificiosModoFoto(true);
    r3Sync();
    try { await enablePhotoreal(map, (c) => { atrib3d = c; pintarAtrib(); }); } catch (err) { hint(String(err), 4000); }
  } else {
    if (($('#chk-terrain') as HTMLInputElement).checked) map.setTerrain({ source: 'dem', exaggeration: Number(($('#exag') as HTMLInputElement).value) });
    if (fotoOn) edificiosModoFoto(false);
    fotoOn = false; document.body.classList.remove('modo-foto'); r3Sync(); edifOcultosPorMalla = false; atrib3d = ''; pintarAtrib();
    if (($('#chk-buildings') as HTMLInputElement).checked) setEdificios('visible');
  }
});

// ---------------------------------------------------------------- capas desde manifest.json
async function reloadManifests() {
  const { layers, status } = await loadAllManifests();
  let changed = false;
  for (const def of layers) {
    if (states.has(def.key)) continue;
    changed = true;
    states.set(def.key, { def, added: false, visible: false, opacity: 0.8, sourceId: `d-${def.key.replace(/[^\w]/g, '_')}`, layerIds: [], geom: def.geom });
  }
  const txt = CATS.map((c) => `${c}: ${status[c]}`).join(' · ');
  if ($('#manifest-status').textContent !== txt) $('#manifest-status').textContent = txt;
  if (changed || !$('#groups').children.length) renderLayerPanel();
  updateObservatorios(map, [...states.values()]);
}
$('#reload-manifests').addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); reloadManifests(); });

function renderLayerPanel() {
  // Se reconstruye solo si cambian las capas; conserva grupos abiertos y el scroll del panel.
  const panel = $('#layers-panel'); const y = panel.scrollTop;
  const abiertos = new Set([...document.querySelectorAll<HTMLDetailsElement>('#groups details[open]')].map((d) => d.dataset.g));
  const html = DISCIPLINAS.map((d) => {
    const ls = [...states.values()].filter((s) => s.def.disciplina === d.id);
    if (!ls.length) return '';
    const activas = ls.filter((s) => s.visible).length;
    const items = ls.map((s) => `
      <div class="layer" data-key="${esc(s.def.key)}" title="${esc([s.def.descripcion, s.def.fuente].filter(Boolean).join(' · ') || s.def.url.split('/').pop())}">
        <label class="row"><input type="checkbox" ${s.visible ? 'checked' : ''}/> <span class="nm">${esc(s.def.nombre.replace(/\s*\(multi-capa:[^)]*\)/, '').replace(/_/g, ' '))}</span></label>
        <div class="ctl ${s.visible ? '' : 'hidden'}"><input type="range" min="0" max="1" step="0.05" value="${s.opacity}" aria-label="opacidad"/></div>
        <div class="legend">${s.added && s.visible ? legendHtml(s) : ''}</div>
      </div>`).join('');
    return `<details class="grp" data-g="${d.id}" ${abiertos.has(d.id) ? 'open' : ''}><summary><span>${d.icon} ${d.nombre}</span><span class="n">${activas ? activas + '/' : ''}${ls.length}</span></summary>${items}</details>`;
  }).join('');
  $('#groups').innerHTML = html || '<div class="empty">Sin capas publicadas todavía.</div>';
  panel.scrollTop = y;
}

$('#groups').addEventListener('change', async (e) => {
  const t = e.target as HTMLInputElement; const el = t.closest('.layer') as HTMLElement; if (!el || t.type !== 'checkbox') return;
  const st = states.get(el.dataset.key!)!;
  st.visible = t.checked;
  el.querySelector('.ctl')!.classList.toggle('hidden', !t.checked);
  try {
    if (t.checked && !st.added) { el.querySelector('.legend')!.innerHTML = '<span class="note">cargando…</span>'; await addLayer(map, st); }
    else setVisible(map, st, t.checked);
    el.querySelector('.legend')!.innerHTML = t.checked ? legendHtml(st) : '';
  } catch (err) { st.error = String(err); el.querySelector('.legend')!.innerHTML = `<span class="note">error: ${esc(err)}</span>`; }
});
$('#groups').addEventListener('input', (e) => {
  const t = e.target as HTMLInputElement; if (t.type !== 'range') return;
  const st = states.get((t.closest('.layer') as HTMLElement).dataset.key!)!; setOpacity(map, st, Number(t.value));
});

// ---------------------------------------------------------------- buscador
const sInput = $('#search') as HTMLInputElement, sRes = $('#search-results');
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
let lastNominatim = 0;
sInput.addEventListener('input', () => {
  const q = norm(sInput.value.trim()); if (q.length < 2) return sRes.classList.add('hidden');
  const hits = comunasIndex.filter((c) => norm(c.nombre).includes(q)).sort((a, b) => Number(!norm(a.nombre).startsWith(q)) - Number(!norm(b.nombre).startsWith(q))).slice(0, 6);
  sRes.innerHTML = hits.map((c) => `<div data-cut="${c.cut}">${esc(c.nombre)}<small>Comuna · ${esc(c.region)}</small></div>`).join('')
    + `<div data-q="${esc(sInput.value)}">Buscar dirección «${esc(sInput.value)}»<small>OpenStreetMap Nominatim · Enter</small></div>`;
  sRes.classList.remove('hidden');
});
sInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const first = sRes.querySelector('div') as HTMLElement; first?.click(); } if (e.key === 'Escape') sRes.classList.add('hidden'); });
sRes.addEventListener('click', async (e) => {
  const d = (e.target as HTMLElement).closest('div[data-cut],div[data-q]') as HTMLElement; if (!d) return;
  sRes.classList.add('hidden');
  if (d.dataset.cut) return selectComuna(d.dataset.cut);
  const now = Date.now(); if (now - lastNominatim < 1100) return hint('Espera un segundo entre búsquedas (límite de Nominatim)', 2000);
  lastNominatim = now;
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=cl&accept-language=es&q=${encodeURIComponent(d.dataset.q!)}`);
    const res = await r.json();
    // ISS2 (#6, regla 1): la respuesta va junto al buscador (fila bajo el campo); la barra de estado la repite
    if (!res.length) { sRes.innerHTML = `<div class="s-vacio" role="status" aria-disabled="true">Sin resultados para «${esc(d.dataset.q!)}»<small>Prueba con calle y número, o el nombre de la comuna</small></div>`; sRes.classList.remove('hidden'); return hint('Sin resultados', 2000); }
    sRes.innerHTML = res.map((x: any) => `<div data-ll="${x.lon},${x.lat}">${esc(x.display_name.split(',').slice(0, 2).join(','))}<small>${esc(x.display_name.split(',').slice(2, 5).join(','))}</small></div>`).join('');
    sRes.classList.remove('hidden');
  } catch { hint('Nominatim no respondió', 2500); }
});
sRes.addEventListener('click', (e) => {
  const d = (e.target as HTMLElement).closest('div[data-ll]') as HTMLElement; if (!d) return;
  const [lon, lat] = d.dataset.ll!.split(',').map(Number); sRes.classList.add('hidden');
  map.flyTo({ center: [lon, lat], zoom: 16.5, pitch: 60, duration: 3500 });
});

async function selectComuna(cut: string) {
  const c = comunasIndex.find((x) => x.cut === cut); if (!c) return;
  const data: any = await (await fetch('/fallback/comunas.geojson')).json();
  const f = data.features.find((x: any) => x.properties.cut === cut);
  // pedido explícito (buscador): se encuadra la comuna conservando inclinación y rumbo
  map.fitBounds(c.bbox, { padding: PAD, pitch: map.getPitch(), bearing: map.getBearing(), duration: 1800, maxZoom: 15 });
  map.once('moveend', () => setZone(f, c.nombre, `Comuna · CUT ${cut} · ${c.region}`, cut));
}

// ---------------------------------------------------------------- herramientas
const toolSeg = $('#tool-seg');
toolSeg.querySelector('[data-tool=navegar]')!.textContent = 'Mover';
(toolSeg.querySelector('[data-tool=navegar]') as HTMLElement).dataset.tool = 'explorar';
toolSeg.querySelector('[data-tool=seleccionar]')!.textContent = 'Punto';
(toolSeg.querySelector('[data-tool=seleccionar]') as HTMLElement).title = 'Clic en cualquier punto: columna de estratos de la roca a las estrellas';
(toolSeg.querySelector('[data-tool=seleccionar]') as HTMLElement).dataset.tool = 'sondear';
toolSeg.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) setTool(b.dataset.tool as Tool); });

let drawPts: [number, number][] = []; let radioCenter: [number, number] | null = null; let drawingFootprint = false;
function setTool(t: Tool) {
  tool = t; drawPts = []; radioCenter = null; drawingFootprint = false;
  (map.getSource('draw') as GeoJSONSource)?.setData(EMPTY);
  toolSeg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.tool === t));
  map.doubleClickZoom[t === 'poligono' ? 'disable' : 'enable']();
  map.getCanvas().style.cursor = t === 'explorar' ? '' : 'crosshair';
  const msg: Record<Tool, string> = {
    explorar: '', sondear: 'Clic en cualquier punto para ver cómo está ese lugar', poligono: 'Clic para agregar vértices · doble clic o clic en el primero para cerrar · Esc cancela',
    radio: 'Clic en el centro, mueve para el radio y clic para fijar', edificio: 'Clic sobre un edificio o predio existente', proyecto: 'Clic en el mapa para ubicar el edificio (luego ajusta altura, planta, fecha y hora)',
  };
  hint(msg[t]);
  if (t === 'proyecto' && proyecto) { document.getElementById('p-results')?.remove(); renderProject(); }
}
let hintTimer: any;
function hint(s: string, ms = 0) {
  const h = $('#hint'); h.textContent = s; h.classList.toggle('on', !!s);
  clearTimeout(hintTimer); if (ms) hintTimer = setTimeout(() => h.classList.remove('on'), ms);
}
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') setTool('explorar'); });

function drawPreview(cursor?: [number, number]) {
  const feats: any[] = drawPts.map((p) => turf.point(p));
  const ring = cursor ? [...drawPts, cursor] : drawPts;
  if (ring.length >= 2) feats.push(turf.lineString(ring));
  if (ring.length >= 3) feats.push(turf.polygon([[...ring, ring[0]]]));
  (map.getSource('draw') as GeoJSONSource).setData(turf.featureCollection(feats) as any);
}
function finishPolygon() {
  if (drawPts.length < 3) return;
  const poly = turf.polygon([[...drawPts, drawPts[0]]]);
  const wasFootprint = drawingFootprint;
  setTool(wasFootprint ? 'proyecto' : 'explorar');
  if (wasFootprint && proyecto) { proyecto.footprint = poly as any; renderProject(); return; }
  setZone(poly as any, 'Polígono dibujado', `${fmt(turf.area(poly) / 1e6, 2)} km²`);
}

map.on('mousemove', (e) => {
  $('#coords').textContent = `${e.lngLat.lat.toFixed(5)}, ${e.lngLat.lng.toFixed(5)} · z${map.getZoom().toFixed(1)}`;
  const p: [number, number] = [e.lngLat.lng, e.lngLat.lat];
  if (tool === 'poligono' && drawPts.length) drawPreview(p);
  if (tool === 'radio' && radioCenter) {
    const r = turf.distance(radioCenter, p, { units: 'kilometers' });
    (map.getSource('draw') as GeoJSONSource).setData(turf.featureCollection([turf.circle(radioCenter, r, { steps: 64 }), turf.point(radioCenter)]) as any);
    hint(`Radio ${r < 1 ? Math.round(r * 1000) + ' m' : r.toFixed(2) + ' km'} · clic para fijar`);
  }
});
let hoverCut: string | null = null;
map.on('mousemove', 'comunas-fill', (e) => {
  if (tool !== 'explorar') return;
  const id = e.features?.[0]?.id as string; if (id === hoverCut) return;
  if (hoverCut) map.setFeatureState({ source: 'comunas', id: hoverCut }, { hover: false });
  hoverCut = id; if (id) map.setFeatureState({ source: 'comunas', id }, { hover: true });
});

map.on('click', (e: MapMouseEvent) => {
  const p: [number, number] = [e.lngLat.lng, e.lngLat.lat];
  if (tool === 'poligono') {
    if (drawPts.length >= 3) {
      const a = map.project(drawPts[0]); if (Math.hypot(a.x - e.point.x, a.y - e.point.y) < 10) return finishPolygon();
    }
    drawPts.push(p); drawPreview(); return;
  }
  if (tool === 'radio') {
    if (!radioCenter) { radioCenter = p; return; }
    const r = turf.distance(radioCenter, p, { units: 'kilometers' });
    const c = turf.circle(radioCenter, r, { steps: 96 }); setTool('explorar');
    return setZone(c as any, `Radio de ${r < 1 ? Math.round(r * 1000) + ' m' : r.toFixed(2) + ' km'}`, `${p[1].toFixed(4)}, ${p[0].toFixed(4)}`);
  }
  if (tool === 'sondear') { sondearPunto(p); return; }
  if (tool === 'edificio') { ultimoClic = e.point; elegirEdificio(p); return; }
  if (tool === 'proyecto') {
    if (drawingFootprint) { drawPts.push(p); drawPreview(); return; }
    return placeProject(p);
  }
  if (document.body.classList.contains('modo-neteo')) return; // en NETEO navegar no selecciona: se usan las herramientas de la barra
  // explorar: manzana (si hay capa visible) > comuna
  const manz = [...states.values()].filter((s) => s.visible && /manzana/i.test(s.def.id) && s.geom === 'polygon').flatMap((s) => s.layerIds.filter((l) => l.endsWith('-f')));
  if (manz.length) {
    const f = map.queryRenderedFeatures(e.point, { layers: manz })[0];
    if (f) {
      const g = { type: 'Feature', properties: f.properties, geometry: f.geometry } as any;
      return setZone(g, 'Manzana', Object.entries(f.properties ?? {}).slice(0, 3).map(([k, v]) => `${k}: ${v}`).join(' · '));
    }
  }
  const c = map.queryRenderedFeatures(e.point, { layers: ['comunas-fill'] })[0];
  if (c) {
    const cut = c.properties!.cut as string;
    fetch('/fallback/comunas.geojson').then((r) => r.json()).then((d: any) => {
      const f = d.features.find((x: any) => x.properties.cut === cut);
      setZone(f, c.properties!.nombre, `Comuna · CUT ${cut} · ${c.properties!.region}`, cut, { encuadrar: true });
    });
  }
});
map.on('dblclick', (e) => { if (tool === 'poligono' || drawingFootprint) { e.preventDefault(); finishPolygon(); } });

async function sondearPunto(p: [number, number]) {
  // la cámara es del usuario: solo se acerca (nunca aleja) a z15 si está cerca; desde lejos se lee lo que haya
  if (map.getZoom() >= 12 && map.getZoom() < 15) {
    map.easeTo({ center: p, zoom: 15, duration: 900 });
    await new Promise<void>((r) => map.once('idle', () => r()));
  } else if (map.getZoom() < 12) hint('Acércate para más detalle: algunos estratos usan los edificios cercanos', 3500);
  const cut = await cutAt(p);
  const com = comunasIndex.find((c) => c.cut === cut);
  openInfo(com ? `Punto en ${com.nombre}` : 'Punto', `<div class="note ds-coord">${p[1].toFixed(5)}, ${p[0].toFixed(5)}</div>`);
  (map.getSource('zone') as GeoJSONSource).setData(EMPTY);
  sondear({ tipo: 'punto', punto: p, cut });
  avisarSeleccion({ tipo: 'punto', punto: p, cut, titulo: com ? `Punto en ${com.nombre}` : 'Punto' });
}

// ---------------------------------------------------------------- zona e indicadores
const pesos = new Map<string, Promise<number>>();
function pesoArchivo(url: string): Promise<number> {
  let p = pesos.get(url);
  if (!p) { p = fetch(url, { method: 'HEAD' }).then((r) => Number(r.headers.get('content-length') ?? 1e9)).catch(() => 1e9); pesos.set(url, p); }
  return p;
}
async function setZone(f: Zone, titulo: string, sub?: string, cut?: string, opts: { encuadrar?: boolean } = {}) {
  zone = { feature: f, titulo, sub, cut };
  if (!(f as any).properties?._edificio) { edificioSel = null; document.getElementById('edif-acciones')?.classList.add('hidden'); }
  (map.getSource('zone') as GeoJSONSource | undefined)?.setData(f as any);   // la fuente puede no existir aún al recargar el estilo (QA3)
  const neteoSel = document.body.classList.contains('modo-neteo');
  if (neteoSel) avisarSeleccion({ tipo: 'zona', punto: turf.centroid(f as any).geometry.coordinates as [number, number], zona: f as any, cut, titulo, sub, edificio: !!(f as any).properties?._edificio });
  if (opts.encuadrar) encuadrarSiHaceFalta(turf.bbox(f as any));
  openInfo(titulo, `<div class="note">${esc(sub ?? '')}</div><div class="note">Calculando indicadores…</div>`);
  comunasGeo ??= await (await fetch('/fallback/comunas.geojson')).json();
  const coms = comunasGeo.features.filter((c: any) => turf.booleanIntersects(c, f)).map((c: any) => ({ cut: c.properties.cut, feature: c }));
  // en NETEO la torre aparece en la selección (un solo pilar); el explorador pone un pilar por pedazo corte ∩ comuna
  // (pilaresPorPedazo de sector2050: mide solo el pedazo, no la comuna entera; si falla, un pilar por comuna como antes)
  let pedazos: { cut: string; feature?: any; punto?: [number, number] }[] = coms;
  if (!cut && !neteoSel && coms.length > 1) {
    try {
      const { pilaresPorPedazo } = await import('./sim/sector2050/corte');
      const ps = await pilaresPorPedazo((f as any).geometry);
      if (ps.length) pedazos = ps.map((p) => ({ cut: p.cut, punto: p.punto as [number, number] }));
    } catch (e) { console.warn('[zona] pilaresPorPedazo', e); }
    if (zone?.feature !== f) return;
  }
  sondear({ tipo: 'zona', punto: turf.centroid(f as any).geometry.coordinates as [number, number], zona: f as any, cut: cut ?? (coms.length === 1 ? coms[0].cut : undefined) }, cut || neteoSel ? undefined : pedazos);
  // Producción (06-12): el diagnóstico ya NO espera a cargar ~200 capas de datos (en producción eran ~11 MB y >90 s en
  // «Leyendo las cifras…»). Las estadísticas de capas de la zona se calculan después, en segundo plano y con menos capas.
  // En NETEO el panel no usa estas estadísticas: no se descargan (no compiten con la escena del motor).
  if (!neteoSel) void (async () => {
  // Carga perezosa: capas vectoriales no activas se agregan invisibles para poder agregarlas a la zona.
  // Solo capas livianas (< 3 MB; PMTiles siempre): cargar 290 MB de GeoJSON a la vez hacía caer la pestaña.
  const cand = [...states.values()].filter((s) => !s.added && !s.soloDatos && s.geom !== 'raster');
  const livianas = await Promise.all(cand.map(async (s) => (s.def.formato !== 'geojson' || (await pesoArchivo(s.def.url)) < 3e6 ? s : null)));
  const pend = livianas.filter(Boolean).slice(0, 8) as LayerState[];
  // R4 (T6): las GeoJSON se cargan solo como datos (sin fuente ni capa invisible); las PMTiles necesitan la capa para cargar teselas
  await Promise.allSettled(pend.map((s) => (s.def.formato === 'geojson' ? cargarSoloDatos(s) : addLayer(map, s, { analysisOnly: true }))));
  await new Promise<void>((res) => { if (map.loaded()) setTimeout(res, 50); else map.once('idle', () => res()); setTimeout(res, 6000); });
    if (zone?.feature !== f) return;
    renderZone();
  })();
}

function openInfo(title: string, html: string) {
  $('#info-title').textContent = title; $('#info-body').innerHTML = html; $('#info-panel').classList.remove('hidden');
}
$('#info-close').addEventListener('click', () => {
  $('#info-panel').classList.add('hidden'); limpiarColumna(); zone = null; edificioSel = null; document.getElementById('edif-acciones')?.classList.add('hidden'); (map.getSource('zone') as GeoJSONSource).setData(EMPTY);
  if (tool === 'proyecto') { proyecto = null; clearProject(map); }
});

function layerRows(ls: LayerStat[]) {
  return ls.map((s) => {
    const u = s.st.def.unidades ? ` ${esc(s.st.def.unidades)}` : '';
    if (s.n < 0) return `<li><span>${esc(s.st.def.nombre)}</span><b>ráster</b></li>`;
    let v = `${fmt(s.n, 0)} elem.`;
    if (s.valor != null) v = `${s.modo === 'suma' ? 'Σ' : 'x̄'} ${fmt(s.valor)}${u}`;
    let extra = '';
    if (s.top?.length) extra = hbars(s.top.map(([l, n]) => ({ label: l, value: n })));
    return `<li><span>${esc(s.st.def.nombre)}</span><b>${v}</b></li>${extra ? `<li style="display:block;border:0">${extra}</li>` : ''}`;
  }).join('');
}

function renderZone() {
  if (!zone) return;
  const f = zone.feature;
  const area = turf.area(f as any) / 1e6;
  const b = buildingStats(map, f, bsrc);
  const ls = layerStats(map, f, [...states.values()].filter((s) => s.added || s.soloDatos));
  const pop = ls.find((s) => s.modo === 'suma' && /pob|personas|habit/i.test(s.st.def.campo ?? ''));
  const kpis = [
    `<div class="kpi"><div class="v">${fmt(area, 2)}<small> km²</small></div><div class="l">Superficie</div></div>`,
    pop ? `<div class="kpi"><div class="v">${fmt(pop.valor!, 0)}</div><div class="l">Población (${esc(pop.st.def.nombre)})</div></div>`
      : `<div class="kpi"><div class="v">—</div><div class="l">Población: falta capa social</div></div>`,
    `<div class="kpi"><div class="v">${b.n ? fmt(b.n, 0) : '—'}</div><div class="l">Edificios ${b.cargados ? 'cargados' : '(acerca a z13+)'}</div></div>`,
    `<div class="kpi"><div class="v">${b.n ? fmt(b.hMean) : '—'}<small> m</small></div><div class="l">Altura media · máx ${fmt(b.hMax, 0)} m</div></div>`,
  ];
  if (b.n) kpis.push(`<div class="kpi"><div class="v">${fmt(b.floorM2 / Math.max(1, area * 1e6), 2)}</div><div class="l">Constructibilidad aprox. (m² const./m² suelo)</div></div>`,
    `<div class="kpi"><div class="v">${fmt((b.footprintM2 / Math.max(1, area * 1e6)) * 100, 0)}<small> %</small></div><div class="l">Ocupación de suelo</div></div>`);
  let html = `<div class="note">${esc(zone.sub ?? '')}</div><div class="kpis">${kpis.join('')}</div>`;
  if (b.n) html += `<div class="sec">Edificios por altura</div>${columns(b.hist, H_BINS.map((h, i) => (i === H_BINS.length - 1 ? `${h}+` : `${h}`)), ['#2e1065', '#4c1d95', '#7c3aed', '#a78bfa', '#f0abfc', '#fef3c7'])}`;
  let capasHtml = '';
  for (const d of DISCIPLINAS) {
    const g = ls.filter((s) => s.st.def.disciplina === d.id && s.n !== 0);
    if (!g.length) continue;
    capasHtml += `<div class="sub-h mono">${d.icon} ${d.nombre}</div><ul class="lst">${layerRows(g)}</ul>`;
  }
  if (capasHtml) html += `<details class="metodo"><summary>Capas de datos en la zona</summary>${capasHtml}</details>`;
  html += `<div class="ctlrow" style="margin-top:12px"><button class="btn" id="z-proj">Simular un proyecto aquí</button><button class="btn sec2" id="z-geo">Descargar GeoJSON</button></div>`;
  openInfo(zone.titulo, html);
  $('#z-proj').onclick = () => { setTool('proyecto'); placeProject(turf.centroid(f as any).geometry.coordinates as [number, number]); };
  $('#z-geo').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(f)], { type: 'application/geo+json' })); a.download = 'zona.geojson'; a.click(); };
}

// ---------------------------------------------------------------- modo proyecto
const projDims = { ancho: 30, largo: 45, rot: 0 };
function rectAt(c: [number, number]) {
  const { ancho, largo, rot } = projDims;
  const pts = [[-ancho / 2, -largo / 2], [ancho / 2, -largo / 2], [ancho / 2, largo / 2], [-ancho / 2, largo / 2]].map(([x, y]) => {
    const a = (rot * Math.PI) / 180; const xr = x * Math.cos(a) - y * Math.sin(a), yr = x * Math.sin(a) + y * Math.cos(a);
    const dist = Math.hypot(xr, yr) / 1000, brg = (Math.atan2(xr, yr) * 180) / Math.PI;
    return turf.destination(c, dist, brg, { units: 'kilometers' }).geometry.coordinates;
  });
  return turf.polygon([[...pts, pts[0]]]);
}
function placeProject(c: [number, number]) {
  document.getElementById('p-results')?.remove();
  const today = new Date(); const fecha = `${today.getFullYear()}-12-21`;
  const g = getEscenario(); void fecha;
  proyecto = { footprint: rectAt(c) as any, altura: proyecto?.altura ?? 60, fecha: g.fechaTxt, hora: g.hora };
  (map as any).__projCenter = c;
  map.once('idle', renderProject);
  renderProject();
}

let whatIfHtml = '';
let lastCtx: any = {};
function renderProject() {
  if (!proyecto) return;
  const imp = computeProject(map, proyecto, bsrc);
  lightFromSun(map, imp.sol);
  const c = turf.centroid(proyecto.footprint).geometry.coordinates as [number, number];
  const pisos = Math.round(proyecto.altura / 3);
  const hh = Math.floor(proyecto.hora), mm = Math.round((proyecto.hora % 1) * 60);
  const area = turf.area(proyecto.footprint);
  const r500 = turf.circle(c, 0.5, { steps: 64 }) as any, r1k = turf.circle(c, 1, { steps: 64 }) as any;
  const b500 = buildingStats(map, r500, bsrc);
  const ls500 = layerStats(map, r500, [...states.values()].filter((s) => s.added || s.soloDatos));
  const ls1k = layerStats(map, r1k, [...states.values()].filter((s) => s.added || s.soloDatos));
  // normativa en el punto (si hay capa de urbano con campo de altura)
  let norma = '';
  for (const s of states.values()) {
    if ((!s.added && !s.soloDatos) || s.def.disciplina !== 'normativa') continue;
    const feats = s.geojson ? s.geojson.features : map.querySourceFeatures(s.sourceId, { sourceLayer: s.sourceLayer });
    const hit = feats.find((f: any) => /Polygon/.test(f.geometry?.type) && turf.booleanPointInPolygon(c, f));
    if (hit) {
      const p = hit.properties ?? {};
      const hk = Object.keys(p).find((k) => /altura/i.test(k));
      const hmax = hk ? Number(p[hk]) : NaN;
      norma += `<li><span>${esc(s.def.nombre)}</span><b>${esc(p[s.def.campo ?? ''] ?? Object.values(p)[0] ?? '')}</b></li>`;
      if (Number.isFinite(hmax) && hmax > 0) norma += `<li><span>Altura permitida</span><b style="color:${proyecto.altura > hmax ? 'var(--bad)' : 'var(--ok)'}">${fmt(hmax, 0)} m · ${proyecto.altura > hmax ? 'EXCEDE' : 'cumple'}</b></li>`;
    }
  }
  const body = `
    <div class="note">Volumen hipotético en ${c[1].toFixed(5)}, ${c[0].toFixed(5)} · planta ${fmt(area, 0)} m² · ${fmt(area * pisos, 0)} m² construidos aprox.</div>
    <div class="ctlrow"><label>Altura</label><input type="range" id="p-h" min="6" max="240" step="3" value="${proyecto.altura}"/><output>${proyecto.altura} m · ${pisos} p</output></div>
    <div class="ctlrow"><label>Ancho</label><input type="range" id="p-w" min="8" max="120" step="1" value="${projDims.ancho}"/><output>${projDims.ancho} m</output></div>
    <div class="ctlrow"><label>Largo</label><input type="range" id="p-l" min="8" max="160" step="1" value="${projDims.largo}"/><output>${projDims.largo} m</output></div>
    <div class="ctlrow"><label>Rotación</label><input type="range" id="p-r" min="0" max="180" step="1" value="${projDims.rot}"/><output>${projDims.rot}°</output></div>
    <div class="ctlrow"><label>Fecha</label><input type="date" id="p-d" value="${proyecto.fecha}"/>
      <button class="btn sec2" data-f="06-21">Inv.</button><button class="btn sec2" data-f="12-21">Ver.</button></div>
    <div class="ctlrow"><label>Hora</label><input type="range" id="p-t" min="6" max="21" step="0.25" value="${proyecto.hora}"/><output>${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}</output></div>
    <div class="ctlrow"><button class="btn sec2" id="p-draw">Dibujar planta a mano</button><button class="btn sec2" id="p-play">▶ Día completo</button></div>
    <div id="p-results">`;
  const results = `<div class="sec">Sol y sombra</div>
    <div class="kpis">
      <div class="kpi"><div class="v">${imp.sol.alt > 0 ? fmt(imp.sol.alt, 0) + '°' : 'noche'}</div><div class="l">Altura del sol · azimut ${fmt(imp.sol.az, 0)}°</div></div>
      <div class="kpi"><div class="v">${imp.sombra ? fmt(Math.min(proyecto.altura / Math.tan((imp.sol.alt * Math.PI) / 180), 2500), 0) : '—'}<small> m</small></div><div class="l">Largo de la sombra ahora</div></div>
      <div class="kpi ${imp.afectados.n > 20 ? 'bad' : imp.afectados.n > 5 ? 'warn' : 'ok'}"><div class="v">${imp.afectados.n}</div><div class="l">Edificios vecinos que sombrea (8–20 h)</div></div>
      <div class="kpi ${imp.afectados.maxHoras > 3 ? 'bad' : imp.afectados.maxHoras > 1 ? 'warn' : ''}"><div class="v">${imp.afectados.maxHoras}<small> h</small></div><div class="l">Máx. horas de sombra a un vecino</div></div>
    </div>
    <div class="note">Vecinos sombreados por hora del día seleccionado:</div>
    ${columns(imp.afectados.horas, imp.afectados.horas.map((_, i) => String(8 + i)), '#fbbf24')}
    <div class="sec">Impacto en el barrio</div>
    <div class="kpis">
      <div class="kpi"><div class="v">${b500.n ? fmt(b500.n, 0) : '—'}</div><div class="l">Edificios en 500 m · altura media ${fmt(b500.hMean, 0)} m</div></div>
      <div class="kpi"><div class="v">${b500.hMean ? fmt(proyecto.altura / b500.hMean, 1) + '×' : '—'}</div><div class="l">Contraste de altura vs entorno</div></div>
    </div>
    ${norma ? `<ul class="lst">${norma}</ul>` : ''}
    ${ls500.some((s) => s.n > 0) ? `<details class="metodo"><summary>Capas de datos en 500 m / 1 km</summary><ul class="lst">${ls500.map((s, i) => s.n > 0 ? `<li><span>${esc(s.st.def.nombre)}</span><b>${fmt(s.n, 0)} / ${fmt(ls1k[i].n, 0)}</b></li>` : '').join('')}</ul></details>` : ''}`;
  const tail = `</div>
    <div class="sec">❝ Opinión vecinal · What If Chile</div>
    <div class="note">${esc(whatIf.nombre)}${whatIf.disponible ? '' : ' — levanta What If Chile y usa VITE_WHATIF=1 para consultar a los ~1,5M agentes del Censo 2024.'}</div>
    <div class="ctlrow"><label>Uso</label><select id="p-uso"><option>residencial</option><option>oficinas</option><option>mixto</option><option>equipamiento</option></select>
      <select id="p-rad"><option value="500">vecinos a 500 m</option><option value="1000">vecinos a 1 km</option></select></div>
    <button class="btn" id="p-wi">Simular opinión vecinal</button>
    <div id="p-wi-out">${whatIfHtml}</div>`;
  lastCtx = { c, b500, imp, pisos };
  sondearProyecto(c, pisos);
  const outs = [`${proyecto.altura} m · ${pisos} p`, `${projDims.ancho} m`, `${projDims.largo} m`, `${projDims.rot}°`, `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`];
  if (document.getElementById('p-results')) {
    $('#p-results').innerHTML = results;
    ['#p-h', '#p-w', '#p-l', '#p-r', '#p-t'].forEach((id, i) => { const o = $(id).nextElementSibling; if (o) o.textContent = outs[i]; });
    ($('#p-d') as HTMLInputElement).value = proyecto.fecha; ($('#p-t') as HTMLInputElement).value = String(proyecto.hora);
    return;
  }
  openInfo('PROYECTO · IMPACTO', body + results + tail);
  const num = (id: string) => Number(($(id) as HTMLInputElement).value);
  const ctr = (map as any).__projCenter ?? c;
  const re = () => { proyecto!.footprint = rectAt(ctr) as any; schedule(); };
  $('#p-h').oninput = () => { proyecto!.altura = num('#p-h'); schedule(); };
  $('#p-w').oninput = () => { projDims.ancho = num('#p-w'); re(); };
  $('#p-l').oninput = () => { projDims.largo = num('#p-l'); re(); };
  $('#p-r').oninput = () => { projDims.rot = num('#p-r'); re(); };
  $('#p-t').oninput = () => { proyecto!.hora = num('#p-t'); setFechaHora(proyecto!.fecha, proyecto!.hora); schedule(); };
  $('#p-d').onchange = () => { proyecto!.fecha = ($('#p-d') as HTMLInputElement).value; setFechaHora(proyecto!.fecha, proyecto!.hora); schedule(); };
  document.querySelectorAll<HTMLButtonElement>('#info-body [data-f]').forEach((b) => (b.onclick = () => { proyecto!.fecha = `${proyecto!.fecha.slice(0, 4)}-${b.dataset.f}`; setFechaHora(proyecto!.fecha, proyecto!.hora); schedule(); }));
  $('#p-draw').onclick = () => { drawPts = []; drawingFootprint = true; map.doubleClickZoom.disable(); hint('Dibuja la planta: clic por vértice, doble clic para cerrar'); };
  $('#p-play').onclick = () => playDay();
  $('#p-wi').onclick = async () => {
    if (whatIf.disponible && !confirm('Esto lanza una corrida en What If Chile (modelo de lenguaje, tiene costo). ¿Seguir?')) return;
    const { c, b500, imp, pisos } = lastCtx;
    const p: PropuestaProyecto = {
      id: `proj-${Date.now()}`, tipo: 'edificio', descripcion: `Edificio ${pisos} pisos (${proyecto!.altura} m), ${($('#p-uso') as HTMLSelectElement).value}`,
      centro: c, geometria: proyecto!.footprint.geometry, altura_m: proyecto!.altura, pisos, uso: ($('#p-uso') as HTMLSelectElement).value as any,
      radio_m: Number(($('#p-rad') as HTMLSelectElement).value), cut: await cutAt(c) ?? zone?.cut,
      contexto: { edificios_500m: b500.n, altura_media_500m: Math.round(b500.hMean), vecinos_sombreados: imp.afectados.n, max_horas_sombra: imp.afectados.maxHoras },
    };
    $('#p-wi-out').innerHTML = '<div class="note">Consultando agentes…</div>';
    try {
      const r = await whatIf.simular(p);
      whatIfHtml = `<div class="note">${r.fuente === 'simulado' ? '⚠ Resultado de ejemplo, no es una predicción.' : 'Respuestas simuladas por un modelo (validado a nivel nacional, no comunal). INE Censo 2024 · Casen 2024 · CEP N° 96'} · ${fmt(r.n_agentes, 0)} agentes</div>
        ${stack([{ v: r.apoyo, c: '#4ade80' }, { v: r.indiferente, c: '#52525b' }, { v: r.rechazo, c: '#f87171' }])}
        <div class="ramp-l"><span>apoyo ${fmt(r.apoyo * 100, 0)}%</span><span>rechazo ${fmt(r.rechazo * 100, 0)}%</span></div>
        ${hbars(r.segmentos.map((s) => ({ label: s.nombre, value: Math.round(s.apoyo * 100), color: s.apoyo >= s.rechazo ? '#4ade80' : '#f87171' })), '%')}
        <ul class="lst">${r.argumentos.a_favor.map((a) => `<li><span>+ ${esc(a)}</span></li>`).join('')}${r.argumentos.en_contra.map((a) => `<li><span>− ${esc(a)}</span></li>`).join('')}</ul>`;
      $('#p-wi-out').innerHTML = whatIfHtml;
    } catch (err) { $('#p-wi-out').innerHTML = `<div class="note">Error: ${esc(err)}</div>`; }
  };
}
let sondT: any; let sondKey = '';
function sondearProyecto(c: [number, number], pisos: number) {
  // la columna del proyecto se relee solo si cambia la geometría/altura (no con la hora) y con retardo
  const key = JSON.stringify([proyecto!.footprint.geometry.coordinates[0][0], proyecto!.altura, projDims, getEscenario().variante]);
  if (key === sondKey) return; sondKey = key;
  clearTimeout(sondT);
  sondT = setTimeout(async () => {
    if (!proyecto) return;
    sondear({ tipo: 'proyecto', punto: c, cut: await cutAt(c), proyecto: { poligono: proyecto.footprint as any, altura: proyecto.altura, pisos,
      uso: (document.getElementById('p-uso') as HTMLSelectElement | null)?.value ?? 'residencial', variante: getEscenario().variante ?? 'A' } });
  }, 700);
}
let raf = 0;
function schedule() { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => renderProject()); }
let playing: any = null;
function playDay() {
  if (playing) { clearInterval(playing); playing = null; return; }
  proyecto!.hora = 7;
  playing = setInterval(() => {
    if (!proyecto || proyecto.hora >= 20) { clearInterval(playing); playing = null; return; }
    proyecto.hora += 0.25; schedule();
  }, 120);
}

let comunasGeo: any = null;
async function cutAt(c: [number, number]): Promise<string | undefined> {
  comunasGeo ??= await (await fetch('/fallback/comunas.geojson')).json();
  return comunasGeo.features.find((f: any) => turf.booleanPointInPolygon(c, f))?.properties.cut;
}

// ---------------------------------------------------------------- fps
let frames = 0, last = performance.now();
(function loop() { frames++; const n = performance.now(); if (n - last > 1000) { $('#fps').textContent = `${Math.round((frames * 1000) / (n - last))} fps`; frames = 0; last = n; } requestAnimationFrame(loop); })();

Object.assign((window as any).__visor, { map, states, setZone, selectComuna, setTool, placeProject, toggleNight, jumpSantiago });
/** Enciende o apaga una capa de data/* por su clave (cat/id); la usa el diagnóstico de NETEO. Mantiene el panel de capas al día. */
async function toggleCapa(key: string, on: boolean) {
  const st = states.get(key); if (!st) throw new Error(`capa ${key} no existe`);
  st.visible = on;
  if (on && !st.added) await addLayer(map, st); else setVisible(map, st, on);
  const el = document.querySelector<HTMLElement>(`#groups .layer[data-key="${CSS.escape(key)}"]`);
  if (el) { (el.querySelector('input[type=checkbox]') as HTMLInputElement).checked = on; el.querySelector('.ctl')!.classList.toggle('hidden', !on); el.querySelector('.legend')!.innerHTML = on ? legendHtml(st) : ''; }
}
(window as any).__visor.toggleCapa = toggleCapa;
/** Herramienta Edificio: consulta las FUENTES, no lo dibujado (con Fotorrealista los edificios extruidos están ocultos).
 *  1) objetos 'edificio' de la escena base sector 2050 en un cuadrado de ~80 m (punto en polígono, o el más cercano ≤ 30 m);
 *  2) respaldo: teselas de edificios cargadas (querySourceFeatures), con el mismo criterio. */
let ultimoClic: { x: number; y: number } | null = null;
/** Distancia (km) de un punto al borde de un Polygon/MultiPolygon (equirectangular local; basta para metros). */
function distBordeKm(p: [number, number], g: any): number {
  const kx = 111.32 * Math.cos(p[1] * Math.PI / 180), ky = 110.54;
  const anillos: number[][][] = g.type === 'Polygon' ? g.coordinates : g.type === 'MultiPolygon' ? g.coordinates.flat() : [];
  let m = Infinity;
  for (const r of anillos) for (let i = 0; i + 1 < r.length; i++) {
    const ax = (r[i][0] - p[0]) * kx, ay = (r[i][1] - p[1]) * ky, bx = (r[i + 1][0] - p[0]) * kx, by = (r[i + 1][1] - p[1]) * ky;
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0;
    m = Math.min(m, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return m;
}
let edificioSel: import('./edificio_sel').EdificioSel | null = null;
async function elegirEdificio(p: [number, number], px: { x: number; y: number } | null = ultimoClic) {
  const { resolverEdificio } = await import('./edificio_sel');
  const ed = await resolverEdificio(map, p, px);
  if (!ed) { hint('Ahí no hay un edificio: acércate (z15+) y haz clic sobre uno', 3000); return null; }
  edificioSel = ed;
  const g = { type: 'Feature', properties: { ...ed.props, _edificio: true, _edificio_id: ed.id }, geometry: ed.geom } as any;
  setTool('explorar');
  setZone(g, 'Edificio', `${fmt(ed.area_m2, 0)} m² de planta${ed.altura_m != null ? ` · ${fmt(ed.altura_m, 0)} m de alto` : ''}`);
  if (!ed.contiene) hint(`Edificio más cercano al clic (a ${ed.distancia_m} m), resaltado: confirma que es el que quieres evaluar`, 4500);
  mostrarAccionesEdificio();
  // BIM 06-12: precarga en reposo del visor BIM (chunk, catálogo y three) para que «Abrir en BIM 3D» abra en caliente
  (window as any).requestIdleCallback?.(() => { import('./sim/zeb/flujo').then((z) => z.catalogo(dataUrl)).catch(() => {}); import('./inmersion/motor').then((m) => m.cargarThree()).catch(() => {}); });
  return ed;
}
// Acciones sobre el edificio seleccionado: «Probar oportunidades» y «Abrir en BIM 3D» (ficha, clic derecho, teclado y móvil).
const dataUrl = (r: string) => '/data/' + r.replace(/^\/+/, '');
function mostrarAccionesEdificio() {
  let bar = document.getElementById('edif-acciones');
  if (!bar) {
    bar = document.createElement('div'); bar.id = 'edif-acciones'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Acciones sobre el edificio');
    bar.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;padding:6px 10px';
    bar.innerHTML = '<button type="button" class="btn" data-acc="op">Probar oportunidades</button><button type="button" class="btn" data-acc="bim">Abrir en BIM 3D</button>';
    $('#info-body').before(bar);
    bar.querySelectorAll<HTMLButtonElement>('[data-acc]').forEach((b) => (b.onclick = () => (b.dataset.acc === 'op' ? probarOportunidades() : abrirBim(null))));
  }
  bar.classList.toggle('hidden', !edificioSel);
}
async function probarOportunidades() {
  if (!edificioSel) return; const ed = edificioSel;
  const z = await import('./sim/zeb/flujo');
  z.abrirOportunidades(dataUrl, ed, map, (v) => abrirBim(v), () => document.querySelector<HTMLButtonElement>('#edif-acciones [data-acc=op]')?.focus());
}
async function abrirBim(v: import('./sim/zeb/oportunidades').Variante | null) {
  if (!edificioSel) return; const ed = edificioSel;
  const z = await import('./sim/zeb/flujo');
  z.abrirEnBim(dataUrl, ed, v, map, (t) => { if (t) hint(t, 2500); }, () => { edificioSel = ed; mostrarAccionesEdificio(); document.querySelector<HTMLElement>('#zeb-op [data-ver], #edif-acciones [data-acc=bim]')?.focus(); })
    .catch((e) => hint(`No se pudo abrir el visor: ${e?.message ?? e}`, 4000));
}
// Clic derecho (y pulsación larga en táctil, vía 'contextmenu') sobre un edificio: lo selecciona y ofrece las dos acciones.
let menuEd: HTMLDivElement | null = null;
const cerrarMenuEd = () => { menuEd?.remove(); menuEd = null; };
map.on('contextmenu', async (e: MapMouseEvent) => {
  e.preventDefault(); cerrarMenuEd();
  const ed = await elegirEdificio([e.lngLat.lng, e.lngLat.lat], e.point);
  if (!ed) {   // terreno sin edificio: «Ubicar proyecto nuevo aquí», primer paso para evaluar una obra nueva (también en modo NETEO)
    const pt: [number, number] = [e.lngLat.lng, e.lngLat.lat];
    menuEd = document.createElement('div'); menuEd.setAttribute('role', 'menu');
    menuEd.style.cssText = `position:absolute;left:${e.point.x}px;top:${e.point.y}px;z-index:30;background:#161b22;border:1px solid #30363d;border-radius:8px;padding:4px;display:flex;flex-direction:column;box-shadow:0 6px 18px #0008`;
    menuEd.innerHTML = '<button type="button" class="btn" role="menuitem">Ubicar proyecto nuevo aquí</button>';
    map.getContainer().appendChild(menuEd);
    const b = menuEd.querySelector<HTMLButtonElement>('button')!; b.focus();
    b.onclick = () => { cerrarMenuEd(); import('./sim/zeb/ubicar').then((m) => m.abrirUbicar(map, dataUrl, pt)).catch((er) => hint(`No se pudo abrir: ${er?.message ?? er}`, 4000)); };
    menuEd.addEventListener('keydown', (k) => { if (k.key === 'Escape') cerrarMenuEd(); });
    return;
  }
  // BIM 06-12: en NETEO el shell ya abre «¿Qué hacer aquí?» con «Abrir en BIM 3D» adentro: un solo menú, sin solapes
  if (document.body.classList.contains('modo-neteo')) return;
  menuEd = document.createElement('div'); menuEd.setAttribute('role', 'menu');
  menuEd.style.cssText = `position:absolute;left:${e.point.x}px;top:${e.point.y}px;z-index:30;background:#161b22;border:1px solid #30363d;border-radius:8px;padding:4px;display:flex;flex-direction:column;box-shadow:0 6px 18px #0008`;
  menuEd.innerHTML = '<button type="button" class="btn" role="menuitem" data-acc="op">Probar oportunidades</button><button type="button" class="btn" role="menuitem" data-acc="bim">Abrir en BIM 3D</button>';
  map.getContainer().appendChild(menuEd);
  menuEd.querySelectorAll<HTMLButtonElement>('[data-acc]').forEach((b) => (b.onclick = () => { cerrarMenuEd(); b.dataset.acc === 'op' ? probarOportunidades() : abrirBim(null); }));
  menuEd.querySelector<HTMLButtonElement>('button')!.focus();
  menuEd.addEventListener('keydown', (k) => { if (k.key === 'Escape') cerrarMenuEd(); });
});
map.on('movestart', (e: any) => { if (e?.originalEvent) cerrarMenuEd(); }); map.on('click', cerrarMenuEd);
Object.assign((window as any).__visor, { elegirEdificio, edificioSel: () => edificioSel, probarOportunidades, abrirBim });
/** Avisa al shell NETEO de cada selección (punto, polígono, radio, edificio, comuna). */
function avisarSeleccion(sel: any) { try { (window as any).__visor?.alSeleccionar?.(sel); } catch (e) { console.error('[shell] selección', e); } }
initShell();
import("./demo/demo").then((d) => d.initDemo()).catch((e) => console.warn("[demo]", e));   // DEMO: tecla D, «▶ Demo» y ?demo=1

// ---------------------------------------------------------------- precarga de NUESTROS datos (producción, 06-12)
// Mientras el velo «Cargando Santiago 3D…» espera la malla, el navegador baja los ~29 archivos propios que pide la primera
// selección (medido en neteo.japs.ing: sin esto, «Leyendo las cifras…» tardaba 33–90 s). Quedan en la caché HTTP del
// navegador (Cache-Control 1 día). Solo datos propios desde CloudFront; nada de Google (sus términos lo prohíben).
void (async () => {
  try {
    const lista = (await (await fetch('/precarga-datos.txt')).text()).split('\n').map((s) => s.trim()).filter((s) => s.startsWith('/data/'));
    let i = 0;
    const trabajador = async () => { while (i < lista.length) { const u = lista[i++]; try { await (await fetch(u, { priority: 'low' } as RequestInit)).arrayBuffer(); } catch { /* sigue */ } } };
    await Promise.all([trabajador(), trabajador(), trabajador()]);
  } catch { /* sin lista: no pasa nada */ }
})();
