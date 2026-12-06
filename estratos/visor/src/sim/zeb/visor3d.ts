// Zero Extra Budget · visor BIM 3D antes/después. Una sola cámara y dos escenas con la misma geometría (la del IFC, vía la malla de
// sim/neteo/ifc/malla.ts) y distinto color por elemento: a la izquierda del divisor el proyecto tal cual, a la derecha con las
// sustituciones del escenario elegido. Render bajo demanda. Teclado: flechas giran, +/- acercan, [ y ] mueven el divisor, Esc cierra.
import { cargarThree } from '../../inmersion/motor';
import type { MallaIfc } from '../neteo/ifc/malla';
import { triangulosElemento } from './malla_util';
import { NIVELES, NIVEL_COLOR, NIVEL_TXT, cuentaElemento, fmtCLP, fmtKg, opcionElegida, type Catalogo, type Elemento, type Nivel, type Resultado } from './calculo';
import { type Kpi, verdeM2, CSS_OP, FRACCION_DEFECTO, MEDIDA_CORTO, MEDIDA_TXT, activas, kpis, carasDe, evaluar, orientaciones, propuesta, tarjetaHTML, type DatosEdificio, type Medida, type Variante } from './oportunidades';
import { TEMA } from './tema';
import { CLASES, ambiente, orientarSol, materiales, uvCaja, type ClaseMat } from './realismo';
import { aplicables, type Alerta, type Ubicacion } from './normativa';
import { aplicarSombra, barrasAhorro, factoresSombra, rendimientoLocal } from './pv';
import { obj, zip } from './zip';
import { CONTEXTO_DEFECTO, ETAPA_TXT, exportar, planificar, redAnual, type Candidato, type ContextoObra, type Etapa, type Plan, type Restricciones } from './plan';

type Modo = 'carbono' | 'cambios' | 'materiales';
interface Rango { elem: Elemento | null; guid: string; malla: number; ini: number; n: number; color: [number, number, number, number] }

const CSS = `
#zeb-visor{position:fixed;inset:0;z-index:2000;display:grid;grid-template-columns:1fr 400px;grid-template-rows:auto 1fr;background:#0d1117;color:#e6edf3;font:13px/1.4 system-ui,sans-serif}
#zeb-visor *{box-sizing:border-box}
#zeb-visor header{grid-column:1/3;display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:8px 12px;border-bottom:1px solid #30363d;background:#161b22}
#zeb-visor header h2{font-size:15px;margin:0 8px 0 0;font-weight:650}
#zeb-visor .seg{display:inline-flex;border:1px solid #30363d;border-radius:8px;overflow:hidden}
#zeb-visor .seg button,#zeb-visor .btn{background:#21262d;color:#e6edf3;border:0;padding:7px 10px;cursor:pointer;font:inherit;min-height:32px}
#zeb-visor .seg button+button{border-left:1px solid #30363d}
#zeb-visor .seg button[aria-pressed=true]{background:#2f81f7;color:#fff}
#zeb-visor .btn{border:1px solid #30363d;border-radius:8px}
#zeb-visor button:focus-visible{outline:3px solid #f0b429;outline-offset:1px}
#zeb-lienzo{position:relative;overflow:hidden;touch-action:none}
#zeb-lienzo canvas{display:block;width:100%;height:100%}
#zeb-div{position:absolute;top:0;bottom:0;width:4px;margin-left:-2px;background:#f0f6fc;cursor:ew-resize;box-shadow:0 0 0 1px #0008}
#zeb-div span{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:28px;height:28px;border-radius:50%;background:#f0f6fc;color:#0d1117;display:grid;place-items:center;font-weight:700}
#zeb-lienzo .et{position:absolute;top:10px;padding:4px 10px;border-radius:6px;background:#000a;font-weight:650;pointer-events:none}
#zeb-leyenda{position:absolute;left:10px;bottom:10px;background:#000b;padding:8px 10px;border-radius:8px;max-width:360px;pointer-events:none}
#zeb-leyenda .ramp{height:10px;border-radius:4px;margin:4px 0}
#zeb-leyenda .sw{display:inline-block;width:11px;height:11px;border-radius:2px;margin:0 4px 0 10px;vertical-align:-1px}
#zeb-ficha .alerta{border:1px solid #30363d;border-left:4px solid #e0a526;border-radius:8px;padding:8px 10px;margin:6px 0;background:#161b22}#zeb-ficha .alerta.incumple{border-left-color:#ff7b72}#zeb-ficha .alerta p{margin:4px 0}#zeb-ficha .alerta a{color:#79c0ff}
#zeb-info .neg{color:#3fb950}#zeb-info .pos{color:#ff7b72}
#zeb-info{position:absolute;right:10px;bottom:10px;width:340px;background:#161b22ee;border:1px solid #30363d;border-radius:8px;padding:10px;display:none}
#zeb-ficha{overflow:auto;padding:12px 14px;border-left:1px solid #30363d;background:#0d1117}
#zeb-ficha h3{font-size:13px;margin:14px 0 6px;color:#8b949e;text-transform:uppercase;letter-spacing:.04em}
#zeb-ficha .tot{display:grid;grid-template-columns:auto 1fr 1fr;gap:4px 10px;align-items:baseline}
#zeb-ficha .tot b{font-size:16px}
#zeb-ficha .pos{color:#ff7b72}#zeb-ficha .neg{color:#3fb950}
#zeb-ficha .cambio{border:1px solid #30363d;border-left:4px solid var(--c);border-radius:6px;padding:7px 9px;margin:6px 0;background:#161b22}
#zeb-ficha .nv{display:inline-block;padding:1px 6px;border-radius:10px;background:var(--c);color:#0d1117;font-size:11px;font-weight:650}
#zeb-ficha small,#zeb-info small{color:#8b949e}
#zeb-ficha details{margin:4px 0}
#zeb-ficha .pasos{display:flex;flex-wrap:wrap;gap:4px;margin:0 0 10px}
#zeb-ficha .pasos span{font-size:11px;padding:2px 6px;border-radius:10px;background:#21262d;border:1px solid #30363d}
#zeb-ficha .pasos span.ok{border-color:#3fb950}#zeb-ficha .pasos span.cond{border-color:#e0a526}#zeb-ficha .pasos span.mal{border-color:#ff7b72}
#zeb-ficha .restr{display:grid;grid-template-columns:auto 1fr;gap:6px 8px;align-items:center;background:#161b22;border:1px solid #30363d;border-radius:8px;padding:8px}
#zeb-ficha select,#zeb-ficha input[type=number]{background:#0d1117;color:#e6edf3;border:1px solid #30363d;border-radius:6px;padding:4px;font:inherit}
#zeb-ficha .cambio{display:grid;grid-template-columns:22px 1fr;gap:4px 12px}
#zeb-ficha .cambio summary{list-style:none;position:relative;padding-right:18px}#zeb-ficha .cambio summary::-webkit-details-marker{display:none}
#zeb-ficha .cambio summary::after{content:'▾';position:absolute;right:0;top:1px;color:#8b949e;transition:transform .15s}#zeb-ficha .cambio details[open]>summary::after{transform:rotate(180deg)}
#zeb-ficha .cambio input[type=checkbox]{width:18px;height:18px;margin:2px 0 0;accent-color:#2f81f7}
#zeb-ficha .cambio.off{opacity:.6;border-left-color:#6e7681}
#zeb-ficha .cambio h4{margin:0;font-size:13.5px;display:inline}
#zeb-ficha .cambio summary{cursor:pointer;list-style-position:outside}
#zeb-ficha .cambio details[open]>summary{margin-bottom:4px}
#zeb-ficha .cambio p{margin:3px 0;color:#c9d1d9}
#zeb-ficha .ef{margin:4px 0 0;padding:0 0 0 2px;list-style:none}#zeb-ficha .ef li{margin:2px 0}
#zeb-ficha .ef b{color:#8b949e;font-weight:600}
#zeb-ficha .g{display:grid;grid-template-columns:20px 1fr;gap:2px 6px;margin:4px 0}
#zeb-ficha .kpis{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:6px 0 12px}#zeb-ficha .kpi{background:#161b22;border:1px solid #30363d;border-radius:8px;padding:8px;display:flex;flex-direction:column;gap:2px}#zeb-ficha .kpi b{font-size:16px}
#zeb-ficha .si{margin:4px 0;color:#c9d1d9}
#zeb-ficha .btn.mini{padding:3px 8px;min-height:24px;font-size:12px;margin-left:6px}
#zeb-ficha .seg{margin:4px 0 6px}
#zeb-ficha .pie{margin-top:14px}
#zeb-ficha .resumen{font-size:14.5px;margin:10px 0}
#zeb-ficha .tag{display:inline-block;font-size:10.5px;padding:0 5px;border-radius:8px;border:1px solid #30363d;margin-left:4px}
@media (max-width:900px){#zeb-visor{grid-template-columns:1fr;grid-template-rows:auto 60vh auto}#zeb-ficha{border-left:0;border-top:1px solid #30363d}}
`;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hex = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
// Rampa secuencial clara → oscura (legible con daltonismo: cambia la luminosidad, no solo el tono).
const RAMPA = ['#fff5d6', '#fdd38a', '#f6a04d', '#e0632c', '#b0261c', '#6b0f12'].map(hex);
const SIN_DATO = hex('#6e7681'), NEUTRO = hex('#c9ced6');
const INT_MIN = 10, INT_MAX = 3000; // kgCO2e por m³ de elemento, escala logarítmica
function rampa(intensidad: number): [number, number, number] {
  const t = Math.max(0, Math.min(1, Math.log(Math.max(intensidad, INT_MIN) / INT_MIN) / Math.log(INT_MAX / INT_MIN)));
  const x = t * (RAMPA.length - 1), i = Math.min(RAMPA.length - 2, Math.floor(x)), f = x - i;
  return [lerp(RAMPA[i][0], RAMPA[i + 1][0], f), lerp(RAMPA[i][1], RAMPA[i + 1][1], f), lerp(RAMPA[i][2], RAMPA[i + 1][2], f)];
}
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export interface VisorZeb { cerrar(): void; ponerNivel(n: Nivel): void }

