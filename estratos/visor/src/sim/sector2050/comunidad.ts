// El sector 2050 · comunidad (doc 14 §7, D15). Dueño: P3.
// Tres entradas con roles distintos:
//   1. Pesos automáticos (Censo 2024 por manzana): peso prioritario del receptor (§8.6). Nunca vetan ni fijan.
//   2. Decisión formal (plebiscito vinculante, contrato de barrio QMB, presupuesto participativo adjudicado, acuerdo de concejo):
//      lo ÚNICO que veta o fija una acción (regla R18 en reglas.ts).
//   3. Observación vecinal → respuesta fundada (art. 34 Ley 21.455: viabilidad legal, pertinencia técnica y oportunidad).
//      Un LLM puede proponer la clasificación, pero un humano la confirma. NINGÚN NÚMERO SALE DEL LLM: el texto de la
//      respuesta es una plantilla sin dígitos que solo se llena con `numeros`, cada uno con su origen (solver, matriz, regla,
//      plan, línea base). Una observación pesa por la población de la manzana en que cae y nunca veta.
// What If (§7.3): la corrida grabada de asamblea se reutiliza tal cual (../neteo/asamblea.ts), fuera del lazo de optimización.
import type { Polygon } from 'geojson';
import type { Candidato, Cita, CorteListo, Indicador, MatrizImpacto, MedidaId, Objeto, Plan, Receptor, Veredicto } from './tipos';
import type { Normativa } from './reglas';
import * as geo from '../../geo';
import { cargarGrabacion, resultadoDeGrabacion, GRABACION, ADVERTENCIAS, type ResultadoAsamblea } from '../neteo/asamblea';

// ─────────────────────────────────────────────── utilidades
/** Hash FNV-1a de un JSON canónico (claves ordenadas): identifica un insumo comunitario en el manifiesto (§12.1). */
export function hashInsumo(x: unknown): string {
  const canon = (v: any): any => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v;
  const s = JSON.stringify(canon(x)); let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16).padStart(8, '0');
}
const dentro = (p: [number, number], pol?: Polygon) => !!pol && geo.booleanPointInPolygon(geo.point(p), { type: 'Feature', properties: {}, geometry: pol });
const dist2 = (a: [number, number], b: [number, number]) => { const k = Math.cos((a[1] * Math.PI) / 180); const dx = (a[0] - b[0]) * k, dy = a[1] - b[1]; return dx * dx + dy * dy; };
const M_POR_GRADO = 111320;
const pl = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios);

/** Base legal de toda respuesta fundada (texto leído en Ley Chile vía Croma, 2026-12-06; versión 2025-07-11). */
export const ART34: Cita = { norma: 'Ley 21.455 (Ley Marco de Cambio Climático)', articulo: '34', url: 'https://www.bcn.cl/leychile/navegar?idNorma=1177286', version_consultada: '2026-12-06 (Ley Chile vía Croma; versión 2025-07-11)' };

