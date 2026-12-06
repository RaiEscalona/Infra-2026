// R2 · tiempo hasta "nítido" en "Mirar desde aquí" con la malla de Google: visita fría y visita con caché (Service Worker,
// mismo contexto de navegador). Capturas en el punto de calle elegido: antes (malla real) y después (árboles NETEO apoyados
// por raycast en el suelo real). Uso: node scripts/r2/stgo_frio_tibio.mjs [base] [cn|nunoa|indep]
import { chromium } from 'playwright-core';
import path from 'node:path';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5221';
const LUG = { cn: [-70.7456, -33.4225, 'cerro-navia'], nunoa: [-70.5975, -33.4566, 'nunoa'], indep: [-70.6610, -33.4170, 'independencia'] }[process.argv[3] ?? 'cn'];
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../capturas/render');
const red = (s) => String(s).replace(/(access_token|key|session)=[^&\s"']+/gi, '$1=***');
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
async function pasada(tag) {
  const page = await ctx.newPage(); const errores = [];
  page.on('pageerror', (e) => errores.push(red(e).slice(0, 200)));
  await page.goto(`${BASE}/?vista=hash&sinvuelo#17/${LUG[1]}/${LUG[0]}/0/50`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__visor?.map?.loaded?.(), null, { timeout: 120000 });
  const sw = await page.evaluate(() => navigator.serviceWorker?.controller ? 'controla' : 'no');
  const r = await page.evaluate(async (ll) => {
    const F = await import('/src/render/fotorreal.ts'); const M = await import('/src/inmersion/motor.ts');
    const t0 = performance.now(); const marcas = {};
    await F.precargarZona([ll[0], ll[1]]);
    await new Promise((ok) => M.entrarInmersion({ map: window.__visor.map, lon: ll[0], lat: ll[1], rapido: true, miradaFinal: { alt: 5 }, fondo: 0xb9cde0,
      construir: async (e) => {
        e.scene.background = new e.THREE.Color(0xb9cde0);
        const inm = await F.fotorrealEnInmersion(e); window.__esc = e; window.__fr = inm.fr;
        const prog = []; const tm = setInterval(() => prog.push(+inm.fr.progreso().fraccion.toFixed(2)), 1000);
        marcas.nitido = await inm.fr.esperarDetalle(60000); clearInterval(tm); marcas.progreso_por_s = prog;
        marcas.ms_nitido = Math.round(performance.now() - t0 - 1000);
        const c = inm.fr.buscarCalle(0, 0, 60); marcas.calle = c && { x: +c.x.toFixed(1), z: +c.z.toFixed(1), rumbo: c.rumbo };
        e.ojoEn(c?.x ?? 0, c?.z ?? 0, c?.rumbo); ok();
      } }));
    return marcas;
  }, LUG);
  await page.waitForFunction(() => window.__inmersion?.fase === 'libre', null, { timeout: 30000 }).catch(() => {});
  await page.evaluate(() => window.__fr.esperarDetalle(20000));
  await page.screenshot({ path: `${OUT}/stgo-inm-${LUG[2]}-${tag}-1-antes.png` });
  r.arboles = await page.evaluate(async () => {
    const e = window.__esc, fr = window.__fr, T = e.THREE; const A = await import('/src/render/fotorreal_arboles.ts');
    const dir = new T.Vector3(); e.camera.getWorldDirection(dir); dir.y = 0; dir.normalize(); const lado = new T.Vector3(-dir.z, 0, dir.x);
    const p0 = e.camera.position; const arb = []; const esp = ['quillay', 'peumo', 'jacaranda', 'maiten', 'pimiento', 'arrayan'];
    for (let i = 0; i < 12; i++) for (const s of [-1, 1]) {
      const d = 8 + i * 7, x = p0.x + dir.x * d + lado.x * s * 6, z = p0.z + dir.z * d + lado.z * s * 6;
      const su = fr.alturaEn(x, z, 'suelo'), te = fr.alturaEn(x, z, 'techo');
      if (su == null || (te != null && te - su > 2.5)) continue;
      arb.push({ x, y: su, z, especie: esp[(i + (s > 0 ? 3 : 0)) % 6], altura: 7 + (i % 3) * 1.5, copa: 5.5, semilla: i * 2 + (s > 0) });
    }
    const ar = A.arbolesRealistas(T, arb, { mes: 11 }); ar.objetos.forEach((o) => e.scene.add(o)); e.sucio(); return arb.length;
  });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/stgo-inm-${LUG[2]}-${tag}-2-despues.png` });
  r.fps = await page.evaluate(async () => { const e = window.__esc; let n = 0; const t0 = performance.now();
    await new Promise((ok) => { const f = (t) => { n++; e.camera.rotateY(0.008); e.sucio(); if (t - t0 < 3000) requestAnimationFrame(f); else ok(); }; requestAnimationFrame(f); }); return +(n / 3).toFixed(1); });
  r.sw = sw; r.errores = errores;
  console.log(tag, JSON.stringify(r));
  await page.close();
}
await pasada('fria');
await pasada('cache');
await browser.close();
