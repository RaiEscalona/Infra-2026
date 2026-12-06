// El sector 2050 · etapa ② a: catálogo y candidatos (doc 14 §4). Dueño: P2.
// En el navegador, al cortar: objeto decidible × opción aplicable × relación del actor con el objeto (§2.1), con dimensionamiento,
// costos en la moneda del actor (sin IVA y tasa social para el público; con IVA y tasa privada para el privado) y CAE (§4.2).
// Privados con actor público: candidato de incentivo con efecto esperado y probabilidad de adopción (§4.4).
// Poda por dominancia exacta dentro de cada objeto (§4.3), con la matriz de fisica.ts.
// Datos: data/sim/sector2050/web/{catalogo,precios}.json.
import { proyector } from '../cielo-comun/calc';
import { comoRango, frc, paramMedida, R, sumR, escalar, copaEn } from './fisica';
import type { Catalogo, GeomSombra, GrupoCobertura, MedidaCat, Precios } from './fisica';
import type { Actor, Candidato, Citado, CorteListo, Horizontes, MatrizImpacto, Objeto, Rango, Relacion } from './tipos';

export type { Catalogo, Precios } from './fisica';
export const VERSION_CANDIDATOS = 'sector2050-candidatos/1.0.0';
type XY = [number, number];
type LL = [number, number];

// ═════════════════════════════ carga ═════════════════════════════
let cacheCat: Promise<{ catalogo: Catalogo; precios: Precios }> | null = null;
export function cargarCatalogo(base = '/data/'): Promise<{ catalogo: Catalogo; precios: Precios }> {
  if (!cacheCat) cacheCat = Promise.all(['catalogo', 'precios'].map(n => fetch(`${base}sim/sector2050/web/${n}.json`).then(r => { if (!r.ok) throw new Error(`${n}.json: HTTP ${r.status}`); return r.json(); })))
    .then(([catalogo, precios]) => ({ catalogo, precios }));
  return cacheCat;
}

// ═════════════════════════════ moneda y CAE (§2.1, §4.2) ═════════════════════════════
export const esPublico = (a: Actor) => a.tipo !== 'privado';
export function monedaDe(a: Actor, pr: Precios) {
  const m = pr.actor[esPublico(a) ? 'publico' : 'privado'];
  return { tasa: Number(m.tasa.v), clp_kwh: Number(m.clp_kwh.v), clp_tco2_no_elec: Number(m.clp_tco2_no_elec.v), con_iva: Boolean(m.con_iva.v), IVA: Number(pr.moneda.IVA.v) };
}
/** Ajusta una cifra de catálogo a la moneda del actor: quita el IVA para el público, lo agrega para el privado. */
export function ajustarIva(v: Rango, ivaIncluido: boolean, conIva: boolean, IVA: number): Rango {
  if (ivaIncluido === conIva) return v;
  return escalar(v, conIva ? 1 + IVA : 1 / (1 + IVA));
}
/**
 * CAE (§4.2) = VAC · r(1+r)^n/((1+r)^n − 1). Con H_eval = 'vida_util', n = vida útil y VAC = capex + Σ opex/(1+r)^t.
 * Con H_eval numérico común: n = H_eval, reposiciones del CAPEX cada `vida` años dentro de H y valor residual lineal descontado al final.
 */
export function cae(capex: number, opex: number, vida: number, r: number, H: number | 'vida_util'): number {
  const n = H === 'vida_util' ? vida : H;
  if (n <= 0) return 0;
  let vac = 0;
  for (let t = 1; t <= n; t++) vac += opex / (1 + r) ** t;
  if (H === 'vida_util') return (capex + vac) * frc(r, n);
  let ult = 0;
  for (let t = 0; t < n; t += vida) { vac += capex / (1 + r) ** t; ult = t; }
  const resto = Math.max(0, vida - (n - ult)) / vida;   // fracción de vida que queda al terminar el horizonte
  vac -= (capex * resto) / (1 + r) ** n;
  return vac * frc(r, n);
}
const caeR = (capex: Rango, opex: Rango, vida: number, r: number, H: number | 'vida_util'): Rango =>
  ({ lo: cae(capex.lo, opex.lo, vida, r, H), c: cae(capex.c, opex.c, vida, r, H), hi: cae(capex.hi, opex.hi, vida, r, H) });

