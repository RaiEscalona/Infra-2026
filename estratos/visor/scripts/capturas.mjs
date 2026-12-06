// Capturas de verificación con Chromium del sistema (playwright-core). Uso: node scripts/capturas.mjs [base_url] [escena...]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.argv[2] ?? 'http://127.0.0.1:5180';
const only = process.argv.slice(3);
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../capturas');
fs.mkdirSync(OUT, { recursive: true });
const exe = process.env.CHROME ?? ['/usr/bin/chromium', '/usr/bin/google-chrome', '/opt/microsoft/msedge/msedge'].find((p) => fs.existsSync(p));
const gl = process.env.GL ?? 'swiftshader';
const browser = await chromium.launch({
  executablePath: exe, headless: true,
  args: gl === 'swiftshader' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${gl}`],
});
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

const idle = (ms = 45000) => page.evaluate((ms) => new Promise((r) => {
  const m = window.__visor?.map; if (!m) return r('sin mapa');
  const done = () => r('idle'); const t = setTimeout(() => r('timeout'), ms);
  const chk = () => { if (m.loaded() && m.areTilesLoaded() && !m.isMoving()) { clearTimeout(t); done(); } else m.once('idle', () => { clearTimeout(t); done(); }); };
  chk();
}), ms);
const go = async (hash, q = 'sinvuelo') => {
  await page.goto(`${BASE}/?${q}&vista=hash&t=${Date.now()}#${hash}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__visor?.ready, null, { timeout: 120000 });
};
const shot = async (name) => { await page.waitForTimeout(800); await page.screenshot({ path: `${OUT}/${name}.png` }); console.log('captura', name); };

// Manifests de prueba (solo en el navegador de prueba) que apuntan a archivos reales ya publicados en data/*/web.
const MOCK = {
  ambiente: { capas: [
    { id: 'verde_aire_por_comuna', nombre: 'Población y PM2,5 por comuna', archivo: 'web/verde_aire_por_comuna.geojson', tipo_geom: 'polygon', campo: 'poblacion', unidades: 'hab', agregacion: 'suma', disciplina: 'social' },
    { id: 'riesgos_prms_inundacion', nombre: 'Inundación (PRMS)', archivo: 'web/riesgos_prms_inundacion.geojson', tipo_geom: 'polygon' },
    { id: 'riesgos_sismos_m4_1a', nombre: 'Sismos M4+ último año', archivo: 'web/riesgos_sismos_m4_1a.geojson', tipo_geom: 'point', campo: 'mag' } ] },
  movilidad: { capas: [
    { id: 'metro_estaciones', nombre: 'Estaciones de Metro', archivo: 'web/metro_estaciones.geojson', tipo_geom: 'point', campo: 'lineas' },
    { id: 'bip_subidas_paradas', nombre: 'Subidas bip! por parada (día laboral)', archivo: 'web/bip_subidas_paradas.geojson', tipo_geom: 'point', campo: 'sub_laboral', unidades: 'subidas', agregacion: 'suma' } ] },
  cielo: { capas: [{ id: 'sitios_cielo_oscuro', nombre: 'Sitios de cielo oscuro', archivo: 'web/sitios_cielo_oscuro.geojson', tipo_geom: 'point', campo: 'tipo' }] },
};
async function mock() {
  await page.route(/\/data\/(\w+)\/manifest\.json/, (route) => {
    const cat = route.request().url().match(/\/data\/(\w+)\/manifest/)[1];
    return MOCK[cat] ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOCK[cat]) }) : route.continue();
  });
}

