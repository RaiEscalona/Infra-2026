// NETEO · Programa del modo 3 «Armar» (dueño: agente A2). Tarea M5 (y X2) de investigacion/neteo/PLAN.md.
//
// Reglas tipo CGA (Müller et al. 2006, «Procedural modeling of buildings», ACM SIGGRAPH, doi:10.1145/1179352.1141931): el sitio se
// parte en «tiras» (dos bandas de lotes con una calle local al medio), cada banda en módulos (casas en hilera, pareadas o aisladas)
// y cada lote en antejardín, casa y patio. Las piezas grandes (parque, equipamiento, bloque con patio ventilado, torre con terrazas)
// ocupan una banda o una tira completa y siempre tocan una calle. El genoma (`GenomaPrograma`) decide disposición (ancla), orientación
// (alineada a la calle o libre), tipología y reparto; la cantidad de cada pieza es una restricción de igualdad que se cumple por
// construcción y reparación (se toman los N primeros lotes válidos más cercanos al ancla; si no caben N, se rechaza y se dice).
// La regla `normativa` lee los usos permitidos y prohibidos de la zona del PRC (data/urbano → módulo normativa → escena) y rechaza
// los usos prohibidos citando el texto de la norma. Después las piezas se «visten» con las tipologías de data/neteo/intervenciones.json.
//
// Funciones puras y deterministas, sin dependencias de ejecución (solo `import type`): corren en el Worker, en el hilo principal y en
// Node (scripts/neteo/pruebas/programa_*.mjs). Coordenadas en metros locales (EPSG:32719 relativo a origen_utm).
// Supuestos (marcados como tales en `avisos`): vía local de 11 m (OGUC 2.3.2, a confirmar), antejardín 3 m y distanciamiento lateral
// 3 m (valores típicos de PRC, a confirmar con la ordenanza local), 2,7 m por piso en vivienda y 3,5 m en equipamiento.

import type {
  CalleNeteo, DisponerPrograma, EdificioNeteo, EscenaNeteo, FachadaNeteo, GenomaPrograma, Orientacion, P, ParcelaNeteo,
  PiezaColocada, PiezaPrograma, ResultadoPrograma, SuperficieNeteo, TipoPieza,
} from './tipos';

// ============================== Tipos propios (superconjunto del contrato) ==============================
type Norma = NonNullable<ParcelaNeteo['normativa']> & { nombre_zona?: string; comuna?: string; usos_permitidos?: string[] | string; usos_prohibidos?: string[] | string };
/** Zona del PRC que toca el sitio (del módulo normativa / data/urbano). Si el sitio trae `zonas`, manda sobre `normativa`. */
export interface ZonaPRC { poligono: P[]; normativa: Norma }
export interface SitioPrograma {
  poligono: P[]; normativa?: Norma; calles: CalleNeteo[];
  zonas?: ZonaPRC[];             // varias zonas del PRC dentro del sitio (p. ej. Pudahuel: AVUP, L, M)
  obstaculos?: P[][];            // huellas existentes que no se pueden pisar
  sinZona?: 'excluir' | 'permitir';   // qué hacer donde ninguna zona cubre el sitio (por defecto: excluir, la norma no se puede verificar)
}
export interface CalleNueva { id: string; clase: 'local' | 'acceso'; eje: P[]; ancho_m: number; poligono?: P[] }
export interface Nivel { z0: number; z1: number; huella: P[] }
export interface PiezaColocadaExt extends PiezaColocada {
  frente?: P[];                  // arista que da a la calle
  orientacion_patio?: Orientacion;
  niveles?: Nivel[];             // torre con terrazas en cascada
  vestir?: { techo?: string; suelo?: string; volumen?: string; candidatos?: string[] };   // ids de intervenciones.json
  norma?: { zona?: string; cumple: boolean; detalle: string };
}
export interface ResultadoProgramaExt extends ResultadoPrograma {
  piezas: PiezaColocadaExt[];
  calles_nuevas: CalleNueva[];
  acceso_m: number;              // largo de la calle de acceso hasta la red existente (0 si ya toca)
  angulo_grados: number;
  puntaje: number;               // puntaje interno de disposición (menor es mejor), solo para ordenar semillas
  ms: number;
}

// ============================== Geometría básica ==============================
const EPS = 1e-9;
function areaAnillo(r: P[]): number { let s = 0; for (let i = 0, n = r.length; i < n; i++) { const a = r[i], b = r[(i + 1) % n]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
function abrir(r: P[]): P[] { const n = r.length; return n > 1 && r[0][0] === r[n - 1][0] && r[0][1] === r[n - 1][1] ? r.slice(0, -1) : r.slice(); }
function pip(x: number, y: number, r: P[]): boolean {
  let d = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const xi = r[i][0], yi = r[i][1], xj = r[j][0], yj = r[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d;
  }
  return d;
}
function cruzan(a: P, b: P, c: P, d: P): boolean {
  const o = (p: P, q: P, r: P) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const d1 = o(c, d, a), d2 = o(c, d, b), d3 = o(a, b, c), d4 = o(a, b, d);
  return ((d1 > EPS && d2 < -EPS) || (d1 < -EPS && d2 > EPS)) && ((d3 > EPS && d4 < -EPS) || (d3 < -EPS && d4 > EPS));
}
function distPuntoSeg(p: P, a: P, b: P): number {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  let t = l2 > 0 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
function distSegSeg(a: P, b: P, c: P, d: P): number {
  if (cruzan(a, b, c, d)) return 0;
  return Math.min(distPuntoSeg(a, c, d), distPuntoSeg(b, c, d), distPuntoSeg(c, a, b), distPuntoSeg(d, a, b));
}
interface Caja { x0: number; y0: number; x1: number; y1: number }
const cajaDe = (r: P[]): Caja => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of r) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; } return { x0, y0, x1, y1 }; };
const cajasTocan = (a: Caja, b: Caja, m = 0) => a.x0 - m <= b.x1 && b.x0 - m <= a.x1 && a.y0 - m <= b.y1 && b.y0 - m <= a.y1;

/** Polígono con índice de aristas en grilla, para probar «rectángulo dentro» y «choca» rápido. */
interface PoliIdx { r: P[]; caja: Caja; celda: number; nx: number; ny: number; cubos: number[][] }
function indexar(r0: P[], celda = 40): PoliIdx {
  const r = abrir(r0), caja = cajaDe(r);
  const nx = Math.max(1, Math.ceil((caja.x1 - caja.x0) / celda) + 1), ny = Math.max(1, Math.ceil((caja.y1 - caja.y0) / celda) + 1);
  const cubos: number[][] = Array.from({ length: nx * ny }, () => []);
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length];
    const cx0 = Math.floor((Math.min(a[0], b[0]) - caja.x0) / celda), cx1 = Math.floor((Math.max(a[0], b[0]) - caja.x0) / celda);
    const cy0 = Math.floor((Math.min(a[1], b[1]) - caja.y0) / celda), cy1 = Math.floor((Math.max(a[1], b[1]) - caja.y0) / celda);
    for (let cx = Math.max(0, cx0); cx <= Math.min(nx - 1, cx1); cx++) for (let cy = Math.max(0, cy0); cy <= Math.min(ny - 1, cy1); cy++) cubos[cy * nx + cx].push(i);
  }
  return { r, caja, celda, nx, ny, cubos };
}
function aristasCerca(ix: PoliIdx, c: Caja): number[] {
  const out = new Set<number>();
  const cx0 = Math.max(0, Math.floor((c.x0 - ix.caja.x0) / ix.celda)), cx1 = Math.min(ix.nx - 1, Math.floor((c.x1 - ix.caja.x0) / ix.celda));
  const cy0 = Math.max(0, Math.floor((c.y0 - ix.caja.y0) / ix.celda)), cy1 = Math.min(ix.ny - 1, Math.floor((c.y1 - ix.caja.y0) / ix.celda));
  for (let cx = cx0; cx <= cx1; cx++) for (let cy = cy0; cy <= cy1; cy++) for (const i of ix.cubos[cy * ix.nx + cx]) out.add(i);
  return [...out];
}
/** ¿El polígono convexo `q` (4 esquinas) queda entero dentro del polígono indexado? (un punto dentro y ninguna arista cruza) */
function dentro(ix: PoliIdx, q: P[]): boolean {
  const c = cajaDe(q);
  if (c.x0 < ix.caja.x0 || c.y0 < ix.caja.y0 || c.x1 > ix.caja.x1 || c.y1 > ix.caja.y1) return false;
  const cx = q.reduce((s, p) => s + p[0], 0) / q.length, cy = q.reduce((s, p) => s + p[1], 0) / q.length;
  if (!pip(cx, cy, ix.r)) return false;
  for (const i of aristasCerca(ix, c)) {
    const a = ix.r[i], b = ix.r[(i + 1) % ix.r.length];
    if (pip(a[0], a[1], q)) return false;
    for (let k = 0; k < q.length; k++) if (cruzan(a, b, q[k], q[(k + 1) % q.length])) return false;
  }
  return true;
}
/** ¿Se tocan (área común > 0) el polígono indexado y el cuadrilátero `q`? */
function tocan(ix: PoliIdx, q: P[]): boolean {
  const c = cajaDe(q);
  if (!cajasTocan(c, ix.caja)) return false;
  for (const p of q) if (pip(p[0], p[1], ix.r)) return true;
  const cx = q.reduce((s, p) => s + p[0], 0) / q.length, cy = q.reduce((s, p) => s + p[1], 0) / q.length;
  if (pip(cx, cy, ix.r)) return true;
  for (const i of aristasCerca(ix, c)) {
    const a = ix.r[i], b = ix.r[(i + 1) % ix.r.length];
    if (pip(a[0], a[1], q)) return true;
    for (let k = 0; k < q.length; k++) if (cruzan(a, b, q[k], q[(k + 1) % q.length])) return true;
  }
  return false;
}

