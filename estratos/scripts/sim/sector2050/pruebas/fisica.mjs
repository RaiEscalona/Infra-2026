// Pruebas de la etapa ② (P2): criterios de aceptación 3 (exactitud de la sombra) y 4 (ruido exacto) del doc 14 §16,
// más la medición §15.1 (tiempo de sombra y grupos de cobertura en un corte de 500 × 500 m en Santiago centro).
// Uso (desde la raíz de infra-futuro):  node scripts/sim/sector2050/pruebas/fisica.mjs
// Empaqueta los módulos reales del navegador con esbuild (como criterios.mjs) y lee /data desde el disco.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const visor = path.join(raiz, 'visor');
const req = createRequire(path.join(visor, 'package.json'));
const esbuild = req('esbuild');
const tmp = path.join(os.homedir(), '.cache/claude-tmp/sector2050-p2'); mkdirSync(tmp, { recursive: true });
const salida = path.join(tmp, 'fisica_bundle.mjs');
await esbuild.build({
  stdin: { contents: "export * from './corte'; export * from './fisica'; export * from './candidatos';", resolveDir: path.join(visor, 'src/sim/sector2050'), loader: 'ts' },
  bundle: true, outfile: salida, format: 'esm', platform: 'node', nodePaths: [path.join(visor, 'node_modules')], logLevel: 'error',
});
globalThis.fetch = async (url) => {
  const rel = decodeURIComponent(String(url).replace(/^\/data\//, ''));
  const f = path.join(raiz, 'data', rel);
  if (!existsSync(f)) return new Response(null, { status: 404 });
  return new Response(readFileSync(f), { status: 200 });
};
const M = await import(pathToFileURL(salida).href);
const catalogo = JSON.parse(readFileSync(path.join(raiz, 'data/sim/sector2050/web/catalogo.json'), 'utf8'));
const precios = JSON.parse(readFileSync(path.join(raiz, 'data/sim/sector2050/web/precios.json'), 'utf8'));

const res = []; const ok = (nombre, cumple, detalle) => { res.push({ nombre, cumple, detalle }); console.log(`${cumple ? 'OK   ' : 'FALLA'} ${nombre}: ${detalle}`); };
const LON0 = -70.6506, LAT0 = -33.4378;

// ───────────────────────── escena sintética: receptores en grilla fina, sin edificios ─────────────────────────
function corteSintetico(lado_m, delta_m) {
  const P = M.proyector(LON0, LAT0); const h = lado_m / 2;
  const ring = [[-h, -h], [h, -h], [h, h], [-h, h], [-h, -h]].map(([x, y]) => P.ll(x, y));
  const receptores = []; let k = 0;
  for (let x = -h + delta_m / 2; x < h; x += delta_m) for (let y = -h + delta_m / 2; y < h; y += delta_m)
    receptores.push({ id: `rec:sint:${k++}`, tipo: 'vereda', pos: P.ll(x, y), cut: '13101', peso: { v: 1, src: 'prueba', conf: 'S' } });
  return { P, corte: { snapshot_id: 'prueba', corte: { type: 'Polygon', coordinates: [ring] }, objetos: [], contexto: [], receptores, pedazos: [], compartidos: [], avisos: [], ms: 0, tiempos: {}, sobre_tope: false } };
}
// precios con 3 pasos solares de un día y un solo bloque de años (H_eval = 5)
const prP = JSON.parse(JSON.stringify(precios));
prP.sombra.dias.v = ['2026-12-21']; prP.sombra.hora_ini.v = 12; prP.sombra.hora_fin.v = 13; prP.sombra.bloques.v = [[1, 5]];
const H5 = { t0: 2026, H_ejec: 4, H_eval: 5 };
const delta = 0.25;

// ── Criterio 3a: dos toldos (τ = 0) superpuestos → indicador = área cubierta, sin doble conteo ──
{
  const { corte } = corteSintetico(40, delta);
  const cuadrado = (cx, cy, l) => [[cx - l / 2, cy - l / 2], [cx + l / 2, cy - l / 2], [cx + l / 2, cy + l / 2], [cx - l / 2, cy + l / 2]];
  const A = cuadrado(-1.5, 0, 5), B = cuadrado(1.5, 1, 5);   // se superponen en 2 × 4 = 8 m²
  const geoms = [
    { cand: 'cand:A:toldo', tau: 0, vida: 10, emisores: () => [{ tipo: 'placa', r: A, H: 3 }] },
    { cand: 'cand:B:toldo', tau: 0, vida: 10, emisores: () => [{ tipo: 'placa', r: B, H: 3 }] },
  ];
  // peso por par = w · paso_m · Δt / n_días; con paso_m = δ² y Δt = 0,5 h el indicador por paso está en m²·h
  const S = M.calcularSombra(corte, geoms, prP, { horizontes: H5, tasa: 0.055, paso_receptor_m: delta * delta, cruda: true });
  const W = S.bloques[0].W; const nP = S.pasos.length; const dt = S.pasos[0].dt_h;
  const ind = (sel) => M.adaptDe(S, new Set(sel)) / (W * dt * nP);   // m² promedio por paso
  const iA = ind(['cand:A:toldo']), iB = ind(['cand:B:toldo']), iAB = ind(['cand:A:toldo', 'cand:B:toldo']);
  // conteo independiente por fuerza bruta (punto en cualquiera de las dos sombras), sin pasar por los grupos
  let bruto = 0; const Pp = M.proyector(LON0, LAT0);
  for (const s of S.pasos) for (const r of corte.receptores) { const p = Pp.xy(r.pos[0], r.pos[1]); if (M.enSombraPlaca(p, A, s.ux, s.uy, 3 * s.cot) || M.enSombraPlaca(p, B, s.ux, s.uy, 3 * s.cot)) bruto += delta * delta; }
  bruto /= nP;
  const analitica = 25 + 25 - 8;
  const errDisc = Math.abs(iAB - analitica) / analitica;
  ok('16.3a sombra de dos toldos superpuestos = área cubierta, sin doble conteo',
    Math.abs(iAB - bruto) < 1e-9 && iAB < iA + iB - 7 && errDisc < 0.02,
    `indicador(A∪B) = ${iAB.toFixed(4)} m²/paso; fuerza bruta = ${bruto.toFixed(4)}; analítico = ${analitica} (error de discretización con δ = ${delta} m: ${(errDisc * 100).toFixed(2)} %); A + B = ${(iA + iB).toFixed(4)} (la superposición de ~8 m² se cuenta una vez); ${S.grupos.length} grupos, ${S.n_pares_con_cands} pares`);
}

// ── Criterio 3b: dos copas (τ = 0,2) superpuestas → error frente a 1 − Πτ ≤ 0,04 por paso superpuesto ──
{
  const { corte } = corteSintetico(40, delta);
  const geoms = [
    { cand: 'cand:T1:arbol', tau: 0.2, vida: 40, emisores: () => [{ tipo: 'copa', c: [-1.5, 0], z: 6, R: 4 }] },
    { cand: 'cand:T2:arbol', tau: 0.2, vida: 40, emisores: () => [{ tipo: 'copa', c: [1.5, 0.5], z: 6, R: 4 }] },
  ];
  const S = M.calcularSombra(corte, geoms, prP, { horizontes: H5, tasa: 0.055, paso_receptor_m: delta * delta });
  let maxErr = 0, nSup = 0, pesoSup = 0, errTot = 0;
  for (const g of S.grupos) {
    if (g.cands.length < 2) continue;
    const modelo = Math.min(1, g.coef.reduce((a, b) => a + b, 0)); const exacto = 1 - 0.2 * 0.2;
    maxErr = Math.max(maxErr, modelo - exacto); nSup += g.n_pares; pesoSup += g.peso; errTot += (modelo - exacto) * g.peso;
  }
  const solo = S.grupos.filter(g => g.cands.length === 1).every(g => Math.abs(g.coef[0] - 0.8) < 1e-12);
  ok('16.3b sombra de dos árboles superpuestos: error ≤ 0,04 por paso frente a 1 − Πτ',
    nSup > 0 && maxErr <= 0.04 + 1e-12 && maxErr >= 0 && solo,
    `${nSup} pares (r,t) con dos copas; error máximo ${maxErr.toFixed(4)} por paso (optimista, cota τ² = 0,04); error total ponderado ${errTot.toFixed(3)} sobre ${pesoSup.toFixed(3)}; un solo árbol: coef = 0,8 exacto`);
}

// ── Criterio 4a: ruido sintético con solución cerrada ──
{
  const P = M.proyector(LON0, LAT0); const h = 100;
  const ring = [[-h, -h], [h, -h], [h, h], [-h, h], [-h, -h]].map(([x, y]) => P.ll(x, y));
  const tramo = (id, y, clase) => ({ id, tipo: 'tramo', ancla: P.ll(0, y), geom: { type: 'LineString', coordinates: [P.ll(-80, y), P.ll(80, y)] }, cut: '13101', generado: false, attrs: { clase: { v: clase, src: 't', conf: 'A' }, buses_h: { v: null, src: 't', conf: 'S' } } });
  const fach = { id: 'fac:x:s1', tipo: 'fachada', ancla: P.ll(0, 0), geom: { type: 'LineString', coordinates: [P.ll(-1, 0), P.ll(1, 0)] }, cut: '13101', generado: false, attrs: { residentes: { v: 10, src: 't', conf: 'C' }, ruido_ld: { v: null, src: 't', conf: 'S' } } };
  const corte = { snapshot_id: 'p', corte: { type: 'Polygon', coordinates: [ring] }, objetos: [fach, tramo('seg:a', 10, 'primary'), tramo('seg:b', -20, 'residential')], contexto: [], receptores: [], pedazos: [], compartidos: [], avisos: [], ms: 0, tiempos: {}, sobre_tope: false };
  const Rz = M.calcularRuido(corte, precios); const f = Rz.fachadas[0];
  const tab = precios.ruido.proxy_ld10m_por_clase_db.v;
  const esperado = 10 ** (tab.primary / 10) * (10 / 10) + 10 ** (tab.residential / 10) * (10 / 20);
  const rho = M.rhoOpcion(catalogo, precios, 'zona30+asfalto_silencioso');
  const el = new Map([['seg:a', rho]]);
  const mod = M.energiaModelo(f, el, 'd'); const rec = M.recalcularRuido(corte, precios, el).get(f.id).E_d;
  const cerrado = 10 ** (tab.primary / 10) * rho + 10 ** (tab.residential / 10) * 0.5;
  ok('16.4a ruido sintético (2 tramos, solución cerrada)', Math.abs(f.E0_d - esperado) / esperado < 1e-6 && Math.abs(mod - cerrado) / cerrado < 1e-6 && Math.abs(rec - mod) / mod < 1e-9,
    `E0 = ${f.E0_d.toExponential(6)} (cerrado ${esperado.toExponential(6)}), ${M.dB(f.E0_d).toFixed(2)} dB; con zona 30 + asfalto en seg:a (ρ = ${rho.toFixed(4)}): modelo ${M.dB(mod).toFixed(3)} dB = recálculo ${M.dB(rec).toFixed(3)} dB = cerrado ${M.dB(cerrado).toFixed(3)} dB`);
}

// ───────────────────────── corte real 500 × 500 m en Santiago centro ─────────────────────────
const cuadro = (lon, lat, lado_m) => {
  const dLat = lado_m / 2 / 110574, dLon = lado_m / 2 / (111320 * Math.cos((lat * Math.PI) / 180));
  return { type: 'Polygon', coordinates: [[[lon - dLon, lat - dLat], [lon + dLon, lat - dLat], [lon + dLon, lat + dLat], [lon - dLon, lat + dLat], [lon - dLon, lat - dLat]]] };
};
const tc = performance.now();
const corte = await M.cortar(cuadro(LON0, LAT0, 500));
const tCorte = performance.now() - tc;
if (!corte) { console.log('sin snapshot: corre generar.py'); process.exit(1); }
const actor = { tipo: 'municipio', cuts: corte.pedazos.map(p => p.cut) };
const horiz = { t0: 2026, H_ejec: 4, H_eval: 'vida_util' };
const tg = performance.now();
const C = M.generarCandidatos(corte, { actor, horizontes: horiz, catalogo, precios });
const tGen = performance.now() - tg;
const porOp = {}; for (const c of C.candidatos) porOp[c.opcion_id] = (porOp[c.opcion_id] ?? 0) + 1;
const porRel = {}; for (const c of C.candidatos) porRel[c.relacion] = (porRel[c.relacion] ?? 0) + 1;
ok('4.3 generación de candidatos (municipio, 500 × 500 m)', C.candidatos.length > 0 && C.candidatos.every(c => c.cae.c >= 0 && c.capex.lo <= c.capex.c && c.capex.c <= c.capex.hi && (c.relacion !== 'incentivo' || (c.p_adopcion && c.costo_incentivo))),
  `${C.candidatos.length} candidatos en ${Math.round(tGen)} ms ${JSON.stringify(porOp)}; relación ${JSON.stringify(porRel)}; ${C.descartados.length} descartados; avisos: ${C.avisos.join(' | ')}`);

// ── Criterio 4b: ruido exacto en el corte real: E_f del modelo = recálculo por fachada dentro de 1e-6 ──
{
  const Rz = M.calcularRuido(corte, precios);
  const tramosCand = C.candidatos.filter(c => c.opcion_id.startsWith('zona30'));
  // selección determinista: uno de cada tres tramos, alternando las dos opciones
  const el = new Map(); const vistos = new Set(); let i = 0;
  for (const c of tramosCand) { if (vistos.has(c.objeto_id)) continue; vistos.add(c.objeto_id); if (i++ % 3 === 0) el.set(c.objeto_id, M.rhoOpcion(catalogo, precios, i % 2 ? 'zona30' : 'zona30+asfalto_silencioso')); }
  const rec = M.recalcularRuido(corte, precios, el); let maxRel = 0, maxDb = 0;
  for (const f of Rz.fachadas) for (const per of ['d', 'n']) {
    const m = M.energiaModelo(f, el, per), r = rec.get(f.id)[per === 'd' ? 'E_d' : 'E_n'];
    maxRel = Math.max(maxRel, Math.abs(m - r) / r); maxDb = Math.max(maxDb, Math.abs(M.dB(m) - M.dB(r)));
  }
  // la matriz de impacto da las mismas reducciones
  const G = M.geomSombra(corte, C.candidatos, catalogo, precios);
  const F = M.matrizImpacto(corte, C.candidatos, G, catalogo, precios, { horizontes: horiz, tasa: 0.055, tramos: [{ b: 0, desde: 0, anios: 4 }] });
  const candPorSeg = new Map(); for (const c of C.candidatos) if (el.has(c.objeto_id)) { const rhoC = M.rhoOpcion(catalogo, precios, c.opcion_id); if (Math.abs(rhoC - el.get(c.objeto_id)) < 1e-15) candPorSeg.set(c.id, c.objeto_id); }
  const base = new Map(F.matriz.base.filter(b => b.indicador === 'ruido_d').map(b => [b.receptor_id, b.valor]));
  const red = new Map(); for (const e of F.matriz.efecto) if (e.indicador === 'ruido_d' && candPorSeg.has(e.candidato_id)) red.set(e.receptor_id, (red.get(e.receptor_id) ?? 0) + e.valor.c);
  let maxMat = 0; for (const [fid, E0] of base) { const r = rec.get(fid).E_d; maxMat = Math.max(maxMat, Math.abs(E0 - (red.get(fid) ?? 0) - r) / r); }
  const sobre = { d: 0, n: 0 }; for (const f of Rz.fachadas) { if (f.E0_d > Rz.meta.E_d) sobre.d++; if (f.E0_n > Rz.meta.E_n) sobre.n++; }
  ok('16.4b ruido exacto en el corte real: E_f modelo = recálculo por fachada (≤ 1e-6)', Rz.fachadas.length > 0 && maxRel <= 1e-6 && maxMat <= 1e-6,
    `${Rz.fachadas.length} fachadas, ${el.size} tramos calmados; error relativo máximo ${maxRel.toExponential(2)} (${maxDb.toExponential(2)} dB); matriz (E⁰ − Σ efecto) vs recálculo ${maxMat.toExponential(2)}; método: ${Rz.metodo}; fachadas sobre la meta: Ld 65 → ${sobre.d}, Ln 55 → ${sobre.n}`);
  globalThis.__F = F;
}

// ── §15.1: medición de la sombra en el corte real ──
const F = globalThis.__F;
const S = F.sombra;
const tiempos = [];
for (let i = 0; i < 2; i++) { const t = performance.now(); M.calcularSombra(corte, M.geomSombra(corte, C.candidatos, catalogo, precios), precios, { horizontes: horiz, tasa: 0.055 }); tiempos.push(Math.round(performance.now() - t)); }
const Smz = M.calcularSombra(corte, M.geomSombra(corte, C.candidatos, catalogo, precios), precios, { horizontes: horiz, tasa: 0.055, agruparPorManzana: true });
const porBloque = {}; for (const g of S.grupos) porBloque[g.bloque] = (porBloque[g.bloque] ?? 0) + 1;
const nGeom = M.geomSombra(corte, C.candidatos, catalogo, precios).length;
const medicion = {
  corte: '500 × 500 m, centro (-70.6506, -33.4378), Santiago', corte_ms: Math.round(tCorte), candidatos: C.candidatos.length, candidatos_con_sombra: nGeom,
  receptores_vereda: S.n_receptores, pasos_solares: S.pasos.length, bloques: S.bloques.map(b => `${b.desde}-${b.hasta} (W=${b.W.toFixed(3)})`),
  pares_rt_libres: S.n_pares_libres, pares_rty_con_candidatos: S.n_pares_con_cands,
  grupos_cobertura: S.grupos.length, grupos_por_bloque: porBloque, grupos_con_manzana: Smz.grupos.length,
  compresion: +(S.n_pares_con_cands / Math.max(1, S.grupos.length)).toFixed(1),
  sombra_ms: S.ms, sombra_ms_repeticiones: tiempos, sombra_tiempos: S.tiempos, matriz_ms: F.ms,
  efectos: F.matriz.efecto.length, base: F.matriz.base.length,
};
ok('15.1 medición de sombra (500 × 500 m, Santiago centro)', S.grupos.length > 0, JSON.stringify(medicion));

// ── poda por dominancia ──
{
  const t = performance.now(); const Pd = M.podar(C.candidatos, F.matriz, F.grupos); const ms = Math.round(performance.now() - t);
  const porMot = {}; for (const p of Pd.podados) { const k = `${p.candidato_id.split(':').pop()} ${p.motivo}`; porMot[k] = (porMot[k] ?? 0) + 1; }
  // prueba sintética de la poda: la misma opción más cara y con el mismo efecto queda dominada
  const a = { ...C.candidatos[0], id: 'cand:X:a', objeto_id: 'X', opcion_id: 'a' }, b = { ...a, id: 'cand:X:b', opcion_id: 'b', capex: { lo: a.capex.lo + 1, c: a.capex.c + 1, hi: a.capex.hi + 1 } };
  const Ps = M.podar([a, b], { metodo_version: '', base: [], cobertura: [], efecto: [], perfil_anual: {} }, []);
  ok('4.3 poda por dominancia', Ps.podados.length === 1 && Ps.podados[0].candidato_id === 'cand:X:b',
    `sintética: ${JSON.stringify(Ps.podados)}; corte real: ${Pd.podados.length} podadas de ${C.candidatos.length} en ${ms} ms ${JSON.stringify(porMot)}`);
}

// ── EAE y CAE de control ──
{
  const r = 0.055, n = 10; const f1 = M.factorEAE(null, r, n, 0);
  const cae = M.cae(1000, 0, 10, r, 'vida_util'), cae2 = M.cae(1000, 0, 10, r, 10), cae3 = M.cae(1000, 0, 10, r, 5);
  ok('5.1 EAE y CAE de control', Math.abs(f1 - (1 + r)) < 1e-12 && Math.abs(cae - cae2) < 1e-9 && Math.abs(cae3 - (1000 - 500 / (1 + r) ** 5) * M.frc(r, 5)) < 1e-9,
    `EAE de un efecto constante sin demora = ${f1.toFixed(6)} (≈ (1+r) por convención "al inicio del año"); CAE(1000, 10 años) = ${cae.toFixed(2)}; con H_eval = 5 y valor residual lineal (500 al año 5) = ${cae3.toFixed(2)} (cerrado)`);
}

writeFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'fisica_resultado.json'), JSON.stringify({ fecha: new Date().toISOString(), resultados: res, medicion }, null, 1));
const fallas = res.filter(r => !r.cumple).length;
console.log(fallas ? `${fallas} FALLA(S)` : 'todo OK');
process.exit(fallas ? 1 : 0);
