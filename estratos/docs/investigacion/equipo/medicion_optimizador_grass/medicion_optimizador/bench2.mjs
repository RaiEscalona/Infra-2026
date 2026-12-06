// Secuencia recomendada: holguras (incumbente) → tope +5 % → pagos → frente ε progresivo → Wierzbicki.
// Sin la disyunción de 5.000 UTM dentro del MILP (se resuelve por fuera, ver doc).
import loadHighs from 'highs'; import { writeFileSync } from 'node:fs';
import { generar } from './gen.mjs'; import { construir } from './model.mjs';
const arg = Object.fromEntries(process.argv.slice(2).map(a => a.split('=')).map(([k, v]) => [k, Number(v)]));
const P = { L: arg.L ?? 400, B: arg.B ?? 1, Y: arg.Y ?? 3, stepMin: 30, utm: false, seed: arg.seed ?? 7 };
const LIM = arg.limit ?? 3, NF = arg.front ?? 8, GAP = arg.gap ?? 0.02;
const now = () => performance.now();
const G = generar(P); const M = construir(G, { budgetFrac: arg.bf ?? 0.04, noise: (arg.noise ?? 1) === 1, phi: arg.phi ?? 0.3, zCont: (arg.zc ?? 0) === 1 });
if (arg.mps) writeFileSync(`modelo_L${P.L}_B${P.B}.json`, JSON.stringify({ ...M.model, colCost: [...M.model.colCost], colLower: [...M.model.colLower], colUpper: [...M.model.colUpper].map(v => v === Infinity ? 1e30 : v), rowLower: [...M.model.rowLower].map(v => v === -Infinity ? -1e30 : v), rowUpper: [...M.model.rowUpper].map(v => v === Infinity ? 1e30 : v), matrix: { starts: [...M.model.matrix.starts], indices: [...M.model.matrix.indices], values: [...M.model.matrix.values] }, integrality: [...M.model.integrality], adapt: [...M.adapt], mitig: [...M.mitig], slack: [...M.slack], rSlack: M.rSlack, rM: M.rM, colNames: undefined, rowNames: undefined }));
const hs = await loadHighs(); const S = hs.constants.objectiveSense, INF = hs.infinity;
const stName = Object.fromEntries(Object.entries(hs.constants.modelStatus).map(([k, v]) => [v, k]));
const m = hs.createModel(M.model); m.options.set({ mip_rel_gap: GAP, time_limit: LIM, output_flag: false });
const all = { kind: 'range', from: 0, to: M.model.numCols - 1 };
const dot = (a, x) => { let s = 0; for (let i = 0; i < a.length; i++) if (a[i]) s += a[i] * x[i]; return s; };
const out = { P, candidatos: G.cols.filter(c => c.b === 0).length, grupos: G.groups.length, ...M.stats, solves: [] };
let prev = null;
function solve(label, sense, cost) {
  m.changeObjectiveSense(sense); m.changeColsCost(all, label === '1_holguras' ? cost : pen(cost, sense)); if (prev) m.setSolution({ colValue: prev });
  const t = now(); const r = m.run(); const ms = Math.round(now() - t);
  const x = m.getSolution().colValue; const g = Number(m.info.get('mip_gap'));
  const rec = { label, ms, status: stName[r.modelStatus], gap: isFinite(g) ? +(g * 100).toFixed(1) : null, A: +dot(M.adapt, x).toFixed(0), M: +dot(M.mitig, x).toFixed(1), h: +dot(M.slack, x).toFixed(3) };
  prev = x; out.solves.push(rec); return rec;
}
const s1 = solve('1_holguras', S.minimize, M.slack);
const CAP = (arg.cap ?? 1) === 1, PEN = arg.pen ?? 0;
if (CAP) m.changeRowBounds(M.rSlack, -INF, s1.h * 1.05 + 1e-6);
const pen = (c, sense) => { if (!PEN) return c; const o = Float64Array.from(c); const sg = sense === S.maximize ? -1 : 1; for (let i = 0; i < o.length; i++) if (M.slack[i]) o[i] += sg * PEN * M.slack[i]; return o; };
const a = solve('2_max_ADAPT', S.maximize, M.adapt);
const b = solve('3_max_MITIG', S.maximize, M.mitig); const solB = prev;
const ideal = { A: Math.max(a.A, b.A), M: Math.max(a.M, b.M) }, nadir = { A: Math.min(a.A, b.A), M: Math.min(a.M, b.M) };
const rA = Math.max(ideal.A - nadir.A, 1), rM = Math.max(ideal.M - nadir.M, 1e-3);
const aug = new Float64Array(M.model.numCols); for (let i = 0; i < aug.length; i++) aug[i] = M.adapt[i] / rA + 1e-3 * M.mitig[i] / rM;
prev = solB; // barrido de ε descendente: la solución anterior sigue siendo factible
const orden = (arg.desc ?? 1) === 1 ? [...Array(NF).keys()].map(k => NF - k) : [...Array(NF).keys()].map(k => k + 1);
for (const i of orden) { m.changeRowBounds(M.rM, nadir.M + (i / (NF + 1)) * rM, INF); solve(`4_frente_${i}`, S.maximize, aug); }
m.changeRowBounds(M.rM, -INF, INF);
// Wierzbicki
const nC = M.model.numCols; m.addCol(0, -INF, INF, { indices: [], values: [] });
const ref = { A: nadir.A + 0.7 * rA, M: nadir.M + 0.6 * rM }; const iA = [], vA = [], iM = [], vM = [];
for (let i = 0; i < nC; i++) { if (M.adapt[i]) { iA.push(i); vA.push(M.adapt[i] / rA); } if (M.mitig[i]) { iM.push(i); vM.push(M.mitig[i] / rM); } }
m.addRow(ref.A / rA, INF, { indices: [...iA, nC], values: [...vA, 1] }); m.addRow(ref.M / rM, INF, { indices: [...iM, nC], values: [...vM, 1] });
const wz = new Float64Array(nC + 1); wz[nC] = 1; for (let i = 0; i < nC; i++) wz[i] = -1e-3 * (M.adapt[i] / rA + M.mitig[i] / rM);
m.changeObjectiveSense(S.minimize); m.changeColsCost({ kind: 'range', from: 0, to: nC }, wz); m.setSolution({ colValue: Float64Array.from([...prev, 0]) });
let t = now(); let r = m.run(); out.solves.push({ label: '5_wierzbicki', ms: Math.round(now() - t), status: stName[r.modelStatus], gap: +(Number(m.info.get('mip_gap')) * 100).toFixed(1) });
out.ideal = ideal; out.nadir = nadir; out.total = out.solves.reduce((s, x) => s + x.ms, 0);
const fr = out.solves.filter(s => s.label.startsWith('4_')).sort((x, y) => +x.label.split('_')[2] - +y.label.split('_')[2]); out.frenteMonotono = fr.every((s, i) => i === 0 || s.A <= fr[i - 1].A + 1);
console.log(JSON.stringify(out));
