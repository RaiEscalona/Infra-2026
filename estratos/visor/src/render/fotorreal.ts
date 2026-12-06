// R2 · Fotorrealismo. Google Photorealistic 3D Tiles (o Cesium ion, o un tileset público de muestra) con 3DTilesRendererJS
// (NASA-AMMOS, `3d-tiles-renderer@0.3.46`, la última línea compatible con three r160) sobre el MISMO Three.js del visor.
//
// Por qué 3DTilesRendererJS y no deck.gl (lo que hacía photoreal.ts antes):
//   - es Three.js: la misma malla sirve en el mapa (capa custom de MapLibre, mismo contexto y buffer de profundidad que la capa
//     NETEO de capa3d.ts) y en la primera persona (escena de inmersion/motor.ts), con la caché de teselas compartida: entrar a la
//     inmersión no vuelve a descargar nada;
//   - raycast contra la malla real (apoyar árboles en el suelo y techos sobre el techo real);
//   - los materiales se pueden parchar (recorte de edificios intervenidos y divisor antes/después en el shader).
//   - LOD por error de pantalla (errorTarget en px) y caché LRU por bytes.
//
// Carga: nada se descarga hasta activar el modo. Three y la librería vienen de visor/public/vendor (versiones fijas, con los
// imports reescritos a la copia local de three@0.160.0 para que sea UNA sola instancia de Three; ver vendor/LEEME_R2.md).
//
// Marco del mundo (igual que capa3d.ts y la inmersión): x = este, y = arriba, z = −norte, metros, origen en `ancla` con el
// suelo real del tileset en y = 0 (se calibra con raycast al cargar).
import maplibregl, { type Map as MLMap } from 'maplibre-gl';
import { cargarThree } from '../inmersion/motor';
import { elevaciones } from '../inmersion/entorno';

export type FuenteFotorreal = 'google' | 'ion' | 'muestra';
export type LonLat = [number, number];

const env = import.meta.env as Record<string, string | undefined>;
/** Key de Google Map Tiles API (Google Cloud → APIs → "Map Tiles API"; cuota gratuita mensual). */
export const GOOGLE_KEY = env.VITE_GOOGLE_MAPS_KEY || leerLocal('fotorreal.googleKey') || undefined;
/** Token de Cesium ion (cuenta gratuita) con el asset 2275207 "Google Photorealistic 3D Tiles" agregado a "My Assets". */
export const ION_TOKEN = env.VITE_CESIUM_ION_TOKEN || leerLocal('fotorreal.ionToken') || undefined;
export const ION_ASSET_GOOGLE = 2275207;
/** Tileset público de muestra (fotogrametría de AGI, Exton PA; CORS abierto) para probar todo sin key. Se reubica en Santiago. */
export const MUESTRA_URL = 'https://pelican-public.s3.amazonaws.com/3dtiles/agi-hq/tileset.json';

function leerLocal(k: string): string | null { try { return localStorage.getItem(k); } catch { return null; } }
function paramUrl(k: string): string | null { try { return new URLSearchParams(location.search).get(k); } catch { return null; } }

export const COMO_ACTIVAR =
  'Fotorrealista necesita una key: en Google Cloud activa "Map Tiles API", crea una API key restringida a ese API y a tu dominio, ' +
  'y ponla en visor/.env.local como VITE_GOOGLE_MAPS_KEY=… (o un token gratis de Cesium ion como VITE_CESIUM_ION_TOKEN=…). ' +
  'Reinicia vite. Para probar sin key: agrega ?fotorreal=muestra a la URL.';

/** Qué fuente se usaría ahora (null = ninguna: el visor sigue con su render normal). `?fotorreal=muestra|google|ion` fuerza. */
export function fuenteFotorreal(): FuenteFotorreal | null {
  const p = paramUrl('fotorreal') as FuenteFotorreal | null;
  if (p === 'muestra') return 'muestra';
  if (p === 'ion' && ION_TOKEN) return 'ion';
  if (p === 'google' && GOOGLE_KEY) return 'google';
  if (GOOGLE_KEY) return 'google';
  if (ION_TOKEN) return 'ion';
  return null;
}

// ------------------------------------------------------------------ carga diferida de la librería
const VENDOR = (p: string) => new URL(['', 'vendor', ...p.split('/')].join('/'), location.href).href;
let libP: Promise<any> | null = null;
function cargarLib() {
  return (libP ??= Promise.all([
    cargarThree(),
    import(/* @vite-ignore */ VENDOR('3d-tiles-renderer@0.3.46/src/index.js')),
    import(/* @vite-ignore */ VENDOR('3d-tiles-renderer@0.3.46/src/plugins/index.js')),
    import(/* @vite-ignore */ VENDOR('three@0.160.0/examples/jsm/loaders/DRACOLoader.js')),
  ]).then(([THREE, T, P, D]) => ({ THREE, T, P, D })));
}

// ------------------------------------------------------------------ recorte (shader inyectado en los materiales del tileset)
const VERT_DECL = 'varying vec3 vR2Pos;\n';
const FRAG_DECL = `varying vec3 vR2Pos;
uniform sampler2D uR2Rec; uniform vec4 uR2Caja; uniform float uR2On; uniform float uR2Div; uniform float uR2Ancho;
uniform float uR2Opac; uniform vec3 uR2Cam; uniform vec2 uR2Lejos;
`;
// Recorta lo que queda dentro de una huella intervenida y por encima de su cota de corte (texel R), solo en el lado "después"
// del divisor (izquierda = antes, derecha = después; uR2Div < 0 = sin divisor).
const FRAG_RECORTE = `
if (uR2On > 0.5 && (uR2Div < 0.0 || gl_FragCoord.x > uR2Div * uR2Ancho)) {
  vec2 uvR = (vR2Pos.xz - uR2Caja.xy) / uR2Caja.zw;
  if (uvR.x > 0.0 && uvR.x < 1.0 && uvR.y > 0.0 && uvR.y < 1.0) {
    float corte = texture2D(uR2Rec, uvR).r;
    if (corte > -9000.0 && vR2Pos.y > corte) discard;
  }
}
`;

export interface HuellaRecorte { anillo: LonLat[]; /** m sobre el suelo real local desde los que se recorta (0,35 por defecto) */ desde?: number }

export interface Fotorreal {
  fuente: FuenteFotorreal;
  THREE: any;
  tiles: any;
  /** Grupo raíz en el marco local (x este, y arriba, z −norte; suelo del ancla en y = 0). */
  raiz: any;
  ancla: LonLat;
  /** Mueve el origen local (y recalibra el suelo cuando haya teselas). */
  anclar(ll: LonLat): Promise<void>;
  /** [x, z] locales (m) de un lon/lat respecto del ancla. */
  local(ll: LonLat): [number, number];
  /** Cota local (m) de la malla real bajo (x, z): 'suelo' = la más baja de un anillo de muestras, 'techo' = el primer impacto. */
  alturaEn(x: number, z: number, que?: 'suelo' | 'techo'): number | null;
  /** Punto de calle libre más cercano a (x, z) (sin edificio ni copa encima, con 3 m de holgura) y el rumbo (grados) con más
   *  vista despejada; para pararse en "Mirar desde aquí" sin quedar dentro de un árbol o una fachada. */
  buscarCalle(x: number, z: number, radio?: number): { x: number; z: number; y: number; rumbo: number } | null;
  /** Recorta (oculta) del tileset lo que está dentro de estas huellas y sobre su cota; [] lo apaga. */
  recortar(huellas: HuellaRecorte[]): void;
  /** Divisor antes/después en fracción del ancho del lienzo (null = sin divisor: el recorte se ve en todo el lienzo). */
  ponerDivisor(x01: number | null, anchoPx?: number): void;
  /** Activa/desactiva el recorte sin perder las huellas ("antes" = malla intacta). */
  ponerRecorteActivo(on: boolean): void;
  cargando(): boolean;
  /** Cancela lo que está en cola de descarga y de parseo (al salir de la inmersión o quitar la capa): libera memoria. */
  vaciarColas(): number;
  /** Progreso real de la carga para el indicador: teselas activas (listas) / necesarias (listas + en descarga, parseo o cola). */
  progreso(): { listas: number; necesarias: number; fraccion: number };
  /** true si la carga del tileset raíz (la sesión de Google/ion) falló. */
  falloSesion(): boolean;
  /** Vuelve a pedir la sesión y las teselas fallidas. */
  reintentar(): void;
  /** Calidad medida de lo que se ve: error en pantalla (px) de las teselas visibles que AÚN podrían refinarse (no hojas). Si la
   *  malla quedara pegada en LOD grueso, sseP95 ≫ errorTarget. `gruesas` = visibles no-hoja con error > 2·errorTarget. */
  calidad(): { visibles: number; errorTarget: number; sseP95: number; sseMax: number; gruesas: number; profMedia: number };
  /** Resuelve cuando la malla deja de cargar por ≥ 1 s seguido (o al vencer `ms`). true = quedó completa. */
  esperarDetalle(ms?: number): Promise<boolean>;
  creditos(): string;
  stats(): Record<string, number>;
  alCambiar(cb: () => void): () => void;
  liberar(): void;
}

