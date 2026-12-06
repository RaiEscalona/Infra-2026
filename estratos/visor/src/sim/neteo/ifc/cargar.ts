// NETEO · I1 paso 1 "Subir": IFC → modelo de elementos con GUID, en un Web Worker con web-ifc@0.0.81 por CDN.
// Dueño: G · IFC. Carga diferida: nada de esto se descarga hasta que se llama a precalentarIfc() o cargarIfc() (solo modo 2).
// La lógica de lectura es la de scripts/neteo/ingesta/ifc_a_escena.mjs (unidades, georreferencia, pisos, clasificación) y el
// casco convexo y el área salen tal cual de scripts/neteo/ingesta/_comun.mjs (se inyectan en el Worker desde su texto fuente).
import comunSrc from '../../../../../scripts/neteo/ingesta/_comun.mjs?raw';
import type { P } from '../motor/tipos';

export const WEB_IFC_VERSION = '0.0.81';
export const WEB_IFC_BASE = `https://cdn.jsdelivr.net/npm/web-ifc@${WEB_IFC_VERSION}/`;

export type TipoElemento = 'muro' | 'muro_cortina' | 'losa' | 'techo' | 'espacio' | 'ventana' | 'puerta' | 'columna' | 'viga' | 'otro';
export interface ElementoIfc {
  expressId: number;
  guid: string;                 // IfcRoot.GlobalId (22 caracteres): la llave de toda intervención y del CSV por GUID
  ifcTipo: string;              // IFCWALLSTANDARDCASE, IFCSLAB…
  tipo: TipoElemento;
  nombre: string | null;
  piso: string | null;
  huella: P[];                  // casco convexo de la proyección en planta, metros, sistema local del IFC
  area_m2: number;
  base: number; tope: number;   // Z mínima y máxima de la malla (m)
}
export interface GeorefIfc {
  metodo: 'IfcMapConversion' | 'IfcSite.RefLatitude/RefLongitude' | 'ninguno';
  lat: number | null; lon: number | null; elevacion: number | null;
  norte_grados: number | null;  // TrueNorth del contexto geométrico (grados, horario desde el eje Y del IFC)
  mapConversion: { crs: string | null; este: number; norte: number; altura: number; ejeX: [number, number]; escala: number | null } | null;
}
export interface ModeloIfc {
  archivo: string; bytes: number; esquema: string;
  aplicacion: string | null; autor: string | null;
  unidad: { escala: number; nombre: string };
  pisos: { nombre: string; elevacion: number | null }[];
  georef: GeorefIfc;
  conteo: Record<string, number>;
  elementos: ElementoIfc[];
  edificioGuid: string | null;  // GlobalId del IfcBuilding
  triangulos: number;
  avisos: string[];             // errores conocidos explicados en voz de usuario (_borrador_ingesta.md)
  ms: { wasm: number; abrir: number; metadatos: number; geometria: number; worker: number; total: number };
}

// ---------- Código del Worker (se arma como texto para no tocar la config de Vite ni agregar archivos) ----------
function comunPuro(): string {
  // _comun.mjs trae utilidades de Node arriba (createRequire, os, path); en el navegador solo sirven las funciones puras.
  const i = comunSrc.indexOf('export function');
  if (i < 0) throw new Error('scripts/neteo/ingesta/_comun.mjs cambió: no encuentro sus funciones puras');
  return comunSrc.slice(i).replace(/^export /gm, '');
}

