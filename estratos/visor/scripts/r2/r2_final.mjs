// R2 · verificación final: fotorrealista por defecto en 5 puntos, visita fría (contexto nuevo) y con caché (mismo contexto,
// Service Worker). Mide ms hasta nítido (velo → revelado) y la calidad (error en pantalla de las teselas visibles).
// Uso: node scripts/r2/r2_final.mjs [base] [puntos...]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5221';
const P = {
  centro: '16.9/-33.4378/-70.6506/20/60', sanhattan: '16.6/-33.4155/-70.6060/40/62', independencia: '16.6/-33.4170/-70.6610/30/62',
  'cerro-navia': '17/-33.4225/-70.7456/0/60', nunoa: '17/-33.4566/-70.5975/330/60',
};
const sel = process.argv.slice(3).length ? process.argv.slice(3) : Object.keys(P);
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../capturas/render');
const red = (s) => String(s).replace(/(access_token|key|session)=[^&\s"']+/gi, '$1=***');
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan'] });
const filas = [];
for (const k of sel) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  for (const tag of ['fria', 'cache']) {
    const page = await ctx.newPage(); const errores = [];
    page.on('pageerror', (e) => errores.push(red(e).slice(0, 160)));
    const t0 = Date.now();
    await page.goto(`${BASE}/?vista=hash&sinvuelo${process.env.Q ?? ""}#${P[k]}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${OUT}/r2-final-${k}-${tag}-0-velo.png` });
    await page.waitForFunction(() => window.__r2Inicio, null, { timeout: 60000 }).catch(() => errores.push('sin __r2Inicio'));
    const ini = await page.evaluate(() => window.__r2Inicio);
    const ms_pagina = Date.now() - t0;
    await page.waitForTimeout(1100);   // fundido del velo
    const cal = await page.evaluate(() => window.__fotorreal?.calidad());
    const sw = await page.evaluate(async () => { const c = await caches.open('r2-teselas-v1'); return { controla: !!navigator.serviceWorker?.controller, entradas: (await c.keys()).length }; });
    await page.screenshot({ path: `${OUT}/r2-final-${k}-${tag}.png` });
    const fila = { punto: k, visita: tag, ms_nitido: ini?.ms ?? null, ms_desde_navegacion: ms_pagina, nitido_ok: !ini?.error, errorTarget: cal?.errorTarget, sseP95: cal?.sseP95, sseMax: cal?.sseMax, gruesas: cal?.gruesas, visibles: cal?.visibles, sw, errores: errores.join(' | ') };
    console.log(JSON.stringify(fila)); filas.push(fila);
    await page.close();
  }
  await ctx.close();
}
fs.writeFileSync(`${OUT}/r2-final.json`, JSON.stringify(filas, null, 1));
await browser.close();
