// Prueba visual de visor/src/sim/sector2050/diagnostico.ts con un CorteListo sintético.
// Uso: node scripts/sim/sector2050/pruebas/diag_prueba.mjs  (desde la raíz de infra-futuro)
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const visor = path.join(raiz, 'visor');
const req = createRequire(path.join(visor, 'package.json'));
const esbuild = req('esbuild');
const { chromium } = req('playwright-core');

const r = await esbuild.build({
  stdin: { contents: "import maplibregl from 'maplibre-gl'; import * as d from './diagnostico'; window.diag = { ...d, maplibregl };",
    resolveDir: path.join(visor, 'src/sim/sector2050'), loader: 'ts' },
  bundle: true, write: false, format: 'iife', platform: 'browser', nodePaths: [path.join(visor, 'node_modules')],
});
const js = r.outputFiles[0].text;
const css = readFileSync(path.join(visor, 'node_modules/maplibre-gl/dist/maplibre-gl.css'), 'utf8');

const sintetico = () => {
  const C = [-70.65, -33.44], d = 0.0016;
  const A = (conf) => conf;
  const at = (v, src, conf) => ({ v, src, conf });
  const objs = [];
  const tipos = ['edificio','techo','fachada','tramo','vereda','arbol','estacionamiento','manzana','sitio','luminaria','cable'];
  const confs = ['A','B','C','S'];
  tipos.forEach((t, ti) => {
    for (let k = 0; k < 10; k++) {
      const x = C[0] - 5 * d + (k) * d, y = C[1] - 5 * d + ti * d * 0.9;
      const gen = k % 3 === 2;
      const conf = confs[k % 4];
      let geom;
      if (['edificio','techo','estacionamiento','manzana'].includes(t)) {
        const s = t === 'manzana' ? d * 0.45 : d * 0.3;
        geom = { type: 'Polygon', coordinates: [[[x, y], [x + s, y], [x + s, y + s * 0.8], [x, y + s * 0.8], [x, y]]] };
      } else if (['fachada','tramo','vereda','cable'].includes(t)) {
        const l = t === 'fachada' ? d * 0.35 : d * 0.8;
        geom = { type: 'LineString', coordinates: [[x, y], [x + l, y + d * 0.15]] };
      } else geom = { type: 'Point', coordinates: [x, y] };
      objs.push({
        id: `${t}:${k}`, tipo: t, ancla: [x + d * 0.1, y + d * 0.1], geom, cut: k < 5 ? '13101' : '13123',
        generado: gen, gen: gen ? { regla: `gen_${t}`, version: '0.1' } : undefined,
        attrs: {
          altura: at(t === 'edificio' ? 8 + k * 6 : null, 'overture_2026-11-18', 'A'),
          dominio: at('bnup', 'regla_dominio', conf),
          detalle: at({ a: 1 }, 'parametros.json', 'B'),
        },
      });
    }
  });
  const ctx = [];
  for (let k = 0; k < 8; k++) {
    const x = C[0] - 7 * d, y = C[1] - 5 * d + k * d * 1.2, s = d * 0.5;
    ctx.push({ id: `bld:ctx:${k}`, tipo: 'edificio', ancla: [x, y], geom: { type: 'Polygon', coordinates: [[[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]]] },
      cut: '13101', generado: false, attrs: { altura: { v: 15, src: 'overture', conf: 'A' } } });
  }
  const w = 6.2 * d;
  return {
    snapshot_id: 'prueba', ms: 1, tiempos: {}, sobre_tope: false, receptores: [], compartidos: [], avisos: [],
    corte: { type: 'Polygon', coordinates: [[[C[0] - w, C[1] - w], [C[0] + w, C[1] - w], [C[0] + w, C[1] + w], [C[0] - w, C[1] + w], [C[0] - w, C[1] - w]]] },
    objetos: objs, contexto: ctx,
    pedazos: [{ cut: '13101', nombre: 'Santiago', ancla: [C[0] - 3 * d, C[1] + 5.5 * d], pob: 1234.4 },
              { cut: '13123', nombre: 'Providencia', ancla: [C[0] + 3 * d, C[1] + 5.5 * d], pob: 987 }],
  };
};

const html = (glifos) => `<!doctype html><html><head><meta charset="utf-8"><style>${css} html,body,#m{margin:0;height:100%;background:#111}</style></head>
<body><div id="m"></div><script>${js}</script><script>
const corte = (${sintetico.toString()})();
const style = { version: 8, ${glifos ? "glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf'," : ''}
  sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#14161c' } }] };
const map = new diag.maplibregl.Map({ container: 'm', style, center: [-70.65, -33.4435], zoom: 15.6, pitch: 45, bearing: -15, canvasContextAttributes: { preserveDrawingBuffer: true } });
window.map = map;
map.on('load', () => { diag.mostrarDiagnostico(map, corte, { contexto: true }); map.once('idle', () => { window.listo = true; }); });
</script></body></html>`;

const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const errores = [];
  let page;
  const cap = (n) => path.join(visor, `capturas/sim-sector2050-diag-${n}.png`);
  for (const [n, glifos] of [[1, true], [2, false]]) {
    page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    page.on('pageerror', (e) => errores.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
    await page.setContent(html(glifos));
    await page.waitForFunction(() => window.listo, null, { timeout: 30000 });
    await page.waitForTimeout(800);
    await page.screenshot({ path: cap(n) });
    const info = await page.evaluate(() => ({
      capas: map.getStyle().layers.filter((l) => l.id.startsWith('s2050')).map((l) => l.id).length,
      marcadores: document.querySelectorAll('.maplibregl-marker').length,
      leyenda: !!document.querySelector('.s2050-diag-leyenda'),
    }));
    console.log('captura', n, 'glifos', glifos, JSON.stringify(info));
  }
  // Clic sobre un punto de luminaria con conf S (k=3) → ficha.
  await page.evaluate(() => new Promise((r) => { map.once('idle', () => r(true)); map.setPitch(0); map.setBearing(0); }));
  const p = await page.evaluate(() => { const q = map.project([-70.65 - 5 * 0.0016 + 4 * 0.0016 + 0.0002, -33.44 - 5 * 0.0016 + 0.0002]); return [q.x, q.y]; });
  await page.mouse.click(p[0], p[1]);
  await page.waitForTimeout(400);
  const popup = await page.evaluate(() => document.querySelector('.maplibregl-popup')?.innerText ?? null);
  console.log('popup:', popup ? popup.replace(/\s+/g, ' ').slice(0, 300) : 'NINGUNO');
  await page.screenshot({ path: cap(3) });
  const resto = await page.evaluate(() => { diag.quitarDiagnostico(map); return {
    capas: map.getStyle().layers.filter((l) => l.id.startsWith('s2050')).length, fuente: !!map.getSource('s2050-diag'),
    popup: !!document.querySelector('.maplibregl-popup'), leyenda: !!document.querySelector('.s2050-diag-leyenda'),
    marcadores: document.querySelectorAll('.maplibregl-marker').length }; });
  console.log('tras quitar:', JSON.stringify(resto));
  console.log('errores:', errores.length ? errores : 'ninguno');
} finally { await browser.close(); }
