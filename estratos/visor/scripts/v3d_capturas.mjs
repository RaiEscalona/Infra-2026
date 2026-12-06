// V3D · capturas y medición de las intervenciones 3D (fachadas, lamas, plantas, paneles) en la torre de Huérfanos y en una zona.
// Uso: node scripts/v3d_capturas.mjs <base_url> <etiqueta> [fases: cerca,medio,bim,zona]
// Una sola ventana con GPU real fuera de la pantalla (--window-position=-3000,0); HEADLESS=1 para headless.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5382';
const TAG = process.argv[3] ?? 'x';
const FASES = (process.argv[4] ?? 'cerca,medio,bim,zona').split(',');
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../capturas/v3d'); fs.mkdirSync(OUT, { recursive: true });
const TORRE = [-70.6450, -33.4386], TORRE_ANCLA = [-70.64479, -33.43866], STGO = [-70.6548, -33.4377];
const W = 1440, H = 900;
const headless = process.env.HEADLESS === '1';
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium', headless,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`, '--window-position=-3000,0', `--window-size=${W},${H + 100}`] });
const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
const errores = []; page.on('pageerror', (e) => errores.push(String(e.message).slice(0, 200)));
page.on('console', (m) => { if (m.type() === 'error') errores.push('console: ' + m.text().slice(0, 200)); });
const idle = (ms = 15000) => page.evaluate((ms) => new Promise((r) => { const m = window.__visor.map; const t = setTimeout(r, ms); m.once('idle', () => { clearTimeout(t); r(); }); }), ms).catch(() => {});
const metricas = {};
const medir = async (n) => page.evaluate(async () => {
  const m = window.__visor.map; let fr = 0; const t0 = performance.now();
  await new Promise((r) => { const f = () => { fr++; m.triggerRepaint(); if (performance.now() - t0 < 3000) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
  const s = window.__neteo3d?.stats?.() ?? {};
  return { fps: +(fr / ((performance.now() - t0) / 1000)).toFixed(1), llamadas: s.llamadas, triangulos: s.triangulos, instancias: s.instancias, msConstruir: s.msConstruir };
}).then((r) => { metricas[n] = r; console.log('medida', n, JSON.stringify(r)); });
const shot = async (n, med = true) => { await page.waitForTimeout(900); await page.screenshot({ path: `${OUT}/${TAG}-${n}.png` }); console.log('captura', `${TAG}-${n}`); if (med) await medir(n); };
const clicMapa = async (c) => { const p = await page.evaluate((c) => { const q = window.__visor.map.project(c); return [Math.round(q.x), Math.round(q.y)]; }, c); await page.mouse.click(p[0], p[1]); };
const abrir = async () => {
  await page.goto(`${BASE}/?t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__visor?.ready && window.__visor?.sims?.regs?.length > 0 && window.__visor?.shell, null, { timeout: 120000 });
  await page.waitForFunction(() => !document.getElementById('r2-velo'), null, { timeout: 90000 }).catch(() => {}); await idle(); await page.waitForTimeout(1500);
};
const terminar = () => page.evaluate(() => { const c = window.__neteo3d; if (c) c.ponerT(c.duracion + 1); });
/** Cámara frente a una fachada intervenida del foco: dist m, pitch, alto relativo. */
const frenteFachada = (dist, pitch, zoomExtra = 0) => page.evaluate(({ dist, pitch, zoomExtra }) => {
  const S = window.__neteo.S; const e = S.escenaRes; const b = (e?.edificios ?? []).find((x) => x.foco && x.fachadas?.length) ?? (e?.edificios ?? []).find((x) => x.fachadas?.length);
  if (!b) return 'sin fachada';
  const f = b.fachadas.find((q) => q.tipo === 'brise_jardinera') ?? b.fachadas[0];
  const utm = e.origen.origen_utm; const toLL = (x, y) => {
    const a = 6378137, fl = 1 / 298.257223563, k0 = 0.9996; const e2 = fl * (2 - fl); const ep2 = e2 / (1 - e2); const X = utm[0] + x - 500000, Y = utm[1] + y - 10000000;
    const M = Y / k0; const mu = M / (a * (1 - e2 / 4 - (3 * e2 * e2) / 64 - (5 * e2 ** 3) / 256)); const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
    const p1 = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + (151 * e1 ** 3 / 96) * Math.sin(6 * mu);
    const s1 = Math.sin(p1), c1 = Math.cos(p1), t1 = Math.tan(p1); const N1 = a / Math.sqrt(1 - e2 * s1 * s1); const T1 = t1 * t1; const C1 = ep2 * c1 * c1; const R1 = (a * (1 - e2)) / (1 - e2 * s1 * s1) ** 1.5; const D = X / (N1 * k0);
    const lat = p1 - (N1 * t1 / R1) * (D * D / 2 - (5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * ep2) * D ** 4 / 24);
    const lon = (D - (1 + 2 * T1 + C1) * D ** 3 / 6) / c1; return [-69 + lon * 180 / Math.PI, lat * 180 / Math.PI];
  };
  const [A, B] = f.arista; const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2; const hu = b.huella[0];
  const cx = hu.reduce((s, q) => s + q[0], 0) / hu.length, cy = hu.reduce((s, q) => s + q[1], 0) / hu.length;
  let nx = -(B[1] - A[1]), ny = B[0] - A[0]; const l = Math.hypot(nx, ny); nx /= l; ny /= l; if (nx * (mx - cx) + ny * (my - cy) < 0) { nx = -nx; ny = -ny; }
  const m = window.__visor.map; const zc = Math.min(f.z_hasta, 30) * 0.55 + 4;
  // cámara a `dist` m de la fachada, algo de lado (25°) y mirando hacia arriba/abajo según `pitch` (90 = horizontal)
  const ang = 0.45; const ux = nx * Math.cos(ang) - ny * Math.sin(ang), uy = nx * Math.sin(ang) + ny * Math.cos(ang);
  // cámara a `dist` m de la fachada y a `hc` m de alto, con `pitch`: el centro (en el suelo) cae detrás de la fachada
  const hc = Math.min(f.z_hasta * 0.5, 16) + dist * 0.15; const Lh = hc * Math.tan(pitch * Math.PI / 180); const D = hc / Math.cos(pitch * Math.PI / 180);
  const hacia = toLL(mx + ux * (dist - Lh), my + uy * (dist - Lh));
  const lat = hacia[1]; const mpp = 40075016 * Math.cos(lat * Math.PI / 180) / 512; const fov = 0.6435;
  const z = Math.log2(((m.getCanvas().clientHeight / 2) / Math.tan(fov / 2)) * mpp / D);
  m.setMaxZoom(24);
  const bearing = (Math.atan2(-ux, -uy) * 180) / Math.PI;
  m.jumpTo({ center: hacia, zoom: z, pitch, bearing });
  return { tipo: f.tipo, orient: f.orientacion, z: f.z_hasta, zoom: m.getZoom(), bearing };
}, { dist, pitch, zoomExtra });

try {
  await abrir();
  await page.evaluate((c) => window.__visor.map.jumpTo({ center: c, zoom: 17, pitch: 50, bearing: -20 }), TORRE); await idle(); await page.waitForTimeout(800);
  await page.click('#nt-herr [data-tool="edificio"]'); await clicMapa(TORRE_ANCLA); await page.waitForTimeout(6000); await idle();
  if (FASES.includes('cerca') || FASES.includes('medio')) {
    await page.click('#nt-menu [data-m="optimizar"]'); await page.waitForTimeout(4000);
    await page.click('.nl-steps button[data-p="netear"]');
    await page.waitForFunction(() => window.__neteo.S.fins.length > 0 || window.__neteo.S.corrida?.fin, null, { timeout: 90000 }).catch(() => {});
    await page.waitForFunction(() => !!window.__neteo.S.escenaRes && !!window.__neteo3d, null, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(4000); await terminar(); await idle();
    // ocultar paneles para ver la escena
    await page.addStyleTag({ content: '#info-panel,#ds-panel,.nl-panel{opacity:.0!important;pointer-events:none}' }).catch(() => {});
    if (FASES.includes('debug')) console.log('objetos', await page.evaluate(() => { const r = []; const c = window.__neteo3d; window.__visor.map.style._layers; 
      const esc = []; for (const ly of Object.values(window.__visor.map.style._layers)) if (ly.implementation?.render && ly.id.startsWith('neteo-3d')) esc.push(ly.id);
      return JSON.stringify({ esc, techo: (window.__neteo.S.escenaRes.edificios.find((b) => b.foco) ?? {}).techo, vol: !!(window.__neteo.S.escenaRes.edificios.find((b) => b.foco) ?? {}).volumen }); }));
    if (FASES.includes('cerca')) {
      console.log('fachada', JSON.stringify(await frenteFachada(20, 78)));
      await page.waitForTimeout(2500); await idle(); await terminar(); await shot('cerca');
      console.log('fachada', JSON.stringify(await frenteFachada(11, 80))); await page.waitForTimeout(2500); await idle(); await shot('muy-cerca', false);
      // a medio piso: animación de fases a mitad
      await page.evaluate(() => { const c = window.__neteo3d; c.ponerT(c.duracion * 0.42); }); await shot('cerca-fase', false); await terminar();
    }
    if (FASES.includes('medio')) {
      console.log('fachada', JSON.stringify(await frenteFachada(150, 60))); await page.waitForTimeout(3000); await idle(); await terminar(); await shot('medio');
      await page.evaluate(() => window.__visor.map.jumpTo({ center: [-70.64479, -33.43866], zoom: 18.6, pitch: 35, bearing: 20 })); await page.waitForTimeout(3000); await idle(); await shot('techo');
      if (FASES.includes('debug')) for (const nom of ['neteo-fv', 'neteo-techos', 'neteo-fachadas-cajas', 'neteo-muros-vivos', 'neteo-lamas']) {
        console.log(nom, await page.evaluate((nom) => { const os = (window.__v3dObjs ?? []).filter((o) => o.name === nom); os.forEach((o) => { o.visible = false; }); window.__visor.map.triggerRepaint(); return os.length; }, nom));
        await shot('sin-' + nom, false);
        await page.evaluate((nom) => { (window.__v3dObjs ?? []).filter((o) => o.name === nom).forEach((o) => { o.visible = true; }); }, nom);
      }
    }
    if (FASES.includes('bim')) {
      await page.addStyleTag({ content: '#info-panel,#ds-panel,.nl-panel{opacity:1!important;pointer-events:auto!important}' }).catch(() => {});
      const ok = await page.evaluate(() => { const b = document.querySelector('[data-a="bim"]'); if (b) { b.click(); return true; } return false; });
      if (ok) { await page.waitForTimeout(16000); await shot('bim', false);
        // acercar la cámara del visor BIM (rueda) para ver lamas y plantas de cerca
        await page.mouse.move(520, 480); for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, -300); await page.waitForTimeout(150); }
        await page.waitForTimeout(2500); await shot('bim-cerca', false);
      } else console.log('sin botón BIM');
    }
  }
  if (FASES.includes('zona')) {
    await abrir();
    await page.evaluate((c) => window.__visor.map.jumpTo({ center: c, zoom: 15.6, pitch: 45, bearing: -20 }), STGO); await idle();
    const [c0, c1] = await page.evaluate((c) => { const m = window.__visor.map; const a = m.project(c), b = m.project([c[0] + 250 / 93300, c[1]]); return [[a.x, a.y], [b.x, b.y]].map((p) => p.map(Math.round)); }, STGO);
    await page.click('#nt-herr [data-tool="radio"]'); await page.mouse.click(c0[0], c0[1]); await page.waitForTimeout(300); await page.mouse.move(c1[0], c1[1], { steps: 4 }); await page.mouse.click(c1[0], c1[1]);
    await page.waitForTimeout(8000); await idle();
    await page.click('#nt-menu [data-m="reestructurar"]'); await page.waitForTimeout(1500);
    await page.waitForFunction(() => window.__neteo?.S?.vista === 'encargo' && window.__neteo.viva, null, { timeout: 60000 }).catch(() => {}); await page.waitForTimeout(2500);
    await page.click('.nl-steps button[data-p="netear"]');
    await page.waitForFunction(() => window.__neteo.S.fins.length > 0 || window.__neteo.S.corrida?.fin, null, { timeout: 90000 }).catch(() => {});
    await page.waitForTimeout(5000); await terminar(); await idle();
    await page.addStyleTag({ content: '#info-panel,#ds-panel,.nl-panel{opacity:.0!important;pointer-events:none}' }).catch(() => {});
    await page.evaluate(() => window.__neteo3d?.encuadreAereo({ animar: false })); await page.waitForTimeout(3000); await idle(); await shot('zona');
    console.log('fachada', JSON.stringify(await frenteFachada(40, 70))); await page.waitForTimeout(3000); await idle(); await shot('zona-cerca');
  }
} catch (e) { console.log('fallo', e.message.slice(0, 300)); await page.screenshot({ path: `${OUT}/${TAG}-error.png` }).catch(() => {}); }
console.log('errores de página:', errores.length, errores.slice(0, 6));
fs.writeFileSync(`${OUT}/${TAG}-metricas.json`, JSON.stringify(metricas, null, 1));
await browser.close();
