// NETEO · ficha "manzana neta" (estado Detalle) y piezas compartidas del panel: tabla de métricas, formato a 2 cifras
// significativas, adaptador de resultados precalculados y "quién paga / quién aprueba". Dueño: agente C · visor.
import type { Confianza, Dist, EscenaNeteo, Finalista, Metrica, ResultadoEvaluacion, IdObjetivo, ResultadoNorma, SemaforoViabilidad } from './motor/tipos';
import { esc } from '../../datalayers';
import { sinJerga, fuenteHumana } from '../../fuentes';

// ---------------------------------------------------------------- métricas que sabe mostrar el panel
export interface DefMetrica { n: string; u: string; mejor: 'mayor' | 'menor'; estrato: 'ciudad' | 'aire' | 'agua' | 'suelo' | 'gente'; signo?: boolean }
export const METR: Record<string, DefMetrica> = {
  'costo.capex_uf': { n: 'Inversión', u: 'UF', mejor: 'menor', estrato: 'ciudad' },
  'costo.mantencion_uf_anio': { n: 'Mantención', u: 'UF/año', mejor: 'menor', estrato: 'ciudad' },
  'carbono.neto_30a_t': { n: 'Carbono 30 años', u: 'tCO₂e', mejor: 'menor', estrato: 'ciudad', signo: true },
  'carbono.incorporado_t': { n: 'Carbono de la obra', u: 'tCO₂e', mejor: 'menor', estrato: 'ciudad' },
  'carbono.evitado_30a_t': { n: 'Evitado (cemento y energía)', u: 'tCO₂e', mejor: 'mayor', estrato: 'ciudad' },
  'carbono.captura_t_anio': { n: 'Captura de CO₂', u: 't/año', mejor: 'mayor', estrato: 'suelo' },
  'carbono.o2_t_anio': { n: 'Oxígeno producido', u: 't/año', mejor: 'mayor', estrato: 'aire' },
  'calor.utci_vereda_c': { n: 'Calor en vereda (UTCI)', u: '°C', mejor: 'menor', estrato: 'aire', signo: true },
  'calor.sombra_vereda_frac': { n: 'Sombra en vereda', u: '%', mejor: 'mayor', estrato: 'aire' },
  'calor.dlst_c': { n: 'Temperatura de superficie', u: '°C', mejor: 'menor', estrato: 'aire', signo: true },
  'calor.dt_c': { n: 'Temperatura de superficie', u: '°C', mejor: 'menor', estrato: 'aire', signo: true },
  'calor.fresca_frac': { n: 'Superficie fresca', u: '%', mejor: 'mayor', estrato: 'aire' },
  'biodiversidad.n_especies': { n: 'Especies nativas', u: '', mejor: 'mayor', estrato: 'suelo' },
  'aire.copa_m2': { n: 'Copa de árboles', u: 'm²', mejor: 'mayor', estrato: 'aire' },
  'programa.parque_m2': { n: 'Parque', u: 'm²', mejor: 'mayor', estrato: 'suelo' },
  'agua.escorrentia_invierno_m3': { n: 'Lluvia retenida', u: 'm³/año', mejor: 'mayor', estrato: 'agua' },
  'agua.riego_verano_m3': { n: 'Riego de verano', u: 'm³/año', mejor: 'menor', estrato: 'agua' },
  'agua.neta_m3': { n: 'Agua neta', u: 'm³/año', mejor: 'mayor', estrato: 'agua', signo: true },
  'biodiversidad.baf': { n: 'Factor de biotopo', u: '', mejor: 'mayor', estrato: 'suelo' },
  'biodiversidad.shannon': { n: 'Diversidad de hábitats', u: 'H′', mejor: 'mayor', estrato: 'suelo' },
  'biodiversidad.nativas_frac': { n: 'Plantas nativas', u: '%', mejor: 'mayor', estrato: 'suelo' },
  'aire.mp25_kg_anio': { n: 'MP2,5 removido', u: 'kg/año', mejor: 'mayor', estrato: 'aire' },
  'acceso.personas': { n: 'Personas con ruta accesible y con sombra', u: 'pers.', mejor: 'mayor', estrato: 'gente' },
  'acceso.tramos_empeorados': { n: 'Tramos de vereda empeorados', u: '', mejor: 'menor', estrato: 'gente' },
  'acceso.demanda': { n: 'Viajes a pie con ruta', u: 'pers.-destino', mejor: 'mayor', estrato: 'gente' },
  'acceso.ruta_continua_m': { n: 'Ruta accesible continua', u: 'm', mejor: 'mayor', estrato: 'gente' },
  'acceso.cruces_accesibles_frac': { n: 'Cruces con rebaje accesible', u: '%', mejor: 'mayor', estrato: 'gente' },
  'acceso.ruta_sombra_frac': { n: 'Ruta accesible con sombra', u: '%', mejor: 'mayor', estrato: 'gente' },
  'acceso.vereda_mal_estado_2011': { n: 'Veredas malas sin reparar', u: 'tramos', mejor: 'menor', estrato: 'gente' },
  'belleza.indice': { n: 'Atractivo', u: '0–1', mejor: 'mayor', estrato: 'gente' },
  'superficie.util_m2': { n: 'Superficie útil', u: 'm²', mejor: 'mayor', estrato: 'ciudad' },
  'energia.pv_kwh_anio': { n: 'Energía solar', u: 'kWh/año', mejor: 'mayor', estrato: 'ciudad' },
  // resultados del prototipo (escena_resultado_*.json): se rotulan como tales
  'proto.co2_neto_t_anio': { n: 'CO₂ evitado neto', u: 't/año', mejor: 'mayor', estrato: 'ciudad' },
  'proto.agua_retenida_m3': { n: 'Lluvia retenida', u: 'm³/año', mejor: 'mayor', estrato: 'agua' },
  'proto.especies_nativas': { n: 'Especies nativas', u: '', mejor: 'mayor', estrato: 'suelo' },
  'proto.habitats': { n: 'Hábitats', u: '', mejor: 'mayor', estrato: 'suelo' },
};
const PROTO: Record<string, string> = {
  costo_uf: 'costo.capex_uf', co2_neto_t_anio: 'proto.co2_neto_t_anio', deltaT_c: 'calor.dlst_c', riego_m3: 'agua.riego_verano_m3',
  agua_retenida_m3: 'proto.agua_retenida_m3', especies_nativas: 'proto.especies_nativas', habitats: 'proto.habitats',
  kwh_pv_anio: 'energia.pv_kwh_anio', shannon: 'biodiversidad.shannon',
};
const PROTO_BASE: Record<string, string> = { costo_uf: 'costo_uf', co2_neto_t_anio: 'co2_neto_t_anio', deltaT_c: 'deltaT_c', riego_m3: 'riego_m3',
  agua_retenida_m3: 'agua_retenida_m3', especies_nativas: 'especies_nativas', habitats: 'habitats', kwh_pv_anio: 'kwh_pv_anio', shannon: 'shannon' };

