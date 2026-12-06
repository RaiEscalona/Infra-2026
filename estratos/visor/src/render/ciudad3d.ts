// R3 · Santiago 3D precalculado. Carga el tileset 3D Tiles 1.1 LOCAL de data/render/tiles3d/santiago/ (lo arma
// scripts/render/tiles3d/generar.mjs desde las celdas de sector2050) con 3DTilesRendererJS sobre el mismo Three del visor.
//
// - Nada se construye al entrar: la geometría ya viene hecha (meshopt + cuantizada); el navegador solo decodifica (en Workers)
//   y sube búferes a la GPU. Una cámara de precarga mantiene en memoria el detalle alto en un radio alrededor del centro del
//   mapa mientras se navega, así "Mirar desde aquí" encuentra el entorno YA cargado.
// - Una sola instancia (y una sola caché LRU) para el mapa (capa custom de MapLibre, mismo contexto y profundidad) y la
//   primera persona.
// - Antes/después por ID estable de sector2050: `ocultar(ids)`, `materialPorId({...})` y `recortar(poligono)`, todo en el
//   shader (textura de rasgos por tesela + polígono de recorte), con divisor opcional como fotorreal.ts.
// - Look de maqueta realista: ventanas por piso, zócalo, cornisa, techos de teja/zinc/gravilla, calzada con demarcación,
//   veredas con solera y palmeta, árboles instanciados, luz de sol de Santiago y bruma por distancia.
//
// Marco del mundo (igual que capa3d.ts, fotorreal.ts y la inmersión): x = este, y = arriba, z = −norte, metros, origen en el
// ancla. Modo 'relieve' (mapa con terreno): y = cota absoluta. Modo 'plano' (mapa sin terreno, inmersión): suelo en y = 0.
import type { Map as MLMap } from 'maplibre-gl';
import { cargarThree } from '../inmersion/motor';

export type LonLat = [number, number];

/** Dónde está el tileset (servido por el middleware /data de vite). */
export const CIUDAD3D_URL = '/data/render/tiles3d/santiago/tileset.json';
const ORIGEN = { lon: -70.65, lat: -33.45 };
const DEG = Math.PI / 180;
const KX = 111320 * Math.cos(ORIGEN.lat * DEG), KY = 110540;
const M_POR_GRADO_MERC = 40075016.686 / 360;

const VENDOR = (p: string) => new URL(['', 'vendor', ...p.split('/')].join('/'), location.href).href;
let libP: Promise<any> | null = null;
function cargarLib() {
  return (libP ??= Promise.all([
    cargarThree(),
    import(/* @vite-ignore */ VENDOR('3d-tiles-renderer@0.3.46/src/index.js')),
    import(/* @vite-ignore */ VENDOR('3d-tiles-renderer@0.3.46/src/plugins/index.js')),
    import(/* @vite-ignore */ VENDOR('meshoptimizer@0.22.0/meshopt_decoder.module.js')),
  ]).then(([THREE, T, P, MO]) => ({ THREE, T, P, MO })));
}

