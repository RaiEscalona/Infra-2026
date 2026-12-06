// R1 · rendimiento 3D. Mide con GPU real (Chromium headless + ANGLE Vulkan, 1440×900, con vsync) los 4 casos del encargo:
//   1. paneo en Santiago (reposo + paneo, z15.5 pitch 60)            2. NETEO activo tras Netear en Cerro Navia (cerca y vista ancha)
//   3. entrada a primera persona («Mirar desde aquí»), por fase       4. dentro: reposo, arrastre, antes → después y salida
// Uso: node scripts/medir_render.mjs [base_url] [salida.json]   (Q=param extra de la URL, p. ej. Q=sinterreno)
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = process.argv[2] ?? 'http://127.0.0.1:5220';
const OUT = process.argv[3];
const SOLO = (process.env.CASOS ?? '1,2,3,4').split(',');
const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/usr/bin/chromium', headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errores = [];
page.on('pageerror', (e) => errores.push(String(e).slice(0, 200)));
page.on('console', (m) => { if (m.type() === 'error' || /context lost|CONTEXT_LOST/i.test(m.text())) errores.push(m.text().slice(0, 200)); });

// registrador de cuadros: [dt, fase] por rAF, más renders del mapa
await page.addInitScript(() => {
  window.__r1 = { ft: [], fase: 'pre', renders: 0 };
  let prev = 0; const f = (now) => { if (prev) window.__r1.ft.push([+(now - prev).toFixed(2), window.__inmersion?.fase && window.__r1.fase === 'inm' ? 'inm-' + window.__inmersion.fase : window.__r1.fase]); prev = now; requestAnimationFrame(f); };
  requestAnimationFrame(f);
});
const resumen = (ft) => {
  const por = {};
  for (const [dt, fase] of ft) (por[fase] ??= []).push(dt);
  const res = {};
  for (const [f, a] of Object.entries(por)) {
    const s = [...a].sort((x, y) => x - y); const q = (k) => s[Math.min(s.length - 1, Math.floor(k * s.length))];
    const tot = a.reduce((x, y) => x + y, 0);
    res[f] = { n: s.length, fps: +(1000 * s.length / tot).toFixed(1), p50: q(0.5), p95: q(0.95), max: s[s.length - 1], sobre33: s.filter((x) => x > 33.4).length };
  }
  return res;
};
const fase = (f) => page.evaluate((f) => { window.__r1.fase = f; }, f);
const idle = (ms = 20000) => page.evaluate((ms) => new Promise((r) => { const m = window.__visor.map; const t = setTimeout(r, ms); m.once('idle', () => { clearTimeout(t); r(); }); }), ms);
const renders = (ms) => page.evaluate((ms) => new Promise((r) => { const m = window.__visor.map; let n = 0; const on = () => n++; m.on('render', on); setTimeout(() => { m.off('render', on); r(+(n / (ms / 1000)).toFixed(1)); }, ms); }), ms);
const panear = (ms, c, rx = 0.01, ry = 0.006) => page.evaluate(({ ms, c, rx, ry }) => new Promise((res) => {
  const m = window.__visor.map; let ang = 0; const t0 = performance.now();
  const loop = (t) => { ang += 0.05; m.jumpTo({ center: [c[0] + Math.cos(ang) * rx, c[1] + Math.sin(ang) * ry], bearing: (ang * 20) % 360 }); if (t - t0 < ms) requestAnimationFrame(loop); else res(); };
  requestAnimationFrame(loop);
}), { ms, c, rx, ry });
const salida = { fecha: new Date().toISOString(), base: BASE, q: process.env.Q ?? '', casos: {}, extra: {} };

await page.goto(`${BASE}/?sinvuelo&vista=hash&t=${Date.now()}${process.env.Q ? '&' + process.env.Q : ''}#15.5/-33.4375/-70.6065/-30/60`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__visor?.ready, null, { timeout: 120000 });
await page.waitForFunction(() => window.__visor?.sims?.regs?.length > 0, null, { timeout: 60000 }).catch(() => {});
await page.evaluate(() => window.__visor.map.jumpTo({ center: [-70.6065, -33.4375], zoom: 15.5, pitch: 60, bearing: -30 }));
await idle(); await page.waitForTimeout(2500);
salida.gpu = await page.evaluate(() => { const c = document.createElement('canvas').getContext('webgl2'); const d = c.getExtension('WEBGL_debug_renderer_info'); return c.getParameter(d.UNMASKED_RENDERER_WEBGL); });

