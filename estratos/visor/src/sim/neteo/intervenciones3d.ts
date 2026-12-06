// NETEO · 3D de las intervenciones de edificio del plan (motor/plan_edificio.ts) que no dibujan fachadas.ts ni vegetacion.ts.
// MV las dejó como cajas simples; FIN las reemplazó por piezas que se entienden sin leer nada:
//  - vidrio nuevo (termopanel / low-e): bandas de ventana por piso con marcos, vidrio reflectante verde-azulado;
//  - EIFS: antepechos de revoque claro con textura (ruido) y canterías por piso, 8 cm por fuera del muro;
//  - BIPV en la cara norte: paneles azul oscuro con marco en cada antepecho;
//  - aleros (cara norte) y toldos de lona a rayas sobre cada ventana;
//  - a nivel de calle: bicicleteros en U, rampa con pasamanos, jardín de lluvia hundido con plantas y solera;
//  - estanque de lluvia con bajada desde el techo;
//  - ampliación en altura: un piso de madera con la forma de la huella (tablas verticales y ventanas), nunca un bloque verde.
// Todo va al ras del techo calibrado (la escena llega ya calibrada desde capa3d.ts → calibrar.ts). Mundo de Three: Y arriba,
// X ≈ este, Z ≈ −norte, en metros.
import { aMundoDemo, limpiarDemo } from './fachadas';
import type { EscenaNeteo, P } from './motor/tipos';
import type { AMundo, Instancias } from './vegetacion';
import { limpiarAnillo, desplazar, dentro } from './vegetacion';

const COL: Record<string, number> = { estanque: 0x5b7f95, acero: 0x8d969e, colector: 0x1f3a5f, agua: 0x4fa3d9, huerto: 0x6f9a3a, madera: 0xb07f4f, maderaOsc: 0x7a5434,
  bipv: 0x142544, marco: 0xc9ced4, vidrio: 0x3f6f7a, lowe: 0x2f6a68, piel: 0xf1ebe0, lamas: 0xc9c2b4, toldo: 0xd9833b, toldoB: 0xf3efe6, rampa: 0xc9c3b8,
  tierra: 0x5a4632, planta: 0x4f7f34, solera: 0xbdb7ad, caja: 0xd8d8d8, equipo: 0x7d8790, ventilador: 0x1d2126, zocalo: 0xf2c879, alero: 0xe4e1da };

