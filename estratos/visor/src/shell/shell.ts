// Shell NETEO (agente U), v2 por feedback de Jean: el foco es el mapa 3D y se trabaja donde el usuario seleccione.
// Barra compacta: Punto · Polígono · Radio · Edificio · Subir IFC · Ejemplos · Explorar datos.
// Al seleccionar: la torre de estratos aparece AHÍ (main.ts → sim-core.sondear) y junto a la selección un menú "¿Qué hacer aquí?"
// con Reestructurar / Optimizar / Armar. Al elegir, un panel lateral delgado con un stepper discreto:
// Diagnóstico · Encargo · Netear · Comparar · Validar. Escenas de ejemplo (Cerro Navia, IFC, Colina) solo como atajos.
// No edita archivos de NETEO (C, D, E, Z): usa window.__neteo, window.__visor.sims y escena_viva.ts (Z) si existe.
import './shell.css';
// DS (06-12): tema claro de Grass (tokens, roles y zonas) y el puente que adapta las piezas actuales
import '../tema/tema.css';
import '../tema/ds.css';
import { initDs, dsRender, dsAyuda } from './ds';
import { METR, fmtM, supuestoHumano, type FinVista } from '../sim/neteo/ficha';
import { fuenteHumana, sinJerga } from '../fuentes';
import { cabPaso, avisoHumano, avisoVisible } from '../sim/neteo/panel';
import { esc } from '../datalayers';
import { GOOGLE_KEY as FOTO_FUENTE, COMO_ACTIVAR } from '../photoreal';

type Paso = '' | 'diagnostico' | 'encargo' | 'netear' | 'comparar' | 'validar' | 'plan';
type Modo = 'reestructurar' | 'optimizar' | 'armar';
const PASOS: [Exclude<Paso, ''>, string][] = [
  ['diagnostico', 'Diagnóstico'], ['encargo', 'Encargo'], ['netear', 'Netear'], ['comparar', 'Comparar'], ['validar', 'Validar'],
];
const MODOS: Record<Modo, { verbo: string; q: string; ej: string; ejSub: string; dir: string; centro: [number, number] }> = {
  reestructurar: { verbo: 'Reestructurar esta zona', q: 'fachadas, techos y veredas con la misma plata', ej: 'Cerro Navia', ejSub: '6 manzanas · modo 1', dir: 'm1-cerro-navia', centro: [-70.738, -33.4204] },
  optimizar: { verbo: 'Optimizar este edificio', q: 'mismos m², menos carbono y calor', ej: 'IFC en Cerro Navia', ejSub: 'predio H1 · modo 2', dir: 'm2-ifc', centro: [-70.7372, -33.4205] },
  armar: { verbo: 'Armar aquí', q: 'un programa nuevo ordenado para netear', ej: 'Colina', ejSub: 'sitio eriazo · modo 3', dir: 'm3-eriazo', centro: [-70.6669, -33.3103] },
};
interface Sel { tipo: 'punto' | 'zona'; punto: [number, number]; zona?: any; cut?: string; titulo?: string; sub?: string; edificio?: boolean; ejemplo?: Modo }

const V = () => (window as any).__visor;
const N = () => (window as any).__neteo;
const $ = (id: string) => document.getElementById(id)!;
const params = new URLSearchParams(location.search);
const ESCENA_VIVA = import.meta.glob('../sim/neteo/escena_viva.ts') as Record<string, () => Promise<any>>;

let paso: Paso = '';
let modo: Modo | null = null;
let sel: Sel | null = null;
let lineaBase: any = null;
let aviso = '';
let error = '';
let preparando = false;    // construyendo la escena en vivo: Netear y lo que sigue quedan deshabilitados            // fallo al construir la escena en vivo (se muestra en el panel, sin escena de ejemplo)            // "escena de ejemplo" mientras escena_viva.ts no exista
let ifcPendiente: File | null = null;
let cobertura: { dato: string; estado: string; detalle: string }[] = [];
let vivaDiag: Promise<any> | null = null;
let diagSinCifras = false;   // issue #8: el diagnóstico falló → no girar para siempre
let diag2050 = false;   // escena en vivo de la selección (para el Diagnóstico, antes de elegir acción)
/** Selección del shell → SeleccionViva de escena_viva.ts (Z). */
function aViva(s: Sel): any {
  if (s.edificio) return { tipo: 'edificio', lonlat: s.punto };
  const g = s.zona?.geometry;
  const anillo = g?.type === 'Polygon' ? g.coordinates[0] : g?.type === 'MultiPolygon' ? g.coordinates[0][0] : null;
  return anillo ? { tipo: 'poligono', anillo } : { tipo: 'punto', lonlat: s.punto };
}
async function escenaViva(s: Sel, m: Modo) {
  const cargar = ESCENA_VIVA['../sim/neteo/escena_viva.ts']; if (!cargar) return null;
  const mod = await cargar(); const f = mod.escenaDesdeSeleccion ?? mod.default;
  return typeof f === 'function' ? f(V().map, aViva(s), m) : null;
}
const lbCache = new Map<string, Promise<any>>();

// ---------------------------------------------------------------- arranque
export function initShell() {
  document.body.classList.add(params.get('explorar') === '1' ? 'modo-explorar' : 'modo-neteo');
  document.body.dataset.paso = paso;
  const herr = [['sondear', '•', 'Punto'], ['poligono', '⬠', 'Polígono'], ['radio', '◯', 'Radio'], ['edificio', '▣', 'Edificio']];
  // DS: las herramientas viven bajo las pestañas (zona «herramientas»), siempre en el mismo lugar
  const ico: Record<string, string> = {
    sondear: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 21s-6-5.7-6-11a6 6 0 0 1 12 0c0 5.3-6 11-6 11Z"/><circle cx="12" cy="10" r="2"/></svg>',
    poligono: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m12 3 8 6-3 11H7L4 9l8-6Z"/></svg>',
    radio: '<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 12h8"/></svg>',
    edificio: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 21V5l7-2v18M12 8l7 2v11M3 21h18"/></svg>',
  };
  const nom: Record<string, string> = { sondear: 'Punto', poligono: 'Zona', radio: 'Radio', edificio: 'Edificio' };
  document.getElementById('ds-herr')!.insertAdjacentHTML('afterbegin', `
      <div class="nt-herr" id="nt-herr" role="group" aria-label="Elegir un lugar">${herr.map(([t, , n]) => `<button data-tool="${t}" data-ui="chip" aria-pressed="false" title="${n}">${ico[t]}${nom[t]}</button>`).join('')}</div>
      <button class="nt-ifc" id="nt-ifc-b" data-ui="chip" type="button" title="Sube un IFC para optimizarlo"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 16V4m0 0-4 4m4-4 4 4M5 20h14"/></svg>Subir IFC</button><input type="file" id="nt-ifc" accept=".ifc" hidden tabindex="-1">
`);
  // la entrada a los estudios (catálogo) va arriba a la izquierda, donde se abre la lista (zona «catalogo» de Grass)
  document.body.insertAdjacentHTML('beforeend', `<div id="ds-cat-b" data-zona="catalogo-entrada"><button class="nt-explorar" id="nt-explorar" data-ui="chip" aria-pressed="false" title="Los 11 estudios de datos (cielo, subsuelo, aire, materia, norma…) con sus capas"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 5h16M4 12h16M4 19h10"/></svg>Estudios de datos</button></div>`);
  document.getElementById('ds-capas')!.insertAdjacentHTML('beforeend', `
      <div class="nt-foto" hidden><button id="nt-foto" title="${FOTO_FUENTE ? 'Fotorrealista (3D Tiles)' : 'Fotorrealista: cómo activarlo'}">Fotorrealista</button>
        <div class="nt-foto-m" id="nt-foto-m"><p>${esc(COMO_ACTIVAR)}</p><a href="?fotorreal=muestra" id="nt-foto-muestra">Ver muestra sin key →</a></div></div>
      <div class="nt-ej" hidden style="display:none"><button id="nt-ej-b" aria-expanded="false" aria-haspopup="menu" aria-controls="nt-ej-m">Ejemplos ▾</button><div class="nt-ej-m" id="nt-ej-m" role="menu" aria-label="Ejemplos">${(Object.keys(MODOS) as Modo[]).map((m) => `<button data-ej="${m}" role="menuitem" tabindex="-1"><b>${MODOS[m].ej}</b><small>${MODOS[m].ejSub}</small></button>`).join('')}</div></div>`);
  document.getElementById('layers-panel')!.insertAdjacentHTML('afterbegin', `<div class="ds-cat-h" data-ui="encabezado-panel"><h2>Estudios</h2><button id="nt-volver-neteo" data-ui="boton" data-variante="icono" type="button" title="Cerrar los estudios (Esc)" aria-label="Cerrar los estudios"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>`);
  document.body.insertAdjacentHTML('beforeend', `
    <button id="nt-reabrir" hidden>Abrir el panel ›</button>
    <div id="nt-menu" role="group" aria-label="¿Qué hacer aquí?"></div>
    <div id="neteo-split"><div class="lin"></div><div class="et a">← Antes</div><div class="et b">Después →</div><div class="asa" id="nt-asa" title="Arrastra para comparar">⇔</div></div>`);
  // cabecera + contenedores del panel lateral (dentro de #info-panel, junto al sondaje y al panel de C)
  // #sim-host lo crea sim-core al cargar el mapa: se espera
  const montarLado = () => {
    const host = document.getElementById('sim-host'); if (!host) return void setTimeout(montarLado, 200);
    host.insertAdjacentHTML('afterbegin', `<div id="nt-lado-h"></div><div id="nt-diag"></div>`);
    host.insertBefore($('nt-menu'), document.getElementById('nt-diag'));
    host.insertAdjacentHTML('beforeend', `<div id="nt-cmp"></div><div id="nt-val"></div><div id="nt-plan"></div>`);
    if (paso) render();
  };
  montarLado();
  $('nt-marca').onclick = limpiar;
  if (params.has('debug')) document.body.classList.add('debug');
  $('nt-ifc-b').onclick = () => ($('nt-ifc') as HTMLInputElement).click();
  $('nt-reabrir').onclick = reabrir;
  document.addEventListener('keydown', teclaEsc);
  $('nt-ej-m').addEventListener('keydown', (e) => {
    const its = [...$('nt-ej-m').querySelectorAll<HTMLButtonElement>('[data-ej]')]; const i = its.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); its[(i + (e.key === 'ArrowDown' ? 1 : its.length - 1)) % its.length]?.focus(); }
  });
  bienvenida();
  $('nt-explorar').onclick = () => modoExplorar(true);
  $('nt-volver-neteo').onclick = () => modoExplorar(false);
  $('nt-herr').querySelectorAll<HTMLButtonElement>('button').forEach((b) => (b.onclick = () => herramienta(b.dataset.tool!)));
  $('nt-ej-b').onclick = () => { const m = $('nt-ej-m'); m.classList.toggle('on'); const on = m.classList.contains('on'); $('nt-ej-b').setAttribute('aria-expanded', String(on)); if (on) m.querySelector<HTMLButtonElement>('[data-ej]')?.focus(); };
  $('nt-ej-m').querySelectorAll<HTMLButtonElement>('[data-ej]').forEach((b) => (b.onclick = () => { $('nt-ej-m').classList.remove('on'); ejemplo(b.dataset.ej as Modo); }));
  ($('nt-ifc') as HTMLInputElement).onchange = (e) => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) subirIfc(f); };
  $('nt-foto').onclick = fotorrealista;
  initSplit();
  setInterval(sincronizar, 400);
  setInterval(etiquetasAB, 1000); etiquetasAB();
  // los avisos del núcleo (#hint, oculto en NETEO) se leen en la barra
  const hintEl = document.getElementById('hint');
  if (hintEl) new MutationObserver(() => { const t = hintEl.textContent?.trim(); if (t && hintEl.classList.contains('on')) $('nt-ayuda').textContent = t; }).observe(hintEl, { childList: true, characterData: true, subtree: true, attributes: true });
  const v = V() ?? ((window as any).__visor = {});
  v.alSeleccionar = (s: Sel) => alSeleccionar(s);
  v.shell = { irPaso, accion, ejemplo, cargarDemo, limpiar, modoExplorar, herramienta, proponer, explorarLugar, planMunicipal, subirIfc: () => ($('nt-ifc') as HTMLInputElement).click(), cerrarPanel, reabrir, habilitado, porQue, centrar: () => N()?.acciones?.irEscena?.(), estado: () => ({ paso, modo, sel, aviso, eligiendo, fins: fins().length }) };
  initDs();
  const map = v.map;
  map?.on('move', posicionarMenu);
}

