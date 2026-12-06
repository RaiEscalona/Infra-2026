// Capturas del panel lateral NETEO (agente UI2): los 5 pasos en los 3 modos, a 1440 y 390 de ancho.
// Uso: node scripts/capturas_ui2.mjs [base_url] [etiqueta] [anchos] [modos]  → capturas/ui2/<etiqueta>-<ancho>-<modo>-<n>-<paso>.png
// Optimizar = torre de Huérfanos (selección en vivo, caso de la captura de Jean); Reestructurar y Armar = escenas de ejemplo.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5262';
const TAG = process.argv[3] ?? 'despues';
const TAM = (process.argv[4] ?? '1440x900,390x844').split(',').map((t) => t.split('x').map(Number));
const MODOS = (process.argv[5] ?? 'optimizar,reestructurar,armar').split(',');
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../capturas/ui2'); fs.mkdirSync(OUT, { recursive: true });
const TORRE = [-70.6450, -33.4386], TORRE_ANCLA = [-70.64479, -33.43866];
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium', headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`] });
const info = [];
for (const [W, H] of TAM) for (const modo of MODOS) {
  const page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: W < 600 ? 2 : 1 })).newPage();
  const errores = []; page.on('pageerror', (e) => errores.push(String(e.message).slice(0, 160)));
  const idle = (ms = 15000) => page.evaluate((ms) => new Promise((r) => { const m = window.__visor.map; const t = setTimeout(r, ms); m.once('idle', () => { clearTimeout(t); r(); }); }), ms);
  const sinOverlay = () => page.evaluate(() => document.querySelector('vite-error-overlay')?.remove());
  const shot = async (n) => {
    await sinOverlay(); await page.waitForTimeout(700);
    const p = `${OUT}/${TAG}-${W}-${modo}-${n}.png`;
    const panel = await page.$('#info-panel');
    const vis = panel && await panel.evaluate((e) => getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0);
    // panel completo (alto de su contenido) en una imagen aparte, para revisar lo que queda bajo el pliegue
    await page.screenshot({ path: p });
    if (vis) {
      const alto = await panel.evaluate((e) => { const h = e.scrollHeight; e.dataset.hOrig = e.style.cssText; e.style.bottom = 'auto'; e.style.maxHeight = 'none'; e.style.height = h + 'px'; return h; });
      await page.setViewportSize({ width: W, height: Math.max(H, alto + 120) }); await page.waitForTimeout(300);
      await panel.screenshot({ path: p.replace('.png', '-panel.png') });
      await panel.evaluate((e) => { e.style.cssText = e.dataset.hOrig ?? ''; });
      await page.setViewportSize({ width: W, height: H }); await page.waitForTimeout(200);
    }
    console.log('captura', path.basename(p));
  };
  const paso = async (p) => { await sinOverlay(); await page.click(`.nl-steps button[data-p="${p}"]`); };
  try {
    await page.goto(`${BASE}/?fotorreal=off&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__visor?.ready && window.__visor?.sims?.regs?.length > 0 && window.__visor?.shell, null, { timeout: 120000 }); await idle();
    if (modo === 'optimizar') {
      await page.evaluate((c) => window.__visor.map.jumpTo({ center: c, zoom: 17, pitch: 50, bearing: -20 }), TORRE); await idle(); await page.waitForTimeout(800);
      await page.evaluate(() => window.__visor.shell && document.querySelector('#nt-herr [data-tool="edificio"]').click());
      const pt = await page.evaluate((c) => { const p = window.__visor.map.project(c); return [Math.round(p.x), Math.round(p.y)]; }, TORRE_ANCLA);
      await page.mouse.click(pt[0], pt[1]); await page.waitForTimeout(5000);
      await shot('1-diagnostico');
      await sinOverlay(); await page.click('#nt-menu [data-m="optimizar"]'); await page.waitForTimeout(5000);
    } else {
      await page.evaluate((m) => window.__visor.shell.ejemplo(m), modo); await page.waitForTimeout(9000); await idle();
      await paso('diagnostico'); await page.waitForTimeout(1500);
      await shot('1-diagnostico');
      await paso('encargo'); await page.waitForTimeout(1500);
    }
    await shot('2-encargo');
    await paso('netear');
    await page.waitForFunction(() => window.__neteo.S.fins.length > 0 || window.__neteo.S.corrida?.fin, null, { timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(3000);
    const r = await page.evaluate(() => ({ fins: window.__neteo.S.fins.length, avisos: window.__neteo.S.avisos, R: window.__neteo.S.R.restricciones.filter((x) => x.metrica === 'costo.capex_uf') }));
    info.push({ W, modo, ...r }); console.log(modo, W, JSON.stringify(r).slice(0, 400));
    await shot('3-netear');
    if (r.fins) {
      await paso('comparar'); await page.waitForTimeout(2500); await shot('4-comparar');
      await paso('validar'); await page.waitForTimeout(3000); await shot('5-validar');
    }
  } catch (e) { console.log('fallo', modo, W, e.message.slice(0, 300)); await shot('error').catch(() => {}); }
  if (errores.length) console.log('errores de página', modo, W, errores.slice(0, 4));
  await page.context().close();
}
await browser.close();
fs.writeFileSync(`${OUT}/${TAG}-resumen.json`, JSON.stringify(info, null, 1));