/** F5a · modo análisis: mientras un módulo de Explorar muestra datos en el suelo, la malla baja a `alpha` (0..1, tramado)
 *  para que las capas 2D se lean a través de ella. null o 1 = malla normal. Lo usan los módulos vía window.__frModoAnalisis. */
let modoAnalisis: number = (window as any).__frAnalisisDeseado ?? 1;
export function ponerModoAnalisis(alpha: number | null) {
  modoAnalisis = alpha == null ? 1 : Math.max(0, Math.min(1, alpha));
  (window as any).__visor?.map?.triggerRepaint?.();
}
(window as any).__frModoAnalisis = ponerModoAnalisis;
let unico: Promise<Fotorreal> | null = null;
// Con el modo Fotorrealista apagado (botón apagado o ?fotorreal=off) no sale NINGUNA petición a tile.googleapis ni a ion:
// ni la capa del mapa, ni la precarga, ni la inmersión. photoreal.ts lo enciende/apaga junto con el botón.
let permitido = false;
export function permitirFotorreal(on: boolean) { permitido = on; }
export function fotorrealPermitido() { return permitido; }
const APAGADO = 'Fotorrealista apagado: no se piden teselas 3D';
/** Instancia única (la caché de teselas se comparte entre el mapa y la inmersión). */
export function obtenerFotorreal(ancla: LonLat, fuente = fuenteFotorreal()): Promise<Fotorreal> {
  if (!fuente) return Promise.reject(new Error(COMO_ACTIVAR));
  if (!permitido) return Promise.reject(new Error(APAGADO));
  return (unico ??= crearFotorreal(fuente, ancla).catch((e) => { unico = null; throw e; }));
}
export function fotorrealActivo(): Promise<Fotorreal> | null { return unico; }

/** Service Worker que guarda teselas según su Cache-Control (Google: max-age 14400 = 4 h). Ver public/sw-teselas.js. */
function registrarCacheTeselas() {
  try {
    if (!('serviceWorker' in navigator) || paramUrl('sincache') != null) return;
    navigator.serviceWorker.register(new URL('/sw-teselas.js', location.href).href, { scope: '/' }).catch(() => { /* sin SW: solo caché HTTP */ });
  } catch { /* */ }
}
if (fuenteFotorreal() && fuenteFotorreal() !== 'muestra' && paramUrl('fotorreal') !== 'off') registrarCacheTeselas();

