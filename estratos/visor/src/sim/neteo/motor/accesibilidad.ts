// NETEO · accesibilidad universal como restricción dura (M3, PLAN §4). Umbrales del art. 2.2.8 OGUC vigente (DS 30/2023),
// leídos de data/neteo/accesibilidad/reglas.json (agente H, `resumen_umbral`); si no están, los de PLAN §4 (mismos números).
// Qué impone: (ACC-01) ningún elemento NUEVO en la vereda deja < 1,20 m libres — si no cabe, el árbol va a una oreja en la
// calzada (solo si las calles son mutables) o no va, y la ficha dice por qué; (ACC-02) un árbol EXISTENTE puede dejar 0,90 m;
// (ACC-04) todo árbol nuevo en vereda lleva alcorque a nivel con rejilla ≤ 1,5 cm y suelo estructural; (ACC-06) el pavimento
// permeable en la franja accesible solo es continuo o adoquín drenante a junta cerrada (nunca adocésped ni maicillo).
// NETEO diseña según la norma; no audita lo existente ("ausencia de dato no es ausencia de accesibilidad").
import type { EscenaNeteo, P, VegetacionNeteo } from './tipos';

export interface Umbrales {
  anchoMin: number;            // ACC-01 ruta en vereda (m)
  anchoExcepcional: number;    // ACC-02 con árbol existente (m)
  alturaLibre: number;         // ACC-03 (m)
  rejillaMaxCm: number;        // ACC-04
  superficies: string[];       // ACC-06
  alcorque: number;            // ancho que ocupa un alcorque a nivel en la vereda (m): 1,0 (supuesto de diseño, alcorque 1,0 × 1,0)
}
export const UMBRALES_DEFECTO: Umbrales = { anchoMin: 1.2, anchoExcepcional: 0.9, alturaLibre: 2.1, rejillaMaxCm: 1.5, superficies: ['hormigon', 'asfalto', 'adoquin_junta_cerrada', 'pavimento_drenante_continuo', 'baldosa'], alcorque: 1.0 };
let U: Umbrales = { ...UMBRALES_DEFECTO };
export const umbrales = () => U;

export function configurarAccesibilidad(reglas: any) {
  const r = reglas?.resumen_umbral; if (!r) return;
  U = { ...U, anchoMin: r.ruta_vereda_ancho_min_m ?? U.anchoMin, anchoExcepcional: r.ruta_vereda_ancho_excepcional_min_m ?? U.anchoExcepcional,
    alturaLibre: r.altura_libre_min_m ?? U.alturaLibre, rejillaMaxCm: r.separacion_rejillas_alcorques_max_cm ?? U.rejillaMaxCm, superficies: r.superficie_ruta ?? U.superficies };
}
export async function cargarReglasAcceso(url = '/data/neteo/accesibilidad/reglas.json') {
  const r = await fetch(url); if (!r.ok) throw new Error(`reglas de accesibilidad ${r.status}`); const j = await r.json(); configurarAccesibilidad(j); return j;
}

export interface Ubicacion { ubicacion: 'vereda' | 'oreja' | null; libre_m: number; regla: string; motivo: string }
/** Dónde puede ir un árbol nuevo en una vereda de `ancho` m (ACC-01/02/04). */
export function ubicarArbol(ancho: number, callesMutables: boolean, existente = false): Ubicacion {
  const libre = ancho - U.alcorque; const min = existente ? U.anchoExcepcional : U.anchoMin;
  if (libre >= min - 1e-9) return { ubicacion: 'vereda', libre_m: +libre.toFixed(2), regla: existente ? 'ACC-02' : 'ACC-01, ACC-04', motivo: `deja ${libre.toFixed(2)} m libres (≥ ${min} m); alcorque a nivel con rejilla ≤ ${U.rejillaMaxCm} cm y suelo estructural` };
  if (callesMutables) return { ubicacion: 'oreja', libre_m: +ancho.toFixed(2), regla: 'ACC-01', motivo: `en la vereda de ${ancho.toFixed(2)} m quedarían ${libre.toFixed(2)} m (< ${min} m): va en una oreja en la calzada` };
  return { ubicacion: null, libre_m: +ancho.toFixed(2), regla: 'ACC-01', motivo: `vereda de ${ancho.toFixed(2)} m: un árbol dejaría ${libre.toFixed(2)} m (< ${min} m) y las calles no se tocan; esta cuadra no admite árboles sin quitar estacionamiento` };
}
/** ¿La calle admite árboles nuevos (en vereda o en oreja)? Lo usa reparar() para no contar árboles imposibles. */
export const admiteArbol = (ancho: number, callesMutables: boolean) => ubicarArbol(ancho, callesMutables).ubicacion != null;

const distSeg = (p: P, a: P, b: P) => { const dx = b[0] - a[0], dy = b[1] - a[1]; const L2 = dx * dx + dy * dy; const t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0; return { d: Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy), nx: -dy / Math.sqrt(L2 || 1), ny: dx / Math.sqrt(L2 || 1) }; };

