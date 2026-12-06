// Zero Extra Budget · visor BIM 3D antes/después. Una sola cámara y dos escenas con la misma geometría (la del IFC, vía la malla de
// sim/neteo/ifc/malla.ts) y distinto color por elemento: a la izquierda del divisor el proyecto tal cual, a la derecha con las
// sustituciones del escenario elegido. Render bajo demanda. Teclado: flechas giran, +/- acercan, [ y ] mueven el divisor, Esc cierra.
import { cargarThree } from '../../inmersion/motor';
import type { MallaIfc } from '../neteo/ifc/malla';
import { triangulosElemento } from './malla_util';
import { NIVELES, NIVEL_COLOR, NIVEL_TXT, cuentaElemento, fmtCLP, fmtKg, opcionElegida, type Catalogo, type Elemento, type Nivel, type Resultado } from './calculo';
import { CONTEXTO_DEFECTO, ETAPA_TXT, exportar, planificar, type Candidato, type ContextoObra, type Etapa, type Plan, type Restricciones } from './plan';

type Modo = 'carbono' | 'cambios' | 'materiales';
interface Rango { elem: Elemento | null; guid: string; malla: 0 | 1; ini: number; n: number; color: [number, number, number, number] }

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
#zeb-info{position:absolute;right:10px;bottom:10px;width:330px;background:#161b22ee;border:1px solid #30363d;border-radius:8px;padding:10px;display:none}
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
#zeb-ficha .cambio{display:grid;grid-template-columns:22px 1fr;gap:4px 8px}
#zeb-ficha .cambio input[type=checkbox]{width:18px;height:18px;margin:2px 0 0;accent-color:#2f81f7}
#zeb-ficha .cambio.off{opacity:.6;border-left-color:#6e7681}
#zeb-ficha .cambio h4{margin:0;font-size:13.5px;display:inline}
#zeb-ficha .cambio summary{cursor:pointer;list-style-position:outside}
#zeb-ficha .cambio details[open]>summary{margin-bottom:4px}
#zeb-ficha .cambio p{margin:3px 0;color:#c9d1d9}
#zeb-ficha .ef{margin:4px 0 0;padding:0 0 0 2px;list-style:none}#zeb-ficha .ef li{margin:2px 0}
#zeb-ficha .ef b{color:#8b949e;font-weight:600}
#zeb-ficha .g{display:grid;grid-template-columns:20px 1fr;gap:2px 6px;margin:4px 0}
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