// ============================== Normativa (regla `normativa`) ==============================
const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const textoDe = (x?: string[] | string) => (Array.isArray(x) ? x.join('; ') : x ?? '').trim();
const SUBUSOS = ['deporte', 'educacion', 'salud', 'cultura', 'comercio', 'social', 'servicios', 'culto', 'esparcimiento', 'cientifico', 'seguridad'];
/** Uso de suelo (OGUC 2.1.24 y ss.) que pide cada pieza. */
export function usoDePieza(p: PiezaPrograma): string {
  const u = sinTildes(String(p.caracteristicas.uso ?? ''));
  if (p.pieza === 'parque') return 'area_verde';
  if (u.includes('residen') || u.includes('vivienda')) return 'residencial';
  if (p.pieza === 'casa' || ((p.pieza === 'bloque' || p.pieza === 'torre') && !u)) return 'residencial';
  const sub = SUBUSOS.find(s => u.includes(s.slice(0, 5))) ?? (u.includes('deport') ? 'deporte' : u.includes('cultur') ? 'cultura' : '');
  return sub ? `equipamiento:${sub}` : 'equipamiento';
}
const CLAVES: Record<string, string[]> = { residencial: ['residencial', 'vivienda'], area_verde: ['area verde', 'areas verdes', 'parque', 'plaza', 'espacio publico'] };
/** Lee si la zona permite el uso. `permitido = null` cuando la zona no trae texto de usos (no se puede verificar). */
export function usoPermitido(norma: Norma | undefined, uso: string): { permitido: boolean | null; motivo: string; cita?: string } {
  const nx = norma as (Norma & { usos_permitidos_texto?: string; usos_prohibidos_texto?: string }) | undefined;
  const perm = nx?.usos_permitidos_texto?.trim() || textoDe(nx?.usos_permitidos), proh = nx?.usos_prohibidos_texto?.trim() || textoDe(nx?.usos_prohibidos);
  if (!perm && !proh) return { permitido: null, motivo: 'la zona no trae usos permitidos ni prohibidos' };
  const permN = sinTildes(perm), clausulas = proh.split(/[;]/).map(s => s.trim()).filter(Boolean);
  const [base, sub] = uso.split(':');
  const claves = sub ? [sub] : CLAVES[base] ?? [base];
  const cita = clausulas.find(c => {
    const n = sinTildes(c).replace(/[.\s]+$/, '');
    // equipamiento sin subtipo: solo lo prohíbe una cláusula general («Equipamiento», «Equipamiento (todos)»), no «Equipamiento: seguridad (…)»
    if (base === 'equipamiento' && !sub) return /^equipamiento\s*(\((todos|toda clase)\))?$/.test(n) || n.includes('todo tipo de equipamiento');
    return claves.some(k => n.includes(k));
  });
  if (cita && !(base === 'area_verde')) return { permitido: false, motivo: `prohíbe «${cita}»`, cita };
  if (!perm) return { permitido: null, motivo: 'la zona no lista usos permitidos' };
  let ok: boolean;
  if (base === 'equipamiento') ok = permN.includes('equipamiento') && (!sub || permN.includes(sub) || /equipamiento (de )?(toda clase|todo tipo)|equipamiento \(todos\)/.test(permN));
  else ok = claves.some(k => permN.includes(k));
  return ok ? { permitido: true, motivo: 'uso permitido' } : { permitido: false, motivo: `no lo incluye entre sus usos permitidos («${perm.length > 140 ? perm.slice(0, 137) + '…' : perm}»)` };
}
const nombreUso = (uso: string) => uso === 'residencial' ? 'uso residencial' : uso === 'area_verde' ? 'área verde' : uso.startsWith('equipamiento:') ? `equipamiento de ${uso.split(':')[1]}` : uso;

// ============================== Preparación del sitio (con caché por referencia) ==============================
interface Zona { ix: PoliIdx; norma: Norma; nombre: string }
interface CalleSeg { a: P; b: P; buf: number; acceso: boolean }
interface SitioPrep {
  uid: number; fuente: SitioPrograma; sitio: PoliIdx; area: number; zonas: Zona[]; sinZona: 'excluir' | 'permitir'; normaUnica?: Norma;
  obst: PoliIdx[]; calles: CalleSeg[]; angulosCalle: number[];
  anclas: Map<string, P[]>;      // por uso: puntos candidatos (cerca de la red de calles primero)
  permisos: Map<string, { zonas: Zona[]; unico: ReturnType<typeof usoPermitido> | null; permitido: boolean; mensajes: string[] }>;
}
const CACHE = new WeakMap<object, SitioPrep>();
let UID = 0;
const BUF_CLASE: Record<string, number> = { motorway: 18, trunk: 14, primary: 12, secondary: 10, tertiary: 8, residential: 6, service: 4, footway: 2, pedestrian: 3 };
const SIN_ACCESO = new Set(['motorway', 'trunk', 'motorway_link', 'trunk_link']);

function prepararSitio(s: SitioPrograma): SitioPrep {
  const clave = s.poligono as unknown as object;
  const enCache = CACHE.get(clave);
  if (enCache && enCache.fuente.sinZona === s.sinZona && enCache.fuente.normativa === s.normativa && enCache.fuente.zonas === s.zonas
    && enCache.fuente.calles === s.calles && enCache.fuente.obstaculos === s.obstaculos) return enCache;
  const sitio = indexar(s.poligono, 40);
  const zonas: Zona[] = (s.zonas ?? []).map(z => ({ ix: indexar(z.poligono, 40), norma: z.normativa, nombre: z.normativa.zona ?? 'sin nombre' }));
  const calles: CalleSeg[] = [];
  const ang: number[] = [];
  for (const c of s.calles ?? []) {
    const buf = BUF_CLASE[c.clase] ?? 6, acceso = !SIN_ACCESO.has(c.clase);
    for (let i = 0; i + 1 < c.eje.length; i++) {
      const a = c.eje[i], b = c.eje[i + 1]; calles.push({ a, b, buf, acceso });
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l > 15 && acceso) ang.push(((Math.atan2(b[1] - a[1], b[0] - a[0]) % Math.PI) + Math.PI) % Math.PI);
    }
  }
  // También los bordes largos del sitio orientan (si no hay calles que toquen)
  for (let i = 0; i < sitio.r.length; i++) {
    const a = sitio.r[i], b = sitio.r[(i + 1) % sitio.r.length];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 60) ang.push(((Math.atan2(b[1] - a[1], b[0] - a[0]) % Math.PI) + Math.PI) % Math.PI);
  }
  const prep: SitioPrep = {
    uid: ++UID, fuente: { ...s }, sitio, area: Math.abs(areaAnillo(sitio.r)), zonas, sinZona: s.sinZona ?? 'excluir', normaUnica: s.normativa,
    obst: (s.obstaculos ?? []).map(o => indexar(o, 30)), calles, angulosCalle: ang.length ? ang : [0], anclas: new Map(), permisos: new Map(),
  };
  CACHE.set(clave, prep);
  return prep;
}

