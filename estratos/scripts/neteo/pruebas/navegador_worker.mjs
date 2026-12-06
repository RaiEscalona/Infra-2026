// Prueba M1 en el navegador: el motor corre en el Web Worker dentro del visor (vite propio en el puerto 5211).
// Mide: evaluaciones y tiempo hasta `finalistas`, fps del hilo principal (requestAnimationFrame) con el mapa abierto
// mientras corre, avances cada ~250 ms, y deja una captura con el mapa de élites en visor/capturas/sim-neteo-motor-worker.png.
// Uso (con el vite de A levantado en 5211):  node scripts/neteo/pruebas/navegador_worker.mjs [http://127.0.0.1:5211]
import fs from 'node:fs';
import path from 'node:path';
const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const { chromium } = await import(path.join(RAIZ, 'visor/node_modules/playwright-core/index.mjs'));
const BASE = process.argv[2] ?? 'http://127.0.0.1:5211';
const ESCENA = process.argv[3] ?? '/data/neteo/escena_base_13101021005024.json';
const TEXTO = process.argv[4] ?? 'no cambiar calles, presupuesto 30.000 UF, agua < 800 m3';
const MODO = process.argv[5] ?? 'reestructurar';
const SALIDA = process.argv[6] ?? 'sim-neteo-motor-worker';
const exe = process.env.CHROME ?? ['/usr/bin/chromium', '/usr/bin/google-chrome'].find(p => fs.existsSync(p));
const gl = process.env.GL ?? 'vulkan';
const browser = await chromium.launch({ executablePath: exe, headless: true,
  args: gl === 'swiftshader' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${gl}`, '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 800 } });
const errores = []; page.on('pageerror', e => errores.push(String(e))); page.on('console', m => { if (m.type() === 'error') errores.push(m.text()); });
await page.goto(`${BASE}/?sinvuelo&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__visor?.ready, null, { timeout: 120000 }).catch(() => errores.push('visor sin __visor.ready (se mide igual)'));
const r = await page.evaluate(async ({ ESCENA, TEXTO, MODO }) => {
  const escena = await (await fetch(ESCENA)).json();
  const w = new Worker('/src/sim/neteo/motor/worker.ts', { type: 'module' });
  const espera = (tipo) => new Promise((res, rej) => { const f = (ev) => { if (ev.data.tipo === tipo) { w.removeEventListener('message', f); res(ev.data); } else if (ev.data.tipo === 'error') { w.removeEventListener('message', f); rej(new Error(ev.data.mensaje)); } }; w.addEventListener('message', f); });
  w.postMessage({ tipo: 'cargar', escena }); const prep = await espera('preparada');
  w.postMessage({ tipo: 'parsear', texto: TEXTO, modo: MODO, idPedido: 'p1' }); const { restricciones } = await espera('restricciones');
  // lienzo del mapa de élites (como lo dibujaría el panel)
  const cv = document.createElement('canvas'); cv.width = 320; cv.height = 360; Object.assign(cv.style, { position: 'fixed', right: '16px', top: '16px', zIndex: 99999, background: '#111c', borderRadius: '8px' });
  document.body.appendChild(cv); const g = cv.getContext('2d');
  // fps de referencia sin el motor (mismo mapa moviéndose), 2 s
  const mapa0 = window.__visor?.map;
  const fpsRef = await new Promise(res => { let n = 0; const t0 = performance.now(); if (mapa0) mapa0.easeTo({ bearing: -30, duration: 2000 }); const f = (t) => { n++; if (t - t0 < 2000) requestAnimationFrame(f); else res(Math.round(n / ((t - t0) / 1000))); }; requestAnimationFrame(f); });
  const avances = []; let frames = 0, corriendo = true; const tf = [];
  const loop = (t) => { frames++; tf.push(t); if (corriendo) requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  // mover el mapa mientras corre (si existe) para medir que no se congela
  const mapa = window.__visor?.map; if (mapa) mapa.easeTo({ bearing: 40, duration: 6000 });
  w.addEventListener('message', (ev) => {
    if (ev.data.tipo !== 'avance') return; avances.push({ t: performance.now(), evals: ev.data.evals, celdas: ev.data.celdas });
    g.clearRect(0, 0, 320, 360); g.fillStyle = '#eee'; g.font = '13px sans-serif'; g.fillText(`NETEO · ${ev.data.evals} evaluaciones · ${ev.data.celdas} celdas`, 10, 20);
    const mx = Math.max(...ev.data.mapa.map(c => c.aptitud)), mn = Math.min(...ev.data.mapa.map(c => c.aptitud));
    for (const c of ev.data.mapa) { const u = (c.aptitud - mn) / Math.max(1e-9, mx - mn); g.fillStyle = `hsl(${120 * u},70%,${30 + 30 * u}%)`; g.fillRect(10 + c.celda[0] * 37, 40 + (7 - c.celda[1]) * 37, 34, 34); }
    g.fillStyle = '#aaa'; g.fillText('gasto en fachadas →', 10, 350); });
  const t0 = performance.now();
  w.postMessage({ tipo: 'optimizar', restricciones, iter: 20000, semilla: 7, idCorrida: 'c1' });
  const fin = await espera('finalistas'); const t1 = performance.now(); corriendo = false;
  const dt = []; for (let i = 1; i < tf.length; i++) dt.push(tf[i] - tf[i - 1]); dt.sort((a, b) => a - b);
  w.postMessage({ tipo: 'materializar', idCorrida: 'c1', celda: fin.lista[0].celda }); const esc = await espera('escena');
  const f0 = fin.lista[0];
  g.fillStyle = '#eee'; g.fillText(`${f0.etiqueta}: ${Math.round(f0.sustituto['costo.capex_uf'])} UF`, 10, 334);
  w.terminate();
  return { fpsSinMotor: fpsRef, prep: prep.resumen, restricciones, evals: fin.evals, msWorker: fin.ms, msPared: Math.round(t1 - t0), fps: Math.round((frames / (t1 - t0)) * 1000), p95FrameMs: +dt[Math.floor(dt.length * 0.95)]?.toFixed(1), maxFrameMs: +dt[dt.length - 1]?.toFixed(1),
    avances: avances.length, intervaloAvanceMs: avances.length > 1 ? Math.round((avances.at(-1).t - avances[0].t) / (avances.length - 1)) : null,
    finalistas: fin.lista.map(f => ({ nombre: f.nombre, capex: Math.round(f.sustituto['costo.capex_uf']), cumple: f.cumple, neto30: f.metricas.metricas['carbono.neto_30a_t']?.delta, utci: f.metricas.metricas['calor.utci_vereda_c']?.delta, netea: f.metricas.veredicto })),
    avisos: fin.avisos, descartadas: fin.descartadas, refs: Object.fromEntries(Object.entries(fin.referencias).map(([k, v]) => [k, Math.round(v['costo.capex_uf'])])),
    escena: { vegetacion: esc.escena.vegetacion.length, buffers: { pv: esc.buffers.pv.length, fachadas: esc.buffers.fachadas.length, plantas: esc.buffers.plantas.length }, fases: esc.escena.animacion.fases.length } };
}, { ESCENA, TEXTO, MODO });
await page.screenshot({ path: path.join(RAIZ, `visor/capturas/${SALIDA}.png`) });
console.log(JSON.stringify({ ...r, errores }, null, 1));
await browser.close();
