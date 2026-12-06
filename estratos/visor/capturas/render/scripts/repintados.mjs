// R1: repintados por segundo del mapa en reposo, sin módulo activo, y quién los pide (triggerRepaint con pila)
import { chromium } from '/home/jeanfb/proyectos/infra-futuro/visor/node_modules/playwright-core/index.mjs';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5220';
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan'] });
for (const q of ['', 'explorar=1']) {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto(`${BASE}/?${q}&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__visor?.ready, null, { timeout: 120000 });
  await p.waitForTimeout(12000);
  const r = await p.evaluate(() => new Promise((res) => {
    const m = window.__visor.map; let n = 0; const pilas = {}; const orig = m.triggerRepaint.bind(m);
    m.triggerRepaint = () => { const s = (new Error().stack ?? '').split('\n').slice(2, 5).map((x) => x.trim().replace(/\?[^:]*/, '').split('/').pop()).join(' < '); pilas[s] = (pilas[s] ?? 0) + 1; orig(); };
    const on = () => n++; m.on('render', on);
    setTimeout(() => { m.off('render', on); m.triggerRepaint = orig; res({ renders_s: n / 5, prot: window.__visor.sims?.protagonista?.(), mov: m.isMoving(), pilas: Object.entries(pilas).sort((a, b) => b[1] - a[1]).slice(0, 6) }); }, 5000);
  }));
  console.log(q || 'por defecto', JSON.stringify(r));
  await p.close();
}
await b.close();
