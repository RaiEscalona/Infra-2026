// Sistema común de leyenda y explicación para los módulos de «Explorar datos» (F5b, compartido con F5a).
//
// Uso desde un módulo (en activar(ctx, true) y cada vez que cambia lo que muestra el mapa):
//   import { leyenda, tooltip, num } from '../../leyenda';
//   leyenda({ titulo: 'Altura máxima permitida', explica: 'Cada zona del plan regulador, coloreada por …',
//             seleccion: { etiqueta: 'Tu punto', valor: '25 m', color: '#f59e0b' },
//             escala: { colores: [...], min: '0 m', max: '60+ m', marca: 0.4 } });
//   const off = tooltip(map, ['mi-capa'], (f) => `<b>${f.properties.nombre}</b>`);   // y off() al desactivar
// El núcleo (sim-core.activar) llama leyenda(null) y analisis(false) al cambiar de módulo: no quedan leyendas huérfanas.
//
// Fotorrealista: la malla de Google tapa las capas 2D del suelo desde z ≥ 15. `analisis(true)` baja la malla a un tramado
// (window.__frModoAnalisis de render/fotorreal.ts, F5a) para leer los datos a través de ella. La leyenda muestra el interruptor
// «Ver datos a través de la malla» solo cuando el Fotorrealista está encendido.
import maplibregl from 'maplibre-gl';
import type { Map as MLMap, MapGeoJSONFeature } from 'maplibre-gl';

export interface ItemLeyenda { color: string; etiqueta: string; forma?: 'cuadro' | 'punto' | 'linea' | 'anillo'; n?: number | string; activo?: boolean }
export interface Leyenda {
  titulo: string;
  /** Una línea: qué muestra el mapa, en lenguaje de vecino. */
  explica: string;
  /** El valor de la selección, destacado antes que el contexto. */
  seleccion?: { etiqueta: string; valor: string; color?: string };
  /** Alternativa a `seleccion`: HTML ya escapado (lo usan los carteles de F5a). */
  selHtml?: string;
  items?: ItemLeyenda[];
  escala?: { colores: string[]; min: string; max: string; unidad?: string; marca?: number | null; titulo?: string; marcas?: string[] };
  nota?: string;
  /** Botones al pie (p. ej. «Volver a mi selección»). `attr` agrega un data-atributo para encontrarlo desde el módulo. */
  acciones?: { texto: string; fn: () => void; attr?: string }[];
  /** Módulo dueño: `quitarLeyenda(dueno)` solo la oculta si sigue siendo suya. */
  dueno?: string;
  /** Usa el modo análisis (malla tramada) cuando el Fotorrealista está encendido. Por defecto true. */
  sobreMalla?: boolean;
}

const fmtCL = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 1 });
/** Formato único de números (coma decimal es-CL). */
export const num = (x: number | null | undefined, d = 1): string => {
  if (x == null || !Number.isFinite(x)) return '—';
  return d === 1 ? fmtCL.format(x) : x.toLocaleString('es-CL', { maximumFractionDigits: d });
};
const esc = (s: string) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

