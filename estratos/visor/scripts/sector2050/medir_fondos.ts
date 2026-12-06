// Antes/después de los datos del doc 17 (G17): presupuesto que ve el optimizador, plan del frente y valor de los fondos. Uso:
//   node scripts/sector2050/correr.mjs medir_fondos.ts file://<highs.mjs> <entrada.json> <fondos.json> [utm_clp] [umbral_rs_utm]
// La entrada se vuelca con volcar_entrada.mjs (trae B_ref y Mant_ref de comunas.json); fondos.json se lee del disco.
import fs from 'node:fs';
import { construir, frente, navegar, valorFondos, PARAMS_DEF } from '../../src/sim/sector2050/milp';
import { crearMotorLocal } from '../../src/sim/sector2050/motor_highs';
const highs = await (await import(process.argv[2])).default();
const e = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const fj = JSON.parse(fs.readFileSync(process.argv[4], 'utf8'));
if (process.argv[5]) e.params = { ...(e.params ?? {}), utm_clp: +process.argv[5] };
if (process.argv[6]) e.params = { ...(e.params ?? {}), umbral_rs_utm: +process.argv[6] };
const motor = crearMotorLocal(highs);
const m = construir(e);
const fr = await frente(m, motor);
const ref = { adapt: (fr.ideal.adapt + fr.nadir.adapt) / 2, mitig: (fr.ideal.mitig + fr.nadir.mitig) / 2 };
const el = await navegar(m, motor, fr, ref);
const cands = new Map(e.candidatos.map((c: any) => [c.id, c]));
const porMedida: Record<string, number> = {};
for (const x of el.elegidas) { const c: any = cands.get(x.candidato_id); const k = c?.medida ?? c?.medida_id ?? '?'; porMedida[k] = (porMedida[k] ?? 0) + 1; }
const vf = await valorFondos(e, motor, fr, ref, fj.fondos, e.moneda?.uf_clp ?? 41474, el);
const p = { ...PARAMS_DEF, ...(e.params ?? {}) };
console.log(JSON.stringify({
  pedazos: e.pedazos.map((q: any) => ({ cut: q.cut, B_ref_mclp: q.B_ref, Mant_ref_mclp: q.Mant_ref, B_src: q.B_ref_attr?.src, inv_conf: q.entradas?.inversion_anual_ref_mclp?.conf, mant_conf: q.entradas?.mantencion_anual_ref_mclp?.conf })),
  umbral_rs: { utm: p.umbral_rs_utm, utm_clp: p.utm_clp, mclp: +(p.umbral_rs_utm * p.utm_clp / 1e6).toFixed(1) },
  frente: fr.planes.map(q => [Math.round(q.adapt), +q.mitig.toFixed(1), +q.costo.toFixed(1)]),
  plan: { adapt: Math.round(el.adapt), mitig: +el.mitig.toFixed(1), capex_mclp: +el.costo.toFixed(1), acciones: el.elegidas.length, por_medida: porMedida, utm: el.utm, activas: el.activas },
  fondos: vf.fondos.map(f => ({ id: f.id, p: f.p, monto_mclp: +f.monto_mclp.toFixed(1), acciones_fondo: f.si_gana.acciones_fondo, delta_adapt: Math.round(f.delta_adapt), delta_mitig: +f.delta_mitig.toFixed(1), nota: f.nota })),
  fondos_no_disponibles: (vf as any).no_disponibles ?? [],
}, null, 1));
