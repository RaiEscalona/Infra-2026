// NETEO · I1 paso 2 "Ubicar": colocar el IFC sobre el predio con un clic, girarlo con una manija (pasos de 1°, Shift libre),
// moverlo con flechas (0,5 m) e imantarlo a la línea de la calle. Después, la escena neteo-escena/0.1 lista para netear
// (cada fachada y techo con el GUID de su elemento IFC) y el CSV de cambios por GUID (preparado para X1).
// Dueño: G · IFC. Coordenadas: metros locales EPSG:32719 relativos a escena.origen.origen_utm (como el resto de NETEO).
import type { Map as MLMap, MapMouseEvent, GeoJSONSource } from 'maplibre-gl';
import type { P, EscenaNeteo, EdificioNeteo, FachadaNeteo, ParcelaNeteo, CalleNeteo, Orientacion } from '../motor/tipos';
import { casco, areaPoli, esEnvolvente, resumirIfc, diagnosticarGeoref, type ModeloIfc, type ElementoIfc, type ResumenIfc, type DiagnosticoGeoref } from './cargar';

// ---------------- UTM 19S (WGS84), Krüger de 4.º orden (error < 1 mm en la zona) ----------------
const A = 6378137, F = 1 / 298.257223563, K0 = 0.9996, E0 = 500000, N0 = 10000000, LON0 = -69;
const n_ = F / (2 - F), A_ = (A / (1 + n_)) * (1 + n_ ** 2 / 4 + n_ ** 4 / 64);
const al = [n_ / 2 - (2 * n_ ** 2) / 3 + (5 * n_ ** 3) / 16, (13 * n_ ** 2) / 48 - (3 * n_ ** 3) / 5, (61 * n_ ** 3) / 240];
const be = [n_ / 2 - (2 * n_ ** 2) / 3 + (37 * n_ ** 3) / 96, n_ ** 2 / 48 + n_ ** 3 / 15, (17 * n_ ** 3) / 480];
const de = [2 * n_ - (2 * n_ ** 2) / 3 - 2 * n_ ** 3, (7 * n_ ** 2) / 3 - (8 * n_ ** 3) / 5, (56 * n_ ** 3) / 15];
const RAD = Math.PI / 180;
export function lonlatAUtm([lon, lat]: P): P {
  const phi = lat * RAD, lam = (lon - LON0) * RAD, e = Math.sqrt(F * (2 - F));
  const t = Math.sinh(Math.atanh(Math.sin(phi)) - e * Math.atanh(e * Math.sin(phi)));
  const xi = Math.atan2(t, Math.cos(lam)), eta = Math.atanh(Math.sin(lam) / Math.sqrt(1 + t * t));
  let x = eta, y = xi;
  for (let j = 1; j <= 3; j++) { x += al[j - 1] * Math.cos(2 * j * xi) * Math.sinh(2 * j * eta); y += al[j - 1] * Math.sin(2 * j * xi) * Math.cosh(2 * j * eta); }
  return [E0 + K0 * A_ * x, N0 + K0 * A_ * y];
}
export function utmALonlat([E, N]: P): P {
  const xi = (N - N0) / (K0 * A_), eta = (E - E0) / (K0 * A_);
  let xp = xi, ep = eta;
  for (let j = 1; j <= 3; j++) { xp -= be[j - 1] * Math.sin(2 * j * xi) * Math.cosh(2 * j * eta); ep -= be[j - 1] * Math.cos(2 * j * xi) * Math.sinh(2 * j * eta); }
  const chi = Math.asin(Math.sin(xp) / Math.cosh(ep));
  let phi = chi; for (let j = 1; j <= 3; j++) phi += de[j - 1] * Math.sin(2 * j * chi);
  return [LON0 + Math.atan2(Math.sinh(ep), Math.cos(xp)) / RAD, phi / RAD];
}

// ---------------- Pose y transformaciones ----------------
/** Centro de la huella en metros locales de la escena y giro horario en grados (0 = el eje Y del IFC apunta al norte). */
export interface Pose { x: number; y: number; rot: number }
export interface Marco { origenUtm: P; centroIfc: P; nivelTerreno: number }

export function rotarP([x, y]: P, grados: number): P {
  const t = grados * RAD, c = Math.cos(t), s = Math.sin(t);
  return [x * c + y * s, -x * s + y * c];
}
/** Punto del IFC (m) → metros locales de la escena. */
export const ifcALocal = (m: Marco, pose: Pose, p: P): P => {
  const [x, y] = rotarP([p[0] - m.centroIfc[0], p[1] - m.centroIfc[1]], pose.rot);
  return [pose.x + x, pose.y + y];
};
export const localALonlat = (m: Marco, p: P): P => utmALonlat([m.origenUtm[0] + p[0], m.origenUtm[1] + p[1]]);
export const lonlatALocal = (m: Marco, ll: P): P => { const [e, n] = lonlatAUtm(ll); return [e - m.origenUtm[0], n - m.origenUtm[1]]; };

/** Pose inicial: la del archivo si trae georreferencia en Chile (lat/lon o IfcMapConversion en EPSG:32719); si no, null. */
export function poseDelArchivo(mod: ModeloIfc, res: ResumenIfc, marco: Marco, diag: DiagnosticoGeoref): Pose | null {
  if (diag.estado !== 'ok') return null;
  const mc = mod.georef.mapConversion;
  const rot0 = -(mod.georef.norte_grados ?? 0);
  if (mc) {
    const ang = Math.atan2(mc.ejeX[1], mc.ejeX[0]);              // eje X del IFC, antihorario desde el este
    const c = res.centro; const ca = Math.cos(ang), sa = Math.sin(ang);
    const E = mc.este + c[0] * ca - c[1] * sa, N = mc.norte + c[0] * sa + c[1] * ca;
    return { x: E - marco.origenUtm[0], y: N - marco.origenUtm[1], rot: -ang / RAD };
  }
  if (diag.lonlat) { const [x, y] = lonlatALocal(marco, diag.lonlat); return { x, y, rot: rot0 }; }
  return null;
}

