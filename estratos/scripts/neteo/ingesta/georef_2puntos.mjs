#!/usr/bin/env node
// Georreferenciación por 2 puntos de control (transformación de similitud: escala + rotación +
// traslación, sin cizalle). Sirve para planos en imagen (píxeles) y DXF sin georreferencia.
//
// Uso:
//   node georef_2puntos.mjs escena.json "px1,py1,lat1,lon1" "px2,py2,lat2,lon2" [salida.json]
// Lee una escena (huellas en unidades del plano; en imagen, píxeles con Y hacia abajo si
// escena.sistema === 'imagen') y la reescribe en metros locales (ENU) con origen en el punto 1,
// más georef.lat/lon del origen. Aproximación plana: válida para sitios de < ~2 km.
import fs from 'node:fs';
import { r3 } from './_comun.mjs';

const [archivo, c1, c2, salida] = process.argv.slice(2);
if (!archivo || !c1 || !c2) {
  console.error('uso: georef_2puntos.mjs escena.json "px1,py1,lat1,lon1" "px2,py2,lat2,lon2" [salida.json]');
  process.exit(1);
}
const escena = JSON.parse(fs.readFileSync(archivo, 'utf8'));
const [p1, p2] = [c1, c2].map((s) => s.split(',').map(Number));
const yAbajo = escena.sistema === 'imagen' ? -1 : 1;

// lat/lon -> metros ENU alrededor del punto 1 (equirectangular local).
const R = 6378137;
const aEnu = (lat, lon) => [
  ((lon - p1[3]) * Math.PI / 180) * R * Math.cos(p1[2] * Math.PI / 180),
  ((lat - p1[2]) * Math.PI / 180) * R,
];
const [e2, n2] = aEnu(p2[2], p2[3]);
// Vector en el plano (Y del plano hacia arriba) y en el terreno.
const dx = p2[0] - p1[0];
const dy = (p2[1] - p1[1]) * yAbajo;
const largoPlano = Math.hypot(dx, dy);
if (largoPlano === 0) throw new Error('los dos puntos de control coinciden en el plano');
const s = Math.hypot(e2, n2) / largoPlano; // metros por unidad del plano
const rot = Math.atan2(n2, e2) - Math.atan2(dy, dx);
const [cos, sin] = [Math.cos(rot), Math.sin(rot)];
const transformar = ([x, y]) => {
  const u = x - p1[0];
  const v = (y - p1[1]) * yAbajo;
  return [r3(s * (cos * u - sin * v)), r3(s * (sin * u + cos * v))];
};

for (const vol of escena.volumenes ?? []) {
  vol.huella = vol.huella.map(transformar);
  let a = 0; // corrige orientación si el eje Y se invirtió
  for (let i = 0; i < vol.huella.length; i++) {
    const [x1, y1] = vol.huella[i];
    const [x2, y2] = vol.huella[(i + 1) % vol.huella.length];
    a += x1 * y2 - x2 * y1;
  }
  if (a < 0) vol.huella.reverse();
  vol.area_huella_m2 = r3(Math.abs(a / 2));
}
escena.sistema = 'ENU local (m), origen = punto de control 1';
escena.unidades = 'm';
escena.georef = {
  metodo: '2 puntos de control (similitud)',
  lat: p1[2], lon: p1[3],
  metros_por_unidad_plano: r3(s * 1e3) / 1e3,
  rotacion_grados: r3((rot * 180) / Math.PI),
  nota: 'Sin residuo: con 2 puntos no hay redundancia para medir el error; con 3+ usar ajuste por mínimos cuadrados.',
};
const json = JSON.stringify(escena, null, 1);
if (salida) fs.writeFileSync(salida, json);
else process.stdout.write(json + '\n');
