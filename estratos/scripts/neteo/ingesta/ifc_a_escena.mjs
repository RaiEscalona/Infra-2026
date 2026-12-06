#!/usr/bin/env node
// IFC -> grafo de escena simple (volúmenes extruidos) para el visor Neteo.
//
// Uso:
//   node scripts/neteo/ingesta/ifc_a_escena.mjs modelo.ifc [salida.json] [--max N]
// Dependencias: web-ifc@0.0.81 instalado en ~/.cache/claude-tmp/neteo-ingesta
// (o en el directorio que indique NETEO_INGESTA_DIR). Ver README.md de esta carpeta.
//
// Cada volumen = huella 2D (casco convexo de la proyección XY de la malla, metros,
// sistema local del IFC) + base/tope (Z mínima/máxima de la malla) + tipo.
// La georreferencia sale de IfcSite.RefLatitude/RefLongitude (y de IfcMapConversion si existe).
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { requireDeps, DIR_DEPS, cascoConvexo, areaFirmada, r3 } from './_comun.mjs';

const args = process.argv.slice(2);
const maxIdx = args.indexOf('--max');
const MAX = maxIdx >= 0 ? Number(args.splice(maxIdx, 2)[1]) : Infinity;
const [entrada, salida] = args;
if (!entrada) {
  console.error('uso: ifc_a_escena.mjs modelo.ifc [salida.json] [--max N]');
  process.exit(1);
}

const WebIFC = requireDeps('web-ifc');
const t0 = performance.now();
const api = new WebIFC.IfcAPI();
api.SetWasmPath(path.join(DIR_DEPS, 'node_modules/web-ifc/'), true);
await api.Init();
const tInit = performance.now();

const datos = new Uint8Array(fs.readFileSync(entrada));
const modelo = api.OpenModel(datos, { COORDINATE_TO_ORIGIN: false });
const tOpen = performance.now();

const ids = (tipo) => {
  const v = api.GetLineIDsWithType(modelo, tipo, true);
  const out = [];
  for (let i = 0; i < v.size(); i++) out.push(v.get(i));
  return out;
};
const val = (x) => (x && typeof x === 'object' && 'value' in x ? x.value : x);
const linea = (id) => api.GetLine(modelo, id);

// ---- Unidad de longitud (para la elevación de pisos; la malla ya viene escalada) ----
// Solo cuenta la unidad declarada en IfcProject.UnitsInContext (un IFC puede traer
// varias IfcSIUnit de longitud sueltas; Revit exporta MILLI y METRE a la vez).
let escala = 1;
for (const pid of ids(WebIFC.IFCPROJECT)) {
  const ua = val(linea(pid).UnitsInContext);
  if (!ua) continue;
  for (const ref of linea(ua).Units ?? []) {
    const u = linea(val(ref));
    if (val(u.UnitType) !== 'LENGTHUNIT') continue;
    if (u.type === WebIFC.IFCSIUNIT) {
      escala = { MILLI: 1e-3, CENTI: 1e-2, DECI: 1e-1, KILO: 1e3 }[val(u.Prefix)] ?? 1;
    } else if (/foot|feet/i.test(val(u.Name))) escala = 0.3048;
    else if (/inch/i.test(val(u.Name))) escala = 0.0254;
  }
}

// ---- Georreferencia ----
const angCompuesto = (a) => {
  if (!a) return null;
  const v = (Array.isArray(a) ? a : a.value ?? []).map(val);
  if (!v.length) return null;
  const [g, m = 0, s = 0, us = 0] = v;
  return g + m / 60 + (s + us / 1e6) / 3600; // los componentes ya traen el signo
};
const sitios = ids(WebIFC.IFCSITE).map((id) => {
  const s = linea(id);
  return {
    nombre: val(s.Name),
    lat: angCompuesto(s.RefLatitude),
    lon: angCompuesto(s.RefLongitude),
    elevacion: s.RefElevation != null ? val(s.RefElevation) * escala : null,
  };
});
let mapConversion = null;
if (WebIFC.IFCMAPCONVERSION) {
  for (const id of ids(WebIFC.IFCMAPCONVERSION)) {
    const m = linea(id);
    let crs = null;
    try { crs = val(linea(val(m.TargetCRS)).Name); } catch { /* sin CRS legible */ }
    mapConversion = {
      crs, este: val(m.Eastings), norte: val(m.Northings), altura: val(m.OrthogonalHeight),
      ejeX: [val(m.XAxisAbscissa), val(m.XAxisOrdinate)], escala: val(m.Scale),
    };
  }
}
// Norte verdadero del contexto geométrico (rotación de la planta respecto al norte).
let norteGrados = null;
for (const id of ids(WebIFC.IFCGEOMETRICREPRESENTATIONCONTEXT)) {
  const c = linea(id);
  if (c.TrueNorth) {
    const d = linea(val(c.TrueNorth));
    const [x, y] = (d.DirectionRatios ?? []).map(val);
    if (x != null && y != null) norteGrados = r3((Math.atan2(x, y) * 180) / Math.PI);
    break;
  }
}