const scenes = {
  async '01-chile'() { await go('3.6/-36.5/-71.2/0/0'); console.log(await idle()); await shot('01-chile'); },
  async '02-santiago-3d'() { await go('15.6/-33.4175/-70.6065/-32/64'); console.log(await idle()); await shot('02-santiago-3d'); },
  async '03-comuna'() {
    await go('11/-33.42/-70.58/0/30');
    await idle(20000);
    await page.evaluate(() => window.__visor.selectComuna('13114'));
    await page.waitForTimeout(4500); console.log(await idle(30000)); await page.waitForTimeout(2500); await shot('03-comuna');
  },
  async '04-proyecto'() {
    await go('16.4/-33.4168/-70.6038/-35/62'); console.log(await idle());
    await page.evaluate(() => { window.__visor.setTool('proyecto'); window.__visor.placeProject([-70.6038, -33.4168]); });
    await page.waitForTimeout(2500); await idle(20000);
    await page.evaluate(() => { const t = document.querySelector('#p-t'); t.value = '17.5'; t.dispatchEvent(new Event('input')); });
    await page.waitForTimeout(1500);
    await page.click('#p-wi'); await page.waitForTimeout(1500);
    await shot('04-proyecto');
  },
  async '05-noche'() {
    await go('4.3/-27.5/-69.5/15/55', 'sinvuelo&noche=1'); console.log(await idle(40000)); await shot('05-noche');
  },
  async '07-capas-zona'() {
    if (!process.env.MOCK) return;
    await mock();
    await go('12.2/-33.445/-70.64/-20/50'); await idle(20000);
    for (const n of ['Estaciones de Metro', 'Subidas bip!', 'Inundación (PRMS)']) {
      await page.locator('.layer', { hasText: n }).locator('input[type=checkbox]').check(); await page.waitForTimeout(800);
    }
    await page.evaluate(() => window.__visor.setZone(
      { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[-70.67, -33.43], [-70.62, -33.43], [-70.62, -33.46], [-70.67, -33.46], [-70.67, -33.43]]] } },
      'Polígono de prueba', 'Santiago centro'));
    await page.waitForTimeout(5000); console.log(await idle(30000)); await shot('07-capas-zona');
    await page.unroute(/\/data\/(\w+)\/manifest\.json/);
  },
  async '08-uso-overture'() {
    await go('15.4/-33.4400/-70.6505/25/62'); await idle(30000);
    await page.selectOption('#bld-color', 'uso'); await page.waitForTimeout(1500); await idle(15000); await shot('08-uso-overture');
  },
  async '09-sondaje'() {
    await go('15.2/-33.4372/-70.6506/-20/60'); await idle(30000);
    await page.waitForFunction(() => window.__visor?.sims?.regs?.length > 0, null, { timeout: 20000 }).catch(() => {});
    await page.evaluate(() => window.__visor.setTool('sondear'));
    await page.mouse.click(960, 520); await page.waitForTimeout(3500); await idle(15000);
    await page.hover('#sondaje li.lec >> nth=3').catch(() => {}); await page.waitForTimeout(600);
    await shot('09-sondaje');
  },
  async '10-modulo-activo'() {
    await go('14.6/-33.4300/-70.6200/-25/58'); await idle(30000);
    await page.waitForFunction(() => window.__visor?.sims?.regs?.length > 0, null, { timeout: 30000 }).catch(() => {});
    await page.evaluate(() => window.__visor.sims.activar('cielo-comun'));
    await page.evaluate(() => window.__visor.setTool('sondear'));
    await page.mouse.click(900, 560); await page.waitForTimeout(12000); await idle(20000);
    await shot('10-modulo-activo');
  },
  async '11-zona-pilares'() {
    await go('12.3/-33.445/-70.625/-15/55'); await idle(30000);
    await page.waitForFunction(() => window.__visor?.sims?.regs?.length > 0, null, { timeout: 30000 }).catch(() => {});
    await page.evaluate(() => window.__visor.setZone(
      { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[-70.68, -33.42], [-70.58, -33.42], [-70.58, -33.47], [-70.68, -33.47], [-70.68, -33.42]]] } },
      'Polígono dibujado', 'Santiago centro y pericentro'));
    await page.waitForTimeout(20000); await idle(20000); await shot('11-zona-pilares');
  },
  async '06-intro'() {
    await page.goto(`${BASE}/?intro=1`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2500); await shot('06-intro-espacio');
  },
};
for (const [k, fn] of Object.entries(scenes)) {
  if (only.length && !only.some((o) => k.includes(o))) continue;
  try { await fn(); } catch (e) { console.log('fallo', k, e.message); }
}
const info = await page.evaluate(() => { const c = document.createElement('canvas').getContext('webgl2'); const d = c?.getExtension('WEBGL_debug_renderer_info'); return d ? c.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'n/d'; });
console.log('WebGL:', info);
console.log('errores:', [...new Set(errors)].slice(0, 15));
await browser.close();
