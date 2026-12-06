// PROTOTIPO AISLADO (R1, rendimiento 3D): ¿puede la inmersión en primera persona dibujarse en el MISMO contexto WebGL del
// mapa (capa custom de MapLibre con Three) en vez de un segundo canvas? Fases:
//   1. 'mapa'       — N cuadros con la matriz del mapa (mainMatrix · getMatrixForModel): calce exacto con los edificios del mapa.
//   2. 'transicion' — ~1,5 s desde la pose extraída de esa matriz hasta una PerspectiveCamera propia a 1,7 m; la capa limpia
//                     color y profundidad (tapa el mapa) y dibuja solo su escena.
//   3. 'primera'    — primera persona con la cámara propia, girando la mirada.
// Mide frametimes con requestAnimationFrame por fase. No se usa en el visor; se importa a mano desde el arnés.
import type { Map as MLMap } from 'maplibre-gl';
import { cargarThree, proyLocal, easeInOut, DEG } from '../inmersion/motor';
import { edificiosDelMapa } from '../inmersion/entorno';

export interface OpcionesProto {
  ocultarCapas?: boolean;   // visibility none en todas las capas del mapa salvo la custom
  sinTerreno?: boolean;     // map.setTerrain(null) antes de empezar
  cuadrosMapa?: number;     // fase 1 (cuadros)
  msTransicion?: number;    // fase 2
  msPrimera?: number;       // fase 3
  capturar?: boolean;       // lee el búfer en el último cuadro de la fase 1 y el primero de la 2 (para ver saltos)
}

type Fase = 'mapa' | 'transicion' | 'primera';

const stats = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b); const q = (p: number) => s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? 0;
  const media = s.reduce((a, b) => a + b, 0) / (s.length || 1);
  return { n: s.length, p50: +q(0.5).toFixed(2), p95: +q(0.95).toFixed(2), max: +(s[s.length - 1] ?? 0).toFixed(2), sobre33: s.filter((x) => x > 33.4).length, fps: +(1000 / media).toFixed(1) };
};

