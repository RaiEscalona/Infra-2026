import loadHighs from 'highs';
import { generar } from './gen.mjs';
import { construir } from './model.mjs';

const arg = Object.fromEntries(process.argv.slice(2).map(a => a.split('=')).map(([k, v]) => [k, Number(v)]));
const P = { L: arg.L ?? 300, B: arg.B ?? 1, Y: arg.Y ?? 3, stepMin: arg.step ?? 30, utm: (arg.utm ?? 1) === 1, seed: arg.seed ?? 7 };
const LIMIT = arg.limit ?? 10, NFRONT = arg.front ?? 12;
const now = () => performance.now();

let t = now();
const G = generar(P); const tGen = now() - t;
t = now();
const M = construir(G, { budgetFrac: arg.bf ?? 0.08, noise: (arg.noise ?? 1) === 1, tight: (arg.tight ?? 1) === 1, zCont: (arg.zc ?? 0) === 1 }); const tBuild = now() - t;
const cand = G.cols.filter(c => c.b === 0 && c.v === 0).length;
const hs = await loadHighs();
const out = { P, tGen: Math.round(tGen), tBuild: Math.round(tBuild), candidatos: cand, receptores: G.receptors, pasosSol: G.steps, paresCubiertos: G.rawPairs, grupos: G.groups.length, ...M.stats, solves: [] };

