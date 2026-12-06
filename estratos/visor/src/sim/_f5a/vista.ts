// Piezas de vista comunes a Subsuelo, Bóveda, Barrio y Materia (F5a). No es un módulo (no tiene index.ts):
// - cartel en el mapa: título, una línea de qué muestra, leyenda con colores y unidades, y el valor de la selección;
// - marcador de la selección (HTML, siempre por encima del WebGL: se lee con Fotorrealista encendido);
// - modo análisis de la malla fotorrealista (la malla baja a 35 % tramado para que las capas del suelo se lean);
// - cámara: centra en la selección; si el módulo se aleja por un dato regional, botón «Volver a mi selección».
import maplibregl, { type Map as MLMap } from 'maplibre-gl';
import type { Seleccion } from '../contrato';
import { leyenda, quitarLeyenda } from '../../leyenda';

// F9: el modo análisis y la leyenda viven en ../../leyenda (un solo sistema para todos los módulos); aquí quedan los alias.
export { modoAnalisis, ALFA_ANALISIS } from '../../leyenda';

export interface ItemLeyenda { color: string; texto: string; forma?: 'cuadro' | 'linea' | 'punto' | 'anillo' }
export interface Cartel {
  titulo: string;
  linea: string;                     // qué muestra el mapa, en una línea
  leyenda?: ItemLeyenda[];
  rampa?: { colores: string[]; marcas: string[]; titulo: string };
}

function asegurarCss() {
  if (document.getElementById('f5a-css')) return;
  const st = document.createElement('style'); st.id = 'f5a-css';
  st.textContent = `
body.inmersion .f5a-pin, body.modo-neteo .f5a-pin { display: none !important; }
.f5a-pin { pointer-events: none; display: flex; flex-direction: column; align-items: center; }
.f5a-pin .et { background: rgba(9,9,13,.92); border: 1px solid var(--acc); color: #fff; font: 11px/1.3 var(--mono); padding: 3px 8px;
  border-radius: 6px; white-space: nowrap; box-shadow: 0 2px 10px rgba(0,0,0,.5); max-width: 360px; overflow: hidden; text-overflow: ellipsis; }
.f5a-pin .et b { color: var(--acc); font-weight: 600; }
.f5a-pin .pt { width: 14px; height: 14px; border-radius: 50%; border: 3px solid #fff; background: var(--acc-2); margin-top: 3px;
  box-shadow: 0 0 0 4px rgba(167,139,250,.45), 0 0 14px rgba(167,139,250,.9); }
`;
  document.head.appendChild(st);
}

/** Muestra (o actualiza) la leyenda del módulo `id` con el sistema común. `selHtml` = texto de la selección con su valor (HTML ya escapado). */
export function ponerCartel(id: string, c: Cartel, selHtml?: string, volver?: () => void, accion?: { texto: string; fn: () => void }) {
  const acciones: { texto: string; fn: () => void; attr?: string }[] = [];
  if (accion) acciones.push({ texto: accion.texto, fn: accion.fn, attr: 'accion' });
  if (volver) acciones.push({ texto: '⌖ Volver a mi selección', fn: volver, attr: 'volver' });
  leyenda({
    dueno: id, titulo: c.titulo, explica: c.linea, selHtml,
    items: (c.leyenda ?? []).map((x) => ({ color: x.color, etiqueta: x.texto, forma: x.forma })),
    escala: c.rampa ? { colores: c.rampa.colores, min: c.rampa.marcas[0] ?? '', max: c.rampa.marcas[c.rampa.marcas.length - 1] ?? '', marcas: c.rampa.marcas, titulo: c.rampa.titulo } : undefined,
    acciones,
  });
}
export function quitarCartel(id: string) { quitarLeyenda(id); }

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
