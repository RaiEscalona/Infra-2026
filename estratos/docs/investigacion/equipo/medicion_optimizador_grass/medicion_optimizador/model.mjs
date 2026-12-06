// Construye el MILP del doc 14 §8 (forma CSR) a partir de gen.mjs.
export function construir(G, opts = {}) {
  const { cols, objects, precedence, groups, facades, tramosArr, tramoCols, blocks, B } = G;
  const nX = cols.length;
  const colLower = [], colUpper = [], integ = [], names = [];
  const add = (name, lo, up, int) => { names.push(name); colLower.push(lo); colUpper.push(up); integ.push(int ? 1 : 0); return names.length - 1; };
  cols.forEach(c => add(c.name, 0, 1, true));
  // s_g
  const sIdx = groups.map((g, i) => add(`s${i}`, 0, 1, false));
  // z_f para fachadas que pueden cumplir
  const rows = []; // {lo, up, idx[], val[]}
  const row = (lo, up, idx, val, name) => { rows.push({ lo, up, idx, val, name }); return rows.length - 1; };
  const INF = Infinity;
  // tramos cercanos por fachada
  const zIdx = [], zRes = [];
  facades.forEach((f, fi) => {
    if (opts.noise === false) return;
    const near = tramosArr.map((t, ti) => [ti, Math.hypot(t.x - f.x, t.y - f.y)]).filter(([, d]) => d < 100);
    const tot = near.reduce((s, [ti, d]) => s + tramosArr[ti].em / Math.max(d, 5), 0);
    for (const [per, Lv, Ls] of [['d', f.Ld, 65], ['n', f.Ln, 55]]) {
      const e0 = 10 ** ((Lv - Ls) / 10); f[`e0${per}`] = e0;
    }
    if (f.Ld <= 65 && f.Ln <= 55) return;
    // cota de lo alcanzable con la mejor opción en cada tramo
    const idxBase = [], valBase = {};
    let ok = true; const terms = { d: [], n: [] };
    for (const per of ['d', 'n']) {
      const e0 = f[`e0${per}`]; if (e0 <= 1) continue;
      let maxRed = 0;
      for (const [ti, d] of near) {
        const share = (tramosArr[ti].em / Math.max(d, 5)) / tot; let best = 0;
        for (const ci of tramoCols[ti]) { const a = e0 * share * (1 - cols[ci].rho); terms[per].push([ci, a]); best = Math.max(best, a); }
        maxRed += best;
      }
      if (maxRed < e0 - 1) ok = false;
    }
    if (!ok) return;
    const z = add(`z${fi}`, 0, 1, opts.zCont ? false : true); zIdx.push(z); zRes.push(f.res);
    for (const per of ['d', 'n']) {
      const e0 = f[`e0${per}`]; if (e0 <= 1) continue;
      const M = e0 - 1;
      // ajuste de coeficientes: ningún término necesita aportar más que M
      const idx = terms[per].map(t => t[0]), val = terms[per].map(t => opts.tight === false ? t[1] : Math.min(t[1], M));
      row(0, INF, [...idx, z], [...val, -M], `ruido_${per}_${fi}`);
      if (opts.tight !== false) {
        // tramos imprescindibles: sin ellos la fachada no alcanza la meta → z ≤ Σ opciones del tramo
        const byT = new Map(); for (const [ci, a] of terms[per]) { const ti = tramoCols.findIndex(l => l.includes(ci)); byT.set(ti, Math.max(byT.get(ti) ?? 0, a)); }
        const maxRed = [...byT.values()].reduce((a, b) => a + b, 0);
        for (const [ti, best] of byT) if (maxRed - best < M) row(0, INF, [...tramoCols[ti], z], [...tramoCols[ti].map(() => 1), -1], `nec_${per}_${fi}_${ti}`);
      }
    }
  });
  // exclusividad por objeto
  objects.forEach((list, oi) => { if (list.length > 1) row(-INF, 1, list, list.map(() => 1), `excl${oi}`); });
  // presupuesto por comuna y tramo; mantención acumulada
  const capByCB = {}; cols.forEach(c => { const k = `${c.comuna}|${c.b}`; capByCB[k] = (capByCB[k] ?? 0) + c.capex; });
  const budgetRows = [];
  for (let c = 0; c < 2; c++) for (let b = 0; b < B; b++) {
    const list = cols.map((x, i) => [x, i]).filter(([x]) => x.comuna === c && x.b === b);
    const Bcb = (opts.budgetFrac ?? 0.08) * (capByCB[`${c}|${b}`] ?? 0);
    budgetRows.push(row(-INF, Bcb, list.map(([, i]) => i), list.map(([x]) => x.capex), `pres_${c}_${b}`));
    const ml = cols.map((x, i) => [x, i]).filter(([x]) => x.comuna === c && x.b <= b && x.opex > 0);
    const mant = (opts.mantFrac ?? 0.1) * cols.filter(x => x.comuna === c && x.b === 0).reduce((s, x) => s + x.opex, 0);
    row(-INF, mant, ml.map(([, i]) => i), ml.map(([x]) => x.opex), `mant_${c}_${b}`);
  }
  // precedencia cable → árbol
  precedence.forEach(([cab, tc], i) => { if (cab.length) row(0, INF, [...cab, tc], [...cab.map(() => 1), -1], `prec${i}`); else rows.push(null); });
  // cobertura de sombra
  groups.forEach((g, gi) => { row(-INF, 0, [sIdx[gi], ...g.cols], [1, ...g.cols.map(ci => -cols[ci].coef)], `cov${gi}`); });
  // 5.000 UTM
  let utmRows = 0;
  for (const key of G.dual) {
    const [c, fam] = key.split('|'); const list = cols.map((x, i) => [x, i]).filter(([x]) => String(x.comuna) === c && x.fam === fam);
    const e = add(`e_${key}`, 0, 1, true); const tot = G.famCap.get(key) * B; const M = tot;
    row(-INF, G.U5000, [...list.map(([, i]) => i), e], [...list.map(([x]) => x.capex), -M], `utm_${key}`); utmRows++;
    for (const [x, i] of list) { if (x.v === 0) row(-INF, 1, [i, e], [1, 1], `x0_${i}`); else row(-INF, 0, [i, e], [1, -1], `x1_${i}`); utmRows++; }
  }
  // ---- metas elásticas
  const hIdx = [], hNorm = [];
  const elastic = (name, idx, val, target) => { if (target <= 0) return; const h = add(`h_${name}`, 0, INF, false); hIdx.push(h); hNorm.push(1 / target); row(target, INF, [...idx, h], [...val, 1], `meta_${name}`); };
  const resAll = zRes.reduce((a, b) => a + b, 0);
  elastic('ruido', zIdx, zRes, (opts.metaRuido ?? 0.5) * resAll);
  const plazas = cols.map((x, i) => [x, i]).filter(([x]) => x.kind === 'plaza');
  elastic('verde', plazas.map(([, i]) => i), plazas.map(([x]) => x.m2), 1200 * 2);
  const leds = cols.map((x, i) => [x, i]).filter(([x]) => x.kind === 'led');
  elastic('ds1', leds.map(([, i]) => i), leds.map(() => 1), 0.6 * leds.length / B);
  const tf = cols.map((x, i) => [x, i]).filter(([x]) => x.coolm2 > 0);
  elastic('fresca', tf.map(([, i]) => i), tf.map(([x]) => x.coolm2), 0.3 * tf.reduce((s, [x]) => s + x.coolm2, 0) / B / 2);
  // equidad por manzana: Σ we·s ≥ φ·umax
  const phi = opts.phi ?? 0.3; let eqRows = 0;
  if (phi > 0) {
  const byBlk = new Map(); groups.forEach((g, gi) => { (byBlk.get(g.blk) ?? byBlk.set(g.blk, []).get(g.blk)).push(gi); });
  for (const [blk, gl] of byBlk) {
    const umax = gl.reduce((s, gi) => s + groups[gi].we * Math.min(1, groups[gi].cols.reduce((a, ci) => a + cols[ci].coef, 0)), 0);
    if (umax <= 0) continue;
    const h = add(`h_eq${blk}`, 0, INF, false); hIdx.push(h); hNorm.push(1 / (phi * umax) / byBlk.size);
    row(phi * umax, INF, [...gl.map(gi => sIdx[gi]), h], [...gl.map(gi => groups[gi].we), 1], `eq${blk}`); eqRows++;
  }
  }
  // ---- ejes
  const nC = names.length;
  const adapt = new Float64Array(nC), mitig = new Float64Array(nC), slack = new Float64Array(nC), cost = new Float64Array(nC);
  groups.forEach((g, gi) => adapt[sIdx[gi]] = g.wa);
  cols.forEach((c, i) => { mitig[i] = c.mitig; cost[i] = c.capex; });
  hIdx.forEach((h, k) => slack[h] = hNorm[k]);
  // filas extra que se ajustan después: Σslack ≤ cap, ADAPT ≥ ε, MITIG ≥ ε
  const rSlack = row(-INF, INF, hIdx, hNorm, 'cap_slack');
  const nzA = []; adapt.forEach((v, i) => v && nzA.push(i));
  const nzM = []; mitig.forEach((v, i) => v && nzM.push(i));
  const rA = row(-INF, INF, nzA, nzA.map(i => adapt[i]), 'eps_adapt');
  const rM = row(-INF, INF, nzM, nzM.map(i => mitig[i]), 'eps_mitig');
  // CSR
  const R = rows.filter(Boolean);
  const starts = [0], index = [], value = [];
  for (const r of R) { for (let k = 0; k < r.idx.length; k++) { index.push(r.idx[k]); value.push(r.val[k]); } starts.push(index.length); }
  const ridx = new Map(); R.forEach((r, i) => ridx.set(r.name, i));
  const model = {
    numCols: nC, numRows: R.length, colCost: new Float64Array(nC), colLower: Float64Array.from(colLower), colUpper: Float64Array.from(colUpper),
    rowLower: Float64Array.from(R.map(r => r.lo)), rowUpper: Float64Array.from(R.map(r => r.up)),
    matrix: { format: 'csr', numRows: R.length, numCols: nC, starts: Int32Array.from(starts), indices: Int32Array.from(index), values: Float64Array.from(value) },
    integrality: Int32Array.from(integ), colNames: names, rowNames: R.map(r => r.name),
  };
  return { model, adapt, mitig, slack, cost, rSlack: ridx.get('cap_slack'), rA: ridx.get('eps_adapt'), rM: ridx.get('eps_mitig'),
    zIdx, stats: { cols: nC, binX: nX, binZ: zIdx.length, binE: G.dual.length, s: sIdx.length, h: hIdx.length, rows: R.length, nnz: index.length, eqRows, utmRows, budgetRows: budgetRows.length }, names };
}
