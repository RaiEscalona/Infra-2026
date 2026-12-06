// F5b: capturas de sector2050, normativa y asamblea en 3 selecciones, con/sin fotorrealista.
// Uso: BASE=http://127.0.0.1:5327 FOTO=0|1 MODS=normativa,asamblea,sector2050 TAG=despues node scripts/f5b/capturas.mjs
import { chromium } from 'playwright-core';
import path from 'node:path';
const BASE = process.env.BASE ?? 'http://127.0.0.1:5327';
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../capturas/f5b');
const foto = process.env.FOTO === '1', TAG = process.env.TAG ?? 'despues';
const mods = (process.env.MODS ?? 'normativa,asamblea,sector2050').split(',');
const P = { centro: [-70.6506, -33.4378], providencia: [-70.6110, -33.4263], cerronavia: [-70.7395, -33.4250] };
const PLAN = process.env.PLAN === '1';
const W = 1440, H = 900;
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
const err = []; page.on('pageerror', (e) => err.push(String(e.message).slice(0, 200)));
const idle = (ms = 15000) => page.evaluate((ms) => new Promise((r) => { const m = window.__visor.map; const t = setTimeout(r, ms); m.once('idle', () => { clearTimeout(t); r(); }); }), ms).catch(() => {});
const shot = async (n) => { await page.waitForTimeout(600); await page.screenshot({ path: `${OUT}/${TAG}-${foto ? 'foto' : 'sat'}-${n}.png` }); console.log('captura', n); };
try {
  await page.goto(`${BASE}/?${foto ? '' : 'fotorreal=off&'}t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__visor?.ready && window.__visor?.sims?.regs?.length > 0 && window.__visor?.shell, null, { timeout: 120000 });
  await idle();
  await page.waitForTimeout(3000);
  for (let k = 0; k < 3 && !(await page.evaluate(() => document.body.classList.contains('modo-explorar'))); k++) { await page.click('#nt-explorar'); await page.waitForTimeout(1500); }
  await page.click('#onb-ok', { timeout: 3000 }).catch(() => {});
  for (const id of mods) {
    await page.evaluate((c) => window.__visor.map.jumpTo({ center: c, zoom: 15.3, pitch: 45, bearing: 0 }), P.centro); await idle();
    if (!(await page.evaluate(() => document.body.classList.contains('modo-explorar')))) { await page.click('#nt-explorar'); await page.waitForTimeout(1500); }
    await page.click(`.sim[data-id="${id}"]`); await idle(); await page.waitForTimeout(3500);
    await shot(`${id}-0-activo`);
    await page.click('[data-tool=sondear]').catch(() => {});
    for (const [nom, c] of Object.entries(P)) {
      const estado = await page.evaluate(() => ({ ex: document.body.classList.contains('modo-explorar'), prot: window.__visor.sims.protagonista(), url: location.href }));
      if (!estado.ex || estado.prot !== id) { console.log('reentrando', nom, JSON.stringify(estado)); if (!estado.ex) { await page.click('#nt-explorar'); await page.waitForTimeout(1500); } if ((await page.evaluate(() => window.__visor.sims.protagonista())) !== id) await page.evaluate((id) => window.__visor.sims.activar(id), id); await page.click('[data-tool=sondear]').catch(() => {}); }
      await page.evaluate((c) => window.__visor.map.jumpTo({ center: c, zoom: 15.3, pitch: 45, bearing: 0 }), c); await idle();
      await page.mouse.click((W - 360) / 2 + 100, H / 2); await page.waitForTimeout(6000); await idle(); await page.waitForTimeout(2500);
      await shot(`${id}-${nom}`);
      if (id === 'sector2050' && PLAN && nom === 'centro') {
        await page.click('#s50-run'); await page.waitForTimeout(4000); await shot(`${id}-calculando`);
        await page.waitForFunction(() => document.querySelector('#s50-prog')?.classList.contains('listo') || document.querySelector('#s50-prog')?.classList.contains('mal'), null, { timeout: 180000 }).catch(() => {});
        await page.waitForTimeout(2500); await idle(); await shot(`${id}-plan`);
        await page.evaluate(() => { const s = document.getElementById('s50-anio'); if (s) { s.value = s.min; s.dispatchEvent(new Event('input')); } }); await page.waitForTimeout(1500); await shot(`${id}-plan-anio-inicial`);
        break;
      }
      if (id === 'asamblea' && nom === 'centro') {
        // reproduce la grabación si existe y hace clic en un vecino
        const b = await page.$('[data-g][data-v="3"]'); if (b) { await b.click(); await page.waitForTimeout(20000); await idle(); await shot(`${id}-grabacion`); }
        const pt = await page.evaluate(() => { const m = window.__visor.map; const f = m.queryRenderedFeatures({ layers: ['asm-pt'] }).find((f) => f.properties.p > 0) ?? m.queryRenderedFeatures({ layers: ['asm-pt'] })[0]; if (!f) return null; const p = m.project(f.geometry.coordinates); return [p.x, p.y]; });
        if (pt) { await page.mouse.click(pt[0], pt[1]); await page.waitForTimeout(800); await shot(`${id}-ficha`); await page.keyboard.press('Escape'); }
      }
    }
    await page.evaluate((id) => { if (window.__visor.sims.protagonista() === id) window.__visor.sims.activar(id); }, id); await page.waitForTimeout(2500);
    const huerf = await page.evaluate(() => ({ ley: !document.getElementById('leyenda-sim')?.classList.contains('hidden'), capas: window.__visor.map.getStyle().layers.filter((l) => (l.layout?.visibility ?? 'visible') !== 'none' && /^(norma|asm|s50|s2050)/.test(l.id)).map((l) => l.id) }));
    console.log('al salir de', id, JSON.stringify(huerf));
  }
} catch (e) { console.log('fallo', String(e.message).slice(0, 300)); await shot('error').catch(() => {}); }
console.log('errores de página', err.length, err.slice(0, 5));
await browser.close();
