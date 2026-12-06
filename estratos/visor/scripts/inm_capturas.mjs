// INM · Edificio → Optimizar → «Mirar desde aquí» por estrategia: entra en vista dron, cifras del plan, piel solo con envolvente.
// Uso: node scripts/inm_capturas.mjs [base_url] [lat,lon] [prefijo] [estrategias]   → capturas en capturas/inm/<prefijo>-*.png
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
const BASE = process.argv[2] ?? 'http://localhost:5394';
const [LAT, LON] = (process.argv[3] ?? '-33.4387,-70.6576').split(',').map(Number);
const PRE = process.argv[4] ?? 'compania';
const ESTS = (process.argv[5] ?? 'energia,envolvente').split(',');
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../capturas/inm'); fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium', headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`] });
const W = 1440, H = 900; let fallos = 0;
const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
const errores = []; page.on('pageerror', (e) => errores.push(String(e.message).slice(0, 160)));
const idle = (ms = 20000) => page.evaluate((ms) => new Promise((r) => { const m = window.__visor.map; const t = setTimeout(r, ms); m.once('idle', () => { clearTimeout(t); r(); }); }), ms);
const shot = async (n) => { await page.waitForTimeout(600); await page.screenshot({ path: `${OUT}/${PRE}-${n}.png` }); console.log('captura', `${PRE}-${n}`); };
const check = async (nombre, fn, arg) => { const ok = await page.evaluate(fn, arg).catch((e) => String(e)); console.log(ok === true ? 'OK  ' : 'FALLA', nombre, ok === true ? '' : ok); if (ok !== true) fallos++; };
try {
  await page.goto(`${BASE}/?fotorreal=off&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__visor?.ready && window.__visor?.sims?.regs?.length > 0 && window.__visor?.shell, null, { timeout: 120000 }); await idle();
  await page.evaluate((c) => window.__visor.map.jumpTo({ center: c, zoom: 17.5, pitch: 0, bearing: 0 }), [LON, LAT]); await idle(); await page.waitForTimeout(1000);
  await page.click('#nt-herr [data-tool="edificio"]');
  const pt = await page.evaluate((c) => { const p = window.__visor.map.project(c); return [Math.round(p.x), Math.round(p.y)]; }, [LON, LAT]);
  await page.mouse.click(pt[0], pt[1]); await page.waitForTimeout(4000);
  console.log('selección', await page.evaluate(() => window.__visor.shell.estado().sel?.sub));
  await page.click('#nt-menu [data-m="optimizar"]'); await page.waitForTimeout(3000);
  await page.evaluate(() => document.querySelector('vite-error-overlay')?.remove()); await page.click('.nl-steps button[data-p="netear"]');
  await page.waitForFunction(() => window.__neteo.S.fins.length > 0, null, { timeout: 90000 });
  await page.waitForFunction(() => !!window.__neteo.S.escenaRes, null, { timeout: 30000 }).catch(() => {}); await page.waitForTimeout(3000);
  const ests = await page.evaluate(() => window.__neteo.S.fins.map((f) => f.plan?.estrategia));
  console.log('estrategias', ests);
  for (const est of ESTS) {
    const i = ests.indexOf(est); if (i < 0) { console.log('sin estrategia', est); continue; }
    await page.evaluate((i) => { window.__neteo.acciones.elegir(i); }, i); await page.waitForTimeout(4000); await idle();
    const ids = await page.evaluate(() => (window.__neteo.S.escenaRes?.edificios ?? []).find((x) => x.foco)?.intervenciones?.map((x) => x.plan_id ?? x.tipo));
    console.log(est, 'intervenciones', ids);
    await page.evaluate(() => window.__neteo.acciones.mirar()); await page.waitForTimeout(9000);
    await page.waitForFunction(() => window.__inmersion?.fase === 'libre', null, { timeout: 30000 }).catch(() => {}); await page.waitForTimeout(2500);
    await check(`${est}: entra en vista dron`, () => window.__neteoInmDronApi?.enDron?.() === true && window.__neteoInm?.estado && (window.__neteoInmPoseEdificio ? true : 'sin pose'));
    console.log('pose', await page.evaluate(() => JSON.stringify({ p: window.__neteoInmPoseEdificio, alt: window.__neteoInmAlturas, vis: window.__neteoInmVisible })));
    await check(`${est}: tarjetas del plan (sin UTCI/GVI/ruta)`, () => { const t = document.querySelector('.nti-cifras')?.textContent ?? ''; return (!/UTCI|GVI|Ruta/.test(t) && /UF/.test(t)) || t.slice(0, 200); });
    await check(`${est}: sin aviso «casi no se ven»`, () => ![...document.querySelectorAll('.nti-aviso')].some((a) => a.offsetParent && /casi no se ven/.test(a.textContent)));
    await page.evaluate(() => { const b = [...document.querySelectorAll('.nti-seg button')][0]; b?.click(); }); await page.waitForTimeout(3500); await shot(`${est}-antes`);
    await page.evaluate(() => { const b = [...document.querySelectorAll('.nti-seg button')][1]; b?.click(); }); await page.waitForTimeout(3500); await shot(`${est}-despues`);
    await page.evaluate(() => document.querySelector('[data-a="salir"]')?.click()); await page.waitForTimeout(5000);
    await page.waitForFunction(() => !document.body.classList.contains('inmersion'), null, { timeout: 20000 }).catch(() => {});
  }
} catch (e) { fallos++; console.log('fallo', e.message.slice(0, 300)); await shot('error'); }
console.log('errores de página:', errores.length, errores.slice(0, 5));
await browser.close();
process.exit(fallos ? 1 : 0);
