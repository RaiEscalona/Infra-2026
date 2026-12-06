// Motor NETEO (prototipo): preparación geométrica, genoma, reparación de restricciones duras, evaluador
// (sustituto de coeficientes simples), optimizador MAP-Elites + frente de Pareto, y materialización de la escena.
// Sin dependencias: corre en Node 22+ (type stripping) y está pensado para moverse tal cual a un Web Worker.
import type { Restricciones } from './restricciones.ts';

type P = [number, number];
export interface Coef { [k: string]: any }

// ---------- utilidades geométricas (metros locales) ----------
const area = (r: P[]) => { let s = 0; for (let i = 0; i < r.length - 1; i++) s += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return s / 2; };
export function puntoEnPoligono(p: P, r: P[]) {
  let dentro = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}
// RNG reproducible (mulberry32)
export function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- preparación: de la escena base a "slots" optimizables ----------
export interface Arista { a: P; b: P; largo: number; orient: 'N' | 'O' | 'E' | 'S'; medianera: boolean }
export interface EdificioPrep { id: string; altura: number; areaTecho: number; aristas: Arista[]; fachadaUtil: { N: number; O: number; E: number; S: number }; anillo: P[] }
export interface Prep { edificios: EdificioPrep[]; areaManzana: number; areaLibre: number; anilloManzana: P[]; callesPeatonales: { id: string; nombre: string; eje: P[]; largo: number }[] }

export function preparar(escena: any): Prep {
  const anilloManzana: P[] = escena.parcelas[0].poligono[0];
  const anillos: P[][] = escena.edificios.map((e: any) => e.huella[0] as P[]);
  const edificios: EdificioPrep[] = escena.edificios.map((e: any, k: number) => {
    let r: P[] = e.huella[0];
    if (area(r) < 0) r = [...r].reverse();  // antihorario: la normal exterior queda a la derecha del avance
    const aristas: Arista[] = [];
    const fu = { N: 0, O: 0, E: 0, S: 0 };
    for (let i = 0; i < r.length - 1; i++) {
      const a = r[i], b = r[i + 1]; const dx = b[0] - a[0], dy = b[1] - a[1]; const largo = Math.hypot(dx, dy);
      if (largo < 1) continue;
      const nx = dy / largo, ny = -dx / largo;          // normal exterior (anillo antihorario)
      const ang = (Math.atan2(nx, ny) * 180) / Math.PI;  // azimut desde el norte
      const orient = ang > -45 && ang <= 45 ? 'N' : ang > 45 && ang <= 135 ? 'E' : ang < -45 && ang >= -135 ? 'O' : 'S';
      // medianera: a 1,5 m hacia afuera hay otro edificio
      const m: P = [(a[0] + b[0]) / 2 + nx * 1.5, (a[1] + b[1]) / 2 + ny * 1.5];
      const medianera = anillos.some((o, j) => j !== k && puntoEnPoligono(m, o));
      aristas.push({ a, b, largo, orient, medianera });
      if (!medianera) fu[orient] += largo * Math.max(0, e.altura_m - 4);  // primer piso (4 m) no se interviene
    }
    return { id: e.id, altura: e.altura_m, areaTecho: e.area_m2 * 0.75, aristas, fachadaUtil: fu, anillo: r };
  });
  const areaManzana = escena.parcelas[0].area_m2;
  const ocupada = escena.edificios.reduce((s: number, e: any) => s + e.area_m2, 0);
  const callesPeatonales = escena.calles.filter((c: any) => c.clase === 'pedestrian' && c.nombre).map((c: any) => {
    let largo = 0; for (let i = 0; i < c.eje.length - 1; i++) largo += Math.hypot(c.eje[i + 1][0] - c.eje[i][0], c.eje[i + 1][1] - c.eje[i][1]);
    return { id: c.id, nombre: c.nombre, eje: c.eje, largo };
  });
  return { edificios, areaManzana, areaLibre: Math.max(0, areaManzana - ocupada), anilloManzana, callesPeatonales };
}