async function crearFotorreal(fuente: FuenteFotorreal, ancla0: LonLat): Promise<Fotorreal> {
  const { THREE, T, P, D } = await cargarLib();
  const url = fuente === 'muestra' ? MUESTRA_URL : fuente === 'google' ? 'https://tile.googleapis.com/v1/3dtiles/root.json' : undefined;
  const tiles = new T.TilesRenderer(url);
  // El plugin de Google AGREGA `key` (y `session`) con searchParams.append: con ion la URL raíz ya trae `key`, así que salía
  // `root.json?key=…&key=…`. Se reemplaza por set(). Además, si refrescar la sesión falla, la promesa quedaba rechazada para
  // siempre (sin reintento): se limpia para que reintentar() pueda volver a pedirla.
  const regOrig = tiles.registerPlugin.bind(tiles);
  tiles.registerPlugin = (pl: any) => {
    if (pl?.name === 'GOOGLE_CLOUD_AUTH_PLUGIN') {
      pl.preprocessURL = function (uri: string) {
        const u = new URL(uri);
        if (/^http/.test(u.protocol)) { u.searchParams.set('key', this.apiToken); if (this.sessionToken != null) u.searchParams.set('session', this.sessionToken); }
        return u.toString();
      };
      const refOrig = pl._refreshToken?.bind(pl);
      if (refOrig) pl._refreshToken = (o: any) => {
        if (pl._tokenRefreshPromise === null) {
          const rootURL = new URL(tiles.rootURL); rootURL.searchParams.delete('key');
          const prev = tiles.rootURL; tiles.rootURL = rootURL.toString();
          try { refOrig(o); } finally { tiles.rootURL = prev; }
          pl._tokenRefreshPromise?.catch?.(() => { pl._tokenRefreshPromise = null; });
        }
        return pl._tokenRefreshPromise;
      };
    }
    return regOrig(pl);
  };
  if (fuente === 'google') tiles.registerPlugin(new P.GoogleCloudAuthPlugin({ apiToken: GOOGLE_KEY, autoRefreshToken: true }));
  if (fuente === 'ion') tiles.registerPlugin(new P.CesiumIonAuthPlugin({ apiToken: ION_TOKEN, assetId: String(ION_ASSET_GOOGLE), autoRefreshToken: true }));
  const draco = new D.DRACOLoader().setDecoderPath(VENDOR('three@0.160.0/examples/jsm/libs/draco/gltf/'));
  // el cuello de botella medido era el parseo (cola de ~380 teselas con 4 workers Draco por defecto)
  draco.setWorkerLimit(Math.max(4, Math.min(12, (navigator.hardwareConcurrency || 8) - 2)));
  tiles.registerPlugin(new P.GLTFExtensionsPlugin({ dracoLoader: draco }));
  // Calidad a nivel calle sin ahogar la GPU: el plugin de Google pone errorTarget 40 (aéreo); el mapa usa 16 y la inmersión 6.
  tiles.errorTarget = 16;
  (tiles as any).__errorDeseado = 16;
  // Saltar niveles: sin esto (errorThreshold = ∞) se descarga CADA ancestro desde el globo hasta la calle (≈ 18 niveles en
  // cadena, 45–60 s en Santiago). Con 20, solo se piden teselas cuyo error en pantalla esté a ≤ (errorTarget+1)·20 px.
  tiles.errorThreshold = Infinity;   // 20–40 dejaba hoyos grandes cerca de la cámara (padres saltados sin hijos aún): se carga la cadena completa y se recorta lejos
  // Lejos no se refina: más allá de `lejos` m el error en pantalla se divide por (d/lejos)². Con pitch alto el mapa ve hasta el
  // horizonte y sin esto se piden miles de teselas lejanas antes que las de la calle (la carga no terminaba en 60 s).
  (tiles as any).__lejos = 1800;   // medido: errorTarget 8 + 2,5 km pedía > 1.300 teselas en Santiago centro (> 60 s)
  const calcOrig = tiles.calculateError.bind(tiles);
  tiles.calculateError = (tile: any) => {
    calcOrig(tile);
    const L = (tiles as any).__lejos, d = tile.__distanceFromCamera;
    if (d > L) tile.__error /= (d / L) * (d / L);
  };
  // Tope de memoria: la librería solo cuenta la geometría; en load-model se suman las texturas (que son la mayor parte), así el
  // tope en bytes es real. Edge murió con SIGILL y un core de 782 MB navegando: 450 MB máx. de teselas, se poda a 300 MB.
  tiles.lruCache.minBytesSize = 300 * 2 ** 20; tiles.lruCache.maxBytesSize = 450 * 2 ** 20;
  tiles.lruCache.maxSize = 2500;
  tiles.downloadQueue.maxJobs = 64; tiles.parseQueue.maxJobs = 16; // parseo en el hilo principal: pocos a la vez para no trabar
  // Cesium ion con el asset de Google registra por dentro un GoogleCloudAuthPlugin con "recommended settings" (errorTarget 40,
  // colas 10/30) DESPUÉS de esto: se reaplica lo nuestro en cada update.
  const updOrig = tiles.update.bind(tiles);
  tiles.update = () => {
    const e = (tiles as any).__errorDeseado; if (tiles.errorTarget !== e) tiles.errorTarget = e;
    if (tiles.parseQueue.maxJobs !== 16) { tiles.parseQueue.maxJobs = 16; tiles.downloadQueue.maxJobs = 64; }
    (tiles as any).__nUpd = ((tiles as any).__nUpd ?? 0) + 1;
    return updOrig();
  };

  const oyentes = new Set<() => void>();
  function avisar() { for (const f of oyentes) f(); }
  const raiz = new THREE.Group(); raiz.name = 'fotorreal';
  tiles.group.matrixAutoUpdate = false;
  raiz.add(tiles.group);

  // ---- marco: ENU del ancla → (x este, y arriba, z −norte), con el suelo en y = 0
  const elip = T.WGS84_ELLIPSOID;
  const DEG = Math.PI / 180;
  let ancla: LonLat = ancla0;
  let h0 = fuente === 'muestra' ? 0 : 560;          // altura elipsoidal del suelo (Santiago ≈ 480–620 m + geoide ≈ 28 m)
  let enuDe: LonLat | null = null;                    // para la muestra: el lugar real del tileset
  const ENU = new THREE.Matrix4(), RX = new THREE.Matrix4().makeRotationX(-Math.PI / 2), tmp = new THREE.Vector3();
  function aplicarMarco() {
    const [lon, lat] = enuDe ?? ancla;
    elip.getEastNorthUpFrame(lat * DEG, lon * DEG, ENU);
    elip.getCartographicToPosition(lat * DEG, lon * DEG, h0, tmp);
    ENU.setPosition(tmp);
    tiles.group.matrix.copy(RX).multiply(ENU.clone().invert());
    tiles.group.matrixWorldNeedsUpdate = true;
    raiz.updateMatrixWorld(true);
    avisar();
  }
  aplicarMarco();
  // Suelo del ancla desde el DEM (Terrarium, cota ortométrica) + ondulación del geoide (EGM ≈ +28 m en Santiago): la malla
  // de Google usa alturas elipsoidales. El raycast solo afina ±15 m alrededor de esto y con teselas ya nítidas (antes, con
  // teselas gruesas, la calibración llegó a mover la malla cientos de metros y la vista quedaba vacía).
  const GEOIDE = 28;
  let hDem: number | null = null;
  async function sueloDem(ll: LonLat) {
    if (fuente === 'muestra') return;
    try { const f = await elevaciones(ll[0], ll[1], 12, 1); const e = f?.(ll[0], ll[1]); if (e != null && Number.isFinite(e)) { hDem = e + GEOIDE; h0 = hDem; aplicarMarco(); } } catch { /* sin DEM: queda 560 */ }
  }
  void sueloDem(ancla0);

  // ---- recorte: textura de cotas de corte (R float) sobre la caja de las huellas
  const N = 512;
  const datosRec = new Float32Array(N * N).fill(-1e4);
  const texRec = new THREE.DataTexture(datosRec, N, N, THREE.RedFormat, THREE.FloatType);
  texRec.minFilter = texRec.magFilter = THREE.NearestFilter; texRec.needsUpdate = true;
  const U = {
    uR2Rec: { value: texRec }, uR2Caja: { value: new THREE.Vector4(0, 0, 1, 1) }, uR2On: { value: 0 },
    uR2Div: { value: -1 }, uR2Ancho: { value: 1 },
    uR2Opac: { value: 1 }, uR2Cam: { value: new THREE.Vector3() }, uR2Lejos: { value: new THREE.Vector2(1e7, 1.1e7) },
  };
  let huellas: HuellaRecorte[] = [], recorteActivo = true;
  const parchados = new WeakSet<any>();
  function parchar(mat: any) {
    if (!mat || parchados.has(mat)) return; parchados.add(mat);
    const previo = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh: any, r: any) => {
      previo?.call(mat, sh, r);
      Object.assign(sh.uniforms, U);
      sh.vertexShader = VERT_DECL + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvR2Pos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      // fundido por escala (uR2Opac) y por distancia (uR2Lejos: de x a y m se desvanece; detrás queda el satélite + la ciudad local)
      sh.fragmentShader = FRAG_DECL + sh.fragmentShader
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + FRAG_RECORTE)
        // con descarte tramado (alpha hash) en vez de mezcla: el material sigue opaco (sin ordenar ~500 mallas ni blending)
        .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n{ float aR2 = uR2Opac * (1.0 - smoothstep(uR2Lejos.x, uR2Lejos.y, distance(vR2Pos.xz, uR2Cam.xz)));\n  float hR2 = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));\n  if (aR2 < 0.999 && hR2 >= aR2) discard; }');
    };
    mat.customProgramCacheKey = () => 'r2-fotorreal';
    mat.needsUpdate = true;
  }
  tiles.addEventListener('load-model', (e: any) => {
    const nuevos: any[] = [];
    e.scene.traverse((o: any) => {
      if (!o.isMesh) return;
      // La fotogrametría ya trae la luz horneada en su textura: sin iluminar (MeshBasic) se ve con sus colores reales.
      // Con MeshStandard + nuestras luces salía oscura y verdosa.
      const ms0 = Array.isArray(o.material) ? o.material : [o.material];
      const ms = ms0.map((m: any) => {
        if (!m || m.isMeshBasicMaterial || !m.map) return m;
        const b = new THREE.MeshBasicMaterial({ map: m.map, side: m.side, transparent: m.transparent, opacity: m.opacity });
        m.map = null; m.dispose(); return b;
      });
      o.material = Array.isArray(o.material) ? ms : ms[0];
      ms.forEach(parchar);
      nuevos.push(...ms);
    });
    // la librería libera cached.materials al descargar la tesela: se le pasan los nuevos (si no, quedaban colgando)
    if (e.tile?.cached) {
      e.tile.cached.materials = nuevos;
      let tb = 0; for (const t of e.tile.cached.textures ?? []) { const im = t?.image; if (im?.width) tb += im.width * im.height * 4 * 1.34; }
      e.tile.cached.bytesUsed = (e.tile.cached.bytesUsed ?? 0) + tb;
    }
    avisar();
  });
  tiles.addEventListener('load-tile-set', () => {
    if (fuente === 'muestra' && !enuDe) {
      // la muestra está en Pensilvania: su propio ENU se planta sobre el ancla en Santiago
      const s = new THREE.Sphere(); const g = tiles.group.matrix.clone();
      tiles.group.matrix.identity(); tiles.group.updateMatrixWorld(true);
      if (tiles.getBoundingSphere(s)) {
        const c: any = {}; elip.getPositionToCartographic(s.center, c);
        enuDe = [c.lon / DEG, c.lat / DEG]; h0 = c.height - s.radius * 0.1;
      }
      tiles.group.matrix.copy(g); aplicarMarco();
    }
    avisar();
  });

  function rasterizarRecorte() {
    datosRec.fill(-1e4);
    const polis = huellas.map((h) => ({ p: h.anillo.map(local), d: h.desde ?? 0.35 })).filter((h) => h.p.length >= 3);
    U.uR2On.value = polis.length && recorteActivo ? 1 : 0;
    if (!polis.length) { texRec.needsUpdate = true; avisar(); return; }
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const h of polis) for (const [x, z] of h.p) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
    x0 -= 3; z0 -= 3; x1 += 3; z1 += 3;
    const lado = Math.max(x1 - x0, z1 - z0);
    U.uR2Caja.value.set(x0, z0, lado, lado);
    const px = lado / N;
    for (const h of polis) {
      // La cota de corte sigue el suelo REAL bajo la huella: grilla de 1,5 m con el primer impacto (techo de lo que haya) y,
      // por celda, el mínimo de una ventana de 7,5 m (los autos y arbustos no alcanzan a cubrirla entera) + h.d. Así se recorta
      // todo lo que sobresale (autos, árboles, el edificio que se reemplaza) sin abrir un hoyo negro en la vereda.
      const pe = inflar(h.p, 0.8);   // margen de 0,8 m (aleros, error de la malla)
      let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
      for (const [x, z] of pe) { a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); }
      const G = 1.5, VEN = 2, gx = Math.ceil((c - a) / G) + 1 + 2 * VEN, gz = Math.ceil((d - b) / G) + 1 + 2 * VEN;
      const ga = a - VEN * G, gb = b - VEN * G;
      const hit = new Float32Array(gx * gz).fill(NaN);
      if (gx * gz <= 6000) for (let j = 0; j < gz; j++) for (let i = 0; i < gx; i++) { const hs = impactos(ga + i * G, gb + j * G); if (hs.length) hit[j * gx + i] = Math.max(...hs); }
      const sueloRes = alturaEnLocal((a + c) / 2, (b + d) / 2, 'suelo', Math.max(8, Math.sqrt(Math.abs(areaP(h.p))) * 0.9)) ?? 0;
      const sueloEn = (x: number, z: number) => {
        const i = Math.round((x - ga) / G), j = Math.round((z - gb) / G); let m = Infinity;
        for (let dj = -VEN; dj <= VEN; dj++) for (let di = -VEN; di <= VEN; di++) { const v = hit[(j + dj) * gx + (i + di)]; if (v === v && v < m) m = v; }
        return m === Infinity ? sueloRes : Math.min(m, sueloRes + 3);
      };
      const i0 = Math.max(0, Math.floor((a - x0) / px)), i1 = Math.min(N - 1, Math.ceil((c - x0) / px));
      const j0 = Math.max(0, Math.floor((b - z0) / px)), j1 = Math.min(N - 1, Math.ceil((d - z0) / px));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const X = x0 + (i + 0.5) * px, Z = z0 + (j + 0.5) * px;
        if (dentro([X, Z], pe)) datosRec[j * N + i] = Math.max(datosRec[j * N + i], sueloEn(X, Z) + h.d);
      }
    }
    texRec.needsUpdate = true; avisar();
  }

  // ---- raycast contra la malla real
  const ray = new THREE.Raycaster(); ray.firstHitOnly = false;
  const ABAJO = new THREE.Vector3(0, -1, 0);
  function impactos(x: number, z: number): number[] {
    ray.set(new THREE.Vector3(x, 4000, z), ABAJO); ray.far = 9000;
    const hs = ray.intersectObject(tiles.group, true);
    return hs.map((h: any) => h.point.y);
  }
  function alturaEnLocal(x: number, z: number, que: 'suelo' | 'techo' = 'suelo', radio = 6): number | null {
    if (que === 'techo') { const h = impactos(x, z); return h.length ? Math.max(...h) : null; }
    // la fotogrametría es una sola superficie (un rayo sobre un edificio toca solo el techo): el suelo es la cota baja de un anillo
    const ys: number[] = [];
    const muestras = [[0, 0], ...Array.from({ length: 12 }, (_, k) => [Math.cos(k * Math.PI / 6) * radio, Math.sin(k * Math.PI / 6) * radio]),
      ...Array.from({ length: 12 }, (_, k) => [Math.cos(k * Math.PI / 6 + 0.26) * radio * 2.2, Math.sin(k * Math.PI / 6 + 0.26) * radio * 2.2])];
    for (const [dx, dz] of muestras) { const h = impactos(x + dx, z + dz); if (h.length) ys.push(Math.min(...h)); }
    if (!ys.length) return null;
    ys.sort((a, b) => a - b);
    return ys[Math.floor(ys.length * 0.15)];
  }

  // calibración del suelo en el ancla: cuando la malla bajo el ancla ya tiene detalle, y = 0 = suelo real
  let calibrado = false;
  function intentarCalibrar() {
    if (calibrado || !tiles.root) return;
    if (fuente !== 'muestra') { const c = api.calidad(); if (!(c.visibles > 0 && c.sseP95 <= 2 * c.errorTarget)) return; }
    const y = alturaEnLocal(0, 0, 'suelo', 25);
    if (y == null) return;
    // Con teselas gruesas un rayo puede tocar algo absurdo (se vio y = −909 m en Independencia: la malla se iba 900 m abajo y
    // la vista quedaba vacía, "nunca refina"). Pasos de ±60 m como máximo y h0 dentro de un rango terrestre plausible.
    if (Math.abs(y) > 0.3) {
      const ref = hDem ?? h0, nuevo = Math.max(ref - 15, Math.min(ref + 15, h0 + y));
      if (Math.abs(nuevo - h0) > 0.05) { h0 = nuevo; aplicarMarco(); }
    }
    if (!cargandoInt()) calibrado = true;
    if (huellas.length) rasterizarRecorte();
  }

  function local(ll: LonLat): [number, number] {
    const m = maplibregl.MercatorCoordinate.fromLngLat(ll, 0), m0 = maplibregl.MercatorCoordinate.fromLngLat(ancla, 0);
    const s = m0.meterInMercatorCoordinateUnits();
    return [(m.x - m0.x) / s, (m.y - m0.y) / s];
  }

  const cargandoInt = () => !!tiles.root === false || tiles.stats.downloading + tiles.stats.parsing + (tiles.downloadQueue.items?.length ?? 0) + (tiles.parseQueue.items?.length ?? 0) > 0;

  const api: Fotorreal = {
    fuente, THREE, tiles, raiz,
    get ancla() { return ancla; },
    async anclar(ll) { ancla = ll; calibrado = false; if (fuente !== 'muestra') { aplicarMarco(); await sueloDem(ll); } else avisar(); if (huellas.length) rasterizarRecorte(); },
    local,
    alturaEn: (x, z, que = 'suelo') => alturaEnLocal(x, z, que),
    recortar(hs) { huellas = hs.slice(); rasterizarRecorte(); },
    buscarCalle(x0, z0, radio = 60) {
      const libre = (x: number, z: number) => { const h = impactos(x, z); if (!h.length) return null; const t = Math.max(...h), b = Math.min(...h); return t - b < 0.6 ? t : null; };
      let mejor: any = null;
      for (let r = 0; r <= radio && !mejor; r += 3) for (let k = 0; k < Math.max(1, Math.round(r * 1.5)); k++) {
        const a = (k / Math.max(1, Math.round(r * 1.5))) * Math.PI * 2, x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r;
        const y = libre(x, z); if (y == null) continue;
        let ok = true; for (let j = 0; j < 8 && ok; j++) { const yy = libre(x + Math.cos(j * Math.PI / 4) * 3, z + Math.sin(j * Math.PI / 4) * 3); if (yy == null || Math.abs(yy - y) > 0.8) ok = false; }
        if (ok) { mejor = { x, z, y }; break; }
      }
      if (!mejor) return null;
      // rumbo: la dirección con más metros despejados (a 1,7 m sobre el suelo, cada 4 m hasta 80 m)
      let rb = 0, dmax = -1;
      for (let j = 0; j < 16; j++) {
        const az = j * 22.5, dx = Math.sin(az * Math.PI / 180), dz = -Math.cos(az * Math.PI / 180); let d = 0;
        for (let m = 4; m <= 80; m += 4) { const h = impactos(mejor.x + dx * m, mejor.z + dz * m); if (!h.length || Math.max(...h) - mejor.y > 2.5) break; d = m; }
        if (d > dmax) { dmax = d; rb = az; }
      }
      return { ...mejor, rumbo: rb };
    },
    ponerDivisor(x01, ancho) { U.uR2Div.value = x01 == null ? -1 : Math.min(1, Math.max(0, x01)); if (ancho) U.uR2Ancho.value = ancho; avisar(); },
    ponerRecorteActivo(on) { recorteActivo = on; U.uR2On.value = on && huellas.length ? 1 : 0; avisar(); },
    cargando: cargandoInt,
    vaciarColas() {
      let n = 0;
      for (const q of [tiles.downloadQueue, tiles.parseQueue]) for (const t of [...(q.items ?? [])]) {
        try { tiles.lruCache.remove(t); n++; } catch { /* */ }   // el callback de descarga aborta, descuenta stats y saca de las colas
      }
      return n;
    },
    falloSesion: () => tiles.rootLoadingState === -1,
    reintentar() {
      for (const pl of (tiles as any).plugins ?? []) if (pl && '_tokenRefreshPromise' in pl) pl._tokenRefreshPromise = null;
      try { tiles.resetFailedTiles(); } catch { /* */ }
      avisar();
    },
    progreso() {
      const st = tiles.stats, pend = st.downloading + st.parsing + (tiles.downloadQueue.items?.length ?? 0) + (tiles.parseQueue.items?.length ?? 0);
      const listas = st.active, necesarias = listas + pend;
      return { listas, necesarias, fraccion: necesarias ? +(listas / necesarias).toFixed(3) : (tiles.root ? 1 : 0) };
    },
    calidad() {
      const et = tiles.errorTarget; const es: number[] = []; let prof = 0, n = 0, gruesas = 0;
      for (const t of tiles.visibleTiles as Set<any>) {
        n++; prof += t.__depth ?? 0;
        const hoja = !t.children?.length;
        // se ignoran las teselas sin contenido dibujable (raíces/ramas vacías) y las de error no finito: UNA con sse = ∞
        // impedía declarar nítida la vista y las cajas nunca se ocultaban (QA4)
        if (!hoja && t.__inFrustum !== false && t.__hasRenderableContent !== false && Number.isFinite(t.__error)) { es.push(t.__error); if (t.__error > 2 * et) gruesas++; }
      }
      es.sort((a, b) => a - b);
      return { visibles: n, errorTarget: et, sseP95: es.length ? +es[Math.floor(es.length * 0.95)].toFixed(1) : 0, sseMax: es.length ? +es[es.length - 1].toFixed(1) : 0, gruesas, profMedia: n ? +(prof / n).toFixed(1) : 0 };
    },
    esperarDetalle(ms = 15000) {
      const t0 = performance.now(); let quieto = 0; const n0 = (tiles as any).__nUpd ?? 0;
      return new Promise<boolean>((ok) => { const f = () => {
        // nítido = hubo recorridos con las cámaras actuales, hay teselas activas y la cola lleva 2,5 s vacía
        const c = api.calidad(), pr = api.progreso();
        // nítido = lo visible cumple el error en pantalla (p95 ≤ 1,5·errorTarget, ≤ 3 % de teselas gruesas) y la cola está
        // prácticamente vacía (≤ 3 % pendiente; los bordes del encuadre pueden quedar pidiendo teselas sin afectar lo que se ve)
        const listo = tiles.root && ((tiles as any).__nUpd ?? 0) - n0 >= 5 && tiles.stats.active > 0 && c.visibles > 0
          && c.sseP95 <= 1.5 * c.errorTarget && c.gruesas <= Math.max(3, 0.03 * c.visibles) && (pr.fraccion >= 0.97 || !cargandoInt());
        if (listo) quieto += 200; else quieto = 0;
        if (quieto >= 1000) return ok(true); if (performance.now() - t0 > ms) return ok(false); setTimeout(f, 200); }; f(); });
    },
    creditos() {
      // ion entrega la atribución de Google como HTML (logo + proveedores): el texto va a la línea de créditos y los logos
      // quedan en fr.__logos para pintarlos como imagen (términos de Google: logo + atribuciones agregadas en una línea)
      try {
        const at = (tiles.getAttributions?.() ?? []).filter((a: any) => typeof a.value === 'string' && a.value);
        const clave = at.map((a: any) => a.value).join('|');
        if (clave === (api as any).__credClave) return (api as any).__credTxt;
        const txt: string[] = [], logos: string[] = [];
        for (const a of at) {
          if (a.type === 'image') logos.push(a.value);
          else if (a.type === 'html') {
            const d = new DOMParser().parseFromString(a.value, 'text/html');
            d.querySelectorAll('img').forEach((i) => { const s = i.getAttribute('src'); if (s) logos.push(s); });
            const t = d.body.textContent?.replace(/\s+/g, ' ').trim(); if (t) txt.push(t);
          } else txt.push(a.value);
        }
        (api as any).__credClave = clave; (api as any).__logos = [...new Set(logos)];
        return ((api as any).__credTxt = [...new Set(txt)].join(' · '));
      } catch { return ''; }
    },
    stats: () => ({ ...tiles.stats, h0, errorTarget: tiles.errorTarget, cacheMB: Math.round((tiles.lruCache.cachedBytes ?? 0) / 2 ** 20), cacheItems: tiles.lruCache.itemSet?.size ?? 0 }),
    alCambiar(cb) { oyentes.add(cb); return () => oyentes.delete(cb); },
    liberar() { try { tiles.dispose(); } catch { /* */ } oyentes.clear(); unico = null; },
  } as Fotorreal;
  (api as any)._calibrar = intentarCalibrar;
  (api as any)._U = U;
  (window as any).__fotorreal = api;
  return api;
}

