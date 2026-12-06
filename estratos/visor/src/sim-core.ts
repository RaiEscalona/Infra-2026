// Núcleo de simulaciones: registro de módulos (src/sim/*/index.ts), controles globales, y la COLUMNA (pilar 3D + sondaje SVG).
import type { Map as MLMap, GeoJSONSource } from 'maplibre-gl';
import * as turf from './geo';
import { ESTRATOS, type ModuloSim, type Contexto, type Escenario, type Seleccion, type Lectura, type Estrato } from './sim/contrato';
import { whatIf } from './whatif';
import { sunAt, lightFromSun } from './project';
import { esc } from './datalayers';
import { fuenteHumana } from './fuentes';
import { leyenda, num, leyendaPorDefecto } from './leyenda';
import maplibregl from 'maplibre-gl';

// F9: todo popup que se abre en el mapa queda registrado; al cambiar de módulo se cierran todos (no quedan tooltips huérfanos).
const popsAbiertos = new Set<maplibregl.Popup>();
{ const P = maplibregl.Popup.prototype as any;
  if (!P.__simReg) { const add = P.addTo; P.addTo = function (this: maplibregl.Popup, m: any) { popsAbiertos.add(this); return add.call(this, m); }; P.__simReg = true; } }
function cerrarPopups() { for (const p of popsAbiertos) { try { p.remove(); } catch { /* ya cerrado */ } } popsAbiertos.clear(); }

interface Reg { mod: ModuloSim; ctx: Contexto; el: HTMLElement; ok: boolean; error?: string }
const regs: Reg[] = [];
let protagonista: string | null = null;
const listeners: ((e: Escenario) => void)[] = [];
const esc0 = new Date();
const escenario: Escenario & { fechaTxt: string; hora: number } = {
  fecha: new Date(), anio: 2026, variante: 'A', fechaTxt: `${esc0.getFullYear()}-12-21`, hora: 17,
};
const EST_IDX = new Map(ESTRATOS.map((e, i) => [e.id, i]));
const EST = new Map(ESTRATOS.map((e) => [e.id, e]));
const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
let map: MLMap;
let onEscenarioNucleo: (e: typeof escenario) => void = () => {};

function fechaDe(txt: string, hora: number) {
  // hora local de Chile continental (aprox.: UTC-3 oct–mar, UTC-4 abr–sep)
  const [y, m, d] = txt.split('-').map(Number); const off = m >= 4 && m <= 8 ? 4 : 3;
  return new Date(Date.UTC(y, m - 1, d, Math.floor(hora) + off, Math.round((hora % 1) * 60)));
}
export const getEscenario = () => escenario;

function notificar() {
  escenario.fecha = fechaDe(escenario.fechaTxt, escenario.hora);
  const c = map.getCenter();
  lightFromSun(map, sunAt(c.lng, c.lat, escenario.fechaTxt, escenario.hora));
  onEscenarioNucleo(escenario);
  for (const l of listeners) { try { l(escenario); } catch (e) { console.error('[sim] alCambiarEscenario', e); } }
}

/** Cambia fecha/hora desde el núcleo (ej. panel de proyecto) sin duplicar notificaciones. */
export function setFechaHora(fechaTxt: string, hora: number) {
  escenario.fechaTxt = fechaTxt; escenario.hora = hora;
  const d = document.getElementById('g-fecha') as HTMLInputElement | null; if (d) d.value = fechaTxt;
  const h = document.getElementById('g-hora') as HTMLInputElement | null; if (h) h.value = String(hora);
  const o = document.getElementById('g-hora-o'); if (o) o.textContent = hhmm(hora);
  escenario.fecha = fechaDe(fechaTxt, hora);
  for (const l of listeners) { try { l(escenario); } catch (e) { console.error(e); } }
}
const hhmm = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;

