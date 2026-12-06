// El sector 2050 · motor persistente de HiGHS (doc 15 §A3). Dueño: P1.
// Un modelo vivo por (corte, parámetros): se carga una vez en CSR y entre resoluciones solo se cambian costos, cotas de filas y
// columnas, integralidad y el arranque (setSolution). Lo usan el Worker (milp.worker.ts) y las mediciones en Node, con el mismo código.
// Sin lector LP: desaparecen las dos trampas del formato texto (exponentes y variables repetidas en una fila).

export interface ModeloCSR {
  numCols: number; numRows: number;
  colCost: Float64Array; colLower: Float64Array; colUpper: Float64Array;
  rowLower: Float64Array; rowUpper: Float64Array;
  matrix: { format: 'csr'; numRows: number; numCols: number; starts: Int32Array; indices: Int32Array; values: Float64Array };
  integrality: Int32Array;
  colNames?: string[]; rowNames?: string[];
}
export interface FilaTemp { lo: number; hi: number; idx: number[]; val: number[] }
export interface Corrida {
  sentido: 'max' | 'min';
  costo: Float64Array;
  /** Cotas de filas para esta resolución (se restauran a las del modelo base en la siguiente). */
  filas?: { i: number; lo: number; hi: number }[];
  cols?: { i: number; lo: number; hi: number }[];
  /** Columnas que en esta resolución pasan a ser enteras (A1: z_f binaria solo en la resolución final). */
  enteras?: number[];
  /** Filas que existen solo en esta resolución (contrafactual con varios tramos). */
  filasTemp?: FilaTemp[];
  /** Filas permanentes que se agregan al modelo (Wierzbicki, una vez por frente); devuelve sus índices. */
  filasNuevas?: FilaTemp[];
  arranque?: Float64Array | null;
  time_limit: number; gap: number;
  /** Límite determinista de nodos de branch-and-bound (criterio 7: el tiempo no es reproducible; los nodos sí). */
  nodos?: number;
}
export interface ResCorrida { estado: string; x: Float64Array | null; obj: number; gap: number | null; cota: number | null; ms: number; filasNuevas?: number[] }
export interface Motor {
  cargar(md: ModeloCSR, clave: string): Promise<void>;
  clave(): string | null;
  /** Contador de cargas: las filas agregadas con filasNuevas viven hasta la próxima carga. */
  carga(): number;
  correr(c: Corrida): Promise<ResCorrida>;
  iis(cols?: { i: number; lo: number; hi: number }[]): Promise<{ filas: string[]; cols: string[] } | null>;
}

