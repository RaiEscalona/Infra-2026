// NETEO · motor (portado de scripts/neteo/prototipo/motor.ts al visor, esquema neteo-restricciones/0.2).
// preparar → genoma → reparar (duras: mutable, rangos, igualdad con tolerancia, relativas a una referencia, programa)
// → sustituto (coeficientes simples, microsegundos) → aptitud (objetivos con dir y peso, normalizados contra la base)
// → MAP-Elites 8×8 + Pareto sobre los objetivos elegidos (máx. 4) → materializar (escena + buffers para Three.js).
// Puro y sin DOM: corre en el Web Worker (worker.ts) y en Node para las pruebas (scripts/neteo/pruebas/).
import type {
  VegetacionNeteo, CalleNeteo, DisponerPrograma, EscenaNeteo, GenomaPrograma, IdObjetivo, MetricasResumen, MetricasSustituto, Objetivo, P,
  PiezaColocada, ResultadoPrograma, RestriccionesNeteo,
} from './tipos';
import { STRIDE } from './tipos';
import { cota, violaciones, cargaTechoMax, quitarEnHumedales, type Refs } from './restricciones';
import { aplicarAccesibilidad, ubicarArbol } from './accesibilidad';
import { accesoDe, accesoPara, paquetesObligatorios, completarOSoltar, ajustarAPresupuesto, evaluarBits, greedyPaquetes, type Acceso } from './acceso';

export interface Coef { [k: string]: any }

// ---------- utilidades geométricas (metros locales) ----------
export const area = (r: P[]) => { let s = 0; for (let i = 0; i < r.length - 1; i++) s += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return s / 2; };
export function puntoEnPoligono(p: P, r: P[]) {
  let dentro = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}
/** RNG reproducible (mulberry32), idéntico al del prototipo. */
export function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const largoEje = (eje: P[]) => { let l = 0; for (let i = 0; i < eje.length - 1; i++) l += Math.hypot(eje[i + 1][0] - eje[i][0], eje[i + 1][1] - eje[i][1]); return l; };

// ---------- preparación ----------
export type Orient = 'N' | 'O' | 'E' | 'S';
export interface Arista { a: P; b: P; largo: number; orient: Orient; medianera: boolean; zDesde?: number }   // zDesde: desde dónde la cara queda expuesta (sobre el vecino)
export interface EdificioPrep {
  id: string; altura: number; areaTecho: number; aristas: Arista[]; fachadaUtil: Record<Orient, number>; anillo: P[];
  areaHuella: number; m2Util: number;
  visib?: Record<Orient, number>;   // foco: cuánto se ve cada orientación (largo × ancho de la calle o espacio público al frente)
  aptoPV: boolean; aptoVerde: boolean;   // de techo.apto_pv / apto_techo_verde de la escena (B); por defecto true
  factorSombra: number;      // 0..1 sobre el PV del techo (sombra.ts, M2); 1 = sin descontar
  slot?: boolean;            // ranura de pieza del programa (modo 3): se llena por genoma
}
export interface CallePrep { id: string; nombre: string; eje: P[]; largo: number; clase: string; anchoVereda: number; anchoFuente: string }
export interface Prep {
  edificios: EdificioPrep[]; areaManzana: number; areaLibre: number; anilloManzana: P[];
  anillosParcelas: P[][];   // todas las parcelas de la escena (m1 tiene 6 manzanas)
  callesPeatonales: { id: string; nombre: string; eje: P[]; largo: number; ancho: number }[];   // solo las que admiten árboles nuevos (M3)
  callesSinArbol: { nombre: string; motivo: string }[];
  callesLocales: { id: string; nombre: string; eje: P[]; largo: number; ancho: number; calzada: number }[];   // veredas de calles locales (solo con calles mutables)          // peatonales donde un árbol dejaría < 1,20 m libres
  soloVereda?: boolean;   // F11: árboles en veredas sin tocar calzadas (sin orejas ni pavimento de calle)
  calles: CallePrep[]; m2Vereda: number; nSlots: number; nExistentes: number;
  acceso: Acceso | null;   // paquetes de ruta (M4) de la escena, si H los publicó
  foco: number[];          // índices de los edificios seleccionados (Edificio → Optimizar); vacío = toda la escena
}

/** Ancho de vereda supuesto por clase de calle cuando no hay dato (marcado `estimado`). */
export const ANCHO_PASEO_SUPUESTO = 6;
/** Ancho de calzada supuesto por clase (m), el mismo de sombra.ts; para ubicar árboles en vereda u oreja. */
export const CALZADA_SUPUESTA: Record<string, number> = { tertiary: 8, residential: 7, living_street: 5, unclassified: 7 };
export const ANCHO_VEREDA_SUPUESTO: Record<string, number> = { primary: 3, secondary: 2.5, tertiary: 2, residential: 1.8, living_street: 1.5, unclassified: 1.8, service: 1.2 };

function prepEdificio(id: string, huella: P[], altura: number, areaM2: number, pisos: number | undefined, otros: P[][], k: number, alturasOtros?: number[]): EdificioPrep {
  let r: P[] = huella;
  if (area(r) < 0) r = [...r].reverse();
  const aristas: Arista[] = []; const fu = { N: 0, O: 0, E: 0, S: 0 };
  for (let i = 0; i < r.length - 1; i++) {
    const a = r[i], b = r[i + 1]; const dx = b[0] - a[0], dy = b[1] - a[1]; const largo = Math.hypot(dx, dy);
    if (largo < 1) continue;
    const nx = dy / largo, ny = -dx / largo;
    const ang = (Math.atan2(nx, ny) * 180) / Math.PI;
    const orient: Orient = ang > -45 && ang <= 45 ? 'N' : ang > 45 && ang <= 135 ? 'E' : ang < -45 && ang >= -135 ? 'O' : 'S';
    const m: P = [(a[0] + b[0]) / 2 + nx * 1.5, (a[1] + b[1]) / 2 + ny * 1.5];
    const jv = otros.findIndex((o, j) => j !== k && puntoEnPoligono(m, o)); const medianera = jv >= 0;
    // con alturas de los vecinos (edificio foco): la parte de la medianera que sobresale del vecino es fachada expuesta
    const zDesde = medianera ? (alturasOtros ? Math.max(4, alturasOtros[jv] ?? altura) : altura) : 4;
    const expuesta = medianera && alturasOtros && altura - zDesde > 3;
    aristas.push({ a, b, largo, orient, medianera: medianera && !expuesta, zDesde });
    if (!medianera || expuesta) fu[orient] += largo * Math.max(0, altura - zDesde);
  }
  const np = pisos ?? Math.max(1, Math.round(altura / 3));
  return { id, altura, areaTecho: areaM2 * 0.75, aristas, fachadaUtil: fu, anillo: r, areaHuella: areaM2, m2Util: areaM2 * np * 0.85, factorSombra: 1, aptoPV: true, aptoVerde: true };
}

/** Veredas de calles locales donde caben árboles nuevos. Con «calles» mutables: todas (en vereda si quedan 1,20 m libres, si no en
 *  oreja en la calzada). F11: con solo «arboles_vereda» (encargo por defecto de Reestructurar en vivo) la calzada no se toca, así que
 *  entran solo las veredas que dejan 1,20 m libres con alcorque (ACC-01); las demás quedan en callesSinArbol con su motivo. */
function callesLocalesDe(escena: EscenaNeteo, R: RestriccionesNeteo | undefined, sinArbol: { nombre: string; motivo: string }[]) {
  const calles = !!R?.mutable.includes('calles'), vereda = !!R?.mutable.includes('arboles_vereda');
  if (!calles && !vereda) return [];
  const L = escena.calles.filter(c => CALZADA_SUPUESTA[c.clase] != null && largoEje(c.eje) > 5).map(c => ({ id: c.id, nombre: c.nombre || c.id, eje: c.eje, largo: largoEje(c.eje), ancho: c.ancho_vereda_m ?? ANCHO_VEREDA_SUPUESTO[c.clase] ?? 1.8, calzada: CALZADA_SUPUESTA[c.clase] }));
  if (calles) return L;
  const vistos = new Set<string>();
  return L.filter(c => { const u = ubicarArbol(c.ancho, false); if (!u.ubicacion && c.nombre && !vistos.has(c.nombre) && sinArbol.length < 12) { vistos.add(c.nombre); sinArbol.push({ nombre: c.nombre, motivo: u.motivo }); } return u.ubicacion === 'vereda'; });
}

export function preparar(escena: EscenaNeteo, R?: RestriccionesNeteo): Prep {
  const anilloManzana: P[] = escena.parcelas[0].poligono[0];
  const anillos: P[][] = escena.edificios.map(e => e.huella[0]);
  const edificios = escena.edificios.map((e, k) => {
    const ep = prepEdificio(e.id, e.huella[0], e.altura_m, e.area_m2, e.pisos, anillos, k);
    const t = e.techo as any; if (t?.apto_pv === false) ep.aptoPV = false; if (t?.apto_techo_verde === false) ep.aptoVerde = false;
    return ep;
  });
  // todas las parcelas cuentan (área y suelo libre = suma); edificios fuera de parcela (en_parcela: false) son vecinos fijos
  const anillosParcelas: P[][] = escena.parcelas.map(x => x.poligono[0]);
  const areaManzana = escena.parcelas.reduce((s, x) => s + x.area_m2, 0);
  const ocupada = escena.edificios.reduce((s, e) => s + ((e as any).en_parcela === false ? 0 : e.area_m2), 0);
  // calles peatonales: el ancho libre es el de la vereda (si no hay dato, paseo de 6 m, estimado); sin calzada no hay oreja
  const callesSinArbol: { nombre: string; motivo: string }[] = [];
  const callesPeatonales = escena.calles.filter(c => c.clase === 'pedestrian' && c.nombre).map(c => ({ id: c.id, nombre: c.nombre!, eje: c.eje, largo: largoEje(c.eje), ancho: c.ancho_vereda_m ?? ANCHO_PASEO_SUPUESTO }))
    .filter(c => { const u = ubicarArbol(c.ancho, false); if (!u.ubicacion) callesSinArbol.push({ nombre: c.nombre, motivo: u.motivo }); return u.ubicacion != null; });
  const calles: CallePrep[] = escena.calles.map((c: CalleNeteo) => ({
    id: c.id, nombre: c.nombre ?? '', eje: c.eje, largo: largoEje(c.eje), clase: c.clase,
    anchoVereda: c.ancho_vereda_m ?? ANCHO_VEREDA_SUPUESTO[c.clase] ?? 0, anchoFuente: c.ancho_vereda_m != null ? (c.ancho_vereda_fuente ?? 'osm') : 'estimado',
  }));
  // m² de vereda (dos lados) de las calles vehiculares: referencia "repavimentar igual que antes"
  // si la escena trae veredas medidas por B (bordes de manzana que dan a calle), mandan; si no, calles × 2 lados (estimado)
  const veredas = (escena as any).veredas as { area_m2?: number }[] | undefined;
  const m2Vereda = veredas?.length ? veredas.reduce((s, v) => s + (v.area_m2 ?? 0), 0) : calles.reduce((s, c) => s + (ANCHO_VEREDA_SUPUESTO[c.clase] != null || c.anchoFuente !== 'estimado' ? c.largo * c.anchoVereda * 2 : 0), 0);
  // modo 3: ranuras para las piezas del programa (las llena reparar() con disponerPrograma)
  const nSlots = R?.mutable.includes('programa') ? (R.programa ?? []).filter(x => x.pieza !== 'parque').reduce((s, x) => s + x.cantidad, 0) : 0;
  const nExistentes = edificios.length;
  for (let i = 0; i < nSlots; i++) edificios.push({ id: `slot-${i}`, altura: 0, areaTecho: 0, aristas: [], fachadaUtil: { N: 0, O: 0, E: 0, S: 0 }, anillo: [], areaHuella: 0, m2Util: 0, factorSombra: 1, aptoPV: true, aptoVerde: true, slot: true });
  const foco = resolverFoco(escena, R);
  const alturas = escena.edificios.map(e => e.altura_m);
  for (const i of foco) { const e = escena.edificios[i]; const ep = prepEdificio(e.id, e.huella[0], e.altura_m, e.area_m2, e.pisos, anillos, i, alturas); ep.aptoPV = edificios[i].aptoPV; ep.aptoVerde = edificios[i].aptoVerde; ep.visib = visibilidad(ep, escena); edificios[i] = ep; }
  return { foco, edificios, areaManzana, areaLibre: Math.max(0, areaManzana - ocupada), anilloManzana, anillosParcelas, callesPeatonales, callesSinArbol, callesLocales: callesLocalesDe(escena, R, callesSinArbol), soloVereda: !!R && !R.mutable.includes('calles') && R.mutable.includes('arboles_vereda'), acceso: R?.paquetes_acceso === false ? null : accesoPara(accesoDe(escena), !R || R.mutable.includes('calles')), calles, m2Vereda, nSlots, nExistentes };
}

/** Índices de los edificios foco: por id, o el que contiene el punto lon/lat (si ninguno, el de centroide más cercano a ≤ 25 m). */
export function resolverFoco(escena: EscenaNeteo, R?: RestriccionesNeteo): number[] {
  const f = R?.foco; if (!f) return [];
  if (f.edificios?.length) { const s = new Set(f.edificios); return escena.edificios.map((e, i) => (s.has(e.id) ? i : -1)).filter(i => i >= 0); }
  if (f.lonlat && escena.origen?.lonlat) {
    const o = escena.origen.lonlat; const kx = 111320 * Math.cos((o[1] * Math.PI) / 180);
    const q: P = [(f.lonlat[0] - o[0]) * kx, (f.lonlat[1] - o[1]) * 110540];
    const dentro = escena.edificios.findIndex(e => puntoEnPoligono(q, e.huella[0]));
    if (dentro >= 0) return [dentro];
    let best = -1, bd = 25; escena.edificios.forEach((e, i) => { const r = e.huella[0]; let x = 0, y = 0; for (const v of r) { x += v[0]; y += v[1]; } const d = Math.hypot(x / r.length - q[0], y / r.length - q[1]); if (d < bd) { bd = d; best = i; } });
    return best >= 0 ? [best] : [];
  }
  return [];
}

/** Ancho típico (m) del espacio al frente según la clase de calle: lo que hace visible una cara desde la calle o el espacio público. */
const ANCHO_FRENTE: Record<string, number> = { primary: 24, trunk: 24, secondary: 18, tertiary: 14, pedestrian: 14, residential: 10, living_street: 8, unclassified: 10, service: 6, footway: 6 };
const distPunto = (q: P, a: P, b: P) => { const dx = b[0] - a[0], dy = b[1] - a[1]; const L2 = dx * dx + dy * dy || 1; const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L2)); return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy); };
/** Visibilidad por orientación: Σ largo × ancho del frente (calle más cercana a ≤ 30 m delante de la cara, o plaza/parque); caras a patio o a vecino pegado ≈ 1. */
export function visibilidad(e: EdificioPrep, escena: EscenaNeteo): Record<Orient, number> {
  const v = { N: 0, O: 0, E: 0, S: 0 };
  for (const ar of e.aristas) {
    if (ar.medianera) continue;
    const nx = (ar.b[1] - ar.a[1]) / ar.largo, ny = -(ar.b[0] - ar.a[0]) / ar.largo; const m: P = [(ar.a[0] + ar.b[0]) / 2, (ar.a[1] + ar.b[1]) / 2];
    let w = 1;
    for (const d of [6, 12, 20, 30]) {
      const q: P = [m[0] + nx * d, m[1] + ny * d];
      const c = escena.calles.find(cl => cl.eje.some((pt, k) => k < cl.eje.length - 1 && distPunto(q, pt, cl.eje[k + 1]) < 4));
      if (c) { w = ANCHO_FRENTE[c.clase] ?? 6; break; }
      if ((escena.superficies ?? []).some(sf => sf.poligono && puntoEnPoligono(q, sf.poligono[0]))) { w = 16; break; }
      if (escena.edificios.some(o => puntoEnPoligono(q, o.huella[0]))) break;   // vecino delante: poco visible
    }
    v[ar.orient] += ar.largo * w;
  }
  return v;
}
/** Mínimo visible de fachadas del foco: las 2 orientaciones con más fachada expuesta, ≥ 9 m de altura cubierta (3 pisos). */
export function minimoFachadas(e: EdificioPrep, fo: { fach: { t: number; f: number }[] }, C: Coef, tercio = true) {
  const O = ['N', 'O', 'E', 'S'] as const; const fmin = [0, 0, 0, 0];
  const cand = [0, 1, 2, 3].filter(k => e.fachadaUtil[O[k]] > 20);
  const vis = e.visib; const ords = [...cand].sort((a, b) => (vis ? vis[O[b]] - vis[O[a]] : 0) || e.fachadaUtil[O[b]] - e.fachadaUtil[O[a]]).slice(0, 2);
  let costo = 0;
  for (const k of ords) {
    const ar = e.aristas.filter(x => x.orient === O[k] && !x.medianera); const L = ar.reduce((s, x) => s + x.largo, 0);
    const hExp = L > 0 ? e.fachadaUtil[O[k]] / L : 0;
    // F10 (V3 1c): «1/3 de la altura» es del alto total del edificio; materializar aplica la fracción sobre (altura − zDesde) de
    // cada arista (zócalo de 4 m o el techo del vecino), así que la fracción mínima se escala por el tramo más corto de la cara
    const zMax = ar.reduce((z, x) => Math.max(z, x.zDesde ?? 4), 0); const tramo = Math.max(1e-6, e.altura - zMax);
    const fTercio = tercio ? Math.min(1, e.altura / 3 / tramo) : 0;
    fmin[k] = hExp > 0 ? Math.min(1, Math.max(fTercio, 9 / Math.min(hExp, tramo))) : 0;
    const tipo = fo.fach[k].t > 0 ? FACHADAS[fo.fach[k].t] : 'enredadera_cables';
    costo += e.fachadaUtil[O[k]] * fmin[k] * C.fachadas[tipo].uf_m2;
  }
  return { ords, fmin, costo, posibles: cand.length };
}