// ---------------- Geometría auxiliar ----------------
const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]];
const len = (v: P) => Math.hypot(v[0], v[1]);
const anillo = (poli: P[][]): P[] => { const r = poli[0] ?? []; return r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r.slice(0, -1) : r; };
export function dentro(p: P, r: P[]): boolean {
  let ins = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}
export function distSeg(p: P, a: P, b: P): { d: number; t: number } {
  const ab = sub(b, a), l2 = ab[0] ** 2 + ab[1] ** 2;
  const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / l2)) : 0;
  return { d: len(sub(p, [a[0] + t * ab[0], a[1] + t * ab[1]])), t };
}
/** Azimut (grados, horario desde el norte) del vector v. */
const azimut = (v: P) => ((Math.atan2(v[0], v[1]) / RAD) + 360) % 360;
const difAng90 = (a: number, b: number) => { const d = (((a - b) % 90) + 90) % 90; return d > 45 ? d - 90 : d; };

/** Azimut del lado más largo de la huella del IFC (sistema IFC, antes de girar). */
function ejePrincipal(h: P[]): number {
  let mejor = 0, az = 0;
  for (let i = 0; i < h.length; i++) { const v = sub(h[(i + 1) % h.length], h[i]); const l = len(v); if (l > mejor) { mejor = l; az = azimut(v); } }
  return az;
}

export interface Imanes { calle: CalleNeteo | null; alineado: boolean; enLinea: boolean; distanciaLinea_m: number | null; predio: ParcelaNeteo | null }

/** Imán: gira para quedar paralelo (o a 90°) a la calle más cercana si está a < `tolGrados`, y empuja la fachada a la
 *  línea del predio que da a esa calle si está a < 3 m. Devuelve la pose corregida y qué imanes actuaron. */
export function imantar(pose: Pose, res: ResumenIfc, marco: Marco, base: EscenaNeteo | null, tolGrados = 5): { pose: Pose; im: Imanes } {
  const im: Imanes = { calle: null, alineado: false, enLinea: false, distanciaLinea_m: null, predio: null };
  if (!base) return { pose, im };
  const c: P = [pose.x, pose.y];
  im.predio = base.parcelas.find((p) => dentro(c, anillo(p.poligono))) ?? null;
  // calle más cercana al centro
  let best: { d: number; a: P; b: P; calle: CalleNeteo } | null = null;
  for (const calle of base.calles) for (let i = 0; i + 1 < calle.eje.length; i++) {
    const { d } = distSeg(c, calle.eje[i], calle.eje[i + 1]);
    if (!best || d < best.d) best = { d, a: calle.eje[i], b: calle.eje[i + 1], calle };
  }
  if (!best || best.d > 80) return { pose, im };
  im.calle = best.calle;
  const azCalle = azimut(sub(best.b, best.a));
  const azEdif = (ejePrincipal(res.huella) + pose.rot + 360) % 360;
  const d = difAng90(azEdif, azCalle);
  let p2 = { ...pose };
  if (Math.abs(d) < tolGrados) { p2.rot = Math.round((pose.rot - d) * 100) / 100; im.alineado = true; }
  // línea del predio frente a la calle: lado del predio más cercano y casi paralelo a la calle
  if (im.predio) {
    const r = anillo(im.predio.poligono);
    let lado: { a: P; b: P; d: number } | null = null;
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length];
      if (len(sub(b, a)) < 2 || Math.abs(difAng90(azimut(sub(b, a)), azCalle)) > 12) continue;
      const mid: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const dd = distSeg(mid, best.a, best.b).d;
      if (!lado || dd < lado.d) lado = { a, b, d: dd };
    }
    if (lado) {
      // normal del lado apuntando hacia el interior del predio (hacia el centro del edificio)
      const u = sub(lado.b, lado.a), L = len(u); let nrm: P = [-u[1] / L, u[0] / L];
      if ((c[0] - lado.a[0]) * nrm[0] + (c[1] - lado.a[1]) * nrm[1] < 0) nrm = [-nrm[0], -nrm[1]];
      const h = res.huella.map((q) => ifcALocal(marco, p2, q));
      const gap = Math.min(...h.map((q) => (q[0] - lado!.a[0]) * nrm[0] + (q[1] - lado!.a[1]) * nrm[1]));
      im.distanciaLinea_m = Math.round(gap * 100) / 100;
      if (Math.abs(gap) < 3) { p2 = { ...p2, x: p2.x - gap * nrm[0], y: p2.y - gap * nrm[1] }; im.enLinea = true; im.distanciaLinea_m = 0; }
    }
  }
  return { pose: p2, im };
}

// ---------------- Colocador sobre MapLibre ----------------
const COLOR: Record<string, string> = { muro: '#e9e3f7', muro_cortina: '#a5d8ff', losa: '#cbd5e1', techo: '#f0abfc', columna: '#94a3b8', viga: '#94a3b8' };
const LILA = '#a78bfa';
const IDS = { vol: 'neteo-ifc-vol', piso: 'neteo-ifc-piso', borde: 'neteo-ifc-borde', anillo: 'neteo-ifc-anillo', manija: 'neteo-ifc-manija', guia: 'neteo-ifc-guia' };

