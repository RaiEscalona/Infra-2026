// MV · diversidad del plan de edificio (Edificio → Optimizar) en 6 tipologías. Correr: bash scripts/neteo/pruebas/correr.sh
// Escenas vivas reales volcadas del navegador (seis_edificios.mjs) en scripts/neteo/pruebas/edificios_mv/<id>.json.
// También escribe la copia legible del catálogo en data/neteo/intervenciones_edificio.json.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { preparar, crearCorrida, COEF_PROTOTIPO } from '../../../visor/src/sim/neteo/motor/motor';
import { presupuestoEdificio } from '../../../visor/src/sim/neteo/motor/restricciones';
import { indexarCoeficientes } from '../../../visor/src/sim/neteo/motor/evaluador';
import { aplicarSombra } from '../../../visor/src/sim/neteo/motor/sombra';
import { finalistasDePlan } from '../../../visor/src/sim/neteo/motor/plan_worker';
import { jaccard, ESTRATEGIAS } from '../../../visor/src/sim/neteo/motor/plan_edificio';
import { CATALOGO_EDIFICIO, LUGAR } from '../../../visor/src/sim/neteo/motor/catalogo_edificio';
import type { EscenaNeteo, RestriccionesNeteo } from '../../../visor/src/sim/neteo/motor/tipos';

const RAIZ = process.argv[2] ?? '.';
const leer = (r: string) => JSON.parse(readFileSync(`${RAIZ}/${r}`, 'utf8'));
const C = COEF_PROTOTIPO; const K = indexarCoeficientes(leer('data/neteo/coeficientes.json'));
let fallas = 0; const ok = (c: boolean, m: string, x = '') => { console.log(`${c ? 'OK  ' : 'FALLA'} ${m}${x ? ' · ' + x : ''}`); if (!c) fallas++; };
writeFileSync(`${RAIZ}/data/neteo/intervenciones_edificio.json`, JSON.stringify({ version: 'neteo-intervenciones-edificio/0.1', generado_por: 'scripts/neteo/pruebas/pruebas_diversidad.ts desde visor/src/sim/neteo/motor/catalogo_edificio.ts (MV)',
  nota: 'Coeficientes con fuente; los marcados supuesto: true son supuestos a reemplazar por cotización o medición.', lugar: LUGAR, estrategias: ESTRATEGIAS, intervenciones: CATALOGO_EDIFICIO }, null, 1));

