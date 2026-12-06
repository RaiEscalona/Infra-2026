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
export const THREE_LOCAL = '/vendor/three@0.160.0/build/three.module.js';
// la URL local se arma en tiempo de ejecución para que vite (dev) no la analice: si la ve, intercepta /public y muestra su overlay rojo
const urlLocal = () => new URL(['', 'vendor', 'three@0.160.0', 'build', 'three.module.js'].join('/'), location.href).href;
export const cargarThree = () => (threeP ??= import(/* @vite-ignore */ urlLocal()).catch(() => import(/* @vite-ignore */ THREE_URL)));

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
  ojoEn: (x: number, z: number, rumbo?: number, alto?: number, miradaAlt?: number) => void;   // alto: altura de los ojos (m); 1,7 por defecto, ~30 en vista dron; miradaAlt: inclinación final (°, negativa = hacia abajo; INM: edificio en vista dron)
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
  /**
   * R1 · malla fotorrealista (Google, R2) como entorno. Resuelve con `{ fr, quitar }` cuando la malla quedó NÍTIDA alrededor
   * del observador (esperarDetalle, máx. `ms`), mostrando el progreso real en el aviso; `null` si no hay token, si falla o si no
   * alcanzó (el módulo usa entonces su entorno procedural y el motor muestra un aviso discreto). Reutiliza la instancia y la
   * caché del mapa (obtenerFotorreal es único), así que lo ya descargado no se vuelve a pedir. Llamar dentro de `construir`.
   */
  fotorreal: (ms?: number) => Promise<{ fr: any; quitar: () => void } | null>;
  /** Texto sobrio bajo el centro de la pantalla durante la preparación (null lo oculta). */
  aviso: (txt: string | null) => void;
  /** F4: avance real del módulo en la preparación (0–1) y, opcional, el rótulo de la barra. La barra del motor nunca baja y
   *  solo marca 100 % en el cuadro del fundido. */
  avance: (f: number, rotulo?: string) => void;
  /** F4 (QA4 B1): condición «entorno listo» (edificios y suelo cargados para la pose de los ojos). El fundido de entrada
   *  espera todas las promesas registradas aquí (máx. 9 s) además de `construir`. */
  entorno: (p: Promise<unknown>) => void;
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
  /** false: sin malla fotorrealista aunque haya token. */
  fotorreal?: boolean;
  /** Se llama al salir (después del fundido), para liberar recursos del módulo. */
  alSalir?: () => void;
}

let activa: (() => void) | null = null;

// R1: UN solo renderer de inmersión, creado en un momento ocioso y reutilizado entre entradas. Crear el contexto WebGL
// (ANGLE-Vulkan) al hacer clic costaba un cuadro de 600–750 ms medido; además los programas compilados quedan en caché.
let rendererUnico: any = null;
function obtenerRenderer(THREE: any) {
  if (rendererUnico && !rendererUnico.getContext().isContextLost()) return rendererUnico;
  const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  // sin getProgramInfoLog/getShaderInfoLog síncronos en cada programa nuevo (~100 ms medidos al entrar); ?gldebug los vuelve a revisar
  r.debug.checkShaderErrors = location.search.includes('gldebug');
  r.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;';
  return (rendererUnico = r);
}
/** Crea el renderer de la inmersión por adelantado (llamar en un momento ocioso, p. ej. tras el primer 'idle' del mapa). */
export async function prepararInmersion() {
  try { obtenerRenderer(await cargarThree()).setSize(1, 1, false); } catch (e) { console.warn('[inmersion] preparar', e); }
}
const g = () => ((window as any).__inmersion ??= {});

