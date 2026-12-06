// Piezas de vista comunes a Subsuelo, Bóveda, Barrio y Materia (F5a). No es un módulo (no tiene index.ts):
// - cartel en el mapa: título, una línea de qué muestra, leyenda con colores y unidades, y el valor de la selección;
// - marcador de la selección (HTML, siempre por encima del WebGL: se lee con Fotorrealista encendido);
// - modo análisis de la malla fotorrealista (la malla baja a 35 % tramado para que las capas del suelo se lean);
// - cámara: centra en la selección; si el módulo se aleja por un dato regional, botón «Volver a mi selección».
import maplibregl, { type Map as MLMap } from 'maplibre-gl';
import type { Seleccion } from '../contrato';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** Opacidad de la malla fotorrealista mientras un módulo de datos está activo. */
export const ALFA_ANALISIS = 0.35;

const duenosAnalisis = new Set<string>();
/** Modo análisis: la malla Google 3D (si está) baja a `ALFA_ANALISIS` para que las capas 2D se lean encima.
 *  Con dueño: el orden en que el núcleo apaga uno y enciende otro módulo no importa. */
export function modoAnalisis(id: string, on: boolean) {
  if (on) duenosAnalisis.add(id); else duenosAnalisis.delete(id);
  const w = window as any, si = duenosAnalisis.size > 0;
  w.__frAnalisisDeseado = si ? ALFA_ANALISIS : 1;
  w.__frModoAnalisis?.(si ? ALFA_ANALISIS : null);
}

export interface ItemLeyenda { color: string; texto: string; forma?: 'cuadro' | 'linea' | 'punto' | 'anillo' }
export interface Cartel {
  titulo: string;
  linea: string;                     // qué muestra el mapa, en una línea
  leyenda?: ItemLeyenda[];
  rampa?: { colores: string[]; marcas: string[]; titulo: string };
}

let cartelEl: HTMLDivElement | null = null;
let duenoCartel = '';
function asegurarCss() {
  if (document.getElementById('f5a-css')) return;
  const st = document.createElement('style'); st.id = 'f5a-css';
  st.textContent = `
#f5a-cartel { position: absolute; top: 104px; left: 312px; z-index: 4; width: 400px; max-width: calc(100vw - 32px);
  background: rgba(9,9,13,.9); border: 1px solid rgba(167,139,250,.35); border-radius: 10px; padding: 9px 13px 10px; color: var(--tx);
  box-shadow: 0 6px 24px rgba(0,0,0,.45); pointer-events: auto; font: 12px/1.4 var(--sans); }
#f5a-cartel .t { font: 600 11px var(--mono); letter-spacing: .14em; text-transform: uppercase; color: var(--acc); }
#f5a-cartel .l { color: var(--tx-2); margin: 2px 0 6px; }
#f5a-cartel .ley { display: flex; flex-wrap: wrap; gap: 4px 12px; font: 11px var(--mono); color: var(--tx); }
#f5a-cartel .ley i { display: inline-block; width: 11px; height: 11px; border-radius: 2px; margin-right: 5px; vertical-align: -1px; }
#f5a-cartel .ley i.linea { height: 3px; width: 14px; vertical-align: 3px; border-radius: 2px; }
#f5a-cartel .ley i.punto { border-radius: 50%; }
#f5a-cartel .ley i.anillo { border-radius: 50%; background: none !important; border: 2px solid var(--c); }
#f5a-cartel .rampa { margin-top: 4px; font: 11px var(--mono); }
#f5a-cartel .rampa .b { height: 7px; border-radius: 3px; margin: 3px 0 1px; }
#f5a-cartel .rampa .m { display: flex; justify-content: space-between; color: var(--tx-2); }
#f5a-cartel .sel { margin-top: 7px; padding-top: 6px; border-top: 1px solid var(--line); font: 12px var(--mono); color: #fff; }
#f5a-cartel .sel b { color: var(--acc); }
#f5a-cartel button { margin-top: 6px; background: rgba(167,139,250,.14); color: var(--tx); border: 1px solid rgba(167,139,250,.55);
  border-radius: 99px; padding: 3px 11px; font: 11px var(--mono); cursor: pointer; }
#f5a-cartel button:hover { background: rgba(167,139,250,.28); }
body.inmersion #f5a-cartel, body.modo-neteo #f5a-cartel, body.inmersion .f5a-pin, body.modo-neteo .f5a-pin { display: none !important; }
@media (max-width: 1100px) { #f5a-cartel { left: 50%; transform: translateX(-50%); } }
@media (max-width: 760px) { #f5a-cartel { top: auto; bottom: 46vh; font-size: 11px; width: auto; } }
.f5a-pin { pointer-events: none; display: flex; flex-direction: column; align-items: center; }
.f5a-pin .et { background: rgba(9,9,13,.92); border: 1px solid var(--acc); color: #fff; font: 11px/1.3 var(--mono); padding: 3px 8px;
  border-radius: 6px; white-space: nowrap; box-shadow: 0 2px 10px rgba(0,0,0,.5); max-width: 360px; overflow: hidden; text-overflow: ellipsis; }
.f5a-pin .et b { color: var(--acc); font-weight: 600; }
.f5a-pin .pt { width: 14px; height: 14px; border-radius: 50%; border: 3px solid #fff; background: var(--acc-2); margin-top: 3px;
  box-shadow: 0 0 0 4px rgba(167,139,250,.45), 0 0 14px rgba(167,139,250,.9); }
`;
  document.head.appendChild(st);
}