// ---- Pisos y pertenencia elemento -> piso ----
const pisos = ids(WebIFC.IFCBUILDINGSTOREY).map((id) => {
  const p = linea(id);
  return { ifcId: id, nombre: val(p.Name), elevacion: p.Elevation != null ? r3(val(p.Elevation) * escala) : null };
}).sort((a, b) => (a.elevacion ?? 0) - (b.elevacion ?? 0));
const nombrePiso = new Map(pisos.map((p) => [p.ifcId, p.nombre]));
const pisoDe = new Map();
for (const id of ids(WebIFC.IFCRELCONTAINEDINSPATIALSTRUCTURE)) {
  const r = linea(id);
  const est = val(r.RelatingStructure);
  if (!nombrePiso.has(est)) continue;
  for (const e of r.RelatedElements ?? []) pisoDe.set(val(e), est);
}
for (const id of ids(WebIFC.IFCRELAGGREGATES)) { // espacios y partes de techos
  const r = linea(id);
  const padre = val(r.RelatingObject);
  for (const e of r.RelatedObjects ?? []) {
    const hijo = val(e);
    if (nombrePiso.has(padre)) pisoDe.set(hijo, padre);
    else if (pisoDe.has(padre)) pisoDe.set(hijo, pisoDe.get(padre));
  }
}

// ---- Clasificación ----
const tipos = [
  [WebIFC.IFCWALL, 'muro'], // includeInherited=true trae IfcWallStandardCase
  [WebIFC.IFCSLAB, 'losa'],
  [WebIFC.IFCROOF, 'techo'],
  [WebIFC.IFCSPACE, 'espacio'],
];
const conteo = {
  IfcWall: ids(WebIFC.IFCWALL).length,
  IfcWallStandardCase: WebIFC.IFCWALLSTANDARDCASE ? ids(WebIFC.IFCWALLSTANDARDCASE).length : 0,
  IfcSlab: ids(WebIFC.IFCSLAB).length,
  IfcRoof: ids(WebIFC.IFCROOF).length,
  IfcSpace: ids(WebIFC.IFCSPACE).length,
  IfcBuildingStorey: pisos.length,
};
const tipoDe = new Map();
const nombreDe = new Map();
for (const [t, nombre] of tipos) {
  for (const id of ids(t)) {
    const l = linea(id);
    let tipo = nombre;
    if (nombre === 'losa' && val(l.PredefinedType) === 'ROOF') tipo = 'techo';
    tipoDe.set(id, tipo);
    nombreDe.set(id, val(l.LongName) || val(l.Name) || null);
  }
}
// Partes de un IfcRoof (losas inclinadas) heredan "techo".
for (const id of ids(WebIFC.IFCRELAGGREGATES)) {
  const r = linea(id);
  if (tipoDe.get(val(r.RelatingObject)) === 'techo') {
    for (const e of r.RelatedObjects ?? []) if (tipoDe.has(val(e))) tipoDe.set(val(e), 'techo');
  }
}
const tMeta = performance.now();

// ---- Geometría ----
// web-ifc entrega Y arriba (convención Three.js): (x, y, z)_webifc = (X, Z, -Y)_IFC.
// Para la planta volvemos a IFC: X = x, Y = -z, Z = y.
const puntosDe = new Map(); // expressID -> {xy:[], zmin, zmax}
let triangulos = 0;
// StreamAllMeshesWithTypes NO incluye subtipos: hay que listar IfcWallStandardCase, etc.
const tiposMalla = [...tipos.map(([t]) => t), WebIFC.IFCWALLSTANDARDCASE, WebIFC.IFCWALLELEMENTEDCASE,
  WebIFC.IFCSLABSTANDARDCASE, WebIFC.IFCSLABELEMENTEDCASE].filter((t) => t != null);
