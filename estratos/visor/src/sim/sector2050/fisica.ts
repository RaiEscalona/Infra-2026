// El sector 2050 · etapa ② b: física y matriz de impacto (doc 14 §5). Dueño: P2.
// Funciones puras (sin DOM): las usa el hilo principal, un Worker y las pruebas en Node.
//  §5.1 efecto anual equivalente (EAE) con perfil de maduración del árbol.
//  §5.2 sombra peatonal por proyección analítica (prisma, placa, copa) sobre los receptores de vereda, con cobertura exacta
//       por bloques de años y grupos de cobertura comprimidos (pares (r,t) con el mismo conjunto C_rt → una variable).
//  §5.3 ruido en energía acústica: reparto de E_f entre tramos a < 100 m por emisión/distancia; Mapa MMA o PROXY por clase de vía.
//  §5.4 energía y carbono (FV, LED, secuestro de copa, carbono incorporado) con coeficientes de data/neteo/coeficientes.json.
//  §5.5 luz (FHS evitado), área verde y cables.
// La posición del sol y la proyección local salen de ../cielo-comun/calc.ts (importado, sin editarlo).
import { arcoSolar, proyector, DEG } from '../cielo-comun/calc';
import type { Candidato, CorteListo, Horizontes, Indicador, MatrizImpacto, Objeto, Rango, Receptor, Tramo } from './tipos';

export { proyector };
export const METODO_FISICA = 'sector2050-fisica/1.0.0';
type XY = [number, number];
type LL = [number, number];

// ═════════════════════════════ catálogo y precios (formas de los JSON de data/sim/sector2050/web) ═════════════════════════════
export interface CitadoJ<T = any> { v: T; fuente: string; url?: string; conf: 'A' | 'B' | 'C' | 'S' }
export interface MedidaCat {
  id: string; familia: string; nombre_idi: string; aplica_a: string[]; unidad: 'u' | 'm2' | 'ml' | 'kWp'; iva_incluido: boolean;
  capex: CitadoJ<Rango>; opex_anual: CitadoJ<Rango>; vida_util: CitadoJ<number>; duracion_obra_meses: CitadoJ<number>;
  capex_por_kwp?: { hasta_kwp: number; v: Rango; fuente: string; conf: string }[];
  efectos: { indicador: Indicador; param: string; valor: CitadoJ }[]; render: any; variante_de?: string; solo_con?: string;
}
export interface Catalogo {
  version: string; medidas: MedidaCat[]; opciones: { id: string; medidas: string[]; tipo_objeto: string }[];
  dimensionamiento: Record<string, CitadoJ>; privados: { costo_incentivo_frac: CitadoJ<Rango>; p_adopcion: Record<string, CitadoJ<number>> };
}
export interface Precios { version: string; moneda: Record<string, CitadoJ>; actor: Record<'publico' | 'privado', Record<string, CitadoJ>>; energia: Record<string, CitadoJ>; carbono: Record<string, CitadoJ>; ruido: Record<string, CitadoJ>; sombra: Record<string, CitadoJ> }

export const R = (c: number, lo = c, hi = c): Rango => ({ lo, c, hi });
const esRango = (x: any): x is Rango => x && typeof x === 'object' && 'c' in x && 'lo' in x && 'hi' in x;
/** Lee un parámetro de efecto de una medida, resolviendo referencias "precios.<grupo>.<clave>". */
export function paramMedida(cat: Catalogo, pr: Precios, medida: string, param: string): any {
  const m = cat.medidas.find(x => x.id === medida); const e = m?.efectos.find(x => x.param === param);
  if (!e) return undefined;
  const v = e.valor.v;
  if (typeof v === 'string' && v.startsWith('precios.')) { const [, g, k] = v.split('.'); return (pr as any)[g]?.[k]?.v; }
  return v;
}
export const comoRango = (v: any): Rango => (esRango(v) ? v : R(Number(v)));
export const escalar = (r: Rango, f: number): Rango => ({ lo: r.lo * f, c: r.c * f, hi: r.hi * f });
export const mulR = (a: Rango, b: Rango): Rango => ({ lo: a.lo * b.lo, c: a.c * b.c, hi: a.hi * b.hi });

// ═════════════════════════════ §5.1 efecto anual equivalente ═════════════════════════════
/** Factor de recuperación de capital r(1+r)^n/((1+r)^n − 1). */
export const frc = (r: number, n: number) => (n <= 0 ? 0 : r === 0 ? 1 / n : (r * (1 + r) ** n) / ((1 + r) ** n - 1));
/**
 * EAE_k = [Σ_{a=0}^{n−1} e·g(a)/(1+r)^(a+d)] · FRC(r,n). Devuelve el factor que multiplica al efecto pleno e.
 * `perfil` = g(a) (si falta, 1; si es más corto que n, se repite el último valor). `d` = años desde t0 hasta la ejecución.
 */
