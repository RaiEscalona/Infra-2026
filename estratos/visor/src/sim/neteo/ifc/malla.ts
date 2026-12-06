// NETEO · R2 (BIM): geometría real de un IFC en Three.js r160 (muros, losas, ventanas, cubierta con sus colores del IFC) y
// anclajes para poner intervenciones NETEO sobre elementos reales (caras exteriores de muros, losa de cubierta).
//   const malla = await mallaIfc(buffer, 'casa.ifc');                 // Worker propio (web-ifc 0.0.81), buffers transferidos
//   const { grupo, anclajes, stats } = construirMallaIfc(THREE, malla);
//   grupo.add(intervencionesSobreAnclajes(THREE, anclajes, { fachadas: true, techo: true }));
// Marco del grupo: metros, x = X del IFC (este si rot = 0), y arriba, z = −Y del IFC (−norte); origen en el centro de la caja
// en planta y en la cota más baja de lo construido. `malla.centroPlanta` es ese centro en la planta del IFC (x, −z), como
// `Marco.centroIfc` de ubicar.ts.
import { WEB_IFC_BASE, WEB_IFC_VERSION } from './cargar';
import { MALLA_WORKER_SRC } from './malla_worker';

export type TipoMalla = 'muro' | 'losa' | 'ventana' | 'cubierta' | 'puerta' | 'otro';
export type V3 = [number, number, number];
export interface LoteMalla { clave: string; tipo: TipoMalla; color: [number, number, number, number]; pos: Float32Array; nor: Float32Array; idx: Uint32Array }
export interface InstanciasMalla extends LoteMalla { matrices: Float32Array; n: number }
/** Dónde quedó un trozo del elemento: en un lote fusionado (rango de índices) o como instancia (grupo + índice de instancia). */
export type ParteElemento = { lote: number; inicio: number; cuenta: number } | { inst: number; indice: number };
export interface ElementoMalla { expressId: number; guid: string; ifcTipo: string; tipo: TipoMalla; partes: ParteElemento[] }
/** Cara exterior de un muro: rectángulo vertical (centro, normal hacia afuera, ancho y alto en m). */
export interface CaraMuro { expressId: number; guid: string; punto: V3; normal: V3; ancho: number; alto: number }
/** Losa de cubierta: casco de sus caras superiores en planta local (x, z) y cota superior (m). */
export interface TechoAnclaje { expressId: number; guid: string; ifcTipo: string; poligono: [number, number][]; cota: number; pendiente_grados: number; area_m2: number;
  /** Triángulos de la cara superior (x,y,z × 3 por triángulo), ya desplazados 5 cm hacia afuera por su normal. */
  superficie: number[] }
export interface AnclajesIfc { fachadas: CaraMuro[]; techos: TechoAnclaje[]; centro: [number, number]; huella: [number, number][] }
export interface MallaIfc {
  archivo: string; esquema: string; unidad: string; escalaUnidad: number; escalaAplicada: number;
  origenIfc: V3; centroPlanta: [number, number]; nivel: number;
  caja: { min: V3; max: V3 };
  lotes: LoteMalla[]; instancias: InstanciasMalla[]; elementos: ElementoMalla[]; anclajes: AnclajesIfc;
  triangulos: number; omitidos: number;
  ms: { wasm: number; abrir: number; geometria: number; armar: number; worker: number; total: number };
}

let worker: Worker | null = null;
let seq = 0;
const pendientes = new Map<number, { ok: (v: any) => void; ko: (e: Error) => void }>();
function obtenerWorker(): Worker {
  if (worker) return worker;
  const local = new URL(`/vendor/web-ifc@${WEB_IFC_VERSION}/`, location.href).href;
  const url = URL.createObjectURL(new Blob([MALLA_WORKER_SRC(WEB_IFC_BASE, local)], { type: 'text/javascript' }));
  worker = new Worker(url, { type: 'module', name: 'neteo-ifc-malla' });
  worker.onmessage = (ev) => {
    const p = pendientes.get(ev.data.id); if (!p) return;
    pendientes.delete(ev.data.id);
    ev.data.ok ? p.ok(ev.data) : p.ko(new Error(ev.data.error));
  };
  worker.onerror = (ev) => { for (const p of pendientes.values()) p.ko(new Error(ev.message || 'el Worker de malla IFC falló')); pendientes.clear(); };
  return worker;
}
function pedir(msg: Record<string, unknown>, transfer: Transferable[] = []): Promise<any> {
  const id = ++seq;
  return new Promise((ok, ko) => { pendientes.set(id, { ok, ko }); obtenerWorker().postMessage({ ...msg, id }, transfer); });
}
export async function precalentarMallaIfc(): Promise<number> { const t = performance.now(); await pedir({ tipo: 'iniciar' }); return performance.now() - t; }
export function cerrarWorkerMalla() { worker?.terminate(); worker = null; }