// ─────────────────────────────────────────────── 1. pesos automáticos
export interface Lambdas { mayores60: number; menores5: number; discapacidad: number }
export const LAMBDA_DEF: Lambdas = { mayores60: 1.5, menores5: 1.5, discapacidad: 1.5 };
export interface PesoManzana { id: string; cut: string; pob: number; frac: Partial<Record<keyof Lambdas, number>>; factor: number; ancla: [number, number] }
export interface PesosComunidad {
  lambda: Lambdas; manzanas: PesoManzana[];
  /** w_r = peatones_r × factor(manzana más cercana) (§8.6). */
  por_receptor: Record<string, number>;
  leyenda: string; avisos: string[];
}
/** Pesos prioritarios del corte (§7.1, §8.6): factor = 1 + Σ_v (λ_v − 1)·frac_v(manzana). Solo con datos del Censo (conf A). */
export function pesosAutomaticos(corte: Pick<CorteListo, 'objetos' | 'receptores'>, lambda: Lambdas = LAMBDA_DEF): PesosComunidad {
  const avisos: string[] = [];
  const num = (o: Objeto, k: string) => { const a = o.attrs[k]; return a && a.v != null && a.conf !== 'S' ? Number(a.v) : null; };
  const mzs: PesoManzana[] = corte.objetos.filter((o) => o.tipo === 'manzana').map((o) => {
    const pob = num(o, 'n_per') ?? 0;
    const frac: PesoManzana['frac'] = {};
    const f60 = num(o, 'n_60'), fdis = num(o, 'n_discapacidad'), f5 = num(o, 'n_0a4') ?? num(o, 'n_menores5');
    if (pob > 0 && f60 != null) frac.mayores60 = f60 / pob;
    if (pob > 0 && fdis != null) frac.discapacidad = fdis / pob;
    if (pob > 0 && f5 != null) frac.menores5 = f5 / pob;
    const factor = 1 + (Object.keys(frac) as (keyof Lambdas)[]).reduce((s, v) => s + (lambda[v] - 1) * (frac[v] ?? 0), 0);
    return { id: o.id, cut: String(o.cut), pob, frac, factor, ancla: o.ancla };
  });
  if (!mzs.some((m) => m.frac.menores5 != null)) avisos.push('Menores de 5 años: la capa de manzanas del corte no trae ese conteo (verificar que la descarga Censo 2024 por manzana lo incluya sin supresión). El peso usa 60+ y discapacidad.');
  avisos.push('Denuncias de ruido SMA por comuna: no descargadas; la urgencia del indicador de ruido queda sin ponderar (verificar).');
  const por: Record<string, number> = {};
  for (const r of corte.receptores) {
    if (r.tipo !== 'vereda' || !r.pos) continue;
    let best: PesoManzana | null = null, bd = Infinity;
    for (const m of mzs) { const d = dist2(r.pos, m.ancla); if (d < bd) { bd = d; best = m; } }
    por[r.id] = Number(r.peso.v ?? 1) * (best?.factor ?? 1);
  }
  const L = lambda.mayores60;
  return { lambda, manzanas: mzs, por_receptor: por, leyenda: `cada persona mayor de 60 cuenta ${String(L).replace('.', ',')} veces; cada persona con discapacidad, ${String(lambda.discapacidad).replace('.', ',')}`, avisos };
}