export function factorEAE(perfil: number[] | null | undefined, r: number, n: number, d: number): number {
  let s = 0;
  for (let a = 0; a < n; a++) { const g = perfil && perfil.length ? perfil[Math.min(a, perfil.length - 1)] : 1; s += g / (1 + r) ** (a + d); }
  return s * frc(r, n);
}
export const eae = (e: Rango, perfil: number[] | null | undefined, r: number, n: number, d: number): Rango => escalar(e, factorEAE(perfil, r, n, d));

/** Diámetro de copa a `a` años de plantado: logística de D0 a Dm en `T` años (D(0) = D0, D(T) = Dm exactos), Dm después. */
export function copaEn(a: number, D0: number, Dm: number, T: number): number {
  if (a < 0) return 0; if (a >= T) return Dm;
  const m = T / 2, k = 8 / T, s = (x: number) => 1 / (1 + Math.exp(-k * (x - m)));
  return D0 + (Dm - D0) * ((s(a) - s(0)) / (s(T) - s(0)));
}
/** Perfil g(a) del árbol para indicadores proporcionales al área de copa: (D(a)/Dm)², a = 0..n−1. */
export const perfilArbol = (D0: number, Dm: number, T: number, n: number) => Array.from({ length: n }, (_, a) => (copaEn(a, D0, Dm, T) / Dm) ** 2);

// ═════════════════════════════ geometría local ═════════════════════════════
function enAnillo(p: XY, r: XY[]): boolean {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const orient = (a: XY, b: XY, c: XY) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
function cruzan(p: XY, q: XY, a: XY, b: XY): boolean {
  const d1 = orient(p, q, a), d2 = orient(p, q, b), d3 = orient(a, b, p), d4 = orient(a, b, q);
  return ((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0));
}
/** ¿p está en la sombra del prisma (huella r, altura h) con el sol en la dirección horizontal u y alto L = h·cot α? Suma de Minkowski exacta. */
export function enSombraPrisma(p: XY, r: XY[], ux: number, uy: number, L: number): boolean {
  if (enAnillo(p, r)) return true;
  const q: XY = [p[0] + ux * L, p[1] + uy * L];
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (cruzan(p, q, r[j], r[i])) return true;
  return false;
}
/** Placa horizontal (toldo, cubierta sin base) a altura H: su sombra es la placa trasladada −H·cot α·u. */
export const enSombraPlaca = (p: XY, r: XY[], ux: number, uy: number, Hcot: number) => enAnillo([p[0] + ux * Hcot, p[1] + uy * Hcot], r);
/** Copa esférica (centro c a altura z, radio R): elipse desplazada z·cot α opuesta al sol, estirada 1/sin α en esa dirección. */
export function enSombraCopa(p: XY, c: XY, z: number, Rc: number, ux: number, uy: number, cot: number, sinA: number): boolean {
  const qx = p[0] - (c[0] - ux * z * cot), qy = p[1] - (c[1] - uy * z * cot);
  const along = qx * ux + qy * uy, across = -qx * uy + qy * ux;
  const a = Rc / sinA; return (along / a) ** 2 + (across / Rc) ** 2 <= 1;
}

// ═════════════════════════════ §5.2 sombra peatonal ═════════════════════════════
export interface PasoSolar { i: number; dia: string; h: number; az: number; alt: number; ux: number; uy: number; cot: number; sin: number; dt_h: number }
/** Pasos de la ventana solar (doc 14 §5.2): días de diseño, hora_ini..hora_fin cada paso_min, solo con el sol sobre alt_min. */
export function pasosSolares(lon: number, lat: number, pr: Precios): PasoSolar[] {
  const S = pr.sombra; const min = Number(S.paso_min.v); const out: PasoSolar[] = [];
  for (const dia of S.dias.v as string[]) for (const s of arcoSolar(lon, lat, dia, min)) {
    if (s.h < Number(S.hora_ini.v) - 1e-9 || s.h > Number(S.hora_fin.v) + 1e-9 || s.alt < Number(S.alt_min_deg.v)) continue;
    const a = s.alt * DEG, z = s.az * DEG;
    out.push({ i: out.length, dia, h: Math.round(s.h * 1000) / 1000, az: s.az, alt: s.alt, ux: Math.sin(z), uy: Math.cos(z), cot: 1 / Math.tan(a), sin: Math.sin(a), dt_h: min / 60 });
  }
  return out;
}
/** Bloques de años (doc 14 §5.2) con su peso descontado y anualizado W_y = Σ_{año∈y} (1+r)^−año · FRC(r, T). */
export function bloquesSombra(h: Horizontes, r: number, pr: Precios): { y: number; desde: number; hasta: number; W: number; medio: number }[] {
  const T = h.H_eval === 'vida_util' ? Number(pr.sombra.T_eval_vida_util.v) : h.H_eval;
  const f = frc(r, T); const out: { y: number; desde: number; hasta: number; W: number; medio: number }[] = [];
  for (const [a, b] of pr.sombra.bloques.v as [number, number | null][]) {
    const hasta = Math.min(b ?? T, T); if (a > hasta) continue;
    let W = 0; for (let t = a; t <= hasta; t++) W += 1 / (1 + r) ** t;
    out.push({ y: out.length, desde: a, hasta, W: W * f, medio: (a - 1 + hasta) / 2 });
  }
  return out;
}

/** Emisor de sombra de un candidato en un bloque (geometría ya resuelta para la edad del bloque). */
type Emisor =
  | { k: string; coef: number; tipo: 'copa'; c: XY; z: number; R: number }
  | { k: string; coef: number; tipo: 'placa'; r: XY[]; H: number };
export interface GrupoCobertura {
  /** g:<bloque>:<n> */ id: string;
  bloque: number;
  /** Σ w_r · paso_m · Δt / n_días de los pares (r,t) del grupo: h·m de vereda ponderada por día de verano de diseño. */
  peso: number;
  n_pares: number;
  cut: string;
  /** manzana más cercana a los receptores del grupo (para el piso de equidad §8.6), si se pidió agrupar por manzana. */
  mz?: string;
  /** candidatos (o `<cand>@<b>` si hay más de un tramo) y su coeficiente (1 − τ). s_g ≤ Σ coef·x, s_g ≤ 1. */
  cands: string[]; coef: number[];
}
export interface ResultadoSombra {
  pasos: PasoSolar[]; bloques: ReturnType<typeof bloquesSombra>;
  grupos: GrupoCobertura[];
  /** Pares crudos (r, t, bloque) con algún candidato: forma de MatrizImpacto.cobertura (solo si opts.cruda). */
  cobertura: MatrizImpacto['cobertura'];
  base: { receptor_id: string; valor: number }[];        // h·m/día ya sombreadas en la base (edificios y árboles existentes)
  n_receptores: number; n_pares_libres: number; n_pares_con_cands: number;
  ms: number; tiempos: Record<string, number>;
}
export interface OpcionesSombra {
  horizontes: Horizontes; tasa: number; tramos?: Tramo[];
  /** Peso del receptor w_r (§5.2, §8.6). Por defecto el proxy de peatones del corte (r.peso.v). */
  peso?: (r: Receptor, mz: string | undefined) => number;
  agruparPorManzana?: boolean; cruda?: boolean; paso_receptor_m?: number;
}

/** Copa en suelo de un árbol existente del corte (OSM): altura y copa con su confianza. */
function arbolExistente(o: Objeto): { z: number; R: number } {
  const h = Number(o.attrs.altura_m?.v ?? 8), d = Number(o.attrs.copa_m?.v ?? 6);
  return { z: Math.max(d / 2, h - d / 2), R: d / 2 };
}

/** Grilla de receptores (índices) para consultas por caja. */
class Grilla {
  m = new Map<number, number[]>(); constructor(public cel: number) {}
  key(ix: number, iy: number) { return (ix + 100000) * 200003 + (iy + 100000); }
  add(i: number, p: XY) { const k = this.key(Math.floor(p[0] / this.cel), Math.floor(p[1] / this.cel)); let a = this.m.get(k); if (!a) this.m.set(k, (a = [])); a.push(i); }
  caja(x0: number, y0: number, x1: number, y1: number, f: (i: number) => void) {
    const a0 = Math.floor(x0 / this.cel), a1 = Math.floor(x1 / this.cel), b0 = Math.floor(y0 / this.cel), b1 = Math.floor(y1 / this.cel);
    for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) { const l = this.m.get(this.key(a, b)); if (l) for (const i of l) f(i); }
  }
}
const bboxDe = (r: XY[]) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of r) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return [x0, y0, x1, y1]; };