// ---------------------------------------------------------------- UI
function buildUi() {
  const sims = document.createElement('section');
  sims.id = 'sims';
  sims.innerHTML = `<div class="acc-h mono"><span>Simulaciones</span><span class="n" id="sims-n">0</span><button class="ghost" id="sims-plegar" type="button" title="Plegar o desplegar la lista" aria-label="Plegar o desplegar la lista">‹</button></div><div id="sims-list"><div class="empty">Cargando módulos…</div></div>`;
  document.getElementById('sims-slot')!.appendChild(sims);
  // F12 (V5 §7): la lista se pliega a nombres cortos para no tapar el mapa
  document.getElementById('sims-plegar')!.onclick = () => plegarLista(!document.body.classList.contains('sims-plegado'));
  // móvil (QA5 B1): #layers-panel se oculta bajo 900 px; un botón abre la lista como cajón
  const bm = document.createElement('button'); bm.id = 'sims-movil'; bm.className = 'mono'; bm.textContent = 'Simulaciones ▾';
  bm.onclick = () => document.body.classList.toggle('sims-abierto');
  document.body.appendChild(bm);
  const stm = document.createElement('style'); stm.textContent = `
#sims-movil{display:none}
@media (max-width: 900px){
  #sims-movil{display:block;position:absolute;left:12px;top:64px;z-index:21;background:rgba(9,9,13,.92);color:#e7e5ee;border:1px solid rgba(167,139,250,.5);border-radius:99px;padding:6px 14px;font-size:12px}
  body.sims-abierto #layers-panel{display:block!important;position:absolute;left:12px;right:12px;top:104px;width:auto;max-height:55vh;overflow:auto;z-index:20}
  body.sims-abierto #capas-acc{display:none}
  #globalbar{bottom:6px!important;gap:8px!important;padding:4px 8px!important;font-size:10px}
  #globalbar input[type=range]{width:70px}
  #info-panel{bottom:96px!important;max-height:42vh!important}
  body.sim-activo #hint,body.sims-abierto #hint{display:none!important}
  #btn-volver{top:100px!important;left:auto!important;right:12px;transform:none!important}
}
#globalbar label.no-aplica,#globalbar .seg.no-aplica{display:none}
/* producción: con Fotorrealista la barra flotante no mueve nada (la malla no usa el sol del escenario): se oculta. Los módulos
   que sí usan hora, fecha, año o A/B la reciben dentro de su panel (#globalbar.en-panel), solo mientras están activos. */
body.modo-foto #globalbar:not(.en-panel){display:none!important}
#globalbar.en-panel{position:static!important;transform:none!important;display:flex!important;flex-wrap:wrap;gap:8px 12px;margin:0 0 10px;padding:8px 10px!important;border-radius:8px;font-size:11px;background:rgba(255,255,255,.04)!important;border:1px solid rgba(255,255,255,.08)!important;width:auto!important}
#globalbar.en-panel input[type=range]{width:96px}`;
  document.head.appendChild(stm);

  const bar = document.createElement('div');
  bar.id = 'globalbar'; bar.className = 'mono';
  bar.innerHTML = `
    <label>fecha <input type="date" id="g-fecha" value="${escenario.fechaTxt}"></label>
    <label>hora <input type="range" id="g-hora" min="5" max="22" step="0.25" value="${escenario.hora}"><output id="g-hora-o">${hhmm(escenario.hora)}</output></label>
    <label>año <input type="range" id="g-anio" min="2014" max="2040" step="1" value="${escenario.anio}"><output id="g-anio-o">${escenario.anio}</output></label>
    <span class="seg" id="g-ab"><button data-v="A" class="on">A</button><button data-v="B">B</button></span>`;
  document.body.appendChild(bar);
  const $i = (id: string) => document.getElementById(id) as HTMLInputElement;
  $i('g-fecha').onchange = () => { escenario.fechaTxt = $i('g-fecha').value; notificar(); };
  $i('g-hora').oninput = () => { escenario.hora = Number($i('g-hora').value); document.getElementById('g-hora-o')!.textContent = hhmm(escenario.hora); notificar(); };
  $i('g-anio').oninput = () => { escenario.anio = Number($i('g-anio').value); document.getElementById('g-anio-o')!.textContent = String(escenario.anio); notificar(); };
  document.getElementById('g-ab')!.onclick = (e) => {
    const b = (e.target as HTMLElement).closest('button'); if (!b) return;
    escenario.variante = b.dataset.v as 'A' | 'B';
    document.querySelectorAll('#g-ab button').forEach((x) => x.classList.toggle('on', x === b)); notificar();
  };

  // contenedor persistente: sondaje + paneles de módulos (fuera de #info-body, que el núcleo re-renderiza)
  const ip = document.getElementById('info-panel')!;
  const host = document.createElement('div'); host.id = 'sim-host';
  host.innerHTML = `<div id="entrar-slot"></div><div id="sondaje" class="hidden"></div><div id="sim-panels"></div>`;
  ip.appendChild(host);
}

/** F12 (V5 §7): preguntas de la lista en una línea corta (la pregunta completa sigue en el panel del módulo). */
const PREG_CORTA: Record<string, string> = {
  neteo: 'Netear una cuadra con esta plata', 'cielo-comun': 'Cielo y sol que quedan en la calle', subsuelo: 'Cómo vibra y drena este suelo',
  boveda: 'Luz que les quita el cielo a los observatorios', 'fuego-aire': 'Dónde la ciudad toca el fuego', barrio: 'Cuánto aprieta este proyecto al barrio',
  sector2050: 'Qué obras conviene hacer primero', materia: 'Cuánto material pesa lo construido', normativa: 'Qué se puede construir aquí',
  asamblea: 'Qué opinarían los vecinos',
};
function plegarLista(on: boolean) {
  document.body.classList.toggle('sims-plegado', on);
  const b = document.getElementById('sims-plegar'); if (b) b.textContent = on ? '›' : '‹';
}
function renderList() {
  const list = document.getElementById('sims-list')!;
  document.getElementById('sims-n')!.textContent = String(regs.filter((r) => r.ok).length);
  if (!regs.length) { list.innerHTML = '<div class="empty">Sin módulos de simulación.</div>'; return; }
  // se construye una vez; después solo se actualizan clases (no se pierde scroll ni foco)
  if (list.dataset.n !== String(regs.length)) {
    list.dataset.n = String(regs.length);
    list.innerHTML = regs.map((r) => {
      const dots = r.mod.estratos.map((e) => `<i style="background:${EST.get(e)?.color}" title="${EST.get(e)?.nombre}"></i>`).join('');
      return `<button class="sim ${r.ok ? '' : 'err'}" data-id="${esc(r.mod.id)}">
        <span class="sim-h"><span class="dots">${dots}</span><b>${esc(r.mod.nombre)}</b></span>
        <span class="sim-q">${esc(r.error ? 'No cargó: ' + r.error : PREG_CORTA[r.mod.id] ?? r.mod.pregunta)}</span></button>`;
    }).join('') + '<div class="empty" id="sims-vacio">Elige una simulación para verla en el mapa.</div>';
    list.querySelectorAll<HTMLElement>('.sim').forEach((el) => (el.onclick = () => activar(el.dataset.id!)));
  }
  list.querySelectorAll<HTMLElement>('.sim').forEach((el) => el.classList.toggle('on', el.dataset.id === protagonista));
  document.getElementById('sims-vacio')!.classList.toggle('hidden', !!protagonista);
}

