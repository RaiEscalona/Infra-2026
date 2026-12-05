// Capturas de materia dentro del visor real. Uso: node scripts/sim/materia/capturas.mjs [base_url] [escena...]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const { chromium } = createRequire(`${ROOT}/visor/package.json`)('playwright-core');
const BASE = process.argv[2] ?? 'http://127.0.0.1:5195';
const escenas = process.argv.slice(3).length ? process.argv.slice(3) : ['A', 'B', 'comuna', 'B-arcos'];
const OUT = `${ROOT}/visor/capturas`;
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errores = [];
page.on('pageerror', (e) => errores.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' || m.text().includes('[sim:materia')) errores.push(m.text()); });
const idle = (ms = 30000) => page.evaluate((ms) => new Promise((r) => { const m = window.__visor.map; const t = setTimeout(() => r('timeout'), ms);
  const c = () => (m.loaded() && m.areTilesLoaded() && !m.isMoving() ? (clearTimeout(t), r('idle')) : setTimeout(c, 300)); c(); }), ms);
const shot = async (n) => { await page.waitForTimeout(1600); await page.screenshot({ path: `${OUT}/sim-materia-${n}.png`, timeout: 120000 }); console.log('captura', n); };
const C = [-70.60765, -33.4245];
const poly = { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[-70.6079, -33.4247], [-70.6074, -33.4247], [-70.6074, -33.4243], [-70.6079, -33.4243], [-70.6079, -33.4247]]] } };
const proy = (v) => ({ tipo: 'proyecto', punto: C, cut: '13123', proyecto: { poligono: poly, altura: v === 'A' ? 72 : 24, pisos: v === 'A' ? 24 : 8, uso: 'residencial', variante: v } });
try {
  await page.goto(`${BASE}/?sinvuelo#15.2/-33.428/-70.609/-25/62`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__visor?.ready, null, { timeout: 280000 });
  await page.waitForFunction(() => window.__visor?.sims?.regs?.some((r) => r.mod.id === 'materia' && r.ok), null, { timeout: 120000 });
  await page.evaluate(() => window.__visor.sims.activar('materia'));
  await idle(40000);
  for (const e of escenas) {
    if (e === 'A' || e === 'B') {
      if (e === 'B') await page.evaluate((s) => window.__visor.sims.sondear(s), proy('A'));
      await page.evaluate((s) => window.__visor.sims.sondear(s), proy(e));
      await page.evaluate(() => window.__visor.map.jumpTo({ center: [-70.6088, -33.4262], zoom: 16.0, pitch: 62, bearing: -15 }));
    } else if (e === 'B-arcos') {
      await page.evaluate(() => window.__visor.map.jumpTo({ center: [-70.598, -33.438], zoom: 13.4, pitch: 62, bearing: -40 }));
    } else {
      await page.evaluate(() => window.__visor.sims.sondear({ tipo: 'zona', punto: [-70.6506, -33.4378], cut: '13101' }));
      await page.evaluate(() => window.__visor.map.jumpTo({ center: [-70.66, -33.475], zoom: 10.9, pitch: 60, bearing: -15 }));
    }
    await idle(40000); await shot(e);
    if (e === 'B') { await page.waitForTimeout(100); await page.screenshot({ path: `${OUT}/sim-materia-B-pulso2.png` }); console.log('captura pulso2'); }
  }
} catch (e) { console.error('FALLO', e); await page.screenshot({ path: `${OUT}/sim-materia-error.png` }); }
console.log(errores.slice(0, 12).join('\n'));
await browser.close();
