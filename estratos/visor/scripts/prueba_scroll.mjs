// Prueba: el scroll de los paneles no "se regresa" (recarga de manifests cada 60 s, cambio de escenario, hover, lecturas).
// Uso: node scripts/prueba_scroll.mjs [base_url]   (sale con código 1 si algún panel perdió su scroll)
import { chromium } from 'playwright-core';

const BASE = process.argv[2] ?? 'http://127.0.0.1:5181';
const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/usr/bin/chromium', headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.GL ?? 'vulkan'}`],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(`${BASE}/?sinvuelo&vista=hash&t=${Date.now()}#15.5/-33.4372/-70.6506/-20/55`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__visor?.ready && window.__visor?.sims?.regs?.length > 0, null, { timeout: 120000 });
await page.waitForTimeout(3000);
// contenido largo en ambos paneles
await page.evaluate(() => { document.getElementById('capas-acc').open = true; document.querySelectorAll('#groups details').forEach((d) => (d.open = true)); });
await page.evaluate(() => window.__visor.sims.activar('subsuelo'));
await page.evaluate(() => window.__visor.setTool('sondear'));
await page.mouse.click(760, 500); await page.waitForTimeout(8000);
const fijar = () => page.evaluate(() => {
  const l = document.getElementById('layers-panel'), r = document.getElementById('info-panel');
  l.scrollTop = Math.min(400, l.scrollHeight - l.clientHeight); r.scrollTop = Math.min(500, r.scrollHeight - r.clientHeight);
  return { capas: l.scrollTop, resultado: r.scrollTop, altoCapas: l.scrollHeight, altoRes: r.scrollHeight };
});
const leer = () => page.evaluate(() => ({ capas: document.getElementById('layers-panel').scrollTop, resultado: document.getElementById('info-panel').scrollTop }));
const antes = await fijar();
console.log('scroll fijado', JSON.stringify(antes));
const fallas = [];
const chk = async (nombre) => {
  const a = await leer(); const ok = Math.abs(a.capas - antes.capas) < 2 && Math.abs(a.resultado - antes.resultado) < 2;
  console.log(ok ? 'ok   ' : 'FALLA', nombre, JSON.stringify(a)); if (!ok) fallas.push(nombre);
};
const set = (id, v) => page.evaluate(([id, v]) => { const i = document.getElementById(id); i.value = v; i.dispatchEvent(new Event('input')); i.dispatchEvent(new Event('change')); }, [id, v]);
await set('g-hora', '20'); await page.waitForTimeout(1500); await chk('cambio de hora');
await set('g-anio', '2035'); await page.waitForTimeout(1500); await chk('cambio de año');
await page.click('#g-ab button[data-v=B]'); await page.waitForTimeout(1500); await chk('A/B');
await page.hover('#sondaje li.lec >> nth=2').catch(() => {}); await page.waitForTimeout(800); await chk('hover en el sondaje');
await page.mouse.move(760, 400); await page.waitForTimeout(800); await chk('hover en el mapa');
await page.evaluate(() => document.querySelector('#reload-manifests').click()); await page.waitForTimeout(3000); await chk('recarga manual de manifests');
console.log('esperando 65 s (recarga automática de manifests)…');
await page.waitForTimeout(65000); await chk('después de 65 s');
await browser.close();
process.exit(fallas.length ? 1 : 0);
