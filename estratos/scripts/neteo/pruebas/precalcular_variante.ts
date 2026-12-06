// Precalcula una variante de restricciones de una escena: data/neteo/escenas/<id>/restricciones_<variante>.json →
// resultado_<variante>.json, con el mismo flujo que motor/worker.ts y el mismo formato que scripts/neteo/escenas/precalcular.mjs
// (más `frente_a_referencia`, el eje Acceso y un chequeo de diversidad). Uso: bash scripts/neteo/pruebas/variante.sh <id> <variante>
import { readFileSync, writeFileSync } from 'node:fs';
import * as M from '../../../visor/src/sim/neteo/motor/motor';
import { violaciones } from '../../../visor/src/sim/neteo/motor/restricciones';
import { evaluarCompleto, indexarCoeficientes, frenteAReferencia, regla102030 } from '../../../visor/src/sim/neteo/motor/evaluador';
import { aplicarSombra } from '../../../visor/src/sim/neteo/motor/sombra';
import { configurarAccesibilidad } from '../../../visor/src/sim/neteo/motor/accesibilidad';
import { registrarNormas } from '../../../visor/src/sim/neteo/motor/restricciones';
import { disponerPrograma } from '../../../visor/src/sim/neteo/motor/programa';
import { registrarViabilidad, viabilidadYNormas } from '../../../visor/src/sim/neteo/motor/viabilidad';

