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
import { uniformesAnim, parchear, materialMuro, materialFantasma, materialPiel, materialLama, materialPanel, materialSombraMuro } from './shaders';
import { atlasArboles } from '../../render/fotorreal_arboles';
import { limpiarAnillo, centroide, desplazar, dentro, areaFirmada, marcoFachada, nivelesJardinera, tiemposFases, rng, TECHO_VERDE, parcheTecho, maceterosTecho, zBase, type AMundo, type Instancias } from './vegetacion';

const MAT = { corten: '#8a4b2a', hormigon: '#c9c4bb', madera: '#9c7a54', maderaClara: '#d2ab78', aluminio: '#e4e1da', jardinera: '#ece6da', cable: '#b9bec4', fv: '#1f3552', marco: '#cfd3d8', sustrato: '#6b5440', gravilla: '#a39b8b', membrana: '#e9e0cf', pretil: '#d6cdbd', sedum: '#6f8f46' };

// ---------------------------------------------------------------- DEMO (Jean, 06-12): sin z-fighting contra la malla real
// La calibración mide algo de menos y la huella del dato queda más chica que el edificio de la malla: las piezas de fachada
// quedaban metidas en las texturas reales (parpadeo). En la demo todo lo del edificio en foco se despega: 0,8 m hacia afuera
// desde su centroide y 0,3 m hacia arriba; los materiales van con polygonOffset por delante de la malla.
export const DEMO_INFLAR_M = 0.8, DEMO_SUBIR_M = 0.3;
const demoActiva = () => !!(window as any).__demoActiva;
/** aMundo que despega del edificio en foco (solo en la demo; fuera de ella devuelve el mismo aMundo). */
export function aMundoDemo(escena: EscenaNeteo, aMundo: AMundo): AMundo {
  if (!demoActiva() || (escena as any).__sinDespegue) return aMundo;   // en el visor BIM no hay malla de la que despegarse
  const f = escena.edificios.find((e) => e.foco && e.huella?.[0]?.length >= 3); if (!f) return aMundo;
  const a = limpiarAnillo(f.huella[0]); const c = centroide(a);
  let rmax = 0; for (const q of a) rmax = Math.max(rmax, Math.hypot(q[0] - c[0], q[1] - c[1]));
  return ((x: number, y: number) => {
    const dx = x - c[0], dy = y - c[1]; const d = Math.hypot(dx, dy);
    const w = aMundo(x, y);
    if (d < 0.5 || d > rmax + 25) return w;
    const k = d > rmax + 5 ? Math.max(0, 1 - (d - rmax - 5) / 20) : 1;   // lo lejano (veredas) casi no se mueve
    const [ox, , oz] = aMundo(x + (dx / d) * DEMO_INFLAR_M * k, y + (dy / d) * DEMO_INFLAR_M * k);
    return [ox, w[1] + DEMO_SUBIR_M * k, oz] as any;
  }) as AMundo;
}
/** Materiales por delante de la malla (polygonOffset) y, en la demo, fuera los muros y vidrios grises: solo verde, balcones, aleros y lamas. */
export function limpiarDemo(objetos: any[]) {
  if (!demoActiva()) return;
  const GRIS = /^neteo-(sombras-muro|interv-(vidrio|lowe|piel|marco|equipo|ventilador|zocalo))/;
  for (const o of objetos) o.traverse?.((q: any) => {
    if (GRIS.test(q.name ?? '')) { q.visible = false; q.userData.demoOculto = true; q.onBeforeRender = () => { q.visible = false; }; return; }
    const ms = Array.isArray(q.material) ? q.material : q.material ? [q.material] : [];
    for (const m of ms) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4; m.needsUpdate = true; }
  });
}
export function instancias(THREE: any, escena: EscenaNeteo, aMundo0: AMundo, opciones: { mes?: number; fantasmas?: boolean } = {}): Instancias {
  const aMundo = aMundoDemo(escena, aMundo0);
  const u = uniformesAnim(); const F = tiemposFases(escena); const R = rng(4211);
  const objetos: any[] = []; let tris = 0;
  const o = new THREE.Object3D();
  const pie = (anillo: P[]) => { const c = centroide(anillo); return aMundo(c[0], c[1])[1]; };
  const cajas: { pos: number[]; rotY: number; esc: number[]; col: string; t0: number; d: number }[] = [];
  // V3D: lamas de sección real (5 × 25 cm, canto redondeado) en su propia malla con madera PBR; rotX ≠ 0 = lama horizontal
  const lamas: { pos: number[]; rotY: number; largo: number; horiz: boolean; t0: number; d: number }[] = [];
  // V3D: sombras de contacto bajo aleros (banda en el muro): p, aUV, aNac
  const sp: number[] = [], suv: number[] = [], snac: number[] = [];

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
    // DEMO (Jean): en el «Antes» de Comparar solo se ve la malla real, sin el alambre lila del volumen que cambia
    if (!(window as any).__demoActiva) { objetos.push(m); tris += p.length / 9; } else { g.dispose(); }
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
      const anillo = desplazar(limpiarAnillo(e.huella[0]), -0.3); const a = anillo; const Yt = pie(a) + e.altura_m;   // F3: la losa no sale de la huella (retranqueo 0,3 m)
      const t0 = F.techos.t0 + (k++ % 5) * 0.25; const d = F.techos.dur * 0.6;
      // pretil de hormigón claro en todo techo intervenido (lee como cubierta habitada, no como caja)
      const W = anillo.map((q) => aMundo(q[0], q[1]));
      for (let i = 0; i < W.length; i++) {
        const A = W[i], B = W[(i + 1) % W.length]; const dx = B[0] - A[0], dz = B[2] - A[2]; const L = Math.hypot(dx, dz); if (L < 0.6) continue;
        cajas.push({ pos: [(A[0] + B[0]) / 2, Yt, (A[2] + B[2]) / 2], rotY: Math.atan2(-dz, dx), esc: [L + 0.18, 0.55, 0.2], col: MAT.pretil, t0: t0 - 0.2, d: 0.4 });
      }
      if (tipo === 'solar_pv' || tipo === 'techo_solar_fv') { losa(a, Yt + 0.06, MAT.membrana, t0, d, 0.05); continue; }   // D2: paneles oscuros sobre membrana clara
      if (tipo === 'techo_frio' || tipo === 'techo_frio_alto_albedo') { losa(a, Yt + 0.06, MAT.membrana, t0, d, 0.06); continue; }
      const parche = parcheTecho(e);
      losa(desplazar(parche, 0.45), Yt + 0.05, MAT.gravilla, t0, d, 0.1);
      // FIN: techo verde con espesor real (sustrato 15–40 cm: extensivo ≈ 0,18 m, intensivo o parque ≈ 0,35 m), al ras del techo
      // calibrado; el canto de sustrato se ve desde la calle y la cubierta vegetal queda sobre él (nunca un bloque).
      const verde = TECHO_VERDE.has(tipo); const esp = verde ? (/intensivo|parque|huerto/.test(tipo) ? 0.35 : 0.18) : 0.09;
      if (verde) { const Wp = parche.map((q) => aMundo(q[0], q[1])); for (let i = 0; i < Wp.length; i++) { const A = Wp[i], B = Wp[(i + 1) % Wp.length]; const dx = B[0] - A[0], dz = B[2] - A[2]; const L = Math.hypot(dx, dz); if (L < 0.4) continue;
        cajas.push({ pos: [(A[0] + B[0]) / 2, Yt + 0.05, (A[2] + B[2]) / 2], rotY: Math.atan2(-dz, dx), esc: [L + 0.06, esp - 0.04, 0.1], col: MAT.sustrato, t0: t0 + 0.1, d: 0.4 }); } }
      losa(parche, Yt + esp + 0.01, verde ? (tipo === 'biosolar' ? '#6d8a45' : MAT.sedum) : MAT.gravilla, t0 + 0.15, d, 0.35);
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
    const pan: { X: number; Y: number; Z: number; t0: number; ancho: number; piso: number }[] = [];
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
          const W = aMundo(x, y); pan.push({ X: W[0], Y: Yt, Z: W[2], t0: t0e + (fila / filas) * F.techos.dur * 0.7, ancho, piso: Yt - (bio ? 0.65 : 0.35) }); n++;
        }
      }
    }
    if (pan.length) {
      // V3D: módulo con marco de aluminio y celdas (textura en la cara superior; cantos con el color del marco), vidrio con reflejo
      const g = new THREE.BoxGeometry(1.7, 0.045, 1.0); const uvs = g.attributes.uv;
      for (let f = 0; f < 6; f++) if (f !== 2) for (let v = 0; v < 4; v++) uvs.setXY(f * 4 + v, 0.004, 0.004);   // cara 2 = +Y
      const mat = materialPanel(THREE, u);
      const m = new THREE.InstancedMesh(g, mat, pan.length); const nac = new Float32Array(pan.length * 2);
      pan.forEach((q, i) => { o.position.set(q.X, q.Y, q.Z); o.rotation.set(-20 * Math.PI / 180, 0, 0); o.scale.set(1, 1, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); nac[i * 2] = q.t0; nac[i * 2 + 1] = 0.45; });
      g.setAttribute('aNac', new THREE.InstancedBufferAttribute(nac, 2)); m.frustumCulled = false; m.name = 'neteo-fv';
      objetos.push(m); tris += 12 * pan.length;
      // D2: estructura de aluminio (pata trasera alta + riel delantero): las hileras inclinadas se leen de lejos
      for (const q of pan) {
        cajas.push({ pos: [q.X, q.piso, q.Z + 0.46], rotY: 0, esc: [1.72, q.Y - q.piso + 0.17, 0.07], col: MAT.marco, t0: q.t0 - 0.1, d: 0.3 });
        cajas.push({ pos: [q.X, q.piso, q.Z - 0.46], rotY: 0, esc: [1.72, Math.max(0.05, q.Y - q.piso - 0.17), 0.07], col: MAT.marco, t0: q.t0 - 0.1, d: 0.3 });
      }
    }
  }

  // ---------------- fachadas: cajas (jardineras, lamas, cables) y muros vivos ----------------
  const mp: number[] = [], mn: number[] = [], muv: number[] = [], mnac: number[] = [], mmuro: number[] = [];
  let kf = 0;
  piel(THREE, escena, aMundo, u, F, objetos, (n) => { tris += n; });
  for (const e of escena.edificios) for (let f of e.fachadas) {
    const M = marcoFachada(e, f, aMundo); const rotY = Math.atan2(M.t[0], M.t[2]) - Math.PI / 2;
    const at = (s: number, off: number, z: number) => [M.W0[0] + M.t[0] * s + M.n[0] * off, M.Y0 + z, M.W0[2] + M.t[2] * s + M.n[2] * off];
    const zb = zBase(f); const alt = Math.max(1, f.z_hasta - zb); const t0f = F.fachadas.t0 + (kf++ % 5) * 0.15; const df = F.fachadas.dur * 0.8;
    const tiempo = (z: number) => t0f + ((z - zb) / alt) * df;
    const material = kf % 2 ? MAT.corten : MAT.hormigon;
    if (f.tipo === 'brise_jardinera' || f.tipo === 'fachada_jardineras_balcon') {
      // D2 · brise-soleil con presencia (se lee a 200 m): por piso una jardinera clara de 0,9 m de vuelo con su losa-alero,
      // lamas verticales de madera clara de 0,85 m de profundidad cada 1 m y una cortina de follaje que cae 0,5–2 m.
      const sem = (kf * 5.17) % 50; const brise = f.tipo === 'brise_jardinera';
      for (const z of nivelesJardinera(f)) {
        const tz = tiempo(z);
        cajas.push({ pos: at(M.L / 2, 0.47, z - 0.12), rotY, esc: [M.L - 0.1, 0.12, 0.98], col: MAT.aluminio, t0: tz, d: 0.3 });        // alero
        cajas.push({ pos: at(M.L / 2, 0.86, z), rotY, esc: [M.L - 0.2, 0.55, 0.16], col: MAT.jardinera, t0: tz, d: 0.35 });          // canto de la jardinera
        // G19 (doc 19 §3.2, fuente 3): la lama sigue la orientación de la cara (dato del motor), no un patrón fijo.
        // N: sol alto de mediodía → lamas horizontales (3 por piso). O: sol bajo de la tarde → verticales cada 0,7 m.
        // E (y S, si llegara): sol bajo de la mañana, menos carga → verticales cada 1,2 m.
        // V3D: sección real 5 × 25 cm, por el borde exterior de la jardinera, de la jardinera al alero del piso de arriba (continuas)
        const niv = nivelesJardinera(f); const arriba = niv.includes(z + 3) ? z + 2.88 : Math.min(z + 2.6, f.z_hasta);
        if (brise && f.orientacion === 'N') for (let dz = 1.0; dz < arriba - z - 0.15; dz += 0.32) {
          for (let s = 0.15; s < M.L - 0.3; s += 3.0) { const largo = Math.min(2.9, M.L - 0.15 - s); if (largo < 0.5) continue;
            lamas.push({ pos: at(s, 0.82, z + dz), rotY, largo, horiz: true, t0: tz + 0.15 + dz * 0.06, d: 0.4 }); }
        } else if (brise) for (let s = 0.3, paso = f.orientacion === 'O' ? 0.55 : 0.7; s < M.L - 0.2; s += paso) {
          lamas.push({ pos: at(s, 0.82, z + 0.56), rotY, largo: arriba - z - 0.56, horiz: false, t0: tz + 0.15, d: 0.5 });
        }
        { // sombra de contacto del alero sobre el muro (banda de 0,9 m que se desvanece hacia abajo)
          const o = 0.235, y0 = z - 0.12, y1 = z - 1.0; const A0 = at(0.05, o, y0), A1 = at(M.L - 0.05, o, y0), B1 = at(M.L - 0.05, o, y1), B0 = at(0.05, o, y1);
          for (const [Q, uy] of [[A0, 0], [A1, 0], [B1, 1], [A0, 0], [B1, 1], [B0, 1]] as const) { sp.push(Q[0], Q[1], Q[2]); suv.push(0.5, uy); snac.push(tz, 0.4); }
        }
        // cortina de follaje (2 triángulos, shader de muro modo 2) por delante del canto
        const s0 = 0.15, s1 = M.L - 0.15, off = 0.97, zt = z + 0.85, zc = z - 2.1;
        const A0 = at(s0, off, zc), A1 = at(s1, off, zc), B1 = at(s1, off, zt), B0 = at(s0, off, zt);
        for (const [Q, uu, vv] of [[A0, 0, zc], [A1, s1 - s0, zc], [B1, s1 - s0, zt], [A0, 0, zc], [B1, s1 - s0, zt], [B0, 0, zt]] as const) {
          mp.push(Q[0], Q[1], Q[2]); mn.push(M.n[0], 0, M.n[2]); muv.push(uu, vv); mnac.push(tz + 0.25, 0.8); mmuro.push(zc, zt, 2, sem + z * 0.37);
        }
      }
    } else if (f.tipo === 'fachada_verde' || f.tipo === 'enredadera_cables' || f.tipo.startsWith('fachada_')) {
      const cables = f.tipo === 'enredadera_cables';
      f = { ...f, z_hasta: Math.min(f.z_hasta, e.altura_m) };   // V3D: el muro vivo no sobresale del techo dibujado
      const s0 = 0.3, s1 = M.L - 0.3; const off = cables ? 0.34 : 0.3;   // D2: por fuera de la piel del foco (0,22 m)
      const A0 = at(s0, off, zb), A1 = at(s1, off, zb), B1 = at(s1, off, f.z_hasta), B0 = at(s0, off, f.z_hasta);
      const sem = (kf * 7.31) % 50;
      for (const [Q, uu, vv] of [[A0, 0, zb], [A1, s1 - s0, zb], [B1, s1 - s0, f.z_hasta], [A0, 0, zb], [B1, s1 - s0, f.z_hasta], [B0, 0, f.z_hasta]] as const) {
        mp.push(Q[0], Q[1], Q[2]); mn.push(M.n[0], 0, M.n[2]); muv.push(uu, vv); mnac.push(t0f + 0.2, df); mmuro.push(zb, f.z_hasta, cables ? 1 : 0, sem);
      }
      { // D2: segunda capa de follaje 0,35 m más afuera, desfasada (volumen y sombra entre capas, no un plano pintado)
        const o2 = off + 0.35; const C0 = at(s0, o2, zb), C1 = at(s1, o2, zb), D1 = at(s1, o2, f.z_hasta), D0 = at(s0, o2, f.z_hasta);
        for (const [Q, uu, vv] of [[C0, 0.55, zb], [C1, s1 - s0 + 0.55, zb], [D1, s1 - s0 + 0.55, f.z_hasta], [C0, 0.55, zb], [D1, s1 - s0 + 0.55, f.z_hasta], [D0, 0.55, f.z_hasta]] as const) {
          mp.push(Q[0], Q[1], Q[2]); mn.push(M.n[0], 0, M.n[2]); muv.push(uu, vv); mnac.push(t0f + 0.35, df); mmuro.push(zb, f.z_hasta, cables ? 1 : 0, sem + 13.7);
        }
      }
      if (cables) {
        for (let s = 0.45; s < M.L - 0.3; s += 0.45) cajas.push({ pos: at(s, 0.3, zb), rotY, esc: [0.04, alt, 0.04], col: MAT.cable, t0: t0f, d: 0.6 });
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
    matMuro = materialMuro(THREE, u); matMuro.uniforms.uAtlas.value = atlasArboles(THREE).tex;
    const m = new THREE.Mesh(g, matMuro); m.frustumCulled = false; m.name = 'neteo-muros-vivos';
    objetos.push(m); tris += mp.length / 9;
  }
  if (lamas.length) {
    // sección redondeada 5 × 25 cm (radio 1,2 cm): el canto biselado capta luz y la lama deja de ser un palo plano
    const sh = new THREE.Shape(); const a = 0.025, b = 0.125, r = 0.012;
    sh.moveTo(-a + r, -b); sh.lineTo(a - r, -b); sh.quadraticCurveTo(a, -b, a, -b + r); sh.lineTo(a, b - r); sh.quadraticCurveTo(a, b, a - r, b);
    sh.lineTo(-a + r, b); sh.quadraticCurveTo(-a, b, -a, b - r); sh.lineTo(-a, -b + r); sh.quadraticCurveTo(-a, -b, -a + r, -b);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false, curveSegments: 2 }); g.rotateX(-Math.PI / 2);   // largo en +Y, 0..1
    { // UV: u alrededor de la sección (veta), v a lo largo
      const P = g.attributes.position, U = g.attributes.uv;
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), zz = P.getZ(i); U.setXY(i, (x / a) * 0.15 + (zz / b) * 0.6 + 0.5, y * 1.8); }
      U.needsUpdate = true; g.computeVertexNormals();
    }
    const mat = materialLama(THREE, u);
    const m = new THREE.InstancedMesh(g, mat, lamas.length); const nac = new Float32Array(lamas.length * 2);
    lamas.forEach((q, i) => {
      o.position.set(q.pos[0], q.pos[1], q.pos[2]);
      if (q.horiz) { o.rotation.set(0, q.rotY, -Math.PI / 2, 'YXZ'); o.scale.set(1, q.largo, 1); } else { o.rotation.set(0, q.rotY, 0); o.scale.set(1, q.largo, 1); }
      o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, new THREE.Color(1, 1, 1).multiplyScalar(0.86 + R() * 0.22)); nac[i * 2] = q.t0; nac[i * 2 + 1] = q.d;
    });
    o.rotation.set(0, 0, 0, 'XYZ');
    g.setAttribute('aNac', new THREE.InstancedBufferAttribute(nac, 2)); m.frustumCulled = false; m.name = 'neteo-lamas';
    objetos.push(m); tris += (g.index ? g.index.count : g.attributes.position.count) / 3 * lamas.length;
  }
  if (sp.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); g.setAttribute('aUV', new THREE.Float32BufferAttribute(suv, 2)); g.setAttribute('aNac', new THREE.Float32BufferAttribute(snac, 2));
    const m = new THREE.Mesh(g, materialSombraMuro(THREE, u)); m.frustumCulled = false; m.renderOrder = 2; m.name = 'neteo-sombras-muro';
    objetos.push(m); tris += sp.length / 9;
  }

  const ponerMes = (mes: number) => {
    if (!matMuro) return; const U = matMuro.uniforms;
    const primavera = mes >= 9 && mes <= 12, otono = mes >= 3 && mes <= 5, invierno = mes >= 6 && mes <= 8;
    U.uFlorA.value = primavera ? 1 : mes <= 2 ? 0.6 : 0;
    U.uFlor.value.set(mes >= 11 || mes <= 2 ? '#e0662a' : '#c2378b');          // soldadito (naranja) / pata de guanaco (magenta)
    U.uV3.value.set(otono ? '#b0452a' : primavera ? '#b2d468' : '#9cc659');      // parra virgen enrojece en otoño
    U.uV1.value.set(invierno ? '#2c4a26' : '#2e5a28');
  };
  ponerMes(opciones.mes ?? 1);

  limpiarDemo(objetos);
  return {
    objetos, uniformes: u, duracion: F.duracion,
    ponerT: (t) => { u.uT.value = t; },
    ponerMostrar: (f) => { u.uMostrar.value = f; },
    ponerVariante: (v) => { u.uMostrar.value = v === 'B' ? 1 : 0; },
    ponerMes,
    ponerRealce: (f: number) => { u.uRealce.value = f; },
    liberar: () => { for (const ob of objetos) { ob.geometry?.dispose(); ob.material?.dispose(); } },
    stats: { instancias: cajas.length + lamas.length, mallas: objetos.length, triangulos: Math.round(tris) },
  };
}