const WORKER_SRC = (base: string, local: string) => `
${comunPuro()}
let api = null, W = null, tWasm = 0;
async function iniciar() {
  if (api) return;
  const t = performance.now();
  let b = '${local}';
  try { W = await import(b + 'web-ifc-api.js'); } catch (e) { b = '${base}'; W = await import(b + 'web-ifc-api.js'); }
  api = new W.IfcAPI();
  api.SetWasmPath(b, true);
  await api.Init(undefined, true); // un solo hilo: el visor no sirve COOP/COEP
  tWasm = performance.now() - t;
}
const val = (x) => (x && typeof x === 'object' && 'value' in x ? x.value : x);
function leer(datos, archivo) {
  const t0 = performance.now();
  const avisos = [];
  const m = api.OpenModel(new Uint8Array(datos), { COORDINATE_TO_ORIGIN: false });
  const tAbrir = performance.now();
  const ids = (t, inh = true) => { if (t == null) return []; const v = api.GetLineIDsWithType(m, t, inh); const o = []; for (let i = 0; i < v.size(); i++) o.push(v.get(i)); return o; };
  const L = (id) => api.GetLine(m, id);
  // Unidad de longitud: solo la de IfcProject.UnitsInContext (Revit declara MILLI y METRE sueltas a la vez).
  let escala = 1, nombreU = 'metro', nLong = 0;
  for (const pid of ids(W.IFCPROJECT)) {
    const ua = val(L(pid).UnitsInContext); if (!ua) continue;
    for (const ref of L(ua).Units ?? []) {
      const u = L(val(ref)); if (val(u.UnitType) !== 'LENGTHUNIT') continue;
      if (u.type === W.IFCSIUNIT) { const p = val(u.Prefix); escala = { MILLI: 1e-3, CENTI: 1e-2, DECI: 1e-1, KILO: 1e3 }[p] ?? 1; nombreU = ({ MILLI: 'milímetro', CENTI: 'centímetro', DECI: 'decímetro', KILO: 'kilómetro' })[p] ?? 'metro'; }
      else if (/foot|feet/i.test(val(u.Name))) { escala = 0.3048; nombreU = 'pie'; }
      else if (/inch/i.test(val(u.Name))) { escala = 0.0254; nombreU = 'pulgada'; }
    }
  }
  for (const id of ids(W.IFCSIUNIT)) if (val(L(id).UnitType) === 'LENGTHUNIT') nLong++;
  if (nLong > 1) avisos.push('Este archivo trae ' + nLong + ' unidades de largo; usamos la del proyecto (' + nombreU + ').');
  // Georreferencia
  const ang = (a) => { if (!a) return null; const v = (Array.isArray(a) ? a : a.value ?? []).map(val); if (!v.length) return null; const [g, mi = 0, s = 0, us = 0] = v; return g + mi / 60 + (s + us / 1e6) / 3600; };
  const sitios = ids(W.IFCSITE).map((id) => { const s = L(id); return { lat: ang(s.RefLatitude), lon: ang(s.RefLongitude), elevacion: s.RefElevation != null ? val(s.RefElevation) * escala : null }; });
  let mapConversion = null;
  for (const id of ids(W.IFCMAPCONVERSION)) {
    const c = L(id); let crs = null;
    try { crs = val(L(val(c.TargetCRS)).Name); } catch (e) { /* sin CRS legible */ }
    mapConversion = { crs, este: val(c.Eastings), norte: val(c.Northings), altura: val(c.OrthogonalHeight), ejeX: [val(c.XAxisAbscissa) ?? 1, val(c.XAxisOrdinate) ?? 0], escala: val(c.Scale) ?? null };
  }
  let norte = null;
  for (const id of ids(W.IFCGEOMETRICREPRESENTATIONCONTEXT)) {
    const c = L(id); if (!c.TrueNorth) continue;
    const [x, y] = (L(val(c.TrueNorth)).DirectionRatios ?? []).map(val);
    if (x != null && y != null) norte = r3(Math.atan2(x, y) * 180 / Math.PI); break;
  }
  const sitio = sitios.find((s) => s.lat != null && s.lon != null) ?? sitios[0] ?? null;
  // Aplicación y autor (IfcApplication / IfcPerson)
  let aplicacion = null, autor = null;
  for (const id of ids(W.IFCAPPLICATION)) { const a = L(id); aplicacion = [val(a.ApplicationFullName), val(a.Version)].filter(Boolean).join(' '); break; }
  for (const id of ids(W.IFCPERSON)) { const p = L(id); autor = [val(p.GivenName), val(p.FamilyName)].filter(Boolean).join(' ') || val(p.Identification) || null; if (autor) break; }
  // Pisos y pertenencia
  const pisos = ids(W.IFCBUILDINGSTOREY).map((id) => { const p = L(id); return { id, nombre: val(p.Name) ?? '', elevacion: p.Elevation != null ? r3(val(p.Elevation) * escala) : null }; })
    .sort((a, b) => (a.elevacion ?? 0) - (b.elevacion ?? 0));
  const nombrePiso = new Map(pisos.map((p) => [p.id, p.nombre]));
  const pisoDe = new Map();
  for (const id of ids(W.IFCRELCONTAINEDINSPATIALSTRUCTURE)) {
    const r = L(id); const est = val(r.RelatingStructure); if (!nombrePiso.has(est)) continue;
    for (const e of r.RelatedElements ?? []) pisoDe.set(val(e), est);
  }
  const padreDe = new Map();
  for (const id of ids(W.IFCRELAGGREGATES)) {
    const r = L(id); const padre = val(r.RelatingObject);
    for (const e of r.RelatedObjects ?? []) { const h = val(e); padreDe.set(h, padre); if (nombrePiso.has(padre)) pisoDe.set(h, padre); else if (pisoDe.has(padre)) pisoDe.set(h, pisoDe.get(padre)); }
  }
  const edificio = ids(W.IFCBUILDING)[0];
  const edificioGuid = edificio != null ? val(L(edificio).GlobalId) : null;
  const conteo = {};
  for (const [k, t] of [['IfcWall', W.IFCWALL], ['IfcCurtainWall', W.IFCCURTAINWALL], ['IfcSlab', W.IFCSLAB], ['IfcRoof', W.IFCROOF], ['IfcSpace', W.IFCSPACE], ['IfcWindow', W.IFCWINDOW], ['IfcDoor', W.IFCDOOR], ['IfcColumn', W.IFCCOLUMN], ['IfcBeam', W.IFCBEAM], ['IfcBuildingStorey', W.IFCBUILDINGSTOREY]]) conteo[k] = ids(t).length;
  const tMeta = performance.now();
  // Geometría: casco en planta y rango Z por elemento (web-ifc entrega Y arriba; planta = (x, -z)).
  const acc = new Map(); let tri = 0;
  api.StreamAllMeshes(m, (mesh) => {
    const id = mesh.expressID; let a = acc.get(id);
    if (!a) { a = { xy: [], zmin: Infinity, zmax: -Infinity }; acc.set(id, a); }
    const n = mesh.geometries.size();
    for (let i = 0; i < n; i++) {
      const pg = mesh.geometries.get(i);
      const g = api.GetGeometry(m, pg.geometryExpressID);
      const v = api.GetVertexArray(g.GetVertexData(), g.GetVertexDataSize());
      tri += g.GetIndexDataSize() / 3;
      const f = pg.flatTransformation;
      for (let k = 0; k < v.length; k += 6) {
        const x = v[k], y = v[k + 1], z = v[k + 2];
        const wx = f[0] * x + f[4] * y + f[8] * z + f[12], wy = f[1] * x + f[5] * y + f[9] * z + f[13], wz = f[2] * x + f[6] * y + f[10] * z + f[14];
        a.xy.push([wx, -wz]); if (wy < a.zmin) a.zmin = wy; if (wy > a.zmax) a.zmax = wy;
      }
      g.delete();
    }
  });
  const TIPOS = new Map([[W.IFCWALL, 'muro'], [W.IFCWALLSTANDARDCASE, 'muro'], [W.IFCCURTAINWALL, 'muro_cortina'], [W.IFCSLAB, 'losa'], [W.IFCROOF, 'techo'],
    [W.IFCSPACE, 'espacio'], [W.IFCWINDOW, 'ventana'], [W.IFCDOOR, 'puerta'], [W.IFCCOLUMN, 'columna'], [W.IFCBEAM, 'viga'], [W.IFCPLATE, 'muro_cortina'], [W.IFCMEMBER, 'otro'], [W.IFCSPATIALZONE, 'espacio']]);
  const elementos = [];
  for (const [id, a] of acc) {
    if (!a.xy.length) continue;
    const l = L(id); const t = api.GetLineType(m, id);
    let tipo = TIPOS.get(t) ?? 'otro';
    if (tipo === 'losa' && val(l.PredefinedType) === 'ROOF') tipo = 'techo';
    const p = padreDe.get(id); if (p != null && api.GetLineType(m, p) === W.IFCROOF) tipo = 'techo';
    if (p != null && api.GetLineType(m, p) === W.IFCCURTAINWALL) tipo = 'muro_cortina';
    const h = cascoConvexo(a.xy);
    elementos.push({ expressId: id, guid: val(l.GlobalId) ?? ('sin-guid-' + id), ifcTipo: api.GetNameFromTypeCode(t), tipo,
      nombre: val(l.LongName) || val(l.Name) || null, piso: nombrePiso.get(pisoDe.get(id) ?? pisoDe.get(p)) ?? null,
      huella: h.map(([x, y]) => [r3(x), r3(y)]), area_m2: r3(Math.abs(areaFirmada(h))), base: r3(a.zmin), tope: r3(a.zmax) });
  }
  // Hallazgo conocido: espacios con huella de viga (largos y muy angostos) están mal clasificados.
  const malos = elementos.filter((e) => e.tipo === 'espacio' && e.area_m2 < 2 && (e.tope - e.base) < 1.5).length;
  if (malos) avisos.push(malos + ' espacio(s) parecen vigas mal clasificadas; no se usan como recintos.');
  elementos.sort((a, b) => a.base - b.base || a.tipo.localeCompare(b.tipo));
  const esquema = api.GetModelSchema(m);
  api.CloseModel(m);
  const tGeo = performance.now();
  return { archivo, bytes: datos.byteLength, esquema, aplicacion, autor, unidad: { escala, nombre: nombreU },
    pisos: pisos.map(({ nombre, elevacion }) => ({ nombre, elevacion })),
    georef: { metodo: mapConversion ? 'IfcMapConversion' : sitio?.lat != null ? 'IfcSite.RefLatitude/RefLongitude' : 'ninguno',
      lat: sitio?.lat ?? null, lon: sitio?.lon ?? null, elevacion: sitio?.elevacion ?? null, norte_grados: norte, mapConversion },
    conteo, elementos, edificioGuid, triangulos: tri, avisos,
    ms: { wasm: r3(tWasm), abrir: r3(tAbrir - t0), metadatos: r3(tMeta - tAbrir), geometria: r3(tGeo - tMeta), worker: r3(tGeo - t0), total: 0 } };
}
self.onmessage = async (ev) => {
  const { id, tipo, datos, archivo } = ev.data;
  try {
    await iniciar();
    if (tipo === 'iniciar') { tWasm = 0; return self.postMessage({ id, ok: true }); }
    const r = leer(datos, archivo); tWasm = 0;
    self.postMessage({ id, ok: true, modelo: r });
  } catch (e) { self.postMessage({ id, ok: false, error: String(e && e.message || e) }); }
};
`;