export interface OpcionesColocador {
  base: EscenaNeteo | null;                     // escena con predios, vecinos y calles (m2-ifc o la de Cerro Navia)
  origenUtm?: P;                                // si no hay base
  alCambiar?: (pose: Pose, im: Imanes, fase: 'mover' | 'soltar' | 'girar') => void;
}

export class ColocadorIfc {
  readonly res: ResumenIfc;
  readonly marco: Marco;
  readonly diag: DiagnosticoGeoref;
  pose: Pose;
  im: Imanes = { calle: null, alineado: false, enLinea: false, distanciaLinea_m: null, predio: null };
  estado: 'flotando' | 'colocado' = 'flotando';
  private escalaZ = 1;
  private filtroPrevio: unknown = null;
  /** Oculta del mapa base los edificios reemplazados (expresión `distance` de MapLibre: 0 si el punto cae dentro). */
  ocultarReemplazados() {
    const m = this.map; if (!m.getLayer('edificios')) return;
    const h = this.huellaLocal();
    const pts: P[] = [[this.pose.x, this.pose.y]];
    for (const b of this.op.base?.edificios ?? []) {
      const r = anillo(b.huella); if (r.length < 3) continue;
      const c: P = [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
      // F3 (QA3 G1): solo los que quedan bajo la huella; en una escena viva TODOS son en_parcela (se quitaban 29 por un modelo de 6×6 m)
      if (dentro(c, h)) pts.push(c);
    }
    const geo = { type: 'MultiPoint', coordinates: pts.map((p) => localALonlat(this.marco, p)) };
    const f: any[] = ['all', ['>', ['distance', geo], 0]];
    if (this.filtroPrevio) f.push(this.filtroPrevio);
    try { m.setFilter('edificios', f as any); } catch { /* versión sin `distance`: queda solo la atenuación */ }
  }
  private arrastre: null | { modo: 'mover' | 'girar'; d0: P; pose0: Pose; az0: number } = null;
  private quitar: (() => void)[] = [];

  constructor(readonly map: MLMap, readonly modelo: ModeloIfc, readonly op: OpcionesColocador) {
    this.res = resumirIfc(modelo);
    const origenUtm = op.base?.origen.origen_utm ?? op.origenUtm ?? lonlatAUtm(map.getCenter().toArray() as P);
    this.marco = { origenUtm, centroIfc: this.res.centro, nivelTerreno: this.res.nivelTerreno };
    this.diag = diagnosticarGeoref(modelo);
    const archivo = poseDelArchivo(modelo, this.res, this.marco, this.diag);
    const c = lonlatALocal(this.marco, map.getCenter().toArray() as P);
    this.pose = archivo ?? { x: c[0], y: c[1], rot: -(modelo.georef.norte_grados ?? 0) };
    this.montarCapas();
    this.montarEventos();
    if (archivo) { this.estado = 'colocado'; this.aterrizar(); this.ocultarReemplazados(); }
    this.dibujar();
  }

  /** Coloca sin interacción (pruebas y modo demo): centro en lon/lat, giro e imán opcional. */
  colocarEn(lonlat: P, rot = this.pose.rot, conIman = true) {
    const [x, y] = lonlatALocal(this.marco, lonlat);
    this.pose = { x, y, rot };
    if (conIman) ({ pose: this.pose, im: this.im } = imantar(this.pose, this.res, this.marco, this.op.base));
    this.estado = 'colocado';
    this.dibujar(); this.ocultarReemplazados();
    this.op.alCambiar?.(this.pose, this.im, 'soltar');
  }
  /** Pone una pose dada (p. ej. la sugerida) sin interacción. */
  fijarPose(pose: Pose) { this.pose = { ...pose }; this.estado = 'colocado'; this.dibujar(); this.ocultarReemplazados(); this.op.alCambiar?.(this.pose, this.im, 'soltar'); }
  girar(grados: number, conIman = true) {
    this.pose = { ...this.pose, rot: Math.round((this.pose.rot + grados) * 100) / 100 };
    if (conIman) ({ pose: this.pose, im: this.im } = imantar(this.pose, this.res, this.marco, this.op.base, 1.5));
    this.dibujar(); this.op.alCambiar?.(this.pose, this.im, 'girar');
  }
  mover(dx: number, dy: number) {
    this.pose = { ...this.pose, x: this.pose.x + dx, y: this.pose.y + dy };
    this.dibujar(); this.op.alCambiar?.(this.pose, this.im, 'mover');
  }

  /** Huella del edificio en metros locales de la escena. */
  huellaLocal(): P[] { return this.res.huella.map((p) => ifcALocal(this.marco, this.pose, p)); }
  centroLonlat(): P { return localALonlat(this.marco, [this.pose.x, this.pose.y]); }
  radio(): number { return Math.max(...this.res.huella.map((p) => len(sub(p, this.res.centro)))); }

  private montarCapas() {
    const m = this.map, vacio = { type: 'FeatureCollection', features: [] } as any;
    for (const id of Object.values(IDS)) if (!m.getSource(id)) m.addSource(id, { type: 'geojson', data: vacio });
    if (!m.getLayer(IDS.piso)) m.addLayer({ id: IDS.piso, type: 'fill', source: IDS.piso, paint: { 'fill-color': LILA, 'fill-opacity': 0.28 } });
    if (!m.getLayer(IDS.guia)) m.addLayer({ id: IDS.guia, type: 'line', source: IDS.guia, paint: { 'line-color': '#fbbf24', 'line-width': 3, 'line-dasharray': [2, 1.5] } });
    if (!m.getLayer(IDS.borde)) m.addLayer({ id: IDS.borde, type: 'line', source: IDS.borde, paint: { 'line-color': LILA, 'line-width': 2 } });
    if (!m.getLayer(IDS.vol)) m.addLayer({ id: IDS.vol, type: 'fill-extrusion', source: IDS.vol, paint: {
      'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-base': ['get', 'b'], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': 0.82 } });
    if (!m.getLayer(IDS.anillo)) m.addLayer({ id: IDS.anillo, type: 'line', source: IDS.anillo, paint: { 'line-color': LILA, 'line-width': 1.5, 'line-opacity': 0.8, 'line-dasharray': [3, 2] } });
    if (!m.getLayer(IDS.manija)) m.addLayer({ id: IDS.manija, type: 'circle', source: IDS.manija, paint: {
      'circle-radius': 9, 'circle-color': '#fff', 'circle-stroke-color': LILA, 'circle-stroke-width': 3 } });
    // Edificios del núcleo: se atenúan mientras se ubica y se ocultan los que el proyecto reemplaza (la casa del predio, o los que
    // quedan con su centro bajo la huella), porque si no su volumen tapa al IFC. Se restaura todo al salir.
    if (m.getLayer('edificios')) {
      const prevOp = m.getPaintProperty('edificios', 'fill-extrusion-opacity'), prevF = m.getFilter('edificios');
      this.filtroPrevio = prevF ?? null;
      m.setPaintProperty('edificios', 'fill-extrusion-opacity', 0.6);
      this.quitar.push(() => { if (!m.getLayer('edificios')) return; m.setPaintProperty('edificios', 'fill-extrusion-opacity', prevOp ?? 0.94); m.setFilter('edificios', prevF as any); });
    }
    this.quitar.push(() => { for (const id of [IDS.manija, IDS.anillo, IDS.vol, IDS.borde, IDS.guia, IDS.piso]) if (m.getLayer(id)) m.removeLayer(id);
      for (const id of Object.values(IDS)) if (m.getSource(id)) m.removeSource(id); });
  }

  private montarEventos() {
    const m = this.map;
    const ll = (e: MapMouseEvent): P => [e.lngLat.lng, e.lngLat.lat];
    const loc = (e: MapMouseEvent) => lonlatALocal(this.marco, ll(e));
    const onMove = (e: MapMouseEvent) => {
      if (this.estado === 'flotando') { const [x, y] = loc(e); this.pose = { ...this.pose, x, y }; this.dibujar(); return; }
      if (!this.arrastre) {
        const sobre = m.queryRenderedFeatures(e.point, { layers: [IDS.manija, IDS.vol, IDS.piso] });
        m.getCanvas().style.cursor = sobre.some((f) => f.layer.id === IDS.manija) ? 'grab' : sobre.length ? 'move' : '';
        return;
      }
      const a = this.arrastre, p = loc(e);
      if (a.modo === 'mover') this.pose = { ...a.pose0, x: a.pose0.x + p[0] - a.d0[0], y: a.pose0.y + p[1] - a.d0[1] };
      else {
        const az = azimut(sub(p, [a.pose0.x, a.pose0.y]));
        let rot = a.pose0.rot + az - a.az0;
        if (!e.originalEvent.shiftKey) rot = Math.round(rot);    // paso de 1°; con Shift, libre
        this.pose = { ...a.pose0, rot };
        if (!e.originalEvent.shiftKey) ({ pose: this.pose, im: this.im } = imantar(this.pose, this.res, this.marco, this.op.base, 3));
      }
      this.dibujar(); this.op.alCambiar?.(this.pose, this.im, a.modo === 'girar' ? 'girar' : 'mover');
    };
    const onDown = (e: MapMouseEvent) => {
      if (this.estado !== 'colocado') return;
      const f = m.queryRenderedFeatures(e.point, { layers: [IDS.manija, IDS.vol, IDS.piso] });
      if (!f.length) return;
      e.preventDefault(); m.dragPan.disable();
      const p = loc(e);
      this.arrastre = { modo: f.some((x) => x.layer.id === IDS.manija) ? 'girar' : 'mover', d0: p, pose0: { ...this.pose }, az0: azimut(sub(p, [this.pose.x, this.pose.y])) };
    };
    const onUp = (e: MapMouseEvent) => {
      if (!this.arrastre) return;
      const modo = this.arrastre.modo; this.arrastre = null; m.dragPan.enable();
      if (modo === 'mover' && !e.originalEvent.shiftKey) ({ pose: this.pose, im: this.im } = imantar(this.pose, this.res, this.marco, this.op.base));
      this.dibujar(); this.ocultarReemplazados(); this.op.alCambiar?.(this.pose, this.im, 'soltar');
    };
    const onClick = (e: MapMouseEvent) => {
      if (this.estado !== 'flotando') return;
      const [x, y] = loc(e); this.pose = { ...this.pose, x, y };
      ({ pose: this.pose, im: this.im } = imantar(this.pose, this.res, this.marco, this.op.base));
      this.estado = 'colocado'; this.dibujar(); this.ocultarReemplazados(); this.op.alCambiar?.(this.pose, this.im, 'soltar');
    };
    const onKey = (e: KeyboardEvent) => {
      if (this.estado !== 'colocado' || (e.target as HTMLElement)?.closest?.('input,textarea,select')) return;
      const paso = 0.5, k = e.key;
      if (k === 'ArrowUp') this.mover(0, paso); else if (k === 'ArrowDown') this.mover(0, -paso);
      else if (k === 'ArrowLeft') this.mover(-paso, 0); else if (k === 'ArrowRight') this.mover(paso, 0);
      else if (k === '[' || k === 'q') this.girar(-1, false); else if (k === ']' || k === 'e') this.girar(1, false);
      else return;
      e.preventDefault();
    };
    m.on('mousemove', onMove); m.on('mousedown', onDown); m.on('mouseup', onUp); m.on('click', onClick);
    window.addEventListener('keydown', onKey);
    this.quitar.push(() => { m.off('mousemove', onMove); m.off('mousedown', onDown); m.off('mouseup', onUp); m.off('click', onClick);
      window.removeEventListener('keydown', onKey); m.getCanvas().style.cursor = ''; m.dragPan.enable(); });
  }

  private aterrizar() {
    const t0 = performance.now();
    const paso = () => { const k = Math.min(1, (performance.now() - t0) / 600); this.escalaZ = 1 - (1 - k) ** 3; this.dibujar(); if (k < 1) requestAnimationFrame(paso); };
    this.escalaZ = 0; requestAnimationFrame(paso);
  }

  dibujar() {
    const m = this.map, z0 = this.marco.nivelTerreno, kz = this.escalaZ, flot = this.estado === 'flotando';
    const aLL = (p: P) => localALonlat(this.marco, ifcALocal(this.marco, this.pose, p));
    const poly = (r: P[], props: any) => ({ type: 'Feature', properties: props, geometry: { type: 'Polygon', coordinates: [[...r.map(aLL), aLL(r[0])]] } });
    const env = this.modelo.elementos.filter(esEnvolvente).filter((e) => e.huella.length >= 3);
    const vol = env.map((e) => poly(e.huella, { guid: e.guid, tipo: e.tipo, color: flot ? LILA : COLOR[e.tipo] ?? '#e5e7eb',
      b: Math.max(0, (e.base - z0) * kz), h: Math.max(0.2, (e.tope - z0) * kz) }));
    (m.getSource(IDS.vol) as GeoJSONSource)?.setData({ type: 'FeatureCollection', features: vol } as any);
    const huella = poly(this.res.huella, {});
    (m.getSource(IDS.piso) as GeoJSONSource)?.setData(huella as any);
    (m.getSource(IDS.borde) as GeoJSONSource)?.setData(huella as any);
    // anillo y manija de rotación
    const r = this.radio() + 4, c: P = [this.pose.x, this.pose.y], pts: P[] = [];
    for (let i = 0; i <= 72; i++) { const t = (i / 72) * 2 * Math.PI; pts.push(localALonlat(this.marco, [c[0] + r * Math.sin(t), c[1] + r * Math.cos(t)])); }
    (m.getSource(IDS.anillo) as GeoJSONSource)?.setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: pts } } as any);
    const hp = localALonlat(this.marco, [c[0] + r * Math.sin(this.pose.rot * RAD), c[1] + r * Math.cos(this.pose.rot * RAD)]);
    (m.getSource(IDS.manija) as GeoJSONSource)?.setData({ type: 'Feature', properties: { rot: this.pose.rot }, geometry: { type: 'Point', coordinates: hp } } as any);
    // guía del imán: la calle a la que se alineó
    const g = this.im.alineado && this.im.calle ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: this.im.calle.eje.map((p) => localALonlat(this.marco, p)) } }] : [];
    (m.getSource(IDS.guia) as GeoJSONSource)?.setData({ type: 'FeatureCollection', features: g } as any);
  }

  destruir() { for (const f of this.quitar.splice(0).reverse()) f(); }
}

