// NETEO · evaluador completo de las finalistas (M2, DISENO §9.2 y evaluador_diseno.md).
// Lee data/neteo/coeficientes.json por `id` (valor, rango, confianza, fuente). Cada métrica sale como base / propuesta / Δ con
// p10–p90 (Monte Carlo, N = 200, triangular dentro del `rango` de cada coeficiente con moda en `valor`), redondeada a 2 cifras
// significativas, con la peor confianza de sus entradas y la lista de ids usados.
// Correcciones: (a) coeficientes por id; (b) PV con factor de sombra por techo (sombra.ts, horizonte de Cielo Común);
// (c) carbono a 30 años con red decreciente fe_sen_2024 → fe_sen_2050; (d) agua en dos indicadores (escorrentía evitada de
// invierno y riego de verano) que solo se netean si hay cosecha de lluvia con estanque; (e) ΔUTCI en vereda y fracción de vereda
// en sombra a las 15:00 del 21-ene; (f) BAF y regla 10-20-30.
import type { Confianza, Dist, EscenaNeteo, Metrica, ResultadoEvaluacion, SerieCarbono } from './tipos';
import { FACHADAS, rng, type Coef, type Elite, type Prep } from './motor';
import { fraccionSombraVereda, puntosVereda, sol15Enero, obstaculosDe } from './sombra';
import { indexar } from '../../cielo-comun/calc';
import { contarEmpeorados } from './accesibilidad';
import { comparacionReglaSimple, evaluarBits, puntosRutas } from './acceso';
import { proyector } from '../../cielo-comun/calc';
import { lonlatDe } from './sombra';

export interface CoefItem { id: string; valor: any; unidad?: string; rango?: [number, number] | null; confianza?: string; fuente?: string }
export type CoefCompletos = Record<string, CoefItem>;

export async function cargarCoeficientes(url = '/data/neteo/coeficientes.json'): Promise<CoefCompletos> {
  const r = await fetch(url); if (!r.ok) throw new Error(`coeficientes ${r.status}`);
  return indexarCoeficientes(await r.json());
}
export function indexarCoeficientes(j: any): CoefCompletos {
  const lista: CoefItem[] = Array.isArray(j) ? j : j.coeficientes; return Object.fromEntries(lista.map(x => [x.id, x]));
}

const CONF: Record<string, Confianza> = { alta: 'medido', media: 'modelado', baja: 'estimado', medido: 'medido', modelado: 'modelado', estimado: 'estimado' };
const ORDEN: Confianza[] = ['medido', 'modelado', 'estimado'];
const peor = (cs: Confianza[]) => cs.reduce<Confianza>((a, b) => (ORDEN.indexOf(b) > ORDEN.indexOf(a) ? b : a), 'medido');

/** Redondeo a 2 cifras significativas. */
export const sig2 = (x: number) => { if (!Number.isFinite(x) || x === 0) return x; const d = Math.ceil(Math.log10(Math.abs(x))); const f = 10 ** (2 - d); return Math.round(x * f) / f; };
const d2 = (d: Dist): Dist => ({ central: sig2(d.central), p10: sig2(d.p10), p90: sig2(d.p90) });
/** Inversión (UF): exacta y redondeada hacia abajo, nunca a 2 cifras: 3.451 a 2 cifras es 3.500 y parece pasarse del tope (V2 9b). */
export const ufAbajo = (x: number) => (Number.isFinite(x) ? Math.floor(x + 1e-9) : x);
const dUF = (d: Dist): Dist => ({ central: ufAbajo(d.central), p10: ufAbajo(d.p10), p90: ufAbajo(d.p90) });

// ---------- muestreador de coeficientes ----------
/** Un "mundo" de coeficientes: cada id muestreado una vez por réplica (triangular en el rango, moda en el valor). */
class Mundo {
  usados = new Set<string>();
  private memo = new Map<string, number>();
  constructor(private K: CoefCompletos | null, private r: (() => number) | null) {}
  v(id: string, defecto: number, rango?: [number, number]): number {
    this.usados.add(id);
    if (this.memo.has(id)) return this.memo.get(id)!;
    const c = this.K?.[id]; const val = typeof c?.valor === 'number' ? c.valor : defecto;
    const rg = (typeof c?.valor === 'number' && c?.rango && typeof c.rango[0] === 'number' ? c.rango : rango) ?? [val, val];
    let x = val;
    if (this.r) { const [a, b] = [Math.min(rg[0], val), Math.max(rg[1], val)]; x = triangular(this.r(), a, val, b); }
    this.memo.set(id, x); return x;
  }
  /** Valor central sin muestrear: pesos de política (BAF de Berlín), que no son incertidumbre física (ZEB-B: "verbal-argumentativos"). */
  fijo(id: string, defecto: number): number { this.usados.add(id); const c = this.K?.[id]; return typeof c?.valor === 'number' ? c.valor : defecto; }
  /** Trayectoria anual del factor de la red (ZEB-A, Z03). Central: S2. S3 (conservador) no entra al Monte Carlo: se reporta aparte
   *  (carbono.neto_30a_red_s3_t), como pide RICS; la incertidumbre del nivel viene de fe_sen_2024 (escala). */
  tray(): Trayectoria | undefined {
    const s2 = this.K?.fe_sen_trayectoria_S2?.valor, s3 = this.K?.fe_sen_trayectoria_S3?.valor;
    if (!s2 || typeof s2 !== 'object') return undefined;
    this.usados.add('fe_sen_trayectoria_S2'); this.usados.add('fe_sen_trayectoria_S3');
    return { s2, s3: typeof s3 === 'object' ? s3 : undefined, u: 0 };
  }
  conf(id: string): Confianza { const c = this.K?.[id]; return c ? CONF[c.confianza ?? 'baja'] ?? 'estimado' : 'estimado'; }
}
function triangular(u: number, a: number, m: number, b: number) {
  if (b - a < 1e-12) return m; const f = (m - a) / (b - a);
  return u < f ? a + Math.sqrt(u * (b - a) * (m - a)) : b - Math.sqrt((1 - u) * (b - a) * (b - m));
}