function permisoUso(sp: SitioPrep, uso: string) {
  const hit = sp.permisos.get(uso); if (hit) return hit;
  const mensajes: string[] = [];
  let res: { zonas: Zona[]; unico: ReturnType<typeof usoPermitido> | null; permitido: boolean; mensajes: string[] };
  if (sp.zonas.length) {
    const ok: Zona[] = [], vistos = new Set<string>();
    for (const z of sp.zonas) {
      const u = usoPermitido(z.norma, uso);
      if (u.permitido === true || (u.permitido === null && sp.sinZona === 'permitir')) ok.push(z);
      else if (!vistos.has(z.nombre)) {
        vistos.add(z.nombre);
        const com = z.norma.comuna ? ` de ${z.norma.comuna}` : '';
        mensajes.push(`La zona ${z.nombre}${z.norma.nombre_zona && z.norma.nombre_zona !== `Zona ${z.nombre}` ? ` (${z.norma.nombre_zona})` : ''} del PRC${com} ${u.permitido === null ? 'no se puede verificar: ' + u.motivo : u.motivo}.`);
      }
    }
    res = { zonas: ok, unico: null, permitido: ok.length > 0, mensajes };
  } else {
    const u = usoPermitido(sp.normaUnica, uso);
    const permitido = u.permitido !== false;
    if (u.permitido === false) mensajes.push(`La zona ${sp.normaUnica?.zona ?? 'del predio'} del PRC ${u.motivo}.`);
    if (u.permitido === null) mensajes.push(`Sin usos de suelo del PRC para este sitio: el ${nombreUso(uso)} no se pudo verificar contra la norma (supuesto: permitido).`);
    res = { zonas: [], unico: u, permitido, mensajes };
  }
  sp.permisos.set(uso, res);
  return res;
}
/** ¿El cuadrilátero cae en zonas que permiten el uso? (todas sus esquinas y su centro en alguna zona permitida) */
function enZonaPermitida(sp: SitioPrep, uso: string, q: P[]): boolean {
  const pm = permisoUso(sp, uso);
  if (!pm.permitido) return false;
  if (!sp.zonas.length) return true;
  // muestreo del rectángulo cada ≤ 8 m (bordes incluidos): una franja sin zona o con zona prohibida más ancha que eso se detecta
  const [a, b, , d] = q, nu = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8)), nv = Math.max(1, Math.ceil(Math.hypot(d[0] - a[0], d[1] - a[1]) / 8));
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const x = a[0] + (i / nu) * (b[0] - a[0]) + (j / nv) * (d[0] - a[0]), y = a[1] + (i / nu) * (b[1] - a[1]) + (j / nv) * (d[1] - a[1]);
    if (!pm.zonas.some(z => x >= z.ix.caja.x0 && x <= z.ix.caja.x1 && y >= z.ix.caja.y0 && y <= z.ix.caja.y1 && pip(x, y, z.ix.r))) return false;
  }
  return true;
}
function zonaEn(sp: SitioPrep, p: P): Zona | undefined { return sp.zonas.find(z => pip(p[0], p[1], z.ix.r)); }
function libre(sp: SitioPrep, q: P[]): boolean {
  for (const o of sp.obst) if (tocan(o, q)) return false;
  const c = cajaDe(q);
  for (const s of sp.calles) {
    const m = s.buf;
    if (Math.max(s.a[0], s.b[0]) < c.x0 - m || Math.min(s.a[0], s.b[0]) > c.x1 + m || Math.max(s.a[1], s.b[1]) < c.y0 - m || Math.min(s.a[1], s.b[1]) > c.y1 + m) continue;
    if (pip(s.a[0], s.a[1], q)) return false;
    for (let k = 0; k < q.length; k++) if (distSegSeg(s.a, s.b, q[k], q[(k + 1) % q.length]) < m) return false;
  }
  return true;
}
function distARed(sp: SitioPrep, p: P): { d: number; punto: P | null } {
  let d = Infinity, punto: P | null = null;
  for (const s of sp.calles) {
    if (!s.acceso) continue;
    const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], l2 = dx * dx + dy * dy;
    let t = l2 > 0 ? ((p[0] - s.a[0]) * dx + (p[1] - s.a[1]) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t));
    const q: P = [s.a[0] + t * dx, s.a[1] + t * dy], dd = Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (dd < d) { d = dd; punto = q; }
  }
  return { d, punto };
}
/** Anclas candidatas para un uso: grilla dentro del sitio y de zonas que lo permiten, ordenadas por distancia a la red de calles. */
function anclasPara(sp: SitioPrep, uso: string): P[] {
  const hit = sp.anclas.get(uso); if (hit) return hit;
  const c = sp.sitio.caja, paso = Math.max(12, Math.sqrt(sp.area) / 14);
  const pts: { p: P; d: number }[] = [];
  for (let x = c.x0 + paso / 2; x < c.x1; x += paso) for (let y = c.y0 + paso / 2; y < c.y1; y += paso) {
    const q: P[] = [[x - 6, y - 6], [x + 6, y - 6], [x + 6, y + 6], [x - 6, y + 6]];
    if (!dentro(sp.sitio, q) || !enZonaPermitida(sp, uso, q)) continue;
    pts.push({ p: [x, y], d: distARed(sp, [x, y]).d });
  }
  pts.sort((a, b) => a.d - b.d);
  const out = pts.map(o => o.p).slice(0, 96);
  sp.anclas.set(uso, out);
  return out;
}

// ============================== Reglas tipo CGA ==============================
const VIA_LOCAL_M = 11, ANTEJARDIN_M = 3, LATERAL_M = 3, PISO_VIV_M = 2.7, PISO_EQ_M = 3.5, RETIRO_EQ_M = 5;
type Tipologia = 'hilera' | 'pareada' | 'aislada';
interface Lote { w: number; d: number; L: number; D: number; pd: number; lateral: number; k: number; gap: number; tip: Tipologia; pisos: number; m2: number; patioMin: number }
function reglasLote(c: PiezaPrograma['caracteristicas'], tip: Tipologia, reparto: number): Lote {
  const pisos = Math.max(1, Math.round(Number(c.pisos ?? 2))), m2 = Number(c.m2 ?? 60), patioMin = Number(c.patio_min_m2 ?? 20);
  const huella = m2 / pisos;
  const w = tip === 'hilera' ? Math.max(4.5, Math.min(7, huella / 6)) : Math.max(5.5, Math.min(9, Math.sqrt(huella * 1.2)));
  const d = huella / w;
  const lateral = tip === 'hilera' ? 0 : tip === 'pareada' ? LATERAL_M : 2 * LATERAL_M;
  const L = w + lateral;
  const pd = Math.max(3, patioMin / L);
  const k = tip === 'hilera' ? 3 + Math.floor(reparto * 6) : tip === 'pareada' ? 2 : 1;   // casas por módulo
  const gap = tip === 'hilera' ? 4 : 0;                                                     // pasaje entre hileras
  return { w, d, L, D: ANTEJARDIN_M + d + pd, pd, lateral, k, gap, tip, pisos, m2, patioMin };
}
interface Marco { o: P; e1: P; e2: P; ang: number }
const aXY = (f: Marco, u: number, v: number): P => [f.o[0] + u * f.e1[0] + v * f.e2[0], f.o[1] + u * f.e1[1] + v * f.e2[1]];
const rectXY = (f: Marco, u0: number, v0: number, u1: number, v1: number): P[] => [aXY(f, u0, v0), aXY(f, u1, v0), aXY(f, u1, v1), aXY(f, u0, v1)];
interface RectUV { u0: number; v0: number; u1: number; v1: number }
const solapanUV = (a: RectUV, b: RectUV) => a.u0 < b.u1 - 1e-6 && b.u0 < a.u1 - 1e-6 && a.v0 < b.v1 - 1e-6 && b.v0 < a.v1 - 1e-6;
function orientacionDe(dx: number, dy: number): Orientacion {
  const a = Math.atan2(dy, dx) * 180 / Math.PI; // 0 = este, 90 = norte
  if (a >= 45 && a < 135) return 'N'; if (a >= -45 && a < 45) return 'E'; if (a >= -135 && a < -45) return 'S'; return 'O';
}