const [, , RAIZ, id, variante, it = '20000', sem = '7', sufBase = ''] = process.argv;   // sufBase: _predio2 → base_predio2.json
const dir = `${RAIZ}/data/neteo/escenas/${id}`;
const leer = (f: string) => JSON.parse(readFileSync(f, 'utf8'));
const escena = leer(`${dir}/base${sufBase}.json`); const R = leer(`${dir}/restricciones${variante ? '_' + variante : ''}.json`);
const K = indexarCoeficientes(leer(`${RAIZ}/data/neteo/coeficientes.json`)); configurarAccesibilidad(leer(`${RAIZ}/data/neteo/accesibilidad/reglas.json`));
registrarViabilidad(leer(`${RAIZ}/data/neteo/zeb/restricciones_viabilidad.json`), leer(`${RAIZ}/data/neteo/zeb/tramitacion_por_intervencion.json`)); registrarNormas(leer(`${RAIZ}/data/neteo/zeb/normas_zeb.json`));
if (/(^|\/)demo(\/|$)/.test(id) || /demo/.test(variante ?? '')) { console.error('data/neteo/escenas/m1-cerro-navia/demo/ está congelada: no se escribe ahí'); process.exit(3); }
M.registrarPrograma(disponerPrograma);
const C = M.COEF_PROTOTIPO; const iter = Number(it), semilla = Number(sem);
const t0 = performance.now();
const prep = M.preparar(escena, R); const avisos: string[] = [...aplicarSombra(prep, escena)];
const concepto = M.genomaVacio(prep);
concepto.techo.forEach(x => { x.t = M.TECHOS.indexOf('biosolar'); x.f = 0.8; });
concepto.fachada.forEach(x => { x.t = M.FACHADAS.indexOf('brise_jardinera'); x.f = 0.3; });
concepto.suelo[M.SUELOS.indexOf('miyawaki')] = 0.4; concepto.suelo[M.SUELOS.indexOf('jardin_lluvia')] = 0.2;
concepto.calle = { arboles: 0.8, permeable: 0.5 };
// El sustituto usa los coeficientes de riego del prototipo y el evaluador el modelo ET0 × Ks / eficiencia (M2). Si la recomendada
// excede el límite de riego medido por el evaluador, se ajusta el límite del sustituto en esa proporción y se vuelve a correr (≤ 3 veces),
// para que la cifra que se muestra cumpla el límite pedido.
const limRiego = R.restricciones.find((x: any) => x.metrica === 'agua.riego_verano_m3' && x.op === '<=');
let c: ReturnType<typeof M.crearCorrida> = M.crearCorrida(prep, R, C, { iter, semilla, semillas: [concepto], escena }); while (!c.hecha()) c.paso(2000);
let res = c.resultado();
for (let k = 0; limRiego && res.elites.length && k < 6; k++) {
  const e = res.elites[0]; const esc0 = M.materializar(escena, prep, e.g, e.m, C);
  const rv = (evaluarCompleto(esc0, escena, prep, e, K, C, { muestras: 1, semilla }) as any).metricas['agua.riego_verano_m3']?.propuesta.central ?? 0;
  const objetivo = (R as any).__limite_original ?? limRiego.valor; (R as any).__limite_original = objetivo;
  if (rv <= objetivo) break;
  limRiego.valor = limRiego.valor * (k === 0 ? Math.sqrt(objetivo / rv) : (objetivo / rv) * 0.98); console.log(`  riego evaluador ${Math.round(rv)} → límite sustituto ${Math.round(limRiego.valor)}`);
  avisos.push(`riego del evaluador ${Math.round(rv)} m³ > ${objetivo} m³: límite del sustituto ajustado a ${Math.round(limRiego.valor)} m³ y se volvió a optimizar`);
  c = M.crearCorrida(prep, R, C, { iter, semilla, semillas: [concepto], escena }); while (!c.hecha()) c.paso(2000); res = c.resultado();
}
if ((R as any).__limite_original != null) { limRiego.valor = (R as any).__limite_original; delete (R as any).__limite_original; }
if (!res.elites.length) { console.error('ninguna propuesta cumple:', c.motivos().slice(0, 5)); process.exit(2); }
if (c.descartadas) avisos.push(`${c.descartadas} de ${c.evals} propuestas descartadas por restricciones duras (${c.motivos().slice(0, 2).map(([m]) => m).join('; ')})`);
const fin = M.elegirFinalistas(res, 5);
avisos.push(...(res.avisos ?? []));
// alternativa "la que más transforma" (pedido de Jean): segunda corrida corta con el objetivo opcional de transformación visible
// dominante, bajo las MISMAS restricciones duras; entra si más del 50 % de los techos aptos y de las fachadas a la calle cambian.
const tf = (e: any) => Math.min(e.mp['transformacion.techos_frac'], e.mp['transformacion.fachadas_frac']);
const ft = fin.filter(f => tf(f.e) > 0.5).sort((a, b) => tf(b.e) - tf(a.e))[0];
let transformacion: any = ft ? { finalista: ft.nombre, techos: ft.e.mp['transformacion.techos_frac'], fachadas: ft.e.mp['transformacion.fachadas_frac'], capex_uf: ft.e.mp['costo.capex_uf'] } : { mejor_min_techos_fachadas: Math.max(...res.elites.map(tf)) };
if (!fin.some(f => tf(f.e) > 0.5)) {
  const R2 = structuredClone(R); R2.objetivos = [{ id: 'transformacion', dir: 'max', peso: 3 }, { id: 'calor', dir: 'min', peso: 1 }, ...(R.objetivos.some((o: any) => o.id === 'acceso') ? [{ id: 'acceso', dir: 'max', peso: 1 }] : [])];
  const c2 = M.crearCorrida(prep, R2, C, { iter: 10000, semilla: semilla + 1, semillas: [concepto], escena }); while (!c2.hecha()) c2.paso(2000);
  const r2 = c2.resultado(); const mejor = [...r2.elites].sort((a, b) => tf(b) - tf(a))[0];
  transformacion = { mejor_min_techos_fachadas: mejor ? tf(mejor) : 0, techos: mejor?.mp['transformacion.techos_frac'], fachadas: mejor?.mp['transformacion.fachadas_frac'], capex_uf: mejor?.mp['costo.capex_uf'] };
  const extra = [...(r2.transformadoras ?? []), ...(res.transformadoras ?? [])].filter(e => tf(e) > 0.5).sort((a, b) => b.fit - a.fit)[0];
  if (extra && (!mejor || tf(mejor) <= 0.5)) { const e = { ...extra, fit: M.aptitud(extra.mp, c.objs, c.N) }; fin.push({ nombre: 'transformadora', etiqueta: 'La que más transforma', e }); transformacion = { mejor_min_techos_fachadas: tf(extra), techos: extra.mp['transformacion.techos_frac'], fachadas: extra.mp['transformacion.fachadas_frac'], capex_uf: extra.mp['costo.capex_uf'] }; }
  else if (mejor && tf(mejor) > 0.5) { const e = { ...mejor, fit: M.aptitud(mejor.mp, c.objs, c.N) }; fin.push({ nombre: 'transformadora', etiqueta: 'La que más transforma', e }); }
  else {
    // cuánto costaría como mínimo (techo verde en el 51 % de los techos aptos y trepadoras en el 51 % de las fachadas, sin nada más)
    const g = M.genomaVacio(prep); prep.edificios.forEach((e, i) => { g.techo[i] = { t: M.TECHOS.indexOf(e.aptoVerde ? 'techo_verde_nativo' : 'ninguno'), f: 0.51 }; g.fachada[i] = { t: M.FACHADAS.indexOf('enredadera_cables'), f: 0.51 }; });
    const mm = M.evaluar(g, prep, C); const X = res.refs.X?.['costo.capex_uf'];
    transformacion.motivo = `con estas restricciones duras ninguna propuesta cambia más del 50 % de los techos aptos y de las fachadas a la calle: solo la envolvente (techo verde + trepadoras en el 51 %) cuesta ≈ ${Math.round(mm.costo_uf)} UF${X ? ` (${(mm.costo_uf / X).toFixed(1)} × la referencia)` : ''} y riega ≈ ${Math.round(mm.riego_m3_anio)} m³ en verano`;
    transformacion.costo_minimo_uf = Math.round(mm.costo_uf);
  }
}
const tipologias = (esc: any) => { const s = new Set<string>(); for (const e of esc.edificios) for (const i of e.intervenciones ?? []) if (i.elemento !== 'programa') s.add(i.tipo); for (const x of esc.superficies ?? []) if (!x.existente) s.add(x.tipo); for (const v of esc.vegetacion ?? []) if (!v.existente && v.tipo === 'arbol_calle') s.add('arbol_calle'); for (const o of esc.obras_acceso ?? []) s.add(o.tipologia); return [...s]; };
const finalistas = fin.map(f => {
  const esc = M.materializar(escena, prep, f.e.g, f.e.m, C);
  const metricas: any = evaluarCompleto(esc, escena, prep, f.e, K, C, { muestras: 200, semilla });
  metricas.frente_a_referencia = frenteAReferencia(f.e.mp['costo.capex_uf'], res.refs);
  const tip = tipologias(esc); const r10 = regla102030((esc.vegetacion ?? []).filter((v: any) => !v.existente && v.especie).map((v: any) => v.especie));
  const vn = viabilidadYNormas(esc, R, C.techos as any);
  return { nombre: f.nombre, etiqueta: f.etiqueta, celda: f.e.celda, aptitud: f.e.fit, sustituto: f.e.mp, metricas,
    cumple: violaciones(f.e.mp, R, res.refs, 1e-3).length === 0 && vn.cumpleNormas, avisos: [...(metricas.avisos ?? []), ...vn.avisos], viabilidad: vn.viabilidad, normas: vn.normas, diversidad: { tipologias: tip, n_tipologias: tip.length, regla_102030: r10 }, escena: esc };
});
const out = { version: 'neteo-resultado/0.1', escena: id, variante, restricciones: R, no_cabe_en_X: R.no_cabe_en_X, generado: new Date().toISOString(), semilla, iter, evals: res.evals,
  ms: Math.round(performance.now() - t0), referencias: res.refs, descartadas: res.descartadas, avisos, pareto: res.pareto.map(e => e.celda),
  transformacion, mapa: [...c.archivo.values()].map(e => ({ celda: e.celda, aptitud: e.fit, m: M.resumen(e.mp) })), evaluador_completo: true, finalistas };