// ================================================================== shaders
const GLSL_COMUN = /* glsl */ `
uniform float uPlano; uniform float uYRef;
uniform sampler2D uFeat; uniform float uFeatOn;
varying vec3 vPos; varying vec3 vRel; varying float vAlt; varying vec4 vTinte; varying float vOculto;
`;
const VERT = /* glsl */ `
attribute float aFid; attribute vec2 aFach; attribute vec4 aDatos; attribute vec2 aCota;
${GLSL_COMUN}
varying vec2 vFach; varying vec4 vDatosI; varying float vH;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float cota = aCota.x * 0.1;
  vAlt = wp.y + uYRef - cota;
  wp.y -= uPlano * cota;
  vPos = wp.xyz; vRel = wp.xyz - cameraPosition;
  vFach = aFach * 0.1; vDatosI = aDatos; vH = aCota.y * 0.1;
  vTinte = vec4(0.0); vOculto = 0.0;
  if (uFeatOn > 0.5) {
    int f = int(aFid + 0.5);
    vec4 t = texelFetch(uFeat, ivec2(f % 256, f / 256), 0);
    if (t.a > 0.99) vOculto = 1.0; else vTinte = t;
  }
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const FRAG_RECORTE = /* glsl */ `
uniform vec2 uPoli[64]; uniform int uNPoli; uniform float uRecDesde; uniform vec4 uPoliCaja;
uniform float uDiv; uniform float uAncho;
bool ladoDespues() { return uDiv < 0.0 || gl_FragCoord.x > uDiv * uAncho; }
bool enPoli(vec2 p) {
  if (p.x < uPoliCaja.x || p.y < uPoliCaja.y || p.x > uPoliCaja.z || p.y > uPoliCaja.w) return false;
  bool c = false;
  for (int i = 0; i < 64; i++) {
    if (i >= uNPoli) break;
    vec2 a = uPoli[i]; vec2 b = uPoli[i == 0 ? uNPoli - 1 : i - 1];
    if (((a.y > p.y) != (b.y > p.y)) && (p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x)) c = !c;
  }
  return c;
}
void recorteYOculto() {
  if (vOculto > 0.5 && ladoDespues()) discard;
  if (uNPoli > 2 && vAlt > uRecDesde && ladoDespues() && enPoli(vPos.xz)) discard;
}
vec3 tintar(vec3 c) { return ladoDespues() ? mix(c, vTinte.rgb, vTinte.a) : c; }
`;
const FRAG_LUZ = /* glsl */ `
uniform float uDebug; uniform vec3 uSol; uniform vec3 uColSol; uniform vec3 uCielo; uniform vec3 uSuelo; uniform vec3 uBruma; uniform float uBrumaD;
float h1(float n) { return fract(sin(n) * 43758.5453); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ruido(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
vec3 iluminar(vec3 alb, vec3 N, float ao, float esp) {
  vec3 V = normalize(-vRel);
  float d = max(dot(N, uSol), 0.0);
  vec3 amb = mix(uSuelo, uCielo, N.y * 0.5 + 0.5);
  vec3 c = alb * (amb * ao + uColSol * d);
  vec3 H = normalize(uSol + V);
  c += uColSol * esp * pow(max(dot(N, H), 0.0), 60.0) * d;
  float dist = length(vRel);
  float b = 1.0 - exp(-dist / uBrumaD);
  return mix(c, uBruma, b * 0.85);
}
vec3 aSalida(vec3 c) { c = c / (1.0 + c * 0.18); return pow(max(c, 0.0), vec3(1.0 / 2.2)); }
`;
const FRAG = /* glsl */ `
${GLSL_COMUN}
varying vec2 vFach; varying vec4 vDatosI; varying float vH;
${FRAG_RECORTE}
${FRAG_LUZ}
vec3 srgb(vec3 c) { return pow(c, vec3(2.2)); }
void main() {
  recorteYOculto();
  vec3 N = normalize(cross(dFdx(vRel), dFdy(vRel)));
  if (dot(N, vRel) > 0.0) N = -N;
  vec4 vDatos = floor(vDatosI + 0.5);   // la interpolación de un valor constante puede dar 63,9999 → redondeo antes de mod()
  float tipo = mod(vDatos.x, 16.0), uso = floor(vDatos.x / 16.0 + 0.01);
  float sem = vDatos.y / 255.0;
  vec3 alb; float ao = 1.0, esp = 0.0;
  if (tipo > 3.5) {
    // ---------------- suelo: calzada, vereda, solera, senda, manzana lejana
    float u = vFach.x, v = vFach.y;
    if (tipo < 4.5) {
      float g = 0.17 + 0.03 * ruido(vPos.xz * 0.7) + 0.02 * ruido(vPos.xz * 0.05);
      alb = vec3(g, g, g * 1.04);
      float w = vDatos.z / 100.0;           // semiancho (m)
      float rk = vDatos.y;
      float aw = fwidth(v) + 0.02;
      if (rk >= 3.0) {
        float eje = 1.0 - smoothstep(0.07, 0.07 + aw, abs(v));
        float traz = step(fract(u / 9.0), 0.5);
        float bordes = 1.0 - smoothstep(0.08, 0.08 + aw, abs(abs(v) - (w - 0.45)));
        alb = mix(alb, rk >= 6.0 ? vec3(0.78, 0.62, 0.2) : vec3(0.82), max(eje * traz, bordes * 0.9));
      }
      ao = 0.95;
    } else if (tipo < 5.5) {
      vec2 q = vec2(vFach.x, vFach.y) * 2.5;
      float junta = max(1.0 - smoothstep(0.0, 0.06, min(fract(q.x), 1.0 - fract(q.x))), 1.0 - smoothstep(0.0, 0.06, min(fract(q.y), 1.0 - fract(q.y))));
      float g = 0.52 + 0.05 * h2(floor(q)) - junta * 0.1;
      alb = vec3(g, g * 0.98, g * 0.94);
    } else if (tipo < 6.5) {
      alb = vec3(0.62, 0.61, 0.58);
    } else if (tipo < 7.5) {
      float g = ruido(vPos.xz * 1.3);
      alb = mix(vec3(0.55, 0.45, 0.36), vec3(0.62, 0.55, 0.45), g);
    } else {
      float top = step(0.7, N.y);
      vec3 base = mix(vec3(0.78, 0.74, 0.68), vec3(0.62, 0.58, 0.55), ruido(vPos.xz * 0.02));
      alb = top > 0.5 ? mix(vec3(0.55, 0.45, 0.40), vec3(0.62, 0.62, 0.6), ruido(vPos.xz * 0.05)) : base;
      ao = 0.7 + 0.3 * smoothstep(0.0, 8.0, vAlt);
    }
    gl_FragColor = vec4(aSalida(iluminar(srgb(tintar(alb)), N, ao, 0.0)), 1.0);
    return;
  }
  bool techo = N.y > 0.55;
  float u = vFach.x, v = vAlt;
  if (techo || tipo > 1.5 && tipo < 2.5) {
    // ---------------- techos
    if (tipo > 1.5 && tipo < 2.5) {
      // teja de arcilla (70 %) o zinc acanalado (30 %)
      if (sem < 0.7) {
        float fila = fract(vPos.y * 3.2);
        float t = h2(floor(vec2(vPos.x + vPos.z, vPos.y * 3.2) * vec2(2.5, 1.0)));
        alb = mix(vec3(0.55, 0.25, 0.16), vec3(0.66, 0.36, 0.22), t * 0.7 + sem * 0.4) * (0.82 + 0.18 * smoothstep(0.0, 0.25, fila));
      } else {
        float ac = 0.5 + 0.5 * sin((vPos.x * 0.7 + vPos.z * 0.7) * 18.0);
        alb = mix(vec3(0.46, 0.48, 0.5), vec3(0.58, 0.6, 0.62), ac * 0.5 + h1(sem * 91.0) * 0.4);
        esp = 0.25;
      }
    } else {
      float r = ruido(vPos.xz * 0.9) * 0.08 + ruido(vPos.xz * 0.12) * 0.08;
      // gravilla y hormigón (gris medio), membrana oscura o asfáltica, y alguna losa clara
      float kk = h1(sem * 13.0);
      vec3 c0 = mix(vec3(0.38, 0.37, 0.35), vec3(0.52, 0.51, 0.48), kk);
      float k2 = h1(sem * 7.0);
      if (k2 > 0.72) c0 = vec3(0.26, 0.27, 0.28); else if (k2 > 0.6) c0 = vec3(0.47, 0.42, 0.36); else if (k2 < 0.08) c0 = vec3(0.64, 0.63, 0.6);
      // F13: techo sobrio (sin manchas de «camuflaje»): R3 debe leerse como respaldo, no como textura
      alb = c0 + r * 0.25 - 0.03;
      // borde del techo (antepecho) más claro
      ao = 0.92;
    }
    gl_FragColor = vec4(aSalida(iluminar(srgb(tintar(alb)), N, ao, esp)), 1.0);
    return;
  }
  // ---------------- muros
  float fh = max(2.2, vDatos.z / 10.0);
  float banderas = vDatos.w;
  bool sinV = mod(banderas, 2.0) > 0.5;
  bool casa = mod(floor(banderas / 2.0), 2.0) > 0.5;
  vec3 pared;
  float k = h1(sem * 17.0 + uso);
  if (uso < 0.5 || uso > 2.5) {
    // estuco: blancos, cremas, ocres, salmón, celeste pálido (paleta de Santiago)
    vec3 p0 = vec3(0.86, 0.83, 0.76), p1 = vec3(0.88, 0.76, 0.58), p2 = vec3(0.80, 0.62, 0.52), p3 = vec3(0.70, 0.76, 0.78), p4 = vec3(0.92, 0.90, 0.86);
    pared = k < 0.3 ? p0 : k < 0.5 ? p1 : k < 0.65 ? p2 : k < 0.75 ? p3 : p4;
    if (!casa && vH > 12.0) pared = mix(pared, vec3(0.74, 0.73, 0.71), 0.45);
  } else if (uso < 1.5) {
    pared = mix(vec3(0.62, 0.64, 0.66), vec3(0.80, 0.78, 0.74), k);
  } else {
    pared = mix(vec3(0.66, 0.64, 0.60), vec3(0.78, 0.74, 0.68), k);
  }
  pared *= 0.94 + 0.06 * ruido(vec2(u, v) * 0.6);
  // suciedad cerca del suelo y en la parte alta
  pared *= 0.86 + 0.14 * smoothstep(0.0, 2.5, v);
  vec3 alb2 = pared;
  if (tipo > 2.5) {
    alb2 = mix(pared, vec3(0.88, 0.86, 0.82), 0.6);   // cornisa: piedra clara
  } else if (!sinV) {
    float piso = floor(v / fh), fy = fract(v / fh);
    bool vitrina = uso > 0.5 && uso < 1.5 && piso < 0.5;
    float paso = casa ? 3.4 : (uso > 0.5 && uso < 1.5 && vH > 25.0 ? 1.6 : 2.9);
    float col = floor(u / paso), fx = fract(u / paso);
    float aw = fwidth(u / paso) * 1.2 + 0.01, ah = fwidth(v / fh) * 1.2 + 0.01;
    float x0 = casa ? 0.28 : (paso < 2.0 ? 0.06 : 0.2), y0 = vitrina ? 0.04 : (casa ? 0.34 : 0.28), y1 = vitrina ? 0.86 : 0.84;
    float wx = smoothstep(x0 - aw, x0 + aw, fx) * (1.0 - smoothstep(1.0 - x0 - aw, 1.0 - x0 + aw, fx));
    float wy = smoothstep(y0 - ah, y0 + ah, fy) * (1.0 - smoothstep(y1 - ah, y1 + ah, fy));
    float hayV = step(0.08, h1(col * 3.1 + piso * 7.7 + sem * 31.0)) ;
    if (casa && piso > 0.5 && v > vH - 0.6) hayV = 0.0;
    float zocalo = 1.0 - smoothstep(0.55, 0.6, v);
    float w = wx * wy * hayV * (1.0 - zocalo) * step(v, vH - 0.5);
    // vidrio: reflejo del cielo según el ángulo, con variación por ventana y cortina en algunas
    vec3 Vd = normalize(-vRel);
    float fres = pow(1.0 - max(dot(N, Vd), 0.0), 3.0);
    float var = h1(col * 1.7 + piso * 5.3 + sem * 11.0);
    vec3 vidrio = mix(vec3(0.10, 0.13, 0.16), vec3(0.42, 0.52, 0.62), fres * 0.9 + var * 0.15);
    if (var > 0.78) vidrio = mix(vidrio, vec3(0.75, 0.72, 0.64), 0.55);   // cortina
    // dintel en sombra y marco
    float dintel = smoothstep(y1 - 0.1, y1, fy);
    vidrio *= 1.0 - 0.35 * dintel;
    float marco = wx * wy * (1.0 - smoothstep(0.0, 0.25, min(min(fx - x0, 1.0 - x0 - fx) * paso, min(fy - y0, y1 - fy) * fh)));
    alb2 = mix(pared, vidrio, w);
    alb2 = mix(alb2, pared * 0.55, marco * hayV * 0.6 * (1.0 - zocalo));
    // zócalo de piedra
    alb2 = mix(alb2, vec3(0.40, 0.39, 0.37), zocalo);
    // línea de entrepiso
    float losa = 1.0 - smoothstep(0.0, ah * 1.5 + 0.02, abs(fy - 0.01));
    if (!casa) alb2 *= 1.0 - 0.12 * losa;
    esp = w * 0.9;
  } else {
    alb2 *= 0.9;
  }
  ao = 0.62 + 0.38 * smoothstep(0.0, 3.5, v);
  if (uDebug > 0.5 && uDebug < 1.5) { gl_FragColor = vec4(N * 0.5 + 0.5, 1.0); return; }
  if (uDebug > 1.5 && uDebug < 2.5) { gl_FragColor = vec4(fract(u), fract(v), 0.0, 1.0); return; }
  if (uDebug > 2.5) esp = 0.0;
  gl_FragColor = vec4(aSalida(iluminar(srgb(tintar(alb2)), N, ao, esp)), 1.0);
}`;
const VERT_ARBOL = /* glsl */ `
attribute vec4 aCol;
${GLSL_COMUN}
varying vec3 vCol;
void main() {
  vec4 p = vec4(position, 1.0);
  #ifdef USE_INSTANCING
  p = instanceMatrix * p;
  float suelo = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).y;
  #else
  float suelo = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).y;
  #endif
  vec4 wp = modelMatrix * p;
  vAlt = wp.y - suelo;
  wp.y -= uPlano * (suelo + uYRef);
  vPos = wp.xyz; vRel = wp.xyz - cameraPosition; vCol = aCol.rgb; vTinte = vec4(0.0); vOculto = 0.0;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const FRAG_ARBOL = /* glsl */ `
${GLSL_COMUN}
varying vec3 vCol;
${FRAG_RECORTE}
${FRAG_LUZ}
void main() {
  recorteYOculto();
  vec3 N = normalize(cross(dFdx(vRel), dFdy(vRel)));
  if (dot(N, vRel) > 0.0) N = -N;
  vec3 alb = pow(vCol, vec3(2.2)) * (0.85 + 0.3 * h2(floor(vPos.xz * 2.0)));
  gl_FragColor = vec4(aSalida(iluminar(alb, N, 0.6 + 0.4 * smoothstep(0.0, 6.0, vAlt), 0.0)), 1.0);
}`;

// ================================================================== API
export interface ModificacionId {
  /** color (css o número) con que se tiñe; `mezcla` 0–1 (por defecto 0,65) */
  color?: string | number; mezcla?: number;
  /** oculta el objeto (solo en el lado "después" si hay divisor) */
  ocultar?: boolean;
}
export interface Ciudad3D {
  THREE: any; tiles: any;
  /** Grupo raíz en el marco del ancla (x este, y arriba, z −norte). */
  raiz: any;
  readonly ancla: LonLat;
  /** Ancla el marco local. 'mapa' usa metros de Mercator (calza con getMatrixForModel); 'inmersion' usa proyLocal (motor.ts). */
  anclar(ll: LonLat, marco?: 'mapa' | 'inmersion'): void;
  /** [x, z] locales (m) de un lon/lat en el marco actual. */
  local(ll: LonLat): [number, number];
  /** 'plano' = suelo en y = 0 (sin relieve); 'relieve' = cota absoluta (m s. n. m.) para el mapa con terreno. */
  ponerSuelo(modo: 'plano' | 'relieve', cotaRef?: number): void;
  /** Oculta por ID estable de sector2050 (edificios `bld:…`/uuid, tramos). null o [] = todo visible. */
  ocultar(ids: string[] | null): void;
  /** Recorta (descarta) todo lo que esté dentro del polígono y a más de `desde` m sobre el suelo (0,3 por defecto). null = sin recorte. */
  recortar(poligono: LonLat[] | null, opc?: { desde?: number }): void;
  /** Tiñe u oculta por ID; null limpia. Se combina con `ocultar`. */
  materialPorId(mods: Record<string, ModificacionId> | Map<string, ModificacionId> | null): void;
  /** Divisor antes/después (fracción del ancho del lienzo); null = sin divisor. Izquierda = antes, derecha = después. */
  ponerDivisor(x01: number | null, anchoPx?: number): void;
  /** Mantiene cargado el detalle alto en `radio` m alrededor de ll (null apaga la precarga). */
  precargar(ll: LonLat | null, radio?: number): void;
  /** Resuelve cuando no queda nada por descargar ni decodificar (o al vencer el plazo). */
  listo(plazoMs?: number): Promise<boolean>;
  /** Sube a la GPU de `renderer` las teselas cargadas, por tandas en momentos ociosos (para la inmersión). */
  precalentar(renderer: any, camara: any, presupuestoVertices?: number): Promise<number>;
  cargando(): boolean;
  /** F13: aborta las descargas de teselas (en cola o en curso) que el último recorrido ya no usó; `todas` aborta todas. */
  cancelarFueraDeVista(todas?: boolean): number;
  stats(): Record<string, number>;
  alCambiar(cb: () => void): () => void;
  creditos: string;
  liberar(): void;
}

export const CREDITOS_CIUDAD3D = 'Edificios y calles: © Overture Maps Foundation, © OpenStreetMap (ODbL); manzanas: INE Censo 2024; relieve: Terrarium (AWS Open Data)';

let unica: Promise<Ciudad3D> | null = null;
/** Instancia única (caché compartida entre el mapa y la inmersión). */
export function obtenerCiudad3D(ancla?: LonLat): Promise<Ciudad3D> {
  return (unica ??= crearCiudad3D(ancla ?? [ORIGEN.lon, ORIGEN.lat]).catch((e) => { unica = null; throw e; }));
}
export function ciudad3dActiva(): Promise<Ciudad3D> | null { return unica; }
/** ¿Existe el tileset? (HEAD rápido; para decidir si se usa como entorno por defecto). */
export async function hayCiudad3D(): Promise<boolean> {
  try { const r = await fetch(CIUDAD3D_URL, { method: 'HEAD', signal: AbortSignal.timeout(3000) }); return r.ok; } catch { return false; }
}

function colorRGB(THREE: any, c: string | number | undefined): [number, number, number] {
  const col = new THREE.Color(c ?? 0x6fbf73); return [Math.round(col.r * 255), Math.round(col.g * 255), Math.round(col.b * 255)];
}

async function crearCiudad3D(ancla0: LonLat): Promise<Ciudad3D> {
  const { THREE, T, P, MO } = await cargarLib();
  const MeshoptDecoder = MO.MeshoptDecoder;
  await MeshoptDecoder.ready;
  try { MeshoptDecoder.useWorkers?.(Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 4) - 2))); } catch { /* sin workers: decodifica en el hilo */ }
  const tiles = new T.TilesRenderer(CIUDAD3D_URL);
  tiles.registerPlugin(new P.GLTFExtensionsPlugin({ meshoptDecoder: MeshoptDecoder, metadata: false }));
  tiles.errorTarget = 12;
  tiles.errorThreshold = 60;
  tiles.lruCache.minBytesSize = 0.4 * 2 ** 30; tiles.lruCache.maxBytesSize = 0.9 * 2 ** 30; tiles.lruCache.maxSize = 3000;
  tiles.downloadQueue.maxJobs = 16; tiles.parseQueue.maxJobs = 6;
  // F13: R3 es respaldo; sus GLB (0,1 a 1,9 MB) nunca deben adelantarse a los datos de una selección en la misma conexión
  tiles.fetchOptions = { ...(tiles.fetchOptions ?? {}), priority: 'low' };

  const oyentes = new Set<() => void>();
  const avisar = () => { for (const f of oyentes) f(); };
  const raiz = new THREE.Group(); raiz.name = 'ciudad3d';
  tiles.group.matrixAutoUpdate = false;
  raiz.add(tiles.group);

  // ---- uniformes compartidos
  const datosDummy = new Uint8Array(4);
  const texDummy = new THREE.DataTexture(datosDummy, 1, 1, THREE.RGBAFormat); texDummy.needsUpdate = true;
  const sol = new THREE.Vector3(-0.42, 0.72, 0.55).normalize(); // tarde de Santiago: sol al noroeste (z −norte → z < 0 es norte)
  sol.set(-0.45, 0.7, -0.55).normalize();
  const poli = Array.from({ length: 64 }, () => new THREE.Vector2());
  const U: Record<string, { value: any }> = {
    uDebug: { value: +(new URLSearchParams(location.search).get('dbg') ?? 0) }, uPlano: { value: 0 }, uYRef: { value: 0 }, uFeat: { value: texDummy }, uFeatOn: { value: 0 },
    uPoli: { value: poli }, uNPoli: { value: 0 }, uRecDesde: { value: 0.3 }, uPoliCaja: { value: new THREE.Vector4() },
    uDiv: { value: -1 }, uAncho: { value: 1 },
    uSol: { value: sol }, uColSol: { value: new THREE.Color(1.0, 0.93, 0.82).multiplyScalar(2.3) },
    uCielo: { value: new THREE.Color(0.55, 0.66, 0.85).multiplyScalar(0.95) }, uSuelo: { value: new THREE.Color(0.42, 0.38, 0.33).multiplyScalar(0.8) },
    uBruma: { value: new THREE.Color(0.62, 0.68, 0.76) }, uBrumaD: { value: 9000 },
  };
  const matCiudad = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG });
  const matArbol = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT_ARBOL, fragmentShader: FRAG_ARBOL });
  matCiudad.name = 'ciudad3d'; matArbol.name = 'ciudad3d-arbol';

  // ---- rasgos por tesela (ocultar / teñir por ID)
  let ocultos = new Set<string>();
  let mods = new Map<string, ModificacionId>();
  const mallas = new Set<any>();
  function texturaRasgos(m: any) {
    const ids: string[] = m.userData.ids ?? [];
    const old = m.userData.texRasgos; if (old) { old.dispose(); m.userData.texRasgos = null; }
    if (!ids.length || (!ocultos.size && !mods.size)) return;
    let alguno = false;
    const alto = Math.ceil(ids.length / 256), d = new Uint8Array(256 * alto * 4);
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (ocultos.has(id)) { d[i * 4 + 3] = 255; alguno = true; continue; }
      const mo = mods.get(id); if (!mo) continue;
      alguno = true;
      if (mo.ocultar) { d[i * 4 + 3] = 255; continue; }
      const [r, g, b] = colorRGB(THREE, mo.color);
      d[i * 4] = r; d[i * 4 + 1] = g; d[i * 4 + 2] = b; d[i * 4 + 3] = Math.round(Math.min(0.98, mo.mezcla ?? 0.65) * 255);
    }
    if (!alguno) return;
    const t = new THREE.DataTexture(d, 256, alto, THREE.RGBAFormat); t.needsUpdate = true;
    m.userData.texRasgos = t;
  }
  const refrescarRasgos = () => { for (const m of mallas) texturaRasgos(m); avisar(); };

  tiles.addEventListener('load-model', (e: any) => {
    e.scene.traverse((o: any) => {
      if (!o.isMesh) return;
      const g = o.geometry;
      if (g.getAttribute('_fachada')) {
        g.setAttribute('aFid', g.getAttribute('_feature_id_0')); g.setAttribute('aFach', g.getAttribute('_fachada'));
        g.setAttribute('aDatos', g.getAttribute('_datos')); g.setAttribute('aCota', g.getAttribute('_cota'));
        for (const k of ['_feature_id_0', '_fachada', '_datos', '_cota']) g.deleteAttribute(k);
        o.material?.dispose?.();
        o.material = matCiudad;
        o.userData.ids = o.userData.ids ?? o.parent?.userData?.ids ?? [];
        mallas.add(o);
        texturaRasgos(o);
        o.onBeforeRender = () => {
          const t = o.userData.texRasgos;
          U.uFeat.value = t ?? texDummy; U.uFeatOn.value = t ? 1 : 0;
          matCiudad.uniformsNeedUpdate = true;
        };
      } else if (g.getAttribute('color')) {
        g.setAttribute('aCol', g.getAttribute('color')); g.deleteAttribute('color');
        o.material?.dispose?.(); o.material = matArbol;
        o.onBeforeRender = () => { U.uFeatOn.value = 0; matArbol.uniformsNeedUpdate = true; };
      }
    });
    avisar();
  });
  tiles.addEventListener('dispose-model', (e: any) => {
    e.scene.traverse((o: any) => { if (mallas.has(o)) { mallas.delete(o); o.userData.texRasgos?.dispose(); } });
  });
  tiles.addEventListener('load-tile-set', () => avisar());

  // ---- marco
  let ancla: LonLat = ancla0;
  let marco: 'mapa' | 'inmersion' = 'mapa';
  const ENU = new THREE.Matrix4(), RX = new THREE.Matrix4().makeRotationX(-Math.PI / 2), A = new THREE.Matrix4(), S = new THREE.Matrix4();
  let enuListo = false;
  let sx = 1, sz = 1, XA = 0, ZA = 0;
  function aplicarMarco() {
    const root = tiles.root;
    if (root && !enuListo) {
      const t = root.cached?.transform ?? (root.transform ? new THREE.Matrix4().fromArray(root.transform) : null);
      if (t) { ENU.copy(t).invert(); enuListo = true; }
    }
    const [lon, lat] = ancla;
    XA = (lon - ORIGEN.lon) * KX; ZA = -(lat - ORIGEN.lat) * KY;
    if (marco === 'mapa') { sx = (M_POR_GRADO_MERC * Math.cos(lat * DEG)) / KX; sz = M_POR_GRADO_MERC / KY; }
    else { sx = Math.cos(lat * DEG) / Math.cos(ORIGEN.lat * DEG); sz = 1; }
    S.makeScale(sx, 1, sz);
    A.makeTranslation(-XA, -U.uYRef.value, -ZA);
    tiles.group.matrix.copy(S).multiply(A).multiply(RX).multiply(ENU);
    tiles.group.matrixWorldNeedsUpdate = true;
    raiz.updateMatrixWorld(true);
    actualizarPoli();
    avisar();
  }
  tiles.addEventListener('load-tile-set', () => { if (!enuListo) aplicarMarco(); });
  function local(ll: LonLat): [number, number] {
    const X = (ll[0] - ORIGEN.lon) * KX, Z = -(ll[1] - ORIGEN.lat) * KY;
    return [(X - XA) * sx, (Z - ZA) * sz];
  }

  // ---- recorte
  let poliLL: LonLat[] | null = null;
  function actualizarPoli() {
    if (!poliLL || poliLL.length < 3) { U.uNPoli.value = 0; return; }
    let pts = poliLL.map(local);
    if (pts.length > 64) { const paso = pts.length / 64; pts = Array.from({ length: 64 }, (_, i) => pts[Math.floor(i * paso)]); }
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    pts.forEach(([x, z], i) => { poli[i].set(x, z); a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); });
    U.uPoliCaja.value.set(a, b, c, d); U.uNPoli.value = pts.length;
  }

  // ---- precarga por cercanía: cámara cenital invisible que exige detalle alto en un radio
  const camPre = new THREE.PerspectiveCamera(90, 1, 1, 20000);
  let precargaOn = false;
  function precargar(ll: LonLat | null, radio = 900) {
    if (!ll) { if (tiles.cameras.includes(camPre)) tiles.deleteCamera(camPre); precargaOn = false; return; }
    const [x, z] = local(ll);
    const h = radio;
    camPre.position.set(x, h + (U.uPlano.value ? 0 : 600), z); camPre.up.set(0, 0, -1); camPre.lookAt(x, 0, z);
    camPre.updateMatrixWorld(true);
    if (!tiles.cameras.includes(camPre)) tiles.setCamera(camPre);
    precargaOn = true;
    // resolución alta: el error en pantalla de las teselas medias (2,5 m) a ~radio m supera errorTarget → baja a hojas
    tiles.setResolution(camPre, 12000, 12000);
  }

  // el marco del mapa escala x y z distinto (metros de Mercator vs. metros reales, < 1 %): 3DTilesRenderer avisa en cada
  // cuadro; se silencia solo ese aviso durante update().
  const updOrig = tiles.update.bind(tiles);
  tiles.update = () => {
    const w = console.warn;
    console.warn = (...a: any[]) => { if (typeof a[0] === 'string' && a[0].includes('Non uniform scale')) return; w.apply(console, a); };
    try { return updOrig(); } finally { console.warn = w; }
  };
  const cargandoInt = () => !tiles.root || tiles.stats.downloading + tiles.stats.parsing > 0 || (tiles.downloadQueue.items?.length ?? 0) + (tiles.parseQueue.items?.length ?? 0) > 0;

  const calentados = new WeakMap<any, WeakSet<any>>();
  const api: Ciudad3D = {
    THREE, tiles, raiz,
    get ancla() { return ancla; },
    anclar(ll, m = marco) { ancla = ll; marco = m; aplicarMarco(); },
    local,
    ponerSuelo(modo, cotaRef = 0) { U.uPlano.value = modo === 'plano' ? 1 : 0; U.uYRef.value = modo === 'plano' ? 0 : cotaRef; aplicarMarco(); },
    ocultar(ids) { ocultos = new Set(ids ?? []); refrescarRasgos(); },
    recortar(p, opc) { poliLL = p && p.length >= 3 ? p.slice() : null; U.uRecDesde.value = opc?.desde ?? 0.3; actualizarPoli(); avisar(); },
    materialPorId(m) { mods = m instanceof Map ? new Map(m) : new Map(Object.entries(m ?? {})); refrescarRasgos(); },
    ponerDivisor(x01, ancho) { U.uDiv.value = x01 == null ? -1 : Math.min(1, Math.max(0, x01)); if (ancho) U.uAncho.value = ancho; avisar(); },
    precargar,
    async listo(plazoMs = 8000) {
      const t0 = performance.now();
      while (performance.now() - t0 < plazoMs) {
        if (!cargandoInt()) return true;
        await new Promise((r) => setTimeout(r, 100));
      }
      return false;
    },
    async precalentar(renderer, camara, presupuesto = 400000) {
      let ws = calentados.get(renderer); if (!ws) { ws = new WeakSet(); calentados.set(renderer, ws); }
      const pend: any[] = []; tiles.group.traverse((o: any) => { if (o.isMesh && !ws!.has(o)) pend.push(o); });
      if (!pend.length) return 0;
      const rt = new THREE.WebGLRenderTarget(1, 1);
      const esc = new THREE.Scene();
      let hechos = 0;
      while (pend.length) {
        await new Promise<void>((r) => ((window as any).requestIdleCallback ? (window as any).requestIdleCallback(() => r(), { timeout: 200 }) : setTimeout(r, 16)));
        let v = 0; const tanda: any[] = [];
        while (pend.length && v < presupuesto) { const o = pend.pop(); v += o.geometry?.attributes?.position?.count ?? 0; tanda.push(o); }
        const prev = renderer.getRenderTarget();
        for (const o of tanda) {
          // se dibuja cada malla sola, en su sitio, en un 1×1: sube búferes y compila programas sin sacarla del árbol
          const padre = o.parent; const m = o.matrixWorld.clone();
          const proxy = new THREE.Mesh(o.geometry, o.material); proxy.matrixAutoUpdate = false; proxy.matrix.copy(m); proxy.matrixWorld.copy(m);
          proxy.frustumCulled = false; proxy.onBeforeRender = o.onBeforeRender;
          if (o.isInstancedMesh) { const im = new THREE.InstancedMesh(o.geometry, o.material, o.count); im.instanceMatrix = o.instanceMatrix; im.matrixAutoUpdate = false; im.matrix.copy(m); im.matrixWorld.copy(m); im.frustumCulled = false; esc.add(im); }
          else esc.add(proxy);
          ws.add(o); hechos++; void padre;
        }
        renderer.setRenderTarget(rt); renderer.render(esc, camara); renderer.setRenderTarget(prev);
        esc.clear();
      }
      rt.dispose();
      return hechos;
    },
    cargando: cargandoInt,
    cancelarFueraDeVista(todas = false) {
      // una tesela en cola o descargando tiene __loadAbort; si el último recorrido no la usó, se saca de la caché LRU: su
      // callback aborta el fetch, la quita de la cola y la deja UNLOADED (se vuelve a pedir si vuelve a estar en vista)
      const f = tiles.frameCount; let n = 0;
      for (const t of [...(tiles.lruCache.itemList ?? [])] as any[]) {
        if (!t.__loadAbort || (!todas && t.__used && t.__lastFrameVisited === f)) continue;
        if (!/\.glb(\?|$)/.test(t.content?.uri ?? '')) continue;
        try { tiles.lruCache.remove(t); n++; } catch { /* */ }
      }
      if (n) { (api as any)._canceladas = ((api as any)._canceladas ?? 0) + n; }
      return n;
    },
    stats: () => ({ ...tiles.stats, canceladas: (api as any)._canceladas ?? 0, mallas: mallas.size, cacheMB: Math.round((tiles.lruCache.cachedBytes ?? 0) / 2 ** 20), errorTarget: tiles.errorTarget, precarga: precargaOn ? 1 : 0 }),
    alCambiar(cb) { oyentes.add(cb); return () => oyentes.delete(cb); },
    creditos: CREDITOS_CIUDAD3D,
    liberar() { try { tiles.dispose(); } catch { /* */ } oyentes.clear(); unica = null; },
  };
  (api as any)._U = U;
  aplicarMarco();
  (window as any).__ciudad3d = api;
  return api;
}