// ---------- submodelos (puros; `w` decide si son centrales o muestreados) ----------
export const HORIZONTE = 30, ANIO0 = 2027;
/** Trayectoria anual del factor de la red (tCO2e/MWh por año, como texto): S2 central y S3 conservador (retiro del carbón 2035/2040). */
export interface Trayectoria { s2: Record<string, number>; s3?: Record<string, number>; u?: number; escala?: number }
/** Factor de la red en un año. Con trayectoria (coeficientes fe_sen_trayectoria_S2/S3, ZEB-A): valor del año, S2 + u·(S3 − S2);
 *  antes del primer año de la tabla, fe_sen_2024; después del último, el último. Sin trayectoria: lineal de fe_sen_2024 (2024) a
 *  fe_sen_2050 (2050), constante después. tCO2e/MWh = kg/kWh. */
export function feRed(anio: number, fe24: number, fe50: number, tray?: Trayectoria) {
  if (tray?.s2) {
    const ks = Object.keys(tray.s2).map(Number).sort((a, b) => a - b);
    if (anio < ks[0]) return fe24;
    const y = String(Math.min(anio, ks[ks.length - 1]));
    const a = tray.s2[y], b = tray.s3?.[y] ?? a; return (a + (tray.u ?? 0) * (b - a)) * (tray.escala ?? 1);
  }
  const u = Math.min(1, Math.max(0, (anio - 2024) / 26)); return fe24 + (fe50 - fe24) * u;
}
/** tCO2e evitadas en 30 años por kWh/año desplazados, con red decreciente (trayectoria anual si existe) o fija. */
export function creditoRed30(kwhAnio: number, fe24: number, fe50: number, decreciente = true, tray?: Trayectoria) {
  let s = 0; for (let k = 0; k < HORIZONTE; k++) s += (kwhAnio / 1000) * (decreciente ? feRed(ANIO0 + k, fe24, fe50, tray) : fe24); return s;
}
/** Riego neto anual (L/m²·año) por coeficiente de cultivo ks, interpolado en la tabla de Z07 (riego_neto_ks_*; ZEB-B §2.2). */
const TABLA_KS: [number, string, number][] = [[0.1, 'riego_neto_ks_0_1', 48], [0.2, 'riego_neto_ks_0_2', 154], [0.3, 'riego_neto_ks_0_3', 272], [0.5, 'riego_neto_ks_0_5', 520], [0.8, 'riego_neto_ks_0_8', 910]];
function riegoNetoKs(ks: number, w: { v: (id: string, d: number) => number }) {
  const t = TABLA_KS; if (ks <= t[0][0]) return w.v(t[0][1], t[0][2]) * (ks / t[0][0]);
  for (let i = 1; i < t.length; i++) if (ks <= t[i][0]) { const f = (ks - t[i - 1][0]) / (t[i][0] - t[i - 1][0]); return w.v(t[i - 1][1], t[i - 1][2]) * (1 - f) + w.v(t[i][1], t[i][2]) * f; }
  return w.v(t[t.length - 1][1], t[t.length - 1][2]) * (ks / t[t.length - 1][0]);
}

interface Inventario {
  pvKwp: number; pvKwpSombra: number;              // kWp instalados y kWp × factor de sombra
  techoVerde: number; techoIntensivo: number; techoFrio: number; biosolar: number;   // m²
  fachada: Record<string, number>;                  // m² por tipología
  suelo: Record<string, number>;                    // m² por tipología (incluye 'parque' del programa)
  arboles: number; copaM2: number;
  kwhAhorro: number; capex: number;                 // del sustituto (coeficientes del prototipo)
  areaParcela: number; areaTechos: number; areaLibre: number;
  especies: string[];
  cosechaM3: number;                                // estanque de lluvia (no existe aún en el catálogo → 0)
  volReubic: number;                                // m² que el cambio de volumen rehace (V5)
}
function inventario(esc: EscenaNeteo, prep: Prep, e: Elite | null, C: Coef): Inventario {
  const inv: Inventario = { pvKwp: 0, pvKwpSombra: 0, techoVerde: 0, techoIntensivo: 0, techoFrio: 0, biosolar: 0, fachada: {}, suelo: {}, arboles: 0, copaM2: 0, kwhAhorro: e?.m.kwh_ahorro_anio ?? 0, capex: e?.m.costo_uf ?? 0, areaParcela: esc.parcelas.reduce((s, x) => s + (x.area_m2 ?? 0), 0), areaTechos: 0, areaLibre: prep.areaLibre, especies: [], cosechaM3: 0, volReubic: 0 };
  for (const b of esc.edificios) {
    inv.areaTechos += b.area_m2;
    if (b.volumen) { inv.techoIntensivo += b.volumen.terraza_m2; inv.volReubic += b.volumen.m2_reubicados; }
    for (const f of b.fachadas ?? []) if (FACHADAS.includes(f.tipo) && f.tipo !== 'ninguna') {
      const L = Math.hypot(f.arista[1][0] - f.arista[0][0], f.arista[1][1] - f.arista[0][1]);
      inv.fachada[f.tipo] = (inv.fachada[f.tipo] ?? 0) + L * Math.max(0, f.z_hasta - f.z_desde);
    }
    const t = b.techo; if (!t || !t.area_m2) continue;
    if (t.kwp) { inv.pvKwp += t.kwp; inv.pvKwpSombra += t.kwp * (t.factor_sombra ?? 1) * (t.tipo === 'biosolar' ? (C.techos.biosolar?.pv_factor ?? 0.85) : 1); }
    if (t.tipo === 'techo_verde_nativo') inv.techoVerde += t.area_m2;
    if (t.tipo === 'biosolar') { inv.biosolar += t.area_m2; }
    if (t.tipo === 'techo_parque') inv.techoIntensivo += t.area_m2;
    if (t.tipo === 'techo_frio') inv.techoFrio += t.area_m2;
  }
  for (const s of esc.superficies ?? []) inv.suelo[s.tipo] = (inv.suelo[s.tipo] ?? 0) + s.area_m2;
  for (const v of esc.vegetacion ?? []) { if (v.existente) continue; if (v.tipo === 'arbol_calle') inv.arboles++; if (v.especie) inv.especies.push(v.especie); }   // lo existente está en base y propuesta: Δ = 0
  inv.copaM2 = inv.arboles * (C.calle?.arbol_calle?.copa_m2 ?? 30);
  return inv;
}