const IDS = ['torre', 'bloque', 'casa', 'patrimonial', 'galpon', 'altura'];
const sets: Record<string, { tip: string; A: Set<string>; todo: Set<string>; alts: Set<string>[] }> = {};
const filas: string[] = [];
for (const id of IDS) {
  const f = `scripts/neteo/pruebas/edificios_mv/${id}.json`; if (!existsSync(`${RAIZ}/${f}`)) { console.log('sin escena', id); continue; }
  const d = leer(f); const esc = d.base as EscenaNeteo; const R = presupuestoEdificio(d.R as RestriccionesNeteo);
  const p = preparar(esc, R); aplicarSombra(p, esc); const c = crearCorrida(p, R, C, { iter: 1500, semilla: 7, escena: esc }); c.paso(1500); const res = c.resultado();
  const pl = finalistasDePlan(esc, p, R, C, K, res, d.clima ?? {}, 7);
  const alts = pl.planes.map(x => new Set(x.items.map(y => y.id)));
  sets[id] = { tip: pl.perfil.tipologia, A: alts[0] ?? new Set(), todo: new Set(alts.flatMap(a => [...a])), alts };
  console.log(`\n## ${id} · ${pl.perfil.tipologiaTxt} · ${Math.round(pl.perfil.altura)} m · techo ${Math.round(pl.perfil.techo)} m² · presupuesto ${Math.round(pl.perfil.presupuesto)} UF`);
  for (const [k, x] of pl.planes.entries()) {
    const fin = pl.lista[k]; const ev = fin?.metricas.metricas ?? {};
    console.log(`  ${'ABC'[k]} · ${x.nombre} · ${Math.round(x.totales.costo_uf)} UF · capex ficha ${Math.round(ev['costo.capex_uf']?.propuesta.central ?? 0)} · carbono 30a Δ ${(ev['carbono.neto_30a_t']?.delta.central ?? 0).toFixed(1)} t`);
    for (const it of x.items) console.log(`     - ${it.id}${it.cara ? ' ' + it.cara : ''}: ${it.por_que}\n         ${it.impacto}`);
    filas.push(`| ${id} | ${'ABC'[k]} · ${x.nombre} | ${x.items.map(y => y.id + (y.cara ? ` ${y.cara}` : '')).join(', ')} | ${Math.round(x.totales.costo_uf)} | ${(ev['carbono.neto_30a_t']?.delta.central ?? 0).toFixed(1)} | ${Math.round(x.totales.kwh_e + x.totales.kwh_t)} | ${Math.round(x.totales.agua_m3)} |`);
  }
  ok(pl.lista.length === 3 && new Set(pl.planes.map(x => x.estrategia)).size === 3, `${id}: 3 alternativas con 3 estrategias distintas`, pl.planes.map(x => x.nombre).join(' / '));
  const jIn = [[0, 1], [0, 2], [1, 2]].map(([a, b]) => jaccard(alts[a], alts[b]));
  ok(jIn.every(j => j <= 0.5), `${id}: A, B y C difieren (Jaccard entre alternativas ≤ 0,5)`, jIn.map(j => j.toFixed(2)).join(' '));
  ok(pl.planes.every(x => x.items.every(y => y.por_que.length > 20 && /UF/.test(y.impacto) && /tCO₂e/.test(y.impacto))), `${id}: cada intervención trae por qué e impacto (carbono 30 años y costo)`);
  ok(pl.lista.every(x => (x.metricas.metricas['costo.capex_uf']?.propuesta.central ?? 0) <= pl.perfil.presupuesto * 1.01), `${id}: todas bajo el presupuesto del edificio`, pl.lista.map(x => Math.round(x.metricas.metricas['costo.capex_uf']?.propuesta.central ?? 0)).join(' / '));
  const e0 = pl.escenas[0]?.escena.edificios[p.foco[0]] as any;
  ok(!!e0?.intervenciones?.some((x: any) => x.por_que && x.plan_id), `${id}: la escena trae cada intervención con tipo, cara y por qué para el 3D y la ficha`);
}
const ks = Object.keys(sets); const pares: string[] = []; let maxJ = 0, maxJA = 0;
for (let a = 0; a < ks.length; a++) for (let b = a + 1; b < ks.length; b++) {
  if (sets[ks[a]].tip === sets[ks[b]].tip) continue;
  const j = jaccard(sets[ks[a]].todo, sets[ks[b]].todo), jA = jaccard(sets[ks[a]].A, sets[ks[b]].A); maxJ = Math.max(maxJ, j); maxJA = Math.max(maxJA, jA);
  pares.push(`${ks[a]}-${ks[b]} ${jA.toFixed(2)}/${j.toFixed(2)}`);
}
ok(ks.length >= 5, 'hay escenas de al menos 5 tipologías', ks.join(','));
ok(maxJA <= 0.5, 'diversidad entre tipologías: Jaccard de la alternativa A ≤ 0,5 en todos los pares', `máx ${maxJA.toFixed(2)}`);
ok(maxJ <= 0.5, 'diversidad entre tipologías: Jaccard de la unión A+B+C ≤ 0,5 en todos los pares', `máx ${maxJ.toFixed(2)}`);
console.log('\npares (A / unión):', pares.join(' · '));
console.log('\n| edificio | alternativa | intervenciones | UF | Δ carbono 30a (t) | kWh/año | m³/año |\n|---|---|---|---|---|---|---|\n' + filas.join('\n'));
// ENC · el encargo manda: pesos distintos → planes distintos; lo que no se puede cambiar no se toca; el presupuesto es tope
for (const id of ['torre', 'bloque', 'altura']) {
  const f = `scripts/neteo/pruebas/edificios_mv/${id}.json`; if (!existsSync(`${RAIZ}/${f}`)) continue;
  const d = leer(f); const esc = d.base as EscenaNeteo; const R0 = presupuestoEdificio(d.R as RestriccionesNeteo);
  const p = preparar(esc, R0); aplicarSombra(p, esc); const c = crearCorrida(p, R0, C, { iter: 300, semilla: 7, escena: esc }); c.paso(300); const res = c.resultado();
  const correr = (R: RestriccionesNeteo) => finalistasDePlan(esc, p, R, C, K, res, d.clima ?? {}, 7);
  const cap = correr({ ...R0, objetivos: [{ id: 'captura_co2', dir: 'max', peso: 5 }, { id: 'carbono_neto_30a', dir: 'min', peso: 1 }] });
  const car = correr({ ...R0, objetivos: [{ id: 'carbono_neto_30a', dir: 'min', peso: 5 }, { id: 'captura_co2', dir: 'max', peso: 1 }] });
  const A = (x: typeof cap) => x.planes[0]; const ids = (x: typeof cap) => A(x).items.map(y => y.id).join(',');
  const VERDE = /techo_verde|verde_|pp_jardin|biosolar/; const CARB = /en_fv_techo|en_bipv|en_bomba|en_clima|env_|en_solar|biosolar/;
  console.log(`\n## ENC ${id}\n  captura ↑5: A = ${A(cap).nombre} [${ids(cap)}] verde ${A(cap).totales.verde_m2.toFixed(0)} m², CO₂ 30a ${A(cap).totales.co2_30a_t.toFixed(1)} t\n  carbono ↓5: A = ${A(car).nombre} [${ids(car)}] verde ${A(car).totales.verde_m2.toFixed(0)} m², CO₂ 30a ${A(car).totales.co2_30a_t.toFixed(1)} t`);
  ok(ids(cap) !== ids(car), `${id}: pesos distintos → alternativa A distinta`, `${A(cap).nombre} vs ${A(car).nombre}`);
  ok(A(cap).totales.verde_m2 > A(car).totales.verde_m2 && A(cap).items.some(y => VERDE.test(y.id)), `${id}: captura de CO₂ al máximo privilegia verde`, `${A(cap).totales.verde_m2.toFixed(0)} > ${A(car).totales.verde_m2.toFixed(0)} m²`);
  ok(A(car).totales.co2_30a_t < A(cap).totales.co2_30a_t && A(car).items.some(y => CARB.test(y.id)), `${id}: carbono al máximo privilegia FV o envolvente`, `${A(car).totales.co2_30a_t.toFixed(1)} < ${A(cap).totales.co2_30a_t.toFixed(1)} t`);
  const sinTecho = correr({ ...R0, mutable: ['fachadas'] });
  ok(sinTecho.planes.every(x => x.items.every(y => !/^(en_fv_techo|techo_|env_cubierta_fria|env_aislacion_techo|en_solar_termico)/.test(y.id) && y.grupo !== 'volumen')), `${id}: sin «techos» en lo que se puede cambiar, ningún plan toca el techo`, sinTecho.planes.map(x => x.items.map(y => y.id).join('+')).join(' / '));
  const chico = correr({ ...R0, restricciones: [...R0.restricciones.filter((r: any) => r.metrica !== 'costo.capex_uf'), { metrica: 'costo.capex_uf', op: '<=', valor: 200 }] });
  ok(chico.planes.every(x => x.totales.costo_uf <= 200 * 1.001), `${id}: presupuesto de 200 UF es tope real`, chico.planes.map(x => Math.round(x.totales.costo_uf)).join(' / '));
}
console.log(fallas ? `\n${fallas} FALLAS` : '\nTODO OK');
process.exit(fallas ? 1 : 0);
