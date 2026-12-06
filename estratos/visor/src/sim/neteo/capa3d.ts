// NETEO · V2 (agente D · 3D). Capa 3D del resultado en el mapa: capa `custom` de MapLibre con Three.js (r160 por CDN, el mismo
// `cargarThree()` de la inmersión) compartiendo el contexto WebGL y el buffer de profundidad del mapa.
//
// Uso (lo conecta C en index.ts):
//   const capa = await crearCapa3d(ctx.map, escena, { mes: 1, variante: 'B' });
//   capa.reproducir();                       // animación de reconstrucción (≈ 17 s; Espacio o capa.saltar() la termina en 0,4 s)
//   ctx.alCambiarEscenario((e) => capa.ponerEscenario(e));   // antes/después (Escenario.variante) y mes (Escenario.fecha)
//   capa.quitar();
//
// Fases (un solo reloj `uT` en los shaders): 0 escaneo lila de norte a sur → 1 des-construcción fantasma → 2 techos (losas y FV
// fila a fila) → 3 fachadas (jardineras y muros vivos piso a piso) → 4 suelo (barrido radial) → 5 crecimiento con rebote suave.
// Rendimiento: InstancedMesh por silueta (≈ 20 llamadas de dibujo), sin sombras dinámicas, y la capa solo pide repintado mientras
// anima: 0 renders por segundo en reposo.
import maplibregl, { type Map as MLMap } from 'maplibre-gl';
import { cargarThree } from '../../inmersion/motor';
import type { EscenaNeteo, P } from './motor/tipos';
import type { Escenario } from '../contrato';
import { instancias as instVeg, tiemposFases, type AMundo, type Instancias } from './vegetacion';
import { instancias as instFach } from './fachadas';
import { instancias as instInterv } from './intervenciones3d';   // MV: intervenciones de edificio del plan (estanque, BIPV, DVH…)
import { materialEscaneo, SOL, DESFASE_ESCANEO } from './shaders';
import { calibrarEscena, contornos, etiquetasEstimado, type Calibracion } from './calibrar';

export interface Capa3d {
  id: string;
  /** Escena de Three (depuración: ocultar grupos uno por uno). */
  readonly escena3?: any;
  reproducir(): void;
  saltar(): void;
  ponerT(t: number): void;                 // congela la animación en t (capturas, depuración)
  ponerVariante(v: 'A' | 'B'): void;       // con fundido de 0,6 s
  ponerMes(mes: number): void;
  ponerRealce(activo: boolean): void;      // halo lila tenue sobre lo nuevo al terminar (por defecto activo)
  ponerEscenario(e: Escenario): void;
  animando(): boolean;
  ponerDivisor(x01: number | null): void;   // comparador: izquierda = antes, derecha = después (null = apagado)
  encuadreAereo(op?: { animar?: boolean; pitch?: number }): void;   // cámara a ~45° mostrando la zona completa
  estado(): { t: number; mostrar: number; reproduciendo: boolean; enMapa: boolean; realce: boolean };
  /** F3: informe de calibración por edificio intervenido (altura dibujada vs. medida, retranqueo, contorno). */
  calibracion(): import('./calibrar').InformeEdificio[];
  escenaCalibrada(): EscenaNeteo;
  duracion: number;
  stats(): { llamadas: number; triangulos: number; instancias: number; msConstruir: number; geometrias: number; ranuras: number; msActualizar: number };
  /** R4 (doc 15 T1): cambia de plan sin quitar la capa. Cada plan (escena) ocupa una ranura con clave estable (`escena.id` o
   *  huella del contenido); un plan ya visto es solo un cambio de visibilidad y de uniformes, sin geometría nueva ni subida. */
  actualizar(escena: EscenaNeteo, buffers?: unknown): void;
  /** R4: construye por adelantado (en ratos ociosos) las ranuras de los planes que el usuario puede elegir (las finalistas). */
  reservar(escenas: EscenaNeteo[]): void;
  /** R4 (doc 15 T2): año del slider → reloj `uT` (obra y luego crecimiento). Solo uniformes: no reconstruye nada. */
  ponerAnio(anio: number): void;
  quitar(): void;
}

/** R4: año de obra y años a madurez visual para el slider de año (T2). */
export const ANIO_OBRA = 2026, ANIOS_MADUREZ = 15;

/** Clave estable de un plan: `escena.id` si viene; si no, huella FNV-1a del contenido (mismo contenido → misma ranura). */
const claves = new WeakMap<object, string>();
export function clavePlan(e: EscenaNeteo): string {
  let k = claves.get(e); if (k) return k;
  if (e.id) k = `id:${e.id}`;
  else {
    const txt = JSON.stringify([e.origen?.origen_utm, e.edificios?.map((b) => [b.id, b.techo?.tipo, b.fachadas?.map((f) => f.tipo), b.intervenciones?.length]), e.superficies, e.vegetacion]);
    let h = 0x811c9dc5; for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    k = `h:${(h >>> 0).toString(36)}:${txt.length}`;
  }
  claves.set(e, k); return k;
}

