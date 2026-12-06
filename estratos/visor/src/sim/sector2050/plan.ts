// El sector 2050 · etapas ⑤ y ⑥ (doc 14 §9 y §10). Dueño: P1.
// compilar(): x_{k,b}=1 → Cambio[] (lista de cambios con ID derivado, determinista).
// aplicar(): función pura (base, plan, año) → escena con hash. render: capas s50-base, s50-plan, s50-diff en MapLibre.
import type { Map as MLMap, GeoJSONSource } from 'maplibre-gl';
import type { Feature, FeatureCollection, Geometry, Polygon } from 'geojson';
import type { Cambio, Candidato, CorteListo, Indicador, MedidaId, Objeto, Plan, Rango, Veredicto } from './tipos';
import type { EntradaMilp, Solucion } from './milp';
import { tramos as tramosDe } from './tipos';
import { canon, hash, planId, type Versiones } from './traza';

// ── Compilar (§9) ────────────────────────────────────────────────────────────────────────────────
const medidasDeOpcion = (op: string): MedidaId[] => op.split('+') as MedidaId[];
const R0: Rango = { lo: 0, c: 0, hi: 0 };
const esc = (r: Rango, f: number): Rango => ({ lo: r.lo * f, c: r.c * f, hi: r.hi * f });

/** target_id y op por medida (tabla §9). Los ID nuevos se derivan del objeto: el mismo candidato da el mismo ID en cualquier plan. */
export function destino(c: Candidato, o: Objeto | undefined): { op: Cambio['op']; target_id: string; extra?: { op: Cambio['op']; target_id: string }[] } {
  const ms = medidasDeOpcion(c.opcion_id);
  const id = c.objeto_id;
  if (ms[0]?.startsWith('arbol')) return { op: 'add', target_id: `tree:new:${id}` };
  if (ms[0] === 'toldo') return { op: 'add', target_id: `shade:new:${id}` };
  if (ms[0] === 'retiro_cables_desuso') return { op: 'remove', target_id: id };
  if (ms[0] === 'parking_a_plaza') {
    const n = Math.max(0, Math.round(Number(c.params.n_arboles ?? 0)));
    return { op: 'remove', target_id: id, extra: [{ op: 'add', target_id: `plaza:new:${id}` }, ...Array.from({ length: n }, (_, i) => ({ op: 'add' as const, target_id: `tree:new:${id}:${i}` }))] };
  }
  void o;
  return { op: 'modify', target_id: id };   // techo (fv/techo_frio), tramo (zona30), luminaria (led)
}

export interface CompilarCtx {
  entrada: EntradaMilp;
  objetos: Map<string, Objeto>;
  snapshot_id: string; run_id: string; padre?: string;
  versiones: Partial<Versiones>;
  insumos?: (c: Candidato) => string[];          // decisiones u observaciones comunitarias que tocan al candidato (P3)
  punto_frente?: Plan['punto_frente'];
}