let worker: Worker | null = null;
let seq = 0;
const pendientes = new Map<number, { ok: (v: any) => void; ko: (e: Error) => void }>();

function obtenerWorker(): Worker {
  if (worker) return worker;
  const url = URL.createObjectURL(new Blob([WORKER_SRC(WEB_IFC_BASE, new URL(`/vendor/web-ifc@${WEB_IFC_VERSION}/`, location.href).href)], { type: 'text/javascript' }));
  worker = new Worker(url, { type: 'module', name: 'neteo-ifc' });
  worker.onmessage = (ev) => {
    const p = pendientes.get(ev.data.id); if (!p) return;
    pendientes.delete(ev.data.id);
    ev.data.ok ? p.ok(ev.data) : p.ko(new Error(ev.data.error));
  };
  worker.onerror = (ev) => { for (const p of pendientes.values()) p.ko(new Error(ev.message || 'el Worker de IFC falló')); pendientes.clear(); };
  return worker;
}
function pedir(msg: Record<string, unknown>, transfer: Transferable[] = []): Promise<any> {
  const id = ++seq;
  return new Promise((ok, ko) => { pendientes.set(id, { ok, ko }); obtenerWorker().postMessage({ ...msg, id }, transfer); });
}

/** Descarga web-ifc y su wasm en el Worker (llamar al entrar al modo 2, no antes). Devuelve ms. */
export async function precalentarIfc(): Promise<number> {
  const t = performance.now(); await pedir({ tipo: 'iniciar' }); return performance.now() - t;
}

