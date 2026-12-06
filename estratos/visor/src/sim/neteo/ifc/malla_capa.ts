// NETEO · R2 (BIM): la geometría real del IFC en el mapa (capa custom de MapLibre con Three r160 compartiendo el contexto WebGL,
// como capa3d.ts) y en la inmersión. Render bajo demanda: la capa solo pide repintado cuando cambia algo (pose, intervenciones,
// resalte); en reposo, 0 repintados propios (MapLibre repinta solo cuando la cámara se mueve).
import type { Map as MLMap } from 'maplibre-gl';
import { cargarThree } from '../../../inmersion/motor';
import { construirMallaIfc, intervencionesSobreAnclajes, resaltarElemento, elementoPorGuid, type MallaIfc, type MallaThree } from './malla';

export interface CapaBim {
  id: string;
  grupo: any; anclajes: MallaThree['anclajes']; stats: MallaThree['stats'] & { renders: number };
  ponerPose(lonlat: [number, number], rotGrados: number): void;
  ponerIntervenciones(o: { fachadas: boolean; techo: boolean; techoTipo?: 'verde' | 'fv' }): void;
  resaltar(guid: string | null): void;
  /** Antes/después: a la izquierda de x01 (fracción del ancho del lienzo) el BIM no se dibuja (antes); null = siempre visible. */
  ponerDivisor(x01: number | null): void;
  /** Cota de la base (m sobre el plano del mapa), p. ej. el suelo real del fotorrealista (fr.alturaEn). null = terreno del mapa. */
  ponerBase(m: number | null): void;
  renderInfo(): { llamadas: number; triangulos: number };
  quitar(): void;
}

let contador = 0;

/**
 * Capa 3D con la malla del IFC en `lonlat` (centro de la caja en planta) girada `rotGrados` en sentido horario (convención de
 * Pose.rot en ubicar.ts: 0 = el eje Y del IFC apunta al norte). La base del modelo queda en la cota del terreno de ese punto.
 */