/** UTM (WGS84) → [lon, lat]. Serie de Krüger/Snyder; error < 1 mm en la zona. */
export function utmALonLat(E: number, N: number, zona = 19, sur = true): [number, number] {
  const a = 6378137, f = 1 / 298.257223563, k0 = 0.9996; const e2 = f * (2 - f); const ep2 = e2 / (1 - e2);
  const x = E - 500000, y = sur ? N - 10000000 : N;
  const M = y / k0; const mu = M / (a * (1 - e2 / 4 - (3 * e2 * e2) / 64 - (5 * e2 ** 3) / 256));
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const phi1 = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu)
    + (151 * e1 ** 3 / 96) * Math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * Math.sin(8 * mu);
  const s1 = Math.sin(phi1), c1 = Math.cos(phi1), t1 = Math.tan(phi1);
  const N1 = a / Math.sqrt(1 - e2 * s1 * s1); const T1 = t1 * t1; const C1 = ep2 * c1 * c1; const R1 = (a * (1 - e2)) / (1 - e2 * s1 * s1) ** 1.5;
  const D = x / (N1 * k0);
  const lat = phi1 - (N1 * t1 / R1) * (D * D / 2 - (5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * ep2) * D ** 4 / 24 + (61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * ep2 - 3 * C1 * C1) * D ** 6 / 720);
  const lon = (D - (1 + 2 * T1 + C1) * D ** 3 / 6 + (5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * ep2 + 24 * T1 * T1) * D ** 5 / 120) / c1;
  return [((zona - 1) * 6 - 180 + 3) + (lon * 180) / Math.PI, (lat * 180) / Math.PI];
}

let contador = 0;

