// Capturas de fondo del visor real para el mockup NETEO. Uso: node capturar_fondo.mjs [base]  (vite en 5210)
import { chromium } from '/home/jeanfb/proyectos/infra-futuro/visor/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import path from 'node:path';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5210';
const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), 'fondos');
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 200)));
const idle = (ms = 40000) => page.evaluate((ms) => new Promise((r) => {
  const m = window.__visor?.map; const t = setTimeout(() => r('timeout'), ms);
  const chk = () => { if (m.loaded() && m.areTilesLoaded() && !m.isMoving()) { clearTimeout(t); r('idle'); } else m.once('idle', () => { clearTimeout(t); r('idle'); }); };
  chk();
}), ms);
// Renca: comuna con 40,6 °C de temperatura superficial y 18,7 % de pobreza (data/ambiente/cruces_por_comuna.parquet)
const escenas = [
  ['renca-ui', '16.4/-33.4058/-70.7265/-28/62', true],
  ['renca-mapa', '16.4/-33.4058/-70.7265/-28/62', false],
  ['renca-calle', '17.6/-33.4058/-70.7265/-28/76', false],
];
for (const [nombre, hash, ui] of escenas) {
  await page.goto(`${BASE}/?sinvuelo&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__visor?.map?.loaded(), null, { timeout: 120000 });
  await page.waitForTimeout(4000);
  const [z, la, lo, b, pi] = hash.split('/').map(Number);
  await page.evaluate(([z, la, lo, b, pi]) => window.__visor.map.jumpTo({ center: [lo, la], zoom: z, bearing: b, pitch: pi }), [z, la, lo, b, pi]);
  await page.evaluate(() => { try { document.querySelectorAll('.onb, #onboarding, [class*=onboard]').forEach((e) => e.remove()); } catch {} });
  console.log(nombre, await idle());
  await page.waitForTimeout(2500);
  if (!ui) await page.addStyleTag({ content: 'body > *:not(#map):not(.maplibregl-map){visibility:hidden!important} #map, .maplibregl-map{visibility:visible!important}' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/${nombre}.png` });
}
await browser.close();