/** IFC (ArrayBuffer, se transfiere al Worker: queda vacío) → geometría lista para Three, agrupada por material, con instancias y anclajes. */
export async function mallaIfc(datos: ArrayBuffer, nombre = 'modelo.ifc'): Promise<MallaIfc> {
  const t = performance.now();
  if (datos.byteLength < 64 || !new TextDecoder().decode(datos.slice(0, 64)).includes('ISO-10303-21'))
    throw new Error(`${nombre} no parece un IFC en texto (STEP, ISO-10303-21).`);
  const r = await pedir({ tipo: 'mallar', datos, archivo: nombre }, [datos]);
  const m = r.malla as MallaIfc;
  m.ms.total = Math.round((performance.now() - t) * 10) / 10;
  if (!m.lotes.length && !m.instancias.length) throw new Error(`${nombre} no tiene geometría dibujable.`);
  return m;
}

// ---------------- Three ----------------
const ASPECTO: Record<TipoMalla, { rough: number; metal: number }> = {
  muro: { rough: 0.85, metal: 0 }, losa: { rough: 0.9, metal: 0 }, cubierta: { rough: 0.7, metal: 0.05 },
  ventana: { rough: 0.08, metal: 0.1 }, puerta: { rough: 0.6, metal: 0 }, otro: { rough: 0.8, metal: 0 },
};
function material(THREE: any, l: LoteMalla) {
  const [r, g, b, a] = l.color;
  const col = new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);
  const vidrio = a < 0.99;
  const asp = ASPECTO[vidrio ? 'ventana' : l.tipo];
  return new THREE.MeshStandardMaterial({
    color: col, roughness: asp.rough, metalness: asp.metal, side: THREE.DoubleSide,   // IFC trae winding inconsistente: doble cara
    transparent: vidrio, opacity: vidrio ? Math.max(0.25, a) : 1, depthWrite: !vidrio,
    polygonOffset: l.tipo === 'ventana' || vidrio, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
}
function geometria(THREE: any, l: LoteMalla) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(l.pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(l.nor, 3));
  g.setIndex(new THREE.BufferAttribute(l.idx, 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

export interface MallaThree { grupo: any; anclajes: AnclajesIfc; stats: { llamadas: number; triangulos: number; instancias: number; ms: number }; liberar(): void }
/** Grupo Three (Y arriba, metros, escala de unidad ya aplicada) con un MeshStandardMaterial por material y InstancedMesh por geometría repetida. */
export function construirMallaIfc(THREE: any, malla: MallaIfc, opc: { sombras?: boolean } = {}): MallaThree {
  const t = performance.now();
  const grupo = new THREE.Group(); grupo.name = `ifc:${malla.archivo}`;
  const liberables: any[] = [];
  let tri = 0, inst = 0, llamadas = 0;
  malla.lotes.forEach((l, i) => {
    const g = geometria(THREE, l), mat = material(THREE, l);
    const me = new THREE.Mesh(g, mat); me.name = `lote:${i}:${l.tipo}`; me.userData = { lote: i, tipo: l.tipo };
    me.castShadow = me.receiveShadow = !!opc.sombras; if (mat.transparent) me.renderOrder = 2;
    grupo.add(me); liberables.push(g, mat); tri += l.idx.length / 3; llamadas++;
  });
  malla.instancias.forEach((l, i) => {
    const g = geometria(THREE, l), mat = material(THREE, l);
    const im = new THREE.InstancedMesh(g, mat, l.n); im.name = `inst:${i}:${l.tipo}`; im.userData = { inst: i, tipo: l.tipo };
    im.instanceMatrix.array.set(l.matrices); im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
    im.castShadow = im.receiveShadow = !!opc.sombras; if (mat.transparent) im.renderOrder = 2;
    grupo.add(im); liberables.push(g, mat); tri += (l.idx.length / 3) * l.n; inst += l.n; llamadas++;
  });
  return {
    grupo, anclajes: malla.anclajes,
    stats: { llamadas, triangulos: tri, instancias: inst, ms: Math.round((malla.ms.total + performance.now() - t) * 10) / 10 },
    liberar() { for (const x of liberables) x.dispose(); },
  };
}

/** Elemento por GUID (para resaltar o anclar). */
export const elementoPorGuid = (malla: MallaIfc, guid: string) => malla.elementos.find((e) => e.guid === guid) ?? null;

/** Rellena con un color los triángulos de un elemento (copia de sus partes en una malla aparte, encima del original). */
export function resaltarElemento(THREE: any, malla: MallaIfc, el: ElementoMalla, color = 0xb48cff): any {
  const pos: number[] = []; const M = new THREE.Matrix4(); const v = new THREE.Vector3();
  for (const p of el.partes) {
    if ('lote' in p) { const l = malla.lotes[p.lote]; for (let k = p.inicio; k < p.inicio + p.cuenta; k++) { const j = l.idx[k] * 3; pos.push(l.pos[j], l.pos[j + 1], l.pos[j + 2]); } }
    else { const l = malla.instancias[p.inst]; M.fromArray(l.matrices, p.indice * 16);
      for (let k = 0; k < l.idx.length; k++) { const j = l.idx[k] * 3; v.set(l.pos[j], l.pos[j + 1], l.pos[j + 2]).applyMatrix4(M); pos.push(v.x, v.y, v.z); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const me = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  me.renderOrder = 3; me.name = `resalte:${el.guid}`;
  return me;
}

/**
 * Intervenciones NETEO sobre elementos reales: paneles verdes en las caras exteriores de los muros (separados 5 cm) y manto verde
 * (o paneles FV inclinados) sobre la losa de cubierta. Devuelve un Group con ≤ 3 llamadas de dibujo (instancias).
 */
export function intervencionesSobreAnclajes(THREE: any, anclajes: AnclajesIfc, opc: { fachadas: boolean; techo: boolean; techoTipo?: 'verde' | 'fv' }): any {
  const g = new THREE.Group(); g.name = 'neteo:intervenciones-ifc';
  const verde = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(0.36, 0.62, 0.27, THREE.SRGBColorSpace), roughness: 0.95, side: THREE.DoubleSide });
  if (opc.fachadas && anclajes.fachadas.length) {
    const caras = anclajes.fachadas.filter((c) => c.ancho > 0.6 && c.alto > 0.6);
    const plano = new THREE.PlaneGeometry(1, 1);
    const im = new THREE.InstancedMesh(plano, verde, caras.length); im.name = 'fachadas-verdes';
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), N = new THREE.Vector3(), P = new THREE.Vector3(), S = new THREE.Vector3();
    caras.forEach((c, i) => {
      N.set(c.normal[0], c.normal[1], c.normal[2]).normalize(); Q.setFromUnitVectors(Z, N);
      P.set(c.punto[0], c.punto[1], c.punto[2]).addScaledVector(N, 0.05);
      S.set(Math.max(0.1, c.ancho - 0.1), Math.max(0.1, c.alto - 0.1), 1);
      im.setMatrixAt(i, M.compose(P, Q, S));
    });
    im.userData = { guids: caras.map((c) => c.guid) }; im.computeBoundingSphere(); g.add(im);
  }
  if (opc.techo && anclajes.techos.length) {
    if ((opc.techoTipo ?? 'verde') === 'verde') {
      for (const t of anclajes.techos) {
        // manto sobre la cara superior real (sirve para losas planas y para cubiertas inclinadas)
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(t.superficie, 3)); geo.computeVertexNormals();
        const me = new THREE.Mesh(geo, verde); me.name = `techo-verde:${t.guid}`; me.userData = { guid: t.guid }; g.add(me);
      }
    } else {
      // Paneles FV 1,0 × 1,7 m inclinados 15° hacia el norte (−z), en grilla dentro del polígono con 0,6 m de borde
      const pos: [number, number, number][] = [];
      const dentro = (p: [number, number], r: [number, number][]) => { let s = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) s = !s; } return s; };
      const inclinados = anclajes.techos.filter((t) => t.pendiente_grados > 8);
      for (const t of inclinados) {   // cubierta inclinada: FV integrado, a ras de la cara superior
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(t.superficie, 3)); geo.computeVertexNormals();
        const me = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x1b2a4a, roughness: 0.25, metalness: 0.4, side: THREE.DoubleSide })); me.name = `techo-fv:${t.guid}`; g.add(me);
      }
      for (const t of anclajes.techos.filter((x) => x.pendiente_grados <= 8)) {
        const xs = t.poligono.map((q) => q[0]), zs = t.poligono.map((q) => q[1]);
        for (let x = Math.min(...xs) + 0.6; x < Math.max(...xs) - 0.6; x += 1.1)
          for (let z = Math.min(...zs) + 0.6; z < Math.max(...zs) - 0.6; z += 2.4) {
            const ok = [[0, 0], [-0.5, -0.9], [0.5, -0.9], [-0.5, 0.9], [0.5, 0.9]].every(([dx, dz]) => dentro([x + dx, z + dz], t.poligono));
            if (ok) pos.push([x, t.cota + 0.35, z]);
          }
      }
      const caja = new THREE.BoxGeometry(1.0, 0.04, 1.7);
      const fv = new THREE.MeshStandardMaterial({ color: 0x1b2a4a, roughness: 0.25, metalness: 0.4 });
      const im = new THREE.InstancedMesh(caja, fv, pos.length); im.name = 'techo-fv';
      const M = new THREE.Matrix4(), Q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -15 * Math.PI / 180), S = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3();
      pos.forEach((p, i) => im.setMatrixAt(i, M.compose(P.set(p[0], p[1], p[2]), Q, S)));
      im.computeBoundingSphere(); g.add(im);
    }
  }
  return g;
}