// ---------- genoma ----------
export const TECHOS = ['ninguno', 'techo_frio', 'techo_verde_nativo', 'techo_parque', 'solar_pv', 'biosolar'];
export const FACHADAS = ['ninguna', 'brise_jardinera', 'fachada_verde', 'enredadera_cables'];
export const SUELOS = ['miyawaki', 'jardin_lluvia', 'pavimento_permeable', 'pradera_nativa'];
export interface Genoma {
  techo: { t: number; f: number }[];          // por edificio: tipología y fracción del techo útil
  fachada: { t: number; f: number }[];        // por edificio: tipología y fracción de fachada útil (orden N,O,E,S)
  suelo: number[];                            // fracción del área libre por tipología de suelo (suma <= 1)
  calle: { arboles: number; permeable: number }; // 0..1 por calle peatonal (densidad)
}

export function genomaVacio(p: Prep): Genoma {
  return { techo: p.edificios.map(() => ({ t: 0, f: 0 })), fachada: p.edificios.map(() => ({ t: 0, f: 0 })), suelo: SUELOS.map(() => 0), calle: { arboles: 0, permeable: 0 } };
}
export function genomaAleatorio(p: Prep, r: () => number): Genoma {
  return {
    techo: p.edificios.map(() => ({ t: Math.floor(r() * TECHOS.length), f: r() })),
    fachada: p.edificios.map(() => ({ t: Math.floor(r() * FACHADAS.length), f: r() })),
    suelo: SUELOS.map(() => r() * 0.5), calle: { arboles: r(), permeable: r() },
  };
}
const clon = (g: Genoma): Genoma => structuredClone(g);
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
  return h;
}
export function cruzar(a: Genoma, b: Genoma, r: () => number): Genoma {
  const h = clon(a);
  for (let i = 0; i < h.techo.length; i++) { if (r() < 0.5) h.techo[i] = { ...b.techo[i] }; if (r() < 0.5) h.fachada[i] = { ...b.fachada[i] }; }
  if (r() < 0.5) h.suelo = [...b.suelo]; if (r() < 0.5) h.calle = { ...b.calle };
  return h;
}

// ---------- reparación: impone las restricciones duras (nunca se confía en el generador ni en el LLM) ----------
export function reparar(g: Genoma, p: Prep, R: Restricciones, C: Coef): Genoma {
  const h = clon(g); const B = new Set(R.duras.bloquear); const excl = new Set(R.duras.edificios_excluidos ?? []);
  p.edificios.forEach((e, i) => {
    const t = C.techos[TECHOS[h.techo[i].t]];
    if (B.has('techos') || excl.has(e.id) || (R.duras.carga_techo_max_kg_m2 != null && t.carga_kg_m2 > R.duras.carga_techo_max_kg_m2)) h.techo[i] = { t: 0, f: 0 };
    if (B.has('fachadas') || excl.has(e.id)) h.fachada[i] = { t: 0, f: 0 };
  });
  if (B.has('suelo')) h.suelo = h.suelo.map(() => 0);
  const s = h.suelo.reduce((a, b) => a + b, 0); if (s > 1) h.suelo = h.suelo.map(x => x / s);
  if (B.has('calles') || p.callesPeatonales.length === 0) h.calle = { arboles: 0, permeable: 0 };
  // presupuesto y agua: costo y riego son lineales en las fracciones -> factor común cerrado (k = min de los cocientes)
  const m0 = evaluar(h, p, C); let k = 1;
  if (R.duras.presupuesto_uf != null && m0.costo_uf > R.duras.presupuesto_uf) k = Math.min(k, R.duras.presupuesto_uf / m0.costo_uf);
  if (R.duras.agua_riego_max_m3_anio != null && m0.riego_m3_anio > R.duras.agua_riego_max_m3_anio) k = Math.min(k, R.duras.agua_riego_max_m3_anio / m0.riego_m3_anio);
  return k < 1 ? escalar(h, k * 0.999) : h;   // 0,999: margen por el redondeo de árboles a enteros
}
function escalar(g: Genoma, k: number): Genoma {
  const h = clon(g);
  h.techo.forEach(x => (x.f *= k)); h.fachada.forEach(x => (x.f *= k)); h.suelo = h.suelo.map(x => x * k);
  h.calle.arboles *= k; h.calle.permeable *= k; return h;
}

