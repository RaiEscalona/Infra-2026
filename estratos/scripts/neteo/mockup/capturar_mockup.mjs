// Capturas del mockup NETEO a 1440x900. Uso: node capturar_mockup.mjs
import { chromium } from '/home/jeanfb/proyectos/infra-futuro/visor/node_modules/playwright-core/index.mjs';
import path from 'node:path';
const dir = path.dirname(new URL(import.meta.url).pathname);
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true });
const pg = await b.newPage({ viewport: { width: 1440, height: 900 } });
const nombres = { 1: 'encargo-y-alternativas', 2: 'ifc-ubicar-validar', 3: 'mirar-desde-aqui-antes-despues' };
for (const [n, nom] of Object.entries(nombres)) {
  await pg.goto(`file://${dir}/index.html?p=${n}`, { waitUntil: 'networkidle', timeout: 20000 }).catch(() => {});
  await pg.waitForTimeout(800);
  await pg.screenshot({ path: `${dir}/pantalla-${n}-${nom}.png` });
}
await b.close();