/** Un solo nombre para el antes/después: el selector global siempre dice «Antes / Después» en NETEO (nunca A/B). */
function etiquetasAB() {
  if (!document.body.classList.contains('modo-neteo')) return;
  document.querySelectorAll<HTMLElement>('#g-ab button').forEach((b) => { const t = b.dataset.v === 'A' ? 'Antes' : 'Después'; if (b.textContent !== t) b.textContent = t; });
  const g = document.getElementById('g-ab'); if (g && !g.getAttribute('aria-label')) g.setAttribute('aria-label', 'Antes o después');
}

// ---------------------------------------------------------------- bienvenida (DS, reglas 4 y 5 de Grass): vive en el panel de selección
// Se ve al partir y cada vez que no hay lugar elegido. La ✕ cierra el panel; la lengüeta lo vuelve a abrir.
let bienvCerrada = params.has('sinbienvenida');
function bienvenida() {
  if (document.getElementById('nt-bienv')) return;
  document.getElementById('info-panel')!.insertAdjacentHTML('afterbegin', `<section id="nt-bienv" aria-labelledby="nt-bienv-t" aria-describedby="nt-bienv-p">
    <div data-ui="encabezado-panel"><h2 id="nt-bienv-t">Mira qué pasa en un lugar de Santiago</h2>
      <button class="nb-x" id="nt-bienv-x" data-ui="boton" data-variante="icono" aria-label="Cerrar la bienvenida"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
    <div data-ui="seccion">
      <p id="nt-bienv-p">Marca un lugar y NETEO te muestra cómo está hoy —calor, verde, agua, acceso a pie y norma—, y qué se puede mejorar sin salirse del presupuesto ni de la norma.</p>
      <div class="nb-acc"><button class="nb-pri" id="nt-bienv-marcar" data-ui="boton" data-variante="primario">${'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 21s-6-5.7-6-11a6 6 0 0 1 12 0c0 5.3-6 11-6 11Z"/><circle cx="12" cy="10" r="2"/></svg>'}Marcar un punto</button>
        <button class="nb-sec" id="nt-bienv-zona" data-ui="boton" data-variante="secundario">Dibujar una zona</button></div>
    </div>
    <div data-ui="seccion" class="nb-mas">
      <h3>También puedes</h3>
      <ul>
        <li><b>Buscar</b> una comuna o dirección arriba a la izquierda.</li>
        <li><b>Elegir un edificio</b> o <b>subir un IFC</b> para optimizarlo.</li>
        <li>Abrir los <b>Estudios</b> de datos: cielo, subsuelo, aire, materia, norma y más.</li>
        <li>Ver todo lo que hay con <kbd>Ctrl</kbd> <kbd>K</kbd>.</li>
      </ul>
    </div>
  </section>`);
  $('nt-bienv-x').onclick = () => { cerrarBienvenida(); };
  $('nt-bienv-marcar').onclick = () => herramienta('sondear', true);
  $('nt-bienv-zona').onclick = () => herramienta('poligono', true);
  syncBienv();
}
/** Muestra la bienvenida cuando no hay lugar elegido y nadie la cerró. */
function syncBienv() {
  const on = document.body.classList.contains('modo-neteo') && paso === '' && !bienvCerrada && !sel;   // UI3: con un lugar elegido nunca se ve la bienvenida
  document.body.classList.toggle('ds-bienv', on);
  if (on) $('info-panel').classList.remove('hidden');
}
function cerrarBienvenida() {
  bienvCerrada = true; syncBienv();
  if (!paso && document.body.classList.contains('modo-neteo')) $('info-panel').classList.add('hidden');
}
/** Abre la bienvenida (lengüeta o paleta, sin lugar elegido). */
export function abrirBienvenida() { bienvCerrada = false; syncBienv(); }

// ---------------------------------------------------------------- Esc (QA6 C3): cierra lo que esté encima, de a uno
let escDeCapa = false;
// se mira antes que nadie (captura en window): si al apretar Esc había una capa encima, ese Esc es de la capa
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') escDeCapa = !!(document.getElementById('zeb-visor') || document.getElementById('zeb-op') || document.querySelector('dialog[open]')); }, true);
function teclaEsc(e: KeyboardEvent) {
  if (e.key !== 'Escape' || document.body.classList.contains('inmersion') || !document.body.classList.contains('modo-neteo')) return;
  if (escDeCapa) { escDeCapa = false; return; }   // UI3: Esc cierra solo la capa de arriba (BIM 3D, paleta), no también el panel
  const ej = $('nt-ej-m');
  if (ej.classList.contains('on')) { ej.classList.remove('on'); $('nt-ej-b').setAttribute('aria-expanded', 'false'); $('nt-ej-b').focus(); return; }
  if ($('nt-foto-m').classList.contains('on')) { $('nt-foto-m').classList.remove('on'); $('nt-foto').focus(); return; }
  if (document.body.classList.contains('ds-bienv')) { cerrarBienvenida(); return; }
  const t = e.target as HTMLElement;
  if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) { t.blur(); return; }
  if (paso) cerrarPanel();
}
/** ✕ del panel: lo cierra sin borrar la selección; «Abrir el panel ›» lo devuelve al mismo paso (QA2). */
let pasoGuardado: Paso = '';
function cerrarPanel() {
  pasoGuardado = paso; irPaso('');
  ($('nt-reabrir') as HTMLButtonElement).hidden = !sel;
  if (sel) $('nt-reabrir').focus();
}
function reabrir() {
  ($('nt-reabrir') as HTMLButtonElement).hidden = true;
  if (!sel) { abrirBienvenida(); return; }
  if (pasoGuardado && habilitado(pasoGuardado)) irPaso(pasoGuardado, false); else if (modo) irPaso('encargo'); else { irPaso('diagnostico'); menu(); }
}

