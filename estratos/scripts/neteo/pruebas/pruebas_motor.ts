// Pruebas del motor NETEO (M1 y M2). Correr: bash scripts/neteo/pruebas/correr.sh
// (empaqueta con el esbuild de visor/node_modules y ejecuta en Node; sale con código ≠ 0 si alguna falla).
import { readFileSync } from 'node:fs';
import { intervenidos, intervieneFoco, preparar, crearCorrida, mapElites, materializar, evaluar, genomaVacio, plano, aptitud, elegirFinalistas, COEF_PROTOTIPO, TECHOS, FACHADAS, SUELOS, type Genoma } from '../../../visor/src/sim/neteo/motor/motor';
import { presupuestoEdificio, TEXTO_EDIFICIO, parsearRestricciones, OBJETIVOS_PROTOTIPO, violaciones, cota } from '../../../visor/src/sim/neteo/motor/restricciones';
import { evaluarCompleto, indexarCoeficientes, creditoRed30, feRed } from '../../../visor/src/sim/neteo/motor/evaluador';
import { cargaTechoMax, restriccionesPorDefecto, chequearNormas, registrarNormas, quitarEnHumedales } from '../../../visor/src/sim/neteo/motor/restricciones';
import { registrarViabilidad, viabilidadDe, viabilidadYNormas } from '../../../visor/src/sim/neteo/motor/viabilidad';
import { aplicarSombra, factorSombraTecho, lonlatDe } from '../../../visor/src/sim/neteo/motor/sombra';
import { indexar } from '../../../visor/src/sim/cielo-comun/calc';
import { disponerPrograma } from '../../../visor/src/sim/neteo/motor/programa';
import { registrarPrograma } from '../../../visor/src/sim/neteo/motor/motor';
import { comparacionReglaSimple, evaluarBits, paquetesEstimados, registrarPaquetesDeEscena } from '../../../visor/src/sim/neteo/motor/acceso';
import { ubicarArbol, configurarAccesibilidad, contarEmpeorados } from '../../../visor/src/sim/neteo/motor/accesibilidad';
import type { EscenaNeteo, RestriccionesNeteo } from '../../../visor/src/sim/neteo/motor/tipos';

const RAIZ = process.argv[2] ?? '.';
registrarPrograma(disponerPrograma);
const leer = (r: string) => JSON.parse(readFileSync(`${RAIZ}/${r}`, 'utf8'));
const C = COEF_PROTOTIPO;
const K = indexarCoeficientes(leer('data/neteo/coeficientes.json'));
const escena: EscenaNeteo = leer('data/neteo/escena_base_13101021005024.json');
const refA = leer('data/neteo/escena_resultado_A.json');
let fallas = 0; const ok = (cond: boolean, msg: string, extra = '') => { console.log(`${cond ? 'OK  ' : 'FALLA'} ${msg}${extra ? ' · ' + extra : ''}`); if (!cond) fallas++; };
const concepto = (p: ReturnType<typeof preparar>): Genoma => { const g = genomaVacio(p); g.techo.forEach(x => { x.t = TECHOS.indexOf('biosolar'); x.f = 0.8; }); g.fachada.forEach(x => { x.t = FACHADAS.indexOf('brise_jardinera'); x.f = 0.3; }); g.suelo[SUELOS.indexOf('miyawaki')] = 0.4; g.suelo[SUELOS.indexOf('jardin_lluvia')] = 0.2; g.calle = { arboles: 0.8, permeable: 0.5 }; return g; };

// ---------- M1.1: reproduce el prototipo (escena_resultado_A) con la misma semilla ----------
{
  const R = parsearRestricciones('no cambiar calles, presupuesto 30.000 UF, agua < 800 m3', 'reestructurar');
  R.objetivos = OBJETIVOS_PROTOTIPO.map(o => ({ ...o }));
  R.carga_techo_max_kg_m2 = 150; R.carga_con_calculo = true;   // el prototipo suponía 150 kg/m²; desde ZEB-C eso exige cálculo estructural
  const p = preparar(escena, R);
  const t0 = performance.now();
  const res = mapElites(p, R, C, { iter: 20000, semilla: 7, semillas: [concepto(p)], escena });
  const ms = performance.now() - t0;
  const m = res.elites[0].m as any; const a = refA.metricas;
  const claves = ['costo_uf', 'co2_neto_t_anio', 'kwh_pv_anio', 'retencion_m3_anio', 'riego_m3_anio', 'fraccion_fresca', 'shannon_habitats', 'gasto_vertical'];
  const difs = claves.map(k => Math.abs(m[k] - a[k]) / Math.max(1e-9, Math.abs(a[k])));
  ok(res.evals >= 20000, `≥ 20.000 evaluaciones`, `${res.evals} en ${Math.round(ms)} ms (Node)`);
  ok(ms <= 4000, 'corrida ≤ 4 s', `${Math.round(ms)} ms`);
  ok(Math.max(...difs) <= 0.01, 'métricas de la recomendada = escena_resultado_A ± 1 %', claves.map((k, i) => `${k} ${(difs[i] * 100).toFixed(2)}%`).join(', '));
  ok(res.elites.length === refA.optimizacion.celdas_llenas, 'mismas celdas llenas que el prototipo', `${res.elites.length} vs ${refA.optimizacion.celdas_llenas}`);
  ok(res.elites.every(e => e.m.costo_uf <= 30000 * 1.0001 && e.m.riego_m3_anio <= 800 * 1.0001), 'todas las élites respetan presupuesto y agua');
}