// ---------------- Escena para netear ----------------
const ORIENT = (az: number): Orientacion => (az >= 315 || az < 45 ? 'N' : az < 135 ? 'E' : az < 225 ? 'S' : 'O');
/** Campos extra (A los agrega como opcionales en tipos.ts; ver PEDIDOS.md). */
export type FachadaIfc = FachadaNeteo & { ifc_guid: string; ifc_tipo: string };
export interface ElementoEscenaIfc { guid: string; tipo: string; ifcTipo: string; nombre: string | null; piso: string | null; area_m2: number; base: number; tope: number }
export type EscenaIfc = EscenaNeteo & { ifc: { archivo: string; esquema: string; edificio_id: string; edificio_guid: string | null; pose: Pose; elementos: ElementoEscenaIfc[] } };

/** Muros exteriores: los que tocan el casco de la huella total (centro a < espesor + 0,6 m de un lado del casco). */
function murosExteriores(mod: ModeloIfc, res: ResumenIfc): { e: ElementoIfc; a: P; b: P; normal: P }[] {
  const out: { e: ElementoIfc; a: P; b: P; normal: P }[] = [];
  const H = res.huella;
  for (const e of mod.elementos) {
    if ((e.tipo !== 'muro' && e.tipo !== 'muro_cortina') || e.huella.length < 3) continue;
    // lado más largo del casco del muro = su eje
    let a = e.huella[0], b = e.huella[1], L = 0;
    for (let i = 0; i < e.huella.length; i++) { const p = e.huella[i], q = e.huella[(i + 1) % e.huella.length]; if (len(sub(q, p)) > L) { L = len(sub(q, p)); a = p; b = q; } }
    if (L < 1) continue;
    const espesor = Math.abs(areaPoli(e.huella)) / L;
    const cen: P = [e.huella.reduce((s, p) => s + p[0], 0) / e.huella.length, e.huella.reduce((s, p) => s + p[1], 0) / e.huella.length];
    let dmin = Infinity, lado: [P, P] = [H[0], H[1]];
    for (let i = 0; i < H.length; i++) { const d = distSeg(cen, H[i], H[(i + 1) % H.length]).d; if (d < dmin) { dmin = d; lado = [H[i], H[(i + 1) % H.length]]; } }
    if (dmin > espesor + 0.6) continue;
    const u = sub(lado[1], lado[0]), lu = len(u) || 1;
    let nrm: P = [u[1] / lu, -u[0] / lu];                          // casco antihorario → normal exterior a la derecha
    if ((cen[0] - res.centro[0]) * nrm[0] + (cen[1] - res.centro[1]) * nrm[1] < 0) nrm = [-nrm[0], -nrm[1]];
    out.push({ e, a, b, normal: nrm });
  }
  return out;
}