// ═════════════════════════════ relación actor × dominio (§2.1) ═════════════════════════════
export const TIPOS_DECIDIBLES = ['sitio', 'techo', 'tramo', 'luminaria', 'cable', 'estacionamiento'] as const;
const bldDe = (o: Objeto) => (o.tipo === 'techo' ? (o.padre ?? '') : o.id);
const enPredios = (a: Extract<Actor, { tipo: 'privado' }>, o: Objeto) => {
  const id = bldDe(o); const corto = id.replace(/^(bld|park):/, '');
  return a.predios.some(p => p === id || p === corto || p === o.id);
};
/**
 * Relación del actor con el objeto según la tabla 2.1; null = no es candidato ("—").
 * Dominio 'desconocido': se trata como privado (incentivo para el actor público, con la adopción más baja) y la etapa ③ lo condiciona con
 * "verificar dominio" (política del doc 13 §6; params.dominio = 'desconocido'). Para el privado, solo si está en sus predios.
 */
export function relacion(a: Actor, o: Objeto): Relacion | null {
  const dom = String(o.attrs.dominio?.v ?? 'desconocido');
  const compartido = o.cut === 'compartido';
  if (a.tipo === 'municipio') {
    const propia = !compartido && a.cuts.includes(String(o.cut));
    if (dom === 'bnup') return propia ? 'directo' : 'convenio';
    if (dom === 'fiscal_municipal') return propia ? 'directo' : 'convenio';
    if (dom === 'fiscal_otro') return 'convenio';
    return 'incentivo';                                   // privado, copropiedad, desconocido
  }
  if (a.tipo === 'organismo_publico') {
    if (dom === 'bnup') return 'permiso';
    if (dom === 'fiscal_municipal' || dom === 'fiscal_otro') return 'convenio';
    return 'incentivo';
  }
  // privado
  if (dom === 'bnup') return 'permiso';                   // permiso municipal de uso de BNUP (solo frente a sus predios: ver generar)
  if (dom === 'fiscal_municipal' || dom === 'fiscal_otro') return null;
  return enPredios(a, o) ? 'directo' : null;
}