interface Macro { pieza: PiezaPrograma; idx: number; uso: string; area: number; huellaArea: number; pisos: number; altura: number; m2: number; tip: string; avisos: string[];
  dims?: { corto: number; largo: number; ala: number; patio: number } }   // bloque: volumen exterior fijo (sin retiros)
const ALA_BLOQUE_M = 10;   // ala de doble crujía
/** Dimensiona las piezas grandes respetando la norma (altura, constructibilidad, ocupación). X2: bloque y torre. */
function dimensionarMacro(p: PiezaPrograma, idx: number, norma: Norma | undefined, uso: string): Macro {
  const c = p.caracteristicas, avisos: string[] = [];
  const hMax = norma?.altura_max_m ?? undefined, cc = norma?.constructibilidad ?? undefined, oc = norma?.ocupacion ?? undefined;
  if (p.pieza === 'parque') {
    const m2 = Number(c.m2_min ?? c.m2 ?? 2000);
    return { pieza: p, idx, uso, area: m2, huellaArea: 0, pisos: 0, altura: 0, m2: 0, tip: 'parque', avisos };
  }
  const piso = uso === 'residencial' ? 3.0 : PISO_EQ_M;
  const tipo = p.pieza === 'torre' ? 'torre_terrazas_cascada' : p.pieza === 'bloque' ? 'bloque_patio_ventilado' : 'equipamiento';
  const m2 = Number(c.m2 ?? (p.pieza === 'torre' ? 6000 : p.pieza === 'bloque' ? 4000 : 800));
  let pisos = Math.round(Number(c.pisos ?? c.pisos_max ?? (p.pieza === 'torre' ? 12 : p.pieza === 'bloque' ? 5 : 2)));
  if (c.pisos_max) pisos = Math.min(pisos, Number(c.pisos_max));
  if (hMax && pisos * piso > hMax) { const np = Math.max(1, Math.floor(hMax / piso)); avisos.push(`${p.pieza}: ${pisos} pisos superan la altura máxima de ${hMax} m de la zona; baja a ${np}.`); pisos = np; }
  // huella: torre con terrazas en cascada → cada 4 pisos el piso retrocede ~12 % (terraza); bloque → anillo con patio ventilado
  let huella: number;
  if (p.pieza === 'torre') { let s = 0; for (let i = 0; i < pisos; i++) s += Math.pow(0.88, Math.floor(i / 4)); huella = m2 / s; }
  else huella = m2 / pisos;
  let dims: Macro['dims'];
  if (p.pieza === 'bloque') {
    // patio ventilado: el ancho del patio es al menos la altura del bloque (luz y ventilación cruzada), alas de 10 m.
    // anillo W × Wl con patio p: área = 2a(Wl + p) con W = p + 2a  →  Wl = huella / (2a) − p (y Wl ≥ W)
    const a = ALA_BLOQUE_M, pt = Math.max(12, pisos * piso), W = pt + 2 * a;
    const Wl = Math.max(W, huella / (2 * a) - pt);
    huella = W * Wl - pt * (Wl - 2 * a);
    dims = { corto: W, largo: Wl, ala: a, patio: pt };
  }
  const r = RETIRO_EQ_M;
  let area = dims ? (dims.corto + 2 * r) * (dims.largo + 2 * r) : (Math.sqrt(huella) + 2 * r) ** 2;
  if (cc && m2 / area > cc) area = m2 / cc;
  if (oc && huella / area > oc) area = huella / oc;
  return { pieza: p, idx, uso, area, huellaArea: huella, pisos, altura: pisos * piso, m2, tip: tipo, avisos, dims };
}

// ============================== disponerPrograma ==============================
const g01 = (x: number | undefined, def = 0.5) => (x === undefined || !Number.isFinite(x) ? def : x - Math.floor(x));

/** Implementa el contrato `DisponerPrograma` de tipos.ts. Acepta además `SitioPrograma` (zonas, obstáculos). */
export const disponerPrograma: DisponerPrograma = (sitio, programa, g) => disponerCache(sitio as SitioPrograma, programa, g);

/** Los genes se cuantizan a 1/64 antes de usarlos (la salida es función del genoma cuantizado, así que el caché no cambia el
 *  resultado). En MAP-Elites la mayoría de las mutaciones no tocan el programa: el caché LRU evita rehacer la disposición. */
const Q = 64, q64 = (x: number | undefined) => Math.round(g01(x) * Q) / Q;
export function cuantizar(g: GenomaPrograma): GenomaPrograma {
  return { disposicion: q64(g.disposicion), orientacion: q64(g.orientacion), tipologia: q64(g.tipologia), reparto: q64(g.reparto), genes: (g.genes ?? []).slice(0, 28).map(q64) };
}
const LRU = new Map<string, ResultadoProgramaExt>(), LRU_MAX = 2048;
const idsProg = new WeakMap<object, string>();
export function disponerCache(sitio: SitioPrograma, programa: PiezaPrograma[], g: GenomaPrograma): ResultadoProgramaExt {
  const gq = cuantizar(g);
  let ip = idsProg.get(programa); if (!ip) { ip = JSON.stringify(programa); idsProg.set(programa, ip); }
  const sp = prepararSitio(sitio);
  const k = `${ip}|${sp.uid}|${gq.disposicion},${gq.orientacion},${gq.tipologia},${gq.reparto},${gq.genes.join(',')}`;
  const hit = LRU.get(k);
  if (hit) { LRU.delete(k); LRU.set(k, hit); return hit; }
  const r = disponer(sitio, programa, gq);
  LRU.set(k, r); if (LRU.size > LRU_MAX) LRU.delete(LRU.keys().next().value as string);
  return r;
}

