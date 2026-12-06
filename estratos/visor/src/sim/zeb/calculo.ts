// Zero Extra Budget · núcleo de cálculo (mismo algoritmo que scripts/zeb/procesar.py): cantidades por partida, escenarios con
// presupuesto neutro por nivel de viabilidad, y costo y carbono de cada elemento antes y después.

export type Nivel = 'automatico' | 'revision' | 'tramite';
export const NIVELES: Nivel[] = ['automatico', 'revision', 'tramite'];

export interface Dato { valor: number; unidad: string; fuente: string; tipo: string; confianza: string; url?: string | null; nota?: string | null; registro?: string | null }
export interface Opcion { id: string; nombre: string; costo: Dato; co2: Dato; qty_mult: number; viabilidad: { nivel: Nivel; aprueba: string; motivo: string }; nota?: string | null;
  descripcion?: string; estructura?: { tipo: 'ninguno' | 'condicion' | 'resistencia'; texto: string };
  plazo?: { dias: number; texto: string; por?: { clase: string; partida: string; excluir_nombre?: string } }; fuego?: boolean; humedad?: boolean; luz?: boolean; diseno?: boolean;
  operacion?: { kwh_m2_anio: number; escala: { tipo: 'total' | 'fraccion' | 'factor'; base_fraccion?: number; valor?: number; texto?: string }; fuente: string; tipo: string; confianza: string; url?: string } }
export interface Partida { nombre: string; unidad: string; estructural: boolean; categoria?: string; costo: Dato; co2: Dato; opciones: Opcion[];
  cantidad_desde?: { partida: string; kg_por_m3?: number; factor?: number; nombre?: string; fuente: string }; diseno?: boolean }
export interface Regla { campo: 'material' | 'clase'; patron: string; partida: string | null; base?: 'volumen' | 'area' | 'area_ventana' | 'masa_acero';
  fraccion?: number; solo_clases?: string; inferido?: boolean; nota?: string; motivo?: string }
export interface Catalogo { version: string; moneda: string; alcance_carbono: string; advertencias: string[]; viabilidad_niveles: Record<Nivel, string>;
  fuente_viabilidad: string; partidas: Record<string, Partida>; reglas: Regla[]; guardrails?: { id: string; nombre: string; regla: string }[];
  categorias?: { id: string; nombre: string; descripcion: string }[]; fotovoltaica?: Fotovoltaica; techo_verde?: TechoVerde; fachada_verde?: FachadaVerde }
export interface FachadaVerde { [k: string]: any }
export interface TechoVerde { costo_m2: Dato; co2_m2: Dato; costo_jardinera_m2?: Dato; precio_planta?: Dato; mantencion_co2?: Dato; captura_baja?: Dato; captura_alta?: Dato; carga_kg_m2: Dato; riego_mm: Dato; retencion: Dato; pendiente_max_grados: number; plantas_m2: Dato;
  estructura: { tipo: string; texto: string }; viabilidad: { nivel: Nivel; aprueba: string; motivo: string } }
export interface Fotovoltaica { costo_kwp: Dato; co2_kwp: Dato; rendimiento: Dato; factor_orientacion: Dato; m2_por_kwp: Dato; fraccion_techo_util: Dato; degradacion_anual: Dato;
  red: { anio0: number; fe0: Dato; fe2050: Dato }; vida_anios: number; plazo: { dias: number; texto: string }; estructura: { tipo: string; texto: string };
  viabilidad: { nivel: Nivel; aprueba: string; motivo: string } }

export interface PartidaElemento { partida: string; cantidad: number; material: string | null; inferido: boolean }
export interface Elemento { guid: string; clase: string; nombre: string | null; piso: string | null; portante?: boolean | null; externo?: boolean | null;
  volumen_m3: number; fuente_volumen: string; partidas: PartidaElemento[] }
export interface Escenario { nivel_max: Nivel; eleccion: Record<string, string>; costo_base: number; costo: number; co2_base_kg: number; co2_kg: number;
  delta_costo: number; delta_co2_kg: number; delta_co2_pct: number }
export interface Resultado { version: string; id: string; nombre: string; archivo: string; esquema: string; catalogo: string;
  calidad: { elementos: number; sin_partida: number; partidas_inferidas: number; fuente_volumen: Record<string, number>; avisos: Record<string, number> };
  cantidades: Record<string, number>; escenarios: Record<Nivel, Escenario>; elementos: Elemento[]; origen_calculo?: 'python' | 'navegador' }