// ═════════════════════════════ dimensionamiento (§4.3) ═════════════════════════════
const dimV = (cat: Catalogo, k: string) => cat.dimensionamiento[k]?.v;
function largoM(o: Objeto): number {
  const l = (o.geom as any).coordinates as LL[]; if (!l?.length) return 0;
  const P = proyector(l[0][0], l[0][1]); let s = 0;
  for (let i = 0; i < l.length - 1; i++) { const a = P.xy(l[i][0], l[i][1]), b = P.xy(l[i + 1][0], l[i + 1][1]); s += Math.hypot(b[0] - a[0], b[1] - a[1]); }
  return s;
}
/** Cantidades por medida de una opción sobre un objeto (u, m², ml, kWp), o null si la opción no aplica físicamente al objeto. */
export function dimensionar(o: Objeto, opcion: string, cat: Catalogo): { cant: Record<string, number>; params: Record<string, number | string>; motivo?: string } | null {
  const params: Record<string, number | string> = {};
  switch (o.tipo) {
    case 'sitio': return { cant: { [opcion]: 1 }, params: { u: 1 } };
    case 'luminaria': {
      const tec = String(o.attrs.tecnologia?.v ?? ''), col = String(o.attrs.color_luz?.v ?? '');
      if (/led/i.test(tec) && /warm|c[aá]lid|amber|orange|2[0-7]00/i.test(col)) return { cant: {}, params, motivo: 'ya es LED cálido (OSM)' };
      return { cant: { led_calido_fco: 1 }, params: { u: 1 } };
    }
    case 'cable': { const ml = Math.round(largoM(o) * 10) / 10; return ml > 0 ? { cant: { retiro_cables_desuso: ml }, params: { ml } } : null; }
    case 'estacionamiento': {
      const m2 = Number(o.attrs.area_m2?.v ?? 0); if (m2 < 50) return { cant: {}, params, motivo: 'estacionamiento menor a 50 m²' };
      const n = Math.floor(m2 / Number(paramFijo(cat, 'parking_a_plaza', 'm2_por_arbol') ?? 40));
      return { cant: { parking_a_plaza: m2 }, params: { m2, n_arboles: n } };
    }
    case 'tramo': {
      const clase = String(o.attrs.clase?.v ?? 'unknown'), vel = Number(o.attrs.velocidad_kmh?.v ?? 50);
      if ((dimV(cat, 'clases_sin_zona30') as string[]).includes(clase)) return { cant: {}, params, motivo: `clase ${clase}: no se calma a 30 km/h` };
      if (vel <= Number(dimV(cat, 'velocidad_max_para_zona30_kmh'))) return { cant: {}, params, motivo: `ya es de ${vel} km/h` };
      const ml = Math.round(largoM(o) * 10) / 10; const ancho = (dimV(cat, 'calzada_ancho_m') as Record<string, number>)[clase] ?? 7;
      const m2c = Math.round(ml * ancho);
      return opcion === 'zona30' ? { cant: { zona30: ml }, params: { ml, velocidad_actual_kmh: vel, clase } }
        : { cant: { zona30: ml, asfalto_silencioso: m2c }, params: { ml, m2_calzada: m2c, calzada_m: ancho, velocidad_actual_kmh: vel, clase } };
    }
    case 'techo': {
      const area = Number(o.attrs.area_m2?.v ?? 0);
      if (area < Number(dimV(cat, 'techo_area_min_m2'))) return { cant: {}, params, motivo: `techo menor a ${dimV(cat, 'techo_area_min_m2')} m²` };
      const libre = Number(o.attrs.libre_frac?.v ?? dimV(cat, 'libre_frac_defecto'));
      const kwpBruto = area * libre * Number(dimV(cat, 'kwp_por_m2'));
      const tope = Number(dimV(cat, 'tope_kw_net_billing'));
      const kwp = Math.round(Math.min(kwpBruto, tope) * 10) / 10;           // R05: tope de net billing por inmueble
      const m2fv = Math.round((kwp / Number(dimV(cat, 'kwp_por_m2'))) * 10) / 10;
      if (opcion === 'techo_frio') return { cant: { techo_frio: area }, params: { area_m2: area, m2_frio: area } };
      if (kwp < Number(dimV(cat, 'kwp_min'))) return { cant: {}, params, motivo: `menos de ${dimV(cat, 'kwp_min')} kWp` };
      const base = { area_m2: area, libre_frac: libre, kwp, m2_fv: m2fv, topado_300kw: kwpBruto > tope ? 1 : 0 };
      if (opcion === 'fv') return { cant: { fv: kwp }, params: { ...base, m2_frio: 0 } };
      const m2frio = Math.round((area - m2fv) * 10) / 10;                   // FV en el área libre, techo frío en el resto
      return { cant: { fv: kwp, techo_frio: m2frio }, params: { ...base, m2_frio: m2frio } };
    }
  }
  return null;
}
function paramFijo(cat: Catalogo, medida: string, param: string) { return cat.medidas.find(m => m.id === medida)?.efectos.find(e => e.param === param)?.valor.v; }
/** CAPEX unitario de FV según el tamaño (Índice de Precios FV 2025 por tramo de kWp). */
function capexUnit(m: MedidaCat, cant: number): Rango {
  if (m.capex_por_kwp) { const t = m.capex_por_kwp.find(x => cant <= x.hasta_kwp) ?? m.capex_por_kwp[m.capex_por_kwp.length - 1]; return t.v; }
  return m.capex.v;
}

// ═════════════════════════════ generación (§4.3, §4.4) ═════════════════════════════
export interface OpcionesCandidatos { actor: Actor; horizontes: Horizontes; catalogo: Catalogo; precios: Precios }
export interface Descartado { objeto_id: string; opcion_id: string; motivo: string }
export interface ResultadoCandidatos { candidatos: Candidato[]; descartados: Descartado[]; avisos: string[]; ms: number; version: string }

