// D2 · fachadas con presencia: Edificio → Optimizar en la torre de Huérfanos y capturas antes/después desde el O y el E
// (150–250 m) y en «Mirar desde aquí» (vista dron). Uso: node scripts/capturas_d2.mjs [base_url] [sufijo]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5240';
const SUF = process.argv[3] ?? '';
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../capturas/d2'); fs.mkdirSync(OUT, { recursive: true });
const TORRE = [-70.6450, -33.4386];
const TORRE_ANCLA = [-70.64479, -33.43866];
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium', headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`] });
const W = 1440, H = 900; let fallos = 0;
const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
const errores = []; page.on('pageerror', (e) => errores.push(String(e.message).slice(0, 200)));
page.on('console', (m) => { if (m.type() === 'error') errores.push('console: ' + m.text().slice(0, 200)); });
const idle = (ms = 20000) => page.evaluate((ms) => new Promise((r) => { const m = window.__visor.map; const t = setTimeout(r, ms); m.once('idle', () => { clearTimeout(t); r(); }); }), ms);
const shot = async (n) => { await page.waitForTimeout(900); await page.screenshot({ path: `${OUT}/${n}${SUF}.png` }); console.log('captura', `${OUT}/${n}${SUF}.png`); };
const paso = async (p) => { await page.evaluate(() => document.querySelector('vite-error-overlay')?.remove()); await page.click(`.nl-steps button[data-p="${p}"]`); };
try {
  await page.goto(`${BASE}/?fotorreal=off&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__visor?.ready && window.__visor?.sims?.regs?.length > 0 && window.__visor?.shell, null, { timeout: 120000 }); await idle();
  await page.evaluate((c) => window.__visor.map.jumpTo({ center: c, zoom: 17, pitch: 50, bearing: -20 }), TORRE); await idle(); await page.waitForTimeout(1000);
  await page.click('#nt-herr [data-tool="edificio"]');
  const pt = await page.evaluate((c) => { const p = window.__visor.map.project(c); return [Math.round(p.x), Math.round(p.y)]; }, TORRE_ANCLA);
  await page.mouse.click(pt[0], pt[1]); await page.waitForTimeout(5000);
  await page.click('#nt-menu [data-m="optimizar"]'); await page.waitForTimeout(4000);
  await paso('netear'); await page.waitForFunction(() => window.__neteo.S.fins.length > 0 || window.__neteo.S.corrida?.fin, null, { timeout: 60000 }).catch(() => {});
  await page.waitForFunction(() => !!window.__neteo.S.escenaRes, null, { timeout: 30000 }).catch(() => {}); await page.waitForTimeout(3000);
  await page.evaluate(() => window.__neteo.capa?.saltar?.()); await page.waitForTimeout(19000);
  const info = await page.evaluate(() => {
    const S = window.__neteo.S; const e = (S.escenaRes?.edificios ?? []).find((x) => x.foco);
    return { foco: e?.id, alto: e?.altura_m, fach: e?.fachadas?.map((f) => [f.orientacion, f.tipo, f.z_desde, f.z_hasta]), techo: e?.techo?.tipo, stats: window.__neteo.capa?.stats?.(), punto: window.__visor.shell.estado().sel?.punto };
  });
  console.log(JSON.stringify(info));
  const centro = info.punto ?? TORRE_ANCLA;
  // cámara desde un punto a `d` m en dirección `az` (0 = N, 90 = E) del edificio, a `h` m de altura, mirando a 30 m de la torre
  const vista = async (az, d, h, nombre) => {
    // centro en el pie de la torre, desplazado hacia abajo con padding; zoom ajustado hasta que la cámara quede a `d` m
    const real = await page.evaluate(([c, az, d, h]) => {
      const m = window.__visor.map; const pitch = 63;
      const k = Math.PI / 180; const z = Math.log2((1350 * 40075016 * Math.cos(c[1] * k)) / (512 * d));
      m.jumpTo({ center: c, bearing: (az + 180) % 360, pitch, zoom: z, padding: { top: 470, bottom: 0, left: 0, right: 360 } });
      const dist = d;
      return Math.round(dist);
    }, [centro, az, d, h]);
    console.log(nombre, 'distancia cámara–pie de la torre', real, 'm');
    await idle(); await page.waitForTimeout(1500);
    for (const v of ['A', 'B']) {
      await page.evaluate((v) => window.__neteo.capa.ponerVariante(v), v); await page.waitForTimeout(1500);
      await shot(`${nombre}-${v === 'A' ? 'antes' : 'despues'}`);
    }
  };
  await vista(262, 210, 80, 'oeste-200m');
  await vista(98, 210, 80, 'este-200m');
  await vista(12, 200, 80, 'norte-180m');
  const fps = await page.evaluate(() => new Promise((r) => { let n = 0; const t0 = performance.now(); const m = window.__visor.map; const f = () => { m.triggerRepaint(); n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else r(Math.round(n / ((performance.now() - t0) / 1000))); }; requestAnimationFrame(f); }));
  console.log('fps (headless, repintando):', fps, 'stats', JSON.stringify(await page.evaluate(() => window.__neteo.capa?.stats?.())));
  if (process.env.INM !== '0') {
    await page.click('#nc-mirar').catch(async () => { await paso('comparar'); await page.click('#nc-mirar'); }); await page.waitForTimeout(10000);
    await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /^despu[eé]s$/i.test(x.textContent.trim()) && x.offsetParent && document.body.classList.contains('inmersion')); b?.click(); }); await page.waitForTimeout(2000);
    await shot('inm-calle');
    await page.evaluate(() => window.__neteoInmDronApi?.subir?.()); await page.waitForTimeout(6000);
    await shot('inm-dron');
  }
} catch (e) { fallos++; console.log('fallo', e.message.slice(0, 300)); await shot('error'); }
console.log('errores de página:', errores.length, errores.slice(0, 6));
await browser.close();
process.exit(fallos ? 1 : 0);
