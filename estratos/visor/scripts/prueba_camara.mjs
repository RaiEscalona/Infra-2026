// Prueba automatizada de la regla "la cámara es del usuario".
// Uso: node scripts/prueba_camara.mjs [base_url]   (GL=vulkan por defecto; sale con código 1 si algo movió la cámara)
// Deja la cámara en Providencia z16 inclinada y verifica que center/zoom/pitch/bearing no cambian al activar cada módulo,
// cambiar año/hora/A-B, sondear con cada módulo, seleccionar una comuna (clic) y dibujar una zona.
import { chromium } from 'playwright-core';

const BASE = process.argv[2] ?? 'http://127.0.0.1:5181';
const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/usr/bin/chromium', headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const VISTA = { center: [-70.6105, -33.4255], zoom: 16, pitch: 60, bearing: -30 };
await page.goto(`${BASE}/?sinvuelo&vista=hash&t=${Date.now()}#16/-33.4255/-70.6105/-30/60`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__visor?.ready, null, { timeout: 120000 });
await page.waitForFunction(() => window.__visor?.sims?.regs?.length > 0, null, { timeout: 60000 });
await page.waitForTimeout(3000);

const cam = () => page.evaluate(() => { const m = window.__visor.map; const c = m.getCenter(); return { lng: c.lng, lat: c.lat, zoom: m.getZoom(), pitch: m.getPitch(), bearing: m.getBearing() }; });
const reset = async () => {
  if (!(await page.evaluate(() => !!window.__visor?.ready).catch(() => false))) await page.waitForFunction(() => window.__visor?.ready, null, { timeout: 120000 });
  await page.evaluate((v) => { window.__visor.map.jumpTo(v); }, VISTA);
};
page.on('crash', () => console.log('  ¡LA PESTAÑA SE CAYÓ (crash)!'));
page.on('request', (r) => { if (r.isNavigationRequest() && r.frame() === page.mainFrame()) console.log('  ¡RECARGA DE PÁGINA!', r.url().slice(0, 100)); });
const fallas = []; let n = 0;
async function caso(nombre, fn, { soloAcercar = false } = {}) {
  try { await reset(); } catch (e) { console.log('  (contexto reiniciado, se reintenta)'); await page.waitForTimeout(3000); await page.waitForFunction(() => window.__visor?.ready, null, { timeout: 120000 }); await reset(); } await page.waitForTimeout(300);
  const a = await cam();
  await fn(); await page.waitForTimeout(2500);
  const b = await cam();
  const dMov = Math.hypot((b.lng - a.lng) * 93000, (b.lat - a.lat) * 111000); // metros aprox. a -33°
  const ok = soloAcercar ? b.zoom >= a.zoom - 0.01 : dMov < 2 && Math.abs(b.zoom - a.zoom) < 0.01 && Math.abs(b.pitch - a.pitch) < 0.1 && Math.abs(b.bearing - a.bearing) < 0.1;
  n++; if (!ok) fallas.push({ nombre, antes: a, despues: b });
  console.log(ok ? 'ok   ' : 'FALLA', nombre, ok ? '' : JSON.stringify({ dMov: Math.round(dMov), dz: +(b.zoom - a.zoom).toFixed(2), dp: +(b.pitch - a.pitch).toFixed(1), db: +(b.bearing - a.bearing).toFixed(1) }));
}
const mods = await page.evaluate(() => window.__visor.sims.regs.filter((r) => r.ok).map((r) => r.mod.id));
const set = (id, v) => page.evaluate(([id, v]) => { const i = document.getElementById(id); i.value = v; i.dispatchEvent(new Event('input')); i.dispatchEvent(new Event('change')); }, [id, v]);

