// Generador sintético con la forma del MILP del doc 14 §8 (desechable).
// Geometría: cuadrícula de calles cada 100 m, veredas a ±7 m, receptores cada 2 m,
// sitios cada 10 m, sombras analíticas (prismas por slab, copas elípticas).

export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const D2R = Math.PI / 180;
function sunSteps(stepMin) {
  const lat = -33.45 * D2R, out = [];
  for (const decl of [-23.44, -20.0, -10.6]) {
    const d = decl * D2R;
    for (let h = 10; h <= 18.0001; h += stepMin / 60) {
      const H = 15 * (h - 13.7) * D2R;
      const sa = Math.sin(lat) * Math.sin(d) + Math.cos(lat) * Math.cos(d) * Math.cos(H);
      const alt = Math.asin(sa);
      if (alt < 20 * D2R) continue;
      // acimut desde el norte, sentido horario
      const az = Math.atan2(-Math.sin(H) * Math.cos(d), Math.cos(lat) * Math.sin(d) - Math.sin(lat) * Math.cos(d) * Math.cos(H));
      out.push({ alt, sx: Math.sin(az), sy: Math.cos(az), cot: 1 / Math.tan(alt), sinAlt: Math.sin(alt) });
    }
  }
  return out;
}

// ¿el segmento p → p + v toca el rectángulo [x0,x1]×[y0,y1]? (sombra de prisma = Minkowski)
function segRect(px, py, vx, vy, x0, y0, x1, y1) {
  let t0 = 0, t1 = 1;
  for (const [p, v, lo, hi] of [[px, vx, x0, x1], [py, vy, y0, y1]]) {
    if (Math.abs(v) < 1e-12) { if (p < lo || p > hi) return false; continue; }
    let a = (lo - p) / v, b = (hi - p) / v; if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return false;
  }
  return true;
}