/** Botón Fotorrealista: con fuente (Google, ion o ?fotorreal=muestra) hace lo mismo que la rama 'foto' del fondo en main.ts; sin fuente explica cómo activarlo. */
function fotorrealista() {
  if (!FOTO_FUENTE) { $('nt-foto-m').classList.toggle('on'); return; }
  const on = !$('nt-foto').classList.contains('on');
  document.querySelector<HTMLButtonElement>(`#basemap-seg button[data-base="${on ? 'foto' : 'satelite'}"]`)?.click();
  $('nt-foto').classList.toggle('on', on);
  // la huella seleccionada (contorno lila) va sobre la malla fotorrealista
  if (on) { const map = V().map; const subir = () => { for (const id of ['zone-fill', 'zone-halo', 'zone-line']) if (map.getLayer(id)) map.moveLayer(id); };
    setTimeout(subir, 1500); setTimeout(subir, 6000); }
  if (on && paso === 'comparar') setTimeout(() => corte(xSplit), 1500);
}
/** Estado de NETEO al entrar a Explorar: al volver se restaura tal cual (QA5 G2). */
let alExplorar: { cam: any; prot: string | null; noche: boolean; base: string | null } | null = null;
const nocheOn = () => !!document.querySelector('#basemap-seg button[data-base=noche].on');
function modoExplorar(on: boolean) {
  const v = V(); const map = v?.map; const sims = v?.sims;
  if (on && document.body.classList.contains('modo-neteo')) {
    alExplorar = { cam: map ? { center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() } : null,
      prot: sims?.protagonista?.() ?? null, noche: nocheOn(),
      base: document.querySelector<HTMLElement>('#basemap-seg button.on:not([data-base=noche])')?.dataset.base ?? null };
  }
  if (!on && alExplorar) {
    // suelta el módulo que se activó en Explorar (sim-core.activar alterna: activar el mismo lo desactiva) y vuelve al de NETEO
    const ahora = sims?.protagonista?.() ?? null;
    if (ahora && ahora !== alExplorar.prot) sims.activar(ahora);
    if (alExplorar.prot && sims?.protagonista?.() !== alExplorar.prot) sims.activar(alExplorar.prot);
    if (nocheOn() !== alExplorar.noche) v?.toggleNight?.(alExplorar.noche);
    const b = alExplorar.base ? document.querySelector<HTMLButtonElement>(`#basemap-seg button[data-base="${alExplorar.base}"]`) : null;
    if (b && !b.classList.contains('on')) b.click();
    if (alExplorar.cam && map) map.jumpTo(alExplorar.cam);
    alExplorar = null;
  }
  document.body.classList.toggle('modo-explorar', on);
  document.body.classList.toggle('modo-neteo', !on);
  document.getElementById('nt-explorar')?.setAttribute('aria-pressed', String(on));
  syncBienv(); dsRender();
  if (on) $('info-panel').classList.remove('hidden');
  else $('info-panel').classList.toggle('hidden', !paso);
  $('info-panel').scrollTop = 0;   // UI3: al cambiar de espacio el panel parte arriba, con su encabezado
  map?.resize?.();
}
export function herramienta(t: string, forzar = false) {
  if (document.body.classList.contains('modo-explorar')) modoExplorar(false);
  const on = forzar || !document.querySelector(`#nt-herr [data-tool="${t}"].on`);
  V()?.setTool?.(on ? t : 'explorar');
  document.querySelectorAll('#nt-herr button').forEach((b) => { const o = on && (b as HTMLElement).dataset.tool === t; b.classList.toggle('on', o); b.setAttribute('aria-pressed', String(o)); });
  $('nt-ayuda').textContent = on ? ({ sondear: 'Haz clic en cualquier punto del mapa', poligono: 'Haz clic en cada vértice y doble clic para cerrar la zona', radio: 'Haz clic en el centro y otra vez para fijar el radio', edificio: 'Haz clic sobre un edificio (acércate si no se ven)' } as Record<string, string>)[t] : 'Marca un lugar en el mapa';
}
function limpiar() {
  sel = null; modo = null; aviso = ''; irPaso(''); ($('nt-reabrir') as HTMLButtonElement).hidden = true; $('nt-ej-b').classList.remove('on');
  $('nt-menu').classList.remove('on');
  V()?.map?.getSource('zone')?.setData({ type: 'FeatureCollection', features: [] });
  bienvCerrada = false; syncBienv(); dsRender();
}

// ---------------------------------------------------------------- selección → menú "¿Qué hacer aquí?"
function alSeleccionar(s: Sel) {
  if (!document.body.classList.contains('modo-neteo')) return;
  if (diag2050) { import('../sim/sector2050/diagnostico').then((d) => d.quitarDiagnostico(V().map)); diag2050 = false; }
  desmontarPlan();
  sel = s; modo = null; aviso = ''; error = ''; lineaBase = null; cobertura = []; normaLect = null; asambleaHTML = null;
  if (!s.ejemplo) {
    const yo = s;
    diagSinCifras = false; vivaDiag = escenaViva(s, 'reestructurar').catch((e) => { console.warn('[shell] escena viva', e); return null; });
    vivaDiag.then((r) => { if (sel !== yo) return; if (!r) { vivaDiag = null; diagSinCifras = true; if (paso === 'diagnostico') render(); return; } diagSinCifras = false; lineaBase = r.lineaBase ?? null; cobertura = r.cobertura ?? []; if (paso === 'diagnostico') render(); else renderCabecera(); });
  } else vivaDiag = null;
  document.querySelectorAll('#nt-herr button').forEach((b) => { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); });
  $('nt-ayuda').textContent = 'Los datos del lugar están en el panel de la derecha';
  if (!s.ejemplo) menu(); // los ejemplos van directo a su acción
  irPaso('diagnostico');
}
function menu() {
  if (!sel) return;
  const area = sel.zona ? areaM2(sel.zona) : 0;
  const puedeOpt = !!sel.edificio || !!ifcPendiente;
  const acc = (m: Modo, dis = false, nota = '') => `<button data-m="${m}" ${dis ? 'disabled' : ''}><b>${m === 'reestructurar' ? 'Reestructurar' : m === 'optimizar' ? 'Optimizar' : 'Armar aquí'}</b><small>${nota || MODOS[m].q}</small></button>`;
  void area;
  $('nt-menu').innerHTML = `<div class="nm-h"><span>Proponer algo aquí</span><button class="nm-x" title="Cerrar" hidden>✕</button></div>
    <div class="nm-t">Elige qué quieres mejorar en este lugar.</div>
    ${acc('reestructurar')}${acc('optimizar', !puedeOpt, puedeOpt ? '' : 'elige un edificio o sube un IFC')}${acc('armar')}
    <button data-plan="1"><b>Plan municipal · 4 años</b><small>qué cambiar primero en la zona, por orden de prioridad</small></button>
    ${sel.edificio ? '<div class="nm-bim" role="group" aria-label="Este edificio en BIM 3D"><button data-bim="ver"><b>BIM 3D</b><small>antes y después</small></button><button data-bim="op"><b>Oportunidades</b><small>sombra y techo</small></button></div>' : ''}`;
  $('nt-menu').classList.add('on');
  $('nt-menu').querySelector<HTMLElement>('.nm-x')!.setAttribute('aria-label', 'Cerrar el menú');
  $('nt-menu').querySelector<HTMLElement>('.nm-x')!.onclick = () => $('nt-menu').classList.remove('on');
  $('nt-menu').querySelectorAll<HTMLButtonElement>('[data-m]').forEach((b) => (b.onclick = () => accion(b.dataset.m as Modo)));
  $('nt-menu').querySelector<HTMLButtonElement>('[data-plan]')!.onclick = planMunicipal;
  // BIM 06-12: «Abrir en BIM 3D» y «Oportunidades» viven en este mismo menú (antes el clic derecho abría otro menú que quedaba tapado)
  $('nt-menu').querySelectorAll<HTMLButtonElement>('[data-bim]').forEach((b) => (b.onclick = () => { b.dataset.bim === 'ver' ? V()?.abrirBim?.(null) : V()?.probarOportunidades?.(); }));
  posicionarMenu();
}
/** DS (regla 6 de Grass): el menú vive en el panel de selección, ya no flota junto a la selección. */
function posicionarMenu() { /* sin posición flotante */ }
function areaM2(f: any): number {
  // área esférica aproximada (equirectangular local) del anillo exterior
  const g = f.geometry; const rings = g.type === 'Polygon' ? [g.coordinates[0]] : g.type === 'MultiPolygon' ? g.coordinates.map((p: any) => p[0]) : [];
  let a = 0;
  for (const r of rings) {
    const lat0 = (r[0][1] * Math.PI) / 180; const kx = 111320 * Math.cos(lat0), ky = 110540;
    for (let i = 0; i < r.length - 1; i++) a += r[i][0] * kx * r[i + 1][1] * ky - r[i + 1][0] * kx * r[i][1] * ky;
  }
  return Math.abs(a / 2);
}
const fmtArea = (a: number) => (a >= 1e4 ? `${(a / 1e4).toLocaleString('es-CL', { maximumFractionDigits: 1 })} ha` : `${Math.round(a).toLocaleString('es-CL')} m²`);
const distKm = (a: [number, number], b: [number, number]) => Math.hypot((a[0] - b[0]) * 93.3, (a[1] - b[1]) * 111.1);

async function listo(ms = 30000) {
  const t0 = performance.now();
  while (performance.now() - t0 < ms) {
    const r = V()?.sims?.regs?.find((x: any) => x.mod.id === 'neteo');
    if (r?.ok && N()) return true;
    await new Promise((r) => setTimeout(r, 150));
  }
  return false;
}