// ---------- evaluador (sustituto por coeficientes: O(n edificios), ~microsegundos) ----------
export interface Metricas {
  costo_uf: number; co2_neto_t_anio: number; kwh_pv_anio: number; kwh_ahorro_anio: number; co2_incorp_t: number;
  retencion_m3_anio: number; riego_m3_anio: number; agua_neta_m3_anio: number;
  fraccion_fresca: number; deltaT_c: number; shannon_habitats: number; n_habitats: number; n_especies: number;
  gasto_vertical: number; // fracción del gasto en fachadas (descriptor de comportamiento)
  areas: Record<string, number>;
}
export function evaluar(g: Genoma, p: Prep, C: Coef): Metricas {
  const cl = C.clima; const P = cl.precip_mm_anio.valor / 1000; const fe = cl.fe_red_kgco2_kwh.valor; const vida = cl.vida_util_anios.valor;
  let costo = 0, costoFach = 0, kwhPV = 0, kwhAh = 0, inc = 0, sec = 0, ret = 0, riego = 0, fresco = 0;
  const areas: Record<string, number> = {}; const add = (k: string, a: number) => { if (a > 0) areas[k] = (areas[k] ?? 0) + a; };
  p.edificios.forEach((e, i) => {
    const tn = TECHOS[g.techo[i].t], t = C.techos[tn], a = e.areaTecho * g.techo[i].f;
    if (a > 0 && tn !== 'ninguno') {
      costo += a * t.uf_m2; inc += a * t.co2_incorp_kg_m2; sec += a * t.co2_secuestro_kg_m2_anio; kwhAh += a * t.kwh_ahorro_m2_anio;
      ret += a * P * t.retencion; riego += a * t.riego_m3_m2_anio; fresco += a * t.fresco; add(tn, a);
      if (t.pv) kwhPV += (a / cl.m2_por_kwp.valor) * cl.pv_kwh_kwp_anio.valor * (t.pv_factor ?? 1);
    }
    const fn = FACHADAS[g.fachada[i].t], f = C.fachadas[fn];
    if (fn !== 'ninguna' && g.fachada[i].f > 0) {
      // se cubren primero las orientaciones de más sol (N, O, E, S) hasta la fracción pedida
      let resto = g.fachada[i].f * (e.fachadaUtil.N + e.fachadaUtil.O + e.fachadaUtil.E + e.fachadaUtil.S);
      for (const o of ['N', 'O', 'E', 'S'] as const) {
        const af = Math.min(resto, e.fachadaUtil[o]); resto -= af; if (af <= 0) continue;
        costo += af * f.uf_m2; costoFach += af * f.uf_m2; inc += af * f.co2_incorp_kg_m2; kwhAh += af * f.kwh_ahorro_m2_anio[o];
        riego += af * f.riego_m3_m2_anio; fresco += af * f.fresco * 0.3; add(fn, af); // fachada enfría la calle menos que el suelo
      }
    }
  });
  SUELOS.forEach((sn, k) => {
    const s = C.suelo[sn], a = p.areaLibre * g.suelo[k]; if (a <= 0) return;
    costo += a * s.uf_m2; inc += a * s.co2_incorp_kg_m2; sec += a * s.co2_secuestro_kg_m2_anio; ret += a * P * s.retencion;
    riego += a * s.riego_m3_m2_anio; fresco += a * s.fresco; add(sn, a);
  });
  const L = p.callesPeatonales.reduce((s, c) => s + c.largo, 0);
  if (L > 0) {
    const ac = C.calle.arbol_calle; const n = Math.floor((L / ac.espaciado_m) * g.calle.arboles);
    costo += n * ac.uf_unidad; inc += n * ac.co2_incorp_kg; sec += n * ac.co2_secuestro_kg_anio; riego += n * ac.riego_m3_anio; fresco += n * ac.copa_m2 * 1.5;
    add('arbol_calle', n * ac.copa_m2);
    const ap = L * C.calle.pavimento_permeable_calle.ancho_m * g.calle.permeable;
    costo += ap * C.calle.pavimento_permeable_calle.uf_m2; inc += ap * C.suelo.pavimento_permeable.co2_incorp_kg_m2; ret += ap * P * 0.7; fresco += ap * 0.3; add('pavimento_permeable_calle', ap);
  }
  const co2Neto = ((kwhPV + kwhAh) * fe + sec - inc / vida) / 1000;   // t/año evitadas+capturadas − incorporado amortizado
  const fraccion = fresco / (p.areaManzana + L * 10);
  // biodiversidad: Shannon sobre área por hábitat nativo
  const hab: Record<string, number> = {};
  for (const [k, a] of Object.entries(areas)) {
    const h = C.techos[k]?.habitat ?? C.fachadas[k]?.habitat ?? C.suelo[k]?.habitat ?? (k === 'arbol_calle' ? 'arbolado_nativo' : null);
    if (h) hab[h] = (hab[h] ?? 0) + a;
  }
  const tot = Object.values(hab).reduce((a, b) => a + b, 0); let H = 0;
  for (const a of Object.values(hab)) { const q = a / tot; H -= q * Math.log(q); }
  const nEsp = new Set(Object.keys(hab).flatMap(h => C.especies_nativas[h] ?? [])).size;
  return {
    costo_uf: costo, co2_neto_t_anio: co2Neto, kwh_pv_anio: kwhPV, kwh_ahorro_anio: kwhAh, co2_incorp_t: inc / 1000,
    retencion_m3_anio: ret, riego_m3_anio: riego, agua_neta_m3_anio: ret - riego, fraccion_fresca: fraccion,
    deltaT_c: fraccion * C.enfriamiento.deltaT_por_fraccion_fresca, shannon_habitats: tot > 0 ? H : 0, n_habitats: Object.keys(hab).length,
    n_especies: nEsp, gasto_vertical: costo > 0 ? costoFach / costo : 0, areas,
  };
}

