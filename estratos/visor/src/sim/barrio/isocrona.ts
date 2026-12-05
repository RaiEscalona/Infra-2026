// Isócrona a pie sobre la red vial real (Overture), calculada en el navegador.
// Teselas generadas por scripts/sim/barrio/02_red_peatonal.py en data/sim/barrio/web/red/.
// Supuesto: velocidad de caminata 1,25 m/s (rango típico de 1,2 a 1,4 m/s en peatones adultos).

type Tesela = { o: [number, number]; n: number[]; e: number[] };

const ESCALA = 1e5; // enteros de 1e-5 grados
const TESELA = 1000; // 0,01 grados en enteros
const MARGEN_M = 250;
const SECTORES = 90;
const M_LAT = 110574;
const M_LON0 = 111320;

// Grafo global que crece a medida que se cargan teselas.
const idx = new Map<number, number>(); // clave global -> nodo
const nx: number[] = []; // enteros 1e-5 grados
const ny: number[] = [];
const ady: number[][] = []; // por nodo: índices de arco
const ea: number[] = [];
const eb: number[] = [];
const el: number[] = []; // metros
const teselas = new Map<string, Promise<boolean>>();

const clave = (x: number, y: number): number => (x + 18_000_000) * 36_000_000 + (y + 9_000_000);

function nodo(x: number, y: number): number {
  const k = clave(x, y);
  let i = idx.get(k);
  if (i === undefined) {
    i = nx.length;
    idx.set(k, i);
    nx.push(x);
    ny.push(y);
    ady.push([]);
  }
  return i;
}

function agregar(t: Tesela, ix: number, iy: number): void {
  const [ox, oy] = t.o;
  const n = t.n;
  const loc = new Int32Array(n.length / 2);
  const kmin = new Float64Array(n.length / 2);
  for (let j = 0; j < loc.length; j++) {
    const x = ox + n[2 * j];
    const y = oy + n[2 * j + 1];
    loc[j] = nodo(x, y);
    kmin[j] = clave(x, y);
  }
  const e = t.e;
  for (let j = 0; j < e.length; j += 3) {
    const la = e[j];
    const lb = e[j + 1];
    // Arco entre teselas: se cuenta solo en la tesela del extremo de menor clave.
    const m = kmin[la] < kmin[lb] ? la : lb;
    const mx = ox + n[2 * m];
    const my = oy + n[2 * m + 1];
    if (Math.floor(mx / TESELA) !== ix || Math.floor(my / TESELA) !== iy) continue;
    const a = loc[la];
    const b = loc[lb];
    const id = ea.length;
    ea.push(a);
    eb.push(b);
    el.push(e[j + 2] / 10);
    ady[a].push(id);
    ady[b].push(id);
  }
}

function cargar(url: (ruta: string) => string, ix: number, iy: number): Promise<boolean> {
  const k = `${ix}_${iy}`;
  let p = teselas.get(k);
  if (!p) {
    p = fetch(url(`sim/barrio/web/red/${k}.json`))
      .then(async (r) => {
        if (!r.ok) return false; // tesela sin red (fuera de la zona o vacía)
        agregar((await r.json()) as Tesela, ix, iy);
        return true;
      })
      .catch(() => false);
    teselas.set(k, p);
  }
  return p;
}

// Heap binario mínimo sobre (distancia, nodo) con borrado perezoso.
class Heap {
  d: number[] = [];
  v: number[] = [];
  get size(): number {
    return this.d.length;
  }
  push(d: number, v: number): void {
    const D = this.d;
    const V = this.v;
    let i = D.length;
    D.push(d);
    V.push(v);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (D[p] <= d) break;
      D[i] = D[p];
      V[i] = V[p];
      i = p;
    }
    D[i] = d;
    V[i] = v;
  }
  pop(): [number, number] {
    const D = this.d;
    const V = this.v;
    const rd = D[0];
    const rv = V[0];
    const ld = D.pop() as number;
    const lv = V.pop() as number;
    const n = D.length;
    if (n > 0) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && D[c + 1] < D[c]) c++;
        if (D[c] >= ld) break;
        D[i] = D[c];
        V[i] = V[c];
        i = c;
      }
      D[i] = ld;
      V[i] = lv;
    }
    return [rd, rv];
  }
}

