// R2 · "Mirar desde aquí" con la malla de Google (Cesium ion / key): precarga por cercanía, entrada, antes y después desde el
// mismo punto (árboles NETEO apoyados por raycast en el suelo real + techo verde sobre el techo real). No imprime tokens.
// Uso: node scripts/r2/stgo_inmersion.mjs [base] [lugar=cn|nunoa]
import { chromium } from 'playwright-core';
import path from 'node:path';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5221';
const LUG = { cn: { ll: [-70.7456, -33.4225], n: 'cerro-navia' }, nunoa: { ll: [-70.5975, -33.4566], n: 'nunoa' } }[process.argv[3] ?? 'cn'];
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../capturas/render');
const red = (s) => String(s).replace(/(access_token|key|session)=[^&\s"']+/gi, '$1=***');
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errores = []; page.on('pageerror', (e) => errores.push(red(e).slice(0, 250)));
await page.goto(`${BASE}/?vista=hash&sinvuelo#17/${LUG.ll[1]}/${LUG.ll[0]}/0/50`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__visor?.map?.loaded?.(), null, { timeout: 120000 });
const res = { lugar: LUG.n };
const t0 = Date.now();
// 1) precarga al seleccionar (antes de Netear)
await page.evaluate(async (ll) => { const F = await import('/src/render/fotorreal.ts'); window.__F = F; window.__pararPre = await F.precargarZona(ll); }, LUG.ll);
await page.waitForFunction(() => window.__fotorreal && !window.__fotorreal.cargando(), null, { timeout: 60000, polling: 300 }).catch(() => errores.push('precarga > 60 s'));
res.ms_precarga = Date.now() - t0;
// 2) entrar
const t1 = Date.now();
await page.evaluate(async (ll) => {
  const M = await import('/src/inmersion/motor.ts');
  await M.entrarInmersion({ map: window.__visor.map, lon: ll[0], lat: ll[1], rapido: true, miradaFinal: { alt: 6 }, fondo: 0xb9cde0,
    construir: async (e) => { e.scene.background = new e.THREE.Color(0xb9cde0); window.__inm = await window.__F.fotorrealEnInmersion(e); window.__esc = e; window.__tNit0 = performance.now(); window.__nit = await window.__fotorreal.esperarDetalle(40000); window.__msNit = performance.now() - window.__tNit0 - 2500; const c = window.__fotorreal.buscarCalle(0, 0, 60); window.__calle = c; c ? e.ojoEn(c.x, c.z, c.rumbo) : e.ojoEn(0, 0, 0); } });
}, LUG.ll);
await page.waitForFunction(() => window.__inmersion?.fase === 'libre', null, { timeout: 60000 }).catch(() => errores.push('no llegó a libre'));
res.ms_entrar = Date.now() - t1; res.calle = await page.evaluate(() => window.__calle); res.espera_nitido = await page.evaluate(() => ({ ok: window.__nit, ms: Math.round(window.__msNit) }));
await page.waitForFunction(() => !window.__fotorreal.cargando(), null, { timeout: 30000, polling: 300 }).catch(() => {});
res.ms_detalle = Date.now() - t1;
await page.waitForTimeout(600);
await page.screenshot({ path: `${OUT}/stgo-inm-${LUG.n}-1-antes.png` });
// 3) después: árboles sobre el suelo REAL (raycast) a lo largo de la vista + techo verde sobre el techo real más cercano
res.despues = await page.evaluate(async () => {
  const e = window.__esc, fr = window.__fotorreal, T = e.THREE;
  const A = await import('/src/render/fotorreal_arboles.ts');
  const dir = new T.Vector3(); e.camera.getWorldDirection(dir); dir.y = 0; dir.normalize();
  const lado = new T.Vector3(-dir.z, 0, dir.x);
  const arboles = []; const esp = ['quillay', 'peumo', 'jacaranda', 'maiten', 'pimiento', 'arrayan'];
  for (let i = 0; i < 14; i++) for (const s of [-1, 1]) {
    const d = 9 + i * 8, x = dir.x * d + lado.x * s * 7.5, z = dir.z * d + lado.z * s * 7.5;
    const suelo = fr.alturaEn(x, z, 'suelo'); const techo = fr.alturaEn(x, z, 'techo');
    if (suelo == null || (techo != null && techo - suelo > 2.5)) continue;   // no plantar dentro de un edificio
    arboles.push({ x, y: suelo, z, especie: esp[(i + (s > 0 ? 3 : 0)) % esp.length], altura: 7 + (i % 3) * 1.5, copa: 5.5, semilla: i * 2 + (s > 0) });
  }
  const ar = A.arbolesRealistas(T, arboles, { mes: 11 });
  ar.objetos.forEach((o) => e.scene.add(o)); window.__ar = ar;
  e.sucio(); return { arboles: arboles.length };
});
await page.waitForTimeout(800);
await page.screenshot({ path: `${OUT}/stgo-inm-${LUG.n}-2-despues.png` });
await page.evaluate(() => { window.__fotorreal.ponerDivisor(0.5); window.__ar.objetos.forEach((o) => o.traverse((x) => { const ms = x.material ? [].concat(x.material) : []; for (const m of ms) { m.onBeforeCompile = ((prev) => (sh, r) => { prev?.(sh, r); sh.fragmentShader = sh.fragmentShader.replace(/}\s*$/, 'if (gl_FragCoord.x < 720.0) discard;\n}'); })(m.onBeforeCompile); m.needsUpdate = true; } })); window.__esc.sucio(); });
await page.waitForTimeout(800);
await page.screenshot({ path: `${OUT}/stgo-inm-${LUG.n}-3-divisor.png` });
// fps al girar
res.fps = await page.evaluate(async () => { const e = window.__esc; let n = 0; const t0 = performance.now(); const dts = []; let u = t0;
  await new Promise((ok) => { const f = (t) => { n++; dts.push(t - u); u = t; e.camera.rotateY(0.01); e.sucio(); if (t - t0 < 4000) requestAnimationFrame(f); else ok(); }; requestAnimationFrame(f); });
  dts.sort((a, b) => a - b); return { fps: +(n / 4).toFixed(1), p95: +dts[Math.floor(dts.length * .95)].toFixed(1) }; });
res.stats = await page.evaluate(() => { const s = window.__fotorreal.stats(); return { visible: s.visible, h0: +s.h0.toFixed(1), err: s.errorTarget }; });
res.errores = errores;
console.log(JSON.stringify(res));
await browser.close();