/** Elige la acción sobre la selección: escena en vivo (Z, escena_viva.ts) o, mientras no exista, la escena de ejemplo del modo. */
let modoFallido: Modo | null = null;   // F13: «Reintentar» del error de escena
export async function accion(m: Modo) {
  if (!sel) return;
  modo = m; $('nt-menu').classList.remove('on');
  irPaso('encargo');
  if (!(await listo())) { aviso = 'El módulo NETEO no cargó: abre «Explorar datos» para ver el error.'; render(); return; }
  const sims = V().sims;
  if (sims.protagonista?.() !== 'neteo') sims.activar('neteo');
  let viva: any = null; let errViva = ''; error = '';
  if (!sel.ejemplo) {
    N().prepararViva?.(m); preparando = true; renderCabecera();
    $('nt-ayuda').textContent = 'Construyendo la escena de tu selección…';
    // F13: plazo de 20 s y un reintento (con la red cargada una lectura podía quedar en cola para siempre); después, error con «Reintentar»
    const conPlazo = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<never>((_, r) => setTimeout(() => r(new Error(`sin respuesta en ${ms / 1000} s`)), ms))]);
    const s0 = sel;
    try { viva = await conPlazo(escenaViva(s0, m), 20000); } catch (e1) {
      console.warn('[shell] escena_viva, reintento', e1);
      try { viva = await conPlazo(escenaViva(s0, m), 25000); } catch (e) { errViva = String((e as any)?.message ?? e); console.warn('[shell] escena_viva', e); }
    }
  }
  if (viva?.escena && typeof N().usarEscena === 'function') {
    // Edificio → Optimizar: foco en el edificio elegido (obra existente: tope de carga del techo 133 kg/m²); con IFC el edificio es nuevo
    // F10 (V3 falla 1): también en Reestructurar el edificio elegido es el foco, así la capa 3D dibuja su cuerpo en todas las fases
    const foco = m !== 'armar' && sel.edificio ? { lonlat: sel.punto } : undefined;
    await N().usarEscena(m, { ...viva, nombre: sel.titulo ?? 'Tu selección', lugar: sel.sub, foco, existente: !ifcPendiente });
    lineaBase = viva.lineaBase ?? null; cobertura = viva.cobertura ?? []; aviso = '';
    $('nt-ayuda').textContent = 'Escena de tu selección lista';
  } else if (sel.ejemplo) {
    await N().aplicarModo(m);
    lineaBase = await cargarLB(m); cobertura = []; aviso = '';
  } else {
    // regla absoluta: con una selección en vivo nunca se usa ni se muestra una escena de ejemplo; se avisa y se queda aquí
    aviso = ''; error = `No se pudo construir la escena de tu selección${errViva ? ` (${errViva})` : ''}. Prueba con un polígono algo más grande o sobre manzanas con edificios.`;
    modoFallido = m; modo = null; preparando = false; $('nt-ayuda').textContent = 'No se pudo construir la escena de tu selección';
    irPaso('diagnostico'); return;
  }
  preparando = false;
  if (m === 'optimizar' && ifcPendiente) { const f = ifcPendiente; ifcPendiente = null; N().acciones.cargarIfc(f); }
  irPaso('encargo');
}
const LLEGADA: Record<Modo, { zoom: number; pitch: number; bearing: number }> = {
  reestructurar: { zoom: 16.6, pitch: 58, bearing: -25 }, optimizar: { zoom: 17.8, pitch: 62, bearing: 20 }, armar: { zoom: 16, pitch: 55, bearing: 0 },
};
/** DEMO: deja el shell en Optimizar con el edificio precalculado (sin correr el motor; ver src/demo/demo.ts). */
async function cargarDemo(d: any, elegida = 0) {
  cerrarBienvenida(); $('nt-menu').classList.remove('on');
  sel = { ...d.sel, edificio: true }; modo = 'optimizar'; error = ''; preparando = false; aviso = '';
  if (!(await listo())) return false;
  const sims = V().sims; if (sims.protagonista?.() !== 'neteo') sims.activar('neteo');
  lineaBase = d.lineaBase ?? null; cobertura = [];
  await N().reproducirDemo(d, elegida);
  irPaso('netear', false);
  return true;
}
async function ejemplo(m: Modo) {
  // feedback en el mismo clic (QA6 A4): panel con estado de carga y la cámara ya viajando
  cerrarBienvenida(); ($('nt-reabrir') as HTMLButtonElement).hidden = true;
  $('nt-menu').classList.remove('on');
  sel = { tipo: 'zona', punto: MODOS[m].centro, titulo: `Ejemplo · ${MODOS[m].ej}`, ejemplo: m, edificio: m === 'optimizar' };
  modo = m; preparando = true; error = '';
  $('nt-ej-b').classList.add('on');
  irPaso('encargo', false);
  const L = LLEGADA[m];
  V()?.map?.flyTo({ center: MODOS[m].centro, ...L, duration: 1800, essential: true });
  if (!(await listo())) { preparando = false; renderCabecera(); return; }
  const sims = V().sims;
  if (sims.protagonista?.() !== 'neteo') sims.activar('neteo');
  await N().aplicarModo(m);
  sel = { tipo: 'zona', punto: MODOS[m].centro, titulo: `Ejemplo · ${MODOS[m].ej}`, ejemplo: m, edificio: m === 'optimizar' };
  preparando = true;
  N().acciones.irEscena();               // la cámara viaja porque el usuario pidió el ejemplo; sondea la escena
  alSeleccionar(sel);
  accion(m);
}
function subirIfc(f: File) {
  ifcPendiente = f;
  if (sel) { $('nt-ayuda').textContent = `${f.name} recibido`; menu(); accion('optimizar'); return; }
  herramienta('edificio');
  // F12 (V5 §3): aviso claro y acercar a donde el clic sobre un predio funciona (z15+)
  const avisoIfc = `${f.name} recibido · haz clic en el predio donde va`;
  $('nt-ayuda').textContent = avisoIfc; setTimeout(() => { if (ifcPendiente === f && !sel) $('nt-ayuda').textContent = avisoIfc; }, 600);
  const map = V()?.map; if (map && map.getZoom() < 15.5) map.easeTo({ zoom: 16, duration: 1200 });
}
function cargarLB(m: Modo) {
  const url = `/data/neteo/escenas/${MODOS[m].dir}/linea_base.json`;
  if (!lbCache.has(url)) lbCache.set(url, fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  return lbCache.get(url)!;
}

// ---------------------------------------------------------------- Plan municipal (P1, sim/sector2050: montarPlan)
let desmontarPlanFn: (() => void) | null = null;
let planObs: MutationObserver | null = null; let planTimer = 0;
function desmontarPlan() {
  desmontarPlanFn?.(); desmontarPlanFn = null; planObs?.disconnect(); planObs = null; clearInterval(planTimer);
  const el = document.getElementById('nt-plan'); if (el) el.innerHTML = '';
}
/** Lado en metros del rectángulo que encierra la selección. */
function ladosM(z: any): [number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const g = z.geometry; const rs = g.type === 'Polygon' ? g.coordinates : g.coordinates.flat();
  for (const r of rs) for (const [x, y] of r) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return [(x1 - x0) * 111320 * Math.cos(((y0 + y1) / 2) * Math.PI / 180), (y1 - y0) * 110540];
}
async function planMunicipal() {
  if (!sel) return;
  $('nt-menu').classList.remove('on'); modo = null;
  irPaso('plan');
  const el = $('nt-plan');
  const [w, h] = sel.zona ? ladosM(sel.zona) : [300, 300];
  const grande = w > 330 || h > 330;
  el.innerHTML = `${grande ? `<div class="nl-aviso" style="margin:0 0 10px">◐ Tu selección mide ${Math.round(w)} × ${Math.round(h)} m. El plan optimiza cada objeto de la zona: conviene achicarla a unos 300 × 300 m (si no, puede tardar varios minutos).</div>` : ''}
    <div class="np-prog" id="np-prog" hidden><div class="np-bar"><i></i></div><span id="np-t">corriendo…</span></div><div id="np-host"></div>`;
  try {
    const { montarPlan } = await import('../sim/sector2050/index');
    const host = $('np-host');
    desmontarPlanFn = montarPlan(host, { tipo: sel.zona ? 'zona' : 'punto', punto: sel.punto, zona: sel.zona, cut: sel.cut } as any, { map: V().map });
    // progreso: el MILP tarda ~40 s; barra y segundos desde el clic hasta que aparece el plan
    const run = host.querySelector<HTMLButtonElement>('#s50-run');
    run?.addEventListener('click', () => {
      const t0 = performance.now(); const pr = $('np-prog'); pr.hidden = false; pr.classList.remove('listo');
      clearInterval(planTimer);
      planTimer = window.setInterval(() => { const sg = Math.round((performance.now() - t0) / 1000); const t = document.getElementById('np-t'); if (t) t.textContent = `corriendo · ${sg} s (el plan toma unos 40 s)`; }, 500);
      planObs?.disconnect();
      const fin = () => { const pl = host.querySelector('#s50-plan'); const est = host.querySelector('#s50-estado')?.textContent ?? '';
        if ((pl && pl.textContent!.trim()) || /error|fall/i.test(est)) { clearInterval(planTimer); pr.classList.add('listo'); pr.classList.toggle('error', /error|fall/i.test(est) && !(pl && pl.textContent!.trim()));
          const t = document.getElementById('np-t'); if (t) t.textContent = `${/error|fall/i.test(est) && !(pl && pl.textContent!.trim()) ? 'terminó con error' : 'plan listo'} en ${Math.round((performance.now() - t0) / 1000)} s`; if (pl && pl.textContent!.trim()) pr.hidden = true; planObs?.disconnect(); } };
      planObs = new MutationObserver(fin); planObs.observe(host, { childList: true, subtree: true, characterData: true });
    });
  } catch (e) { el.innerHTML += `<div class="nz-nota">No se pudo abrir el planificador: ${esc(String((e as any)?.message ?? e))}</div>`; }
}

// ---------------------------------------------------------------- stepper del panel lateral
const S = () => N()?.S;
const fins = (): FinVista[] => S()?.fins ?? [];
function habilitado(p: Paso) {
  if (p === '' || p === 'diagnostico') return true;
  if (p === 'plan') return !!sel;
  if (!modo) return false;
  if (preparando && p !== 'encargo') return false;
  if (p === 'netear' && (N()?.S?.ifcPendiente || N()?.S?.ifcError)) return false;   // F10: con un IFC por ubicar o inválido, el único Netear es el de la tarjeta
  if (p === 'comparar' || p === 'validar') return fins().length > 0;
  return true;
}
let firma = '';
const hayIfc = () => modo === 'optimizar' && !!(S()?.ifcPendiente || S()?.ifcNombre || document.querySelector('.nifc'));
function sincronizar() {
  const s = S();
  if (torreOn && hayIfc()) torre(false);
  if (s && modo && paso === 'encargo' && s.vista !== 'encargo') irPaso('netear', false);  // NETEAR desde el panel de C
  const f = `${paso}|${modo}|${fins().length}|${s?.elegida}|${s?.variante}|${preparando}|${error}|${s?.ifcNombre ?? ''}`;
  if (f !== firma) { firma = f; renderCabecera(); V()?.sims?.renderEntrar?.(); if (paso === 'comparar') renderComparar(); dsRender(); }
}
export function irPaso(p: Paso, accionar = true) {
  if (!habilitado(p)) return;
  const antes = paso; paso = p; document.body.dataset.paso = p;
  $('info-panel').classList.toggle('hidden', !p);
  const n = N();
  if (accionar && n && modo) {
    if (p === 'encargo') n.acciones.vista('encargo');
    if (p === 'netear') { if (fins().length) n.acciones.vista('alternativas'); else n.netear(); }
    if (p === 'comparar' && antes !== 'comparar') fijarVariante('B');
  }
  if (p !== 'comparar') corte(null);
  if (p !== 'plan') desmontarPlan();
  torre(p === '' || p === 'diagnostico' || p === 'encargo');
  if (p !== 'diagnostico') eligiendo = false;
  document.body.classList.toggle('ds-eligiendo', eligiendo);
  syncBienv();
  render(); dsRender();
}
/** DS: «Proponer» sin modo elegido muestra solo las opciones (Reestructurar, Optimizar, Armar, Plan municipal). */
let eligiendo = false;
export function proponer() {
  if (!sel) { abrirBienvenida(); dsAyuda('Primero marca un lugar en el mapa'); return; }
  if (document.body.classList.contains('modo-explorar')) modoExplorar(false);
  if (modo) { irPaso(fins().length ? 'netear' : 'encargo'); return; }
  irPaso('diagnostico'); eligiendo = true; document.body.classList.add('ds-eligiendo'); menu(); dsRender();
}
export function explorarLugar() {
  if (document.body.classList.contains('modo-explorar')) return;
  eligiendo = false; document.body.classList.remove('ds-eligiendo');
  if (!sel) { abrirBienvenida(); return; }
  irPaso('diagnostico'); if (!modo) menu();
}
/** La torre de estratos manda en Diagnóstico; al netear y comparar se oculta para que se vea el después. */
let torreOn = true;
function torre(on: boolean) {
  const map = V()?.map; if (!map) return;
  // F12 (V5 §3): con un modelo IFC en escena la torre lo taparía: se oculta
  if (on && hayIfc()) on = false;
  torreOn = on;
  for (const id of ['col', 'col-hl', 'col-halo-glow', 'col-sub', 'col-sub-l']) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
}
function render() {
  if (!document.getElementById('nt-lado-h')) return;
  renderCabecera();
  $('nt-diag').innerHTML = ''; $('nt-cmp').innerHTML = ''; $('nt-val').innerHTML = '';
  if (paso === 'diagnostico') renderDiagnostico();
  if (paso === 'comparar') renderComparar();
  if (paso === 'validar') renderValidar();
  $('info-panel').scrollTop = 0;
}
/** Por qué un paso está deshabilitado (se dice en el title del botón). */
function porQue(p: Paso): string {
  if (habilitado(p)) return '';
  if (!modo) return 'Primero elige qué hacer aquí';
  if (preparando) return 'Construyendo la escena de tu selección…';
  return 'Primero netea y elige una alternativa';
}
/** Zonas grandes (QA2 G4): escena_viva.ts analiza solo las N manzanas centrales; se dice arriba y claro, no en un desplegable. */
function recorteH(): string {
  const c = cobertura.find((x) => x.dato === 'tamaño'); if (!c || !sel) return '';
  const m = /tenía (\d+) manzanas; se usan las (\d+)/.exec(c.detalle); if (!m) return '';
  const area = sel.zona ? ` de ${fmtArea(areaM2(sel.zona))}` : '';
  return `<div class="nx-aviso info nl-recorte" role="note"><span><b>Analizamos las ${m[2]} manzanas centrales${area}</b> (tu selección tiene ${Number(m[1]).toLocaleString('es-CL')}). Todas las cifras del panel corresponden a esas ${m[2]} manzanas, para que el motor responda en vivo.</span></div>`;
}
function renderCabecera() {
  const h = $('nt-lado-h'); if (!h) return;
  const idx = PASOS.findIndex(([p]) => p === paso);
  // F11: con un IFC neteado la cabecera habla del proyecto IFC (no del edificio del mapa que reemplaza)
  const ifcN: string | undefined = modo === 'optimizar' ? S()?.ifcNombre : undefined;
  const edIfc = ifcN ? (S()?.base?.edificios ?? []).find((x: any) => x.id === S()?.base?.ifc?.edificio_id) : null;
  const t = ifcN ? `Proyecto IFC${edIfc ? ` · ${fmtArea(edIfc.area_m2)}` : ''}` : sel ? esc(sel.titulo ?? 'Selección') : '';
  // F12 (V5 §2): título y subtítulo sin repetir el nombre; el área va en el subtítulo
  // ISS2 (#6, regla 2): un edificio lleva una sola área (la huella), sus pisos y su altura; no el área del polígono + «m² de planta»
  const subEd = sel?.edificio && sel.sub && /m² de planta/.test(sel.sub) ? (() => {
    const pr = (sel.zona as any)?.properties ?? {}; const pisos = Math.round(Number(pr.pisos ?? pr.num_floors ?? pr['building:levels']));
    const [area, ...resto] = sel.sub.split(' · ');
    return [`${area.replace(' de planta', '')} de huella`, pisos > 0 ? `${pisos} piso${pisos === 1 ? '' : 's'}` : '', ...resto].filter(Boolean).join(' · ');
  })() : '';
  const subSel = subEd || !sel ? subEd : [sel.zona ? fmtArea(areaM2(sel.zona)) : '', sel.sub && sel.sub.trim() !== (sel.titulo ?? '').trim() && !(sel.zona && /^[\d.,\s]+(km²|ha|m²)$/.test(sel.sub.trim())) ? sel.sub : ''].filter(Boolean).join(' · ');
  const sub = ifcN ? `${ifcN}${edIfc ? ` · ${Math.round(edIfc.altura_m)} m de alto${edIfc.pisos ? ` · ${edIfc.pisos} piso${edIfc.pisos === 1 ? '' : 's'}` : ''}` : ''}` : subSel;
  const kicker = paso === 'plan' ? 'Plan municipal' : modo ? ({ reestructurar: 'Reestructurar', optimizar: 'Optimizar edificio', armar: 'Armar' } as Record<Modo, string>)[modo] : 'Tu selección';
  const html = `<div class="nl-t"><div><span class="k">${kicker}</span><b title="${t}">${t}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div>
      <div class="nl-iconos">${paso !== 'plan' && modo ? '<button class="nl-ico" id="nl-ir" title="Centrar la cámara en la selección" aria-label="Centrar la cámara en la selección"><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg></button>' : ''}<button class="nl-ico" id="nl-x" title="Cerrar el panel (Esc)" aria-label="Cerrar el panel"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div></div>
    ${modo && (paso === 'encargo' || paso === 'netear') ? `<div class="nl-modo"><button class="nx-link" id="nl-q" title="Reestructurar, Optimizar o Armar">Cambiar de modo</button></div>` : ''}
    <nav class="nl-steps" aria-label="Pasos" ${paso === 'plan' ? 'hidden' : ''}>${PASOS.map(([p, nn], i) => `<button data-p="${p}" class="${p === paso ? 'on' : i < idx ? 'hecho' : ''}" ${p === paso ? 'aria-current="step"' : ''} ${habilitado(p) ? '' : `aria-disabled="true" aria-describedby="nl-por-${p}" title="${porQue(p)}"`}><i>${i < idx && habilitado(p) ? '✓' : i + 1}</i><span>${nn}</span></button>`).join('')}</nav>
    ${paso === 'plan' ? '' : `<div hidden>${PASOS.filter(([p]) => !habilitado(p)).map(([p]) => `<span id="nl-por-${p}">${porQue(p)}</span>`).join('')}</div><div class="nl-por" id="nl-por" role="status" aria-live="polite" hidden></div>`}
    ${recorteH()}
    ${preparando && sel?.ejemplo ? `<div class="nx-cargando nl-cargando" role="status"><i class="nx-spin"></i><span>Cargando la escena de ${esc(MODOS[sel.ejemplo].ej)}…</span></div>` : ''}
    ${error ? `<div class="nx-aviso error nl-error"><b>No se pudo construir la escena</b><span>${esc(error.replace(/^No se pudo construir la escena de tu selección\s*/, '').replace(/^\((.*)\)\.\s*/, '($1). '))}</span><div class="nx-acc">${modoFallido ? '<button class="nx-btn" id="nl-reintentar">Reintentar</button>' : ''}<button class="nx-btn sec" id="nl-otra">Elegir otra zona</button></div></div>` : ''}`;
  if (h.dataset.html === html) return;   // sin reconstruir si no cambió (no mueve el scroll del panel)
  h.dataset.html = html; h.innerHTML = html;
  // pasos deshabilitados (V2 1e): aria-disabled y no disabled, para que reciban foco; el porqué se ve en línea bajo el stepper
  const por = document.getElementById('nl-por');
  const decir = (txt: string) => { if (!por) return; por.textContent = txt; por.hidden = !txt; };
  h.querySelectorAll<HTMLButtonElement>('.nl-steps button').forEach((b) => {
    const dis = b.getAttribute('aria-disabled') === 'true';
    b.onclick = () => { if (dis) decir(porQue(b.dataset.p as Paso)); else irPaso(b.dataset.p as Paso); };
    if (dis) { b.onfocus = () => decir(porQue(b.dataset.p as Paso)); b.onblur = () => decir(''); }
  });
  $('nl-x').onclick = cerrarPanel;
  const q = document.getElementById('nl-q'); if (q) q.onclick = menu;
  const ir = document.getElementById('nl-ir'); if (ir) ir.onclick = () => N()?.acciones?.irEscena?.();
  const otra = document.getElementById('nl-otra'); if (otra) otra.onclick = () => { limpiar(); herramienta('poligono'); };
  const rein = document.getElementById('nl-reintentar'); if (rein) rein.onclick = () => { const mf = modoFallido; modoFallido = null; error = ''; if (mf) void accion(mf); };
}

// ---------------------------------------------------------------- Diagnóstico (línea base + capas por eje + torre)
const v = (x: any) => (x && typeof x === 'object' && 'valor' in x ? x.valor : x);
const num = (x: any) => { const y = v(x); const n = typeof y === 'object' && y ? y.media : y; return typeof n === 'number' ? n : null; };
const nf = (x: number | null, d = 0) => (x == null ? '—' : x.toLocaleString('es-CL', { maximumFractionDigits: d }));
const CONF: Record<string, string> = { medido: '●', modelado: '◐', estimado: '○' };
function cifra(val: string, u: string, l: string, src?: any) {
  if (val === '—' || /^—\//.test(val)) return '';   // F12 (V5 §2): sin dato, sin tarjeta
  const f = src && typeof src === 'object' && src.fuente ? `${CONF[src.confianza] ?? ''} Fuente: ${fuenteHumana(String(src.fuente).split(/[(,;]/)[0].trim())}` : '';
  return `<div class="nz-cifra"><div class="v">${val}${u ? `<small>${u}</small>` : ''}</div><div class="l">${l}${f ? ` <span class="nz-fi" title="${esc(f)}" style="opacity:.55;cursor:help">ⓘ</span>` : ''}</div></div>`;
}
interface Eje { id: string; n: string; color: string; re: RegExp }
const EJES: Eje[] = [
  { id: 'calor', n: 'Calor', color: '#fb923c', re: /sat_lst|clima_verano_por_comuna/i },
  { id: 'verde', n: 'Verde y copa', color: '#4ade80', re: /sat_ndvi|neteo_copa_manzana|areas_verdes_osm|arbolado_osm/i },
  { id: 'agua', n: 'Agua y napas', color: '#38bdf8', re: /napas|humedales_urbanos|prms_inundacion/i },
  { id: 'riesgos', n: 'Riesgos', color: '#f87171', re: /prms_remocion|fallas_activas|riesgos_prms_derrumbes/i },
  { id: 'acceso', n: 'Accesibilidad', color: '#a78bfa', re: /veredas_estado|cruces_uoct|parques_minvu/i },
  { id: 'transporte', n: 'Transporte', color: '#facc15', re: /tp_paradas|metro_estaciones|ciclovias/i },
  { id: 'normativa', n: 'Normativa (PRC)', color: '#e879f9', re: /zonificacion_rm_altura|prc_rm_zonificacion/i },
  { id: 'poblacion', n: 'Población y vulnerabilidad', color: '#f472b6', re: /manzanas_censo|comunas_pobreza_multi|establecimientos_salud/i },
];
const capasDe = (eje: Eje) => [...(V()?.states?.values?.() ?? [])].filter((s: any) => eje.re.test(s.def.id) && s.def.cat !== 'cielo').slice(0, 3);
/** UI3: nombre de capa corto y legible, sin cortarlo a la mitad ni dejarlo en MAYÚSCULAS. */
const corto = (t: string) => { const x = t.replace(/\s*\(.*?\)\s*/g, ' ').replace(/ — .*/, '').replace(/^(PRMS|PRC RM)\s*/, '').replace(/\s{2,}/g, ' ').trim();
  return x === x.toUpperCase() && /[A-ZÁÉÍÓÚÑ]{4}/.test(x) ? x.charAt(0) + x.slice(1).toLowerCase() : x; };
function chips(eje: Eje, extra = '') {
  const html = capasDe(eje).map((s: any) => `<button class="nz-chip ${s.visible ? 'on' : ''}" data-capa="${esc(s.def.key)}" title="${esc([s.def.nombre, s.def.fuente].filter(Boolean).join(' · '))}">${esc(corto(s.def.nombre))}</button>`).join('');
  const n = capasDe(eje).length + (extra ? 1 : 0);
  return html || extra ? `<details class="nz-capas"><summary>Ver en el mapa <span data-ui="insignia">${n}</span></summary><div class="nz-chips">${html}${extra}</div></details>` : '';
}
/** UI3: un eje con cifras muestra sus cifras y sus capas plegadas; sin cifras, va al bloque «Otras capas». */
function eje(e: Eje, cifras: string, extra = '') {
  if (!cifras) return '';
  return `<section class="nz-eje"><div class="nz-eje-h">${e.n}</div><div class="nz-cifras">${cifras}</div>${chips(e, extra)}</section>`;
}
function otrosEjes(es: Eje[], extra: (e: Eje) => string = () => '') {
  const html = es.map((e) => { const h = capasDe(e).map((s: any) => `<button class="nz-chip ${s.visible ? 'on' : ''}" data-capa="${esc(s.def.key)}" title="${esc([s.def.nombre, s.def.fuente].filter(Boolean).join(' · '))}">${esc(corto(s.def.nombre))}</button>`).join('') + extra(e);
    return h ? `<span class="nz-sub">${e.n}</span><div class="nz-chips">${h}</div>` : ''; }).join('');
  return html ? `<details class="nz-capas nz-otros"><summary>Otras capas en el mapa</summary>${html}</details>` : '';
}
let sidewalkOn = false;
function renderDiagnostico() {
  const lb = lineaBase; const E = Object.fromEntries(EJES.map((e) => [e.id, e]));
  const c = lb?.calor ?? {}, vd = lb?.verde ?? {}, p = lb?.poblacion ?? {}, vr = lb?.veredas ?? {}, v11 = lb?.veredas_estado_2011, sv = lb?.servicios ?? {};
  const malas = v11?.valor ? (v11.valor.MALO ?? 0) + (v11.valor.INEXISTENTE ?? 0) : null;
  const totalMz = v11?.valor ? Object.values(v11.valor as Record<string, number>).reduce((a, b) => a + b, 0) : null;
  const sw = `<button class="nz-chip ${sidewalkOn ? 'on' : ''}" data-sidewalk="1" title="Project Sidewalk: rebajes, obstáculos y veredas faltantes etiquetados por personas">Project Sidewalk</button>`;
  const cuerpo = lb ? [
    eje(E.calor, cifra(nf(num(c.lst_verano_c), 1), '°C', 'superficie en verano', c.lst_verano_c) + cifra(nf(num(c.albedo), 2), '', 'albedo', c.albedo)),
    eje(E.verde, cifra(nf(num(vd.copa_pct), 1), '%', 'con copa de árbol', vd.copa_pct) + cifra(nf(num(vd.verde_publico_m2_hab_400m), 1), 'm²/hab', 'verde público a 400 m', vd.verde_publico_m2_hab_400m)),
    eje(E.poblacion, cifra(nf(num(p.n_per)), '', 'personas', p.n_per) + cifra(nf(num(p.n_dificultad_mover)), '', 'con dificultad para moverse', p.n_dificultad_mover)),
    eje(E.acceso, (malas != null ? cifra(`${malas}/${totalMz}`, '', 'manzanas con vereda mala (2011)', v11) : '') + cifra(nf(num(vr.area_m2)), 'm²', 'de vereda', vr.area_m2), sw),
    eje(E.agua, cifra(nf(num(vd.impermeable_pct), 1), '%', 'suelo impermeable', vd.impermeable_pct)),
    otrosEjes([E.agua, E.transporte, E.normativa, E.riesgos].filter((e) => e.id !== 'agua' || !num(vd.impermeable_pct))),
  ].join('') : otrosEjes(EJES, (e) => (e.id === 'acceso' ? sw : ''));
  const fuentes = lb ? [c.lst_verano_c, vd.copa_pct, p.n_per, v11, vr.area_m2].filter(Boolean).map((x: any) => `<li>${CONF[x.confianza] ?? ''} Fuente: ${esc(sinJerga(fuenteHumana(x.fuente)))}${x.nota ? ` — ${esc(x.nota)}` : ''}</li>`).join('') : '';
  const ICO: Record<string, string> = { ok: '●', estimado: '○', falta: '✕' };
  const cob = cobertura.length ? `<details class="nx-det nz-cob"><summary>Cobertura de datos · ${cobertura.filter((c) => c.estado === 'ok').length} medidos, ${cobertura.filter((c) => c.estado === 'estimado').length} estimados, ${cobertura.filter((c) => c.estado === 'falta').length} faltan</summary><ul class="nx-det-c nz-lista">${cobertura.map((c) => `<li class="${esc(c.estado)}">${ICO[c.estado] ?? ''} ${esc(supuestoHumano(`${c.dato}: ${c.detalle}`) ?? `${c.dato.charAt(0).toUpperCase()}${c.dato.slice(1)}: ${sinJerga(c.detalle)}`)}</li>`).join('')}</ul></details>` : '';
  const ej = lb && aviso ? `<div class="nz-nota" style="margin-bottom:10px">Línea base de la escena de ejemplo (${esc(modo ? MODOS[modo].ej : '')}).</div>` : '';
  const s2050 = sel?.zona ? `<div class="nz-chips" style="margin:0 0 12px"><button class="nz-chip ${diag2050 ? 'on' : ''}" data-s2050="1" title="Escena base sector 2050: objetos con ID estable, tipo, fuente y confianza (clic en un objeto para su ficha)">Objetos (diagnóstico)</button></div>` : '';
  const cargandoLB = !lb && !!vivaDiag && !sel?.ejemplo ? '<div class="nx-cargando" style="margin-bottom:16px"><i class="nx-spin"></i><span>Leyendo las cifras de tu selección…</span></div>'
    : !lb && diagSinCifras && !sel?.ejemplo ? '<div class="nx-cargando" style="margin-bottom:16px"><span>No pudimos leer las cifras de esta selección (no toca manzanas con datos del Censo). Prueba con un punto o una zona más grande.</span></div>' : '';
  $('nt-diag').innerHTML = `${cabPaso('Así está hoy', 'Cifras de tu selección por tema.')}${cargandoLB}${ej}${cob}${s2050}${cuerpo}${fuentes ? `<details class="nx-det"><summary>Método y fuentes</summary><ul class="nx-det-c nz-lista">${fuentes}</ul></details>` : ''}
    ${modo ? '<div class="nx-pie"><button class="nx-btn" id="nd-enc">Encargo →</button></div>' : ''}`;
  const el = $('nt-diag');
  el.querySelectorAll<HTMLButtonElement>('[data-capa]').forEach((b) => (b.onclick = async () => {
    b.classList.add('cargando'); const on = !b.classList.contains('on');
    try { await V().toggleCapa(b.dataset.capa, on); b.classList.toggle('on', on); } catch (e) { console.warn('[shell] capa', e); }
    b.classList.remove('cargando');
  }));
  el.querySelector<HTMLButtonElement>('[data-sidewalk]')?.addEventListener('click', (ev) => { sidewalkOn = !sidewalkOn; (ev.currentTarget as HTMLElement).classList.toggle('on', sidewalkOn); capaSidewalk(sidewalkOn); });
  const q = document.getElementById('nd-q'); if (q) q.onclick = proponer;
  const enc = document.getElementById('nd-enc'); if (enc) enc.onclick = () => irPaso('encargo');
  el.querySelector<HTMLButtonElement>('[data-s2050]')?.addEventListener('click', (ev) => objetosDiagnostico(ev.currentTarget as HTMLElement));
}
/** Chip "Objetos (diagnóstico)": capa de sim/sector2050/diagnostico.ts (S) sobre el corte de la selección. */
async function objetosDiagnostico(b: HTMLElement) {
  const map = V()?.map; if (!map || !sel?.zona) return;
  const d = await import('../sim/sector2050/diagnostico');
  if (diag2050) { d.quitarDiagnostico(map); diag2050 = false; b.classList.remove('on'); return; }
  b.classList.add('cargando');
  try {
    const viva = await vivaDiag?.catch(() => null);
    const corte = viva?.corte ?? await (await import('../sim/sector2050/corte')).cortar(sel.zona.geometry);
    if (corte) { d.mostrarDiagnostico(map, corte); diag2050 = true; b.classList.add('on'); }
    else $('nt-ayuda').textContent = 'Sin escena base sector 2050 para esta selección';
  } catch (e) { console.warn('[shell] diagnóstico 2050', e); }
  b.classList.remove('cargando');
}
function capaSidewalk(on: boolean) {
  const map = V()?.map; if (!map) return;
  if (!map.getSource('nt-sidewalk')) {
    if (!on) return;
    map.addSource('nt-sidewalk', { type: 'geojson', data: '/data/neteo/accesibilidad/project_sidewalk.geojson' });
    map.addLayer({ id: 'nt-sidewalk', type: 'circle', source: 'nt-sidewalk', paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 2, 17, 6],
      'circle-color': ['match', ['get', 'label_type'], 'CurbRamp', '#4ade80', 'NoCurbRamp', '#f87171', 'Obstacle', '#fbbf24', 'SurfaceProblem', '#fb923c', 'NoSidewalk', '#ef4444', '#a78bfa'],
      'circle-stroke-color': '#000', 'circle-stroke-width': 0.6, 'circle-opacity': 0.9 } });
  }
  map.setLayoutProperty('nt-sidewalk', 'visibility', on ? 'visible' : 'none');
}