export function generarCandidatos(corte: CorteListo, o: OpcionesCandidatos): ResultadoCandidatos {
  const t0 = performance.now(); const { actor, horizontes: H, catalogo: cat, precios: pr } = o;
  const mon = monedaDe(actor, pr); const pub = esPublico(actor);
  const med = new Map(cat.medidas.map(m => [m.id, m]));
  const candidatos: Candidato[] = []; const descartados: Descartado[] = []; const avisos: string[] = [];
  // privado: sitios BNUP solo frente a sus predios (radio) — anclas de los predios en el corte
  let prediosXY: XY[] = []; let P: ReturnType<typeof proyector> | null = null;
  if (actor.tipo === 'privado') {
    const c = corte.corte.coordinates[0][0] as LL; P = proyector(c[0], c[1]);
    prediosXY = [...corte.objetos].filter(x => (x.tipo === 'edificio' || x.tipo === 'estacionamiento') && enPredios(actor, x)).map(x => P!.xy(x.ancla[0], x.ancla[1]));
  }
  const radio = Number(dimV(cat, 'privado_radio_bnup_m'));
  for (const ob of corte.objetos) {
    if (!(TIPOS_DECIDIBLES as readonly string[]).includes(ob.tipo)) continue;
    const opciones = cat.opciones.filter(x => x.tipo_objeto === ob.tipo);
    const rel = relacion(actor, ob);
    if (!rel) { for (const op of opciones) descartados.push({ objeto_id: ob.id, opcion_id: op.id, motivo: `sin relación del actor ${actor.tipo} con dominio ${ob.attrs.dominio?.v ?? 'desconocido'} (tabla 2.1: —)` }); continue; }
    if (actor.tipo === 'privado') {
      if (['tramo', 'luminaria', 'cable'].includes(ob.tipo)) { for (const op of opciones) descartados.push({ objeto_id: ob.id, opcion_id: op.id, motivo: 'servicio municipal: el privado no lo interviene' }); continue; }
      if (ob.tipo === 'sitio') { const p = P!.xy(ob.ancla[0], ob.ancla[1]); if (!prediosXY.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) <= radio)) continue; }
    }
    const dom = String(ob.attrs.dominio?.v ?? 'desconocido');
    // paga: comuna del objeto; tramo compartido → reparto entre comunas (50/50 si son dos, supuesto)
    const paga = ob.cut === 'compartido' ? ((ob.comunas?.length ? ob.comunas : ['compartido']).map(c => ({ cut: c, frac: 1 / (ob.comunas?.length || 1) }))) : [{ cut: String(ob.cut), frac: 1 }];
    for (const op of opciones) {
      const d = dimensionar(ob, op.id, cat);
      if (!d) { descartados.push({ objeto_id: ob.id, opcion_id: op.id, motivo: 'sin geometría para dimensionar' }); continue; }
      if (!Object.keys(d.cant).length) { descartados.push({ objeto_id: ob.id, opcion_id: op.id, motivo: d.motivo ?? 'no aplica' }); continue; }
      let capex = R(0), opex = R(0), caeT = R(0), vidaMax = 0, durMax = 0; const fuentes: string[] = [];
      const incentivo = rel === 'incentivo';
      // el incentivo se calcula sobre la obra PRIVADA (precio de mercado, con IVA)
      const conIva = incentivo ? true : mon.con_iva;
      for (const mid of op.medidas) {
        const m = med.get(mid)!; const q = d.cant[mid] ?? 0;
        const cu = ajustarIva(capexUnit(m, q), m.iva_incluido, conIva, mon.IVA);
        const ou = ajustarIva(m.opex_anual.v, m.iva_incluido, conIva, mon.IVA);
        const c = escalar(cu, q), oa = escalar(ou, q); const vida = Number(m.vida_util.v);
        capex = sumR(capex, c); opex = sumR(opex, oa); caeT = sumR(caeT, caeR(c, oa, vida, mon.tasa, H.H_eval));
        vidaMax = Math.max(vidaMax, vida); durMax = Math.max(durMax, Number(m.duracion_obra_meses.v));
        fuentes.push(`${mid}:${m.capex.conf}`);
      }
      const prim = op.medidas[0]; const cantidad = d.cant[prim];
      const params: Record<string, number | string> = { ...d.params, medidas: op.medidas.join('+'), dominio: dom, vida_util: vidaMax, duracion_obra_meses: durMax,
        moneda: incentivo ? 'mercado_con_iva(obra_privada)' : pub ? 'social_sin_iva' : 'mercado_con_iva', tasa: mon.tasa, conf_costos: fuentes.join(' ') };
      if (op.medidas.includes('arbol_vereda') || op.medidas.includes('arbol_porte_bajo')) params.conflicto_red_aerea = ob.attrs.conflicto_red_aerea?.v ? 1 : 0;
      const cand: Candidato = { id: `cand:${ob.id}:${op.id}`, objeto_id: ob.id, opcion_id: op.id, relacion: rel, paga, cantidad, capex, opex_anual: opex, cae: caeT, params };
      if (incentivo) {
        const pa = cat.privados.p_adopcion[dom === 'copropiedad' ? 'copropiedad' : dom === 'privado' ? 'privado' : 'desconocido'] ?? cat.privados.p_adopcion.privado;
        const fr = comoRango(cat.privados.costo_incentivo_frac.v);
        const ci: Rango = { lo: capex.lo * fr.lo, c: capex.c * fr.c, hi: capex.hi * fr.hi };
        cand.p_adopcion = pa as Citado<number>; cand.costo_incentivo = ci;
        // para el actor: el OPEX lo paga el dueño (no entra a Mant_c); costo esperado anualizado = p · incentivo · FRC(r, vida)
        params.opex_privado_c = Math.round(opex.c); params.capex_es_de = 'obra_privada'; params.costo_esperado_c = Math.round(Number(pa.v) * ci.c);
        params.instrumento = dom === 'copropiedad' ? 'programa municipal + acuerdo de asamblea (Ley 21.442)' : 'programa municipal de incentivo';
        cand.opex_anual = R(0);
        const f = frc(mon.tasa, typeof H.H_eval === 'number' ? H.H_eval : vidaMax);
        cand.cae = escalar(ci, Number(pa.v) * f);
      }
      candidatos.push(cand);
    }
  }
  candidatos.sort((a, b) => (a.id < b.id ? -1 : 1));
  const tope = 2000;
  if (candidatos.length > tope) avisos.push(`${candidatos.length} candidatos: sobre el tope de ${tope} (doc 13 §7.1; Anexo A doc 14). Achicar el corte o podar.`);
  if (pub && candidatos.some(c => c.relacion === 'incentivo')) avisos.push('incentivos a privados: efecto esperado = p_adopción × efecto físico; p_adopción y costo del incentivo son supuestos S (§4.4)');
  return { candidatos, descartados, avisos, ms: Math.round(performance.now() - t0), version: VERSION_CANDIDATOS };
}