export async function abrirVisor(malla: MallaIfc, res: Resultado, cat: Catalogo, opc: { nivel?: Nivel; ctx?: Partial<ContextoObra>; alCerrar?: () => void } = {}): Promise<VisorZeb> {
  const THREE = await cargarThree();
  if (!document.getElementById('zeb-css')) { const s = document.createElement('style'); s.id = 'zeb-css'; s.textContent = CSS; document.head.appendChild(s); }
  document.getElementById('zeb-visor')?.remove();
  const raiz = document.createElement('div'); raiz.id = 'zeb-visor'; raiz.setAttribute('role', 'dialog'); raiz.setAttribute('aria-label', `Antes y después: ${res.nombre}`);
  raiz.innerHTML = `
    <header>
      <h2>${esc(res.nombre)}</h2>
      <div class="seg" role="group" aria-label="Hasta dónde se permite cambiar">${NIVELES.map((n) => `<button data-n="${n}">${NIVEL_TXT[n]}</button>`).join('')}</div>
      <div class="seg" role="group" aria-label="Color de los elementos"><button data-m="carbono">Carbono</button><button data-m="cambios">Cambios</button><button data-m="materiales">Materiales IFC</button></div>
      <span style="flex:1"></span><button class="btn" id="zeb-cerrar" aria-label="Cerrar el visor">Cerrar ✕</button>
    </header>
    <div id="zeb-lienzo" tabindex="0" aria-label="Modelo 3D. Flechas para girar, + y − para acercar, [ y ] para mover el divisor. La ficha lateral resume los mismos datos en texto.">
      <span class="et" style="left:10px">Antes · proyecto original</span><span class="et" style="right:10px">Después · mismo presupuesto</span>
      <div id="zeb-div" role="slider" tabindex="0" aria-label="Divisor antes/después" aria-valuemin="0" aria-valuemax="100"><span>⇔</span></div>
      <div id="zeb-leyenda"></div><div id="zeb-info" aria-live="polite"></div>
    </div>
    <aside id="zeb-ficha" aria-live="polite"></aside>`;
  document.body.appendChild(raiz);
  const lienzo = raiz.querySelector<HTMLElement>('#zeb-lienzo')!, divEl = raiz.querySelector<HTMLElement>('#zeb-div')!;
  const ficha = raiz.querySelector<HTMLElement>('#zeb-ficha')!, leyenda = raiz.querySelector<HTMLElement>('#zeb-leyenda')!, info = raiz.querySelector<HTMLElement>('#zeb-info')!;

  // ---------- geometría: todos los elementos en dos mallas (opaca y vidrio), con rango de vértices por elemento ----------
  const porGuid = new Map(res.elementos.map((e) => [e.guid, e]));
  const rangos: Rango[] = []; const pos: number[][] = [[], []];
  for (const em of malla.elementos) {
    const t = triangulosElemento(malla, em); if (!t.pos.length) continue;
    const m: 0 | 1 = t.color[3] < 0.99 || em.tipo === 'ventana' ? 1 : 0;
    rangos.push({ elem: porGuid.get(em.guid) ?? null, guid: em.guid, malla: m, ini: pos[m].length / 3, n: t.pos.length / 3, color: t.color });
    for (let i = 0; i < t.pos.length; i++) pos[m].push(t.pos[i]);
  }
  const geos = [0, 1].map((m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos[m], 3)); g.computeVertexNormals(); return g; });
  const colores = [0, 1].map(() => [0, 1].map((m) => new THREE.Float32BufferAttribute(new Float32Array(pos[m].length), 3))); // [lado][malla]
  const escenas = [0, 1].map((lado) => {
    const s = new THREE.Scene(); s.background = new THREE.Color(0x0d1117);
    s.add(new THREE.HemisphereLight(0xf2f5ff, 0x3a3326, 1.6));
    const d = new THREE.DirectionalLight(0xffffff, 1.6); d.position.set(30, 50, 20); s.add(d);
    [0, 1].forEach((m) => {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', geos[m].getAttribute('position')); g.setAttribute('normal', geos[m].getAttribute('normal'));
      g.setAttribute('color', colores[lado][m]); g.computeBoundingSphere();
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide,
        transparent: m === 1, opacity: m === 1 ? 0.55 : 1, depthWrite: m === 0 });
      const me = new THREE.Mesh(g, mat); me.userData.malla = m; if (m === 1) me.renderOrder = 2; s.add(me);
      // aristas finas: dan nitidez a muros, vanos y losas sin texturas
      const ar = new THREE.LineSegments(new THREE.EdgesGeometry(geos[m], 28), new THREE.LineBasicMaterial({ color: 0x0d1117, transparent: true, opacity: m ? 0.25 : 0.45 }));
      s.add(ar);
    });
    const relleno = new THREE.DirectionalLight(0xdfe8ff, 0.55); relleno.position.set(-40, 25, -30); s.add(relleno);
    const caja = new THREE.Box3().setFromObject(s);
    const suelo = new THREE.Mesh(new THREE.CircleGeometry(Math.max(20, caja.getSize(new THREE.Vector3()).length()), 48), new THREE.MeshStandardMaterial({ color: 0x1c2128, roughness: 1 }));
    suelo.rotation.x = -Math.PI / 2; suelo.position.y = caja.min.y - 0.02; s.add(suelo);
    return s;
  });
  const caja = new THREE.Box3(); for (const g of geos) { g.computeBoundingBox(); if (g.boundingBox) caja.union(g.boundingBox); }
  const centro = caja.getCenter(new THREE.Vector3()), radio = Math.max(5, caja.getSize(new THREE.Vector3()).length() / 2);

  // ---------- render y cámara orbital propia ----------
  // Calidad: al menos 1,5× la resolución de la pantalla (supermuestreo en monitores 1×), tope 2,5×; antialias y tono ACES.
  const renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(2.5, Math.max(1.5, devicePixelRatio)));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; lienzo.prepend(renderer.domElement);
  const cam = new THREE.PerspectiveCamera(40, 1, 0.1, radio * 50);
  const orb = { az: -0.75, el: 0.45, dist: radio * 2.6, objetivo: centro.clone() };
  let split = 0.5, pend = false, vivo = true;
  const pedir = () => { if (!pend) { pend = true; requestAnimationFrame(dibujar); } };
  function dibujar() {
    pend = false; if (!vivo) return;
    const w = lienzo.clientWidth, h = lienzo.clientHeight;
    if (renderer.domElement.width !== Math.round(w * renderer.getPixelRatio()) || renderer.domElement.height !== Math.round(h * renderer.getPixelRatio())) { renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    const ce = Math.cos(orb.el);
    cam.position.set(orb.objetivo.x + orb.dist * ce * Math.sin(orb.az), orb.objetivo.y + orb.dist * Math.sin(orb.el), orb.objetivo.z + orb.dist * ce * Math.cos(orb.az));
    cam.lookAt(orb.objetivo);
    const xs = Math.round(w * split);
    renderer.setScissorTest(true); renderer.setViewport(0, 0, w, h);
    renderer.setScissor(0, 0, xs, h); renderer.render(escenas[0], cam);
    renderer.setScissor(xs, 0, w - xs, h); renderer.render(escenas[1], cam);
    renderer.setScissorTest(false);
    divEl.style.left = `${xs}px`; divEl.setAttribute('aria-valuenow', String(Math.round(split * 100)));
  }
  new ResizeObserver(pedir).observe(lienzo);

  // ---------- estado y colores ----------
  let nivel: Nivel = opc.nivel ?? 'revision', modo: Modo = 'carbono';
  const ctxObra: ContextoObra = { ...CONTEXTO_DEFECTO, ...(opc.ctx ?? {}) };
  const restr: Restricciones = { nivelMax: nivel, etapa: ctxObra.etapa, diasMax: 5, costoPlazo: true, robusto: false, excluidas: [], pv: true };
  let plan: Plan = planificar(res, cat, restr, ctxObra);
  const recalcular = () => { restr.nivelMax = nivel; plan = planificar(res, cat, restr, ctxObra); ponerPaneles(); pintar(); };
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
  function ponerPaneles() {
    ponerDiseno();
    if (paneles) { escenas[1].remove(paneles); paneles.traverse((o: any) => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); paneles = null; }
    const pv = plan.pv; if (!pv || pv.kwp <= 0 || !malla.anclajes?.techos?.length) return;
    let falta = pv.kwp * (cat.fotovoltaica?.m2_por_kwp.valor ?? 5.5); paneles = new THREE.Group();
    for (const tch of malla.anclajes.techos.slice().sort((a, b) => b.area_m2 - a.area_m2)) {
      if (falta <= 0) break; falta -= tch.area_m2;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tch.superficie, 3)); g.computeVertexNormals();
      const me = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x1b2f5e, roughness: 0.25, metalness: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
      const ar = new THREE.LineSegments(new THREE.EdgesGeometry(g, 1), new THREE.LineBasicMaterial({ color: 0x8fb3ff, transparent: true, opacity: 0.6 }));
      paneles.add(me, ar);
    }
    escenas[1].add(paneles);
  }
  const escAct = () => plan.esc;
  const abiertas = new Set<string>();
  function pintar() {
    const e = escAct();
    for (const r of rangos) for (const lado of [0, 1]) {
      let c: [number, number, number];
      if (modo === 'materiales') c = [r.color[0], r.color[1], r.color[2]];
      else if (!r.elem || !r.elem.partidas.length) c = SIN_DATO;
      else {
        const k = cuentaElemento(r.elem, cat, lado ? e : null);
        if (modo === 'carbono') c = rampa(k.co2 / Math.max(r.elem.volumen_m3, 1e-6));
        else c = lado && k.cambia && k.nivel ? hex(NIVEL_COLOR[restr.etapa === 'diseno' && k.nivel === 'tramite' ? 'revision' : k.nivel]) : cuentaElemento(r.elem, cat, e).cambia ? hex('#8d96a0') : NEUTRO;
      }
      const a = colores[lado][r.malla].array as Float32Array;
      for (let v = r.ini; v < r.ini + r.n; v++) { a[v * 3] = c[0]; a[v * 3 + 1] = c[1]; a[v * 3 + 2] = c[2]; }
    }
    for (const lado of [0, 1]) for (const m of [0, 1]) colores[lado][m].needsUpdate = true;
    raiz.querySelectorAll<HTMLButtonElement>('[data-n]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.n === nivel)));
    raiz.querySelectorAll<HTMLButtonElement>('[data-m]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === modo)));
    leyenda.innerHTML = modo === 'carbono'
      ? `<b>Carbono incorporado por m³ de elemento</b> (A1-A3)<div class="ramp" style="background:linear-gradient(90deg,${RAMPA.map((c) => `rgb(${c.map((x) => Math.round(x * 255))})`).join(',')})"></div>
         <div style="display:flex;justify-content:space-between"><small>${INT_MIN} kg/m³</small><small>escala log.</small><small>${INT_MAX}+ kg/m³</small></div><span class="sw" style="background:#6e7681;margin-left:0"></span><small>sin partida en el catálogo</small>`
      : modo === 'cambios'
        ? `<b>Qué cambia y quién lo aprueba</b><br>${NIVELES.map((n) => `<span class="sw" style="background:${NIVEL_COLOR[n]}"></span>${NIVEL_TXT[n]}`).join('<br>')}<br><span class="sw" style="background:#8d96a0"></span>cambia (vista antes) <span class="sw" style="background:#c9ced6"></span>sin cambio`
        : `<b>Colores originales del IFC</b>`;
    if (plan.pv?.kwp) leyenda.innerHTML += `<br><span class="sw" style="background:#1b2f5e;margin-left:0"></span><small>paneles fotovoltaicos (${plan.pv.kwp} kWp, paño aproximado)</small>`;
    renderFicha(); pedir();
  }

  function renderFicha() {
    const e = plan.esc, q = res.calidad, r = plan.restr;
    const cl = (v: number) => (v > 0 ? 'pos' : v < 0 ? 'neg' : '');
    const sg = (v: number, f: (x: number) => string) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${f(Math.abs(v))}`;
    const fallas = plan.revision.filter((c) => c.estado === 'falla').length, conds = plan.revision.filter((c) => c.estado === 'condicion').length;
    const excl = plan.porQueNo.filter((d) => d.paso !== 'usuario').length;
    const pasos: [string, string, string][] = [
      ['① Modelo', `${q.elementos} elementos con GUID`, q.sin_partida ? 'cond' : 'ok'],
      ['② Candidatos', `${plan.candidatos.length} medidas posibles`, 'ok'],
      ['③ Filtro', `${plan.candidatos.filter((c) => c.estado !== 'excluida').length} pasan, ${excl} excluidas`, 'ok'],
      ['④ Optimizador', 'mínimo carbono, mismo presupuesto', 'ok'],
      ['⑤ Plan', `${plan.cambios.length} cambios`, 'ok'],
      ['⑤b 2.ª revisión', fallas ? `${fallas} falla(s)` : `${plan.iteraciones - 1} ajuste(s)`, fallas ? 'mal' : conds ? 'cond' : 'ok'],
      ['⑥ 3D del plan', 'divisor antes/después', 'ok'],
      ['⑦ Verificación', `${plan.cambios.filter((c) => c.verificado).length}/${plan.cambios.length} con dato verificado`, plan.cambios.every((c) => c.verificado) ? 'ok' : 'cond'],
      ['⑧ Trazabilidad', plan.id, 'ok'],
    ];
    const ICON: Record<string, string> = { ok: '✓', condicion: '◐', aviso: '!', falla: '✗' };
    const COL: Record<string, string> = { ok: '#3fb950', condicion: '#e0a526', aviso: '#d29922', falla: '#ff7b72' };
    const tarjeta = (c: Candidato) => {
      const v = { ...c.op.viabilidad, nivel: (restr.etapa === 'diseno' && c.op.viabilidad.nivel === 'tramite' ? 'revision' : c.op.viabilidad.nivel) as Nivel }, et = c.op.estructura, marcado = !restr.excluidas.includes(c.clave), en = plan.cambios.some((x) => x.clave === c.clave);
      const pq = !en && marcado ? plan.porQueNo.find((d) => d.partida === c.partida && d.op?.id === c.op.id) : null;
      return `<div class="cambio${en ? '' : ' off'}" style="--c:${en ? NIVEL_COLOR[v.nivel] : '#6e7681'}">
        <input type="checkbox" data-clave="${c.clave}" ${marcado ? 'checked' : ''} aria-label="Considerar «${esc(c.op.nombre)}» en el plan">
        <details data-clave="${c.clave}" ${abiertas.has(c.clave) ? 'open' : ''}><summary><h4>${esc(c.op.nombre)}${en ? '' : marcado ? ' <span class="tag">no elegido</span>' : ' <span class="tag">desmarcado</span>'}</h4></summary>
          ${pq ? `<p><small><b>Por qué no entra:</b> ${esc(pq.regla)}. ${esc(pq.motivo)}</small></p>` : ''}
          <p>${esc(c.op.descripcion ?? '')}</p>
          <ul class="ef">
            <li><b>Carbono de materiales</b> <span class="${cl(c.de)}">${sg(c.de, fmtKg)}</span> · <b>Costo</b> <span class="${cl(c.dc)}">${sg(c.dc, fmtCLP)}</span> <small>(${Math.round(c.cantidad).toLocaleString('es-CL')} ${esc(cat.partidas[c.partida].unidad)}, ${c.elementos.length} elementos)</small></li>
            ${c.kwh ? `<li><b>Energía de operación</b> <span class="neg">−${Math.round(c.kwh).toLocaleString('es-CL')} kWh/año</span> → <span class="neg">${sg(c.op30, fmtKg)} en 30 años</span> <small>(${esc(c.opTexto)}; red de 0,25 a 0,03 kgCO₂e/kWh). No paga nada del presupuesto.</small></li>` : ''}
            <li><b>Estructura</b> ${et ? `<span class="tag">${et.tipo === 'ninguno' ? 'sin efecto' : et.tipo === 'condicion' ? 'con condición' : 'cambia resistencia'}</span> ${esc(et.texto)}` : 'sin dato'}</li>
            <li><b>Plazo</b> ${c.dias ? `<span class="pos">+${c.dias} días</span> <small>(${esc(c.diasDetalle)})</small>` : 'sin días extra'}. ${esc(c.op.plazo?.texto ?? '')}</li>
            <li><b>Aprueba</b> <span class="nv" style="--c:${NIVEL_COLOR[v.nivel]}">${esc(NIVEL_TXT[v.nivel])}</span> ${esc(v.aprueba)}</li>
            ${c.condiciones.length ? `<li><b>Condiciones</b> ${c.condiciones.map(esc).join(' ')}</li>` : ''}
            <li><b>Datos</b> ${c.verificado ? 'verificados (EPD, tabla oficial o cotización)' : 'estimados: confirmar antes de decidir'}</li>
          </ul>
          <details><summary><small>Fuentes</small></summary><small>Carbono: ${esc(c.op.co2.fuente)} (${esc(c.op.co2.tipo)}, confianza ${esc(c.op.co2.confianza)})<br>
            Precio: ${esc(c.op.costo.fuente)} (${esc(c.op.costo.tipo)}, confianza ${esc(c.op.costo.confianza)})${c.op.nota ? `<br>${esc(c.op.nota)}` : ''}${c.op.operacion ? `<br>Energía: ${esc(c.op.operacion.fuente)} (${esc(c.op.operacion.tipo)}, confianza ${esc(c.op.operacion.confianza)})` : ''}</small></details></details></div>`;
    };
    // Orden fijo: categoría → partida → medida, como en el catálogo. Una tarjeta por medida que pasó el filtro ③ (o que desmarcaste).
    const enPlan = new Set(plan.cambios.map((c) => c.clave));
    const visibles = plan.candidatos.filter((c) => c.estado !== 'excluida' || restr.excluidas.includes(c.clave));
    const ordenP = Object.keys(cat.partidas);
    const cats = cat.categorias ?? [{ id: 'interiores', nombre: 'Cambios', descripcion: '' }];
    const grupo = (cid: string) => {
      const cs = visibles.filter((c) => (cat.partidas[c.partida].categoria ?? 'interiores') === cid)
        .sort((x, y) => ordenP.indexOf(x.partida) - ordenP.indexOf(y.partida) || cat.partidas[x.partida].opciones.indexOf(x.op) - cat.partidas[y.partida].opciones.indexOf(y.op));
      if (!cs.length) return '';
      const sel = cs.filter((c) => enPlan.has(c.clave)), de = sel.reduce((s, c) => s + c.de, 0), dc = sel.reduce((s, c) => s + c.dc, 0);
      const cd = cats.find((x) => x.id === cid);
      return `<h3>${esc(cd?.nombre ?? cid)} <small style="text-transform:none">· ${sel.length} de ${cs.length} en el plan${sel.length ? ` · ${sg(de, fmtKg)} · ${sg(dc, fmtCLP)}` : ''}</small></h3>
        <small>${esc(cd?.descripcion ?? '')}</small>${cs.map(tarjeta).join('')}`;
    };
    const pv = plan.pv, fv = cat.fotovoltaica;
    const svgPv = (s: number[]) => { const mx = Math.max(...s.map(Math.abs), 1), W = 330, H = 70, x = (i: number) => (i / (s.length - 1)) * W, y = (v: number) => H / 2 - (v / mx) * (H / 2 - 4);
      return `<svg width="${W}" height="${H}" role="img" aria-label="Balance de carbono acumulado de los paneles en 30 años"><line x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="#30363d"/>
        <polyline fill="none" stroke="#58a6ff" stroke-width="2" points="${s.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}"/>${pv?.anioNeteo ? `<line x1="${x(pv.anioNeteo)}" x2="${x(pv.anioNeteo)}" y1="0" y2="${H}" stroke="#3fb950" stroke-dasharray="3 3"/>` : ''}</svg>`; };
    const seccionPv = fv ? `<h3>${esc(cats.find((x) => x.id === 'energia')?.nombre ?? 'Energía')}</h3><small>${esc(cats.find((x) => x.id === 'energia')?.descripcion ?? '')}</small>
      <div class="cambio${restr.pv && pv?.kwp ? '' : ' off'}" style="--c:${NIVEL_COLOR[fv.viabilidad.nivel]}">
        <input type="checkbox" id="zeb-pv" ${restr.pv ? 'checked' : ''} aria-label="Agregar paneles fotovoltaicos con el ahorro">
        <details data-clave="pv" ${abiertas.has('pv') ? 'open' : ''}><summary><h4>Paneles fotovoltaicos en la cubierta${pv?.kwp ? ` · ${pv.kwp} kWp` : ''}</h4></summary>
          <p>Con el dinero que liberan los cambios marcados se compran paneles para la cubierta, sin subir el presupuesto. Los paneles agregan carbono al construir
            (${fmtKg(fv.co2_kwp.valor)} por kWp) y lo devuelven al reemplazar electricidad de la red, que se va limpiando hacia 2050.</p>
          ${!pv ? '<p><small>El modelo no tiene cubierta identificada.</small></p>' : `<ul class="ef">
            <li><b>Tamaño</b> ${pv.kwp} kWp en ${(pv.kwp * fv.m2_por_kwp.valor).toFixed(1)} m² · <small>${pv.limite === 'presupuesto' ? `lo limita el ahorro (${fmtCLP(fv.costo_kwp.valor)}/kWp); el techo admite ${pv.kwpTecho} kWp` : pv.limite === 'techo' ? `lo limita el techo útil (${pv.area.toFixed(0)} m² de ${pv.techo.toFixed(0)})` : 'no hay ahorro para pagarlos'}</small></li>
            <li><b>Costo</b> ${fmtCLP(pv.costo)} <small>(pagado con el ahorro)</small> · <b>Carbono al construir</b> <span class="pos">+${fmtKg(pv.co2)}</span></li>
            <li><b>Energía</b> ${Math.round(pv.kwh1).toLocaleString('es-CL')} kWh el primer año <small>(${Math.round(pv.rendimiento)} kWh/kWp con 15 % por orientación; ${esc(pv.fuenteRend)})</small></li>
            <li><b>Se netea</b> ${pv.anioNeteo ? `en el año ${pv.anioNeteo}` : pv.kwp ? 'no en 30 años' : '—'} · <b>Balance a 30 años</b> <span class="${cl(pv.neto30)}">${sg(pv.neto30, fmtKg)}</span></li>
            <li><b>Estructura</b> <span class="tag">con condición</span> ${esc(fv.estructura.texto)}</li>
            <li><b>Plazo</b> ${esc(fv.plazo.texto)}</li>
            <li><b>Aprueba</b> ${esc(fv.viabilidad.aprueba)}</li></ul>${pv.kwp ? svgPv(pv.serie) + '<br><small>Balance acumulado: sube al instalar y baja cada año que reemplaza a la red (línea verde: año de neteo). El ahorro en la cuenta de luz no se usa para pagar nada.</small>' : ''}
          <details><summary><small>Fuentes</small></summary><small>${[fv.costo_kwp, fv.co2_kwp, fv.rendimiento, fv.factor_orientacion, fv.m2_por_kwp, fv.fraccion_techo_util, fv.red.fe0, fv.red.fe2050].map((d) => `${esc(d.fuente)} (${esc(d.tipo)})`).join('<br>')}</small></details>`}
        </details></div>` : '';
    const conDias = plan.candidatos.filter((c) => c.dias > 0);
    const seccionPlazo = `<h3>Plazo de la obra</h3>
      <small>Días que cada medida agrega a la ruta crítica, y por qué. El plan acepta hasta ${restr.diasMax} día(s)${restr.costoPlazo ? ` y cobra ${fmtCLP(plan.costoDia)} de gastos generales por día` : ''}.</small>
      ${conDias.length ? conDias.map((c) => { const on = enPlan.has(c.clave), w = Math.min(100, (c.dias / Math.max(restr.diasMax, c.dias, 1)) * 100);
        return `<div class="g"><span>${on ? '●' : '○'}</span><span><b>${esc(c.op.nombre.split(' (')[0])}</b>: +${c.dias} días ${on ? '(en el plan)' : c.dias > restr.diasMax ? '(no entra: supera el máximo)' : '(fuera del plan)'}<br>
          <span style="display:block;height:6px;border-radius:3px;background:linear-gradient(90deg,${c.dias > restr.diasMax ? '#ff7b72' : '#e0a526'} ${w}%,#21262d ${w}%);margin:3px 0"></span>
          <small>${esc(c.diasDetalle)}. ${esc(c.op.plazo?.texto ?? '')}</small></span></div>`; }).join('') : '<small>Ninguna medida cambia el plazo.</small>'}
      <small>Si un cambio alarga la obra: (1) por defecto se descarta y se re-optimiza sin él; (2) si el mandante acepta más días, súbelos arriba y se pagan los gastos generales, que entran al presupuesto; (3) o se saca de la ruta crítica: comprar o prefabricar antes, o usarlo solo donde no hay que esperar descimbre.</small>`;
    ficha.innerHTML = `
      <div class="pasos" aria-label="Pasos del plan">${pasos.map(([n, d, s]) => `<span class="${s}" title="${esc(d)}">${n}</span>`).join('')}</div>
      <div class="restr">
        <label for="zeb-etapa">Etapa</label><select id="zeb-etapa">${(Object.keys(ETAPA_TXT) as Etapa[]).map((k) => `<option value="${k}" ${k === r.etapa ? 'selected' : ''}>${ETAPA_TXT[k]}</option>`).join('')}</select>
        <label for="zeb-dias">Días extra aceptados</label><input id="zeb-dias" type="number" min="0" max="60" value="${r.diasMax}">
        <label><input id="zeb-plazo" type="checkbox" ${r.costoPlazo ? 'checked' : ''}> Cobrar el plazo</label><small>gastos generales ${fmtCLP(plan.costoDia)}/día (${Math.round(plan.ctx.gg_pct * 100)} % en ${plan.ctx.plazo_base_dias} días, supuesto)</small>
        <label><input id="zeb-robusto" type="checkbox" ${r.robusto ? 'checked' : ''}> Neutral aun con precios pesimistas</label><small>+15 % en precios supuestos (G2)</small>
      </div>
      <div class="tot" style="margin-top:10px">
        <span></span><small>Antes</small><small>Después</small>
        <span>Costo de las partidas</span><b>${fmtCLP(e.costo_base)}</b><b>${fmtCLP(e.costo)}</b>
        <span>Carbono A1-A3</span><b>${fmtKg(e.co2_base_kg)}</b><b>${fmtKg(e.co2_kg)}</b>
        <span>Plazo</span><b>base</b><b>${plan.dias ? `+${plan.dias} días` : 'igual'}</b>
        ${plan.pv?.kwp ? `<span>Paneles</span><b>—</b><b>${plan.pv.kwp} kWp</b>` : ''}
        ${plan.kwh || plan.pv?.kwp ? `<span>Operación evitada (30 años)</span><b>—</b><b class="neg">${sg(plan.op30 + (plan.pv ? plan.pv.neto30 - plan.pv.co2 : 0), fmtKg)}</b>
        <span>Balance a 30 años</span><b>—</b><b class="${cl(e.delta_co2_kg + plan.op30 + (plan.pv?.neto30 ?? 0))}">${sg(e.delta_co2_kg + plan.op30 + (plan.pv?.neto30 ?? 0), fmtKg)}</b>` : ''}
      </div>
      <p class="resumen" style="font-size:15px;margin:10px 0"><b class="${cl(e.delta_co2_kg)}">${sg(e.delta_co2_kg, fmtKg)} (${e.delta_co2_pct.toLocaleString('es-CL')} %)</b> de carbono con
        <b class="${cl(e.delta_costo)}">${e.delta_costo === 0 ? 'el mismo costo' : sg(e.delta_costo, fmtCLP) + ' de costo'}</b>${plan.costoPlazo ? ` <small>(incluye ${fmtCLP(plan.costoPlazo)} de plazo)</small>` : ''}${plan.pv?.kwp ? `, más ${plan.pv.kwp} kWp de paneles pagados con el ahorro (se netean en el año ${plan.pv.anioNeteo ?? '>30'})` : ''}.</p>
      <h3>Cambios posibles (${plan.cambios.length} en el plan)</h3>
      <small>Desmarca una medida para ver qué hace el resto sin ella: el plan se vuelve a optimizar y revisar, y las tarjetas no se mueven.</small>
      ${cats.map((c) => (c.id === 'energia' ? '' : grupo(c.id))).join('') || '<p><small>Con estas restricciones no hay medidas posibles.</small></p>'}
      ${seccionPv}
      ${seccionPlazo}
      <h3>Segunda revisión de guardrails (⑤b)</h3>
      <small>Se recalcula el plan completo elemento por elemento; si algo falla, se saca el cambio responsable y se vuelve a optimizar${plan.iteraciones > 1 ? ` (${plan.iteraciones - 1} ajuste(s) en esta corrida)` : ''}.</small>
      ${plan.revision.map((c) => `<div class="g"><span style="color:${COL[c.estado]}" aria-label="${c.estado}">${ICON[c.estado]}</span><span><b>${c.id} · ${esc(c.nombre)}</b> <small>${esc(c.detalle)}</small></span></div>`).join('')}
      <h3>¿Por qué no? (${plan.porQueNo.filter((d) => d.paso !== 'usuario').length})</h3>
      ${plan.porQueNo.filter((d) => d.paso !== 'usuario').map((d) => `<div class="g"><span>✗</span><span><b>${esc(d.nombre)}</b><br><small>${esc(d.paso)} · ${esc(d.regla)}. ${esc(d.motivo)}</small></span></div>`).join('') || '<small>Ninguna medida descartada.</small>'}
      <h3>Si un cambio alarga la obra</h3>
      <small>Por defecto se descarta y el plan se re-optimiza sin él (G3). Si el mandante acepta más días, súbelos arriba: cada día extra cuesta gastos generales y ese costo entra al presupuesto (G1). La otra salida es sacarlo de la ruta crítica: comprar o prefabricar antes, o usarlo solo en elementos que no esperan descimbre.</small>
      <h3>Calidad del modelo</h3>
      <small>${q.elementos} elementos cubicados · ${q.sin_partida} sin partida · ${q.partidas_inferidas} partidas con material inferido.<br>
        Volumen: ${Object.entries(q.fuente_volumen).map(([k, v]) => `${esc(k)} ${v}`).join(', ')}. Cálculo: ${res.origen_calculo === 'navegador' ? 'en el navegador (simple)' : 'precalculado con IfcOpenShell'}. Contexto de obra: ${esc(plan.ctx.fuente)}.</small>
      <h3>Advertencias</h3><small>${cat.advertencias.map(esc).join('<br>')}<br>Viabilidad: ${esc(cat.fuente_viabilidad)}.</small>
      <h3>Trazabilidad (⑧)</h3><small>ID del plan <b>${plan.id}</b>: se reproduce con el mismo modelo, catálogo (${esc(cat.version)}) y restricciones.</small><br>
      <button class="btn" id="zeb-exportar" style="margin-top:6px">Descargar plan (JSON)</button>`;
    ficha.querySelectorAll<HTMLInputElement>('input[data-clave]').forEach((cb) => (cb.onchange = () => {
      const k = cb.dataset.clave!; const y = ficha.scrollTop;
      restr.excluidas = cb.checked ? restr.excluidas.filter((x) => x !== k) : [...restr.excluidas, k]; recalcular();
      ficha.scrollTop = y; ficha.querySelector<HTMLInputElement>(`input[data-clave="${k}"]`)?.focus({ preventScroll: true });
    }));
    ficha.querySelectorAll<HTMLDetailsElement>('details[data-clave]').forEach((d) => (d.ontoggle = () => { d.open ? abiertas.add(d.dataset.clave!) : abiertas.delete(d.dataset.clave!); }));
    const pvCb = ficha.querySelector<HTMLInputElement>('#zeb-pv');
    if (pvCb) pvCb.onchange = () => { const y = ficha.scrollTop; restr.pv = pvCb.checked; recalcular(); ficha.scrollTop = y; };
    ficha.querySelector<HTMLSelectElement>('#zeb-etapa')!.onchange = (ev) => { restr.etapa = (ev.target as HTMLSelectElement).value as Etapa; recalcular(); };
    ficha.querySelector<HTMLInputElement>('#zeb-dias')!.onchange = (ev) => { restr.diasMax = Math.max(0, +(ev.target as HTMLInputElement).value || 0); recalcular(); };
    ficha.querySelector<HTMLInputElement>('#zeb-plazo')!.onchange = (ev) => { restr.costoPlazo = (ev.target as HTMLInputElement).checked; recalcular(); };
    ficha.querySelector<HTMLInputElement>('#zeb-robusto')!.onchange = (ev) => { restr.robusto = (ev.target as HTMLInputElement).checked; recalcular(); };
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
    const m = hit.object.userData.malla as 0 | 1, v = hit.faceIndex * 3;
    const rg = rangos.find((g) => g.malla === m && v >= g.ini && v < g.ini + g.n);
    if (!rg) return;
    const el = rg.elem;
    if (!el) { info.innerHTML = `<b>Elemento sin cubicar</b><br><small>${esc(rg.guid)}</small>`; info.style.display = 'block'; return; }
    const a = cuentaElemento(el, cat, null), d = cuentaElemento(el, cat, escAct());
    info.innerHTML = `<b>${esc(el.nombre ?? el.clase)}</b><br><small>${esc(el.clase)} · ${esc(el.piso ?? 'sin piso')} · ${el.volumen_m3.toLocaleString('es-CL')} m³ (${esc(el.fuente_volumen)})</small>
      <div style="margin:6px 0">${el.partidas.map((p) => { const o = opcionElegida(cat, p.partida, escAct()); return `${esc(cat.partidas[p.partida].nombre)}: ${p.cantidad.toLocaleString('es-CL')} ${esc(cat.partidas[p.partida].unidad)}${p.inferido ? ' <small>(inferido)</small>' : ''}${o.op ? ` → <b>${esc(o.op.nombre)}</b>` : ''}`; }).join('<br>') || '<small>sin partida en el catálogo</small>'}</div>
      Antes ${fmtKg(a.co2)} · ${fmtCLP(a.costo)}<br>Después ${fmtKg(d.co2)} · ${fmtCLP(d.costo)}${d.nivel ? `<br><span style="color:${NIVEL_COLOR[d.nivel]}">${esc(NIVEL_TXT[d.nivel])}</span>` : ''}`;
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

  function cerrar() {
    if (!vivo) return; vivo = false;
    document.removeEventListener('keydown', teclaGlobal);
    for (const s of escenas) s.traverse((o: any) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
    renderer.dispose(); raiz.remove(); opc.alCerrar?.();
  }

  ponerPaneles(); pintar();
  // Entrada: el divisor barre de izquierda a centro para mostrar el cambio (sin animación si el usuario pide movimiento reducido).
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const t0 = performance.now(); split = 0.98;
    const anim = (t: number) => { const f = Math.min(1, (t - t0) / 1800); split = lerp(0.98, 0.5, 1 - Math.pow(1 - f, 3)); pedir(); if (f < 1 && vivo) requestAnimationFrame(anim); };
    requestAnimationFrame(anim);
  }
  lienzo.focus();
  return { cerrar, ponerNivel: (n) => { nivel = n; recalcular(); } };
}