// ---------------------------------------------------------------- cámara por escala de módulo
const ESCALAS: Record<string, { zoomMin: number; zoomMax: number }> = {
  boveda: { zoomMin: 6, zoomMax: 10 }, 'fuego-aire': { zoomMin: 11, zoomMax: 15 }, materia: { zoomMin: 12, zoomMax: 17 },
  subsuelo: { zoomMin: 12, zoomMax: 17 }, barrio: { zoomMin: 14, zoomMax: 17 }, 'cielo-comun': { zoomMin: 15, zoomMax: 18 },
  normativa: { zoomMin: 13, zoomMax: 17 }, asamblea: { zoomMin: 11, zoomMax: 15 },
};
/** QA5 M6: la barra muestra solo los controles que cambian algo en el módulo activo (fecha y hora siempre: mueven el sol). */
const USA_BARRA: Record<string, ('anio' | 'ab')[]> = { neteo: ['anio', 'ab'], boveda: ['anio'], sector2050: ['anio', 'ab'], asamblea: ['ab'] };
/** Controles propios por módulo (producción): van DENTRO del panel del módulo activo, también con Fotorrealista. */
const CONTROLES_PANEL: Record<string, ('fecha' | 'hora' | 'anio' | 'ab')[]> = {
  'cielo-comun': ['fecha', 'hora'], boveda: ['anio'], barrio: ['fecha'], sector2050: ['anio', 'ab'], asamblea: ['ab'],
};
function barraPara(id: string | null) {
  const bar = document.getElementById('globalbar'); if (!bar) return;
  const propios = id ? CONTROLES_PANEL[id] : undefined;
  const r = propios ? regs.find((x) => x.mod.id === id && x.ok) : undefined;
  const usa: string[] = r ? propios! : ['fecha', 'hora', ...(id ? USA_BARRA[id] ?? [] : ['anio', 'ab'])];
  if (r && r.el.parentElement) { if (bar.nextElementSibling !== r.el) r.el.parentElement.insertBefore(bar, r.el); bar.classList.add('en-panel'); }
  else {
    // DS (regla 10 de Grass): sin barra global flotante; los controles de contexto van en el panel, sobre el sondaje
    bar.classList.remove('en-panel');
    const sd = document.getElementById('sondaje'); if (sd?.parentElement && bar.nextElementSibling !== sd) sd.parentElement.insertBefore(bar, sd);
  }
  document.getElementById('g-fecha')?.closest('label')?.classList.toggle('no-aplica', !usa.includes('fecha'));
  document.getElementById('g-hora')?.closest('label')?.classList.toggle('no-aplica', !usa.includes('hora'));
  document.getElementById('g-anio')?.closest('label')?.classList.toggle('no-aplica', !usa.includes('anio'));
  document.getElementById('g-ab')?.classList.toggle('no-aplica', !usa.includes('ab'));
}
/** Ajusta el rango del slider de año (p. ej. sector 2050 recorre su plan año a año). */
export function rangoAnio(min: number, max: number, valor?: number) {
  const a = document.getElementById('g-anio') as HTMLInputElement | null; if (!a) return;
  a.min = String(min); a.max = String(max);
  if (valor != null) { a.value = String(valor); escenario.anio = valor; document.getElementById('g-anio-o')!.textContent = String(valor); }
}
type Vista = { center: [number, number]; zoom: number; pitch: number; bearing: number };
const memoria = new Map<string, Vista>(); // vista que el usuario dejó en cada módulo para el ancla actual
let anclaClave = '';
const vistaActual = (): Vista => { const c = map.getCenter(); return { center: [c.lng, c.lat], zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() }; };
// QA5 M1: si el usuario movió el mapa a mano después de seleccionar, el ancla es donde mira, no el último punto sondeado
let movioDesdeSel = false;
function ancla(): [number, number] { if (ultimaSel && !movioDesdeSel) return ultimaSel.punto; const c = map.getCenter(); return [c.lng, c.lat]; }
function revisarAncla() {
  const k = ultimaSel ? ultimaSel.punto.map((x) => x.toFixed(5)).join(',') : '';
  if (k !== anclaClave) { anclaClave = k; memoria.clear(); }
}
/** Al cambiar de módulo: guarda la vista del que sale; restaura la del que entra o ajusta al borde de su escala, sobre el ancla. */
function camaraAlCambiar(sale: string | null, entra: string | null) {
  revisarAncla();
  memoria.set(sale ?? '_ninguno', vistaActual());
  const m = memoria.get(entra ?? '_ninguno');
  if (m) { map.easeTo({ ...m, duration: 1000 }); return; }
  const r = regs.find((x) => x.mod.id === entra);
  const esc = r?.mod.escala ?? (entra ? ESCALAS[entra] : undefined);
  if (!esc) return;
  const z = map.getZoom();
  if (z >= esc.zoomMin && z <= esc.zoomMax) return;
  map.easeTo({ center: ancla(), zoom: z < esc.zoomMin ? esc.zoomMin : esc.zoomMax, duration: 1000 });
}