export function compilar(sol: Solucion, ctx: CompilarCtx): Plan {
  const e = ctx.entrada;
  const cand = new Map(e.candidatos.map(c => [c.id, c]));
  const ver = new Map<string, Veredicto>(e.veredictos.map(v => [v.candidato_id, v]));
  const T = tramosDe(e.horizontes.H_ejec);
  // Orden: tramo, luego precedencias (cables antes que árboles), luego id.
  const prio = (c: Candidato) => (c.opcion_id === 'retiro_cables_desuso' ? 0 : c.opcion_id.startsWith('arbol') ? 2 : 1);
  const elegidas = [...sol.elegidas].sort((a, b) => a.tramo - b.tramo || prio(cand.get(a.candidato_id)!) - prio(cand.get(b.candidato_id)!) || (a.candidato_id < b.candidato_id ? -1 : 1));
  const pid = planId({ snapshot_id: ctx.snapshot_id, actor: e.actor, horizontes: e.horizontes, params: e.params ?? {}, versiones: ctx.versiones, elegidas, padre: ctx.padre });
  const efPorCand = new Map<string, Partial<Record<Indicador, Rango>>>();
  for (const ef of e.matriz.efecto) {
    const m = efPorCand.get(ef.candidato_id) ?? {}; const a = m[ef.indicador] ?? R0;
    m[ef.indicador] = { lo: a.lo + ef.valor.lo, c: a.c + ef.valor.c, hi: a.hi + ef.valor.hi }; efPorCand.set(ef.candidato_id, m);
  }
  const acciones: Cambio[] = [];
  let n = 0;
  for (const el of elegidas) {
    const c = cand.get(el.candidato_id); if (!c) continue;
    const v = ver.get(c.id);
    const o = ctx.objetos.get(c.objeto_id);
    const dst = destino(c, o);
    const t = T[el.tramo] ?? T[0];
    const inicio = Math.max(t.desde, (v?.inicio_min ?? 0) / 12 + (el.rs ? (e.params?.demora_RS_meses ?? 9) / 12 : 0));
    const inc = c.relacion === 'incentivo';
    // Igual que milp.ts: las llaves de adopción de un incentivo van con prob. 1 (la adopción ya entra por p_adopcion).
    const prob = (inc ? c.p_adopcion?.v ?? 1 : 1) * (v?.estado === 'condicionada' ? v.llaves.reduce((a, l) => a * (inc && /^K_(COPROP|ADOPCION)/.test(l.id) ? 1 : l.prob.v), 1) : 1);
    const efectos: Partial<Record<Indicador, Rango>> = {};
    for (const [k, r] of Object.entries(efPorCand.get(c.id) ?? {})) efectos[k as Indicador] = esc(r!, prob);
    const base: Omit<Cambio, 'accion_id' | 'op' | 'target_id'> = {
      candidato_id: c.id, medida: medidasDeOpcion(c.opcion_id), tramo: el.tramo,
      params: { ...c.params, anio_ejec: +(e.horizontes.t0 + inicio).toFixed(2), relacion: c.relacion, prob: +prob.toFixed(4), ...(c.p_adopcion ? { p_adopcion: c.p_adopcion.v } : {}), ...(el.rs ? { evaluacion_ex_ante: 'si' } : {}), ...(el.fondo ? { fondo: el.fondo } : {}) },
      estado_regla: v?.estado ?? 'condicionada', llaves: (v?.llaves ?? []).map(l => l.id),
      costo: { capex: c.relacion === 'incentivo' ? (c.costo_incentivo ?? esc(c.capex, 0.3)) : c.capex, opex_anual: c.relacion === 'incentivo' ? R0 : c.opex_anual, paga: c.paga },
      efectos_estimados: efectos,
      procedencia: { candidato_id: c.id, reglas: (v?.reglas ?? []).filter(r => r.resultado !== 'pasa').map(r => r.regla_id), insumos: ctx.insumos?.(c) ?? [], run_id: ctx.run_id },
    };
    acciones.push({ accion_id: `act:${pid}:${n++}`, op: dst.op, target_id: dst.target_id, ...base });
    for (const x of dst.extra ?? []) acciones.push({ accion_id: `act:${pid}:${n++}`, op: x.op, target_id: x.target_id, ...base, costo: { capex: R0, opex_anual: R0, paga: c.paga }, efectos_estimados: {} });
  }
  // Indicadores por comuna y total (Rango; el centro = lo que reporta el MILP).
  const indicadores: Plan['indicadores'] = {};
  for (const [cut, vals] of Object.entries(sol.indicadores)) {
    const o: Partial<Record<Indicador, Rango>> = {};
    if (vals.adapt !== undefined) o.sombra = { lo: vals.adapt, c: vals.adapt, hi: vals.adapt };
    for (const k of ['energia', 'co2_no_elec', 'area_verde', 'luz_fhs', 'cable'] as Indicador[]) if (vals[k] !== undefined) o[k] = { lo: vals[k]!, c: vals[k]!, hi: vals[k]! };
    if (vals.residentes_ruido !== undefined) o.ruido_d = { lo: vals.residentes_ruido, c: vals.residentes_ruido, hi: vals.residentes_ruido };
    indicadores[cut] = o;
  }
  return { plan_id: pid, run_id: ctx.run_id, padre: ctx.padre, snapshot_id: ctx.snapshot_id, actor: e.actor, horizontes: e.horizontes, acciones, indicadores, punto_frente: ctx.punto_frente };
}

