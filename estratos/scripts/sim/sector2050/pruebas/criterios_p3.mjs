// Criterios de aceptación 2, 8 y 9 del §16 (doc 14), más pruebas de la lógica de reglas. Dueño: P3.
// Uso (desde la raíz de infra-futuro):  node scripts/sim/sector2050/pruebas/criterios_p3.mjs
// Empaqueta los módulos reales del navegador con esbuild y lee los datos del disco (como el middleware /data de vite).
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const visor = path.join(raiz, 'visor');
const req = createRequire(path.join(visor, 'package.json'));
const esbuild = req('esbuild');
const tmp = path.join(os.homedir(), '.cache/claude-tmp/sector2050-p3'); mkdirSync(tmp, { recursive: true });
const salida = path.join(tmp, 'criterios_p3_bundle.mjs');
await esbuild.build({
  stdin: { contents: "export * from './reglas'; export * from './comunidad'; export * from './salidas/index'; export { cortar } from './corte'; export { generarCandidatos, cargarCatalogo } from './candidatos';",
    resolveDir: path.join(visor, 'src/sim/sector2050'), loader: 'ts' },
  bundle: true, outfile: salida, format: 'esm', platform: 'node', nodePaths: [path.join(visor, 'node_modules')], logLevel: 'error',
});
globalThis.fetch = async (url) => {
  const rel = decodeURIComponent(String(url).replace(/^\/data\//, ''));
  const f = path.join(raiz, 'data', rel);
  if (!existsSync(f)) return new Response(null, { status: 404 });
  return new Response(readFileSync(f), { status: 200 });
};
const M = await import(pathToFileURL(salida).href);
const N = await M.cargarReglas();

const res = []; const ok = (nombre, cumple, detalle) => { res.push({ nombre, cumple, detalle }); console.log(`${cumple ? 'OK   ' : 'FALLA'} ${nombre}: ${detalle}`); };
const A = (v, conf = 'A', src = 'prueba') => ({ v, src, conf });
const H = { t0: 2026, H_ejec: 4, H_eval: 'vida_util' };
const muni = { tipo: 'municipio', cuts: ['13101'] };

// ───────────────────────── 0. lógica de tres valores
{
  const r = (vals) => (p) => { const k = p.join('.'); return k in vals ? (vals[k] === undefined ? { conocido: false, v: null, dato: k } : { conocido: true, v: vals[k] }) : { conocido: false, v: null, dato: k }; };
  const casos = [
    ['objeto.a == true or objeto.x > 3', { 'objeto.a': true }, true],
    ['objeto.a == true and objeto.x > 3', { 'objeto.a': false }, false],
    ['objeto.a == true and objeto.x > 3', { 'objeto.a': true }, 'desconocido'],
    ['objeto.x == null', {}, true],
    ["objeto.c in ['primary', 'trunk'] or objeto.b > 0", { 'objeto.c': 'residential' }, 'desconocido'],
    ["objeto.c in ['primary', 'trunk'] or objeto.b > 0", { 'objeto.c': 'primary' }, true],
    ['objeto.h + 1.2 > objeto.m and 280 / 400 > 0.25', { 'objeto.h': 9, 'objeto.m': 9 }, true],
    ['not (objeto.a == 1)', {}, 'desconocido'],
  ];
  const fallas = casos.filter(([e, v, esp]) => M.condicion(e, r(v)).valor !== esp);
  ok('0 lógica de tres valores (Kleene)', !fallas.length, `${casos.length - fallas.length}/${casos.length} casos${fallas.length ? ' · fallan ' + fallas.map((f) => f[0]).join(' | ') : ''}`);
}

// ───────────────────────── criterio 2: nada permitido por omisión (sintético + adversarial + datos reales)
const techo = (attrs) => ({ id: 'roof:t1:r1', tipo: 'techo', ancla: [-70.65, -33.44], geom: { type: 'Point', coordinates: [-70.65, -33.44] }, cut: '13101', generado: false, padre: 'bld:t1',
  attrs: { area_m2: A(400), dominio: A('fiscal_municipal', 'C'), zch: A(false), mh: A(false), altura: A(9, 'C'), altura_ocuc_m: A(null, 'S'), libre_frac: A(0.7, 'S'), ...attrs } });
const candFV = { id: 'cand:roof:t1:r1:fv', objeto_id: 'roof:t1:r1', opcion_id: 'fv', relacion: 'directo', paga: [{ cut: '13101', frac: 1 }], cantidad: 50,
  capex: { lo: 1, c: 1, hi: 1 }, opex_anual: { lo: 0, c: 0, hi: 0 }, cae: { lo: 0, c: 0, hi: 0 }, params: { kwp: 50, m2_fv: 280, area_m2: 400 } };
const ctxM = { actor: muni, horizontes: H, escasez_hidrica: {} };
{
  const v = M.evaluarCandidato(candFV, techo({}), ctxM, N);
  const r03 = v.reglas.find((x) => x.regla_id === 'R03');
  ok('2a sin altura OCUC: FV en techo a la altura máxima no sale permitida', v.estado !== 'permitida' && r03?.resultado === 'sin_dato' && v.datos_faltantes.includes('altura_ocuc_m') && v.llaves.some((k) => k.id === 'K_VERIFICAR:altura_ocuc_m' && /DOM/.test(k.autoridad)),
    `estado ${v.estado}; R03 ${r03?.resultado}; faltan ${v.datos_faltantes}; llaves ${v.llaves.map((k) => `${k.id} (${k.autoridad})`).join(', ')}; motivo «${v.motivo}»`);
  const vx = M.evaluarCandidato(candFV, techo({ altura_ocuc_m: A(9) }), ctxM, N);
  const vp = M.evaluarCandidato(candFV, techo({ altura_ocuc_m: A(9), altura: A(3, 'C') }), ctxM, N);
  ok('2b control: con OCUC la regla decide (excluye a la altura máxima, permite bajo ella)', vx.estado === 'excluida' && vp.estado === 'permitida',
    `altura 9 = OCUC 9 → ${vx.estado} (${vx.motivo}); altura 3 → ${vp.estado}`);
}
{ // adversarial: todo "permitida" con atributos faltantes debe seguir permitida con CUALQUIER valor de esos atributos
  const objetos = {
    techo: () => techo({}),
    sitio: () => ({ id: 'sitio:s:L:1', tipo: 'sitio', ancla: [-70.65, -33.44], geom: { type: 'Point', coordinates: [-70.65, -33.44] }, cut: '13101', generado: true, attrs: { ancho_libre_m: A(2.3, 'S'), dominio: A('bnup'), zch: A(false), mh: A(false) } }),
    tramo: () => ({ id: 'seg:x', tipo: 'tramo', ancla: [-70.65, -33.44], geom: { type: 'Point', coordinates: [-70.65, -33.44] }, cut: '13101', generado: false, attrs: { clase: A('residential'), buses_h: A(null, 'S'), dominio: A('bnup'), zch: A(false), mh: A(false) } }),
    luminaria: () => ({ id: 'lamp:gen:x:L:1', tipo: 'luminaria', ancla: [-70.65, -33.44], geom: { type: 'Point', coordinates: [-70.65, -33.44] }, cut: '13101', generado: true, attrs: { tecnologia: A(null, 'S'), dominio: A('bnup'), zch: A(false), mh: A(false) } }),
    estacionamiento: () => ({ id: 'park:osm:w1', tipo: 'estacionamiento', ancla: [-70.65, -33.44], geom: { type: 'Point', coordinates: [-70.65, -33.44] }, cut: '13101', generado: false, attrs: { area_m2: A(500), dominio: A('desconocido', 'S'), zch: A(false), mh: A(false) } }),
  };
  const ops = { techo: ['fv', 'techo_frio', 'fv+techo_frio'], sitio: ['arbol_vereda', 'arbol_porte_bajo', 'toldo'], tramo: ['zona30', 'zona30+asfalto_silencioso'], luminaria: ['led_calido_fco'], estacionamiento: ['parking_a_plaza'] };
  const ADV = { altura_ocuc_m: [0, 1000], altura: [0, 1000], zch: [true, false], mh: [true, false], dominio: ['bnup', 'privado', 'copropiedad'], ancho_libre_m: [0, 10], buses_h: [0, 50], tecnologia: ['LED', 'sodio'], clase: ['primary', 'residential'], area_verde_prohibida: [true, false], libre_frac: [0.1, 1] };
  let total = 0, permitidas = 0, conFalta = 0; const violaciones = [];
  const rnd = (() => { let s = 7; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; })();
  for (let i = 0; i < 400; i++) for (const [tipo, mk] of Object.entries(objetos)) for (const op of ops[tipo]) for (const actor of [muni, { tipo: 'privado', predios: ['bld:t1'] }]) {
    const o = mk();
    for (const k of Object.keys(o.attrs)) if (rnd() < 0.35) o.attrs[k] = rnd() < 0.5 ? A(null, 'S') : A(o.attrs[k].v, 'S');   // dato faltante al azar
    const rel = actor.tipo === 'privado' ? (tipo === 'techo' ? 'directo' : 'permiso') : 'directo';
    const c = { ...candFV, id: `cand:${o.id}:${op}`, objeto_id: o.id, opcion_id: op, relacion: rel };
    const ctx = { actor, horizontes: H, escasez_hidrica: {} };
    const v = M.evaluarCandidato(c, o, ctx, N); total++;
    if (v.estado !== 'permitida') continue; permitidas++;
    const faltan = Object.entries(o.attrs).filter(([, a]) => a.v === null || a.conf === 'S').map(([k]) => k).filter((k) => ADV[k]);
    if (faltan.length) conFalta++;
    for (const k of faltan) for (const val of ADV[k]) {
      const o2 = { ...o, attrs: { ...o.attrs, [k]: A(val) } };
      const v2 = M.evaluarCandidato(c, o2, ctx, N);
      if (v2.estado !== 'permitida') violaciones.push(`${o.id}/${op}/${actor.tipo}: ${k}=${val} → ${v2.estado} (${v2.motivo})`);
    }
  }
  ok('2c adversarial: ningún "permitida" depende de un dato faltante', !violaciones.length,
    `${total} evaluaciones con datos faltantes al azar · ${permitidas} permitidas (${conFalta} con algún atributo faltante que ninguna regla necesitaba) · ${violaciones.length} violaciones${violaciones.length ? ': ' + violaciones.slice(0, 3).join(' | ') : ''}`);
}
const cuadro = (lon, lat, m) => { const dLat = m / 2 / 110574, dLon = m / 2 / (111320 * Math.cos((lat * Math.PI) / 180));
  return { type: 'Polygon', coordinates: [[[lon - dLon, lat - dLat], [lon + dLon, lat - dLat], [lon + dLon, lat + dLat], [lon - dLon, lat + dLat], [lon - dLon, lat - dLat]]] }; };
{ // datos reales: La Pintana (13112, sin altura OCUC en altura_lite) frente a Santiago centro (13101, con OCUC)
  const { catalogo, precios } = await M.cargarCatalogo();
  const real = async (lon, lat, cut) => {
    const C = await M.cortar(cuadro(lon, lat, 300)); if (!C) return null;
    const preds = C.objetos.filter((o) => o.tipo === 'edificio').map((o) => o.id);
    const actor = { tipo: 'privado', nombre: 'prueba', predios: preds };
    const G = M.generarCandidatos(C, { actor, horizontes: H, catalogo, precios });
    await M.enriquecerPatrimonio(C.objetos);
    const objs = new Map(C.objetos.map((o) => [o.id, o]));
    const fv = G.candidatos.filter((c) => c.opcion_id.split('+').includes('fv') && objs.get(c.objeto_id)?.cut === cut);
    const F = M.filtrar(fv, objs, { actor, horizontes: H, escasez_hidrica: {} }, N);
    const sinOcuc = fv.filter((c) => objs.get(c.objeto_id).attrs.altura_ocuc_m?.v == null);
    const permSinOcuc = F.veredictos.filter((v) => v.estado === 'permitida' && objs.get(fv.find((c) => c.id === v.candidato_id).objeto_id).attrs.altura_ocuc_m?.v == null);
    const r03 = {}; for (const v of F.veredictos) { const x = v.reglas.find((y) => y.regla_id === 'R03')?.resultado ?? '—'; r03[x] = (r03[x] ?? 0) + 1; }
    return { n: fv.length, sinOcuc: sinOcuc.length, conteo: F.conteo, r03, permSinOcuc: permSinOcuc.length, solo_por_datos: F.solo_por_datos };
  };
  const LP = await real(-70.6347, -33.5836, '13112');
  const ST = await real(-70.6506, -33.4378, '13101');
  ok('2d datos reales La Pintana (sin OCUC): ninguna FV permitida', LP && LP.n > 0 && LP.permSinOcuc === 0 && LP.conteo.permitida === 0,
    LP ? `${LP.n} FV (${LP.sinOcuc} sin OCUC) → ${JSON.stringify(LP.conteo)}; R03 ${JSON.stringify(LP.r03)}; condicionadas solo por datos ${JSON.stringify(LP.solo_por_datos)}` : 'sin corte');
  ok('2e datos reales Santiago centro (con OCUC): R03 decide y nada sin OCUC sale permitido', ST && ST.permSinOcuc === 0,
    ST ? `${ST.n} FV (${ST.sinOcuc} sin OCUC) → ${JSON.stringify(ST.conteo)}; R03 ${JSON.stringify(ST.r03)}` : 'sin corte');
}

// ───────────────────────── plan sintético compartido por los criterios 8 y 9
const obj = (id, tipo, lon, lat, attrs = {}) => ({ id, tipo, ancla: [lon, lat], geom: { type: 'Point', coordinates: [lon, lat] }, cut: '13101', generado: tipo !== 'manzana', attrs: { dominio: A('bnup'), zch: A(false), mh: A(false), ...attrs } });
const R = (c) => ({ lo: c * 0.8, c, hi: c * 1.2 });
const objetos = [
  obj('sitio:a:L:1', 'sitio', -70.6500, -33.4400, { ancho_libre_m: A(3.0) }),
  obj('sitio:b:L:1', 'sitio', -70.6400, -33.4400, { ancho_libre_m: A(0.5) }),            // excluida por R15 (dato A)
  obj('sitio:c:L:1', 'sitio', -70.6300, -33.4400, { ancho_libre_m: A(3.0) }),            // viable, no elegido
  obj('roof:p1:r1', 'techo', -70.6200, -33.4400, { dominio: A('privado', 'C'), area_m2: A(300), altura: A(6, 'C'), altura_ocuc_m: A(20) }),
  obj('seg:r1', 'tramo', -70.6100, -33.4400, { clase: A('primary') }),
  { ...obj('mz:1', 'manzana', -70.6300, -33.4400, { n_per: A(800), n_60: A(200), n_discapacidad: A(40) }), geom: { type: 'Polygon', coordinates: [[[-70.66, -33.45], [-70.60, -33.45], [-70.60, -33.43], [-70.66, -33.43], [-70.66, -33.45]]] } },
];
const cand = (o, op, rel = 'directo', extra = {}) => ({ id: `cand:${o}:${op}`, objeto_id: o, opcion_id: op, relacion: rel, paga: [{ cut: '13101', frac: 1 }], cantidad: 1,
  capex: R(150000), opex_anual: R(50000), cae: R(20000), params: {}, ...extra });
const candidatos = [
  cand('sitio:a:L:1', 'arbol_vereda'), cand('sitio:b:L:1', 'arbol_vereda'), cand('sitio:c:L:1', 'arbol_vereda'),
  cand('roof:p1:r1', 'fv', 'incentivo', { p_adopcion: { v: 0.3, fuente: 'catálogo: casa 0,3 (S)', conf: 'S' }, costo_incentivo: R(3000000), capex: R(10000000), params: { kwp: 20, m2_fv: 110, area_m2: 300 } }),
  cand('seg:r1', 'zona30', 'directo', { capex: R(8000000) }),
];
const ctx8 = { actor: muni, horizontes: H, escasez_hidrica: { '13101': false } };
const F8 = M.filtrar(candidatos, new Map(objetos.map((o) => [o.id, o])), ctx8, N);
const ver = (id) => F8.veredictos.find((v) => v.candidato_id === id);
const accion = (n, c, ind, val, medida) => ({ accion_id: `act:plan:${n}`, op: 'add', target_id: `tree:new:${c.objeto_id}`, candidato_id: c.id, medida, tramo: 0,
  params: { relacion: c.relacion, prob: c.relacion === 'incentivo' ? 0.3 : 1 }, estado_regla: ver(c.id).estado, llaves: ver(c.id).llaves.map((k) => k.id),
  costo: { capex: c.relacion === 'incentivo' ? c.costo_incentivo : c.capex, opex_anual: c.relacion === 'incentivo' ? R(0) : c.opex_anual, paga: c.paga },
  efectos_estimados: { [ind]: R(val) }, procedencia: { candidato_id: c.id, reglas: [], insumos: [], run_id: 'run:prueba' } });
const plan = { plan_id: 'plan:prueba', run_id: 'run:prueba', snapshot_id: 'snap:prueba', actor: muni, horizontes: H,
  acciones: [accion(1, candidatos[0], 'sombra', 120, ['arbol_vereda']), accion(2, candidatos[3], 'energia', 28000, ['fv']), accion(3, candidatos[4], 'ruido_n', 2, ['zona30'])],
  indicadores: { total: { sombra: R(120), energia: R(28000) }, '13101': { sombra: R(120) } }, punto_frente: { eje_adaptacion: 120, eje_mitigacion: 3.5, referencia: {} } };
const matriz = { metodo_version: 'fisica-prueba', perfil_anual: {},
  base: [{ indicador: 'ruido_n', receptor_id: 'seg:r1', valor: 63 }],
  cobertura: [{ receptor_id: 'rec:1', paso: 0, cands: ['cand:sitio:c:L:1:arbol_vereda'], base_cubierto: false }, ...Array.from({ length: 40 }, (_, i) => ({ receptor_id: `rec:c${i}`, paso: i, cands: ['cand:sitio:c:L:1:arbol_vereda'], base_cubierto: false }))],
  efecto: [] };

// ───────────────────────── criterio 8: respuesta fundada
{
  const llamadas = [];
  const contrafactual = async (f) => { llamadas.push(f); return { delta_adapt: -35.5, delta_mitig: -0.4, delta_costo_mclp: 0.15, run_id: 'run:contrafactual' }; };
  const F = { plan, candidatos, veredictos: F8.veredictos, objetos, normativa: N, matriz, contrafactual };
  const conf = (o, c) => M.confirmar(M.registrarObservacion(o), 'funcionaria DOM', c);
  const obs = [
    conf({ texto: 'Queremos árboles en esta vereda', fecha: '2026-12-06', objeto_id: 'sitio:a:L:1' }, { tipo: 'pide', medida: 'arbol_vereda' }),
    conf({ texto: 'Pongan un árbol frente a mi casa', fecha: '2026-12-06', objeto_id: 'sitio:b:L:1' }, { tipo: 'pide', medida: 'arbol_vereda' }),
    conf({ texto: 'Árboles en la cuadra de la plaza', fecha: '2026-12-06', objeto_id: 'sitio:c:L:1' }, { tipo: 'pide', medida: 'arbol_vereda' }),
    conf({ texto: 'No calmen el tránsito en la avenida', fecha: '2026-12-06', objeto_id: 'seg:r1' }, { tipo: 'opone', medida: 'zona30' }),
    conf({ texto: 'Hay mucho ruido de noche', fecha: '2026-12-06', objeto_id: 'seg:r1' }, { tipo: 'problema', indicador: 'ruido_n' }),
    // un LLM propone la clasificación con un número inventado: no debe aparecer en la respuesta
    { ...M.registrarObservacion({ texto: 'árboles por favor', fecha: '2026-12-06', objeto_id: 'sitio:a:L:1' }), clasificacion: { tipo: 'pide', medida: 'arbol_vereda', propuesta_por: 'llm', numero_llm: 987654 } },
  ];
  obs[5] = M.confirmar(obs[5], 'funcionaria DOM');
  // pertinencia técnica: la matriz da al sitio c 2 pares y al árbol del plan (sitio a) 40 → no acogida por pertinencia
  const matrizP = { ...matriz, cobertura: [{ receptor_id: 'rec:x', paso: 0, cands: ['cand:sitio:c:L:1:arbol_vereda'], base_cubierto: false }, { receptor_id: 'rec:y', paso: 1, cands: ['cand:sitio:c:L:1:arbol_vereda'], base_cubierto: false },
    ...Array.from({ length: 40 }, (_, i) => ({ receptor_id: `rec:a${i}`, paso: i, cands: ['cand:sitio:a:L:1:arbol_vereda'], base_cubierto: false }))] };
  const rPert = await M.responder(obs[2], { ...F, matriz: matrizP });
  if (rPert.capa !== 'pertinencia_tecnica' || !rPert.numeros.every((n) => n.origen === 'matriz')) globalThis.__pert = `pertinencia: ${rPert.estado}/${rPert.capa} «${rPert.texto}»`;
  else globalThis.__pertOk = `«${rPert.texto}»`;
  const sinCf = await M.responder(M.confirmar(M.registrarObservacion({ texto: 'árboles en la plaza', fecha: '2026-12-06', objeto_id: 'sitio:c:L:1' }), 'x', { tipo: 'pide', medida: 'arbol_vereda' }), { ...F, contrafactual: undefined });
  const sinConf = await M.responder(M.registrarObservacion({ texto: 'árboles', fecha: '2026-12-06', objeto_id: 'sitio:a:L:1' }), F);
  const rs = []; for (const o of obs) rs.push(await M.responder(o, F));
  const ORIG = new Set(['solver', 'matriz', 'regla', 'plan', 'linea_base', 'catalogo']);
  const problemas = [];
  for (const r of [...rs, sinCf, sinConf]) {
    if (/\d/.test(r.plantilla)) problemas.push(`${r.obs_id}: plantilla con dígitos`);
    if (r.numeros.some((n) => !ORIG.has(n.origen))) problemas.push(`${r.obs_id}: número sin origen válido`);
    let t = r.texto; for (const n of r.numeros) t = t.split(`${M.fmtNumero(n.valor)} ${n.unidad}`.trim()).join(''); for (const s of [...r.acciones, ...r.reglas_citadas]) t = t.split(s).join('');
    if (/\d/.test(t)) problemas.push(`${r.obs_id}: número en el texto que no sale de 'numeros': «${t}»`);
    if (r.estado !== 'pendiente' && !(r.numeros.length || r.citas.length > 1)) problemas.push(`${r.obs_id}: respuesta sin regla, número ni contrafactual`);
  }
  if (rs.some((r) => r.texto.includes('987654') || r.texto.includes('987.654'))) problemas.push('el número del LLM llegó al texto');
  const esp = [['acogida', 'acogida'], ['no_acogida', 'viabilidad_legal'], ['no_acogida', 'oportunidad'], ['considerada', 'considerada'], ['diagnostico', 'diagnostico'], ['acogida', 'acogida']];
  rs.forEach((r, i) => { if (r.estado !== esp[i][0] || r.capa !== esp[i][1]) problemas.push(`obs ${i + 1}: ${r.estado}/${r.capa}, esperado ${esp[i].join('/')}`); });
  if (!rs[1].reglas_citadas.some((x) => x.startsWith('R15')) || !rs[1].citas.some((c) => /2\.2\.8/.test(c.articulo))) problemas.push('la no acogida legal no cita R15 / OGUC 2.2.8');
  if (!rs[2].numeros.every((n) => n.origen === 'solver')) problemas.push('la de oportunidad no usa el contrafactual del solver');
  if (globalThis.__pert) problemas.push(globalThis.__pert);
  if (sinCf.estado !== 'pendiente' || sinCf.numeros.length) problemas.push('sin contrafactual debió quedar pendiente y sin números');
  if (sinConf.estado !== 'pendiente') problemas.push('sin confirmación humana debió quedar pendiente');
  ok('8 respuesta fundada: cita regla, número o contrafactual; ningún número del LLM', !problemas.length,
    rs.map((r, i) => `[${i + 1}] ${r.estado}/${r.capa}: «${r.texto}» (${r.numeros.map((n) => n.origen).join(',') || 'sin números'}; citas ${r.citas.map((c) => `${c.norma} ${c.articulo}`).join(' + ')})`).join(' ║ ')
    + ` ║ pertinencia técnica → ${globalThis.__pertOk ?? globalThis.__pert}` + ` ║ sin contrafactual → ${sinCf.estado}; sin confirmar → ${sinConf.estado}; contrafactuales pedidos ${llamadas.length}${problemas.length ? ' ║ PROBLEMAS: ' + problemas.join(' | ') : ''}`);
  globalThis.__rs = rs;
  const pesos = M.pesosAutomaticos({ objetos, receptores: [{ id: 'rec:1', tipo: 'vereda', pos: [-70.63, -33.44], cut: '13101', peso: A(2, 'C') }] });
  ok('7.1 pesos automáticos (60+ y discapacidad × 1,5)', Math.abs(pesos.por_receptor['rec:1'] - 2 * (1 + 0.5 * 0.25 + 0.5 * 0.05)) < 1e-9, `w(rec:1) = ${pesos.por_receptor['rec:1']} · ${pesos.leyenda} · avisos: ${pesos.avisos.length}`);
  // R18: veto formal excluye; fijar marca fija
  const veto = M.registrarDecision({ tipo: 'plebiscito_vinculante', efecto: 'vetar', objetos: ['seg:r1'], medidas: ['zona30'], url: 'https://ejemplo.cl/acta.pdf', fecha: '2026-11-30' });
  const fija = M.registrarDecision({ tipo: 'presupuesto_participativo', efecto: 'fijar', objetos: ['sitio:c:L:1'], medidas: ['arbol_vereda'], url: 'https://ejemplo.cl/pp.pdf', fecha: '2026-10-01' });
  const F18 = M.filtrar(candidatos, new Map(objetos.map((o) => [o.id, o])), { ...ctx8, decisiones: [veto, fija] }, N);
  const vz = F18.veredictos.find((v) => v.candidato_id === 'cand:seg:r1:zona30'), vf = F18.veredictos.find((v) => v.candidato_id === 'cand:sitio:c:L:1:arbol_vereda');
  let rechazo = ''; try { M.registrarDecision({ tipo: 'encuesta_web', efecto: 'vetar', objetos: ['x'], url: 'https://x', fecha: '2026-01-01' }); } catch (e) { rechazo = e.message; }
  ok('7.1 decisión formal (R18): el veto excluye, fijar fija, una encuesta no puede vetar', vz.estado === 'excluida' && vf.fija === true && !!rechazo,
    `zona30 vetada → ${vz.estado} (${vz.motivo}); árbol fijado → fija=${vf.fija} (${vf.estado}); encuesta → «${rechazo}»`);
}

// ───────────────────────── criterio 9: privados en las salidas
{
  const E = { plan, candidatos, veredictos: F8.veredictos, normativa: N, hitos: JSON.parse(readFileSync(path.join(raiz, 'data/sim/sector2050/web/hitos.json'))).hitos, respuestas: globalThis.__rs, fecha: '2026-12-06' };
  const S = Object.fromEntries(M.ATAJOS.map((a) => [a.id, a.generar(E)]));
  const inc = plan.acciones.filter((a) => a.params.relacion === 'incentivo').map((a) => a.accion_id);
  const enIdi = inc.filter((id) => S.ficha_idi.html.includes(id) || S.ficha_idi.csv.includes(id));
  const muestra = (s) => inc.every((id) => s.html.includes(id)) && /p_adopción 0,3/.test(s.html) && s.csv.includes('0.3');
  // sin candidatos (solo lo que plan.ts deja en params) sigue fuera de la IDI y muestra la probabilidad
  const E2 = { ...E, candidatos: undefined }; const idi2 = M.fichaIdi ? null : null;
  const S2 = Object.fromEntries(M.ATAJOS.map((a) => [a.id, a.generar(E2)]));
  const enIdi2 = inc.filter((id) => S2.ficha_idi.html.includes(id) || S2.ficha_idi.csv.includes(id));
  ok('9 privados: el incentivo nunca entra a la ficha IDI y siempre muestra su p_adopción', !enIdi.length && !enIdi2.length && muestra(S.resumen) && muestra(S.paccc) && /p_adopción 0,3/.test(S2.resumen.html) && /p_adopción 0,3/.test(S2.paccc.html),
    `incentivos ${inc} · en IDI: ${enIdi.length} (sin candidatos: ${enIdi2.length}) · resumen y PACCC muestran p_adopción: ${muestra(S.resumen)}/${muestra(S.paccc)} · sin candidatos: ${/p_adopción 0,3/.test(S2.resumen.html)}/${/p_adopción 0,3/.test(S2.paccc.html)}`);
  const todas = Object.values(S).every((s) => s.html.includes(plan.plan_id) && s.html.includes('2026-12-06') && s.csv.split('\r\n').length >= 2);
  ok('13 salidas mínimas con ID del plan, fecha y CSV', todas && Object.keys(S).length === 5, Object.values(S).map((s) => `${s.id} (${s.html.length} B html, ${s.csv.split('\r\n').length - 2} filas csv${s.avisos.length ? `, ${s.avisos.length} avisos` : ''})`).join(' · '));
  const dir = path.join(tmp, 'salidas'); mkdirSync(dir, { recursive: true });
  for (const s of Object.values(S)) { writeFileSync(path.join(dir, `${s.id}.html`), s.html); writeFileSync(path.join(dir, `${s.id}.csv`), s.csv); }
  console.log(`  salidas de ejemplo en ${dir}`);
}

writeFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'criterios_p3_resultado.json'), JSON.stringify({ fecha: new Date().toISOString(), reglas: N.version, resultados: res }, null, 1));
const fallas = res.filter((r) => !r.cumple).length;
console.log(fallas ? `\n${fallas} criterio(s) fallan` : '\nTodos los criterios de P3 se cumplen');
process.exit(fallas ? 1 : 0);
