// Motor inmersivo genérico: un canvas Three.js a pantalla completa sobre el mapa, con una entrada cinematográfica desde la
// cámara de MapLibre hasta los ojos de una persona (1,7 m), mirada libre, render bajo demanda y salida inversa.
// Three.js se carga desde CDN con versión exacta solo al entrar (no pesa en el bundle, igual que deck.gl en photoreal.ts).
// Marco del mundo: x = este, y = arriba, z = −norte (metros, origen en el suelo del punto elegido).
//
// Secuencia de entrada (todo en un solo hilo, sin congelarlo):
//   1. vuelo   — el mapa desciende al punto (easeTo con easing, pitch creciente). En paralelo el módulo carga datos.
//   2. descenso — cuando el módulo decide dónde se para el observador (ojoEn), el mapa sigue bajando hasta una pose
//                 "de entrega" detrás del observador, mirando la calle. El módulo arma mallas en trozos (ceder()).
//   3. espera  — si la escena aún no está lista, el mapa orbita lento alrededor del punto (nunca se congela); a los 2 s
//                 aparece un indicador sobrio.
//   4. fundido — se compilan los shaders (compileAsync) y se lee la cámara REAL de MapLibre en ese cuadro (posición,
//                 rumbo, pitch, fov). Three dibuja con esa misma cámara y se funde encima del mapa.
//   5. primera-persona/mirada — Three baja a los ojos y levanta la mirada al cielo en una sola curva (sin pausas).
//   6. libre   — controles; solo se dibuja cuando cambia la cámara, la escena o, en reposo, a 30 Hz (centelleo).
// La salida hace lo mismo al revés: sube a la pose de entrega, el mapa se pone en esa cámara, fundido y vuelo de vuelta.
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
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const angDif = (a: number, b: number) => ((((b - a) % 360) + 540) % 360) - 180;

export type Fase = 'vuelo' | 'descenso' | 'espera' | 'fundido' | 'primera-persona' | 'libre' | 'salida' | 'fuera';

export interface EscenaInmersion {
  THREE: any; scene: any; camera: any; renderer: any;
  /** Capa HTML sobre el canvas para la interfaz del módulo (los controles llevan la clase .inm-ui para recibir clics). */
  ui: HTMLElement;
  lon: number; lat: number;
  pj: ReturnType<typeof proyLocal>;
  /** Mirada actual (grados). */
  mirada: { alt: number; az: number; fov: number };
  /** 0 → 1 mientras la mirada sube (para pasar del crepúsculo a la noche, encender ventanas, etc.). */
  progreso: () => number;
  /** Callback por cuadro; devuelve true si cambió algo que haya que dibujar (si no, el motor dibuja a 30 Hz en reposo). */
  alCuadro: (cb: (t: number, dt: number) => boolean | void) => void;
  /** Pide un cuadro nuevo (p. ej. tras cambiar un uniform desde la interfaz). */
  sucio: () => void;
  salir: () => void;
  /** Ubica los ojos del observador (m, x este / z −norte) y el rumbo de la calle. Desbloquea el descenso del mapa. */
  ojoEn: (x: number, z: number, rumbo?: number) => void;
  /** Resuelve cuando el mapa llegó al punto y sus teselas (edificios, calles) están cargadas. */
  teselas: () => Promise<void>;
  /** Cede el hilo al navegador entre trozos de trabajo (requestIdleCallback con plazo), para que el vuelo no se trabe. */
  ceder: () => Promise<void>;
  /**
   * Antes/después alrededor del observador: un frente circular avanza desde los ojos hasta `radio` m; detrás del frente
   * desaparece `antes` y aparece `despues`. Los materiales deben exponer uFrente, uLado y uCentro (ver entorno.ts,
   * `frenteGLSL`). Devuelve una promesa que resuelve al terminar.
   */
  antesDespues: (antes: any[], despues: any[], opc?: { duracion?: number; radio?: number }) => Promise<void>;
}

export interface OpcionesInmersion {
  map: MLMap;
  lon: number; lat: number;
  ojo?: number;                 // altura de los ojos (m), 1,7 por defecto
  rumbo?: number;               // azimut inicial del vuelo (estimado); el definitivo lo da ojoEn
  miradaFinal?: { alt: number; az?: number }; // hacia dónde termina mirando tras la transición
  duracionMirada?: number;      // s de la subida de la mirada (3–5)
  rapido?: boolean;             // pruebas: transiciones cortas
  fondo?: number;               // color de limpieza del canvas
  /** Arma la escena. Se llama apenas empieza el vuelo; debe llamar e.ojoEn() lo antes posible y ceder entre trozos. */
  construir: (e: EscenaInmersion) => Promise<void> | void;
  /** Se llama al salir (después del fundido), para liberar recursos del módulo. */
  alSalir?: () => void;
}

