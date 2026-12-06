// Precalcula data/neteo/escenas/<id>/resultado.json con el motor del visor (mismo flujo que motor/worker.ts), para el modo demo sin red.
// Uso: node scripts/neteo/escenas/precalcular.mjs <id> [iter=20000] [semilla=7] [sufijo]   (sufijo: _predio2 → base_predio2.json …)
// Node >= 23 ejecuta los .ts del motor quitando los tipos; el gancho de abajo resuelve los imports sin extensión ('./tipos' → './tipos.ts').
import { registerHooks, createRequire } from 'node:module';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
let esbuild = null;
try { esbuild = createRequire(new URL('../../../visor/package.json', import.meta.url))('esbuild'); } catch { /* sin esbuild: Node quita los tipos y evaluador.ts puede no cargar */ }

registerHooks({
  resolve(spec, ctx, next) {
    if ((spec.startsWith('./') || spec.startsWith('../')) && !/\.[cm]?[jt]s$/.test(spec) && ctx.parentURL?.endsWith('.ts')) {
      const u = new URL(spec + '.ts', ctx.parentURL);
      if (existsSync(fileURLToPath(u))) return next(u.href, ctx);
    }
    return next(spec, ctx);
  },
  // Los .ts del motor se transpilan con el esbuild que ya trae visor/ (soporta parameter properties, que Node no quita solo).
  load(url, ctx, next) {
    if (url.startsWith('file:') && url.endsWith('.ts') && esbuild) {
      const src = readFileSync(fileURLToPath(url), 'utf8');
      const { code } = esbuild.transformSync(src, { loader: 'ts', format: 'esm', target: 'es2022', sourcefile: fileURLToPath(url) });
      return { format: 'module', source: code, shortCircuit: true };
    }
    return next(url, ctx);
  },
});

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const MOTOR = resolve(RAIZ, 'visor/src/sim/neteo/motor');
const id = process.argv[2];
if (!id) { console.error('uso: node scripts/neteo/escenas/precalcular.mjs <id> [iter] [semilla]'); process.exit(1); }
const iter = Number(process.argv[3] ?? 20000), semilla = Number(process.argv[4] ?? 7), suf = process.argv[5] ?? '';
const dir = resolve(RAIZ, 'data/neteo/escenas', id);
const escena = JSON.parse(readFileSync(resolve(dir, `base${suf}.json`), 'utf8'));
const R = JSON.parse(readFileSync(resolve(dir, `restricciones${suf}.json`), 'utf8'));

const imp = async (f) => existsSync(resolve(MOTOR, f)) ? import(pathToFileURL(resolve(MOTOR, f)).href) : null;
const M = await imp('motor.ts');
const RS = await imp('restricciones.ts');
const EV = await imp('evaluador.ts').catch(e => (console.warn('evaluador.ts no cargó:', e.message), null));
const SO = await imp('sombra.ts').catch(e => (console.warn('sombra.ts no cargó:', e.message), null));
const PR = await imp('programa.ts').catch(e => (console.warn('programa.ts no cargó:', e.message), null));
if (PR?.disponerPrograma) M.registrarPrograma(PR.disponerPrograma);

const t0 = performance.now();
const C = M.COEF_PROTOTIPO;
let K = null;
if (EV?.cargarCoeficientes) {
  // en el navegador se baja por fetch; aquí se lee del disco
  const coefPath = resolve(RAIZ, 'data/neteo/coeficientes.json');
  const fetchOrig = globalThis.fetch;
  globalThis.fetch = async (u, o) => (String(u).includes('coeficientes.json') ? new Response(readFileSync(coefPath, 'utf8')) : fetchOrig(u, o));
  K = await EV.cargarCoeficientes().catch(e => (console.warn('coeficientes:', e.message), null));
}
const prep = M.preparar(escena, R);
const avisos = SO?.aplicarSombra ? [...SO.aplicarSombra(prep, escena)] : ['sin sombra por techo (sombra.ts no disponible)'];
const concepto = M.genomaVacio(prep);
concepto.techo.forEach(x => { x.t = M.TECHOS.indexOf('biosolar'); x.f = 0.8; });
concepto.fachada.forEach(x => { x.t = M.FACHADAS.indexOf('brise_jardinera'); x.f = 0.3; });
concepto.suelo[M.SUELOS.indexOf('miyawaki')] = 0.4; concepto.suelo[M.SUELOS.indexOf('jardin_lluvia')] = 0.2;
concepto.calle = { arboles: 0.8, permeable: 0.5 };
const c = M.crearCorrida(prep, R, C, { iter, semilla, semillas: [concepto], escena });
while (!c.hecha()) c.paso(2000);
const res = c.resultado();
if (!res.elites.length) {
  const mot = c.motivos().slice(0, 5);
  writeFileSync(resolve(dir, `resultado${suf}.json`), JSON.stringify({ version: 'neteo-resultado/0.1', escena: id, ok: false, motivos: mot, evals: c.evals }, null, 1));
  console.error('ninguna propuesta cumple:', mot); process.exit(2);
}
if (c.descartadas) avisos.push(`${c.descartadas} de ${c.evals} propuestas descartadas por restricciones duras (${c.motivos().slice(0, 2).map(([m]) => m).join('; ')})`);
const fin = M.elegirFinalistas(res, 5);
const finalistas = fin.map(f => {
  const esc = M.materializar(escena, prep, f.e.g, f.e.m, C);
  const metricas = EV?.evaluarCompleto ? EV.evaluarCompleto(esc, escena, prep, f.e, K, C, { muestras: 200, semilla }) : null;
  return { nombre: f.nombre, etiqueta: f.etiqueta, celda: f.e.celda, aptitud: f.e.fit, sustituto: f.e.mp, metricas,
           cumple: RS.violaciones(f.e.mp, R, res.refs, 1e-3).length === 0, avisos: metricas?.avisos ?? [], escena: esc };
});
const out = {
  version: 'neteo-resultado/0.1', escena: id, generado: new Date().toISOString(), semilla, iter, evals: res.evals,
  ms: Math.round(performance.now() - t0), referencias: res.refs, descartadas: res.descartadas, avisos,
  pareto: res.pareto.map(e => e.celda),
  mapa: [...c.archivo.values()].map(e => ({ celda: e.celda, aptitud: e.fit, m: M.resumen(e.mp) })),
  evaluador_completo: !!EV?.evaluarCompleto, finalistas,
};
writeFileSync(resolve(dir, `resultado${suf}.json`), JSON.stringify(out));
console.log(`${id}: ${res.evals} evaluaciones, ${finalistas.length} finalistas, ${out.ms} ms, evaluador completo: ${out.evaluador_completo}`);
for (const f of finalistas) console.log(' ', f.nombre, 'cumple', f.cumple, 'capex_uf', Math.round(f.sustituto.capex_uf ?? f.sustituto['costo.capex_uf'] ?? NaN));
