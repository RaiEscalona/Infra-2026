// Verifica que el primer cuadro de Three calce con el último del mapa: captura ambos con la misma cámara.
// Uso: GL=vulkan node scripts/inmersion/fundido.mjs [base_url] → visor/capturas/inmersion/fundido-{mapa,three}.png
import { chromium } from '/home/jeanfb/proyectos/Infra-2026/estratos/visor/node_modules/playwright-core/index.mjs';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5199';
const OUT = '/home/jeanfb/proyectos/Infra-2026/estratos/visor/capturas/inmersion';
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
p.on('pageerror', (e) => console.log('ERR', String(e)));
await p.exposeFunction('capturaFundidoNode', async (et) => { await p.screenshot({ path: `${OUT}/fundido-${et}.png` }); console.log('captura', et); });
await p.goto(`${BASE}/?sinvuelo`, { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.__visor?.ready && window.__inmersion?.entrar, null, { timeout: 120000 });
await p.waitForTimeout(3000);
const lon = Number(process.env.LON ?? -70.6042), lat = Number(process.env.LAT ?? -33.4188);
await p.evaluate(([lon, lat]) => { window.__inmersion.capturaFundido = (et) => window.capturaFundidoNode(et); window.__inmersion.entrar(lon, lat, { fecha: '2026-12-05', hora: 23 }); }, [lon, lat]);
await p.waitForFunction(() => window.__inmersion?.fase === 'primera-persona' || window.__inmersion?.fase === 'libre', null, { timeout: 90000 });
console.log('pose', await p.evaluate(() => { const m = window.__visor.map, t = m.transform; return JSON.stringify({ zoom: m.getZoom(), pitch: m.getPitch(), bearing: m.getBearing(), fov: t.fov, elev: t.elevation, alt: t.getCameraAltitude() }); }));
await b.close();
