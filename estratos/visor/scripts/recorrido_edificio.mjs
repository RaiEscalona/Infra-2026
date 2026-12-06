// Edificio → Optimizar en la torre de Huérfanos (Santiago centro), con foco en el edificio (GPU real).
// Uso: node scripts/recorrido_edificio.mjs [base_url]   → capturas en capturas/ux-neteo/e*.png
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5218';
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../capturas/ux-neteo'); fs.mkdirSync(OUT, { recursive: true });
const TORRE = [-70.6450, -33.4386];          // punto de referencia (Huérfanos)
const TORRE_ANCLA = [-70.64479, -33.43866];   // torre de 78,5 m más cercana en la escena base (bld:8162eaa7…)
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium', headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`] });
const W = 1440, H = 900; let fallos = 0;
const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
const errores = []; page.on('pageerror', (e) => errores.push(String(e.message).slice(0, 160)));
const idle = (ms = 20000) => page.evaluate((ms) => new Promise((r) => { const m = window.__visor.map; const t = setTimeout(r, ms); m.once('idle', () => { clearTimeout(t); r(); }); }), ms);
const shot = async (n) => { await page.waitForTimeout(800); await page.screenshot({ path: `${OUT}/${n}.png` }); console.log('captura', n); };
const check = async (nombre, fn) => { const ok = await page.evaluate(fn).catch((e) => String(e)); console.log(ok === true ? 'OK  ' : 'FALLA', nombre, ok === true ? '' : ok); if (ok !== true) fallos++; };
const paso = async (p) => { await page.evaluate(() => document.querySelector('vite-error-overlay')?.remove()); await page.click(['encargo', 'netear'].includes(p) ? `.nl-steps button[data-p="${p}"]` : `#ds-espacios [data-espacio="${p === 'diagnostico' ? 'explorar' : p}"]`); };   // DS: pasos → pestañas
try {
  await page.goto(`${BASE}/?fotorreal=off&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__visor?.ready && window.__visor?.sims?.regs?.length > 0 && window.__visor?.shell, null, { timeout: 120000 }); await idle();
  await page.evaluate((c) => window.__visor.map.jumpTo({ center: c, zoom: 17, pitch: 50, bearing: -20 }), TORRE); await idle(); await page.waitForTimeout(1000);
  await page.click('#nt-herr [data-tool="edificio"]');
  const pt = await page.evaluate((c) => { const p = window.__visor.map.project(c); return [Math.round(p.x), Math.round(p.y)]; }, TORRE_ANCLA);
  await page.mouse.click(pt[0], pt[1]); await page.waitForTimeout(5000);
  await check('torre seleccionada en Huérfanos (> 40 m de alto)', () => { const s = window.__visor.shell.estado().sel; const h = Number(/([\d.]+) m de alto/.exec(s?.sub ?? '')?.[1]); return !!s?.edificio && h > 40 && Math.abs(s.punto[0] + 70.645) < 0.0015 && Math.abs(s.punto[1] + 33.4386) < 0.0015 || JSON.stringify([s?.punto, s?.sub]); });
  await shot('e1-torre-seleccion');
  await page.click('#nt-menu [data-m="optimizar"]'); await page.waitForTimeout(4000);
  await check('restricciones con foco, mutable fachadas+techos y carga 133', () => { const R = window.__neteo.S.R; return !!R.foco?.lonlat && R.mutable.join() === 'fachadas,techos' && R.carga_techo_max_kg_m2 === 133 || JSON.stringify({ foco: R.foco, mut: R.mutable, c: R.carga_techo_max_kg_m2 }); });
  await shot('e2-torre-encargo');
  await paso('netear'); await page.waitForFunction(() => window.__neteo.S.fins.length > 0 || window.__neteo.S.corrida?.fin, null, { timeout: 60000 }).catch(() => {});
  await page.waitForFunction(() => !!window.__neteo.S.escenaRes, null, { timeout: 30000 }).catch(() => {}); await page.waitForTimeout(5000); await idle();
  await check('la recomendada cambia fachadas y techo del edificio foco', () => {
    const S = window.__neteo.S; const f = S.fins[S.elegida]; const e = (S.escenaRes?.edificios ?? []).find((x) => x.foco);
    const el = new Set((e?.intervenciones ?? []).map((i) => i.elemento));
    return (!!f && f.nombre !== 'sin_recomendada' && el.has('fachada') && el.has('techo')) || JSON.stringify({ fin: f?.nombre, foco: !!e, el: [...el], avisos: S.avisos?.slice(0, 3) });
  });
  await check('capa 3D en el mapa', () => !!window.__neteo.capa?.estado?.().enMapa);
  await shot('e3-torre-netear');
  await paso('comparar'); await page.waitForTimeout(2000);
  { const a = await page.$('#nt-asa'); const bb = await a.boundingBox(); await page.mouse.move(bb.x + 22, bb.y + 22); await page.mouse.down(); await page.mouse.move(Math.round(W * 0.36), bb.y + 22, { steps: 8 }); await page.mouse.up(); }
  await page.waitForTimeout(2000); await idle();
  await shot('e4-torre-comparar');
  await page.click('#nc-mirar'); await page.waitForTimeout(10000);
  await check('mirar desde aquí: inmersión en la torre', () => { const o = window.__neteoInm?.obs; return document.body.classList.contains('inmersion') && !!o && Math.hypot((o.lon + 70.645) * 93300, (o.lat + 33.4386) * 111100) < 600 || JSON.stringify(o ? [o.lon, o.lat] : null); });
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /^despu[eé]s$/i.test(x.textContent.trim()) && x.offsetParent && document.body.classList.contains('inmersion')); b?.click(); }); await page.waitForTimeout(2500);
  await shot('e5a-torre-mirar-calle');
  await page.evaluate(() => window.__neteoInm?.mirarTecho?.()); await page.waitForTimeout(2500);
  await shot('e5-torre-mirar');
} catch (e) { fallos++; console.log('fallo', e.message.slice(0, 300)); await shot('e-error'); }
console.log('errores de página:', errores.length, errores.slice(0, 5));
await browser.close();
console.log(fallos ? `${fallos} fallos` : 'todo OK'); process.exit(fallos ? 1 : 0);