/** Abre un .ifc (ArrayBuffer transferido al Worker) y devuelve sus elementos con GUID, pisos, unidades y georreferencia. */
export async function leerIfc(datos: ArrayBuffer, archivo: string): Promise<ModeloIfc> {
  const t = performance.now();
  if (datos.byteLength < 64 || !new TextDecoder().decode(datos.slice(0, 64)).includes('ISO-10303-21')) {
    throw new Error(`${archivo} no parece un IFC en texto (STEP, ISO-10303-21). Si es .ifczip, descomprímelo primero.`);
  }
  const r = await pedir({ tipo: 'abrir', datos, archivo }, [datos]);
  const m = r.modelo as ModeloIfc;
  m.ms.total = Math.round((performance.now() - t) * 10) / 10;
  if (!m.elementos.length) throw new Error(`${archivo} no tiene geometría que se pueda leer (¿es solo un modelo de datos?).`);
  return m;
}

/** Acepta File (arrastrar/soltar o input) y delega en cargarIfc. */
export async function cargarArchivoIfc(f: File): Promise<ModeloIfc> {
  return leerIfc(await f.arrayBuffer(), f.name);
}

/**
 * Lo que llama index.ts (C): archivo → escena neteo-escena/0.1 con el IFC ya puesto en el predio del modo 2 (pose sugerida:
 * centro del predio, alineado a su lado más largo, imantado a la calle). `ubicarIfc(map, escena)` (ubicar.ts) abre después la
 * colocación interactiva y el semáforo. opc.base: escena base (objeto) o ruta en data/; opc.data: ctx.data.
 */
