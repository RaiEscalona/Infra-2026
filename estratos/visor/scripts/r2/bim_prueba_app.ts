// Arnés R2 · BIM: ?modo=mapa|ojos&f=<archivo en /data/neteo/ifc_muestras/>&int=0|1&techo=verde|fv
import maplibregl from 'maplibre-gl';
import { baseStyle } from '../../src/basemap';
import { cargarThree } from '../../src/inmersion/motor';
import { mallaIfc } from '../../src/sim/neteo/ifc/malla';
import { crearCapaBim, grupoParaInmersion } from '../../src/sim/neteo/ifc/malla_capa';

const q = new URLSearchParams(location.search);
const modo = q.get('modo') ?? 'mapa';
const archivo = q.get('f') ?? 'example.ifc';
const conInt = q.get('int') === '1';
const techoTipo = (q.get('techo') ?? 'verde') as 'verde' | 'fv';
const LL: [number, number] = [-70.7456, -33.4225];
const info = document.getElementById('info')!;
const W = window as any;
W.__bim = { listo: false };

async function main() {
  const THREE = await cargarThree();
  const buf = await (await fetch(`/data/neteo/ifc_muestras/${archivo}`)).arrayBuffer();
  const malla = await mallaIfc(buf, archivo);
  const resumen = { archivo, unidad: malla.unidad, escalaAplicada: malla.escalaAplicada, caja: malla.caja, triangulos: malla.triangulos,
    lotes: malla.lotes.length, instancias: malla.instancias.length, instTot: malla.instancias.reduce((a, l) => a + l.n, 0),
    elementos: malla.elementos.length, fachadas: malla.anclajes.fachadas.length, techos: malla.anclajes.techos.map((t) => ({ cota: t.cota, area: t.area_m2, pend: t.pendiente_grados, n: t.poligono.length, tipo: t.ifcTipo })),
    tipos: malla.elementos.reduce((a: any, e) => ((a[e.tipo] = (a[e.tipo] ?? 0) + 1), a), {}), ms: malla.ms, omitidos: malla.omitidos };
  W.__bim.resumen = resumen;
  const alto = malla.caja.max[1];
  if (modo === 'mapa') {
    const st: any = baseStyle(); delete st.terrain;
    const map = new maplibregl.Map({ container: 'mapa', style: st, center: LL, zoom: 18.6, pitch: 58, bearing: -30, canvasContextAttributes: { antialias: true } } as any);
    W.__bim.map = map;
    await new Promise((r) => map.on('load', r));
    for (const l of map.getStyle().layers) if (/vec-|label|building/i.test(l.id) && l.type !== 'raster') { try { map.setLayoutProperty(l.id, 'visibility', 'none'); } catch { /* */ } }
    const capa = await crearCapaBim(map, malla, LL, 20, { THREE });
    if (conInt) capa.ponerIntervenciones({ fachadas: true, techo: true, techoTipo });
    W.__bim.capa = capa;
    await new Promise((r) => { map.once('idle', r); setTimeout(r, 15000); });
    // fps: repintado forzado durante 2 s; luego repintados en reposo durante 2 s
    const fps = await new Promise<number>((r) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) { map.triggerRepaint(); requestAnimationFrame(f); } else r(n / ((performance.now() - t0) / 1000)); }; f(); });
    await new Promise((r) => setTimeout(r, 300));
    const r0 = capa.stats.renders; await new Promise((r) => setTimeout(r, 2000));
    W.__bim.medidas = { ...capa.stats, render: capa.renderInfo(), fps: Math.round(fps), rendersReposo2s: capa.stats.renders - r0 };
  } else {
    (document.getElementById('mapa') as HTMLElement).style.display = 'none';
    const cv = document.getElementById('ojos') as HTMLCanvasElement; cv.style.display = 'block';
    const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); r.setSize(innerWidth, innerHeight, false);
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
    const esc = new THREE.Scene(); esc.background = new THREE.Color(0x9fc3e6); esc.fog = new THREE.Fog(0x9fc3e6, 80, 400);
    esc.add(new THREE.HemisphereLight(0xdfeaff, 0x6b5a45, 1.4));
    const sol = new THREE.DirectionalLight(0xfff0d8, 2.4); sol.position.set(-30, 60, -25); esc.add(sol);
    const suelo = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshStandardMaterial({ color: 0x7d8a5a, roughness: 1 })); suelo.rotation.x = -Math.PI / 2; suelo.position.y = -0.02; esc.add(suelo);
    const g = grupoParaInmersion(THREE, malla, { rot: 0, intervenciones: conInt ? { fachadas: true, techo: true, techoTipo } : undefined });
    esc.add(g);
    const cam = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 1000);
    const sx = malla.caja.max[0] - malla.caja.min[0], sz = malla.caja.max[2] - malla.caja.min[2];
    const d = Math.max(sx, sz) * 0.9 + 8;
    const ang = Number(q.get('ang') ?? 35) * Math.PI / 180;
    cam.position.set(Math.sin(ang) * d, 1.7, Math.cos(ang) * d); cam.lookAt(0, Math.min(alto * 0.45, 6), 0);
    W.__bim.three = { r, esc, cam };
    const fps = await new Promise<number>((res) => { let n = 0; const t0 = performance.now(); const f = () => { r.render(esc, cam); n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res(n / ((performance.now() - t0) / 1000)); }; f(); });
    r.render(esc, cam);
    W.__bim.medidas = { ...g.userData.stats, render: { llamadas: r.info.render.calls, triangulos: r.info.render.triangles }, fps: Math.round(fps) };
  }
  info.textContent = JSON.stringify({ ...W.__bim.medidas, ms: malla.ms, tri: malla.triangulos }, null, 1).slice(0, 600);
  W.__bim.listo = true;
}
main().catch((e) => { info.textContent = 'ERROR ' + e; W.__bim.error = String(e?.stack ?? e); W.__bim.listo = true; });