// ═════════════════════════════ geometría de sombra de los candidatos (para fisica.calcularSombra) ═════════════════════════════
/** Dirección de la vereda madre en el sitio (para orientar el toldo). */
function tangente(corte: CorteListo, sitio: Objeto, P: ReturnType<typeof proyector>): XY {
  const v = corte.objetos.find(x => x.id === sitio.padre) ?? corte.contexto.find(x => x.id === sitio.padre);
  if (!v || v.geom.type !== 'LineString') return [1, 0];
  const l = (v.geom.coordinates as LL[]).map(q => P.xy(q[0], q[1])); const p = P.xy(sitio.ancla[0], sitio.ancla[1]);
  let best: XY = [1, 0], d = Infinity;
  for (let i = 0; i < l.length - 1; i++) {
    const a = l[i], b = l[i + 1]; const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; const e = Math.hypot(mx - p[0], my - p[1]);
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > 0 && e < d) { d = e; best = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; }
  }
  return best;
}
/** Árboles de una plaza: grilla de lado √(m²/árbol) dentro del polígono, en orden determinista, hasta n. */
function arbolesPlaza(o: Objeto, n: number, P: ReturnType<typeof proyector>): XY[] {
  if (o.geom.type !== 'Polygon' || n <= 0) return [];
  const r = (o.geom.coordinates[0] as LL[]).map(q => P.xy(q[0], q[1]));
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of r) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const area = Math.max(1, Number(o.attrs.area_m2?.v ?? 0)); const s = Math.sqrt(area / n);
  const dentro = (p: XY) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c; } return c; };
  const out: XY[] = [];
  for (let y = y0 + s / 2; y < y1 && out.length < n; y += s) for (let x = x0 + s / 2; x < x1 && out.length < n; x += s) if (dentro([x, y])) out.push([x, y]);
  return out;
}
/**
 * Geometrías de sombra de los candidatos que la producen (árbol, toldo, plaza con árboles), en la proyección local que usa
 * fisica.calcularSombra (centro del bbox del corte). La copa crece con g(a) (§5.1); el toldo es una placa a su altura (τ = 0).
 */