const ESC = await page.evaluate(() => window.__visor.sims.ESCALAS);
const dist = (a, b) => Math.hypot((b.lng - a.lng) * 93000, (b.lat - a.lat) * 111000);
async function caso2(nombre, fn, check) {
  await reset(); await page.waitForTimeout(300); const a = await cam(); await fn(); await page.waitForTimeout(1800);
  const b = await cam(); const r = check(a, b); n++; if (!r.ok) fallas.push({ nombre, antes: a, despues: b });
  console.log(r.ok ? 'ok   ' : 'FALLA', nombre, r.msg ?? '');
}
for (const id of (process.env.SOLO_FINAL ? [] : mods)) {
  const e = ESC[id];
  // activar: dentro de su escala no se mueve; fuera, solo cambia el zoom al borde y sigue centrado en el ancla (misma ciudad)
  await caso2(`activar ${id} (escala ${e?.zoomMin}–${e?.zoomMax})`, () => page.evaluate((id) => window.__visor.sims.activar(id), id), (a, b) => {
    const dentro = !e || (a.zoom >= e.zoomMin && a.zoom <= e.zoomMax);
    const zEsperado = dentro ? a.zoom : (a.zoom < e.zoomMin ? e.zoomMin : e.zoomMax);
    const ok = dist(a, b) < 30 && Math.abs(b.zoom - zEsperado) < 0.05;
    return { ok, msg: `dz ${(b.zoom - a.zoom).toFixed(2)} → z${b.zoom.toFixed(2)}, desplazamiento ${Math.round(dist(a, b))} m` };
  });
  await page.evaluate((id) => window.__visor.sims.activar(id), id); await page.waitForTimeout(1200);
}
// ida y vuelta entre módulos de distinta escala: cielo-comun (z16) → boveda (z10) → cielo-comun restaura la vista
if (!process.env.SOLO_FINAL && mods.includes('cielo-comun') && mods.includes('boveda')) {
  await caso('ida y vuelta cielo-comun → boveda → cielo-comun restaura la vista', async () => {
    await page.evaluate(() => window.__visor.sims.activar('cielo-comun')); await page.waitForTimeout(1500);
    await page.evaluate(() => window.__visor.sims.activar('boveda')); await page.waitForTimeout(1600);
    await page.evaluate(() => window.__visor.sims.activar('cielo-comun')); await page.waitForTimeout(1600);
    await page.evaluate(() => window.__visor.sims.activar('cielo-comun'));
  });
}
// año, hora, A/B y sondeo con un módulo activo (barrio, escala 14–17, z16 dentro): cero movimiento
await page.evaluate(() => window.__visor.sims.activar('barrio'));
await caso('año 2040', () => set('g-anio', '2040'));
await caso('hora 21:00', () => set('g-hora', '21'));
await caso('A/B', () => page.click('#g-ab button[data-v=B]'));
await caso('sondear (z16)', async () => { await page.evaluate(() => window.__visor.setTool('sondear')); await page.mouse.click(720, 480); await page.waitForTimeout(4000); }, { soloAcercar: true });
await page.evaluate(() => window.__visor.sims.activar('barrio'));
await set('g-anio', '2026'); await set('g-hora', '17'); await page.click('#g-ab button[data-v=A]');
// nunca cambia de ciudad: tras activar todos los módulos en secuencia el centro sigue a < 1 km del ancla
await caso2('nunca cambia de ciudad (todos los módulos en secuencia)', async () => {
  for (const id of mods) { await page.evaluate((id) => window.__visor.sims.activar(id), id); await page.waitForTimeout(1300); }
  await page.evaluate((id) => window.__visor.sims.activar(id), mods[mods.length - 1]);
}, (a, b) => ({ ok: dist(a, b) < 1000, msg: `${Math.round(dist(a, b))} m del ancla` }));
console.log('  heap JS MB:', await page.evaluate(() => Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e6)));
await caso('seleccionar comuna (clic en Explorar)', async () => { await page.evaluate(() => window.__visor.setTool('explorar')); await page.mouse.click(720, 480); await page.waitForTimeout(3000); }, { soloAcercar: false });
await caso('dibujar zona (polígono)', () => page.evaluate(() => window.__visor.setZone({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[-70.62, -33.42], [-70.60, -33.42], [-70.60, -33.43], [-70.62, -33.43], [-70.62, -33.42]]] } }, 'Polígono', 'prueba')));
await caso('proyecto (ubicar volumen)', () => page.evaluate(() => { window.__visor.setTool('proyecto'); window.__visor.placeProject([-70.6105, -33.4255]); }));

console.log(`\n${n - fallas.length}/${n} casos sin mover la cámara`);
await browser.close();
process.exit(fallas.length ? 1 : 0);