/** Tipología del mínimo de las caras visibles: brise-soleil en 1/3 de la altura; si no cabe, fachada verde; luego trepadoras;
 *  y como último recurso trepadoras en 9 m (3 pisos). */
export function tipoMinimo(pe: Prep, foco: number[], C: Coef, disponible: number): { tipo: string; tercio: boolean; costos: Record<string, number> } {
  const costos: Record<string, number> = {};
  const costoDe = (tipo: string, tercio: boolean) => foco.reduce((s0, i) => s0 + minimoFachadas(pe.edificios[i], { fach: [0, 1, 2, 3].map(() => ({ t: FACHADAS.indexOf(tipo), f: 0 })) }, C, tercio).costo, 0);
  for (const [tipo, tercio] of [['brise_jardinera', true], ['fachada_verde', true], ['enredadera_cables', true], ['enredadera_cables', false]] as const) {
    const c = costoDe(tipo, tercio); costos[`${tipo}${tercio ? '' : '_9m'}`] = c;
    if (c <= disponible * 0.999) return { tipo, tercio, costos };
  }
  return { tipo: 'enredadera_cables', tercio: false, costos };
}

// ---------- cambio de volumen (V5): terrazas en cascada o podio escalonado, superficie útil ±2 % ----------
/** Costos y carbono del cambio de volumen (con fuente): terraza ajardinada del catálogo `intervenciones.json`
 *  (edificio_terrazas_cielo 20–45 UF/m², central 32,5; edificio_podio_escalonado 8–16 UF/m², central 12; ambos `estimado`);
 *  m² reubicados (se quitan de un nivel y se rehacen arriba) a 7,34 UF/m² (MINVU Res. Ex. 2016/2025, clase B cat. 3, tabla para
 *  derechos municipales: subestima el costo real) y 167 kgCO₂e/m² de obra nueva (`ei_m2_hormigon_cl`) + 20 kg/m² de demolición. */
export const VOLUMEN = { terrazas_cascada: { uf_m2_terraza: 32.5 }, podio_escalonado: { uf_m2_terraza: 12 }, uf_m2_obra: 7.34, kg_m2_obra: 167, kg_m2_demolicion: 20 } as const;
export const TIPOS_VOLUMEN = ['ninguno', 'terrazas_cascada', 'podio_escalonado'] as const;
export interface ResultadoVolumen { tipo: 'terrazas_cascada' | 'podio_escalonado'; fr: number[]; pisos: number[]; terraza: number; reubic: number; util: number; utilOriginal: number; altura: number; costo: number; incKg: number }
export function volumenDe(e: EdificioPrep, v: { t: number; p: number } | undefined): ResultadoVolumen | null {
  if (!v || v.t <= 0 || e.anillo.length < 4) return null;
  const pisosO = Math.max(1, Math.round(e.altura / 3)); if (pisosO < 3) return null;
  const hp = e.altura / pisosO; const A = e.areaHuella; const objetivo = A * pisosO;
  const tipo = TIPOS_VOLUMEN[v.t] as 'terrazas_cascada' | 'podio_escalonado';
  let fr: number[], pisos: number[];
  if (tipo === 'terrazas_cascada') {
    const L = Math.min(pisosO, 2 + Math.floor(v.p * 3)); fr = Array.from({ length: L }, (_, k) => 1 - 0.2 * k);
    pisos = fr.map(() => Math.floor(pisosO / L)); pisos[0] += pisosO - pisos.reduce((a, b) => a + b, 0);
  } else {
    fr = [1, 0.6 - 0.15 * v.p]; const n0 = Math.max(1, Math.round(pisosO * 0.3)); pisos = [n0, pisosO - n0];
  }
  const util = () => fr.reduce((s, f, k) => s + A * f * pisos[k], 0);
  for (let g = 0; g < 60 && util() < objetivo * 0.98; g++) pisos[pisos.length - 1]++;   // lo que se quita en las terrazas sube arriba
  const u = util(); if (u > objetivo * 1.02 || u < objetivo * 0.98) return null;
  const terraza = fr.slice(0, -1).reduce((s, f, k) => s + A * (f - fr[k + 1]), 0);
  const reubic = fr.reduce((s, f, k) => s + A * (1 - f) * Math.min(pisos[k], pisosO), 0);
  const altura = pisos.reduce((a, b) => a + b, 0) * hp;
  const costo = terraza * VOLUMEN[tipo].uf_m2_terraza + reubic * VOLUMEN.uf_m2_obra;
  return { tipo, fr, pisos, terraza, reubic, util: u, utilOriginal: objetivo, altura, costo, incKg: reubic * (VOLUMEN.kg_m2_obra + VOLUMEN.kg_m2_demolicion) };
}

// ---------- genoma ----------
export const TECHOS = ['ninguno', 'techo_frio', 'techo_verde_nativo', 'techo_parque', 'solar_pv', 'biosolar'];
export const FACHADAS = ['ninguna', 'brise_jardinera', 'fachada_verde', 'enredadera_cables'];
export const SUELOS = ['miyawaki', 'jardin_lluvia', 'pavimento_permeable', 'pradera_nativa'];
export interface Genoma {
  techo: { t: number; f: number }[];
  fachada: { t: number; f: number }[];
  suelo: number[];
  calle: { arboles: number; permeable: number };
  programa?: GenomaPrograma;
  acceso?: Uint8Array;        // bitset de obras de accesibilidad (M4)
  /** genes del edificio foco (uno por foco): fachada por orientación (N, O, E, S) y cambio de volumen */
  fo?: { fach: { t: number; f: number }[]; vol: { t: number; p: number } }[];
}
export function genomaVacio(p: Prep): Genoma {
  const g: Genoma = { techo: p.edificios.map(() => ({ t: 0, f: 0 })), fachada: p.edificios.map(() => ({ t: 0, f: 0 })), suelo: SUELOS.map(() => 0), calle: { arboles: 0, permeable: 0 } };
  if (p.nSlots) g.programa = { disposicion: 0, orientacion: 0, tipologia: 0, reparto: 0, genes: new Array(p.nSlots).fill(0.5) };
  if (p.acceso) g.acceso = new Uint8Array(p.acceso.obras.length);
  if (p.foco.length) g.fo = p.foco.map(() => ({ fach: [0, 1, 2, 3].map(() => ({ t: 0, f: 0 })), vol: { t: 0, p: 0 } }));
  return g;
}
export function genomaAleatorio(p: Prep, r: () => number): Genoma {
  const g: Genoma = {
    techo: p.edificios.map(() => ({ t: Math.floor(r() * TECHOS.length), f: r() })),
    fachada: p.edificios.map(() => ({ t: Math.floor(r() * FACHADAS.length), f: r() })),
    suelo: SUELOS.map(() => r() * 0.5), calle: { arboles: r(), permeable: r() },
  };
  if (p.nSlots) g.programa = { disposicion: r(), orientacion: r(), tipologia: r(), reparto: r(), genes: Array.from({ length: p.nSlots }, () => r()) };
  if (p.foco.length) g.fo = p.foco.map(() => ({ fach: [0, 1, 2, 3].map(() => ({ t: Math.floor(r() * FACHADAS.length), f: r() })), vol: { t: r() < 0.3 ? 1 + Math.floor(r() * 2) : 0, p: r() } }));
  if (p.acceso) { const A = p.acceso; g.acceso = new Uint8Array(A.obras.length); A.paquetes.forEach(k => { if (r() < 0.15) for (const o of k.obras) g.acceso![o] = 1; }); }
  return g;
}
const clon = (g: Genoma): Genoma => {
  const h: Genoma = { techo: g.techo.map(x => ({ t: x.t, f: x.f })), fachada: g.fachada.map(x => ({ t: x.t, f: x.f })), suelo: g.suelo.slice(), calle: { arboles: g.calle.arboles, permeable: g.calle.permeable } };
  if (g.programa) h.programa = { ...g.programa, genes: g.programa.genes.slice() };
  if (g.acceso) h.acceso = g.acceso.slice();
  if (g.fo) h.fo = g.fo.map(x => ({ fach: x.fach.map(y => ({ t: y.t, f: y.f })), vol: { t: x.vol.t, p: x.vol.p } }));
  return h;
};
export function mutar(g: Genoma, p: Prep, r: () => number, tasa = 0.08): Genoma {
  const h = clon(g); const n = p.edificios.length;
  for (let i = 0; i < n; i++) {
    if (r() < tasa) h.techo[i].t = Math.floor(r() * TECHOS.length);
    if (r() < tasa) h.techo[i].f = Math.min(1, Math.max(0, h.techo[i].f + (r() - 0.5) * 0.6));
    if (r() < tasa) h.fachada[i].t = Math.floor(r() * FACHADAS.length);
    if (r() < tasa) h.fachada[i].f = Math.min(1, Math.max(0, h.fachada[i].f + (r() - 0.5) * 0.6));
  }
  for (let k = 0; k < h.suelo.length; k++) if (r() < 0.3) h.suelo[k] = Math.min(1, Math.max(0, h.suelo[k] + (r() - 0.5) * 0.4));
  if (r() < 0.3) h.calle.arboles = Math.min(1, Math.max(0, h.calle.arboles + (r() - 0.5) * 0.5));
  if (r() < 0.3) h.calle.permeable = Math.min(1, Math.max(0, h.calle.permeable + (r() - 0.5) * 0.5));
  if (h.programa && r() < 0.1) {   // solo ≤ 10 % de los hijos cambia el programa (lo caro); el resto viste las mismas piezas
    const pr = h.programa; const m = (x: number) => (r() < 0.2 ? r() : x);
    pr.disposicion = m(pr.disposicion); pr.orientacion = m(pr.orientacion); pr.tipologia = m(pr.tipologia); pr.reparto = m(pr.reparto);
    pr.genes = pr.genes.map(x => (r() < tasa ? Math.min(0.999, Math.max(0, x + (r() - 0.5) * 0.4)) : x));
  }
  if (h.fo) for (const x of h.fo) {   // genes del edificio foco: más mutación (son pocos y son lo que importa)
    for (const y of x.fach) { if (r() < 0.25) y.t = Math.floor(r() * FACHADAS.length); if (r() < 0.25) y.f = Math.min(1, Math.max(0, y.f + (r() - 0.5) * 0.6)); }
    if (r() < 0.15) x.vol.t = Math.floor(r() * TIPOS_VOLUMEN.length); if (r() < 0.2) x.vol.p = r();
  }
  if (h.acceso && p.acceso) {   // mutación por paquete (agregar o quitar la ruta completa) y por obra suelta
    const A = p.acceso;
    if (r() < 0.4 && A.paquetes.length) { const k = A.paquetes[Math.floor(r() * A.paquetes.length)]; const v = r() < 0.6 ? 1 : 0; for (const o of k.obras) h.acceso[o] = v; }
    for (let i = 0; i < h.acceso.length; i++) if (r() < 0.01) h.acceso[i] ^= 1;
  }
  return h;
}
export function cruzar(a: Genoma, b: Genoma, r: () => number): Genoma {
  const h = clon(a);
  for (let i = 0; i < h.techo.length; i++) { if (r() < 0.5) h.techo[i] = { ...b.techo[i] }; if (r() < 0.5) h.fachada[i] = { ...b.fachada[i] }; }
  if (r() < 0.5) h.suelo = [...b.suelo]; if (r() < 0.5) h.calle = { ...b.calle };
  if (h.programa && b.programa && r() < 0.5) h.programa = structuredClone(b.programa);
  if (h.acceso && b.acceso && r() < 0.5) h.acceso = b.acceso.slice();
  if (h.fo && b.fo && r() < 0.5) h.fo = clon(b).fo;
  return h;
}

// ---------- programa (modo 3): lo implementa A2 en programa.ts; el Worker lo registra si existe ----------
let disponer: DisponerPrograma | null = null;
export function registrarPrograma(fn: DisponerPrograma | null) { disponer = fn; }
export const programaRegistrado = () => disponer != null;
/** Prep dinámico de cada genoma con programa (las piezas cambian de forma con el genoma). */
const prepDin = new WeakMap<Genoma, { p: Prep; res: ResultadoPrograma }>();
export const prepDe = (g: Genoma, p: Prep) => prepDin.get(g)?.p ?? p;
export const programaDe = (g: Genoma) => prepDin.get(g)?.res;

function aplicarPrograma(h: Genoma, p: Prep, R: RestriccionesNeteo, escena: EscenaNeteo): { ok: boolean; motivo?: string } {
  if (!p.nSlots && !(R.programa ?? []).some(x => x.pieza === 'parque')) return { ok: true };
  if (!disponer) return { ok: false, motivo: 'el módulo de programa (programa.ts) aún no está disponible' };
  const par = escena.parcelas[0];
  const clave = h.programa ? `${h.programa.disposicion},${h.programa.orientacion},${h.programa.tipologia},${h.programa.reparto},${h.programa.genes.join(',')}` : '';
  const enCache = cacheProg.get(clave);
  if (enCache && enCache.R === R && enCache.esc === escena) { if (!enCache.res.ok) return { ok: false, motivo: enCache.res.avisos[0] ?? enCache.res.rechazadas?.[0]?.motivo ?? 'el programa no cabe' }; prepDin.set(h, { p: enCache.p, res: enCache.res }); return { ok: true }; }
  const res = disponer({ poligono: par.poligono[0], normativa: par.normativa, calles: escena.calles }, R.programa ?? [], h.programa ?? { disposicion: 0, orientacion: 0, tipologia: 0, reparto: 0, genes: [] });
  if (!res.ok) { guardarProg(clave, { R, esc: escena, res, p }); return { ok: false, motivo: res.avisos[0] ?? res.rechazadas?.[0]?.motivo ?? 'el programa no cabe' }; }
  const p2: Prep = { ...p, edificios: p.edificios.slice(0, p.nExistentes) };
  const huellas = res.piezas.filter(x => x.pieza !== 'parque').map(x => cerrar(x.huella));
  res.piezas.filter(x => x.pieza !== 'parque').forEach((pz: PiezaColocada, j) => {
    const e = prepEdificio(pz.id, huellas[j], pz.altura_m, Math.abs(area(huellas[j])), pz.pisos, huellas, j);
    e.m2Util = pz.m2_util; e.areaTecho = pz.techo_m2; p2.edificios.push(e);
  });
  while (p2.edificios.length < p.edificios.length) p2.edificios.push({ ...p.edificios[p2.edificios.length] });
  p2.areaLibre = Math.max(0, res.area_libre_m2);
  prepDin.set(h, { p: p2, res }); guardarProg(clave, { R, esc: escena, res, p: p2 });
  return { ok: true };
}
/** Caché de disposiciones del programa por genes (la mayoría de los hijos hereda el programa del padre). */
const cacheProg = new Map<string, { R: RestriccionesNeteo; esc: EscenaNeteo; res: ResultadoPrograma; p: Prep }>();
function guardarProg(k: string, v: { R: RestriccionesNeteo; esc: EscenaNeteo; res: ResultadoPrograma; p: Prep }) { if (cacheProg.size > 4000) cacheProg.clear(); cacheProg.set(k, v); }
const cerrar = (r: P[]): P[] => (r.length && (r[0][0] !== r[r.length - 1][0] || r[0][1] !== r[r.length - 1][1]) ? [...r, r[0]] : r);

