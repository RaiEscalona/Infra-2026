// Prueba del módulo asamblea con playwright-core (del visor). Uso:
//   node scripts/sim/asamblea/probar.mjs [base] [vista|correr|grabacion]
//   vista: solo selección + vecinos (sin LLM). correr: corrida A + negociación B (2 corridas reales, CON COSTO).
//   grabacion: reproduce la primera grabación publicada (sin backend).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const require = createRequire(path.join(RAIZ, 'visor/package.json'));
const { chromium } = require('playwright-core');

const BASE = process.argv[2] ?? 'http://127.0.0.1:5196';
const MODO = process.argv[3] ?? 'vista';
const OUT = path.join(RAIZ, 'visor/capturas');
const GRAB = path.join(RAIZ, 'data/sim/asamblea/web/grabaciones');
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true,
  args: process.env.GL === 'gpu' ? ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1360, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('dialog', (d) => d.accept());
const shot = async (n) => { await page.evaluate(() => document.querySelector('#sim-panels .asm #asm-vivo .sec2, #sim-panels .asm')?.scrollIntoView({ block: 'start' })).catch(() => {}); await page.waitForTimeout(600); await page.screenshot({ path: `${OUT}/sim-asamblea-${n}.png`, timeout: 90000 }).catch((e) => console.log('captura falló', n, String(e).slice(0, 80))); console.log('captura', n); };
const est = async () => (await page.evaluate(() => window.__asambleaDebug?.estado()).catch(() => null)) ?? {};
const esperar = async (fn, ms, cada = 1000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await page.waitForTimeout(cada); } return false; };

const CENTRO = [-70.5985, -33.4545]; // Ñuñoa, cerca de Plaza Ñuñoa
await page.goto(`${BASE}/?sinvuelo#14.2/${CENTRO[1]}/${CENTRO[0]}/-18/60`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__visor?.ready && window.__visor?.sims?.regs?.some((r) => r.mod.id === 'asamblea' && r.ok), null, { timeout: 90000 });
await page.evaluate(() => window.__visor.sims.activar('asamblea'));
await page.waitForTimeout(1500);

if (MODO === 'grabacion') {
  await esperar(async () => (await page.$('[data-g]')) !== null, 15000);
  await page.evaluate(() => document.querySelector('[data-g][data-v="3"]').click());
  await page.waitForTimeout(6000); await shot('g1-llegan');
  await esperar(async () => !(await est()).corriendo, 240000);
  await page.waitForTimeout(2500); await shot('g2-resultado-a');
  if (await page.$('#asm-neg-g')) {
    await page.evaluate(() => document.querySelector('#asm-neg-g').click()); await page.waitForTimeout(3500); await shot('g3-negociando');
    await esperar(async () => !(await est()).corriendo, 240000); await page.waitForTimeout(3000); await shot('g4-resultado-b');
    await page.evaluate(() => document.querySelector('#asm-vivo')?.scrollIntoView()); await page.waitForTimeout(500);
    await page.evaluate(() => { const p = document.querySelector('#info-panel'); const b = document.querySelector('#asm-vivo .sec2:nth-of-type(3)'); b?.scrollIntoView(); });
    await shot('g5-panel');
  }
} else {
  await page.evaluate((c) => { window.__visor.setTool('proyecto'); window.__visor.placeProject(c); }, CENTRO);
  await page.waitForTimeout(2000);
  await page.evaluate(() => { const h = document.querySelector('#p-h'); if (h) { h.value = '66'; h.dispatchEvent(new Event('input')); } });
  await esperar(async () => (await est())?.agentes > 0, 30000);
  await page.waitForTimeout(2500);
  console.log(JSON.stringify(await est()).slice(0, 900));
  await shot('01-vecinos');
  if (MODO === 'correr') {
    await page.evaluate(() => document.querySelector('#asm-run').click());
    await page.waitForTimeout(12000); await shot('02-en-vivo');
    await esperar(async () => { const e = await est(); if (e.resp) console.log('progreso', JSON.stringify(e.resp), e.corriendo); return e.corriendo === false && e.resp && (e.resp[0] > 0 || !!e.error); }, 480000, 5000);
    await page.waitForTimeout(3000); await shot('03-resultado-a');
    console.log(JSON.stringify(await est()).slice(0, 1500));
    await page.evaluate(() => document.querySelector('#asm-neg').click());
    await page.waitForTimeout(8000); await shot('04-negociando');
    await esperar(async () => { const e = await est(); if (e.resp) console.log('progreso', JSON.stringify(e.resp), e.corriendo); return e.corriendo === false && e.resp && (e.resp[1] > 0 || !!e.error); }, 480000, 5000);
    await page.waitForTimeout(3000); await shot('05-resultado-b');
    const g = await page.evaluate(() => window.__asamblea?.ultima);
    if (g) {
      fs.mkdirSync(GRAB, { recursive: true });
      const archivo = `nunoa_${g.fecha.slice(0, 16).replace(/[-:T]/g, '')}.json`;
      fs.writeFileSync(path.join(GRAB, archivo), JSON.stringify(g));
      const idxf = path.join(GRAB, 'indice.json'); const idx = fs.existsSync(idxf) ? JSON.parse(fs.readFileSync(idxf, 'utf8')) : [];
      idx.unshift({ archivo, titulo: g.titulo, fecha: new Date(g.fecha).toLocaleString('es-CL', { timeZone: 'America/Santiago' }) });
      fs.writeFileSync(idxf, JSON.stringify(idx, null, 1));
      console.log('grabación', archivo, g.eventos.length, 'eventos', g.negociacion?.eventos?.length ?? 0, 'de negociación');
    }
  }
}
console.log('errores:', errors.slice(0, 10));
await browser.close();