export async function isocrona(
  url: (ruta: string) => string,
  lon: number,
  lat: number,
  minutos = 10,
  vel_m_s = 1.25,
): Promise<{
  borde: GeoJSON.Feature<GeoJSON.Polygon>;
  tramos: GeoJSON.Feature<GeoJSON.MultiLineString>;
  metros: number;
  nodos: number;
} | null> {
  const B = minutos * 60 * vel_m_s;
  const R = B + MARGEN_M;
  const mLon = M_LON0 * Math.cos((lat * Math.PI) / 180);
  const x0 = Math.floor(((lon - R / mLon) * ESCALA) / TESELA);
  const x1 = Math.floor(((lon + R / mLon) * ESCALA) / TESELA);
  const y0 = Math.floor(((lat - R / M_LAT) * ESCALA) / TESELA);
  const y1 = Math.floor(((lat + R / M_LAT) * ESCALA) / TESELA);
  const pend: Promise<boolean>[] = [];
  for (let ix = x0; ix <= x1; ix++) for (let iy = y0; iy <= y1; iy++) pend.push(cargar(url, ix, iy));
  await Promise.all(pend);

  // Metros locales respecto al punto de origen.
  const px = (i: number): number => (nx[i] / ESCALA - lon) * mLon;
  const py = (i: number): number => (ny[i] / ESCALA - lat) * M_LAT;

  // Enganche: nodo con arcos más cercano dentro del radio de carga.
  let ini = -1;
  let dmin = Infinity;
  const cx = lon * ESCALA;
  const cy = lat * ESCALA;
  const lim = (R / M_LAT) * ESCALA;
  for (let i = 0; i < nx.length; i++) {
    const dx = nx[i] - cx;
    const dy = ny[i] - cy;
    if (dx > lim || dx < -lim || dy > lim || dy < -lim || ady[i].length === 0) continue;
    const d = Math.hypot(px(i), py(i));
    if (d < dmin) {
      dmin = d;
      ini = i;
    }
  }
  if (ini < 0 || dmin >= B) return null;

  // Dijkstra acotado por el presupuesto en metros.
  const dist = new Map<number, number>();
  const heap = new Heap();
  dist.set(ini, dmin);
  heap.push(dmin, ini);
  const fijos: number[] = [];
  const hecho = new Set<number>();
  while (heap.size > 0) {
    const [d, u] = heap.pop();
    if (hecho.has(u)) continue;
    hecho.add(u);
    fijos.push(u);
    for (const e of ady[u]) {
      const v = ea[e] === u ? eb[e] : ea[e];
      const nd = d + el[e];
      if (nd > B) continue;
      const dv = dist.get(v);
      if (dv === undefined || nd < dv) {
        dist.set(v, nd);
        heap.push(nd, v);
      }
    }
  }

  // Arcos alcanzados (completos o parciales) y puntos extremos para el borde.
  const lineas: [number, number][][] = [];
  const radio = new Float64Array(SECTORES);
  const punto = (x: number, y: number): void => {
    let s = Math.floor(((Math.atan2(y, x) + Math.PI) / (2 * Math.PI)) * SECTORES);
    if (s >= SECTORES) s = 0;
    const r = Math.hypot(x, y);
    if (r > radio[s]) radio[s] = r;
  };
  const ll = (i: number): [number, number] => [nx[i] / ESCALA, ny[i] / ESCALA];
  const parcial = (desde: number, hacia: number, f: number): [number, number] => {
    const x = nx[desde] + (nx[hacia] - nx[desde]) * f;
    const y = ny[desde] + (ny[hacia] - ny[desde]) * f;
    punto((x / ESCALA - lon) * mLon, (y / ESCALA - lat) * M_LAT);
    return [x / ESCALA, y / ESCALA];
  };
  let metros = 0;
  const vistos = new Set<number>();
  for (const u of fijos) {
    punto(px(u), py(u));
    for (const e of ady[u]) {
      if (vistos.has(e)) continue;
      vistos.add(e);
      const a = ea[e];
      const b = eb[e];
      const L = el[e];
      const da = dist.get(a) ?? Infinity;
      const db = dist.get(b) ?? Infinity;
      if (da + L <= B || db + L <= B) {
        lineas.push([ll(a), ll(b)]);
        metros += L;
        continue;
      }
      // Avance parcial desde cada extremo alcanzado, sin solaparse.
      const ra = da <= B ? B - da : 0;
      const rb = db <= B ? B - db : 0;
      const fa = Math.min(ra / L, 1);
      const fb = Math.min(rb / L, 1 - fa);
      if (fa > 0) lineas.push([ll(a), parcial(a, b, fa)]);
      if (fb > 0) lineas.push([ll(b), parcial(b, a, fb)]);
      metros += (fa + fb) * L;
    }
  }

  // Sectores vacíos: interpola entre vecinos con dato; luego suaviza (ventana circular 5).
  const conDato: number[] = [];
  for (let s = 0; s < SECTORES; s++) if (radio[s] > 0) conDato.push(s);
  if (conDato.length === 0) return null;
  const r0 = Float64Array.from(radio);
  for (let s = 0; s < SECTORES; s++) {
    if (r0[s] > 0) continue;
    let pa = s;
    let na = s;
    let ka = 0;
    let kb = 0;
    while (radio[pa] <= 0 && ka < SECTORES) { pa = (pa - 1 + SECTORES) % SECTORES; ka++; }
    while (radio[na] <= 0 && kb < SECTORES) { na = (na + 1) % SECTORES; kb++; }
    r0[s] = radio[pa] + ((radio[na] - radio[pa]) * ka) / (ka + kb || 1);
  }
  const pesos = [1, 2, 3, 2, 1];
  const anillo: [number, number][] = [];
  let area = 0;
  let prev: [number, number] | null = null;
  for (let s = 0; s < SECTORES; s++) {
    let acc = 0;
    let w = 0;
    for (let k = -2; k <= 2; k++) {
      acc += r0[(s + k + SECTORES) % SECTORES] * pesos[k + 2];
      w += pesos[k + 2];
    }
    const r = acc / w;
    const ang = -Math.PI + ((s + 0.5) / SECTORES) * 2 * Math.PI;
    const x = r * Math.cos(ang);
    const y = r * Math.sin(ang);
    if (prev) area += prev[0] * y - x * prev[1];
    prev = [x, y];
    anillo.push([lon + x / mLon, lat + y / M_LAT]);
  }
  const f0x = (anillo[0][0] - lon) * mLon;
  const f0y = (anillo[0][1] - lat) * M_LAT;
  if (prev) area += prev[0] * f0y - f0x * prev[1];
  anillo.push(anillo[0]);

  const props = { minutos, vel_m_s, presupuesto_m: B };
  return {
    borde: {
      type: 'Feature',
      properties: { ...props, area_m2: Math.round(Math.abs(area) / 2) },
      geometry: { type: 'Polygon', coordinates: [anillo] },
    },
    tramos: {
      type: 'Feature',
      properties: { ...props, metros: Math.round(metros) },
      geometry: { type: 'MultiLineString', coordinates: lineas },
    },
    metros,
    nodos: fijos.length,
  };
}