// ---------- sustituto (coeficientes del prototipo; O(n edificios), microsegundos) ----------
export interface Metricas {
  costo_uf: number; co2_neto_t_anio: number; kwh_pv_anio: number; kwh_ahorro_anio: number; co2_incorp_t: number;
  retencion_m3_anio: number; riego_m3_anio: number; agua_neta_m3_anio: number;
  fraccion_fresca: number; deltaT_c: number; shannon_habitats: number; n_habitats: number; n_especies: number;
  gasto_vertical: number; areas: Record<string, number>;
  transf: { indice: number; techos: number; fachadas: number; gvi: number; tipologias: number; pegote: boolean };
  vol_uf: number; dutci_proxy: number; acceso_demanda: number; acceso_personas: number; acceso_uf: number; gasto_calle: number; acceso_a_medias: number;
  secuestro_kg_anio: number; n_arboles: number; copa_m2: number; m2_util: number; area_parque_m2: number;
}
export function evaluar(g: Genoma, p0: Prep, C: Coef): Metricas {
  const p = prepDe(g, p0);
  const cl = C.clima; const Pp = cl.precip_mm_anio.valor / 1000; const fe = cl.fe_red_kgco2_kwh.valor; const vida = cl.vida_util_anios.valor;
  let volUF = 0;
  let costo = 0, costoFach = 0, kwhPV = 0, kwhAh = 0, inc = 0, sec = 0, ret = 0, riego = 0, fresco = 0;
  const areas: Record<string, number> = {}; const add = (k: string, a: number) => { if (a > 0) areas[k] = (areas[k] ?? 0) + a; };
  p.edificios.forEach((e, i) => {
    const tn = TECHOS[g.techo[i].t], t = C.techos[tn], a = e.areaTecho * g.techo[i].f;
    if (a > 0 && tn !== 'ninguno') {
      costo += a * t.uf_m2; inc += a * t.co2_incorp_kg_m2; sec += a * t.co2_secuestro_kg_m2_anio; kwhAh += a * t.kwh_ahorro_m2_anio;
      ret += a * Pp * t.retencion; riego += a * t.riego_m3_m2_anio; fresco += a * t.fresco; add(tn, a);
      if (t.pv) kwhPV += (a / cl.m2_por_kwp.valor) * cl.pv_kwh_kwp_anio.valor * (t.pv_factor ?? 1) * e.factorSombra;
    }
    const jf = p0.foco?.indexOf(i) ?? -1;
    if (jf >= 0 && g.fo) {   // edificio foco: una tipología y fracción por orientación
      (['N', 'O', 'E', 'S'] as const).forEach((o, k) => {
        const y = g.fo![jf].fach[k]; const fnk = FACHADAS[y.t], fk = C.fachadas[fnk]; if (fnk === 'ninguna' || y.f <= 0) return;
        const af = e.fachadaUtil[o] * y.f; if (af <= 0) return;
        costo += af * fk.uf_m2; costoFach += af * fk.uf_m2; inc += af * fk.co2_incorp_kg_m2; kwhAh += af * fk.kwh_ahorro_m2_anio[o];
        riego += af * fk.riego_m3_m2_anio; fresco += af * fk.fresco * 0.3; add(fnk, af);
      });
      const vr = volumenDe(e, g.fo[jf].vol);
      if (vr) { costo += vr.costo; inc += vr.incKg; fresco += vr.terraza; riego += vr.terraza * C.techos.techo_parque.riego_m3_m2_anio; ret += vr.terraza * Pp * C.techos.techo_parque.retencion; sec += vr.terraza * C.techos.techo_parque.co2_secuestro_kg_m2_anio; add('terraza_verde', vr.terraza); volUF += vr.costo; }
      return;
    }
    const fn = FACHADAS[g.fachada[i].t], f = C.fachadas[fn];
    if (fn !== 'ninguna' && g.fachada[i].f > 0) {
      let resto = g.fachada[i].f * (e.fachadaUtil.N + e.fachadaUtil.O + e.fachadaUtil.E + e.fachadaUtil.S);
      for (const o of ['N', 'O', 'E', 'S'] as const) {
        const af = Math.min(resto, e.fachadaUtil[o]); resto -= af; if (af <= 0) continue;
        costo += af * f.uf_m2; costoFach += af * f.uf_m2; inc += af * f.co2_incorp_kg_m2; kwhAh += af * f.kwh_ahorro_m2_anio[o];
        riego += af * f.riego_m3_m2_anio; fresco += af * f.fresco * 0.3; add(fn, af);
      }
    }
  });
  SUELOS.forEach((sn, k) => {
    const s = C.suelo[sn], a = p.areaLibre * g.suelo[k]; if (a <= 0) return;
    costo += a * s.uf_m2; inc += a * s.co2_incorp_kg_m2; sec += a * s.co2_secuestro_kg_m2_anio; ret += a * Pp * s.retencion;
    riego += a * s.riego_m3_m2_anio; fresco += a * s.fresco; add(sn, a);
  });
  const L = p.callesPeatonales.reduce((s, c) => s + c.largo, 0);
  let nArb = 0;
  if (L > 0) {
    const ac = C.calle.arbol_calle; const n = Math.floor((L / ac.espaciado_m) * g.calle.arboles); nArb = n;
    costo += n * ac.uf_unidad; inc += n * ac.co2_incorp_kg; sec += n * ac.co2_secuestro_kg_anio; riego += n * ac.riego_m3_anio; fresco += n * ac.copa_m2 * 1.5;
    add('arbol_calle', n * ac.copa_m2);
    const ap = L * C.calle.pavimento_permeable_calle.ancho_m * g.calle.permeable;
    costo += ap * C.calle.pavimento_permeable_calle.uf_m2; inc += ap * C.suelo.pavimento_permeable.co2_incorp_kg_m2; ret += ap * Pp * 0.7; fresco += ap * 0.3; add('pavimento_permeable_calle', ap);
  }
  // veredas de calles locales (modo "ambiciosa", calles mutables): árboles a ambos lados (en vereda si quedan 1,20 m libres,
  // si no en oreja) y vereda drenante continua (ACC-06); mismos coeficientes del árbol de calle y del pavimento permeable
  const LL = (p.callesLocales ?? []).reduce((s, c) => s + c.largo * 2, 0);
  let dutciProxy = 0;
  if (LL > 0) {
    const ac = C.calle.arbol_calle; const n = Math.floor((LL / ac.espaciado_m) * g.calle.arboles); nArb += n;
    // proxy de la sombra nueva en vereda (lo que mide el evaluador a las 15:00): ~30 % de la sombra de cada copa cae en la vereda
    const m2v = Math.max(1, p.m2Vereda || p.callesLocales.reduce((s, c) => s + c.largo * c.ancho * 2, 0));
    dutciProxy = -6 * Math.min(1, (n * ac.copa_m2 * 0.3) / m2v);   // dutci_sombra_arbol = −6 °C bajo copa
    costo += n * ac.uf_unidad; inc += n * ac.co2_incorp_kg; sec += n * ac.co2_secuestro_kg_anio; riego += n * ac.riego_m3_anio; fresco += n * ac.copa_m2 * 1.5;
    add('arbol_calle', n * ac.copa_m2);
    const ap = p.callesLocales.reduce((s, c) => s + c.largo * c.ancho * 2, 0) * g.calle.permeable;
    costo += ap * C.calle.pavimento_permeable_calle.uf_m2; inc += ap * C.suelo.pavimento_permeable.co2_incorp_kg_m2; ret += ap * Pp * 0.7; fresco += ap * 0.3; add('pavimento_permeable_calle', ap);
  }
  // transformación visible (estetica.md §6, término opcional; no reemplaza a la ciencia): cobertura de techos aptos con techo
  // verde/biosolar/parque, cobertura de fachadas que dan a la calle, verde visible a nivel peatón y número de tipologías
  let aTech = 0, aTechV = 0, aFach = 0, aFachV = 0;
  p.edificios.forEach((e, i) => {
    if (e.slot && !e.areaTecho) return;
    if (e.aptoVerde || e.aptoPV) { aTech += e.areaTecho; const tn = TECHOS[g.techo[i].t]; if (tn === 'techo_verde_nativo' || tn === 'biosolar' || tn === 'techo_parque') aTechV += e.areaTecho * g.techo[i].f; }
    const fu = e.fachadaUtil.N + e.fachadaUtil.O + e.fachadaUtil.E + e.fachadaUtil.S; aFach += fu;
    const jf2 = p0.foco?.indexOf(i) ?? -1;
    if (jf2 >= 0 && g.fo) (['N', 'O', 'E', 'S'] as const).forEach((o, k) => { const y = g.fo![jf2].fach[k]; if (y.t > 0) aFachV += e.fachadaUtil[o] * y.f; });
    else if (FACHADAS[g.fachada[i].t] !== 'ninguna') aFachV += fu * g.fachada[i].f;
  });
  const fTech = aTech > 0 ? aTechV / aTech : 0, fFach = aFach > 0 ? aFachV / aFach : 0;
  const verdeVisible = (areas.fachada_verde ?? 0) + (areas.brise_jardinera ?? 0) * 0.6 + (areas.enredadera_cables ?? 0) * 0.8 + (areas.arbol_calle ?? 0) * 1.5 + ((areas.miyawaki ?? 0) + (areas.jardin_lluvia ?? 0) + (areas.pradera_nativa ?? 0)) * 0.3;
  const gvi = Math.min(1, verdeVisible / Math.max(1, aFach * 0.5));
  const tipos = Object.keys(areas).filter(k => areas[k] > 1 && k !== 'techo_frio');
  const totA = Object.values(areas).reduce((a, b) => a + b, 0); const pegote = tipos.some(k => areas[k] > 0.5 * totA) && tipos.length > 0;
  const transf = (0.4 * gvi + 0.3 * Math.min(1, tipos.length / 8) + 0.3 * (fTech + fFach) / 2) * (pegote ? 0.7 : 1);
  const co2Neto = ((kwhPV + kwhAh) * fe + sec - inc / vida) / 1000;
  const fraccion = Math.min(1, fresco / (p.areaManzana + L * 10));   // fracción en [0,1]: en un predio chico las fachadas suman más m² que el suelo
  const hab: Record<string, number> = {};
  for (const [k, a] of Object.entries(areas)) {
    const h = C.techos[k]?.habitat ?? C.fachadas[k]?.habitat ?? C.suelo[k]?.habitat ?? (k === 'arbol_calle' ? 'arbolado_nativo' : k === 'terraza_verde' ? 'jardin_esclerofilo' : null);
    if (h) hab[h] = (hab[h] ?? 0) + a;
  }
  const tot = Object.values(hab).reduce((a, b) => a + b, 0); let H = 0;
  for (const a of Object.values(hab)) { const q = a / tot; H -= q * Math.log(q); }
  const nEsp = new Set(Object.keys(hab).flatMap(h => C.especies_nativas[h] ?? [])).size;
  const res = programaDe(g);
  // obras de accesibilidad (M4): costo fijo por obra, suma solo con la ruta completa
  let accD = 0, accP = 0, accUF = 0, accMed = 0;
  if (g.acceso && p0.acceso) { const ea = evaluarBits(p0.acceso, g.acceso); accD = ea.demanda; accP = ea.personasOrigen; accUF = ea.costoUF; accMed = ea.aMedias; costo += accUF; }
  return {
    costo_uf: costo, co2_neto_t_anio: co2Neto, kwh_pv_anio: kwhPV, kwh_ahorro_anio: kwhAh, co2_incorp_t: inc / 1000,
    retencion_m3_anio: ret, riego_m3_anio: riego, agua_neta_m3_anio: ret - riego, fraccion_fresca: fraccion,
    deltaT_c: fraccion * C.enfriamiento.deltaT_por_fraccion_fresca, shannon_habitats: tot > 0 ? H : 0, n_habitats: Object.keys(hab).length,
    n_especies: nEsp, gasto_vertical: costo > 0 ? costoFach / costo : 0, areas,
    transf: { indice: transf, techos: fTech, fachadas: fFach, gvi, tipologias: tipos.length, pegote },
    vol_uf: volUF, dutci_proxy: dutciProxy, acceso_demanda: accD, acceso_personas: accP, acceso_uf: accUF, gasto_calle: costo > 0 ? accUF / costo : 0, acceso_a_medias: accMed,
    secuestro_kg_anio: sec, n_arboles: nArb, copa_m2: nArb * (C.calle.arbol_calle.copa_m2 ?? 0) + (areas.miyawaki ?? 0),
    m2_util: res ? res.m2_util : p.edificios.reduce((s, e) => s + e.m2Util, 0), area_parque_m2: res?.area_parque_m2 ?? 0,
  };
}

/** Métricas del sustituto aplanadas por id (las que usan las restricciones y los objetivos). */
export function plano(m: Metricas): MetricasSustituto {
  const o2 = (m.secuestro_kg_anio / 3.667) * (32 / 12) / 1000;
  return {
    'costo.capex_uf': m.costo_uf,
    'carbono.neto_30a_t': -m.co2_neto_t_anio * 30,        // emisiones netas acumuladas (negativo = netea); el evaluador (M2) usa red decreciente
    'carbono.incorporado_t': m.co2_incorp_t,
    'carbono.captura_t_anio': m.secuestro_kg_anio / 1000,
    'carbono.o2_t_anio': o2,
    'carbono.evitado_30a_t': 0,
    'energia.pv_kwh_anio': m.kwh_pv_anio,
    'agua.escorrentia_invierno_m3': m.retencion_m3_anio,
    'agua.riego_verano_m3': m.riego_m3_anio,
    'agua.neta_m3': m.agua_neta_m3_anio,
    'calor.dt_c': m.deltaT_c,
    'calor.indice': m.deltaT_c + m.dutci_proxy,   // ΔT del sustituto + proxy de ΔUTCI en vereda (solo árboles de calles locales)
    'calor.fresca_frac': m.fraccion_fresca,
    'biodiversidad.shannon': m.shannon_habitats,
    'biodiversidad.n_especies': m.n_especies,
    'aire.copa_m2': m.copa_m2,
    'acceso.demanda': m.acceso_demanda,
    'acceso.personas': m.acceso_personas,
    'acceso.obras_uf': m.acceso_uf,
    'acceso.paquetes_a_medias': m.acceso_a_medias,
    'acceso.tramos_empeorados': 0,
    'superficie.util_m2': m.m2_util,
    'programa.parque_m2': m.area_parque_m2,
    'gasto_vertical': m.gasto_vertical,
    'transformacion.indice': m.transf.indice,
    'transformacion.techos_frac': m.transf.techos,
    'transformacion.fachadas_frac': m.transf.fachadas,
    'transformacion.gvi_proxy': m.transf.gvi,
    'transformacion.tipologias': m.transf.tipologias,
  };
}

