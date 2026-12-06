// Precalcula el resultado del motor para el edificio de la demo (una vez) → data/neteo/escenas/demo-edificio/.
// Uso: node scripts/demo/precalcular.mjs [base_url] [lon,lat]   (sin lon,lat: lista candidatos en Providencia)
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5401';
const PUNTO = process.argv[3]?.split(',').map(Number);
const OUT = process.env.OUT ?? path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../../data/neteo/escenas/demo-edificio');
const ZONA = [-70.6095, -33.4255];   // Providencia: Av. Providencia con Pedro de Valdivia
const VENTANA = !!process.env.VENTANA;   // con malla de Google y GPU real: mide la calibración del edificio contra la malla
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: !VENTANA, args: VENTANA ? ['--window-position=-3000,0', '--window-size=1440,990', '--ignore-gpu-blocklist'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.on('console', (m) => { if (/^n /.test(m.text())) console.log(m.text().slice(0,400)); }); page.on('pageerror', (e) => console.log('pageerror', String(e.message).slice(0, 160)));
const idle = (ms = 15000) => page.evaluate((ms) => new Promise((r) => { const m = window.__visor.map; const t = setTimeout(r, ms); m.once('idle', () => { clearTimeout(t); r(); }); }), ms);
await page.goto(`${BASE}/?${VENTANA ? '' : 'fotorreal=off&'}sinbienvenida&sinvuelo`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__visor?.ready && window.__visor?.sims?.regs?.length > 0 && window.__visor?.shell, null, { timeout: 120000 });
const centro = PUNTO ?? ZONA;
await page.evaluate((c) => window.__visor.map.jumpTo({ center: c, zoom: 17.2, pitch: 0, bearing: 0 }), centro); await idle(); await page.waitForTimeout(1500);
if (!PUNTO) {
  const cands = await page.evaluate(() => {
    const m = window.__visor.map; const L = m.getLayer('edificios'); const fs = L ? m.querySourceFeatures(L.source, { sourceLayer: L.sourceLayer }) : []; console.log('n vis', L && m.getLayoutProperty('edificios','visibility')); const out = new Map(); console.log('n', fs.length, JSON.stringify(fs[0]?.properties));
    for (const f of fs) { const p = f.properties; const h = Number(p.render_height ?? p.height ?? 0); if (h < 11 || h > 19.5) continue;
      const g = f.geometry; const r = g.type === 'Polygon' ? g.coordinates[0] : g.coordinates[0][0];
      let x = 0, y = 0; for (const [a, b] of r) { x += a; y += b; } x /= r.length; y /= r.length;
      const k = `${x.toFixed(5)},${y.toFixed(5)}`; out.set(k, { k, h, n: r.length, cls: p.class ?? p.subtype ?? '' }); }
    return [...out.values()].slice(0, 40);
  });
  console.log(JSON.stringify(cands, null, 0));
  await browser.close(); process.exit(0);
}
await page.click('#nt-herr [data-tool="edificio"]');
const pt = await page.evaluate((c) => { const p = window.__visor.map.project(c); return [Math.round(p.x), Math.round(p.y)]; }, PUNTO);
await page.mouse.click(pt[0], pt[1]); await page.waitForTimeout(4000);
console.log('sel', await page.evaluate(() => JSON.stringify(window.__visor.shell.estado().sel?.sub)));
await page.evaluate(() => window.__visor.shell.accion('optimizar'));
await page.waitForFunction(() => window.__neteo.S.motor === 'listo' && window.__neteo.S.base, null, { timeout: 90000 });
console.log('X', await page.evaluate(() => JSON.stringify({ X: window.__neteo.S.escena?.X, mut: window.__neteo.S.R.mutable, capex: window.__neteo.S.R.restricciones.filter((r) => r.metrica === 'costo.capex_uf') })));
if (process.env.ENCARGO) {
  await page.evaluate((t) => window.__neteo.acciones.interpretar(t), process.env.ENCARGO);
  await page.waitForTimeout(2500);
  console.log('R', await page.evaluate(() => JSON.stringify({ mut: window.__neteo.S.R.mutable, capex: window.__neteo.S.R.restricciones.filter((r) => r.metrica === 'costo.capex_uf'), sin: window.__neteo.S.sinInterpretar })));
}
await page.evaluate(() => window.__neteo.netear());
await page.waitForFunction(() => window.__neteo.S.fins.length > 0 && window.__neteo.S.escenaRes, null, { timeout: 90000 });
const res = { escenas: [] };
for (let i = 0; i < 3; i++) {
  await page.evaluate((i) => { window.__neteo.S.escenaRes = null; window.__neteo.acciones.elegir(i); }, i);
  await page.waitForFunction(() => !!window.__neteo.S.escenaRes, null, { timeout: 30000 }).catch(() => {});
  res.escenas.push(await page.evaluate(() => window.__neteo.S.escenaRes));
}
if (VENTANA) {
  await page.evaluate((i) => window.__neteo.acciones.elegir(i), Number(process.env.ELEGIDA ?? 1));
  const t0 = Date.now(); let inf = null;
  while (Date.now() - t0 < 60000) { await page.waitForTimeout(3000); inf = await page.evaluate(() => (window.__neteo.capa?.calibracion?.() ?? []).find((x) => x)).catch(() => null); if (inf && inf.hRef != null && !/cargando/.test(inf.motivo)) break; }
  console.log('CAL', JSON.stringify(inf && { hDato: inf.hDato, hRef: inf.hRef, estimado: inf.estimado, motivo: inf.motivo, validas: inf.validas }));
  await page.screenshot({ path: `${OUT}/cal.png` });
}
const d = await page.evaluate(() => { const S = window.__neteo.S; return { base: S.base, R: S.R, texto: S.texto, lineaBase: S.lineaBase, escena: S.escena, fins: S.fins.map((f) => ({ ...f, escena: undefined })), avisos: S.avisos, sel: window.__visor.shell.estado().sel }; });
fs.mkdirSync(OUT, { recursive: true });
const plan = res.escenas.map((e) => ({ est: e?.plan_edificio?.estrategia, its: (e?.edificios ?? []).find((x) => x.foco)?.intervenciones?.map((x) => x.plan_id), veg: (e?.vegetacion ?? []).length, vol: !!(e?.edificios ?? []).find((x) => x.foco)?.volumen }));
console.log(JSON.stringify(plan));
fs.writeFileSync(`${OUT}/base.json`, JSON.stringify(d.base));
fs.writeFileSync(`${OUT}/resultado.json`, JSON.stringify({ version: 'neteo-demo-edificio/0.1', creado: new Date().toISOString(), punto: PUNTO, sel: d.sel, R: d.R, texto: d.texto, escena: d.escena, avisos: d.avisos, fins: d.fins, escenas: res.escenas }));
fs.writeFileSync(`${OUT}/linea_base.json`, JSON.stringify(d.lineaBase));
console.log('guardado en', OUT);
await browser.close();