/**
 * D2 · piel del edificio en foco: muros (huella desplazada 0,22 m hacia afuera) y losa de techo con el material del «después»
 * (materialPiel). Solo edificios con `foco` y sin cambio de volumen (ese lo dibuja la ranura `volumen`). ≈ 2 triángulos por
 * arista + la losa: unos cientos por edificio.
 */
/** INM: la piel nueva solo representa una intervención de envolvente exterior del plan (EIFS/SATE, revoque nuevo, termopanel o
 *  DVH, según motor/catalogo_edificio.ts). Un plan de energía (FV, bomba de calor) o de agua NO cambia la fachada: sin piel. */
const ENVOLVENTE_PIEL = /^(env_sate_eifs|env_termopanel|env_dvh_control_solar)$|eifs|sate|revoque|termopanel|piel_nueva/i;
export const tienePielNueva = (e: any) => ((e?.intervenciones ?? []) as any[]).some((x) => ENVOLVENTE_PIEL.test(String(x?.plan_id ?? x?.tipo ?? '')));
function piel(THREE: any, escena: EscenaNeteo, aMundo: AMundo, u: ReturnType<typeof uniformesAnim>, F: ReturnType<typeof tiemposFases>, objetos: any[], sumar: (n: number) => void) {
  // DEMO (Jean, 06-12): en el recorrido no se dibuja ninguna caja maciza de fachada nueva (ni el volumen existente del foco):
  // solo las intervenciones pegadas a las caras reales de la malla
  if ((window as any).__demoActiva) return;
  const p: number[] = [], n: number[] = [], uv: number[] = [], nac: number[] = [], pl: number[] = [];
  for (const e of escena.edificios) {
    if (!e.foco || e.volumen || (e as any)._sinPiel || !tienePielNueva(e) || !e.huella?.[0] || e.altura_m < 3) continue;
    const a = desplazar(limpiarAnillo(e.huella[0]), 0.22); if (a.length < 3) continue;
    const c = centroide(a); const Y0 = aMundo(c[0], c[1])[1] - 0.3; const h = e.altura_m + 0.3; const t0 = F.fachadas.t0 - 0.6; const d = F.fachadas.dur * 0.7;
    const W = a.map((q) => aMundo(q[0], q[1])); const Wc = aMundo(c[0], c[1]); let acum = 0;
    for (let i = 0; i < a.length; i++) {
      const A = W[i], B = W[(i + 1) % a.length]; const dx = B[0] - A[0], dz = B[2] - A[2]; const L = Math.hypot(dx, dz); if (L < 0.05) continue;
      let nx = dz / L, nz = -dx / L; if (nx * ((A[0] + B[0]) / 2 - Wc[0]) + nz * ((A[2] + B[2]) / 2 - Wc[2]) < 0) { nx = -nx; nz = -nz; }
      for (const [Q, uu, vv] of [[A, acum, 0], [B, acum + L, 0], [B, acum + L, h], [A, acum, 0], [B, acum + L, h], [A, acum, h]] as const) {
        p.push(Q[0], Y0 + vv, Q[2]); n.push(nx, 0, nz); uv.push(uu, vv - 0.3); nac.push(t0, d); pl.push(h - 0.3, 0);
      }
      acum += L;
    }
    const tri = THREE.ShapeUtils.triangulateShape(a.map((q) => new THREE.Vector2(q[0], q[1])), []);
    for (const t of tri) for (const i of t) { p.push(W[i][0], Y0 + h + 0.03, W[i][2]); n.push(0, 1, 0); uv.push(W[i][0], W[i][2]); nac.push(t0, d); pl.push(h - 0.3, 1); }
  }
  if (!p.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('aUV', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aNac', new THREE.Float32BufferAttribute(nac, 2)); g.setAttribute('aPiel', new THREE.Float32BufferAttribute(pl, 2));
  const m = new THREE.Mesh(g, materialPiel(THREE, u)); m.frustumCulled = false; m.name = 'neteo-piel-foco'; m.renderOrder = -1;
  objetos.push(m); sumar(p.length / 9);
}
