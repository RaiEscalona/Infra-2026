// Medición §15.1 y pruebas de los criterios 5, 6 y 7 en Node (P1). Uso:
//   node scripts/sector2050/correr.mjs medir_milp.ts <ruta a highs.mjs del mismo HIGHS_VERSION>
import { sintetico, TAM_15_1 } from '../../src/sim/sector2050/sintetico';
import { construir, aLP, terminosAdapt, maxAdapt, frente, holgurasMin, leer, presupuestoTramo, type Resolver } from '../../src/sim/sector2050/milp';
import { createHash } from 'node:crypto';

const highsUrl = process.argv[2];
const loadHighs = (await import(highsUrl)).default;
const highs = await loadHighs();
const res: Resolver = async (lp, o) => {
  const t = performance.now(); const r = highs.solve(lp, o); const ms = performance.now() - t;
  const valores: Record<string, number> = {}; for (const [n, c] of Object.entries<any>(r.Columns ?? {})) if (c.Primal) valores[n] = c.Primal;
  return { Status: r.Status, ObjectiveValue: r.ObjectiveValue, valores, ms };
};
const out: string[] = [];
const log = (s: string) => { console.log(s); out.push(s); };

// 1. Instancia del §15.1
const e = sintetico(TAM_15_1);
let t = performance.now();
const m = construir(e);
const tb = performance.now() - t;
const lp = aLP(m, 'Maximize', terminosAdapt(m));
log(`instancia §15.1: ${m.vars.length} binarias x, ${m.grupos.length} grupos de cobertura (de ${e.matriz.cobertura.length} pares), ${m.fachadas.length} fachadas z, ${m.proyectos.length} proyectos e_p, ${m.holguras.length} holguras; ${m.filas.length} filas; LP ${(lp.length / 1e6).toFixed(2)} MB; construir ${tb.toFixed(0)} ms`);
const s1 = await res(lp, { mip_rel_gap: 0.01, time_limit: 60, output_flag: false, random_seed: 0 });
log(`max ADAPT directo (gap 1 %): ${s1.Status}, ${s1.ms.toFixed(0)} ms, obj ${s1.ObjectiveValue.toFixed(2)}`);
const h = await holgurasMin(m, res);
log(`holguras lexicográficas: hmin ${h.hmin.toFixed(4)} (${JSON.stringify(h.sol?.holguras)})`);
t = performance.now();
const fr = await frente(m, res);
log(`frente AUGMECON2: ${fr.planes.length} planes, ${fr.resoluciones} resoluciones, ${(fr.ms_total / 1000).toFixed(1)} s total, máx ${fr.ms_max.toFixed(0)} ms por resolución; ideal ${JSON.stringify(fr.ideal)} nadir ${JSON.stringify(fr.nadir)}`);
for (const p of fr.planes) log(`  plan: ADAPT ${p.adapt.toFixed(1)} MITIG ${p.mitig.toFixed(2)} costo ${p.costo.toFixed(1)} acciones ${p.elegidas.length} holg ${JSON.stringify(p.holguras)}`);

// Criterio 5: presupuesto comunal nunca excedido y suma de pedazos = total.
let ok5 = true;
for (const p of fr.planes) {
  for (const pd of e.pedazos) for (const tr of m.tramos) {
    const usado = p.elegidas.filter(x => x.tramo === tr.b).reduce((a, x) => { const c = e.candidatos.find(c => c.id === x.candidato_id)!; const v = m.vars.find(v => m.e.candidatos.length && v.b === x.tramo && v.rs === x.rs && [...e.candidatos].sort((a, b) => (a.id < b.id ? -1 : 1))[v.k].id === x.candidato_id)!; return a + v.costo * (c.paga.find(g => g.cut === pd.cut)?.frac ?? 0); }, 0);
    if (usado > presupuestoTramo(pd, tr) * (1 + 1e-6)) { ok5 = false; log(`  ✗ presupuesto ${pd.cut} tramo ${tr.b}: ${usado} > ${presupuestoTramo(pd, tr)}`); }
  }
  for (const k of ['adapt', 'mitig', 'capex_mclp', 'residentes_ruido'] as const) {
    const tot = (p.indicadores.total as any)[k] ?? 0; const s = e.pedazos.reduce((a, pd) => a + ((p.indicadores[pd.cut] as any)?.[k] ?? 0), 0);
    if (Math.abs(tot - s) > 1e-6 * Math.max(1, Math.abs(tot))) { ok5 = false; log(`  ✗ suma de pedazos ${k}: ${s} ≠ ${tot}`); }
  }
}
log(`criterio 5 (comunas): ${ok5 ? 'OK' : 'FALLA'}`);

// Criterio 6: ventanas 3, 4, 10, 25 con presupuesto anual constante; el óptimo de un solo objetivo no disminuye.
const chico = { ...TAM_15_1, sitios: 150, techos: 30, tramos: 30, grupos: 1200, fachadas: 80 };
let prev = -Infinity, ok6 = true;
for (const H of [3, 4, 10, 25]) {
  const eh = sintetico({ ...chico, H_ejec: H });
  const mh = construir(eh);
  const s = await maxAdapt(mh, res);
  log(`  H_ejec ${H}: tramos ${mh.tramos.length}, ${mh.vars.length} x, ADAPT ${s.adapt.toFixed(2)}, ${s.ms.toFixed(0)} ms, ${s.estado}`);
  if (s.adapt < prev * (1 - 0.011)) ok6 = false;   // tolerancia = gap 1 %
  prev = Math.max(prev, s.adapt);
}
log(`criterio 6 (horizontes 3/4/10/25 sin cambiar código, óptimo no decrece dentro del gap): ${ok6 ? 'OK' : 'FALLA'}`);

// Criterio 7: determinismo del LP y de la solución.
const h1 = createHash('sha256').update(aLP(construir(sintetico(TAM_15_1)), 'Maximize', terminosAdapt(m))).digest('hex');
const h2 = createHash('sha256').update(aLP(construir(sintetico(TAM_15_1)), 'Maximize', terminosAdapt(m))).digest('hex');
const sa = leer(m, await res(lp, { mip_rel_gap: 0.01, time_limit: 60, output_flag: false, random_seed: 0 }));
const sb = leer(m, await res(lp, { mip_rel_gap: 0.01, time_limit: 60, output_flag: false, random_seed: 0 }));
const igual = JSON.stringify(sa.elegidas) === JSON.stringify(sb.elegidas);
log(`criterio 7 (determinismo): LP idéntico ${h1 === h2 ? 'sí' : 'NO'} (${h1.slice(0, 12)}), solución idéntica ${igual ? 'sí' : 'NO'}`);

// IIS: restricciones duras incompatibles.
const inf = `Maximize\n obj: x + y\nSubject To\n a: x + y >= 3\n b: x + y <= 1\n c: x - y <= 5\nBinaries\n x y\nEnd`;
const mod = highs.createModel({ format: 'lp', data: inf });
try { mod.options.set({ output_flag: false }); mod.run(); const r = mod.getIis(); log(`IIS: expuesto (createModel().getIis()); filas en conflicto: ${[...r.rowIndex].map((i: number) => mod.getRowName(i)).join(', ')}`); }
catch (err) { log(`IIS: error ${err}`); } finally { mod.dispose(); }