export function disponer(sitio: SitioPrograma, programa: PiezaPrograma[], g: GenomaPrograma): ResultadoProgramaExt {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const sp = prepararSitio(sitio);
  const avisos: string[] = [], rechazadas: { pieza: TipoPieza; motivo: string }[] = [];
  const genes = g.genes ?? [];
  const gen = (i: number, def = 0.5) => g01(genes[i], def);

  // --- 1. Norma: qué piezas se pueden armar aquí (regla `normativa`)
  const usos = programa.map(usoDePieza);
  const ok = programa.map((p, i) => {
    if (p.cantidad <= 0) return false;
    const pm = permisoUso(sp, usos[i]);
    if (!pm.permitido) {
      const que = `${p.cantidad} ${p.pieza === 'casa' ? (p.cantidad === 1 ? 'casa' : 'casas') : p.pieza + (p.cantidad === 1 ? '' : 's')}`;
      rechazadas.push({ pieza: p.pieza, motivo: `${pm.mensajes.join(' ')} No se pueden armar ${que} (${nombreUso(usos[i])}) en este sitio.` });
      return false;
    }
    for (const m of pm.mensajes) if (!avisos.includes(m)) avisos.push(m);
    return true;
  });
  if (sp.zonas.length) {
    // cobertura de la norma: parte del sitio sin zona
    const pm = sp.sinZona === 'excluir' ? 'se excluye (la norma no se puede verificar ahí)' : 'se supone permitida';
    if (!avisos.some(a => a.startsWith('Parte del sitio'))) avisos.push(`Parte del sitio no tiene zona del PRC en los datos: ${pm}.`);
  }

  // --- 2. Marco: ancla y orientación (genes disposicion y orientacion)
  const usoAncla = usos.find((u, i) => ok[i] && programa[i].pieza === 'casa') ?? usos.find((_, i) => ok[i]) ?? 'area_verde';
  const anclas = anclasPara(sp, usoAncla);
  const res = (piezas: PiezaColocadaExt[], calles: CalleNueva[], acceso: number, ang: number, puntaje: number): ResultadoProgramaExt => {
    const m2 = piezas.reduce((s, p) => s + p.m2_util, 0);
    const parque = piezas.filter(p => p.pieza === 'parque').reduce((s, p) => s + Math.abs(areaAnillo(p.huella)), 0);
    const ocup = piezas.reduce((s, p) => s + (p.pieza === 'parque' ? 0 : Math.abs(areaAnillo(p.huella))), 0) + calles.reduce((s, c) => s + (c.poligono ? Math.abs(areaAnillo(c.poligono)) : 0), 0);
    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      piezas, ok: rechazadas.length === 0 && programa.every((p, i) => p.cantidad <= 0 || piezas.filter(x => x.pieza === p.pieza && x.id.startsWith(`p${i}-`)).length === p.cantidad),
      m2_util: m2, area_parque_m2: parque, area_libre_m2: Math.max(0, sp.area - ocup - parque), avisos, rechazadas, calles_nuevas: calles, acceso_m: acceso,
      angulo_grados: ang * 180 / Math.PI, puntaje, ms: t1 - t0,
    };
  };
  if (!anclas.length || !ok.some(Boolean)) {
    if (!anclas.length && ok.some(Boolean)) rechazadas.push({ pieza: programa[0]?.pieza ?? 'casa', motivo: 'No hay suelo libre dentro del sitio en zonas que permitan el programa.' });
    return res([], [], 0, 0, Infinity);
  }
  const ancla = anclas[Math.min(anclas.length - 1, Math.floor(g01(g.disposicion) ** 2 * anclas.length))];
  const go = g01(g.orientacion);
  let ang: number;
  if (go < 0.7) { const a = sp.angulosCalle; ang = a[Math.floor(go / 0.7 * a.length) % a.length] + (go * 10 % 1 < 0.5 ? 0 : Math.PI / 2); }
  else ang = (go - 0.7) / 0.3 * Math.PI;
  const f: Marco = { o: ancla, e1: [Math.cos(ang), Math.sin(ang)], e2: [-Math.sin(ang), Math.cos(ang)], ang };

  // --- 3. Lotes de casa (tipología por gen o fijada en el programa)
  const iCasas = programa.map((p, i) => (p.pieza === 'casa' && ok[i] ? i : -1)).filter(i => i >= 0);
  const TIP: Tipologia[] = ['hilera', 'pareada', 'aislada'];
  const tipGen = TIP[Math.min(2, Math.floor(g01(g.tipologia) * 3))];
  const lotes = iCasas.map(i => {
    const t = programa[i].caracteristicas.tipologia;
    return reglasLote(programa[i].caracteristicas, (TIP as string[]).includes(String(t)) ? (t as Tipologia) : tipGen, g01(g.reparto));
  });
  const L0 = lotes[0] ?? reglasLote({ m2: 60, pisos: 2 }, 'pareada', 0.5);
  const D = Math.max(...(lotes.length ? lotes.map(l => l.D) : [L0.D])), S = VIA_LOCAL_M, T = 2 * D + S;
  const vTira = (t: number) => t * T;

  // --- 4. Piezas grandes (parque, equipamiento, bloque, torre): ocupan una banda (D) o tiras completas (k·T), siempre con frente a calle
  const macros: Macro[] = [];
  programa.forEach((p, i) => { if (ok[i] && p.pieza !== 'casa') for (let k = 0; k < p.cantidad; k++) macros.push(dimensionarMacro(p, i, zonaEn(sp, ancla)?.norma ?? sp.normaUnica, usos[i])); });
  for (const m of macros) for (const a of m.avisos) if (!avisos.includes(a)) avisos.push(a);
  const colocadas: { m: Macro; uv: RectUV; xy: P[] }[] = [];
  const fallidas: Macro[] = [];
  macros.forEach((m, mi) => {
    // bloque: volumen exterior fijo; torre y equipamiento: el lado corto del recinto deja una huella de proporción ≤ 1,8:1
    const minCorto = m.dims ? m.dims.corto + 2 * RETIRO_EQ_M : m.huellaArea > 0 ? Math.sqrt(m.huellaArea / 1.8) + 2 * RETIRO_EQ_M : 0;
    const minLargo = m.dims ? m.dims.largo + 2 * RETIRO_EQ_M : Math.max(12, minCorto);
    // profundidad: una banda (D) o 1 a 6 tiras completas; proporción del recinto ≤ 3:1 (si ninguna cumple, la más cuadrada)
    const opciones = [D, T, 2 * T, 3 * T, 4 * T, 5 * T, 6 * T].filter(dp => dp >= minCorto);
    const aspecto = (dp: number) => { const lg = Math.max(m.area / dp, minLargo); return Math.max(lg / dp, dp / lg); };
    const profs = opciones.filter(dp => aspecto(dp) <= 3);
    if (!profs.length) profs.push(opciones.reduce((a, b) => (aspecto(b) < aspecto(a) ? b : a), opciones[0] ?? 6 * T));
    const dp = profs[Math.floor(gen(2 * mi, 0.5) * profs.length) % profs.length];
    const largo = Math.max(m.area / dp, minLargo, 12) + 0.01;   // +1 cm: el área queda ≥ la pedida pese al redondeo
    // posiciones candidatas cerca del ancla: tira t, columna c (en múltiplos de 10 m), en espiral
    const cands: { t: number; band: 0 | 1; u0: number; score: number }[] = [];
    for (let t = -6; t <= 6; t++) for (let b = 0; b < (dp <= D + 1e-6 ? 2 : 1); b++) for (let c = -12; c <= 12; c++) {
      const u0 = c * 10 - largo / 2;
      cands.push({ t, band: b as 0 | 1, u0, score: Math.hypot(t * T + (b ? D + S : 0) + dp / 2 - T / 2, u0 + largo / 2) });
    }
    cands.sort((a, b) => a.score - b.score);
    const salto = Math.floor(gen(2 * mi + 1, 0) * 6);
    let hecho = false;
    for (let k = 0; k < cands.length && !hecho; k++) {
      const c = cands[(k + salto) % cands.length];
      const v0 = dp <= D + 1e-6 ? vTira(c.t) + (c.band ? D + S : 0) : vTira(c.t);
      const uv: RectUV = { u0: c.u0, v0, u1: c.u0 + largo, v1: v0 + dp };
      if (colocadas.some(o => solapanUV(o.uv, { u0: uv.u0 - 2, v0: uv.v0, u1: uv.u1 + 2, v1: uv.v1 }))) continue;
      const xy = rectXY(f, uv.u0, uv.v0, uv.u1, uv.v1);
      if (!dentro(sp.sitio, xy) || !enZonaPermitida(sp, m.uso, xy) || !libre(sp, xy)) continue;
      if (dp <= D + 1e-6) {   // pieza de una banda: la calle de su frente también debe caber
        const vs0 = c.band ? v0 - S : v0 + D, cal = rectXY(f, uv.u0, vs0, uv.u1, vs0 + S);
        if (!dentro(sp.sitio, cal) || !libre(sp, cal)) continue;
      }
      colocadas.push({ m, uv, xy }); hecho = true;
    }
    if (!hecho) fallidas.push(m);
  });
  for (const m of fallidas) {
    const r = { pieza: m.pieza.pieza, motivo: `No cabe un ${m.pieza.pieza} de ${Math.round(m.area)} m² de recinto en suelo permitido del sitio cerca del conjunto.` };
    if (!rechazadas.some(x => x.motivo === r.motivo)) rechazadas.push(r);
  }

  // --- 5. Casas: módulos en bandas, ordenados por cercanía al ancla; se toman exactamente N (igualdad)
  const piezas: PiezaColocadaExt[] = [];
  const usadosUV: RectUV[] = colocadas.map(c => c.uv);
  const lotesUsados: { t: number; band: 0 | 1; u0: number; u1: number }[] = [];
  iCasas.forEach((pi, li) => {
    const lt = lotes[li], N = programa[pi].cantidad, Mw = lt.k * lt.L + lt.gap;
    const slots: { t: number; band: 0 | 1; j: number; score: number }[] = [];
    const necesita = Math.ceil(N / lt.k) * Mw * T;   // área aproximada
    const R = Math.max(3, Math.ceil(Math.sqrt(necesita * 8) / T / 2) + 2), J = Math.max(4, Math.ceil(Math.sqrt(necesita * 8) / Mw / 2) + 2);
    const sesgo = 0.6 + gen(10 + li, 0.5) * 0.8;         // compacidad: favorece filas largas o cuadras cuadradas
    for (let t = -R; t <= R; t++) for (let b = 0; b < 2; b++) for (let j = -J; j <= J; j++)
      slots.push({ t, band: b as 0 | 1, j, score: Math.abs(t * T + b * (D + S) + D / 2 - T / 2) * sesgo + Math.abs((j + 0.5) * Mw) / sesgo });
    slots.sort((a, b) => a.score - b.score);
    let quedan = N, n = 0;
    for (const s of slots) {
      if (quedan <= 0) break;
      const k = Math.min(lt.k, quedan);
      const v0 = vTira(s.t) + (s.band ? D + S : 0);
      const u0 = s.j * Mw;
      const mod: RectUV = { u0, v0, u1: u0 + k * lt.L, v1: v0 + D };
      if (usadosUV.some(o => solapanUV(o, mod))) continue;
      const xy = rectXY(f, mod.u0, mod.v0, mod.u1, mod.v1);
      if (!dentro(sp.sitio, xy) || !enZonaPermitida(sp, 'residencial', xy) || !libre(sp, xy)) continue;
      // frente de la calle de este módulo también dentro del sitio
      const vs0 = s.band ? v0 - S : v0 + D, cal = rectXY(f, mod.u0, vs0, mod.u1, vs0 + S);
      if (!dentro(sp.sitio, cal) || !libre(sp, cal)) continue;
      usadosUV.push(mod);
      lotesUsados.push({ t: s.t, band: s.band, u0: mod.u0, u1: mod.u1 });
      for (let q = 0; q < k; q++) {
        // lote q: [ul0, ul1]; casa centrada con laterales (pareada: lateral solo hacia afuera del par)
        const ul0 = u0 + q * lt.L;
        const lat0 = lt.tip === 'aislada' ? LATERAL_M : lt.tip === 'pareada' ? (q % 2 === 0 ? LATERAL_M : 0) : 0;
        const cu0 = ul0 + lat0, cu1 = cu0 + lt.w;
        // banda 0: frente arriba (v0+D); banda 1: frente abajo (v0)
        const frenteV = s.band ? v0 : v0 + D, signo = s.band ? 1 : -1;
        const cv0 = frenteV + signo * ANTEJARDIN_M, cv1 = cv0 + signo * lt.d;
        const pv0 = cv1, pv1 = s.band ? v0 + D : v0;
        const huella = rectXY(f, cu0, Math.min(cv0, cv1), cu1, Math.max(cv0, cv1));
        const patio = rectXY(f, ul0, Math.min(pv0, pv1), ul0 + lt.L, Math.max(pv0, pv1));
        const dirPatio = aXY(f, 0, signo); const op = orientacionDe(dirPatio[0] - f.o[0], dirPatio[1] - f.o[1]);
        n++;
        piezas.push({
          id: `p${pi}-casa-${n}`, pieza: 'casa', huella, altura_m: lt.pisos * PISO_VIV_M, pisos: lt.pisos, m2_util: lt.m2, uso: 'residencial',
          tipologia: lt.tip, patio, techo_m2: lt.w * lt.d, frente: [aXY(f, ul0, frenteV), aXY(f, ul0 + lt.L, frenteV)], orientacion_patio: op,
          norma: { zona: zonaEn(sp, huella[0])?.nombre ?? sitio.normativa?.zona, cumple: true, detalle: 'uso residencial permitido' },
        });
      }
      quedan -= k;
    }
    if (quedan > 0) rechazadas.push({ pieza: 'casa', motivo: `Solo caben ${N - quedan} de ${N} casas (${lt.tip}) en suelo permitido y libre del sitio con esta disposición.` });
  });

  // --- 6. Piezas grandes a PiezaColocada (con volumen dentro de la norma)
  colocadas.forEach((c, ci) => {
    const m = c.m, id = `p${m.idx}-${m.pieza.pieza}-${ci + 1}`;
    const z = zonaEn(sp, aXY(f, (c.uv.u0 + c.uv.u1) / 2, (c.uv.v0 + c.uv.v1) / 2));
    const norma = { zona: z?.nombre ?? sitio.normativa?.zona, cumple: true, detalle: `${nombreUso(m.uso)} permitido` };
    if (m.pieza.pieza === 'parque') {
      piezas.push({ id, pieza: 'parque', huella: c.xy, altura_m: 0, pisos: 0, m2_util: 0, uso: 'area_verde', tipologia: 'ranura_suelo', techo_m2: 0, norma,
        frente: [aXY(f, c.uv.u0, c.uv.v1), aXY(f, c.uv.u1, c.uv.v1)] });
      return;
    }
    // volumen centrado en el recinto, con retiros
    const W = c.uv.u1 - c.uv.u0, H = c.uv.v1 - c.uv.v0, cu = (c.uv.u0 + c.uv.u1) / 2, cv = (c.uv.v0 + c.uv.v1) / 2;
    const r = Math.min(RETIRO_EQ_M, W / 6, H / 6);
    let hw: number, hh: number;
    if (m.pieza.pieza === 'bloque' && m.dims) { const larU = W >= H; hw = (larU ? m.dims.largo : m.dims.corto) / 2; hh = (larU ? m.dims.corto : m.dims.largo) / 2; }
    else { const asp = Math.min(1.8, Math.max(1 / 1.8, W / H)); hw = Math.min((W - 2 * r) / 2, Math.sqrt(m.huellaArea * asp) / 2); hh = Math.min((H - 2 * r) / 2, m.huellaArea / (4 * hw)); }
    const huella = rectXY(f, cu - hw, cv - hh, cu + hw, cv + hh);
    const pz: PiezaColocadaExt = { id, pieza: m.pieza.pieza, huella, altura_m: m.altura, pisos: m.pisos, m2_util: m.m2, uso: m.uso, tipologia: m.tip, techo_m2: 4 * hw * hh, norma };
    if (m.pieza.pieza === 'bloque') {
      // patio ventilado (ancho ≥ altura del bloque) rodeado por alas de 10 m
      const ala = m.dims?.ala ?? ALA_BLOQUE_M;
      pz.patio = rectXY(f, cu - hw + ala, cv - hh + ala, cu + hw - ala, cv + hh - ala);
      pz.techo_m2 = 4 * hw * hh - Math.max(0, (2 * hw - 2 * ala) * (2 * hh - 2 * ala));
      pz.m2_util = Math.min(m.m2, pz.pisos * pz.techo_m2);
    }
    if (m.pieza.pieza === 'torre') {
      const niveles: Nivel[] = []; let k = 1, z0 = 0;
      for (let i = 0; i < m.pisos; i += 4) {
        const n = Math.min(4, m.pisos - i), s = Math.sqrt(k), z1 = z0 + n * 3.0;
        // retrocede hacia el sur: las terrazas quedan al norte, con sol (hemisferio sur)
        const dv = (1 - s) * 2 * hh;
        niveles.push({ z0, z1, huella: rectXY(f, cu - hw * s, cv - hh, cu + hw * s, cv + hh - dv) });
        z0 = z1; k *= 0.88;
      }
      pz.niveles = niveles; pz.m2_util = m.m2;
    }
    if (pz.m2_util < m.m2 - 1) avisos.push(`${m.pieza.pieza}: la norma deja ${Math.round(pz.m2_util)} m² de ${m.m2} m² pedidos.`);
    piezas.push(pz);
  });

  // --- 7. Calles locales (tramos usados de cada tira, cortados por las piezas grandes) y acceso a la red
  const calles: CalleNueva[] = [];
  // cada módulo y cada pieza de banda ya validó su tramo de calle; se unen los tramos que se tocan y el tramo unido se vuelve a
  // validar (si pasa por un obstáculo entre módulos, se dejan los tramos separados)
  const porTira = new Map<number, [number, number][]>();
  const addT = (t: number, a: number, b: number) => { const l = porTira.get(t) ?? []; l.push([a, b]); porTira.set(t, l); };
  for (const l of lotesUsados) addT(l.t, l.u0, l.u1);
  for (const c of colocadas) if (c.uv.v1 - c.uv.v0 <= D + 1e-6) addT(Math.floor((c.uv.v0 + 1e-6) / T), c.uv.u0, c.uv.u1);
  let nc = 0;
  for (const [t, ls] of [...porTira.entries()].sort((a, b) => a[0] - b[0])) {
    const vs0 = vTira(t) + D, vs1 = vs0 + S;
    ls.sort((a, b) => a[0] - b[0]);
    const base: [number, number][] = [];
    for (const [a, b] of ls) { const u = base[base.length - 1]; if (u && a <= u[1] + 0.5) u[1] = Math.max(u[1], b); else base.push([a, b]); }
    // unir tramos separados por huecos cortos (≤ 30 m) si el tramo unido es válido
    const tramos: [number, number][] = [];
    for (const tr of base) {
      const u = tramos[tramos.length - 1];
      if (u && tr[0] - u[1] <= 30) {
        const cal = rectXY(f, u[1], vs0, tr[0], vs1);
        if (dentro(sp.sitio, cal) && libre(sp, cal) && !colocadas.some(c => solapanUV(c.uv, { u0: u[1], v0: vs0, u1: tr[0], v1: vs1 }))) { u[1] = tr[1]; continue; }
      }
      tramos.push([tr[0], tr[1]]);
    }
    for (const [a, b] of tramos) {
      nc++;
      calles.push({ id: `calle-local-${nc}`, clase: 'local', eje: [aXY(f, a, (vs0 + vs1) / 2), aXY(f, b, (vs0 + vs1) / 2)], ancho_m: S, poligono: rectXY(f, a, vs0, b, vs1) });
    }
  }
  // acceso: cada tramo de calle local y cada pieza grande que no da a una calle nueva se une a la red (existente o ya conectada),
  // en orden de cercanía (árbol greedy). El trazado de los accesos es indicativo: no se valida contra obstáculos fuera del sitio.
  let acceso = 0;
  const red: [P, P][] = sp.calles.filter(c => c.acceso).map(c => [c.a, c.b]);
  const distRed = (p: P) => { let d = Infinity, q: P | null = null; for (const [a, b] of red) { const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy; let t = l2 > 0 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t)); const x: P = [a[0] + t * dx, a[1] + t * dy], dd = Math.hypot(p[0] - x[0], p[1] - x[1]); if (dd < d) { d = dd; q = x; } } return { d, q }; };
  const locales = calles.filter(c => c.clase === 'local');
  const tocaLocal = (xy: P[]) => locales.some(c => c.poligono && xy.some(v => c.poligono!.some((w, i) => distPuntoSeg(v, w, c.poligono![(i + 1) % 4]) < 0.5)));
  const pend: { id: string; pts: P[]; esRed: P[] | null }[] = [
    ...locales.map(c => ({ id: c.id, pts: c.eje, esRed: c.eje })),
    ...colocadas.filter(c => !tocaLocal(c.xy)).map((c, i) => ({ id: `pieza-${i}`, pts: [0, 1, 2, 3].map(k => { const a = c.xy[k], b = c.xy[(k + 1) % 4]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as P; }), esRed: null })),
  ];
  let na = 0;
  while (pend.length) {
    let best = -1, bd = Infinity, desde: P = [0, 0], hasta: P | null = null;
    pend.forEach((e, i) => { for (const p of e.pts) { const r = distRed(p); if (r.d < bd) { bd = r.d; best = i; desde = p; hasta = r.q; } } });
    if (best < 0 || !hasta) break;
    const e = pend.splice(best, 1)[0];
    if (bd > 1) { na++; acceso += bd; calles.push({ id: `calle-acceso-${na}`, clase: 'acceso', eje: [desde, hasta], ancho_m: S }); red.push([desde, hasta]); }
    if (e.esRed) for (let i = 0; i + 1 < e.esRed.length; i++) red.push([e.esRed[i], e.esRed[i + 1]]);
  }
  if (acceso > 250) avisos.push(`Las calles de acceso suman ${Math.round(acceso)} m hasta la red existente (trazado indicativo).`);

  // --- 8. Vestir con las tipologías de intervenciones.json (los genes 20+ eligen; el motor puede re-vestir techos y fachadas)
  vestir(piezas, genes);

  // --- 9. Puntaje interno de disposición (para ordenar semillas; los objetivos de verdad los evalúa el motor)
  const casas = piezas.filter(p => p.pieza === 'casa');
  const sol = casas.length ? casas.filter(p => p.orientacion_patio === 'N').length / casas.length : 0;
  const todos = piezas.flatMap(p => p.huella);
  const cj = todos.length ? cajaDe(todos) : { x0: 0, y0: 0, x1: 0, y1: 0 };
  const huellaTot = piezas.reduce((s, p) => s + Math.abs(areaAnillo(p.pieza === 'casa' ? p.patio ?? p.huella : p.huella)) + (p.pieza === 'casa' ? Math.abs(areaAnillo(p.huella)) : 0), 0);
  const dispersion = huellaTot > 0 ? ((cj.x1 - cj.x0) * (cj.y1 - cj.y0)) / huellaTot : 10;
  const puntaje = acceso / 50 + dispersion - sol * 1.5 + (rechazadas.length ? 100 : 0);
  return res(piezas, calles, acceso, ang, puntaje);
}