let activa: (() => void) | null = null;
const g = () => ((window as any).__inmersion ??= {});

function volar(map: MLMap, o: any, dur: number): Promise<void> {
  return new Promise((res) => {
    let hecho = false; const fin = () => { if (!hecho) { hecho = true; res(); } };
    const t = setTimeout(fin, dur + 1500);
    map.once('moveend', () => { clearTimeout(t); fin(); });
    map.easeTo({ ...o, duration: dur, easing: easeInOut, essential: true });
  });
}

/**
 * Pose de cámara (mundo Three) equivalente a la cámara de MapLibre en este cuadro, desde su transform: fov vertical,
 * distancia cámara–centro en píxeles (cameraToCenterDistance) y metros por píxel del zoom, pitch y rumbo. El centro está en
 * el suelo local (y = 0). Es la misma geometría con que MapLibre arma su matriz de proyección.
 */
function poseDeMapa(map: MLMap, pj: ReturnType<typeof proyLocal>) {
  const tr: any = (map as any).transform;
  const c = map.getCenter(); const [cx, cy] = pj.xy(c.lng, c.lat);
  const fov = tr.fov ?? 36.87;
  const H = map.getCanvas().clientHeight || window.innerHeight;
  const distPx = tr.cameraToCenterDistance ?? (0.5 * H) / Math.tan((fov * DEG) / 2);
  const mpp = (40075016.686 * Math.cos(c.lat * DEG)) / (512 * 2 ** map.getZoom());
  const D = distPx * mpp, p = map.getPitch() * DEG, b = map.getBearing();
  const [bx, , bz] = dirAltAz(0, b);
  return { x: cx - bx * D * Math.sin(p), y: D * Math.cos(p), z: -cy - bz * D * Math.sin(p), alt: -(90 - map.getPitch()), az: b, fov };
}