/** Objetivo → métricas que lo representan (la primera presente gana). */
export const METRICA_DE: Record<IdObjetivo, string[]> = {
  carbono_neto_30a: ['carbono.neto_30a_t', 'proto.co2_neto_t_anio'], evitar_cemento: ['carbono.evitado_30a_t'],
  captura_co2: ['carbono.captura_t_anio'], produccion_o2: ['carbono.o2_t_anio'],
  calor: ['calor.utci_vereda_c', 'calor.dt_c', 'calor.dlst_c', 'calor.sombra_vereda_frac'], aire: ['aire.mp25_kg_anio'],
  agua: ['agua.escorrentia_invierno_m3', 'agua.neta_m3', 'proto.agua_retenida_m3'], agua_riego: ['agua.riego_verano_m3'],
  biodiversidad: ['biodiversidad.baf', 'biodiversidad.n_especies', 'biodiversidad.shannon', 'proto.especies_nativas'], acceso: ['acceso.personas'],
  belleza: ['belleza.indice'], costo: ['costo.capex_uf'], superficie: ['superficie.util_m2'], transformacion: [],
};

// ---------------------------------------------------------------- formato
/** 2 cifras significativas (regla M2), separador de miles chileno. */
export function fmt(x: number | null | undefined, signo = false): string {
  if (x == null || !Number.isFinite(x)) return '—';
  if (x === 0) return '0';
  const a = Math.abs(x);
  if (a < 0.01) return '≈ 0';   // bajo la resolución del modelo: "sin cambio apreciable" (QA6 B3)
  const d = Math.floor(Math.log10(a));
  const r = Number(a.toPrecision(2));
  const txt = r.toLocaleString('es-CL', { maximumFractionDigits: Math.max(0, 1 - d), minimumFractionDigits: 0 });
  return (x < 0 ? '−' : signo ? '+' : '') + txt;
}
/** Las fracciones 0–1 se muestran en % (y sus Δ en puntos porcentuales). */
export const esFrac = (id: string, unidad?: string) => id.endsWith('_frac') || unidad === 'fracción';
/** Inversión en UF: exacta, con separador de miles y redondeada hacia abajo (nunca parece pasarse del tope; V2 9b). */
export function fmtUFm(x: number | null | undefined, signo = false): string {
  if (x == null || !Number.isFinite(x)) return '—';
  const a = Math.floor(Math.abs(x) + 1e-9);
  if (a === 0) return '0';
  return (x < 0 ? '−' : signo ? '+' : '') + a.toLocaleString('es-CL');
}
export const fmtM = (id: string, x: number | null | undefined, signo = false) => {
  if (id === 'costo.capex_uf') return fmtUFm(x, signo);
  if (x != null && esFrac(id)) return fmt(x * 100, signo);
  return fmt(x, signo);
};

// ---------------------------------------------------------------- finalista para la vista (motor o precalculado)
export interface FinVista {
  nombre: string; etiqueta: string; celda: [number, number]; aptitud: number;
  sus: Record<string, number>;           // propuesta por id de métrica
  base: Record<string, number>;          // línea base por id (si se conoce)
  ev?: ResultadoEvaluacion;              // evaluador completo con p10–p90 (M2)
  cumple: boolean; avisos: string[];
  origen: 'motor' | 'precalculado';
  confianza: Confianza; fuente: string;  // fuente por defecto de las cifras sin Metrica
  genoma?: Record<string, Record<string, number>>;
  plan?: unknown;                        // MV: plan del edificio (estrategia, intervenciones con por qué e impacto)
  escena?: EscenaNeteo;                  // propuesta materializada (si viene con el resultado)
  viabilidad?: SemaforoViabilidad;       // ZEB-C: semáforo y trámite por tipo de intervención (motor M6)
  normas?: ResultadoNorma[];             // normas nuevas (térmica DS 15, humedales, lumínica, SEIA)
}

