// .zip mínimo sin compresión (método «store»), para descargar el proyecto sin dependencias.
const T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc = (b: Uint8Array) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function zip(archivos: { nombre: string; datos: Uint8Array | string }[]): Blob {
  const enc = new TextEncoder(), partes: any[] = [], centro: any[] = []; let off = 0;
  for (const a of archivos) {
    const d = typeof a.datos === 'string' ? enc.encode(a.datos) : a.datos, n = enc.encode(a.nombre), c = crc(d);
    const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint32(14, c, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, n.length, true);
    partes.push(h.buffer, n, d);
    const cd = new DataView(new ArrayBuffer(46)); cd.setUint32(0, 0x02014b50, true); cd.setUint16(4, 20, true); cd.setUint16(6, 20, true); cd.setUint16(8, 0x0800, true); cd.setUint32(16, c, true); cd.setUint32(20, d.length, true); cd.setUint32(24, d.length, true); cd.setUint16(28, n.length, true); cd.setUint32(42, off, true);
    const u = new Uint8Array(46 + n.length); u.set(new Uint8Array(cd.buffer)); u.set(n, 46); centro.push(u);
    off += 30 + n.length + d.length;
  }
  const tam = centro.reduce((s, u) => s + u.length, 0), fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, archivos.length, true); fin.setUint16(10, archivos.length, true); fin.setUint32(12, tam, true); fin.setUint32(16, off, true);
  return new Blob([...partes, ...centro, fin.buffer] as any, { type: "application/zip" });
}
/** Escena «después» como OBJ (mallas e instancias en coordenadas del mundo), para abrir en Blender, Rhino o SketchUp. */
export function obj(THREE: any, escena: any): string {
  const L: string[] = ['# Zero Extra Budget · modelo propuesto (después)'], v = new THREE.Vector3(), M = new THREE.Matrix4(), W = new THREE.Matrix4(); let base = 1;
  escena.updateMatrixWorld(true);
  escena.traverse((o: any) => {
    if (!o.isMesh || !o.geometry?.attributes?.position || o.userData?.vecino) return;
    const pos = o.geometry.attributes.position, idx = o.geometry.index, n = o.isInstancedMesh ? o.count : 1;
    for (let k = 0; k < n; k++) {
      W.copy(o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(k, M); W.multiply(M); }
      L.push(`o ${o.name || o.type}_${k}`);
      for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(W); L.push(`v ${v.x.toFixed(3)} ${v.y.toFixed(3)} ${v.z.toFixed(3)}`); }
      const nt = idx ? idx.count : pos.count;
      for (let i = 0; i < nt; i += 3) { const a = idx ? idx.getX(i) : i, b = idx ? idx.getX(i + 1) : i + 1, c = idx ? idx.getX(i + 2) : i + 2; L.push(`f ${a + base} ${b + base} ${c + base}`); }
      base += pos.count;
    }
  });
  return L.join('\n');
}