// ============================== Vestir ==============================
/** Tipologías de data/neteo/intervenciones.json que pueden vestir cada pieza (ids verificados contra el archivo). */
export const VESTIR = {
  casa_techo: ['techo_frio_alto_albedo', 'techo_solar_fv', 'techo_extensivo_sedum_nativas', 'techo_biosolar'],
  patio: ['suelo_pradera_nativa', 'suelo_jardin_seco_xerofito', 'agua_jardin_lluvia', 'parque_huerto_comunitario'],
  parque: ['parque_bosque_esclerofilo', 'parque_jardin_polinizadores', 'parque_plaza_bolsillo', 'suelo_pradera_nativa', 'agua_humedal_urbano'],
  equipamiento: ['edificio_madera_masiva', 'edificio_hormigon_bajo_carbono', 'edificio_primer_piso_permeable'],
  equipamiento_techo: ['techo_solar_fv', 'techo_semiintensivo_pradera_nativa', 'techo_biosolar', 'techo_azul_retencion'],
  bloque: ['edificio_patio_bioclimatico'],
  torre: ['edificio_terrazas_cielo'],
  calle_local: ['calle_arbol_copa_grande', 'calle_biozanja', 'calle_pavimento_permeable'],
} as const;
function vestir(piezas: PiezaColocadaExt[], genes: number[]) {
  const pick = <T,>(xs: readonly T[], i: number) => xs[Math.floor(g01(genes[i], 0) * xs.length) % xs.length];
  for (const p of piezas) {
    if (p.pieza === 'casa') p.vestir = { techo: pick(VESTIR.casa_techo, 20), suelo: pick(VESTIR.patio, 21), candidatos: [...VESTIR.casa_techo] };
    else if (p.pieza === 'parque') p.vestir = { suelo: pick(VESTIR.parque, 22), candidatos: [...VESTIR.parque] };
    else if (p.pieza === 'bloque') p.vestir = { volumen: VESTIR.bloque[0], techo: pick(VESTIR.equipamiento_techo, 23), suelo: pick(VESTIR.patio, 24) };
    else if (p.pieza === 'torre') p.vestir = { volumen: VESTIR.torre[0], techo: pick(VESTIR.equipamiento_techo, 23) };
    else p.vestir = { volumen: pick(VESTIR.equipamiento, 25), techo: pick(VESTIR.equipamiento_techo, 23) };
  }
}