const ETIQ: Record<string, string> = { recomendada: 'Equilibrada', mas_vertical: 'Más vertical', mas_diversa: 'Más diversa', mas_carbono: 'Máximo carbono', mas_horizontal: 'Más a ras de suelo',
  pareto_calor: 'Máximo frescor', pareto_carbono_neto_30a: 'Máximo carbono', pareto_acceso: 'Máximo acceso', pareto_agua: 'Máxima agua', pareto_biodiversidad: 'Máxima biodiversidad' };
export const etiquetaDe = (n: string) => ETIQ[n] ?? n.replace(/^pareto_/, 'Pareto ').replace(/_/g, ' ');

export function deMotor(f: Finalista, refBase?: Record<string, number>, origen: 'motor' | 'precalculado' = 'motor'): FinVista {
  const base: Record<string, number> = { ...(refBase ?? {}) };
  const ev = f.metricas?.metricas ? f.metricas : undefined;
  for (const [id, m] of Object.entries(ev?.metricas ?? {})) base[id] = m.base.central;
  const sus = { ...f.sustituto }; delete sus.gasto_vertical;
  return {
    nombre: f.nombre, etiqueta: etiquetaDe(f.nombre) !== f.nombre ? etiquetaDe(f.nombre) : (f.etiqueta || f.nombre), celda: f.celda, aptitud: f.aptitud, sus,
    base, ev, cumple: f.cumple, avisos: f.avisos ?? [], origen, escena: (f as any).escena ?? undefined, viabilidad: f.viabilidad, normas: f.normas, plan: (f as any).plan,
    confianza: ev ? 'modelado' : 'estimado', fuente: ev ? 'motor NETEO · evaluador completo · data/neteo/coeficientes.json' : 'motor NETEO · sustituto rápido · data/neteo/coeficientes.json',
  };
}

/** Resultado del prototipo (escena_resultado_*.json, optimizacion.alternativas) → FinVista[]. */
export function dePrototipo(res: any): FinVista[] {
  const o = res?.optimizacion; if (!o?.alternativas) return [];
  const lb = o.linea_base ?? {};
  return o.alternativas.map((a: any) => {
    const sus: Record<string, number> = {}; const base: Record<string, number> = {};
    for (const [k, v] of Object.entries(a.metricas ?? {})) if (PROTO[k] && typeof v === 'number') { sus[PROTO[k]] = v; const b = lb[PROTO_BASE[k]] ?? lb[k.replace('_m3', '')] ?? (k === 'agua_retenida_m3' ? lb.agua_retenida_m3 : undefined); if (typeof b === 'number') base[PROTO[k]] = b; }
    return {
      nombre: a.nombre, etiqueta: etiquetaDe(a.nombre), celda: a.celda, aptitud: a.aptitud, sus, base, cumple: true, avisos: [],
      origen: 'precalculado' as const, confianza: 'estimado' as const, fuente: 'prototipo NETEO · coeficientes_prototipo.json', genoma: a.genoma_resumen,
    };
  });
}

// ---------------------------------------------------------------- quién paga, quién aprueba (DISENO §3 y §9.1)
type Pagador = 'se paga sola' | 'incentivo' | 'fondo público';
interface Partida { que: string; paga: Pagador; aprueba: string; fuente: string; viab?: string; nivel?: string; plazo?: string }
const REGLAS_PAGO: { re: RegExp; p: Omit<Partida, 'que'> }[] = [
  { re: /solar|pv|biosolar|parasol_fotovoltaico/, p: { paga: 'se paga sola', aprueba: 'Copropietarios (Ley 21.442) · distribuidora (conexión) · SEC (energización); la DOM solo archiva el expediente', fuente: 'DISENO §9.1: retorno de 6 a 10 años a precio de autoconsumo, a verificar' } },
  { re: /techo|cubierta/, p: { paga: 'incentivo', aprueba: 'Copropietarios (Ley 21.442) · revisar carga ≤ 133 kg/m² (sin refuerzo, NCh3171 + NCh1537)', fuente: 'DISENO §9.1: art. 184 LGUC, aportes Ley 20.958' } },
  { re: /fachada|brise|enredadera|jardinera|muro/, p: { paga: 'incentivo', aprueba: 'DOM · copropietarios', fuente: 'DISENO §9.1: art. 184 LGUC, aportes Ley 20.958' } },
  { re: /edificio|volumen|programa|casa|madera|hormigon/, p: { paga: 'incentivo', aprueba: 'DOM (permiso de edificación, PRC)', fuente: 'DISENO §3: la inmobiliaria paga; la DOM no exige más allá de la norma' } },
  { re: /calle|vereda|arbol|miyawaki|pavimento|jardin_lluvia|suelo|parque|pradera|rebaje|biozanja|plaza/, p: { paga: 'fondo público', aprueba: 'Municipio (bien nacional de uso público) · SERVIU si toca pavimento', fuente: 'DISENO §9.1: estándar MINVU de espacio público 4 a 5,5 UF/m²' } },
];
export function partidas(f: FinVista, escena?: EscenaNeteo | null): Partida[] {
  const tipos = new Set<string>();
  for (const grupo of Object.values(f.genoma ?? {})) for (const [k, v] of Object.entries(grupo)) if (v > 0) tipos.add(k);
  if (escena) {
    for (const e of escena.edificios ?? []) { if (e.techo?.tipo && e.techo.tipo !== 'plano') tipos.add(e.techo.tipo); for (const fa of e.fachadas ?? []) tipos.add(fa.tipo); if (e.nuevo) tipos.add('programa'); }
    for (const s of escena.superficies ?? []) tipos.add(s.tipo);
    if ((escena.vegetacion ?? []).some((v) => v.calle || v.ubicacion === 'vereda' || v.ubicacion === 'oreja' || v.ubicacion === 'bandejon')) tipos.add('arbol_calle');
  }
  // quién aprueba, la viabilidad y el plazo salen del motor (data/neteo/zeb, ZEB-C) cuando la finalista los trae; si no, de REGLAS_PAGO
  const zeb = new Map((f.viabilidad?.por_tipo ?? []).map((x) => [x.tipo, x]));
  for (const x of zeb.keys()) tipos.add(x);
  const out = new Map<string, Partida>();
  for (const t of tipos) {
    const r = REGLAS_PAGO.find((x) => x.re.test(t)); if (!r) continue;
    const z = zeb.get(t);
    const p: Omit<Partida, 'que'> = z?.tramitacion
      ? { ...r.p, aprueba: z.tramitacion.aprueba_ficha, viab: z.viabilidad.etiqueta, nivel: z.viabilidad.nivel, plazo: z.tramitacion.plazo, fuente: `${r.p.fuente} · ${z.tramitacion.fuente}` }
      : r.p;
    const k = p.paga + '|' + p.aprueba + '|' + (p.nivel ?? '');
    const prev = out.get(k);
    if (prev) prev.que += ', ' + t.replace(/_/g, ' '); else out.set(k, { que: t.replace(/_/g, ' '), ...p });
  }
  return [...out.values()];
}

