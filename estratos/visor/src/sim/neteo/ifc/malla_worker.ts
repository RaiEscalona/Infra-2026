// NETEO · R2 (BIM): código del Worker que arma la GEOMETRÍA REAL de un IFC (muros, losas, ventanas, cubierta) para Three.js.
// Mismo patrón que cargar.ts: el código va como texto y se levanta con un Blob URL (sin tocar la config de Vite); web-ifc@0.0.81
// local (public/vendor) con respaldo en CDN. Salida: lotes fusionados por material (BufferGeometry indexada) + instancias para
// geometrías repetidas (≥ 3 colocaciones) + anclajes (caras exteriores de muros, losa de cubierta). Todo en metros, Y arriba,
// origen en el centro de la caja en planta y en la cota más baja (x = X del IFC, z = −Y del IFC, como web-ifc).
export const MALLA_WORKER_SRC = (base: string, local: string) => `
let api = null, W = null, tWasm = 0;
async function iniciar() {
  if (api) return;
  const t = performance.now();
  let b = '${local}';
  try { W = await import(b + 'web-ifc-api.js'); } catch (e) { b = '${base}'; W = await import(b + 'web-ifc-api.js'); }
  api = new W.IfcAPI();
  api.SetWasmPath(b, true);
  await api.Init(undefined, true);
  tWasm = performance.now() - t;
}
const val = (x) => (x && typeof x === 'object' && 'value' in x ? x.value : x);
function cascoConvexo(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const inf = [], sup = [];
  for (const q of p) { while (inf.length >= 2 && cr(inf[inf.length - 2], inf[inf.length - 1], q) <= 0) inf.pop(); inf.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (sup.length >= 2 && cr(sup[sup.length - 2], sup[sup.length - 1], q) <= 0) sup.pop(); sup.push(q); }
  sup.pop(); inf.pop(); return inf.concat(sup);
}
function distBorde(p, poli) {
  let d = Infinity;
  for (let i = 0; i < poli.length; i++) {
    const a = poli[i], b = poli[(i + 1) % poli.length];
    const ux = b[0] - a[0], uy = b[1] - a[1], l2 = ux * ux + uy * uy;
    const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * ux + (p[1] - a[1]) * uy) / l2)) : 0;
    d = Math.min(d, Math.hypot(p[0] - a[0] - t * ux, p[1] - a[1] - t * uy));
  }
  return d;
}
const r3 = (x) => Math.round(x * 1000) / 1000;
function mallar(datos, archivo) {
  const t0 = performance.now();
  const m = api.OpenModel(new Uint8Array(datos), { COORDINATE_TO_ORIGIN: false });
  const tAbrir = performance.now();
  const ids = (t) => { if (t == null) return []; const v = api.GetLineIDsWithType(m, t, true); const o = []; for (let i = 0; i < v.size(); i++) o.push(v.get(i)); return o; };
  const L = (id) => api.GetLine(m, id);
  // Unidad del proyecto (misma regla que cargar.ts)
  let escala = 1, nombreU = 'metro';
  for (const pid of ids(W.IFCPROJECT)) {
    const ua = val(L(pid).UnitsInContext); if (!ua) continue;
    for (const ref of L(ua).Units ?? []) {
      const u = L(val(ref)); if (val(u.UnitType) !== 'LENGTHUNIT') continue;
      if (u.type === W.IFCSIUNIT) { const p = val(u.Prefix); escala = { MILLI: 1e-3, CENTI: 1e-2, DECI: 1e-1, KILO: 1e3 }[p] ?? 1; nombreU = p ? String(p).toLowerCase() + 'metro' : 'metro'; }
      else if (/foot|feet/i.test(val(u.Name))) { escala = 0.3048; nombreU = 'pie'; }
      else if (/inch/i.test(val(u.Name))) { escala = 0.0254; nombreU = 'pulgada'; }
    }
  }
  // Hijas de IfcRoof (cubierta) por IfcRelAggregates
  const hijaDeTecho = new Set();
  for (const id of ids(W.IFCRELAGGREGATES)) {
    const r = L(id); const pa = val(r.RelatingObject);
    if (api.GetLineType(m, pa) === W.IFCROOF) for (const e of r.RelatedObjects ?? []) hijaDeTecho.add(val(e));
  }
  const TIPO = new Map([[W.IFCWALL, 'muro'], [W.IFCWALLSTANDARDCASE, 'muro'], [W.IFCSLAB, 'losa'], [W.IFCROOF, 'cubierta'],
    [W.IFCWINDOW, 'ventana'], [W.IFCPLATE, 'ventana'], [W.IFCCURTAINWALL, 'ventana'], [W.IFCDOOR, 'puerta']].filter(([k]) => k != null));
  const OMITIR = new Set([W.IFCSPACE, W.IFCOPENINGELEMENT, W.IFCSPATIALZONE, W.IFCANNOTATION].filter((x) => x != null));
  const geos = new Map(), plac = [], elems = new Map(), plDe = new Map();
  let omitidos = 0;
  api.StreamAllMeshes(m, (mesh) => {
    const eid = mesh.expressID; const t = api.GetLineType(m, eid);
    if (OMITIR.has(t)) return;
    let el = elems.get(eid);
    if (!el) {
      const l = L(eid);
      // proxies de georreferencia (marcadores a decenas de metros del edificio) no son construcción
      if (t === W.IFCBUILDINGELEMENTPROXY && /geo.?ref|survey|origin/i.test(String(val(l.Name) ?? ''))) { omitidos++; return; }
      let tipo = TIPO.get(t) ?? 'otro';
      if (tipo === 'losa' && val(l.PredefinedType) === 'ROOF') tipo = 'cubierta';
      if (hijaDeTecho.has(eid)) tipo = 'cubierta';
      el = { expressId: eid, guid: val(l.GlobalId) ?? ('sin-guid-' + eid), ifcTipo: api.GetNameFromTypeCode(t), tipo, partes: [] };
      elems.set(eid, el);
    }
    const n = mesh.geometries.size();
    for (let i = 0; i < n; i++) {
      const pg = mesh.geometries.get(i); const gid = pg.geometryExpressID;
      if (!geos.has(gid)) {
        const g = api.GetGeometry(m, gid);
        const v = new Float32Array(api.GetVertexArray(g.GetVertexData(), g.GetVertexDataSize()));
        const ix = new Uint32Array(api.GetIndexArray(g.GetIndexData(), g.GetIndexDataSize()));
        g.delete();
        let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
        for (let k = 0; k < v.length; k += 6) for (let c = 0; c < 3; c++) { if (v[k + c] < mn[c]) mn[c] = v[k + c]; if (v[k + c] > mx[c]) mx[c] = v[k + c]; }
        geos.set(gid, { v, i: ix, mn, mx });
      }
      const c = pg.color; const f = Array.from(pg.flatTransformation);
      const pl = { el, gid, c: [c.x, c.y, c.z, c.w], f }; plac.push(pl);
      let q = plDe.get(el); if (!q) plDe.set(el, q = []); q.push(pl);
    }
  });
  const esquema = api.GetModelSchema(m);
  api.CloseModel(m);
  const tGeo = performance.now();
  const ap = (f, x, y, z) => [f[0] * x + f[4] * y + f[8] * z + f[12], f[1] * x + f[5] * y + f[9] * z + f[13], f[2] * x + f[6] * y + f[10] * z + f[14]];
  // Caja (unidades crudas) de lo construido; si no hay tipos reconocidos, de todo.
  const caja = (filtro) => {
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (const p of plac) { if (!filtro(p)) continue; const g = geos.get(p.gid); if (!g.v.length) continue;
      for (let b = 0; b < 8; b++) { const q = ap(p.f, b & 1 ? g.mx[0] : g.mn[0], b & 2 ? g.mx[1] : g.mn[1], b & 4 ? g.mx[2] : g.mn[2]);
        for (let c = 0; c < 3; c++) { if (q[c] < mn[c]) mn[c] = q[c]; if (q[c] > mx[c]) mx[c] = q[c]; } } }
    return { mn, mx };
  };
  let cj = caja((p) => p.el.tipo !== 'otro');
  if (!Number.isFinite(cj.mn[0])) cj = caja(() => true);
  // web-ifc ya entrega metros en la mayoría de los casos; si la caja es enorme y la unidad es menor al metro, se escala.
  const ext = Math.max(cj.mx[0] - cj.mn[0], cj.mx[1] - cj.mn[1], cj.mx[2] - cj.mn[2]);
  const s = escala < 1 && ext > 1500 ? escala : 1;
  const O = [(cj.mn[0] + cj.mx[0]) / 2, cj.mn[1], (cj.mn[2] + cj.mx[2]) / 2];
  // Agrupar colocaciones por geometría+material para decidir instancias
  const claveMat = (p) => { const a = p.c[3] < 0.99 ? Math.round(p.c[3] * 20) / 20 : 1;
    const tipo = a < 1 && (p.el.tipo === 'otro' || p.el.tipo === 'muro') ? 'ventana' : p.el.tipo;
    return { clave: [Math.round(p.c[0] * 31), Math.round(p.c[1] * 31), Math.round(p.c[2] * 31), a, tipo].join('|'), tipo, color: [p.c[0], p.c[1], p.c[2], a] }; };
  const porGeo = new Map();
  for (const p of plac) { const k = claveMat(p); p.mat = k; const kk = p.gid + '#' + k.clave; let a = porGeo.get(kk); if (!a) porGeo.set(kk, a = []); a.push(p); }
  const det3 = (f) => f[0] * (f[5] * f[10] - f[6] * f[9]) - f[4] * (f[1] * f[10] - f[2] * f[9]) + f[8] * (f[1] * f[6] - f[2] * f[5]);
  const lotes = [], loteDe = new Map(), insts = [];
  let tri = 0;
  for (const [kk, ps] of porGeo) {
    const g = geos.get(ps[0].gid); if (!g.i.length) continue;
    const distintas = new Set(ps.map((p) => p.f.map((x) => Math.round(x * 1000)).join(','))).size;
    if (ps.length >= 3 && distintas >= 3) {
      const nv = g.v.length / 6, pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3);
      for (let k = 0; k < nv; k++) { for (let c = 0; c < 3; c++) { pos[k * 3 + c] = g.v[k * 6 + c] * s; nor[k * 3 + c] = g.v[k * 6 + 3 + c]; } }
      const mats = new Float32Array(ps.length * 16);
      ps.forEach((p, j) => { const f = p.f.slice(); f[12] = (f[12] - O[0]) * s; f[13] = (f[13] - O[1]) * s; f[14] = (f[14] - O[2]) * s; mats.set(f, j * 16);
        p.el.partes.push({ inst: insts.length, indice: j }); });
      insts.push({ clave: ps[0].mat.clave, tipo: ps[0].mat.tipo, color: ps[0].mat.color, pos, nor, idx: g.i.slice(), matrices: mats, n: ps.length });
      tri += (g.i.length / 3) * ps.length;
      continue;
    }
    for (const p of ps) {
      let li = loteDe.get(p.mat.clave);
      if (li == null) { li = lotes.length; loteDe.set(p.mat.clave, li); lotes.push({ clave: p.mat.clave, tipo: p.mat.tipo, color: p.mat.color, pos: [], nor: [], idx: [], nv: 0 }); }
      const L2 = lotes[li], f = p.f, base = L2.nv, inicio = L2.idx.length;
      for (let k = 0; k < g.v.length; k += 6) {
        const q = ap(f, g.v[k], g.v[k + 1], g.v[k + 2]);
        L2.pos.push((q[0] - O[0]) * s, (q[1] - O[1]) * s, (q[2] - O[2]) * s);
        const nx = f[0] * g.v[k + 3] + f[4] * g.v[k + 4] + f[8] * g.v[k + 5], ny = f[1] * g.v[k + 3] + f[5] * g.v[k + 4] + f[9] * g.v[k + 5], nz = f[2] * g.v[k + 3] + f[6] * g.v[k + 4] + f[10] * g.v[k + 5];
        const ln = Math.hypot(nx, ny, nz) || 1; L2.nor.push(nx / ln, ny / ln, nz / ln);
      }
      const espejo = det3(f) < 0;
      for (let k = 0; k < g.i.length; k += 3) {
        if (espejo) L2.idx.push(base + g.i[k], base + g.i[k + 2], base + g.i[k + 1]);
        else L2.idx.push(base + g.i[k], base + g.i[k + 1], base + g.i[k + 2]);
      }
      L2.nv += g.v.length / 6; tri += g.i.length / 3;
      p.el.partes.push({ lote: li, inicio, cuenta: g.i.length });
    }
  }
  const lotesOut = lotes.map((l) => ({ clave: l.clave, tipo: l.tipo, color: l.color, pos: new Float32Array(l.pos), nor: new Float32Array(l.nor), idx: new Uint32Array(l.idx) }));
  // ---------- Anclajes ----------
  const tris = (el, fn) => {   // recorre los triángulos del elemento en el marco local (m)
    for (const p of plDe.get(el) ?? []) { const g = geos.get(p.gid);
      const V = []; for (let k = 0; k < g.v.length; k += 6) { const q = ap(p.f, g.v[k], g.v[k + 1], g.v[k + 2]); V.push([(q[0] - O[0]) * s, (q[1] - O[1]) * s, (q[2] - O[2]) * s]); }
      for (let k = 0; k < g.i.length; k += 3) fn(V[g.i[k]], V[g.i[k + 1]], V[g.i[k + 2]]); }
  };
  const lista = [...elems.values()];
  const muros = lista.filter((e) => e.tipo === 'muro');
  const planta = [];
  for (const e of lista) if (e.tipo === 'muro' || e.tipo === 'losa' || e.tipo === 'cubierta' || e.tipo === 'ventana') tris(e, (a, b, c) => { planta.push([a[0], a[2]], [b[0], b[2]], [c[0], c[2]]); });
  const hull = cascoConvexo(planta);
  const centro = hull.length ? [hull.reduce((x, q) => x + q[0], 0) / hull.length, hull.reduce((x, q) => x + q[1], 0) / hull.length] : [0, 0];
  const fachadas = [];
  const TOL = 1.2;
  for (const e of muros) {
    const bins = new Map();
    tris(e, (a, b, c) => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const ar = Math.hypot(nx, ny, nz) / 2; if (ar < 1e-6) return;
      nx /= 2 * ar; ny /= 2 * ar; nz /= 2 * ar; if (Math.abs(ny) > 0.3) return;
      const ang = ((Math.round(Math.atan2(nz, nx) * 180 / Math.PI / 4) % 90) + 90) % 90;
      let B = bins.get(ang); if (!B) bins.set(ang, B = { area: 0, n: [0, 0], pts: [] });
      B.area += ar; B.n[0] += nx * ar; B.n[1] += nz * ar; B.pts.push(a, b, c);
    });
    const maxA = Math.max(0, ...[...bins.values()].map((B) => B.area));
    for (const B of bins.values()) {
      if (B.area < 0.5 || B.area < 0.3 * maxA) continue;
      const ln = Math.hypot(B.n[0], B.n[1]); if (ln < 1e-6) continue;
      const n = [B.n[0] / ln, B.n[1] / ln], t = [-n[1], n[0]];
      let d = 0, tmin = Infinity, tmax = -Infinity, ymin = Infinity, ymax = -Infinity;
      for (const q of B.pts) { d += q[0] * n[0] + q[2] * n[1]; const tt = q[0] * t[0] + q[2] * t[1]; if (tt < tmin) tmin = tt; if (tt > tmax) tmax = tt; if (q[1] < ymin) ymin = q[1]; if (q[1] > ymax) ymax = q[1]; }
      d /= B.pts.length; const tm = (tmin + tmax) / 2;
      const cx = n[0] * d + t[0] * tm, cz = n[1] * d + t[1] * tm;
      if ((cx - centro[0]) * n[0] + (cz - centro[1]) * n[1] <= 0) continue;              // mira hacia adentro
      if (hull.length >= 3 && distBorde([cx, cz], hull) > TOL) continue;                // cara interior (lejos del borde del edificio)
      fachadas.push({ expressId: e.expressId, guid: e.guid, punto: [r3(cx), r3((ymin + ymax) / 2), r3(cz)], normal: [r3(n[0]), 0, r3(n[1])], ancho: r3(tmax - tmin), alto: r3(ymax - ymin) });
    }
  }
  // Cubierta: losas ROOF o hijas de IfcRoof; si no hay, la(s) losa(s) más alta(s).
  let cand = lista.filter((e) => e.tipo === 'cubierta');
  if (!cand.length) {
    const tope = new Map(); for (const e of lista) if (e.tipo === 'losa') { let y = -Infinity; tris(e, (a, b, c) => { y = Math.max(y, a[1], b[1], c[1]); }); tope.set(e, y); }
    const ymax = Math.max(-Infinity, ...tope.values()); const alto = (cj.mx[1] - cj.mn[1]) * s;
    // solo si esa losa está arriba (≥ 60 % de la altura): si no, es un piso y el edificio no tiene cubierta modelada
    cand = ymax >= 0.6 * alto ? [...tope].filter(([, y]) => y > ymax - 0.3).map(([e]) => e) : [];
  }
  const techos = [];
  for (const e of cand) {
    const pts = [], sup = []; let cota = -Infinity, sn = 0, sa = 0;
    tris(e, (a, b, c) => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-9) return;
      if (ny / l < 0.5) return;
      const ox = nx / l * 0.05, oy = ny / l * 0.05, oz = nz / l * 0.05;
      for (const q of [a, b, c]) sup.push(r3(q[0] + ox), r3(q[1] + oy), r3(q[2] + oz));
      pts.push([a[0], a[2]], [b[0], b[2]], [c[0], c[2]]); cota = Math.max(cota, a[1], b[1], c[1]); sn += ny / l * l / 2; sa += l / 2;
    });
    if (pts.length < 3) continue;
    const h = cascoConvexo(pts);
    techos.push({ expressId: e.expressId, guid: e.guid, ifcTipo: e.ifcTipo, poligono: h.map((q) => [r3(q[0]), r3(q[1])]), cota: r3(cota), pendiente_grados: r3(Math.acos(Math.min(1, sn / (sa || 1))) * 180 / Math.PI), area_m2: r3(sa), superficie: sup });
  }
  const tFin = performance.now();
  return {
    archivo, esquema, unidad: nombreU, escalaUnidad: escala, escalaAplicada: s,
    origenIfc: [O[0] * s, O[1] * s, O[2] * s], centroPlanta: [O[0] * s, -O[2] * s], nivel: O[1] * s,
    caja: { min: [(cj.mn[0] - O[0]) * s, 0, (cj.mn[2] - O[2]) * s], max: [(cj.mx[0] - O[0]) * s, (cj.mx[1] - O[1]) * s, (cj.mx[2] - O[2]) * s] },
    lotes: lotesOut, instancias: insts, elementos: lista,
    anclajes: { fachadas, techos, centro, huella: hull.map((q) => [r3(q[0]), r3(q[1])]) },
    triangulos: tri, omitidos,
    ms: { wasm: r3(tWasm), abrir: r3(tAbrir - t0), geometria: r3(tGeo - tAbrir), armar: r3(tFin - tGeo), worker: r3(tFin - t0), total: 0 },
  };
}
self.onmessage = async (ev) => {
  const { id, tipo, datos, archivo } = ev.data;
  try {
    await iniciar();
    if (tipo === 'iniciar') return self.postMessage({ id, ok: true });
    const r = mallar(datos, archivo); tWasm = 0;
    const tr = [];
    for (const l of r.lotes) tr.push(l.pos.buffer, l.nor.buffer, l.idx.buffer);
    for (const l of r.instancias) tr.push(l.pos.buffer, l.nor.buffer, l.idx.buffer, l.matrices.buffer);
    self.postMessage({ id, ok: true, malla: r }, tr);
  } catch (e) { self.postMessage({ id, ok: false, error: String(e && e.message || e) }); }
};
`;