// ------------------------------------------------------------------ geometría 2D
type Q = [number, number];
function dentro(p: Q, r: Q[]) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c; } return c; }
function areaP(r: Q[]) { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
/** Agranda un anillo d metros desde su centroide (aproximado; basta para el margen del recorte). */
function inflar(r: Q[], d: number): Q[] {
  const cx = r.reduce((s, p) => s + p[0], 0) / r.length, cz = r.reduce((s, p) => s + p[1], 0) / r.length;
  return r.map(([x, z]) => { const dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz) || 1; return [x + (dx / l) * d, z + (dz / l) * d] as Q; });
}

// ================================================================== capa del mapa
export interface CapaFotorreal {
  id: string; fr: Fotorreal;
  /** Oculta la malla (saca la capa del mapa y devuelve extruidos y etiquetas) SIN perder las zonas nítidas ni la caché. */
  ocultar(): void;
  /** Vuelve a mostrarla: lo que ya estaba nítido reaparece de inmediato (fundido de ~0,45 s). */
  mostrar(): void;
  /** Alias de ocultar() (compatibilidad). */
  quitar(): void;
  /** Reintenta la sesión y las teselas fallidas (botón "Reintentar"). */
  reintentar(): void;
  stats(): Record<string, number>;
}

/** Umbral de zoom de la malla con histéresis: se muestra desde z ≥ 15,0 y se oculta bajo z < 14,95 (nunca un estado intermedio).
 *  F8 (V1 F-3): con 14,7 la malla quedaba visible y "derretida" entre z14,7 y z15 al alejar (calidad() la daba por nítida).
 *  Con 14,3 la malla salía a 100 % pero borrosa: a z14,5 la cámara está a ~7 km y el atenuador `__lejos` (1,8 km) deja todo en
 *  LOD grueso aunque calidad() lo dé por bueno (QA F1, esc-centro-z14_5). Desde z15 se ve nítida. */
