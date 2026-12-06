// NETEO · V4 "Por qué está aquí": clic en un árbol, techo o fachada de la propuesta → tarjeta con lo que la regla del motor
// registró (tipo, especie, ubicación, regla). No agrega razones que el motor no haya dicho. Dueño: agente C · visor.
import maplibregl, { type Map as MLMap, type MapMouseEvent } from 'maplibre-gl';
import type { EscenaNeteo, P } from './motor/tipos';
import { esc } from '../../datalayers';

// ---------------------------------------------------------------- UTM 19S (EPSG:32719) → lon/lat (Snyder 1987, serie de Krüger)
export function utm19sALonlat(E: number, N: number): [number, number] {
  const a = 6378137, f = 1 / 298.257223563, k0 = 0.9996, e2 = f * (2 - f), ep2 = e2 / (1 - e2);
  const x = E - 500000, y = N - 10000000, lon0 = -69 * Math.PI / 180;
  const M = y / k0, mu = M / (a * (1 - e2 / 4 - 3 * e2 * e2 / 64 - 5 * e2 ** 3 / 256));
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const p1 = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 * e1 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + (151 * e1 ** 3 / 96) * Math.sin(6 * mu);
  const C1 = ep2 * Math.cos(p1) ** 2, T1 = Math.tan(p1) ** 2, N1 = a / Math.sqrt(1 - e2 * Math.sin(p1) ** 2);
  const R1 = a * (1 - e2) / (1 - e2 * Math.sin(p1) ** 2) ** 1.5, D = x / (N1 * k0);
  const lat = p1 - (N1 * Math.tan(p1) / R1) * (D * D / 2 - (5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * ep2) * D ** 4 / 24 + (61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * ep2 - 3 * C1 * C1) * D ** 6 / 720);
  const lon = lon0 + (D - (1 + 2 * T1 + C1) * D ** 3 / 6 + (5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * ep2 + 24 * T1 * T1) * D ** 5 / 120) / Math.cos(p1);
  return [lon * 180 / Math.PI, lat * 180 / Math.PI];
}
export const aLonlat = (e: EscenaNeteo) => (p: P) => utm19sALonlat(e.origen.origen_utm[0] + p[0], e.origen.origen_utm[1] + p[1]);

function dentro(p: [number, number], r: [number, number][]) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c; }
  return c;
}

// ---------------------------------------------------------------- estado
let escena: EscenaNeteo | null = null;
let base: EscenaNeteo | null = null;
let enlazado = false;
let popup: maplibregl.Popup | null = null;
let habilitado = true;
export const habilitarPorque = (on: boolean) => { habilitado = on; if (!on) popup?.remove(); };

const UBIC: Record<string, string> = { vereda: 'en la vereda, dejando ≥ 1,20 m libres', oreja: 'en una oreja de la calzada', bandejon: 'en el bandejón', predio: 'dentro del predio' };
const tx = (s: string) => s.replace(/_/g, ' ');

function tarjeta(titulo: string, filas: [string, string][], regla?: string): string {
  return `<div class="ne-porque"><div class="mono ne-k">POR QUÉ ESTÁ AQUÍ</div><b>${esc(titulo)}</b>
    <ul>${filas.map(([k, v]) => `<li><span>${esc(k)}</span>${esc(v)}</li>`).join('')}</ul>
    <div class="ne-regla">${regla ? `Regla: ${esc(regla)}` : 'El motor no registró la regla de este objeto.'}</div></div>`;
}

function alClic(map: MLMap, ev: MapMouseEvent) {
  if (!habilitado || !escena || document.body.classList.contains('inmersion')) return;
  const ll = aLonlat(escena);
  const px = ev.point;
  // 1) vegetación: la más cercana en pantalla a menos de 14 px
  let mejor: { d: number; i: number } | null = null;
  (escena.vegetacion ?? []).forEach((v, i) => {
    const q = map.project(ll(v.pos) as [number, number]); const d = Math.hypot(q.x - px.x, q.y - px.y);
    if (d < 14 && (!mejor || d < mejor.d)) mejor = { d, i };
  });
  let html = '';
  if (mejor) {
    const v = escena.vegetacion![(mejor as { i: number }).i];
    html = tarjeta(v.especie ?? tx(v.tipo), [['Tipo', tx(v.tipo)], ['Altura adulta', `${v.altura_m} m`], ...(v.ubicacion ? [['Dónde', UBIC[v.ubicacion] ?? v.ubicacion] as [string, string]] : []), ...(v.calle ? [['Calle', v.calle] as [string, string]] : [])], v.regla);
  } else {
    // 2) edificio: techo y fachadas intervenidas
    const p = [ev.lngLat.lng, ev.lngLat.lat] as [number, number];
    const ed = (escena.edificios ?? []).find((e) => e.huella?.[0] && dentro(p, e.huella[0].map((q) => ll(q))));
    if (!ed) return;
    const antes = base?.edificios.find((b) => b.id === ed.id);
    const ints = ed.intervenciones ?? [];
    if (!ints.length && !(ed.fachadas ?? []).length && !ed.nuevo) return;
    const fach = [...new Set((ed.fachadas ?? []).map((f) => `${tx(f.tipo)} (${f.orientacion})`))].join(', ');
    const filas: [string, string][] = [];
    if (ed.techo?.tipo) filas.push(['Techo', `${tx(antes?.techo?.tipo ?? 'actual')} → ${tx(ed.techo.tipo)}${ed.techo.area_m2 ? ` · ${Math.round(ed.techo.area_m2)} m²` : ''}`]);
    if (ed.techo?.factor_sombra != null) filas.push(['Sol que llega al techo', `${Math.round(ed.techo.factor_sombra * 100)} %`]);
    if (fach) filas.push(['Fachadas', fach]);
    if (ed.nuevo) filas.push(['Pieza', 'nueva, del programa']);
    if ((ed as any).altura_estimada || ed.altura_fuente) filas.push(['Altura', `${ed.altura_m} m${(ed as any).altura_estimada ? ' (estimada)' : ''}`]);
    const reglas = [...new Set(ints.map((i) => i.regla).filter(Boolean))].join(' · ');
    html = tarjeta(ed.nuevo ? 'Pieza nueva' : 'Edificio existente intervenido', filas, reglas || undefined);
  }
  popup?.remove();
  popup = new maplibregl.Popup({ closeButton: true, maxWidth: '280px', className: 'ne-popup' }).setLngLat(ev.lngLat).setHTML(html).addTo(map);
}

/** Conecta la tarjeta a la propuesta materializada que se ve en el mapa. */
export function activarPorque(map: MLMap, e: EscenaNeteo, b: EscenaNeteo | null, _data?: (r: string) => string) {
  escena = e; base = b; habilitado = true;
  if (!enlazado) { enlazado = true; map.on('click', (ev) => alClic(map, ev)); }
}
