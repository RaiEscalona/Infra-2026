import loadHighs from 'highs'; import { generar } from './gen.mjs'; import { construir } from './model.mjs';
const arg = Object.fromEntries(process.argv.slice(2).map(a => a.split('=')).map(([k, v]) => [k, Number(v)]));
const G = generar({ L: arg.L ?? 200, B: 1, Y: 3, stepMin: 30, utm: true, seed: 7 });
const M = construir(G, { noise: (arg.noise ?? 1) === 1 });
const hs = await loadHighs(); const S = hs.constants.objectiveSense;
const all = { kind: 'range', from: 0, to: M.model.numCols - 1 };
const PEN = 1000, cost = Float64Array.from(M.adapt); for (let i = 0; i < cost.length; i++) cost[i] -= PEN * M.slack[i];
for (const obj of ['slack', 'adaptPen']) for (const lim of [0.5, 1, 2, 5, 20]) {
  const m = hs.createModel(M.model); m.options.set({ mip_rel_gap: 0.01, time_limit: lim, output_flag: false });
  if (obj === 'slack') { m.changeObjectiveSense(S.minimize); m.changeColsCost(all, M.slack); } else { m.changeObjectiveSense(S.maximize); m.changeColsCost(all, cost); }
  const t = performance.now(); m.run();
  console.log(obj, 'lim', lim, 'ms', Math.round(performance.now() - t), 'obj', m.getObjectiveValue().toFixed(4), 'bound', Number(m.info.get('mip_dual_bound')).toFixed(4), 'gap%', (Number(m.info.get('mip_gap')) * 100).toFixed(2), 'nodes', String(m.info.get('mip_node_count')));
  m.dispose();
}