/** Geometría de sombra de un candidato: devuelve los emisores para una edad (años desde la ejecución); [] si no da sombra. */
export interface GeomSombra { cand: string; tau: number; vida: number; emisores: (edad: number) => Omit<Emisor, 'k' | 'coef'>[] }

/**
 * Sombra peatonal exacta por cobertura (doc 14 §5.2). `cands` = geometrías de sombra de los candidatos (ver candidatos.ts → geomSombra).
 * Base cubierta: edificios (prismas) y árboles existentes (copas, tratados como cubrientes: aproximación declarada).
 */
export function calcularSombra(corte: CorteListo, cands: GeomSombra[], pr: Precios, o: OpcionesSombra): ResultadoSombra {
  const t0 = performance.now(); const T: Record<string, number> = {}; const marca = (k: string) => (T[k] = Math.round(performance.now() - t0));
  const anillo = corte.corte.coordinates[0] as LL[];
  const [lx0, ly0, lx1, ly1] = bboxDe(anillo as XY[]); const lon0 = (lx0 + lx1) / 2, lat0 = (ly0 + ly1) / 2;
  const P = proyector(lon0, lat0);
  const pasos = pasosSolares(lon0, lat0, pr); const nDias = (pr.sombra.dias.v as string[]).length;
  const bloques = bloquesSombra(o.horizontes, o.tasa, pr);
  const tramosE = o.tramos && o.tramos.length > 1 ? o.tramos : [{ b: 0, desde: 0, anios: o.horizontes.H_ejec }];
  const multiTramo = tramosE.length > 1;
  const paso_m = o.paso_receptor_m ?? 2;
  // receptores de vereda
  const recs = corte.receptores.filter(r => r.tipo === 'vereda' && r.pos);
  const xy: XY[] = recs.map(r => P.xy(r.pos![0], r.pos![1]));
  const G = new Grilla(8); xy.forEach((p, i) => G.add(i, p));
  // manzana más cercana (por ancla) para el peso prioritario y el piso de equidad
  const mzs = [...corte.objetos, ...corte.contexto].filter(x => x.tipo === 'manzana').map(m => ({ id: m.id, p: P.xy(m.ancla[0], m.ancla[1]) }));
  const mzDe: (string | undefined)[] = xy.map(p => { let b: string | undefined, d = Infinity; for (const m of mzs) { const e = (m.p[0] - p[0]) ** 2 + (m.p[1] - p[1]) ** 2; if (e < d) { d = e; b = m.id; } } return b; });
  const w = recs.map((r, i) => (o.peso ? o.peso(r, mzDe[i]) : Number(r.peso?.v ?? 1)));
  marca('receptores');
  // base: edificios + árboles existentes
  const todos = [...corte.objetos, ...corte.contexto];
  const edif = todos.filter(x => x.tipo === 'edificio' && x.geom.type === 'Polygon' && Number(x.attrs.altura?.v ?? 0) > 0)
    .map(x => { const r = ((x.geom as any).coordinates[0] as LL[]).map(q => P.xy(q[0], q[1])); return { r, h: Number(x.attrs.altura.v), bb: bboxDe(r) }; });
  const arbE = todos.filter(x => x.tipo === 'arbol').map(x => ({ c: P.xy(x.ancla[0], x.ancla[1]), ...arbolExistente(x) }));
  const nR = recs.length, nT = pasos.length;
  const baseCub = new Uint8Array(nR * nT);
  for (const s of pasos) {
    const off = s.i * nR;
    for (const e of edif) {
      const L = e.h * s.cot, dx = -s.ux * L, dy = -s.uy * L;
      const [x0, y0, x1, y1] = e.bb;
      G.caja(Math.min(x0, x0 + dx), Math.min(y0, y0 + dy), Math.max(x1, x1 + dx), Math.max(y1, y1 + dy), i => {
        if (!baseCub[off + i] && enSombraPrisma(xy[i], e.r, s.ux, s.uy, L)) baseCub[off + i] = 1;
      });
    }
    for (const a of arbE) {
      const L = a.z * s.cot, cx = a.c[0] - s.ux * L, cy = a.c[1] - s.uy * L, ra = a.R / s.sin;
      G.caja(cx - ra, cy - ra, cx + ra, cy + ra, i => { if (!baseCub[off + i] && enSombraCopa(xy[i], a.c, a.z, a.R, s.ux, s.uy, s.cot, s.sin)) baseCub[off + i] = 1; });
    }
  }
  marca('base');
  const base: { receptor_id: string; valor: number }[] = [];
  let libres = 0;
  for (let i = 0; i < nR; i++) { let c = 0; for (let t = 0; t < nT; t++) if (baseCub[t * nR + i]) c += pasos[t].dt_h; else libres++; base.push({ receptor_id: recs[i].id, valor: (w[i] * paso_m * c) / nDias }); }
  // emisores por bloque y tramo
  const grupos = new Map<string, GrupoCobertura>(); const cobertura: MatrizImpacto['cobertura'] = [];
  let conCands = 0;
  for (const bl of bloques) {
    const ems: Emisor[] = [];
    for (const g of cands) for (const tr of tramosE) {
      const edad = bl.medio - tr.desde; if (edad < 0 || edad > g.vida) continue;
      const k = multiTramo ? `${g.cand}@${tr.b}` : g.cand;
      for (const e of g.emisores(edad)) ems.push({ ...(e as any), k, coef: 1 - g.tau });
    }
    // por paso: lista de candidatos por receptor
    const listas: (number[] | undefined)[] = new Array(nR);
    for (const s of pasos) {
      const off = s.i * nR; const tocados: number[] = [];
      ems.forEach((e, ei) => {
        let x0: number, y0: number, x1: number, y1: number;
        if (e.tipo === 'copa') { const L = e.z * s.cot, cx = e.c[0] - s.ux * L, cy = e.c[1] - s.uy * L, ra = e.R / s.sin; x0 = cx - ra; y0 = cy - ra; x1 = cx + ra; y1 = cy + ra; }
        else { const L = e.H * s.cot; const bb = bboxDe(e.r); x0 = bb[0] - s.ux * L; y0 = bb[1] - s.uy * L; x1 = bb[2] - s.ux * L; y1 = bb[3] - s.uy * L; }
        G.caja(x0, y0, x1, y1, i => {
          if (baseCub[off + i]) return;
          const den = e.tipo === 'copa' ? enSombraCopa(xy[i], e.c, e.z, e.R, s.ux, s.uy, s.cot, s.sin) : enSombraPlaca(xy[i], e.r, s.ux, s.uy, e.H * s.cot);
          if (!den) return;
          let l = listas[i]; if (!l) { listas[i] = l = []; tocados.push(i); }
          if (l[l.length - 1] !== ei) l.push(ei);
        });
      });
      for (const i of tocados) {
        const l = listas[i]!; listas[i] = undefined;
        // un candidato puede tener varios emisores (plaza con n árboles): se deduplica por k con el coeficiente mayor
        const porK = new Map<string, number>(); for (const ei of l) { const e = ems[ei]; porK.set(e.k, Math.max(porK.get(e.k) ?? 0, e.coef)); }
        const ks = [...porK.keys()].sort(); const coef = ks.map(k => porK.get(k)!);
        const r = recs[i]; const mz = o.agruparPorManzana ? mzDe[i] : undefined;
        const clave = `${bl.y}|${r.cut}|${mz ?? ''}|${ks.map((k, j) => k + '#' + coef[j]).join(',')}`;
        let g = grupos.get(clave);
        if (!g) grupos.set(clave, (g = { id: '', bloque: bl.y, peso: 0, n_pares: 0, cut: r.cut, ...(mz ? { mz } : {}), cands: ks, coef }));
        g.peso += (w[i] * paso_m * s.dt_h) / nDias; g.n_pares++; conCands++;
        if (o.cruda) cobertura.push({ receptor_id: r.id, paso: s.i, cands: ks, base_cubierto: false, bloque: bl.y });
      }
    }
  }
  const lista = [...grupos.values()].sort((a, b) => a.bloque - b.bloque || (a.cands.join() < b.cands.join() ? -1 : a.cands.join() > b.cands.join() ? 1 : a.cut < b.cut ? -1 : 1));
  const porBloque: Record<number, number> = {}; for (const g of lista) g.id = `g:${g.bloque}:${(porBloque[g.bloque] = (porBloque[g.bloque] ?? -1) + 1)}`;
  marca('cobertura');
  return { pasos, bloques, grupos: lista, cobertura, base, n_receptores: nR, n_pares_libres: libres, n_pares_con_cands: conCands, ms: Math.round(performance.now() - t0), tiempos: T };
}