// ================================================================== capa del mapa
export interface CapaCiudad3D { id: string; c3: Ciudad3D; quitar(): void; stats(): Record<string, number>; /** sin quitar la capa: oculta no actualiza ni dibuja ni precarga */ ponerVisible(on: boolean): void; visible(): boolean }

/**
 * Capa custom de MapLibre (renderingMode 3d, mismo contexto y profundidad). Se inserta bajo las etiquetas. Repinta solo
 * mientras llegan teselas o se mueve la cámara (0 repintados en reposo). Con terreno usa cota absoluta; sin terreno, plano.
 * La precarga sigue al centro del mapa (radio 900 m) para que la primera persona encuentre el entorno ya en memoria.
 */
export async function crearCapaCiudad3D(map: MLMap, op: { antesDe?: string; errorTarget?: number; radioPrecarga?: number; ocultarCapas?: string[]; maxDescargas?: number } = {}): Promise<CapaCiudad3D> {
  const c = map.getCenter();
  const c3 = await obtenerCiudad3D([c.lng, c.lat]);
  const { THREE, tiles } = c3;
  c3.anclar([c.lng, c.lat], 'mapa');
  const id = 'ciudad3d';
  const escena = new THREE.Scene();
  escena.add(c3.raiz);
  const cam = new THREE.PerspectiveCamera(); cam.matrixAutoUpdate = false;
  let renderer: any = null, glActual: any = null, camAgregada = false;
  const MVP = new THREE.Matrix4(), MM = new THREE.Matrix4(), INV = new THREE.Matrix4(), MW = new THREE.Matrix4();
  const v4 = new THREE.Vector4(), eye = new THREE.Vector3(), tgt = new THREE.Vector3(), upP = new THREE.Vector3(), up = new THREE.Vector3();
  const unproj = (x: number, y: number, z: number, out: any) => { v4.set(x, y, z, 1).applyMatrix4(INV); return out.set(v4.x / v4.w, v4.y / v4.w, v4.z / v4.w); };
  let msUpdate = 0, cuadros = 0;
  const radio = op.radioPrecarga ?? 900;
  let terrenoPrevio: boolean | null = null;
  let visible = true;
  // F13: con radioPrecarga 0 solo se baja lo de la vista, con pocas descargas a la vez, y se cancela lo que salió de vista
  if (op.maxDescargas) tiles.downloadQueue.maxJobs = op.maxDescargas;
  let ultCancel = 0;

  const alMover = () => {
    if (!visible) return;
    const cc = map.getCenter();
    const [x, z] = c3.local([cc.lng, cc.lat]);
    if (Math.hypot(x, z) > 1500) c3.anclar([cc.lng, cc.lat], 'mapa');
    if (radio > 0 && map.getZoom() >= 13.5) c3.precargar([cc.lng, cc.lat], radio); else c3.precargar(null);
    map.triggerRepaint();
  };
  map.on('moveend', alMover);
  alMover();
  const off = c3.alCambiar(() => map.triggerRepaint());

  const capa: any = {
    id, type: 'custom', renderingMode: '3d',
    onAdd(_m: MLMap, gl: WebGL2RenderingContext) { crear(gl); },
    render(gl: WebGL2RenderingContext, args: any) {
      if (!visible) return;
      if (!renderer || glActual !== gl) crear(gl);
      const t0 = performance.now();
      const conTerreno = !!(map as any).terrain;
      if (conTerreno !== terrenoPrevio) { terrenoPrevio = conTerreno; c3.ponerSuelo(conTerreno ? 'relieve' : 'plano'); }
      const tr = (map as any).transform;
      const principal = args?.defaultProjectionData?.mainMatrix ?? args?.modelViewProjectionMatrix ?? args;
      MVP.fromArray(principal).multiply(MM.fromArray(tr.getMatrixForModel(c3.ancla, 0)));
      INV.copy(MVP).invert();
      v4.set(0, 0, 1, 0).applyMatrix4(INV); eye.set(v4.x / v4.w, v4.y / v4.w, v4.z / v4.w);
      unproj(0, 0, 0.5, tgt); unproj(0, 1, 0.5, upP); up.copy(upP).sub(tgt).normalize();
      MW.lookAt(eye, tgt, up).setPosition(eye);
      cam.matrix.copy(MW); cam.updateMatrixWorld(true);
      cam.projectionMatrix.copy(MVP).multiply(MW); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      if (!camAgregada) { tiles.setCamera(cam); camAgregada = true; }
      tiles.setResolution(cam, gl.drawingBufferWidth, gl.drawingBufferHeight);
      (c3 as any)._U.uAncho.value = gl.drawingBufferWidth;
      tiles.update();
      if (radio === 0 && t0 - ultCancel > 400) { ultCancel = t0; c3.cancelarFueraDeVista(); }
      renderer.resetState();
      renderer.render(escena, cam);
      msUpdate += performance.now() - t0; cuadros++;
      if (c3.cargando()) map.triggerRepaint();
    },
    onRemove() { try { renderer?.dispose(); } catch { /* */ } renderer = null; glActual = null; },
  };
  function crear(gl: any) {
    try { renderer?.dispose(); } catch { /* */ }
    renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true });
    renderer.autoClear = false; glActual = gl;
    renderer.debug.checkShaderErrors = location.search.includes('gldebug');
  }
  tiles.errorTarget = op.errorTarget ?? 12;
  const antes = op.antesDe ?? map.getStyle().layers.find((l) => l.type === 'symbol')?.id;
  map.addLayer(capa, antes);
  // los edificios en vivo (fill-extrusion) sobran con la ciudad precalculada
  const ocultadas: string[] = [];
  for (const l of op.ocultarCapas ?? map.getStyle().layers.filter((l) => l.type === 'fill-extrusion').map((l) => l.id)) {
    if (map.getLayer(l) && map.getLayoutProperty(l, 'visibility') !== 'none') { map.setLayoutProperty(l, 'visibility', 'none'); ocultadas.push(l); }
  }
  map.triggerRepaint();
  return {
    id, c3,
    quitar() {
      map.off('moveend', alMover); off();
      for (const l of ocultadas) if (map.getLayer(l)) map.setLayoutProperty(l, 'visibility', 'visible');
      if (map.getLayer(id)) map.removeLayer(id);
      try { tiles.deleteCamera(cam); } catch { /* */ }
      c3.precargar(null);
      escena.remove(c3.raiz);
    },
    stats: () => ({ ...c3.stats(), msPorCuadro: cuadros ? +(msUpdate / cuadros).toFixed(2) : 0, cuadros, visible: +visible }),
    ponerVisible(on: boolean) { if (on === visible) return; visible = on; if (on) alMover(); else { c3.precargar(null); if (radio === 0) c3.cancelarFueraDeVista(true); } map.triggerRepaint(); },
    visible: () => visible,
  };
}

