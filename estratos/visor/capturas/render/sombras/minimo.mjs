// Control: escena Three r160 mínima con shadow map en una página en blanco (un solo contexto). Uso: node minimo.mjs <tipo> <mapa> <n_instancias>
import { chromium } from '/home/jeanfb/proyectos/infra-futuro/visor/node_modules/playwright-core/index.mjs';
const [tipo = 'pcf', mapa = '2048', inst = '0', receptor = 'standard', modo = 'normal', angle = 'vulkan'] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=' + angle] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const log = []; page.on('console', (m) => log.push(m.text().slice(0, 300)));
await page.goto('http://127.0.0.1:5320/capturas/render/sombras/vacia.html').catch(() => page.goto('about:blank'));
const r = await page.evaluate(async ({ tipo, mapa, inst, receptor, modo }) => {
  const T = await import('/vendor/three@0.160.0/build/three.module.js');
  const ren = new T.WebGLRenderer({ antialias: true }); ren.setSize(1440, 900); document.body.appendChild(ren.domElement);
  let perdido = false; ren.domElement.addEventListener('webglcontextlost', () => { perdido = true; });
  ren.shadowMap.enabled = true; ren.shadowMap.type = { basic: T.BasicShadowMap, pcf: T.PCFShadowMap, soft: T.PCFSoftShadowMap, vsm: T.VSMShadowMap }[tipo];
  const s = new T.Scene(); const cam = new T.PerspectiveCamera(50, 1.6, 0.1, 1000); cam.position.set(20, 15, 20); cam.lookAt(0, 0, 0);
  const l = new T.DirectionalLight(0xffffff, 3); l.position.set(30, 50, 10); l.castShadow = true; l.shadow.mapSize.set(+mapa, +mapa); s.add(l, new T.AmbientLight(0xffffff, 0.5));
  const Mat = receptor === 'lambert' ? T.MeshLambertMaterial : T.MeshStandardMaterial;
  const suelo = new T.Mesh(new T.PlaneGeometry(100, 100).rotateX(-Math.PI / 2), new Mat({ color: 0xcccccc })); suelo.receiveShadow = modo !== 'sinRecibir'; s.add(suelo);
  if (modo === 'rtDepth') { ren.shadowMap.enabled = false; const rt = new T.WebGLRenderTarget(+mapa, +mapa); const dm = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); s.overrideMaterial = dm; ren.setRenderTarget(rt); ren.render(s, cam); ren.setRenderTarget(null); s.overrideMaterial = null; suelo.material.map = rt.texture; suelo.material.needsUpdate = true; }
  if (modo === 'sinCastLuz') l.castShadow = false;
  if (+inst > 0) { const im = new T.InstancedMesh(new T.BoxGeometry(1, 3, 1), new Mat({ color: 0x55aa55 }), +inst); const m = new T.Matrix4(); for (let i = 0; i < +inst; i++) { m.makeTranslation((i % 20) * 3 - 30, 1.5, Math.floor(i / 20) * 3 - 30); im.setMatrixAt(i, m); } im.castShadow = true; im.receiveShadow = true; s.add(im); }
  const cubo = new T.Mesh(new T.BoxGeometry(3, 3, 3), new Mat({ color: 0xaa5555 })); cubo.position.y = 1.5; cubo.castShadow = true; cubo.receiveShadow = false; s.add(cubo);
  const ts = []; await new Promise((ok) => { const t0 = performance.now(); const f = (t) => { ren.render(s, cam); ts.push(t); if (t - t0 < 3000 && !perdido) requestAnimationFrame(f); else ok(); }; requestAnimationFrame(f); });
  const gl = ren.getContext(); const px = new Uint8Array(4); const xs = [];
  for (let i = 0; i < 20 && !perdido; i++) { const a = performance.now(); ren.render(s, cam); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); xs.push(performance.now() - a); }
  xs.sort((a, b) => a - b);
  return { perdido, lost: gl.isContextLost(), cuadros: ts.length, msSync: xs[10] ?? null, renderer: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER) };
}, { tipo, mapa, inst, receptor, modo });
await page.screenshot({ path: `/home/jeanfb/proyectos/infra-futuro/visor/capturas/render/sombras/minimo_${tipo}_${mapa}_${inst}_${receptor}_${modo}_${angle}.png` });
console.log(JSON.stringify({ tipo, mapa, inst, receptor, modo, angle, ...r, log: log.filter((x) => /error|lost|THREE/i.test(x)).slice(0, 3) }));
await browser.close();