// ============================== Búsqueda autónoma (semillas y pruebas) ==============================
function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function genomaAleatorio(r: () => number, nGenes = 28): GenomaPrograma {
  return { disposicion: r(), orientacion: r(), tipologia: r(), reparto: r(), genes: Array.from({ length: nGenes }, r) };
}
/** Prueba `iter` genomas y devuelve los mejores válidos (uno por tipología si hay). Sirve de semilla para MAP-Elites del motor. */
export function armarPrograma(sitio: SitioPrograma, programa: PiezaPrograma[], opts: { iter?: number; semilla?: number; msMax?: number } = {}) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const r = rng(opts.semilla ?? 1), iter = opts.iter ?? 300, msMax = opts.msMax ?? 4000;
  let mejor: { g: GenomaPrograma; r: ResultadoProgramaExt } | null = null;
  const porTip = new Map<string, { g: GenomaPrograma; r: ResultadoProgramaExt }>();
  let evals = 0, validas = 0, primero: ResultadoProgramaExt | null = null;
  for (let i = 0; i < iter; i++) {
    const g = cuantizar(genomaAleatorio(r));
    const x = disponer(sitio, programa, g); evals++;
    if (!primero) primero = x;
    if (x.ok) {
      validas++;
      if (!mejor || x.puntaje < mejor.r.puntaje) mejor = { g, r: x };
      const tip = x.piezas.find(p => p.pieza === 'casa')?.tipologia ?? 'sin_casas';
      const o = porTip.get(tip); if (!o || x.puntaje < o.r.puntaje) porTip.set(tip, { g, r: x });
    } else if (x.rechazadas?.some(z => /PRC|norma/.test(z.motivo)) && i >= 3) break;   // la norma no cambia con el genoma
    if ((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0 > msMax) break;
  }
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return { mejor, porTipologia: [...porTip.values()], evals, validas, ms: t1 - t0, primero: primero! };
}