if (SOLO.includes('1')) {
  salida.extra.santiago_reposo_renders_s = await renders(3000);
  await fase('1-santiago-paneo'); await panear(6000, [-70.6065, -33.4375]); await fase('pausa');
  await page.waitForTimeout(1500); await idle();
}
if (SOLO.includes('2') || SOLO.includes('3') || SOLO.includes('4')) {
  // NETEO: modo 1 (Cerro Navia), Netear con el motor, animación saltada
  await page.evaluate(async () => {
    const s = window.__visor.sims; if (s.protagonista?.() !== 'neteo') s.activar('neteo');
    await new Promise((r) => setTimeout(r, 800));
    await window.__neteo.aplicarModo('reestructurar');
    const t0 = performance.now(); while (!window.__neteo.S.base && performance.now() - t0 < 20000) await new Promise((r) => setTimeout(r, 200));
    window.__visor.map.jumpTo({ center: [-70.738, -33.4204], zoom: 16.6, pitch: 58, bearing: -25 });
  });
  await idle(); await page.waitForTimeout(1500);
  await fase('2-netear');
  await page.evaluate(() => window.__neteo.netear());
  await page.waitForFunction(() => window.__neteo.capa?.estado?.().enMapa, null, { timeout: 40000 }).catch(() => errores.push('capa NETEO no apareció'));
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.__neteo.capa?.saltar?.());
  await page.waitForTimeout(2500); await idle(); await fase('pausa');
  salida.extra.neteo_stats = await page.evaluate(() => window.__neteo.capa?.stats?.());
  if (process.env.SHOT) { await page.evaluate(() => window.__visor.map.jumpTo({ center: [-70.738, -33.4204], zoom: 17.4, pitch: 62, bearing: -25 })); await page.waitForTimeout(2500); await idle(); await page.screenshot({ path: process.env.SHOT }); await page.evaluate(() => window.__visor.map.jumpTo({ center: [-70.738, -33.4204], zoom: 16.6, pitch: 58, bearing: -25 })); await idle(); }
  if (SOLO.includes('2')) {
    salida.extra.neteo_reposo_renders_s = await renders(3000);
    await fase('2-neteo-paneo-cerca'); await panear(5000, [-70.738, -33.4204], 0.002, 0.0012); await fase('pausa');
    await page.evaluate(() => window.__visor.map.jumpTo({ center: [-70.738, -33.4204], zoom: 15, pitch: 55, bearing: -25 }));
    await idle(); await page.waitForTimeout(800);
    await fase('2-neteo-paneo-ancho'); await panear(5000, [-70.738, -33.4204], 0.006, 0.004); await fase('pausa');
    salida.extra.neteo_stats_ancho = await page.evaluate(() => window.__neteo.capa?.stats?.());
    await page.evaluate(() => window.__visor.map.jumpTo({ center: [-70.738, -33.4204], zoom: 16.6, pitch: 58, bearing: -25 }));
    await idle(); await page.waitForTimeout(800);
  }
}
if (SOLO.includes('3') || SOLO.includes('4')) {
  await fase('inm');
  const t0 = Date.now();
  await page.evaluate(() => { const r = window.__visor.sims.regs.find((x) => x.mod.id === 'neteo'); window.__r1.salir = null; r.mod.entrar(r.ctx, null).then((s) => { window.__r1.salir = s; }).catch((e) => console.error('entrar', String(e))); });
  await page.waitForFunction(() => window.__inmersion?.fase === 'libre', null, { timeout: 60000 }).catch(() => errores.push('no llegó a libre'));
  salida.extra.ms_hasta_libre = Date.now() - t0;
  await fase('4-libre-reposo'); await page.waitForTimeout(3000);
  await fase('4-arrastre');
  await page.mouse.move(700, 400); await page.mouse.down();
  for (let i = 0; i < 60; i++) { await page.mouse.move(700 + i * 6, 400 + Math.sin(i / 6) * 40); await page.waitForTimeout(30); }
  await page.mouse.up();
  await fase('4-antes-despues');
  await page.evaluate(() => window.__neteoInm?.ir?.('despues'));
  await page.waitForTimeout(6000);
  await fase('4-despues-reposo'); await page.waitForTimeout(2000);
  salida.extra.inm_stats = await page.evaluate(() => ({ ...(window.__neteoInm?.stats ?? {}), renders: window.__inmersion?.renders }));
  await fase('inm'); await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__inmersion?.fase === 'fuera', null, { timeout: 20000 }).catch(() => {});
  await fase('5-vuelta-mapa'); await page.waitForTimeout(2500);
  await fase('pausa'); await page.waitForTimeout(1500);
  salida.extra.tras_salir_reposo_renders_s = await renders(3000);
  salida.extra.capa_tras_salir = await page.evaluate(() => window.__neteo.capa?.estado?.().enMapa ?? null);
}
const ft = await page.evaluate(() => window.__r1.ft);
salida.casos = resumen(ft.filter(([, f]) => f !== 'pre' && f !== 'pausa'));
salida.errores = [...new Set(errores)];
console.log(JSON.stringify({ casos: salida.casos, extra: salida.extra, errores: salida.errores }, null, 1));
if (OUT) fs.writeFileSync(OUT, JSON.stringify(salida, null, 1));
await browser.close();