export async function crearCapaBim(map: MLMap, malla: MallaIfc, lonlat: [number, number], rotGrados: number, op: { THREE?: any; antesDe?: string } = {}): Promise<CapaBim> {
  const THREE = op.THREE ?? (await cargarThree());
  const id = `neteo-bim-${++contador}`;
  const m3 = construirMallaIfc(THREE, malla);
  const escena = new THREE.Scene();
  const raiz = new THREE.Group(); raiz.add(m3.grupo); escena.add(raiz);
  escena.add(new THREE.HemisphereLight(0xeef3ff, 0x8a7a60, 1.3));
  const sol = new THREE.DirectionalLight(0xfff1dc, 2.2); sol.position.set(-40, 90, 30); escena.add(sol);
  let interv: any = null, resalte: any = null;
  let ll = lonlat, elev = 0, baseFija: number | null = null;
  const calcElev = () => { if (baseFija != null) { elev = baseFija; return; } try { elev = map.getTerrain() ? map.queryTerrainElevation(ll) ?? 0 : 0; } catch { elev = 0; } };
  // divisor antes/después en el shader (mismo criterio que capa3d: izquierda = antes)
  const uDiv = { value: -1 }, uAncho = { value: 1 };
  const parchados = new WeakSet<any>();
  const parchar = (obj: any) => obj.traverse((o: any) => {
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) {
      if (parchados.has(m)) continue; parchados.add(m);
      const previo = m.onBeforeCompile;
      m.onBeforeCompile = (sh: any, r: any) => {
        previo?.call(m, sh, r);
        sh.uniforms.uR2BimDiv = uDiv; sh.uniforms.uR2BimAncho = uAncho;
        sh.fragmentShader = 'uniform float uR2BimDiv; uniform float uR2BimAncho;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>',
          '#include <clipping_planes_fragment>\nif (uR2BimDiv >= 0.0 && gl_FragCoord.x < uR2BimDiv * uR2BimAncho) discard;');
      };
      m.customProgramCacheKey = () => 'r2-bim-div'; m.needsUpdate = true;
    }
  });
  parchar(m3.grupo);
  const ponerRot = (r: number) => { raiz.rotation.y = -r * Math.PI / 180; raiz.updateMatrixWorld(true); };
  ponerRot(rotGrados); calcElev();
  const camara = new THREE.Camera();
  let renderer: any = null, glActual: any = null, quitada = false, renders = 0;
  const M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4();
  const crearRenderer = (gl: any) => {
    try { renderer?.dispose(); } catch { /* */ }
    renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true });
    renderer.autoClear = false; glActual = gl;
  };
  const capa: any = {
    id, type: 'custom', renderingMode: '3d',
    onAdd(_m: MLMap, gl: WebGL2RenderingContext) { crearRenderer(gl); },
    render(gl: WebGL2RenderingContext, args: any) {
      if (!renderer || glActual !== gl) crearRenderer(gl);
      const tr = (map as any).transform;
      const principal = args?.defaultProjectionData?.mainMatrix ?? args?.modelViewProjectionMatrix ?? args;
      M1.fromArray(principal); M2.fromArray(tr.getMatrixForModel(ll, elev));
      camara.projectionMatrix.copy(M1.multiply(M2)); camara.projectionMatrixInverse.copy(camara.projectionMatrix).invert();
      uAncho.value = gl.drawingBufferWidth;
      renderer.resetState();
      renderer.render(escena, camara);
      renders++;
    },
    onRemove() { try { renderer?.dispose(); } catch { /* */ } renderer = null; glActual = null; },
  };
  const agregar = () => {
    if (quitada || map.getLayer(id)) return;
    try { if (op.antesDe && map.getLayer(op.antesDe)) map.addLayer(capa, op.antesDe); else map.addLayer(capa); map.triggerRepaint(); }
    catch (e) { console.warn('[neteo] capa BIM: no se pudo agregar', e); }
  };
  agregar();
  const alRestaurar = () => { renderer = null; glActual = null; setTimeout(agregar, 0); };
  map.on('webglcontextrestored', alRestaurar); map.on('style.load', alRestaurar);

  const api: CapaBim = {
    id, grupo: m3.grupo, anclajes: m3.anclajes,
    get stats() { return { ...m3.stats, renders }; },
    ponerPose(l, r) { ll = l; calcElev(); ponerRot(r); map.triggerRepaint(); },
    ponerIntervenciones(o) {
      if (interv) { raiz.remove(interv); interv.traverse((x: any) => { x.geometry?.dispose(); }); interv = null; }
      if (o.fachadas || o.techo) { interv = intervencionesSobreAnclajes(THREE, m3.anclajes, o); parchar(interv); raiz.add(interv); }
      map.triggerRepaint();
    },
    resaltar(guid) {
      if (resalte) { raiz.remove(resalte); resalte.geometry.dispose(); resalte.material.dispose(); resalte = null; }
      const el = guid ? elementoPorGuid(malla, guid) : null;
      if (el) { resalte = resaltarElemento(THREE, malla, el); parchar(resalte); raiz.add(resalte); }
      map.triggerRepaint();
    },
    ponerDivisor(x) { uDiv.value = x == null || !Number.isFinite(x) ? -1 : Math.min(1, Math.max(0, x)); map.triggerRepaint(); },
    ponerBase(m) { baseFija = m; calcElev(); map.triggerRepaint(); },
    renderInfo: () => ({ llamadas: renderer?.info.render.calls ?? 0, triangulos: renderer?.info.render.triangles ?? 0 }),
    quitar() {
      quitada = true; map.off('webglcontextrestored', alRestaurar); map.off('style.load', alRestaurar);
      try { if (map.getLayer(id)) map.removeLayer(id); } catch { /* */ }
      m3.liberar(); map.triggerRepaint();
    },
  };
  return api;
}

/** Grupo listo para una escena de inmersión (x este, y arriba, z −norte, metros). opc.rot en grados horarios; opc.pos en el marco de la escena. */
export function grupoParaInmersion(THREE: any, malla: MallaIfc, opc: { rot?: number; pos?: [number, number, number]; intervenciones?: { fachadas: boolean; techo: boolean; techoTipo?: 'verde' | 'fv' } } = {}): any {
  const m3 = construirMallaIfc(THREE, malla);
  const g = new THREE.Group(); g.name = `inmersion:${malla.archivo}`; g.add(m3.grupo);
  if (opc.intervenciones) g.add(intervencionesSobreAnclajes(THREE, m3.anclajes, opc.intervenciones));
  g.rotation.y = -(opc.rot ?? 0) * Math.PI / 180;
  if (opc.pos) g.position.set(opc.pos[0], opc.pos[1], opc.pos[2]);
  g.userData = { stats: m3.stats, anclajes: m3.anclajes, liberar: m3.liberar };
  return g;
}