// ============================== A escena neteo-escena/0.1 ==============================
function fachadasDe(huella: P[], z1: number): FachadaNeteo[] {
  const r = abrir(huella), ccw = areaAnillo(r) > 0, out: FachadaNeteo[] = [];
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], dx = b[0] - a[0], dy = b[1] - a[1];
    const nx = ccw ? dy : -dy, ny = ccw ? -dx : dx;   // normal exterior
    out.push({ arista: [a, b], orientacion: orientacionDe(nx, ny), tipo: 'ninguna', z_desde: 0, z_hasta: z1 });
  }
  return out;
}
/** Agrega el resultado del programa a una escena: edificios nuevos, parque y patios como superficies, calles nuevas. Pura. */
export function aplicarAEscena(escena: EscenaNeteo, r: ResultadoPrograma | ResultadoProgramaExt): EscenaNeteo {
  const ext = r as ResultadoProgramaExt;
  const edificios: EdificioNeteo[] = [], superficies: SuperficieNeteo[] = [];
  for (const p0 of r.piezas) {
    const p = p0 as PiezaColocadaExt;
    if (p.pieza === 'parque') {
      superficies.push({ tipo: p.vestir?.suelo ?? 'ranura_parque', area_m2: Math.abs(areaAnillo(p.huella)), habitat: null, poligono: [p.huella] });
      continue;
    }
    edificios.push({
      id: p.id, clase: p.pieza === 'casa' ? 'residential' : p.uso === 'residencial' ? 'apartments' : 'civic', huella: [p.huella], area_m2: Math.abs(areaAnillo(p.huella)),
      altura_m: p.altura_m, pisos: p.pisos, altura_fuente: 'programa', uso: p.uso, nuevo: true,
      techo: { tipo: p.vestir?.techo ?? 'plano', area_m2: p.techo_m2 },
      fachadas: fachadasDe(p.huella, p.altura_m),
      intervenciones: [{ elemento: 'programa', tipo: `${p.pieza}_${p.tipologia ?? ''}`.replace(/_$/, ''), regla: 'programa.ts (CGA)' },
        ...(p.vestir?.volumen ? [{ elemento: 'volumen' as const, tipo: p.vestir.volumen }] : [])],
    });
    if (p.patio) superficies.push({ tipo: p.vestir?.suelo ?? 'patio', area_m2: Math.abs(areaAnillo(p.patio)), habitat: null, poligono: [p.patio] });
  }
  const calles: CalleNeteo[] = (ext.calles_nuevas ?? []).map(c => ({ id: c.id, clase: c.clase === 'acceso' ? 'residential' : 'living_street', eje: c.eje, ancho_vereda_m: 2, ancho_vereda_fuente: 'estimado' }));
  return {
    ...escena, edificios: [...escena.edificios, ...edificios], calles: [...escena.calles, ...calles], superficies: [...(escena.superficies ?? []), ...superficies],
    avisos: [...(escena.avisos ?? []), ...r.avisos, ...(r.rechazadas ?? []).map(x => x.motivo)],
  };
}

// ============================== Sitio desde una escena ==============================
/** Arma el sitio para `disponer` desde una escena `neteo-escena/0.1` de terreno: anillo exterior de la parcela, sus huecos y los
 *  edificios existentes como obstáculos, la norma de la parcela y las calles. `zonas` opcional (varias zonas del PRC). */
export function sitioDesdeEscena(escena: EscenaNeteo, zonas?: ZonaPRC[], parcela = 0): SitioPrograma {
  const pa = escena.parcelas[parcela];
  const [ext, ...huecos] = pa.poligono;
  return {
    poligono: ext, normativa: pa.normativa as Norma | undefined, calles: escena.calles, zonas,
    obstaculos: [...huecos, ...escena.edificios.filter(e => !e.nuevo).map(e => e.huella[0])],
  };
}

// ============================== Modo 2: volumen para una superficie objetivo ==============================
/** Cuántos pisos necesita una huella para llegar a `m2Ref` (m² ≥ la referencia) y si cabe en la norma. */
export function volumenParaSuperficie(huella: P[], m2Ref: number, norma?: Norma, opts: { alturaPiso?: number; areaPredio?: number } = {}) {
  const ap = opts.alturaPiso ?? 3.0, area = Math.abs(areaAnillo(abrir(huella))), predio = opts.areaPredio ?? area;
  const pisos = Math.max(1, Math.ceil(m2Ref / Math.max(1, area)));
  const altura = pisos * ap, m2 = pisos * area, motivos: string[] = [];
  if (norma?.altura_max_m && altura > norma.altura_max_m) motivos.push(`altura ${altura.toFixed(1)} m > ${norma.altura_max_m} m de la zona ${norma.zona ?? ''}`.trim());
  if (norma?.constructibilidad && m2 / predio > norma.constructibilidad) motivos.push(`constructibilidad ${(m2 / predio).toFixed(2)} > ${norma.constructibilidad}`);
  if (norma?.ocupacion && area / predio > norma.ocupacion) motivos.push(`ocupación ${(area / predio).toFixed(2)} > ${norma.ocupacion}`);
  return { pisos, altura_m: altura, m2_util: m2, cumple: motivos.length === 0, motivos };
}
export const superficieUtil = (r: ResultadoPrograma) => r.piezas.reduce((s, p) => s + p.m2_util, 0);
