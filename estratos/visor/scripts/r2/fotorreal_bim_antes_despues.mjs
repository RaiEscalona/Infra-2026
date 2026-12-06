// R2 · antes/después sobre el fotorrealista: un IFC real (example.ifc) se planta en un lote, apoyado en el suelo REAL (raycast),
// la malla fotorrealista se recorta en su huella (autos/árboles que lo atravesarían) y el divisor separa antes | después.
// Uso: node scripts/r2/fotorreal_bim_antes_despues.mjs [base] [fuente=muestra]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5221';
const FUENTE = process.argv[3] ?? 'muestra';
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../capturas/render');
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/chromium', headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errores = []; page.on('pageerror', (e) => errores.push(String(e).slice(0, 300)));
const LL = [-70.7456, -33.4225];
await page.goto(`${BASE}/?sinvuelo&vista=hash&fotorreal=${FUENTE}#17.6/${LL[1]}/${LL[0]}/20/60`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__visor?.map?.loaded?.(), null, { timeout: 120000 });
await page.evaluate(async () => {
  const m = window.__visor.map;
  for (const id of ['edificios', 'sat']) if (m.getLayer(id)) m.setLayoutProperty(id, 'visibility', 'none');
  const P = await import('/src/photoreal.ts'); await P.enablePhotoreal(m);
});
await page.waitForFunction(() => window.__fotorreal?.tiles.root && !window.__fotorreal.cargando(), null, { timeout: 120000, polling: 500 });
await page.waitForTimeout(2000);
const res = await page.evaluate(async () => {
  const f = window.__fotorreal, m = window.__visor.map;
  // lote libre: el punto más plano (techo ≈ suelo) de una grilla alrededor del ancla
  let mejor = null;
  for (let x = -160; x <= 160; x += 20) for (let z = -160; z <= 160; z += 20) {
    let max = -1e9, min = 1e9, n = 0;
    for (let dx = -14; dx <= 14; dx += 7) for (let dz = -7; dz <= 7; dz += 7) { const h = f.alturaEn(x + dx, z + dz, 'techo'); if (h == null) continue; n++; max = Math.max(max, h); min = Math.min(min, h); }
    if (n < 12) continue; const s = max - min + Math.abs(min) * 0.3 + Math.hypot(x, z) * 0.004;
    if (!mejor || s < mejor.s) mejor = { x, z, s, rango: max - min };
  }
  const [lon0, lat0] = f.ancla; const kx = 111320 * Math.cos(lat0 * Math.PI / 180), ky = 110540;
  const ll = (x, z) => [lon0 + x / kx, lat0 - z / ky];
  const lote = ll(mejor.x, mejor.z);
  const suelo = f.alturaEn(mejor.x, mejor.z, 'suelo') ?? 0;
  // IFC real → malla real (Worker) → capa BIM en el lote, girada 20°, base en el suelo real
  const datos = await (await fetch('/data/neteo/ifc_muestras/example.ifc')).arrayBuffer();
  const { mallaIfc } = await import('/src/sim/neteo/ifc/malla.ts');
  const { crearCapaBim } = await import('/src/sim/neteo/ifc/malla_capa.ts');
  const malla = await mallaIfc(datos, 'example.ifc');
  const capa = await crearCapaBim(m, malla, lote, 20, { THREE: f.THREE });
  capa.ponerBase(suelo); capa.ponerIntervenciones({ fachadas: true, techo: true, techoTipo: 'verde' });
  window.__bim = capa;
  // recorte del fotorrealista en la huella del BIM (+1 m): 26×11 m girado 20°
  const a = 20 * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const esq = [[-13.5, -6], [13.5, -6], [13.5, 6], [-13.5, 6]].map(([u, v]) => ll(mejor.x + u * c - v * s, mejor.z + u * s + v * c));
  f.recortar([{ anillo: esq }]); window.__esq = esq;
  m.jumpTo({ center: lote, zoom: 19.3, pitch: 62, bearing: 25 });
  return { lote, mejor, suelo, mallaMs: malla.ms, stats: capa.stats };
});
await page.waitForTimeout(1500);
await page.waitForFunction(() => !window.__fotorreal.cargando(), null, { timeout: 60000, polling: 500 }).catch(() => {});
await page.waitForTimeout(800);
const set = (d) => page.evaluate((d) => { window.__fotorreal.ponerDivisor(d); window.__bim.ponerDivisor(d); }, d);
await set(1); await page.waitForTimeout(500); await page.screenshot({ path: `${OUT}/fr-${FUENTE}-bim-1-antes.png` });
await set(null); await page.waitForTimeout(500); await page.screenshot({ path: `${OUT}/fr-${FUENTE}-bim-2-despues.png` });
await set(0.5); await page.waitForTimeout(500); await page.screenshot({ path: `${OUT}/fr-${FUENTE}-bim-3-divisor.png` });
res.errores = errores;
console.log(JSON.stringify(res, null, 1));
await browser.close();