/** Muestra (o actualiza) el cartel del módulo `id` en el mapa. `sel` = texto de la selección con su valor (HTML seguro ya escapado). */
export function ponerCartel(id: string, c: Cartel, selHtml?: string, volver?: () => void, accion?: { texto: string; fn: () => void }) {
  asegurarCss();
  if (!cartelEl) { cartelEl = document.createElement('div'); cartelEl.id = 'f5a-cartel'; document.body.appendChild(cartelEl); }
  duenoCartel = id;
  const ley = (c.leyenda ?? []).map((x) => `<span><i class="${x.forma ?? 'cuadro'}" style="background:${x.color};--c:${x.color}"></i>${esc(x.texto)}</span>`).join('');
  const rampa = c.rampa ? `<div class="rampa"><span style="color:var(--tx-2)">${esc(c.rampa.titulo)}</span>
    <div class="b" style="background:linear-gradient(90deg,${c.rampa.colores.join(',')})"></div>
    <div class="m">${c.rampa.marcas.map((m) => `<span>${esc(m)}</span>`).join('')}</div></div>` : '';
  cartelEl.innerHTML = `<div class="t">${esc(c.titulo)}</div><div class="l">${esc(c.linea)}</div>
    ${ley ? `<div class="ley">${ley}</div>` : ''}${rampa}
    ${selHtml ? `<div class="sel">${selHtml}</div>` : ''}${accion ? `<button type="button" data-accion>${esc(accion.texto)}</button> ` : ''}${volver ? '<button type="button" data-volver>⌖ Volver a mi selección</button>' : ''}`;
  const ba = cartelEl.querySelector<HTMLButtonElement>('[data-accion]'); if (ba && accion) ba.onclick = accion.fn;
  const b = cartelEl.querySelector<HTMLButtonElement>('[data-volver]'); if (b && volver) b.onclick = volver;
  cartelEl.classList.remove('hidden');
}
export function quitarCartel(id: string) {
  if (cartelEl && duenoCartel === id) { cartelEl.remove(); cartelEl = null; duenoCartel = ''; }
}

const pines = new Map<string, maplibregl.Marker>();
/** Marcador de la selección con una etiqueta (HTML seguro). Uno por módulo. */
export function marcarSeleccion(id: string, map: MLMap, punto: [number, number], etiquetaHtml: string) {
  asegurarCss();
  let m = pines.get(id);
  if (!m) {
    const el = document.createElement('div'); el.className = 'f5a-pin';
    m = new maplibregl.Marker({ element: el, anchor: 'bottom' });
    pines.set(id, m);
  }
  m.getElement().innerHTML = `<div class="et">${etiquetaHtml}</div><div class="pt"></div>`;
  m.setLngLat(punto).addTo(map);
}
export function quitarMarca(id: string) { pines.get(id)?.remove(); pines.delete(id); }

/** Centra la vista en la selección si quedó fuera de pantalla o fuera de [zMin, zMax]. Nunca aleja más de lo necesario. */
export function centrarEn(map: MLMap, sel: Seleccion, zMin: number, zMax: number) {
  const z = map.getZoom();
  const p = map.project(sel.punto as any), c = map.getCanvas();
  const w = c.clientWidth, h = c.clientHeight;
  const dentro = p.x > w * 0.3 && p.x < w * 0.75 && p.y > h * 0.2 && p.y < h * 0.85;
  if (dentro && z >= zMin && z <= zMax) return;
  map.easeTo({ center: sel.punto, zoom: Math.min(zMax, Math.max(zMin, z)), duration: 900 });
}

/** Nombre corto de la selección para el cartel. */
export function nombreSel(sel: Seleccion): string {
  const ed = (sel.zona as any)?.properties?._edificio;
  if (sel.tipo === 'proyecto') return 'Tu proyecto';
  if (ed) return 'Tu edificio';
  if (sel.tipo === 'zona') return 'Tu zona';
  return 'Tu punto';
}

/** Altura (m) de un edificio seleccionado, si viene en la zona. */
export function alturaSel(sel: Seleccion): number | null {
  if (sel.proyecto) return sel.proyecto.altura;
  const p: any = (sel.zona as any)?.properties ?? {};
  for (const k of ['altura', 'height', 'h', 'altura_m', 'render_height']) if (Number.isFinite(Number(p[k])) && Number(p[k]) > 0) return Number(p[k]);
  return null;
}