/** Indicador de sombra de una selección (para pruebas y verificación): Σ_y W_y Σ_g peso_g · min(1, Σ coef·x). */
export function adaptDe(res: ResultadoSombra, elegidos: Set<string>): number {
  let s = 0; for (const g of res.grupos) { let c = 0; g.cands.forEach((k, j) => { if (elegidos.has(k)) c += g.coef[j]; }); s += res.bloques[g.bloque].W * g.peso * Math.min(1, c); }
  return s;
}

// ═════════════════════════════ §5.3 ruido en energía acústica ═════════════════════════════
export interface TramoRuido { id: string; linea: XY[]; em_d: number; em_n: number; clase: string; metodo: 'proxy' }
export interface FachadaRuido {
  id: string; cut: string; residentes: number; metodo: 'mma' | 'proxy';
  E0_d: number; E0_n: number;
  /** E_{s→f}: parte de la energía de la fachada atribuida al tramo s (suma = E0). */
  contrib: { seg: string; e_d: number; e_n: number }[];
}
export interface ResultadoRuido {
  metodo: string; fachadas: FachadaRuido[]; tramos: TramoRuido[];
  meta: { Ld: number; Ln: number; E_d: number; E_n: number; oms_Ln: number };
}
const distSeg = (p: XY, a: XY, b: XY) => {
  const dx = b[0] - a[0], dy = b[1] - a[1]; const L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
};
const distLinea = (p: XY, l: XY[]) => { let d = Infinity; for (let i = 0; i < l.length - 1; i++) d = Math.min(d, distSeg(p, l[i], l[i + 1])); return d; };
/** Emisión de un tramo (energía a d0 del eje). PROXY por clase de vía y buses por hora (doc 14 §5.3), rotulado "proxy, no CNOSSOS". */
export function emisionTramo(t: Objeto, pr: Precios): { em_d: number; em_n: number } {
  const Rr = pr.ruido; const tabla = Rr.proxy_ld10m_por_clase_db.v as Record<string, number>;
  const clase = String(t.attrs.clase?.v ?? 'unknown');
  const buses = Number(t.attrs.buses_h?.v ?? 0) || 0;
  const Ld = (tabla[clase] ?? tabla.unknown) + 10 * Math.log10(1 + (buses / 10) * (10 ** (Number(Rr.proxy_bus_db_por_10bus_h.v) / 10) - 1));
  const Ln = Ld - Number(Rr.proxy_ln_menos_ld_db.v);
  return { em_d: 10 ** (Ld / 10), em_n: 10 ** (Ln / 10) };
}
/** Energía por fachada como suma de tramos (fuente lineal: ∝ emisión·d0/d). Es el cálculo físico del proxy y el del recálculo §16.4. */
export function energiaFachada(p: XY, tramos: { id: string; linea: XY[]; em_d: number; em_n: number }[], radio: number, dmin: number, d0: number) {
  const contrib: { seg: string; e_d: number; e_n: number }[] = []; let Ed = 0, En = 0;
  for (const t of tramos) {
    const d = distLinea(p, t.linea); if (d > radio) continue;
    const f = d0 / Math.max(dmin, d); const e_d = t.em_d * f, e_n = t.em_n * f;
    contrib.push({ seg: t.id, e_d, e_n }); Ed += e_d; En += e_n;
  }
  return { Ed, En, contrib };
}
/** Línea base de ruido por fachada y reparto entre tramos (doc 14 §5.3). Con Mapa MMA (attr ruido_ld/ruido_ln no S) escala el reparto a ese nivel. */
export function calcularRuido(corte: CorteListo, pr: Precios): ResultadoRuido {
  const anillo = corte.corte.coordinates[0] as LL[]; const [x0, y0, x1, y1] = bboxDe(anillo as XY[]);
  const P = proyector((x0 + x1) / 2, (y0 + y1) / 2);
  const Rr = pr.ruido; const radio = Number(Rr.radio_reparto_m.v), dmin = Number(Rr.dist_min_m.v), d0 = Number(Rr.d0_m.v);
  const todos = [...corte.objetos, ...corte.contexto];
  const tramos: TramoRuido[] = todos.filter(t => t.tipo === 'tramo' && t.geom.type === 'LineString').map(t => ({
    id: t.id, linea: ((t.geom as any).coordinates as LL[]).map(q => P.xy(q[0], q[1])), clase: String(t.attrs.clase?.v ?? 'unknown'), metodo: 'proxy' as const, ...emisionTramo(t, pr),
  }));
  const fachadas: FachadaRuido[] = [];
  for (const f of corte.objetos) {
    if (f.tipo !== 'fachada') continue;
    const p = P.xy(f.ancla[0], f.ancla[1]);
    const { Ed, En, contrib } = energiaFachada(p, tramos, radio, dmin, d0);
    if (!contrib.length) continue;
    const mmaD = f.attrs.ruido_ld, mmaN = f.attrs.ruido_ln;
    const conMma = mmaD && mmaD.v != null && mmaD.conf !== 'S';
    let E0_d = Ed, E0_n = En;
    if (conMma) {
      E0_d = 10 ** (Number(mmaD.v) / 10); const sd = E0_d / Ed; for (const c of contrib) c.e_d *= sd;
      if (mmaN && mmaN.v != null && mmaN.conf !== 'S') { E0_n = 10 ** (Number(mmaN.v) / 10); const sn = E0_n / En; for (const c of contrib) c.e_n *= sn; }
    }
    fachadas.push({ id: f.id, cut: String(f.cut), residentes: Number(f.attrs.residentes?.v ?? 0), metodo: conMma ? 'mma' : 'proxy', E0_d, E0_n, contrib });
  }
  const Ld = Number(Rr.meta_ld_db.v), Ln = Number(Rr.meta_ln_db.v);
  return { metodo: fachadas.some(f => f.metodo === 'proxy') ? 'energia_reparto_distancia/1.0 · proxy, no CNOSSOS (clase de vía + buses/h)' : 'energia_reparto_distancia/1.0 · Mapa MMA 2023', fachadas, tramos,
    meta: { Ld, Ln, E_d: 10 ** (Ld / 10), E_n: 10 ** (Ln / 10), oms_Ln: Number(Rr.referencia_oms_ln_db.v) } };
}
/** ρ = 10^(−ΔdB/10) de una opción de tramo, en el valor lo/c/hi del ΔdB (lo = menor reducción). */
export function rhoOpcion(cat: Catalogo, pr: Precios, opcion: string, cual: 'lo' | 'c' | 'hi' = 'c'): number {
  const d = opcion === 'zona30+asfalto_silencioso' ? comoRango(paramMedida(cat, pr, 'asfalto_silencioso', 'delta_db_con_zona30')) : opcion === 'zona30' ? comoRango(paramMedida(cat, pr, 'zona30', 'delta_db')) : R(0);
  return 10 ** (-d[cual] / 10);
}
/** E_f del MODELO lineal (lo que ve el MILP): E_f = E_f⁰ − Σ_k E_{s(k)→f}(1 − ρ_k)·x_k. `elegidos`: tramo → ρ. */
export function energiaModelo(f: FachadaRuido, elegidos: Map<string, number>, periodo: 'd' | 'n'): number {
  let E = periodo === 'd' ? f.E0_d : f.E0_n;
  for (const c of f.contrib) { const rho = elegidos.get(c.seg); if (rho !== undefined) E -= (periodo === 'd' ? c.e_d : c.e_n) * (1 - rho); }
  return E;
}
/** RECÁLCULO independiente (§16.4): rehace la suma física con la emisión de cada tramo elegido multiplicada por ρ. */
export function recalcularRuido(corte: CorteListo, pr: Precios, elegidos: Map<string, number>): Map<string, { E_d: number; E_n: number }> {
  const base = calcularRuido(corte, pr);
  const tramos = base.tramos.map(t => { const rho = elegidos.get(t.id); return rho === undefined ? t : { ...t, em_d: t.em_d * rho, em_n: t.em_n * rho }; });
  const Rr = pr.ruido; const anillo = corte.corte.coordinates[0] as LL[]; const [x0, y0, x1, y1] = bboxDe(anillo as XY[]); const P = proyector((x0 + x1) / 2, (y0 + y1) / 2);
  const out = new Map<string, { E_d: number; E_n: number }>();
  for (const f of base.fachadas) {
    const ob = corte.objetos.find(o => o.id === f.id)!; const p = P.xy(ob.ancla[0], ob.ancla[1]);
    const { Ed, En } = energiaFachada(p, tramos, Number(Rr.radio_reparto_m.v), Number(Rr.dist_min_m.v), Number(Rr.d0_m.v));
    // con Mapa MMA la base está escalada: el recálculo usa la misma escala (E_mma / E_proxy) por fachada
    const { Ed: Ed0, En: En0 } = energiaFachada(p, base.tramos, Number(Rr.radio_reparto_m.v), Number(Rr.dist_min_m.v), Number(Rr.d0_m.v));
    out.set(f.id, { E_d: Ed * (f.E0_d / Ed0), E_n: En * (f.E0_n / En0) });
  }
  return out;
}
export const dB = (E: number) => 10 * Math.log10(E);

