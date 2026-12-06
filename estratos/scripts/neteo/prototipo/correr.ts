// Uso: node scripts/neteo/prototipo/correr.ts [escena_base.json] ["restricciones en lenguaje natural"] [salida.json] [iter]
// Ejemplo: node scripts/neteo/prototipo/correr.ts data/neteo/escena_base_13101021005024.json "no cambiar calles, presupuesto 30.000 UF, agua < 800 m3" data/neteo/escena_resultado_A.json
import { readFileSync, writeFileSync } from 'node:fs';
import { parsearRestricciones } from './restricciones.ts';
import { preparar, mapElites, materializar, evaluar, genomaVacio, TECHOS, FACHADAS, SUELOS, type Genoma } from './motor.ts';

const [, , ent = 'data/neteo/escena_base_13101021005024.json', texto = 'no cambiar calles, presupuesto 30.000 UF, agua < 800 m3', sal = 'data/neteo/escena_resultado.json', it = '20000'] = process.argv;
const C = JSON.parse(readFileSync(new URL('./coeficientes_prototipo.json', import.meta.url), 'utf8'));
const escena = JSON.parse(readFileSync(ent, 'utf8'));
const R = parsearRestricciones(texto);
const t0 = performance.now();
const p = preparar(escena);
const t1 = performance.now();
// Sembrado tipo "concepto de arquitecto" (lo que propondría el LLM): techo biosolar + brise al norte + bosque de bolsillo
const concepto: Genoma = genomaVacio(p);
concepto.techo.forEach(x => { x.t = TECHOS.indexOf('biosolar'); x.f = 0.8; });
concepto.fachada.forEach(x => { x.t = FACHADAS.indexOf('brise_jardinera'); x.f = 0.3; });
concepto.suelo[SUELOS.indexOf('miyawaki')] = 0.4; concepto.suelo[SUELOS.indexOf('jardin_lluvia')] = 0.2;
concepto.calle = { arboles: 0.8, permeable: 0.5 };
const res = mapElites(p, R, C, { iter: Number(it), semilla: 7, semillas: [concepto] });
const t2 = performance.now();
const mejor = res.elites[0];
const base = evaluar(genomaVacio(p), p, C);
// alternativas diversas: la mejor de cada extremo del mapa (más vertical, más diversa) para que el usuario elija
const alt = [
  ['recomendada', mejor],
  ['mas_vertical', [...res.elites].sort((a, b) => b.m.gasto_vertical - a.m.gasto_vertical || b.fit - a.fit)[0]],
  ['mas_diversa', [...res.elites].sort((a, b) => b.m.shannon_habitats - a.m.shannon_habitats || b.fit - a.fit)[0]],
  ['mas_carbono', [...res.pareto].sort((a, b) => b.m.co2_neto_t_anio - a.m.co2_neto_t_anio)[0]],
] as const;
const resumen = (m: any) => ({ costo_uf: Math.round(m.costo_uf), co2_neto_t_anio: +m.co2_neto_t_anio.toFixed(1), kwh_pv_anio: Math.round(m.kwh_pv_anio),
  agua_retenida_m3: Math.round(m.retencion_m3_anio), riego_m3: Math.round(m.riego_m3_anio), deltaT_c: +m.deltaT_c.toFixed(2),
  habitats: m.n_habitats, especies_nativas: m.n_especies, shannon: +m.shannon_habitats.toFixed(2), gasto_vertical: +m.gasto_vertical.toFixed(2) });
const out = materializar(escena, p, mejor.g, mejor.m, C);
out.restricciones = R;
out.optimizacion = {
  metodo: 'MAP-Elites 8x8 (gasto vertical x diversidad de hábitats) + frente de Pareto (CO2, fresco, agua neta, Shannon)',
  evaluaciones: res.evals, celdas_llenas: res.elites.length, en_pareto: res.pareto.length, ms_preparar: +(t1 - t0).toFixed(1), ms_optimizar: +(t2 - t1).toFixed(0),
  historial: res.historial, linea_base: resumen(base),
  alternativas: alt.map(([n, e]) => ({ nombre: n, celda: e.celda, aptitud: +e.fit.toFixed(3), metricas: resumen(e.m),
    genoma_resumen: { techos: e.g.techo.reduce((acc: any, x) => { if (x.f > 0.02 && x.t > 0) acc[TECHOS[x.t]] = (acc[TECHOS[x.t]] ?? 0) + 1; return acc; }, {}),
      fachadas: e.g.fachada.reduce((acc: any, x) => { if (x.f > 0.02 && x.t > 0) acc[FACHADAS[x.t]] = (acc[FACHADAS[x.t]] ?? 0) + 1; return acc; }, {}),
      suelo: Object.fromEntries(SUELOS.map((s, k) => [s, +e.g.suelo[k].toFixed(2)])), calle: e.g.calle } })),
};
out.confianza = 'estimado: coeficientes simples de scripts/neteo/prototipo/coeficientes_prototipo.json; geometría medida (Overture + Censo 2024), alturas en su mayoría estimadas';
writeFileSync(sal, JSON.stringify(out));
console.log(JSON.stringify({ restricciones: R, prep: { edificios: p.edificios.length, area_manzana: p.areaManzana, area_libre: Math.round(p.areaLibre), medianeras: p.edificios.reduce((s, e) => s + e.aristas.filter(a => a.medianera).length, 0), aristas: p.edificios.reduce((s, e) => s + e.aristas.length, 0), calles_peatonales: p.callesPeatonales.map(c => c.nombre + ' ' + Math.round(c.largo) + 'm') }, optimizacion: { ...out.optimizacion, historial: undefined }, vegetacion: out.vegetacion.length, salida: sal }, null, 1));