// ---------------------------------------------------------------- Comparar (divisor en el mapa + tabla en el panel)
function capa() { return N()?.capa ?? null; }
function fijarVariante(vv: 'A' | 'B') {
  const b = document.querySelector<HTMLButtonElement>(`#g-ab button[data-v="${vv}"]`);
  if (b && !b.classList.contains('on')) b.click();
}
/** Divisor en espacio de pantalla (D: capa.ponerDivisor(x 0..1 | null), izquierda = antes). Sin soporte, interruptor Antes/Después. */
const soportaCorte = () => typeof capa()?.ponerDivisor === 'function';
function corte(x: number | null) {
  const c = capa();
  // el divisor corta las tres capas: NETEO (D), la malla fotorrealista (R2) y el BIM real del IFC (R2)
  for (const k of [c, (window as any).__fotorreal, N()?.capaBim]) {
    if (typeof k?.ponerDivisor === 'function') { try { k.ponerDivisor(x); } catch (e) { console.warn('[shell] divisor', e); } }
  }
}
let xSplit = 0.4;
function initSplit() {
  const asa = $('nt-asa'); const sp = $('neteo-split');
  let arr = false;
  const mover = (cx: number) => { xSplit = Math.max(0.05, Math.min(0.7, cx / innerWidth)); sp.style.left = `${xSplit * 100}%`; corte(xSplit); };
  sp.style.left = `${xSplit * 100}%`;
  asa.addEventListener('pointerdown', (e) => { arr = true; asa.setPointerCapture(e.pointerId); e.preventDefault(); });
  asa.addEventListener('pointermove', (e) => { if (arr) mover(e.clientX); });
  asa.addEventListener('pointerup', () => (arr = false));
  asa.tabIndex = 0;
  (window as any).__ntSplit = (f: number) => mover(f * innerWidth);   // DEMO: el recorrido mueve el divisor
  asa.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') mover((xSplit - 0.03) * innerWidth); if (e.key === 'ArrowRight') mover((xSplit + 0.03) * innerWidth); });
}
const SOLO_DELTA = new Set(['calor.utci_vereda_c', 'calor.dt_c', 'calor.dlst_c']);   // el evaluador las da relativas a hoy
function filasComparar(f: FinVista) {
  const pref = ['costo.capex_uf', 'calor.sombra_vereda_frac', 'calor.utci_vereda_c', 'calor.dt_c', 'carbono.neto_30a_t', 'acceso.personas',
    'acceso.vereda_mal_estado_2011', 'agua.escorrentia_invierno_m3', 'superficie.util_m2', 'programa.parque_m2', 'biodiversidad.n_especies'];
  const out: { id: string; b: number | null; p: number | null; d: number | null }[] = [];
  for (const id of pref) {
    if (!METR[id]) continue;
    const m = f.ev?.metricas?.[id];
    if (f.ev && !m) continue;                       // con evaluador completo solo se muestran sus cifras (no las del sustituto)
    const b = m ? m.base.central : f.base[id] ?? null;
    const p = m ? m.propuesta?.central ?? (m.base.central + m.delta.central) : f.sus[id] ?? null;
    if (p == null) continue;
    const d = m ? m.delta.central : b != null ? p - b : null;
    if (id !== 'costo.capex_uf' && b === 0 && p === 0) continue;
    out.push(SOLO_DELTA.has(id) ? { id, b: null, p: null, d } : { id, b, p, d });
    if (out.length >= 6) break;
  }
  return out;
}
function renderComparar() {
  const f = fins()[S()?.elegida ?? 0];
  const el = $('nt-cmp');
  $('neteo-split').classList.toggle('on', soportaCorte());
  if (!f) { el.innerHTML = `${cabPaso('Aún no hay propuesta', 'Netea y elige una alternativa para compararla con hoy.')}<div class="nx-pie"><button class="nx-btn" id="nc-volver">← Netear</button></div>`; $('nc-volver').onclick = () => irPaso('netear'); return; }
  const filas = filasComparar(f).map((r) => {
    const d = METR[r.id];
    const bien = r.d == null || r.d === 0 ? '' : (r.d > 0) === (d.mejor === 'mayor') ? 'bien' : 'mal';
    const est = f.ev?.metricas?.[r.id]?.confianza === 'estimado' ? ' <span class="chip estimado">estimado</span>' : '';
    return `<tr><td>${esc(d.n)}${est}</td><td>${fmtM(r.id, r.b)}</td><td>${fmtM(r.id, r.p)}</td><td class="d ${bien}">${fmtM(r.id, r.d, true)} <small>${esc(d.u === '%' ? 'pp' : d.u)}</small></td></tr>`;
  }).join('');
  const va = S()?.variante ?? 'B';
  el.innerHTML = `${cabPaso('Compara antes y después', soportaCorte() ? 'Arrastra el divisor del mapa: hoy a la izquierda, la propuesta a la derecha.' : 'Cambia entre hoy y la propuesta para ver la diferencia en el mapa.')}
    <div class="nc-h"><span class="k">Alternativa</span><b>${esc(f.etiqueta)}</b></div>
    ${soportaCorte() ? '' : `<div class="nc-ab" id="nc-ab" role="group" aria-label="Antes o después"><button data-v="A" class="${va === 'A' ? 'on' : ''}" aria-pressed="${va === 'A'}">Antes</button><button data-v="B" class="${va === 'B' ? 'on' : ''}" aria-pressed="${va === 'B'}">Después</button></div>`}
    <div class="nx-card nc-card"><table class="nc-tabla"><tr><th>Métrica</th><th>Hoy</th><th>Propuesta</th><th>Cambio</th></tr>${filas}</table></div>
    <div class="nc-nota">${f.ev ? 'Cifras centrales del evaluador completo; la ficha trae el rango p10–p90.' : 'Cifras del sustituto rápido.'}</div>
    <div class="nx-pie nc-acc"><button class="nx-btn" id="nc-val">Validar →</button><button class="nx-btn sec" id="nc-mirar" title="Entrar a la calle y mirar la propuesta en 3D">Mirar desde aquí</button>${(S()?.escenaRes ?? (f as any).escena)?.edificios?.some((e: any) => e.foco || e.intervenciones?.length) && modo !== 'armar' ? '<button class="nx-btn sec" id="nc-bim" title="El edificio con esta propuesta en BIM 3D realista, con materiales y carbono incorporado (zeb)">Ver en BIM 3D</button>' : ''}</div>`;
  el.querySelectorAll<HTMLButtonElement>('#nc-ab button').forEach((b) => (b.onclick = () => { fijarVariante(b.dataset.v as 'A' | 'B'); setTimeout(renderComparar, 50); }));
  $('nc-mirar').onclick = () => N()?.acciones?.mirar?.();
  // BIM 06-12: Optimizar → Ver en BIM 3D (mismo resultado, visor BIM realista con el cálculo de materiales de zeb)
  document.getElementById('nc-bim')?.addEventListener('click', () => import('../sim/zeb/neteo_bim').then((z) => z.abrirResultadoNeteo((r: string) => '/data/' + r.replace(/^\/+/, ''),
    { escena: S()?.escenaRes ?? (f as any).escena, fin: f, alternativa: f.etiqueta, map: V()?.map, alCerrar: () => document.getElementById('nc-bim')?.focus() })).catch((e) => console.error('[bim]', e)));
  $('nc-val').onclick = () => irPaso('validar');
  if (soportaCorte()) corte(xSplit);
}