export async function crearCapa3d(map: MLMap, escena: EscenaNeteo, op: { mes?: number; variante?: 'A' | 'B'; antesDe?: string; THREE?: any; teclado?: boolean } = {}): Promise<Capa3d> {
  const THREE = op.THREE ?? (await cargarThree());
  const id = `neteo-3d-${++contador}`;
  const usarUTM = Array.isArray(escena.origen.origen_utm);
  const [ox, oy] = usarUTM ? escena.origen.origen_utm : [0, 0];
  const origen: [number, number] = usarUTM ? utmALonLat(ox, oy) : (escena.origen.lonlat as [number, number]);
  const m0 = maplibregl.MercatorCoordinate.fromLngLat(origen, 0); const s = m0.meterInMercatorCoordinateUnits();
  const elev = (ll: [number, number]) => { try { return map.queryTerrainElevation(ll) ?? 0; } catch { return 0; } };
  const elev0 = elev(origen);
  // cota del terreno relativa al origen, en una grilla de 8 m (la zona es plana a escala de manzana; evita miles de consultas)
  const conTerreno = !!map.getTerrain(); const cotas = new Map<string, number>();
  const cota = (x: number, y: number, ll: [number, number]) => {
    if (!conTerreno) return 0; const k = `${Math.round(x / 8)},${Math.round(y / 8)}`;
    let v = cotas.get(k); if (v === undefined) { v = elev(ll) - elev0; cotas.set(k, v); } return v;
  };
  const aMundoDe = (e: EscenaNeteo): AMundo => {
    const utmE = Array.isArray(e.origen?.origen_utm); const [ex, ey] = utmE ? e.origen.origen_utm : [ox, oy];
    const oE: [number, number] = utmE ? origen : ((e.origen?.lonlat as [number, number]) ?? origen);
    return (x, y) => {
      const ll = utmE ? utmALonLat(ex + x, ey + y) : lonlatLocal(oE, x, y);
      const m = maplibregl.MercatorCoordinate.fromLngLat(ll, 0);
      return [(m.x - m0.x) / s, cota(ex - ox + x, ey - oy + y, ll), (m.y - m0.y) / s];
    };
  };
  const aMundo: AMundo = aMundoDe(escena);
  // F3: calibración contra lo que se ve (malla fotorrealista o extruidos del mapa): sin techos volando ni aleros
  const llDe = (e: EscenaNeteo) => { const utmE = Array.isArray(e.origen?.origen_utm); const [ex, ey] = utmE ? e.origen.origen_utm : [ox, oy]; const oE = (e.origen?.lonlat as [number, number]) ?? origen;
    return (x: number, y: number): [number, number] => (utmE ? utmALonLat(ex + x, ey + y) : lonlatLocal(oE, x, y)); };
  const frMod: any = await import('../../render/fotorreal').catch(() => null);
  let frObj: any = null;
  const pedirFr = () => { const pr = frMod?.fotorrealActivo?.(); pr?.then((f: any) => { frObj = f; }).catch(() => { /* sin malla */ }); };
  pedirFr();
  const enMalla = () => !!frMod?.fotorrealPermitido?.();
  const calibrar = (e: EscenaNeteo): Calibracion => calibrarEscena(map, e, llDe(e), frObj, enMalla());
  const claveAhora = () => {
    if (!enMalla()) return 'mapa:ok';
    if (!frObj) return 'malla:pend';
    const c = frObj.calidad?.(); return frObj.cargando?.() || (c && !(c.visibles > 0 && c.sseP95 <= 2 * c.errorTarget)) ? 'malla:pend' : 'malla:ok';
  };

  let mesAct = op.mes ?? new Date().getMonth() + 1;
  // R4 (T1): una ranura por plan. La capa, el renderer, la cámara, el escaneo y el velo se crean una sola vez; cambiar de plan
  // apaga el grupo anterior y enciende el del plan nuevo (construido una vez y guardado). Máximo MAX_RANURAS planes en memoria.
  // ENC (pedido de Jean 06-12, «techo corrido»): con la malla encendida la escena intervenida se dibuja EN EL MARCO DE LA MALLA,
  // igual que la selección 3D de SEL: al construir se guarda el marco de la malla (inversa de tiles.group.matrixWorld), dónde
  // cae el origen de la escena en ese marco (fr.local) y la cota del suelo real medida por calibrar.ts; en cada cuadro se usa
  // getMatrixForModel(fr.ancla) · matrixWorld vigente · marco guardado. Así la losa y la FV siguen a la malla cuando _calibrar
  // mueve su suelo o anclar la re-ancla, en vez de quedar a la cota 0 del mapa (paralaje: el techo se veía corrido).
  interface MarcoMalla { inv: any; T: any; ancla: string }
  interface RanuraPlan { clave: string; partes: Instancias[]; grupo: any; duracion: number; ms: number; usado: number; escena: EscenaNeteo; cal: Calibracion; marco: MarcoMalla | null }
  const MAX_RANURAS = 6;
  const ranuras = new Map<string, RanuraPlan>();
  const escena3 = new THREE.Scene();
  const marcoMalla = (cal: Calibracion): MarcoMalla | null => {
    if (cal.modo !== 'malla' || !frObj?.tiles?.group || typeof frObj.local !== 'function') return null;
    const ys = cal.informe.map((i) => i.sueloY).filter((y): y is number => y != null).sort((a, b) => a - b);
    const suelo = ys.length ? ys[Math.floor(ys.length / 2)] : 0;
    frObj.tiles.group.updateMatrixWorld(true);
    const [lx, lz] = frObj.local(origen) as [number, number];
    return { inv: frObj.tiles.group.matrixWorld.clone().invert(), T: new THREE.Matrix4().makeTranslation(lx, suelo, lz), ancla: String(frObj.ancla) };
  };
  // Jean: piezas con materiales comunes (equipos, lamas, aleros de intervenciones3d) no leían el divisor y salían también en el
  // lado «Antes» de Comparar. Se les inyecta el mismo descarte por pantalla que usan los shaders animados.
  const DIV = { uDiv: { value: -1 }, uAncho: { value: 1 } };
  const conDivisor = (raiz: any) => raiz.traverse((o: any) => {
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      if (!m || m.isShaderMaterial || m.userData?.__div) continue; m.userData.__div = true;
      const prev = m.onBeforeCompile;
      m.onBeforeCompile = (sh: any, r: any) => { prev?.call(m, sh, r);
        if (sh.uniforms.uDiv) return; sh.uniforms.uDiv = DIV.uDiv; sh.uniforms.uAncho = DIV.uAncho;
        sh.fragmentShader = 'uniform float uDiv; uniform float uAncho;\n' + sh.fragmentShader.replace('void main() {', 'void main() {\n  if (uDiv >= 0.0 && gl_FragCoord.x < uDiv * uAncho) discard;'); };
      const k0 = m.customProgramCacheKey?.bind(m); m.customProgramCacheKey = () => (k0 ? k0() : '') + '|div'; m.needsUpdate = true;
    }
  });
  const construirRanura = (e: EscenaNeteo): RanuraPlan => {
    const tc = performance.now(); const am = e === escena ? aMundo : aMundoDe(e);
    const cal = calibrar(e); const ec = cal.escena;
    const ps: Instancias[] = [instFach(THREE, ec, am, { mes: mesAct }), instVeg(THREE, ec, am, { mes: mesAct }), contornos(THREE, ec, am), instInterv(THREE, ec, am)];
    const grupo = new THREE.Group(); for (const p of ps) for (const o of p.objetos) grupo.add(o);
    for (const p of ps) for (const o of p.objetos) conDivisor(o);
    grupo.visible = false; escena3.add(grupo);
    const r: RanuraPlan = { clave: clavePlan(e), partes: ps, grupo, duracion: Math.max(...ps.map((p) => p.duracion ?? 16)), ms: Math.round(performance.now() - tc), usado: performance.now(), escena: e, cal, marco: marcoMalla(cal) };
    ranuras.set(r.clave, r); return r;
  };
  const liberarRanura = (r: RanuraPlan) => { escena3.remove(r.grupo); for (const p of r.partes) p.liberar?.(); ranuras.delete(r.clave); };
  let activa = construirRanura(escena); activa.grupo.visible = true;
  let partes: Instancias[] = activa.partes;
  const msConstruir = activa.ms; let msActualizar = 0;
  let duracion = activa.duracion;
  let fasesAct = tiemposFases(escena);
  escena3.add(new THREE.HemisphereLight(0xeef3ff, 0x8a7a60, 1.25));
  const sol = new THREE.DirectionalLight(0xfff1dc, 2.1); sol.position.set(SOL[0] * 100, SOL[1] * 100, SOL[2] * 100); escena3.add(sol);

  // plano de escaneo: cortina que barre la zona de norte a sur
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  const anillo = (escena.parcelas[0]?.poligono[0] ?? escena.edificios.flatMap((e) => e.huella[0])) as P[];
  for (const q of anillo) { const W = aMundo(q[0], q[1]); minX = Math.min(minX, W[0]); maxX = Math.max(maxX, W[0]); minZ = Math.min(minZ, W[2]); maxZ = Math.max(maxZ, W[2]); }
  const anilloDe = (e: EscenaNeteo): [number, number][] => {
    const u = Array.isArray(e.origen?.origen_utm); const [ex, ey] = u ? e.origen.origen_utm : [ox, oy]; const oE = (e.origen?.lonlat as [number, number]) ?? origen;
    return [...e.parcelas.flatMap((p) => p.poligono[0] ?? []), ...e.edificios.flatMap((b) => b.huella[0] ?? [])].map((q) => (u ? utmALonLat(ex + q[0], ey + q[1]) : lonlatLocal(oE, q[0], q[1])));
  };
  let anilloLL: [number, number][] = anilloDe(escena);
  const altoMax = Math.max(30, ...escena.edificios.map((e) => e.altura_m)) + 12;
  const matEsc = materialEscaneo(THREE);
  const gEsc = new THREE.PlaneGeometry(maxX - minX + 40, altoMax); gEsc.translate(0, altoMax / 2 - 2, 0);
  const escaneo = new THREE.Mesh(gEsc, matEsc); escaneo.position.set((minX + maxX) / 2, 0, minZ); escaneo.frustumCulled = false; escaneo.renderOrder = 10; escaneo.visible = false;
  escena3.add(escaneo);
  const anchoEsc0 = maxX - minX + 40;
  /** R4: si el plan nuevo es de otra zona (otra selección en vivo), el escaneo y el encuadre siguen a la zona nueva. */
  const reencuadrar = (e: EscenaNeteo) => {
    const am = aMundoDe(e); const an = (e.parcelas[0]?.poligono[0] ?? e.edificios.flatMap((b) => b.huella[0])) as P[]; if (!an?.length) return;
    minX = Infinity; maxX = -Infinity; minZ = Infinity; maxZ = -Infinity;
    for (const q of an) { const W = am(q[0], q[1]); minX = Math.min(minX, W[0]); maxX = Math.max(maxX, W[0]); minZ = Math.min(minZ, W[2]); maxZ = Math.max(maxZ, W[2]); }
    escaneo.position.x = (minX + maxX) / 2; escaneo.scale.x = (maxX - minX + 40) / anchoEsc0;
    anilloLL = anilloDe(e);
  };
  let origenAct = JSON.stringify(escena.origen?.origen_utm ?? escena.origen?.lonlat);

  // velo del "antes": gris cálido translúcido sobre todo el cuadro (mapa incluido) que apaga y desatura al alternar a A
  const matVelo = new THREE.ShaderMaterial({
    uniforms: { uA: { value: 0 }, uDiv: { value: -1 }, uAncho: { value: 1 } },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform float uA; uniform float uDiv; uniform float uAncho; void main() { float a = uA; if (uDiv >= 0.0 && gl_FragCoord.x < uDiv * uAncho) a = max(a, 0.42); if (a <= 0.001) discard; gl_FragColor = vec4(0.52, 0.52, 0.55, a); }',
    transparent: true, depthTest: false, depthWrite: false,
  });
  const gVelo = new THREE.PlaneGeometry(2, 2); const velo = new THREE.Mesh(gVelo, matVelo); velo.frustumCulled = false; velo.renderOrder = 100; velo.visible = false;
  escena3.add(velo);
  let realceActivo = true, tFin = -1e9; let detalle = -1; let divisor: number | null = null; let anioVisto: number | null = null;

  const camara = new THREE.Camera();
  // R1: la cámara se descompone (posición + base + proyección) en vez de meter toda la MVP en projectionMatrix: así
  // cameraPosition, la vista y la niebla son reales y funcionan los billboards y el LOD por distancia de los árboles de R2.
  camara.matrixAutoUpdate = false; camara.matrixWorldAutoUpdate = false;
  const descomponer = (M: any) => {
    const e = M.elements;   // columna mayor: fila i, col j = e[j*4+i]
    const f = (i: number, j: number) => e[j * 4 + i];
    // centro de la cámara: filas 0, 1 y 3 de M·[x,y,z,1] = 0
    const A = new THREE.Matrix3().set(f(0, 0), f(0, 1), f(0, 2), f(1, 0), f(1, 1), f(1, 2), f(3, 0), f(3, 1), f(3, 2));
    const C = new THREE.Vector3(-f(0, 3), -f(1, 3), -f(3, 3)).applyMatrix3(A.invert());
    const fw = new THREE.Vector3(f(3, 0), f(3, 1), f(3, 2)).normalize();          // w crece hacia adelante
    const r = new THREE.Vector3(f(0, 0), f(0, 1), f(0, 2)); r.addScaledVector(fw, -r.dot(fw)).normalize();
    const u = new THREE.Vector3().crossVectors(r, fw).multiplyScalar(-1);          // u = −(r × f) → base derecha, arriba, −adelante
    if (u.dot(new THREE.Vector3(f(1, 0), f(1, 1), f(1, 2))) < 0) u.negate();
    camara.matrixWorld.makeBasis(r, u, fw.clone().negate()).setPosition(C);
    camara.matrixWorldInverse.copy(camara.matrixWorld).invert();
    camara.projectionMatrix.copy(M).multiply(camara.matrixWorld); camara.projectionMatrixInverse.copy(camara.projectionMatrix).invert();
  };
  let renderer: any = null; let glActual: any = null; let quitada = false;
  const crearRenderer = (gl: any) => {
    try { renderer?.dispose(); } catch { /* */ }
    renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true });
    renderer.autoClear = false; renderer.info.autoReset = true; glActual = gl;
  };
  let t = duracion, reproduciendo = false, tInicio = 0, salto: { desde: number; en: number } | null = null;
  let mostrar = op.variante === 'A' ? 0 : 1, fundido: { desde: number; hacia: number; en: number } | null = null;
  const M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4();

  const aplicarT = (tt: number) => {
    for (const p of partes) p.ponerT(tt);
    const k = tt / (DESFASE_ESCANEO + 0.5);
    escaneo.visible = k > 0 && k < 1 && mostrar > 0.5;
    escaneo.position.z = minZ - 10 + (maxZ - minZ + 20) * Math.min(1, Math.max(0, k));
    matEsc.uniforms.uA.value = Math.sin(Math.PI * Math.min(1, Math.max(0, k)));
  };
  let alMostrar: (() => void) | null = null;   // F3b: etiquetas del modo estimado (se asigna más abajo)
  const aplicarMostrar = (f: number) => {
    for (const p of partes) p.ponerMostrar ? p.ponerMostrar(f) : p.ponerVariante(f > 0.5 ? 'B' : 'A');
    matVelo.uniforms.uA.value = 0.42 * (1 - f); velo.visible = f < 0.99 || divisor !== null;
    alMostrar?.();
  };
  /** Realce: pulso de 1,5 s al terminar y luego un halo constante muy tenue. */
  const aplicarRealce = (ahora: number) => {
    const k = (ahora - tFin) / 1500; const base = realceActivo && t >= duracion ? 0.35 : 0;
    const v = base + (realceActivo && k >= 0 && k < 1 ? 0.9 * (1 - k) * (1 - k) : 0);
    for (const p of partes) p.ponerRealce?.(v * mostrar);
    return realceActivo && k >= 0 && k < 1;
  };
  aplicarT(t); aplicarMostrar(mostrar);

  const capa: any = {
    id, type: 'custom', renderingMode: '3d',
    onAdd(_m: MLMap, gl: WebGL2RenderingContext) { crearRenderer(gl); },
    render(_gl: WebGL2RenderingContext, args: any) {
      if (!renderer || glActual !== _gl) crearRenderer(_gl);   // contexto nuevo (restaurado): renderer nuevo, la geometría se re-sube sola
      if (!renderer) return;
      const ahora = performance.now();
      let seguir = false;
      if (reproduciendo) {
        if (salto) t = salto.desde + (duracion - salto.desde) * Math.min(1, (ahora - salto.en) / 400);
        else t = (ahora - tInicio) / 1000;
        if (t >= duracion) { t = duracion; reproduciendo = false; salto = null; tFin = ahora; } else seguir = true;
        aplicarT(t);
      }
      if (aplicarRealce(ahora)) seguir = true;
      const n = map.getZoom() < 17.6 ? 1 : 0; if (n !== detalle) { detalle = n; for (const p of partes) p.ponerDetalle?.(n); }
      if (fundido) {
        const k = Math.min(1, (ahora - fundido.en) / 600); mostrar = fundido.desde + (fundido.hacia - fundido.desde) * (k * k * (3 - 2 * k));
        aplicarMostrar(mostrar); if (k >= 1) fundido = null; else seguir = true;
      }
      const tr = (map as any).transform;
      const principal = args?.defaultProjectionData?.mainMatrix ?? args?.modelViewProjectionMatrix ?? args;
      const mk = activa.marco;
      if (mk && frObj?.tiles?.group && enMalla()) {
        // ENC: mismo marco que la malla en este cuadro (ver MarcoMalla)
        M2.fromArray(tr.getMatrixForModel(frObj.ancla, 0)).multiply(frObj.tiles.group.matrixWorld).multiply(mk.inv).multiply(mk.T);
        M1.fromArray(principal);
      } else { M1.fromArray(principal); M2.fromArray(tr.getMatrixForModel(origen, (map as any).terrain ? elev(origen) : 0)); }   // R1: cota viva (el relieve se apaga/enciende con fundido sobre z15)
      descomponer(M1.multiply(M2));
      const ancho = (_gl as WebGL2RenderingContext).drawingBufferWidth; matVelo.uniforms.uAncho.value = ancho; DIV.uAncho.value = ancho;
      for (const p of partes) if (p.uniformes) p.uniformes.uAncho.value = ancho;
      renderer.resetState();
      renderer.render(escena3, camara);
      if (seguir) map.triggerRepaint();
    },
    onRemove() { try { renderer?.dispose(); } catch { /* contexto perdido */ } renderer = null; glActual = null; },
  };
  const agregar = () => {
    if (quitada || map.getLayer(id)) return;
    try { if (op.antesDe && map.getLayer(op.antesDe)) map.addLayer(capa, op.antesDe); else map.addLayer(capa); map.triggerRepaint(); }
    catch (e) { console.warn('[neteo] capa3d: no se pudo agregar la capa', e); }
  };
  agregar();
  // Ciclo de vida: MapLibre NO restaura capas custom tras perder el contexto WebGL (pasa al salir de la inmersión, que crea y
  // destruye un segundo contexto) ni tras un setStyle. Se vuelve a agregar sola; el estado (t, variante, mes, divisor) se conserva.
  const alRestaurar = () => { renderer = null; glActual = null; setTimeout(agregar, 0); };
  map.on('webglcontextrestored', alRestaurar); map.on('style.load', alRestaurar);
  const vigilante = setInterval(() => { if (!quitada && !(window as any).__visor?.mapaPausado) { try { if (map.style && !map.getLayer(id)) agregar(); } catch { /* estilo cargando */ } recalibrar(); } }, 1000);
  /** F3: si cambió lo que se ve (Fotorrealista encendido/apagado, o la malla quedó nítida) se recalibra el plan activo. */
  let remedidas = 0, tickRemedir = 0;
  function recalibrar() {
    if (!frObj) pedirFr();
    const k = claveAhora();
    // FIN: con la malla "pendiente" se vuelve a medir cada 3 s (máx. 12 veces) mientras haya edificios dibujados al dato sin medir
    // ENC: si la malla se re-ancló (o recién hay malla para guardar su marco), se vuelve a medir alturas y suelo
    const reanclada = activa.cal.modo === 'malla' && !!frObj?.tiles && (!activa.marco || activa.marco.ancla !== String(frObj.ancla));
    if (k === activa.cal.clave && !reanclada) { if (!(activa.cal.remedir && frObj && remedidas < 12 && ++tickRemedir % 3 === 0)) return; remedidas++; }
    const e = activa.escena; for (const r of [...ranuras.values()]) if (r !== activa) liberarRanura(r);
    const vieja = activa; const nueva = construirRanura(e); (nueva as any).mes = mesAct;
    activar(nueva, mesAct); escena3.remove(vieja.grupo); for (const p of vieja.partes) p.liberar?.();
    map.triggerRepaint();
  }

  const tecla = (e: KeyboardEvent) => {
    if (e.code !== 'Space' || !reproduciendo) return;
    const el = e.target as HTMLElement | null; if (el && /INPUT|TEXTAREA|SELECT/.test(el.tagName)) return;
    e.preventDefault(); api.saltar();
  };
  if (op.teclado !== false) window.addEventListener('keydown', tecla);

  /** Copia el estado vivo (t, antes/después, realce, LOD, mes, divisor, ancho) a las partes de una ranura recién activada. */
  const sincronizar = (r: RanuraPlan) => {
    for (const p of r.partes) {
      p.ponerT(t); p.ponerMostrar ? p.ponerMostrar(mostrar) : p.ponerVariante(mostrar > 0.5 ? 'B' : 'A');
      if (detalle >= 0) p.ponerDetalle?.(detalle);
      if (p.uniformes) { p.uniformes.uDiv.value = divisor ?? -1; p.uniformes.uAncho.value = matVelo.uniforms.uAncho.value; }
    }
    aplicarRealce(performance.now());
  };
  let quitarEtiquetas: (() => void) | null = null; let etiquetasDe: RanuraPlan | null = null;
  /** F3b (doc 18 §4.5): etiquetas de lo dibujado con altura estimada, solo del plan activo y en «después». */
  const ponerEtiquetas = () => {
    const quiero = !quitada && mostrar > 0.5 ? activa : null; if (quiero === etiquetasDe) return;
    quitarEtiquetas?.(); quitarEtiquetas = null; etiquetasDe = quiero;
    if (quiero) quitarEtiquetas = etiquetasEstimado(map, quiero.cal.lista ? quiero.cal.informe : [], maplibregl.Marker);
  };
  alMostrar = ponerEtiquetas; ponerEtiquetas();
  const activar = (r: RanuraPlan, mes: number) => {
    const enFinal = !reproduciendo && t >= duracion - 1e-6;   // en reposo al final → el plan nuevo también queda terminado
    if (r !== activa) { activa.grupo.visible = false; activa = r; }
    r.grupo.visible = true; r.usado = performance.now();
    partes = r.partes; duracion = r.duracion; api.duracion = r.duracion;
    if (enFinal || t > duracion) t = duracion;
    if ((r as any).mes !== mes) { for (const p of r.partes) p.ponerMes?.(mes); (r as any).mes = mes; }
    sincronizar(r); ponerEtiquetas();
    // tope de memoria: se libera el plan menos usado que no esté activo
    while (ranuras.size > MAX_RANURAS) {
      const viejo = [...ranuras.values()].filter((x) => x !== activa).sort((a, b) => a.usado - b.usado)[0]; if (!viejo) break; liberarRanura(viejo);
    }
  };
  (activa as any).mes = mesAct;
  let colaReserva: EscenaNeteo[] = []; let reservando = false;
  const reservarSiguiente = () => {
    if (quitada) { colaReserva = []; reservando = false; return; }
    const e = colaReserva.shift(); if (!e) { reservando = false; return; }
    if (!ranuras.has(clavePlan(e))) { const r = construirRanura(e); (r as any).mes = mesAct; }
    const ric = (window as any).requestIdleCallback ?? ((f: any) => setTimeout(f, 60));
    ric(reservarSiguiente, { timeout: 1500 });
  };

  const api: Capa3d = {
    id, duracion,
    actualizar(e) {
      const t0 = performance.now();
      const r = ranuras.get(clavePlan(e)) ?? construirRanura(e);
      fasesAct = tiemposFases(e);
      const o = JSON.stringify(e.origen?.origen_utm ?? e.origen?.lonlat); if (o !== origenAct) { origenAct = o; reencuadrar(e); }
      activar(r, mesAct);
      msActualizar = Math.round((performance.now() - t0) * 100) / 100;
      map.triggerRepaint();
    },
    reservar(es) {
      for (const e of es) if (e && !ranuras.has(clavePlan(e)) && !colaReserva.includes(e)) colaReserva.push(e);
      if (!reservando && colaReserva.length) { reservando = true; const ric = (window as any).requestIdleCallback ?? ((f: any) => setTimeout(f, 60)); ric(reservarSiguiente, { timeout: 1500 }); }
    },
    ponerAnio(anio) {
      // antes de la obra: nada nuevo; año de obra: lo construido y lo recién plantado; + ANIOS_MADUREZ: estado final
      const k = (anio - ANIO_OBRA) / ANIOS_MADUREZ;
      const tc = fasesAct.crecer.t0;
      const tt = anio < ANIO_OBRA ? 0 : Math.min(duracion, tc + (duracion - tc) * Math.min(1, Math.max(0, k)));
      reproduciendo = false; salto = null; t = tt; aplicarT(tt); aplicarRealce(performance.now()); map.triggerRepaint();
    },
    ponerRealce(a) { realceActivo = a; aplicarRealce(performance.now()); map.triggerRepaint(); },
    reproducir() { tInicio = performance.now(); t = 0; salto = null; reproduciendo = true; aplicarT(0); map.triggerRepaint(); },
    saltar() { if (!reproduciendo) return; salto = { desde: t, en: performance.now() }; map.triggerRepaint(); },
    ponerT(tt) { reproduciendo = false; salto = null; t = tt; aplicarT(tt); aplicarRealce(performance.now()); map.triggerRepaint(); },
    ponerVariante(v) { fundido = { desde: mostrar, hacia: v === 'B' ? 1 : 0, en: performance.now() }; map.triggerRepaint(); },
    ponerMes(mm) { mesAct = mm; (activa as any).mes = mm; for (const p of partes) p.ponerMes?.(mm); map.triggerRepaint(); },
    ponerEscenario(e) {
      if (e.variante && (e.variante === 'B') !== (mostrar > 0.5)) api.ponerVariante(e.variante);
      if (e.fecha && e.fecha.getMonth() + 1 !== mesAct) api.ponerMes(e.fecha.getMonth() + 1);
      // T2: el año solo manda cuando el usuario lo mueve (el primer valor visto no congela la animación de Netear)
      if (typeof e.anio === 'number') { if (anioVisto !== null && e.anio !== anioVisto) api.ponerAnio(e.anio); anioVisto = e.anio; }
    },
    animando: () => reproduciendo || !!fundido,
    ponerDivisor(x) {
      divisor = x === null || !Number.isFinite(x) ? null : Math.min(1, Math.max(0, x)); const v = divisor ?? -1;
      for (const p of partes) if (p.uniformes) p.uniformes.uDiv.value = v;
      DIV.uDiv.value = v;
      matVelo.uniforms.uDiv.value = v; velo.visible = mostrar < 0.99 || divisor !== null; map.triggerRepaint();
    },
    encuadreAereo(o = {}) {
      const ll = anilloLL; if (!ll.length) return;
      let w = Infinity, e = -Infinity, s2 = Infinity, n = -Infinity;
      for (const [lo, la] of ll) { w = Math.min(w, lo); e = Math.max(e, lo); s2 = Math.min(s2, la); n = Math.max(n, la); }
      const izq = (document.getElementById('info-panel')?.getBoundingClientRect().width ?? 320) + 40;
      const cam = map.cameraForBounds([[w, s2], [e, n]], { padding: { top: 90, bottom: 140, left: izq, right: 60 }, bearing: map.getBearing() });
      if (!cam) return;
      const pitch = o.pitch ?? 45; const zoom = Math.min(18.2, (cam.zoom ?? 17) - 0.25);   // con 45° la zona se ve más corta: un poco más lejos
      const dest = { center: cam.center, zoom, pitch, bearing: map.getBearing() };
      if (o.animar === false) map.jumpTo(dest); else map.easeTo({ ...dest, duration: 1600, essential: true });
    },
    calibracion: () => activa.cal.informe,
    /** INM: la escena calibrada del plan activo (alturas medidas sobre la malla): la inmersión la usa para el edificio en foco. */
    escenaCalibrada: () => activa.cal.escena,
    get escena3() { return escena3; },   // FIN: depuración (ocultar grupos uno por uno)
    estado: () => ({ t, mostrar, reproduciendo, enMapa: (() => { try { return !!map.getLayer(id); } catch { return false; } })(), realce: realceActivo }),
    stats: () => ({
      llamadas: renderer?.info.render.calls ?? 0, triangulos: renderer?.info.render.triangles ?? 0,
      instancias: partes.reduce((a, p) => a + (p.stats?.instancias ?? 0), 0), msConstruir,
      geometrias: renderer?.info.memory.geometries ?? 0, ranuras: ranuras.size, msActualizar,
    }),
    quitar() {
      quitada = true; clearInterval(vigilante); quitarEtiquetas?.(); quitarEtiquetas = null; etiquetasDe = null; map.off('webglcontextrestored', alRestaurar); map.off('style.load', alRestaurar);
      window.removeEventListener('keydown', tecla); try { if (map.getLayer(id)) map.removeLayer(id); } catch { /* */ }
      colaReserva = []; for (const r of [...ranuras.values()]) liberarRanura(r); gEsc.dispose(); matEsc.dispose(); gVelo.dispose(); matVelo.dispose();
    },
  };
  (window as any).__neteo3d = api;   // depuración y capturas
  return api;
}

/** Si la escena trae `lonlat` (sin UTM), aproximación local equirectangular. */
function lonlatLocal(o: [number, number], x: number, y: number): [number, number] {
  return [o[0] + x / (111320 * Math.cos((o[1] * Math.PI) / 180)), o[1] + y / 110540];
}