// F9: un solo sistema de leyenda para todos los módulos (antes convivían #f5a-cartel y #leyenda-sim).
// Escritorio: tarjeta a la derecha de la lista de simulaciones. Móvil (≤ 900 px): chip «Leyenda ▾» abajo, sobre la barra
// inferior, plegado por defecto; nunca encima de la barra de herramientas, el selector de fondo ni el buscador.
const ESTILO = `
#leyenda-sim{position:absolute;left:312px;top:64px;z-index:6;width:300px;max-height:min(46vh, calc(100% - 210px));overflow:auto;background:rgba(9,9,13,.92);
  border:1px solid rgba(167,139,250,.3);border-radius:12px;padding:12px 14px;color:#e7e5ee;font:12px/1.4 Inter,system-ui,sans-serif;
  backdrop-filter:blur(10px);box-shadow:0 8px 30px rgba(0,0,0,.35);transition:opacity .25s ease-out}
#leyenda-sim.hidden{display:none}
#leyenda-sim .lg-min{float:right;margin:-4px -6px 0 8px;width:24px;height:24px;border-radius:6px;border:1px solid rgba(167,139,250,.35);background:transparent;color:#c4b5fd;font:600 13px/1 'IBM Plex Mono',monospace;cursor:pointer}
#leyenda-sim .lg-min:hover{background:rgba(167,139,250,.18)}
#leyenda-sim.plegada{max-height:none;overflow:visible;padding:8px 12px}
#leyenda-sim.plegada .lg-t{margin-bottom:0}
#leyenda-sim.plegada .lg-cuerpo > :not(.lg-t):not(.lg-sel){display:none}
#leyenda-sim.plegada .lg-sel{margin:6px 0 0}
#leyenda-sim .lg-chip{display:none}
#leyenda-sim .lg-t{font:600 10.5px 'IBM Plex Mono',monospace;letter-spacing:.14em;text-transform:uppercase;color:#c4b5fd;margin-bottom:4px}
#leyenda-sim .lg-x{color:#c9c5d4;font-size:12px;margin-bottom:8px}
#leyenda-sim .lg-sel{display:flex;align-items:baseline;justify-content:space-between;gap:8px;background:rgba(255,255,255,.05);border-radius:8px;padding:6px 8px;margin-bottom:8px;border-left:3px solid var(--c,#a78bfa)}
#leyenda-sim .lg-sel small{color:#a8a3b5;font-size:11px}#leyenda-sim .lg-sel b{font:600 15px 'IBM Plex Mono',monospace;color:#fff;text-align:right}
#leyenda-sim .lg-selh{background:rgba(255,255,255,.05);border-radius:8px;padding:6px 8px;margin:8px 0 4px;border-left:3px solid #a78bfa;font:12px 'IBM Plex Mono',monospace;color:#fff}
#leyenda-sim .lg-selh b{color:#c4b5fd}
#leyenda-sim .lg-i{display:flex;align-items:center;gap:8px;margin:3px 0;font-size:12px}
#leyenda-sim .lg-i.off{opacity:.45}#leyenda-sim .lg-i.on{font-weight:600;color:#fff}
#leyenda-sim .lg-i i{flex:none;width:12px;height:12px;border-radius:3px}
#leyenda-sim .lg-i i.punto{border-radius:50%}#leyenda-sim .lg-i i.linea{height:3px;border-radius:2px}
#leyenda-sim .lg-i i.anillo{border-radius:50%;background:none!important;border:2px solid var(--c)}
#leyenda-sim .lg-i span{flex:1}#leyenda-sim .lg-i em{font-style:normal;color:#8b8798;font:11px 'IBM Plex Mono',monospace}
#leyenda-sim .lg-esc{margin:4px 0 2px}#leyenda-sim .lg-esc .bar{position:relative;height:10px;border-radius:5px}
#leyenda-sim .lg-esc .bar b{position:absolute;top:-4px;width:3px;height:18px;margin-left:-1.5px;background:#fff;border-radius:2px;box-shadow:0 0 0 1.5px #000}
#leyenda-sim .lg-esc .ends{display:flex;justify-content:space-between;color:#a8a3b5;font:11px 'IBM Plex Mono',monospace;margin-top:3px}
#leyenda-sim .lg-n{color:#8b8798;font-size:11px;margin-top:6px}
#leyenda-sim .lg-acc button,#leyenda-sim .lg-selh button{margin:6px 6px 0 0;background:rgba(167,139,250,.14);color:#e7e5ee;border:1px solid rgba(167,139,250,.55);border-radius:99px;padding:3px 11px;font:11px 'IBM Plex Mono',monospace;cursor:pointer}
#leyenda-sim .lg-acc button:hover,#leyenda-sim .lg-selh button:hover{background:rgba(167,139,250,.28)}
#leyenda-sim label.lg-m{display:flex;gap:6px;align-items:center;margin-top:8px;color:#c9c5d4;font-size:11.5px;cursor:pointer}
body.inmersion #leyenda-sim,body.modo-neteo #leyenda-sim,body.sims-abierto #leyenda-sim{display:none!important}
@media (max-width: 900px){
  #leyenda-sim .lg-min{display:none}
  #leyenda-sim{left:12px!important;top:auto!important;right:auto;bottom:var(--ley-bottom,110px);width:auto;max-width:calc(100% - 24px);max-height:none;overflow:visible;
    padding:0;background:none;border:0;box-shadow:none;backdrop-filter:none;z-index:22;font-size:11px}
  #leyenda-sim .lg-chip{display:inline-flex;align-items:center;gap:6px;background:rgba(9,9,13,.94);color:#e7e5ee;border:1px solid rgba(167,139,250,.6);
    border-radius:99px;padding:5px 12px;font:600 11px 'IBM Plex Mono',monospace;letter-spacing:.06em;max-width:calc(100vw - 24px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}
  #leyenda-sim .lg-chip small{font-weight:400;color:#a8a3b5;overflow:hidden;text-overflow:ellipsis}
  #leyenda-sim .lg-cuerpo{display:none}
  #leyenda-sim.abierta .lg-cuerpo{display:block;width:calc(100vw - 24px);max-height:min(50vh, calc(100vh - var(--ley-bottom,110px) - 190px));overflow:auto;margin-bottom:6px;
    background:rgba(9,9,13,.96);border:1px solid rgba(167,139,250,.35);border-radius:12px;padding:10px 12px;box-shadow:0 8px 30px rgba(0,0,0,.5)}
  body.con-leyenda #info-panel{bottom:calc(var(--ley-bottom,110px) + 38px)!important;max-height:min(42vh, calc(100vh - var(--ley-bottom,110px) - 230px))!important}
}
.tt-sim .maplibregl-popup-content{background:rgba(9,9,13,.94);color:#e7e5ee;border-radius:8px;padding:7px 10px;font:12px/1.4 Inter,system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.4)}
.tt-sim .maplibregl-popup-tip{display:none}.tt-sim b{color:#fff}.tt-sim small{color:#a8a3b5}`;