/** Calcula todas las métricas de una propuesta en un mundo de coeficientes. Devuelve valores escalares por id. */
function calcular(inv: Inventario, w: Mundo, C: Coef, contexto: { sombraBase: number; sombraProp: number; ptsVereda: number }) {
  const out: Record<string, number> = {};
  // --- carbono (tCO2e a 30 años; positivo = emite) ---
  const fe24 = w.v('fe_sen_2024', 0.2131), fe50 = w.v('fe_sen_2050', 0.03);
  // trayectoria anual S2 con su nivel anclado al factor observado de 2024 (muestreado en su rango)
  const t0 = w.tray(); const tray = t0 ? { ...t0, escala: fe24 / w.fijo('fe_sen_2024', 0.2131) } : undefined;
  const kwhPV = inv.pvKwpSombra * w.v('pv_rendimiento_santiago', 1730);
  const incPV = (inv.pvKwp * w.v('ei_pv', 1050)) / 1000;
  const incTV = ((inv.techoVerde + inv.biosolar + inv.techoIntensivo) * w.v('ei_techo_verde_extensivo', 25)) / 1000;
  const incArb = (inv.arboles * w.v('ei_arbol_plantado', 50)) / 1000;
  // fachadas, techo frío y suelos: incorporado del catálogo del prototipo (sin id en coeficientes.json todavía)
  let incOtros = 0;
  for (const [t, a] of Object.entries(inv.fachada)) incOtros += (a * (C.fachadas[t]?.co2_incorp_kg_m2 ?? 0)) / 1000;
  for (const [t, a] of Object.entries(inv.suelo)) incOtros += (a * (C.suelo[t]?.co2_incorp_kg_m2 ?? (t === 'pavimento_permeable_calle' ? C.suelo.pavimento_permeable.co2_incorp_kg_m2 : 0))) / 1000;
  incOtros += (inv.techoFrio * (C.techos.techo_frio?.co2_incorp_kg_m2 ?? 0)) / 1000;
  incOtros += (inv.volReubic * (w.v('ei_m2_hormigon_cl', 167) + w.v('ei_demolicion', 20))) / 1000;   // cambio de volumen: obra nueva + demolición
  const incorporado = incPV + incTV + incArb + incOtros;
  const credPV = creditoRed30(kwhPV, fe24, fe50, true, tray);
  const credAhorro = creditoRed30(inv.kwhAhorro, fe24, fe50, true, tray);
  // secuestro: copa de árboles (crece linealmente hasta 10 años) + suelo y techos verdes (tC/ha·año)
  const seqCopa = w.v('seq_copa_kgC_m2', 0.28) * w.v('descuento_seq_santiago', 0.65) * w.v('c_a_co2', 3.667);  // kgCO2/m² copa·año
  const areaVerdeSuelo = (inv.suelo.miyawaki ?? 0) + (inv.suelo.pradera_nativa ?? 0) + (inv.suelo.jardin_lluvia ?? 0) + (inv.suelo.parque ?? 0);
  const seqSuelo = (w.v('seq_suelo_jardin_nativo_tC_ha', 0.5) * w.v('c_a_co2', 3.667) * (areaVerdeSuelo + inv.techoVerde + inv.biosolar + inv.techoIntensivo)) / 1e4; // tCO2/año
  const anios: number[] = []; const acumulado: number[] = []; let acu = incorporado; let seqTot = 0; let acuS3 = incorporado;
  const trayS3 = tray ? { ...tray, u: 1 } : undefined;
  for (let k = 0; k < HORIZONTE; k++) {
    const crec = Math.min(1, (k + 1) / 10);
    const seq = (inv.copaM2 * seqCopa * crec) / 1000 + seqSuelo;
    const evit = ((kwhPV + inv.kwhAhorro) / 1000) * feRed(ANIO0 + k, fe24, fe50, tray);
    acu += -seq - evit; seqTot += seq; anios.push(k + 1); acumulado.push(acu);
    acuS3 += -seq - ((kwhPV + inv.kwhAhorro) / 1000) * feRed(ANIO0 + k, fe24, fe50, trayS3);
  }
  out['carbono.neto_30a_t'] = acumulado[HORIZONTE - 1];
  if (tray) out['carbono.neto_30a_red_s3_t'] = acuS3;   // RICS: reportar también la red conservadora (S3, carbón fuera en 2040)
  out['carbono.incorporado_t'] = incorporado;
  out['carbono.credito_pv_30a_t'] = credPV + credAhorro;
  out['carbono.credito_pv_30a_red_fija_t'] = creditoRed30(kwhPV + inv.kwhAhorro, fe24, fe50, false, tray);
  out['carbono.captura_t_anio'] = (inv.copaM2 * seqCopa) / 1000 + seqSuelo;
  out['carbono.o2_t_anio'] = (out['carbono.captura_t_anio'] / w.v('c_a_co2', 3.667)) * (32 / 12);
  out['energia.pv_kwh_anio'] = kwhPV;
  out['_serie'] = 0; (out as any)._acumulado = acumulado; (out as any)._anios = anios;
  // --- agua: dos indicadores, nunca mezclados ---
  const pp = w.v('pp_anual_santiago_mm', 286.3) / 1000;   // m
  const cHorm = w.v('c_escorrentia_hormigon', 0.87), cAsf = w.v('c_escorrentia_asfalto', 0.82);
  const cTecho = cHorm;   // techo convencional ≈ superficie sellada (supuesto: no hay coeficiente de techo plano de losa)
  const dEsc = (inv.techoVerde + inv.biosolar + inv.techoIntensivo) * (cTecho - w.v('c_escorrentia_techo_verde_ext', 0.5))
    + ((inv.suelo.miyawaki ?? 0) + (inv.suelo.pradera_nativa ?? 0) + (inv.suelo.parque ?? 0)) * (cHorm - w.v('c_escorrentia_parque_plaza', 0.17))
    + (inv.suelo.jardin_lluvia ?? 0) * (cHorm - w.v('c_escorrentia_jardin_lluvia', 0.1))
    + (inv.suelo.pavimento_permeable ?? 0) * (cHorm - w.v('c_escorrentia_adoquin_permeable', 0.6))
    + (inv.suelo.pavimento_permeable_calle ?? 0) * (cAsf - w.v('c_escorrentia_adoquin_permeable', 0.6));
  out['agua.escorrentia_invierno_m3'] = Math.max(0, dEsc * pp);   // ~85 % de la lluvia de Santiago cae de abr a sep
  // Riego (ZEB, M6). Antes: ET0 de enero × 120 días × ks / eficiencia para todo, que subestimaba el techo verde ~3 veces.
  // Ahora: suelo y fachadas con el riego neto anual por ks de Z07 (tabla riego_neto_ks_*, escalada por ET0 anual / 1.320 mm) ÷ eficiencia;
  // techo extensivo y biosolar con el riego bruto medido en un techo de Santiago (riego_techo_extensivo_mm_anio, 442–598 L/m²·año,
  // Manual UCEN 2024); techo intensivo con ks 0,5. En Santiago la lluvia efectiva cubre el invierno: el riego anual es el de la temporada seca.
  const ks = (w.v('wucols_ks', 0.2, [0.1, 0.5]) as number);   // especies nativas de bajo requerimiento
  const efi = w.v('eficiencia_riego_goteo', 0.9);
  const escalaEt0 = w.v('et0_anual_santiago_mm', 1320) / 1320;
  const riegoSuelo = (riegoNetoKs(ks, w) * escalaEt0) / efi / 1000;                       // m³/m²·año
  const riegoTecho = w.v('riego_techo_extensivo_mm_anio', 520) / 1000;                    // bruto medido (m³/m²·año)
  const riegoIntensivo = (riegoNetoKs(0.5, w) * escalaEt0) / efi / 1000;
  const areaSuelo = areaVerdeSuelo + (inv.fachada.fachada_verde ?? 0) + (inv.fachada.brise_jardinera ?? 0) * 0.3 + (inv.fachada.enredadera_cables ?? 0) * 0.2 + inv.copaM2 * 0.5;   // fachadas: fracción de su área que es sustrato regado (supuesto)
  out['agua.riego_verano_m3'] = areaSuelo * riegoSuelo + (inv.techoVerde + inv.biosolar) * riegoTecho + inv.techoIntensivo * riegoIntensivo;
  if (inv.cosechaM3 > 0) out['agua.neta_m3'] = Math.min(inv.cosechaM3, out['agua.escorrentia_invierno_m3']) - out['agua.riego_verano_m3'];
  // --- calor: ΔUTCI medio en vereda a las 15:00 del 21-ene por la sombra nueva de árboles ---
  out['calor.sombra_vereda_frac'] = contexto.sombraProp;
  out['calor.utci_vereda_c'] = (contexto.sombraProp - contexto.sombraBase) * w.v('dutci_sombra_arbol', -5);
  // --- biodiversidad: BAF (Berlín) sobre la parcela ---
  const A = Math.max(1, inv.areaParcela);
  // Pesos BAF de Berlín 2022 por superficie (ZEB-B §2.1), fijos (son política, no incertidumbre): miyawaki y jardín de lluvia con
  // estratos completos 1,0; pradera 0,6; parque (césped con árboles) 0,5; pavimento permeable sin vegetación 0,2; trepadoras con suelo 0,5.
  const fj = (id: string, d: number) => w.fijo(id, d);
  const baf = ((inv.techoVerde + inv.biosolar) * fj('baf_techo_verde_extensivo', 0.5) + inv.techoIntensivo * fj('baf_techo_verde_intensivo', 0.8)
    + ((inv.suelo.miyawaki ?? 0) + (inv.suelo.jardin_lluvia ?? 0)) * fj('baf_veg_conectada_suelo', 1.0)
    + (inv.suelo.pradera_nativa ?? 0) * fj('baf_pradera_extensiva', 0.6)
    + (inv.suelo.parque ?? 0) * fj('baf_cesped_cortado', 0.5)
    + (inv.suelo.pavimento_permeable ?? 0) * fj('baf_pavimento_permeable_sin_veg', 0.2)) / A;
  const bafMuro = Object.entries(inv.fachada).reduce((s, [t, a]) => s + a * (t === 'enredadera_cables' ? fj('baf_muro_trepadora_suelo', 0.5) : fj('baf_muro_verde', 0.7)), 0) / A;
  out['biodiversidad.baf'] = baf + Math.min(bafMuro, 0.1);   // muro verde: aporte acotado (el BAF de Berlín lo limita por área de muro)
  // escala de concentración Santiago / EE. UU. = 22 / 10 = 2,2 (ZEB-B §2.1; antes ×3 fijo, que sobrestimaba la remoción un 36 %)
  out['aire.mp25_kg_anio'] = (inv.copaM2 * w.v('remocion_pm25_g_m2', 0.28)) / 1000 * (w.v('c_pm25_santiago', 22) / w.v('c_pm25_eeuu_ref', 10));
  out['costo.capex_uf'] = inv.capex;
  return out;
}

