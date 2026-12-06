// Vuelca la EntradaMilp de un corte real (vía el vite del puerto 5223 o PUERTO) a JSON, para medir el solver en Node. node volcar_entrada.mjs <salida.json> [lon lat lado H]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const [out, lon = -70.6345, lat = -33.4372, lado = 300, H = 4] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true });
const p = await b.newPage();
await p.goto(`http://127.0.0.1:${process.env.PUERTO ?? 5223}/src/sim/sector2050/prueba_panel.html`);
await p.waitForFunction(() => window.__listo, null, { timeout: 60000 });
const json = await p.evaluate(async ([lon, lat, lado, H]) => {
  const { prepararTuberia } = await import('/src/sim/sector2050/index.ts');
  const dLat = lado / 2 / 110574, dLon = lado / 2 / (111320 * Math.cos(lat * Math.PI / 180));
  const poly = { type: 'Polygon', coordinates: [[[lon - dLon, lat - dLat], [lon + dLon, lat - dLat], [lon + dLon, lat + dLat], [lon - dLon, lat + dLat], [lon - dLon, lat - dLat]]] };
  const r = await prepararTuberia({ data: (x) => `/data/${x}` }, poly, { horizontes: { H_ejec: H, t0: 2027 } });
  return JSON.stringify(r.entrada);
}, [+lon, +lat, +lado, +H]);
fs.writeFileSync(out, json); console.log('escrito', out, (json.length / 1e6).toFixed(1), 'MB');
await b.close();