let el: HTMLDivElement | null = null;
let quiereMalla = true;
let ultima: Leyenda | null = null;
let dueno = '';
let abiertaMovil = false;
// Jean: la leyenda tapaba gran parte de la vista y no se podía quitar → en PC se pliega con «–» (queda título + valor de la
// selección) y el estado se recuerda entre módulos y visitas.
let plegadaPC = (() => { try { return localStorage.getItem('neteo.leyenda.plegada') === '1'; } catch { return false; } })();
const esMovil = () => innerWidth <= 900;
function asegurar() {
  if (el) return el;
  const st = document.createElement('style'); st.textContent = ESTILO; document.head.appendChild(st);
  el = document.createElement('div'); el.id = 'leyenda-sim'; el.className = 'hidden';
  el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Leyenda del mapa');
  // en body (no en #map): así queda sobre el panel de Sondaje cuando se despliega en móvil
  document.body.appendChild(el);
  addEventListener('resize', () => { if (ultima) ubicar(); });
  return el;
}

/** ¿Está encendido el Fotorrealista? */
export const fotorrealOn = () => !!document.querySelector('#btn-foto.on, #basemap-seg button[data-base=foto].on, #basemap-seg button.on#btn-foto');

/** Opacidad de la malla fotorrealista mientras un módulo de datos está activo. */
export const ALFA_ANALISIS = 0.35;
const duenosAnalisis = new Set<string>();
/** Modo análisis con dueño: la malla Google 3D (si está) baja a `ALFA_ANALISIS` mientras algún módulo lo pida
 *  (window.__frModoAnalisis de render/fotorreal.ts). El orden en que el núcleo apaga uno y enciende otro no importa. */
export function modoAnalisis(id: string, on: boolean) {
  if (on) duenosAnalisis.add(id); else duenosAnalisis.delete(id);
  const w = window as any, si = duenosAnalisis.size > 0 && quiereMalla;
  w.__frAnalisisDeseado = si ? ALFA_ANALISIS : 1;
  try { w.__frModoAnalisis?.(si ? ALFA_ANALISIS : null); } catch { /* sin fotorrealista */ }
}
/** Modo análisis pedido por la leyenda (módulos sin modoAnalisis propio). */
export function analisis(on: boolean) { modoAnalisis('_leyenda', on); }

/** Posición: escritorio junto a la lista de simulaciones; móvil sobre la barra inferior (variable --ley-bottom). */
function ubicar() {
  const d = el; if (!d) return;
  if (esMovil()) {
    d.style.left = ''; d.style.top = '';
    const gb = document.getElementById('globalbar')?.getBoundingClientRect();
    const mapa = (document.getElementById('map') ?? document.body).getBoundingClientRect();
    const libre = gb && gb.height > 0 ? Math.round(mapa.bottom - gb.top + 8) : 40;
    document.body.style.setProperty('--ley-bottom', `${libre}px`);
    return;
  }
  const lp = document.getElementById('layers-panel')?.getBoundingClientRect();
  if (lp && lp.width > 0) { d.style.left = `${Math.round(lp.right + 12)}px`; d.style.top = `${Math.round(Math.max(64, lp.top))}px`; }
  else { d.style.left = ''; d.style.top = ''; }
}

