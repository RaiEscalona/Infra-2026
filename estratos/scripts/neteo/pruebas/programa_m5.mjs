// Pruebas de M5 (programa del modo 3) y X2. Uso: node scripts/neteo/pruebas/programa_m5.mjs   (Node ≥ 23, quita tipos de TS)
// Criterio del PLAN §3.1 M5: en el eriazo elegido, "20 casas de 2 pisos y 60 m² con patio y un parque de 2.000 m²": 20 casas exactas,
// parque ≥ 2.000 m², sin choques ni piezas fuera del sitio, en ≤ 5 s; en Pudahuel (zonas AVUP/L/M) las casas se rechazan con la norma.
// La verificación geométrica es independiente de programa.ts (SAT entre polígonos convexos, todos los vértices dentro del sitio).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { armarPrograma, disponer, sitioDesdeEscena, aplicarAEscena, volumenParaSuperficie, usoPermitido } from '../../../visor/src/sim/neteo/motor/programa.ts';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const leer = (p) => JSON.parse(readFileSync(join(RAIZ, p), 'utf8'));
let fallas = 0;
const check = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'FALLA'} ${msg}`); if (!cond) fallas++; };

// ---------- verificador independiente ----------
const area = (r) => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s / 2); };
const pip = (x, y, r) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d; } return d; };
const cruza = (a, b, c, d) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); const d1 = o(c, d, a), d2 = o(c, d, b), d3 = o(a, b, c), d4 = o(a, b, d); return d1 * d2 < -1e-9 && d3 * d4 < -1e-9; };
function satSolapan(A, B, tol = 0.05) {   // polígonos convexos: solapan si en ningún eje hay separación > tol
  for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], n = [-(b[1] - a[1]), b[0] - a[0]], l = Math.hypot(...n); n[0] /= l; n[1] /= l;
    const pa = A.map(p => p[0] * n[0] + p[1] * n[1]), pb = B.map(p => p[0] * n[0] + p[1] * n[1]);
    if (Math.max(...pa) <= Math.min(...pb) + tol || Math.max(...pb) <= Math.min(...pa) + tol) return false;
  }
  return true;
}
function dentroDe(q, anillo) {
  if (!q.every(p => pip(p[0], p[1], anillo))) return false;
  for (let i = 0; i < anillo.length; i++) for (let k = 0; k < q.length; k++) if (cruza(anillo[i], anillo[(i + 1) % anillo.length], q[k], q[(k + 1) % q.length])) return false;
  return true;
}
function chocaCon(q, poli) {   // poli no convexo: vértice dentro o aristas que se cruzan
  if (q.some(p => pip(p[0], p[1], poli)) || poli.some(p => pip(p[0], p[1], q))) return true;
  for (let i = 0; i < poli.length; i++) for (let k = 0; k < q.length; k++) if (cruza(poli[i], poli[(i + 1) % poli.length], q[k], q[(k + 1) % q.length])) return true;
  return false;
}
/** Devuelve la lista de problemas geométricos del resultado. */
function verificar(r, sitio) {
  const prob = [];
  const anillo = sitio.poligono[0][0] === sitio.poligono.at(-1)[0] && sitio.poligono[0][1] === sitio.poligono.at(-1)[1] ? sitio.poligono.slice(0, -1) : sitio.poligono;
  const obst = (sitio.obstaculos ?? []).map(o => (o[0][0] === o.at(-1)[0] && o[0][1] === o.at(-1)[1] ? o.slice(0, -1) : o));
  // piezas a verificar: lote completo de casas (huella + patio están dentro del lote), piezas grandes, calles locales
  const elems = [];
  for (const p of r.piezas) {
    elems.push({ id: p.id, q: p.huella, tipo: p.pieza });
    if (p.patio && p.pieza === 'casa') elems.push({ id: p.id + ':patio', q: p.patio, tipo: 'patio', de: p.id });
  }
  for (const c of r.calles_nuevas ?? []) if (c.poligono) elems.push({ id: c.id, q: c.poligono, tipo: 'calle' });
  for (const e of elems) {
    if (!dentroDe(e.q, anillo)) prob.push(`${e.id} fuera del sitio`);
    for (const o of obst) if (chocaCon(e.q, o)) { prob.push(`${e.id} choca con un obstáculo existente`); break; }
  }
  for (let i = 0; i < elems.length; i++) for (let j = i + 1; j < elems.length; j++) {
    const a = elems[i], b = elems[j];
    if (a.de === b.id || b.de === a.id) continue;
    if ((a.tipo === 'bloque' && b.de === a.id) || (b.tipo === 'bloque' && a.de === b.id)) continue;
    if (satSolapan(a.q, b.q)) prob.push(`${a.id} se superpone con ${b.id}`);
  }
  return prob;
}

// ---------- 1. Eriazo elegido por el agente de datos para el modo 3 (Colina, zona AC residencial mixta) ----------
const escena = leer('data/neteo/escenas/m3-eriazo/base.json');
const R = leer('data/neteo/escenas/m3-eriazo/restricciones.json');
const sitio = sitioDesdeEscena(escena);
console.log(`\n# 1. ${escena.nombre}: «${R.texto_original}»`);
const t0 = performance.now();
const a = armarPrograma(sitio, R.programa, { iter: 400, semilla: 7, msMax: 4500 });
const ms = performance.now() - t0;
console.log(`   ${a.evals} disposiciones en ${ms.toFixed(0)} ms (${(ms / a.evals).toFixed(2)} ms c/u), ${a.validas} válidas; tipologías: ${a.porTipologia.map(x => x.r.piezas.find(p => p.pieza === 'casa')?.tipologia).join(', ')}`);
check(a.mejor !== null, 'hay al menos una disposición válida');
check(ms <= 5000, `búsqueda completa en ≤ 5 s (${ms.toFixed(0)} ms)`);
for (const x of a.porTipologia) {
  const r = x.r, tip = r.piezas.find(p => p.pieza === 'casa')?.tipologia;
  const casas = r.piezas.filter(p => p.pieza === 'casa').length, parque = r.area_parque_m2;
  const prob = verificar(r, sitio);
  check(casas === 20, `[${tip}] 20 casas exactas (${casas})`);
  check(parque >= 2000 - 1e-6, `[${tip}] parque ≥ 2.000 m² (${parque.toFixed(0)} m²)`);
  check(prob.length === 0, `[${tip}] sin choques ni piezas fuera del sitio${prob.length ? ': ' + prob.slice(0, 4).join('; ') : ''}`);
  check(r.piezas.filter(p => p.pieza === 'casa').every(p => area(p.patio) >= 20 - 1e-6), `[${tip}] cada casa con patio ≥ 20 m²`);
  check(r.piezas.filter(p => p.pieza === 'casa').every(p => Math.abs(area(p.huella) * p.pisos - 60) < 0.5), `[${tip}] cada casa 60 m² en 2 pisos`);
  const parqueP = r.piezas.find(p => p.pieza === 'parque');
  const tocaCalle = r.calles_nuevas.some(c => c.poligono && parqueP.huella.some(v => c.poligono.some(w => Math.hypot(v[0] - w[0], v[1] - w[1]) < 0.5)) || (c.poligono && satSolapan(c.poligono, parqueP.huella, -0.05)));
  check(tocaCalle || r.calles_nuevas.some(c => c.clase === 'acceso'), `[${tip}] parque contiguo a una calle (accesible); acceso a la red ${r.acceso_m.toFixed(0)} m`);
  console.log(`   [${tip}] m² útiles ${r.m2_util}, calles nuevas ${r.calles_nuevas.length}, ángulo ${r.angulo_grados.toFixed(0)}°, vestir casa: ${JSON.stringify(r.piezas[0].vestir)}`);
}
// Las tres tipologías forzadas por el programa
for (const tip of ['hilera', 'pareada', 'aislada']) {
  const prog = R.programa.map(p => (p.pieza === 'casa' ? { ...p, caracteristicas: { ...p.caracteristicas, tipologia: tip } } : p));
  const x = armarPrograma(sitio, prog, { iter: 150, semilla: 3, msMax: 3000 });
  const r = x.mejor?.r;
  check(!!r && r.piezas.filter(p => p.pieza === 'casa').length === 20 && verificar(r, sitio).length === 0, `tipología fija ${tip}: 20 casas sin choques (${x.validas}/${x.evals} válidas, ${x.ms.toFixed(0)} ms)`);
}
// Determinismo: mismo genoma → mismo resultado
if (a.mejor) {
  const r2 = disponer(sitio, R.programa, a.mejor.g);
  check(JSON.stringify(r2.piezas) === JSON.stringify(a.mejor.r.piezas), 'determinista: el mismo genoma da las mismas piezas');
  const esc = aplicarAEscena(escena, a.mejor.r);
  check(esc.edificios.length === escena.edificios.length + 20 && esc.edificios.filter(e => e.nuevo).every(e => e.fachadas.length === 4), 'aplicarAEscena: 20 edificios nuevos con 4 fachadas cada uno');
  check((esc.superficies ?? []).some(s => s.area_m2 >= 2000), 'aplicarAEscena: el parque queda como superficie (ranura de suelo) ≥ 2.000 m²');
}

