// Utilidades compartidas por los scripts de ingesta (sin dependencias).
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';

// Las dependencias (web-ifc, dxf-parser) viven fuera del repo, en
// ~/.cache/claude-tmp/neteo-ingesta (o donde diga NETEO_INGESTA_DIR).
// NODE_PATH no aplica a `import` ESM, por eso se resuelven con createRequire.
export const DIR_DEPS = process.env.NETEO_INGESTA_DIR
  || path.join(os.homedir(), '.cache/claude-tmp/neteo-ingesta');
export const requireDeps = createRequire(path.join(DIR_DEPS, 'package.json'));

// Casco convexo (monotone chain). Entrada [[x,y],...], salida antihoraria sin repetir el primero.
export function cascoConvexo(puntos) {
  const p = [...new Map(puntos.map(([x, y]) => {
    const k = `${x.toFixed(3)},${y.toFixed(3)}`;
    return [k, [+x.toFixed(3), +y.toFixed(3)]];
  })).values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cruz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const inf = [];
  for (const q of p) {
    while (inf.length >= 2 && cruz(inf[inf.length - 2], inf[inf.length - 1], q) <= 0) inf.pop();
    inf.push(q);
  }
  const sup = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (sup.length >= 2 && cruz(sup[sup.length - 2], sup[sup.length - 1], q) <= 0) sup.pop();
    sup.push(q);
  }
  sup.pop(); inf.pop();
  return inf.concat(sup);
}

// Área con signo (shoelace); positiva = antihoraria.
export function areaFirmada(poli) {
  let a = 0;
  for (let i = 0; i < poli.length; i++) {
    const [x1, y1] = poli[i];
    const [x2, y2] = poli[(i + 1) % poli.length];
    a += x1 * y2 - x2 * y1;
  }
  return a / 2;
}

export const r3 = (v) => Math.round(v * 1000) / 1000;