// ---------- M1.2: "mismo presupuesto que repavimentar" → CAPEX = X ± 2 % o se descarta ----------
{
  const R = parsearRestricciones('solo fachadas y techos, sin tocar calles, con el mismo presupuesto que repavimentar las veredas igual que antes', 'reestructurar');
  ok(R.mutable.join(',') === 'fachadas,techos', 'parser: "solo fachadas y techos" → mutable', R.mutable.join(','));
  const rx = R.restricciones.find(x => 'relativo_a' in x);
  ok(!!rx && (rx as any).op === '==' && (rx as any).tol === 0.02, 'parser: igualdad relativa a X con tol 2 %');
  const p = preparar(escena, R);
  const c = crearCorrida(p, R, C, { iter: 8000, semilla: 3, semillas: [concepto(p)], escena }); c.paso(8000);
  const res = c.resultado(); const X = res.refs.X['costo.capex_uf'];
  const fin = elegirFinalistas(res, 5);
  const enBanda = fin.every(f => Math.abs(f.e.m.costo_uf - X) <= X * 0.02 + 1e-6);
  ok(fin.length > 0 && enBanda, 'todas las finalistas con CAPEX = X ± 2 %', `X = ${Math.round(X)} UF (vereda ${Math.round(res.refs.X['vereda.m2'])} m²); finalistas ${fin.map(f => Math.round(f.e.m.costo_uf)).join(', ')}; descartadas ${c.descartadas}/${c.evals}`);
  ok(res.elites.every(e => e.g.calle.arboles === 0 && e.g.suelo.every(s => s === 0)), 'sin calles ni suelo (fijos)');
  // X inalcanzable → se descarta y se informa
  const R2: RestriccionesNeteo = { ...structuredClone(R), referencias: { X: { tipo: 'repavimentar', valores: { 'costo.capex_uf': 1e9 } } } };
  const c2 = crearCorrida(p, R2, C, { iter: 500, semilla: 3, escena }); c2.paso(500);
  ok(c2.archivo.size === 0 && c2.descartadas > 0, 'X inalcanzable: todas descartadas con aviso', c2.motivos()[0]?.[0] ?? '');
}

// ---------- M1.3: cambiar `dir` invierte el orden en el ranking ----------
{
  const R = parsearRestricciones('no cambiar calles, presupuesto 30.000 UF', 'reestructurar');
  R.objetivos = [{ id: 'calor', dir: 'min', peso: 1 }];
  const p = preparar(escena, R);
  const c = crearCorrida(p, R, C, { iter: 3000, semilla: 5, escena }); c.paso(3000);
  const el = [...c.archivo.values()];
  const fmin = el.map(e => aptitud(e.mp, [{ id: 'calor', dir: 'min', peso: 1 }], c.N));
  const fmax = el.map(e => aptitud(e.mp, [{ id: 'calor', dir: 'max', peso: 1 }], c.N));
  const ordMin = el.map((_, i) => i).sort((a, b) => fmin[b] - fmin[a]); const ordMax = el.map((_, i) => i).sort((a, b) => fmax[b] - fmax[a]);
  const inv = ordMin.every((v, i) => fmin[v] === fmin[ordMax[ordMax.length - 1 - i]]);
  ok(inv, 'dir min ↔ max invierte el ranking de las élites', `${el.length} élites`);
  const R2 = structuredClone(R); R2.objetivos = [{ id: 'calor', dir: 'max', peso: 1 }];
  const best = (RR: RestriccionesNeteo) => mapElites(p, RR, C, { iter: 3000, semilla: 5, escena }).elites[0].m.deltaT_c;
  const a = best(R), b = best(R2);
  ok(a < b, 'optimizar "calor min" enfría más que "calor max"', `ΔT ${a.toFixed(3)} vs ${b.toFixed(3)}`);
}

// ---------- M2.1: factor de sombra — techo con una torre al norte < 0,6 ----------
{
  const sq = (x: number, y: number, s: number) => [x - s, y - s, x + s, y - s, x + s, y + s, x - s, y + s, x - s, y - s];
  // torre de 60 m (bloque de 40 × 20 m) a 4 m al norte de un techo de 6 m de 16 × 16 m
  const rect = (x0: number, y0: number, x1: number, y1: number) => [x0, y0, x1, y0, x1, y1, x0, y1, x0, y0];
  const ix = indexar([{ xy: sq(0, 0, 8), h: 6, id: 0 }, { xy: rect(-20, 12, 20, 32), h: 60, id: 1 }]);
  const ixSolo = indexar([{ xy: sq(0, 0, 8), h: 6, id: 0 }]);
  const [lon, lat] = [-70.65, -33.45];
  const f = factorSombraTecho(ix, [0, 0], 6, 0, lon, lat), f0 = factorSombraTecho(ixSolo, [0, 0], 6, 0, lon, lat);
  ok(f.factor < 0.6, 'techo con torre de 60 m × 40 m a 4 m al norte: factor < 0,6', `factor ${f.factor.toFixed(2)} (directa ${f.directa.toFixed(2)}, SVF ${f.svf.toFixed(2)}); sin torre ${f0.factor.toFixed(2)}`);
  ok(f0.factor > 0.95, 'techo despejado: factor ≈ 1');
  const ll = lonlatDe(escena); ok(Math.abs(ll[0] + 70.65) < 0.1 && Math.abs(ll[1] + 33.44) < 0.1, 'UTM → lon/lat del origen', ll.map(x => x.toFixed(4)).join(', '));
}

// ---------- M2.2: red decreciente < 0,5 × red fija ----------
{
  const fe24 = K.fe_sen_2024.valor, fe50 = K.fe_sen_2050.valor;
  const dec = creditoRed30(1e6, fe24, fe50, true), fija = creditoRed30(1e6, fe24, fe50, false);
  ok(dec < 0.5 * fija, 'CO₂ evitado a 30 años con red decreciente < 0,5 × red fija', `${dec.toFixed(0)} vs ${fija.toFixed(0)} t por GWh/año (razón ${(dec / fija).toFixed(2)})`);
}

