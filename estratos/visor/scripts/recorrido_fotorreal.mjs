// Fotorrealista + BIM real en el shell NETEO (GPU real): sin key (aviso), con ?fotorreal=muestra (divisor) e IFC en Ñuñoa.
// Uso: node scripts/recorrido_fotorreal.mjs [base_url]   → capturas en capturas/ux-neteo/f*.png
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5218';
const DIR = path.dirname(new URL(import.meta.url).pathname);
const OUT = path.resolve(DIR, '../capturas/ux-neteo'); fs.mkdirSync(OUT, { recursive: true });
const IFC = path.resolve(DIR, '../../data/neteo/ifc_muestras/Building-Architecture-ifc4.ifc');
const NUNOA = [-70.6008, -33.4553];
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium', headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`] });
const W = 1440, H = 900; let fallos = 0;
const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
const errores = []; page.on('pageerror', (e) => errores.push(String(e.message).slice(0, 160)));
const idle = (ms = 20000) => page.evaluate((ms) => new Promise((r) => { const m = window.__visor.map; const t = setTimeout(r, ms); m.once('idle', () => { clearTimeout(t); r(); }); }), ms);
const shot = async (n) => { await page.waitForTimeout(800); await page.screenshot({ path: `${OUT}/${n}.png` }); console.log('captura', n); };
const check = async (nombre, fn) => { const ok = await page.evaluate(fn).catch((e) => String(e)); console.log(ok === true ? 'OK  ' : 'FALLA', nombre, ok === true ? '' : ok); if (ok !== true) fallos++; };
const abrir = async (q = '') => { await page.goto(`${BASE}/?t=${Date.now()}${q}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__visor?.ready && window.__visor?.sims?.regs?.length > 0 && window.__visor?.shell, null, { timeout: 120000 }); await idle();
  await page.evaluate((c) => window.__visor.map.jumpTo({ center: c, zoom: 16.6, pitch: 55, bearing: -20 }), NUNOA); await idle(); await page.waitForTimeout(800); };
const cx = Math.round((W - 360) / 2), cy = Math.round(H * 0.55);
const poligono = async () => { await page.click('#nt-herr [data-tool="poligono"]');
  for (const [dx, dy] of [[-110, -60], [90, -75], [120, 55], [-95, 70], [-110, -60]]) { await page.mouse.click(cx + dx, cy + dy); await page.waitForTimeout(250); }
  await page.waitForTimeout(6000); await idle(); };
const paso = async (p) => { await page.evaluate(() => document.querySelector('vite-error-overlay')?.remove()); await page.click(`.nl-steps button[data-p="${p}"]`); };
const netearYComparar = async (n) => {
  await paso('netear'); await page.waitForFunction(() => window.__neteo.S.fins.length > 0, null, { timeout: 40000 }).catch(() => {}); await page.waitForTimeout(4000); await idle();
  await check(`${n}: finalistas`, () => window.__neteo.S.fins.length > 0);
  await paso('comparar'); await page.waitForTimeout(2000);
  const a = await page.$('#nt-asa'); const bb = await a.boundingBox(); await page.mouse.move(bb.x + 22, bb.y + 22); await page.mouse.down();
  await page.mouse.move(Math.round(W * 0.38), bb.y + 22, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(2500); await idle();
};
try {
  // A · sin key: el botón explica cómo activarlo y ofrece la muestra
  await abrir();
  const hayFuente = await page.evaluate(() => !/cómo activarlo/i.test(document.getElementById('nt-foto').title));
  await page.click('#nt-foto'); await page.waitForTimeout(hayFuente ? 12000 : 500);
  if (hayFuente) { await check('con key (Google/ion): el botón activa el fotorrealista real', () => !!window.__fotorreal && document.getElementById('nt-foto').classList.contains('on')); await idle(30000); await shot('f0-con-key-fotorreal'); await page.click('#nt-foto'); }
  else await check('sin key: aviso con cómo activarlo y "ver muestra"', () => document.getElementById('nt-foto-m').classList.contains('on') && /VITE_GOOGLE_MAPS_KEY/.test(document.getElementById('nt-foto-m').textContent) && !!document.getElementById('nt-foto-muestra'));
  if (!hayFuente) { await shot('f0-sin-key-aviso'); await page.click('#nt-foto'); }
  // B · muestra: fotorrealista + selección + netear + divisor
  await abrir('&fotorreal=muestra');
  await page.click('#nt-foto'); await page.waitForTimeout(12000); await idle(30000);
  await check('muestra: capa fotorrealista activa', () => !!window.__fotorreal && document.getElementById('nt-foto').classList.contains('on'));
  await shot('f1-fotorreal-muestra');
  // bug de Jean: con Fotorrealista los edificios extruidos están ocultos; Edificio debe consultar la fuente
  await page.click('#nt-herr [data-tool="edificio"]'); await page.mouse.click(cx + 10, cy + 5); await page.waitForTimeout(4000);
  await check('fotorrealista: la herramienta Edificio selecciona un edificio', () => !!window.__visor.shell.estado().sel?.edificio);
  await shot('f1b-fotorreal-edificio');
  await page.evaluate(() => window.__visor.shell.limpiar());
  await poligono(); await page.click('#nt-menu [data-m="reestructurar"]'); await page.waitForTimeout(4000);
  await netearYComparar('muestra');
  await check('muestra: divisor visible en Comparar', () => getComputedStyle(document.getElementById('neteo-split')).display !== 'none');
  await shot('f2-fotorreal-comparar-divisor');
  // C · BIM real: edificio + IFC en Ñuñoa
  await abrir();
  await page.click('#nt-herr [data-tool="edificio"]');
  for (const [dx, dy] of [[10, 5], [-60, 30], [60, -40], [-120, -20], [140, 60]]) { await page.mouse.click(cx + dx, cy + dy); await page.waitForTimeout(1500); if (await page.evaluate(() => window.__visor.shell.estado().sel?.edificio)) break; }
  await page.waitForTimeout(3000);
  await page.setInputFiles('#nt-ifc', IFC);
  await page.waitForSelector('button[title^="Cerrar sin ubicar"]', { timeout: 60000 }).catch(() => {}); await page.waitForTimeout(2500);
  await shot('f3a-ifc-ubicador');
  await check('ubicador del IFC visible a la izquierda', () => { const b = document.querySelector('button[title^="Cerrar sin ubicar"]'); return !!b && b.parentElement.getBoundingClientRect().left < 100; });
  await page.click('button[title^="Cerrar sin ubicar"]').catch(() => {});
  await page.waitForFunction(() => !!window.__neteo.capaBim, null, { timeout: 60000 }).catch(() => {}); await page.waitForTimeout(3000); await idle();
  await check('BIM real en el mapa (crearCapaBim con la pose de ubicar)', () => !!window.__neteo.capaBim && window.__neteo.S.modo === 'optimizar');
  await page.evaluate(() => window.__neteo.acciones.irEscena()); await page.waitForTimeout(2500); await idle();
  await shot('f3-bim-real');
  await netearYComparar('bim');
  await shot('f4-bim-comparar-divisor');
} catch (e) { fallos++; console.log('fallo', e.message.slice(0, 300)); await shot('f-error'); }
console.log('errores de página:', errores.length, errores.slice(0, 5));
await browser.close();
console.log(fallos ? `${fallos} fallos` : 'todo OK'); process.exit(fallos ? 1 : 0);