export const Z_MALLA_ON = 15.0, Z_MALLA_OFF = 14.95;
/** Zonas donde la malla ya se vio nítida: puntos lon/lat con radio RADIO_ZONA_M, compartidos entre el mapa y la inmersión. */
const RADIO_ZONA_M = 350;
type Zonas = [number, number][];
function zonasDe(fr: any): Zonas { return (fr.__zonasNitidas ??= []); }
function enZona(zs: Zonas, lng: number, lat: number, r = RADIO_ZONA_M): boolean {
  const kx = 111320 * Math.cos(lat * Math.PI / 180);
  for (const [a, b] of zs) if (Math.hypot((a - lng) * kx, (b - lat) * 110540) < r) return true;
  return false;
}
function marcarZona(zs: Zonas, lng: number, lat: number): void {
  if (enZona(zs, lng, lat, RADIO_ZONA_M / 3)) return;
  zs.push([lng, lat]); if (zs.length > 500) zs.shift();
}
/** Velocidad del fundido (opacidad por segundo): 1/2,2 ≈ 0,45 s. Es una TRANSICIÓN en el tiempo, nunca un reposo. */
const FUNDIDO_POR_S = 2.2;

/**
 * Capa custom de MapLibre (renderingMode 3d, mismo contexto y profundidad) con el tileset fotorrealista. Se inserta bajo las
 * etiquetas; la capa NETEO de capa3d.ts, agregada después, queda encima y se ocluye bien con la malla real.
 * Solo repinta mientras llegan teselas, se mueve la cámara o hay un fundido en curso: 0 repintados en reposo.
 *
 * Una sola variable de estado decide qué se ve: `mostrando` (malla sí/no). Su opacidad va a 0 o a 1 en el tiempo y NUNCA se
 * queda en un valor intermedio. Los extruidos dependen de la misma variable: se ocultan ANTES de que la malla empiece a
 * aparecer (un cuadro antes) y solo vuelven cuando la opacidad de la malla llegó a 0. Nunca se ven los dos a la vez.
 */
