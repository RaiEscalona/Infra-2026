// Escritor de GLB mínimo para las teselas de Santiago 3D (R3).
// - KHR_mesh_quantization: posiciones SHORT con escala/traslación en el nodo.
// - EXT_meshopt_compression: cada bufferView de vértices (modo ATTRIBUTES) e índices (modo TRIANGLES) va comprimido con el
//   codificador oficial de meshoptimizer; el búfer 1 es el "fallback" sin datos (así lo lee GLTFLoader de three).
// - EXT_mesh_features: _FEATURE_ID_0 por vértice (índice en extras.ids del nodo = ID estable de sector2050).
// - EXT_mesh_gpu_instancing: árboles y luminarias como instancias de un prototipo.
import { MeshoptEncoder } from 'meshoptimizer';

export const listo = MeshoptEncoder.ready;

const pad4 = (n) => (n + 3) & ~3;

/**
 * prims: [{ count, a: Uint8Array (stride 8: pos i16×3 + fid u16), b: Uint8Array (stride 8: fachada i16×2 + datos u8×4),
 *           c: Uint8Array (stride 4: cota u16, altura u16), idx: Uint16Array|Uint32Array, min:[3], max:[3], nFeat, nombre }]
 * nodo: { translation:[3], scale:number, extras }
 * inst: opcional [{ proto: { pos: Float32Array, col: Uint8Array (rgba), idx: Uint16Array }, T: Float32Array(n*3), S: Float32Array(n*3), nombre }]
 */