// ---------------------------------------------------------------- captura / O₂ frente a evitar cemento (rótulo fijo)
export interface Coef { valor: number; rango?: [number, number]; fuente?: string; confianza?: string }
export type TablaCoef = Map<string, Coef>;
/** m²·año de copa que capturan lo mismo que 1 m² de edificio de hormigón evitado. Calculado desde coeficientes.json. */
export function equivalenciaCemento(c: TablaCoef | null) {
  const seq = c?.get('seq_copa_kgC_m2'), desc = c?.get('descuento_seq_santiago'), k = c?.get('c_a_co2'), ei = c?.get('ei_m2_hormigon_cl');
  if (!seq || !desc || !k || !ei) return null;
  const cap = seq.valor * desc.valor * k.valor;                                       // kgCO₂ por m² de copa al año
  const capLo = (seq.rango?.[0] ?? seq.valor) * (desc.rango?.[0] ?? desc.valor) * k.valor;
  const capHi = (seq.rango?.[1] ?? seq.valor) * (desc.rango?.[1] ?? desc.valor) * k.valor;
  const eiLo = ei.rango?.[0] ?? ei.valor, eiHi = ei.rango?.[1] ?? ei.valor;
  return { cap, ei: ei.valor, m2anio: ei.valor / cap, lo: eiLo / capHi, hi: eiHi / capLo, o2: cap * (32 / 12) / k.valor };
}
export function comparadorHTML(id: 'captura_co2' | 'produccion_o2', c: TablaCoef | null, f?: FinVista | null): string {
  const eq = equivalenciaCemento(c);
  const fuentes = 'seq_copa_kgC_m2 × descuento_seq_santiago × c_a_co2 frente a ei_m2_hormigon_cl (coeficientes.json)';
  let propio = '';
  const cap = f?.sus['carbono.captura_t_anio'], evi = f?.sus['carbono.evitado_30a_t'];
  if (f && cap != null && evi != null && evi > 0) {
    const pct = (cap * 30) / evi;
    propio = `<div class="ne-cmp-barras"><div><i style="width:${Math.min(100, pct * 100).toFixed(1)}%" class="cap"></i></div><div><i style="width:100%" class="evi"></i></div></div>
      <div class="ne-cmp-l">Captura en 30 años <b>${fmt(cap * 30)} t</b> · evitar cemento <b>${fmt(evi)} t</b></div>`;
  }
  const base = eq
    ? `1 m² de edificio de hormigón que no se construye evita <b>${fmt(eq.ei)} kgCO₂e</b>; capturar eso toma <b>${fmt(eq.m2anio)} m² de copa durante un año</b> <span class="ne-dim">(${fmt(eq.lo)}–${fmt(eq.hi)})</span>.`
    : 'Evitar cemento pesa más que plantar: 167 a 420 kgCO₂e por m² de hormigón nuevo frente a 10 a 30 kgCO₂ por árbol maduro al año (DISENO §2b).';
  const o2 = id === 'produccion_o2' ? `<div class="ne-cmp-fijo">El oxígeno del aire no escasea: es la captura de carbono en otra unidad (O₂ = C × 32/12, Nowak et al. 2007).</div>` : '';
  return `<div class="ne-cmp" title="${esc(fuentes)}"><span class="ne-cmp-t">frente a evitar cemento</span>${o2}<div>${base}</div>${propio}</div>`;
}