/** Regla 10-20-30 (Santamour): ninguna especie > 10 %, género > 20 %, familia > 30 % de los individuos. Familia no disponible → solo especie y género. */
export function regla102030(especies: string[], umbrales: [number, number, number] = [0.1, 0.2, 0.3]) {
  if (!especies.length) return { cumple: true, maxEspecie: 0, maxGenero: 0, n: 0 };
  const cuenta = (ks: string[]) => { const m = new Map<string, number>(); for (const k of ks) m.set(k, (m.get(k) ?? 0) + 1); return Math.max(...m.values()) / ks.length; };
  const maxEspecie = cuenta(especies), maxGenero = cuenta(especies.map(s => s.split(' ')[0]));
  return { cumple: maxEspecie <= umbrales[0] && maxGenero <= umbrales[1], maxEspecie, maxGenero, n: especies.length };
}

const META: Record<string, { nombre: string; unidad: string; mejorEs: 'mayor' | 'menor'; estrato: Metrica['estrato']; detalle?: string }> = {
  'carbono.neto_30a_t': { nombre: 'Carbono neto a 30 años', unidad: 'tCO₂e', mejorEs: 'menor', estrato: 'ciudad', detalle: 'incorporado − energía evitada con red que se descarboniza − captura; negativo = netea' },
  'carbono.neto_30a_red_s3_t': { nombre: 'Carbono neto a 30 años, red conservadora (S3)', unidad: 'tCO₂e', mejorEs: 'menor', estrato: 'ciudad', detalle: 'misma propuesta con la red que se descarboniza más lento (carbón fuera en 2040); RICS pide reportarla' },
  'carbono.incorporado_t': { nombre: 'Carbono incorporado (obra)', unidad: 'tCO₂e', mejorEs: 'menor', estrato: 'ciudad' },
  'carbono.credito_pv_30a_t': { nombre: 'Emisiones evitadas por energía (30 años, red decreciente)', unidad: 'tCO₂e', mejorEs: 'mayor', estrato: 'ciudad' },
  'carbono.captura_t_anio': { nombre: 'Captura de CO₂ (copa y suelo)', unidad: 'tCO₂/año', mejorEs: 'mayor', estrato: 'suelo', detalle: 'un árbol maduro captura ~10–30 kgCO₂/año: compararlo con evitar cemento' },
  'carbono.o2_t_anio': { nombre: 'Oxígeno producido', unidad: 't O₂/año', mejorEs: 'mayor', estrato: 'aire', detalle: 'el oxígeno del aire no escasea; es la captura de carbono en otra unidad' },
  'energia.pv_kwh_anio': { nombre: 'Energía solar (con sombra de vecinos)', unidad: 'kWh/año', mejorEs: 'mayor', estrato: 'ciudad' },
  'agua.escorrentia_invierno_m3': { nombre: 'Escorrentía evitada (invierno)', unidad: 'm³/año', mejorEs: 'mayor', estrato: 'agua' },
  'agua.riego_verano_m3': { nombre: 'Riego de verano', unidad: 'm³/año', mejorEs: 'menor', estrato: 'agua', detalle: 'riego de la temporada seca (en Santiago, casi todo el anual): suelo por ks (Z07), techo verde 442–598 L/m²·año medido (UCEN)' },
  'agua.neta_m3': { nombre: 'Agua neta (con cosecha)', unidad: 'm³/año', mejorEs: 'mayor', estrato: 'agua' },
  'calor.sombra_vereda_frac': { nombre: 'Vereda en sombra 15:00, 21-ene', unidad: 'fracción', mejorEs: 'mayor', estrato: 'aire' },
  'calor.utci_vereda_c': { nombre: 'ΔUTCI medio en vereda 15:00, 21-ene', unidad: '°C', mejorEs: 'menor', estrato: 'aire', detalle: 'bajo copa el UTCI baja varios grados; esto es el promedio de toda la vereda' },
  'biodiversidad.baf': { nombre: 'Factor de biotopo (BAF)', unidad: 'índice', mejorEs: 'mayor', estrato: 'suelo', detalle: 'condiciones para la biodiversidad, no especies observadas; meta residencial de Berlín 0,6' },
  'aire.mp25_kg_anio': { nombre: 'MP2,5 removido por copa', unidad: 'kg/año', mejorEs: 'mayor', estrato: 'aire' },
  'costo.capex_uf': { nombre: 'Inversión (CAPEX)', unidad: 'UF', mejorEs: 'menor', estrato: 'ciudad' },
};