const nocheOn = () => !!document.querySelector('#basemap-seg button[data-base=noche].on');
let nocheAntesDe: boolean | null = null; // estado del modo noche antes de activar el protagonista (bóveda lo enciende)
function activar(id: string) {
  const nuevo = protagonista === id ? null : id;
  // F12 (V5 §7): al elegir un módulo «Empezar» se cierra solo y la lista se pliega
  if (nuevo) { document.getElementById('onboarding')?.classList.add('hidden'); const t = document.getElementById('info-title'); if (t && /empezar/i.test(t.textContent ?? '')) t.textContent = ''; }
  plegarLista(!!nuevo);
  camaraAlCambiar(protagonista, nuevo);
  if (protagonista && nocheAntesDe === false) {
    // el módulo que sale encendió el modo noche (bóveda lo hace al cargar, a veces después de apagarse): se apaga ahora y en 3 s
    const sale = protagonista;
    const apagar = () => { if (protagonista !== sale && nocheOn() && !(protagonista && nocheAntesDe === true)) (window as any).__visor?.toggleNight?.(false); };
    apagar(); setTimeout(apagar, 3000);
  }
  // QA5 G1: el estado de la noche se guarda UNA vez, al entrar desde ningún módulo; al pasar de un módulo a otro se hereda el original
  // (antes se volvía a leer y, si Bóveda ya la había encendido, el siguiente creía que la noche era del usuario)
  nocheAntesDe = !nuevo ? null : protagonista && nocheAntesDe !== null ? nocheAntesDe : nocheOn();
  leyenda(null); // la leyenda (y el modo análisis sobre la malla) es del protagonista: el que entra pone la suya
  cerrarPopups();
  document.body.classList.remove('sims-abierto');
  for (const r of regs) {
    if (!r.ok) continue;
    const on = r.mod.id === nuevo;
    if (on || r.mod.id === protagonista) { try { r.mod.activar(r.ctx, on); } catch (e) { console.error(`[sim:${r.mod.id}] activar`, e); } }
    r.el.classList.toggle('hidden', !on);
  }
  protagonista = nuevo;
  if (nuevo) setTimeout(() => { if (protagonista === nuevo) leyendaPorDefecto(nuevo); }, 1500); // F9: módulos sin leyenda propia (NETEO)
  // etiquetas del selector A/B (NETEO pone ['Antes', 'Después'] al activarse) y el panel del protagonista sobre el sondaje
  const et = escenario.etiquetasAB ?? ['A', 'B'];
  document.querySelectorAll<HTMLElement>('#g-ab button').forEach((b, i) => (b.textContent = et[i] ?? b.dataset.v!));
  const host = document.getElementById('sim-host'), sp = document.getElementById('sim-panels'), sd = document.getElementById('sondaje');
  if (host && sp && sd) { if (nuevo) host.insertBefore(sp, sd); else host.insertBefore(sd, sp); }
  panelProtagonista();
  // bóveda dibuja sus propios observatorios: se ocultan los del modo noche del núcleo para no duplicar etiquetas
  for (const id of ['obs-beam', 'obs-dot', 'obs-lbl']) if (map.getLayer(id)) {
    if (nuevo === 'boveda') map.setLayoutProperty(id, 'visibility', 'none');
    else map.setLayoutProperty(id, 'visibility', document.querySelector('#basemap-seg button[data-base=noche].on') ? 'visible' : 'none');
  }
  // el resto baja de protagonismo: capas temáticas del núcleo se atenúan mientras un módulo manda
  document.body.classList.toggle('sim-activo', !!nuevo);
  barraPara(nuevo);
  renderList();
  renderEntrar();
  const ip = document.getElementById('info-panel')!;
  if (nuevo) {
    ip.classList.remove('hidden');
    if (!ultimaSel) mostrarVacio(`Haz clic en el mapa para sondear con «${regs.find((r) => r.mod.id === nuevo)?.mod.nombre}».`);
  }
}