// ---------- objetivos ----------
/** Cada objetivo mide una cantidad (sube = "más" de esa cosa); `dir` decide si se quiere más o menos. */
interface DefObjetivo { metrica: string; escalaMin: number; escalaFija?: number; metricaEscala?: string }
export const DEF_OBJETIVOS: Record<IdObjetivo, DefObjetivo> = {
  carbono_neto_30a: { metrica: 'carbono.neto_30a_t', escalaMin: 30 },
  evitar_cemento: { metrica: 'carbono.evitado_30a_t', escalaMin: 1 },
  captura_co2: { metrica: 'carbono.captura_t_anio', escalaMin: 0.01 },
  produccion_o2: { metrica: 'carbono.o2_t_anio', escalaMin: 0.01 },
  calor: { metrica: 'calor.indice', escalaMin: 0.02 },
  aire: { metrica: 'aire.copa_m2', escalaMin: 1 },
  agua: { metrica: 'agua.neta_m3', escalaMin: 1, metricaEscala: 'agua.escorrentia_invierno_m3' },
  agua_riego: { metrica: 'agua.riego_verano_m3', escalaMin: 1 },
  biodiversidad: { metrica: 'biodiversidad.shannon', escalaMin: 0, escalaFija: Math.log(8) },
  acceso: { metrica: 'acceso.demanda', escalaMin: 1 },
  belleza: { metrica: 'biodiversidad.n_especies', escalaMin: 1 },
  transformacion: { metrica: 'transformacion.indice', escalaMin: 0, escalaFija: 1 },
  costo: { metrica: 'costo.capex_uf', escalaMin: 0, escalaFija: 1e5 },
  superficie: { metrica: 'superficie.util_m2', escalaMin: 1 },
};
export interface Normalizacion { base: MetricasSustituto; escalas: Record<string, number> }
/** Puntaje de cada objetivo: 0 = base, 1 = "todo al máximo", con el signo de `dir` (mayor siempre es mejor). */
export function puntajes(m: MetricasSustituto, objs: Objetivo[], N: Normalizacion): number[] {
  return objs.map(o => { const d = DEF_OBJETIVOS[o.id]; if (!d) return 0; const s = o.dir === 'max' ? 1 : -1; return (s * ((m[d.metrica] ?? 0) - (N.base[d.metrica] ?? 0))) / N.escalas[o.id]; });
}
export function aptitud(m: MetricasSustituto, objs: Objetivo[], N: Normalizacion): number {
  const sc = puntajes(m, objs, N); let s = 0; for (let i = 0; i < objs.length; i++) s += objs[i].peso * sc[i]; return s;
}

// ---------- reparación ----------
const MONOTONAS = ['costo.capex_uf', 'agua.riego_verano_m3', 'carbono.incorporado_t'];
export interface Reparado { g: Genoma; m: Metricas; mp: MetricasSustituto; ok: boolean; motivo?: string }

const clonConPrep = (g: Genoma) => { const h = clon(g); const prev = prepDin.get(g); if (prev) prepDin.set(h, prev); return h; };
function escalar(g: Genoma, k: number): Genoma {
  const h = clon(g); const prev = prepDin.get(g); if (prev) prepDin.set(h, prev);
  h.techo.forEach(x => (x.f = Math.min(1, x.f * k))); h.fachada.forEach(x => (x.f = Math.min(1, x.f * k)));
  h.fo?.forEach(x => x.fach.forEach(y => (y.f = Math.min(1, y.f * k))));
  h.suelo = h.suelo.map(x => x * k); const s = h.suelo.reduce((a, b) => a + b, 0); if (s > 1) h.suelo = h.suelo.map(x => x / s);
  h.calle.arboles = Math.min(1, h.calle.arboles * k); h.calle.permeable = Math.min(1, h.calle.permeable * k); return h;
}

/** Tope de carga del techo por edificio (ZEB-C): por tipo de cubierta y etapa; 133 kg/m² por defecto en un edificio existente. Cacheado por R. */
const cacheTopes = new WeakMap<RestriccionesNeteo, { esc?: EscenaNeteo; n: number; v: number[] }>();
function topesCarga(R: RestriccionesNeteo, escena: EscenaNeteo | undefined, eds: { id: string }[]): number[] {
  const c = cacheTopes.get(R); if (c && c.esc === escena && c.n === eds.length) return c.v;
  const cub = new Map((escena?.edificios ?? []).map(e => [e.id, e.cubierta]));
  const v = eds.map(e => cargaTechoMax(R, escena, cub.get(e.id))); cacheTopes.set(R, { esc: escena, n: eds.length, v }); return v;
}
/** Impone todas las duras. ok=false si no se puede (igualdad inalcanzable, programa que no cabe, cota ≥ no cumplida). */
export function reparar(g: Genoma, p: Prep, R: RestriccionesNeteo, C: Coef, refs: Refs, escena?: EscenaNeteo): Reparado {
  let h = clon(g); const M = new Set(R.mutable); const excl = new Set(R.edificios_excluidos ?? []);
  if (M.has('programa') && escena) { const pr = aplicarPrograma(h, p, R, escena); if (!pr.ok) { const m = evaluar(h, p, C); return { g: h, m, mp: plano(m), ok: false, motivo: pr.motivo }; } }
  const pe = prepDe(h, p);
  const topes = topesCarga(R, escena, pe.edificios);
  pe.edificios.forEach((e, i) => {
    const t = C.techos[TECHOS[h.techo[i].t]];
    if (!M.has('techos') || excl.has(e.id) || t.carga_kg_m2 > topes[i]
      || (t.pv && !e.aptoPV) || (t.habitat && !e.aptoVerde && !t.pv) || (t.pv && t.habitat && !e.aptoVerde)) h.techo[i] = { t: 0, f: 0 };
    if (!M.has('fachadas') || excl.has(e.id)) h.fachada[i] = { t: 0, f: 0 };
  });
  // edificio foco: solo ese edificio cambia; el entorno (suelo, calles, rutas) solo si el encargo lo pide (R.entorno)
  if (p.foco.length) {
    const fs = new Set(p.foco);
    pe.edificios.forEach((_, i) => { if (!fs.has(i)) { h.techo[i] = { t: 0, f: 0 }; h.fachada[i] = { t: 0, f: 0 }; } else h.fachada[i] = { t: 0, f: 0 }; });
    if (!R.entorno) { h.suelo = h.suelo.map(() => 0); h.calle = { arboles: 0, permeable: 0 }; if (h.acceso) h.acceso.fill(0); }
    if (h.fo) h.fo.forEach((x, j) => {
      if (!M.has('fachadas') || excl.has(pe.edificios[p.foco[j]]?.id)) x.fach.forEach(y => { y.t = 0; y.f = 0; });
      if (!(M.has('volumen') || M.has('edificios')) || excl.has(pe.edificios[p.foco[j]]?.id)) x.vol = { t: 0, p: 0 };
      else { const vr = volumenDe(pe.edificios[p.foco[j]], x.vol); const amax = (escena?.parcelas ?? []).map(q => q.normativa?.altura_max_m).find(a => a != null);
        const capHiV = Math.min(...R.restricciones.map(c => ('metrica' in c && c.metrica === 'costo.capex_uf' ? cota(c, refs)?.hi ?? Infinity : Infinity)));
        if (!vr || (amax != null && vr.altura > Math.max(amax, pe.edificios[p.foco[j]].altura)) || vr.costo > capHiV * 0.95) x.vol = { t: 0, p: 0 }; }
    });
  }
  if (!M.has('suelo')) h.suelo = h.suelo.map(() => 0);
  const s = h.suelo.reduce((a, b) => a + b, 0); if (s > 1) h.suelo = h.suelo.map(x => x / s);
  if ((!M.has('calles') && !M.has('arboles_vereda')) || (p.callesPeatonales.length === 0 && !(p.callesLocales ?? []).length)) h.calle = { arboles: 0, permeable: 0 };
  // F11: árboles en veredas sin tocar calzadas → sin pavimento permeable de calle (va en la calzada)
  if (!M.has('calles') && M.has('arboles_vereda') && (p.callesPeatonales.length || (p.callesLocales ?? []).length)) h.calle.permeable = 0;
  // obras de accesibilidad (M4): son de vereda; se permiten si calles o suelo son mutables. El cruce elevado toca la calzada:
  // solo con calles mutables. Luego "completar o soltar" y, si las obras solas exceden el presupuesto, se sueltan paquetes.
  const A = p.acceso;
  if (h.acceso && A) {
    if (!M.has('calles') && !M.has('suelo')) h.acceso.fill(0);
    else {
      if (!M.has('calles')) A.obras.forEach((o, i) => { if (o.tipologia === 'calle_cruce_elevado') h.acceso![i] = 0; });
      // regla "ruta_accesible": paquetes obligatorios (p. ej. la ruta de la escena al CESFAM), siempre completos
      const obl = new Set<number>(); for (const x of R.restricciones) if ('regla' in x && x.regla === 'ruta_accesible') for (const i of paquetesObligatorios(A, x.params)) obl.add(i);
      for (const i of obl) for (const o of A.paquetes[i].obras) h.acceso[o] = 1;
      let b = completarOSoltar(A, h.acceso);
      if (!M.has('calles')) { const prohibido = (i: number) => A.obras[i].tipologia === 'calle_cruce_elevado'; A.paquetes.forEach(k => { if (k.obras.some(prohibido)) for (const o of k.obras) if (!A.porObra[o].some(j => A.paquetes[j].obras.every(x => b[x] && !prohibido(x)))) b[o] = 0; }); b = completarOSoltar(A, b); }
      const capHi = Math.min(...R.restricciones.map(x => ('metrica' in x && x.metrica === 'costo.capex_uf' ? cota(x, refs)?.hi ?? Infinity : Infinity)));
      if (Number.isFinite(capHi)) b = ajustarAPresupuesto(A, b, capHi * 0.999, obl);
      // regla "vereda_mal_estado_2011": todos los tramos de vereda en mal estado (precenso 2011) se reparan, sirvan o no a una ruta completa
      const fijas = obrasFijas(A, R, obl);
      for (const o of fijas) b[o] = 1;
      h.acceso = b;
      if (fijas.length && Number.isFinite(capHi)) { const ef = evaluarBits(A, b); if (ef.costoUF > capHi) { const m0 = evaluar(h, p, C); return { g: h, m: m0, mp: plano(m0), ok: false, motivo: `reparar todas las veredas en mal estado y las rutas obligatorias cuesta ${Math.round(ef.costoUF)} UF, más que el presupuesto (${Math.round(capHi)} UF)` }; } }
      if ([...obl].some(i => !A.paquetes[i].obras.every(o => b[o]))) { const m0 = evaluar(h, p, C); return { g: h, m: m0, mp: plano(m0), ok: false, motivo: 'la ruta accesible obligatoria no se puede completar (requiere obras no permitidas)' }; }
    }
  }
  // cotas superiores sobre métricas lineales en las fracciones: factor común cerrado k = min(límite / valor)
  let m = evaluar(h, p, C); let mp = plano(m); let k = 1;
  const fijo = (met: string) => (met === 'costo.capex_uf' ? m.acceso_uf + m.vol_uf : 0);   // obras de acceso y cambio de volumen: discretos, no se escalan   // las obras de acceso no se escalan (son discretas)
  const cotas = R.restricciones.map(x => ({ x, c: cota(x, refs) })).filter(o => o.c && 'metrica' in o.x && MONOTONAS.includes((o.x as any).metrica));
  for (const { x, c } of cotas) { const met = (x as any).metrica; const v = mp[met], f = fijo(met); if (v > c!.hi && v - f > 0) k = Math.min(k, Math.max(0, c!.hi - f) / (v - f)); }
  if (k < 1) { h = escalar(h, k * 0.999); m = evaluar(h, p, C); mp = plano(m); }
  // igualdad / cota inferior sobre métricas monótonas: escalar hacia arriba (hasta saturar) hasta entrar en la banda
  const igual = cotas.filter(o => Number.isFinite(o.c!.lo));
  for (const { x, c } of igual) {
    const met = (x as any).metrica as string;
    for (let it = 0; it < 6; it++) {
      const v = mp[met];
      if (v >= c!.lo && v <= c!.hi) break;
      const f = fijo(met);
      if (v - f <= 0) break;
      const objetivo = Number.isFinite(c!.hi) ? (c!.lo + c!.hi) / 2 : c!.lo * 1.001;
      h = escalar(h, Math.max(0, objetivo - f) / (v - f)); m = evaluar(h, p, C); mp = plano(m);
    }
  }
  // edificio foco: fachadas VISIBLES en al menos 2 orientaciones (las de más fachada expuesta), cada una con ≥ 3 pisos (9 m) de
  // altura cubierta; si no alcanza el presupuesto, no se fuerza y resultado() lo avisa con el costo mínimo
  if (p.foco.length && M.has('fachadas') && h.fo && R.fachadas_visibles !== false) {
    const capHi = Math.min(...R.restricciones.map(c => ('metrica' in c && c.metrica === 'costo.capex_uf' ? cota(c, refs)?.hi ?? Infinity : Infinity)));
    // tipología del mínimo: la más visible que quepa (brise-soleil con jardineras > fachada verde > trepadoras con cables);
    // con presupuesto holgado se reserva al menos la mitad para el resto (techo, más fachada)
    const fijoOtros = m.acceso_uf + m.vol_uf;
    const { tipo: tipoMin, tercio } = tipoMinimo(pe, p.foco, C, capHi - fijoOtros);
    const mins = p.foco.map(i => minimoFachadas(pe.edificios[i], { fach: [0, 1, 2, 3].map(() => ({ t: FACHADAS.indexOf(tipoMin), f: 0 })) }, C, tercio));
    const costoMin = mins.reduce((s0, x) => s0 + x.costo, 0);
    if (mins.every(x => x.ords.length >= Math.min(2, x.posibles)) && costoMin + fijoOtros <= capHi * 0.999) {
      const aplicar = () => mins.forEach((x, j) => x.ords.forEach(k => {
        const y = h.fo![j].fach[k];
        // en las 2 caras más visibles manda la tipología del mínimo (brise-soleil si cabe): prioridad sobre trepadoras y FV parcial
        y.t = FACHADAS.indexOf(tipoMin);
        y.f = Math.max(y.f, x.fmin[k]);
      }));
      aplicar(); m = evaluar(h, p, C); mp = plano(m);
      for (let it = 0; it < 4 && mp['costo.capex_uf'] > capHi * 0.999; it++) {
        const fijoT = m.acceso_uf + m.vol_uf + costoMin; const kk = Math.max(0, capHi * 0.998 - fijoT) / Math.max(1e-9, mp['costo.capex_uf'] - fijoT);
        h = escalar(h, Math.min(1, kk)); aplicar(); m = evaluar(h, p, C); mp = plano(m);
      }
    }
  }
  // balance de agua (agua.neta_m3 ≥ v): las fachadas riegan sin retener lluvia, así que se recortan primero (por fachada, en proporción)
  for (const x of R.restricciones) {
    if (!('metrica' in x) || x.metrica !== 'agua.neta_m3') continue; const c = cota(x, refs); if (!c || !(mp['agua.neta_m3'] < c.lo)) continue;
    const riegoF = FACHADAS.slice(1).reduce((sum, f) => sum + (m.areas[f] ?? 0) * (C.fachadas[f]?.riego_m3_m2_anio ?? 0), 0);
    const falta = c.lo - mp['agua.neta_m3'];
    const kf = riegoF > 0 ? Math.max(0, 1 - falta / riegoF) * 0.999 : 0;
    h = clonConPrep(h); h.fachada.forEach(f => (f.f *= kf)); m = evaluar(h, p, C); mp = plano(m);
  }
  const vi = violaciones(mp, R, refs, 1e-3);
  if (vi.length) return { g: h, m, mp, ok: false, motivo: `${(vi[0].restriccion as any).metrica} = ${Math.round(vi[0].valor)} fuera de ${vi[0].limite}` };
  return { g: h, m, mp, ok: true };
}

/** Obras que una regla `vereda_mal_estado_2011` vuelve obligatorias: los tramos de vereda con mal estado en el precenso 2011
 *  de las rutas obligatorias (alcance 'rutas_obligatorias') o de todas las rutas del piloto (alcance 'todas', por defecto). */
export function obrasFijas(A: Acceso, R: RestriccionesNeteo, obl: Set<number>): number[] {
  const regla = R.restricciones.find(x => 'regla' in x && x.regla === 'vereda_mal_estado_2011') as { params?: any } | undefined; if (!regla) return [];
  const solo = regla.params?.alcance === 'rutas_obligatorias' ? new Set([...obl].flatMap(i => A.paquetes[i].obras)) : null;
  return A.obras.map((o, i) => (o.tipologia === 'calle_ensanche_vereda' && o.evidencia === 'precenso_2011' && (!solo || solo.has(i)) ? i : -1)).filter(i => i >= 0);
}