/** JSON Patch (RFC 6902) de un cambio sobre la escena (/objetos/<id>). */
export function aJsonPatch(c: Cambio): { op: 'add' | 'replace' | 'remove'; path: string; value?: unknown }[] {
  const path = `/objetos/${c.target_id.replace(/~/g, '~0').replace(/\//g, '~1')}`;
  if (c.op === 'remove') return [{ op: 'remove', path }];
  if (c.op === 'add') return [{ op: 'add', path, value: { id: c.target_id, medida: c.medida, params: c.params, accion_id: c.accion_id } }];
  return Object.entries(c.params).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => ({ op: 'replace' as const, path: `${path}/attrs/${k}`, value: v }));
}

/** Comparar dos planes sobre el mismo snapshot (§9). */
export function comparar(a: Plan, b: Plan) {
  const key = (c: Cambio) => `${c.op}|${c.target_id}`;
  const ma = new Map(a.acciones.map(c => [key(c), c])), mb = new Map(b.acciones.map(c => [key(c), c]));
  const solo_a = [...ma.keys()].filter(k => !mb.has(k)).sort(), solo_b = [...mb.keys()].filter(k => !ma.has(k)).sort();
  const distintas = [...ma.keys()].filter(k => mb.has(k) && canon({ ...ma.get(k)!.params, t: ma.get(k)!.tramo }) !== canon({ ...mb.get(k)!.params, t: mb.get(k)!.tramo })).sort();
  const dif: Record<string, number> = {};
  for (const k of new Set([...Object.keys(a.indicadores.total ?? {}), ...Object.keys(b.indicadores.total ?? {})]))
    dif[k] = ((b.indicadores.total as any)?.[k]?.c ?? 0) - ((a.indicadores.total as any)?.[k]?.c ?? 0);
  return { mismo_snapshot: a.snapshot_id === b.snapshot_id, solo_a, solo_b, distintas, dif_indicadores: dif };
}

// ── Aplicar (§10): pura y determinista ──────────────────────────────────────────────────────────
export type EstadoAccion = 'no_iniciada' | 'en_obra' | 'ejecutada';
export interface ObjEscena { id: string; tipo: string; geom: Geometry; estado: 'sin_cambio' | 'agregado' | 'modificado' | 'eliminado'; fase?: EstadoAccion; accion_id?: string; medida?: string; incentivo?: boolean; prob?: number; altura?: number; base?: number; color?: string }
export interface Escena { plan_id: string; anio: number; objetos: ObjEscena[]; hash: string }

/** Copa en función de los años desde la plantación: logística hasta la copa madura en ~15 años (§5.1, S). */
export function copa(a: number, madura = 8, inicial = 1): number {
  if (a < 0) return 0;
  return inicial + (madura - inicial) / (1 + Math.exp(-0.55 * (a - 7)));
}
const M_LAT = 111320;
function circulo(c: [number, number], r_m: number, n = 16): Polygon {
  const k = Math.cos(c[1] * Math.PI / 180) * M_LAT;
  const ring: [number, number][] = [];
  for (let i = 0; i <= n; i++) { const t = (i % n) / n * 2 * Math.PI; ring.push([+(c[0] + Math.cos(t) * r_m / k).toFixed(7), +(c[1] + Math.sin(t) * r_m / M_LAT).toFixed(7)]); }
  return { type: 'Polygon', coordinates: [ring] };
}
const cuadrado = (c: [number, number], lado: number) => circulo(c, lado / Math.SQRT2, 4);

export function faseEn(anio: number, c: Cambio, duracion_anios = 0.5): EstadoAccion {
  const t = Number(c.params.anio_ejec ?? 0);
  return anio < t ? 'no_iniciada' : anio < t + duracion_anios ? 'en_obra' : 'ejecutada';
}