/** Zoom máximo del mapa al salir de la inmersión (F8, V1 F-1). */
const Z_SALIDA_MAX = 16.6;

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
  activa?.(); delete g().cerrarAlEntrar; g().activa = true;   // la precarga del fotorreal solo corre con esto
  const map = op.map;
  (window as any).__visor?.sims?.pausarMapa?.(false); // por si quedó pausado de una entrada anterior
  let ojo = op.ojo ?? 1.7;
  const R = op.rapido ? 0.25 : 1;
  const vistaMapa = { center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() };
  const pj = proyLocal(op.lon, op.lat);
  let fase: Fase = 'vuelo';
  const ponerFase = (f: Fase) => { fase = f; g().fase = f; };
  ponerFase('vuelo');
  g().renders = { total: 0 };

  // R1 (pedido de Jean): la entrada NO mueve el mapa. 1) preparar: con la cámara del usuario quieta se arma TODA la escena
  // (teselas ya cargadas, mallas, instancias, shaders y texturas, por trozos); 2) fundido cruzado en la cámara actual del
  // usuario (con relieve plano la geometría del mapa y la de Three es la misma: calce exacto) y 3) UNA sola curva continua
  // de 1,5 a 2,5 s desde esa cámara hasta los ojos, por el camino más corto. Nada se construye durante la animación.
  // Si el lugar es plano, el relieve del mapa se apaga con fundido mientras se prepara (render/terreno.ts).
  const terreno = (window as any).__render?.terreno;
  const planoP: Promise<boolean> = terreno?.planoEn ? terreno.planoEn(op.lon, op.lat, 600).catch(() => false) : Promise.resolve(!map.getTerrain());
  let rumbo = op.rumbo ?? map.getBearing();
  void R; void volar;
  const THREE = await cargarThree();

  const raiz = document.createElement('div');
  raiz.className = 'inm-raiz';
  raiz.style.cssText = 'position:fixed;inset:0;z-index:9000;opacity:0;pointer-events:none;will-change:opacity;transition:opacity .7s ease;background:transparent;cursor:grab;touch-action:none;';
  const renderer = obtenerRenderer(THREE);
  renderer.setPixelRatio(Math.min(1.75, window.devicePixelRatio || 1));
  renderer.setSize(window.innerWidth, window.innerHeight);
  // estado limpio (el módulo anterior pudo cambiarlo)
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = false; renderer.shadowMap.autoUpdate = true; renderer.setRenderTarget(null);
  renderer.setClearColor(op.fondo ?? 0x000000, 1);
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

  let frP: Promise<any> | null = null;
  let conVelo = false;
  const veloEspera = (on: boolean) => {
    conVelo = on;
    velo.style.background = op.fondo != null && op.fondo !== 0x000000
      ? 'radial-gradient(ellipse at 50% 42%, rgba(196,204,212,.96) 0%, rgba(150,160,172,.98) 70%, rgba(118,126,138,1) 100%)'
      : 'radial-gradient(ellipse at 50% 45%, rgba(14,18,48,.92) 0%, rgba(6,8,26,.97) 70%, rgba(2,3,12,1) 100%)';
    velo.style.transition = 'opacity .35s ease'; velo.style.opacity = on ? '1' : '0';
    aviso.style.zIndex = '9003';
  };
  // aviso discreto (esquina) cuando la malla real no llegó: la vista es el respaldo procedural
  const avisoRespaldo = () => {
    const d = document.createElement('div');
    // V5 #8: sin texto técnico a la vista; un punto gris con el motivo en el title
    d.style.cssText = 'position:absolute;left:16px;bottom:16px;width:7px;height:7px;border-radius:50%;background:rgba(200,200,205,.75);box-shadow:0 0 0 1px rgba(0,0,0,.25);pointer-events:auto;cursor:help';
    d.title = 'vista simplificada'; d.setAttribute('role', 'img'); d.setAttribute('aria-label', 'vista de respaldo'); ui.appendChild(d);
  };
  let salirFn: () => void = () => {}; let alSalirHecho = false;
  // F4 (QA4 G2/G3): UNA barra para toda la preparación (NETEO y Cielo). Parte en 0, sube de forma continua (curva de tiempo
  // como piso + avance real del módulo o de la malla), nunca baja, tope 97 % y 100 % solo en el cuadro del fundido.
  const barraM = { t0: performance.now(), mostrado: 0, modulo: 0, rotulo: 'preparando la vista', tau: 3500, fuente: null as null | (() => number), iv: 0 as any, on: true };
  const valorBarra = () => {
    const t = performance.now() - barraM.t0;
    const curva = 0.9 * (1 - Math.exp(-t / barraM.tau));
    const v = Math.max(curva, barraM.modulo, barraM.fuente?.() ?? 0);
    barraM.mostrado = Math.max(barraM.mostrado, Math.min(0.97, v));
    return barraM.mostrado;
  };
  const pintarBarra = () => { if (!barraM.on) return; aviso.textContent = `${barraM.rotulo} · ${Math.floor(valorBarra() * 100)} %`; };
  const pendientesEntorno: Promise<unknown>[] = [];
  const teselasP = (async () => {
    const t0 = performance.now();
    // basta con las fuentes de edificios y calles (areTilesLoaded incluye satélite y relieve, que pueden no terminar nunca)
    const fuentes = ['omt', 'bld-overture'].filter((s) => map.getSource(s));
    while (performance.now() - t0 < 1200 && !fuentes.every((s) => map.isSourceLoaded(s))) await new Promise((r) => setTimeout(r, 100));
  })();
  const ceder = () => new Promise<void>((r) => { const ric = (window as any).requestIdleCallback; if (ric) ric(() => r(), { timeout: 40 }); else setTimeout(r, 0); });

  const esc: EscenaInmersion = {
    THREE, scene, camera, renderer, ui, lon: op.lon, lat: op.lat, pj, mirada,
    progreso: () => prog, alCuadro: (cb) => cbs.push(cb), sucio: () => { sucio = true; }, salir: () => salirFn(),
    ojoEn: (x, z, r, alto, miradaAlt) => { if (alto != null) ojo = alto; if (miradaAlt != null) fin.alt = miradaAlt; ojoPos.x = x; ojoPos.z = z; if (r != null) { rumbo = r; fin.az = op.miradaFinal?.az ?? r; } ojoListo(); },
    teselas: () => teselasP, ceder,
    aviso: (txt) => { if (txt == null) { aviso.style.opacity = '0'; return; } aviso.textContent = txt; aviso.style.opacity = '1'; },
    avance: (f, rotulo) => { barraM.modulo = Math.max(barraM.modulo, Math.min(0.97, f)); if (rotulo) barraM.rotulo = rotulo; },
    entorno: (p) => { pendientesEntorno.push(p.catch((err) => console.warn('[inmersion] entorno', err))); },
    fotorreal: (ms = 120000) => (frP ??= (async () => {
      if (op.fotorreal === false || location.search.includes('sinfotorreal')) return null;
      // Medido 04:50 (capturas/render/google_intento): con esperarDetalle = true la vista a los ojos salió vacía (Ñuñoa) o con
      // la malla derretida de baja resolución (Providencia). Hasta que R2 lo resuelva, la malla en primera persona se activa
      // solo con globalThis.__fotorrealInmersion = true o ?inmgoogle; por defecto, el respaldo verificado (procedural/R3).
      // por defecto cuando el MAPA está en modo Fotorrealista (la malla ya existe y se reutiliza su caché); fuera de ese modo, solo
      // con globalThis.__fotorrealInmersion = true o ?inmgoogle
      const F0 = await import('../render/fotorreal').catch(() => null);
      const enModoFoto = !!(F0?.fotorrealActivo?.() || (window as any).__fotorreal || document.body.classList.contains('modo-foto') || /(^|[?&])base=foto/.test(location.search));
      if (!(enModoFoto || (globalThis as any).__fotorrealInmersion === true || location.search.includes('inmgoogle'))) return null;
      const F = await import('../render/fotorreal').catch(() => null); if (!F?.fuenteFotorreal?.()) return null;
      const t0 = performance.now();
      // el bucle de dibujo del motor aún no corre en la preparación: precargarZona mueve cámaras virtuales (ojos y cenit) en el
      // punto y hace avanzar el streaming; se detiene al terminar la espera
      // Jean: mientras se espera la malla nunca se ve el mapa a medio cargar (sin edificios ni satélite): velo elegante a
      // pantalla completa con el progreso real; la entrada sale de ese velo (sin calce con el mapa, que ya no se ve)
      veloEspera(true);
      const pararPre: () => void = await F.precargarZona([op.lon, op.lat], { ms }).catch(() => () => {});
      const r = await F.fotorrealEnInmersion(esc).catch((e: any) => { console.warn('[inmersion] fotorreal', e); return null; });
      if (!r) pararPre();
      if (!r) { avisoRespaldo(); return null; }
      // progreso REAL de la carga en el aviso mientras se espera el detalle
      const { barraProgreso } = await import('../render/barra');
      const barra = barraProgreso(r.fr, Math.min(ms, 25000), t0);
      // F4: la barra del motor toma este avance; el 100 % llega recién con el fundido (antes: fin() + 2 s de espera)
      barraM.rotulo = 'preparando la ciudad real'; barraM.tau = Math.min(ms, 25000) / 3; barraM.fuente = () => barra.valor();
      // esperarDetalle puede dar true con solo la raíz cargada (medido: 8 teselas, 1 visible): se exige además malla real a la vista
      // nunca pegado: nítido de verdad (≥ 20 teselas visibles, 0 gruesas, ≥ 95 %), o sale si no sube en 8 s o a los 25 s
      let ok = false; let ultListas = -1, tSube = performance.now(); const tope = (window as any).__demoActiva ? 1000 : Math.min(ms, 25000);   // DEMO: el velo no pasa de 1 s
      while (true) {
        const q = r.fr.calidad?.(), pr = r.fr.progreso?.();
        if ((pr?.listas ?? 0) > ultListas) { ultListas = pr.listas; tSube = performance.now(); }
        if (q && q.visibles >= 20 && q.gruesas === 0 && (pr?.fraccion ?? 0) >= 0.95 && !r.fr.cargando()) { ok = true; break; }
        if (performance.now() - tSube > ((window as any).__demoActiva ? 1000 : 8000) || performance.now() - t0 > tope) break;
        await new Promise((res) => setTimeout(res, 250));
      }
      pararPre();
      g().fotorreal = { ok, ms: Math.round(performance.now() - t0), progreso: r.fr.progreso?.(), calidad: r.fr.calidad?.() };
      if (!ok) { r.quitar(); avisoRespaldo(); return null; }
      return r;
    })()),
    antesDespues: (antes, despues, o = {}) => new Promise<void>((res) => {
      const radio = o.radio ?? 500;
      for (const m of [...antes, ...despues]) { const u = m.material?.uniforms; if (u?.uCentro) u.uCentro.value.set(ojoPos.x, ojoPos.z); }
      for (const m of antes) { const u = m.material?.uniforms; if (u?.uLado) { u.uLado.value = -1; u.uFrente.value = 0; } m.visible = true; }
      for (const m of despues) { const u = m.material?.uniforms; if (u?.uLado) { u.uLado.value = 1; u.uFrente.value = 0; } m.visible = true; }
      tAD = { t0: performance.now(), dur: (o.duracion ?? 2.8) * 1000, radio, antes, despues, res };
    }),
  };

  // 1) preparar: el módulo construye con el mapa quieto; a los 1,2 s aparece un indicador sobrio
  ponerFase('espera');
  const construirP = Promise.resolve().then(() => op.construir(esc)).catch((e) => console.error('[inmersion] construir', e));
  const tAviso = setTimeout(() => { if (vivo) { pintarBarra(); aviso.style.opacity = '1'; } }, 300);
  barraM.iv = setInterval(pintarBarra, 100);
  // pose de entrega usada al salir si el usuario movió el mapa mientras se preparaba (compatibilidad)
  const ZOOM_ENTREGA = 17.6, pitchEntrega = 74; void ZOOM_ENTREGA; void pitchEntrega; void ojoP;
  // 3) espera: si la escena no está lista, órbita lenta (nunca congelado) y, pasados 2 s, un indicador sobrio
  let listo = false;
  const listoP = construirP.then(async () => {
    // F4 (QA4 B1): entorno listo (edificios y suelo para la pose de los ojos) antes de precalentar y fundir
    if (pendientesEntorno.length) await Promise.race([Promise.all(pendientesEntorno), esperar((window as any).__demoActiva ? 1500 : 9000)]);
    // R1: sin compileAsync: su sondeo (checkMaterialsReady) enlazaba todos los programas en un solo cuadro (~170 ms medidos).
    // Los programas se enlazan en el precalentamiento de abajo, uno por cuadro.
    scene.traverse((o: any) => { const m = o.material; for (const k in m ?? {}) if (m[k]?.isTexture) renderer.initTexture(m[k]); for (const u of Object.values(m?.uniforms ?? {}) as any[]) if (u?.value?.isTexture) renderer.initTexture(u.value); });
    await ceder();
    // precalentar: un cuadro completo a un render target oculto de 1×1 sube todos los buffers y termina de enlazar los
    // programas ANTES del fundido (si no, ese trabajo cae en el primer cuadro visible: ~300 ms)
    try {
      const p = poseDeMapa(map, pj);
      camera.position.set(p.x, p.y, p.z); camera.rotation.set(p.alt * DEG, -p.az * DEG, 0, 'YXZ'); camera.fov = p.fov; camera.updateProjectionMatrix();
      // R1: por trozos, un objeto por cuadro (subida de buffers y enlace de programas repartidos), sin readPixels: antes era
      // un solo cuadro de 100–180 ms con el mapa en movimiento.
      const rt = new THREE.WebGLRenderTarget(1, 1);
      const objs: any[] = []; scene.traverse((o: any) => { if (o.isMesh || o.isPoints || o.isLine) objs.push(o); });
      const vis = new Map<any, boolean>(objs.map((o) => [o, o.visible])); const cull = new Map<any, boolean>(objs.map((o) => [o, o.frustumCulled]));
      const cuadro = () => new Promise((r) => requestAnimationFrame(r));
      for (const o of objs) o.visible = false;
      // F4: por tandas con presupuesto de 12 ms por cuadro (antes, un objeto por cuadro: con la ciudad R3 cargada para los
      // ojos eran ~230 cuadros, ~7 s de espera medidos)
      let tf = performance.now();
      for (const o of objs) {
        o.visible = true; o.frustumCulled = false;
        // al canvas (aún con opacidad 0), no a un render target: con RT Three compila otra variante del programa (salida
        // lineal en vez de sRGB) y la real se enlazaba de forma síncrona en el primer cuadro visible
        renderer.render(scene, camera);
        o.visible = false;
        if (performance.now() - tf > 12) { await cuadro(); tf = performance.now(); }
      }
      objs.forEach((o) => { o.visible = vis.get(o); o.frustumCulled = cull.get(o); });
      rt.dispose();
      renderer.render(scene, camera);   // y un cuadro a tamaño completo en el canvas aún transparente (asigna el framebuffer)
      await cuadro();
    } catch (e) { console.warn('[inmersion] precalentamiento', e); }
    listo = true;
  });
  await listoP; void listo;
  clearTimeout(tAviso);
  if (map.isMoving()) { map.stop(); }
  // F4: 100 % en el cuadro de entrada, y se apaga con el fundido
  clearInterval(barraM.iv); barraM.on = false; aviso.textContent = `${barraM.rotulo} · 100 %`;
  g().barra = { ms: Math.round(performance.now() - barraM.t0) };
  requestAnimationFrame(() => { aviso.style.opacity = '0'; });
  if (!vivo) return () => {};

  // 4) fundido: misma cámara que el último cuadro del mapa
  ponerFase('fundido');
  Object.assign(vistaMapa, { center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() });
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
  // costura. R1: con el relieve plano la cámara de Three es la misma del mapa (misma geometría), así que basta un fundido
  // cruzado de 0,45 s con la cámara quieta: no hay velo ni salto. Con relieve (lugar de cerros) queda el velo de antes:
  // velo azul noche (175 ms) → Three aparece detrás del velo → el velo se abre (175 ms).
  const calce = (await planoP) && !conVelo;   // true: relieve plano y sin velo de espera → misma geometría en el mapa y en Three
  g().calce = calce;
  const TF = 450;
  if (calce) {
    raiz.style.transition = `opacity ${TF}ms ease-in-out`; raiz.style.visibility = 'visible'; raiz.style.opacity = '1';
    setTimeout(() => { if (vivo && fase !== 'salida') (window as any).__visor?.sims?.pausarMapa?.(true); }, TF + 30);
  } else {
    velo.style.transition = 'opacity .175s ease-in'; velo.style.opacity = '1';
    await esperar(185);
    raiz.style.transition = 'none'; raiz.style.visibility = 'visible'; raiz.style.opacity = '1';
    void raiz.offsetWidth;
    (window as any).__visor?.sims?.pausarMapa?.(true); // el mapa queda tapado: dejar de dibujarlo ya (no después del fundido)
    requestAnimationFrame(() => {
      velo.style.transition = 'opacity .175s ease-out'; velo.style.opacity = '0';
    });
  }
  raiz.style.pointerEvents = 'auto';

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
  // duración de la curva según la distancia a recorrer: 1,4 s (cerca) a 1,9 s (lejos)
  const dist0 = Math.hypot(ojoPos.x - pose0.x, ojo - pose0.y, ojoPos.z - pose0.z);
  const TP = Math.min(1900, 1400 + dist0 * 0.6);   // ~1,8 s para una entrada típica (~700 m de recorrido)
  g().curva = { ms: Math.round(TP), dist_m: Math.round(dist0) };
  const tIni = performance.now();
  let tPrev = tIni, tUltRender = 0, claveUlt = '';
  let salida: { t0: number; dur: number; desde: typeof pose0; hacia: typeof pose0; res: () => void } | null = null;
  setTimeout(() => { if (vivo && fase !== 'salida') (window as any).__visor?.sims?.pausarMapa?.(true); }, TF + 50);

  const prMax = Math.min(1.75, window.devicePixelRatio || 1); const adapt = { s: 0, n: 0 };
  const loop = (now: number) => {
    if (!vivo) return;
    const t = (now - tIni) / 1000, dt = Math.min(0.1, (now - tPrev) / 1000); tPrev = now;
    let anim = false;
    if (salida) {
      // al revés que la entrada: primero sube y luego se desplaza en planta (no cruza edificios)
      const w = clamp01((now - salida.t0) / salida.dur), u = easeInOut(w), uy = easeInOut(clamp01(w / 0.88)), uxz = easeInOut(clamp01((w - 0.12) / 0.88)), a = salida.desde, b = salida.hacia;
      camera.position.set(a.x + (b.x - a.x) * uxz, a.y + (b.y - a.y) * uy, a.z + (b.z - a.z) * uxz);
      mirada.alt = a.alt + (b.alt - a.alt) * u; mirada.az = a.az + angDif(a.az, b.az) * u; mirada.fov = a.fov + (b.fov - a.fov) * u;
      anim = true; if (u >= 1) { const r = salida.res; salida = null; r(); }
    } else if (fase === 'fundido' || fase === 'primera-persona') {
      // una sola curva continua (el fundido cruzado ocurre en su arranque lento: la cámara casi no se mueve en esos 0,45 s).
      // Primero avanza en planta y luego baja (s_y va detrás de s_xz): llega a los ojos desde arriba, sin cruzar edificios.
      if (fase === 'fundido' && now - tIni >= TF) ponerFase('primera-persona');
      const u = clamp01((now - tIni) / TP);
      const sxz = easeInOut(clamp01(u / 0.85)), sy = easeInOut(clamp01((u - 0.12) / 0.88)), s2 = easeSine(clamp01((u - 0.35) / 0.65));
      camera.position.set(pose0.x + (ojoPos.x - pose0.x) * sxz, pose0.y + (ojo - pose0.y) * sy, pose0.z + (ojoPos.z - pose0.z) * sxz);
      const azCalle = pose0.az + angDif(pose0.az, rumbo) * sxz;
      mirada.az = azCalle + angDif(azCalle, fin.az) * s2;
      mirada.alt = pose0.alt * (1 - sy) + fin.alt * s2;
      mirada.fov = pose0.fov + (62 - pose0.fov) * sy + 8 * s2;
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
      // F4 (QA4 M6): resolución adaptativa en 'libre': si los cuadros dibujados pasan de 22 ms en promedio, baja la densidad
      // de píxeles (1,75 → 1); si sobran (< 12 ms), la sube de a poco. Así el recorrido apunta a ≥ 45 fps.
      if (fase === 'libre' && tUltRender) {
        const dtr = now - tUltRender; if (dtr < 120) { adapt.s += dtr; adapt.n++; }
        if (adapt.n >= 30) {
          const m = adapt.s / adapt.n; adapt.s = 0; adapt.n = 0;
          const pr = renderer.getPixelRatio();
          const nuevo = m > 22 ? Math.max(0.75, pr - 0.25) : m < 12 ? Math.min(prMax, pr + 0.125) : pr;
          if (Math.abs(nuevo - pr) > 1e-3) { renderer.setPixelRatio(nuevo); renderer.setSize(window.innerWidth, window.innerHeight); g().pixelRatio = nuevo; }
        }
      }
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
    // R1: el mapa sigue (o vuelve) en la cámara del usuario; Three regresa a esa misma pose.
    // F8 (V1 F-1): como máximo z16,6. El vuelo de entrada termina en ~z18,2 y desde ~z17,3 la malla del mapa no alcanza a quedar
    // nítida en zonas densas: la caché de 450 MB se llena antes (Providencia, solo mapa: z17,5 → 452 MB y p95 40 px con objetivo
    // 20; z16,6 → 351 MB y p95 19 en 13 s) y volvían las cajas grises.
    map.jumpTo({ ...vistaMapa, zoom: Math.min(vistaMapa.zoom, Z_SALIDA_MAX) });
    // Jean: nada de vuelo de salida (la cámara subía 1–2 s por la escena del dron, con niebla y ciudad gris, y todo parpadeaba).
    // Velo corto y opaco; tras él la malla vuelve al mapa con su propia cámara, el mapa se dibuja y el velo se abre.
    velo.style.transition = 'opacity .16s ease-in'; velo.style.opacity = '1';
    await esperar(170);
    raiz.style.transition = 'none'; raiz.style.opacity = '0'; raiz.style.pointerEvents = 'none';
    // sin esperar una carga pendiente de la malla (en producción tardaba y la limpieza tardía borraba el lienzo de la inmersión siguiente)
    try { const r = await Promise.race([frP ?? Promise.resolve(null), new Promise((res) => setTimeout(() => res(null), 30))]); (r as any)?.quitar?.(); } catch { /* */ }
    try { op.alSalir?.(); } catch (e) { console.error(e); }   // malla del dron / del cielo de vuelta al mapa ANTES de mostrarlo
    alSalirHecho = true;
    (window as any).__visor?.sims?.pausarMapa?.(false);
    await new Promise<void>((r) => { const t = setTimeout(r, 400); map.once('render', () => { clearTimeout(t); setTimeout(r, 60); }); });
    velo.style.transition = 'opacity .22s ease-out'; velo.style.opacity = '0';
    await esperar(230);
    vivo = false; const yoActiva = activa === salirFn || activa === null; if (yoActiva) { activa = null; delete g().salir; g().activa = false; ponerFase('fuera'); }   // si ya entró otra inmersión, no se le pisa el estado
    // c) el mapa ya está en la vista anterior: no hay vuelo de vuelta
    if (!alSalirHecho) { try { op.alSalir?.(); } catch (e) { console.error(e); } }
    frP?.then((r) => r?.quitar?.()).catch(() => {});
    // R1: liberar la escena DESPUÉS del vuelo de vuelta y en un momento ocioso (antes caía en los primeros cuadros del vuelo)
    const liberar = () => {
      scene.traverse((o: any) => { o.geometry?.dispose?.(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach((x: any) => { for (const k in x) x[k]?.isTexture && x[k].dispose(); x.dispose?.(); }); });
      // el renderer NO se destruye: se reutiliza en la próxima entrada (sin forceContextLoss: con él el mapa perdía sus capas custom)
      // F4 (QA4 G5): soltar TODAS las referencias JS a la escena (geometrías con sus Float32Array, instancias, callbacks):
      // antes __inmersion.escena y los callbacks por cuadro retenían la escena anterior y el heap no volvía a su nivel
      scene.clear(); cbs.length = 0; tAD = null; if (g().escena === esc) { delete g().escena; delete g().saltar; }
      // el renderer es compartido: si otra inmersión ya lo usa, no se le encoge ni se le saca el lienzo
      if (activa === null && !g().activa) { renderer.renderLists?.dispose?.(); renderer.info?.reset?.(); renderer.setSize(1, 1, false); renderer.domElement.remove(); } raiz.remove();
      aviso.remove(); velo.remove();
    };
    raiz.style.visibility = 'hidden';
    setTimeout(() => { const ric = (window as any).requestIdleCallback; if (ric) ric(liberar, { timeout: 1500 }); else liberar(); }, 300);
  };
  activa = salirFn; g().salir = salirFn;
  if (g().cerrarAlEntrar) { delete g().cerrarAlEntrar; setTimeout(() => salirFn(), 0); }   // la demo pidió salir mientras aún entraba (red lenta en producción)   // la demo cierra la inmersión de NETEO por aquí (sims.salirInmersion no la conoce)
  return salirFn;
}