// ─────────────────────────────────────────────── 2. decisiones formales (R18)
export type TipoDecision = 'plebiscito_vinculante' | 'contrato_barrio_qmb' | 'presupuesto_participativo' | 'acuerdo_concejo';
export const TIPOS_DECISION: Record<TipoDecision, string> = {
  plebiscito_vinculante: 'Plebiscito comunal vinculante', contrato_barrio_qmb: 'Contrato de barrio (Quiero Mi Barrio, MINVU)',
  presupuesto_participativo: 'Presupuesto participativo adjudicado', acuerdo_concejo: 'Acuerdo de concejo municipal',
};
export interface DecisionFormal {
  id: string; tipo: TipoDecision; efecto: 'vetar' | 'fijar';
  /** Dónde rige: objetos explícitos y/o un polígono (se decide por el ancla del objeto). */
  objetos?: string[]; poligono?: Polygon;
  /** Medidas afectadas; vacío = todas (solo para vetar). */
  medidas?: MedidaId[];
  url: string; fecha: string; descripcion?: string;
  hash: string;
}
/** Registra una decisión formal validándola. Fijar exige objetos y medida explícitos (no se fija "todo lo de un polígono"). */
export function registrarDecision(d: Omit<DecisionFormal, 'id' | 'hash'>): DecisionFormal {
  if (!(d.tipo in TIPOS_DECISION)) throw new Error(`tipo de decisión no admitido: ${d.tipo} (solo ${Object.keys(TIPOS_DECISION).join(', ')})`);
  if (!/^https?:\/\//.test(d.url ?? '')) throw new Error('una decisión formal exige la URL del documento que la respalda');
  if (!/^\d{4}-\d{2}-\d{2}/.test(d.fecha ?? '')) throw new Error('fecha en formato AAAA-MM-DD');
  if (!d.objetos?.length && !d.poligono) throw new Error('indica los objetos o el polígono donde rige');
  if (d.efecto === 'fijar' && (!d.objetos?.length || !d.medidas?.length)) throw new Error('fijar exige objetos y medidas explícitos');
  const hash = hashInsumo(d);
  return { ...d, id: `dec:${hash}`, hash };
}
/** Decisiones que alcanzan a (candidato, objeto). La usa reglas.ts (R18). */
export function decisionesSobre(_c: Candidato, o: Objeto, ds: DecisionFormal[], medidas: MedidaId[]): DecisionFormal[] {
  return ds.filter((d) => (d.objetos?.includes(o.id) || dentro(o.ancla, d.poligono))
    && (!d.medidas?.length || d.medidas.some((m) => medidas.includes(m))));
}

// ─────────────────────────────────────────────── 3. observaciones vecinales
export type TipoObs = 'pide' | 'opone' | 'problema';
export interface Clasificacion {
  tipo: TipoObs; medida?: MedidaId; indicador?: Indicador;
  propuesta_por: 'texto' | 'llm' | 'humano';
  /** Sin confirmación humana no hay respuesta (§7.2). */
  confirmada_por?: string;
}
export interface Observacion {
  id: string; texto: string; fecha: string; autor?: string;
  objeto_id?: string; poligono?: Polygon; medida?: MedidaId;
  clasificacion?: Clasificacion; hash: string;
}
export function registrarObservacion(o: Omit<Observacion, 'id' | 'hash'>): Observacion {
  if (!o.texto?.trim()) throw new Error('la observación no tiene texto');
  const hash = hashInsumo({ texto: o.texto, fecha: o.fecha, objeto_id: o.objeto_id, poligono: o.poligono, medida: o.medida });
  return { ...o, autor: o.autor || 'anónimo', id: `obs:${hash}`, hash };
}
const PALABRAS: [RegExp, MedidaId][] = [[/árbol|arbol|arboriz/i, 'arbol_vereda'], [/toldo|sombra|sombrea/i, 'toldo'], [/solar|fotovolt|panel/i, 'fv'],
  [/techo fr[ií]o|pintar.*techo|albedo/i, 'techo_frio'], [/zona 30|velocidad|calmad/i, 'zona30'], [/asfalto|pavimento silencioso/i, 'asfalto_silencioso'],
  [/luminaria|luz|alumbrado|led/i, 'led_calido_fco'], [/cable/i, 'retiro_cables_desuso'], [/estacionamiento|plaza|parking/i, 'parking_a_plaza']];
const INDICADOR_DE: [RegExp, Indicador][] = [[/ruido|bulla/i, 'ruido_n'], [/calor|sombra|sol/i, 'sombra'], [/luz|oscur|alumbrado/i, 'luz_fhs'], [/verde|plaza|parque/i, 'area_verde'], [/cable/i, 'cable']];
/** Propuesta de clasificación por palabras (sin modelo, sin números). Un LLM puede reemplazarla; un humano siempre confirma. */
export function sugerirClasificacion(texto: string): Clasificacion {
  const t = texto.toLowerCase();
  const medida = PALABRAS.find(([re]) => re.test(t))?.[1];
  const indicador = INDICADOR_DE.find(([re]) => re.test(t))?.[1];
  const tipo: TipoObs = /\bno\b.*(quit|saqu|elimin|pong|instal|cambi)|en contra|opon/.test(t) ? 'opone' : /hay mucho|demasiad|problema|molest|no se puede/.test(t) ? 'problema' : 'pide';
  return { tipo, medida, indicador, propuesta_por: 'texto' };
}
export function confirmar(o: Observacion, por: string, c: Partial<Clasificacion> = {}): Observacion {
  const base = o.clasificacion ?? sugerirClasificacion(o.texto);
  return { ...o, clasificacion: { ...base, ...c, propuesta_por: c.tipo || c.medida ? 'humano' : base.propuesta_por, confirmada_por: por } };
}
/** Peso de una observación = población de la manzana donde cae (no la cantidad de mensajes). Nunca veta. */
export function pesoObservacion(o: Observacion, corte: Pick<CorteListo, 'objetos'>): { pob: number; manzana: string | null } {
  const p = lugarDe(o, corte.objetos); if (!p) return { pob: 0, manzana: null };
  const mzs = corte.objetos.filter((x) => x.tipo === 'manzana');
  const m = mzs.find((x) => x.geom.type === 'Polygon' && dentro(p, x.geom as Polygon)) ?? mzs.sort((a, b) => dist2(p, a.ancla) - dist2(p, b.ancla))[0];
  return { pob: Number(m?.attrs.n_per?.v ?? 0), manzana: m?.id ?? null };
}
function lugarDe(o: Observacion, objs: Objeto[]): [number, number] | null {
  if (o.objeto_id) { const x = objs.find((y) => y.id === o.objeto_id); if (x) return x.ancla; }
  if (o.poligono) { const c = geo.centroid({ type: 'Feature', properties: {}, geometry: o.poligono }).geometry.coordinates; return [c[0], c[1]]; }
  return null;
}

// ─────────────────────────────────────────────── respuesta fundada
export type OrigenNumero = 'solver' | 'matriz' | 'regla' | 'plan' | 'linea_base' | 'catalogo';
export interface Numero { clave: string; valor: number; unidad: string; que: string; origen: OrigenNumero; ref: string }
export type Capa = 'viabilidad_legal' | 'pertinencia_tecnica' | 'oportunidad' | 'diagnostico' | 'acogida' | 'considerada';
export interface RespuestaFundada {
  obs_id: string; plan_id: string;
  estado: 'acogida' | 'no_acogida' | 'considerada' | 'diagnostico' | 'pendiente';
  capa: Capa | null;
  /** Plantilla SIN dígitos: los números solo entran por {clave} desde `numeros`. */
  plantilla: string; texto: string;
  numeros: Numero[]; citas: Cita[]; acciones: string[]; candidatos: string[];
  /** Reglas que fundan una no acogida legal (id y nombre, de reglas.json). */
  reglas_citadas: string[];
  peso_pob: number; base_legal: Cita;
}
export interface Contrafactual {
  /** Δ respecto del plan elegido al forzar (incluir) o respetar (excluir) candidatos. Lo calcula el solver (milp.ts, P1). */
  delta_adapt: number; delta_mitig: number; delta_costo_mclp: number; run_id: string;
}
export interface FuentesRespuesta {
  plan: Plan; candidatos: Candidato[]; veredictos: Veredicto[]; objetos: Objeto[]; normativa: Normativa;
  matriz?: MatrizImpacto;
  /** Receptores del corte (CorteListo.receptores): permiten ubicar la línea base por posición. */
  receptores?: Receptor[];
  /** Re-resolución con candidatos forzados o excluidos (§8.7). Sin ella, la capa "oportunidad" queda pendiente. */
  contrafactual?: (f: { incluir?: string[]; excluir?: string[] }) => Promise<Contrafactual | null>;
  /** Radio en metros para buscar objetos y receptores alrededor de un objeto puntual (S). */
  radio_m?: number;
  /** Fracción del efecto medio por acción del plan bajo la cual la medida es "poco pertinente" (S). */
  umbral_pertinencia?: number;
}

export const fmtNumero = (n: number) => (Math.abs(n) >= 100 ? Math.round(n).toLocaleString('es-CL') : (Math.round(n * 100) / 100).toLocaleString('es-CL'));
function rellenar(pl: string, ns: Numero[]): string {
  return pl.replace(/\{(\w+)\}/g, (_, k) => { const n = ns.find((x) => x.clave === k); if (!n) throw new Error(`número {${k}} sin origen`); return `${fmtNumero(n.valor)} ${n.unidad}`.trim(); });
}
/** Efecto físico de un candidato según la matriz: sombra = pares (receptor, paso) que cubre (grupos comprimidos de P2 si vienen,
 *  si no la cobertura cruda); resto = suma del valor central. null si la matriz no menciona al candidato (no se responde con un 0 falso). */
function efectoMatriz(m: MatrizImpacto | undefined, cand: string, ind: Indicador): number | null {
  if (!m) return null;
  if (ind === 'sombra') {
    if (m.grupos?.length) { const gs = m.grupos.filter((g) => g.cands.some((c) => c === cand || c.startsWith(`${cand}@`))); return gs.length ? gs.reduce((s, g) => s + (g.n_pares ?? 1), 0) : null; }
    const cs = m.cobertura.filter((c) => !c.base_cubierto && c.cands.includes(cand)); return cs.length ? cs.length : null;
  }
  const es = m.efecto.filter((e) => e.candidato_id === cand && e.indicador === ind); return es.length ? es.reduce((s, e) => s + e.valor.c, 0) : null;
}
const INDICADOR_MEDIDA: Partial<Record<MedidaId, Indicador>> = { arbol_vereda: 'sombra', arbol_porte_bajo: 'sombra', toldo: 'sombra', fv: 'energia', techo_frio: 'sombra',
  zona30: 'ruido_n', asfalto_silencioso: 'ruido_n', led_calido_fco: 'luz_fhs', retiro_cables_desuso: 'cable', parking_a_plaza: 'area_verde' };
const UNIDAD: Partial<Record<Indicador, string>> = { sombra: 'pasos·receptor sombreados', energia: 'kWh/año', ruido_d: 'dB', ruido_n: 'dB', luz_fhs: '% FHS', area_verde: 'm²', cable: 'm', co2_no_elec: 'tCO₂e/año' };

/** Responde una observación con datos del motor (§7.2). Nunca inventa números: sin contrafactual, la capa "oportunidad" queda pendiente. */
export async function responder(o: Observacion, F: FuentesRespuesta): Promise<RespuestaFundada> {
  const peso = pesoObservacion(o, { objetos: F.objetos }).pob;
  const base = { obs_id: o.id, plan_id: F.plan.plan_id, numeros: [] as Numero[], citas: [ART34], acciones: [] as string[], candidatos: [] as string[], reglas_citadas: [] as string[], peso_pob: peso, base_legal: ART34 };
  const fin = (r: Omit<RespuestaFundada, 'texto' | keyof typeof base> & Partial<typeof base>): RespuestaFundada => {
    const out = { ...base, ...r } as RespuestaFundada;
    if (/\d/.test(out.plantilla)) throw new Error('la plantilla de la respuesta no puede traer dígitos: los números solo salen de `numeros`');
    out.texto = rellenar(out.plantilla.replace('{acciones}', out.acciones.length ? out.acciones.join(', ') : '—').replace('{reglas}', out.reglas_citadas.join('; ') || '—'), out.numeros);
    return out;
  };
  const cl = o.clasificacion;
  if (!cl?.confirmada_por) return fin({ estado: 'pendiente', capa: null, plantilla: 'Clasificación pendiente de confirmación humana: la tubería no responde sobre una clasificación propuesta por texto o por un modelo.' });
  const medida = cl.medida ?? o.medida;
  // objetos del lugar
  const p = lugarDe(o, F.objetos); const R = F.radio_m ?? 60;
  const enLugar = (x: Objeto) => x.id === o.objeto_id || (o.poligono ? dentro(x.ancla, o.poligono) : p ? Math.sqrt(dist2(x.ancla, p)) * M_POR_GRADO <= R : false);
  const objs = new Set(F.objetos.filter(enLugar).map((x) => x.id));
  const cands = F.candidatos.filter((c) => objs.has(c.objeto_id) && (!medida || c.opcion_id.split('+').includes(medida)));
  const ver = new Map(F.veredictos.map((v) => [v.candidato_id, v]));
  const accionesDe = (ids: Set<string>) => F.plan.acciones.filter((a) => ids.has(a.candidato_id));
  const idsCands = new Set(cands.map((c) => c.id));
  base.candidatos = [...idsCands];

  if (cl.tipo === 'pide') {
    const acc = accionesDe(idsCands);
    if (acc.length) {
      const ind = (medida && INDICADOR_MEDIDA[medida]) || 'sombra';
      const ef = acc.reduce((s, a) => s + (a.efectos_estimados[ind]?.c ?? 0), 0);
      const capex = acc.reduce((s, a) => s + a.costo.capex.c, 0) / 1e6;
      return fin({ estado: 'acogida', capa: 'acogida', acciones: acc.map((a) => a.accion_id),
        numeros: [{ clave: 'n', valor: acc.length, unidad: pl(acc.length, 'acción', 'acciones'), que: 'acciones del plan que cumplen lo pedido', origen: 'plan', ref: F.plan.plan_id },
          { clave: 'ef', valor: ef, unidad: UNIDAD[ind] ?? '', que: `efecto estimado (${ind})`, origen: 'plan', ref: F.plan.plan_id },
          { clave: 'capex', valor: capex, unidad: 'millones de CLP', que: 'inversión de esas acciones', origen: 'plan', ref: F.plan.plan_id }],
        plantilla: 'Acogida: el plan ya incluye {n} en ese lugar ({acciones}), con un efecto estimado de {ef} y una inversión de {capex}.' });
    }
    if (!cands.length) return fin({ estado: 'no_acogida', capa: 'pertinencia_tecnica',
      plantilla: 'No acogida por pertinencia técnica: en ese lugar no hay un objeto del catastro donde la medida pedida se pueda aplicar (sitio de vereda, techo, tramo, luminaria o estacionamiento). Si existe, hay que agregarlo al catastro para evaluarlo.' });
    const vs = cands.map((c) => ver.get(c.id));
    if (vs.every((v) => v?.estado === 'excluida')) {
      const fallas = vs.flatMap((v) => v!.reglas.filter((r) => r.resultado === 'falla'));
      const ids = [...new Set(fallas.map((f) => f.regla_id))];
      const citas = ids.map((id) => fallas.find((f) => f.regla_id === id)!.cita);
      return fin({ estado: 'no_acogida', capa: 'viabilidad_legal', citas: [ART34, ...citas],
        numeros: [{ clave: 'n', valor: cands.length, unidad: pl(cands.length, 'opción evaluada', 'opciones evaluadas'), que: 'candidatos de esa medida en ese lugar', origen: 'regla', ref: F.normativa.version }],
        reglas_citadas: ids.map((id) => `${id} ${F.normativa.reglas.reglas.find((r) => r.id === id)?.nombre ?? ''}`.trim()),
        plantilla: 'No acogida por viabilidad legal: quedan excluidas ({n}) por {reglas} (artículos en las citas).' });
    }
    const vivos = cands.filter((c) => ver.get(c.id)?.estado !== 'excluida');
    const ind = (medida && INDICADOR_MEDIDA[medida]) || 'sombra';
    const efs = vivos.map((c) => efectoMatriz(F.matriz, c.id, ind)).filter((x): x is number => x != null);
    const efCand = efs.length ? Math.max(...efs) : null;
    // misma unidad a ambos lados: el efecto en la matriz del candidato pedido frente al de las acciones elegidas por el plan
    const delPlan = F.plan.acciones.map((a) => efectoMatriz(F.matriz, a.candidato_id, ind)).filter((x): x is number => x != null);
    const medio = delPlan.length ? delPlan.reduce((s, x) => s + x, 0) / delPlan.length : null;
    if (F.matriz && medio && efCand != null && efCand < (F.umbral_pertinencia ?? 0.25) * medio)
      return fin({ estado: 'no_acogida', capa: 'pertinencia_tecnica',
        numeros: [{ clave: 'ef', valor: efCand, unidad: UNIDAD[ind] ?? '', que: 'mejor efecto físico posible en ese lugar', origen: 'matriz', ref: F.matriz.metodo_version },
          { clave: 'medio', valor: medio, unidad: UNIDAD[ind] ?? '', que: 'efecto medio (en la matriz) de las acciones elegidas por el plan', origen: 'matriz', ref: F.matriz.metodo_version }],
        plantilla: 'No acogida por pertinencia técnica: el mejor efecto posible en ese lugar es {ef}, frente a {medio} por acción en el plan.' });
    const cf = F.contrafactual ? await F.contrafactual({ incluir: [vivos[0].id] }) : null;
    if (!cf) return fin({ estado: 'pendiente', capa: 'oportunidad',
      plantilla: 'Viable y pertinente, pero no quedó en el plan; falta correr el contrafactual (forzarla y re-optimizar) para decir cuánto costaría. No se responde con un número que el solver no calculó.' });
    return fin({ estado: 'no_acogida', capa: 'oportunidad', candidatos: [vivos[0].id],
      numeros: [{ clave: 'costo', valor: cf.delta_costo_mclp, unidad: 'millones de CLP', que: 'costo adicional de forzarla', origen: 'solver', ref: cf.run_id },
        { clave: 'adapt', valor: -cf.delta_adapt, unidad: 'horas·m de sombra al año', que: 'sombra que se pierde en otra parte', origen: 'solver', ref: cf.run_id }],
      plantilla: 'No acogida por oportunidad: es viable, pero forzarla costaría {costo} adicionales o restaría {adapt} en otra parte del corte, con el mismo presupuesto.' });
  }

  if (cl.tipo === 'opone') {
    const acc = accionesDe(idsCands);
    if (!acc.length) return fin({ estado: 'considerada', capa: 'considerada',
      plantilla: 'Considerada: el plan no tiene acciones con esa medida en ese lugar, así que respetarla no cambia el plan.' });
    const cf = F.contrafactual ? await F.contrafactual({ excluir: acc.map((a) => a.candidato_id) }) : null;
    const nums: Numero[] = [{ clave: 'n', valor: acc.length, unidad: pl(acc.length, 'acción objetada', 'acciones objetadas'), que: 'acciones del plan que la observación objeta', origen: 'plan', ref: F.plan.plan_id }];
    if (!cf) return fin({ estado: 'pendiente', capa: 'considerada', acciones: acc.map((a) => a.accion_id), numeros: nums,
      plantilla: 'Considerada: el plan incluye {n} ({acciones}); falta correr el contrafactual sin ellas para decir cuánto cuesta respetarla.' });
    nums.push({ clave: 'adapt', valor: -cf.delta_adapt, unidad: 'horas·m de sombra al año', que: 'sombra que se pierde al respetarla', origen: 'solver', ref: cf.run_id },
      { clave: 'mitig', valor: -cf.delta_mitig, unidad: 'millones de CLP al año', que: 'beneficio de mitigación que se pierde', origen: 'solver', ref: cf.run_id });
    return fin({ estado: 'considerada', capa: 'considerada', acciones: acc.map((a) => a.accion_id), numeros: nums,
      plantilla: 'Considerada: el plan incluye {n} ({acciones}). Respetarla y re-optimizar resta {adapt} y {mitig}. La decisión la toma la autoridad; una observación no veta.' });
  }

  // problema → diagnóstico con la línea base de la matriz y las acciones del plan que lo atacan
  const ind = cl.indicador ?? (medida && INDICADOR_MEDIDA[medida]) ?? 'sombra';
  // receptores del lugar: por posición (si vienen del corte), el objeto mismo, o fachadas y puntos de vereda de un tramo (por su id)
  const recs = new Set<string>(objs);
  for (const r of F.receptores ?? []) if (r.pos && (o.poligono ? dentro(r.pos, o.poligono) : p ? Math.sqrt(dist2(r.pos, p)) * M_POR_GRADO <= R : false)) recs.add(r.id);
  const segs = [...objs].filter((id) => id.startsWith('seg:')).map((id) => id.slice(4));
  const bases = (F.matriz?.base ?? []).filter((b) => b.indicador === ind && (recs.has(b.receptor_id) || segs.some((s) => b.receptor_id.endsWith(`:${s}`) || b.receptor_id.includes(`:${s}:`))));
  const acc = F.plan.acciones.filter((a) => objs.has(a.target_id.replace(/^(tree|shade|plaza|pv):new:/, '')) || objs.has(F.candidatos.find((c) => c.id === a.candidato_id)?.objeto_id ?? '')).filter((a) => a.efectos_estimados[ind]);
  const nums: Numero[] = [{ clave: 'nacc', valor: acc.length, unidad: pl(acc.length, 'acción', 'acciones'), que: `acciones del plan que actúan sobre ${ind} en ese lugar`, origen: 'plan', ref: F.plan.plan_id }];
  if (!bases.length) return fin({ estado: 'diagnostico', capa: 'diagnostico', acciones: acc.map((a) => a.accion_id), numeros: nums,
    plantilla: 'Diagnóstico: no hay línea base medida ni proxy para ese indicador en ese lugar dentro del corte; el plan tiene {nacc} que actúan sobre él ({acciones}).' });
  const media = bases.reduce((s, b) => s + b.valor, 0) / bases.length;
  nums.push({ clave: 'base', valor: media, unidad: UNIDAD[ind] ?? '', que: `línea base media de ${ind} (${bases.length} receptores)`, origen: 'linea_base', ref: F.matriz!.metodo_version });
  return fin({ estado: 'diagnostico', capa: 'diagnostico', acciones: acc.map((a) => a.accion_id), numeros: nums,
    plantilla: 'Diagnóstico: la línea base en ese lugar es {base}; el plan tiene {nacc} que actúan sobre ese indicador ({acciones}).' });
}

// ─────────────────────────────────────────────── What If grabado (§7.3)
export interface WhatIf extends ResultadoAsamblea { rol: string; en_lazo_de_optimizacion: false; grabacion: string }
/** Reproduce la corrida grabada de asamblea con la API de ../neteo/asamblea.ts, sin editarla. Sirve para anticipar la reacción,
 *  no para decidir: no entra al MILP (80-110 s por corrida en vivo). */
export async function whatIfGrabado(data: (ruta: string) => string = (r) => `/data/${r}`, ruta = GRABACION): Promise<WhatIf> {
  const g = await cargarGrabacion(data, ruta);
  const r = resultadoDeGrabacion(g);
  return { ...r, advertencias: [...new Set([...r.advertencias, ...ADVERTENCIAS])], rol: 'Anticipar la reacción con personas sintéticas (What If Chile); no decide ni entra al optimizador.', en_lazo_de_optimizacion: false, grabacion: ruta };
}

/** Registro de insumos comunitarios para el manifiesto (§12.1). */
export function insumosParaManifiesto(ds: DecisionFormal[], os: Observacion[]): { decisiones: string[]; observaciones: string[] } {
  return { decisiones: ds.map((d) => `${d.id} ${d.url} ${d.hash}`), observaciones: os.map((o) => `${o.id} ${o.hash}`) };
}