// ---------------------------------------------------------------- ficha "manzana neta"
const chip = (c: string) => `<span class="chip ${esc(c)}">${esc(c)}</span>`;
interface Fila { id: string; nombre: string; unidad: string; base?: number; prop: number; delta: Dist | null; conf: string; fuentes: string; mejorEs: 'mayor' | 'menor' }
function filas(f: FinVista): Fila[] {
  if (f.ev?.metricas && Object.keys(f.ev.metricas).length) {
    return Object.values(f.ev.metricas).map((m: Metrica) => ({
      id: m.id, nombre: METR[m.id]?.n ?? m.nombre, unidad: esFrac(m.id, m.unidad) ? '%' : m.unidad, base: m.base.central, prop: m.propuesta.central, delta: m.delta,
      conf: m.confianza, fuentes: m.fuentes.join(', '), mejorEs: m.mejorEs,
    }));
  }
  return Object.entries(f.sus).filter(([id]) => METR[id]).map(([id, v]) => {
    const b = f.base[id];
    return { id, nombre: METR[id].n, unidad: METR[id].u, base: b, prop: v, delta: b != null ? { central: v - b, p10: NaN, p90: NaN } : null,
      conf: f.confianza, fuentes: f.fuente, mejorEs: METR[id].mejor };
  });
}
const ORDEN = ['acceso.personas', 'calor.utci_vereda_c', 'calor.dt_c', 'calor.dlst_c', 'calor.fresca_frac', 'calor.sombra_vereda_frac', 'carbono.neto_30a_t', 'proto.co2_neto_t_anio',
  'agua.escorrentia_invierno_m3', 'proto.agua_retenida_m3', 'agua.riego_verano_m3', 'biodiversidad.baf', 'proto.especies_nativas', 'costo.capex_uf'];

