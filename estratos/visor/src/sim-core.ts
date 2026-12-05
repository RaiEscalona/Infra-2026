// Núcleo de simulaciones: registro de módulos (src/sim/*/index.ts), controles globales, y la COLUMNA (pilar 3D + sondaje SVG).
import type { Map as MLMap, GeoJSONSource } from 'maplibre-gl';
import * as turf from './geo';
import { ESTRATOS, type ModuloSim, type Contexto, type Escenario, type Seleccion, type Lectura, type Estrato } from './sim/contrato';
import { whatIf } from './whatif';
import { sunAt, lightFromSun } from './project';
import { esc } from './datalayers';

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
  sims.className = 'group'; sims.id = 'sims';
  sims.innerHTML = `<div class="group-h mono"><span>◆ Simulaciones · Estratos</span><span class="n" id="sims-n">0</span></div><div id="sims-list"><div class="empty">Cargando módulos…</div></div>`;
  const lp = document.getElementById('layers-panel')!;
  lp.insertBefore(sims, lp.children[1]);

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
  host.innerHTML = `<div id="sondaje" class="hidden"></div><div id="sim-panels"></div>`;
  ip.insertBefore(host, document.getElementById('info-body'));
}

function renderList() {
  const list = document.getElementById('sims-list')!;
  document.getElementById('sims-n')!.textContent = String(regs.filter((r) => r.ok).length);
  if (!regs.length) { list.innerHTML = '<div class="empty">Sin módulos en src/sim/*/index.ts todavía.</div>'; return; }
  list.innerHTML = regs.map((r) => {
    const dots = r.mod.estratos.map((e) => `<i style="background:${EST.get(e)?.color}" title="${EST.get(e)?.nombre}"></i>`).join('');
    return `<div class="sim ${protagonista === r.mod.id ? 'on' : ''} ${r.ok ? '' : 'err'}" data-id="${esc(r.mod.id)}" title="${esc(r.mod.ciencia?.metodo ?? '')}">
      <div class="sim-h"><span class="dots">${dots}</span><b>${esc(r.mod.nombre)}</b></div>
      <div class="sim-q">${esc(r.error ? 'error: ' + r.error : r.mod.pregunta)}</div></div>`;
  }).join('');
  list.querySelectorAll<HTMLElement>('.sim').forEach((el) => (el.onclick = () => activar(el.dataset.id!)));
}

function activar(id: string) {
  const nuevo = protagonista === id ? null : id;
  for (const r of regs) {
    if (!r.ok) continue;
    const on = r.mod.id === nuevo;
    if (on || r.mod.id === protagonista) { try { r.mod.activar(r.ctx, on); } catch (e) { console.error(`[sim:${r.mod.id}] activar`, e); } }
    r.el.classList.toggle('hidden', !on);
  }
  protagonista = nuevo;
  panelProtagonista();
  // bóveda dibuja sus propios observatorios: se ocultan los del modo noche del núcleo para no duplicar etiquetas
  for (const id of ['obs-beam', 'obs-dot', 'obs-lbl']) if (map.getLayer(id)) {
    if (nuevo === 'boveda') map.setLayoutProperty(id, 'visibility', 'none');
    else if (document.querySelector('#basemap-seg button[data-base=noche].on')) map.setLayoutProperty(id, 'visibility', 'visible');
  }
  // el resto baja de protagonismo: capas temáticas del núcleo se atenúan mientras un módulo manda
  document.body.classList.toggle('sim-activo', !!nuevo);
  if (nuevo) document.getElementById('info-panel')!.classList.remove('hidden');
  renderList();
}

// ---------------------------------------------------------------- registro
export async function initSims(m: MLMap, onEsc: (e: typeof escenario) => void) {
  map = m; onEscenarioNucleo = onEsc;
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
  (window as any).__visor.sims = { regs, activar, sondear, escenario };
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
export async function sondear(sel: Seleccion, comunas?: { cut: string; feature: any }[]) {
  const my = ++token;
  const sd = document.getElementById('sondaje')!;
  sd.classList.remove('hidden'); sd.innerHTML = '<div class="note">Leyendo estratos…</div>';
  document.getElementById('info-panel')!.classList.remove('hidden');
  if (!regs.some((r) => r.ok)) { sd.innerHTML = '<div class="note">No hay módulos de simulación cargados.</div>'; return; }
  const principal = await leerTodos(sel);
  if (my !== token) return;
  pilares = [{ punto: sel.punto, lecturas: principal }];
  if (sel.tipo === 'zona' && comunas && comunas.length > 1) {
    const sub = await Promise.all(comunas.slice(0, 12).map(async (c) => {
      const pt = turf.centroid(c.feature).geometry.coordinates as [number, number];
      return { punto: pt, lecturas: await leerTodos({ tipo: 'zona', punto: pt, zona: c.feature, cut: c.cut }) };
    }));
    if (my !== token) return;
    pilares = sub;
  }
  animarCrecimiento();
  renderSondaje(principal);
  ultimaSel = sel; panelProtagonista();
}

const corta = (t: string, n: number) => (t.length > n ? t.slice(0, Math.max(4, n - 1)) + '…' : t);
const val = (l: Lectura) => `${l.valor}${l.unidad ? ' ' + l.unidad : ''}`;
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
  const conf = { medido: '●', modelado: '◐', estimado: '○' } as const;
  const rows = ls.map((l) => `<li class="lec" data-k="${l.estrato}"><span><i class="sw" style="background:${EST.get(l.estrato)?.color}"></i>${esc(l.etiqueta)}
      <small>${conf[l.confianza] ?? ''} ${esc(l.confianza)} · ${esc(l.fuente)}${l._mod ? ' · ' + esc(l._mod) : ''}${l.detalle ? '<br>' + esc(l.detalle) : ''}</small></span>
      <b>${esc(String(l.valor))}${l.unidad ? ' ' + esc(l.unidad) : ''}</b></li>`).join('');
  sd.innerHTML = `<div class="sec">▮ Sondaje · de la roca a las estrellas</div>${svg}
    <div class="note">● medido · ◐ modelado · ○ estimado</div><ul class="lst sond">${rows}</ul>`;
  sd.querySelectorAll<HTMLElement>('.lec').forEach((el) => {
    el.onmouseenter = () => resaltar(el.dataset.k!); el.onmouseleave = () => resaltar('');
  });
}

function resaltar(k: string) {
  if (map.getLayer('col-hl')) map.setFilter('col-hl', ['==', ['get', 'k'], k]);
  const est = k.replace(/^\d+-/, '');
  document.querySelectorAll('#sondaje .lec').forEach((el) => el.classList.toggle('hl', !!k && (el as HTMLElement).dataset.k === est));
  if (k) document.querySelector('#sondaje li.lec.hl')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
