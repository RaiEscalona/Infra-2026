// Prueba del botón "Entrar ↓" (inmersión de cielo-comun) en Providencia y Vicuña. Uso: node scripts/prueba_entrar.mjs [base_url]
import { chromium } from 'playwright-core';
import path from 'node:path';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5181';
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../capturas/iteracion2');
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
p.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 160)));
await p.goto(`${BASE}/?sinvuelo`); await p.waitForFunction(() => window.__visor?.ready && window.__visor?.sims?.regs?.length > 0, null, { timeout: 120000 });
await p.evaluate(() => window.__visor.sims.activar('cielo-comun'));
for (const [n, ll] of [['providencia', [-70.6109, -33.4263]], ['vicuna', [-70.705, -30.034]]]) {
  await p.evaluate((ll) => { window.__visor.map.jumpTo({ center: ll, zoom: 16, pitch: 55 }); }, ll); await p.waitForTimeout(4000);
  await p.evaluate((ll) => { window.__visor.sims.sondear({ tipo: 'punto', punto: ll }); }, ll); await p.waitForTimeout(8000);
  const hay = await p.$('#btn-entrar'); console.log(n, 'botón Entrar:', !!hay, hay ? await hay.textContent() : '');
  if (!hay) continue;
  await hay.click(); await p.waitForTimeout(6000);
  console.log(n, 'inmersión activa:', await p.evaluate(() => document.body.classList.contains('inmersion')), 'mapa pausado:', await p.evaluate(() => window.__visor.mapaPausado));
  await p.screenshot({ path: `${OUT}/entrar-${n}.png` });
  await p.keyboard.press('Escape'); await p.waitForTimeout(2500);
  console.log(n, 'tras salir, paneles visibles:', await p.evaluate(() => !document.body.classList.contains('inmersion') && getComputedStyle(document.getElementById('info-panel')).display !== 'none'));
}
await b.close();