const cacheSombraBase = new WeakMap<EscenaNeteo, { frac: number; fracEdif: number; n: number }>();
/** "Cuánto cuesta frente a la referencia" para la ficha (p. ej. X = repavimentar igual que antes). */
export function frenteAReferencia(capex: number, refs: Record<string, Record<string, number>>, id = 'X', nombre = 'repavimentar las veredas igual que antes') {
  const x = refs?.[id]?.['costo.capex_uf']; if (!x || !(x > 0)) return undefined;
  const veces = capex / x;
  return { referencia: id, capex_uf: ufAbajo(capex), referencia_uf: ufAbajo(x), veces: sig2(veces), texto: `cuesta ${ufAbajo(capex).toLocaleString('es-CL')} UF, ${sig2(veces).toLocaleString('es-CL')} veces lo que cuesta ${nombre} (${ufAbajo(x).toLocaleString('es-CL')} UF)` };
}
export interface OptsEval { muestras?: number; semilla?: number }

/**
 * Evaluación completa de una finalista contra la escena base. `K` = coeficientes.json indexado (null → solo prototipo, avisado).
 * Las métricas base salen de la escena base evaluada con el mismo procedimiento (inventario vacío salvo lo existente).
 */
export function evaluarCompleto(esc: EscenaNeteo, base: EscenaNeteo, prep: Prep, e: Elite | null, K: CoefCompletos | null, C: Coef, opts: OptsEval = {}): ResultadoEvaluacion {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const N = opts.muestras ?? 200; const avisos: string[] = [];
  if (!K) avisos.push('sin data/neteo/coeficientes.json: se usan solo los coeficientes del prototipo');
  const invP = inventario(esc, prep, e, C);
  const invB = inventario({ ...base, edificios: base.edificios.map(b => ({ ...b, techo: undefined, fachadas: [] })), superficies: [], vegetacion: (base.vegetacion ?? []).filter(v => v.existente) }, prep, null, C);
  // sombra en vereda (geométrica, igual en todas las réplicas)
  const pts = puntosVereda(esc); const sol = sol15Enero(esc); const ix = indexar(obstaculosDe(base));
  let sb = cacheSombraBase.get(base);
  if (!sb || sb.n !== pts.length) { sb = fraccionSombraVereda(base, pts, sol, ix); cacheSombraBase.set(base, sb); } const sp = fraccionSombraVereda(esc, pts, sol, ix);
  const ctx = { sombraBase: sb.frac, sombraProp: sp.frac, ptsVereda: pts.length };
  const ctxB = { sombraBase: sb.frac, sombraProp: sb.frac, ptsVereda: pts.length };
  const w0 = new Mundo(K, null);
  const cP = calcular(invP, w0, C, ctx), cB = calcular(invB, new Mundo(K, null), C, ctxB);
  const r = rng(opts.semilla ?? 1); const muestrasP: Record<string, number[]> = {}, muestrasB: Record<string, number[]> = {}; const series: number[][] = [];
  for (let i = 0; i < N; i++) {
    const s = r() * 4294967296; const wp = new Mundo(K, rng(s)), wb = new Mundo(K, rng(s));   // misma réplica para base y propuesta
    const xp = calcular(invP, wp, C, ctx), xb = calcular(invB, wb, C, ctxB);
    for (const k of Object.keys(META)) { if (xp[k] == null) continue; (muestrasP[k] ??= []).push(xp[k]); (muestrasB[k] ??= []).push(xb[k] ?? 0); }
    series.push((xp as any)._acumulado);
  }
  const pct = (a: number[], q: number) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.max(0, Math.round(q * (s.length - 1))))]; };
  const dist = (central: number, a: number[]): Dist => ({ central, p10: pct(a, 0.1), p90: pct(a, 0.9) });
  const metricas: Record<string, Metrica> = {};
  const usados = [...w0.usados];
  const fuentesDe: Record<string, string[]> = {
    'carbono.neto_30a_red_s3_t': ['fe_sen_trayectoria_S3', 'pv_rendimiento_santiago', 'ei_pv'],
    'carbono.neto_30a_t': ['fe_sen_2024', 'fe_sen_trayectoria_S2', 'fe_sen_trayectoria_S3', 'pv_rendimiento_santiago', 'ei_pv', 'ei_techo_verde_extensivo', 'ei_arbol_plantado', 'seq_copa_kgC_m2', 'descuento_seq_santiago', 'c_a_co2', 'seq_suelo_jardin_nativo_tC_ha'],
    'carbono.incorporado_t': ['ei_pv', 'ei_techo_verde_extensivo', 'ei_arbol_plantado', 'ei_m2_hormigon_cl', 'ei_demolicion'],
    'carbono.credito_pv_30a_t': ['fe_sen_2024', 'fe_sen_trayectoria_S2', 'pv_rendimiento_santiago'],
    'carbono.captura_t_anio': ['seq_copa_kgC_m2', 'descuento_seq_santiago', 'c_a_co2', 'seq_suelo_jardin_nativo_tC_ha'],
    'carbono.o2_t_anio': ['seq_copa_kgC_m2', 'descuento_seq_santiago', 'seq_suelo_jardin_nativo_tC_ha'],
    'energia.pv_kwh_anio': ['pv_rendimiento_santiago'],
    'agua.escorrentia_invierno_m3': ['pp_anual_santiago_mm', 'c_escorrentia_hormigon', 'c_escorrentia_asfalto', 'c_escorrentia_techo_verde_ext', 'c_escorrentia_parque_plaza', 'c_escorrentia_jardin_lluvia', 'c_escorrentia_adoquin_permeable'],
    'agua.riego_verano_m3': ['riego_neto_ks_0_2', 'riego_techo_extensivo_mm_anio', 'et0_anual_santiago_mm', 'wucols_ks', 'eficiencia_riego_goteo'],
    'agua.neta_m3': ['pp_anual_santiago_mm', 'riego_neto_ks_0_2', 'riego_techo_extensivo_mm_anio'],
    'calor.sombra_vereda_frac': [],
    'calor.utci_vereda_c': ['dutci_sombra_arbol'],
    'biodiversidad.baf': ['baf_techo_verde_extensivo', 'baf_techo_verde_intensivo', 'baf_veg_conectada_suelo', 'baf_pradera_extensiva', 'baf_cesped_cortado', 'baf_pavimento_permeable_sin_veg', 'baf_muro_verde', 'baf_muro_trepadora_suelo'],
    'aire.mp25_kg_anio': ['remocion_pm25_g_m2', 'c_pm25_santiago', 'c_pm25_eeuu_ref'],
    'costo.capex_uf': [],
  };
  const extra: Record<string, { fuente: string; conf: Confianza }> = {
    'calor.sombra_vereda_frac': { fuente: 'cielo-comun/calc.ts:horizonte (geometría, alturas en su mayoría estimadas)', conf: 'modelado' },
    'costo.capex_uf': { fuente: 'coef-prototipo:uf_m2 (mercado chileno 2025-2026, estimado)', conf: 'estimado' },
    'energia.pv_kwh_anio': { fuente: 'neteo/sombra.ts:factorSombraTecho (horizonte de cielo-comun)', conf: 'modelado' },
    'carbono.neto_30a_t': { fuente: 'coef-prototipo:co2_incorp_kg_m2 (fachadas y suelos)', conf: 'estimado' },
  };
  for (const [id, meta] of Object.entries(META)) {
    if (cP[id] == null) continue;
    const ap = muestrasP[id] ?? [cP[id]], ab = muestrasB[id] ?? [cB[id] ?? 0];
    const ad = ap.map((v, i) => v - (ab[i] ?? 0));
    // CAPEX: el sustituto no tiene rango por coeficiente → ±25 % (estimado)
    const prop = id === 'costo.capex_uf' ? { central: cP[id], p10: cP[id] * 0.75, p90: cP[id] * 1.25 } : dist(cP[id], ap);
    const bas = id === 'costo.capex_uf' ? { central: 0, p10: 0, p90: 0 } : dist(cB[id] ?? 0, ab);
    const del = id === 'costo.capex_uf' ? prop : dist(cP[id] - (cB[id] ?? 0), ad);
    const fu = (fuentesDe[id] ?? []).filter(x => !K || K[x]);
    const confs = fu.map(x => w0.conf(x)); if (extra[id]) confs.push(extra[id].conf);
    const rd = id === 'costo.capex_uf' ? dUF : d2;
    metricas[id] = { id, nombre: meta.nombre, unidad: meta.unidad, base: rd(bas), propuesta: rd(prop), delta: rd(del), mejorEs: meta.mejorEs,
      confianza: peor(confs.length ? confs : ['estimado']), fuentes: [...fu, ...(extra[id] ? [extra[id].fuente] : [])], estrato: meta.estrato, detalle: meta.detalle };
  }
  // accesibilidad: elementos nuevos que dejan la vereda bajo 1,20 m o superficies no firmes en la ruta (debe ser 0; M3)
  const anchos = new Map(prep.callesPeatonales.map(c => [c.nombre, c.ancho]));
  const emp = contarEmpeorados(esc, n => anchos.get(n) ?? 6);
  metricas['acceso.tramos_empeorados'] = { id: 'acceso.tramos_empeorados', nombre: 'Tramos de ruta accesible empeorados', unidad: 'tramos', base: { central: 0, p10: 0, p90: 0 }, propuesta: { central: emp, p10: emp, p90: emp }, delta: { central: emp, p10: emp, p90: emp }, mejorEs: 'menor', confianza: 'modelado', fuentes: ['ACC-01', 'ACC-06', 'data/neteo/accesibilidad/reglas.json'], estrato: 'gente', detalle: 'la propuesta cumple la ruta accesible por diseño; el estado actual de la vereda es desconocido donde no hay dato' };
  for (const a of esc.avisos ?? []) if (!avisos.includes(a)) avisos.push(a);
  // eje Acceso (M4) e indicadores de H: deterministas (escenario base de los paquetes); sin Monte Carlo
  let accesoRes: ResultadoEvaluacion['acceso'];
  const A = prep.acceso;
  if (A) {
    const bits = e?.g.acceso ?? new Uint8Array(A.obras.length);
    const eP = evaluarBits(A, bits), eB = evaluarBits(A, new Uint8Array(A.obras.length));
    const conf: Confianza = A.modo_evidencia === 'observado' ? 'modelado' : 'estimado';
    const fu = [`data/neteo/accesibilidad/paquetes (${A.modo_evidencia})`];
    const fija = (id: string, nombre: string, unidad: string, b: number, pr: number, mejorEs: 'mayor' | 'menor', detalle: string) => {
      metricas[id] = { id, nombre, unidad, base: { central: sig2(b), p10: sig2(b), p90: sig2(b) }, propuesta: { central: sig2(pr), p10: sig2(pr), p90: sig2(pr) }, delta: { central: sig2(pr - b), p10: sig2(pr - b), p90: sig2(pr - b) }, mejorEs, confianza: conf, fuentes: fu, estrato: 'gente', detalle };
    };
    const largoYa = A.yaAccesibles.filter(k => k.dentro).reduce((s, k) => s + k.largo, 0);
    const yaDem = A.yaAccesibles.reduce((s, k) => s + k.demanda, 0);
    fija('acceso.demanda', 'Demanda con ruta accesible completa', 'personas-destino', yaDem, yaDem + eP.demanda, 'mayor', `Σ por ruta (CESFAM 800 m, paradero y plaza 400 m) de personas con dificultad para caminar + 0,5 × mayores de 60; solo rutas completas; ${A.modo_evidencia === 'observado' ? 'barreras observadas (Project Sidewalk)' : A.modo_evidencia === 'escenario' ? 'escenario: sin evidencia observada, auditar en terreno' : 'rutas estimadas en línea recta × 1,3 y obras supuestas: auditar en terreno'}`);
    fija('acceso.personas', 'Personas con dificultad para caminar que ganan una ruta', 'personas', 0, eP.personasOrigen, 'mayor', 'Censo 2024 por manzana, agregado por origen; nunca personas individuales');
    fija('acceso.ruta_continua_m', 'Ruta accesible continua', 'm', largoYa, largoYa + eP.largoRuta - eB.largoRuta, 'mayor', 'largo de las rutas completas dentro del umbral (las que comparten tramo se suman: cota superior)');
    const fc = (x: { resueltos: number; total: number }) => (x.total ? x.resueltos / x.total : 0);
    fija('acceso.cruces_accesibles_frac', 'Cruces de las rutas con rebaje o cruce elevado', 'fracción', fc(eB.cruces), fc(eP.cruces), 'mayor', 'entre los cruces que las rutas necesitan resolver (rebaje en ambos extremos o cruce elevado)');
    fija('acceso.vereda_mal_estado_2011', 'Tramos de vereda en mal estado en las rutas', 'tramos', eB.veredaMala.antes, eP.veredaMala.despues, 'menor', 'estado según el precenso 2011 (dato de 2011, no actual)');
    // % de la ruta accesible a la sombra a las 15:00 del 21-ene (edificios de la escena y copas; fuera de la escena no hay edificios: cota inferior)
    try {
      const [lon0, lat0] = lonlatDe(base); const pr = proyector(lon0, lat0);
      const ptsB = puntosRutas(A, eB.completos, pr.xy), ptsP = puntosRutas(A, eP.completos, pr.xy);
      const sB = fraccionSombraVereda(base, ptsB, sol, ix), sP = fraccionSombraVereda(esc, ptsP, sol, ix);
      fija('acceso.ruta_sombra_frac', 'Ruta accesible a la sombra (15:00, 21-ene)', 'fracción', sB.frac, sP.frac, 'mayor', 'fuera de la escena no hay edificios cargados: es una cota inferior de la sombra');
    } catch { /* sin geometría de rutas */ }
    accesoRes = { modo_evidencia: A.modo_evidencia, nota: A.nota, obras_uf: sig2(eP.costoUF), paquetes_completos: eP.completos.map(i => A.paquetes[i].id), paquetes_a_medias: eP.aMedias, regla_simple: comparacionReglaSimple(A, bits) };
    if (accesoRes.regla_simple.demanda_neteo > 0) avisos.push(accesoRes.regla_simple.texto);
  }
  // regla 10-20-30 (no es Dist: cumple / no cumple)
  const r10 = regla102030(invP.especies, (K?.regla_10_20_30?.valor as [number, number, number]) ?? [0.1, 0.2, 0.3]);
  const v10 = r10.cumple ? 1 : 0;
  metricas['biodiversidad.regla_102030'] = { id: 'biodiversidad.regla_102030', nombre: 'Regla 10-20-30 (diversidad de especies)', unidad: 'cumple 1 / 0', base: { central: 1, p10: 1, p90: 1 }, propuesta: { central: v10, p10: v10, p90: v10 }, delta: { central: v10 - 1, p10: v10 - 1, p90: v10 - 1 }, mejorEs: 'mayor', confianza: 'medido', fuentes: ['regla_10_20_30'], estrato: 'suelo', detalle: `especie más común ${Math.round(r10.maxEspecie * 100)} %, género ${Math.round(r10.maxGenero * 100)} % de ${r10.n} plantas` };
  if (!r10.cumple) avisos.push(`no cumple la regla 10-20-30: una especie es el ${Math.round(r10.maxEspecie * 100)} % de las plantas`);
  // veredicto "manzana neta": carbono neto < 0 en todo el rango (p90) y sin empeorar el agua (riego sin retener lluvia)
  const neto = metricas['carbono.neto_30a_t']; const esc_ = metricas['agua.escorrentia_invierno_m3']; const rie = metricas['agua.riego_verano_m3'];
  const razones: string[] = [];
  if (neto && neto.delta.p90 >= 0) razones.push(neto.delta.central > 0 ? 'el carbono incorporado supera lo evitado y capturado en 30 años' : 'el carbono neto a 30 años no es negativo en todo el rango p10–p90');
  if (rie && esc_ && rie.delta.central > 0 && esc_.delta.central <= 0) razones.push(`consume ${rie.delta.central} m³ de riego en verano sin retener lluvia en invierno`);
  if (razones.length) avisos.unshift(`no netea: ${razones.join('; ')}`);
  if (!metricas['agua.neta_m3']) avisos.push('el agua no se netea: la propuesta no incluye cosecha de lluvia con estanque (escorrentía de invierno y riego de verano van por separado)');
  avisos.push('ΔLST del modelo local es asociación, no causa; el UTCI de la vereda es la cifra para el peatón');
  // serie de carbono con p10–p90 por año
  const acumuladoNeto: Dist[] = (cP as any)._acumulado.map((v: number, k: number) => d2(dist(v, series.map(s => s[k]))));
  const anioIdx = (s: number[]) => { const i = s.findIndex(v => v <= 0); return i < 0 ? null : i + 1; };
  const aN = series.map(anioIdx).filter((x): x is number => x != null);
  const c0 = anioIdx((cP as any)._acumulado);
  const notaNeteo = 'anioNeteo = primer año (al final de ese año) en que el acumulado central es ≤ 0; p10–p90 del Monte Carlo. Cuando el PV domina, el año de neteo ≈ carbono incorporado del PV por kWp ÷ emisión evitada por kWp y año: no depende del tamaño de la propuesta, por eso escenas distintas con PV dan el mismo año (~10).';
  const carbono: SerieCarbono = { nota: notaNeteo, anios: (cP as any)._anios, acumuladoNeto, anioNeteo: c0 == null ? null : { central: c0, p10: aN.length ? pct(aN, 0.1) : c0, p90: aN.length ? pct(aN, 0.9) : c0 } };
  void usados;
  return { escenaId: esc.id ?? esc.origen?.manzent ?? 'escena', metricas, carbono, avisos, veredicto: { netea: razones.length === 0, razones }, acceso: accesoRes, ms: Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0) };
}
