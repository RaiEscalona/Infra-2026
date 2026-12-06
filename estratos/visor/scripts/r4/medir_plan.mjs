// R4 · render del plan. Criterios §B.6 del doc 15 (puntos 2, 3, 4 y 5) con GPU real (Chromium + ANGLE Vulkan, 1440×900):
//   A. Santiago a z10,5 con prismas por celda: paneo (≥ 50 fps) y reposo.
//   B. NETEO tras Netear (Cerro Navia): reposo con el plan visible (0 renders/s).
//   C. 30 planes seguidos (capa.actualizar entre las finalistas): ningún cuadro > 50 ms y `geometries` constante.
//   D. Slider de año 2020 → 2050 (capa.ponerAnio por cuadro): fps contra repintado forzado sin cambios (±10 %), sin construcción.
// Uso (desde visor/): node scripts/r4/medir_plan.mjs [base_url] [salida.json]   SHOT=prefijo para capturas
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = process.argv[2] ?? 'http://127.0.0.1:5227';
const OUT = process.argv[3];
const SHOT = process.env.SHOT;
const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/usr/bin/chromium', headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errores = [];
page.on('pageerror', (e) => errores.push(String(e).slice(0, 200)));
page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text().slice(0, 200)); });
await page.addInitScript(() => {
  window.__r4 = { ft: [], fase: 'pre' };
  let prev = 0; const f = (now) => { if (prev) window.__r4.ft.push([+(now - prev).toFixed(2), window.__r4.fase]); prev = now; requestAnimationFrame(f); };
  requestAnimationFrame(f);
});
const resumen = (ft) => {
  const por = {}; for (const [dt, fase] of ft) (por[fase] ??= []).push(dt);
  const res = {};
  for (const [f, a] of Object.entries(por)) {
    const s = [...a].sort((x, y) => x - y); const q = (k) => s[Math.min(s.length - 1, Math.floor(k * s.length))];
    const tot = a.reduce((x, y) => x + y, 0);
    res[f] = { n: s.length, fps: +(1000 * s.length / tot).toFixed(1), p50: q(0.5), p95: q(0.95), max: s[s.length - 1], sobre50: s.filter((x) => x > 50).length };
  }
  return res;
};
const fase = (f) => page.evaluate((f) => { window.__r4.fase = f; }, f);
const idle = (ms = 20000) => page.evaluate((ms) => new Promise((r) => { const m = window.__visor.map; const t = setTimeout(r, ms); m.once('idle', () => { clearTimeout(t); r(); }); }), ms);
const renders = (ms) => page.evaluate((ms) => new Promise((r) => { const m = window.__visor.map; let n = 0; const on = () => n++; m.on('render', on); setTimeout(() => { m.off('render', on); r(+(n / (ms / 1000)).toFixed(1)); }, ms); }), ms);
const panear = (ms, c, rx, ry) => page.evaluate(({ ms, c, rx, ry }) => new Promise((res) => {
  const m = window.__visor.map; let ang = 0; const t0 = performance.now();
  const loop = (t) => { ang += 0.05; m.jumpTo({ center: [c[0] + Math.cos(ang) * rx, c[1] + Math.sin(ang) * ry], bearing: (ang * 20) % 360 }); if (t - t0 < ms) requestAnimationFrame(loop); else res(); };
  requestAnimationFrame(loop);
}), { ms, c, rx, ry });
const salida = { fecha: new Date().toISOString(), base: BASE, extra: {} };

// ---------- A. Santiago entero (prismas) ----------
await page.goto(`${BASE}/?sinvuelo&vista=hash&t=${Date.now()}${process.env.Q ? '&' + process.env.Q : ''}#10.5/-33.47/-70.65/-20/55`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__visor?.ready, null, { timeout: 120000 });
await page.waitForFunction(() => window.__visor?.sims?.regs?.length > 0, null, { timeout: 60000 }).catch(() => {});
await page.evaluate(() => window.__visor.map.jumpTo({ center: [-70.65, -33.47], zoom: 10.5, pitch: 55, bearing: -20 }));
await page.waitForFunction(() => !!window.__visor.map.getLayer('santiago-prismas'), null, { timeout: 20000 }).catch(() => errores.push('sin capa santiago-prismas'));
await idle(); await page.waitForTimeout(2000);
salida.gpu = await page.evaluate(() => { const c = document.createElement('canvas').getContext('webgl2'); const d = c.getExtension('WEBGL_debug_renderer_info'); return c.getParameter(d.UNMASKED_RENDERER_WEBGL); });
salida.extra.prismas_renderizados = await page.evaluate(() => window.__visor.map.queryRenderedFeatures({ layers: ['santiago-prismas'] }).length);
salida.extra.capas_estilo = await page.evaluate(() => window.__visor.map.getStyle().layers.length);
if (SHOT) await page.screenshot({ path: `${SHOT}-santiago-z10_5.png` });
salida.extra.santiago_reposo_renders_s = await renders(3000);
await fase('A-santiago-z10.5-paneo'); await panear(6000, [-70.65, -33.47], 0.05, 0.03); await fase('pausa');
await page.evaluate(() => window.__visor.map.jumpTo({ center: [-70.65, -33.45], zoom: 12.7, pitch: 60, bearing: -20 }));
await idle(); await page.waitForTimeout(1500);
if (SHOT) await page.screenshot({ path: `${SHOT}-santiago-z12_7.png` });
await fase('A-santiago-z12.7-paneo'); await panear(5000, [-70.65, -33.45], 0.015, 0.01); await fase('pausa');

