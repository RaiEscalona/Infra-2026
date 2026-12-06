// NETEO · V2 (agente D · 3D). Constructor COMPARTIDO de techos, fachadas y fantasmas (mapa y inmersión, PLAN §5).
// Firma: instancias(THREE, escena, aMundo) → { objetos, ponerT(t), ponerVariante(v) } (+ ponerMes, ponerMostrar, liberar).
//
// Qué dibuja (≈ 6 llamadas de dibujo en total):
//  - Fantasma de des-construcción de los edificios intervenidos (fase `desconstruir`): alambre lila que sube 0,5 m y se disuelve.
//  - Losas de techo (fase `techos`): verde extensivo y biosolar (sustrato con borde de gravilla), techo frío (membrana blanca);
//    aparecen con un barrido desde el borde.
//  - Paneles FV en filas mirando al norte, inclinados 20° (techo_solar_fv), y elevados 0,6 m sobre la capa verde en biosolar;
//    se despliegan fila a fila.
//  - Fachadas (fase `fachadas`): jardineras de acero corten u hormigón claro por piso con lamas verticales de madera
//    (brise_jardinera), muro vivo con bordes irregulares (fachada_verde) y cables de acero con trepadoras en bandas
//    (enredadera_cables), que suben piso por piso. Materiales y colores de data/neteo/intervenciones.json (forma_3d.materiales).
// Las plantas de techos y jardineras las pone vegetacion.ts (mismas siluetas, misma llamada de dibujo).
import type { EscenaNeteo, P } from './motor/tipos';
import { uniformesAnim, parchear, materialMuro, materialFantasma } from './shaders';
import { limpiarAnillo, centroide, desplazar, dentro, areaFirmada, marcoFachada, nivelesJardinera, tiemposFases, rng, TECHO_VERDE, parcheTecho, maceterosTecho, zBase, type AMundo, type Instancias } from './vegetacion';

const MAT = { corten: '#8a4b2a', hormigon: '#c9c4bb', madera: '#9c7a54', cable: '#b9bec4', fv: '#1d2a3a', sustrato: '#6b5440', gravilla: '#a39b8b', membrana: '#e9e0cf', pretil: '#d6cdbd', sedum: '#7f8350' };