export async function probar(map: MLMap, op: OpcionesProto = {}) {
  const THREE: any = await cargarThree();
  const N = op.cuadrosMapa ?? 150, TT = op.msTransicion ?? 1500, TP = op.msPrimera ?? 5000;
  const c = map.getCenter(); const origen: [number, number] = [c.lng, c.lat];
  const pj = proyLocal(origen[0], origen[1]);

  // estado del mapa a restaurar
  const terrenoPrev = map.getTerrain();
  const visPrev = new Map<string, string>();
  if (op.sinTerreno) map.setTerrain(null);
  if (op.ocultarCapas) for (const l of map.getStyle().layers) { visPrev.set(l.id, (map.getLayoutProperty(l.id, 'visibility') as string) ?? 'visible'); map.setLayoutProperty(l.id, 'visibility', 'none'); }
  const elev0 = (() => { try { return map.queryTerrainElevation(origen) ?? 0; } catch { return 0; } })();

  // escena: edificios del mapa como cajas (InstancedMesh) + suelo + 2 luces
  const { edificios, fuente } = edificiosDelMapa(map, origen[0], origen[1], 450);
  const cajas: { x: number; z: number; w: number; d: number; h: number }[] = [];
  for (const e of edificios) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of e.ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    cajas.push({ x: (x0 + x1) / 2, z: -(y0 + y1) / 2, w: Math.max(1, x1 - x0), d: Math.max(1, y1 - y0), h: e.h });
  }
  let semilla = 1; const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
  while (cajas.length < 300) cajas.push({ x: (azar() - 0.5) * 800, z: (azar() - 0.5) * 800, w: 10 + azar() * 20, d: 10 + azar() * 20, h: 6 + azar() * 40 });
  const escena = new THREE.Scene();
  const mat = new THREE.MeshStandardMaterial({ color: 0xc9c2b8, roughness: 0.85, metalness: 0 });
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, cajas.length);
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  cajas.forEach((b, i) => { m4.compose(new THREE.Vector3(b.x, b.h / 2, b.z), new THREE.Quaternion(), new THREE.Vector3(b.w, b.h, b.d)); im.setMatrixAt(i, m4); im.setColorAt(i, col.setHSL(0.08, 0.1, 0.55 + 0.25 * ((i * 0.618) % 1))); });
  im.frustumCulled = false; escena.add(im);
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ color: 0x6f7468, roughness: 1 }));
  suelo.rotation.x = -Math.PI / 2; suelo.position.y = -0.05; escena.add(suelo);
  escena.add(new THREE.HemisphereLight(0xdfe8ff, 0x4a4438, 0.9));
  const sol = new THREE.DirectionalLight(0xffffff, 1.6); sol.position.set(300, 500, 200); escena.add(sol);

  const cam = new THREE.PerspectiveCamera(60, 1, 0.5, 6000);  // fase 1: solo se usa su projectionMatrix (= matriz del mapa)
  const propia = new THREE.PerspectiveCamera(60, 1, 0.5, 6000);
  const M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Pm = new THREE.Matrix4();
  let renderer: any = null; let glActual: any = null;
  let fase: Fase = 'mapa'; let cuadros = 0; let tFase = 0;
  const pose0 = { pos: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 60 };
  const pose1 = { pos: new THREE.Vector3(0, 1.7, 0), q: new THREE.Quaternion(), fov: 60 };
  let calce: any = null; const capturas: Record<string, string> = {};
  const rendersPorFase: Record<string, number> = {};

  /** Pose (ojo, orientación, fov vertical) de una matriz de proyección·vista cualquiera, en el marco local de la escena. */
  const poseDeMatriz = (P: any, W: number, H: number) => {
    const inv = P.clone().invert();
    const unp = (x: number, y: number, z: number, w = 1) => { const v = new THREE.Vector4(x, y, z, w).applyMatrix4(inv); return new THREE.Vector3(v.x / v.w, v.y / v.w, v.z / v.w); };
    const ojo = unp(0, 0, 1, 0);                       // el ojo es el punto que va a w = 0 en el eje óptico
    const f = unp(0, 0, 0).sub(ojo).normalize();
    const arr = unp(0, 1, 0).sub(ojo).normalize(), abj = unp(0, -1, 0).sub(ojo).normalize();
    const fov = Math.acos(arr.dot(abj)) / DEG;
    const up = arr.clone().sub(abj).normalize();
    const m = new THREE.Matrix4().lookAt(new THREE.Vector3(0, 0, 0), f, up);   // como Object3D.lookAt de una cámara: eje z local = −f
    return { pos: ojo, q: new THREE.Quaternion().setFromRotationMatrix(m), fov, aspect: W / H };
  };
  const ponerPropia = (pos: any, q: any, fov: number, aspect: number) => {
    propia.position.copy(pos); propia.quaternion.copy(q); propia.fov = fov; propia.aspect = aspect;
    propia.near = Math.max(0.3, pos.y * 0.2); propia.far = 6000;
    propia.updateProjectionMatrix(); propia.updateMatrixWorld(true);
  };
  const leer = (gl: WebGL2RenderingContext, clave: string) => {
    const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight; const px = new Uint8Array(W * H * 4);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d')!;
    const img = cx.createImageData(W, H);
    for (let y = 0; y < H; y++) img.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
    cx.putImageData(img, 0, 0); capturas[clave] = cv.toDataURL('image/png');
  };

  const id = 'proto-contexto-compartido';
  const capa: any = {
    id, type: 'custom', renderingMode: '3d',
    onAdd(_m: MLMap, gl: WebGL2RenderingContext) { renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true }); renderer.autoClear = false; glActual = gl; },
    render(gl: WebGL2RenderingContext, args: any) {
      if (!renderer || glActual !== gl) { renderer?.dispose?.(); renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true }); renderer.autoClear = false; glActual = gl; }
      const ahora = performance.now(); const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
      const tr = (map as any).transform;
      M1.fromArray(args?.defaultProjectionData?.mainMatrix ?? args?.modelViewProjectionMatrix ?? args);
      M2.fromArray(tr.getMatrixForModel(origen, elev0)); Pm.copy(M1).multiply(M2);
      rendersPorFase[fase] = (rendersPorFase[fase] ?? 0) + 1;
      if (fase === 'mapa') {
        cam.projectionMatrix.copy(Pm); cam.projectionMatrixInverse.copy(Pm).invert();
        cam.matrixWorld.identity(); cam.matrixWorldInverse.identity();
        renderer.resetState(); renderer.render(escena, cam);
        if (++cuadros >= N) {
          if (op.capturar) leer(gl, 'fin_mapa');
          const p = poseDeMatriz(Pm, W, H); pose0.pos.copy(p.pos); pose0.q.copy(p.q); pose0.fov = p.fov;
          // calce: los mismos puntos proyectados con la matriz del mapa y con la cámara propia en pose0, en píxeles
          ponerPropia(pose0.pos, pose0.q, pose0.fov, p.aspect);
          const Pp = propia.projectionMatrix.clone().multiply(propia.matrixWorldInverse);
          let maxPx = 0; const muestras = [[0, 0, 0], [50, 0, -80], [-120, 30, 40], [200, 60, -200], [-60, 10, -300]];
          for (const [x, y, z] of muestras) {
            const a = new THREE.Vector3(x, y, z).applyMatrix4(Pm), b = new THREE.Vector3(x, y, z).applyMatrix4(Pp);
            maxPx = Math.max(maxPx, Math.hypot((a.x - b.x) * W / 2, (a.y - b.y) * H / 2));
          }
          // destino: ojos a 1,7 m sobre el centro, mirando según el rumbo del mapa y 8° hacia arriba
          const e = new THREE.Euler(8 * DEG, -map.getBearing() * DEG, 0, 'YXZ'); pose1.q.setFromEuler(e);
          calce = { maxPx: +maxPx.toFixed(4), ojoMapa: pose0.pos.toArray().map((v: number) => +v.toFixed(2)), fovMapa: +pose0.fov.toFixed(3), fovTransform: tr.fov, pitch: map.getPitch(), bearing: map.getBearing(), zoom: map.getZoom(), elev0 };
          fase = 'transicion'; tFase = ahora; cuadros = 0;
        }
      } else {
        const k = fase === 'transicion' ? Math.min(1, (ahora - tFase) / TT) : 1; const e = easeInOut(k);
        if (fase === 'transicion') {
          ponerPropia(pose0.pos.clone().lerp(pose1.pos, e), pose0.q.clone().slerp(pose1.q, e), pose0.fov + (pose1.fov - pose0.fov) * e, W / H);
          if (k >= 1) { fase = 'primera'; tFase = ahora; }
        } else {
          const az = -map.getBearing() + 40 * Math.sin((ahora - tFase) / 1500);   // mirada girando: carga representativa
          ponerPropia(pose1.pos, new THREE.Quaternion().setFromEuler(new THREE.Euler(8 * DEG, az * DEG, 0, 'YXZ')), 60, W / H);
        }
        renderer.resetState();
        renderer.setClearColor(0x8fb4dc, 1); renderer.clear(true, true, false);   // tapa el mapa: color + profundidad
        renderer.render(escena, propia);
        if (op.capturar && cuadros++ === 0) leer(gl, 'ini_transicion');
      }
      map.triggerRepaint();
    },
    onRemove() { try { renderer?.dispose(); } catch { /* */ } renderer = null; },
  };

  // medición rAF por fase
  const dts: Record<Fase, number[]> = { mapa: [], transicion: [], primera: [] };
  let previo = 0; let vivo = true;
  const bucle = (t: number) => { if (!vivo) return; if (previo) dts[fase].push(t - previo); previo = t; requestAnimationFrame(bucle); };
  map.addLayer(capa);
  map.triggerRepaint();
  requestAnimationFrame(bucle);
  await new Promise<void>((res) => { const chk = () => { if (fase === 'primera' && performance.now() - tFase >= TP) res(); else setTimeout(chk, 50); }; chk(); });
  vivo = false;
  const resultado = {
    opciones: { ...op, capturar: undefined }, fuenteEdificios: fuente, edificiosReales: edificios.length, cajas: cajas.length, calce,
    fases: { mapa: stats(dts.mapa), transicion: stats(dts.transicion), primera: stats(dts.primera) }, rendersCapa: rendersPorFase,
    capasMapa: map.getStyle().layers.length, terreno: !!map.getTerrain(), dpr: devicePixelRatio, canvas: [map.getCanvas().width, map.getCanvas().height],
  };
  // restaurar el mapa
  map.removeLayer(id);
  for (const [l, v] of visPrev) map.setLayoutProperty(l, 'visibility', v as any);
  if (op.sinTerreno && terrenoPrev) map.setTerrain(terrenoPrev);
  (window as any).__protoCapturas = capturas;
  return resultado;
}