/**
 * Aplica las reglas duras sobre la escena materializada (materializar() la llama al final). Árboles nuevos en vereda:
 * se quedan, se mueven a oreja o se quitan, y cada uno guarda la regla. Pavimento permeable en calle: tipo continuo (ACC-06).
 * Devuelve los avisos para el panel y el número de tramos que quedarían bajo el mínimo (debe ser 0).
 */
export function aplicarAccesibilidad(esc: EscenaNeteo, anchoDe: (calle: string) => number, callesMutables: boolean): { avisos: string[]; quitados: number; movidos: number; empeorados: number } {
  const avisos: string[] = []; let quitados = 0, movidos = 0;
  const porCalle = new Map<string, string>();
  const veg: VegetacionNeteo[] = [];
  for (const v of esc.vegetacion ?? []) {
    if (v.existente || v.ubicacion !== 'vereda') { veg.push(v); continue; }
    const ancho = anchoDe(v.calle ?? '');
    const u = ubicarArbol(ancho, callesMutables);
    if (u.ubicacion === 'vereda') { v.regla = `${v.regla ?? ''}; ${u.regla}: ${u.motivo}`.replace(/^; /, ''); veg.push(v); continue; }
    if (u.ubicacion === 'oreja') { movidos++; v.ubicacion = 'oreja'; v.regla = `${u.regla}: ${u.motivo}`; veg.push(v); }
    else quitados++;
    if (!porCalle.has(v.calle ?? '')) porCalle.set(v.calle ?? '', u.motivo);
  }
  esc.vegetacion = veg;
  for (const [calle, motivo] of porCalle) avisos.push(`${calle || 'calle'}: ${motivo}`);
  for (const s of esc.superficies ?? []) if (s.tipo === 'pavimento_permeable_calle') { s.en_ruta_accesible = true; (s as any).pavimento = 'pavimento_drenante_continuo'; (s as any).regla = 'ACC-06: firme, estable y antideslizante (sin adocésped ni maicillo en la franja accesible)'; }
  if (quitados) avisos.push(`${quitados} árboles no se pusieron para no dejar la vereda bajo ${U.anchoMin} m libres (OGUC 2.2.8, DS 30/2023)`);
  if (movidos) avisos.push(`${movidos} árboles van en orejas en la calzada para dejar ${U.anchoMin} m libres en la vereda`);
  return { avisos, quitados, movidos, empeorados: contarEmpeorados(esc, anchoDe) };
}

/** Elementos nuevos en vereda que dejan menos del mínimo (ACC-01) o superficies no firmes en la ruta (ACC-06). Debe dar 0. */
export function contarEmpeorados(esc: EscenaNeteo, anchoDe: (calle: string) => number): number {
  let n = 0;
  for (const v of esc.vegetacion ?? []) if (!v.existente && v.ubicacion === 'vereda' && anchoDe(v.calle ?? '') - U.alcorque < U.anchoMin - 1e-9) n++;
  for (const s of esc.superficies ?? []) if (s.en_ruta_accesible && /adocesped|maicillo|grava/.test(String((s as any).pavimento ?? s.tipo))) n++;
  return n;
}

// ---------- paquetes de ruta (H: data/neteo/accesibilidad/paquetes_<escena>.json) ----------
export interface ResumenAcceso { origen: string; destinos: { id: string; destino: string; largo_m: number; dentro_de_umbral: boolean; obras: number; costo_clp: number; personas: Record<string, number> }[]; nota: string }
/** Resumen de los paquetes del origen `escena` (las manzanas de la escena) para la ficha: quién gana qué ruta y con cuántas obras. */
export function resumenPaquetes(paq: any, origen = 'escena'): ResumenAcceso {
  const lista = (paq?.paquetes ?? []).filter((x: any) => String(x.id).startsWith(`p_${origen}_`));
  return { origen, nota: paq?.nota_evidencia ?? '', destinos: lista.map((x: any) => ({ id: x.id, destino: String(x.id).split('_').pop(), largo_m: x.largo_m, dentro_de_umbral: x.dentro_de_umbral, obras: (x.obras ?? []).length, costo_clp: x.costo_clp, personas: x.personas })) };
}

/** Fracción de la ruta (LineString en lon/lat) en sombra a las 15:00 del 21-ene, con la función de sombra de sombra.ts. */
export function muestrearRuta(coords: [number, number][], aLocal: (lon: number, lat: number) => P, paso = 5): P[] {
  const out: P[] = []; const loc = coords.map(c => aLocal(c[0], c[1]));
  for (let i = 0; i < loc.length - 1; i++) { const a = loc[i], b = loc[i + 1]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 0; s < L; s += paso) out.push([a[0] + ((b[0] - a[0]) * s) / L, a[1] + ((b[1] - a[1]) * s) / L]); }
  return out;
}
void distSeg;