// ---------- 2. Pudahuel (zonas AVUP, L y M del PRC): las casas se rechazan con la norma ----------
console.log('\n# 2. Pudahuel, piloto con las 7 zonas del PRC');
const gj = leer('data/neteo/pilotos/eriazo-pudahuel.geojson');
const [lon0, lat0] = [(gj.neteo.bbox_4326[0] + gj.neteo.bbox_4326[2]) / 2, (gj.neteo.bbox_4326[1] + gj.neteo.bbox_4326[3]) / 2];
const kx = 111320 * Math.cos(lat0 * Math.PI / 180), ky = 110574;
const loc = (c) => c.map(([lo, la]) => [(lo - lon0) * kx, (la - lat0) * ky]);
const F = (capa) => gj.features.filter(f => f.properties.capa === capa);
const sitioP = {
  poligono: loc(F('sitio_eriazo')[0].geometry.coordinates[0]),
  zonas: F('normativa').map(f => ({ poligono: loc(f.geometry.coordinates[0]), normativa: { ...f.properties, zona: f.properties.zona } })),
  calles: F('calle').map(f => ({ id: f.properties.id, clase: f.properties.class ?? 'unknown', eje: loc(f.geometry.coordinates) })),
  obstaculos: F('edificio').map(f => loc(f.geometry.coordinates[0])),
};
const encargo = [{ pieza: 'casa', cantidad: 20, caracteristicas: { m2: 60, pisos: 2, patio_min_m2: 20 } }, { pieza: 'parque', cantidad: 1, caracteristicas: { m2_min: 2000 } }];
const t1 = performance.now();
const p1 = armarPrograma(sitioP, encargo, { iter: 50, semilla: 1 });
const r1 = p1.mejor?.r ?? p1.primero;
console.log(`   ${(performance.now() - t1).toFixed(0)} ms`);
const rech = (r1.rechazadas ?? []).find(x => x.pieza === 'casa');
console.log('   rechazo:', rech?.motivo);
check(!r1.ok && !!rech, 'las casas se rechazan (ok = false)');
check(!!rech && /Residencial \(todos\)/.test(rech.motivo) && /zona (L|M)/.test(rech.motivo) && /AVUP/.test(rech.motivo), 'el mensaje cita la norma: «Residencial (todos)» en zonas L/M y AVUP');
check(r1.piezas.filter(p => p.pieza === 'casa').length === 0, 'no se coloca ninguna casa');
console.log("   ", verificar(r1, sitioP).slice(0,5), r1.rechazadas.map(x=>x.motivo.slice(0,80)));
check(r1.area_parque_m2 >= 2000 - 1e-6 && verificar(r1, sitioP).length === 0, `el parque (permitido) sí se arma: ${r1.area_parque_m2.toFixed(0)} m², sin choques`);
// misma prueba con la escena de B (una sola zona, L)
const escP = leer('data/neteo/escenas/m3-eriazo-pudahuel/base.json');
const rP = disponer(sitioDesdeEscena(escP), encargo, { disposicion: 0.1, orientacion: 0.2, tipologia: 0.5, reparto: 0.5, genes: [] });
check(!rP.ok && (rP.rechazadas ?? []).some(x => x.pieza === 'casa' && /Residencial \(todos\)/.test(x.motivo)), `escena m3-eriazo-pudahuel: casas rechazadas («${(rP.rechazadas ?? [])[0]?.motivo.slice(0, 90)}…»)`);
// programa permitido de la demo de respaldo
const RP = leer('data/neteo/escenas/m3-eriazo-pudahuel/restricciones.json');
const sP = sitioDesdeEscena(escP);
const xP = armarPrograma(sP, RP.programa, { iter: 200, semilla: 5 });
const rPP = xP.mejor?.r;
check(!!rPP && rPP.ok && rPP.area_parque_m2 >= 50000 && rPP.piezas.some(p => p.uso === 'equipamiento:deporte') && verificar(rPP, sP).length === 0,
  `«${RP.texto_original}»: ok, parque ${rPP?.area_parque_m2.toFixed(0)} m², centro deportivo ${rPP?.piezas.find(p => p.uso.startsWith('equip'))?.m2_util} m² (${xP.ms.toFixed(0)} ms)`);