/** Cantidad de una partida derivada (acero por m³ de hormigón, medidas de diseño por m² de ventana o fachada) que aporta un elemento. */
export function derivada(p: Partida, e: Elemento): number {
  const cd = p.cantidad_desde; if (!cd) return 0;
  if (cd.nombre && !new RegExp(cd.nombre, 'i').test(e.nombre ?? '')) return 0;
  return e.partidas.reduce((s, x) => s + (x.partida === cd.partida ? x.cantidad : 0), 0) * (cd.kg_por_m3 ?? cd.factor ?? 1);
}

/** Cantidad total por partida; las partidas con `cantidad_desde` (acero de refuerzo) se derivan del hormigón. */
export function cantidades(elementos: Elemento[], cat: Catalogo): Record<string, number> {
  const q: Record<string, number> = {};
  for (const e of elementos) for (const p of e.partidas) q[p.partida] = (q[p.partida] ?? 0) + p.cantidad;
  for (const [k, p] of Object.entries(cat.partidas)) {
    if (!p.cantidad_desde) continue;
    const v = elementos.reduce((s, e) => s + derivada(p, e), 0);
    if (v > 0) q[k] = v;
  }
  return q;
}

interface OpVal { id: string; costo: number; co2: number; qty_mult: number }
function opciones(p: Partida, permitido: Nivel[]): OpVal[] {
  return [{ id: 'base', costo: p.costo.valor, co2: p.co2.valor, qty_mult: 1 },
    ...p.opciones.filter((o) => permitido.includes(o.viabilidad.nivel)).map((o) => ({ id: o.id, costo: o.costo.valor, co2: o.co2.valor, qty_mult: o.qty_mult }))];
}

/** Elige una opción por partida: mínimo carbono con costo ≤ costo base·(1+tolerancia); a igual carbono, menor costo.
 *  Exacto por enumeración (pocas opciones por partida); si las combinaciones superan `maxComb`, greedy por ahorro de carbono por peso. */
export function optimizar(q: Record<string, number>, cat: Catalogo, nivelMax: Nivel, tolerancia = 0, maxComb = 2e6): Escenario {
  const permitido = NIVELES.slice(0, NIVELES.indexOf(nivelMax) + 1);
  const slots = Object.entries(q).filter(([k]) => cat.partidas[k]).map(([k, cant]) => ({ k, cant, ops: opciones(cat.partidas[k], permitido) }));
  const baseC = slots.reduce((s, x) => s + x.cant * x.ops[0].costo, 0);
  const baseE = slots.reduce((s, x) => s + x.cant * x.ops[0].co2, 0);
  const tope = baseC * (1 + tolerancia) + 1e-6;
  const comb = slots.reduce((n, s) => n * s.ops.length, 1);
  let mejor: { c: number; e: number; elec: number[] } | null = null;
  if (comb <= maxComb) {
    const idx = slots.map(() => 0);
    for (let n = 0; n < comb; n++) {
      let c = 0, e = 0;
      for (let i = 0; i < slots.length; i++) { const o = slots[i].ops[idx[i]], m = slots[i].cant * o.qty_mult; c += m * o.costo; e += m * o.co2; }
      if (c <= tope && (!mejor || e < mejor.e - 1e-9 || (Math.abs(e - mejor.e) <= 1e-9 && c < mejor.c))) mejor = { c, e, elec: idx.slice() };
      for (let i = 0; i < slots.length; i++) { if (++idx[i] < slots[i].ops.length) break; idx[i] = 0; }
    }
  } else {
    // Greedy: primero lo que ahorra plata y carbono; después, cambios que cuestan, ordenados por kg evitados por peso, mientras quede margen.
    const elec = slots.map(() => 0);
    const cands = slots.flatMap((s, i) => s.ops.slice(1).map((o, j) => ({ i, j: j + 1,
      dc: s.cant * (o.qty_mult * o.costo - s.ops[0].costo), de: s.cant * (o.qty_mult * o.co2 - s.ops[0].co2) }))).filter((x) => x.de < 0);
    let c = baseC;
    for (const x of cands.filter((x) => x.dc <= 0).sort((a, b) => a.de - b.de)) if (elec[x.i] === 0) { elec[x.i] = x.j; c += x.dc; }
    for (const x of cands.filter((x) => x.dc > 0).sort((a, b) => a.de / a.dc - b.de / b.dc)) if (elec[x.i] === 0 && c + x.dc <= tope) { elec[x.i] = x.j; c += x.dc; }
    const e = slots.reduce((s, x, i) => s + x.cant * x.ops[elec[i]].qty_mult * x.ops[elec[i]].co2, 0);
    mejor = { c, e, elec };
  }
  const m = mejor ?? { c: baseC, e: baseE, elec: slots.map(() => 0) };
  const r = Math.round;
  return { nivel_max: nivelMax, eleccion: Object.fromEntries(slots.map((s, i) => [s.k, s.ops[m.elec[i]].id])),
    costo_base: r(baseC), costo: r(m.c), co2_base_kg: r(baseE), co2_kg: r(m.e), delta_costo: r(m.c - baseC), delta_co2_kg: r(m.e - baseE),
    delta_co2_pct: baseE ? Math.round((10000 * (m.e - baseE)) / baseE) / 100 : 0 };
}

