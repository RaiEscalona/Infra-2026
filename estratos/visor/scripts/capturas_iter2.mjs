// Capturas de la iteración 2 en 1440×900 y 1920×1080. Uso: node scripts/capturas_iter2.mjs [base_url] [sufijo]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.argv[2] ?? 'http://127.0.0.1:5181';
const SUF = process.argv[3] ?? 'despues';
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../capturas/iteracion2');
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/usr/bin/chromium', headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`],
});
for (const [W, H] of [[1440, 900], [1920, 1080]]) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H } });
  const page = await ctx.newPage();
  const idle = (ms = 30000) => page.evaluate((ms) => new Promise((r) => { const m = window.__visor.map; const t = setTimeout(r, ms); m.once('idle', () => { clearTimeout(t); r(); }); }), ms);
  const listo = () => page.waitForFunction(() => window.__visor?.ready && window.__visor?.sims?.regs?.length > 0, null, { timeout: 120000 });
  const shot = async (n) => { await page.waitForTimeout(700); await page.screenshot({ path: `${OUT}/${SUF}-${W}-${n}.png` }); console.log('captura', `${SUF}-${W}-${n}`); };
  try {
    // 1. inicio: Santiago centro, onboarding visible
    await page.goto(`${BASE}/?t=${Date.now()}`, { waitUntil: 'domcontentloaded' }); await listo(); await idle(); await page.waitForTimeout(1500);
    await shot('1-inicio');
    await page.click('#onb-ok').catch(() => {});
    // 2. módulo activo + sondeo
    await page.evaluate(() => { window.__visor.map.jumpTo({ center: [-70.6105, -33.4255], zoom: 16, pitch: 60, bearing: -30 }); });
    await page.evaluate(() => window.__visor.sims.activar('subsuelo')); await page.waitForTimeout(1500);
    await page.evaluate(() => window.__visor.setTool('sondear'));
    await page.mouse.click(Math.round(W * 0.5), Math.round(H * 0.55)); await page.waitForTimeout(9000); await idle(15000);
    await shot('2-sondeo-subsuelo');
    // 3. cambio a bóveda (escala regional) desde la misma ancla
    await page.evaluate(() => window.__visor.sims.activar('boveda')); await page.waitForTimeout(4000); await idle(20000);
    await shot('3-boveda-misma-ancla');
    await page.evaluate(() => window.__visor.sims.activar('boveda')); await page.waitForTimeout(1500);
    // 4. comuna
    await page.evaluate(() => { window.__visor.map.jumpTo({ center: [-70.6506, -33.4378], zoom: 13.5, pitch: 55, bearing: -20 }); });
    await page.evaluate(() => window.__visor.setTool('explorar')); await idle(15000);
    await page.mouse.click(Math.round(W * 0.48), Math.round(H * 0.5)); await page.waitForTimeout(9000); await idle(15000);
    await shot('4-comuna');
    // 5. proyecto
    await page.evaluate(() => { window.__visor.map.jumpTo({ center: [-70.6038, -33.4168], zoom: 16.4, pitch: 62, bearing: -35 }); }); await idle(20000);
    await page.evaluate(() => { window.__visor.setTool('proyecto'); window.__visor.placeProject([-70.6038, -33.4168]); });
    await page.waitForTimeout(5000); await idle(15000);
    await shot('5-proyecto');
  } catch (e) { console.log('fallo', W, e.message.slice(0, 160)); }
  await ctx.close();
}
await browser.close();