const ACC4 = ['acceso.ruta_continua_m', 'acceso.cruces_accesibles_frac', 'acceso.ruta_sombra_frac', 'acceso.vereda_mal_estado_2011'];
const pct = (id: string, x: number | undefined) => (x == null ? '—' : esFrac(id) ? fmt(x * 100) + ' %' : fmtM(id, x));
function accesoHTML(fs: Fila[]): string {
  const xs = ACC4.map((id) => fs.find((x) => x.id === id)).filter(Boolean) as Fila[];
  if (!xs.length) return '';
  return `<div class="sec">Accesibilidad</div><div class="kpis ne-kpis">${xs.map((x) => `<div class="kpi ne-kpi ${x.delta && x.delta.central !== 0 ? ((x.delta.central > 0) === (x.mejorEs === 'mayor') ? 'mejor' : 'peor') : ''}">
    <div class="v">${pct(x.id, x.prop)}${x.unidad && x.unidad !== '%' ? `<small> ${esc(x.unidad)}</small>` : ''}</div>
    <div class="l">${esc(x.nombre)} <span class="chip ${esc(x.conf)}">${esc(x.conf)}</span></div><div class="ne-band">hoy ${pct(x.id, x.base)}</div></div>`).join('')}</div>`;
}
/** "NETEO ×N frente a la regla simple": el factor depende del presupuesto, por eso va con su curva. */
function reglaSimpleHTML(rs: any): string {
  if (!rs?.curva?.length) return '';
  const W = 300, H = 92, P = 22;
  const xs = rs.curva.map((c: any) => c.presupuesto_uf), ys = rs.curva.flatMap((c: any) => [c.neteo, c.regla_simple]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y1 = Math.max(...ys, 1);
  const X = (v: number) => P + ((v - x0) / (x1 - x0 || 1)) * (W - P - 8), Y = (v: number) => H - 14 - (v / y1) * (H - 22);
  const linea = (k: string) => rs.curva.map((c: any) => `${X(c.presupuesto_uf).toFixed(1)},${Y(c[k]).toFixed(1)}`).join(' ');
  const xm = X(rs.presupuesto_uf);
  const svg = `<svg viewBox="0 0 ${W} ${H}" class="chart"><line x1="${P}" y1="${H - 14}" x2="${W}" y2="${H - 14}" stroke="#333"/>
    <line x1="${xm}" y1="4" x2="${xm}" y2="${H - 14}" stroke="#8a869a" stroke-dasharray="2 3"/>
    <polyline points="${linea('regla_simple')}" fill="none" stroke="#9b98a8" stroke-width="1.4"/><polyline points="${linea('neteo')}" fill="none" stroke="#f472b6" stroke-width="1.8"/>
    ${rs.curva.map((c: any) => `<text x="${X(c.presupuesto_uf)}" y="${H - 3}" font-size="8" fill="#8a869a" text-anchor="middle" font-family="IBM Plex Mono">${fmt(c.presupuesto_uf)}</text>`).join('')}
    <text x="${P + 2}" y="10" font-size="8.5" fill="#f472b6" font-family="IBM Plex Mono">NETEO</text><text x="${P + 44}" y="10" font-size="8.5" fill="#9b98a8" font-family="IBM Plex Mono">regla simple</text></svg>`;
  return `<div class="ne-rs"><div class="ne-rs-h"><b>${rs.veces != null ? `×${fmt(rs.veces)}` : '—'}</b><span>${esc(rs.texto ?? '')}</span></div>${svg}
    <div class="ne-nota">Personas-destino con ruta completa según el presupuesto en calle (UF). El factor cambia con el presupuesto: no es una ventaja absoluta.
    Con ${fmt(rs.presupuesto_uf)} UF: ${fmt(rs.demanda_neteo)} frente a ${fmt(rs.demanda_regla_simple)} (${rs.paquetes_neteo} y ${rs.paquetes_regla_simple} rutas completas).</div></div>`;
}

// ---------------------------------------------------------------- viabilidad y normas (motor M6, ZEB-C y ZEB-B)
const COLOR_NIVEL: Record<string, string> = { automatico: '#4ade80', revision: '#4ade80', tramite: '#fbbf24', no_viable: '#f87171' };
const COLOR_SEM: Record<string, string> = { verde: '#4ade80', ambar: '#fbbf24', rojo: '#f87171' };
function semaforoHTML(f: FinVista): string {
  const v = f.viabilidad; if (!v) return '';
  return `<div class="ne-viab ${esc(v.color)}" title="${esc(v.un_ingreso ?? '')}"><span style="color:${COLOR_SEM[v.color]}">●</span> <b>Viabilidad: ${esc(v.color === 'verde' ? 'revisión' : v.color === 'ambar' ? 'trámite' : 'no viable')}</b> · ${esc(v.texto)} <span class="ne-dim">(${v.obra === 'nueva' ? 'obra nueva' : 'edificio existente'})</span></div>`;
}
function normasHTML(f: FinVista): string {
  const ns = (f.normas ?? []).filter((n) => n.aplica); if (!ns.length) return '';
  return `<details class="metodo"><summary>Normas chequeadas (${ns.filter((n) => n.cumple).length}/${ns.length} cumplen)</summary><ul class="lst">${ns.map((n) => `<li><span style="color:${n.cumple ? '#4ade80' : n.dura ? '#f87171' : '#fbbf24'}">${n.cumple ? '✓' : n.dura ? '✗' : '!'}</span> <b>${esc(n.nombre)}</b> — ${esc(n.cifra)}. ${esc(n.detalle)} <span class="ne-dim">${esc(n.fuente)}</span></li>`).join('')}</ul></details>`;
}

/** "1× la referencia · 1 veces lo que cuesta" → frase humana; singular y plural, sin estilo de alerta (QA6 B3). */
function frenteTexto(fr: { veces: number; capex_uf: number; referencia_uf: number; texto: string; referencia?: string }): string {
  const nombre = /lo que cuesta (.+?) \(/.exec(fr.texto)?.[1] ?? 'la referencia';
  const uf = (x: number) => Math.floor(x + 1e-9).toLocaleString('es-CL');
  if (Math.abs(fr.veces - 1) < 0.05) return `Mismo costo que ${esc(nombre)} (<b>${uf(fr.capex_uf)} UF</b>)`;
  const v = fr.veces.toLocaleString('es-CL', { maximumFractionDigits: 1 });
  return `Cuesta <b>${uf(fr.capex_uf)} UF</b>: ${v} ${fr.veces === 1 ? 'vez' : 'veces'} lo que cuesta ${esc(nombre)} (${uf(fr.referencia_uf)} UF)`;
}
/** Supuestos de la escena en vivo (escena_viva.ts → escena.avisos, "dato: detalle") en una frase sin rutas ni constantes.
 *  Devuelve null si el aviso no es un supuesto de datos (esos se muestran tal cual, porque cambian la decisión). */
export function supuestoHumano(a: string): string | null {
  const m = /^\s*(tamaño|normativa PRC|escena base sector 2050|edificios|calles|ancho de vereda|LST verano|NDVI|servicios cercanos|censo 2024 por manzana|alcance geográfico|árboles existentes|acceso \(paquetes de ruta\)|sitio del programa)\s*:\s*(.*)$/is.exec(a);
  if (!m) return /^sin data\/neteo\/coeficientes/.test(a) ? 'Se usan los coeficientes del prototipo (sin la tabla de coeficientes completa).' : null;
  const dato = m[1].toLowerCase(), d = m[2];
  const n = (re: RegExp) => re.exec(d)?.slice(1) ?? [];
  const miles = (x?: string) => (x ? Number(x).toLocaleString('es-CL') : '');
  switch (dato) {
    case 'tamaño': { const [a1, b1] = n(/tenía (\d+) manzanas; se usan las (\d+)/); return a1 ? `Se analizaron las ${b1} manzanas más cercanas al centro (la selección tiene ${miles(a1)}).` : null; }
    case 'normativa prc': {
      if (/ninguna manzana/.test(d)) return 'Normativa: ninguna manzana tiene zona del plan regulador en los datos abiertos.';
      const [z, t] = n(/zona en (\d+) de (\d+)/); return `Normativa: hay zona del plan regulador en ${z ?? '?'} de ${t ?? '?'} manzanas; la altura máxima no está publicada como dato abierto.`;
    }
    case 'escena base sector 2050': return 'Edificios tomados del mapa base: la escena precalculada de esta zona no está disponible.';
    case 'edificios': { const [e, h] = n(/(\d+) edificios.*?(\d+) con altura estimada/); return e ? `Edificios: ${miles(e)}; la altura de ${miles(h)} es estimada (imagen satelital o 6 m por defecto) y la aptitud de cada techo se estima por su área.` : 'Edificios: sin edificios en la selección.'; }
    case 'calles': return 'Calles: no se encontraron calles cercanas en el mapa base.';
    case 'ancho de vereda': { const [t, m2] = n(/(\d+) tramos, (\d+) m²/); return t && t !== '0' ? `Ancho de vereda estimado según el tipo de calle (no hay medición): ${miles(t)} tramos, ${miles(m2)} m² de vereda.` : 'Ancho de vereda: no hay tramos de vereda en la selección.'; }
    case 'lst verano': return 'Temperatura de la superficie: sin imagen Landsat para esta selección.';
    case 'ndvi': return 'Verdor (NDVI): sin imagen Sentinel-2 para esta selección.';
    case 'servicios cercanos': return `Servicios cercanos: ${d.replace(/\.$/, '')}.`;
    case 'censo 2024 por manzana': return 'Censo 2024: solo personas y viviendas por manzana (sin edades ni dificultad para moverse).';
    case 'alcance geográfico': return 'La escena en vivo solo se arma dentro de la Región Metropolitana.';
    case 'árboles existentes': { const [p] = n(/copa NDVI por manzana ([\d.,]+) %/); return `Árboles existentes: no hay un mapa de copas individuales para esta zona${p ? `; la copa cubre cerca del ${p.replace('.', ',')} % según imagen satelital` : ''}. La sombra de los árboles actuales no se cuenta.`; }
    case 'acceso (paquetes de ruta)': { const [k] = n(/^(\d+) paquetes/); return k ? `Acceso: ${k} rutas a servicios estimadas en línea recta (sin la red peatonal real).` : 'Acceso: no hay CESFAM a 1 km ni paraderos o plazas a 500 m; el objetivo de acceso queda sin rutas.'; }
    case 'sitio del programa': { const [l] = n(/(\d+) m² libres/); return `Sitio del programa: una sola manzana${l ? ` con ${miles(l)} m² libres` : ''}; en manzanas llenas el programa puede no caber.`; }
  }
  return null;
}
/** Violaciones del motor en palabras ("costo.capex_uf = 2301 fuera de [2305, 2400]" → "La inversión quedó en 2.301 UF…"). */
function humano(a: string): string {
  const lim = (x: string) => (x.trim() === '∞' ? Infinity : x.trim() === '-∞' ? -Infinity : Number(x));
  const N = (x: number) => Math.round(x).toLocaleString('es-CL');
  return a.replace(/([\w.]+) = (-?[\d.]+) fuera de \[([^,\]]+), ([^\]]+)\]/g, (_m, id: string, v: string, lo: string, hi: string) => {
    const d = METR[id]; const u = d?.u ? ' ' + d.u : ''; const L = lim(lo), H = lim(hi);
    const rango = L === -Infinity ? `como máximo ${N(H)}${u}` : H === Infinity ? `al menos ${N(L)}${u}` : `${N(L)}–${N(H)}${u}`;
    return `${d?.n ?? id} quedó en ${N(Number(v))}${u}, fuera del rango pedido (${rango})`;
  }).replace(/^./, (c) => c.toUpperCase());
}

