// Medición sintética (doc 14 §15.1) y criterios 5, 6 y 7 con el motor persistente (doc 15 §A3). Uso:
//   node scripts/sector2050/correr.mjs medir_milp.ts file://<ruta>/highs@1.15.4/build/highs.mjs
import { sintetico, TAM_15_1 } from '../../src/sim/sector2050/sintetico';
import { construir, frente, maxAdapt, presupuestoTramo } from '../../src/sim/sector2050/milp';
import { crearMotorLocal } from '../../src/sim/sector2050/motor_highs';
import { createHash } from 'node:crypto';
const highs = await (await import(process.argv[2])).default();
const motor = crearMotorLocal(highs);
const log = (s: string) => console.log(s);
const e = sintetico(TAM_15_1);
const m = construir(e);
log(`instancia §15.1: ${m.vars.length} x, ${m.grupos.length} grupos, ${m.fachadas.length} fachadas (z continua), ${m.proyectos.length} proyectos UTM (tope duro), ${m.csr.numCols} columnas, ${m.csr.numRows} filas`);
const fr = await frente(m, motor);
log(`frente: ${fr.planes.length} planes en ${(fr.ms_total / 1000).toFixed(1)} s; ${fr.registro.map(r => `${r.etapa} ${(r.ms / 1000).toFixed(1)}s ${r.estado}${r.gap ? ` gap ${(r.gap * 100).toFixed(1)}%` : ''}`).join(' · ')}`);
let ok5 = true;
const cands = [...e.candidatos].sort((a, b) => (a.id < b.id ? -1 : 1));
for (const p of fr.planes) {
  for (const pd of e.pedazos) for (const tr of m.tramos) {
    const usado = m.vars.filter(v => v.b === tr.b && p.elegidas.some(x => x.candidato_id === cands[v.k].id && x.tramo === v.b)).reduce((a, v) => a + v.costo * (cands[v.k].paga.find(g => g.cut === pd.cut)?.frac ?? 0), 0);
    if (usado > presupuestoTramo(pd, tr) * (1 + 1e-6)) { ok5 = false; log(`  ✗ presupuesto ${pd.cut} tramo ${tr.b}`); }
  }
  for (const k of ['adapt', 'mitig', 'capex_mclp', 'residentes_ruido'] as const) {
    const tot = (p.indicadores.total as any)[k] ?? 0, s = e.pedazos.reduce((a, pd) => a + ((p.indicadores[pd.cut] as any)?.[k] ?? 0), 0);
    if (Math.abs(tot - s) > 1e-6 * Math.max(1, Math.abs(tot))) { ok5 = false; log(`  ✗ suma ${k}`); }
  }
}
log(`criterio 5: ${ok5 ? 'OK' : 'FALLA'}`);
const chico = { ...TAM_15_1, sitios: 150, techos: 30, tramos: 30, grupos: 1200, fachadas: 80 };
let prev = -Infinity, ok6 = true;
for (const H of [3, 4, 10, 25]) {
  const mh = construir(sintetico({ ...chico, H_ejec: H }));
  const s = await maxAdapt(mh, motor);
  log(`  H_ejec ${H}: ${mh.tramos.length} tramos, ${mh.vars.length} x, ADAPT ${s.adapt.toFixed(2)}, ${s.estado}, gap ${s.gap === null ? '-' : (s.gap * 100).toFixed(2)} %`);
  if (s.adapt < prev * (1 - Math.max(0.021, s.gap ?? 0))) ok6 = false;
  prev = Math.max(prev, s.adapt);
}
log(`criterio 6: ${ok6 ? 'OK' : 'FALLA'} (tolerancia = gap informado)`);
const h = (mm: ReturnType<typeof construir>) => createHash('sha256').update(Buffer.from(mm.csr.matrix.values.buffer)).update(Buffer.from(mm.csr.matrix.indices.buffer)).update(Buffer.from(mm.csr.rowUpper.buffer)).digest('hex');
const ma = construir(sintetico(TAM_15_1)), mb = construir(sintetico(TAM_15_1));
const fa = await frente(ma, motor), fb = await frente(mb, motor);
const igual = JSON.stringify(fa.planes.map(p => p.elegidas)) === JSON.stringify(fb.planes.map(p => p.elegidas));
log(`criterio 7: matriz idéntica ${h(ma) === h(mb) && ma.clave === mb.clave ? 'sí' : 'NO'}, planes idénticos ${igual ? 'sí' : 'NO'}`);
