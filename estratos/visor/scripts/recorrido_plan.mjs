// Plan municipal (4 años) desde "¿Qué hacer aquí?" en Santiago centro (GPU real). Uso: node scripts/recorrido_plan.mjs [base_url]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5218';
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../capturas/ux-neteo'); fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium', headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`] });
const W = 1440, H = 900; let fallos = 0;
const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
const errores = []; page.on('pageerror', (e) => errores.push(String(e.message).slice(0, 160)));
const idle = (ms = 20000) => page.evaluate((ms) => new Promise((r) => { const m = window.__visor.map; const t = setTimeout(r, ms); m.once('idle', () => { clearTimeout(t); r(); }); }), ms);
const shot = async (n) => { await page.waitForTimeout(800); await page.screenshot({ path: `${OUT}/${n}.png` }); console.log('captura', n); };
const check = async (nombre, fn) => { const ok = await page.evaluate(fn).catch((e) => String(e)); console.log(ok === true ? 'OK  ' : 'FALLA', nombre, ok === true ? '' : ok); if (ok !== true) fallos++; };
try {
  await page.goto(`${BASE}/?t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__visor?.ready && window.__visor?.sims?.regs?.length > 0 && window.__visor?.shell, null, { timeout: 120000 }); await idle();
  await page.waitForFunction(() => !document.getElementById('r2-velo'), null, { timeout: 90000 }).catch(() => {});   // velo de carga del fotorrealista
  await page.evaluate(() => window.__visor.map.jumpTo({ center: [-70.6506, -33.4378], zoom: 16.4, pitch: 50, bearing: -20 })); await idle(); await page.waitForTimeout(800);
  // polígono de ~200 × 180 m en Santiago centro
  await page.click('#nt-herr [data-tool="poligono"]');
  const cx = Math.round((W - 360) / 2), cy = Math.round(H * 0.55);
  for (const [dx, dy] of [[-120, -70], [110, -70], [120, 70], [-120, 70], [-120, -70]]) { await page.mouse.click(cx + dx, cy + dy); await page.waitForTimeout(250); }
  await page.waitForTimeout(5000);
  await check('menú con la cuarta acción "Plan municipal (4 años)"', () => !!document.querySelector('#nt-menu.on [data-plan]'));
  await shot('p1-menu-plan');
  await page.click('#nt-menu [data-plan]'); await page.waitForTimeout(2500);
  await check('panel del plan montado con la selección', () => document.body.dataset.paso === 'plan' && !!document.querySelector('#nt-plan #s50-run'));
  await page.click('#s50-run');
  await page.waitForTimeout(3000);
  await check('progreso visible', () => !document.getElementById('np-prog').hidden);
  await shot('p2-plan-corriendo');
  await page.waitForFunction(() => document.getElementById('np-prog')?.classList.contains('listo'), null, { timeout: 240000 }).catch(() => {});
  await page.waitForTimeout(2000); await idle();
  await check('plan listo', () => document.getElementById('np-prog').classList.contains('listo') && /plan listo/.test(document.getElementById('np-t').textContent) || document.getElementById('np-t').textContent);
  await shot('p3-plan-listo');
  // aviso de tamaño con una selección grande (Radio de ~450 m)
  await page.evaluate(() => window.__visor.shell.limpiar());
  await page.evaluate(() => window.__visor.map.jumpTo({ center: [-70.6506, -33.4378], zoom: 14.8, pitch: 40, bearing: -20 })); await idle();
  await page.click('#nt-herr [data-tool="radio"]'); await page.mouse.click(cx, cy); await page.waitForTimeout(300); await page.mouse.click(cx + 150, cy); await page.waitForTimeout(4000);
  await page.click('#nt-menu [data-plan]'); await page.waitForTimeout(1500);
  await check('selección grande: aviso de achicar a ~300 × 300 m', () => /achicarla/.test(document.getElementById('nt-plan').textContent));
  await shot('p4-plan-aviso-grande');
} catch (e) { fallos++; console.log('fallo', e.message.slice(0, 300)); await shot('p-error'); }
console.log('errores de página:', errores.length, errores.slice(0, 5));
await browser.close();
console.log(fallos ? `${fallos} fallos` : 'todo OK'); process.exit(fallos ? 1 : 0);