export function geomSombra(corte: CorteListo, cands: Candidato[], cat: Catalogo, pr: Precios): GeomSombra[] {
  const anillo = corte.corte.coordinates[0] as LL[];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of anillo) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const P = proyector((x0 + x1) / 2, (y0 + y1) / 2);
  const obj = new Map(corte.objetos.map(o => [o.id, o]));
  const out: GeomSombra[] = [];
  const copa = (m: string) => ({ D0: Number(paramMedida(cat, pr, m, 'copa_plantacion_m')), Dm: comoRango(paramMedida(cat, pr, m, 'copa_madura_m')).c, T: Number(paramMedida(cat, pr, m, 'anios_madurez')), z: Number(paramMedida(cat, pr, m, 'z_copa_m')), tau: Number(paramMedida(cat, pr, m, 'tau')), vida: Number(cat.medidas.find(x => x.id === m)!.vida_util.v) });
  for (const k of cands) {
    const o = obj.get(k.objeto_id); if (!o) continue;
    if (k.opcion_id === 'arbol_vereda' || k.opcion_id === 'arbol_porte_bajo') {
      const c = copa(k.opcion_id); const p = P.xy(o.ancla[0], o.ancla[1]);
      out.push({ cand: k.id, tau: c.tau, vida: c.vida, emisores: (edad: number) => { const D = copaEn(edad, c.D0, c.Dm, c.T); return D >= 0.5 ? [{ tipo: 'copa', c: p, z: Math.max(c.z, D / 2), R: D / 2 }] : []; } });
    } else if (k.opcion_id === 'toldo') {
      const lado = Number(paramMedida(cat, pr, 'toldo', 'lado_m')), H = Number(paramMedida(cat, pr, 'toldo', 'altura_m')), tau = Number(paramMedida(cat, pr, 'toldo', 'tau'));
      const p = P.xy(o.ancla[0], o.ancla[1]); const [tx, ty] = tangente(corte, o, P); const nx = -ty, ny = tx, h = lado / 2;
      const r: XY[] = [[p[0] + (tx + nx) * h, p[1] + (ty + ny) * h], [p[0] + (-tx + nx) * h, p[1] + (-ty + ny) * h], [p[0] + (-tx - nx) * h, p[1] + (-ty - ny) * h], [p[0] + (tx - nx) * h, p[1] + (ty - ny) * h]];
      out.push({ cand: k.id, tau, vida: Number(cat.medidas.find(x => x.id === 'toldo')!.vida_util.v), emisores: () => [{ tipo: 'placa', r, H }] });
    } else if (k.opcion_id === 'parking_a_plaza') {
      const c = copa('arbol_vereda'); const pts = arbolesPlaza(o, Number(k.params.n_arboles ?? 0), P);
      if (pts.length) out.push({ cand: k.id, tau: c.tau, vida: Math.min(c.vida, Number(cat.medidas.find(x => x.id === 'parking_a_plaza')!.vida_util.v)), emisores: (edad: number) => { const D = copaEn(edad, c.D0, c.Dm, c.T); return D >= 0.5 ? pts.map(p => ({ tipo: 'copa' as const, c: p, z: Math.max(c.z, D / 2), R: D / 2 })) : []; } });
    }
  }
  return out;
}