console.log("   ", xP.primero.rechazadas, rPP && verificar(rPP, sP).slice(0,5), xP.validas); if (!rPP) console.log('   ', xP.primero.rechazadas, xP.primero.avisos);

// ---------- 3. Norma: lectura de usos ----------
console.log('\n# 3. Lectura de usos del PRC');
const L = gj.features.find(f => f.properties.zona === 'L').properties, AV = gj.features.find(f => f.properties.zona === 'AVUP').properties;
check(usoPermitido(L, 'residencial').permitido === false, 'zona L: residencial prohibido');
check(usoPermitido(L, 'equipamiento:deporte').permitido === true, 'zona L: equipamiento deportivo permitido');
check(usoPermitido(L, 'equipamiento:salud').permitido === false, 'zona L: equipamiento de salud prohibido');
check(usoPermitido(L, 'equipamiento').permitido === true, 'zona L: equipamiento genérico permitido (la prohibición es solo de cárceles, educación y salud)');
check(usoPermitido(AV, 'residencial').permitido === false && usoPermitido(AV, 'area_verde').permitido === true, 'zona AVUP: solo área verde');
check(usoPermitido(escena.parcelas[0].normativa, 'equipamiento:deporte').permitido === true, 'zona AC de Colina: «equipamiento de toda clase» incluye deporte');