export function escenarios(elementos: Elemento[], cat: Catalogo): Record<Nivel, Escenario> {
  const q = cantidades(elementos, cat);
  return Object.fromEntries(NIVELES.map((n) => [n, optimizar(q, cat, n)])) as Record<Nivel, Escenario>;
}

/** Opción elegida (o base) de una partida en un escenario. */
export function opcionElegida(cat: Catalogo, partida: string, esc: Escenario | null): { id: string; costo: number; co2: number; qty_mult: number; op: Opcion | null } {
  const p = cat.partidas[partida];
  const id = esc?.eleccion[partida] ?? 'base';
  const op = id === 'base' ? null : p.opciones.find((o) => o.id === id) ?? null;
  return op ? { id, costo: op.costo.valor, co2: op.co2.valor, qty_mult: op.qty_mult, op } : { id: 'base', costo: p.costo.valor, co2: p.co2.valor, qty_mult: 1, op: null };
}

export interface CuentaElemento { costo: number; co2: number; cambia: boolean; nivel: Nivel | null; cambios: { partida: string; op: Opcion }[] }
/** Costo y carbono de un elemento con las elecciones del escenario (null = antes). El acero de refuerzo derivado se reparte por m³ de hormigón. */
export function cuentaElemento(e: Elemento, cat: Catalogo, esc: Escenario | null): CuentaElemento {
  let costo = 0, co2 = 0; const cambios: { partida: string; op: Opcion }[] = [];
  const sumar = (partida: string, cant: number) => {
    const o = opcionElegida(cat, partida, esc); const m = cant * o.qty_mult;
    costo += m * o.costo; co2 += m * o.co2; if (o.op) cambios.push({ partida, op: o.op });
  };
  for (const p of e.partidas) sumar(p.partida, p.cantidad);
  for (const [k, d] of Object.entries(cat.partidas)) { const v = derivada(d, e); if (v > 0) sumar(k, v); }
  const nivel = cambios.reduce<Nivel | null>((n, c) => (!n || NIVELES.indexOf(c.op.viabilidad.nivel) > NIVELES.indexOf(n) ? c.op.viabilidad.nivel : n), null);
  return { costo, co2, cambia: cambios.length > 0, nivel, cambios };
}

/** Clasificación de una capa o elemento con las reglas del catálogo (misma lógica que procesar.py). */
export function regla(cat: Catalogo, material: string, clase: string): Regla | null {
  for (const r of cat.reglas) {
    const t = r.campo === 'material' ? material : clase;
    if (t && new RegExp(r.patron, 'i').test(t) && (!r.solo_clases || new RegExp(r.solo_clases, 'i').test(clase))) return r;
  }
  return null;
}

export const fmtCLP = (v: number) => (Math.abs(v) >= 1e6 ? `$${(v / 1e6).toLocaleString('es-CL', { maximumFractionDigits: 1 })} M` : `$${Math.round(v).toLocaleString('es-CL')}`);
export const fmtKg = (v: number) => (Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString('es-CL', { maximumFractionDigits: 1 })} tCO₂e` : `${Math.round(v).toLocaleString('es-CL')} kgCO₂e`);
export const NIVEL_TXT: Record<Nivel, string> = { automatico: 'Solo especificación', revision: 'Con validación profesional', tramite: 'Con modificación de proyecto' };
export const NIVEL_COLOR: Record<Nivel, string> = { automatico: '#3fae6a', revision: '#e0a526', tramite: '#d9534f' };
