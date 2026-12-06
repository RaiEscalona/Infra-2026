#!/usr/bin/env node
// Genera un DXF R2000 mínimo de una planta (casa de 10 x 8 m con dos recintos) para probar
// dxf_a_escena.mjs. Sin dependencias.  Uso: node generar_dxf_ejemplo.mjs salida.dxf
import fs from 'node:fs';

const salida = process.argv[2] ?? 'planta_ejemplo.dxf';
const g = (codigo, valor) => `${codigo}\n${valor}\n`;
let h = 0x100;
const handle = () => (h++).toString(16).toUpperCase();

// LWPOLYLINE cerrada; espesor (39) = altura de extrusión, elevación (38) = cota base.
function lw(capa, pts, { cerrada = true, espesor = 0, elevacion = 0 } = {}) {
  let s = g(0, 'LWPOLYLINE') + g(5, handle()) + g(100, 'AcDbEntity') + g(8, capa)
    + g(100, 'AcDbPolyline') + g(90, pts.length) + g(70, cerrada ? 1 : 0);
  if (elevacion) s += g(38, elevacion);
  if (espesor) s += g(39, espesor);
  for (const [x, y] of pts) s += g(10, x) + g(20, y);
  return s;
}
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

const entidades = [
  // Muros perimetrales de 0,2 m como rectángulos cerrados (así suelen venir los muros "rellenos").
  lw('A-MUROS', rect(0, 0, 10, 0.2), { espesor: 2.6 }),
  lw('A-MUROS', rect(0, 7.8, 10, 8), { espesor: 2.6 }),
  lw('A-MUROS', rect(0, 0.2, 0.2, 7.8), { espesor: 2.6 }),
  lw('A-MUROS', rect(9.8, 0.2, 10, 7.8), { espesor: 2.6 }),
  lw('A-MUROS', rect(5.9, 0.2, 6.1, 7.8)), // muro interior sin espesor -> altura por defecto
  lw('A-LOSA', rect(0, 0, 10, 8), { espesor: 0.2, elevacion: -0.2 }),
  lw('A-ESPACIOS', rect(0.2, 0.2, 5.9, 7.8)), // estar
  lw('A-ESPACIOS', [[6.1, 0.2], [9.8, 0.2], [9.8, 7.8], [6.1, 7.8]]), // dormitorio
  lw('A-TECHO', rect(-0.3, -0.3, 10.3, 8.3), { espesor: 0.25, elevacion: 2.6 }),
  lw('A-COTAS', [[0, -1], [10, -1]], { cerrada: false }), // abierta: se ignora
].join('');

const dxf = g(0, 'SECTION') + g(2, 'HEADER')
  + g(9, '$ACADVER') + g(1, 'AC1015')
  + g(9, '$INSUNITS') + g(70, 6) // 6 = metros
  + g(0, 'ENDSEC')
  + g(0, 'SECTION') + g(2, 'ENTITIES') + entidades + g(0, 'ENDSEC')
  + g(0, 'EOF');
fs.writeFileSync(salida, dxf);
console.error(`[dxf] escrito ${salida} (${dxf.length} bytes)`);
