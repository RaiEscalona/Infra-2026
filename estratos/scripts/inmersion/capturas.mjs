// Capturas de verificación de la inmersión (Cielo Común). Uso, desde cualquier carpeta:
//   GL=vulkan node scripts/inmersion/capturas.mjs [base_url] [escena...]
// Escenas: providencia, vicuna, centro, transicion, proyecto. Salida: visor/capturas/inmersion/.
import { chromium } from '/home/jeanfb/proyectos/Infra-2026/estratos/visor/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';

const BASE = process.argv[2] ?? 'http://127.0.0.1:5199';
const only = process.argv.slice(3);
const OUT = '/home/jeanfb/proyectos/Infra-2026/estratos/visor/capturas/inmersion';
fs.mkdirSync(OUT, { recursive: true });
const gl = process.env.GL ?? 'vulkan';
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium', headless: true,
  args: gl === 'swiftshader' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${gl}`],
});
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' || m.text().includes('[inmersion]')) errors.push(m.text()); });

const FECHA = '2026-12-05';
const idle = (ms = 30000) => page.evaluate((ms) => new Promise((r) => {
  const m = window.__visor?.map; if (!m) return r('sin mapa'); const t = setTimeout(() => r('timeout'), ms);
  if (m.loaded() && m.areTilesLoaded() && !m.isMoving()) { clearTimeout(t); r('idle'); } else m.once('idle', () => { clearTimeout(t); r('idle'); });
}), ms);
async function ir(lon, lat) {
  await page.goto(`${BASE}/?sinvuelo&t=${Date.now()}#16.3/${lat}/${lon}/0/30`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__visor?.ready && window.__inmersion?.entrar, null, { timeout: 120000 });
  console.log('mapa', await idle());
}
const shot = async (n) => { await page.screenshot({ path: `${OUT}/${n}.png` }); console.log('captura', n); };
async function entrar(lon, lat, op = {}) {
  await page.evaluate(([lon, lat, op]) => { window.__entrada = window.__inmersion.entrar(lon, lat, op).then(() => 'ok', (e) => String(e)); }, [lon, lat, { fecha: FECHA, hora: 23, ...op }]);
  console.log('entrar', await page.evaluate(() => window.__entrada));
  await page.waitForTimeout(op.sinTransicion ? 2500 : 7600);
}
const estado = () => page.evaluate(() => { const s = window.__inmersion?.estado; if (!s) return null;
  return { n: s.n, sqm: s.sqmCenit?.toFixed(2), sqmModelo: s.sqmModelo?.toFixed(2), usaGan: s.usaGan, nelm: s.nelmHoy?.toFixed(2), frac: s.luz?.frac?.toFixed(2), cerca: s.luz?.cerca?.toFixed(2), gan: s.ganMed, nGan: s.nGan, edificios: s.edificios, fuente: s.fuenteEdif, relieve: s.relieve, luminarias: s.luminarias, rumbo: s.rumbo, observador: s.observador?.map((v) => v.toFixed(1)), zooms: s.zoomsEdif, luna: s.luna() && { alt: s.luna().altitude.toFixed(1), az: s.luna().azimuth.toFixed(0) } }; });
const mirar = (alt, az, fov) => page.evaluate(([a, z, f]) => window.__inmersion.estado.mirar(a, z, f), [alt, az, fov]);
const salir = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(1200); };

async function lugar(nombre, lon, lat) {
  await ir(lon, lat);
  await entrar(lon, lat);
  const e = await estado(); console.log(nombre, JSON.stringify({ ...e, horizonteUrbano: undefined, horizonteProyecto: undefined }));
  const fps = await page.evaluate(() => new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else r((n * 1000 / (performance.now() - t0)).toFixed(1)); }; requestAnimationFrame(f); }));
  console.log(nombre, 'fps', fps);
  await shot(`${nombre}-1-mirando-arriba`);
  await mirar(12, e.rumbo, 75); await page.waitForTimeout(600); await shot(`${nombre}-2-calle`);
  await mirar(88, 180, 100); await page.waitForTimeout(600); await shot(`${nombre}-3-cenit`);
  await mirar(35, 180, 80);
  await page.evaluate(() => window.__inmersion.estado.constelaciones(true)); await page.waitForTimeout(1500); await shot(`${nombre}-4-constelaciones-sur`);
  await page.evaluate(() => { window.__inmersion.estado.constelaciones(false); window.__inmersion.estado.ponerModo('natural'); }); await page.waitForTimeout(2600); await shot(`${nombre}-5-sin-luz-sur`);
  await salir();
}