export async function cargarIfc(archivo: File | ArrayBuffer, opc: { base?: unknown; data?: (r: string) => string; nombre?: string } = {}) {
  const m = archivo instanceof ArrayBuffer ? await leerIfc(archivo, opc.nombre ?? 'modelo.ifc') : await cargarArchivoIfc(archivo);
  const U = await import('./ubicar');
  return U.escenaInicial(m, opc as any);
}

export function cerrarWorkerIfc() { worker?.terminate(); worker = null; }

// ---------- Derivados en el hilo principal ----------
const cruz = (o: P, a: P, b: P) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
/** Casco convexo (mismo algoritmo que _comun.mjs, monotone chain) para el hilo principal. */
export function casco(puntos: P[]): P[] {
  const p = [...puntos].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const inf: P[] = [], sup: P[] = [];
  for (const q of p) { while (inf.length >= 2 && cruz(inf[inf.length - 2], inf[inf.length - 1], q) <= 0) inf.pop(); inf.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (sup.length >= 2 && cruz(sup[sup.length - 2], sup[sup.length - 1], q) <= 0) sup.pop(); sup.push(q); }
  sup.pop(); inf.pop();
  return inf.concat(sup);
}
export const areaPoli = (poli: P[]) => { let a = 0; for (let i = 0; i < poli.length; i++) { const [x1, y1] = poli[i], [x2, y2] = poli[(i + 1) % poli.length]; a += x1 * y2 - x2 * y1; } return a / 2; };

/** Elementos que forman el volumen construido. Se excluyen espacios, aberturas, muebles y proxies (en el IFC4 de muestra hay un
 *  proxy "geo-reference" a decenas de metros que inflaba la huella). */
const ENVOLVENTE = new Set<TipoElemento>(['muro', 'muro_cortina', 'losa', 'techo', 'columna', 'viga']);
export const esEnvolvente = (e: ElementoIfc) => ENVOLVENTE.has(e.tipo);

