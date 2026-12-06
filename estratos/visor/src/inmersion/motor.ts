// Motor inmersivo genérico: un canvas Three.js a pantalla completa sobre el mapa, con transición desde la cámara de MapLibre
// hasta los ojos de una persona (1,7 m), controles de mirada y salida que devuelve el mapa a la misma vista.
// Three.js se carga desde CDN con versión exacta solo al entrar (no pesa en el bundle, igual que deck.gl en photoreal.ts).
// Marco del mundo: x = este, y = arriba, z = −norte (metros, origen en el suelo bajo el observador).
import type { Map as MLMap } from 'maplibre-gl';

export const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
let threeP: Promise<any> | null = null;
export const cargarThree = () => (threeP ??= import(/* @vite-ignore */ THREE_URL));

export const DEG = Math.PI / 180;
/** Dirección del mundo para (altura, azimut) en grados; azimut desde el norte, horario. */
export function dirAltAz(alt: number, az: number): [number, number, number] {
  const a = alt * DEG, z = az * DEG;
  return [Math.cos(a) * Math.sin(z), Math.sin(a), -Math.cos(a) * Math.cos(z)];
}
/** Proyección local equirectangular (misma que cielo-comun/calc.ts): x este, y norte en metros. */
export function proyLocal(lon0: number, lat0: number) {
  const kx = 111320 * Math.cos(lat0 * DEG), ky = 110540;
  return { xy: (lon: number, lat: number): [number, number] => [(lon - lon0) * kx, (lat - lat0) * ky], ll: (x: number, y: number): [number, number] => [lon0 + x / kx, lat0 + y / ky] };
}

export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

export interface EscenaInmersion {
  THREE: any; scene: any; camera: any; renderer: any;
  /** Capa HTML sobre el canvas para la interfaz del módulo (pointer-events solo en sus hijos con .inm-ui). */
  ui: HTMLElement;
  lon: number; lat: number;
  pj: ReturnType<typeof proyLocal>;
  /** Mirada actual (grados). */
  mirada: { alt: number; az: number; fov: number };
  /** 0 → 1 durante la transición al "estado final" del módulo (p. ej. de crepúsculo a noche). */
  progreso: () => number;
  /** Mueve los ojos del observador (m, x este / z −norte), p. ej. al eje de la calle si el punto cae en un edificio. */
  ojoEn: (x: number, z: number, rumbo?: number) => void;
  alCuadro: (cb: (t: number, dt: number) => void) => void;
  salir: () => void;
}

export interface OpcionesInmersion {
  map: MLMap;
  lon: number; lat: number;
  ojo?: number;                 // altura de los ojos (m), 1,7 por defecto
  rumbo?: number;               // azimut inicial de la mirada (hacia dónde corre la calle), grados
  miradaFinal?: { alt: number; az?: number }; // hacia dónde termina mirando tras la transición
  duracionMirada?: number;      // s de la segunda fase (levantar la vista), 3–5
  fondo?: number;               // color de limpieza del canvas
  /** Arma la escena (edificios, cielo, interfaz). Se llama antes de mostrar el canvas. */
  construir: (e: EscenaInmersion) => Promise<void> | void;
  /** Se llama al salir (después del fundido), para liberar recursos del módulo. */
  alSalir?: () => void;
}

let activa: (() => void) | null = null;