const escenas = {
  providencia: () => lugar('providencia', -70.6042, -33.4188),
  vicuna: () => lugar('vicuna', -70.7108, -30.0322),
  centro: () => lugar('centro', -70.6506, -33.4378),
  async transicion() {
    const lon = -70.6042, lat = -33.4188;
    await ir(lon, lat);
    await page.evaluate(([lon, lat]) => { window.__entrada = window.__inmersion.entrar(lon, lat, { fecha: '2026-12-05', hora: 23 }); }, [lon, lat]);
    for (let i = 0; i < 12; i++) { await page.waitForTimeout(700); await shot(`transicion-${String(i).padStart(2, '0')}`); }
    await salir(); await page.waitForTimeout(800); await shot('transicion-99-vuelta-al-mapa');
  },
  async luna() {
    const lon = -70.7108, lat = -30.0322;
    await ir(lon, lat);
    await entrar(lon, lat, { fecha: '2026-12-20', hora: 23, sinTransicion: true });
    const e = await estado(); console.log('luna', JSON.stringify(e));
    if (e?.luna) { await mirar(Number(e.luna.alt) + 8, Number(e.luna.az), 70); await page.waitForTimeout(1200); await shot('vicuna-6-luna-20dic'); await mirar(Number(e.luna.alt), Number(e.luna.az), 4); await page.waitForTimeout(800); await shot('vicuna-7-luna-zoom'); }
    await salir();
  },
  async proyecto() {
    const lon = -70.6042, lat = -33.4188;
    await ir(lon, lat);
    await entrar(lon, lat, { sinTransicion: true });
    // el proyecto va donde hoy el horizonte urbano es más bajo (fuera de la calle principal), a 45 m
    const g = await page.evaluate(() => ({ h: window.__inmersion.estado.horizonteUrbano, r: window.__inmersion.estado.rumbo }));
    let az = 0, min = 99; for (let a = 0; a < 360; a++) { const dr = Math.abs(((a - g.r + 540) % 360) - 180); if (dr < 35 || dr > 145) continue; if (g.h[a] < min) { min = g.h[a]; az = a; } }
    console.log('proyecto en az', az, 'horizonte hoy', min.toFixed(1));
    await salir();
    const k = 111320 * Math.cos(lat * Math.PI / 180), d = 14 / k, ee = 14 / 110540;
    const cx = lon + 45 * Math.sin(az * Math.PI / 180) / k, cy = lat + 45 * Math.cos(az * Math.PI / 180) / 110540;
    const poligono = { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[cx - d, cy - ee], [cx + d, cy - ee], [cx + d, cy + ee], [cx - d, cy + ee], [cx - d, cy - ee]]] } };
    await entrar(lon, lat, { sinTransicion: true, proyecto: { poligono, altura: 120, pisos: 40, uso: 'oficinas', variante: 'A' } });
    globalThis.__azProy = az;
    await page.evaluate(() => window.__inmersion.estado.ponerModo('proyecto'));
    const e = await estado();
    await mirar(30, globalThis.__azProy, 95); await page.waitForTimeout(2600); console.log('proyecto', JSON.stringify(e)); await shot('proyecto-1-torre');
    await salir();
  },
};
for (const [n, f] of Object.entries(escenas)) { if (only.length && !only.includes(n)) continue; try { await f(); } catch (e) { console.error(n, e); } }
console.log('errores', JSON.stringify(errors.slice(0, 15), null, 1));
await browser.close();