// ═════════════════════════════ poda por dominancia (§4.3) ═════════════════════════════
/** Indicadores donde MENOS es mejor (carbono incorporado). El resto: más es mejor (reducciones, energía, sombra…). */
const MENOS_ES_MEJOR = new Set(['co2_incorp']);
export interface Podado { candidato_id: string; motivo: string; dominada_por: string }
/**
 * Elimina, dentro de un mismo objeto, la opción A si otra B del mismo objeto cuesta igual o menos (CAPEX, OPEX y CAE en lo/c/hi) y rinde
 * igual o más en TODOS los indicadores y receptores (lo/c/hi), con al menos una desigualdad estricta. Sombra: exacta por grupos de
 * cobertura (A dominada solo si B está en cada grupo donde está A con coeficiente ≥). Exacta: una opción dominada nunca está en un óptimo.
 * `compatibles(a, b)`: permite exigir el mismo veredicto de la etapa ③ (estado, llaves e inicio) antes de podar; por defecto, misma
 * relación y probabilidad de adopción. Llamar DESPUÉS de las reglas con el veredicto en `compatibles` para no podar una opción permitida
 * en favor de una condicionada.
 */
export function podar(cands: Candidato[], m: MatrizImpacto, grupos: GrupoCobertura[], compatibles: (a: Candidato, b: Candidato) => boolean = (a, b) => a.relacion === b.relacion && a.p_adopcion?.v === b.p_adopcion?.v): { candidatos: Candidato[]; podados: Podado[] } {
  const ef = new Map<string, Map<string, Rango>>();
  for (const e of m.efecto) { let x = ef.get(e.candidato_id); if (!x) ef.set(e.candidato_id, (x = new Map())); x.set(`${e.indicador}|${e.receptor_id}`, e.valor); }
  const gr = new Map<string, Map<string, number>>();   // cand → grupo → coef
  for (const g of grupos) g.cands.forEach((k, j) => { const base = k.split('@')[0]; let x = gr.get(base); if (!x) gr.set(base, (x = new Map())); x.set(g.id + '|' + k.slice(base.length), g.coef[j]); });
  const extra = (c: Candidato) => ({ m2_frio: Number(c.params.m2_frio ?? 0) });   // meta de cubierta fresca (no es un Indicador del §3)
  const le = (a: Rango, b: Rango) => a.lo <= b.lo && a.c <= b.c && a.hi <= b.hi;
  const eq = (a: Rango, b: Rango) => a.lo === b.lo && a.c === b.c && a.hi === b.hi;
  function domina(b: Candidato, a: Candidato): boolean {
    if (!compatibles(a, b)) return false;
    if (!le(b.capex, a.capex) || !le(b.opex_anual, a.opex_anual) || !le(b.cae, a.cae)) return false;
    let estricta = !eq(b.capex, a.capex) || !eq(b.opex_anual, a.opex_anual) || !eq(b.cae, a.cae);
    const ea = ef.get(a.id) ?? new Map(), eb = ef.get(b.id) ?? new Map(); const cero = R(0);
    for (const key of new Set([...ea.keys(), ...eb.keys()])) {
      const va = ea.get(key) ?? cero, vb = eb.get(key) ?? cero; const menos = MENOS_ES_MEJOR.has(key.split('|')[0]);
      if (menos ? !le(vb, va) : !le(va, vb)) return false;
      if (!eq(va, vb)) estricta = true;
    }
    const ga = gr.get(a.id) ?? new Map(), gb = gr.get(b.id) ?? new Map();
    for (const [g, ca] of ga) { const cb = gb.get(g); if (cb === undefined || cb < ca) return false; if (cb > ca) estricta = true; }
    if (gb.size > ga.size) estricta = true;
    const xa = extra(a), xb = extra(b);
    for (const k of Object.keys(xa) as (keyof typeof xa)[]) { if (xb[k] < xa[k]) return false; if (xb[k] > xa[k]) estricta = true; }
    return estricta;
  }
  const porObj = new Map<string, Candidato[]>(); for (const c of cands) { let l = porObj.get(c.objeto_id); if (!l) porObj.set(c.objeto_id, (l = [])); l.push(c); }
  const podados: Podado[] = []; const fuera = new Set<string>();
  for (const l of porObj.values()) for (const a of l) for (const b of l) if (a !== b && !fuera.has(b.id) && domina(b, a)) { fuera.add(a.id); podados.push({ candidato_id: a.id, dominada_por: b.id, motivo: `dominada por ${b.opcion_id}` }); break; }
  return { candidatos: cands.filter(c => !fuera.has(c.id)), podados };
}