// ═════════════════════════════ matriz de impacto completa ═════════════════════════════
export interface ResultadoFisica { matriz: MatrizImpacto; sombra: ResultadoSombra; ruido: ResultadoRuido; grupos: GrupoCobertura[]; ms: number }
/**
 * Arma la MatrizImpacto (§3) para los candidatos: base y efecto plenos (e_k, sin EAE) por indicador y receptor, perfiles g(a) y
 * la cobertura de sombra (grupos comprimidos en `grupos`; pares crudos en matriz.cobertura solo con opts.cruda).
 * Receptores agregados: `<indicador>:<cut>` (energía, CO₂, luz, área verde, cable se atribuyen a la comuna del objeto).
 * El efecto de un candidato de incentivo es el FÍSICO pleno: la etapa ④ lo multiplica por p_adopcion (igual que prob. de llaves).
 */
export function matrizImpacto(corte: CorteListo, cands: Candidato[], geoms: GeomSombra[], cat: Catalogo, pr: Precios, o: OpcionesSombra): ResultadoFisica {
  const t0 = performance.now();
  const sombra = calcularSombra(corte, geoms, pr, o);
  const ruido = calcularRuido(corte, pr);
  const base: MatrizImpacto['base'] = sombra.base.map(b => ({ indicador: 'sombra' as Indicador, receptor_id: b.receptor_id, valor: b.valor }));
  for (const f of ruido.fachadas) { base.push({ indicador: 'ruido_d', receptor_id: f.id, valor: f.E0_d }); base.push({ indicador: 'ruido_n', receptor_id: f.id, valor: f.E0_n }); }
  const efecto: MatrizImpacto['efecto'] = []; const perfil: Record<string, number[]> = {};
  const fachPorSeg = new Map<string, { f: FachadaRuido; c: FachadaRuido['contrib'][number] }[]>();
  for (const f of ruido.fachadas) for (const c of f.contrib) { let l = fachPorSeg.get(c.seg); if (!l) fachPorSeg.set(c.seg, (l = [])); l.push({ f, c }); }
  const E = pr.energia, C = pr.carbono;
  const kwhKwp = comoRango(E.fv_kwh_kwp_anio.v);
  // luminarias: base por comuna (FHS y cumplimiento)
  const fhs = comoRango(E.fhs_base_frac.v), flujo = Number(E.flujo_luminaria_base_lm.v);
  const lumBase = new Map<string, number>();
  for (const l of corte.objetos) if (l.tipo === 'luminaria') lumBase.set(String(l.cut), (lumBase.get(String(l.cut)) ?? 0) + flujo * fhs.c);
  for (const [cut, v] of lumBase) base.push({ indicador: 'luz_fhs', receptor_id: `luz_fhs:${cut}`, valor: v });
  const push = (ind: Indicador, cut: string, k: string, v: Rango) => efecto.push({ indicador: ind, receptor_id: `${ind}:${cut}`, candidato_id: k, valor: v });
  for (const k of cands) {
    const cut = k.paga[0]?.cut ?? 'sin_comuna'; const p = k.params;
    const meds = String(p.medidas ?? k.opcion_id).split('+');
    // co2 incorporado (tCO2e, una vez, en el año de ejecución; reportado)
    let ei = R(0);
    for (const m of meds) {
      if (m === 'fv') ei = sumR(ei, escalar(comoRango(C.ei_fv_kgco2_kwp.v), Number(p.kwp) / 1000));
      if (m === 'techo_frio') ei = sumR(ei, escalar(comoRango(C.ei_techo_frio_kgco2_m2.v), Number(p.m2_frio) / 1000));
      if (m === 'arbol_vereda' || m === 'arbol_porte_bajo') ei = sumR(ei, escalar(comoRango(C.ei_arbol_kgco2_u.v), 1 / 1000));
      if (m === 'toldo') ei = sumR(ei, escalar(comoRango(C.ei_toldo_kgco2_u.v), 1 / 1000));
      if (m === 'zona30') ei = sumR(ei, escalar(comoRango(C.ei_zona30_kgco2_ml.v), Number(p.ml) / 1000));
      if (m === 'asfalto_silencioso') ei = sumR(ei, escalar(comoRango(C.ei_asfalto_kgco2_m2.v), Number(p.m2_calzada) / 1000));
      if (m === 'led_calido_fco') ei = sumR(ei, escalar(comoRango(C.ei_led_kgco2_u.v), 1 / 1000));
      if (m === 'parking_a_plaza') ei = sumR(ei, sumR(escalar(comoRango(C.ei_plaza_kgco2_m2.v), Number(p.m2) / 1000), escalar(comoRango(C.ei_arbol_kgco2_u.v), Number(p.n_arboles) / 1000)));
    }
    if (ei.c > 0) push('co2_incorp', cut, k.id, ei);
    // energía (kWh/año) y CO2 eléctrico evitado (reportado, no monetizado aparte: ya está en el precio social de la energía)
    if (meds.includes('fv')) push('energia', cut, k.id, escalar(kwhKwp, Number(p.kwp)));
    if (meds.includes('led_calido_fco')) {
      const pw = comoRango(paramMedida(cat, pr, 'led_calido_fco', 'potencia_base_w')), ah = comoRango(paramMedida(cat, pr, 'led_calido_fco', 'ahorro_frac'));
      push('energia', cut, k.id, escalar(mulR(pw, ah), Number(E.horas_alumbrado_anio.v) / 1000));
      push('luz_fhs', cut, k.id, escalar(fhs, flujo));
    }
    // árboles: secuestro de copa madura (tCO2/año), con perfil g(a)
    const arb = meds.find(m => m === 'arbol_vereda' || m === 'arbol_porte_bajo') ?? (meds.includes('parking_a_plaza') ? 'arbol_vereda' : null);
    if (arb) {
      const Dm = comoRango(paramMedida(cat, pr, arb, 'copa_madura_m')); const n = meds.includes('parking_a_plaza') ? Number(p.n_arboles) : 1;
      const area: Rango = { lo: Math.PI * (Dm.lo / 2) ** 2 * n, c: Math.PI * (Dm.c / 2) ** 2 * n, hi: Math.PI * (Dm.hi / 2) ** 2 * n };
      if (n > 0) push('co2_no_elec', cut, k.id, escalar(mulR(area, comoRango(C.seq_kgco2_m2copa_anio.v)), 1 / 1000));
      const vida = Number(cat.medidas.find(m => m.id === arb)!.vida_util.v);
      perfil[k.id] = perfilArbol(Number(paramMedida(cat, pr, arb, 'copa_plantacion_m')), Dm.c, Number(paramMedida(cat, pr, arb, 'anios_madurez')), vida);
    }
    if (meds.includes('parking_a_plaza')) push('area_verde', cut, k.id, R(Number(p.m2) * Number(paramMedida(cat, pr, 'parking_a_plaza', 'frac_area_verde'))));
    if (meds.includes('retiro_cables_desuso')) push('cable', cut, k.id, R(Number(p.ml)));
    // ruido: E_{s→f}(1 − ρ) por fachada, en energía (lo usa la reducción menor)
    if (meds.includes('zona30')) {
      const rl = rhoOpcion(cat, pr, k.opcion_id, 'lo'), rc = rhoOpcion(cat, pr, k.opcion_id, 'c'), rh = rhoOpcion(cat, pr, k.opcion_id, 'hi');
      for (const { f, c } of fachPorSeg.get(k.objeto_id) ?? []) {
        efecto.push({ indicador: 'ruido_d', receptor_id: f.id, candidato_id: k.id, valor: { lo: c.e_d * (1 - rl), c: c.e_d * (1 - rc), hi: c.e_d * (1 - rh) } });
        efecto.push({ indicador: 'ruido_n', receptor_id: f.id, candidato_id: k.id, valor: { lo: c.e_n * (1 - rl), c: c.e_n * (1 - rc), hi: c.e_n * (1 - rh) } });
      }
    }
  }
  const matriz: MatrizImpacto = { metodo_version: `${METODO_FISICA} · ${ruido.metodo}`, base, cobertura: sombra.cobertura, efecto, perfil_anual: perfil };
  return { matriz, sombra, ruido, grupos: sombra.grupos, ms: Math.round(performance.now() - t0) };
}
export const sumR = (a: Rango, b: Rango): Rango => ({ lo: a.lo + b.lo, c: a.c + b.c, hi: a.hi + b.hi });
/** CO₂ eléctrico evitado (tCO₂e/año) de un efecto de energía (kWh/año): se REPORTA, no se suma en pesos (doc 14 §5.4). */
export const co2Electrico = (kwh: Rango, pr: Precios): Rango => mulR(kwh, escalar(comoRango(pr.energia.fe_red_tco2_mwh.v), 1 / 1000));