// ---------------------------------------------------------------- registro
export async function initSims(m: MLMap, onEsc: (e: typeof escenario) => void) {
  map = m; onEscenarioNucleo = onEsc;
  map.on('moveend', (e: any) => { if (e.originalEvent && ultimaSel) { const c = map.getCenter(); const [x, y] = ultimaSel.punto; if (Math.hypot((c.lng - x) * 93000, (c.lat - y) * 111000) > 400) movioDesdeSel = true; } });
  buildUi(); initColumna();
  escenario.fecha = fechaDe(escenario.fechaTxt, escenario.hora);
  const mods = import.meta.glob('./sim/*/index.ts');
  const entries = Object.entries(mods).sort(([a], [b]) => a.localeCompare(b));
  await Promise.all(entries.map(async ([path, load]) => {
    try {
      const mod = ((await load()) as any).default as ModuloSim;
      if (!mod?.id || typeof mod.leer !== 'function') throw new Error(`${path} no exporta un ModuloSim por defecto`);
      const el = document.createElement('div'); el.className = 'sim-panel hidden'; el.dataset.id = mod.id;
      document.getElementById('sim-panels')!.appendChild(el);
      const ctx: Contexto = {
        map, data: (ruta) => '/data/' + ruta.replace(/^\/+/, ''),
        escenario: () => escenario, alCambiarEscenario: (cb) => listeners.push(cb),
        panel: (titulo) => { el.innerHTML = `<div class="sec">${esc(titulo)}</div>`; const c = document.createElement('div'); el.appendChild(c); return c; },
        whatIf,
        lecturas: (sel) => leerTodos(sel, mod.id),
      };
      const r: Reg = { mod, ctx, el, ok: false }; regs.push(r);
      await mod.init(ctx); r.ok = true;
    } catch (e) {
      console.error(`[sim] módulo ${path} falló`, e);
      const r = regs.find((x) => path.includes(`/${x.mod.id}/`)); if (r) r.error = String((e as any)?.message ?? e);
    }
  }));
  regs.sort((a, b) => (a.mod.orden ?? 50) - (b.mod.orden ?? 50));
  renderList();
  (window as any).__visor.sims = { regs, activar, renderEntrar, rangoAnio, protagonista: () => protagonista, memoria, ESCALAS, sondear, escenario, pausarMapa, salirInmersion };
}

// ---------------------------------------------------------------- columna
interface Pilar { punto: [number, number]; lecturas: Lectura[] }
let pilares: Pilar[] = [];
let anim = 0;