// ---------------------------------------------------------------- Validar
let asambleaHTML: string | null = null, asambleaDe = '';
let normaLect: any[] | null = null;
async function cargarValidar() {
  const enc = String(S()?.encargo ?? '');
  if (asambleaDe !== enc) { asambleaDe = enc; asambleaHTML = null; }
  // los vecinos grabados son de Cerro Navia: solo se muestran con su ejemplo, nunca con otra zona (QA2)
  if (modo === 'reestructurar' && sel?.ejemplo && asambleaHTML == null) {
    asambleaHTML = '';
    try {
      const a = await import('../sim/neteo/asamblea');
      asambleaHTML = await a.asambleaDeEncargo((r: string) => '/data/' + r.replace(/^\/+/, ''), enc, S()?.elegida ?? 0);
    } catch (e) { asambleaHTML = `<div class="nz-nota">No se pudo leer la corrida grabada de What If (${esc(String((e as any)?.message ?? e))}).</div>`; }
    if (paso === 'validar') renderValidar();
  }
  if (normaLect == null && sel) {
    normaLect = [];
    const r = V()?.sims?.regs?.find((x: any) => x.mod.id === 'normativa' && x.ok);
    if (r) { try { normaLect = (await r.mod.leer(r.ctx, { tipo: 'punto', punto: sel.punto, cut: sel.cut })) ?? []; } catch { normaLect = []; } }
    if (paso === 'validar') renderValidar();
  }
}
function renderValidar() {
  const f = fins()[S()?.elegida ?? 0]; const R = S()?.R;
  const reglas: string[] = (R?.restricciones ?? []).map((r: any) => r.regla).filter(Boolean);
  const avisos: string[] = (f?.avisos ?? []).filter(avisoVisible).map((a) => supuestoHumano(a) ?? sinJerga(avisoHumano(a)));
  const n = S()?.base?.parcelas?.[0]?.normativa;
  const pasos = [
    { ok: !!n, t: `<b>Zona del plan regulador</b>${n?.zona ? ` · ${esc(String(n.zona))}` : ''}: usos y altura` },
    { ok: f?.cumple && reglas.includes('normativa'), t: '<b>Normativa</b> como restricción dura del motor' },
    { ok: f?.cumple && reglas.includes('accesibilidad_oguc_2_2_8'), t: '<b>Ruta accesible OGUC 2.2.8</b> (≥ 1,20 m) sin empeorar tramos' },
    { ok: false, av: true, t: `<b>Permiso en la DOM</b>: ${modo === 'reestructurar' ? 'obra menor en fachada y techo; BNUP para veredas' : 'permiso de edificación'}` },
  ];
  const lect = (normaLect ?? []).slice(0, 3).map((l: any) => `<li>${esc(l.etiqueta)}: <b>${esc(String(l.valor))}${l.unidad ? ' ' + esc(l.unidad) : ''}</b></li>`).join('');
  const vecinos = modo === 'reestructurar' && sel?.ejemplo
    ? (asambleaHTML || '<div class="nx-cargando"><i class="nx-spin"></i><span>Leyendo la asamblea grabada…</span></div>')
    : modo === 'reestructurar'
      ? `<div class="nz-nota"><b>La simulación de vecinos está disponible para el ejemplo de Cerro Navia.</b> Para esta zona aún no se corre en vivo: los 200 vecinos sintéticos se arman con el Censo de cada comuna y cada corrida tiene costo.</div>
         <div class="nz-nota" style="margin-top:8px">Lo que sí puedes hacer aquí: descargar la propuesta y su tabla (abajo) para llevarla a una consulta real.</div>`
      : '<div class="nz-nota">La asamblea de vecinos sintéticos (What If Chile) existe solo para Reestructurar en el ejemplo de Cerro Navia.</div>';
  $('nt-val').innerHTML = `${cabPaso('Revisa si se puede construir', 'Normativa, opinión de vecinos y archivos para llevar la propuesta.')}
    <div class="nv-card"><h4>Normativa <span>camino del permiso</span></h4>
      <ul class="nv-pasos">${pasos.map((p) => `<li class="${p.ok ? 'ok' : p.av ? 'av' : ''}">${p.t}</li>`).join('')}</ul>
      ${lect ? `<div class="nz-nota" style="margin-top:6px">En tu selección:</div><ul class="nv-lect">${lect}</ul>` : ''}
      ${avisos.length ? `<details class="nx-det"><summary>Avisos del motor<small>${avisos.length}</small></summary><ul class="nx-det-c nz-lista">${avisos.map((a) => `<li>${esc(a)}</li>`).join('')}</ul></details>` : ''}</div>
    <div class="nv-card"><h4>Vecinos <span>What If · exploración, no encuesta</span></h4>${vecinos}</div>
    <div class="nx-pie"><button class="nx-btn" id="nv-json" title="neteo-escena · JSON">↓ Descargar propuesta</button><button class="nx-btn sec" id="nv-csv" title="Base, propuesta y cambio por métrica">CSV</button></div>`;
  document.getElementById('nv-ej')?.addEventListener('click', () => ejemplo('reestructurar'));
  $('nv-json').onclick = () => descargar(`neteo-${modo}.json`, JSON.stringify(S()?.escenaRes ?? f?.escena ?? {}, null, 1), 'application/json');
  $('nv-csv').onclick = () => {
    if (!f) return;
    // las fracciones (0–1) van como fracción, no con unidad % (QA2)
    const rows = filasComparar(f).map((r) => [METR[r.id].n, r.id.endsWith('_frac') ? 'fracción (0–1)' : METR[r.id].u, r.b ?? '', r.p ?? '', r.d ?? ''].join(';'));
    descargar(`neteo-${modo}.csv`, ['metrica;unidad;base;propuesta;delta', ...rows].join('\n'), 'text/csv');
  };
  cargarValidar();
}
function descargar(nombre: string, txt: string, tipo: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: tipo })); a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