// ---------- aptitud (restricciones blandas = pesos sobre métricas normalizadas) ----------
export interface Refs { co2: number; fresca: number; agua: number; H: number }
export function aptitud(m: Metricas, R: Restricciones, ref: Refs) {
  const w = Object.fromEntries(R.blandas.map(b => [b.metrica, b.peso]));
  const s = (w.carbono ?? 0) * (m.co2_neto_t_anio / ref.co2) + (w.enfriamiento ?? 0) * (m.fraccion_fresca / ref.fresca)
    + (w.agua ?? 0) * (m.agua_neta_m3_anio / ref.agua) + (w.biodiversidad ?? 0) * (m.shannon_habitats / ref.H)
    - (w.costo ?? 0) * (m.costo_uf / 1e5);
  return s;
}

// ---------- optimizador: MAP-Elites (calidad-diversidad) ----------
// Descriptores: d1 = fracción del gasto en fachadas (horizontal ↔ vertical), d2 = diversidad de hábitats (Shannon).
export interface Elite { g: Genoma; m: Metricas; fit: number; celda: [number, number] }
export function mapElites(p: Prep, R: Restricciones, C: Coef, opts: { iter: number; semilla: number; bins?: number; semillas?: Genoma[] }) {
  const r = rng(opts.semilla); const nb = opts.bins ?? 8; const Hmax = Math.log(8);
  // referencias de normalización: "todo al máximo" sin restricciones de costo
  const max = genomaVacio(p); max.techo.forEach(x => { x.t = 5; x.f = 1; }); max.fachada.forEach(x => { x.t = 2; x.f = 1; }); max.suelo = [0.4, 0.2, 0.2, 0.2]; max.calle = { arboles: 1, permeable: 1 };
  const mm = evaluar(max, p, C);
  const ref: Refs = { co2: Math.max(1, mm.co2_neto_t_anio), fresca: Math.max(0.01, mm.fraccion_fresca), agua: Math.max(1, Math.abs(mm.retencion_m3_anio)), H: Hmax };
  const archivo = new Map<string, Elite>(); let evals = 0;
  const intentar = (g0: Genoma) => {
    const g = reparar(g0, p, R, C); const m = evaluar(g, p, C); evals++;
    const fit = aptitud(m, R, ref);
    const c: [number, number] = [Math.min(nb - 1, Math.floor(m.gasto_vertical * nb)), Math.min(nb - 1, Math.floor((m.shannon_habitats / Hmax) * nb))];
    const k = c.join(','); const prev = archivo.get(k);
    if (!prev || fit > prev.fit) archivo.set(k, { g, m, fit, celda: c });
  };
  for (const s of opts.semillas ?? []) intentar(s);           // sembrado (p.ej. conceptos propuestos por el LLM)
  for (let i = 0; i < 200; i++) intentar(genomaAleatorio(p, r));
  const historial: { evals: number; mejor: number; celdas: number }[] = [];
  for (let i = 0; i < opts.iter; i++) {
    const el = [...archivo.values()]; const a = el[Math.floor(r() * el.length)];
    const hijo = r() < 0.3 ? cruzar(a.g, el[Math.floor(r() * el.length)].g, r) : a.g;
    intentar(mutar(hijo, p, r));
    if (i % Math.ceil(opts.iter / 10) === 0) historial.push({ evals, mejor: Math.max(...[...archivo.values()].map(e => e.fit)), celdas: archivo.size });
  }
  const elites = [...archivo.values()].sort((a, b) => b.fit - a.fit);
  // frente de Pareto sobre (co2, fresca, agua neta, shannon) entre las élites
  const dom = (x: Metricas, y: Metricas) => {
    const a = [x.co2_neto_t_anio, x.fraccion_fresca, x.agua_neta_m3_anio, x.shannon_habitats], b = [y.co2_neto_t_anio, y.fraccion_fresca, y.agua_neta_m3_anio, y.shannon_habitats];
    return a.every((v, i) => v >= b[i]) && a.some((v, i) => v > b[i]);
  };
  const pareto = elites.filter(e => !elites.some(o => o !== e && dom(o.m, e.m)));
  return { elites, pareto, evals, ref, historial };
}