export function escribirGLB({ prims, nodo, inst = [] }) {
  const comp = [];            // trozos del búfer 0 (datos comprimidos + datos crudos de instancias)
  let off0 = 0, offF = 0;     // offsets en búfer 0 y en el fallback (búfer 1)
  const bufferViews = [], accessors = [], meshes = [], nodes = [];
  const push0 = (u8) => { const o = off0; comp.push(u8); const p = pad4(u8.byteLength) - u8.byteLength; if (p) comp.push(new Uint8Array(p)); off0 += pad4(u8.byteLength); return o; };

  function vistaComprimida(raw, stride, count, modo, target) {
    let enc;
    if (modo === 'ATTRIBUTES') enc = MeshoptEncoder.encodeVertexBuffer(raw, count, stride);
    else enc = MeshoptEncoder.encodeIndexBuffer(raw, count, stride);
    const o = push0(enc);
    const bv = {
      buffer: 1, byteOffset: offF, byteLength: raw.byteLength, target,
      extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: o, byteLength: enc.byteLength, byteStride: stride, count, mode: modo } },
    };
    if (modo === 'ATTRIBUTES') bv.byteStride = stride;
    offF += pad4(raw.byteLength);
    bufferViews.push(bv); return bufferViews.length - 1;
  }
  function vistaCruda(u8, stride, target) {
    const o = push0(u8);
    const bv = { buffer: 0, byteOffset: o, byteLength: u8.byteLength };
    if (stride) bv.byteStride = stride; if (target) bv.target = target;
    bufferViews.push(bv); return bufferViews.length - 1;
  }
  const acc = (o) => { accessors.push(o); return accessors.length - 1; };

  const primitivas = [];
  for (const p of prims) {
    if (!p.count) continue;
    const va = vistaComprimida(p.a, 8, p.count, 'ATTRIBUTES', 34962);
    const vb = vistaComprimida(p.b, 8, p.count, 'ATTRIBUTES', 34962);
    const vc = vistaComprimida(p.c, 4, p.count, 'ATTRIBUTES', 34962);
    const isz = p.idx.BYTES_PER_ELEMENT;
    const vi = vistaComprimida(new Uint8Array(p.idx.buffer, p.idx.byteOffset, p.idx.byteLength), isz, p.idx.length, 'TRIANGLES', 34963);
    const attributes = {
      POSITION: acc({ bufferView: va, byteOffset: 0, componentType: 5122, count: p.count, type: 'VEC3', min: p.min, max: p.max }),
      _FEATURE_ID_0: acc({ bufferView: va, byteOffset: 6, componentType: 5123, count: p.count, type: 'SCALAR' }),
      _FACHADA: acc({ bufferView: vb, byteOffset: 0, componentType: 5122, count: p.count, type: 'VEC2' }),
      _DATOS: acc({ bufferView: vb, byteOffset: 4, componentType: 5121, count: p.count, type: 'VEC4' }),
      _COTA: acc({ bufferView: vc, byteOffset: 0, componentType: 5123, count: p.count, type: 'VEC2' }),
    };
    const indices = acc({ bufferView: vi, byteOffset: 0, componentType: isz === 2 ? 5123 : 5125, count: p.idx.length, type: 'SCALAR' });
    primitivas.push({ attributes, indices, mode: 4, extensions: { EXT_mesh_features: { featureIds: [{ featureCount: Math.max(1, p.nFeat), attribute: 0, label: 'sector2050' }] } } });
  }
  const hijos = [];
  if (primitivas.length) {
    meshes.push({ name: 'ciudad', primitives: primitivas });
    nodes.push({ name: 'ciudad', mesh: meshes.length - 1, translation: nodo.translation, scale: [nodo.scale, nodo.scale, nodo.scale], extras: nodo.extras });
    hijos.push(nodes.length - 1);
  }
  let usaInst = false;
  for (const it of inst) {
    if (!it.T.length) continue;
    usaInst = true;
    const pr = it.proto;
    const vp = vistaCruda(new Uint8Array(pr.pos.buffer, pr.pos.byteOffset, pr.pos.byteLength), 12, 34962);
    const vcl = vistaCruda(pr.col, 4, 34962);
    const vix = vistaCruda(new Uint8Array(pr.idx.buffer, pr.idx.byteOffset, pr.idx.byteLength), 0, 34963);
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pr.pos.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], pr.pos[i + k]); mx[k] = Math.max(mx[k], pr.pos[i + k]); }
    const n = it.T.length / 3;
    const aP = acc({ bufferView: vp, componentType: 5126, count: pr.pos.length / 3, type: 'VEC3', min: mn, max: mx });
    const aC = acc({ bufferView: vcl, componentType: 5121, normalized: true, count: pr.col.length / 4, type: 'VEC4' });
    const aI = acc({ bufferView: vix, componentType: 5123, count: pr.idx.length, type: 'SCALAR' });
    const aT = acc({ bufferView: vistaCruda(new Uint8Array(it.T.buffer, it.T.byteOffset, it.T.byteLength), 0), componentType: 5126, count: n, type: 'VEC3' });
    const aS = acc({ bufferView: vistaCruda(new Uint8Array(it.S.buffer, it.S.byteOffset, it.S.byteLength), 0), componentType: 5126, count: n, type: 'VEC3' });
    meshes.push({ name: it.nombre, primitives: [{ attributes: { POSITION: aP, COLOR_0: aC }, indices: aI, mode: 4 }] });
    nodes.push({ name: it.nombre, mesh: meshes.length - 1, translation: nodo.translation, extensions: { EXT_mesh_gpu_instancing: { attributes: { TRANSLATION: aT, SCALE: aS } } } });
    hijos.push(nodes.length - 1);
  }
  const usadas = ['KHR_mesh_quantization', 'EXT_meshopt_compression', 'EXT_mesh_features'];
  const req = ['KHR_mesh_quantization', 'EXT_meshopt_compression'];
  if (usaInst) { usadas.push('EXT_mesh_gpu_instancing'); req.push('EXT_mesh_gpu_instancing'); }
  const json = {
    asset: { version: '2.0', generator: 'infra-futuro R3 tiles3d/0.1', copyright: 'Overture Maps / OpenStreetMap (ODbL), sector2050' },
    extensionsUsed: usadas, extensionsRequired: req,
    scene: 0, scenes: [{ nodes: hijos }], nodes, meshes, accessors, bufferViews,
    buffers: [{ byteLength: off0 }, { byteLength: Math.max(4, offF), extensions: { EXT_meshopt_compression: { fallback: true } } }],
  };
  let js = Buffer.from(JSON.stringify(json));
  const jpad = pad4(js.length) - js.length; if (jpad) js = Buffer.concat([js, Buffer.alloc(jpad, 0x20)]);
  const bin = Buffer.concat(comp.map((u) => Buffer.from(u.buffer, u.byteOffset, u.byteLength)));
  const total = 12 + 8 + js.length + 8 + bin.length;
  const h = Buffer.alloc(12); h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(total, 8);
  const cj = Buffer.alloc(8); cj.writeUInt32LE(js.length, 0); cj.writeUInt32LE(0x4e4f534a, 4);
  const cb = Buffer.alloc(8); cb.writeUInt32LE(bin.length, 0); cb.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([h, cj, js, cb, bin]);
}

/** Reordena vértices para caché/fetch (mejor compresión). Devuelve arrays nuevos. */
export function reordenar(count, idx, a, b, c) {
  const idx32 = idx instanceof Uint32Array ? idx : new Uint32Array(idx);
  const [remap, unicos] = MeshoptEncoder.reorderMesh(idx32, true, true);
  const A = new Uint8Array(unicos * 8), B = new Uint8Array(unicos * 8), C = new Uint8Array(unicos * 4);
  for (let i = 0; i < count; i++) {
    const j = remap[i]; if (j === 0xffffffff) continue;
    A.set(a.subarray(i * 8, i * 8 + 8), j * 8); B.set(b.subarray(i * 8, i * 8 + 8), j * 8); C.set(c.subarray(i * 4, i * 4 + 4), j * 4);
  }
  const out = unicos <= 65535 ? Uint16Array.from(idx32) : idx32;
  return { count: unicos, idx: out, a: A, b: B, c: C };
}