export async function crearCapaFotorreal(map: MLMap, op: { fuente?: FuenteFotorreal; ancla?: LonLat; errorTarget?: number; alCreditos?: (s: string) => void; alFallo?: (motivo: string) => void } = {}): Promise<CapaFotorreal> {
  const c = map.getCenter();
  const fr = await obtenerFotorreal(op.ancla ?? [c.lng, c.lat], op.fuente ?? fuenteFotorreal() ?? undefined);
  const { THREE, tiles } = fr;
  const id = 'fotorreal-3d';
  const escena = new THREE.Scene();
  escena.add(new THREE.HemisphereLight(0xffffff, 0x6b6257, 2.2));
  const sol = new THREE.DirectionalLight(0xfff1dc, 1.4); sol.position.set(-0.4, 1, 0.3); escena.add(sol);
  const cam = new THREE.PerspectiveCamera(); cam.matrixAutoUpdate = false; cam.userData.r2mapa = true;
  let renderer: any = null, glActual: any = null, camAgregada = false, movia = false, ultimaCarga = performance.now();
  let opac = 0, nitida = false, usable = false, hayMalla = false, nitidaEstricta = false, ultNitidez = 0, ultCuadro = performance.now(), edifVisibles: boolean | null = null;
  let esperaNitidez = 0;
  let mostrando = false, ultCambio = 0, zonaMalla: boolean | null = null, edifOcultosEnCuadro = -1, nCuadro = 0;
  // sobrevive a ocultar()/mostrar() y se comparte con la inmersión (fr.__zonasNitidas): puntos donde la malla ya se vio nítida.
  // F8 (V1 F-1): antes eran celdas fijas de ~400 m; al salir de la inmersión el centro caía en la celda vecina y volvían las cajas.
  const zonasNitidas = zonasDe(fr);
  let activa = false, offCambio: (() => void) | null = null, fallos = 0, proxReintento = 0, avisado = false;
  const etiquetasPrevias = new Map<string, string>();
  const MVP = new THREE.Matrix4(), MM = new THREE.Matrix4(), INV = new THREE.Matrix4(), MW = new THREE.Matrix4();
  const v4 = new THREE.Vector4(), eye = new THREE.Vector3(), tgt = new THREE.Vector3(), upP = new THREE.Vector3(), up = new THREE.Vector3();
  const unproj = (x: number, y: number, z: number, out: any) => { v4.set(x, y, z, 1).applyMatrix4(INV); return out.set(v4.x / v4.w, v4.y / v4.w, v4.z / v4.w); };
  let msUpdate = 0, cuadros = 0;

  // re-anclar si el mapa se aleja > 1,5 km del ancla (precisión float y suelo calibrado en la zona que se mira)
  const alMover = () => {
    const cc = map.getCenter(); if (cc.distanceTo(new maplibregl.LngLat(fr.ancla[0], fr.ancla[1])) > 1500 && fr.fuente !== 'muestra') fr.anclar([cc.lng, cc.lat]);
  };
  const ponerEdificios = (visibles: boolean) => {
    edifVisibles = visibles;
    const f = (map as any).__edificiosFoto;
    if (f) f(!visibles);
    else if (map.getLayer('edificios')) map.setLayoutProperty('edificios', 'visibility', visibles ? 'visible' : 'none');
  };
  const creditos = () => opac > 0 ? (fr.creditos() || (fr.fuente === 'muestra' ? 'muestra: fotogrametría AGI (reubicada)' : 'Google')) : '';

  const capa: any = {
    id, type: 'custom', renderingMode: '3d',
    onAdd(_m: MLMap, gl: WebGL2RenderingContext) { crear(gl); },
    render(gl: WebGL2RenderingContext, args: any) {
      if (!activa) return;
      if (!renderer || glActual !== gl) crear(gl);
      const t0 = performance.now(); nCuadro++;
      // sesión de Google/ion fallida: hasta 3 reintentos (2, 5 y 10 s); después, aviso con "Reintentar" (photoreal.ts)
      if (fr.falloSesion()) {
        if (fallos < 3) { if (!proxReintento) { proxReintento = t0 + [2000, 5000, 10000][fallos]; setTimeout(() => map.triggerRepaint(), proxReintento - t0 + 20); }
          else if (t0 >= proxReintento) { fallos++; proxReintento = 0; fr.reintentar(); } }
        else if (!avisado) { avisado = true; op.alFallo?.('la sesión de teselas 3D no respondió'); }
      } else if (fr.tiles.root) { fallos = 0; avisado = false; proxReintento = 0; }
      const U = (fr as any)._U;
      const z = map.getZoom();
      const ahora0 = performance.now();
      // ---- por escala, con histéresis: bajo Z_MALLA_OFF nada de malla (satélite ESRI nítido + extruidos); desde Z_MALLA_ON la malla,
      // si lo que se ve está nítido. Entre ambos se mantiene lo que había: nunca un estado a medias.
      if (zonaMalla == null) zonaMalla = z >= Z_MALLA_ON;
      else if (zonaMalla && z < Z_MALLA_OFF) zonaMalla = false;
      else if (!zonaMalla && z >= Z_MALLA_ON) zonaMalla = true;
      // Nunca la malla gruesa como vista final al LLEGAR a una zona nueva (de lejos es una foto plana con sombras pintadas):
      // - nítida (p95 ≤ 1,6·objetivo y ≤ 5 % de teselas gruesas) → se muestra y la zona (radio de 350 m) queda marcada;
      // - en una zona ya marcada NUNCA se cambia a extruidos (al acercar el error sube mientras llegan las hijas: se queda la
      //   malla actual refinando, como Google Earth); solo una zona nueva sin teselas nítidas vuelve a extruidos.
      if (ahora0 - ultNitidez > 300) {
        ultNitidez = ahora0; const q = fr.calidad(); const fg = q.visibles ? q.gruesas / q.visibles : 1;
        // F8 (V1 F-4): además la cola casi vacía (≥ 90 % de lo necesario ya listo). Con la red lenta, un instante con pocas teselas
        // (o sin teselas refinables: p95 = 0) daba "nítida" en falso: la malla entraba gruesa y a los 2 s volvían las cajas
        const fx = fr.progreso().fraccion;
        // V5 #7: con la carga TERMINADA lo que hay es lo mejor que va a llegar (p. ej. Santiago centro a z17 quedaba en p95 ≈ 35
        // con objetivo 20 y nunca pasaba el corte de 32: cajas para siempre). Entonces basta p95 ≤ 3·objetivo.
        // F13 (Jean 06-12, z17,8 en Santiago centro): con la caché llena (450 MB) la cola nunca se vacía y la vista nunca era
        // «nítida»: R3 quedaba para siempre. La caché llena cuenta como carga terminada.
        const llena = !!tiles.lruCache.isFull?.(), terminada = !fr.cargando() || llena;
        nitida = q.visibles > 0 && fg <= 0.05 && (fx >= 0.9 || llena) && (q.sseP95 <= 1.6 * q.errorTarget || (terminada && (fx >= 0.97 || llena) && q.sseP95 <= 3 * q.errorTarget));
        // F13: en reposo y con malla cargada, aunque no esté perfecta, se ve la MALLA (no R3 ni extruidos): basta que cubra la vista
        // con pocas teselas gruesas; R3 queda solo donde la malla aún no tiene nada
        usable = q.visibles >= 6 && fg <= 0.35 && (fx >= 0.6 || terminada);
        hayMalla = q.visibles >= 3 && fg <= 0.6;   // Jean 10:07: algo de malla cubre la vista (aunque no esté perfecta)
        // en movimiento el objetivo se relaja (×2,5): esa nitidez sirve para mostrar, pero solo marca la zona la del objetivo real
        nitidaEstricta = nitida && q.errorTarget <= (op.errorTarget ?? 20) * 1.4 + 0.01 && !map.isMoving();
      }
      const cc0 = map.getCenter();
      // F8 (V1 F-4): la zona se marca en cuanto se decide mostrar por nitidez, no cuando la opacidad llega a 1: así una zona
      // recién llegada no se oculta a los 2 s mientras llegan las teselas hijas (malla → cajas → malla).
      // Durante la inmersión la máquina de estados queda congelada: calidad() mide la cámara de la inmersión, no la del mapa.
      const enInm = !!(tiles as any).__enInmersion;
      if (!enInm && nitidaEstricta && zonaMalla) marcarZona(zonasNitidas, cc0.lng, cc0.lat);
      let quiere = enInm ? mostrando : zonaMalla && (nitida || usable || enZona(zonasNitidas, cc0.lng, cc0.lat));
      // histéresis por nitidez: una zona recién llegada que perdió nitidez mientras llegan las hijas va MEJORANDO; solo se
      // vuelve a extruidos si la carga terminó y aun así no quedó nítida
      if (!quiere && mostrando && zonaMalla && fr.cargando()) quiere = true;
      // Jean (06-12 10:07): con la malla ya visible, NUNCA se cae a satélite plano por «nitidez» mientras haya malla cubriendo la
      // vista (pasaba a z18 con la caché al tope o al moverse unos metros: se veía todo plano de la nada). Solo se oculta por
      // escala (z < Z_MALLA_OFF) o si de verdad no queda malla en pantalla.
      if (!quiere && mostrando && zonaMalla && hayMalla) quiere = true;
      if (quiere !== mostrando) {
        // ocultar por escala: inmediato. Mostrar: inmediato la primera vez y luego con ≥ 0,6 s entre cambios. Ocultar por
        // nitidez (zona nueva que perdió detalle): con ≥ 2 s entre cambios, para no parpadear.
        const espera = !zonaMalla ? 0 : quiere ? 600 : 2000;
        if (ultCambio === 0 || ahora0 - ultCambio >= espera) { mostrando = quiere; ultCambio = ahora0; }
      }
      const objetivo = mostrando ? 1 : 0;
      // ---- exclusión mutua con los extruidos (misma variable de estado)
      if (objetivo === 1 && edifVisibles !== false) { ponerEdificios(false); edifOcultosEnCuadro = nCuadro; }
      else if (objetivo === 0 && opac <= 0 && edifVisibles !== true) ponerEdificios(true);
      // la malla empieza a aparecer recién en el cuadro siguiente al que ocultó los extruidos (el cambio de rango se aplica al
      // preparar el próximo cuadro)
      const puedeSubir = objetivo === 1 && edifVisibles === false && nCuadro > edifOcultosEnCuadro;
      const dt = Math.min(0.1, (ahora0 - ultCuadro) / 1000); ultCuadro = ahora0;
      if (objetivo === 0) opac = Math.max(0, opac - dt * FUNDIDO_POR_S);
      else if (puedeSubir) opac = Math.min(1, opac + dt * FUNDIDO_POR_S);
      // V5 #5: el dither es solo para el fundido (≤ 0,5 s): cerca del objetivo se fija exacto (nunca en reposo a 0,98)
      if (objetivo === 1 && opac > 0.97) opac = 1; else if (objetivo === 0 && opac < 0.03) opac = 0;
      const enFundido = opac !== objetivo;
      if (!(tiles as any).__enInmersion) U.uR2Opac.value = opac * (document.body.classList.contains('modo-neteo') ? 1 : modoAnalisis);   // en NETEO nunca tramado (Jean 05:25: quedaba pegado al volver de Explorar)   // F5a: modo análisis (ponerModoAnalisis)
      // producción: la base R3 propia (main.ts) se ve hasta que la malla quedó entera y vuelve en cuanto empieza a irse
      (map as any).__mallaOpac?.(opac, objetivo);
      op.alCreditos?.(creditos());
      if (z < Z_MALLA_ON - 0.8 && opac <= 0) { if (enFundido || edifVisibles !== true) map.triggerRepaint(); return; }   // ni update ni dibujo: cientos de fps
      const tr = (map as any).transform;
      const principal = args?.defaultProjectionData?.mainMatrix ?? args?.modelViewProjectionMatrix ?? args;
      MVP.fromArray(principal).multiply(MM.fromArray(tr.getMatrixForModel(fr.ancla, 0)));
      INV.copy(MVP).invert();
      // cámara real equivalente (para el LOD por error de pantalla): ojo = punto que proyecta a w = 0
      v4.set(0, 0, 1, 0).applyMatrix4(INV); eye.set(v4.x / v4.w, v4.y / v4.w, v4.z / v4.w);
      unproj(0, 0, 0.5, tgt); unproj(0, 1, 0.5, upP); up.copy(upP).sub(tgt).normalize();
      MW.lookAt(eye, tgt, up).setPosition(eye);
      cam.matrix.copy(MW); cam.updateMatrixWorld(true);
      cam.projectionMatrix.copy(MVP).multiply(MW); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      if (!camAgregada) { tiles.setCamera(cam); camAgregada = true; }
      // F13: desde z17 la calle pide muchas más teselas (llenaba la caché de 450 MB sin terminar): objetivo ×1,4 ahí
      const base = (op.errorTarget ?? 20) * (z >= 17 ? 1.4 : 1), mov = map.isMoving();
      if (!(tiles as any).__enInmersion) (tiles as any).__errorDeseado = mov ? base * 2.5 : base;
      if (!mov && movia) map.triggerRepaint();   // un cuadro más tras detenerse para pedir el detalle fino
      movia = mov;
      tiles.setResolution(cam, gl.drawingBufferWidth, gl.drawingBufferHeight);
      U.uR2Ancho.value = gl.drawingBufferWidth;
      // por distancia: la malla se desvanece hacia `lejos` (más allá no se refina): nunca un rectángulo nítido con borde borroso
      // distancia HORIZONTAL desde el centro de la vista en el suelo (no desde la cámara: a z16 la cámara está a ~1 km de altura
      // y todo quedaba tramado); el borde se desvanece entre el 80 % y el 100 % de `lejos`
      const L = (tiles as any).__lejos, cc = map.getCenter(), [cx, cz] = fr.local([cc.lng, cc.lat]);
      U.uR2Cam.value.set(cx, 0, cz); U.uR2Lejos.value.set(L, L * 1.0005);   // V5 #5: corte limpio a `lejos`, sin banda tramada
      tiles.update();   // también con la malla oculta (desde Z_MALLA_ON − 0,8): así se carga y puede llegar nítida
      (fr as any)._calibrar();
      if (opac > 0) { renderer.resetState(); if (opac < 1 && (map as any).__r3Visible) gl.clear(gl.DEPTH_BUFFER_BIT); renderer.render(escena, cam); }
      msUpdate += performance.now() - t0; cuadros++;
      const ahora = performance.now();
      if (fr.cargando()) ultimaCarga = ahora;
      if (ahora - ultimaCarga < 1500 || enFundido || (objetivo === 1 && opac < 1)) map.triggerRepaint();
      // V5 #7: esperando nitidez en zona de malla, sin carga en curso, el mapa dejaba de repintar y la decisión no se volvía a
      // evaluar (la malla no llegaba nunca): se re-evalúa cada 500 ms mientras tanto
      else if (zonaMalla && !mostrando && !esperaNitidez) { esperaNitidez = setTimeout(() => { esperaNitidez = 0; map.triggerRepaint(); }, 500) as any; }
    },
    onRemove() { try { renderer?.dispose(); } catch { /* */ } renderer = null; glActual = null; },
  };
  function crear(gl: any) {
    try { renderer?.dispose(); } catch { /* */ }
    renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true });
    renderer.autoClear = false; glActual = gl;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
  }
  // el satélite ESRI queda siempre debajo: se ve a escala ciudad, en el horizonte y donde la malla se desvanece
  const satVisible = () => { if (activa && map.getLayer('sat') && map.getLayoutProperty('sat', 'visibility') === 'none') map.setLayoutProperty('sat', 'visibility', 'visible'); };

  function mostrar() {
    if (activa) return;
    activa = true;
    // estado del fundido desde cero; las zonas nítidas y la caché se conservan
    opac = 0; mostrando = false; ultCambio = 0; zonaMalla = null; edifVisibles = null; ultNitidez = 0; edifOcultosEnCuadro = -1;
    ultCuadro = performance.now(); ultimaCarga = performance.now();
    (fr as any)._U.uR2Opac.value = 0;
    (tiles as any).__errorDeseado = op.errorTarget ?? 20;
    if (fr.raiz.parent !== escena && !(tiles as any).__enInmersion) escena.add(fr.raiz);
    map.on('moveend', alMover);
    offCambio = fr.alCambiar(() => map.triggerRepaint());
    // las etiquetas de calle (línea) no se leen sobre la malla: se ocultan y se recuerda su visibilidad exacta para devolverla
    etiquetasPrevias.clear();
    for (const l of map.getStyle().layers as any[]) {
      if (l.type !== 'symbol' || l.layout?.['symbol-placement'] !== 'line') continue;
      const vis = (map.getLayoutProperty(l.id, 'visibility') as string) ?? 'visible';
      etiquetasPrevias.set(l.id, vis);
      if (vis !== 'none') map.setLayoutProperty(l.id, 'visibility', 'none');
    }
    satVisible(); setTimeout(satVisible, 0); setTimeout(satVisible, 300);
    const antes = map.getStyle().layers.find((l) => l.type === 'symbol')?.id;
    if (!map.getLayer(id)) map.addLayer(capa, antes);
    map.triggerRepaint();
  }
  function ocultar() {
    if (!activa) return;
    activa = false;
    map.off('moveend', alMover); offCambio?.(); offCambio = null;
    opac = 0; mostrando = false; (fr as any)._U.uR2Opac.value = 0;
    ponerEdificios(true);
    fr.vaciarColas();   // solo lo pendiente; lo ya cargado sigue en la caché LRU
    for (const [lid, vis] of etiquetasPrevias) if (map.getLayer(lid)) map.setLayoutProperty(lid, 'visibility', vis as any);
    etiquetasPrevias.clear();
    if (map.getLayer(id)) map.removeLayer(id);
    try { tiles.deleteCamera(cam); } catch { /* */ } camAgregada = false;
    if (fr.raiz.parent === escena) escena.remove(fr.raiz);
    op.alCreditos?.('');
  }
  mostrar();
  return {
    id, fr, mostrar, ocultar, quitar: ocultar,
    reintentar() { fallos = 0; avisado = false; proxReintento = 0; fr.reintentar(); map.triggerRepaint(); },
    stats: () => ({ ...fr.stats(), msPorCuadro: cuadros ? +(msUpdate / cuadros).toFixed(2) : 0, cuadros, opac, mostrando: +mostrando, zonasNitidas: zonasNitidas.length }),
  };
}