export function aplicar(base: CorteListo, plan: Plan, anio: number): Escena {
  const objs = new Map(base.objetos.map(o => [o.id, o]));
  const out = new Map<string, ObjEscena>();
  const alt = (o?: Objeto) => { const v = Number(o?.attrs.altura?.v); return Number.isFinite(v) && v > 0 ? v : 6; };
  for (const c of plan.acciones) {
    const fase = faseEn(anio, c);
    const inc = c.params.relacion === 'incentivo';
    const prob = Number(c.params.prob ?? 1);
    const m = c.medida[0];
    const comun = { accion_id: c.accion_id, fase, medida: c.medida.join('+'), incentivo: inc, prob };
    if (c.op === 'add') {
      const origen = c.target_id.replace(/^(tree|shade|plaza|pv):new:/, '').replace(/:\d+$/, '');
      const o = objs.get(origen);
      if (!o) continue;
      const ancla = o.ancla;
      if (c.target_id.startsWith('tree:new:')) {
        const a = anio - Number(c.params.anio_ejec ?? anio);
        const madura = Number(c.params.copa_madura_m ?? (m === 'arbol_porte_bajo' ? 5 : 8));
        const d = fase === 'no_iniciada' ? 0 : copa(a, madura);
        if (d <= 0) { out.set(c.target_id, { id: c.target_id, tipo: 'arbol', geom: { type: 'Point', coordinates: ancla }, estado: 'agregado', ...comun }); continue; }
        // árboles de una plaza: se reparten sobre el polígono (desfase determinista por índice)
        const idx = Number(/:(\d+)$/.exec(c.target_id)?.[1] ?? -1);
        const pos: [number, number] = idx >= 0 ? [ancla[0] + ((idx % 4) - 1.5) * 0.00008, ancla[1] + (Math.floor(idx / 4) - 1) * 0.00007] : ancla;
        out.set(c.target_id, { id: c.target_id, tipo: 'arbol', geom: circulo(pos, d / 2), estado: 'agregado', altura: 2.5 + d * 0.9, base: 2.2, color: '#2fbf4a', ...comun });
      } else if (c.target_id.startsWith('shade:new:')) {
        out.set(c.target_id, { id: c.target_id, tipo: 'toldo', geom: cuadrado(ancla, Number(c.params.lado_m ?? 4)), estado: 'agregado', altura: 3.2, base: 3.0, color: '#e0a64b', ...comun });
      } else if (c.target_id.startsWith('plaza:new:')) {
        out.set(c.target_id, { id: c.target_id, tipo: 'plaza', geom: o.geom, estado: 'agregado', altura: 0.3, base: 0, color: '#58c46b', ...comun });
      }
    } else if (c.op === 'remove') {
      const o = objs.get(c.target_id); if (!o) continue;
      out.set(c.target_id, { id: c.target_id, tipo: o.tipo, geom: o.geom, estado: fase === 'no_iniciada' ? 'sin_cambio' : 'eliminado', ...comun });
    } else {
      const o = objs.get(c.target_id); if (!o) continue;
      if (o.tipo === 'techo') {
        const h = alt(o);
        const color = m === 'fv' ? '#3b6fd8' : m === 'techo_frio' ? '#f2f2f2' : '#7fa7ff';
        out.set(c.target_id, { id: c.target_id, tipo: 'techo', geom: o.geom, estado: 'modificado', altura: h + 0.6, base: h + 0.05, color, ...comun });
      } else out.set(c.target_id, { id: c.target_id, tipo: o.tipo, geom: o.geom, estado: 'modificado', color: o.tipo === 'luminaria' ? '#ffc861' : o.tipo === 'tramo' ? '#ff6b6b' : '#ffffff', ...comun });
    }
  }
  const lista = [...out.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
  return { plan_id: plan.plan_id, anio, objetos: lista, hash: hash(canon({ p: plan.plan_id, a: anio, o: lista })) };
}

/** Rango del slider de año: de t0 a max(t0 + H_eval, último hito) (§2.3, §10). Marcas en hitos y fin de cada tramo. */
export function rangoAnios(plan: Plan, hitos: { anio: number }[] = [], vida_max = 25): { min: number; max: number; marcas: number[] } {
  const { t0, H_ejec, H_eval } = plan.horizontes;
  const ev = typeof H_eval === 'number' ? H_eval : vida_max;
  const max = Math.max(t0 + ev, ...hitos.map(h => h.anio));
  const marcas = [...tramosDe(H_ejec).map(t => t0 + t.desde + t.anios), ...hitos.map(h => h.anio)].filter(a => a <= max).sort((a, b) => a - b);
  return { min: t0, max, marcas: [...new Set(marcas)] };
}

// ── Render MapLibre nativo (§10; doc 15 T3) ─────────────────────────────────────────────────────
// Un plan = UNA escritura de datos (setData) con la geometría a madurez y `anio_ejec` por entidad. El año no reescribe nada:
// va como ['global-state','anio'] en las expresiones de pintura (MapLibre ≥ 5.6) y el slider se agrupa en un requestAnimationFrame.
// El A/B es visibilidad de capas. promoteId: 'id' deja listo feature-state (picking, resaltado).
const SRC = 's50-plan';
const CAPAS = ['s50-plan', 's50-plan-linea', 's50-plan-punto', 's50-diff'];
const COLOR_ESTADO = { sin_cambio: '#8a8f98', agregado: '#3ddc84', modificado: '#4fa3ff', eliminado: '#ff5d5d' } as const;
const ANIOS_MADUREZ = 15;

/** Escena del plan a madurez (año muy lejano), con lo necesario para animar por año en la GPU. Determinista. */
export function featuresPlan(base: CorteListo, plan: Plan): FeatureCollection {
  const esc = aplicar(base, plan, 9999);
  const porAcc = new Map(plan.acciones.map(a => [a.accion_id, a]));
  const fs: Feature[] = esc.objetos.map(o => {
    const a = o.accion_id ? porAcc.get(o.accion_id) : undefined;
    const ej = Number(a?.params.anio_ejec ?? plan.horizontes.t0);
    return {
      type: 'Feature', geometry: o.geom,
      properties: {
        id: o.id, tipo: o.tipo, estado: o.estado, accion_id: o.accion_id ?? '', medida: o.medida ?? '',
        incentivo: o.incentivo ? 1 : 0, prob: o.prob ?? 1, altura: o.altura ?? 0, base: o.base ?? 0, anio_ejec: ej,
        crece: o.tipo === 'arbol' ? 1 : 0,
        color: o.color ?? COLOR_ESTADO[o.estado], color_estado: COLOR_ESTADO[o.estado],
        op: Math.max(0.25, Math.min(1, o.prob ?? 1)),
      },
    };
  });
  return { type: 'FeatureCollection', features: fs };
}

// Expresiones por año (global-state). ejecutado = anio ≥ anio_ejec.
const ANIO: any = ['coalesce', ['global-state', 'anio'], 9999];
const EJEC: any = ['>=', ANIO, ['get', 'anio_ejec']];
// árbol: la altura crece de forma logística hasta la madurez (~15 años); el resto aparece completo al ejecutarse
const FRAC: any = ['case', ['==', ['get', 'crece'], 1],
  ['max', 0.15, ['min', 1, ['/', ['-', ANIO, ['get', 'anio_ejec']], ANIOS_MADUREZ]]], 1];
const ALTO: any = ['case', EJEC, ['+', ['get', 'base'], ['*', FRAC, ['-', ['get', 'altura'], ['get', 'base']]]], 0];
const BASE: any = ['case', EJEC, ['get', 'base'], 0];

let anioPend: number | null = null, rafId = 0;
/** Slider de año: agrupa los eventos en un cuadro y solo cambia el estado global (no reescribe geometría). */
export function ponerAnio(map: MLMap, anio: number): void {
  anioPend = anio;
  if (rafId) return;
  rafId = requestAnimationFrame(() => { rafId = 0; if (anioPend !== null) (map as any).setGlobalStateProperty('anio', anioPend); anioPend = null; });
}
export function ponerVariante(map: MLMap, v: 'A' | 'B'): void {
  for (const id of CAPAS) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', v === 'B' ? 'visible' : 'none');
}

let ultimoPlan: string | null = null;
/** Muestra un plan (una escritura por plan nuevo; mismo plan_id ⇒ nada). */
export function mostrarPlanNativo(map: MLMap, base: CorteListo, plan: Plan, anio: number, variante: 'A' | 'B' = 'B'): void {
  const src = map.getSource(SRC) as GeoJSONSource | undefined;
  if (!src) {
    map.addSource(SRC, { type: 'geojson', data: featuresPlan(base, plan), promoteId: 'id' });
    ultimoPlan = plan.plan_id;
    map.addLayer({ id: 's50-plan', type: 'fill-extrusion', source: SRC, filter: ['all', ['==', ['geometry-type'], 'Polygon'], ['!=', ['get', 'estado'], 'eliminado']],
      paint: { 'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-height': ALTO, 'fill-extrusion-base': BASE, 'fill-extrusion-opacity': 0.9 } });
    map.addLayer({ id: 's50-diff', type: 'line', source: SRC, filter: ['==', ['geometry-type'], 'Polygon'],
      paint: { 'line-color': ['get', 'color_estado'], 'line-width': 1.5, 'line-opacity': ['case', EJEC, ['get', 'op'], 0.15],
        'line-dasharray': ['case', ['==', ['get', 'incentivo'], 1], ['literal', [2, 2]], ['literal', [1, 0]]] as any } });
    map.addLayer({ id: 's50-plan-linea', type: 'line', source: SRC, filter: ['==', ['geometry-type'], 'LineString'],
      paint: {
        'line-color': ['case', ['all', EJEC, ['==', ['get', 'estado'], 'eliminado']], '#ff5d5d', ['get', 'color']],
        'line-width': ['case', ['==', ['get', 'tipo'], 'tramo'], 6, 2],
        'line-opacity': ['case', ['!', EJEC], ['case', ['==', ['get', 'estado'], 'eliminado'], 0.8, 0], ['==', ['get', 'estado'], 'eliminado'], 0.2, ['get', 'op']],
      } });
    map.addLayer({ id: 's50-plan-punto', type: 'circle', source: SRC, filter: ['==', ['geometry-type'], 'Point'],
      paint: { 'circle-radius': 5, 'circle-color': ['get', 'color'], 'circle-stroke-color': ['get', 'color_estado'], 'circle-stroke-width': 1.5,
        'circle-opacity': ['case', EJEC, ['get', 'op'], 0], 'circle-stroke-opacity': ['case', EJEC, 1, 0] } });
  } else if (ultimoPlan !== plan.plan_id) { src.setData(featuresPlan(base, plan)); ultimoPlan = plan.plan_id; }
  ponerAnio(map, anio);
  ponerVariante(map, variante);
}

/** Compatibilidad: dibuja una Escena ya aplicada (una escritura). Preferir mostrarPlanNativo. */
export function mostrarPlan(map: MLMap, esc: Escena, variante: 'A' | 'B' = 'B'): void {
  const fc: FeatureCollection = { type: 'FeatureCollection', features: esc.objetos.map(o => ({ type: 'Feature', geometry: o.geom, properties: { id: o.id, tipo: o.tipo, estado: o.estado, accion_id: o.accion_id ?? '', incentivo: o.incentivo ? 1 : 0, prob: o.prob ?? 1, altura: o.altura ?? 0, base: o.base ?? 0, anio_ejec: -1e9, crece: 0, color: o.color ?? COLOR_ESTADO[o.estado], color_estado: COLOR_ESTADO[o.estado], op: Math.max(0.25, Math.min(1, o.prob ?? 1)) } })) };
  const src = map.getSource(SRC) as GeoJSONSource | undefined;
  if (src) { src.setData(fc); ultimoPlan = null; ponerVariante(map, variante); return; }
  const plan = { plan_id: '', acciones: [], horizontes: { t0: 0, H_ejec: 1, H_eval: 1 } } as unknown as Plan;
  mostrarPlanNativo(map, { objetos: [] } as unknown as CorteListo, plan, 9999, variante);
  (map.getSource(SRC) as GeoJSONSource).setData(fc);
}
export function quitarPlan(map: MLMap): void {
  if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  for (const id of CAPAS) if (map.getLayer(id)) map.removeLayer(id);
  if (map.getSource(SRC)) map.removeSource(SRC);
  ultimoPlan = null;
}
export const CAPAS_PLAN = CAPAS;
