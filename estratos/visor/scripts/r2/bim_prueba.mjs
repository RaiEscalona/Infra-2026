// Arnés R2 · BIM: node scripts/r2/bim_prueba.mjs [base] → capturas/render/bim-*.png + cifras en consola
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5323';
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../capturas/render');
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const casos = (process.env.CASOS ?? 'example.ifc,Building-Architecture-ifc4.ifc').split(',');
const vistas = (process.env.VISTAS ?? 'mapa:0,mapa:1,ojos:0,ojos:1').split(',');
try {
  for (const f of casos) for (const v of vistas) {
    const [modo, int, techo = 'verde'] = v.split(':');
    const page = await browser.newPage({ viewport: { width: 1400, height: 860 } });
    const err = []; page.on('pageerror', (e) => err.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') err.push(m.text()); });
    await page.goto(`${BASE}/scripts/r2/bim_prueba.html?modo=${modo}&f=${f}&int=${int}&techo=${techo}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__bim?.listo, null, { timeout: 90000 });
    const r = await page.evaluate(() => ({ resumen: window.__bim.resumen, medidas: window.__bim.medidas, error: window.__bim.error }));
    const nombre = `bim-${f.replace(/\.ifc$/, '').replace(/[^a-z0-9]+/gi, '_').toLowerCase()}-${modo}${int === '1' ? '-neteo' + (techo === 'fv' ? '-fv' : '') : ''}`;
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/${nombre}.png` });
    console.log(nombre, JSON.stringify(r), err.slice(0, 3));
    await page.close();
  }
} finally { await browser.close(); }