/** Entra a la inmersión; devuelve la función para salir. */
export async function entrarInmersion(op: OpcionesInmersion): Promise<() => void> {
  activa?.();
  const THREE = await cargarThree();
  const map = op.map;
  const ojo = op.ojo ?? 1.7;
  let rumbo = op.rumbo ?? map.getBearing();
  (window as any).__visor?.sims?.pausarMapa?.(false); // por si quedó pausado de una entrada anterior
  const vistaMapa = { center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() };

  // 1) el mapa vuela al punto (cámara inclinada en el sentido de la calle)
  const zoomFin = 17.6, pitchFin = 74;
  await new Promise<void>((res) => {
    const t = setTimeout(res, 2600);
    map.once('moveend', () => { clearTimeout(t); res(); });
    map.flyTo({ center: [op.lon, op.lat], zoom: zoomFin, pitch: pitchFin, bearing: rumbo, duration: 1500, essential: true });
  });
  // esperar a que las teselas del punto (edificios y calles) terminen de cargar: sin esto una segunda entrada seguida sale vacía
  { const t0 = performance.now(); while (performance.now() - t0 < 5000 && !(map.areTilesLoaded() && !map.isMoving())) await new Promise((r) => setTimeout(r, 120)); }
  try { (map as any).redraw?.(); } catch { /* */ }
  await new Promise((r) => setTimeout(r, 150));

  // pose equivalente a la cámara de MapLibre (fov vertical, distancia al centro en píxeles → metros)
  const cvs = map.getCanvas();
  const H = cvs.clientHeight || window.innerHeight;
  const fovMap = (map as any).transform?.fov ?? 36.87;
  const distPx = (0.5 * H) / Math.tan((fovMap * DEG) / 2);
  const mpp = (40075016.686 * Math.cos(op.lat * DEG)) / (512 * 2 ** map.getZoom());
  const D = distPx * mpp, p = map.getPitch() * DEG, b = map.getBearing();
  const [bx, , bz] = dirAltAz(0, b);
  const pose0 = { x: -bx * D * Math.sin(p), y: D * Math.cos(p), z: -bz * D * Math.sin(p), alt: -(90 - map.getPitch()), az: b, fov: fovMap };

  // 2) canvas y escena
  const raiz = document.createElement('div');
  raiz.className = 'inm-raiz';
  raiz.style.cssText = 'position:fixed;inset:0;z-index:9000;opacity:0;transition:opacity .7s ease;background:#000;cursor:grab;touch-action:none;';
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(op.fondo ?? 0x000000, 1);
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;';
  const ui = document.createElement('div');
  ui.className = 'inm-ui-capa';
  ui.style.cssText = 'position:absolute;inset:0;pointer-events:none;color:#e9e7f5;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;';
  raiz.append(renderer.domElement, ui);
  document.body.appendChild(raiz);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(pose0.fov, window.innerWidth / window.innerHeight, 0.3, 60000);
  camera.rotation.order = 'YXZ';
  const mirada = { alt: pose0.alt, az: pose0.az, fov: pose0.fov };
  const cbs: ((t: number, dt: number) => void)[] = [];
  let prog = 0, vivo = true, controles = false;
  const fin = { alt: op.miradaFinal?.alt ?? 55, az: op.miradaFinal?.az ?? rumbo };
  const ojoPos = { x: 0, z: 0 };

  let salirFn: () => void = () => {};
  const esc: EscenaInmersion = {
    THREE, scene, camera, renderer, ui, lon: op.lon, lat: op.lat, pj: proyLocal(op.lon, op.lat), mirada,
    progreso: () => prog, alCuadro: (cb) => cbs.push(cb), salir: () => salirFn(), ojoEn: (x, z, r) => { ojoPos.x = x; ojoPos.z = z; if (r != null) { rumbo = r; fin.az = r; } },
  };
  try { await op.construir(esc); } catch (e) { console.error('[inmersion] construir', e); }

  const aplicarCamara = () => {
    camera.rotation.y = -mirada.az * DEG;
    camera.rotation.x = mirada.alt * DEG;
    if (Math.abs(camera.fov - mirada.fov) > 1e-3) { camera.fov = mirada.fov; camera.updateProjectionMatrix(); }
  };
  camera.position.set(pose0.x, pose0.y, pose0.z);
  aplicarCamara();

  // 3) controles: arrastrar para mirar, rueda para el campo de visión, Esc para salir
  let arrastre: { x: number; y: number; alt: number; az: number } | null = null;
  const onDown = (e: PointerEvent) => {
    if (!controles || (e.target as HTMLElement).closest('.inm-ui')) return;
    arrastre = { x: e.clientX, y: e.clientY, alt: mirada.alt, az: mirada.az }; raiz.style.cursor = 'grabbing';
    raiz.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (!arrastre) return;
    const k = mirada.fov / window.innerHeight; // grados por píxel
    mirada.az = (arrastre.az - (e.clientX - arrastre.x) * k + 360) % 360;
    mirada.alt = Math.max(-35, Math.min(89.5, arrastre.alt + (e.clientY - arrastre.y) * k));
  };
  const onUp = () => { arrastre = null; raiz.style.cursor = 'grab'; };
  const onWheel = (e: WheelEvent) => { if (!controles) return; e.preventDefault(); mirada.fov = Math.max(12, Math.min(100, mirada.fov * Math.exp(e.deltaY * 0.0012))); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') salirFn(); };
  const onResize = () => { renderer.setSize(window.innerWidth, window.innerHeight); camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); };
  raiz.addEventListener('pointerdown', onDown); raiz.addEventListener('pointermove', onMove); raiz.addEventListener('pointerup', onUp);
  raiz.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('keydown', onKey); window.addEventListener('resize', onResize);

  // 4) transición: bajar a los ojos (2,4 s) y levantar la mirada (3–5 s) mientras cae la noche
  const T1 = 2.4, T2 = op.duracionMirada ?? 4.2;
  const t0 = performance.now();
  let tPrev = t0;
  requestAnimationFrame(() => { raiz.style.opacity = '1'; });
  setTimeout(() => { if (vivo) (window as any).__visor?.sims?.pausarMapa?.(true); }, 900);

  const loop = (now: number) => {
    if (!vivo) return;
    const t = (now - t0) / 1000, dt = Math.min(0.1, (now - tPrev) / 1000); tPrev = now;
    if (t < T1) {
      const u = easeInOut(t / T1);
      camera.position.set(pose0.x + (ojoPos.x - pose0.x) * u, pose0.y + (ojo - pose0.y) * u, pose0.z + (ojoPos.z - pose0.z) * u);
      mirada.alt = pose0.alt * (1 - u); mirada.az = pose0.az + (((rumbo - pose0.az + 540) % 360) - 180) * u; mirada.fov = pose0.fov + (62 - pose0.fov) * u;
    } else if (t < T1 + T2) {
      const u = easeSine((t - T1) / T2);
      camera.position.set(ojoPos.x, ojo, ojoPos.z);
      mirada.alt = fin.alt * u; mirada.az = rumbo + (((fin.az - rumbo + 540) % 360) - 180) * u; mirada.fov = 62 + 8 * u;
      prog = u;
    } else if (!controles) { controles = true; prog = 1; camera.position.set(ojoPos.x, ojo, ojoPos.z); ui.classList.add('inm-listo'); }
    aplicarCamara();
    for (const cb of cbs) cb(t, dt);
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  (window as any).__inmersion = Object.assign((window as any).__inmersion ?? {}, { escena: esc, saltar: () => { controles = true; prog = 1; } });

  salirFn = () => {
    if (!vivo) return;
    vivo = false; activa = null;
    (window as any).__visor?.sims?.pausarMapa?.(false);
    map.jumpTo(vistaMapa);
    raiz.style.opacity = '0';
    window.removeEventListener('keydown', onKey); window.removeEventListener('resize', onResize);
    setTimeout(() => {
      try { op.alSalir?.(); } catch (e) { console.error(e); }
      scene.traverse((o: any) => { o.geometry?.dispose?.(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach((x: any) => { for (const k in x) x[k]?.isTexture && x[k].dispose(); x.dispose?.(); }); });
      renderer.dispose(); renderer.forceContextLoss?.(); raiz.remove();
    }, 750);
  };
  activa = salirFn;
  return salirFn;
}