t = now();
const m = hs.createModel(M.model);
out.tPass = Math.round(now() - t);
m.options.set({ mip_rel_gap: arg.gap ?? 0.01, time_limit: LIMIT, output_flag: false });
const S = hs.constants.objectiveSense; const ST = hs.constants.modelStatus;
const stName = Object.fromEntries(Object.entries(ST).map(([k, v]) => [v, k]));
const all = { kind: 'range', from: 0, to: M.model.numCols - 1 };
const dot = (a, x) => { let s = 0; for (let i = 0; i < a.length; i++) if (a[i]) s += a[i] * x[i]; return s; };
let prev = null;
function solve(label, sense, cost, warm = true) {
  m.changeObjectiveSense(sense); m.changeColsCost(all, label === 'min_holguras' ? cost : withPen(cost, sense));
  if (warm && prev) { try { m.setSolution({ colValue: prev }); } catch (e) { } }
  const t0 = now(); const r = m.run(); const dt = now() - t0;
  const st = stName[r.modelStatus];
  let x = null, gap = null;
  try { x = m.getSolution().colValue; gap = Number(m.info.get('mip_gap')); } catch (e) { }
  const rec = { label, ms: Math.round(dt), status: st, gap: gap != null && isFinite(gap) ? +(gap * 100).toFixed(2) : gap };
  if (x) { rec.A = +dot(M.adapt, x).toFixed(1); rec.M = +dot(M.mitig, x).toFixed(2); rec.slack = +dot(M.slack, x).toFixed(4); rec.capex = +dot(M.cost, x).toFixed(1); prev = x; }
  out.solves.push(rec); return rec;
}
const INF = hs.infinity;
// 1. metas elásticas (lexicográfico)
const s1 = solve('min_holguras', S.minimize, M.slack);
const LEX = (arg.lex ?? 1) === 1; const PEN = arg.pen ?? 1000;
if (LEX) m.changeRowBounds(M.rSlack, -INF, s1.slack * (1 + (arg.tol ?? 0.01)) + 1e-6);
const withPen = (c, sense) => { if (LEX) return c; const o = Float64Array.from(c); const sg = sense === S.maximize ? -1 : 1; for (let i = 0; i < o.length; i++) if (M.slack[i]) o[i] += sg * PEN * M.slack[i]; return o; };
// 2. tabla de pagos
const a1 = solve('max_ADAPT', S.maximize, M.adapt);
m.changeRowBounds(M.rA, a1.A * 0.99, INF);
const a2 = solve('lex_MITIG|ADAPT', S.maximize, M.mitig);
m.changeRowBounds(M.rA, -INF, INF);
const m1 = solve('max_MITIG', S.maximize, M.mitig);
m.changeRowBounds(M.rM, m1.M * 0.99, INF);
const m2 = solve('lex_ADAPT|MITIG', S.maximize, M.adapt);
m.changeRowBounds(M.rM, -INF, INF);
const ideal = { A: a1.A, M: m1.M }, nadir = { A: m2.A, M: a2.M };
const rA = Math.max(ideal.A - nadir.A, 1e-6), rM = Math.max(ideal.M - nadir.M, 1e-6);
// 3. frente AUGMECON (ε sobre MITIG)
const augm = new Float64Array(M.model.numCols); for (let i = 0; i < augm.length; i++) augm[i] = M.adapt[i] / rA + 1e-3 * M.mitig[i] / rM;
for (let i = 1; i <= NFRONT; i++) {
  const eps = nadir.M + (i / (NFRONT + 1)) * rM;
  m.changeRowBounds(M.rM, eps, INF);
  solve(`frente_${i}`, S.maximize, augm);
}
m.changeRowBounds(M.rM, -INF, INF);
// 4. punto de referencia de Wierzbicki (una resolución por movimiento del slider)
const nC = M.model.numCols;
m.addCol(0, -INF, INF, { indices: [], values: [] }); // v
const ref = { A: nadir.A + 0.7 * rA, M: nadir.M + 0.6 * rM };
const idxA = [], valA = [], idxM = [], valM = [];
for (let i = 0; i < nC; i++) { if (M.adapt[i]) { idxA.push(i); valA.push(M.adapt[i] / rA); } if (M.mitig[i]) { idxM.push(i); valM.push(M.mitig[i] / rM); } }
m.addRow(ref.A / rA, INF, { indices: [...idxA, nC], values: [...valA, 1] });   // v + A/rA ≥ refA/rA
m.addRow(ref.M / rM, INF, { indices: [...idxM, nC], values: [...valM, 1] });
const wz = new Float64Array(nC + 1); wz[nC] = 1; for (let i = 0; i < nC; i++) wz[i] = -1e-3 * (M.adapt[i] / rA + M.mitig[i] / rM);
const allW = { kind: 'range', from: 0, to: nC };
m.changeObjectiveSense(S.minimize); m.changeColsCost(allW, wz);
if (prev) try { m.setSolution({ colValue: Float64Array.from([...prev, 0]) }); } catch (e) { }
let t0 = now(); let r = m.run(); out.solves.push({ label: 'wierzbicki', ms: Math.round(now() - t0), status: stName[r.modelStatus], gap: +(Number(m.info.get('mip_gap')) * 100).toFixed(2) });
// 5. arranque en frío de un punto del frente (sin warm start, modelo nuevo)
{
  const m2c = hs.createModel(M.model); m2c.options.set({ mip_rel_gap: 0.01, time_limit: LIMIT, output_flag: false });
  if (LEX) m2c.changeRowBounds(M.rSlack, -INF, s1.slack * (1 + (arg.tol ?? 0.01)) + 1e-6);
  m2c.changeRowBounds(M.rM, nadir.M + 0.5 * rM, INF);
  m2c.changeObjectiveSense(S.maximize); m2c.changeColsCost(all, withPen(augm, S.maximize));
  t0 = now(); r = m2c.run(); out.solves.push({ label: 'frente_mitad_FRIO', ms: Math.round(now() - t0), status: stName[r.modelStatus], gap: +(Number(m2c.info.get('mip_gap')) * 100).toFixed(2) });
  m2c.dispose();
}
// 6. IIS: forzar todas las plazas en el tramo 0 con presupuesto insuficiente
{
  const m3 = hs.createModel(M.model); m3.options.set({ time_limit: LIMIT, output_flag: false });
  G.cols.forEach((c, i) => { if (c.kind === 'plaza' && c.b === 0) m3.changeColBounds(i, 1, 1); });
  t0 = now(); r = m3.run(); const tRun = now() - t0;
  let iis = null; t0 = now();
  try { const I = m3.getIis(); const rowsIn = [...I.rowIndex].map(i => m3.getRowName(i)); const colsIn = [...I.colIndex].map(i => m3.getColName(i)); iis = { ms: Math.round(now() - t0), rows: rowsIn.slice(0, 8), nRows: rowsIn.length, cols: colsIn.slice(0, 8), nCols: colsIn.length }; } catch (e) { iis = { error: String(e.message ?? e).slice(0, 200) }; }
  out.iis = { status: stName[r.modelStatus], msRun: Math.round(tRun), ...iis };
  m3.dispose();
}
if (prev) { let ok = 0, frac = 0; for (const z of M.zIdx) { if (prev[z] > 0.999) ok++; else if (prev[z] > 1e-6) frac++; } out.zEnteros = ok; out.zFraccionarios = frac; out.zTotal = M.zIdx.length; }
out.memMB = Math.round(hs.memoryBytes / 1e6);
out.ideal = ideal; out.nadir = nadir;
const tot = out.solves.reduce((s, x) => s + x.ms, 0);
out.totalFrenteMs = tot;
console.log(JSON.stringify(out));
m.dispose();