/**
 * La escena neteo-escena/0.1 del modo 2 con el IFC ya ubicado: la escena base (predio en parcelas[0], vecinos, calles) más el
 * edificio del IFC con una fachada por muro exterior y el techo, cada uno con el GUID de su elemento. Los edificios de la base que
 * quedan bajo la huella se quitan (el proyecto los reemplaza). Es la función que C conecta a index.ts: escena → Worker `cargar`.
 */
export function escenaParaNetear(mod: ModeloIfc, pose: Pose, base: EscenaNeteo | null, opc: { origenUtm?: P } = {}): EscenaIfc {
  const res = resumirIfc(mod);
  const origenUtm = base?.origen.origen_utm ?? opc.origenUtm;
  if (!origenUtm) throw new Error('escenaParaNetear: falta origen_utm (pasa la escena base o opc.origenUtm)');
  const marco: Marco = { origenUtm, centroIfc: res.centro, nivelTerreno: res.nivelTerreno };
  const L = (p: P): P => { const q = ifcALocal(marco, pose, p); return [Math.round(q[0] * 100) / 100, Math.round(q[1] * 100) / 100]; };
  const huella = res.huella.map(L);
  const z0 = res.nivelTerreno;
  const fachadas: FachadaIfc[] = murosExteriores(mod, res).map(({ e, a, b, normal }) => {
    const nW = rotarP(normal, pose.rot);
    return { arista: [L(a), L(b)], orientacion: ORIENT(azimut(nW)), tipo: e.tipo === 'muro_cortina' ? 'muro_cortina' : 'existente',
      z_desde: Math.max(0, Math.round((e.base - z0) * 100) / 100), z_hasta: Math.round((e.tope - z0) * 100) / 100, ifc_guid: e.guid, ifc_tipo: e.ifcTipo };
  });
  // Techo: elementos IfcRoof / losas ROOF; si no hay, la losa más alta (cubierta plana).
  let techos = mod.elementos.filter((e) => e.tipo === 'techo');
  if (!techos.length) { const losas = mod.elementos.filter((e) => e.tipo === 'losa'); const zt = Math.max(...losas.map((e) => e.tope)); techos = losas.filter((e) => e.tope > zt - 0.3); }
  const areaTecho = techos.reduce((s, e) => s + e.area_m2, 0);
  const id = `ifc-${mod.edificioGuid ?? mod.archivo}`;
  const edificio: EdificioNeteo & { techo_guids: string[] } = {
    id, clase: 'residential', huella: [[...huella, huella[0]]], area_m2: Math.round(Math.abs(areaPoli(huella)) * 10) / 10,
    altura_m: Math.round(res.altura_m * 100) / 100, pisos: res.pisos, altura_fuente: 'ifc', ifc_guid: mod.edificioGuid ?? undefined,
    nuevo: true, uso: 'residencial',
    techo: Object.assign({ tipo: techos.some((e) => e.tipo === 'techo' && e.tope - e.base > 0.8) ? 'inclinado' : 'plano', area_m2: Math.round(Math.min(areaTecho, Math.abs(areaPoli(huella))) * 10) / 10 },
      { ifc_guid: techos[0]?.guid }),
    techo_guids: techos.map((e) => e.guid),
    fachadas, intervenciones: [],
  };
  // vecinos: los de la base que no quedan bajo la huella
  const quitados: string[] = [];
  const vecinos = (base?.edificios ?? []).filter((b) => {
    const r = anillo(b.huella); const n = r.length || 1;
    const c: P = [r.reduce((s, p) => s + p[0], 0) / n, r.reduce((s, p) => s + p[1], 0) / n];
    // F3: reemplaza el que tiene su centro bajo el proyecto o el que contiene el centro del proyecto (no toda la manzana)
    if (dentro(c, huella) || (r.length >= 3 && dentro([pose.x, pose.y], r))) { quitados.push(b.id); return false; }
    return true;
  });
  const cPose: P = [pose.x, pose.y];
  const predio = base?.parcelas.find((p) => dentro(cPose, anillo(p.poligono)));
  const parcelas = predio ? [predio, ...base!.parcelas.filter((p) => p !== predio)] : base?.parcelas ?? [];
  const avisos = [...(base?.avisos ?? []), ...mod.avisos];
  if (quitados.length) avisos.push(`El proyecto reemplaza ${quitados.length} edificio(s) existente(s) bajo su huella.`);
  if (!predio) avisos.push('El proyecto no cae dentro de ningún predio de la escena.');
  return {
    ...(base ?? { version: 'neteo-escena/0.1', calles: [], parcelas: [], edificios: [] } as any),
    version: 'neteo-escena/0.1', id: `${base?.id ?? 'ifc'}+${mod.archivo}`, entrada: 'proyecto',
    origen: { ...(base?.origen ?? {}), origen_utm: origenUtm, lonlat: localALonlat(marco, cPose) },
    parcelas, edificios: [edificio, ...vecinos], calles: base?.calles ?? [], avisos,
    ifc: { archivo: mod.archivo, esquema: mod.esquema, edificio_id: id, edificio_guid: mod.edificioGuid, pose,
      elementos: mod.elementos.map((e) => ({ guid: e.guid, tipo: e.tipo, ifcTipo: e.ifcTipo, nombre: e.nombre, piso: e.piso, area_m2: e.area_m2, base: e.base, tope: e.tope })) },
  };
}