/** Textura de revoque (ruido fino) para la piel EIFS. */
function texRevoque(THREE: any): any {
  try {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
    g.fillStyle = '#f1ebe0'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 2600; i++) { const v = 205 + Math.floor(Math.random() * 45); g.fillStyle = `rgba(${v},${v - 6},${v - 16},0.55)`; g.fillRect(Math.random() * 128, Math.random() * 128, 1.5, 1.5); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1); return t;
  } catch { return null; }
}
/** Textura de tablas verticales de madera para la ampliación. */
function texMadera(THREE: any): any {
  try {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d')!;
    for (let x = 0; x < 128; x += 8) { const v = Math.floor(Math.random() * 22); g.fillStyle = `rgb(${176 - v},${127 - v},${79 - v})`; g.fillRect(x, 0, 8, 64); g.fillStyle = 'rgba(60,38,20,0.55)'; g.fillRect(x, 0, 1, 64); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  } catch { return null; }
}

export function instancias(THREE: any, escena: EscenaNeteo, aMundo0: AMundo): Instancias {
  const aMundo = aMundoDemo(escena, aMundo0);   // DEMO: despegado de la malla real (ver fachadas.ts)
  const objetos: any[] = []; const mats = new Map<string, any>(); const geos: any[] = []; const texs: any[] = [];
  const mat = (k: string, op = 1) => {
    const id = k + op; let m = mats.get(id); if (m) return m;
    const vid = k === 'vidrio' || k === 'lowe' || k === 'agua';
    m = new THREE.MeshStandardMaterial({ color: COL[k] ?? 0xcccccc, roughness: vid ? 0.08 : k === 'bipv' ? 0.25 : 0.8, metalness: vid ? 0.55 : k === 'acero' || k === 'colector' || k === 'bipv' || k === 'marco' ? 0.55 : 0.04, transparent: op < 1, opacity: op });
    if (k === 'piel') { const t = texRevoque(THREE); if (t) { texs.push(t); m.map = t; } }
    if (k === 'madera') { const t = texMadera(THREE); if (t) { texs.push(t); m.map = t; } }
    mats.set(id, m); return m;
  };
  const grupo = new THREE.Group(); grupo.name = 'neteo-intervenciones-edificio'; objetos.push(grupo);
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0); geos.push(box);   // base en y = 0
  /** Caja en coordenadas de mundo: base en Y, ancho w a lo largo de rotY, alto h, fondo d. */
  // las cajas se acumulan por material y al final van como InstancedMesh (una torre con vidrio nuevo son miles de piezas)
  const lotes = new Map<string, any[]>();
  const cajaW = (k: string, X: number, Y: number, Z: number, w: number, h: number, d: number, rotY = 0, rotX = 0, op = 1) => {
    const m = new THREE.Object3D(); m.scale.set(w, h, d); m.position.set(X, Y, Z); m.rotation.set(0, rotY, 0); if (rotX) { m.rotateX(rotX); }
    const id = k + '|' + op; let l = lotes.get(id); if (!l) { l = []; lotes.set(id, l); } l.push(m); return m;
  };
  const cajaL = (k: string, x: number, y: number, z: number, w: number, h: number, d: number, rotY = 0) => { const [X, Y, Z] = aMundo(x, y); return cajaW(k, X, Y + z, Z, w, h, d, rotY); };

  for (const e of escena.edificios ?? []) {
    if (!e.foco) continue; const H = e.altura_m; const r0 = e.huella?.[0] ?? []; if (r0.length < 3) continue;
    const r = limpiarAnillo(r0); if (r.length < 3) continue;
    let cx = 0, cy = 0; for (const v of r) { cx += v[0]; cy += v[1]; } cx /= r.length; cy /= r.length;
    const C = aMundo(cx, cy);
    // Jean (BIM): en huellas en L o en U el centro de la caja cae en el patio y los equipos quedaban flotando. Todo lo que va sobre
    // el techo se ajusta al punto libre más cercano dentro de la huella retranqueada 1,2 m.
    const rIn = (() => { const a = desplazar(r, -1.2); return a.length >= 3 ? a : r; })();
    const libres: P[] = []; { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const v of rIn) { x0 = Math.min(x0, v[0]); x1 = Math.max(x1, v[0]); y0 = Math.min(y0, v[1]); y1 = Math.max(y1, v[1]); }
      const paso = Math.max(0.8, Math.sqrt(((x1 - x0) * (y1 - y0)) / 900)); for (let x = x0; x <= x1; x += paso) for (let y = y0; y <= y1; y += paso) if (dentro([x, y], rIn)) libres.push([x, y]); }
    const enTecho = (x: number, y: number): P => { if (!libres.length || dentro([x, y], rIn)) return [x, y]; let b = libres[0], d = Infinity; for (const q of libres) { const dd = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (dd < d) { d = dd; b = q; } } return b; };
    const pisos = Math.max(1, Math.round((e as any).pisos ?? H / 3)); const hp = H / pisos;
    // aristas en mundo, con normal hacia afuera (lejos del centroide) y orientación N/E/S/O
    type Ar = { A: number[]; B: number[]; L: number; ux: number; uz: number; nx: number; nz: number; rotY: number; o: string; a: P; b: P };
    const aristas: Ar[] = [];
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length]; const A = aMundo(a[0], a[1]), B = aMundo(b[0], b[1]);
      const dx = B[0] - A[0], dz = B[2] - A[2]; const L = Math.hypot(dx, dz); if (L < 2) continue;
      const ux = dx / L, uz = dz / L; let nx = -uz, nz = ux; const mx = (A[0] + B[0]) / 2, mz = (A[2] + B[2]) / 2;
      if (nx * (mx - C[0]) + nz * (mz - C[2]) < 0) { nx = -nx; nz = -nz; }
      // en mundo el norte es −Z: ángulo de la normal desde el norte, en sentido horario
      const ang = (Math.atan2(nx, -nz) * 180) / Math.PI; const o = ang > -45 && ang <= 45 ? 'N' : ang > 45 && ang <= 135 ? 'E' : ang < -45 && ang >= -135 ? 'O' : 'S';
      aristas.push({ A, B, L, ux, uz, nx, nz, rotY: Math.atan2(-dz, dx), o, a, b });
    }
    if (!aristas.length) continue;
    const deCara = (c?: string) => { const s = c ? aristas.filter((q) => q.o === c) : aristas; return s.length ? s : [...aristas].sort((p, q) => q.L - p.L).slice(0, 1); };
    const larga = (c?: string) => deCara(c).reduce((p, q) => (q.L > p.L ? q : p));
    /** Punto en mundo sobre la arista `q`: s ∈ [0,1] a lo largo, `off` m hacia afuera, `y` m sobre el pie de la arista. */
    const en = (q: Ar, s: number, off: number): [number, number, number] => [q.A[0] + (q.B[0] - q.A[0]) * s + q.nx * off, q.A[1] + (q.B[1] - q.A[1]) * s, q.A[2] + (q.B[2] - q.A[2]) * s + q.nz * off];
    /** Ventanas por piso a lo largo de una arista: [s0, s1] en fracción y el ancho de cada vano. */
    const vanos = (q: Ar) => { const n = Math.max(1, Math.floor(q.L / 2.6)); return Array.from({ length: n }, (_, i) => (i + 0.5) / n).map((s) => ({ s, w: Math.min(1.9, (q.L / n) * 0.72) })); };
    const zIni = (it: any) => Math.max(0, it.z?.[0] ?? 3); const zFin = (it: any) => Math.min(H, it.z?.[1] ?? H);

    for (const it of (e.intervenciones ?? []) as any[]) {
      if (!it.plan_id) continue;
      switch (it.plan_id) {
        case 'agua_cosecha_lluvia': {
          // estanque cilíndrico al pie de la fachada, con tapa y una bajada de agua desde el techo (se entiende: lluvia del techo → estanque)
          const q = larga(it.cara); const [X, Y, Z] = en(q, 0.82, 1.5); const R = Math.min(1.4, Math.max(0.8, Math.sqrt((it.cantidad ?? 5) / 2.2 / Math.PI)));
          const g = new THREE.CylinderGeometry(R, R, 2.2, 28, 4); geos.push(g); const m = new THREE.Mesh(g, mat('estanque')); m.position.set(X, Y + 1.1, Z); grupo.add(m);
          const tapa = new THREE.CylinderGeometry(R * 1.03, R * 1.03, 0.12, 28); geos.push(tapa); const mt = new THREE.Mesh(tapa, mat('marco')); mt.position.set(X, Y + 2.26, Z); grupo.add(mt);
          for (const hz of [0.55, 1.1, 1.65]) { const g2 = new THREE.TorusGeometry(R * 1.01, 0.03, 6, 28); geos.push(g2); const t = new THREE.Mesh(g2, mat('marco')); t.rotation.x = Math.PI / 2; t.position.set(X, Y + hz, Z); grupo.add(t); }
          const [Xb, Yb, Zb] = en(q, 0.82, 0.12); const bajada = new THREE.CylinderGeometry(0.06, 0.06, Math.max(1, H - 2.2), 8); geos.push(bajada);
          const mb = new THREE.Mesh(bajada, mat('acero')); mb.position.set(Xb, Yb + 2.2 + (H - 2.2) / 2, Zb); grupo.add(mb);
          cajaW('acero', (Xb + X) / 2, Yb + 2.05, (Zb + Z) / 2, Math.hypot(X - Xb, Z - Zb), 0.1, 0.1, Math.atan2(-(Z - Zb), X - Xb));
          break; }
        case 'pp_bicicletero': {
          // soportes en U de acero frente a la fachada, cada 0,8 m
          const q = larga(it.cara); const n = Math.min(14, Math.max(2, Math.round((it.cantidad ?? 6) / 2)));
          const g = new THREE.TorusGeometry(0.38, 0.03, 6, 14, Math.PI); geos.push(g);
          for (let k = 0; k < n; k++) {
            const s = 0.15 + (k / Math.max(1, n - 1)) * Math.min(0.5, (n * 0.8) / q.L); const [X, Y, Z] = en(q, s, 2.0);
            const m = new THREE.Mesh(g, mat('acero')); m.position.set(X, Y + 0.02, Z); m.rotation.y = q.rotY + Math.PI / 2; grupo.add(m);
          }
          break; }
        case 'pp_rampa': {
          // rampa al 8 % paralela a la fachada, con pasamanos a ambos lados
          const q = larga(it.cara); const largo = Math.min(9, q.L * 0.45); const alto = largo * 0.08; const [X, Y, Z] = en(q, 0.3, 1.1);
          const m = cajaW('rampa', X, Y, Z, largo, 0.12, 1.3, q.rotY); m.rotateZ(Math.atan(0.08)); m.position.y += alto / 2;
          for (const o of [-0.68, 0.68]) { const [Xp, Yp, Zp] = en(q, 0.3, 1.1 + o); const p = cajaW('acero', Xp, Yp + 0.9, Zp, largo, 0.05, 0.05, q.rotY); p.rotateZ(Math.atan(0.08)); p.position.y += alto / 2;
            for (const t of [-0.45, 0, 0.45]) { const [Xs, Ys, Zs] = [Xp + q.ux * largo * t, Yp, Zp + q.uz * largo * t]; cajaW('acero', Xs, Ys, Zs, 0.05, 0.9 + alto * (t + 0.5), 0.05, q.rotY); } }
          break; }
        case 'pp_jardin_lluvia': {
          // cantero hundido en la vereda: solera clara, tierra oscura y matas (se lee como "jardín que recibe agua")
          const q = larga(it.cara); const largo = Math.min(q.L * 0.8, Math.max(4, (it.cantidad ?? 10) / 1.4)); const [X, Y, Z] = en(q, 0.5, 3.4);
          cajaW('solera', X, Y, Z, largo + 0.3, 0.12, 1.6, q.rotY); cajaW('tierra', X, Y + 0.02, Z, largo, 0.12, 1.3, q.rotY);
          const g = new THREE.IcosahedronGeometry(0.32, 0); geos.push(g);
          for (let k = 0; k < Math.round(largo * 1.6); k++) {
            const s = (k + 0.5) / Math.round(largo * 1.6) - 0.5; const lat = ((k * 37) % 7) / 7 - 0.5;
            const m = new THREE.Mesh(g, mat('planta')); m.position.set(X + q.ux * s * largo + q.nx * lat, Y + 0.25, Z + q.uz * s * largo + q.nz * lat); m.scale.set(1, 0.8 + ((k * 13) % 5) * 0.12, 1); grupo.add(m);
          }
          break; }
        case 'pp_activacion': { const q = larga(it.cara); const [X, Y, Z] = en(q, 0.5, 0.25); cajaW('zocalo', X, Y, Z, q.L * 0.9, 3.6, 0.15, q.rotY, 0, 0.85); break; }
        case 'en_solar_termico': { const n = Math.min(16, Math.max(1, Math.round(it.cantidad))); for (let k = 0; k < n; k++) { const [qx, qy] = enTecho(cx + (k % 4) * 2.2 - 3.3, cy - Math.floor(k / 4) * 1.6); const m = cajaL('colector', qx, qy, H + 0.3, 2, 0.08, 1.2); m.rotateX(-0.6); } break; }
        case 'techo_azul': {
          // lámina de agua retenida de pocos cm, al ras del techo y retranqueada del pretil
          const a = desplazar(r, -0.8); if (a.length < 3) break; const sh = new THREE.Shape(a.map((q) => new THREE.Vector2(q[0] - cx, q[1] - cy)));
          const g = new THREE.ShapeGeometry(sh); geos.push(g); const m = new THREE.Mesh(g, mat('agua', 0.8)); m.rotation.x = -Math.PI / 2; m.position.set(C[0], C[1] + H + 0.05, C[2]); grupo.add(m);
          break; }
        case 'techo_huerto': { const an = Math.sqrt(Math.max(16, e.area_m2)) * 0.5; for (let k = 0; k < 6; k++) { const [hx, hy] = enTecho(cx - an / 3 + (k % 3) * an / 3, cy + (k < 3 ? -1 : 1) * an / 5); cajaL('huerto', hx, hy, H, an / 4, 0.4, 1.0); } break; }
        case 'techo_terraza': { const an = Math.sqrt(Math.max(16, e.area_m2)) * 0.5; const [tx, ty] = enTecho(cx, cy + an / 4); cajaL('madera', tx, ty, H, an / 2, 0.15, an / 3); for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const [px, py] = enTecho(tx + sx * an / 4, ty + sy * an / 6); cajaL('madera', px, py, H, 0.15, 2.6, 0.15); } break; }
        case 'en_bomba_calor': case 'en_clima_vrf': {
          // INM: unidades exteriores que se leen desde la vista dron: gabinete gris medio sobre una base oscura y un ventilador
          // negro en la tapa (antes cajas casi blancas de 1 m que se perdían sobre la losa clara)
          const an = Math.sqrt(Math.max(16, e.area_m2 ?? 16)) * 0.5; const n = Math.min(6, Math.max(2, Math.round((it.cantidad ?? 1) / 20)));
          const gv = new THREE.CylinderGeometry(0.5, 0.5, 0.06, 20); geos.push(gv);
          for (let k = 0; k < n; k++) {
            const [x, y] = enTecho(cx + an / 3, cy - an / 3 + k * 1.9); const [X, Y, Z] = aMundo(x, y);
            cajaW('maderaOsc', X, Y + H, Z, 1.9, 0.15, 1.4); cajaW('equipo', X, Y + H + 0.15, Z, 1.6, 1.25, 1.1);
            const f = new THREE.Mesh(gv, mat('ventilador')); f.position.set(X, Y + H + 1.43, Z); grupo.add(f);
          }
          break; }
        case 'vol_ampliacion_madera': {
          // un piso de madera (3 m) con la forma de la huella retranqueada 1,5 m, tablas verticales, banda de ventanas y losa de cubierta
          const a = desplazar(r, -1.5); const base = a.length >= 3 ? a : r;
          const sh = new THREE.Shape(base.map((q) => new THREE.Vector2(q[0] - cx, q[1] - cy)));
          const g = new THREE.ExtrudeGeometry(sh, { depth: 3, bevelEnabled: false }); geos.push(g);
          // UV de las paredes en metros para que las tablas tengan su tamaño real
          const m = new THREE.Mesh(g, mat('madera')); m.rotation.x = -Math.PI / 2; m.position.set(C[0], C[1] + H, C[2]); grupo.add(m);
          if (m.material.map) m.material.map.repeat.set(0.5, 0.33);
          for (const q of aristas) { const [X, Y, Z] = en(q, 0.5, -1.45); cajaW('vidrio', X, Y + H + 0.9, Z, Math.max(0.5, q.L - 3.6), 1.4, 0.08, q.rotY); }
          const gl = new THREE.ExtrudeGeometry(new THREE.Shape(desplazar(base, 0.3).map((q) => new THREE.Vector2(q[0] - cx, q[1] - cy))), { depth: 0.25, bevelEnabled: false }); geos.push(gl);
          const ml = new THREE.Mesh(gl, mat('maderaOsc')); ml.rotation.x = -Math.PI / 2; ml.position.set(C[0], C[1] + H + 3, C[2]); grupo.add(ml);
          break; }
        case 'vol_balcones': {
          const q = larga(it.cara); const n = Math.min(it.cantidad ?? 4, (pisos - 1) * 3);
          for (let k = 0; k < n; k++) { const piso = 1 + (k % Math.max(1, pisos - 1)); const col = Math.floor(k / Math.max(1, pisos - 1)); const [X, Y, Z] = en(q, 0.25 + col * 0.25, 0.6);
            cajaW('rampa', X, Y + piso * hp, Z, 3, 0.18, 1.2, q.rotY); const [Xb, Yb, Zb] = en(q, 0.25 + col * 0.25, 1.18); cajaW('marco', Xb, Yb + piso * hp + 0.18, Zb, 3, 1.0, 0.04, q.rotY, 0, 0.7); }
          break; }
        case 'env_termopanel': case 'env_dvh_control_solar': {
          // vidrio nuevo: bandas de ventana por piso con marco claro y vidrio reflectante (low-e más verde y espejado)
          const k = it.plan_id === 'env_dvh_control_solar' ? 'lowe' : 'vidrio';
          for (const q of deCara(it.cara)) for (let p = Math.max(1, Math.floor(zIni(it) / hp)); p < Math.min(pisos, Math.ceil(zFin(it) / hp)); p++) for (const v of vanos(q)) {
            const [X, Y, Z] = en(q, v.s, 0.05); const y0 = Y + p * hp + 0.9;
            cajaW(k, X, y0, Z, v.w, Math.min(1.6, hp - 1.1), 0.04, q.rotY);
            cajaW('marco', X, y0 - 0.06, Z, v.w + 0.12, 0.06, 0.07, q.rotY); cajaW('marco', X, y0 + Math.min(1.6, hp - 1.1), Z, v.w + 0.12, 0.06, 0.07, q.rotY);
          }
          break; }
        case 'env_sate_eifs': {
          // piel EIFS: antepechos de revoque claro 8 cm por fuera del muro, con cantería oscura entre pisos
          for (const q of deCara(it.cara)) for (let p = Math.max(0, Math.floor(zIni(it) / hp)); p < Math.min(pisos, Math.ceil(zFin(it) / hp)); p++) {
            const [X, Y, Z] = en(q, 0.5, 0.08); cajaW('piel', X, Y + p * hp, Z, q.L + 0.16, 0.9, 0.08, q.rotY); cajaW('piel', X, Y + p * hp + hp - 0.35, Z, q.L + 0.16, 0.35, 0.08, q.rotY);
            cajaW('maderaOsc', X, Y + p * hp - 0.02, Z, q.L + 0.18, 0.03, 0.1, q.rotY);
            // pilares entre ventanas
            for (const v of vanos(q)) { const s2 = v.s + (q.L / vanos(q).length / 2) / q.L; if (s2 >= 0.99) continue; const [Xc, Yc, Zc] = en(q, s2, 0.08); cajaW('piel', Xc, Yc + p * hp + 0.9, Zc, Math.max(0.3, (q.L / vanos(q).length) - v.w), hp - 1.25, 0.08, q.rotY); }
          }
          break; }
        case 'en_bipv_fachada': {
          // fotovoltaica integrada en los antepechos de la cara norte: paneles azul oscuro de 1,6 × 0,8 m con marco
          for (const q of deCara(it.cara ?? 'N')) for (let p = Math.max(1, Math.floor(zIni(it) / hp)); p < Math.min(pisos, Math.ceil(zFin(it) / hp)); p++) {
            const n = Math.max(1, Math.floor(q.L / 1.7));
            for (let j = 0; j < n; j++) { const [X, Y, Z] = en(q, (j + 0.5) / n, 0.07); cajaW('marco', X, Y + p * hp + 0.08, Z, 1.64, 0.84, 0.05, q.rotY); cajaW('bipv', X + q.nx * 0.02, Y + p * hp + 0.1, Z + q.nz * 0.02, 1.58, 0.78, 0.05, q.rotY); }
          }
          break; }
        case 'env_alero_norte': {
          // losetas de 0,6 m sobre cada piso de la cara norte
          for (const q of deCara(it.cara ?? 'N')) for (let p = 1; p < pisos; p++) { const [X, Y, Z] = en(q, 0.5, 0.3); cajaW('alero', X, Y + p * hp - 0.12, Z, q.L, 0.1, 0.6, q.rotY); }
          break; }
        case 'env_persianas_exteriores': {
          // toldos de lona a rayas, inclinados sobre cada ventana
          for (const q of deCara(it.cara)) for (let p = Math.max(1, Math.floor(zIni(it) / hp)); p < Math.min(pisos, Math.ceil(zFin(it) / hp)); p++) for (const [i, v] of vanos(q).entries()) {
            const [X, Y, Z] = en(q, v.s, 0.38); const m = cajaW(i % 2 ? 'toldoB' : 'toldo', X, Y + p * hp + hp - 0.45, Z, v.w + 0.2, 0.04, 0.8, q.rotY); m.rotateX(0.45);
          }
          break; }
        case 'env_lamas_poniente': {
          for (const q of deCara(it.cara ?? 'O')) { const z0 = zIni(it), z1 = zFin(it); for (let s = 0.3; s < q.L; s += 0.6) { const [X, Y, Z] = en(q, s / q.L, 0.5); cajaW('lamas', X, Y + z0, Z, 0.05, z1 - z0, 0.35, q.rotY + 0.5); } }
          break; }
        default: break;
      }
    }
  }
  for (const [id, l] of lotes) {
    const [k, op] = id.split('|'); const im = new THREE.InstancedMesh(box, mat(k, Number(op)), l.length);
    l.forEach((o, i) => { o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; im.name = 'neteo-interv-' + k; grupo.add(im);
  }
  let variante: 'A' | 'B' = 'B'; let tAct = 99; let mostrar = 1;
  // aparecen al final de la animación (antes escalaban el grupo en Y y, como el grupo está en el origen, las piezas viajaban
  // desde la cota 0 hasta su altura)
  const aplicar = () => { grupo.visible = variante === 'B' && tAct >= 6 && mostrar > 0.02; };
  limpiarDemo(objetos);
  return { objetos, ponerT(t: number) { tAct = t; aplicar(); }, ponerVariante(v: 'A' | 'B') { variante = v; aplicar(); }, ponerMostrar(f: number) { mostrar = f; aplicar(); },
    liberar() { for (const g of geos) g.dispose(); for (const m of mats.values()) m.dispose(); for (const t of texs) t.dispose(); } } as Instancias;
}