// ---------- referencias ----------
/** Evalúa la base y cada referencia con el mismo evaluador (las relativas se resuelven contra estas). */
export function evaluarReferencias(p: Prep, R: RestriccionesNeteo, C: Coef): Refs {
  const base = plano(evaluar(genomaVacio(p), p, C));
  const refs: Refs = { base };
  for (const [id, def] of Object.entries(R.referencias ?? {})) {
    if (id === 'base' || def.tipo === 'linea_base') { refs[id] = base; continue; }
    const v: MetricasSustituto = { ...base };
    if (def.tipo === 'repavimentar') {
      const m2 = def.m2_vereda ?? p.m2Vereda; v['costo.capex_uf'] = m2 * (def.uf_m2 ?? 1.0089); v['vereda.m2'] = m2;
    } else if (def.tipo === 'escena' && def.escena) {
      const p2 = preparar(def.escena); Object.assign(v, plano(evaluar(genomaVacio(p2), p2, C)));
    }
    if (def.tipo === 'edificio') {   // costo de reposición del edificio foco (tabla MINVU) × fracción de renovación
      const idx = p.foco.length ? p.foco : p.edificios.map((_, i) => i).filter(i => !p.edificios[i].slot);
      const m2 = idx.reduce((s, i) => s + p.edificios[i].m2Util / 0.85, 0);   // m² construidos (m2Util = 85 % útil)
      const ufm2 = def.uf_m2 ?? (idx.some(i => p.edificios[i].altura >= 12) ? 7.34 : 6.42);
      v['costo.capex_uf'] = m2 * ufm2 * (def.fraccion ?? 1); v['edificio.m2_construidos'] = m2; v['edificio.uf_m2'] = ufm2;
    }
    if (def.valores) for (const [k, x] of Object.entries(def.valores)) if (x != null) v[k] = x;
    refs[id] = v;
  }
  return refs;
}

// ---------- optimizador: MAP-Elites (calidad-diversidad) ----------
export interface Elite { g: Genoma; m: Metricas; mp: MetricasSustituto; fit: number; celda: [number, number] }
export interface OptsCorrida { iter: number; semilla: number; bins?: number; semillas?: Genoma[]; escena?: EscenaNeteo }

/** Corrida incremental: el Worker llama paso(n) en tramos para emitir avance y atender `cancelar`. */
export function crearCorrida(p: Prep, R: RestriccionesNeteo, C: Coef, opts: OptsCorrida) {
  const r = rng(opts.semilla); const nb = opts.bins ?? 8; const Hmax = Math.log(8);
  const objs = R.objetivos.filter(o => o.peso > 0 && DEF_OBJETIVOS[o.id]);
  const refs = evaluarReferencias(p, R, C);
  // normalización: "todo al máximo" sin restricciones de costo (igual que el prototipo)
  const max = genomaVacio(p); max.techo.forEach(x => { x.t = 5; x.f = 1; }); max.fachada.forEach(x => { x.t = 2; x.f = 1; }); max.suelo = [0.4, 0.2, 0.2, 0.2]; max.calle = { arboles: 1, permeable: 1 };
  const mmax = plano(evaluar(max, p, C));
  const escalas: Record<string, number> = {};
  for (const o of R.objetivos) {
    const d = DEF_OBJETIVOS[o.id]; if (!d) continue;
    escalas[o.id] = d.escalaFija ?? Math.max(d.escalaMin, Math.abs((mmax[d.metricaEscala ?? d.metrica] ?? 0) - (d.metricaEscala ? 0 : refs.base[d.metrica] ?? 0)));
    if (!(escalas[o.id] > 0)) escalas[o.id] = 1;
  }
  const A = p.acceso;
  if (A && escalas.acceso != null) escalas.acceso = Math.max(1, A.paquetes.reduce((s, k) => s + k.demanda, 0));
  const descCalle = !!A && objs.some(o => o.id === 'acceso');   // descriptor 1 = fracción del presupuesto en calle
  const N: Normalizacion = { base: refs.base, escalas };
  const archivo = new Map<string, Elite>(); let evals = 0, descartadas = 0, iterHechas = 0;
  const motivos = new Map<string, number>();
  const intentar = (g0: Genoma): Elite | undefined => {
    const rep = reparar(g0, p, R, C, refs, opts.escena); evals++;
    if (!rep.ok) { descartadas++; const k = rep.motivo ?? '?'; motivos.set(k, (motivos.get(k) ?? 0) + 1); return undefined; }
    const fit = aptitud(rep.mp, objs, N);
    const c: [number, number] = [Math.min(nb - 1, Math.floor((descCalle ? rep.m.gasto_calle : rep.m.gasto_vertical) * nb)), Math.min(nb - 1, Math.floor((rep.m.shannon_habitats / Hmax) * nb))];
    const k = c.join(','); const prev = archivo.get(k);
    const el: Elite = { g: rep.g, m: rep.m, mp: rep.mp, fit, celda: c };
    if (!prev || fit > prev.fit) archivo.set(k, el);
    return el;
  };
  const transformadoras: Elite[] = [];   // semillas de envolvente completa ya reparadas: candidatas a "la que más transforma"
  for (const s of opts.semillas ?? []) intentar(s);
  if (p.foco.length) {   // semillas del edificio: envolvente completa por orientación, con y sin cambio de volumen
    for (const [tt, fa, vol] of [['techo_verde_nativo', ['brise_jardinera', 'fachada_verde', 'enredadera_cables', 'enredadera_cables'], 0], ['solar_pv', ['brise_jardinera', 'brise_jardinera', 'fachada_verde', 'enredadera_cables'], 1], ['techo_verde_nativo', ['fachada_verde', 'brise_jardinera', 'enredadera_cables', 'ninguna'], 2], ['techo_frio', ['enredadera_cables', 'enredadera_cables', 'enredadera_cables', 'enredadera_cables'], 0]] as const) {
      const g = genomaVacio(p); for (const i of p.foco) g.techo[i] = { t: TECHOS.indexOf(tt), f: 1 };
      g.fo = p.foco.map(() => ({ fach: fa.map(f => ({ t: FACHADAS.indexOf(f), f: 1 })), vol: { t: vol, p: 0.5 } })); intentar(g);
    }
  }
  if (objs.some(o => o.id === 'transformacion')) {   // semillas "transformadoras": techos verdes/biosolares en todos los aptos, fachadas completas
    for (const [tt, ff] of [['techo_verde_nativo', 'enredadera_cables'], ['biosolar', 'brise_jardinera'], ['techo_verde_nativo', 'brise_jardinera']] as const) {
      const g = genomaVacio(p);
      p.edificios.forEach((e, i) => { g.techo[i] = { t: TECHOS.indexOf(e.aptoVerde ? tt : 'solar_pv'), f: 1 }; g.fachada[i] = { t: FACHADAS.indexOf(i % 3 === 0 ? 'enredadera_cables' : ff), f: 1 }; });
      g.suelo = [0.3, 0.25, 0.15, 0.3]; g.calle = { arboles: 1, permeable: 0.6 }; const e1 = intentar(g); if (e1) transformadoras.push(e1);
    }
    // y una "solo envolvente": techo verde en todos los aptos y trepadoras en todas las fachadas a la calle (lo más barato por m²)
    const g = genomaVacio(p);
    p.edificios.forEach((e, i) => { g.techo[i] = { t: TECHOS.indexOf(e.aptoVerde ? 'techo_verde_nativo' : e.aptoPV ? 'solar_pv' : 'ninguno'), f: 1 }; g.fachada[i] = { t: FACHADAS.indexOf('enredadera_cables'), f: 1 }; });
    { const e1 = intentar(g); if (e1) transformadoras.push(e1); }
    // la misma con jardines de lluvia que reciben las bajadas de techo (retienen la lluvia que luego riega las fachadas)
    const g2 = clon(g); g2.suelo = [0, 0.3, 0, 0.1]; { const e2 = intentar(g2); if (e2) transformadoras.push(e2); }
    const g3 = clon(g2); g3.calle = { arboles: 0.6, permeable: 0.3 }; { const e3 = intentar(g3); if (e3) transformadoras.push(e3); }
    const g4 = clon(g2); g4.fachada.forEach((x, i) => { if (i % 4 === 0) x.t = FACHADAS.indexOf('brise_jardinera'); }); { const e4 = intentar(g4); if (e4) transformadoras.push(e4); }
  }
  if (A && descCalle) {   // semilla greedy por paquetes (demanda / costo marginal), sola y combinada con las semillas dadas
    const capHi = Math.min(...R.restricciones.map(x => ('metrica' in x && x.metrica === 'costo.capex_uf' ? cota(x, refs)?.hi ?? Infinity : Infinity)));
    const bits = greedyPaquetes(A, Number.isFinite(capHi) ? capHi * 0.999 : Infinity);
    const g0 = genomaVacio(p); g0.acceso = bits.slice(); intentar(g0);
    for (const s of opts.semillas ?? []) { const g1 = clon(s); g1.acceso = bits.slice(); intentar(g1); }
  }
  for (let i = 0; i < 200; i++) intentar(genomaAleatorio(p, r));
  const historial: { evals: number; mejor: number; celdas: number }[] = [];
  return {
    refs, N, objs, archivo,
    get evals() { return evals; }, get descartadas() { return descartadas; },
    motivos: () => [...motivos.entries()].sort((a, b) => b[1] - a[1]),
    hecha: () => iterHechas >= opts.iter,
    paso(n: number) {
      const fin = Math.min(opts.iter, iterHechas + n);
      for (; iterHechas < fin; iterHechas++) {
        const el = [...archivo.values()];
        if (!el.length) { intentar(genomaAleatorio(p, r)); continue; }
        const a = el[Math.floor(r() * el.length)];
        const hijo = r() < 0.3 ? cruzar(a.g, el[Math.floor(r() * el.length)].g, r) : a.g;
        intentar(mutar(hijo, p, r));
        if (iterHechas % Math.ceil(opts.iter / 10) === 0) historial.push({ evals, mejor: el.length ? Math.max(...[...archivo.values()].map(e => e.fit)) : -Infinity, celdas: archivo.size });
      }
      return iterHechas >= opts.iter;
    },
    resultado() {
      // pulido de las rutas (búsqueda local, solo al final): con el mismo gasto en calle, el greedy por paquetes conecta igual
      // o más demanda que la combinación que dejó MAP-Elites; si mejora (o cuesta menos con la misma demanda), se reemplaza.
      if (A && descCalle) for (const [k, e] of archivo) {
        if (!e.g.acceso) continue;
        const ea = evaluarBits(A, e.g.acceso); const gb = greedyPaquetes(A, ea.costoUF); const eg = evaluarBits(A, gb);
        if (eg.demanda > ea.demanda + 1e-9 || (eg.demanda >= ea.demanda - 1e-9 && eg.costoUF < ea.costoUF - 1e-6)) {
          const g2 = clon(e.g); g2.acceso = gb; const rep = reparar(g2, p, R, C, refs, opts.escena);
          if (rep.ok) { const fit = aptitud(rep.mp, objs, N); if (fit >= e.fit - 1e-9) archivo.set(k, { g: rep.g, m: rep.m, mp: rep.mp, fit, celda: e.celda }); }
        }
      }
      const elites = [...archivo.values()].sort((a, b) => b.fit - a.fit);
      const ejes = objs.slice(0, 4);
      const sc = new Map(elites.map(e => [e, puntajes(e.mp, ejes, N)]));
      const dom = (x: number[], y: number[]) => x.every((v, i) => v >= y[i]) && x.some((v, i) => v > y[i]);
      const pareto = elites.filter(e => !elites.some(o => o !== e && dom(sc.get(o)!, sc.get(e)!)));
      const avisos: string[] = [];
      if (p.foco.length && (R.mutable.includes('volumen') || R.mutable.includes('edificios')) && !elites.some(e => e.g.fo?.some(x => x.vol.t > 0))) {
        for (const i of p.foco) {
          const ops = [1, 2].flatMap(t => [0, 0.5, 1].map(q => volumenDe(p.edificios[i], { t, p: q }))).filter((x): x is ResultadoVolumen => !!x);
          const capHi = Math.min(...R.restricciones.map(c => ('metrica' in c && c.metrica === 'costo.capex_uf' ? cota(c, refs)?.hi ?? Infinity : Infinity)));
          if (!ops.length) avisos.push('cambio de volumen no aplicable a este edificio (menos de 3 pisos o geometría insuficiente)');
          else { const mn = ops.reduce((a, b) => (a.costo < b.costo ? a : b)); avisos.push(`el cambio de volumen (${mn.tipo === 'terrazas_cascada' ? 'terrazas en cascada' : 'podio escalonado'}, ${Math.round(mn.terraza)} m² de terrazas, ${Math.round(mn.reubic)} m² rehechos) cuesta al menos ${Math.round(mn.costo)} UF${Number.isFinite(capHi) ? `, más que el presupuesto (${Math.round(capHi)} UF)` : ''}: esta propuesta no cambia el volumen`); }
        }
      }
      if (p.foco.length && R.mutable.includes('fachadas') && R.fachadas_visibles !== false) {
        const capHi0 = Math.min(...R.restricciones.map(c => ('metrica' in c && c.metrica === 'costo.capex_uf' ? cota(c, refs)?.hi ?? Infinity : Infinity)));
        const tm = tipoMinimo(p, p.foco, C, capHi0);
        const O = ['N', 'O', 'E', 'S']; const caras = minimoFachadas(p.edificios[p.foco[0]], { fach: [0, 1, 2, 3].map(() => ({ t: 0, f: 0 })) }, C).ords.map(k => O[k]).join(' y ');
        if (!(tm.tipo === 'brise_jardinera' && tm.tercio) && Number.isFinite(capHi0))
          avisos.push(`brise-soleil en 1/3 de la altura de las caras ${caras} (las más visibles desde la calle) cuesta ≈ ${Math.round(tm.costos.brise_jardinera)} UF, más que el presupuesto (${Math.round(capHi0)} UF): se usó ${tm.tipo === 'fachada_verde' ? 'fachada verde' : 'trepadoras con cables'}${tm.tercio ? ' en 1/3 de la altura' : ' en 3 pisos'}`);
      }
      if (p.foco.length && R.mutable.includes('fachadas') && R.fachadas_visibles !== false && !elites.some(e => p.foco.every((i, j) => minimoFachadas(p.edificios[i], e.g.fo![j], C, false).ords.every(k => (e.g.fo?.[j]?.fach[k].t ?? 0) > 0 && e.g.fo![j].fach[k].f >= minimoFachadas(p.edificios[i], e.g.fo![j], C, false).fmin[k] - 1e-6)))) {
        const capHi = Math.min(...R.restricciones.map(c => ('metrica' in c && c.metrica === 'costo.capex_uf' ? cota(c, refs)?.hi ?? Infinity : Infinity)));
        const cm = p.foco.reduce((s0, i) => s0 + minimoFachadas(p.edificios[i], { fach: [0, 1, 2, 3].map(() => ({ t: 0, f: 0 })) }, C, false).costo, 0);
        avisos.push(`fachadas visibles en 2 orientaciones (trepadoras en 3 pisos, lo más barato) cuestan ≈ ${Math.round(cm)} UF${Number.isFinite(capHi) ? `; el presupuesto es ${Math.round(capHi)} UF` : ''}: esta propuesta no cambia fachadas de forma visible`);
      }
      return { elites, pareto, evals, descartadas, refs, N, historial, ejes, transformadoras, nombradas: ranurasNombradas(R), foco: p.foco, avisos };
    },
  };
}

/** Versión síncrona (Node, pruebas), con la misma secuencia aleatoria que el prototipo. */
export function mapElites(p: Prep, R: RestriccionesNeteo, C: Coef, opts: OptsCorrida) {
  const c = crearCorrida(p, R, C, opts); c.paso(opts.iter); return c.resultado();
}

export const resumen = (mp: MetricasSustituto): MetricasResumen => ({
  capex_uf: mp['costo.capex_uf'], carbono_neto_30a_t: mp['carbono.neto_30a_t'], utci_vereda_c: 0, sombra_vereda_frac: 0,
  agua_neta_m3: mp['agua.neta_m3'], baf: 0, acceso_personas: mp['acceso.personas'],
});