export function instancias(THREE: any, escena: EscenaNeteo, aMundo: AMundo, opciones: { mes?: number; fantasmas?: boolean } = {}): Instancias {
  const u = uniformesAnim(); const F = tiemposFases(escena); const R = rng(4211);
  const objetos: any[] = []; let tris = 0;
  const o = new THREE.Object3D();
  const pie = (anillo: P[]) => { const c = centroide(anillo); return aMundo(c[0], c[1])[1]; };
  const cajas: { pos: number[]; rotY: number; esc: number[]; col: string; t0: number; d: number }[] = [];

  // ---------------- fantasmas ----------------
  const objetivos = new Set(escena.animacion?.fases.find((f) => f.fase === 'desconstruir')?.objetivos
    ?? escena.edificios.filter((e) => e.intervenciones?.length).map((e) => e.id));
  if (opciones.fantasmas !== false && objetivos.size) {
    const p: number[] = [], uv: number[] = [], nac: number[] = [];
    let k = 0;
    for (const e of escena.edificios) {
      if (!objetivos.has(e.id)) continue;
      const a = desplazar(limpiarAnillo(e.huella[0]), 0.35); if (a.length < 3) continue;
      const Y0 = pie(a) - 0.2; const h = e.altura_m + 0.4; const t0 = F.desconstruir.t0 + (k++ % 6) * 0.12; const d = F.desconstruir.dur;
      const W = a.map((q) => aMundo(q[0], q[1])); let acum = 0;
      for (let i = 0; i < a.length; i++) {
        const A = W[i], B = W[(i + 1) % a.length]; const L = Math.hypot(B[0] - A[0], B[2] - A[2]);
        const v = [[A, acum, 0], [B, acum + L, 0], [B, acum + L, h], [A, acum, 0], [B, acum + L, h], [A, acum, h]] as const;
        for (const [Q, uu, vv] of v) { p.push(Q[0], Y0 + vv, Q[2]); uv.push(uu, vv); nac.push(t0, d); }
        acum += L;
      }
      const tri = THREE.ShapeUtils.triangulateShape(a.map((q) => new THREE.Vector2(q[0], q[1])), []);
      for (const t of tri) for (const i of t) { p.push(W[i][0], Y0 + h, W[i][2]); uv.push(W[i][0], W[i][2]); nac.push(t0, d); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aUV', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aNac', new THREE.Float32BufferAttribute(nac, 2));
    const m = new THREE.Mesh(g, materialFantasma(THREE, u)); m.frustumCulled = false; m.renderOrder = 5; m.name = 'neteo-fantasmas';
    objetos.push(m); tris += p.length / 9;
  }

  // ---------------- losas de techo ----------------
  {
    const p: number[] = [], c: number[] = [], nac: number[] = [], barr: number[] = [], tip: number[] = [];
    const losa = (a: P[], Y: number, col: string, t0: number, d: number, var0 = 0.12) => {
      if (a.length < 3) return; const C = new THREE.Color(col);
      let minx = Infinity, maxx = -Infinity; for (const q of a) { minx = Math.min(minx, q[0]); maxx = Math.max(maxx, q[0]); }
      const tri = THREE.ShapeUtils.triangulateShape(a.map((q) => new THREE.Vector2(q[0], q[1])), []);
      for (const t of tri) for (const i of t) {
        const q = a[i]; const W = aMundo(q[0], q[1]); p.push(W[0], Y, W[2]);
        const v = 1 - var0 / 2 + var0 * R(); c.push(C.r * v, C.g * v, C.b * v); nac.push(t0, d); tip.push(col === MAT.membrana ? 1 : 0); barr.push((q[0] - minx) / Math.max(1, maxx - minx));
      }
    };
    let k = 0;
    for (const e of escena.edificios) {
      const tipo = e.techo?.tipo ?? 'plano'; if (tipo === 'plano') continue;
      const anillo = limpiarAnillo(e.huella[0]); const a = desplazar(anillo, -0.25); const Yt = pie(a) + e.altura_m;
      const t0 = F.techos.t0 + (k++ % 5) * 0.25; const d = F.techos.dur * 0.6;
      // pretil de hormigón claro en todo techo intervenido (lee como cubierta habitada, no como caja)
      const W = anillo.map((q) => aMundo(q[0], q[1]));
      for (let i = 0; i < W.length; i++) {
        const A = W[i], B = W[(i + 1) % W.length]; const dx = B[0] - A[0], dz = B[2] - A[2]; const L = Math.hypot(dx, dz); if (L < 0.6) continue;
        cajas.push({ pos: [(A[0] + B[0]) / 2, Yt, (A[2] + B[2]) / 2], rotY: Math.atan2(-dz, dx), esc: [L + 0.18, 0.55, 0.2], col: MAT.pretil, t0: t0 - 0.2, d: 0.4 });
      }
      if (tipo === 'solar_pv' || tipo === 'techo_solar_fv') continue;
      if (tipo === 'techo_frio' || tipo === 'techo_frio_alto_albedo') { losa(a, Yt + 0.06, MAT.membrana, t0, d, 0.06); continue; }
      const parche = parcheTecho(e);
      losa(desplazar(parche, 0.45), Yt + 0.05, MAT.gravilla, t0, d, 0.1);
      losa(parche, Yt + 0.09, TECHO_VERDE.has(tipo) ? (tipo === 'biosolar' ? '#77784a' : MAT.sedum) : MAT.gravilla, t0 + 0.15, d, 0.3);
      for (const q of maceterosTecho(e)) { const Q = aMundo(q[0], q[1]); cajas.push({ pos: [Q[0], Yt + 0.05, Q[2]], rotY: 0.3, esc: [1.5, 0.7, 1.5], col: MAT.corten, t0: F.techos.t0 + F.techos.dur * 0.7, d: 0.4 }); }
    }
    if (p.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      g.setAttribute('aNac', new THREE.Float32BufferAttribute(nac, 2)); g.setAttribute('aBarr', new THREE.Float32BufferAttribute(barr, 1)); g.setAttribute('aTipo', new THREE.Float32BufferAttribute(tip, 1));
      const n = new Float32Array(p.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
      const mat = parchear(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), u, { modo: 'barrido' });
      mat.polygonOffset = true; mat.polygonOffsetFactor = -2; mat.polygonOffsetUnits = -2;
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.name = 'neteo-techos'; objetos.push(m); tris += p.length / 9;
    }
  }

  // ---------------- paneles FV ----------------
  {
    const pan: { X: number; Y: number; Z: number; t0: number; ancho: number }[] = [];
    let k = 0;
    for (const e of escena.edificios) {
      const tipo = e.techo?.tipo ?? 'plano'; if (tipo !== 'solar_pv' && tipo !== 'techo_solar_fv' && tipo !== 'biosolar') continue;
      const a = desplazar(limpiarAnillo(e.huella[0]), -1.0); if (a.length < 3) continue;
      const bio = tipo === 'biosolar'; const Yt = pie(a) + e.altura_m + (bio ? 0.65 : 0.35);
      const paso = bio ? 4.0 : 2.1; const ancho = 1.72;
      const area = e.techo?.area_m2 ?? Math.abs(areaFirmada(a)) * (e.techo?.fraccion ?? 0.6);
      const maxN = Math.max(1, Math.round((e.techo?.kwp ? e.techo.kwp * 5.6 : area * (bio ? 0.45 : 0.75)) / 1.7));
      let miny = Infinity, maxy = -Infinity, minx = Infinity, maxx = -Infinity;
      for (const q of a) { minx = Math.min(minx, q[0]); maxx = Math.max(maxx, q[0]); miny = Math.min(miny, q[1]); maxy = Math.max(maxy, q[1]); }
      const t0e = F.techos.t0 + 0.6 + (k++ % 4) * 0.2; const filas = Math.max(1, Math.floor((maxy - miny) / paso)); let n = 0;
      for (let y = maxy - 0.8, fila = 0; y > miny + 0.3 && n < maxN; y -= paso, fila++) {     // de norte a sur, fila a fila
        for (let x = minx + 0.9; x < maxx - 0.9 && n < maxN; x += ancho + 0.04) {
          const esq: P[] = [[x - 0.86, y - 0.5], [x + 0.86, y - 0.5], [x - 0.86, y + 0.5], [x + 0.86, y + 0.5]];
          if (!esq.every((q) => dentro(q, a))) continue;
          const W = aMundo(x, y); pan.push({ X: W[0], Y: Yt, Z: W[2], t0: t0e + (fila / filas) * F.techos.dur * 0.7, ancho }); n++;
        }
      }
    }
    if (pan.length) {
      const g = new THREE.BoxGeometry(1.7, 0.05, 1.0);
      const mat = parchear(new THREE.MeshLambertMaterial({ color: MAT.fv, emissive: new THREE.Color('#0b1626') }), u, { modo: 'escala' });
      const m = new THREE.InstancedMesh(g, mat, pan.length); const nac = new Float32Array(pan.length * 2);
      pan.forEach((q, i) => { o.position.set(q.X, q.Y, q.Z); o.rotation.set(-20 * Math.PI / 180, 0, 0); o.scale.set(1, 1, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); nac[i * 2] = q.t0; nac[i * 2 + 1] = 0.45; });
      g.setAttribute('aNac', new THREE.InstancedBufferAttribute(nac, 2)); m.frustumCulled = false; m.name = 'neteo-fv';
      objetos.push(m); tris += 12 * pan.length;
    }
  }

  // ---------------- fachadas: cajas (jardineras, lamas, cables) y muros vivos ----------------
  const mp: number[] = [], mn: number[] = [], muv: number[] = [], mnac: number[] = [], mmuro: number[] = [];
  let kf = 0;
  for (const e of escena.edificios) for (const f of e.fachadas) {
    const M = marcoFachada(e, f, aMundo); const rotY = Math.atan2(M.t[0], M.t[2]) - Math.PI / 2;
    const at = (s: number, off: number, z: number) => [M.W0[0] + M.t[0] * s + M.n[0] * off, M.Y0 + z, M.W0[2] + M.t[2] * s + M.n[2] * off];
    const zb = zBase(f); const alt = Math.max(1, f.z_hasta - zb); const t0f = F.fachadas.t0 + (kf++ % 5) * 0.15; const df = F.fachadas.dur * 0.8;
    const tiempo = (z: number) => t0f + ((z - zb) / alt) * df;
    const material = kf % 2 ? MAT.corten : MAT.hormigon;
    if (f.tipo === 'brise_jardinera' || f.tipo === 'fachada_jardineras_balcon') {
      for (const z of nivelesJardinera(f)) {
        cajas.push({ pos: at(M.L / 2, 0.32, z), rotY, esc: [M.L - 0.3, 0.48, 0.6], col: material, t0: tiempo(z), d: 0.35 });
        if (f.tipo === 'brise_jardinera') for (let s = 0.6; s < M.L - 0.3; s += 1.4) {
          cajas.push({ pos: at(s, 0.78, z + 0.48), rotY, esc: [0.09, 2.5, 0.42], col: MAT.madera, t0: tiempo(z) + 0.15, d: 0.4 });
        }
      }
    } else if (f.tipo === 'fachada_verde' || f.tipo === 'enredadera_cables' || f.tipo.startsWith('fachada_')) {
      const cables = f.tipo === 'enredadera_cables';
      const s0 = 0.3, s1 = M.L - 0.3; const off = cables ? 0.2 : 0.14;
      const A0 = at(s0, off, zb), A1 = at(s1, off, zb), B1 = at(s1, off, f.z_hasta), B0 = at(s0, off, f.z_hasta);
      const sem = (kf * 7.31) % 50;
      for (const [Q, uu, vv] of [[A0, 0, zb], [A1, s1 - s0, zb], [B1, s1 - s0, f.z_hasta], [A0, 0, zb], [B1, s1 - s0, f.z_hasta], [B0, 0, f.z_hasta]] as const) {
        mp.push(Q[0], Q[1], Q[2]); mn.push(M.n[0], 0, M.n[2]); muv.push(uu, vv); mnac.push(t0f + 0.2, df); mmuro.push(zb, f.z_hasta, cables ? 1 : 0, sem);
      }
      if (cables) {
        for (let s = 0.45; s < M.L - 0.3; s += 0.45) cajas.push({ pos: at(s, 0.16, zb), rotY, esc: [0.04, alt, 0.04], col: MAT.cable, t0: t0f, d: 0.6 });
        cajas.push({ pos: at(M.L / 2, 0.45, Math.max(0, zb - 0.3)), rotY, esc: [M.L - 0.4, 0.5, 0.7], col: MAT.corten, t0: t0f, d: 0.3 });
      } else {
        // marco de corten del muro vivo (contraste: estructura recta, vegetación libre)
        cajas.push({ pos: at(M.L / 2, 0.1, f.z_desde - 0.12), rotY, esc: [M.L - 0.4, 0.12, 0.3], col: MAT.corten, t0: t0f, d: 0.3 });
        cajas.push({ pos: at(M.L / 2, 0.1, f.z_hasta), rotY, esc: [M.L - 0.4, 0.12, 0.3], col: MAT.corten, t0: t0f + df, d: 0.3 });
      }
    }
  }
  if (cajas.length) {
    const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0);
    const mat = parchear(new THREE.MeshLambertMaterial({ color: 0xffffff }), u, { modo: 'ejeY' });
    const m = new THREE.InstancedMesh(g, mat, cajas.length); const nac = new Float32Array(cajas.length * 2);
    cajas.forEach((q, i) => {
      o.position.set(q.pos[0], q.pos[1], q.pos[2]); o.rotation.set(0, q.rotY, 0); o.scale.set(q.esc[0], q.esc[1], q.esc[2]); o.updateMatrix();
      m.setMatrixAt(i, o.matrix); m.setColorAt(i, new THREE.Color(q.col).multiplyScalar(0.92 + R() * 0.12)); nac[i * 2] = q.t0; nac[i * 2 + 1] = q.d;
    });
    g.setAttribute('aNac', new THREE.InstancedBufferAttribute(nac, 2)); m.frustumCulled = false; m.name = 'neteo-fachadas-cajas';
    objetos.push(m); tris += 12 * cajas.length;
  }
  let matMuro: any = null;
  if (mp.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(mp, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(mn, 3));
    g.setAttribute('aUV', new THREE.Float32BufferAttribute(muv, 2)); g.setAttribute('aNac', new THREE.Float32BufferAttribute(mnac, 2)); g.setAttribute('aMuro', new THREE.Float32BufferAttribute(mmuro, 4));
    matMuro = materialMuro(THREE, u); const m = new THREE.Mesh(g, matMuro); m.frustumCulled = false; m.name = 'neteo-muros-vivos';
    objetos.push(m); tris += mp.length / 9;
  }

  const ponerMes = (mes: number) => {
    if (!matMuro) return; const U = matMuro.uniforms;
    const primavera = mes >= 9 && mes <= 12, otono = mes >= 3 && mes <= 5, invierno = mes >= 6 && mes <= 8;
    U.uFlorA.value = primavera ? 1 : mes <= 2 ? 0.6 : 0;
    U.uFlor.value.set(mes >= 11 || mes <= 2 ? '#e0662a' : '#c2378b');          // soldadito (naranja) / pata de guanaco (magenta)
    U.uV3.value.set(otono ? '#a63d2a' : primavera ? '#a8c070' : '#9db36a');      // parra virgen enrojece en otoño
    U.uV1.value.set(invierno ? '#34492b' : '#3f5a32');
  };
  ponerMes(opciones.mes ?? 1);

  return {
    objetos, uniformes: u, duracion: F.duracion,
    ponerT: (t) => { u.uT.value = t; },
    ponerMostrar: (f) => { u.uMostrar.value = f; },
    ponerVariante: (v) => { u.uMostrar.value = v === 'B' ? 1 : 0; },
    ponerMes,
    ponerRealce: (f: number) => { u.uRealce.value = f; },
    liberar: () => { for (const ob of objetos) { ob.geometry?.dispose(); ob.material?.dispose(); } },
    stats: { instancias: cajas.length, mallas: objetos.length, triangulos: Math.round(tris) },
  };
}