function initColumna() {
  map.addSource('col', { type: 'geojson', data: EMPTY, promoteId: 'k' } as any);
  map.addSource('col-halo', { type: 'geojson', data: EMPTY });
  map.addLayer({ id: 'col-halo-glow', type: 'circle', source: 'col-halo', filter: ['==', ['get', 't'], 'glow'],
    paint: { 'circle-radius': ['interpolate', ['exponential', 2], ['zoom'], 8, 10, 16, 70], 'circle-color': '#a78bfa', 'circle-opacity': 0.25, 'circle-blur': 1, 'circle-pitch-alignment': 'map' } }, 'anchor-overlay');
  map.addLayer({ id: 'col-sub', type: 'fill', source: 'col-halo', filter: ['==', ['get', 't'], 'sub'],
    paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.35 } }, 'anchor-overlay');
  map.addLayer({ id: 'col-sub-l', type: 'line', source: 'col-halo', filter: ['==', ['get', 't'], 'sub'],
    paint: { 'line-color': ['get', 'color'], 'line-width': 1.5, 'line-blur': 1 } }, 'anchor-overlay');
  map.addLayer({ id: 'col', type: 'fill-extrusion', source: 'col',
    paint: { 'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-base': ['get', 'b'], 'fill-extrusion-height': ['get', 'h'],
      'fill-extrusion-opacity': 0.88, 'fill-extrusion-vertical-gradient': false } }, 'anchor-overlay');
  map.addLayer({ id: 'col-hl', type: 'fill-extrusion', source: 'col', filter: ['==', ['get', 'k'], ''],
    paint: { 'fill-extrusion-color': '#ffffff', 'fill-extrusion-base': ['get', 'b'], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': 0.55 } }, 'anchor-overlay');
  map.on('mousemove', 'col', (e) => { const k = e.features?.[0]?.properties?.k; if (k) resaltar(String(k)); });
  map.on('mouseleave', 'col', () => resaltar(''));
}

function radioM() { return Math.max(8, Math.min(4000, 30 * 2 ** (15.5 - map.getZoom()))); }

function construir(t: number) {
  const r = radioM(); const unidad = r * 1.8;
  const feats: any[] = []; const halos: any[] = [];
  pilares.forEach((p, pi) => {
    halos.push(turf.point(p.punto, { t: 'glow' }));
    let base = 0;
    // una sección por estrato (en el orden de ESTRATOS), con nivel = máximo de sus lecturas
    const porEstrato = ESTRATOS.map((e) => ({ estrato: e.id, nivel: Math.max(-1, ...p.lecturas.filter((l) => l.estrato === e.id).map((l) => l.nivel)) })).filter((x) => x.nivel >= 0);
    for (const l of porEstrato) {
      const est = EST.get(l.estrato); if (!est) continue;
      const k = pi === 0 ? l.estrato : `${pi}-${l.estrato}`;
      if (est.bajoTierra) {
        // bajo tierra: anillos en superficie con radio según nivel
        halos.push({ ...turf.circle(p.punto, ((r * (1.4 + 2.2 * Math.max(0.05, l.nivel))) / 1000) * t, { steps: 40 }), properties: { t: 'sub', color: est.color, k } });
        continue;
      }
      const h = unidad * Math.max(0.08, Math.min(1, l.nivel)) * t;
      feats.push({ ...turf.circle(p.punto, r / 1000, { steps: 28 }), properties: { b: base, h: base + h * 0.96, color: est.color, k } });
      base += h;
    }
  });
  (map.getSource('col') as GeoJSONSource).setData(turf.featureCollection(feats) as any);
  (map.getSource('col-halo') as GeoJSONSource).setData(turf.featureCollection(halos) as any);
}

function animarCrecimiento() {
  cancelAnimationFrame(anim); const t0 = performance.now(); const D = 700;
  const step = () => { const u = Math.min(1, (performance.now() - t0) / D); construir(1 - (1 - u) ** 3); if (u < 1) anim = requestAnimationFrame(step); };
  step();
}

export function limpiarColumna() {
  pilares = []; (map.getSource('col') as GeoJSONSource)?.setData(EMPTY); (map.getSource('col-halo') as GeoJSONSource)?.setData(EMPTY);
  document.getElementById('sondaje')?.classList.add('hidden');
}

// Caché por selección: cada módulo se lee una sola vez por selección; ctx.lecturas(sel) reutiliza esas promesas.
const cacheSel = new WeakMap<Seleccion, Map<string, Promise<(Lectura & { _mod: string })[]>>>();
function leerModulo(r: Reg, sel: Seleccion) {
  let cacheLect = cacheSel.get(sel);
  if (!cacheLect) { cacheLect = new Map(); cacheSel.set(sel, cacheLect); }
  let p = cacheLect.get(r.mod.id);
  if (!p) {
    p = (async () => {
      try {
        const ls = await Promise.race([r.mod.leer(r.ctx, sel), new Promise<Lectura[]>((_, rej) => setTimeout(() => rej(new Error('timeout 20 s')), 20000))]);
        return (ls ?? []).map((l) => ({ ...l, _mod: r.mod.nombre }));
      } catch (e) { console.error(`[sim:${r.mod.id}] leer`, e); return []; }
    })();
    cacheLect.set(r.mod.id, p);
  }
  return p;
}
const ordenar = (ls: Lectura[]) => ls.sort((a, b) => (EST_IDX.get(a.estrato) ?? 0) - (EST_IDX.get(b.estrato) ?? 0));
async function leerTodos(sel: Seleccion, excepto?: string): Promise<(Lectura & { _mod?: string })[]> {
  const res = await Promise.all(regs.filter((r) => r.ok && r.mod.id !== excepto).map((r) => leerModulo(r, sel)));
  return ordenar(res.flat());
}

let token = 0;
let ultimaSel: Seleccion | null = null;
function panelProtagonista() {
  const r = regs.find((x) => x.ok && x.mod.id === protagonista);
  if (!r || !r.mod.panel || !ultimaSel) return;
  r.mod.panel(r.ctx, ultimaSel, r.el).catch((e) => console.error(`[sim:${r.mod.id}] panel`, e));
}
/** Lee todos los módulos para la selección y dibuja columna(s) + sondaje. En zona: un pilar por comuna (máx. 12). */
export async function sondear(sel: Seleccion, comunas?: { cut: string; feature?: any; punto?: [number, number] }[]) {
  const my = ++token;
  // R1 (bug «siempre al mismo sitio»): la última selección vale DESDE YA, no recién cuando terminan de leerse los estratos
  // (si la lectura fallaba o tardaba, «Mirar…» usaba la selección anterior)
  ultimaSel = sel; movioDesdeSel = false; renderEntrar();
  const sd = document.getElementById('sondaje')!;
  sd.classList.remove('hidden'); sd.innerHTML = '<div class="note">Leyendo estratos…</div>';
  document.getElementById('info-panel')!.classList.remove('hidden');
  if (!regs.some((r) => r.ok)) { sd.innerHTML = '<div class="note">No hay módulos de simulación cargados.</div>'; return; }
  const principal = await leerTodos(sel);
  if (my !== token) return;
  pilares = [{ punto: sel.punto, lecturas: principal }];
  if (sel.tipo === 'zona' && comunas && comunas.length > 1) {
    const sub = await Promise.all(comunas.slice(0, 12).map(async (c) => {
      // con `punto` (pilaresPorPedazo de sector2050) el pilar va dentro de corte ∩ comuna y la zona sigue siendo el corte;
      // sin él, el respaldo de siempre: centroide y zona de la comuna entera
      const pt = c.punto ?? (turf.centroid(c.feature).geometry.coordinates as [number, number]);
      return { punto: pt, lecturas: await leerTodos({ tipo: 'zona', punto: pt, zona: c.punto ? sel.zona : c.feature, cut: c.cut }) };
    }));
    if (my !== token) return;
    pilares = sub;
  }
  animarCrecimiento();
  renderSondaje(principal);
  ultimaSel = sel; panelProtagonista(); renderEntrar();
}

/** Estado vacío del panel de resultados (solo si no hay otra cosa mostrada). */
function mostrarVacio(txt: string) {
  const body = document.getElementById('info-body')!;
  if (body.querySelector('.kpis, #onboarding:not(.hidden)')) return;
  document.getElementById('info-title')!.textContent = 'RESULTADO';
  body.innerHTML = `<div class="vacio">${esc(txt)}</div>`;
}

// ---------------------------------------------------------------- inmersión (ModuloSim.entrar)
const ETIQ_ENTRAR: Record<string, string> = { 'cielo-comun': 'Mirar el cielo desde aquí ↓', neteo: 'Mirar desde aquí ↓' };
let saliendo: (() => void) | null = null;
function renderEntrar() {
  const slot = document.getElementById('entrar-slot'); if (!slot) return;
  const r = regs.find((x) => x.ok && x.mod.id === protagonista);
  // NETEO con selección en vivo: «Mirar desde aquí» solo cuando hay propuesta de esta selección (nunca la escena de ejemplo)
  const nt = (window as any).__neteo;
  if (!r?.mod.entrar || !ultimaSel || (r.mod.id === 'neteo' && nt?.viva && !(nt.S?.fins?.length && nt.S?.escenaRes))) { slot.innerHTML = ''; return; }
  slot.innerHTML = `<button class="btn btn-entrar" id="btn-entrar">${esc(ETIQ_ENTRAR[r.mod.id] ?? 'Entrar ↓')}</button>`;
  document.getElementById('btn-entrar')!.onclick = () => entrar(r);
}
async function entrar(r: Reg) {
  if (saliendo || !ultimaSel || !r.mod.entrar) return;
  document.body.classList.add('inmersion'); // oculta paneles; el motor de inmersión pausa el mapa tras su fundido
  entradaT = performance.now();
  const restaurar = () => { saliendo = null; document.body.classList.remove('inmersion'); renderEntrar(); };
  try {
    const salir = await r.mod.entrar(r.ctx, ultimaSel);
    if (!document.body.classList.contains('inmersion')) return; // ya salió (Esc) antes de que resolviera
    saliendo = () => { try { salir(); } finally { if (repaintOriginal) pausarMapa(false); restaurar(); } };
  } catch (e) {
    console.error(`[sim:${r.mod.id}] entrar`, e); pausarMapa(false); restaurar();
  }
}
/** Pausa: el mapa deja de repintarse (los setData/setPaintProperty de los módulos no generan cuadros).
 *  Si el módulo sale por su cuenta (Esc o su botón) llama pausarMapa(false): ahí se restauran los paneles. */
let repaintOriginal: (() => void) | null = null;
let entradaT = 0;
export function pausarMapa(on: boolean) {
  const m = map as any;
  if (on && !repaintOriginal) { repaintOriginal = m.triggerRepaint.bind(m); m.triggerRepaint = () => {}; cancelAnimationFrame(anim); }
  if (!on && repaintOriginal) { m.triggerRepaint = repaintOriginal; repaintOriginal = null; m.triggerRepaint(); }
  (window as any).__visor.mapaPausado = on;
  // salida iniciada por el módulo (Esc o su botón): el motor llama pausarMapa(false); la llamada inicial (<1,2 s) no cuenta
  if (!on && document.body.classList.contains('inmersion') && performance.now() - entradaT > 1200) { saliendo = null; document.body.classList.remove('inmersion'); renderEntrar(); }
}
export const salirInmersion = () => saliendo?.();

const corta = (t: string, n: number) => (t.length > n ? t.slice(0, Math.max(4, n - 1)) + '…' : t);
// QA5 M3: un solo formato de números (coma decimal es-CL)
const fv = (v: number | string) => (typeof v === 'number' ? num(v, Math.abs(v) < 10 ? 2 : 1) : v);
const val = (l: Lectura) => `${fv(l.valor)}${l.unidad ? ' ' + l.unidad : ''}`;
function renderSondaje(ls: (Lectura & { _mod?: string })[]) {
  const sd = document.getElementById('sondaje')!;
  if (!ls.length) { sd.innerHTML = '<div class="note">Los módulos no devolvieron lecturas para este punto.</div>'; return; }
  // franja vertical: roca abajo, gente arriba; cada estrato es una banda con sus lecturas
  const W = 330, bandH = 40, top = 8;
  const estr = [...ESTRATOS].reverse();
  const H = top + estr.length * bandH + 8;
  const groundY = top + estr.findIndex((e) => e.bajoTierra) * bandH;
  let svg = `<svg class="chart" viewBox="0 0 ${W} ${H}" id="sondaje-svg">
    <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e1b4b"/><stop offset="1" stop-color="#0a0a0e"/></linearGradient>
    <linearGradient id="rock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1410"/><stop offset="1" stop-color="#2a130a"/></linearGradient></defs>
    <rect x="0" y="0" width="${W}" height="${groundY}" fill="url(#sky)"/><rect x="0" y="${groundY}" width="${W}" height="${H - groundY}" fill="url(#rock)"/>
    <line x1="0" x2="${W}" y1="${groundY}" y2="${groundY}" stroke="#84cc16" stroke-dasharray="3 3" stroke-opacity=".6"/>
    <text x="${W - 4}" y="${groundY - 3}" fill="#6b6878" font-size="8.5" text-anchor="end">superficie</text>`;
  for (let i = 0; i < 26; i++) svg += `<circle cx="${(i * 97) % W}" cy="${4 + ((i * 37) % 30)}" r="${i % 5 ? 0.6 : 1}" fill="#fff" opacity=".6"/>`;
  estr.forEach((e, i) => {
    const y = top + i * bandH; const mine = ls.filter((l) => l.estrato === e.id);
    svg += `<g class="lec" data-k="${e.id}"><rect x="40" y="${y + 2}" width="10" height="${bandH - 4}" rx="2" fill="${e.color}" opacity="${mine.length ? 0.95 : 0.15}"/></g>`;
    svg += `<text x="34" y="${y + bandH / 2 + 3}" fill="${mine.length ? e.color : '#4b4858'}" font-size="8.5" text-anchor="end" font-family="IBM Plex Mono">${e.id.toUpperCase()}</text>`;
    mine.slice(0, 2).forEach((l, j) => {
      const k = l.estrato; const bw = Math.max(3, 90 * Math.max(0, Math.min(1, l.nivel)));
      const yy = y + 6 + j * 17;
      svg += `<g class="lec" data-k="${k}"><title>${esc(l.etiqueta)}: ${esc(val(l))}</title><rect x="56" y="${yy - 4}" width="${W - 58}" height="16" fill="transparent"/>
        <rect x="58" y="${yy + 6}" width="${bw}" height="3" rx="1.5" fill="${e.color}"/>
        <text x="58" y="${yy + 3}" fill="#e7e5ee" font-size="9.5">${esc(corta(l.etiqueta, 40 - Math.min(18, val(l).length)))}</text>
        <text x="${W - 4}" y="${yy + 3}" fill="#fff" font-size="9.5" text-anchor="end" font-family="IBM Plex Mono">${esc(corta(val(l), 18))}</text></g>`;
    });
    if (mine.length > 2) svg += `<text x="${W - 4}" y="${y + bandH - 2}" fill="#6b6878" font-size="8" text-anchor="end">+${mine.length - 2} más</text>`;
  });
  svg += '</svg>';
  // 1) 3–4 cifras grandes: del módulo protagonista si hay; si no, la lectura de mayor nivel de estratos distintos
  const prot = regs.find((r) => r.mod.id === protagonista)?.mod.nombre;
  const cand = (prot ? ls.filter((l) => l._mod === prot) : []).concat([...ls].sort((a, b) => b.nivel - a.nivel));
  const destac: typeof ls = []; const vistos = new Set<string>();
  for (const l of cand) { if (destac.length >= 4) break; const k = prot && l._mod === prot ? l.etiqueta : l.estrato; if (vistos.has(k) || typeof l.valor === 'string' && l.valor.length > 14) continue; vistos.add(k); destac.push(l); }
  const chip = (c: string) => `<span class="chip ${c}">${c}</span>`;
  const enZona = !!document.querySelector('#info-body .kpis');
  const kpis = enZona ? '' : `<div class="kpis">${destac.map((l) => `<div class="kpi lec" data-k="${l.estrato}"><div class="v${typeof l.valor === 'string' ? ' txt' : ''}" style="color:${EST.get(l.estrato)?.color}">${esc(corta(String(fv(l.valor)), 12))}${l.unidad ? `<small> ${esc(l.unidad)}</small>` : ''}</div><div class="l">${esc(corta(l.etiqueta, 42))} ${chip(l.confianza)}</div></div>`).join('')}</div>`;
  // 2) lista compacta (una línea por lectura) y 3) método y fuentes colapsado
  const rows = ls.map((l) => `<li class="lec" data-k="${l.estrato}" title="${esc(l.detalle ?? '')}"><span><i class="sw" style="background:${EST.get(l.estrato)?.color}"></i>${esc(corta(l.etiqueta, 38))}</span>
      <b>${esc(corta(val(l), 22))}</b></li>`).join('');
  const fuentes = ls.map((l) => `<li><b style="color:${EST.get(l.estrato)?.color}">${esc(l.etiqueta)}</b> — ${esc(l.confianza)} · Fuente: ${esc(fuenteHumana(l.fuente))}${l._mod ? ' · ' + esc(l._mod) : ''}${l.detalle ? '. ' + esc(l.detalle) : ''}</li>`).join('');
  sd.innerHTML = `${kpis}<div class="sec">Sondaje · de la roca a las estrellas</div>${svg}
    <details class="metodo"><summary>Todas las lecturas (${ls.length})</summary><ul class="lst sond">${rows}</ul></details>
    <details class="metodo"><summary>ⓘ Método y fuentes</summary><ul class="lst">${fuentes}</ul></details>`;
  sd.querySelectorAll<HTMLElement>('.lec').forEach((el) => {
    el.onmouseenter = () => resaltar(el.dataset.k!); el.onmouseleave = () => resaltar('');
  });
}

let kActual = '';
function resaltar(k: string) {
  if (k === kActual) return; kActual = k;
  if (map.getLayer('col-hl')) map.setFilter('col-hl', ['==', ['get', 'k'], k]);
  const est = k.replace(/^\d+-/, '');
  document.querySelectorAll('#sondaje .lec').forEach((el) => el.classList.toggle('hl', !!k && (el as HTMLElement).dataset.k === est));
}