export async function abrirVisor(malla: MallaIfc, res: Resultado, cat: Catalogo, opc: { nivel?: Nivel; neteo?: string; ubicacion?: Ubicacion; alertas?: Alerta[]; entorno?: { vecinos: { anillo: [number, number][]; h: number }[]; rot: number }; ifc?: { nombre: string; buf: ArrayBuffer }; alAmbiente?: (amb: any, escenas: any[]) => void; ctx?: Partial<ContextoObra>; alCerrar?: () => void; etiqueta?: string; /** INM: elevación inicial de la cámara (rad); más alta cuando lo intervenido está en el techo */ elevacion?: number; /** BIMF 06-12: «Antes» con la malla fotorrealista anclada en este lon/lat (centro de la caja de la huella) */ fotorreal?: { lonlat: [number, number]; margen?: number }; oportunidad?: { variante: Variante; datos: DatosEdificio; alCargarIfc?: (f: File) => void; alQuitarIfc?: () => void; sinGeometria?: boolean } } = {}): Promise<VisorZeb> {
  const THREE = await cargarThree();
  if (!document.getElementById('zeb-css')) { const s = document.createElement('style'); s.id = 'zeb-css'; s.textContent = CSS + CSS_OP + TEMA; document.head.appendChild(s); }
  document.getElementById('zeb-visor')?.remove();
  const raiz = document.createElement('div'); raiz.id = 'zeb-visor'; raiz.setAttribute('role', 'dialog'); raiz.setAttribute('aria-label', `Antes y después: ${res.nombre}`);
  raiz.innerHTML = `
    <header>${opc.oportunidad ? `
      <div style="flex:1;display:flex;align-items:center;gap:10px;min-width:0"><h2>${esc(opc.neteo ? 'Resultado de Optimizar' : opc.oportunidad.datos.ed ? 'Edificio seleccionado' : res.nombre)}</h2></div>
      <div class="seg" role="group" aria-label="Medida" ${opc.oportunidad.sinGeometria ? 'style="display:none"' : ''}>${(Object.keys(MEDIDA_CORTO) as Medida[]).filter((m) => m !== 'verde' || (opc.oportunidad!.datos.ed?.altura_m ?? 99) / 2.6 >= 3.5).map((m) => `<button data-med="${m}">${MEDIDA_CORTO[m]}</button>`).join('')}</div>
      <div style="flex:1;display:flex;align-items:center;justify-content:flex-end;gap:10px;min-width:0">${opc.etiqueta ? `<small style="text-align:right">${esc(opc.etiqueta)}</small>` : ''}${opc.entorno ? '<select id="zeb-estacion" aria-label="Fecha del sol" style="background:transparent;color:inherit;border:1px solid #30363d;border-radius:6px;padding:3px"><option value="hoy">Hoy</option><option value="verano">Verano (21-dic)</option><option value="invierno">Invierno (21-jun)</option></select>' : ''}<label class="hora" title="Hora del día en Santiago: mueve el sol y las sombras">☀ <input type="range" id="zeb-hora" min="7" max="20" step="0.25" aria-label="Hora del sol en Santiago"><span id="zeb-hora-t"></span></label><button class="btn" id="zeb-cerrar" aria-label="Cerrar el visor">Cerrar ✕</button></div>
    </header>` : `
      <h2>${esc(res.nombre)}</h2>${opc.etiqueta ? `<span class="tag" style="color:#5f6368;font-size:12px">${esc(opc.etiqueta)}</span>` : ''}
      <div class="seg" role="group" aria-label="Hasta dónde se permite cambiar">${NIVELES.map((n) => `<button data-n="${n}">${NIVEL_TXT[n]}</button>`).join('')}</div>
      <div class="seg" role="group" aria-label="Color de los elementos"><button data-m="carbono">Carbono</button><button data-m="cambios">Cambios</button><button data-m="materiales">Realista</button></div>
      <span style="flex:1"></span>${opc.entorno ? '<select id="zeb-estacion" aria-label="Fecha del sol" style="background:transparent;color:inherit;border:1px solid #30363d;border-radius:6px;padding:3px"><option value="hoy">Hoy</option><option value="verano">Verano (21-dic)</option><option value="invierno">Invierno (21-jun)</option></select>' : ''}<label class="hora" title="Hora del día en Santiago: mueve el sol y las sombras">☀ <input type="range" id="zeb-hora" min="7" max="20" step="0.25" aria-label="Hora del sol en Santiago"><span id="zeb-hora-t"></span></label><button class="btn" id="zeb-cerrar" aria-label="Cerrar el visor">Cerrar ✕</button>
    </header>`}
    <div id="zeb-lienzo" tabindex="0" aria-label="Modelo 3D. Flechas para girar, + y − para acercar, [ y ] para mover el divisor. La ficha lateral resume los mismos datos en texto.">
      <span class="et" style="left:10px">${opc.oportunidad ? 'Antes · edificio actual' : 'Antes · proyecto original'}</span><span class="et" style="right:10px">${opc.oportunidad ? 'Después · con la medida' : 'Después · mismo presupuesto'}</span>
      <div id="zeb-div" role="slider" tabindex="0" aria-label="Divisor antes/después" aria-valuemin="0" aria-valuemax="100"><span>⇔</span></div>
      <div id="zeb-leyenda"></div><div id="zeb-info" aria-live="polite"></div>
    </div>
    <aside id="zeb-ficha" aria-live="polite"></aside>`;
  document.body.appendChild(raiz);
  const lienzo = raiz.querySelector<HTMLElement>('#zeb-lienzo')!, divEl = raiz.querySelector<HTMLElement>('#zeb-div')!;
  const ficha = raiz.querySelector<HTMLElement>('#zeb-ficha')!, leyenda = raiz.querySelector<HTMLElement>('#zeb-leyenda')!, info = raiz.querySelector<HTMLElement>('#zeb-info')!;

  // ---------- geometría: una malla por material (BIM 06-12: hormigón, revoque, vidrio, madera, metal, cubierta), con rango de vértices por elemento ----------
  const porGuid = new Map(res.elementos.map((e) => [e.guid, e]));
  const K = CLASES.length;
  const claseDe = (em: MallaIfc['elementos'][number], c: [number, number, number, number]): number => {
    const e = porGuid.get(em.guid), txt = `${e?.nombre ?? ''} ${(e?.partidas ?? []).map((p) => p.partida).join(' ')}`.toLowerCase();
    const k: ClaseMat = em.tipo === 'ventana' || c[3] < 0.99 ? 'vidrio' : em.tipo === 'puerta' || /madera|pino|osb|terciado/.test(txt) ? 'madera'
      : em.tipo === 'cubierta' || /cubierta|techo|roof|zinc|azotea/.test(txt) ? 'cubierta' : em.tipo === 'otro' || /acero|metal|baranda|perfil|aluminio/.test(txt) ? 'metal'
      : /muro|wall/.test(em.tipo) && !/hormig|h\.a\.|concrete/.test(txt) ? 'revoque' : 'hormigon';
    return CLASES.indexOf(k);
  };
  const rangos: Rango[] = []; const pos: number[][] = CLASES.map(() => []);
  for (const em of malla.elementos) {
    const t = triangulosElemento(malla, em); if (!t.pos.length) continue;
    const m = claseDe(em, t.color);
    rangos.push({ elem: porGuid.get(em.guid) ?? null, guid: em.guid, malla: m, ini: pos[m].length / 3, n: t.pos.length / 3, color: t.color });
    for (let i = 0; i < t.pos.length; i++) pos[m].push(t.pos[i]);
  }
  const geos = CLASES.map((_, m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos[m], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvCaja(pos[m], CLASES[m] === 'madera' ? 1.2 : 3), 2)); g.computeVertexNormals(); return g; });
  const colores = [0, 1].map(() => CLASES.map((_, m) => new THREE.Float32BufferAttribute(new Float32Array(pos[m].length), 3))); // [lado][clase]
  const matsReal = materiales(THREE, null);
  const matAnalitico = (m: number) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.5,
    transparent: CLASES[m] === 'vidrio', opacity: CLASES[m] === 'vidrio' ? 0.55 : 1, depthWrite: CLASES[m] !== 'vidrio' });
  const mallasM: any[] = [], aristas: any[] = [];
  const escenas = [0, 1].map((lado) => {
    const s = new THREE.Scene(); s.background = new THREE.Color(0x0c0a14);
    CLASES.forEach((_, m) => {
      if (!pos[m].length) return;
      const g = new THREE.BufferGeometry(); for (const a of ['position', 'normal', 'uv']) g.setAttribute(a, geos[m].getAttribute(a));
      g.setAttribute('color', colores[lado][m]); g.computeBoundingSphere();
      const me = new THREE.Mesh(g, matsReal[CLASES[m]]); me.userData.malla = m; me.userData.real = matsReal[CLASES[m]]; me.userData.analitico = matAnalitico(m);
      me.castShadow = CLASES[m] !== 'vidrio'; me.receiveShadow = true; if (CLASES[m] === 'vidrio') me.renderOrder = 2; s.add(me); mallasM.push(me);
      // aristas finas: solo en las vistas de datos (carbono, cambios), donde ayudan a leer muros, vanos y losas
      const ar = new THREE.LineSegments(new THREE.EdgesGeometry(geos[m], 28), new THREE.LineBasicMaterial({ color: 0x0c0a14, transparent: true, opacity: CLASES[m] === 'vidrio' ? 0.25 : 0.45 }));
      ar.visible = false; aristas.push(ar); s.add(ar);
    });
    return s;
  });
  const caja = new THREE.Box3(); for (const g of geos) { if (!g.getAttribute('position').count) continue; g.computeBoundingBox(); if (g.boundingBox) caja.union(g.boundingBox); }
  const centro = caja.getCenter(new THREE.Vector3()), radio = Math.max(5, caja.getSize(new THREE.Vector3()).length() / 2);

  // ---------- render y cámara orbital propia ----------
  // Calidad: al menos 1,5× la resolución de la pantalla (supermuestreo en monitores 1×), tope 2,5×; antialias y tono ACES.
  // BIM 06-12: tope 2× (con sombras suaves y vidrio físico, 2,5× bajaba de 60 fps en 1920); en pantallas 1× se supermuestrea a 1,5×
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); renderer.setPixelRatio(Math.min(2, Math.max(1.5, devicePixelRatio)));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.85; lienzo.prepend(renderer.domElement);
  orientarSol(opc.entorno?.rot ?? 0, null);
  const amb = ambiente(THREE, renderer, escenas, caja, (malla.anclajes as any)?.huella ?? null);
  // entorno del lugar: edificios vecinos del mapa (huella × altura) en el marco del proyecto girado; dan y reciben sombra en ambas escenas
  if (opc.entorno?.vecinos.length) {
    const matV = new THREE.MeshStandardMaterial({ color: 0xc7c2b8, roughness: 0.95, transparent: true, opacity: 0.45, depthWrite: false }), y0 = caja.min.y;   // translúcidos: no tapan el proyecto y siguen dando sombra
    for (const v of opc.entorno.vecinos) {
      const sh = new THREE.Shape(v.anillo.map(([x, z]) => new THREE.Vector2(x, -z)));
      const g = new THREE.ExtrudeGeometry(sh, { depth: v.h, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, y0, 0);
      for (const s of escenas) { const me = new THREE.Mesh(g, matV); me.castShadow = me.receiveShadow = true; me.userData.vecino = true; s.add(me); }
    }
  }
  opc.alAmbiente?.(amb, escenas);
  const cam = new THREE.PerspectiveCamera(40, 1, 0.1, radio * 80);
  const orb = { az: -0.75, el: opc.elevacion ?? 0.5, dist: radio * 3.3, objetivo: centro.clone().setY(caja.min.y + (centro.y - caja.min.y) * 0.8) };   // BIM 06-12: encuadre completo con suelo y cielo
  let split = 0.5, pend = false, vivo = true, sombraSucia = true;
  const cuadros: ((t: number, dt: number) => boolean | void)[] = [];   // BIMF: actualización por cuadro de la malla fotorrealista
  const pedir = () => { if (!pend) { pend = true; requestAnimationFrame(dibujar); } };
  function dibujar() {
    pend = false; if (!vivo) return;
    const w = lienzo.clientWidth, h = lienzo.clientHeight;
    if (renderer.domElement.width !== Math.round(w * renderer.getPixelRatio()) || renderer.domElement.height !== Math.round(h * renderer.getPixelRatio())) { renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    const ce = Math.cos(orb.el);
    cam.position.set(orb.objetivo.x + orb.dist * ce * Math.sin(orb.az), orb.objetivo.y + orb.dist * Math.sin(orb.el), orb.objetivo.z + orb.dist * ce * Math.cos(orb.az));
    cam.lookAt(orb.objetivo);
    const xs = Math.round(w * split);
    let mas = false; for (const cb of cuadros) { try { if (cb(performance.now(), 16)) mas = true; } catch (e) { console.warn('[zeb] fotorreal', e); } }
    renderer.setScissorTest(true); renderer.setViewport(0, 0, w, h);
    // BIM 06-12: la sombra del sol no depende de la cámara: se recalcula solo cuando cambia la escena o la hora (girar no la toca)
    renderer.shadowMap.autoUpdate = false; const ss = sombraSucia; sombraSucia = false;
    renderer.shadowMap.needsUpdate = ss; renderer.setScissor(0, 0, xs, h); renderer.render(escenas[0], cam);
    renderer.shadowMap.needsUpdate = ss; renderer.setScissor(xs, 0, w - xs, h); renderer.render(escenas[1], cam);
    renderer.setScissorTest(false);
    divEl.style.left = `${xs}px`; divEl.setAttribute('aria-valuenow', String(Math.round(split * 100)));
    if (mas) pedir();
  }
  new ResizeObserver(pedir).observe(lienzo); (window as any).__zebPedir = () => { sombraSucia = true; pedir(); }; (window as any).__zebSplit = (s: number) => { split = Math.max(0, Math.min(1, s)); pedir(); };   // DEMO: el recorrido mueve el divisor
  (window as any).__zebDbg = { renderer, escenas, amb, cam };

  // ---------- BIMF 06-12: «Antes» con la malla fotorrealista del edificio real ----------
  // Se comparte la instancia de render/fotorreal.ts como en la inmersión (fotorrealEnInmersion: la malla se presta a esta escena y
  // vuelve a la del mapa al cerrar). Planos de recorte dejan solo el edificio y ~15 m de entorno. Mientras no esté nítida (o si no
  // hay fuente) se queda el volumen procedural, con un aviso discreto.
  let frQuitar: (() => void) | null = null; const avisoFr = document.createElement('span');
  avisoFr.className = 'et'; avisoFr.style.cssText = 'left:10px;top:44px;font-size:11px;opacity:.85'; avisoFr.hidden = true; lienzo.appendChild(avisoFr);
  const aviso = (t: string | null) => { avisoFr.hidden = !t; avisoFr.textContent = t ?? ''; };
  if (opc.fotorreal) void (async () => {
    const F = await import('../../render/fotorreal');
    if (!F.fuenteFotorreal() || !F.fotorrealPermitido()) { aviso('Volumen aproximado: sin malla fotorrealista'); return; }
    aviso('Cargando la malla real del edificio…');
    const [lon, lat] = opc.fotorreal!.lonlat;
    const r = await F.fotorrealEnInmersion({ THREE, scene: escenas[0], camera: cam, renderer, lon, lat, alCuadro: (cb) => { cuadros.push(cb); }, sucio: pedir }).catch((e) => { console.warn('[zeb] fotorreal', e); return null; });
    if (!r) { aviso('Volumen aproximado: la malla real no cargó'); return; }
    if (!vivo) { r.quitar(); return; }
    const fr = r.fr, U = (fr as any)._U, divPrevio = U?.uR2Div?.value;
    fr.ponerRecorteActivo(false); fr.ponerDivisor(null);
    const m = opc.fotorreal!.margen ?? 15, V3 = THREE.Vector3;
    const planos = [new THREE.Plane(new V3(1, 0, 0), -(caja.min.x - m)), new THREE.Plane(new V3(-1, 0, 0), caja.max.x + m), new THREE.Plane(new V3(0, 0, 1), -(caja.min.z - m)), new THREE.Plane(new V3(0, 0, -1), caja.max.z + m)];
    const tocados = new Map<any, any>();
    renderer.localClippingEnabled = true;
    const recortar = () => { fr.raiz.traverse((o: any) => { const ms = o.isMesh ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const mt of ms) if (mt && mt.clippingPlanes !== planos) { if (!tocados.has(mt)) tocados.set(mt, mt.clippingPlanes); mt.clippingPlanes = planos; mt.needsUpdate = true; } }); return false; };
    cuadros.push(recortar);
    fr.raiz.visible = false;
    frQuitar = () => { cuadros.splice(cuadros.indexOf(recortar), 1); for (const [mt, cp] of tocados) { mt.clippingPlanes = cp; mt.needsUpdate = true; } fr.raiz.visible = true; fr.ponerRecorteActivo(true); if (U?.uR2Div && divPrevio != null) U.uR2Div.value = divPrevio; r.quitar(); };
    // nítida = dejó de cargar y ninguna tesela visible queda en LOD grueso; hasta 20 s, luego respaldo
    let nitida = false;
    for (let i = 0; i < 5 && vivo && !nitida; i++) { await fr.esperarDetalle((window as any).__demoActiva ? 1500 : 4000); const q = fr.calidad(); nitida = (window as any).__demoActiva ? q.visibles >= 4 && q.gruesas <= 6 : q.visibles >= 8 && q.gruesas <= 2; }   // DEMO: la zona ya cargó en el tramo 1; basta que la malla cubra la huella
    if (!vivo) return;
    if (!nitida) { aviso('Volumen aproximado: la malla real no quedó nítida'); fr.raiz.visible = false; return; }
    fr.raiz.visible = true; aviso(null);
    escenas[0].traverse((o: any) => { if (o.userData?.malla !== undefined || o.userData?.entorno) o.visible = false; });
    for (const a of aristas) if (a.parent === escenas[0]) a.visible = false;
    (window as any).__zebFotorreal = true; sombraSucia = true; pedir();
  })();

  // ---------- estado y colores ----------
  let nivel: Nivel = opc.nivel ?? 'revision', modo: Modo = 'materiales';   // BIM 06-12: se entra en la vista realista; carbono y cambios quedan a un clic
  const op = opc.oportunidad; let opRes = new Set<string>(), opG: any = null;
  const ctxObra: ContextoObra = { ...CONTEXTO_DEFECTO, ...(opc.ctx ?? {}) };
  // paneles según el lugar (comuna, punto del mapa o IfcSite) y la orientación de cada agua del techo
  ctxObra.pv_local = await rendimientoLocal(opc.ubicacion?.lat ?? opc.oportunidad?.datos.ed?.centro[1], opc.ubicacion?.lon ?? opc.oportunidad?.datos.ed?.centro[0], (malla.anclajes as any)?.techos ?? [], opc.entorno?.rot ?? 0,
    (opc.oportunidad?.datos.ed?.altura_m ? opc.oportunidad.datos.ed.altura_m / 2.6 : (malla.caja.max[1] - Math.max(0, malla.caja.min[1])) / 2.8) >= 3.5).catch(() => undefined);
  { const la = opc.ubicacion?.lat ?? opc.oportunidad?.datos.ed?.centro[1], lo = opc.ubicacion?.lon ?? opc.oportunidad?.datos.ed?.centro[0];
    const fs = ctxObra.pv_local && la != null && lo != null && opc.entorno?.vecinos.length ? factoresSombra(((malla.anclajes as any)?.techos ?? []) as any, malla.caja.min[1], opc.entorno.vecinos, la, lo, opc.entorno.rot) : null;
    if (fs && ctxObra.pv_local) ctxObra.pv_local = aplicarSombra(ctxObra.pv_local, fs); }
  if (opc.oportunidad && ctxObra.pv_local) opc.oportunidad.datos.pvLocal = ctxObra.pv_local;
  const restr: Restricciones = { nivelMax: nivel, etapa: ctxObra.etapa, diasMax: 5, costoPlazo: true, robusto: false, excluidas: [], forzadas: [], cubierta: opc.oportunidad ? 'nada' : 'paneles' };
  let plan: Plan = planificar(res, cat, restr, ctxObra);
  /** Equipos, salas de máquinas, núcleos y parapetos que paneles y plantas deben evitar (no la cubierta misma). */
  function obstaculosTecho() {
    const T = malla.anclajes?.techos ?? [], techosG = new Set(T.map((x) => x.guid)), cmin = T.length ? Math.min(...T.map((x) => x.cota)) : Infinity;
    const caja3 = (em: any) => new THREE.Box3().setFromBufferAttribute(new THREE.Float32BufferAttribute(triangulosElemento(malla, em).pos, 3));
    // lucarnas y vanos en la cubierta: ventanas, puertas o equipos cuya parte alta llega al nivel del techo
    const enTecho = malla.elementos.filter((em) => !techosG.has(em.guid) && ['ventana', 'puerta', 'otro'].includes(em.tipo)).map(caja3).filter((b) => b.max.y >= cmin - 0.3).map((b) => b.expandByScalar(0.5));
    return [...enTecho, ...malla.elementos.filter((em) => !techosG.has(em.guid) && em.tipo !== 'cubierta' && ((em.tipo === 'otro' && /equipo|sala de m|clima|estanque/i.test(porGuid.get(em.guid)?.nombre ?? '')) || /equipo|sala de m|núcleo|parapeto/i.test(porGuid.get(em.guid)?.nombre ?? '')))
      .map((em) => caja3(em).expandByScalar(0.8))];
  }
  function ponerOportunidad() {
    if (!op) return;
    if (opG) { escenas[1].remove(opG); opG.traverse((o: any) => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); }
    const ventanas = malla.elementos.filter((em) => em.tipo === 'ventana' || em.tipo === 'puerta').map((em) => new THREE.Box3().setFromBufferAttribute(new THREE.Float32BufferAttribute(triangulosElemento(malla, em).pos, 3)).expandByScalar(0.35));
    const obst = obstaculosTecho();
    const pr = propuesta(THREE, op.variante, malla.anclajes as any, ventanas, obst); opG = pr.grupo;
    op.datos.geo = op.variante.techo ? { medida: op.variante.techo, n: pr.n, total: pr.total } : undefined;
    if (op.sinGeometria) { opRes = new Set(); return; }   // BIM 06-12: desde NETEO el después lo dibujan sus propios constructores
    opRes = new Set(pr.resaltar); escenas[1].add(opG);
  }
  const recalcular = () => { restr.nivelMax = nivel; plan = planificar(res, cat, restr, ctxObra); ponerDiseno(); ponerCubierta(); pintar(); };
  // Paneles: se cubren las cubiertas más grandes hasta el área de los kWp del plan (aproximado: se pinta el paño completo).
  let paneles: any = null;
  // Diseño en el «después»: ventanas que pasan a muro (gris opaco) y aleros de 0,6 m sobre las ventanas norte.
  let disenoG: any = null;
  const centroPlanta = new THREE.Vector3();
  function ponerDiseno() {
    if (disenoG) { escenas[1].remove(disenoG); disenoG.traverse((o: any) => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); disenoG = null; }
    const ids = new Set(plan.cambios.map((c) => c.op.id)); if (![...ids].some((x) => /vidrio|alero/.test(x))) return;
    disenoG = new THREE.Group(); caja.getCenter(centroPlanta);
    const vent = malla.elementos.filter((em) => porGuid.get(em.guid)?.partidas.some((p) => /^ventana/.test(p.partida)));
    const frac = ids.has('vidrio_menos10') ? 0.3 : ids.has('vidrio_norte') ? 0.13 : 0;
    const muroMat = new THREE.MeshStandardMaterial({ color: 0xb9c0ca, roughness: 0.9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const aleroMat = new THREE.MeshStandardMaterial({ color: 0xd8dce2, roughness: 0.85 });
    // a tapiar: con «redistribuir», las que no miran al norte; con «reducir», de todas las fachadas, repartidas
    const cand = ids.has('vidrio_norte') && !ids.has('vidrio_menos10') ? vent.filter((em) => !/norte/i.test(porGuid.get(em.guid)?.nombre ?? '')) : vent;
    const nTap = Math.round(frac * vent.length), paso = nTap ? cand.length / nTap : 0;
    for (let i = 0; i < nTap; i++) {
      const em = cand[Math.floor(i * paso)]; if (!em) continue;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(triangulosElemento(malla, em).pos, 3)); g.computeVertexNormals();
      disenoG.add(new THREE.Mesh(g, muroMat));
    }
    if (ids.has('alero_norte')) for (const em of vent.filter((em) => /norte/i.test(porGuid.get(em.guid)?.nombre ?? ''))) {
      const b = new THREE.Box3().setFromBufferAttribute(new THREE.Float32BufferAttribute(triangulosElemento(malla, em).pos, 3));
      const s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
      const ejeX = s.x > s.z, sig = ejeX ? Math.sign(c.z - centroPlanta.z) : Math.sign(c.x - centroPlanta.x);
      const al = new THREE.Mesh(new THREE.BoxGeometry(ejeX ? s.x + 0.3 : 0.6, 0.1, ejeX ? 0.6 : s.z + 0.3), aleroMat);
      al.position.set(ejeX ? c.x : c.x + sig * 0.3, b.max.y + 0.15, ejeX ? c.z + sig * 0.3 : c.z); disenoG.add(al);
    }
    escenas[1].add(disenoG);
  }
  // Cubierta en el «después»: filas de paneles o plantas nativas sobre las azoteas planas (o el paño inclinado, solo paneles).
  let cubiertaG: any = null;
  const techos = malla.elementos.filter((em) => /azotea|cubierta|techo|roof/i.test(porGuid.get(em.guid)?.nombre ?? '')).map((em) => {
    const pz = triangulosElemento(malla, em).pos; const b = new THREE.Box3().setFromBufferAttribute(new THREE.Float32BufferAttribute(pz, 3));
    return { em, b, plano: b.max.y - b.min.y < 0.6, area: (b.max.x - b.min.x) * (b.max.z - b.min.z) };
  }).sort((x, y) => y.area - x.area);
  const inclinado = malla.anclajes?.techos?.length ? malla.anclajes.techos.reduce((m, x) => (x.area_m2 > m.area_m2 ? x : m)) : null;
  restr.pendienteTecho = techos.some((x) => x.plano) ? 0 : inclinado?.pendiente_grados ?? 0;
  // Paneles o plantas del plan sobre las caras reales de la cubierta (anclajes de la malla), alineados y a ≥ 0,5 m del borde;
  // si la malla no detectó cubiertas, se usa el método por nombre de elemento.
  /** Módulos que caben en toda la cubierta útil (todas las aguas, ≥ 0,5 m del borde, fuera de obstáculos); se cuenta una vez. */
  let totalPvC: number | null = null;
  function totalPv(): number {
    if (totalPvC == null) { const anc = malla.anclajes as any; if (!anc?.techos?.length) return (totalPvC = 0);
      const r = propuesta(THREE, { medida: 'paneles', techo: 'paneles', fachada: false, fraccion: 1 }, anc, [], obstaculosTecho()); r.grupo.traverse((o: any) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
      // respaldo por área si la grilla no cupo: techo inclinado = todas las aguas; plano = la mitad útil (supuesto del catálogo)
      const area = (anc.techos as any[]).reduce((s, x) => s + x.area_m2, 0), m2kwp = cat.fotovoltaica?.m2_por_kwp.valor ?? 5.5;
      totalPvC = r.total || Math.floor((area * ((restr.pendienteTecho ?? 0) > 5 ? 1 : 0.5)) / (m2kwp * 0.4)); }
    return totalPvC;
  }
  function ponerCubierta() {
    if (cubiertaG) { escenas[1].remove(cubiertaG); cubiertaG.traverse((o: any) => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); cubiertaG = null; }
    const pv = plan.pv, vd = plan.verde; if (!(pv?.kwp) && !(vd?.area)) return;
    const anc = malla.anclajes as any;
    if (!anc?.techos?.length) return ponerCubiertaPorNombre();
    const medida: Medida = pv?.kwp ? 'paneles' : 'verde', necesita = pv?.kwp ? Math.ceil(pv.kwp / 0.4) : Math.ceil((vd?.area ?? 0) / 1.2), obst = obstaculosTecho();
    const todo = propuesta(THREE, { medida, techo: medida as any, fachada: false, fraccion: 1 }, anc, [], obst);
    todo.grupo.traverse((o: any) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
    if (!todo.total) return ponerCubiertaPorNombre();
    cubiertaG = propuesta(THREE, { medida, techo: medida as any, fachada: false, fraccion: Math.min(1, necesita / todo.total) }, anc, [], obst).grupo;
    escenas[1].add(cubiertaG);
  }
  function ponerCubiertaPorNombre() {
    if (cubiertaG) { escenas[1].remove(cubiertaG); cubiertaG.traverse((o: any) => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); cubiertaG = null; }
    const pv = plan.pv, vd = plan.verde; if (!(pv?.kwp) && !(vd?.area)) return;
    cubiertaG = new THREE.Group(); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), E = new THREE.Euler();
    const planos = techos.filter((x) => x.plano);
    if (pv?.kwp && !planos.length && inclinado) {                       // techo inclinado: se cubre el paño mayor
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(inclinado.superficie, 3)); g.computeVertexNormals();
      cubiertaG.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x1b2f5e, roughness: 0.25, metalness: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })));
    }
    // celdas sobre las azoteas planas, en filas a lo largo del eje mayor de cada una, hasta completar lo que pide el plan
    const celdas = (paso: number, fila: number, n: number) => { const out: [number, number, number, boolean][] = [];
      for (const tc of planos) { const b = tc.b, ejeX = b.max.x - b.min.x >= b.max.z - b.min.z;
        const [a0, a1, c0, c1] = ejeX ? [b.min.x + 1, b.max.x - 1, b.min.z + 1, b.max.z - 1] : [b.min.z + 1, b.max.z - 1, b.min.x + 1, b.max.x - 1];
        for (let c = c0; c <= c1 - fila / 2; c += fila) for (let a = a0; a <= a1 - paso / 2; a += paso)
          out.push(ejeX ? [a + paso / 2, b.max.y, c + fila / 2, true] : [c + fila / 2, b.max.y, a + paso / 2, false]);
      }
      // se reparten parejo por toda la azotea (no desde una esquina), para que se vean desde cualquier lado del divisor
      if (out.length <= n) return out;
      const paso2 = out.length / n; return Array.from({ length: n }, (_, i) => out[Math.floor(i * paso2)]); };
    if (pv?.kwp && planos.length) {
      const n = Math.ceil(pv.kwp / 0.4), cs = celdas(1.1, 2.2, n);           // módulos de ~400 Wp (1,0 × 1,7 m), inclinados 10° al norte
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1.0, 0.04, 1.7), new THREE.MeshStandardMaterial({ color: 0x1b3a7a, roughness: 0.2, metalness: 0.7 }), cs.length);
      cs.forEach(([x, y, z, ejeX], i) => { E.set(ejeX ? -0.17 : 0, ejeX ? 0 : Math.PI / 2, ejeX ? 0 : 0.17); Q.setFromEuler(E); M.compose(P.set(x, y + 0.35, z), Q, S.set(1, 1, 1)); im.setMatrixAt(i, M); });
      cubiertaG.add(im);
    }
    if (vd?.area && planos.length) {
      const cs = celdas(0.9, 0.9, Math.min(6000, Math.round(vd.area / 0.81)));
      const base = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.08, 0.9), new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 1 }), cs.length);
      const plantas = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.32, 0), new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), cs.length);
      const tonos = [0x5f8f3e, 0x7ba34a, 0x3f6e3a, 0x9bb55a, 0xb9a24a].map((c) => new THREE.Color(c));
      cs.forEach(([x, y, z], i) => { const r = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
        M.compose(P.set(x, y + 0.05, z), Q.identity(), S.set(1, 1, 1)); base.setMatrixAt(i, M);
        M.compose(P.set(x + (r - 0.5) * 0.3, y + 0.2 + r * 0.1, z), Q.identity(), S.set(1.2, 0.6 + r * 0.9, 1.2)); plantas.setMatrixAt(i, M); plantas.setColorAt(i, tonos[Math.floor(r * tonos.length)]); });
      cubiertaG.add(base, plantas);
    }
    cubiertaG.traverse((o: any) => { if (o.isInstancedMesh) { o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; o.computeBoundingSphere(); o.frustumCulled = false; } });
    escenas[1].add(cubiertaG);
  }
  const escAct = () => plan.esc;
  const abiertas = new Set<string>();
  // pisos sobre el terreno: del mapa (altura / piso a piso) o del IFC (niveles distintos sin fundación ni cubierta, o la altura de la caja / 2,8 m)
  const pisosEdificio = (() => {
    const ed = opc.oportunidad?.datos.ed; if (ed?.altura_m) return Math.max(1, Math.round(ed.altura_m / 2.6));
    const nv = new Set(res.elementos.map((e) => e.piso).filter((x): x is string => !!x && !/fdn|fund|cimient|subterr|s[oó]tano|roof|cubierta|azotea|techo|top/i.test(x))).size;
    return Math.max(nv, Math.round((malla.caja.max[1] - Math.max(0, malla.caja.min[1])) / 2.8));
  })();
  const conPlantas = pisosEdificio >= 4;
  if (!conPlantas) { if (restr.cubierta === 'verde') restr.cubierta = 'paneles'; if (opc.oportunidad?.variante.techo === 'verde') opc.oportunidad.variante.techo = 'paneles'; }
  function pintar() {
    const e = escAct();
    for (const r of rangos) for (const lado of [0, 1]) {
      let c: [number, number, number];
      if (op && lado === 1 && opRes.has(r.guid)) c = hex('#f0a73a');
      else if (modo === 'materiales') c = lado === 1 && r.elem?.partidas.length && cuentaElemento(r.elem, cat, escAct()).cambia ? [0.86, 0.8, 1] : [1, 1, 1];   // lo que cambia, en lila tenue
      else if (!r.elem || !r.elem.partidas.length) c = SIN_DATO;
      else {
        const k = cuentaElemento(r.elem, cat, lado ? e : null);
        if (modo === 'carbono') c = rampa(k.co2 / Math.max(r.elem.volumen_m3, 1e-6));
        else c = lado && k.cambia && k.nivel ? hex(NIVEL_COLOR[restr.etapa === 'diseno' && k.nivel === 'tramite' ? 'revision' : k.nivel]) : cuentaElemento(r.elem, cat, e).cambia ? hex('#8d96a0') : NEUTRO;
      }
      const a = colores[lado][r.malla].array as Float32Array;
      for (let v = r.ini; v < r.ini + r.n; v++) { a[v * 3] = c[0]; a[v * 3 + 1] = c[1]; a[v * 3 + 2] = c[2]; }
    }
    for (const lado of [0, 1]) for (let m = 0; m < K; m++) colores[lado][m].needsUpdate = true;
    // vista realista (PBR, color blanco = textura tal cual) o de datos (color plano por elemento, con aristas)
    const real = modo === 'materiales'; for (const me of mallasM) me.material = real ? me.userData.real : me.userData.analitico; for (const ar of aristas) ar.visible = !real;
    raiz.querySelectorAll<HTMLButtonElement>('[data-n]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.n === nivel)));
    raiz.querySelectorAll<HTMLButtonElement>('[data-m]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === modo)));
    if (op) { const act = activas(op.variante); raiz.querySelectorAll<HTMLButtonElement>('[data-med]').forEach((b) => b.setAttribute('aria-pressed', String(act.includes(b.dataset.med as Medida)))); }
    leyenda.innerHTML = modo === 'carbono'
      ? `<b>Carbono incorporado por m³ de elemento</b> (A1-A3)<div class="ramp" style="background:linear-gradient(90deg,${RAMPA.map((c) => `rgb(${c.map((x) => Math.round(x * 255))})`).join(',')})"></div>
         <div style="display:flex;justify-content:space-between"><small>${INT_MIN} kg/m³</small><small>escala log.</small><small>${INT_MAX}+ kg/m³</small></div><span class="sw" style="background:#6e7681;margin-left:0"></span><small>sin partida en el catálogo</small>`
      : modo === 'cambios'
        ? `<b>Qué cambia y quién lo aprueba</b><br>${NIVELES.map((n) => `<span class="sw" style="background:${NIVEL_COLOR[n]}"></span>${NIVEL_TXT[n]}`).join('<br>')}<br><span class="sw" style="background:#8d96a0"></span>cambia (vista antes) <span class="sw" style="background:#c9ced6"></span>sin cambio`
        : `<b>Vista realista</b> <small>· ${esc(amb.info())}</small>`;
    if (plan.pv?.kwp) leyenda.innerHTML += `<br><span class="sw" style="background:#1b3a7a;margin-left:0"></span><small>paneles fotovoltaicos (${plan.pv.kwp.toLocaleString('es-CL')} kWp)</small>`;
    if (plan.verde?.area) leyenda.innerHTML += `<br><span class="sw" style="background:#7ba34a;margin-left:0"></span><small>techo verde (${plan.verde.area} m²)</small>`;
    for (const e of escenas) e.traverse((o: any) => { if ((o.isMesh || o.isInstancedMesh) && !o.userData.sombra) { o.userData.sombra = 1; if (!o.material?.transparent) o.castShadow = true; o.receiveShadow = true; } });
    sombraSucia = true; renderFicha(); pedir();
  }

  function fichaOportunidad() {
    const d = op!.datos, v = op!.variante; d.caras = d.caras.length ? d.caras : carasDe((malla.anclajes?.fachadas ?? []) as any);
    const os = orientaciones(d.caras); if (!v.orient || !os.includes(v.orient)) v.orient = os[0];
    const act = activas(v), evs = evaluar(d, cat, v), red = redAnual(cat);
    const lado = !!v.fachada;
    const K = act.map((m) => ({ m, k: kpis(d, cat, { ...v, medida: m }, red) }));
    const tot = (i: number) => K.reduce((s, x) => s + (x.k[i]?.n ?? 0), 0), totC = tot(1);
    const tiles = (L: Kpi[]) => `<div class="kpis">${L.map((x) => `<div class="kpi"><small>${esc(x.k)}</small><b class="${x.clase ?? ''}">${esc(x.v)}</b>${x.nota ? `<small>${esc(x.nota)}</small>` : ''}</div>`).join('')}</div>`;
    const sg = (x: number) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${fmtKg(Math.abs(x))}`;
    ficha.innerHTML = `${opc.neteo ?? ''}
      <h3 style="margin-top:${opc.neteo ? '14px' : '0'}">${opc.neteo ? 'Materiales y carbono (zeb)' : 'Impacto'} · ${act.length ? act.map((m) => esc(MEDIDA_CORTO[m])).join(' + ') : 'sin medidas'}</h3>
      ${!act.length ? '<p><small>Elige paneles o plantas para el techo y suma enredaderas en la fachada con los botones de arriba.</small></p>' : ''}
      ${act.length > 1 ? tiles([{ k: 'Inversión total', v: fmtCLP(tot(0)) }, { k: 'Carbono a 30 años total', v: sg(totC), clase: totC < 0 ? 'neg' : 'pos' }]) : ''}
      ${K.map((x) => `${act.length > 1 ? `<h4 style="margin:8px 0 2px">${esc(MEDIDA_CORTO[x.m])}</h4>` : ''}${tiles(x.k)}`).join('')}
      ${v.techo ? `<p><label for="op-fr">${v.techo === 'paneles' ? 'Paneles' : 'Jardineras'}: <b id="op-fr-txt">${Math.round((v.fraccion ?? FRACCION_DEFECTO) * 100)} %</b> del espacio útil libre${d.geo ? ` <small>(${d.geo.n} de ${d.geo.total})</small>` : ''}</label><br>
        <input id="op-fr" type="range" min="0" max="100" step="5" value="${Math.round((v.fraccion ?? FRACCION_DEFECTO) * 100)}" style="width:100%" aria-label="Porcentaje del espacio útil libre de la cubierta"></p>${v.techo === 'paneles' && d.pvLocal && d.geo ? `<p style="margin:2px 0 0"><b>Ahorro anual aprox.: <span class="neg">${fmtCLP(d.geo.n * 0.4 * d.pvLocal.anual * d.pvLocal.valorKwh)}</span></b> <small>(${Math.round(d.geo.n * 0.4 * d.pvLocal.anual).toLocaleString('es-CL')} kWh/año)</small></p>${barrasAhorro(d.pvLocal, d.geo.n * 0.4, fmtCLP)}<p class="si"><small>${esc(d.pvLocal.detalle)}. Tarifa ${d.pvLocal.tarifa} CLP/kWh, autoconsumo ${Math.round(d.pvLocal.autoconsumo * 100)} % (${d.pvLocal.autoconsumo === 1 ? 'edificio' : 'casa sin batería'}), excedente al 45 % de la tarifa. Sin sombra de vecinos.</small></p>` : ''}` : ''}
      ${v.fachada ? `<p><label>Lado de las enredaderas <select id="op-lado">${os.map((o) => `<option value="${o}" ${o === v.orient ? 'selected' : ''}>${o}</option>`).join('')}</select></label></p>` : ''}
      ${act.map((m) => { const e = evs.find((x) => x.medidas.includes(m)); return e ? tarjetaHTML(e, esc, { abierta: false }) : ''; }).join('')}
      <details class="op"><summary><b>Detalles del edificio y supuestos</b></summary>
        ${d.ed ? `<p><small>Fuente: ${esc(String(d.ed.fuente).replace(/_buildings$/, '').replace(/_/g, ' ').replace(/^./, (c: string) => c.toUpperCase()))} · altura ${d.ed.altura_m != null ? Math.round(d.ed.altura_m) + ' m' : 'sin dato'} (${esc(String(d.ed.alturaFuente).replace(/_/g, ' '))}, confianza ${esc(String(d.ed.confianza).replace(/_/g, ' '))})</small></p>` : ''}
        ${opc.etiqueta ? `<p><small>${esc(opc.etiqueta)}</small></p>` : ''}
        <p><small>${res.nombre === 'Modelo aproximado del mapa' ? 'Ventanas y equipos de techo <b>supuestos por regla</b> (25 % de vidrio por fachada, un piso cada 2,6 m en vivienda o 3,5 m en oficinas; equipos en ~20 % de la cubierta): paneles y plantas los evitan. ' : ''}Base de comparación: seguir usando y manteniendo el edificio desde hoy. A la izquierda el edificio actual; a la derecha la propuesta, con ${lado ? 'el lado' : 'la cubierta'} intervenido en naranjo.</small></p>
        <p><button class="zb" id="zeb-zip">Descargar proyecto (.zip)</button></p>
        ${op!.alCargarIfc ? `<p><label class="zb">${op!.alQuitarIfc ? 'Reemplazar el IFC' : 'Cargar un IFC para este edificio'} <input id="op-ifc" type="file" accept=".ifc" style="display:none"></label>
          ${op!.alQuitarIfc ? '<button class="zb" id="op-quitar">Quitar IFC (volver al modelo aproximado)</button>' : ''}</p>
          <p><small>Se guarda solo en este navegador, asociado a este edificio. Para que lo vea el equipo hay que subirlo al repositorio y declararlo en data/zeb/vinculos.json.</small></p>` : ''}
      </details>`;
    const re = () => { ponerOportunidad(); pintar(); };
    const zb = ficha.querySelector<HTMLButtonElement>('#zeb-zip'); if (zb) zb.onclick = () => descargarProyecto();
    const fr = ficha.querySelector<HTMLInputElement>('#op-fr');
    if (fr) { fr.oninput = () => { v.fraccion = +fr.value / 100; ficha.querySelector('#op-fr-txt')!.textContent = `${fr.value} %`; ponerOportunidad(); sombraSucia = true; pedir(); };
      fr.onchange = () => { const y = ficha.scrollTop; renderFicha(); ficha.scrollTop = y; ficha.querySelector<HTMLInputElement>('#op-fr')?.focus(); }; }
    const sl = ficha.querySelector<HTMLSelectElement>('#op-lado'); if (sl) sl.onchange = () => { v.orient = sl.value; re(); };
    const num = (id: string) => { const x = parseFloat(ficha.querySelector<HTMLInputElement>(id)?.value ?? ''); return Number.isFinite(x) ? x : undefined; };
    for (const id of ['#op-u1', '#op-u2', '#op-sis']) { const el = ficha.querySelector<HTMLInputElement>(id); if (el) el.onchange = () => { d.insumos = { uActual: num('#op-u1'), uPropuesta: num('#op-u2'), sistema: ficha.querySelector<HTMLSelectElement>('#op-sis')!.value as any }; renderFicha(); }; }
    const fi = ficha.querySelector<HTMLInputElement>('#op-ifc'); if (fi) fi.onchange = () => { const f = fi.files?.[0]; if (f) { cerrar(true); op!.alCargarIfc!(f); } };
    const qi = ficha.querySelector<HTMLButtonElement>('#op-quitar'); if (qi) qi.onclick = () => { cerrar(true); op!.alQuitarIfc!(); };
  }
  const previas = new Map<string, Plan>();
  /** Plan con la medida agregada a la fuerza (aunque alargue la obra o cueste), para mostrar «si la agregas». */
  const conMedida = (clave: string) => {
    const k = `${plan.id}|${clave}`;
    if (!previas.has(k)) previas.set(k, planificar(res, cat, { ...restr, forzadas: [...restr.forzadas, clave], excluidas: restr.excluidas.filter((x) => x !== clave) }, ctxObra));
    return previas.get(k)!;
  };
  /** Descarga del proyecto: IFC original, modelo propuesto (OBJ con paneles, plantas y cambios), plan y cambios (JSON, CSV) y un README. */
  async function descargarProyecto() {
    const fecha = new Date().toISOString().slice(0, 10), base = (res.nombre || 'proyecto').replace(/[^\w-]+/g, '_').slice(0, 40);
    const datos: any = op ? { edificio: op.datos.ed, variante: op.variante, impacto: activas(op.variante).map((m) => ({ medida: m, kpis: kpis(op.datos, cat, { ...op.variante, medida: m }, redAnual(cat)) })) } : exportar(plan, res, cat);
    datos.ubicacion = opc.ubicacion ? { comuna: opc.ubicacion.comuna, region: opc.ubicacion.region, fuente: opc.ubicacion.fuente } : null; datos.alertas = opc.alertas ?? []; datos.pv_local = ctxObra.pv_local ?? null;
    const csv = op ? '' : ['partida;medida;nombre;delta_costo_clp;delta_co2_kg;dias;aprueba', ...plan.cambios.map((c) => [c.partida, c.op.id, `"${c.op.nombre}"`, Math.round(c.dc), Math.round(c.de), c.dias, `"${c.op.viabilidad.aprueba}"`].join(';'))].join('\n');
    const archivos: { nombre: string; datos: Uint8Array | string }[] = [
      { nombre: 'LEEME.txt', datos: `Zero Extra Budget · ${res.nombre} · ${fecha}\n\n- modelo_original.ifc: el BIM que se evaluó${opc.ifc ? '' : ' (no disponible: modelo aproximado del mapa)'}.\n- modelo_propuesto.obj: la escena «después» (cambios, paneles, plantas, enredaderas) para abrir en Blender, Rhino o SketchUp.\n- plan.json: cambios, impacto, ubicación, normativa y supuestos.\n${csv ? '- cambios.csv: lista de cambios con costo y carbono.\n' : ''}\nLas cifras son estimaciones con las fuentes y supuestos indicados en plan.json; no reemplazan el cálculo estructural ni la revisión de la DOM.\n` },
      { nombre: 'plan.json', datos: JSON.stringify(datos, null, 1) }, { nombre: 'modelo_propuesto.obj', datos: obj(THREE, escenas[1]) }];
    if (csv) archivos.push({ nombre: 'cambios.csv', datos: '\ufeff' + csv });
    if (opc.ifc) archivos.push({ nombre: 'modelo_original.ifc', datos: new Uint8Array(opc.ifc.buf) });
    const a = document.createElement('a'); a.href = URL.createObjectURL(zip(archivos)); a.download = `${base}_${fecha}.zip`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function renderFicha() {
    if (op) return fichaOportunidad();
    const e = plan.esc;
    const cl = (v: number) => (v > 0 ? 'pos' : v < 0 ? 'neg' : '');
    const sg = (v: number, f: (x: number) => string) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${f(Math.abs(v))}`;
    const enPlan = new Set(plan.cambios.map((c) => c.clave));
    const total30 = (p: Plan) => p.esc.delta_co2_kg + p.op30 + (p.pv?.neto30 ?? 0);
    const tarjeta = (c: Candidato) => {
      const niv = (restr.etapa === 'diseno' && c.op.viabilidad.nivel === 'tramite' ? 'revision' : c.op.viabilidad.nivel) as Nivel;
      const marcado = !restr.excluidas.includes(c.clave), en = enPlan.has(c.clave), forz = restr.forzadas.includes(c.clave);
      const pq = !en && marcado ? plan.porQueNo.find((d) => d.partida === c.partida && d.op?.id === c.op.id) : null;
      let si = '';
      if (!en && marcado) { const p2 = conMedida(c.clave), d30 = total30(p2) - total30(plan), dc = p2.esc.delta_costo - plan.esc.delta_costo;
        si = `<p class="si"><b>Si la agregas:</b> ${sg(d30, fmtKg)} a 30 años · ${dc ? sg(dc, fmtCLP) : 'mismo costo'}${p2.dias > plan.dias ? ` · <span class="pos">+${p2.dias - plan.dias} días de obra</span>` : ''}${p2.esc.delta_costo > 0 ? ' · <span class="pos">supera el presupuesto</span>' : ''}
          <button class="btn mini" data-forzar="${c.clave}">Agregar</button></p>`; }
      return `<div class="cambio${en ? '' : ' off'}" style="--c:${en ? NIVEL_COLOR[niv] : '#6e7681'}">
        <input type="checkbox" data-clave="${c.clave}" ${marcado ? 'checked' : ''} aria-label="Considerar «${esc(c.op.nombre)}»">
        <details data-clave="${c.clave}" ${abiertas.has(c.clave) ? 'open' : ''}><summary><h4>${esc(c.op.nombre)}</h4>${forz ? ' <span class="tag">agregada por ti</span>' : en ? '' : marcado ? ' <span class="tag">no elegida</span>' : ' <span class="tag">desmarcada</span>'}</summary>
          <p>${esc(c.op.descripcion ?? '')}</p>
          <ul class="ef">
            <li><b>Carbono</b> <span class="${cl(c.de)}">${sg(c.de, fmtKg)}</span>${c.kwh ? ` · <b>Operación</b> <span class="neg">${sg(c.op30, fmtKg)} en 30 años</span>` : ''} · <b>Costo</b> <span class="${cl(c.dc)}">${sg(c.dc, fmtCLP)}</span></li>
            ${c.dias ? `<li><b>Plazo</b> <span class="pos">+${c.dias} días</span> <small>${esc(c.diasDetalle.split(':')[0])}</small></li>` : ''}
            <li><b>Estructura</b> ${c.op.estructura?.tipo === 'ninguno' ? 'sin efecto' : esc(c.op.estructura?.texto ?? 'sin dato')}</li>
            <li><b>Aprueba</b> <span class="nv" style="--c:${NIVEL_COLOR[niv]}">${esc(NIVEL_TXT[niv])}</span></li>
          </ul>
          ${pq ? `<p class="si"><small>No entra: ${esc(pq.motivo)}</small></p>` : ''}${si}${forz ? `<p class="si"><button class="btn mini" data-quitar="${c.clave}">Quitar</button></p>` : ''}
          <details><summary><small>Fuentes</small></summary><small>${esc(c.op.co2.fuente)} (${esc(c.op.co2.tipo)})<br>${esc(c.op.costo.fuente)} (${esc(c.op.costo.tipo)})${c.op.operacion ? `<br>${esc(c.opTexto)}` : ''}</small></details>
        </details></div>`;
    };
    const visibles = plan.candidatos.filter((c) => c.estado !== 'excluida' || restr.excluidas.includes(c.clave));
    const ordenP = Object.keys(cat.partidas);
    const grupo = (cid: string, nombre: string) => {
      const cs = visibles.filter((c) => (enPlan.has(c.clave) || restr.excluidas.includes(c.clave)) && (cat.partidas[c.partida].categoria ?? 'interiores') === cid)
        .sort((x, y) => ordenP.indexOf(x.partida) - ordenP.indexOf(y.partida) || cat.partidas[x.partida].opciones.indexOf(x.op) - cat.partidas[y.partida].opciones.indexOf(y.op));
      if (!cs.length) return '';
      const sel = cs.filter((c) => enPlan.has(c.clave));
      return `<details class="grupo" data-grupo="${cid}" ${abiertas.has('g:' + cid) ? 'open' : ''}><summary><h3>${esc(nombre)}</h3><small>${sel.length}/${cs.length}${sel.length ? ` · ${sg(sel.reduce((s, c) => s + c.de30, 0), fmtKg)}` : ''}</small></summary>${cs.map(tarjeta).join('')}</details>`;
    };
    const pv = plan.pv, vd = plan.verde, fv = cat.fotovoltaica, tv = cat.techo_verde;
    const opcionCub = (id: Restricciones['cubierta'], txt: string) => `<button data-cub="${id}" aria-pressed="${restr.cubierta === id}">${txt}</button>`;
    const cub = `<h3>Cubierta: qué agregar con el ahorro</h3>
      <div class="seg" role="group" aria-label="Qué agregar en la cubierta">${opcionCub('nada', 'Nada')}${opcionCub('paneles', 'Paneles')}${conPlantas ? opcionCub('verde', 'Plantas') : ''}</div>${conPlantas ? '' : `<p class="si"><small>Plantas en la cubierta: solo en edificios de 4 pisos o más (este tiene ${pisosEdificio}).</small></p>`}
      ${restr.cubierta === 'paneles' && pv && totalPv() ? `<p><label for="zeb-pvfr">Paneles: <b id="zeb-pvfr-t">${Math.round((pv.kwp / 0.4 / totalPv()) * 100)} %</b> de la cubierta útil <small>(${Math.round(pv.kwp / 0.4)} de ${totalPv()} módulos${(restr.pendienteTecho ?? 0) > 5 ? '; con techo inclinado, 100 % es todo el techo' : ''})</small></label><br>
        <input id="zeb-pvfr" type="range" min="0" max="100" step="5" value="${Math.round((pv.kwp / 0.4 / totalPv()) * 100)}" style="width:100%" aria-label="Porcentaje de la cubierta con paneles"></p>
        ${e.delta_costo > 0 ? `<p class="si"><small><b class="pos">Supera el ahorro en ${fmtCLP(e.delta_costo)}</b>: con este porcentaje el presupuesto sube.</small></p>` : ''}
        ${ctxObra.pv_local ? `<p style="margin:4px 0 0"><b>Ahorro anual aprox.: <span class="neg">${fmtCLP(pv.kwp * ctxObra.pv_local.anual * ctxObra.pv_local.valorKwh)}</span></b> en la cuenta de luz <small>(${Math.round(pv.kwp * ctxObra.pv_local.anual).toLocaleString('es-CL')} kWh/año)</small></p>
          ${barrasAhorro(ctxObra.pv_local, pv.kwp, fmtCLP)}<p class="si"><small>${esc(ctxObra.pv_local.detalle)}. Tarifa ${ctxObra.pv_local.tarifa} CLP/kWh; autoconsumo ${Math.round(ctxObra.pv_local.autoconsumo * 100)} % (${ctxObra.pv_local.autoconsumo === 1 ? 'edificio: servicios comunes o autoconsumo colectivo' : 'casa sin batería, según estudios de 30-38 %'}); el resto se inyecta con netbilling al 45 % de la tarifa. El ahorro de la cuenta no paga la obra.</small></p>` : ''}` : ''}
      ${restr.cubierta === 'paneles' && pv ? `<ul class="ef"><li><b>${pv.kwp.toLocaleString('es-CL')} kWp</b> en ${(pv.kwp * (fv?.m2_por_kwp.valor ?? 5.5)).toFixed(0)} m² · ${fmtCLP(pv.costo)} <small>(${pv.limite === 'presupuesto' ? 'lo limita el ahorro' : pv.limite === 'techo' ? 'lo limita el techo' : 'sin ahorro para pagarlos'})</small></li>
        <li><b>Carbono</b> <span class="pos">+${fmtKg(pv.co2)}</span> al instalar · se netea ${pv.anioNeteo ? `en el año ${pv.anioNeteo}` : 'después de 30 años'} · <span class="${cl(pv.neto30)}">${sg(pv.neto30, fmtKg)} a 30 años</span></li>
        <li><b>Energía</b> ${Math.round(pv.kwh1).toLocaleString('es-CL')} kWh el primer año</li></ul>` : ''}
      ${restr.cubierta === 'verde' && vd && tv ? (vd.limite === 'pendiente' ? `<p class="si"><small>El techo tiene ${Math.round(vd.pendiente)}° de pendiente: un techo verde extensivo no se sostiene sobre ${tv.pendiente_max_grados}°.</small></p>` : `<ul class="ef">
        <li><b>${vd.area} m²</b> de plantas nativas de secano · ${fmtCLP(vd.costo)} <small>(${vd.limite === 'presupuesto' ? 'lo limita el ahorro' : vd.limite === 'techo' ? 'lo limita el techo' : 'sin ahorro para pagarlo'}; precio estimado)</small></li>
        <li><b>Agua</b> retiene ~${Math.round(tv.retencion.valor * 100)} % de la lluvia · riego ${Math.round(vd.riego_m3).toLocaleString('es-CL')} m³/año</li>
        <li><b>Carbono</b> <span class="pos">+${fmtKg(vd.co2)}</span> al construir · <span class="${verdeM2(cat).neto < 0 ? 'neg' : 'pos'}">${verdeM2(cat).neto < 0 ? '−' : '+'}${fmtKg(Math.abs(vd.area * verdeM2(cat).neto))} a 30 años</span> con mantención y captura <small>(Kuronuma 2018, Getter 2009)</small></li>
        <li><b>Estructura</b> ${esc(tv.estructura.texto)}</li></ul>`) : ''}`;
    const cats = (cat.categorias ?? []).filter((c) => c.id !== 'energia');
    // BIM 06-12: impacto primero (carbono, costo, balance a 30 años, plazo); el detalle por partida va plegado debajo
    const b30 = total30(plan);
    ficha.innerHTML = `${opc.neteo ?? ''}
      <h3 style="margin-top:0">Impacto · materiales con el mismo presupuesto</h3>
      <div class="kpis">
        <div class="kpi hero"><small>Carbono de materiales (A1-A3)</small><b class="${cl(e.delta_co2_kg)}">${sg(e.delta_co2_kg, fmtKg)} · ${e.delta_co2_pct.toLocaleString('es-CL')} %</b><small>de ${fmtKg(e.co2_base_kg)} a ${fmtKg(e.co2_kg)}</small></div>
        <div class="kpi"><small>Inversión</small><b class="${cl(e.delta_costo)}">${e.delta_costo === 0 ? 'igual' : sg(e.delta_costo, fmtCLP)}</b><small>base ${fmtCLP(e.costo_base)}</small></div>
        <div class="kpi"><small>${plan.kwh || pv?.kwp ? 'Carbono a 30 años' : 'Plazo de obra'}</small><b class="${plan.kwh || pv?.kwp ? cl(b30) : plan.dias ? 'pos' : ''}">${plan.kwh || pv?.kwp ? sg(b30, fmtKg) : plan.dias ? `+${plan.dias} días` : 'igual'}</b>${plan.kwh || pv?.kwp ? `<small>${pv?.kwp ? `${Math.round(pv.kwh1).toLocaleString('es-CL')} kWh/año de paneles` : 'con energía de operación'}${plan.dias ? ` · +${plan.dias} días` : ''}</small>` : ''}</div>
      </div>
      <p class="resumen" style="color:var(--tx2)">${plan.cambios.length} cambio${plan.cambios.length === 1 ? '' : 's'} de especificación${pv?.kwp ? ` y ${pv.kwp.toLocaleString('es-CL')} kWp de paneles` : vd?.area ? ` y ${vd.area} m² de techo verde` : ''}. Cada uno dice quién lo aprueba.</p>
      ${cats.map((c) => grupo(c.id, c.nombre)).join('')}
      ${(() => { const otras = visibles.filter((c) => !enPlan.has(c.clave) && !restr.excluidas.includes(c.clave)); return otras.length ? `<details class="grupo" data-grupo="otras" ${abiertas.has('g:otras') ? 'open' : ''}><summary><h3>Otras opciones evaluadas</h3><small>${otras.length} no entran al plan</small></summary>
        <p style="margin:4px 0"><small>No suman al antes/después. Cada una dice por qué no entra y qué pasaría si la agregas.</small></p>${otras.map(tarjeta).join('')}</details>` : ''; })()}
      ${cub}
      ${(opc.alertas?.length || opc.ubicacion) ? `<h3>Normativa según la ubicación</h3>
        <p style="margin:2px 0 6px"><small>${opc.ubicacion?.comuna ? `${esc(opc.ubicacion.comuna)}, ${esc(opc.ubicacion.region ?? '')}` : 'Sin comuna'} · ${esc(opc.ubicacion?.fuente ?? '')}</small></p>
        ${(() => { const N0 = opc.ubicacion?.normas; if (!N0) return ''; const A = aplicables(N0, !!opc.alertas?.length, ctxObra.viviendas ?? null), N = { ...N0, ...A }; const z = N.zonas;
          const zt = z.length ? `<li><b>Zona térmica ${z.map((x) => x.zona + (x.altitud !== '-' ? ` (${esc(x.altitud)} m)` : '')).join(' / ')}</b>: U máx. techo ${N.u[z[0].zona]?.techo?.toLocaleString('es-CL') ?? '—'}, muro ${N.u[z[0].zona]?.muro?.toLocaleString('es-CL') ?? '—'}, piso ventilado ${N.u[z[0].zona]?.piso_ventilado?.toLocaleString('es-CL') ?? '—'} W/m²K (OGUC 4.1.10, DS 15/2024)${N.pda.length ? '; si hay plan de descontaminación, rigen sus exigencias' : ''}.</li>` : '';
          return `<details class="grupo" data-grupo="req" ${abiertas.has('g:req') ? 'open' : ''}><summary><h3>Requisitos para vivienda nueva</h3><small>${N.pda.length + N.nacionales.length + (z.length ? 1 : 0)} que aplican</small></summary>
            <ul class="ef">${zt}${N.pda.map((p) => `<li><b>${esc(p.nombre)}</b> (<a href="${p.url}" target="_blank" rel="noopener">${esc(p.norma)}</a>): ${esc(p.vivienda_nueva)} <small>${esc(p.verificado)}</small></li>`).join('')}
            ${N.nacionales.map((x) => `<li><b>${esc(x.titulo)}</b>: ${esc(x.detalle)} <small><a href="${x.url}" target="_blank" rel="noopener">${esc(x.norma)}</a></small></li>`).join('')}</ul></details>
            <details class="grupo" data-grupo="fin" ${abiertas.has('g:fin') ? 'open' : ''}><summary><h3>Financiamiento verde e incentivos</h3><small>${N.incentivos.length} para obra nueva en ${esc(opc.ubicacion?.comuna ?? 'Chile')}</small></summary>
            <p style="margin:4px 0"><small>Créditos y bonos verdes, incentivos del plan regulador y subsidios. Las condiciones de bancos y fondos se cotizan; los incentivos urbanos exigen certificación (CVS o calificación energética).</small></p>
            ${['vigente|comercial|transitorio'].map((g, gi) => { const L = N.incentivos.filter((i) => new RegExp(`^(${g})$`).test(i.estado)); return L.length ? `<h4 style="margin:8px 0 2px">${['Disponibles', 'Por confirmar', 'Cerrados o vencidos (referencia)'][gi]}</h4><ul class="ef">${L.map((i) => `<li><b>${esc(i.nombre)}</b>${i.cut.length ? ' <span class="tag">local</span>' : ''} <small>${esc(i.estado)}</small>${gi < 2 && i.monto ? `<br><small>${esc(i.monto)}</small>` : ''}</li>`).join('')}</ul>` : ''; }).join('')}
            </details>`; })()}
        ${(opc.alertas ?? []).map((a) => `<div class="alerta ${a.nivel}"><b>${a.nivel === 'incumple' ? '⚠ Incumple' : '⚠ Revisar'}: ${esc(a.titulo)}</b>
          <p>${esc(a.detalle)}</p>${a.justificar ? `<p><b>Cómo justificar:</b> ${esc(a.justificar)}</p>` : ''}
          <p><small>${a.elementos.length} elemento(s): ${a.elementos.slice(0, 3).map(esc).join('; ')}${a.elementos.length > 3 ? '…' : ''} · <a href="${a.url}" target="_blank" rel="noopener">${esc(a.norma)}</a></small></p></div>`).join('') || ''}` : ''}
      <details class="pie"><summary><small>Supuestos, descartes y fuentes</small></summary><small>
        ${plan.porQueNo.filter((d) => d.paso !== 'usuario' && (!d.op || !visibles.some((c) => c.op.id === d.op!.id))).map((d) => `✗ ${esc(d.nombre)}: ${esc(d.motivo)}`).join('<br>')}<br><br>
        ${cat.advertencias.map(esc).join('<br>')}<br>${esc(plan.ctx.fuente)}<br>Plan ${plan.id} · catálogo ${esc(cat.version)}</small><br>
        <button class="btn mini" id="zeb-exportar">Descargar plan (JSON)</button></details>
      <p><button class="btn" id="zeb-zip" style="width:100%">Descargar proyecto (.zip)</button></p>`;
    const mantener = (f: () => void) => { const y = ficha.scrollTop; f(); ficha.scrollTop = y; };
    ficha.querySelectorAll<HTMLInputElement>('input[data-clave]').forEach((cb) => (cb.onchange = () => mantener(() => {
      const k = cb.dataset.clave!; restr.excluidas = cb.checked ? restr.excluidas.filter((x) => x !== k) : [...restr.excluidas, k];
      restr.forzadas = restr.forzadas.filter((x) => x !== k); recalcular(); })));
    ficha.querySelectorAll<HTMLButtonElement>('[data-forzar]').forEach((b) => (b.onclick = () => mantener(() => { restr.forzadas = [...restr.forzadas, b.dataset.forzar!]; recalcular(); })));
    ficha.querySelectorAll<HTMLButtonElement>('[data-quitar]').forEach((b) => (b.onclick = () => mantener(() => { restr.forzadas = restr.forzadas.filter((x) => x !== b.dataset.quitar); recalcular(); })));
    const pvR = ficha.querySelector<HTMLInputElement>('#zeb-pvfr');
    if (pvR) { pvR.oninput = () => { ficha.querySelector('#zeb-pvfr-t')!.textContent = `${pvR.value} %`; }; pvR.onchange = () => mantener(() => { restr.pvKwp = Math.round((+pvR.value / 100) * totalPv()) * 0.4; recalcular(); }); }
    ficha.querySelectorAll<HTMLButtonElement>('[data-cub]').forEach((b) => (b.onclick = () => mantener(() => { restr.cubierta = b.dataset.cub as Restricciones['cubierta']; recalcular(); })));
    ficha.querySelectorAll<HTMLDetailsElement>('details[data-grupo]').forEach((d) => (d.ontoggle = () => { d.open ? abiertas.add('g:' + d.dataset.grupo) : abiertas.delete('g:' + d.dataset.grupo); }));
    ficha.querySelectorAll<HTMLDetailsElement>('details[data-clave]').forEach((d) => (d.ontoggle = () => { d.open ? abiertas.add(d.dataset.clave!) : abiertas.delete(d.dataset.clave!); }));
    const zb2 = ficha.querySelector<HTMLButtonElement>('#zeb-zip'); if (zb2) zb2.onclick = () => descargarProyecto();
    ficha.querySelector<HTMLButtonElement>('#zeb-exportar')!.onclick = () => {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(exportar(plan, res, cat), null, 1)], { type: 'application/json' }));
      a.download = `${plan.id}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
  }

  // ---------- selección de elementos ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function elegir(x: number, y: number) {
    const r = lienzo.getBoundingClientRect(), lado = x - r.left < r.width * split ? 0 : 1;
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, cam);
    const hit = ray.intersectObjects(escenas[lado].children.filter((o: any) => o.userData.malla !== undefined), false)[0];
    if (!hit) { info.style.display = 'none'; return; }
    const m = hit.object.userData.malla as number, v = hit.faceIndex * 3;
    const rg = rangos.find((g) => g.malla === m && v >= g.ini && v < g.ini + g.n);
    if (!rg) return;
    const el = rg.elem;
    if (!el) { info.innerHTML = `<b>Elemento sin cubicar</b><br><small>${esc(rg.guid)}</small>`; info.style.display = 'block'; return; }
    const a = cuentaElemento(el, cat, null), d = cuentaElemento(el, cat, escAct());
    // partidas del elemento (incluye el acero que lleva dentro el hormigón) con su material antes → después
    const filas = [...el.partidas.map((p) => ({ k: p.partida, cant: p.cantidad })),
      ...Object.entries(cat.partidas).filter(([, P]) => P.cantidad_desde && !P.diseno && el.partidas.some((x) => x.partida === P.cantidad_desde!.partida))
        .map(([k, P]) => ({ k, cant: el.partidas.filter((x) => x.partida === P.cantidad_desde!.partida).reduce((s, x) => s + x.cantidad, 0) * (P.cantidad_desde!.kg_por_m3 ?? P.cantidad_desde!.factor ?? 1) }))];
    const items = filas.map(({ k, cant }) => { const P = cat.partidas[k], o = opcionElegida(cat, k, escAct())?.op ?? null; return { P, o, cant }; });
    const cambian = items.filter((x) => x.o), dC = d.co2 - a.co2, dP = d.costo - a.costo;
    const sgn = (v: number, f: (x: number) => string) => (v ? `${v > 0 ? '+' : '−'}${f(Math.abs(v))}` : 'igual');
    info.innerHTML = `<b>${esc(el.nombre ?? el.clase)}</b><br><small>${esc(el.piso ?? 'sin piso')} · ${el.volumen_m3.toLocaleString('es-CL', { maximumFractionDigits: 1 })} m³</small>
      <p style="margin:6px 0">${cambian.length ? `<b>Cambia ${cambian.length === 1 ? 'un material' : `${cambian.length} materiales`}</b>; la forma del elemento no cambia.` : '<b>Sin cambios</b> en este elemento.'}</p>
      ${cambian.length ? `<ul style="margin:0 0 6px 16px;padding:0">${cambian.map(({ P, o, cant }) => `<li><b>${esc(P.nombre.split(' (')[0].replace(/^(Hormigón premezclado) en .*/, '$1'))}</b> <small>(${cant.toLocaleString('es-CL', { maximumFractionDigits: 1 })} ${esc(P.unidad)})</small><br>→ ${esc(o!.nombre.split(' (')[0])}</li>`).join('')}</ul>` : ''}
      ${items.length > cambian.length ? `<p style="margin:0 0 6px"><small>Se mantiene: ${items.filter((x) => !x.o).map((x) => esc(x.P.nombre.split(' (')[0].replace(/^(Hormigón premezclado) en .*/, '$1').toLowerCase())).join(', ')}.</small></p>` : ''}
      <table style="width:100%;border-collapse:collapse;font-size:12px"><tr><td></td><th style="text-align:right">Antes</th><th style="text-align:right">Después</th><th style="text-align:right">Cambio</th></tr>
        <tr><td>Carbono</td><td style="text-align:right">${fmtKg(a.co2)}</td><td style="text-align:right">${fmtKg(d.co2)}</td><td style="text-align:right" class="${dC < 0 ? 'neg' : dC > 0 ? 'pos' : ''}">${sgn(dC, fmtKg)}</td></tr>
        <tr><td>Costo</td><td style="text-align:right">${fmtCLP(a.costo)}</td><td style="text-align:right">${fmtCLP(d.costo)}</td><td style="text-align:right" class="${dP < 0 ? 'neg' : dP > 0 ? 'pos' : ''}">${sgn(dP, fmtCLP)}</td></tr></table>
      ${d.nivel ? `<p style="margin:6px 0 0"><small>Aprueba:</small> <span style="color:${NIVEL_COLOR[d.nivel]}">${esc(NIVEL_TXT[d.nivel])}</span></p>` : ''}`;
    info.style.display = 'block';
  }

  // ---------- interacción ----------
  let arrastre: null | { x: number; y: number; tipo: 'orbita' | 'pan' | 'divisor'; mov: number } = null;
  divEl.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); arrastre = { x: ev.clientX, y: ev.clientY, tipo: 'divisor', mov: 0 }; divEl.setPointerCapture(ev.pointerId); });
  lienzo.addEventListener('pointerdown', (ev) => { arrastre = { x: ev.clientX, y: ev.clientY, tipo: ev.button === 2 || ev.shiftKey ? 'pan' : 'orbita', mov: 0 }; lienzo.setPointerCapture(ev.pointerId); });
  lienzo.addEventListener('contextmenu', (ev) => ev.preventDefault());
  const mover = (ev: PointerEvent) => {
    if (!arrastre) return;
    const dx = ev.clientX - arrastre.x, dy = ev.clientY - arrastre.y; arrastre.x = ev.clientX; arrastre.y = ev.clientY; arrastre.mov += Math.abs(dx) + Math.abs(dy);
    if (arrastre.tipo === 'divisor') { const r = lienzo.getBoundingClientRect(); split = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)); }
    else if (arrastre.tipo === 'orbita') { orb.az -= dx * 0.008; orb.el = Math.max(-0.1, Math.min(1.45, orb.el + dy * 0.006)); }
    else { const f = orb.dist * 0.0018, d = new THREE.Vector3(Math.cos(orb.az), 0, -Math.sin(orb.az)); orb.objetivo.addScaledVector(d, -dx * f); orb.objetivo.y += dy * f; }
    pedir();
  };
  lienzo.addEventListener('pointermove', mover); divEl.addEventListener('pointermove', mover);
  const soltar = (ev: PointerEvent) => { if (arrastre && arrastre.tipo !== 'divisor' && arrastre.mov < 4) elegir(ev.clientX, ev.clientY); arrastre = null; };
  lienzo.addEventListener('pointerup', soltar); divEl.addEventListener('pointerup', () => (arrastre = null));
  lienzo.addEventListener('wheel', (ev) => { ev.preventDefault(); orb.dist = Math.max(radio * 0.4, Math.min(radio * 12, orb.dist * Math.exp(ev.deltaY * 0.0012))); pedir(); }, { passive: false });
  const teclas = (ev: KeyboardEvent) => {
    const k = ev.key;
    if (k === 'Escape') return cerrar();
    if (k === 'ArrowLeft') orb.az += 0.1; else if (k === 'ArrowRight') orb.az -= 0.1;
    else if (k === 'ArrowUp') orb.el = Math.min(1.45, orb.el + 0.08); else if (k === 'ArrowDown') orb.el = Math.max(-0.1, orb.el - 0.08);
    else if (k === '+' || k === '=') orb.dist *= 0.88; else if (k === '-') orb.dist *= 1.14;
    else if (k === '[') split = Math.max(0, split - 0.05); else if (k === ']') split = Math.min(1, split + 0.05);
    else return;
    ev.preventDefault(); pedir();
  };
  lienzo.addEventListener('keydown', teclas); divEl.addEventListener('keydown', (ev) => {
    ev.stopPropagation(); const k = ev.key === 'ArrowLeft' ? '[' : ev.key === 'ArrowRight' ? ']' : ev.key;
    teclas(new KeyboardEvent('keydown', { key: k })); if (ev.key.startsWith('Arrow')) ev.preventDefault();
  });
  const teclaGlobal = (ev: KeyboardEvent) => { if (ev.key === 'Escape') cerrar(); };
  document.addEventListener('keydown', teclaGlobal);
  raiz.querySelectorAll<HTMLButtonElement>('[data-n]').forEach((b) => (b.onclick = () => { nivel = b.dataset.n as Nivel; recalcular(); }));
  raiz.querySelectorAll<HTMLButtonElement>('[data-m]').forEach((b) => (b.onclick = () => { modo = b.dataset.m as Modo; pintar(); }));
  raiz.querySelector<HTMLButtonElement>('#zeb-cerrar')!.onclick = () => cerrar();
  const hEl = raiz.querySelector<HTMLInputElement>('#zeb-hora')!, hT = raiz.querySelector<HTMLElement>('#zeb-hora-t')!;
  const fmtH = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
  hEl.value = String(amb.hora); hT.textContent = fmtH(amb.hora);
  const estEl = raiz.querySelector<HTMLSelectElement>('#zeb-estacion');
  if (estEl) estEl.onchange = () => { const y = new Date().getUTCFullYear(); orientarSol(opc.entorno?.rot ?? 0, estEl.value === 'verano' ? new Date(Date.UTC(y, 11, 21, 12)) : estEl.value === 'invierno' ? new Date(Date.UTC(y, 5, 21, 12)) : null); hEl.oninput!(new Event('input')); };
  hEl.oninput = () => { amb.ponerHora(+hEl.value); sombraSucia = true; hT.textContent = fmtH(+hEl.value); if (modo === 'materiales') leyenda.innerHTML = `<b>Vista realista</b> <small>· ${esc(amb.info())}</small>`; pedir(); };
  raiz.querySelectorAll<HTMLButtonElement>('[data-med]').forEach((b) => (b.onclick = () => { if (!op) return; const v = op.variante, m = b.dataset.med as Medida; activas(v);
    // techo: paneles o plantas (uno a la vez, se puede apagar); enredaderas se suman o se quitan
    if (m === 'trepadoras') v.fachada = !v.fachada; else v.techo = v.techo === m ? null : m;
    v.medida = v.techo ?? (v.fachada ? 'trepadoras' : m); ponerOportunidad(); pintar(); }));

  /** reemplazo = true cuando el visor se cierra para reabrirse con otro modelo (no avisa al mapa). */
  function cerrar(reemplazo = false) {
    if (!vivo) return; vivo = false;
    try { frQuitar?.(); } catch (e) { console.warn('[zeb] fotorreal al cerrar', e); }
    document.removeEventListener('keydown', teclaGlobal);
    for (const s of escenas) s.traverse((o: any) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
    amb.liberar(); renderer.dispose(); raiz.remove();
    // al cerrar se vuelve al mapa: sin el panel de oportunidades ni el de ubicar proyecto
    if (!reemplazo) { document.getElementById('zeb-op')?.remove(); window.dispatchEvent(new Event('zeb-visor-cerrado')); opc.alCerrar?.(); }
  }

  ponerDiseno(); ponerCubierta(); ponerOportunidad(); pintar();
  // Entrada: el divisor barre de izquierda a centro para mostrar el cambio (sin animación si el usuario pide movimiento reducido).
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const t0 = performance.now(); split = 0.98;
    const anim = (t: number) => { const f = Math.min(1, (t - t0) / 1800); split = lerp(0.98, 0.5, 1 - Math.pow(1 - f, 3)); pedir(); if (f < 1 && vivo) requestAnimationFrame(anim); };
    requestAnimationFrame(anim);
  }
  lienzo.focus(); raiz.dataset.listo = '1'; (window as any).__zebListo = true;
  return { cerrar, ponerNivel: (n) => { nivel = n; recalcular(); } };
}
