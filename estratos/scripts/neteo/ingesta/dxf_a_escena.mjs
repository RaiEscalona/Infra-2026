#!/usr/bin/env node
// DXF (planta 2D) -> grafo de escena simple (volúmenes extruidos) para el visor Neteo.
//
// Uso:
//   node scripts/neteo/ingesta/dxf_a_escena.mjs planta.dxf [salida.json]
//        [--origen lat,lon] [--rotacion grados] [--altura-muro 2.6]
// Dependencias: dxf-parser@1.1.2 en ~/.cache/claude-tmp/neteo-ingesta (o NETEO_INGESTA_DIR).
//
// Toma LWPOLYLINE y POLYLINE cerradas (flag 70 bit 1, o primer vértice = último).
// Tipo por nombre de capa (muro/losa/techo/espacio, regex en español e inglés).
// Altura: espesor de la entidad (código 39) si existe; si no, valor por defecto por tipo.
// Base: elevación (código 38). Arcos (bulge) se aproximan por la cuerda (se pierde la curva).
// Un DXF no trae georreferencia: --origen ancla el (0,0) del dibujo a lat/lon.
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { requireDeps, areaFirmada, r3 } from './_comun.mjs';

const args = process.argv.slice(2);
const opt = (nombre, def) => {
  const i = args.indexOf(nombre);
  return i >= 0 ? args.splice(i, 2)[1] : def;
};
const origen = opt('--origen', null);
const rotacion = Number(opt('--rotacion', 0));
const ALTURA_POR_DEFECTO = {
  muro: Number(opt('--altura-muro', 2.6)), espacio: 2.4, losa: 0.2, techo: 0.2, otro: 0,
};
const [entrada, salida] = args;
if (!entrada) {
  console.error('uso: dxf_a_escena.mjs planta.dxf [salida.json] [--origen lat,lon] [--rotacion g]');
  process.exit(1);
}

const DxfParser = requireDeps('dxf-parser');
const t0 = performance.now();
const texto = fs.readFileSync(entrada, 'utf8');
const dxf = new DxfParser().parseSync(texto);
const tParse = performance.now();

// $INSUNITS: 0 sin unidad (asumimos m), 1 pulgada, 2 pie, 4 mm, 5 cm, 6 m.
const insunits = dxf.header?.$INSUNITS ?? 0;
const escala = { 1: 0.0254, 2: 0.3048, 4: 1e-3, 5: 1e-2, 6: 1 }[insunits] ?? 1;

const clasificar = (capa) => {
  const c = (capa ?? '').toLowerCase();
  if (/muro|wall|tabique|pared/.test(c)) return 'muro';
  if (/techo|cubierta|roof/.test(c)) return 'techo';
  if (/losa|slab|piso|floor|radier/.test(c)) return 'losa';
  if (/espacio|recinto|room|space|area|zona/.test(c)) return 'espacio';
  return 'otro';
};

const capas = {};
const ignoradas = {};
const volumenes = [];
for (const e of dxf.entities ?? []) {
  capas[e.layer] = (capas[e.layer] ?? 0) + 1;
  if (e.type !== 'LWPOLYLINE' && e.type !== 'POLYLINE') {
    ignoradas[e.type] = (ignoradas[e.type] ?? 0) + 1;
    continue;
  }
  let pts = (e.vertices ?? []).map((v) => [v.x * escala, v.y * escala]);
  const n = pts.length;
  const cerradaPorPuntos = n > 2 && Math.hypot(pts[0][0] - pts[n - 1][0], pts[0][1] - pts[n - 1][1]) < 1e-6;
  if (!(e.shape || cerradaPorPuntos) || n < 3) {
    ignoradas[`${e.type} abierta`] = (ignoradas[`${e.type} abierta`] ?? 0) + 1;
    continue;
  }
  if (cerradaPorPuntos) pts = pts.slice(0, -1);
  if (areaFirmada(pts) < 0) pts.reverse(); // antihoraria, como espera earcut/Three.ExtrudeGeometry
  const tipo = clasificar(e.layer);
  const base = (e.elevation ?? 0) * escala;
  const alto = e.depth ? e.depth * escala : ALTURA_POR_DEFECTO[tipo];
  volumenes.push({
    id: `dxf-${e.handle ?? volumenes.length}`,
    tipo,
    capa: e.layer,
    huella: pts.map(([x, y]) => [r3(x), r3(y)]),
    area_huella_m2: r3(Math.abs(areaFirmada(pts))),
    base: r3(base),
    tope: r3(base + alto),
    altura_origen: e.depth ? 'espesor DXF (39)' : 'por defecto',
    tiene_arcos: (e.vertices ?? []).some((v) => v.bulge),
  });
}
const todos = volumenes.flatMap((v) => v.huella);
const [lat, lon] = origen ? origen.split(',').map(Number) : [null, null];
const escena = {
  version: 1,
  fuente: { formato: 'dxf', archivo: path.basename(entrada), bytes: Buffer.byteLength(texto), acadver: dxf.header?.$ACADVER ?? null },
  unidades: 'm',
  unidades_dxf: { $INSUNITS: insunits, escala_a_metros: escala },
  georef: origen
    ? { metodo: 'origen manual (--origen)', lat, lon, norte_grados: rotacion }
    : { metodo: 'ninguno', nota: 'DXF no trae georreferencia; usar --origen o 2 puntos de control.' },
  capas,
  ignoradas,
  bbox: todos.length ? {
    minX: r3(Math.min(...todos.map((p) => p[0]))), minY: r3(Math.min(...todos.map((p) => p[1]))),
    maxX: r3(Math.max(...todos.map((p) => p[0]))), maxY: r3(Math.max(...todos.map((p) => p[1]))),
  } : null,
  volumenes,
  stats: {
    volumenes_total: volumenes.length,
    por_tipo: volumenes.reduce((a, v) => ((a[v.tipo] = (a[v.tipo] ?? 0) + 1), a), {}),
    ms: { parse: r3(tParse - t0), total: r3(performance.now() - t0) },
  },
};
const json = JSON.stringify(escena, null, 1);
if (salida) fs.writeFileSync(salida, json);
else process.stdout.write(json + '\n');
console.error(`[dxf] ${volumenes.length} volúmenes en ${escena.stats.ms.total} ms`);