/** Muestra (o con null, oculta) la leyenda flotante del módulo protagonista. */
export function leyenda(cfg: Leyenda | null) {
  const nuevoDueno = cfg?.dueno ?? '';
  if (!cfg || nuevoDueno !== dueno || cfg.titulo !== ultima?.titulo) abiertaMovil = abiertaMovil && !!cfg && nuevoDueno === dueno;
  ultima = cfg; dueno = nuevoDueno;
  const d = asegurar();
  if (!cfg) { d.classList.add('hidden'); d.innerHTML = ''; document.body.classList.remove('con-leyenda'); analisis(false); return; }
  const usaMalla = cfg.sobreMalla !== false;
  const foto = fotorrealOn();
  analisis(usaMalla);
  const sel = cfg.seleccion ? `<div class="lg-sel" style="--c:${cfg.seleccion.color ?? '#a78bfa'}"><small>${esc(cfg.seleccion.etiqueta)}</small><b>${esc(cfg.seleccion.valor)}</b></div>` : '';
  const items = (cfg.items ?? []).map((i) => `<div class="lg-i${i.activo === true ? ' on' : i.activo === false ? ' off' : ''}"><i class="${i.forma ?? 'cuadro'}" style="background:${i.color};--c:${i.color}"></i><span>${esc(i.etiqueta)}</span>${i.n != null ? `<em>${esc(typeof i.n === 'number' ? num(i.n, 0) : i.n)}</em>` : ''}</div>`).join('');
  let escala = '';
  if (cfg.escala) {
    const e = cfg.escala; const grad = `linear-gradient(90deg,${e.colores.join(',')})`;
    const ends = e.marcas?.length ? e.marcas.map((m) => `<span>${esc(m)}</span>`).join('') : `<span>${esc(e.min)}</span>${e.unidad ? `<span>${esc(e.unidad)}</span>` : ''}<span>${esc(e.max)}</span>`;
    escala = `<div class="lg-esc">${e.titulo ? `<div class="lg-x" style="margin:0 0 4px">${esc(e.titulo)}</div>` : ''}<div class="bar" style="background:${grad}">${e.marca != null ? `<b style="left:${Math.max(0, Math.min(1, e.marca)) * 100}%" title="tu selección"></b>` : ''}</div>
      <div class="ends">${ends}</div></div>`;
  }
  const malla = usaMalla && foto ? `<label class="lg-m"><input type="checkbox" id="lg-malla" ${quiereMalla ? 'checked' : ''}> Ver los datos a través de la malla 3D</label>` : '';
  const acc = cfg.acciones?.length ? `<div class="lg-acc">${cfg.acciones.map((a, k) => `<button type="button" data-k="${k}"${a.attr ? ` data-${a.attr}` : ''}>${esc(a.texto)}</button>`).join('')}</div>` : '';
  const selH = cfg.selHtml ? `<div class="lg-selh">${cfg.selHtml}</div>` : '';
  const chipTxt = cfg.seleccion ? `${cfg.seleccion.valor}` : '';
  d.innerHTML = `<div class="lg-cuerpo"><div class="lg-t"><button type="button" class="lg-min" aria-label="${plegadaPC ? 'Mostrar leyenda' : 'Minimizar leyenda'}" title="${plegadaPC ? 'Mostrar leyenda' : 'Minimizar leyenda'}">${plegadaPC ? '+' : '–'}</button>${esc(cfg.titulo)}</div><div class="lg-x">${esc(cfg.explica)}</div>${sel}${items}${escala}${selH}${cfg.nota ? `<div class="lg-n">${esc(cfg.nota)}</div>` : ''}${acc}${malla}</div>`
    + `<button type="button" class="lg-chip" aria-expanded="${abiertaMovil}">Leyenda ${abiertaMovil ? '▴' : '▾'}${chipTxt ? ` <small>· ${esc(chipTxt)}</small>` : ''}</button>`;
  d.classList.remove('hidden'); d.classList.toggle('abierta', abiertaMovil); d.classList.toggle('plegada', plegadaPC && !esMovil());
  document.body.classList.add('con-leyenda');
  ubicar();
  const chip = d.querySelector<HTMLButtonElement>('.lg-chip');
  if (chip) chip.onclick = () => { abiertaMovil = !abiertaMovil; d.classList.toggle('abierta', abiertaMovil); chip.setAttribute('aria-expanded', String(abiertaMovil)); chip.firstChild!.textContent = `Leyenda ${abiertaMovil ? "▴" : "▾"} `; };
  const min = d.querySelector<HTMLButtonElement>('.lg-min');
  if (min) min.onclick = () => { plegadaPC = !plegadaPC; try { localStorage.setItem('neteo.leyenda.plegada', plegadaPC ? '1' : '0'); } catch { /* */ } leyenda(ultima); };
  d.querySelectorAll<HTMLButtonElement>('.lg-acc button').forEach((b) => { const a = cfg.acciones![Number(b.dataset.k)]; b.onclick = () => a.fn(); });
  const cb = d.querySelector<HTMLInputElement>('#lg-malla');
  if (cb) cb.onchange = () => { quiereMalla = cb.checked; modoAnalisis('_refresco', false); };
}
// F9: leyenda base de los módulos que no ponen una propia (NETEO en Explorar). Solo aparece si el módulo no puso la suya.
const POR_DEFECTO: Record<string, Leyenda> = {
  neteo: { dueno: 'neteo', sobreMalla: false, titulo: 'NETEO · antes y después',
    explica: 'La propuesta para tu selección: qué obras se hacen (árboles, techos, fachadas, calles) y cómo netea carbono, calor, agua y acceso con la plata disponible.',
    items: [{ color: '#3ddc84', etiqueta: 'Obra nueva (se agrega)' }, { color: '#4fa3ff', etiqueta: 'Mejora de lo existente' }, { color: '#ff5d5d', etiqueta: 'Se retira' },
      { color: '#a78bfa', etiqueta: 'Tu selección (contorno lila)', forma: 'linea' }],
    nota: 'Usa Antes / Después en la barra de abajo para comparar, y el año para ver cuándo se ejecuta cada obra. El panel de la derecha explica el porqué.' },
};
export function leyendaPorDefecto(id: string) { const cfg = POR_DEFECTO[id]; if (cfg && !ultima) leyenda(cfg); }
/** Oculta la leyenda solo si sigue siendo del módulo `id` (el que entra ya pudo poner la suya). */
export function quitarLeyenda(id: string) { if (ultima && dueno === id) leyenda(null); }
/** Re-dibuja la última leyenda (p. ej. al encender/apagar el Fotorrealista). */
export const refrescarLeyenda = () => { if (ultima) leyenda(ultima); };
// el botón de fondo cambia: el interruptor de la malla aparece o desaparece
queueMicrotask(() => document.getElementById('basemap-seg')?.addEventListener('click', () => setTimeout(refrescarLeyenda, 50)));

