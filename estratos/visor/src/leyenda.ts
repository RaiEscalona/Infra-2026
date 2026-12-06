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

export interface ItemLeyenda { color: string; etiqueta: string; forma?: 'cuadro' | 'punto' | 'linea'; n?: number | string; activo?: boolean }
export interface Leyenda {
  titulo: string;
  /** Una línea: qué muestra el mapa, en lenguaje de vecino. */
  explica: string;
  /** El valor de la selección, destacado antes que el contexto. */
  seleccion?: { etiqueta: string; valor: string; color?: string };
  items?: ItemLeyenda[];
  escala?: { colores: string[]; min: string; max: string; unidad?: string; marca?: number | null; titulo?: string };
  nota?: string;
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

const ESTILO = `
#leyenda-sim{position:absolute;left:312px;top:64px;z-index:6;width:262px;max-height:calc(100% - 210px);overflow:auto;background:rgba(9,9,13,.92);
  border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:12px 14px;color:#e7e5ee;font:12px/1.4 Inter,system-ui,sans-serif;
  backdrop-filter:blur(10px);box-shadow:0 8px 30px rgba(0,0,0,.35);transition:opacity .25s ease-out}
#leyenda-sim.hidden{display:none}
#leyenda-sim .lg-t{font:600 10.5px 'IBM Plex Mono',monospace;letter-spacing:.14em;text-transform:uppercase;color:#a8a3b5;margin-bottom:4px}
#leyenda-sim .lg-x{color:#c9c5d4;font-size:12px;margin-bottom:8px}
#leyenda-sim .lg-sel{display:flex;align-items:baseline;justify-content:space-between;gap:8px;background:rgba(255,255,255,.05);border-radius:8px;padding:6px 8px;margin-bottom:8px;border-left:3px solid var(--c,#a78bfa)}
#leyenda-sim .lg-sel small{color:#a8a3b5;font-size:11px}#leyenda-sim .lg-sel b{font:600 15px 'IBM Plex Mono',monospace;color:#fff;text-align:right}
#leyenda-sim .lg-i{display:flex;align-items:center;gap:8px;margin:3px 0;font-size:12px}
#leyenda-sim .lg-i.off{opacity:.45}#leyenda-sim .lg-i.on{font-weight:600;color:#fff}
#leyenda-sim .lg-i i{flex:none;width:12px;height:12px;border-radius:3px}
#leyenda-sim .lg-i i.punto{border-radius:50%}#leyenda-sim .lg-i i.linea{height:3px;border-radius:2px}
#leyenda-sim .lg-i span{flex:1}#leyenda-sim .lg-i em{font-style:normal;color:#8b8798;font:11px 'IBM Plex Mono',monospace}
#leyenda-sim .lg-esc{margin:4px 0 2px}#leyenda-sim .lg-esc .bar{position:relative;height:10px;border-radius:5px}
#leyenda-sim .lg-esc .bar b{position:absolute;top:-4px;width:3px;height:18px;margin-left:-1.5px;background:#fff;border-radius:2px;box-shadow:0 0 0 1.5px #000}
#leyenda-sim .lg-esc .ends{display:flex;justify-content:space-between;color:#a8a3b5;font:11px 'IBM Plex Mono',monospace;margin-top:3px}
#leyenda-sim .lg-n{color:#8b8798;font-size:11px;margin-top:6px}
#leyenda-sim label.lg-m{display:flex;gap:6px;align-items:center;margin-top:8px;color:#c9c5d4;font-size:11.5px;cursor:pointer}
@media (max-width: 900px){#leyenda-sim{left:12px;right:auto;bottom:auto;top:110px;width:220px;max-height:40vh;font-size:11px;padding:8px 10px}}
.tt-sim .maplibregl-popup-content{background:rgba(9,9,13,.94);color:#e7e5ee;border-radius:8px;padding:7px 10px;font:12px/1.4 Inter,system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.4)}
.tt-sim .maplibregl-popup-tip{display:none}.tt-sim b{color:#fff}.tt-sim small{color:#a8a3b5}`;

let el: HTMLDivElement | null = null;
let quiereMalla = true;
let ultima: Leyenda | null = null;
function asegurar() {
  if (el) return el;
  const st = document.createElement('style'); st.textContent = ESTILO; document.head.appendChild(st);
  el = document.createElement('div'); el.id = 'leyenda-sim'; el.className = 'hidden';
  el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Leyenda del mapa');
  (document.getElementById('map') ?? document.body).appendChild(el);
  return el;
}

/** ¿Está encendido el Fotorrealista? */
export const fotorrealOn = () => !!document.querySelector('#btn-foto.on, #basemap-seg button[data-base=foto].on, #basemap-seg button.on#btn-foto');

/** Modo análisis: baja la malla fotorrealista a un tramado para leer las capas del suelo. */
export function analisis(on: boolean) {
  try { (window as any).__frModoAnalisis?.(on ? 0.3 : null); } catch { /* sin fotorrealista */ }
}

/** Muestra (o con null, oculta) la leyenda flotante del módulo protagonista. */
export function leyenda(cfg: Leyenda | null) {
  ultima = cfg;
  const d = asegurar();
  if (!cfg) { d.classList.add('hidden'); d.innerHTML = ''; analisis(false); return; }
  const usaMalla = cfg.sobreMalla !== false;
  const foto = fotorrealOn();
  analisis(usaMalla && quiereMalla);
  const sel = cfg.seleccion ? `<div class="lg-sel" style="--c:${cfg.seleccion.color ?? '#a78bfa'}"><small>${esc(cfg.seleccion.etiqueta)}</small><b>${esc(cfg.seleccion.valor)}</b></div>` : '';
  const items = (cfg.items ?? []).map((i) => `<div class="lg-i${i.activo === true ? ' on' : i.activo === false ? ' off' : ''}"><i class="${i.forma ?? 'cuadro'}" style="background:${i.color}"></i><span>${esc(i.etiqueta)}</span>${i.n != null ? `<em>${esc(typeof i.n === 'number' ? num(i.n, 0) : i.n)}</em>` : ''}</div>`).join('');
  let escala = '';
  if (cfg.escala) {
    const e = cfg.escala; const grad = `linear-gradient(90deg,${e.colores.join(',')})`;
    escala = `<div class="lg-esc">${e.titulo ? `<div class="lg-x" style="margin:0 0 4px">${esc(e.titulo)}</div>` : ''}<div class="bar" style="background:${grad}">${e.marca != null ? `<b style="left:${Math.max(0, Math.min(1, e.marca)) * 100}%" title="tu selección"></b>` : ''}</div>
      <div class="ends"><span>${esc(e.min)}</span>${e.unidad ? `<span>${esc(e.unidad)}</span>` : ''}<span>${esc(e.max)}</span></div></div>`;
  }
  const malla = usaMalla && foto ? `<label class="lg-m"><input type="checkbox" id="lg-malla" ${quiereMalla ? 'checked' : ''}> Ver los datos a través de la malla 3D</label>` : '';
  d.innerHTML = `<div class="lg-t">${esc(cfg.titulo)}</div><div class="lg-x">${esc(cfg.explica)}</div>${sel}${items}${escala}${cfg.nota ? `<div class="lg-n">${esc(cfg.nota)}</div>` : ''}${malla}`;
  d.classList.remove('hidden');
  // al lado de la lista de simulaciones (su ancho cambia con el shell)
  const lp = document.getElementById('layers-panel')?.getBoundingClientRect();
  if (lp && lp.width > 0 && innerWidth > 900) { d.style.left = `${Math.round(lp.right + 12)}px`; d.style.top = `${Math.round(Math.max(64, lp.top))}px`; }
  else { d.style.left = ''; d.style.top = ''; }
  const cb = d.querySelector<HTMLInputElement>('#lg-malla');
  if (cb) cb.onchange = () => { quiereMalla = cb.checked; analisis(quiereMalla); };
}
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