// ---------- 4. X2: bloque con patio ventilado y torre con terrazas en cascada ----------
console.log('\n# 4. X2: piezas de mayor escala en el eriazo de Colina');
const sitioX = { ...sitio, normativa: { ...sitio.normativa, altura_max_m: 30, constructibilidad: 2.5, ocupacion: 0.6 } };
const progX = [{ pieza: 'bloque', cantidad: 2, caracteristicas: { m2: 4000, pisos: 5 } }, { pieza: 'torre', cantidad: 1, caracteristicas: { m2: 6000, pisos: 14 } }];
const xX = armarPrograma(sitioX, progX, { iter: 200, semilla: 11 });
const rX = xX.mejor?.r;
if (rX) for (const p of rX.piezas) console.log(`   ${p.id} ${p.tipologia} ${p.pisos} pisos, ${p.altura_m.toFixed(1)} m, ${Math.round(p.m2_util)} m²${p.niveles ? `, ${p.niveles.length} niveles con terraza` : ''}${p.patio ? `, patio ${Math.round(area(p.patio))} m²` : ''}`);
check(!!rX && rX.ok && rX.piezas.length === 3 && verificar(rX, sitioX).length === 0, `3 edificios (2 bloques y 1 torre) sin choques (${xX.validas}/${xX.evals}, ${xX.ms.toFixed(0)} ms)`);
check(!!rX && rX.piezas.every(p => p.altura_m <= 30 + 1e-6), 'todos cumplen la altura máxima de 30 m (la torre baja de 14 pisos a los que caben)');
check(!!rX && rX.avisos.some(a => /altura máxima/.test(a)), 'se avisa que la torre se recorta por altura');

// ---------- 5. Modo 2: volumen para m² ≥ la referencia ----------
console.log('\n# 5. Modo 2: volumen');
const v = volumenParaSuperficie([[0, 0], [20, 0], [20, 30], [0, 30]], 4000, { altura_max_m: 18, zona: 'X' }, { areaPredio: 1200 });
check(v.pisos === 7 && v.m2_util >= 4000 && !v.cumple && /altura/.test(v.motivos[0]), `4.000 m² sobre 600 m² de huella → ${v.pisos} pisos, ${v.altura_m} m; no cumple: ${v.motivos.join('; ')}`);

console.log(`\n${fallas ? `${fallas} FALLAS` : 'TODO OK'}`);
process.exit(fallas ? 1 : 0);