export interface ResumenIfc {
  huella: P[]; centro: P; area_huella_m2: number; nivelTerreno: number; altura_m: number; pisos: number;
  ancho_m: number; largo_m: number;
}
/** Huella total, altura sobre el terreno (nivel del piso más bajo con elevación ≥ 0) y dimensiones, en metros del IFC. */
export function resumirIfc(m: ModeloIfc): ResumenIfc {
  const env = m.elementos.filter(esEnvolvente);
  const fuente = env.length ? env : m.elementos;
  const huella = casco(fuente.flatMap((e) => e.huella));
  const n = huella.length || 1;
  const centro: P = [huella.reduce((s, p) => s + p[0], 0) / n, huella.reduce((s, p) => s + p[1], 0) / n];
  const elevs = m.pisos.map((p) => p.elevacion).filter((x): x is number => x != null);
  const nivelTerreno = elevs.filter((e) => e >= -0.05).sort((a, b) => a - b)[0] ?? Math.min(...fuente.map((e) => e.base));
  const tope = Math.max(...fuente.map((e) => e.tope));
  const xs = huella.map((p) => p[0]), ys = huella.map((p) => p[1]);
  const pisosSobre = m.pisos.filter((p) => (p.elevacion ?? 0) >= nivelTerreno - 0.05).length;
  return { huella, centro, area_huella_m2: Math.abs(areaPoli(huella)), nivelTerreno, altura_m: tope - nivelTerreno,
    pisos: Math.max(1, pisosSobre), ancho_m: Math.max(...xs) - Math.min(...xs), largo_m: Math.max(...ys) - Math.min(...ys) };
}

export type EstadoGeoref = 'ok' | 'boston' | 'fuera_chile' | 'otro_crs' | 'ninguna';
export interface DiagnosticoGeoref { estado: EstadoGeoref; lonlat: P | null; mensaje: string }
/** ¿Trae georreferencia utilizable en Chile? Detecta el "Boston de Revit" (42,21 N −71,03), CRS de otro hemisferio y la ausencia. */
export function diagnosticarGeoref(m: ModeloIfc): DiagnosticoGeoref {
  const g = m.georef;
  const enChile = (lat: number, lon: number) => lat > -56.5 && lat < -17 && lon > -76 && lon < -66;
  if (g.mapConversion) {
    const z = /EPSG:327(18|19)/.exec(g.mapConversion.crs ?? '');
    if (z) return { estado: 'ok', lonlat: null, mensaje: `Ubicación del archivo (${g.mapConversion.crs}).` };
    return { estado: 'otro_crs', lonlat: null,
      mensaje: `Este modelo está georreferenciado en ${g.mapConversion.crs ?? 'un sistema desconocido'}, que no es Chile. Ubícalo tú.` };
  }
  if (g.lat != null && g.lon != null) {
    if (Math.abs(g.lat - 42.21) < 0.2 && Math.abs(g.lon + 71.03) < 0.2)
      return { estado: 'boston', lonlat: null, mensaje: 'Este modelo no sabe dónde está (Revit lo deja en Boston). Ubícalo tú.' };
    if (!enChile(g.lat, g.lon))
      return { estado: 'fuera_chile', lonlat: null, mensaje: `El archivo dice que está en ${g.lat.toFixed(3)}, ${g.lon.toFixed(3)}, fuera de Chile. Ubícalo tú.` };
    return { estado: 'ok', lonlat: [g.lon, g.lat], mensaje: 'Ubicación del archivo.' };
  }
  return { estado: 'ninguna', lonlat: null, mensaje: 'Este modelo no trae georreferencia. Ubícalo tú.' };
}

/** Alias pedido por C: carga + colocación sugerida + escena (misma función que cargarIfc). */
export const ifcAEscena = (archivo: File | ArrayBuffer, opc: { base?: unknown; data?: (r: string) => string; map?: unknown } = {}) => cargarIfc(archivo, opc);