/** Motor sobre una instancia de highs-js ya cargada (Worker o Node). */
export function crearMotorLocal(h: any): Motor {
  let m: any = null; let k: string | null = null; let nCarga = 0;
  let rowLo: number[] = [], rowHi: number[] = [], colLo: number[] = [], colHi: number[] = [], integ: number[] = [];
  let tocF = new Set<number>(), tocC = new Set<number>(), tocI = new Set<number>(); let temp: number[] = [];
  const INF = h.infinity ?? Infinity;
  const ST = h.constants.modelStatus as Record<string, number>;
  const stName = Object.fromEntries(Object.entries(ST).map(([a, b]) => [b, a]));
  const SENSE = h.constants.objectiveSense;
  const fin = (x: number) => (x === Infinity ? INF : x === -Infinity ? -INF : x);
  const restaurar = () => {
    for (const i of tocF) m.changeRowBounds(i, fin(rowLo[i]), fin(rowHi[i]));
    for (const i of tocC) m.changeColBounds(i, fin(colLo[i]), fin(colHi[i]));
    for (const i of tocI) m.changeColIntegrality(i, integ[i]);
    for (const i of temp) m.changeRowBounds(i, -INF, INF);   // las filas temporales quedan libres (inertes)
    tocF = new Set(); tocC = new Set(); tocI = new Set(); temp = [];
  };
  return {
    async cargar(md, clave) {
      if (m) { try { m.dispose(); } catch { /* */ } }
      m = h.createModel({ ...md, rowLower: md.rowLower.map(fin), rowUpper: md.rowUpper.map(fin), colLower: md.colLower.map(fin), colUpper: md.colUpper.map(fin) });
      m.options.set({ output_flag: false, random_seed: 0 });
      rowLo = [...md.rowLower]; rowHi = [...md.rowUpper]; colLo = [...md.colLower]; colHi = [...md.colUpper]; integ = [...md.integrality];
      tocF = new Set(); tocC = new Set(); tocI = new Set(); temp = []; k = clave; nCarga++;
    },
    clave: () => k,
    carga: () => nCarga,
    async correr(c) {
      if (!m) throw new Error('motor sin modelo');
      restaurar();
      const n = colLo.length;
      for (const f of c.filas ?? []) { m.changeRowBounds(f.i, fin(f.lo), fin(f.hi)); tocF.add(f.i); }
      for (const f of c.cols ?? []) { m.changeColBounds(f.i, fin(f.lo), fin(f.hi)); tocC.add(f.i); }
      for (const i of c.enteras ?? []) { m.changeColIntegrality(i, 1); tocI.add(i); }
      for (const f of c.filasTemp ?? []) { m.addRow(fin(f.lo), fin(f.hi), { indices: f.idx, values: f.val }); const i = rowLo.length; rowLo.push(-Infinity); rowHi.push(Infinity); temp.push(i); }
      const nuevas: number[] = [];
      // Filas permanentes: quedan libres en el modelo base; las cotas pedidas valen solo para esta resolución.
      for (const f of c.filasNuevas ?? []) { m.addRow(-INF, INF, { indices: f.idx, values: f.val }); const i = rowLo.length; rowLo.push(-Infinity); rowHi.push(Infinity); nuevas.push(i); m.changeRowBounds(i, fin(f.lo), fin(f.hi)); tocF.add(i); }
      m.changeObjectiveSense(c.sentido === 'max' ? SENSE.maximize : SENSE.minimize);
      m.changeColsCost({ kind: 'range', from: 0, to: n - 1 }, c.costo);
      m.options.set({ mip_rel_gap: c.gap, time_limit: c.time_limit, mip_max_nodes: c.nodos ?? 2147483647 });
      if (c.arranque && c.arranque.length === n) { try { m.setSolution({ colValue: c.arranque }); } catch { /* arranque inválido: se ignora */ } }
      const t0 = performance.now(); const r = m.run(); const ms = performance.now() - t0;
      const estado = stName[r.modelStatus] ?? String(r.modelStatus);
      let x: Float64Array | null = null, obj = NaN, gap: number | null = null, cota: number | null = null;
      try {
        // primal_solution_status 2 = solución factible (HiGHS kSolutionStatusFeasible)
        const ps = Number(m.info.get('primal_solution_status'));
        const sol = m.getSolution();
        if (ps === 2 && sol.colValue?.length === n) x = Float64Array.from(sol.colValue);
      } catch { x = null; }   // tope sin incumbente: getSolution lanza (doc 15 §A3)
      try { obj = Number(m.info.get('objective_function_value')); } catch { /* */ }
      try { const g = Number(m.info.get('mip_gap')); gap = Number.isFinite(g) ? g : null; } catch { /* */ }
      try { const b = Number(m.info.get('mip_dual_bound')); cota = Number.isFinite(b) ? b : null; } catch { /* */ }
      if (x && !(Number.isFinite(obj))) obj = c.costo.reduce((a, v, i) => a + v * x![i], 0);
      return { estado, x, obj, gap, cota, ms, ...(nuevas.length ? { filasNuevas: nuevas } : {}) };
    },
    async iis(cols) {
      if (!m) return null;
      restaurar();
      for (const f of cols ?? []) { m.changeColBounds(f.i, fin(f.lo), fin(f.hi)); tocC.add(f.i); }
      m.run();
      try {
        const r = m.getIis();
        return { filas: [...r.rowIndex].map((i: number) => m.getRowName(i)), cols: [...r.colIndex].map((i: number) => m.getColName(i)) };
      } catch { return null; }
    },
  };
}