api.StreamAllMeshesWithTypes(modelo, tiposMalla, (malla) => {
  const id = malla.expressID;
  const acc = puntosDe.get(id) ?? { xy: [], zmin: Infinity, zmax: -Infinity };
  const g = malla.geometries;
  for (let i = 0; i < g.size(); i++) {
    const pg = g.get(i);
    const geo = api.GetGeometry(modelo, pg.geometryExpressID);
    const v = api.GetVertexArray(geo.GetVertexData(), geo.GetVertexDataSize());
    triangulos += geo.GetIndexDataSize() / 3;
    const m = pg.flatTransformation; // 4x4 column-major
    for (let k = 0; k < v.length; k += 6) { // x,y,z,nx,ny,nz
      const x = v[k], y = v[k + 1], z = v[k + 2];
      const wx = m[0] * x + m[4] * y + m[8] * z + m[12];
      const wy = m[1] * x + m[5] * y + m[9] * z + m[13];
      const wz = m[2] * x + m[6] * y + m[10] * z + m[14];
      acc.xy.push([wx, -wz]);
      if (wy < acc.zmin) acc.zmin = wy;
      if (wy > acc.zmax) acc.zmax = wy;
    }
    geo.delete();
  }
  puntosDe.set(id, acc);
});
const tGeo = performance.now();

const volumenes = [];
const todos = [];
for (const [id, acc] of puntosDe) {
  if (!acc.xy.length) continue;
  const huella = cascoConvexo(acc.xy);
  todos.push(...huella);
  volumenes.push({
    id: `ifc-${id}`,
    ifcId: id,
    tipo: tipoDe.get(id) ?? 'otro',
    nombre: nombreDe.get(id),
    piso: nombrePiso.get(pisoDe.get(id)) ?? null,
    huella: huella.map(([x, y]) => [r3(x), r3(y)]),
    area_huella_m2: r3(Math.abs(areaFirmada(huella))),
    base: r3(acc.zmin),
    tope: r3(acc.zmax),
  });
}
volumenes.sort((a, b) => a.base - b.base || a.tipo.localeCompare(b.tipo));
const bbox = todos.length ? {
  minX: r3(Math.min(...todos.map((p) => p[0]))), minY: r3(Math.min(...todos.map((p) => p[1]))),
  maxX: r3(Math.max(...todos.map((p) => p[0]))), maxY: r3(Math.max(...todos.map((p) => p[1]))),
  minZ: r3(Math.min(...volumenes.map((v) => v.base))), maxZ: r3(Math.max(...volumenes.map((v) => v.tope))),
} : null;
const huellaEdificio = cascoConvexo(todos).map(([x, y]) => [r3(x), r3(y)]);
const sitio = sitios.find((s) => s.lat != null && s.lon != null) ?? sitios[0] ?? null;

const escena = {
  version: 1,
  fuente: { formato: 'ifc', archivo: path.basename(entrada), bytes: datos.length, esquema: api.GetModelSchema(modelo) },
  unidades: 'm',
  sistema: 'local IFC: X este-ish, Y norte-ish (rotado por norte_grados), Z arriba',
  georef: {
    metodo: mapConversion ? 'IfcMapConversion' : sitio?.lat != null ? 'IfcSite.RefLatitude/RefLongitude' : 'ninguno',
    lat: sitio?.lat ?? null, lon: sitio?.lon ?? null, elevacion: sitio?.elevacion ?? null,
    norte_grados: norteGrados, mapConversion,
    nota: 'Origen local (0,0) = punto de referencia del sitio solo si el IfcSite está en el origen; verificar.',
  },
  conteo,
  pisos: pisos.map(({ nombre, elevacion }) => ({ nombre, elevacion })),
  bbox,
  huella_edificio: huellaEdificio,
  volumenes: Number.isFinite(MAX) ? volumenes.slice(0, MAX) : volumenes,
  stats: {
    volumenes_total: volumenes.length,
    por_tipo: volumenes.reduce((a, v) => ((a[v.tipo] = (a[v.tipo] ?? 0) + 1), a), {}),
    triangulos,
    ms: { init_wasm: r3(tInit - t0), abrir: r3(tOpen - tInit), metadatos: r3(tMeta - tOpen), geometria: r3(tGeo - tMeta), total: r3(performance.now() - t0) },
  },
};
api.CloseModel(modelo);

const json = JSON.stringify(escena, null, 1);
if (salida) fs.writeFileSync(salida, json);
else process.stdout.write(json + '\n');
console.error(`[ifc] ${escena.stats.volumenes_total} volúmenes, ${triangulos} triángulos, ${escena.stats.ms.total} ms`);