// ---------- materialización: genoma -> escena 3D con intervenciones y secuencia de animación ----------
export function materializar(escena: any, p: Prep, g: Genoma, m: Metricas, C: Coef, semilla = 1) {
  const r = rng(semilla); const out = structuredClone(escena); out.version = 'neteo-escena/0.1';
  const cambios: string[] = []; const P = C.clima;
  out.edificios.forEach((e: any, i: number) => {
    const pe = p.edificios[i]; const tn = TECHOS[g.techo[i].t]; e.intervenciones = [];
    if (tn !== 'ninguno' && g.techo[i].f > 0.02) {
      e.techo = { tipo: tn, fraccion: +g.techo[i].f.toFixed(2), area_m2: +(pe.areaTecho * g.techo[i].f).toFixed(1), habitat: C.techos[tn].habitat,
        kwp: C.techos[tn].pv ? +((pe.areaTecho * g.techo[i].f) / P.m2_por_kwp.valor).toFixed(1) : undefined };
      e.intervenciones.push({ elemento: 'techo', tipo: tn }); cambios.push(e.id);
    }
    const fn = FACHADAS[g.fachada[i].t];
    if (fn !== 'ninguna' && g.fachada[i].f > 0.02) {
      let resto = g.fachada[i].f * Object.values(pe.fachadaUtil).reduce((a, b) => a + b, 0);
      for (const o of ['N', 'O', 'E', 'S'] as const) for (const ar of pe.aristas.filter(x => x.orient === o && !x.medianera)) {
        const alto = Math.max(0, pe.altura - 4); const a = ar.largo * alto; if (resto <= 0 || a <= 0) continue;
        const frac = Math.min(1, resto / a); resto -= a * frac;
        e.fachadas.push({ arista: [ar.a, ar.b], orientacion: o, tipo: fn, z_desde: 4, z_hasta: +(4 + alto * frac).toFixed(1), habitat: C.fachadas[fn].habitat });
      }
      e.intervenciones.push({ elemento: 'fachada', tipo: fn }); if (!cambios.includes(e.id)) cambios.push(e.id);
    }
  });
  // suelo: puntos de plantación en el área libre de la manzana (muestreo por rechazo)
  const bb = p.anilloManzana.reduce((b, q) => [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])], [1e9, 1e9, -1e9, -1e9]);
  const libre = (q: P) => puntoEnPoligono(q, p.anilloManzana) && !p.edificios.some(e => puntoEnPoligono(q, e.anillo));
  out.vegetacion = []; out.superficies = [];
  SUELOS.forEach((sn, k) => {
    const a = p.areaLibre * g.suelo[k]; if (a < 5) return;
    out.superficies.push({ tipo: sn, area_m2: +a.toFixed(1), habitat: C.suelo[sn].habitat });
    if (sn === 'miyawaki' || sn === 'pradera_nativa' || sn === 'jardin_lluvia') {
      const esp = C.especies_nativas[C.suelo[sn].habitat] ?? []; const nMarc = Math.min(400, Math.round(a / (sn === 'miyawaki' ? 4 : 10)));
      for (let n = 0, intentos = 0; n < nMarc && intentos < nMarc * 60; intentos++) {
        const q: P = [bb[0] + r() * (bb[2] - bb[0]), bb[1] + r() * (bb[3] - bb[1])]; if (!libre(q)) continue;
        out.vegetacion.push({ pos: [+q[0].toFixed(1), +q[1].toFixed(1)], tipo: sn, especie: esp[Math.floor(r() * esp.length)], altura_m: sn === 'miyawaki' ? +(3 + r() * 7).toFixed(1) : +(0.3 + r()).toFixed(1) }); n++;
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
          out.vegetacion.push({ pos: [+(c.eje[i][0] + u * (c.eje[i + 1][0] - c.eje[i][0])).toFixed(1), +(c.eje[i][1] + u * (c.eje[i + 1][1] - c.eje[i][1])).toFixed(1)], tipo: 'arbol_calle', calle: c.nombre, especie: esp[j % esp.length], altura_m: 8 }); break; }
        acu += l;
      }
    }
    if (g.calle.permeable > 0.02) out.superficies.push({ tipo: 'pavimento_permeable_calle', calle: c.nombre, area_m2: +(c.largo * C.calle.pavimento_permeable_calle.ancho_m * g.calle.permeable).toFixed(1) });
  }
  // secuencia de animación (segundos): desconstruir -> techos -> fachadas -> suelo -> crecer (ordenado por distancia al centro)
  out.vegetacion.forEach((v: any) => (v.t_aparicion = +(9 + Math.min(6, Math.hypot(v.pos[0], v.pos[1]) / 25) + r() * 0.6).toFixed(2)));
  out.animacion = { duracion_s: 16, fases: [
    { fase: 'desconstruir', t0: 0, dur: 2, objetivos: cambios, efecto: 'techos y fachadas actuales se desvanecen a gris y bajan 0,5 m' },
    { fase: 'techos', t0: 2, dur: 3, objetivos: out.edificios.filter((e: any) => e.techo?.tipo && e.techo.tipo !== 'plano').map((e: any) => e.id), efecto: 'capa de techo sube desde el borde, PV se despliega fila a fila' },
    { fase: 'fachadas', t0: 4, dur: 4, objetivos: out.edificios.filter((e: any) => e.fachadas.length).map((e: any) => e.id), efecto: 'jardineras y brise-soleil crecen de z_desde a z_hasta (escala Y)' },
    { fase: 'suelo', t0: 7, dur: 2, objetivos: out.superficies.map((s: any) => s.tipo), efecto: 'cambio de material del suelo con barrido radial' },
    { fase: 'crecer', t0: 9, dur: 7, objetivos: ['vegetacion'], efecto: 'cada planta escala de 0 a su altura en t_aparicion + 1,5 s (ease-out)' },
  ] };
  out.metricas = m;
  return out;
}