// ---------- M2.3: evaluador completo — p10–p90 y confianza en todas; caso B "solo fachadas" no netea ----------
for (const [nombre, texto] of [['A', 'no cambiar calles, presupuesto 30.000 UF, agua < 800 m3'], ['B', 'no tocar edificios, solo fachadas, presupuesto 2.000 UF']] as const) {
  const R = parsearRestricciones(texto, 'reestructurar'); R.objetivos = OBJETIVOS_PROTOTIPO.map(o => ({ ...o }));
  const p = preparar(escena, R); const avS = aplicarSombra(p, escena);
  const res = mapElites(p, R, C, { iter: 5000, semilla: 7, semillas: nombre === 'A' ? [concepto(p)] : [], escena });
  const e = res.elites[0]; const esc = materializar(escena, p, e.g, e.m, C);
  const t0 = performance.now(); const ev = evaluarCompleto(esc, escena, p, e, K, C, { muestras: 200, semilla: 7 }); const ms = performance.now() - t0;
  const ms_ = Object.values(ev.metricas);
  const malas = ms_.filter(m => !(m.confianza && Number.isFinite(m.delta.p10) && Number.isFinite(m.delta.p90) && m.delta.p10 <= m.delta.central + 1e-9 + Math.abs(m.delta.central) * 0.02 && m.delta.p90 >= m.delta.central - 1e-9 - Math.abs(m.delta.central) * 0.02 && m.fuentes.length > 0));
  const completas = malas.length === 0;
  ok(completas, `caso ${nombre}: todas las métricas con p10–p90, confianza y fuente`, `${ms_.length} métricas, Monte Carlo N=200 en ${Math.round(ms)} ms; ${avS[0] ?? ''}${malas.length ? ' · fuera: ' + malas.map(m => `${m.id} ${m.delta.p10}/${m.delta.central}/${m.delta.p90}`).join('; ') : ''}`);
  const n = ev.metricas['carbono.neto_30a_t'];
  console.log(`      ${nombre}: carbono neto 30a Δ ${n.delta.central} [${n.delta.p10}, ${n.delta.p90}] tCO2e (${n.confianza}); PV ${ev.metricas['energia.pv_kwh_anio']?.propuesta.central} kWh/año (sustituto sin sombra ${Math.round(e.m.kwh_pv_anio)}); escorrentía inv ${ev.metricas['agua.escorrentia_invierno_m3'].delta.central} m3; riego ver ${ev.metricas['agua.riego_verano_m3'].delta.central} m3; BAF ${ev.metricas['biodiversidad.baf'].propuesta.central}; sombra vereda ${ev.metricas['calor.sombra_vereda_frac'].base.central}→${ev.metricas['calor.sombra_vereda_frac'].propuesta.central}; ΔUTCI ${ev.metricas['calor.utci_vereda_c'].delta.central} °C; año neteo ${ev.carbono.anioNeteo?.central ?? 'no'}`);
  if (nombre === 'B') ok(ev.veredicto?.netea === false && ev.avisos.some(a => a.startsWith('no netea')), 'caso B: "solo fachadas no netea"', ev.avisos[0]);
  else ok(n.delta.p90 < 0, 'caso A: carbono neto 30a < 0 en todo el rango', ev.veredicto?.netea ? 'netea' : ev.avisos[0]);
  // la inversión va exacta y redondeada hacia abajo (F7/V2 9b: a 2 cifras 3.451 se leía 3.500, sobre el tope)
  ok(Object.values(ev.metricas).every(m => { if (m.id === 'costo.capex_uf') return Number.isInteger(m.propuesta.central) && Number.isInteger(m.delta.central); const s = (x: number) => x === 0 || String(Math.abs(x)).replace(/^0\.0*/, '').replace('.', '').replace(/0+$/, '').length <= 2; return s(m.delta.central) && s(m.propuesta.central); }), `caso ${nombre}: cifras a 2 significativas (inversión exacta, hacia abajo)`);
}
// ---------- m1 Cerro Navia (escena de B): 6 parcelas, árboles existentes conservados, X ± 2 % ----------
{
  const esc1: EscenaNeteo = leer('data/neteo/escenas/m1-cerro-navia/base.json');
  const R = leer('data/neteo/escenas/m1-cerro-navia/restricciones.json') as RestriccionesNeteo;
  const p = preparar(esc1, R); aplicarSombra(p, esc1);
  const suma = esc1.parcelas.reduce((s, x) => s + x.area_m2, 0);
  ok(Math.abs(p.areaManzana - suma) < 1e-6, 'm1: usa las 6 parcelas', `${esc1.parcelas.length} parcelas, ${Math.round(suma)} m², libre ${Math.round(p.areaLibre)} m²`);
  const t0 = performance.now(); const c = crearCorrida(p, R, C, { iter: 20000, semilla: 7, escena: esc1 }); c.paso(20000); const res = c.resultado();
  const fin = elegirFinalistas(res, 4); const X = res.refs.X['costo.capex_uf'];
  ok(fin.every(f => Math.abs(f.e.m.costo_uf - X) <= X * 0.02 + 1e-6), 'm1: finalistas con CAPEX = X ± 2 %', `X ${X} UF; ${fin.map(f => Math.round(f.e.m.costo_uf)).join(', ')}; ${Math.round(performance.now() - t0)} ms`);
  const e = fin[0].e; const m = materializar(esc1, p, e.g, e.m, C);
  const nEx = (esc1.vegetacion ?? []).filter(v => v.existente).length;
  ok(m.vegetacion!.filter(v => v.existente).length === nEx, 'm1: se conservan los árboles existentes', `${nEx}`);
  const ev = evaluarCompleto(m, esc1, p, e, K, C, { muestras: 200, semilla: 7 });
  const sb = ev.metricas['calor.sombra_vereda_frac'], ut = ev.metricas['calor.utci_vereda_c'];
  ok(sb.delta.central >= 0 && ut.delta.central <= 0, 'm1: la propuesta no quita sombra ni sube el UTCI de la vereda', `sombra ${sb.base.central}→${sb.propuesta.central}, ΔUTCI ${ut.delta.central}`);
  const n = ev.metricas['carbono.neto_30a_t'];
  console.log(`      m1: neto30 Δ ${n.delta.central} [${n.delta.p10}, ${n.delta.p90}]; PV ${ev.metricas['energia.pv_kwh_anio']?.propuesta.central} kWh/año; escorrentía ${ev.metricas['agua.escorrentia_invierno_m3'].delta.central} m3; riego ${ev.metricas['agua.riego_verano_m3'].delta.central} m3; BAF ${ev.metricas['biodiversidad.baf'].base.central}→${ev.metricas['biodiversidad.baf'].propuesta.central}; veredicto ${ev.veredicto?.netea ? 'netea' : ev.veredicto?.razones.join('; ')}`);
}
// ---------- M3: accesibilidad universal como restricción dura ----------
{
  configurarAccesibilidad(leer('data/neteo/accesibilidad/reglas.json'));
  const u18 = ubicarArbol(1.8, false), u18m = ubicarArbol(1.8, true), u30 = ubicarArbol(3, false);
  ok(u18.ubicacion === null && /no admite/.test(u18.motivo), 'vereda 1,8 m sin tocar calles: el árbol no se pone y dice por qué', u18.motivo);
  ok(u18m.ubicacion === 'oreja', 'vereda 1,8 m con calles mutables: el árbol va a una oreja en la calzada', u18m.motivo);
  ok(u30.ubicacion === 'vereda' && u30.libre_m >= 1.2, 'vereda 3 m: árbol en vereda con alcorque a nivel', u30.motivo);
  // escena Santiago con todas las peatonales a 1,8 m: ningún árbol nuevo y aviso en la escena
  const esc18: EscenaNeteo = structuredClone(escena); esc18.calles.forEach(c => { if (c.clase === 'pedestrian') c.ancho_vereda_m = 1.8; });
  const R = parsearRestricciones('presupuesto 30.000 UF', 'reestructurar'); R.mutable = ['calles', 'techos', 'fachadas', 'suelo'];
  const p18 = preparar(esc18, R); const g = concepto(p18);
  const m18 = materializar(esc18, p18, g, evaluar(g, p18, C), C);
  const peat = new Set(esc18.calles.filter(c => c.clase === 'pedestrian').map(c => c.nombre));
  ok(p18.callesPeatonales.length === 0 && m18.vegetacion!.filter(v => v.tipo === 'arbol_calle' && v.ubicacion === 'vereda').every(v => !peat.has(v.calle) || false) && contarEmpeorados(m18, n => (n && peat.has(n) ? 1.8 : 1.8)) === 0 && (m18.avisos ?? []).some(a => /no admite árboles/.test(a)), 'escena con peatonales de 1,8 m: 0 árboles en las peatonales (en calles locales van a oreja) y el panel dice por qué', (m18.avisos ?? []).find(a => /no admite/.test(a)));
  const pN = preparar(escena, R); const resN = mapElites(pN, R, C, { iter: 4000, semilla: 2, semillas: [concepto(pN)], escena });
  const mN = materializar(escena, pN, resN.elites[0].g, resN.elites[0].m, C);
  const anchos = new Map(pN.callesPeatonales.map(c => [c.nombre, c.ancho]));
  ok(contarEmpeorados(mN, n => anchos.get(n) ?? 6) === 0, 'ninguna vereda queda bajo 1,20 m libres ni con superficie no firme en la ruta', `${mN.vegetacion!.filter(v => v.tipo === 'arbol_calle').length} árboles de calle; permeable en ruta: ${(mN.superficies ?? []).filter(x => x.en_ruta_accesible).map(x => (x as any).pavimento).join(',') || 'ninguno'}`);
}
// ---------- M4: eje Acceso con paquetes de ruta (Santiago centro, acceso observado) ----------
for (const id of ['stgo-centro', 'm1-cerro-navia']) {
  const escA: EscenaNeteo = leer(`data/neteo/escenas/${id}/base.json`);
  const R = leer(`data/neteo/escenas/${id}/restricciones.json`) as RestriccionesNeteo;
  if (!R.objetivos.some(o => o.id === 'acceso')) R.objetivos.push({ id: 'acceso', dir: 'max', peso: 2 });
  const p = preparar(escA, R); aplicarSombra(p, escA);
  ok(!!p.acceso, `${id}: paquetes de ruta cargados`, p.acceso ? `${p.acceso.paquetes.length} paquetes con obras, ${p.acceso.obras.length} obras, evidencia ${p.acceso.modo_evidencia}` : '');
  if (!p.acceso) continue;
  const t0 = performance.now(); const c = crearCorrida(p, R, C, { iter: 20000, semilla: 7, semillas: [concepto(p)], escena: escA }); c.paso(20000); const res = c.resultado();
  const fin = elegirFinalistas(res, 5);
  const medias = fin.map(f => evaluarBits(p.acceso!, f.e.g.acceso!).aMedias);
  ok(medias.every(x => x === 0), `${id}: ninguna finalista con un paquete a medias`, `${Math.round(performance.now() - t0)} ms`);
  const cmp = comparacionReglaSimple(p.acceso, fin[0].e.g.acceso!);
  console.log(`      ${id}: curva ${JSON.stringify(cmp.curva)}\n      ${id}: ${cmp.texto} · NETEO ${cmp.demanda_neteo} (${cmp.paquetes_neteo} rutas) vs simple ${cmp.demanda_regla_simple} (${cmp.paquetes_regla_simple}) con ${Math.round(cmp.presupuesto_uf)} UF en calle; capex ${Math.round(fin[0].e.m.costo_uf)} UF`);
  if (id === 'stgo-centro') {
    // con 30.000 UF y calles fijas Santiago se satura (todas las rutas posibles caben): se informa tal cual. El criterio se mide
    // con un fondo de calle acotado (1.000 UF) y calles mutables (cruces elevados permitidos), donde elegir rutas importa.
    const R2 = structuredClone(R); R2.mutable = ['calles', 'fachadas', 'techos', 'suelo'];
    R2.restricciones = R2.restricciones.map(x => ('metrica' in x && x.metrica === 'costo.capex_uf' ? { metrica: 'costo.capex_uf', op: '<=', valor: 1000 } : x)) as any;
    R2.objetivos = [{ id: 'acceso', dir: 'max', peso: 3 }, { id: 'calor', dir: 'min', peso: 1 }];
    const p2 = preparar(escA, R2); const c2 = crearCorrida(p2, R2, C, { iter: 20000, semilla: 7, escena: escA }); c2.paso(20000); const f2 = elegirFinalistas(c2.resultado(), 5);
    const cmp2 = comparacionReglaSimple(p2.acceso!, f2[0].e.g.acceso!);
    ok(cmp2.demanda_neteo > 0 && (cmp2.veces == null || cmp2.veces >= 2) && f2.every(f => evaluarBits(p2.acceso!, f.e.g.acceso!).aMedias === 0), 'stgo-centro, fondo de 1.000 UF: NETEO conecta ≥ 2× la demanda de la regla simple y sin paquetes a medias', `${cmp2.texto}: ${cmp2.demanda_neteo} vs ${cmp2.demanda_regla_simple} con ${Math.round(cmp2.presupuesto_uf)} UF en calle; curva ${JSON.stringify(cmp2.curva)}`);
  }
  const e = fin[0].e; const m = materializar(escA, p, e.g, e.m, C); const ev = evaluarCompleto(m, escA, p, e, K, C, { muestras: 50, semilla: 7 });
  const ind = ['acceso.demanda', 'acceso.personas', 'acceso.ruta_continua_m', 'acceso.cruces_accesibles_frac', 'acceso.ruta_sombra_frac', 'acceso.vereda_mal_estado_2011'];
  ok(ind.every(k => ev.metricas[k]), `${id}: los 4 indicadores de H y la demanda en la ficha`, ind.map(k => `${k.split('.')[1]} ${ev.metricas[k]?.base.central}→${ev.metricas[k]?.propuesta.central}`).join('; '));
}
// ---------- unidades: fracciones en [0,1] y |ΔT| ≤ 4 K en todas las escenas ----------
for (const id of ['stgo-centro', 'm1-cerro-navia', 'm2-ifc', 'm3-eriazo']) {
  const escU: EscenaNeteo = leer(`data/neteo/escenas/${id}/base.json`); const R = leer(`data/neteo/escenas/${id}/restricciones.json`) as RestriccionesNeteo;
  const p = preparar(escU, R); aplicarSombra(p, escU);
  const c = crearCorrida(p, R, C, { iter: 3000, semilla: 7, semillas: [concepto(p)], escena: escU }); c.paso(3000); const res = c.resultado();
  if (!res.elites.length) { ok(false, `${id}: hay élites`, c.motivos()[0]?.[0] ?? ''); continue; }
  const malas: string[] = [];
  for (const e of res.elites) { const f = e.mp['calor.fresca_frac']; if (!(f >= 0 && f <= 1)) malas.push(`fresca ${f}`); if (Math.abs(e.mp['calor.dt_c']) > 4) malas.push(`ΔT ${e.mp['calor.dt_c']}`); }
  const e = res.elites[0]; const m = materializar(escU, p, e.g, e.m, C); const ev = evaluarCompleto(m, escU, p, e, K, C, { muestras: 30, semilla: 7 });
  for (const x of Object.values(ev.metricas)) if (x.unidad === 'fracción') for (const d of [x.base, x.propuesta]) for (const v of [d.central, d.p10, d.p90]) if (!(v >= 0 && v <= 1)) malas.push(`${x.id} ${v}`);
  ok(malas.length === 0, `${id}: fracciones en [0,1] y |ΔT| ≤ 4 K`, malas.slice(0, 3).join('; '));
}
// ---------- anioNeteo coincide con el cruce de la curva acumulada ----------
for (const id of ['m1-cerro-navia', 'm2-ifc', 'stgo-centro']) {
  const escN: EscenaNeteo = leer(`data/neteo/escenas/${id}/base.json`); const R = leer(`data/neteo/escenas/${id}/restricciones.json`) as RestriccionesNeteo;
  const p = preparar(escN, R); aplicarSombra(p, escN); const c = crearCorrida(p, R, C, { iter: 3000, semilla: 7, semillas: [concepto(p)], escena: escN }); c.paso(3000);
  const malos: string[] = [];
  for (const f of elegirFinalistas(c.resultado(), 5)) {
    const ev = evaluarCompleto(materializar(escN, p, f.e.g, f.e.m, C), escN, p, f.e, K, C, { muestras: 50, semilla: 7 });
    const k = ev.carbono.acumuladoNeto.findIndex(d => d.central <= 0); const cruce = k < 0 ? null : ev.carbono.anios[k];
    if ((ev.carbono.anioNeteo?.central ?? null) !== cruce) malos.push(`${f.nombre}: anioNeteo ${ev.carbono.anioNeteo?.central} vs cruce ${cruce}`);
  }
  ok(malos.length === 0, `${id}: anioNeteo = año en que la curva acumulada cruza 0`, malos.join('; '));
}
// ---------- Pudahuel (zona L, residencial prohibido): casas se rechazan con el mensaje de la norma ----------
{
  const escP: EscenaNeteo = leer('data/neteo/escenas/m3-eriazo-pudahuel/base.json');
  const R = leer('data/neteo/escenas/m3-eriazo-pudahuel/restricciones.json') as RestriccionesNeteo;
  const Rc = structuredClone(R); Rc.programa = [{ pieza: 'casa', cantidad: 20, caracteristicas: { m2: 60, pisos: 2, patio_min_m2: 20 } }];
  const p = preparar(escP, Rc); const c = crearCorrida(p, Rc, C, { iter: 300, semilla: 7, escena: escP }); c.paso(300);
  ok(c.archivo.size === 0 && /residencial|vivienda|norma|zona/i.test(c.motivos()[0]?.[0] ?? ''), 'Pudahuel con 20 casas: el motor las rechaza con el mensaje de la norma', c.motivos()[0]?.[0] ?? 'sin motivo');
}
// ---------- encargo que nombra fachadas/techos: la recomendada interviene al menos uno, o no hay recomendada ----------
{
  const esc1: EscenaNeteo = leer('data/neteo/escenas/m1-cerro-navia/base.json');
  const R = parsearRestricciones('solo fachadas y techos, sin tocar calles, con el mismo presupuesto que repavimentar las veredas igual que antes', 'reestructurar');
  const p = preparar(esc1, R); aplicarSombra(p, esc1); const c = crearCorrida(p, R, C, { iter: 20000, semilla: 7, escena: esc1 }); c.paso(20000);
  const fin = elegirFinalistas(c.resultado(), 5); const rec = fin.find(f => f.nombre === 'recomendada');
  const n = rec ? intervenidos(rec.e) : { techos: 0, fachadas: 0 };
  const mat = rec ? materializar(esc1, p, rec.e.g, rec.e.m, C) : null;
  const vis = mat ? mat.edificios.filter(e => (e.intervenciones ?? []).some(i => i.elemento === 'techo' || i.elemento === 'fachada')).length : 0;
  ok(!!rec && n.techos + n.fachadas > 0 && vis > 0, 'm1 "solo fachadas y techos": la recomendada interviene techos o fachadas', `${n.techos} techos, ${n.fachadas} fachadas, ${vis} edificios con intervención visible`);
  const R2 = parsearRestricciones('solo fachadas, presupuesto 0,05 UF', 'reestructurar');
  const p2 = preparar(escena, R2); const c2 = crearCorrida(p2, R2, C, { iter: 2000, semilla: 7, escena }); c2.paso(2000); const r2 = c2.resultado();
  const f2 = elegirFinalistas(r2, 5);
  ok(!f2.some(f => f.nombre === 'recomendada') && (r2.avisos ?? []).some(a => /no hay recomendada/.test(a)), 'presupuesto que no alcanza para ninguna fachada: no hay recomendada y lo dice', (r2.avisos ?? [])[0]);
}
// ---------- escena en vivo: paquetes de acceso estimados (línea recta × 1,3) por extras.paquetesAcceso ----------
{
  const escV: EscenaNeteo = { ...leer('data/neteo/escenas/m1-cerro-navia/base.json'), id: 'viva-prueba' };
  const R = leer('data/neteo/escenas/m1-cerro-navia/restricciones_calle_vivible.json') as RestriccionesNeteo;
  registrarPaquetesDeEscena('viva-prueba', null);   // vacío: sin eje Acceso, y todo sigue funcionando
  const p0 = preparar(escV, R); const c0 = crearCorrida(p0, R, C, { iter: 2000, semilla: 7, escena: escV }); c0.paso(2000);
  ok(p0.acceso === null && c0.archivo.size > 0, 'escena en vivo sin paquetes: corre sin eje Acceso', `${c0.archivo.size} celdas; ${c0.motivos()[0]?.[0] ?? ''}`);
  const H = leer('data/neteo/accesibilidad/paquetes_cerro-navia.json');
  const destinos = H.paquetes.filter((k: any) => k.origen === 'escena').map((k: any) => ({ tipo: k.destino_tipo, lonlat: k.destino.lonlat, nombre: k.destino.nombre }));
  const paq = paquetesEstimados(escV.origen.lonlat!, escV.censo ?? {}, destinos, 'viva-prueba');
  registrarPaquetesDeEscena('viva-prueba', paq);
  const p1 = preparar(escV, R); aplicarSombra(p1, escV); const c1 = crearCorrida(p1, R, C, { iter: 5000, semilla: 7, escena: escV }); c1.paso(5000);
  const f = elegirFinalistas(c1.resultado(), 3)[0];
  const ev = evaluarCompleto(materializar(escV, p1, f.e.g, f.e.m, C), escV, p1, f.e, K, C, { muestras: 20, semilla: 7 });
  const dem = ev.metricas['acceso.demanda'];
  ok(!!p1.acceso && dem && dem.confianza === 'estimado' && ev.acceso?.modo_evidencia === 'estimado_linea_recta' && ev.acceso.paquetes_a_medias === 0 && ev.acceso.paquetes_completos.length > 0,
    'escena en vivo con paquetes estimados: eje Acceso activo, rotulado estimado, sin paquetes a medias',
    `${paq.paquetes.map((k: any) => `${k.destino_tipo} ${k.largo_m} m (${k.dentro_de_umbral ? 'dentro' : 'fuera'} del umbral)`).join(', ')}; completos ${ev.acceso?.paquetes_completos.join(',')}; demanda ${dem?.base.central}→${dem?.propuesta.central}`);
  registrarPaquetesDeEscena('viva-prueba', null);
}
// ---------- Edificio → Optimizar (Santiago centro, Huérfanos): el cambio se concentra en el edificio seleccionado ----------
{
  const escS: EscenaNeteo = leer('data/neteo/escenas/stgo-centro/base.json');
  const o = escS.origen.lonlat!; const kx = 111320 * Math.cos((o[1] * Math.PI) / 180);
  // el edificio más alto como selección tipo Edificio, dada por un punto lon/lat dentro de la huella (como escena_viva)
  const iT = escS.edificios.reduce((b, e, i) => (e.altura_m > escS.edificios[b].altura_m ? i : b), 0); const eT = escS.edificios[iT];
  const cen = eT.huella[0].slice(0, -1).reduce((a, v) => [a[0] + v[0], a[1] + v[1]], [0, 0]).map(x => x / (eT.huella[0].length - 1));
  const lonlat: [number, number] = [o[0] + cen[0] / kx, o[1] + cen[1] / 110540];
  const caso = (texto: string) => {
    const R = parsearRestricciones(texto, 'optimizar'); R.foco = { lonlat }; R.objetivos.push({ id: 'transformacion', dir: 'max', peso: 2 });
    const p = preparar(escS, R); aplicarSombra(p, escS); const c = crearCorrida(p, R, C, { iter: 8000, semilla: 7, escena: escS }); c.paso(8000);
    const res = c.resultado(); const fin = elegirFinalistas(res, 5); const rec = fin.find(f => f.nombre === 'recomendada');
    return { R, p, res, fin, rec, m: rec ? materializar(escS, p, rec.e.g, rec.e.m, C) : null };
  };
  const a = caso('optimizar el edificio: fachadas, techo y volumen modificables, con el mismo presupuesto que renovar el edificio');
  ok(a.p.foco.length === 1 && a.p.foco[0] === iT, 'Edificio → Optimizar: el punto de la selección resuelve el edificio foco', `${eT.id} (${eT.altura_m} m), mutable ${a.R.mutable.join(',')}`);
  const eF = a.m?.edificios[iT]; const otros = a.m?.edificios.filter((_, i) => i !== iT) ?? [];
  const vol = eF?.volumen;
  ok(!!a.rec && intervieneFoco(a.rec.e, a.p.foco) && (eF?.fachadas.length ?? 0) > 0 && !!eF?.techo?.tipo && eF.techo.tipo !== 'plano',
    'la recomendada cambia fachadas y techo del edificio seleccionado, y queda en la escena', `${eF?.fachadas.length} tramos de fachada (${[...new Set(eF?.fachadas.map(f => f.tipo + ' ' + f.orientacion))].join(', ')}), techo ${eF?.techo?.tipo}; volumen ${vol ? `${vol.tipo}, ${vol.niveles.length} niveles, ${vol.terraza_m2} m² de terrazas, útil ${vol.m2_util}/${vol.m2_util_original} m²` : 'sin cambio'}; capex ${Math.round(a.rec?.e.m.costo_uf ?? 0)} UF vs X ${Math.round(a.res.refs.X?.['costo.capex_uf'] ?? 0)} UF`);
  ok(otros.every(e => !(e.intervenciones ?? []).length && !e.fachadas.length) && !(a.m?.superficies ?? []).some(x => !x.existente) && !(a.m?.vegetacion ?? []).some(v => !v.existente),
    'el entorno no cambia (sin árboles, suelos ni otros edificios) si el encargo no lo pide');
  const volAviso = (a.res.avisos ?? []).find(x => /cambio de volumen/.test(x));
  ok(!a.fin.some(f => (f.e.g.fo?.[0]?.vol.t ?? 0) > 0) ? !!volAviso : true, 'mismo presupuesto: si el volumen no cabe, lo dice con su costo', volAviso);
  const a2 = caso('optimizar el edificio: fachadas, techo y volumen modificables, presupuesto 120.000 UF');
  const conVol = a2.fin.map(f => f.e).find(e => (e.g.fo?.[0]?.vol.t ?? 0) > 0);
  const vr = conVol ? materializar(escS, a2.p, conVol.g, conVol.m, C).edificios[iT].volumen : undefined;
  ok(!!vr && Math.abs(vr.m2_util / vr.m2_util_original - 1) <= 0.02 && vr.niveles.length >= 2, 'con presupuesto para volumen (120.000 UF), una finalista cambia el volumen con la superficie útil a ±2 %', vr ? `${vr.tipo}: ${vr.m2_util} vs ${vr.m2_util_original} m², altura ${vr.altura_m} m` : 'ninguna');
  const b = caso('optimizar el edificio: solo fachadas y techos, sin cambiar el volumen, presupuesto 0 UF');
  ok(!b.fin.some(f => f.nombre === 'recomendada') && (b.res.avisos ?? []).some(x => /edificio seleccionado/.test(x)), 'si no se puede cambiar el edificio, lo dice en vez de devolver árboles', (b.res.avisos ?? [])[0]);
}
// ---------- escena viva REAL (torre de Huérfanos, 78,5 m; volcada del navegador con volcar_escena_torre.mjs) ----------
{
  const dv = leer('scripts/neteo/pruebas/escena_viva_torre_huerfanos.json'); const escT = dv.base as EscenaNeteo; const R = dv.R as RestriccionesNeteo;
  const p = preparar(escT, R); aplicarSombra(p, escT); const c = crearCorrida(p, R, C, { iter: 20000, semilla: 7, escena: escT }); c.paso(20000);
  const res = c.resultado(); const fin = elegirFinalistas(res, 5); const rec = fin.find(f => f.nombre === 'recomendada'); const i = p.foco[0];
  const m = rec ? materializar(escT, p, rec.e.g, rec.e.m, C) : null; const eF = m?.edificios[i];
  const ori = new Set((eF?.fachadas ?? []).filter(f => f.z_hasta - f.z_desde >= 8.9).map(f => f.orientacion));
  ok(!!rec && ori.size >= 2 && !!eF?.techo?.tipo, 'escena viva real (torre de Huérfanos, ≤ 1.500 UF): la recomendada cambia fachadas visibles en ≥ 2 orientaciones y el techo',
    `${R.mutable.join(',')}, carga ${R.carga_techo_max_kg_m2}; fachadas ${[...new Set((eF?.fachadas ?? []).map(f => `${f.tipo} ${f.orientacion} ${f.z_desde}–${f.z_hasta} m`))].join('; ')}; techo ${eF?.techo?.tipo} ${eF?.techo?.fraccion}; capex ${Math.round(rec?.e.m.costo_uf ?? 0)} UF`);
  const R2 = structuredClone(R); R2.restricciones = R2.restricciones.map(x => ('metrica' in x && x.metrica === 'costo.capex_uf' ? { ...x, valor: 500 } : x)) as any;
  const p2 = preparar(escT, R2); const c2 = crearCorrida(p2, R2, C, { iter: 3000, semilla: 7, escena: escT }); c2.paso(3000); const r2 = c2.resultado();
  ok((r2.avisos ?? []).some(x => /fachadas visibles en 2 orientaciones/.test(x)), 'con 500 UF no alcanza para fachadas visibles: el aviso lo explica con el costo', (r2.avisos ?? []).find(x => /fachadas visibles/.test(x)));
}
// ---------- torre de Huérfanos con el presupuesto por defecto del edificio (decisión del coordinador) ----------
{
  const dv = leer('scripts/neteo/pruebas/escena_viva_torre_huerfanos.json'); const escT = dv.base as EscenaNeteo;
  const R = presupuestoEdificio(dv.R as RestriccionesNeteo);
  const capex = R.restricciones.find(x => 'metrica' in x && x.metrica === 'costo.capex_uf') as any;
  ok(R.texto_original === TEXTO_EDIFICIO && capex?.relativo_a === 'X' && (R.referencias as any).X.tipo === 'edificio', 'con foco, el presupuesto por defecto es "mismo presupuesto que renovar el edificio" y el texto lo dice', R.texto_original);
  const Rp = parsearRestricciones(R.texto_original!.replace('10 %', '15 %'), 'optimizar', R);
  ok((Rp.referencias as any)?.X?.fraccion === 0.15, 'el usuario lo edita en el texto ("15 % de su costo de reposición")', JSON.stringify((Rp.referencias as any)?.X));
  const p = preparar(escT, R); aplicarSombra(p, escT); const c = crearCorrida(p, R, C, { iter: 20000, semilla: 7, escena: escT }); c.paso(20000);
  const res = c.resultado(); const rec = elegirFinalistas(res, 5).find(f => f.nombre === 'recomendada'); const i = p.foco[0];
  const eF = rec ? materializar(escT, p, rec.e.g, rec.e.m, C).edificios[i] : undefined;
  const vis = new Set((eF?.fachadas ?? []).filter(f => f.tipo === 'brise_jardinera' && f.z_hasta - f.z_desde >= (eF!.altura_m - f.z_desde) / 3 - 0.2).map(f => f.orientacion));
  ok(!!rec && vis.size >= 2, 'con el presupuesto del edificio la recomendada usa brise-soleil en ≥ 1/3 de la altura de las 2 caras más visibles',
    `X ${Math.round(res.refs.X['costo.capex_uf'])} UF, capex ${Math.round(rec?.e.m.costo_uf ?? 0)} UF; ${[...new Set((eF?.fachadas ?? []).map(f => `${f.tipo} ${f.orientacion} ${f.z_desde}–${f.z_hasta} m`))].join('; ')}; techo ${eF?.techo?.tipo} ${eF?.techo?.fraccion}`);
}
void cota; void violaciones; void plano; void evaluar;
// ---------- M6 · Zero Extra Budget: coeficientes fusionados, carga por cubierta, viabilidad, tramitación y normas nuevas ----------
{
  ok(K.fe_sen_2024.valor === 0.2131 && K.pv_rendimiento_santiago.valor === 1730 && K.ei_pv.valor === 1050 && K.ef_hormigon_cl.valor === 320 && K.ef_acero_eaf.valor === 0.287 && K.dutci_sombra_arbol.valor === -5,
    'ZEB: coeficientes fusionados (red 0,2131; FV 1.730 y 1.050; hormigón 320; acero EAF 0,287; sombra −5 °C UTCI)');
  const tray = { s2: K.fe_sen_trayectoria_S2.valor, s3: K.fe_sen_trayectoria_S3.valor };
  ok(feRed(2030, 0.2131, 0.03, tray) === 0.12 && feRed(2035, 0.2131, 0.03, { ...tray, u: 1 }) === 0.14, 'ZEB: feRed lee la trayectoria anual (S2 2030 = 0,12; S3 2035 = 0,14)');
  const R1 = restriccionesPorDefecto('reestructurar'), R3 = restriccionesPorDefecto('armar');
  const Rcal = parsearRestricciones('techos con calculo estructural', 'reestructurar');
  ok(cargaTechoMax(R1) === 133 && C.techos.biosolar.carga_kg_m2 > cargaTechoMax(R1) && C.techos.techo_verde_nativo.carga_kg_m2 <= cargaTechoMax(R1) && cargaTechoMax(R3) === 600 && cargaTechoMax({ ...R1, carga_techo_max_kg_m2: 150 }) === 133 && cargaTechoMax(Rcal) === 600,
    'ZEB: carga del techo 133 kg/m² en existente (biosolar 140 fuera, techo verde 120 dentro), 600 en obra nueva o con cálculo; un 150 antiguo se acota a 133');
  registrarViabilidad(leer('data/neteo/zeb/restricciones_viabilidad.json'), leer('data/neteo/zeb/tramitacion_por_intervencion.json'));
  registrarNormas(leer('data/neteo/zeb/normas_zeb.json'));
  const fv = viabilidadDe('solar_pv', 'existente');
  ok(!!fv.tramitacion && !fv.tramitacion.aprueba.includes('DOM') && fv.tramitacion.aprueba.includes('SEC') && fv.tramitacion.aprueba.includes('distribuidora'), 'ZEB: los paneles solares los aprueban la distribuidora y la SEC, no la DOM', fv.tramitacion?.aprueba_ficha);
  const bio = viabilidadDe('biosolar', 'existente', { carga: 140, tope: 133 }), bioC = viabilidadDe('biosolar', 'existente', { carga: 140, tope: 133, conCalculo: true }), tvn = viabilidadDe('techo_verde_nativo', 'nueva');
  ok(bio.viabilidad.nivel === 'no_viable' && bioC.viabilidad.nivel === 'tramite' && tvn.viabilidad.nivel === 'revision', 'ZEB: biosolar sin refuerzo no viable, con cálculo trámite; techo verde en obra nueva revisión');
  // normas: térmica en obra nueva, SEIA con 80 casas, lumínica, humedal
  const escN: any = { version: 'neteo-escena/0.1', entrada: 'terreno', origen: { cut: '13103', origen_utm: [0, 0], lonlat: [-70.738, -33.42] }, parcelas: [], calles: [],
    edificios: [{ id: 'n1', huella: [[[0, 0], [10, 0], [10, 10], [0, 0]]], area_m2: 100, altura_m: 6, fachadas: [], nuevo: true, termica: { u_muro: 1.2 }, intervenciones: [{ elemento: 'programa', tipo: 'casa' }] }] };
  const R80 = parsearRestricciones('80 casas de 2 pisos', 'armar');
  const ns = chequearNormas(escN, R80); const t = ns.find(n => n.regla === 'termica_ds15')!, se = ns.find(n => n.regla === 'alerta_seia')!, lu = ns.find(n => n.regla === 'norma_luminica')!;
  ok(!t.cumple && t.dura && !se.cumple && !se.dura && lu.cumple && /2\.700 K/.test(lu.cifra), 'ZEB: térmica DS 15 rechaza U muro 1,2 > 0,80 en obra nueva; SEIA alerta con 80 viviendas; lumínica ≤ 2.700 K en Cerro Navia', `${t.detalle} · ${se.detalle} · ${lu.cifra}`);
  const vn = viabilidadYNormas(escN, R80, C.techos as any);
  ok(vn.viabilidad?.color === 'ambar' && !vn.cumpleNormas, 'ZEB: semáforo de la finalista (programa en obra nueva = trámite) y "no cumple" si falla una norma dura', vn.viabilidad?.texto);
  const nq = leer('data/neteo/zeb/normas_zeb.json').humedales.lista.find((h: any) => /Quilicura/.test(h.nombre));
  const anillo = nq.poligonos[0]; const c0 = anillo.reduce((a: number[], b: number[]) => [a[0] + b[0] / anillo.length, a[1] + b[1] / anillo.length], [0, 0]);
  const escH: any = { version: 'neteo-escena/0.1', entrada: 'zona', origen: { cut: '13125', origen_utm: [0, 0], lonlat: anillo[0] }, parcelas: [], calles: [], edificios: [], superficies: [], vegetacion: [{ pos: [0, 0], tipo: 'arbol_calle', altura_m: 5 }] };
  const quitados = quitarEnHumedales(escH);
  ok(quitados === 1 && escH.vegetacion.length === 0, 'ZEB: humedal urbano (Quilicura): un árbol nuevo dentro del polígono se quita', `${quitados} quitados; centroide ${c0.map((x: number) => x.toFixed(4))}`);
}

console.log(fallas ? `\n${fallas} FALLAS` : '\nTODO OK');
process.exit(fallas ? 1 : 0);