export function fichaHTML(f: FinVista, opc: { escena?: EscenaNeteo | null; coef: TablaCoef | null; objetivos: IdObjetivo[]; titulo: string; asamblea?: string }): string {
  const fs = filas(f).sort((a, b) => (ORDEN.indexOf(a.id) + 1 || 99) - (ORDEN.indexOf(b.id) + 1 || 99));
  // FIN: con plan del edificio, solo cifras que cambian (una métrica de calle en 0 no aplica a un edificio)
  const conPlan = !!(f as any).plan?.items?.length;
  const hero = [...fs.filter((x) => x.delta && x.delta.central !== 0 && x.id !== 'costo.capex_uf'), ...(conPlan ? [] : fs.filter((x) => x.delta && x.delta.central === 0 && x.id !== 'costo.capex_uf'))].slice(0, 4);
  const sinBanda = fs.some((x) => x.delta && !Number.isFinite(x.delta.p10));
  const bueno = (x: Fila) => !x.delta || x.delta.central === 0 ? '' : (x.delta.central > 0) === (x.mejorEs === 'mayor') ? 'mejor' : 'peor';
  const heroH = hero.map((x) => `<div class="kpi ne-kpi ${bueno(x)}"><div class="v">${fmtM(x.id, x.delta!.central, true)}<small> ${esc(x.unidad === '%' ? 'pp' : x.unidad)}</small></div>
      <div class="l">${esc(x.nombre)} ${chip(x.conf)}</div>${x.unidad === '%' ? `<div class="ne-band">${pct(x.id, x.base)} → ${pct(x.id, x.prop)}</div>` : ''}${Number.isFinite(x.delta!.p10) ? `<div class="ne-band">p10–p90 ${fmtM(x.id, x.delta!.p10, true)} a ${fmtM(x.id, x.delta!.p90, true)}</div>` : ''}</div>`).join('');
  // F12 (V5 §4): sin filas en que hoy y la propuesta son 0
  const rows = fs.filter((x) => !(Number(x.base ?? 0) === 0 && Number(x.prop ?? 0) === 0)).map((x) => `<tr class="${bueno(x)}" title="${esc(x.fuentes)}"><td>${esc(x.nombre)}${x.unidad ? ` <span class="ne-dim">${esc(x.unidad)}</span>` : ''}</td>
      <td>${fmtM(x.id, x.base)}</td><td>${fmtM(x.id, x.prop)}</td><td class="d">${x.delta ? fmtM(x.id, x.delta.central, true) : '—'}${x.delta && Number.isFinite(x.delta.p10) ? `<small>${fmtM(x.id, x.delta.p10, true)}…${fmtM(x.id, x.delta.p90, true)}</small>` : ''}</td>
      <td>${chip(x.conf)}</td></tr>`).join('');
  const ps = partidas(f, opc.escena);
  const pagoH = ps.length ? ps.map((p) => `<li><span class="ne-paga ${p.paga.replace(/\s/g, '-').replace('ú', 'u')}">${esc(p.paga)}</span><b>${esc(p.que)}</b><span class="ne-aprueba">quién aprueba: ${esc(p.aprueba)}</span>${p.viab ? `<span class="ne-viab-i ${esc(p.nivel ?? '')}" style="color:${COLOR_NIVEL[p.nivel ?? ''] ?? 'inherit'}">${esc(p.viab)}${p.plazo ? ` · ${esc(p.plazo)}` : ''}</span>` : ''}</li>`).join('')
    : '<li class="ne-dim">Sin partidas identificadas en esta alternativa.</li>';
  const fuentesH = fs.map((x) => `<li><b>${esc(x.nombre)}</b> — ${esc(x.conf)} · ${esc(x.fuentes.split(/,\s*/).map(fuenteHumana).join(', '))}</li>`).join('') + ps.map((p) => `<li><b>${esc(p.paga)}</b> — ${esc(p.fuente)}</li>`).join('');
  const muestraCmp = opc.objetivos.includes('captura_co2') || opc.objetivos.includes('produccion_o2') || f.sus['carbono.captura_t_anio'] != null;
  const ev: any = f.ev ?? {};
  const rs = ev.acceso?.regla_simple;
  const todos = [...new Set([...f.avisos, ...(ev.avisos ?? [])])].filter((a) => !rs || a !== rs.texto);
  const visibles = todos.filter((a) => !/^PV descontado por sombra de vecinos/.test(a) && !/asociación, no causa/.test(a));
  // V2 1c: los supuestos de datos van plegados y en palabras; arriba solo lo que cambia la decisión
  const supuestos = [...new Set(visibles.map(supuestoHumano).filter((x): x is string => !!x))];
  const avisos = visibles.filter((a) => supuestoHumano(a) == null).map((a) => /agua no se netea/i.test(a) ? 'Sin cosecha de lluvia: el agua no se compensa.' : sinJerga(humano(a)));
  const tecnicos = todos.filter((a) => /asociación, no causa/.test(a));
  const frente = ev.frente_a_referencia;
  return `<div class="ne-ficha">
    <div class="ne-ficha-h"><b>${esc(opc.titulo)}</b>${f.origen === 'precalculado' ? '<span class="ne-pre" title="Corrida grabada del motor: las cifras no cambian entre ensayos">grabada</span>' : ''}</div>
    ${frente ? `<div class="ne-frente">${frenteTexto(frente)}</div>` : ''}
    ${planHTML((f as any).plan)}
    <div class="kpis ne-kpis">${heroH}</div>
    ${sinBanda ? '<div class="ne-nota">Sin banda p10–p90: estas cifras son del prototipo; el evaluador con Monte Carlo (M2) las reemplaza.</div>' : ''}
    ${avisos.length ? `<ul class="ne-avisos">${avisos.slice(0, 4).map((a) => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
    ${supuestos.length ? `<details class="metodo ne-supuestos"><summary>Supuestos de esta estimación (${supuestos.length})</summary><ul class="lst">${supuestos.map((a) => `<li>${esc(a)}</li>`).join('')}</ul></details>` : ''}
    ${accesoHTML(fs)}${reglaSimpleHTML(rs)}
    ${opc.asamblea ?? ''}
    <div class="sec">Base · propuesta · Δ</div>
    <table class="ne-tabla"><thead><tr><th></th><th>base</th><th>prop.</th><th>Δ</th><th></th></tr></thead><tbody>${rows}</tbody></table>
    ${muestraCmp ? comparadorHTML('captura_co2', opc.coef, f) : ''}
    <div class="sec">Quién paga · quién aprueba</div>
    ${semaforoHTML(f)}
    <ul class="ne-pagos">${pagoH}</ul>
    ${normasHTML(f)}
    <details class="metodo"><summary>ⓘ Fuentes de cada cifra</summary><ul class="lst">${fuentesH}${tecnicos.map((a) => `<li>${esc(a)}</li>`).join('')}</ul></details>
  </div>`;
}

/** MV · plan del edificio (Edificio → Optimizar): qué hace la alternativa, por qué (dato del edificio o del lugar) y su impacto. */
function planHTML(p: any): string {
  if (!p?.items?.length) return '';
  const CARA: Record<string, string> = { N: 'norte', O: 'poniente', E: 'oriente', S: 'sur' };
  const li = p.items.map((x: any) => {
    const chips = String(x.impacto ?? '').split(' · ').filter(Boolean).map((c) => `<span>${esc(c)}</span>`).join('');
    return `<li><div class="ne-plan-t"><b>${esc(x.nombre)}</b>${x.cara ? `<em>cara ${esc(CARA[x.cara] ?? x.cara)}</em>` : ''}${x.supuestos ? '<em class="sup" title="Alguna cifra usa un supuesto (ver fuentes)">con supuestos</em>' : ''}</div>`
      + `<p>${esc(x.por_que)}</p><div class="ne-plan-imp">${chips}</div></li>`;
  }).join('');
  return `<section class="ne-plan-box" aria-label="Qué hace y por qué"><div class="ne-plan-h"><span>Qué hace y por qué</span><b>${esc(p.nombre)}</b></div>`
    + `<p class="ne-plan-lema">${esc(p.lema)}${p.tipologia_txt ? `<small>Leído como ${esc(p.tipologia_txt)}.</small>` : ''}</p><ol class="ne-plan">${li}</ol></section>`;
}