/** Entra a la inmersión; devuelve la función para salir. */
export async function entrarInmersion(op: OpcionesInmersion): Promise<() => void> {
  activa?.();
  const map = op.map;
  (window as any).__visor?.sims?.pausarMapa?.(false); // por si quedó pausado de una entrada anterior
  const ojo = op.ojo ?? 1.7;
  const R = op.rapido ? 0.25 : 1;
  const vistaMapa = { center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() };
  const pj = proyLocal(op.lon, op.lat);
  let fase: Fase = 'vuelo';
  const ponerFase = (f: Fase) => { fase = f; g().fase = f; };
  ponerFase('vuelo');
  g().renders = { total: 0 };

  // 1) vuelo: el mapa baja hacia el punto mientras se cargan Three y los datos
  let rumbo = op.rumbo ?? map.getBearing();
  const vueloA = volar(map, { center: [op.lon, op.lat], zoom: 17.2, pitch: 62, bearing: rumbo }, 2400 * R);
  const THREE = await cargarThree();

  const raiz = document.createElement('div');
  raiz.className = 'inm-raiz';
  raiz.style.cssText = 'position:fixed;inset:0;z-index:9000;opacity:0;visibility:hidden;transition:opacity .7s ease;background:transparent;cursor:grab;touch-action:none;';
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(1.75, window.devicePixelRatio || 1));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(op.fondo ?? 0x000000, 1);
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;';
  const ui = document.createElement('div');
  ui.className = 'inm-ui-capa';
  ui.style.cssText = 'position:absolute;inset:0;pointer-events:none;color:#e9e7f5;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;';
  const aviso = document.createElement('div');
  aviso.style.cssText = 'position:fixed;left:50%;bottom:64px;transform:translateX(-50%);z-index:9001;font:11px ui-monospace,monospace;letter-spacing:.22em;text-transform:uppercase;color:rgba(233,231,245,.75);text-shadow:0 1px 8px #000;opacity:0;transition:opacity .8s ease;pointer-events:none';
  aviso.textContent = 'preparando el cielo';
  // velo azul noche para la costura mapa ↔ Three: se lee como un parpadeo deliberado al caer la noche, no como un salto
  const velo = document.createElement('div');
  velo.style.cssText = 'position:fixed;inset:0;z-index:9002;pointer-events:none;opacity:0;transition:opacity .18s ease-in;background:radial-gradient(ellipse at 50% 45%, rgba(14,18,48,.80) 0%, rgba(6,8,26,.94) 70%, rgba(2,3,12,.98) 100%)';
  document.body.appendChild(velo);
  const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));
  raiz.append(renderer.domElement, ui);
  document.body.append(raiz, aviso);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.3, 60000);
  camera.rotation.order = 'YXZ';
  const mirada = { alt: 0, az: rumbo, fov: 60 };
  const cbs: ((t: number, dt: number) => boolean | void)[] = [];
  let prog = 0, vivo = true, controles = false, sucio = true;
  const ojoPos = { x: 0, z: 0 };
  let ojoListo: () => void = () => {};
  const ojoP = new Promise<void>((r) => (ojoListo = r));
  const fin = { alt: op.miradaFinal?.alt ?? 55, az: op.miradaFinal?.az ?? rumbo };
  let tAD: { t0: number; dur: number; radio: number; antes: any[]; despues: any[]; res: () => void } | null = null;

  let salirFn: () => void = () => {};
  const teselasP = (async () => {
    await vueloA;
    const t0 = performance.now();
    // basta con las fuentes de edificios y calles (areTilesLoaded incluye satélite y relieve, que pueden no terminar nunca)
    const fuentes = ['omt', 'bld-overture'].filter((s) => map.getSource(s));
    while (performance.now() - t0 < 3500 && !fuentes.every((s) => map.isSourceLoaded(s))) await new Promise((r) => setTimeout(r, 100));
    map.triggerRepaint(); await new Promise((r) => setTimeout(r, 120));
  })();
  const ceder = () => new Promise<void>((r) => { const ric = (window as any).requestIdleCallback; if (ric) ric(() => r(), { timeout: 40 }); else setTimeout(r, 0); });

  const esc: EscenaInmersion = {
    THREE, scene, camera, renderer, ui, lon: op.lon, lat: op.lat, pj, mirada,
    progreso: () => prog, alCuadro: (cb) => cbs.push(cb), sucio: () => { sucio = true; }, salir: () => salirFn(),
    ojoEn: (x, z, r) => { ojoPos.x = x; ojoPos.z = z; if (r != null) { rumbo = r; fin.az = op.miradaFinal?.az ?? r; } ojoListo(); },
    teselas: () => teselasP, ceder,
    antesDespues: (antes, despues, o = {}) => new Promise<void>((res) => {
      const radio = o.radio ?? 500;
      for (const m of [...antes, ...despues]) { const u = m.material?.uniforms; if (u?.uCentro) u.uCentro.value.set(ojoPos.x, ojoPos.z); }
      for (const m of antes) { const u = m.material?.uniforms; if (u?.uLado) { u.uLado.value = -1; u.uFrente.value = 0; } m.visible = true; }
      for (const m of despues) { const u = m.material?.uniforms; if (u?.uLado) { u.uLado.value = 1; u.uFrente.value = 0; } m.visible = true; }
      tAD = { t0: performance.now(), dur: (o.duracion ?? 2.8) * 1000, radio, antes, despues, res };
    }),
  };

  // el módulo construye en paralelo al vuelo
  const construirP = Promise.resolve().then(() => op.construir(esc)).catch((e) => console.error('[inmersion] construir', e));
  // mientras el módulo decide dónde se para el observador, el mapa "respira" (órbita lenta) en vez de quedarse quieto
  await teselasP;
  let ojoHecho = false; ojoP.then(() => { ojoHecho = true; }); construirP.then(() => { ojoHecho = true; });
  const tOjo = performance.now();
  // (sin órbita aquí: mover el mapa mientras el módulo consulta teselas multiplica las teselas a decodificar)
  while (!ojoHecho && vivo) {
    if (performance.now() - tOjo > 2000) aviso.style.opacity = '1';
    await Promise.race([new Promise((r) => setTimeout(r, 200)), ojoP, construirP]);
  }


  // 2) descenso: pose de entrega detrás del observador, mirando a lo largo de la calle
  ponerFase('descenso');
  // Pose de entrega: centro en el observador, zoom 17,6 y pitch 74 (a más zoom o inclinación MapLibre, con relieve, mete
  // la cámara bajo el suelo o se traba). La cámara queda ~60 m sobre la calle mirando a lo largo de ella.
  const ZOOM_ENTREGA = 17.6, pitchEntrega = 74;
  const centroObs = pj.ll(ojoPos.x, -ojoPos.z);
  // durante el descenso el relieve del mapa pasa de su exageración (1,3 en el visor) a 1,0, igual que el suelo de Three
  const terreno = (map as any).getTerrain?.() as { source: string; exaggeration?: number } | null;
  const exag0 = terreno?.exaggeration ?? 1;
  const rampaExag = (hasta: number, ms: number) => new Promise<void>((res) => {
    if (!terreno || Math.abs(exag0 - 1) < 1e-3) return res();
    const desde = (map as any).getTerrain?.()?.exaggeration ?? exag0, t0 = performance.now();
    const paso = () => { const u = Math.min(1, (performance.now() - t0) / ms); try { map.setTerrain({ ...terreno, exaggeration: desde + (hasta - desde) * easeInOut(u) }); } catch { /* */ } if (u < 1) setTimeout(paso, 90); else res(); };
    paso();
  });
  if (vivo) await Promise.all([volar(map, { center: centroObs, zoom: ZOOM_ENTREGA, pitch: pitchEntrega, bearing: rumbo }, 2600 * R), rampaExag(1, 2400 * R)]);

  // 3) espera: si la escena no está lista, órbita lenta (nunca congelado) y, pasados 2 s, un indicador sobrio
  let listo = false;
  const listoP = construirP.then(async () => {
    try { await renderer.compileAsync?.(scene, camera); } catch { /* compila al primer cuadro */ }
    scene.traverse((o: any) => { const m = o.material; for (const k in m ?? {}) if (m[k]?.isTexture) renderer.initTexture(m[k]); for (const u of Object.values(m?.uniforms ?? {}) as any[]) if (u?.value?.isTexture) renderer.initTexture(u.value); });
    await ceder();
    // precalentar: un cuadro completo a un render target oculto de 1×1 sube todos los buffers y termina de enlazar los
    // programas ANTES del fundido (si no, ese trabajo cae en el primer cuadro visible: ~300 ms)
    try {
      const p = poseDeMapa(map, pj);
      camera.position.set(p.x, p.y, p.z); camera.rotation.set(p.alt * DEG, -p.az * DEG, 0, 'YXZ'); camera.fov = p.fov; camera.updateProjectionMatrix();
      const rt = new THREE.WebGLRenderTarget(1, 1);
      const prevCull = new Map<any, boolean>();
      scene.traverse((o: any) => { if (o.isMesh || o.isPoints || o.isLine) { prevCull.set(o, o.frustumCulled); o.frustumCulled = false; } });
      renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null);
      prevCull.forEach((v, o) => { o.frustumCulled = v; });
      rt.dispose();
      renderer.render(scene, camera);   // y un cuadro a tamaño completo en el canvas aún oculto (asigna el framebuffer)
      const gl = renderer.getContext(); const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); // espera a la GPU
    } catch (e) { console.warn('[inmersion] precalentamiento', e); }
    listo = true;
  });
  const tEspera = performance.now();
  while (!listo && vivo) {
    ponerFase('espera');
    if (performance.now() - tEspera > 2000) aviso.style.opacity = '1';
    await Promise.race([volar(map, { bearing: map.getBearing() + 4 }, 1400), listoP]);
  }
  if (map.isMoving()) { map.stop(); }
  aviso.style.opacity = '0';
  if (!vivo) return () => {};

  // 4) fundido: misma cámara que el último cuadro del mapa
  ponerFase('fundido');
  const pose0 = poseDeMapa(map, pj);
  camera.position.set(pose0.x, pose0.y, pose0.z);
  Object.assign(mirada, { alt: pose0.alt, az: pose0.az, fov: pose0.fov });
  const aplicarCamara = () => {
    camera.rotation.y = -mirada.az * DEG;
    camera.rotation.x = mirada.alt * DEG;
    if (Math.abs(camera.fov - mirada.fov) > 1e-4) { camera.fov = mirada.fov; camera.updateProjectionMatrix(); }
  };
  aplicarCamara();
  renderer.render(scene, camera);
  // verificación: el arnés puede definir __inmersion.capturaFundido(etiqueta) para fotografiar el último cuadro del mapa y el
  // primero de Three con la misma cámara (sin fundido, opacidad 1 inmediata)
  const cap = g().capturaFundido as ((et: string) => Promise<void>) | undefined;
  if (cap) {
    await cap('mapa');
    raiz.style.transition = 'none'; raiz.style.visibility = 'visible'; raiz.style.opacity = '1';
    renderer.render(scene, camera);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await cap('three');
    raiz.style.filter = 'brightness(6) contrast(1.4)';   // copia realzada solo para comparar bordes
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await cap('three-realzado');
    raiz.style.filter = '';
    raiz.style.opacity = '0'; void raiz.offsetWidth; raiz.style.transition = 'opacity .7s ease';
  }
  // costura: velo (175 ms) → Three aparece detrás del velo, desenfocado → velo se abre (175 ms) y el foco vuelve (450 ms)
  velo.style.transition = 'opacity .175s ease-in'; velo.style.opacity = '1';
  await esperar(185);
  const cv = renderer.domElement as HTMLCanvasElement;
  cv.style.transition = 'none'; cv.style.filter = 'blur(3px) brightness(0.85)';
  raiz.style.transition = 'none'; raiz.style.visibility = 'visible'; raiz.style.opacity = '1';
  void raiz.offsetWidth;
  requestAnimationFrame(() => {
    velo.style.transition = 'opacity .175s ease-out'; velo.style.opacity = '0';
    cv.style.transition = 'filter .45s ease-out'; cv.style.filter = 'none';
  });
  const TF = 450 * R;

  // controles: arrastrar para mirar, rueda para el campo de visión, Esc para salir
  let arrastre: { x: number; y: number; alt: number; az: number } | null = null;
  const onDown = (e: PointerEvent) => {
    if (!controles || (e.target as HTMLElement).closest('.inm-ui')) return;
    arrastre = { x: e.clientX, y: e.clientY, alt: mirada.alt, az: mirada.az }; raiz.style.cursor = 'grabbing';
    raiz.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (!arrastre) return;
    const k = mirada.fov / window.innerHeight;
    mirada.az = (arrastre.az - (e.clientX - arrastre.x) * k + 360) % 360;
    mirada.alt = Math.max(-35, Math.min(89.5, arrastre.alt + (e.clientY - arrastre.y) * k));
  };
  const onUp = () => { arrastre = null; raiz.style.cursor = 'grab'; };
  const onWheel = (e: WheelEvent) => { if (!controles) return; e.preventDefault(); mirada.fov = Math.max(12, Math.min(100, mirada.fov * Math.exp(e.deltaY * 0.0012))); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') salirFn(); };
  const onResize = () => { renderer.setSize(window.innerWidth, window.innerHeight); camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); sucio = true; };
  raiz.addEventListener('pointerdown', onDown); raiz.addEventListener('pointermove', onMove); raiz.addEventListener('pointerup', onUp);
  raiz.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('keydown', onKey); window.addEventListener('resize', onResize);

  // 5) primera persona: una sola curva — la posición baja a los ojos (s1) y, solapada, la mirada sube al cielo (s2)
  const TP = (2.6 + (op.duracionMirada ?? 4.2)) * 1000 * R;
  const tIni = performance.now();
  let tPrev = tIni, tUltRender = 0, claveUlt = '';
  let salida: { t0: number; dur: number; desde: typeof pose0; hacia: typeof pose0; res: () => void } | null = null;
  setTimeout(() => { if (vivo && fase !== 'salida') (window as any).__visor?.sims?.pausarMapa?.(true); }, TF + 50);

  const loop = (now: number) => {
    if (!vivo) return;
    const t = (now - tIni) / 1000, dt = Math.min(0.1, (now - tPrev) / 1000); tPrev = now;
    let anim = false;
    if (salida) {
      const u = easeInOut(clamp01((now - salida.t0) / salida.dur)), a = salida.desde, b = salida.hacia;
      camera.position.set(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, a.z + (b.z - a.z) * u);
      mirada.alt = a.alt + (b.alt - a.alt) * u; mirada.az = a.az + angDif(a.az, b.az) * u; mirada.fov = a.fov + (b.fov - a.fov) * u;
      anim = true; if (u >= 1) { const r = salida.res; salida = null; r(); }
    } else if (fase === 'fundido' && now - tIni < TF) {
      anim = true; // cámara quieta: es la misma del mapa mientras se funde
    } else if (fase === 'fundido' || fase === 'primera-persona') {
      if (fase === 'fundido') ponerFase('primera-persona');
      const u = clamp01((now - tIni - TF) / TP);
      const s1 = easeInOut(clamp01(u / 0.45)), s2 = easeSine(clamp01((u - 0.28) / 0.72));
      camera.position.set(pose0.x + (ojoPos.x - pose0.x) * s1, pose0.y + (ojo - pose0.y) * s1, pose0.z + (ojoPos.z - pose0.z) * s1);
      const azCalle = pose0.az + angDif(pose0.az, rumbo) * s1;
      mirada.az = azCalle + angDif(azCalle, fin.az) * s2;
      mirada.alt = pose0.alt * (1 - s1) + fin.alt * s2;
      mirada.fov = pose0.fov + (62 - pose0.fov) * s1 + 8 * s2;
      prog = s2; anim = true;
      if (u >= 1) { ponerFase('libre'); controles = true; prog = 1; ui.classList.add('inm-listo'); }
    }
    aplicarCamara();
    if (tAD) {
      const u = easeInOut(clamp01((now - tAD.t0) / tAD.dur));
      for (const m of [...tAD.antes, ...tAD.despues]) { const un = m.material?.uniforms; if (un?.uFrente) un.uFrente.value = u * tAD.radio; }
      anim = true;
      if (u >= 1) { for (const m of tAD.antes) m.visible = false; for (const m of tAD.despues) { const un = m.material?.uniforms; if (un?.uLado) un.uLado.value = 0; } const r = tAD.res; tAD = null; r(); }
    }
    for (const cb of cbs) if (cb(t, dt)) anim = true;
    const clave = `${camera.position.x.toFixed(3)},${camera.position.y.toFixed(3)},${camera.position.z.toFixed(3)},${mirada.alt.toFixed(3)},${mirada.az.toFixed(3)},${mirada.fov.toFixed(3)}`;
    // bajo demanda: transición, cámara o escena cambiaron → cuadro; en reposo, 30 Hz (centelleo)
    if (anim || sucio || clave !== claveUlt || now - tUltRender >= 33) {
      renderer.render(scene, camera); tUltRender = now; claveUlt = clave; sucio = false;
      const r = g().renders; r.total++; r[fase] = (r[fase] ?? 0) + 1;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  Object.assign(g(), { escena: esc, saltar: () => { ponerFase('libre'); controles = true; prog = 1; } });

  salirFn = async () => {
    if (!vivo || fase === 'salida') return;
    controles = false; arrastre = null;
    ponerFase('salida');
    ui.classList.remove('inm-listo');
    window.removeEventListener('keydown', onKey); window.removeEventListener('resize', onResize);
    // a) Three sube a una pose de entrega detrás del observador, mirando hacia donde mira la persona
    map.jumpTo({ center: centroObs, zoom: ZOOM_ENTREGA, pitch: pitchEntrega, bearing: mirada.az });
    const desde = { x: camera.position.x, y: camera.position.y, z: camera.position.z, alt: mirada.alt, az: mirada.az, fov: mirada.fov };
    const hacia = poseDeMapa(map, pj);
    await new Promise<void>((res) => { salida = { t0: performance.now(), dur: 1700 * R, desde, hacia, res }; });
    // b) el mapa se pone exactamente en esa cámara, se dibuja y Three se desvanece encima
    (window as any).__visor?.sims?.pausarMapa?.(false);
    await new Promise<void>((r) => { const t = setTimeout(r, 400); map.once('render', () => { clearTimeout(t); setTimeout(r, 60); }); });
    velo.style.transition = 'opacity .175s ease-in'; velo.style.opacity = '1';
    await esperar(185);
    raiz.style.transition = 'none'; raiz.style.opacity = '0';
    velo.style.transition = 'opacity .175s ease-out'; velo.style.opacity = '0';
    await esperar(190);
    rampaExag(exag0, 1800 * R);
    vivo = false; activa = null; ponerFase('fuera');
    // c) vuelo de vuelta a la vista anterior
    map.easeTo({ ...vistaMapa, duration: 2200 * R, easing: easeInOut, essential: true });
    try { op.alSalir?.(); } catch (e) { console.error(e); }
    scene.traverse((o: any) => { o.geometry?.dispose?.(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach((x: any) => { for (const k in x) x[k]?.isTexture && x[k].dispose(); x.dispose?.(); }); });
    renderer.dispose(); renderer.forceContextLoss?.(); raiz.remove(); aviso.remove(); velo.remove();
  };
  activa = salirFn;
  return salirFn;
}