/** Tooltip al pasar el mouse sobre las capas dadas. Devuelve la función para quitarlo. */
export function tooltip(map: MLMap, capas: string[], html: (f: MapGeoJSONFeature) => string | null): () => void {
  const pop = new maplibregl.Popup({ closeButton: false, closeOnClick: false, className: 'tt-sim', offset: 12, maxWidth: '280px' });
  let encima = false;
  const mover = (e: maplibregl.MapMouseEvent) => {
    const ids = capas.filter((c) => map.getLayer(c) && map.getLayoutProperty(c, 'visibility') !== 'none');
    const f = ids.length ? map.queryRenderedFeatures(e.point, { layers: ids })[0] : undefined;
    const h = f ? html(f) : null;
    if (!h) { if (encima) { pop.remove(); map.getCanvas().style.cursor = ''; encima = false; } return; }
    encima = true; map.getCanvas().style.cursor = 'pointer';
    pop.setLngLat(e.lngLat).setHTML(h); if (!pop.isOpen()) pop.addTo(map);
  };
  const salir = () => { pop.remove(); encima = false; map.getCanvas().style.cursor = ''; };
  map.on('mousemove', mover); map.getCanvas().addEventListener('mouseleave', salir);
  return () => { map.off('mousemove', mover); map.getCanvas().removeEventListener('mouseleave', salir); salir(); };
}