writeFileSync(`${dir}/resultado${variante ? '_' + variante : ''}.json`, JSON.stringify(out));
console.log(`${id}/${variante}: ${res.evals} evaluaciones, ${out.ms} ms`);
for (const f of finalistas) {
  const m = f.metricas.metricas; const g = (k: string) => m[k] ? `${m[k].base.central}→${m[k].propuesta.central}` : '-';
  console.log(` ${f.nombre}: capex ${Math.round(f.sustituto['costo.capex_uf'])} UF (${f.metricas.frente_a_referencia?.veces ?? '?'}× X), cumple ${f.cumple}; tipologías ${f.diversidad.n_tipologias} [${f.diversidad.tipologias.join(', ')}]; 10-20-30 ${f.diversidad.regla_102030.cumple} (esp ${Math.round(f.diversidad.regla_102030.maxEspecie * 100)} %, gén ${Math.round(f.diversidad.regla_102030.maxGenero * 100)} %); acceso.personas ${g('acceso.personas')}; demanda ${g('acceso.demanda')}; ruta ${g('acceso.ruta_continua_m')} m; sombra vereda ${g('calor.sombra_vereda_frac')}; ΔUTCI ${m['calor.utci_vereda_c']?.delta.central}; neto30 ${m['carbono.neto_30a_t']?.delta.central}; riego ${m['agua.riego_verano_m3']?.propuesta.central}; BAF ${g('biodiversidad.baf')}; ${f.metricas.acceso?.regla_simple.texto ?? ''}; transf techos ${Math.round(f.sustituto['transformacion.techos_frac'] * 100)} % fachadas ${Math.round(f.sustituto['transformacion.fachadas_frac'] * 100)} % índice ${f.sustituto['transformacion.indice'].toFixed(2)}; rutas ${f.metricas.acceso?.paquetes_completos.filter((x: string) => x.startsWith('p_escena')).join(',')}`);
}