/** Elige finalistas distintas: recomendada + extremos de cada descriptor + Pareto por objetivo. */
/** Ranuras que el encargo nombra explícitamente ("solo fachadas y techos", "techos", "fachadas"): la recomendada debe tocar alguna. */
export function ranurasNombradas(R: RestriccionesNeteo): ('techos' | 'fachadas')[] {
  const t = (R.texto_original ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return (['techos', 'fachadas'] as const).filter(x => R.mutable.includes(x) && new RegExp(x.slice(0, -1)).test(t) && !new RegExp(`(no|sin) (tocar|cambiar|modificar) (las |los )?${x}`).test(t));
}
/** Nº de techos y fachadas que la propuesta interviene de forma visible (mismo umbral que materializar: fracción > 0,02). */
export function intervenidos(e: Elite) {
  const fo = e.g.fo ?? [];
  return { techos: e.g.techo.filter(x => x.t > 0 && x.f > 0.02).length,
    fachadas: e.g.fachada.filter(x => x.t > 0 && x.f > 0.02).length + fo.reduce((s, x) => s + x.fach.filter(y => y.t > 0 && y.f > 0.02).length, 0),
    volumen: fo.filter(x => x.vol.t > 0).length };
}
/** Con edificio foco: ¿la propuesta cambia ese edificio de forma visible (techo, alguna fachada o volumen)? */
export function intervieneFoco(e: Elite, foco: number[]) {
  return foco.some((i, j) => (e.g.techo[i]?.t > 0 && e.g.techo[i].f > 0.02) || (e.g.fo?.[j]?.fach.some(y => y.t > 0 && y.f > 0.02) ?? false) || (e.g.fo?.[j]?.vol.t ?? 0) > 0);
}
export function elegirFinalistas(res: ReturnType<ReturnType<typeof crearCorrida>['resultado']>, max = 5): { nombre: string; etiqueta: string; e: Elite }[] {
  const { pareto, ejes } = res; if (!res.elites.length) return [];
  const out: { nombre: string; etiqueta: string; e: Elite }[] = [];
  const pone = (nombre: string, etiqueta: string, e?: Elite) => { if (e && !out.some(o => o.e === e) && out.length < max) out.push({ nombre, etiqueta, e }); };
  // si el encargo nombra fachadas o techos, solo es "recomendada" una propuesta que intervenga al menos uno de esos elementos
  const nombr = res.nombradas ?? [];
  const foco = res.foco ?? [];
  const tocaNombrado = (e: Elite) => { if (foco.length) return intervieneFoco(e, foco); const n = intervenidos(e); return !nombr.length || nombr.some(x => n[x] > 0); };
  const elites = res.elites.filter(tocaNombrado);
  if (!elites.length) {
    const msg = foco.length ? 'ninguna propuesta cambia el edificio seleccionado (techo, fachadas o volumen) con este presupuesto y estas restricciones: no hay recomendada' : `ninguna propuesta interviene ${nombr.join(' ni ')} con este presupuesto y estas restricciones: no hay recomendada`;
    res.avisos?.push(msg);
    pone('sin_recomendada', `Sin cambios en ${foco.length ? 'el edificio' : nombr.join(' ni ')}: ${msg}`, res.elites[0]);
    return out;
  }
  pone('recomendada', 'La recomendada', elites[0]);
  const mejorEn = (cand: Elite[], f: (e: Elite) => number) => [...cand].sort((a, b) => f(b) - f(a) || b.fit - a.fit)[0];
  pone('mas_vertical', 'La vertical (fachadas)', mejorEn(elites.filter(e => e.fit >= elites[0].fit * 0.6), e => e.m.gasto_vertical));
  pone('mas_diversa', 'La más diversa', mejorEn(elites.filter(e => e.fit >= elites[0].fit * 0.6), e => e.m.shannon_habitats));
  // la que más transforma: más del 50 % de techos aptos y de fachadas a la calle cambian (si alguna élite lo logra)
  const cobertura = (e: Elite) => Math.min(e.m.transf.techos, e.m.transf.fachadas);
  const candT = [...elites, ...(res.transformadoras ?? [])]; const sobre = candT.filter(e => cobertura(e) > 0.5);
  const transformadora = sobre.length ? [...sobre].sort((a, b) => b.fit - a.fit)[0] : mejorEn(candT, e => Math.min(e.m.transf.techos, e.m.transf.fachadas) + 0.01 * e.m.transf.indice);
  if (transformadora && Math.min(transformadora.m.transf.techos, transformadora.m.transf.fachadas) > 0.3) { const ya = out.findIndex(o => o.e === transformadora); if (ya >= 0) out[ya].etiqueta += ' · la que más transforma'; else if (out.length < max) out.push({ nombre: 'transformadora', etiqueta: 'La que más transforma', e: transformadora }); else out[out.length - 1] = { nombre: 'transformadora', etiqueta: 'La que más transforma', e: transformadora }; }
  pone('mas_horizontal', 'La de suelo y techos', mejorEn(elites.filter(e => e.fit >= elites[0].fit * 0.6), e => -e.m.gasto_vertical));
  ejes.forEach((o, i) => pone(`pareto_${o.id}`, `La mejor en ${o.id}`, mejorEn(pareto, e => puntajes(e.mp, [o], res.N)[0] + 0 * i)));
  return out;
}

// ---------- materialización: genoma → escena 3D con intervenciones, animación y buffers ----------
export function materializar(escena: EscenaNeteo, p0: Prep, g: Genoma, m: Metricas, C: Coef, semilla = 1): EscenaNeteo {
  const p = prepDe(g, p0); const res = programaDe(g);
  const r = rng(semilla); const out: EscenaNeteo = structuredClone(escena); out.version = 'neteo-escena/0.1';
  const cambios: string[] = []; const P = C.clima;
  // modo 3: las piezas del programa entran como edificios nuevos
  if (res) for (const pz of res.piezas.filter(x => x.pieza !== 'parque')) {
    const h = cerrar(pz.huella);
    out.edificios.push({ id: pz.id, clase: pz.pieza, uso: pz.uso, huella: [h], area_m2: Math.abs(area(h)), altura_m: pz.altura_m, pisos: pz.pisos, fachadas: [], nuevo: true, intervenciones: [{ elemento: 'programa', tipo: pz.tipologia ?? pz.pieza, regla: 'programa' }] });
  }
  out.edificios.forEach((e, i) => {
    const pe = p.edificios[i]; if (!pe) return; e.fachadas = e.fachadas ?? []; e.intervenciones = e.intervenciones ?? [];
    const tn = TECHOS[g.techo[i].t];
    if (tn !== 'ninguno' && g.techo[i].f > 0.02) {
      e.techo = { tipo: tn, fraccion: +g.techo[i].f.toFixed(2), area_m2: +(pe.areaTecho * g.techo[i].f).toFixed(1), habitat: C.techos[tn].habitat,
        kwp: C.techos[tn].pv ? +((pe.areaTecho * g.techo[i].f) / P.m2_por_kwp.valor).toFixed(1) : undefined, factor_sombra: C.techos[tn].pv ? +pe.factorSombra.toFixed(2) : undefined, ifc_guid: e.techo?.ifc_guid };
      e.intervenciones.push({ elemento: 'techo', tipo: tn, ifc_guid: e.techo?.ifc_guid ?? e.ifc_guid }); cambios.push(e.id);
    }
    const jf = p0.foco?.indexOf(i) ?? -1;
    if (jf >= 0) e.foco = true;
    if (jf >= 0 && g.fo) {
      const usados: string[] = [];
      (['N', 'O', 'E', 'S'] as const).forEach((o, k) => {
        const y = g.fo![jf].fach[k]; const fnk = FACHADAS[y.t]; if (fnk === 'ninguna' || y.f <= 0.02) return;
        for (const ar of pe.aristas.filter(x => x.orient === o && !x.medianera)) {
          const z0 = ar.zDesde ?? 4; const alto = Math.max(0, pe.altura - z0); if (alto <= 0) continue;
          e.fachadas.push({ arista: [ar.a, ar.b], orientacion: o, tipo: fnk, z_desde: +z0.toFixed(1), z_hasta: +(z0 + alto * y.f).toFixed(1), habitat: C.fachadas[fnk].habitat, ifc_guid: e.ifc_guid });
        }
        if (!usados.includes(fnk)) { usados.push(fnk); e.intervenciones!.push({ elemento: 'fachada', tipo: fnk, regla: `fachada ${o}`, ifc_guid: e.ifc_guid }); }
      });
      if (usados.length && !cambios.includes(e.id)) cambios.push(e.id);
      const vr = volumenDe(pe, g.fo[jf].vol);
      if (vr) {
        const r0 = pe.anillo; const n = Math.max(1, r0.length - 1); let cx = 0, cy = 0; for (let q = 0; q < n; q++) { cx += r0[q][0]; cy += r0[q][1]; } cx /= n; cy /= n;
        const hp = pe.altura / Math.max(1, Math.round(pe.altura / 3)); let z = 0;
        e.volumen = { tipo: vr.tipo, terraza_m2: +vr.terraza.toFixed(0), m2_util: +vr.util.toFixed(0), m2_util_original: +vr.utilOriginal.toFixed(0), m2_reubicados: +vr.reubic.toFixed(0), altura_m: +vr.altura.toFixed(1),
          niveles: vr.fr.map((f, k) => { const s = Math.sqrt(f); const z0 = z; z += vr.pisos[k] * hp; return { huella: r0.map(v => [+(cx + (v[0] - cx) * s).toFixed(2), +(cy + (v[1] - cy) * s).toFixed(2)] as P), z0: +z0.toFixed(1), z1: +z.toFixed(1), pisos: vr.pisos[k] }; }) };
        e.altura_m = +vr.altura.toFixed(1);
        e.intervenciones!.push({ elemento: 'volumen', tipo: vr.tipo === 'terrazas_cascada' ? 'edificio_terrazas_cielo' : 'edificio_podio_escalonado', regla: `cambio de volumen: superficie útil ${Math.round(vr.util)} m² (original ${Math.round(vr.utilOriginal)} m², ±2 %), ${Math.round(vr.terraza)} m² de terrazas verdes` });
        if (!cambios.includes(e.id)) cambios.push(e.id);
      }
      return;
    }
    const fn = FACHADAS[g.fachada[i].t];
    if (fn !== 'ninguna' && g.fachada[i].f > 0.02) {
      let resto = g.fachada[i].f * Object.values(pe.fachadaUtil).reduce((a, b) => a + b, 0);
      for (const o of ['N', 'O', 'E', 'S'] as const) for (const ar of pe.aristas.filter(x => x.orient === o && !x.medianera)) {
        const alto = Math.max(0, pe.altura - 4); const a = ar.largo * alto; if (resto <= 0 || a <= 0) continue;
        const frac = Math.min(1, resto / a); resto -= a * frac;
        e.fachadas.push({ arista: [ar.a, ar.b], orientacion: o, tipo: fn, z_desde: 4, z_hasta: +(4 + alto * frac).toFixed(1), habitat: C.fachadas[fn].habitat, ifc_guid: e.ifc_guid });
      }
      e.intervenciones.push({ elemento: 'fachada', tipo: fn, ifc_guid: e.ifc_guid }); if (!cambios.includes(e.id)) cambios.push(e.id);
    }
  });
  const parcelas = p.anillosParcelas?.length ? p.anillosParcelas : [p.anilloManzana];
  const bb = parcelas.flat().reduce((b, q) => [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])], [1e9, 1e9, -1e9, -1e9]);
  // ISS2 (#7): además de las huellas de la escena, excluye las del mapa (Overture) con un retranqueo de 2 m: si al catastro le
  // falta una construcción o su huella es más chica, el árbol de suelo no queda «parado» dentro de un edificio real
  const ocupadas = (escena.huellas_ocupadas ?? []).filter(h => h.length > 2);
  const RETRANQUEO = 2;
  const cercaDe = (q: P, h: P[]) => { for (let i = 0, j = h.length - 1; i < h.length; j = i++) { const [ax, ay] = h[j], [bx, by] = h[i]; const dx = bx - ax, dy = by - ay; const L = dx * dx + dy * dy;
    const t = L > 0 ? Math.max(0, Math.min(1, ((q[0] - ax) * dx + (q[1] - ay) * dy) / L)) : 0; if (Math.hypot(q[0] - ax - t * dx, q[1] - ay - t * dy) < RETRANQUEO) return true; } return false; };
  const libre = (q: P) => parcelas.some(a => puntoEnPoligono(q, a)) && !p.edificios.some(e => e.anillo.length > 2 && puntoEnPoligono(q, e.anillo))
    && !ocupadas.some(h => puntoEnPoligono(q, h) || cercaDe(q, h));
  // lo existente (árboles del CHM, superficies existentes) se conserva siempre: es fijo y suma a la sombra en base y propuesta
  out.vegetacion = (escena.vegetacion ?? []).filter(v => v.existente).map(v => ({ ...v }));
  out.superficies = (escena.superficies ?? []).filter(x => x.existente).map(x => ({ ...x }));
  if (res && res.area_parque_m2 > 0) for (const pz of res.piezas.filter(x => x.pieza === 'parque')) out.superficies.push({ tipo: 'parque', area_m2: +Math.abs(area(cerrar(pz.huella))).toFixed(1), poligono: [cerrar(pz.huella)], habitat: 'bosque_esclerofilo' });
  // F11: tope fijo de 400 marcadores para TODO el suelo plantado (antes 400 por tipo, y el que saturaba deformaba la mezcla):
  // si la propuesta pide más, todos los tipos se escalan por el mismo factor, así el muestreo conserva la composición real
  // (un marcador = 4 m² de miyawaki o 10 m² de pradera o jardín de lluvia, como antes; restos al mayor resto)
  const plantados = SUELOS.map((sn, k) => ({ sn, a: p.areaLibre * g.suelo[k] })).filter(x => x.a >= 5 && (x.sn === 'miyawaki' || x.sn === 'pradera_nativa' || x.sn === 'jardin_lluvia'));
  const marcBruto = plantados.map(x => x.a / (x.sn === 'miyawaki' ? 4 : 10)); const totBruto = marcBruto.reduce((a, b) => a + b, 0);
  const marcN = new Map<string, number>(); {
    const f = totBruto > TOPE_MARCADORES ? TOPE_MARCADORES / totBruto : 1; const base = marcBruto.map(x => Math.floor(x * f));
    let resto = Math.min(TOPE_MARCADORES, Math.round(totBruto * f)) - base.reduce((a, b) => a + b, 0);
    marcBruto.map((x, i) => ({ i, r: x * f - base[i] })).sort((a, b) => b.r - a.r).forEach(({ i }) => { if (resto > 0) { base[i]++; resto--; } });
    plantados.forEach((x, i) => marcN.set(x.sn, base[i]));
  }
  SUELOS.forEach((sn, k) => {
    const a = p.areaLibre * g.suelo[k]; if (a < 5) return;
    out.superficies!.push({ tipo: sn, area_m2: +a.toFixed(1), habitat: C.suelo[sn].habitat });
    if (sn === 'miyawaki' || sn === 'pradera_nativa' || sn === 'jardin_lluvia') {
      const esp = C.especies_nativas[C.suelo[sn].habitat] ?? []; const nMarc = marcN.get(sn) ?? 0;
      for (let n = 0, intentos = 0; n < nMarc && intentos < nMarc * 60; intentos++) {
        const q: P = [bb[0] + r() * (bb[2] - bb[0]), bb[1] + r() * (bb[3] - bb[1])]; if (!libre(q)) continue;
        out.vegetacion!.push({ pos: [+q[0].toFixed(1), +q[1].toFixed(1)], tipo: sn, especie: esp[Math.floor(r() * esp.length)], altura_m: sn === 'miyawaki' ? +(3 + r() * 7).toFixed(1) : +(0.3 + r()).toFixed(1), ubicacion: 'predio', regla: `suelo:${sn}` }); n++;
      }
    }
  });
  const ac = C.calle.arbol_calle;
  for (const c of p.callesPeatonales) {
    const n = Math.floor((c.largo / ac.espaciado_m) * g.calle.arboles); if (n === 0) continue;
    for (let j = 0; j < n; j++) {
      const s = ((j + 0.5) / n) * c.largo; let acu = 0;
      for (let i = 0; i < c.eje.length - 1; i++) {
        const l = Math.hypot(c.eje[i + 1][0] - c.eje[i][0], c.eje[i + 1][1] - c.eje[i][1]);
        if (acu + l >= s) { const u = (s - acu) / l; const esp = C.especies_nativas.arbolado_nativo;
          out.vegetacion!.push({ pos: [+(c.eje[i][0] + u * (c.eje[i + 1][0] - c.eje[i][0])).toFixed(1), +(c.eje[i][1] + u * (c.eje[i + 1][1] - c.eje[i][1])).toFixed(1)], tipo: 'arbol_calle', calle: c.nombre, especie: esp[j % esp.length], altura_m: 8, ubicacion: 'vereda', regla: 'calle:arbol_calle' }); break; }
        acu += l;
      }
    }
    if (g.calle.permeable > 0.02) out.superficies!.push({ tipo: 'pavimento_permeable_calle', calle: c.nombre, area_m2: +(c.largo * C.calle.pavimento_permeable_calle.ancho_m * g.calle.permeable).toFixed(1) });
  }
  for (const c of p.callesLocales ?? []) {
    const n = Math.floor(((c.largo * 2) / ac.espaciado_m) * g.calle.arboles); if (n === 0) continue;
    const u0 = ubicarArbol(c.ancho, !p.soloVereda); if (!u0.ubicacion) continue; const off = u0.ubicacion === 'vereda' ? c.calzada / 2 + c.ancho / 2 : c.calzada / 2 - 0.8;
    for (let j = 0; j < n; j++) {
      const lado = j % 2 ? 1 : -1; const s = ((Math.floor(j / 2) + 0.5) / Math.ceil(n / 2)) * c.largo; let acu = 0;
      for (let i = 0; i < c.eje.length - 1; i++) {
        const a = c.eje[i], b = c.eje[i + 1]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (acu + l >= s && l > 0) { const u = (s - acu) / l; const nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
          const q: P = [a[0] + u * (b[0] - a[0]) + nx * off * lado, a[1] + u * (b[1] - a[1]) + ny * off * lado];
          if (!p.edificios.some(e => e.anillo.length > 2 && puntoEnPoligono(q, e.anillo)))
            out.vegetacion!.push({ pos: [+q[0].toFixed(1), +q[1].toFixed(1)], tipo: 'arbol_calle', calle: c.nombre, especie: C.especies_nativas.arbolado_nativo[j % 4], altura_m: 7, ubicacion: u0.ubicacion ?? 'oreja', regla: `calle:arbol_calle; ${u0.regla}: ${u0.motivo}` });
          break; }
        acu += l;
      }
    }
    if (g.calle.permeable > 0.02) out.superficies!.push({ tipo: 'pavimento_permeable_calle', calle: c.nombre, area_m2: +(c.largo * c.ancho * 2 * g.calle.permeable).toFixed(1), en_ruta_accesible: true });
  }
  if ((p.callesLocales ?? []).length && g.calle.arboles > 0.02) {
    const ore = out.vegetacion!.filter(v => v.ubicacion === 'oreja').length;
    if (ore) out.avisos = [...(out.avisos ?? []), `${ore} árboles van en orejas en la calzada: las veredas de ${(p.callesLocales[0]?.ancho ?? 1.8).toFixed(1)} m no dejan 1,20 m libres con alcorque (OGUC 2.2.8, DS 30/2023)`];
  }
  // G19 (doc 19 §3.2, fuente 1): la especie del árbol de calle sale del ancho de vereda donde va (dato o supuesto por clase)
  const anchoCalle = new Map<string, number>([...p.callesPeatonales.map(c => [c.nombre, c.ancho] as [string, number]), ...(p.callesLocales ?? []).map(c => [c.nombre, c.ancho] as [string, number])]);
  // F11: la mezcla de especies depende del lugar (comuna, gradiente de precipitación y distancia a cerro y río; ver sitioEspecies)
  const sitio = sitioEspecies((escena.origen as any)?.lonlat, (escena.origen as any)?.comuna);
  balancearEspecies(out.vegetacion!, n => (n ? anchoCalle.get(n) : undefined), sitio);
  if (sitio) (out as any).especies_lugar = { aridez: +sitio.aridez.toFixed(2), frescor: +sitio.frescor.toFixed(2), ladera: +sitio.ladera.toFixed(2), nota: sitio.nota };
  // obras de accesibilidad compradas (M4): para la capa 3D, la ficha y "por qué está aquí"
  if (g.acceso && p0.acceso) {
    const A = p0.acceso; const ll = out.origen?.lonlat; const kx = ll ? 111320 * Math.cos((ll[1] * Math.PI) / 180) : 0;
    const ea = evaluarBits(A, g.acceso);
    out.obras_acceso = A.obras.map((o, i) => ({ o, i })).filter(x => g.acceso![x.i]).map(({ o }) => ({ id: o.id, tipologia: o.tipologia, costo_uf: +o.costoUF.toFixed(2), evidencia: o.evidencia, lonlat: o.lonlat,
      pos: ll ? [+((o.lonlat[0] - ll[0]) * kx).toFixed(1), +((o.lonlat[1] - ll[1]) * 110540).toFixed(1)] as P : undefined }));
    out.rutas_accesibles = ea.completos.map(k => ({ id: A.paquetes[k].id, destino: A.paquetes[k].destino, largo_m: A.paquetes[k].largo, personas: A.paquetes[k].personas, geometria: A.paquetes[k].geometria }));
    if (out.obras_acceso.length) cambios.push(...out.obras_acceso.map(x => x.id));
  }
  // accesibilidad universal (M3): reglas duras sobre lo materializado; el panel muestra los avisos
  const anchos = new Map<string, number>([...p.callesPeatonales.map(c => [c.nombre, c.ancho] as [string, number]), ...(p.callesLocales ?? []).map(c => [c.nombre, c.ancho] as [string, number])]);
  const acc = aplicarAccesibilidad(out, n => anchos.get(n) ?? ANCHO_PASEO_SUPUESTO, false);
  out.avisos = [...(out.avisos ?? []), ...acc.avisos, ...(g.calle.arboles > 0.02 ? p.callesSinArbol.map(c => `${c.nombre}: ${c.motivo}`) : [])];
  out.vegetacion!.forEach(v => (v.t_aparicion = v.existente ? 0 : +(9 + Math.min(6, Math.hypot(v.pos[0], v.pos[1]) / 25) + r() * 0.6).toFixed(2)));
  out.animacion = { duracion_s: 16, fases: [
    { fase: 'desconstruir', t0: 0, dur: 2, objetivos: cambios, efecto: 'techos y fachadas actuales se desvanecen a gris y bajan 0,5 m' },
    ...(res ? [{ fase: 'programa' as const, t0: 1, dur: 2, objetivos: res.piezas.map(x => x.id), efecto: 'las piezas del programa suben desde el suelo' }] : []),
    { fase: 'techos', t0: 2, dur: 3, objetivos: out.edificios.filter(e => e.techo?.tipo && e.techo.tipo !== 'plano').map(e => e.id), efecto: 'capa de techo sube desde el borde, PV se despliega fila a fila' },
    { fase: 'fachadas', t0: 4, dur: 4, objetivos: out.edificios.filter(e => e.fachadas.length).map(e => e.id), efecto: 'jardineras y brise-soleil crecen de z_desde a z_hasta (escala Y)' },
    { fase: 'suelo', t0: 7, dur: 2, objetivos: out.superficies!.map(s => s.tipo), efecto: 'cambio de material del suelo con barrido radial' },
    { fase: 'crecer', t0: 9, dur: 7, objetivos: ['vegetacion'], efecto: 'cada planta escala de 0 a su altura en t_aparicion + 1,5 s (ease-out)' },
  ] };
  out.metricas = m;
  quitarEnHumedales(out);   // restricción dura de humedales urbanos (Ley 21.202, M6): nada nuevo dentro del polígono
  return out;
}

