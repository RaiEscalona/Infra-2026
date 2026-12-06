// Recorrido del shell NETEO v2 en lugares arbitrarios (manzanas de Ñuñoa y Maipú), con escena en vivo, GPU real.
// Uso: node scripts/recorrido_neteo.mjs [base_url] [anchos]   → capturas en capturas/ux-neteo/
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.argv[2] ?? 'http://127.0.0.1:5218';
const TAM = (process.argv[3] ?? '1440x900,1920x1080').split(',').map((t) => t.split('x').map(Number));
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../capturas/ux-neteo');
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/usr/bin/chromium', headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`],
});
const LUGARES = { nunoa: [-70.6008, -33.4553], maipu: [-70.7530, -33.5080], stgo: [-70.6548, -33.4377] };   // stgo: radio de 300 m (caso de Jean en producción)   // manzanas cerca de Plaza Ñuñoa y de Plaza de Maipú
const SOLO = process.env.LUGARES ? process.env.LUGARES.split(',') : Object.keys(LUGARES);
let fallos = 0;
for (const [W, H] of TAM) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, acceptDownloads: true });
  const page = await ctx.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push(String(e.message).slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text().slice(0, 200)); });
  const idle = (ms = 20000) => page.evaluate((ms) => new Promise((r) => { const m = window.__visor.map; const t = setTimeout(r, ms); m.once('idle', () => { clearTimeout(t); r(); }); }), ms);
  const shot = async (n) => { await page.waitForTimeout(800); await page.screenshot({ path: `${OUT}/${W}-${n}.png` }); console.log('captura', `${W}-${n}`); };
  // el overlay de errores de vite (p. ej. un import roto de otro agente) tapa los clics: se quita y se registra
  const sinOverlay = () => page.evaluate(() => { const o = document.querySelector('vite-error-overlay'); if (o) { console.error('[recorrido] overlay de vite: ' + (o.shadowRoot?.textContent ?? '').slice(0, 160)); o.remove(); } });
  const paso = async (p) => { await page.evaluate(() => document.querySelector('vite-error-overlay')?.remove()); await page.click(['encargo', 'netear'].includes(p) ? `.nl-steps button[data-p="${p}"]` : `#ds-espacios [data-espacio="${p === 'diagnostico' ? 'explorar' : p}"]`); };   // DS: pasos → pestañas
  const check = async (nombre, fn, arg) => { const ok = await page.evaluate(fn, arg).catch((e) => String(e)); console.log(ok === true ? 'OK  ' : 'FALLA', nombre, ok === true ? '' : ok); if (ok !== true) fallos++; };
  const camara = () => page.evaluate(() => { const m = window.__visor.map; const c = m.getCenter(); return [c.lng, c.lat, m.getZoom()].map((x) => x.toFixed(5)).join(','); });
  try {
    await page.goto(`${BASE}/?t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__visor?.ready && window.__visor?.sims?.regs?.length > 0 && window.__visor?.shell, null, { timeout: 120000 });
    await idle(); await page.waitForTimeout(1500);
    await check('inicio: mapa a pantalla completa en Santiago, sin tarjetas ni panel', () => document.body.classList.contains('modo-neteo') && document.body.dataset.paso === ''
      && (getComputedStyle(document.getElementById('info-panel')).display === 'none' || document.body.classList.contains('ds-bienv')) && !document.querySelector('.ni-card') && Math.abs(window.__visor.map.getCenter().lng + 70.6506) < 0.01);
    await shot('0-inicio');
    const cx = Math.round((W - 360) / 2), cy = Math.round(H * 0.55);
   for (const lugar of SOLO) {
    const P = (n) => `${lugar}-${n}`;
    // preparación de la prueba (no es la app): ir al lugar
    if (lugar !== SOLO[0]) { await page.goto(`${BASE}/?t=${Date.now()}`, { waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => window.__visor?.ready && window.__visor?.sims?.regs?.length > 0 && window.__visor?.shell, null, { timeout: 120000 }); await idle(); }
    await page.evaluate((c) => window.__visor.map.jumpTo({ center: c, zoom: 16.6, pitch: 55, bearing: -20 }), LUGARES[lugar]);
    await idle(); await page.waitForTimeout(1000);
    // polígono de una manzana alrededor del centro de la pantalla
    if (lugar === 'stgo') {
      // Radio de 300 m: clic en el centro y otro a 300 m al este (proyectados con el mapa)
      await page.evaluate(() => window.__visor.map.setZoom(15.6)); await idle();
      const [c0, c1] = await page.evaluate((c) => { const m = window.__visor.map; const a = m.project(c), b = m.project([c[0] + 300 / 93300, c[1]]); return [[a.x, a.y], [b.x, b.y]].map((p) => p.map(Math.round)); }, LUGARES[lugar]);
      await page.click('#nt-herr [data-tool="radio"]'); await page.mouse.click(c0[0], c0[1]); await page.waitForTimeout(300); await page.mouse.move(c1[0], c1[1], { steps: 4 }); await page.mouse.click(c1[0], c1[1]);
    } else {
    await page.click('#nt-herr [data-tool="poligono"]');
    for (const [dx, dy] of [[-110, -60], [90, -75], [120, 55], [-95, 70]]) { await page.mouse.click(cx + dx, cy + dy); await page.waitForTimeout(250); }
    await page.mouse.click(cx - 110, cy - 60);
    }
    await page.waitForTimeout(9000); await idle();
    const cam0 = await camara();
    // DS (regla 6 de Grass): «Proponer algo aquí» vive en el panel de selección, nada flota sobre el mapa
    await check('selección: «Proponer algo aquí» en el panel y torre ahí', () => {
      const m = document.getElementById('nt-menu');
      return m.classList.contains('on') && !!m.closest('#info-panel') && window.__visor.map.querySourceFeatures('col').length > 0;
    });
    await shot(P('1-seleccion-menu'));
    await page.evaluate(() => document.querySelectorAll('#nt-diag details.nz-capas').forEach((d) => (d.open = true)));   // UI3: capas plegadas bajo cada eje
    const chip = await page.$('#nt-diag [data-capa*="sat_lst"]');
    if (chip) { await chip.click(); await page.waitForTimeout(3500); await idle(); }
    await check('diagnóstico: torre/sondaje y chips por eje', () => document.querySelectorAll('#sondaje .sd-est').length >= 5 && document.querySelectorAll('#nt-diag .nz-eje').length >= 3);
    await shot(P('2-diagnostico'));
    if (chip) { await chip.click(); await page.waitForTimeout(400); }
    await page.click('#nt-menu [data-m="reestructurar"]'); await page.waitForTimeout(3000);
    await check('encargo: escena EN VIVO de la selección (sin aviso de ejemplo), cámara quieta', async () => window.__neteo.S.vista === 'encargo' && window.__neteo.viva && !/Escena de ejemplo/.test(document.getElementById('nt-lado-h').textContent));
    console.log('cámara antes/después de elegir acción', cam0, await camara());
    await shot(P('3-encargo'));
    await paso('netear'); await page.waitForTimeout(12000); await idle();
    await check('netear: finalistas del motor en vivo', () => window.__neteo.S.fins.length > 0 && window.__neteo.S.corrida?.origen === 'motor');
    await page.waitForTimeout(3000); await idle();
    await check('netear: la cámara se queda en la selección (< 600 m) y la capa 3D está en el mapa', () => { const m = window.__visor.map; const c = m.getCenter(); const s = window.__visor.shell.estado().sel.punto;
      const d = Math.hypot((c.lng - s[0]) * 93300, (c.lat - s[1]) * 111100); return d < 600 && !!window.__neteo.capa?.estado?.().enMapa || `d=${Math.round(d)} m capa=${!!window.__neteo.capa}`; });
    await shot(P('4-netear'));
    await paso('comparar'); await page.waitForTimeout(2500); await idle();
    await check('comparar: tabla con Δ y divisor visible', () => document.querySelectorAll('#nt-cmp .nc-tabla tr').length > 2 && getComputedStyle(document.getElementById('neteo-split')).display !== 'none');
    { const a = await page.$('#nt-asa'); const bb = await a.boundingBox(); await page.mouse.move(bb.x + 22, bb.y + 22); await page.mouse.down(); await page.mouse.move(Math.round(W * 0.42), bb.y + 22, { steps: 8 }); await page.mouse.up(); }
    await page.waitForTimeout(1200);
    await shot(P('5-comparar'));
    await sinOverlay(); await page.click('#nc-mirar'); await page.waitForTimeout(9000);
    await check('mirar desde aquí: inmersión', () => document.body.classList.contains('inmersion'));
    // bug de Jean (5171): con selección en vivo nada puede caer en la escena de ejemplo de Cerro Navia
    await check(`${lugar}: la escena netada y la inmersión son de la selección, no de Cerro Navia`, (lugar) => {
      const S = window.__neteo.S; const o = window.__neteoInm?.obs; const s = window.__visor.shell.estado().sel.punto;
      const d = o ? Math.hypot((o.lon - s[0]) * 93300, (o.lat - s[1]) * 111100) : Infinity;
      const titulo = (document.body.innerText || '').toLowerCase();
      const okTitulo = lugar === 'maipu' ? /maip[uú]/.test(titulo) : lugar === 'nunoa' ? /ñuñoa|nunoa/.test(titulo) : lugar === 'stgo' ? /santiago/.test(titulo) : true;
      return (window.__neteo.viva && String(S.base?.id ?? '').startsWith('viva') && d < 800 && okTitulo && !/cerro navia/.test(titulo)) || `base=${S.base?.id} d=${Math.round(d)} m titulo=${okTitulo}`;
    }, lugar);
    await shot(P('5b-mirar-desde-aqui'));
    await page.keyboard.press('Escape'); await page.waitForTimeout(2500);
    await page.evaluate(() => { if (document.body.classList.contains('inmersion')) window.__visor.sims.salirInmersion?.(); }); await page.waitForTimeout(1500);
    await paso('validar'); await page.waitForTimeout(3000);
    await check('validar: normativa, vecinos y exportar', () => !!document.querySelector('#nt-val .nv-pasos') && !!document.getElementById('nv-csv'));
    await shot(P('6-validar'));
   }
    // edificio: Optimizar se habilita
    await page.click('#nt-herr [data-tool="edificio"]');
    for (const [dx, dy] of [[10, 5], [-60, 30], [60, -40], [-120, -20], [140, 60]]) {
      await page.mouse.click(cx + dx, cy + dy); await page.waitForTimeout(1500);
      if (await page.evaluate(() => window.__visor.shell.estado().sel?.edificio)) break;
    }
    await page.waitForTimeout(4500); await idle();
    await check('edificio: Optimizar habilitado', () => { const b = document.querySelector('#nt-menu [data-m="optimizar"]'); return !!b && !b.disabled; });
    await shot('7-edificio');
    // ejemplos como atajo
    // DS: sin «Ejemplos» (decisión de Jean); el ejemplo sigue por código
    await page.evaluate(() => window.__visor.shell.ejemplo('reestructurar')); await page.waitForTimeout(9000); await idle();
    await check('ejemplo Cerro Navia sin aviso', () => window.__neteo.S.modo === 'reestructurar' && !/Escena de ejemplo/.test(document.getElementById('nt-lado-h').textContent));
    await shot('8-ejemplo-cerro-navia');
    await page.click('#nt-explorar'); await page.waitForTimeout(1500);
    await check('explorar: 9 simulaciones', () => document.body.classList.contains('modo-explorar') && document.querySelectorAll('#sims-list .sim').length >= 9);
    await shot('9-explorar');
    await page.click('#nt-volver-neteo'); await page.waitForTimeout(600);
    await check('vuelve a NETEO', () => document.body.classList.contains('modo-neteo'));
  } catch (e) { fallos++; console.log('fallo', W, e.message.slice(0, 300)); await shot('error'); }
  console.log(`errores de consola (${W}):`, errores.length, errores.slice(0, 8));
  await ctx.close();
}
await browser.close();
console.log(fallos ? `${fallos} fallos` : 'todo OK');
process.exit(fallos ? 1 : 0);
