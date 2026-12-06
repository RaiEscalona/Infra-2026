// F12: pasada por Explorar (lista, leyendas, Volver) y por el IFC, a 1440 y 1280. Uso: node scripts/_f12_explorar.mjs base
import { chromium } from 'playwright-core';
import path from 'node:path';
const BASE = process.argv[2];
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../capturas/f12');
const IFC = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../data/neteo/ifc_muestras/example.ifc');
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=gl'] });
for (const [W, H] of [[1440, 900], [1280, 720]]) {
  const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
  const errores = []; page.on('pageerror', (e) => errores.push(String(e.message).slice(0, 160)));
  const shot = async (n) => { await page.waitForTimeout(1500); await page.screenshot({ path: `${OUT}/${W}-${n}.png` }); console.log('captura', W, n); };
  await page.goto(`${BASE}/?explorar=1&fotorreal=off&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__visor?.ready && window.__visor?.sims?.regs?.length > 0, null, { timeout: 120000 });
  await page.waitForTimeout(3000);
  await shot('x0-explorar');
  const solape = await page.evaluate(() => { const a = document.getElementById('nt-volver-neteo').getBoundingClientRect(); const b = document.querySelector('#tool-seg [data-tool=proyecto]').getBoundingClientRect(); return !(a.right < b.left || b.right < a.left || a.bottom < b.top || b.bottom < a.top); });
  console.log(solape ? 'FALLA' : 'OK  ', 'Volver no tapa «Proyecto»');
  for (const id of ['cielo-comun', 'boveda', 'fuego-aire', 'asamblea', 'sector2050']) {
    await page.evaluate((id) => document.querySelector(`.sim[data-id="${id}"]`)?.click(), id); await page.waitForTimeout(6000);
    const info = await page.evaluate(() => {
      const r = (s) => { const e = document.querySelector(s); if (!e || !e.offsetParent && getComputedStyle(e).position !== 'fixed') return 0; const b = e.getBoundingClientRect(); return b.width * b.height; };
      const tapa = (r('#layers-panel') + r('#leyenda-sim') + r('#info-panel')) / (innerWidth * innerHeight);
      const words = (s) => (document.querySelector(s)?.innerText ?? '').split(/\s+/).filter(Boolean).length;
      return { tapa: Math.round(tapa * 100), leyenda: words('#leyenda-sim'), panel: words('#info-panel'), plegada: document.body.classList.contains('sims-plegado'), empezar: !!document.querySelector('#onboarding:not(.hidden)') && getComputedStyle(document.querySelector('#onboarding')).display !== 'none' };
    });
    console.log(id, JSON.stringify(info));
    await shot(`x-${id}`);
  }
  await page.evaluate(() => document.querySelector('.sim.on')?.click()); await page.waitForTimeout(1000);
  console.log('errores', errores.length, errores.slice(0, 3));
  if (W === 1440) {
    // IFC: volver a NETEO, seleccionar un edificio y subir example.ifc
    await page.goto(`${BASE}/?fotorreal=off&sinbienvenida&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__visor?.ready && window.__visor?.shell, null, { timeout: 120000 }); await page.waitForTimeout(3000);
    await page.setInputFiles('#nt-ifc', IFC); await page.waitForTimeout(3000);
    console.log('ayuda tras subir:', await page.$eval('#nt-ayuda', (e) => e.textContent), 'zoom', await page.evaluate(() => window.__visor.map.getZoom().toFixed(1)));
    await shot('i1-ifc-subido');
    await page.evaluate(() => window.__visor.map.jumpTo({ center: [-70.7384, -33.4209], zoom: 17.2, pitch: 50, bearing: -20 })); await page.waitForTimeout(4000);
    await page.mouse.click(W / 2, H / 2); await page.waitForTimeout(6000);
    await page.evaluate(() => document.querySelector('#nt-menu [data-m="optimizar"]')?.click()); await page.waitForTimeout(15000);
    const st = await page.evaluate(() => ({ pasos: document.querySelectorAll('.nifc-pasos').length, leido: document.querySelector('.nifc-leido')?.innerText, det: !!document.querySelector('.nifc-det:not([open])'), palabras: (document.querySelector('.nifc')?.innerText ?? '').split(/\s+/).filter(Boolean).length,
      torre: ['col', 'col-hl'].map((id) => window.__visor.map.getLayer(id) ? window.__visor.map.getLayoutProperty(id, 'visibility') : 'sin capa') }));
    console.log('IFC', JSON.stringify(st));
    await shot('i2-ifc-ubicar');
  }
  await page.context().close();
}
await browser.close();