// ================================================================== primera persona
/**
 * Para la inmersión (R1): agrega la ciudad precalculada a la escena de `entrarInmersion` (marco proyLocal en esc.lon/lat,
 * suelo plano en y = 0) y la actualiza por cuadro con la cámara de la inmersión. La caché es la misma del mapa: si la capa
 * del mapa estaba precargando alrededor del punto, no se descarga ni decodifica nada. Uso:
 *   const c = await ciudad3dEnInmersion(esc);  // ... c.quitar() al salir
 */
export async function ciudad3dEnInmersion(esc: { THREE: any; scene: any; camera: any; renderer: any; lon: number; lat: number; alCuadro: (cb: (t: number, dt: number) => boolean | void) => void; sucio: () => void },
  op: { errorTarget?: number; precalentar?: boolean; plazoMs?: number } = {}): Promise<{ c3: Ciudad3D; quitar: () => void }> {
  const c3 = await obtenerCiudad3D([esc.lon, esc.lat]);
  if (c3.THREE !== esc.THREE) console.warn('ciudad3d: la inmersión usa otra instancia de Three');
  const anclaPrev = c3.ancla;
  c3.ponerSuelo('plano');
  c3.anclar([esc.lon, esc.lat], 'inmersion');
  const tiles = c3.tiles;
  const errPrevio = tiles.errorTarget, jobsPrevio = tiles.downloadQueue.maxJobs;
  tiles.errorTarget = op.errorTarget ?? 8;
  tiles.downloadQueue.maxJobs = Math.max(jobsPrevio, 10);   // F13: en la inmersión R3 es lo principal
  const camsMapa = tiles.cameras.filter((c: any) => c !== esc.camera);
  for (const c of camsMapa) tiles.deleteCamera(c);
  c3.precargar([esc.lon, esc.lat], 600);
  esc.scene.add(c3.raiz);
  tiles.setCamera(esc.camera);
  const v = new esc.THREE.Vector2();
  esc.renderer.getDrawingBufferSize(v);
  tiles.setResolution(esc.camera, Math.max(1, v.x), Math.max(1, v.y));
  esc.camera.updateMatrixWorld?.();
  tiles.update();
  // Pedido de R1: resolver con lo de la pose de los ojos ya cargado y subido a la GPU, o a los 2 s como máximo.
  if (op.precalentar !== false) {
    const plazo = op.plazoMs ?? 2000, t0 = performance.now();
    await Promise.race([
      (async () => { await c3.listo(plazo); await c3.precalentar(esc.renderer, esc.camera); })(),
      new Promise((r) => setTimeout(r, plazo)),
    ]);
    void t0;
  }
  let vivo = true;
  const off = c3.alCambiar(() => esc.sucio());
  esc.alCuadro(() => {
    if (!vivo) return false;
    // Pedido de R1: nada de teselas nuevas durante la curva de entrada (fundido / primera-persona); se retoma en 'libre'.
    const fase = (window as any).__inmersion?.fase;
    if (fase === 'fundido' || fase === 'primera-persona') return false;
    esc.renderer.getDrawingBufferSize(v);
    tiles.setResolution(esc.camera, v.x, v.y);
    tiles.update();
    return c3.cargando();
  });
  esc.sucio();
  return {
    c3,
    quitar() {
      vivo = false; off(); esc.scene.remove(c3.raiz);
      try { tiles.deleteCamera(esc.camera); } catch { /* */ }
      c3.precargar(null);
      tiles.errorTarget = errPrevio; tiles.downloadQueue.maxJobs = jobsPrevio;
      for (const c of camsMapa) tiles.setCamera(c);
      c3.anclar(anclaPrev, 'mapa');
    },
  };
}