export function generar(P) {
  const R = rng(P.seed ?? 1);
  const L = P.L, B = P.B, Y = P.Y, stepMin = P.stepMin ?? 30;
  const steps = sunSteps(stepMin); const T = steps.length;
  const nb = Math.round(L / 100);           // manzanas por lado
  const rate = 0.055;
  // ---- manzanas y edificios (un prisma por manzana, alturas variadas por mitad)
  const blocks = [];
  for (let i = 0; i < nb; i++) for (let j = 0; j < nb; j++) {
    const x0 = i * 100 + 9, y0 = j * 100 + 9, x1 = x0 + 82, y1 = y0 + 82;
    const halves = [[x0, y0, x0 + 41, y1, 6 + 24 * R() ** 2], [x0 + 41, y0, x1, y1, 6 + 24 * R() ** 2]];
    blocks.push({ id: blocks.length, i, j, x0, y0, x1, y1, halves, comuna: (i * 100 + 50 < L / 2) ? 0 : 1, prio: 1 + 0.5 * (0.1 + 0.3 * R()) });
  }
  const blockAt = (x, y) => { const i = Math.min(nb - 1, Math.max(0, Math.floor(x / 100))), j = Math.min(nb - 1, Math.max(0, Math.floor(y / 100))); return blocks[i * nb + j]; };
  // ---- veredas: por cada calle (x = k·100 o y = k·100) dos veredas a ±7 m
  const sidewalks = [];
  for (let k = 0; k <= nb; k++) for (const side of [-7, 7]) {
    const c = k * 100 + side; if (c < 0 || c > L) continue;
    sidewalks.push({ dir: 'v', c }); sidewalks.push({ dir: 'h', c });
  }
  const receptors = []; const sites = [];
  for (const sw of sidewalks) {
    for (let a = 1; a < L; a += 2) {
      const m = a % 100; if (m < 9 || m > 91) continue;       // fuera de cruces
      const [x, y] = sw.dir === 'v' ? [sw.c, a] : [a, sw.c];
      const blk = blockAt(sw.dir === 'v' ? x + (sw.c % 100 < 50 ? 1 : -1) * 3 : x, sw.dir === 'h' ? y + (sw.c % 100 < 50 ? 1 : -1) * 3 : y);
      receptors.push({ x, y, w: (0.5 + 1.5 * R()), blk: blk.id });
      if ((a - 1) % 10 === 4 && R() < 0.7) sites.push({ x, y, dir: sw.dir, blk: blk.id, comuna: blk.comuna, toldo: R() < 0.3, cable: R() < 0.3 });
    }
  }
  // índice espacial de receptores (celdas de 10 m)
  const cell = 10, grid = new Map();
  receptors.forEach((r, idx) => { const key = Math.floor(r.x / cell) * 100000 + Math.floor(r.y / cell); (grid.get(key) ?? grid.set(key, []).get(key)).push(idx); });
  const near = (x, y, rad) => { const out = []; const c0 = Math.floor((x - rad) / cell), c1 = Math.floor((x + rad) / cell), d0 = Math.floor((y - rad) / cell), d1 = Math.floor((y + rad) / cell); for (let a = c0; a <= c1; a++) for (let b = d0; b <= d1; b++) { const l = grid.get(a * 100000 + b); if (l) out.push(...l); } return out; };
  // ---- sombra base de edificios (exacta por slab)
  const NR = receptors.length;
  const baseShade = new Uint8Array(NR * T);
  receptors.forEach((r, ri) => {
    for (let t = 0; t < T; t++) {
      const s = steps[t];
      for (const blk of blocks) {
        if (Math.abs(blk.x0 + 41 - r.x) > 200 || Math.abs(blk.y0 + 41 - r.y) > 200) continue;
        for (const [x0, y0, x1, y1, h] of blk.halves) { const d = h * s.cot; if (segRect(r.x, r.y, s.sx * d, s.sy * d, x0, y0, x1, y1)) { baseShade[ri * T + t] = 1; break; } }
        if (baseShade[ri * T + t]) break;
      }
    }
  });
  // ---- bloques de años y pesos W_y
  const Teval = 25; const yb = Y === 1 ? [[1, 25]] : Y === 2 ? [[1, 8], [9, 25]] : [[1, 5], [6, 15], [16, 25]];
  const crf = rate * (1 + rate) ** Teval / ((1 + rate) ** Teval - 1);
  const W = yb.map(([a, b]) => { let s = 0; for (let yr = a; yr <= b; yr++) s += (1 + rate) ** -yr; return s * crf; });
  const trStart = Array.from({ length: B }, (_, b) => 4 * b);
  const logistic = age => age < 0 ? 0 : 1 / (1 + Math.exp(-(age - 6) / 1.8));

  // ---- columnas
  const cols = []; // {name, obj:{adapt, mitig}, capex, opex, comuna, objId, family, kind, b, v, ...}
  const objects = [];
  const addObj = () => objects.push([]) - 1;
  const U5000 = 348.8;
  // catálogo (M CLP)
  const OPT = {
    arbol_vereda: { tau: 0.2, rm: 3.5, r0: 0.6, z: 5.5, capex: 0.35, opex: 0.05, fam: 'arbolado' },
    arbol_porte_bajo: { tau: 0.2, rm: 2.0, r0: 0.5, z: 3.5, capex: 0.25, opex: 0.04, fam: 'arbolado' },
    toldo: { tau: 0, capex: 1.2, opex: 0.03, fam: 'toldos', life: 10 },
  };
  const covEntries = []; // por columna: lista de (rt·Y+y) cubiertos
  const siteCols = [];
  function addShadeCol(site, o, name, b, v, oid) {
    const opt = OPT[name]; const exec = trStart[b] + 1 + v; // variante x¹ corre 1 año
    const col = { name: `${name}_${site.i}_${b}_${v}`, kind: 'shade', opt: name, b, v, capex: opt.capex + (v ? 0.02 : 0), opex: opt.opex, comuna: site.comuna, obj: oid, fam: opt.fam, coef: 1 - opt.tau, mitig: 0, cov: [] };
    for (let y = 0; y < yb.length; y++) {
      const mid = (yb[y][0] + yb[y][1]) / 2;
      let rad, z;
      if (opt.life) { if (mid > exec + opt.life || mid < exec) continue; rad = null; }
      else { const g = logistic(mid - exec); if (g <= 0.01) continue; rad = opt.r0 + (opt.rm - opt.r0) * g; z = opt.z * (0.5 + 0.5 * g); }
      for (let t = 0; t < T; t++) {
        const s = steps[t];
        if (rad != null) {
          const off = z * s.cot, cx = site.x - s.sx * off, cy = site.y - s.sy * off, a = rad / s.sinAlt;
          for (const ri of near(cx, cy, a + 1)) {
            if (baseShade[ri * T + t]) continue;
            const r = receptors[ri]; const px = r.x - cx, py = r.y - cy;
            const u = px * s.sx + py * s.sy, w = -px * s.sy + py * s.sx;
            if ((u / a) ** 2 + (w / rad) ** 2 <= 1) col.cov.push((ri * T + t) * yb.length + y);
          }
        } else {
          const off = 3 * s.cot, cx = site.x - s.sx * off, cy = site.y - s.sy * off;
          const [hx, hy] = site.dir === 'v' ? [1, 1.5] : [1.5, 1];
          for (const ri of near(cx, cy, 3)) {
            if (baseShade[ri * T + t]) continue;
            const r = receptors[ri]; if (Math.abs(r.x - cx) <= hx && Math.abs(r.y - cy) <= hy) col.cov.push((ri * T + t) * yb.length + y);
          }
        }
      }
    }
    cols.push(col); objects[oid].push(cols.length - 1); return cols.length - 1;
  }
  // proyectos para 5.000 UTM: (comuna, familia)
  const famCap = new Map();
  const projKey = (c, f) => `${c}|${f}`;
  sites.forEach((s, i) => { s.i = i; for (const n of ['arbol_vereda', 'arbol_porte_bajo', ...(s.toldo ? ['toldo'] : [])]) { const k = projKey(s.comuna, OPT[n].fam); famCap.set(k, (famCap.get(k) ?? 0) + OPT[n].capex); } });
  // techos
  const roofs = [];
  for (const blk of blocks) for (let q = 0; q < 12; q++) roofs.push({ blk: blk.id, comuna: blk.comuna, kwp: 5 + 35 * R(), m2: 100 + 300 * R(), vuln: R() < 0.4 });
  for (const rf of roofs) famCap.set(projKey(rf.comuna, 'fv'), (famCap.get(projKey(rf.comuna, 'fv')) ?? 0) + rf.kwp * 1.0);
  const dual = new Set([...famCap].filter(([, v]) => P.utm && v > U5000).map(([k]) => k));
  const variants = (c, f) => dual.has(projKey(c, f)) ? [0, 1] : [0];

  const precedence = []; // [cableCol[], treeCol]
  sites.forEach(s => {
    const oid = addObj(); const treeCols = [];
    for (let b = 0; b < B; b++) for (const n of ['arbol_vereda', 'arbol_porte_bajo', ...(s.toldo ? ['toldo'] : [])]) for (const v of variants(s.comuna, OPT[n].fam)) {
      const ci = addShadeCol(s, null, n, b, v, oid); if (n !== 'toldo') treeCols.push(ci);
    }
    if (s.cable) {
      const coid = addObj(); const cab = [];
      for (let b = 0; b < B; b++) { cols.push({ name: `cable_${s.i}_${b}`, kind: 'cable', b, v: 0, capex: 0.4, opex: 0, comuna: s.comuna, obj: coid, fam: 'cables', mitig: 0, cov: [] }); objects[coid].push(cols.length - 1); cab.push(cols.length - 1); }
      for (const tc of treeCols) precedence.push([cab.filter(ci => cols[ci].b <= cols[tc].b), tc]);
    }
  });
  const disc = b => (1 + rate) ** -trStart[b];
  roofs.forEach((rf, i) => {
    const oid = addObj();
    for (let b = 0; b < B; b++) for (const [n, fv, tf] of [['fv', 1, 0], ['techo_frio', 0, 1], ['fv_tf', 1, 1]]) for (const v of (fv ? variants(rf.comuna, 'fv') : [0])) {
      cols.push({ name: `${n}_${i}_${b}_${v}`, kind: 'roof', b, v, capex: fv * rf.kwp * 1.0 + tf * rf.m2 * 0.015 + (v ? 0.5 : 0), opex: 0, comuna: rf.comuna, obj: oid, fam: fv ? 'fv' : 'techos', mitig: fv * rf.kwp * 1400 * 124.8 / 1e6 * disc(b) * (v ? 1 / (1 + rate) : 1), coolm2: tf && rf.vuln ? rf.m2 : 0, cov: [] });
      objects[oid].push(cols.length - 1);
    }
  });
  // tramos (segmentos de 100 m) y fachadas
  const tramos = [];
  for (let k = 0; k <= nb; k++) for (let m = 0; m < nb; m++) {
    tramos.push({ x: k * 100, y: m * 100 + 50, em: 0.5 + R(), comuna: (k * 100 < L / 2) ? 0 : 1 });
    tramos.push({ x: m * 100 + 50, y: k * 100, em: 0.5 + R(), comuna: (m * 100 + 50 < L / 2) ? 0 : 1 });
  }
  const tramoCols = tramos.map((tr, i) => {
    const oid = addObj(); const out = [];
    for (let b = 0; b < B; b++) for (const [n, dB, cap] of [['zona30', 2, 8], ['zona30_asf', 3, 38]]) {
      cols.push({ name: `${n}_${i}_${b}`, kind: 'tramo', b, v: 0, capex: cap, opex: 0.1, comuna: tr.comuna, obj: oid, fam: 'calma', mitig: 0, rho: 10 ** (-dB / 10), cov: [] });
      objects[oid].push(cols.length - 1); out.push(cols.length - 1);
    }
    return out;
  });
  const facades = [];
  for (const blk of blocks) for (let q = 0; q < 12; q++) {
    const side = q % 4, pos = 9 + 82 * R();
    const [x, y] = side === 0 ? [blk.x0 + pos - 9, blk.y0] : side === 1 ? [blk.x0 + pos - 9, blk.y1] : side === 2 ? [blk.x0, blk.y0 + pos - 9] : [blk.x1, blk.y0 + pos - 9];
    const Ld = 60 + 12 * R();
    facades.push({ x, y, Ld, Ln: Ld - 8, res: 10 + 70 * R() });
  }
  // luminarias, parking
  const lums = []; for (let k = 0; k < sites.length; k += 3) lums.push(sites[k]);
  lums.forEach((s, i) => { const oid = addObj(); for (let b = 0; b < B; b++) { cols.push({ name: `led_${i}_${b}`, kind: 'led', b, v: 0, capex: 0.6, opex: 0, comuna: s.comuna, obj: oid, fam: 'led', mitig: 0.15 * 4100 * 0.55 * 124.8 / 1e6 * disc(b), cov: [] }); objects[oid].push(cols.length - 1); } });
  const parks = blocks.filter((_, i) => i % 4 === 0);
  parks.forEach((blk, i) => { const oid = addObj(); for (let b = 0; b < B; b++) { cols.push({ name: `plaza_${i}_${b}`, kind: 'plaza', b, v: 0, capex: 60, opex: 3, comuna: blk.comuna, obj: oid, fam: 'plaza', mitig: 0, m2: 1200, cov: [] }); objects[oid].push(cols.length - 1); } });

  // ---- agrupación de cobertura: clave = (manzana, conjunto de columnas) → peso
  const byCell = new Map();
  cols.forEach((c, ci) => { for (const e of c.cov) (byCell.get(e) ?? byCell.set(e, []).get(e)).push(ci); });
  const groups = new Map(); let rawPairs = byCell.size;
  for (const [e, list] of byCell) {
    const y = e % yb.length, rt = (e - y) / yb.length, ri = Math.floor(rt / T);
    const r = receptors[ri]; const blk = blocks[r.blk];
    list.sort((a, b) => a - b);
    const key = `${y}|${r.blk}|${list.join(',')}`;
    const wAdapt = W[y] * r.w * blk.prio * stepMin / 60, wEq = W[y] * r.w * stepMin / 60;
    const g = groups.get(key); if (g) { g.wa += wAdapt; g.we += wEq; } else groups.set(key, { cols: list, wa: wAdapt, we: wEq, blk: r.blk });
  }
  return { P, steps: T, receptors: NR, sites: sites.length, roofs: roofs.length, tramos: tramos.length, facades, tramosArr: tramos, tramoCols, lums: lums.length, parks: parks.length, cols, objects, precedence, groups: [...groups.values()], rawPairs, blocks, dual: [...dual], U5000, famCap, B, yb };
}
