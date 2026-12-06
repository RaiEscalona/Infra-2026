// Medición del solver (doc 15 §A) sobre una EntradaMilp volcada de un corte real (volcar_entrada.mjs). Uso:
//   node scripts/sector2050/correr.mjs medir_real.ts file://<highs.mjs> <entrada.json>
import fs from 'node:fs';
import { construir, frente, navegar, resolverFinal, contrafactualRS, crearContrafactual } from '../../src/sim/sector2050/milp';
import { crearMotorLocal } from '../../src/sim/sector2050/motor_highs';
const highs = await (await import(process.argv[2])).default();
const e = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const motor = crearMotorLocal(highs);
let t = performance.now();
const m = construir(e);
const tb = performance.now() - t;
t = performance.now(); await motor.cargar(m.csr, m.clave); const tc = performance.now() - t;
const fr = await frente(m, motor);
const out: any = { x: m.vars.length, cols: m.csr.numCols, filas: m.csr.numRows, grupos: m.grupos.length, fachadas: m.fachadas.length, proyectos_utm: m.proyectos.length, construir_ms: Math.round(tb), cargar_ms: Math.round(tc),
  frente_s: +(fr.ms_total / 1000).toFixed(1), planes: fr.planes.length, registro: fr.registro, avisos: fr.avisos, ideal: fr.ideal, nadir: fr.nadir, puntos: fr.planes.map(p => [Math.round(p.adapt), +p.mitig.toFixed(1), p.gap === null ? null : +(p.gap * 100).toFixed(2)]) };
const el = process.argv[4] === 'solo_frente' ? undefined : fr.planes[0];
if (el) {
  t = performance.now(); const nv = await navegar(m, motor, fr, { adapt: (fr.ideal.adapt + fr.nadir.adapt) / 2, mitig: (fr.ideal.mitig + fr.nadir.mitig) / 2 }); out.navegar = { ms: Math.round(performance.now() - t), estado: nv.estado, gap: nv.gap };
  t = performance.now(); const sf = await resolverFinal(m, motor, fr, el); out.final_z_binaria = { ms: Math.round(performance.now() - t), estado: sf.estado, residentes_exactos: sf.indicadores.total.residentes_ruido, cota: el.indicadores.total.residentes_ruido_cota, mejora: sf !== el };
  const cf = crearContrafactual(m, motor, fr, el, 'run:medir');
  const algun = e.candidatos.find((c: any) => !el.elegidas.some(x => x.candidato_id === c.id))?.id;
  t = performance.now(); const r = algun ? await cf({ incluir: [algun] }) : null; out.contrafactual = { ms: Math.round(performance.now() - t), r };
  t = performance.now(); const rs = await contrafactualRS(e, motor, fr, el); out.rs = { ms: Math.round(performance.now() - t), n: rs.resultados.length, mejor: rs.mejor, aviso: rs.aviso };
}
console.log(JSON.stringify(out, null, 1));