// ---------------- Cambios por GUID (insumo de X1) ----------------
export interface CambioGuid { guid: string; ifc_tipo: string; elemento: string; orientacion: string; intervencion: string; regla: string; detalle: string }
/**
 * Una fila por elemento IFC cambiado: compara el edificio IFC de la escena resultado (materializar) con sus fachadas/techo base.
 * Las intervenciones se ligan por `ifc_guid` si el motor lo copió; si no, por la arista (misma posición = mismo muro).
 */
export function cambiosPorGuid(escenaIfc: EscenaIfc, resultado: EscenaNeteo): CambioGuid[] {
  const idE = escenaIfc.ifc.edificio_id;
  const antes = escenaIfc.edificios.find((e) => e.id === idE) as (EdificioNeteo & { techo_guids?: string[] }) | undefined;
  const despues = resultado.edificios.find((e) => e.id === idE);
  if (!antes || !despues) return [];
  const tipoDe = new Map(escenaIfc.ifc.elementos.map((e) => [e.guid, e.ifcTipo]));
  if (escenaIfc.ifc.edificio_guid) tipoDe.set(escenaIfc.ifc.edificio_guid, 'IfcBuilding');   // fachada nueva sobre todo el edificio
  const clave = (f: FachadaNeteo) => f.arista.flat().map((v) => v.toFixed(1)).join(',');
  const guidPorArista = new Map((antes.fachadas as FachadaIfc[]).map((f) => [clave(f), f.ifc_guid]));
  const filas: CambioGuid[] = [];
  for (const f of despues.fachadas as (FachadaNeteo & { ifc_guid?: string; regla?: string })[]) {
    const guid = f.ifc_guid ?? guidPorArista.get(clave(f));
    if (!guid || f.tipo === 'existente' || f.tipo === 'muro_cortina') continue;
    filas.push({ guid, ifc_tipo: tipoDe.get(guid) ?? '', elemento: 'fachada', orientacion: f.orientacion, intervencion: f.tipo, regla: f.regla ?? '',
      detalle: `z ${f.z_desde}–${f.z_hasta} m${f.habitat ? `, hábitat ${f.habitat}` : ''}` });
  }
  const t = despues.techo as (typeof despues.techo & { ifc_guid?: string }) | undefined;
  if (t && t.tipo !== 'plano' && t.tipo !== 'inclinado' && t.tipo !== antes.techo?.tipo) {
    for (const guid of antes.techo_guids?.length ? antes.techo_guids : [t.ifc_guid].filter(Boolean) as string[])
      filas.push({ guid, ifc_tipo: tipoDe.get(guid) ?? '', elemento: 'techo', orientacion: '', intervencion: t.tipo, regla: '',
        detalle: [t.area_m2 != null ? `${t.area_m2} m²` : '', t.kwp ? `${t.kwp} kWp` : '', t.habitat ? `hábitat ${t.habitat}` : ''].filter(Boolean).join(', ') });
  }
  for (const i of (despues.intervenciones ?? []) as { elemento: string; tipo: string; regla?: string; ifc_guid?: string }[]) {
    if (!i.ifc_guid || filas.some((f) => f.guid === i.ifc_guid && f.intervencion === i.tipo)) continue;
    filas.push({ guid: i.ifc_guid, ifc_tipo: tipoDe.get(i.ifc_guid) ?? '', elemento: i.elemento, orientacion: '', intervencion: i.tipo, regla: i.regla ?? '', detalle: '' });
  }
  const vistos = new Set<string>();
  return filas.filter((f) => { const k = [f.guid, f.elemento, f.orientacion, f.intervencion].join('|'); if (vistos.has(k)) return false; vistos.add(k); return true; });
}
/** CSV (separador `;`, UTF-8 con BOM para que Excel en español lo abra bien) de cambiosPorGuid. */
export function csvCambiosPorGuid(filas: CambioGuid[]): string {
  const cols: (keyof CambioGuid)[] = ['guid', 'ifc_tipo', 'elemento', 'orientacion', 'intervencion', 'regla', 'detalle'];
  const q = (v: string) => (/[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return '﻿' + [cols.join(';'), ...filas.map((f) => cols.map((c) => q(String(f[c] ?? ''))).join(';'))].join('\r\n') + '\r\n';
}

// ---------------- Lo que llama index.ts (C): cargarIfc (cargar.ts) → escenaInicial; luego ubicarIfc ----------------
const REG = new WeakMap<object, { modelo: ModeloIfc; base: EscenaNeteo | null }>();
const datosPorDefecto = (r: string) => `/data/${r}`;
export async function cargarBase(opc: { base?: unknown; data?: (r: string) => string } = {}): Promise<EscenaNeteo | null> {
  if (opc.base && typeof opc.base === 'object' && (opc.base as EscenaNeteo).version === 'neteo-escena/0.1') return opc.base as EscenaNeteo;
  const data = opc.data ?? datosPorDefecto;
  for (const ruta of [typeof opc.base === 'string' ? opc.base : 'neteo/escenas/m2-ifc/base.json', 'neteo/escenas/m1-cerro-navia/base.json']) {
    try { const r = await fetch(data(ruta)); if (r.ok) { const j = await r.json(); if (j?.version === 'neteo-escena/0.1') return j; } } catch { /* sigue */ }
  }
  return null;
}

/** Pose sugerida: la del archivo si es válida; si no, centro del predio (de los tipo 'predio', el que menos sobresale) con el lado largo del edificio paralelo
 *  al lado largo del predio (se prueba también a 90° y se queda con la que menos sobresale), imantada a la calle. */
export function poseSugerida(mod: ModeloIfc, base: EscenaNeteo | null, origenUtm?: P): Pose { return ajusteSugerido(mod, base, origenUtm).pose; }
/** Igual que poseSugerida, pero también dice cuánto sobresale del predio en el mejor caso (m; 0 = cabe). */
export function ajusteSugerido(mod: ModeloIfc, base: EscenaNeteo | null, origenUtm?: P): { pose: Pose; sobresale_m: number } {
  const res = resumirIfc(mod);
  const marco: Marco = { origenUtm: base?.origen.origen_utm ?? origenUtm ?? [0, 0], centroIfc: res.centro, nivelTerreno: res.nivelTerreno };
  const archivo = poseDelArchivo(mod, res, marco, diagnosticarGeoref(mod));
  if (archivo || !base?.parcelas.length) return { pose: archivo ?? { x: 0, y: 0, rot: -(mod.georef.norte_grados ?? 0) }, sobresale_m: archivo ? 0 : Infinity };
  // Predios candidatos (tipo 'predio'; si no hay, todas las parcelas): se queda con el que menos sobresale.
  const cands = base.parcelas.filter((p) => p.tipo === 'predio');
  const e0 = ejePrincipal(res.huella);
  let mejor: { pose: Pose; f: number } | null = null;
  for (const parcela of cands.length ? cands : base.parcelas) {
    const r = anillo(parcela.poligono);
    const c: P = [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
    let L = 0, az = 0;
    for (let i = 0; i < r.length; i++) { const v = sub(r[(i + 1) % r.length], r[i]); if (len(v) > L) { L = len(v); az = azimut(v); } }
    for (const extra of [0, 90]) {
      const pose = imantar({ x: c[0], y: c[1], rot: az - e0 + extra }, res, marco, base).pose;
      const f = res.huella.map((q) => ifcALocal(marco, pose, q)).filter((q) => !dentro(q, r))
        .reduce((m, q) => Math.max(m, Math.min(...r.map((a, i) => distSeg(q, a, r[(i + 1) % r.length]).d))), 0);
      if (!mejor || f < mejor.f - 1e-6) mejor = { pose, f };
    }
  }
  return { pose: mejor!.pose, sobresale_m: mejor!.f };
}

/** Escenas del modo 2 donde se prueba el IFC, en orden de preferencia (B: predio 1 de 319 m² y predio 2 de 578 m²). */
export const ESCENAS_MODO2 = ['neteo/escenas/m2-ifc/base.json', 'neteo/escenas/m2-ifc/base_predio2.json'];

/** Escena con el IFC puesto en la pose sugerida (la usa cargarIfc). Guarda el modelo para que ubicarIfc pueda reabrirlo. */
export async function escenaInicial(mod: ModeloIfc, opc: { base?: unknown; data?: (r: string) => string } = {}): Promise<EscenaIfc> {
  // Sin base explícita: prueba los predios del modo 2 y se queda con el primero donde el edificio cabe (o el que menos sobresale).
  let base: EscenaNeteo | null = null, pose: Pose | null = null;
  if (opc.base) { base = await cargarBase(opc); pose = poseSugerida(mod, base); }
  else {
    let mejor: { base: EscenaNeteo; pose: Pose; f: number } | null = null;
    for (const ruta of ESCENAS_MODO2) {
      const b = await cargarBase({ base: ruta, data: opc.data });
      if (!b || (mejor && b.id === mejor.base.id)) continue;
      const a = ajusteSugerido(mod, b);
      if (!mejor || a.sobresale_m < mejor.f - 0.05) mejor = { base: b, pose: a.pose, f: a.sobresale_m };
      if (mejor.f < 0.05) break;
    }
    base = mejor?.base ?? (await cargarBase(opc)); pose = mejor?.pose ?? poseSugerida(mod, base);
  }
  const escena = escenaParaNetear(mod, pose, base, { origenUtm: base ? undefined : [0, 0] });
  REG.set(escena, { modelo: mod, base });
  return escena;
}

/**
 * Paso 2–4 sobre el mapa: abre la tarjeta flotante (aviso de georreferencia, manija, imán, semáforo) con el IFC en su pose
 * sugerida. Resuelve con la escena ubicada al apretar "Netear"; con null si el usuario cierra (C sigue con la escena inicial).
 */
export async function ubicarIfc(map: MLMap, escena: EscenaIfc, opc: { data?: (r: string) => string } = {}): Promise<EscenaIfc | null> {
  const reg = REG.get(escena);
  if (!reg) return escena;
  const V = await import('./validar');
  return V.abrirUbicador(map, reg.modelo, reg.base, escena.ifc.pose, opc.data ?? datosPorDefecto);
}