// ---------- especies: catálogo de data/neteo/especies.json y reparto que respeta la regla 10-20-30 ----------
// G19 (doc 19 §3.1-3.2): antes el reparto recorría el grupo siempre en el mismo orden, así que dos zonas con el mismo número de
// árboles recibían exactamente las mismas especies. Ahora el árbol de calle se elige por su contexto (dato, no azar):
//  - clima de Santiago (≈ 280 mm/año): fuera las especies WUCOLS H (canelo, sauce) en la calle;
//  - vereda angosta (< 3 m) u oreja en la calzada: fuera las de ramas péndulas bajas (ACC-03, 2,1 m libres) y raíces superficiales;
//  - copa objetivo = 2,4 × ancho de vereda (4-12 m): la vereda de 1,8 m pide copa chica (boldo, espino, molle), la de 5 m copa grande
//    (peumo, pimiento, lingue). La regla 10-20-30 se sigue cumpliendo dentro del grupo apto.
//  - la altura y el radio de copa dibujados (y usados por la sombra) salen del rango adulto de la especie, con semilla por posición.
interface Esp { nombre: string; genero: string; familia: string; copa: number; copaMax: number; alt: [number, number]; copaR: [number, number]; wucols: string; riesgos: string[]; habitat: string }
let POOLS: Record<string, Esp[]> | null = null;
export function registrarEspecies(j: any) {
  const L: any[] = (j?.especies ?? []).filter((e: any) => String(e.origen).startsWith('nativ') && e.recomendada !== false);
  const rango = (x: any, d: number): [number, number] => Array.isArray(x) && x.length === 2 ? [+x[0], +x[1]] : [d, d];
  const de = (f: (e: any) => boolean): Esp[] => L.filter(f).map(e => { const cr = rango(e.copa_diametro_m, 6); return { nombre: `${e.nombre_cientifico} (${String(e.nombre_comun).toLowerCase()})`, genero: String(e.nombre_cientifico).split(' ')[0], familia: e.familia,
    copa: (cr[0] + cr[1]) / 2, copaMax: cr[1], alt: rango(e.altura_adulta_m, 8), copaR: cr, wucols: String(e.agua?.wucols ?? 'M'), riesgos: (e.riesgos ?? []).map((r: any) => String(r).toLowerCase()),
    habitat: `${e.tolerancias?.suelo ?? ''} ${e.tolerancias?.sequia ? 'sequia ' + e.tolerancias.sequia : ''} ${e.notas ?? ''}`.toLowerCase() }; });
  const usa = (e: any, u: string) => (e.uso_neteo ?? []).includes(u);
  POOLS = {
    arbol_calle: de(e => e.tipo === 'arbol' && (usa(e, 'calle') || usa(e, 'parque'))),
    miyawaki: de(e => usa(e, 'bosque_miyawaki')),
    jardin_lluvia: de(e => usa(e, 'jardin_lluvia') || usa(e, 'humedal')),
    pradera_nativa: de(e => usa(e, 'techo_extensivo') || ['herbacea', 'cubresuelo', 'suculenta', 'arbusto'].includes(e.tipo) && usa(e, 'parque')),
  };
}
function poolsNode() {
  const proc = (globalThis as any).process; if (POOLS || !proc?.getBuiltinModule) return;
  try { const fs = proc.getBuiltinModule('fs'); registrarEspecies(JSON.parse(fs.readFileSync(`${proc.env?.NETEO_RAIZ ?? proc.cwd()}/data/neteo/especies.json`, 'utf8'))); } catch { /* sin catálogo: listas del prototipo */ }
}
/** Copa objetivo (m) para un árbol de calle según dónde va: 2,4 × ancho de vereda, acotada a 4-12 m; oreja en la calzada → 5 m. */
export function copaObjetivo(ancho: number | undefined, ubicacion?: string) {
  if (ubicacion === 'oreja') return 5;
  return Math.min(12, Math.max(4, 2.4 * (ancho ?? ANCHO_PASEO_SUPUESTO)));
}
/** Grupo apto para un árbol de calle: filtros duros por agua, accesibilidad y raíces; si nada pasa, se usa el grupo completo. */
function aptas(pool: Esp[], ancho: number | undefined, ubicacion?: string) {
  const angosta = ubicacion === 'oreja' || (ancho ?? ANCHO_PASEO_SUPUESTO) < 3;
  const D = copaObjetivo(ancho, ubicacion);
  // duro: agua (WUCOLS H fuera), accesibilidad y raíces en vereda angosta, y copa adulta media ≤ 1,6·D (un belloto de 9 m de copa
  // no va en una oreja de 1,8 m). Si eso deja < 10 especies, la regla 10-20-30 puede no cumplirse y el evaluador lo dice.
  const duro = pool.filter(e => e.wucols !== 'H' && e.copa <= D * 1.6
    && !(angosta && e.riesgos.some(r => /p[eé]ndulas bajas|ra[ií]ces superficiales|ra[ií]ces invasivas/.test(r))));
  if (duro.length < 2) return pool;
  // ventana de copa [0,6·D, 1,3·D]; si deja menos de 10 especies, se completa con las de copa más cercana a D para que la
  // regla 10-20-30 (ninguna especie > 10 %) siga siendo alcanzable: la diversidad manda sobre el ajuste fino
  const orden = [...duro].sort((a, b) => Math.abs(a.copa - D) - Math.abs(b.copa - D) || a.nombre.localeCompare(b.nombre));
  const ventana = orden.filter(e => e.copa >= D * 0.6 && e.copa <= D * 1.3);
  return ventana.length >= 10 ? ventana : orden.slice(0, Math.min(orden.length, 10));
}
// ---------- F11: especies según el lugar ----------
// data/ no trae piso vegetacional (Luebert y Pliscoff) ni suelo por predio, así que se usan proxies, y se dice así:
//  - aridez: gradiente oeste-este de precipitación de la cuenca (Pudahuel ≈ 260 mm, Quinta Normal ≈ 312 mm, Las Condes ≈ 390 mm;
//    normales DMC, ajuste lineal por longitud) → espinal y matorral de suelo pobre (espino, tevo, huingán, romerillo, colliguay);
//  - frescor: cercanía al río Mapocho (eje aproximado) y menor aridez → bosque esclerófilo de quebrada (peumo, belloto, naranjillo, maqui);
//  - ladera: cercanía a cerros isla (Santa Lucía, San Cristóbal, Blanco, Renca, Calán) → suelo pedregoso y bien drenado (quillay, boldo, molle, guayacán).
// La afinidad de cada especie sale de su ficha en especies.json (WUCOLS y tolerancias.suelo / notas de hábitat), no de una lista a mano.
export interface SitioEspecies { aridez: number; frescor: number; ladera: number; nota: string }
const CERROS: [number, number, string][] = [[-70.6436, -33.4405, 'Santa Lucía'], [-70.6305, -33.4235, 'San Cristóbal'], [-70.6460, -33.4240, 'Blanco'], [-70.7220, -33.3920, 'Renca'], [-70.5550, -33.4100, 'Calán']];
const MAPOCHO: [number, number][] = [[-70.53, -33.385], [-70.58, -33.405], [-70.61, -33.4265], [-70.635, -33.432], [-70.655, -33.4335], [-70.68, -33.428], [-70.71, -33.42], [-70.74, -33.412], [-70.77, -33.42], [-70.80, -33.44]];
const kmLL = (a: [number, number], b: [number, number]) => Math.hypot((a[0] - b[0]) * 92.9, (a[1] - b[1]) * 110.9);
export function sitioEspecies(ll?: [number, number], comuna?: string): SitioEspecies | null {
  if (!ll || !isFinite(ll[0]) || !isFinite(ll[1])) return null;
  const pp = 312 + 520 * (ll[0] + 70.68); const aridez = Math.min(1, Math.max(0, (380 - pp) / 120));
  let dRio = Infinity; for (let i = 0; i < MAPOCHO.length - 1; i++) { const a = MAPOCHO[i], b = MAPOCHO[i + 1]; for (let t = 0; t <= 1; t += 0.05) dRio = Math.min(dRio, kmLL(ll, [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])])); }
  const c = CERROS.map(x => ({ d: kmLL(ll, [x[0], x[1]]), n: x[2] })).sort((a, b) => a.d - b.d)[0];
  const frescor = Math.exp(-dRio / 0.6) * (1 - 0.6 * aridez); const ladera = Math.exp(-c.d / 0.8);
  return { aridez, frescor, ladera, nota: `Especies según el lugar${comuna ? ` (${String(comuna).toLowerCase()})` : ''} por proxy, sin piso vegetacional en los datos: ≈ ${Math.round(pp)} mm/año por gradiente oeste-este, río a ${dRio.toFixed(1)} km, cerro ${c.n} a ${c.d.toFixed(1)} km.` };
}
const XER: Record<string, number> = { VL: 1, L: 0.6, M: 0.2, H: 0 };
/** Afinidad 0-3 de una especie con el lugar (dato de su ficha × proxy del lugar). */
function afinidad(e: Esp, s: SitioEspecies) {
  const x = XER[e.wucols] ?? 0.4; const h = e.habitat;
  const seco = /pobre|degradad|compactad|arcill|salin|espin|matorral/.test(h) ? 1 : 0;
  const fresco = /fresco|profundo|quebrada|umbr|h[uú]med|ribera|anegam|riego/.test(h) ? 1 : 0;
  const ladera = /pedregos|rocos|ladera|cerro|bien drenado|muy drenado/.test(h) ? 1 : 0;
  return s.aridez * (x + seco) + s.frescor * 2 * ((1 - x) + fresco) + s.ladera * 2 * ladera;
}
/** Cuotas por especie para el lugar: peso exp(2·afinidad), ninguna > 10 % (regla 10-20-30) si el grupo alcanza. */
function cuotasLugar(pool: Esp[], s: SitioEspecies) {
  const w = pool.map(e => Math.exp(2 * afinidad(e, s))); const cap = Math.max(0.1, 1 / pool.length);
  const q = new Array(pool.length).fill(0); let libres = pool.map((_, i) => i), resto = 1;
  for (let it = 0; it < pool.length && libres.length; it++) {
    const W = libres.reduce((a, i) => a + w[i], 0); const sobre = libres.filter(i => (resto * w[i]) / W > cap);
    if (!sobre.length) { libres.forEach(i => (q[i] = (resto * w[i]) / W)); break; }
    sobre.forEach(i => { q[i] = cap; resto -= cap; }); libres = libres.filter(i => !sobre.includes(i));
  }
  return new Map(pool.map((e, i) => [e.nombre, q[i]]));
}
const hashPos = (q: P, k = 0) => { const s = Math.sin(q[0] * 12.9898 + q[1] * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); };
/** Reasigna especies a la vegetación nueva eligiendo siempre la de menor uso (y luego la de género y familia menos usados) dentro
 *  del grupo apto para su tipo y contexto: ninguna especie pasa del 10 %, ningún género del 20 % ni familia del 30 % si el grupo
 *  alcanza. El desempate es la cercanía de la copa a la copa objetivo de esa vereda (dato), no el orden del catálogo. */
