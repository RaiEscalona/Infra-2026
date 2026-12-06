// Cota del terreno (m sobre el nivel del mar) desde las teselas Terrarium públicas (AWS Open Data, las mismas que usa el
// relieve del mapa en basemap.ts): así la base de cada edificio coincide con el terreno de MapLibre (exageración 1).
// Las teselas z13 se guardan en caché en ~/.cache/claude-tmp/r3-dem (no en /tmp, que vive en RAM).
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { PNG } from 'pngjs';

const Z = 13;
const URL_T = (x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${x}/${y}.png`;
const CACHE = path.join(os.homedir(), '.cache/claude-tmp/r3-dem');

const lon2x = (lon) => ((lon + 180) / 360) * 2 ** Z;
const lat2y = (lat) => { const r = (lat * Math.PI) / 180; return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** Z; };

export async function cargarDEM(bbox /* [lon0, lat0, lon1, lat1] */) {
  fs.mkdirSync(CACHE, { recursive: true });
  const x0 = Math.floor(lon2x(bbox[0])), x1 = Math.floor(lon2x(bbox[2]));
  const y0 = Math.floor(lat2y(bbox[3])), y1 = Math.floor(lat2y(bbox[1]));
  const tiles = new Map();
  const tareas = [];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) tareas.push([x, y]);
  let i = 0;
  async function trabajador() {
    while (i < tareas.length) {
      const [x, y] = tareas[i++];
      const f = path.join(CACHE, `${x}_${y}.png`);
      if (!fs.existsSync(f)) {
        let ok = false;
        for (let intento = 0; intento < 3 && !ok; intento++) {
          try {
            const r = await fetch(URL_T(x, y), { signal: AbortSignal.timeout(20000) });
            if (r.ok) { fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); ok = true; }
          } catch { /* reintenta */ }
        }
        if (!ok) continue;
      }
      const png = PNG.sync.read(fs.readFileSync(f));
      const h = new Float32Array(256 * 256);
      for (let k = 0; k < 256 * 256; k++) h[k] = png.data[k * 4] * 256 + png.data[k * 4 + 1] + png.data[k * 4 + 2] / 256 - 32768;
      tiles.set(`${x}_${y}`, h);
    }
  }
  await Promise.all(Array.from({ length: 12 }, trabajador));
  const px = (x, y) => {
    const tx = Math.floor(x / 256), ty = Math.floor(y / 256);
    const t = tiles.get(`${tx}_${ty}`); if (!t) return NaN;
    return t[(y - ty * 256) * 256 + (x - tx * 256)];
  };
  /** Cota bilineal en (lon, lat). */
  function cota(lon, lat) {
    const fx = lon2x(lon) * 256 - 0.5, fy = lat2y(lat) * 256 - 0.5;
    const ix = Math.floor(fx), iy = Math.floor(fy), ax = fx - ix, ay = fy - iy;
    const a = px(ix, iy), b = px(ix + 1, iy), c = px(ix, iy + 1), d = px(ix + 1, iy + 1);
    const v = (a * (1 - ax) + b * ax) * (1 - ay) + (c * (1 - ax) + d * ax) * ay;
    return Number.isFinite(v) ? v : 550;
  }
  return { cota, n: tiles.size, pedidas: tareas.length };
}
