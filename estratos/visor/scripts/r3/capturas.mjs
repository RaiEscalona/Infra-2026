// R3: capturas y fps de la ciudad 3D precalculada. Uso: node scripts/r3/capturas.mjs [solo=centro-aerea,...]
import { chromium } from 'playwright-core';
const BASE = 'http://127.0.0.1:5226/scripts/r3/ciudad3d_prueba.html';
const OUT = new URL('../../capturas/render/', import.meta.url).pathname;
const solo = process.argv[2]?.split(',');
const VISTAS = [
  { n: 'centro-aerea', lon: -70.6506, lat: -33.4378, z: 16.2, pitch: 60, bearing: -30 },
  { n: 'centro-calle', lon: -70.6530, lat: -33.4386, z: 19.2, pitch: 82, bearing: 80 },
  { n: 'nunoa-aerea', lon: -70.5975, lat: -33.4569, z: 16.6, pitch: 58, bearing: 20 },
  { n: 'nunoa-calle', lon: -70.5990, lat: -33.4560, z: 19.3, pitch: 82, bearing: 0 },
  { n: 'cerronavia-aerea', lon: -70.7350, lat: -33.4250, z: 16.8, pitch: 58, bearing: -10 },
  { n: 'cerronavia-calle', lon: -70.7352, lat: -33.4255, z: 19.4, pitch: 82, bearing: 90 },
  { n: 'santiago-lejos', lon: -70.62, lat: -33.43, z: 13.4, pitch: 62, bearing: 70 },
];
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--disable-frame-rate-limit'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[pág]', m.text().slice(0, 300)); });
page.on('pageerror', (e) => console.log('[error]', e.message));
const res = {};
for (const v of VISTAS) {
  if (solo && !solo.includes(v.n)) continue;
  const t0 = Date.now();
  await page.goto(`${BASE}?lon=${v.lon}&lat=${v.lat}&z=${v.z}&pitch=${v.pitch}&bearing=${v.bearing}${process.env.TERRENO ? '&terreno=1' : ''}`, { timeout: 60000 });
  await page.waitForFunction(() => window.__capa, null, { timeout: 60000 });
  const ok = await page.evaluate(() => window.__listo(30000));
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.__listo(10000));
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}r3-${v.n}.png` });
  // paneo: 3 s moviendo la cámara
  const fps = await page.evaluate(async () => {
    const m = window.__map; const ts = []; let last = performance.now();
    return await new Promise((res) => {
      const t0 = performance.now();
      const f = () => { const n = performance.now(); ts.push(n - last); last = n; m.jumpTo({ center: [m.getCenter().lng + 0.000004 * 16, m.getCenter().lat], bearing: m.getBearing() + 0.05 });
        if (n - t0 < 3000) requestAnimationFrame(f); else { ts.sort((a, b) => a - b); res({ fps: +(1000 / (ts.reduce((a, b) => a + b, 0) / ts.length)).toFixed(1), p95: +ts[Math.floor(ts.length * 0.95)].toFixed(1), n: ts.length }); } };
      requestAnimationFrame(f);
    });
  });
  const st = await page.evaluate(() => window.__capa.stats());
  res[v.n] = { listo: ok, s: (Date.now() - t0) / 1000, ...fps, mallas: st.mallas, cacheMB: st.cacheMB, ms: st.msPorCuadro };
  console.log(v.n, JSON.stringify(res[v.n]));
}
if (!solo || solo.includes('fp')) {
  // primera persona desde el mapa ya precargado
  const P = { lon: -70.735456, lat: -33.426732 };
  await page.goto(`${BASE}?lon=${P.lon}&lat=${P.lat}&z=16.5&pitch=55&bearing=0`, { timeout: 60000 });
  await page.waitForFunction(() => window.__capa, null, { timeout: 60000 });
  await page.evaluate(() => window.__listo(30000)); await page.waitForTimeout(1500); await page.evaluate(() => window.__listo(10000));
  const pre = await page.evaluate(() => window.__capa.stats());
  for (const [n, p, rumbo] of [['cerronavia-fp', P, 6], ['centro-fp', { lon: -70.648574, lat: -33.437043 }, -98], ['nunoa-fp', { lon: -70.594972, lat: -33.459240 }, -176]]) {
    if (n !== 'cerronavia-fp') {
      await page.goto(`${BASE}?lon=${p.lon}&lat=${p.lat}&z=16.5&pitch=55&bearing=0`, { timeout: 60000 });
      await page.waitForFunction(() => window.__capa, null, { timeout: 60000 });
      await page.evaluate(() => window.__listo(30000)); await page.waitForTimeout(1500); await page.evaluate(() => window.__listo(10000));
    }
    const r = await page.evaluate(([lo, la, ru]) => window.__fp(lo, la, ru), [p.lon, p.lat, rumbo]);
    await page.waitForTimeout(1500);
    const cargaFP = await page.evaluate(() => window.__ciudad3d.stats());
    await page.screenshot({ path: `${OUT}r3-${n}.png` });
    const fps = await page.evaluate(async () => { window.__girar(1); const a = window.__fpTiempos.length; await new Promise((r) => setTimeout(r, 3000)); const ts = window.__fpTiempos.slice(a); ts.sort((x, y) => x - y); return { fps: +(1000 / (ts.reduce((x, y) => x + y, 0) / ts.length)).toFixed(1), p95: +ts[Math.floor(ts.length * 0.95)].toFixed(1), max: +ts[ts.length - 1].toFixed(1) }; });
    res[n] = { entrada_ms: Math.round(r.tEntrada), descargasAlEntrar: r.stats.downloading, ...fps, mallas: cargaFP.mallas, pre: pre.mallas };
    console.log(n, JSON.stringify(res[n]));
    await page.evaluate(() => { window.__fpStop = true; });
  }
}
await browser.close();