// ================================================================== primera persona
/**
 * Para la inmersión (R1): agrega la malla fotorrealista a la escena de `entrarInmersion` (mismo marco: x este, y arriba,
 * z −norte, suelo en y = 0 en esc.lon/lat) y la actualiza por cuadro con la cámara de la inmersión (errorTarget 6: detalle de
 * calle). Devuelve null sin fuente (la inmersión sigue con su render actual). Uso:
 *   const fr = await fotorrealEnInmersion(esc); if (fr) { mallaEdificios.visible = false; }   // y fr.quitar() al salir
 */
export async function fotorrealEnInmersion(esc: { THREE: any; scene: any; camera: any; renderer: any; lon: number; lat: number; alCuadro: (cb: (t: number, dt: number) => boolean | void) => void; sucio: () => void },
  op: { errorTarget?: number; fuente?: FuenteFotorreal } = {}): Promise<{ fr: Fotorreal; quitar: () => void } | null> {
  const fuente = op.fuente ?? fuenteFotorreal();
  if (!fuente) return null;
  const fr = await obtenerFotorreal([esc.lon, esc.lat], fuente);
  if (fr.THREE !== esc.THREE) console.warn('fotorreal: la inmersión usa otra instancia de Three');
  await fr.anclar([esc.lon, esc.lat]);
  const tiles = fr.tiles;
  const errPrevio = (tiles as any).__errorDeseado, lejosPrevio = (tiles as any).__lejos;
  (tiles as any).__errorDeseado = op.errorTarget ?? 8; (tiles as any).__lejos = 700; (tiles as any).__enInmersion = true;
  { const U = (fr as any)._U; U.uR2Opac.value = 1; U.uR2Lejos.value.set(1e7, 1.1e7); }
  // la cámara del mapa deja de pedir teselas mientras se está en primera persona
  const camsMapa = tiles.cameras.filter((c: any) => c !== esc.camera && c.userData?.r2mapa);
  // durante el vuelo la cámara de la inmersión está alta: el detalle de calle lo piden las cámaras virtuales a la altura de los
  // ojos de la precarga (si R1/U no la lanzó al seleccionar, se lanza aquí)
  if (!tiles.cameras.some((c: any) => c.userData?.r2precarga)) void precargarZona([esc.lon, esc.lat], { fuente });
  for (const c of camsMapa) tiles.deleteCamera(c);
  // Three reasigna el padre al hacer add(): se recuerda la escena del mapa para devolverle la malla al salir
  // (sin esto, al salir de la inmersión el mapa quedaba sin malla: satélite plano sin edificios — captura de Jean 02:14)
  const padrePrevio = fr.raiz.parent;
  esc.scene.add(fr.raiz);
  tiles.setCamera(esc.camera);
  const v = new esc.THREE.Vector2();
  let vivo = true, ultima = performance.now();
  const off = fr.alCambiar(() => esc.sucio());
  esc.alCuadro(() => {
    if (!vivo) return false;
    esc.renderer.getDrawingBufferSize(v);
    tiles.setResolution(esc.camera, v.x, v.y);
    (fr as any)._U.uR2Ancho.value = v.x;
    tiles.update();
    (fr as any)._calibrar();
    const ah = performance.now(); if (fr.cargando()) ultima = ah;
    return ah - ultima < 1500;
  });
  esc.sucio();
  return {
    fr,
    quitar() {
      // F8 (V1 F-1): si la malla de la inmersión quedó nítida, su zona queda marcada para el mapa: al salir vuelve de inmediato
      // (lo cargado sigue en la caché) en vez de las cajas grises
      try { const q = fr.calidad(); if (q.visibles >= 20 && q.gruesas === 0) marcarZona(zonasDe(fr), esc.lon, esc.lat); } catch { /* */ }
      // Jean: al volver al mapa se sueltan YA las cámaras virtuales de precarga (si no, 1–3 s de parpadeo en tercera persona)
      for (const c of [...tiles.cameras]) if ((c as any).userData?.r2precarga) { try { tiles.deleteCamera(c); } catch { /* */ } }
      vivo = false; off(); esc.scene.remove(fr.raiz); if (padrePrevio) padrePrevio.add(fr.raiz); fr.vaciarColas(); try { tiles.deleteCamera(esc.camera); } catch { /* */ } (tiles as any).__errorDeseado = errPrevio; (tiles as any).__lejos = lejosPrevio; (tiles as any).__enInmersion = false; for (const c of camsMapa) tiles.setCamera(c); },
  };
}