// ---------- B. NETEO ----------
await page.evaluate(async () => {
  const s = window.__visor.sims; if (s.protagonista?.() !== 'neteo') s.activar('neteo');
  await new Promise((r) => setTimeout(r, 800));
  await window.__neteo.aplicarModo('reestructurar');
  const t0 = performance.now(); while (!window.__neteo.S.base && performance.now() - t0 < 20000) await new Promise((r) => setTimeout(r, 200));
  window.__visor.map.jumpTo({ center: [-70.738, -33.4204], zoom: 16.6, pitch: 58, bearing: -25 });
});
await idle(); await page.waitForTimeout(1500);
await page.evaluate(() => window.__neteo.netear());
await page.waitForFunction(() => window.__neteo.capa?.estado?.().enMapa, null, { timeout: 40000 }).catch(() => errores.push('capa NETEO no apareció'));
await page.waitForTimeout(800);
await page.evaluate(() => window.__neteo.capa?.saltar?.());
await page.waitForTimeout(3000); await idle();
salida.extra.finalistas_con_escena = await page.evaluate(() => (window.__neteo.S.fins ?? []).filter((f) => f.escena).length);
salida.extra.tiene_actualizar = await page.evaluate(() => typeof window.__neteo.capa?.actualizar === 'function');
salida.extra.stats_inicio = await page.evaluate(() => window.__neteo.capa?.stats?.());
salida.extra.neteo_reposo_renders_s = await renders(3000);
if (SHOT) await page.screenshot({ path: `${SHOT}-neteo-plan0.png` });

// ---------- C. 30 planes seguidos ----------
// planes = la escena resultado y 3 variantes (subconjuntos de vegetación y superficies) con id estable, como llegarían de re-soluciones
salida.extra.primer_plan_nuevo_ms = await page.evaluate(() => {
  const e = window.__neteo.S.escenaRes; const v = (k) => ({ ...e, id: `r4-v${k}`, vegetacion: (e.vegetacion ?? []).filter((_, i) => i % 3 !== k), superficies: (e.superficies ?? []).filter((_, i) => i % 4 !== k) });
  window.__r4.planes = [e, v(0), v(1), v(2)];
  const c = window.__neteo.capa; const t0 = performance.now(); c.actualizar(window.__r4.planes[1]); const ms = performance.now() - t0; c.actualizar(e);
  c.reservar(window.__r4.planes); return +ms.toFixed(1);
});
await page.waitForTimeout(4000);   // reservas en ratos ociosos
salida.extra.stats_tras_reserva = await page.evaluate(() => window.__neteo.capa?.stats?.());
const capaAntes = await page.evaluate(() => window.__neteo.capa?.id);
await fase('C-30-planes');
salida.extra.planes = await page.evaluate(() => new Promise((res) => {
  const c = window.__neteo.capa; const es = window.__r4.planes;
  const ms = []; const g0 = c.stats().geometrias; let i = 0; let gMax = g0;
  const paso = () => {
    const t0 = performance.now(); c.actualizar(es[i % es.length]); ms.push(+(performance.now() - t0).toFixed(2));
    i++; requestAnimationFrame(() => { gMax = Math.max(gMax, c.stats().geometrias); if (i < 30) setTimeout(paso, 120); else setTimeout(() => res({ n: i, msActualizar_max: Math.max(...ms), msActualizar_p50: ms.sort((a, b) => a - b)[ms.length >> 1], geometrias_inicio: g0, geometrias_max: gMax, geometrias_fin: c.stats().geometrias, ranuras: c.stats().ranuras }), 300); });
  };
  paso();
}));
await fase('pausa');
salida.extra.misma_capa_tras_30 = (await page.evaluate(() => window.__neteo.capa?.id)) === capaAntes;
if (SHOT) await page.screenshot({ path: `${SHOT}-neteo-plan-ultimo.png` });

// ---------- D. Slider de año ----------
await page.evaluate(() => window.__neteo.capa.actualizar(window.__neteo.S.escenaRes));
await idle(); await page.waitForTimeout(500);
await fase('D-repintado-forzado');
await page.evaluate(() => new Promise((res) => { const m = window.__visor.map; const t0 = performance.now(); const f = () => { m.triggerRepaint(); if (performance.now() - t0 < 4000) requestAnimationFrame(f); else res(); }; f(); }));
await fase('pausa'); await page.waitForTimeout(300);
const g0 = await page.evaluate(() => window.__neteo.capa.stats().geometrias);
await fase('D-slider-anio');
await page.evaluate(() => new Promise((res) => { const c = window.__neteo.capa; const t0 = performance.now(); const f = () => { const u = (performance.now() - t0) / 4000; c.ponerAnio(2020 + 30 * Math.min(1, u)); if (u < 1) requestAnimationFrame(f); else res(); }; f(); }));
await fase('pausa');
salida.extra.slider_geometrias = { antes: g0, despues: await page.evaluate(() => window.__neteo.capa.stats().geometrias) };
if (SHOT) {
  for (const a of [2026, 2032, 2050]) { await page.evaluate((a) => window.__neteo.capa.ponerAnio(a), a); await page.waitForTimeout(400); await page.screenshot({ path: `${SHOT}-anio-${a}.png` }); }
}
salida.extra.final_reposo_renders_s = await renders(3000);

const ft = await page.evaluate(() => window.__r4.ft);
salida.casos = resumen(ft.filter(([, f]) => f !== 'pre' && f !== 'pausa'));
salida.errores = [...new Set(errores)];
console.log(JSON.stringify({ gpu: salida.gpu, casos: salida.casos, extra: salida.extra, errores: salida.errores }, null, 1));
if (OUT) fs.writeFileSync(OUT, JSON.stringify(salida, null, 1));
await browser.close();