// (TOPE_MARCADORES: tope fijo de marcadores de suelo plantado por propuesta)
export function balancearEspecies(veg: VegetacionNeteo[], anchoDe?: (calle: string | undefined) => number | undefined, sitio?: SitioEspecies | null) {
  poolsNode(); if (!POOLS) return;
  const cE = new Map<string, number>(), cG = new Map<string, number>(), cF = new Map<string, number>();
  // F11: miyawaki, pradera y jardín de lluvia ya no se reparten parejo entre las mismas especies: cada lugar tiene su mezcla
  // (cuotas por afinidad de hábitat, ninguna especie > 10 %) y los marcadores la reproducen por el método del mayor déficit.
  if (sitio) for (const tipo of ['miyawaki', 'pradera_nativa', 'jardin_lluvia']) {
    const pool = POOLS[tipo]; const vs = veg.filter(v => !v.existente && v.tipo === tipo); if (!pool?.length || !vs.length) continue;
    const q = cuotasLugar(pool, sitio); const usados = new Map<string, number>();
    vs.forEach((v, n) => {
      let mejor = pool[0], md = -Infinity;
      for (const e of pool) { const d = (q.get(e.nombre) ?? 0) * (n + 1) - (usados.get(e.nombre) ?? 0); if (d > md + 1e-9) { md = d; mejor = e; } }
      v.especie = mejor.nombre; usados.set(mejor.nombre, (usados.get(mejor.nombre) ?? 0) + 1);
    });
  }
  for (const v of veg) {
    if (v.existente) continue; const base = POOLS[v.tipo]; if (!base?.length) continue;
    if (sitio && v.tipo !== 'arbol_calle' && v.tipo in { miyawaki: 1, pradera_nativa: 1, jardin_lluvia: 1 }) continue;
    const calle = v.tipo === 'arbol_calle'; const ancho = calle ? anchoDe?.(v.calle) : undefined;
    const pool = calle ? aptas(base, ancho, v.ubicacion) : base; const D = calle ? copaObjetivo(ancho, v.ubicacion) : 0;
    let mejor = pool[0], pm = Infinity;
    for (const e of pool) { const k = (cE.get(e.nombre) ?? 0) * 100 + (cG.get(e.genero) ?? 0) * 10 + (cF.get(e.familia) ?? 0) + (calle ? Math.min(0.9, Math.abs(e.copa - D) / 12) + (sitio ? 0.09 * (1 - afinidad(e, sitio) / 3) : 0) : 0); if (k < pm) { pm = k; mejor = e; } }
    v.especie = mejor.nombre; cE.set(mejor.nombre, (cE.get(mejor.nombre) ?? 0) + 1); cG.set(mejor.genero, (cG.get(mejor.genero) ?? 0) + 1); cF.set(mejor.familia, (cF.get(mejor.familia) ?? 0) + 1);
    if (calle) {   // tamaño a ~15 años: entre el 35 % y el 65 % del rango adulto de la especie, con semilla por posición (determinista)
      const h = hashPos(v.pos), u = 0.35 + 0.3 * h;
      v.altura_m = +(mejor.alt[0] + (mejor.alt[1] - mejor.alt[0]) * u).toFixed(1);
      v.radio_copa_m = +((mejor.copaR[0] + (mejor.copaR[1] - mejor.copaR[0]) * u) / 2).toFixed(1);
    }
  }
}

const TOPE_MARCADORES = 400;
const UBIC = { vereda: 0, oreja: 1, bandejon: 2, predio: 3 } as const;
const TIPOS_PLANTA = ['miyawaki', 'jardin_lluvia', 'pradera_nativa', 'arbol_calle', 'arbol_existente'];
/** Instancias listas para Three.js (layout en tipos.ts STRIDE). */
export function buffers(esc: EscenaNeteo) {
  const pv: number[] = [], fa: number[] = [], pl: number[] = [];
  for (const e of esc.edificios) {
    if (e.techo?.kwp) { const h = e.huella[0]; let cx = 0, cy = 0; const n = Math.max(1, h.length - 1); for (let i = 0; i < n; i++) { cx += h[i][0]; cy += h[i][1]; } pv.push(cx / n, cy / n, e.altura_m, e.techo.kwp); }
    for (const f of e.fachadas ?? []) fa.push(f.arista[0][0], f.arista[0][1], f.arista[1][0], f.arista[1][1], f.z_desde, f.z_hasta, Math.max(0, FACHADAS.indexOf(f.tipo)), 'NOES'.indexOf(f.orientacion));
  }
  for (const v of esc.vegetacion ?? []) pl.push(v.pos[0], v.pos[1], v.altura_m, Math.max(0, TIPOS_PLANTA.indexOf(v.tipo)), v.t_aparicion ?? 0, UBIC[v.ubicacion ?? 'predio']);
  const out = { pv: new Float32Array(pv), fachadas: new Float32Array(fa), plantas: new Float32Array(pl) };
  void STRIDE; return out;
}

// Coeficientes del sustituto (copia exacta de scripts/neteo/prototipo/coeficientes_prototipo.json, para que el Worker no
// dependa de rutas fuera de visor/). Los del evaluador completo salen de data/neteo/coeficientes.json por id (evaluador.ts).
export const COEF_PROTOTIPO: Coef = {"version":"coef-prototipo/0.1","nota":"Coeficientes simples para demostrar la arquitectura. Cuando data/neteo publique sus catálogos con fuente (intervenciones, costos, emisiones), el evaluador debe leerlos de allí. 'estimado' = orden de magnitud de literatura o mercado, no calibrado.","uf_clp":{"valor":41474.35,"fuente":"mindicador.cl, 05-12-2026 (data/neteo/costos/raw/mindicador.json)","confianza":"medido"},"clima":{"precip_mm_anio":{"valor":280,"fuente":"Entre la normal 1991-2020 de Quinta Normal (~312 mm, DMC) y la megasequía 2010-2022","confianza":"estimado"},"pv_kwh_kwp_anio":{"valor":1763,"fuente":"PVGIS ERA5 2005-2020, Santiago, c-Si, 14% pérdidas, inclinación 20° al norte (data/neteo/solar/raw/pvgis_pvcalc_N_20.json)","confianza":"modelado"},"m2_por_kwp":{"valor":6.0,"fuente":"Módulo ~220 W/m² con separación entre filas en techo plano","confianza":"estimado"},"fe_red_kgco2_kwh":{"valor":0.3,"fuente":"Factor de emisión del SEN 2024, orden de magnitud CEN (Coordinador Eléctrico Nacional)","confianza":"estimado"},"vida_util_anios":{"valor":25,"fuente":"Amortización del carbono incorporado","confianza":"estimado"}},"techos":{"ninguno":{"uf_m2":0,"co2_incorp_kg_m2":0,"co2_secuestro_kg_m2_anio":0,"kwh_ahorro_m2_anio":0,"retencion":0.0,"riego_m3_m2_anio":0,"fresco":0,"habitat":null,"carga_kg_m2":0},"techo_frio":{"uf_m2":0.4,"co2_incorp_kg_m2":3,"co2_secuestro_kg_m2_anio":0,"kwh_ahorro_m2_anio":3,"retencion":0.0,"riego_m3_m2_anio":0,"fresco":0.5,"habitat":null,"carga_kg_m2":2},"techo_verde_nativo":{"uf_m2":1.6,"co2_incorp_kg_m2":25,"co2_secuestro_kg_m2_anio":0.3,"kwh_ahorro_m2_anio":4,"retencion":0.5,"riego_m3_m2_anio":0.12,"fresco":0.8,"habitat":"pradera_xerofita","carga_kg_m2":120},"techo_parque":{"uf_m2":4.5,"co2_incorp_kg_m2":60,"co2_secuestro_kg_m2_anio":0.8,"kwh_ahorro_m2_anio":6,"retencion":0.7,"riego_m3_m2_anio":0.45,"fresco":1.0,"habitat":"jardin_esclerofilo","carga_kg_m2":450},"solar_pv":{"uf_m2":3.9,"co2_incorp_kg_m2":100,"co2_secuestro_kg_m2_anio":0,"kwh_ahorro_m2_anio":0,"retencion":0.0,"riego_m3_m2_anio":0,"fresco":0.3,"habitat":null,"carga_kg_m2":20,"pv":true},"biosolar":{"uf_m2":5.0,"co2_incorp_kg_m2":115,"co2_secuestro_kg_m2_anio":0.2,"kwh_ahorro_m2_anio":3,"retencion":0.45,"riego_m3_m2_anio":0.12,"fresco":0.7,"habitat":"pradera_xerofita","carga_kg_m2":140,"pv":true,"pv_factor":0.85}},"_fuentes_techos":"Costos: mercado chileno 2025-2026 en UF/m² (estimado). Secuestro de techo verde: Getter et al. 2009, Environ. Sci. Technol. 43:7564 (375 gC/m² en 2 años, se usa un valor de largo plazo menor). Retención: FLL 2018 y literatura de techos extensivos (40-60% anual). PV incorporado ~600 kgCO2e/kWp / 6 m² por kWp. Biosolar: PV sobre techo verde (Hui y Chan 2011; efecto de enfriamiento del módulo), estimado.","fachadas":{"ninguna":{"uf_m2":0,"co2_incorp_kg_m2":0,"kwh_ahorro_m2_anio":{"N":0,"O":0,"E":0,"S":0},"riego_m3_m2_anio":0,"fresco":0,"habitat":null},"brise_jardinera":{"uf_m2":5.5,"co2_incorp_kg_m2":45,"kwh_ahorro_m2_anio":{"N":10,"O":11,"E":5,"S":0},"riego_m3_m2_anio":0.25,"fresco":0.4,"habitat":"jardinera_nativa"},"fachada_verde":{"uf_m2":8.0,"co2_incorp_kg_m2":50,"kwh_ahorro_m2_anio":{"N":8,"O":9,"E":5,"S":1},"riego_m3_m2_anio":0.55,"fresco":0.7,"habitat":"muro_vivo"},"enredadera_cables":{"uf_m2":1.8,"co2_incorp_kg_m2":8,"kwh_ahorro_m2_anio":{"N":6,"O":7,"E":3,"S":0},"riego_m3_m2_anio":0.15,"fresco":0.5,"habitat":"trepadoras_nativas"}},"_fuentes_fachadas":"Ahorro eléctrico de enfriamiento por m² de fachada sombreada (hemisferio sur: N y O reciben más sol), COP ~3, estimado. Pérez et al. 2014 (Renew. Sust. Energy Rev. 39:139) para fachadas verdes. Costos estimados de mercado.","suelo":{"miyawaki":{"uf_m2":0.9,"co2_incorp_kg_m2":2,"co2_secuestro_kg_m2_anio":0.4,"retencion":0.85,"riego_m3_m2_anio":0.25,"fresco":1.5,"habitat":"bosque_esclerofilo","plantas_m2":3},"jardin_lluvia":{"uf_m2":1.3,"co2_incorp_kg_m2":10,"co2_secuestro_kg_m2_anio":0.1,"retencion":0.9,"riego_m3_m2_anio":0.05,"fresco":0.8,"habitat":"humedal_estacional"},"pavimento_permeable":{"uf_m2":1.6,"co2_incorp_kg_m2":30,"co2_secuestro_kg_m2_anio":0,"retencion":0.7,"riego_m3_m2_anio":0,"fresco":0.3,"habitat":null},"pradera_nativa":{"uf_m2":0.5,"co2_incorp_kg_m2":2,"co2_secuestro_kg_m2_anio":0.15,"retencion":0.6,"riego_m3_m2_anio":0.1,"fresco":0.7,"habitat":"pradera_xerofita"}},"_fuentes_suelo":"Miyawaki: 3 plantas/m² (Miyawaki 1999; Schirone et al. 2011 sobre sus límites); secuestro de bosque esclerófilo joven en clima mediterráneo seco, estimado bajo (no se usan cifras de marketing). Retención: coeficientes de escorrentía de superficies permeables, estimado.","calle":{"arbol_calle":{"uf_unidad":6,"co2_incorp_kg":20,"co2_secuestro_kg_anio":15,"riego_m3_anio":1.2,"copa_m2":30,"espaciado_m":9,"habitat":"arbolado_nativo"},"pavimento_permeable_calle":{"uf_m2":1.6,"ancho_m":4}},"_fuentes_calle":"Árbol urbano nativo joven-adulto (quillay, peumo, maitén) ~10-25 kgCO2/año (i-Tree, orden de magnitud), estimado. Copa 30 m² a los 10-15 años.","enfriamiento":{"deltaT_por_fraccion_fresca":-2.0,"fuente":"Índice: ΔT aire peatonal ≈ −0,2 °C por cada +10 % de superficie 'fresca' equivalente; orden de magnitud de Bowler et al. 2010 (Landsc. Urban Plan. 97:147) y Ziter et al. 2019 (PNAS 116:7575)","confianza":"estimado"},"especies_nativas":{"bosque_esclerofilo":["Quillaja saponaria (quillay)","Peumus boldus (boldo)","Cryptocarya alba (peumo)","Lithraea caustica (litre)","Schinus latifolius (molle)","Maytenus boaria (maitén)","Acacia caven (espino)","Escallonia pulverulenta (corontillo)","Colliguaja odorifera (colliguay)","Baccharis linearis (romerillo)"],"pradera_xerofita":["Puya berteroniana (chagual)","Echinopsis chiloensis (quisco)","Alstroemeria ligtu (liuto)","Sisyrinchium striatum","Nassella chilensis (coirón)","Calceolaria thyrsiflora (capachito)"],"trepadoras_nativas":["Lapageria rosea (copihue, en sombra)","Proustia pyrifolia (tola blanca)","Tropaeolum tricolor (soldadito)","Bomarea salsilla"],"jardinera_nativa":["Lobelia excelsa (tabaco del diablo)","Fuchsia magellanica (chilco)","Salvia gilliesii","Mimulus luteus (berro amarillo)"],"muro_vivo":["Fuchsia magellanica (chilco)","Calceolaria spp.","Alstroemeria spp.","Haplopappus spp."],"humedal_estacional":["Juncus procerus (junquillo)","Mimulus luteus","Cyperus eragrostis (cortadera)","Equisetum bogotense (hierba del platero)"],"arbolado_nativo":["Quillaja saponaria (quillay)","Maytenus boaria (maitén)","Cryptocarya alba (peumo)","Schinus areira (pimiento)"],"jardin_esclerofilo":["Peumus boldus (boldo)","Escallonia pulverulenta","Puya chilensis"]}};