// ================================================================== NETEO sobre el fotorrealista
/**
 * Ajusta una escena NETEO (neteo-escena/0.1) a la malla real: la altura de cada edificio pasa a ser la del techo real
 * (raycast en el centroide menos el suelo real), y las fachadas no pasan del techo. Así los techos verdes y paneles de
 * capa3d.ts quedan apoyados sobre el techo fotorrealista y los árboles en el suelo (y = 0 calibrado). Devuelve una copia y
 * cuántos edificios se ajustaron. Llamar con la malla ya cargada en la zona (fr.cargando() === false).
 */
export function ajustarEscenaAFotorreal(fr: Fotorreal, escena: any, aLonLat: (x: number, y: number) => LonLat): { escena: any; ajustados: number; deltas: number[] } {
  const e = JSON.parse(JSON.stringify(escena));
  let ajustados = 0; const deltas: number[] = [];
  for (const ed of e.edificios ?? []) {
    const anillo: [number, number][] = ed.huella?.[0] ?? [];
    if (anillo.length < 3) continue;
    const pts = anillo.map(([x, y]) => fr.local(aLonLat(x, y)));
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const techo = fr.alturaEn(cx, cz, 'techo');
    const suelo = fr.alturaEn(cx, cz, 'suelo') ?? 0;
    if (techo == null || techo - suelo < 2) continue;
    const h = +(techo - suelo).toFixed(2);
    deltas.push(+(h - ed.altura_m).toFixed(1));
    ed.altura_m = h; ajustados++;
    for (const f of ed.fachadas ?? []) { if (typeof f.z_hasta === 'number') f.z_hasta = Math.min(f.z_hasta, h); if (typeof f.z_desde === 'number') f.z_desde = Math.min(f.z_desde, Math.max(0, h - 1)); }
  }
  return { escena: e, ajustados, deltas };
}

// ================================================================== precarga por cercanía (streaming, sin descarga masiva)
/**
 * Empieza a traer la malla de la zona apenas se selecciona (antes de Netear / Mirar desde aquí), en segundo plano: una cámara
 * virtual a la altura de los ojos que mira en 4 direcciones (rota cada 1,5 s) + una cenital, con errorTarget 10 y `lejos` 700 m.
 * Las teselas quedan en la caché LRU de la sesión (la misma del mapa y de la inmersión), así entrar es inmediato.
 * Respeta los términos de Google: es streaming normal de la sesión (sin descarga masiva); lo que se pide queda solo en la caché
 * de la sesión y en la del Service Worker según su Cache-Control (máx. 4 h, ver public/sw-teselas.js). Devuelve una función para detenerla.
 */
export async function precargarZona(ll: LonLat, op: { fuente?: FuenteFotorreal; ms?: number } = {}): Promise<() => void> {
  const fuente = op.fuente ?? fuenteFotorreal();
  if (!fuente || !permitido) return () => {};
  const fr = await obtenerFotorreal(ll, fuente);
  const { THREE, tiles } = fr;
  await fr.anclar(ll);
  const ojo = new THREE.PerspectiveCamera(70, 16 / 9, 0.5, 4000);
  const cenit = new THREE.PerspectiveCamera(80, 1, 1, 4000);
  ojo.userData.r2precarga = cenit.userData.r2precarga = true;
  cenit.position.set(0, 350, 0.01); cenit.lookAt(0, 0, 0);
  const marco = (c: any) => { fr.raiz.updateMatrixWorld(true); c.updateMatrixWorld(true); };
  tiles.setCamera(ojo); tiles.setCamera(cenit);
  tiles.setResolution(ojo, 1440, 810); tiles.setResolution(cenit, 900, 900);
  let k = 0, quieto = 0, vivo = true; const t0 = performance.now();
  const paso = () => {
    if (!vivo) return;
    if (!permitido) return parar();   // se apagó el modo: no se pide nada más
    // Jean: la cámara virtual de la precarga gira cada 1,5 s y sus teselas se ven en el mapa: con el mapa a la vista (fuera de la
    // inmersión) el detalle cambiaba cada 1,5 s y la ciudad parpadeaba. La precarga solo corre mientras se está entrando o dentro.
    if (!tiles.cameras.includes(ojo)) { vivo = false; return; }   // ya la soltó la salida de la inmersión
    if (!(tiles as any).__enInmersion && !(window as any).__inmersion?.activa && !document.body.classList.contains('inmersion')) return parar();
    const az = (Math.floor((performance.now() - t0) / 1500) % 4) * Math.PI / 2;
    ojo.position.set(0, 1.7, 0); ojo.lookAt(Math.sin(az) * 100, 1.7, -Math.cos(az) * 100); marco(ojo); marco(cenit);
    const err = (tiles as any).__errorDeseado; tiles.update(); (tiles as any).__errorDeseado = err;
    (fr as any)._calibrar();
    k++;
    quieto = fr.cargando() ? 0 : quieto + 1;
    if (performance.now() - t0 > (op.ms ?? 45000) || (quieto >= 25 && performance.now() - t0 > 8000)) return parar();
    setTimeout(paso, 120);
  };
  const parar = () => { if (!vivo) return; vivo = false; try { tiles.deleteCamera(ojo); tiles.deleteCamera(cenit); } catch { /* */ } };
  paso();
  return parar;
}
