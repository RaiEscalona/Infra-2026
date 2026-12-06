// Módulo «materia»: De la cantera a la manzana. Lo que pesa la ciudad construida (masa de materiales,
// áridos y carbono incorporado) y de dónde sale (pozos de áridos, canteras de caliza, plantas, rellenos).
import type { GeoJSONSource, Map as MLMap } from 'maplibre-gl';
import type { Contexto, Lectura, ModuloSim, Seleccion, ProyectoSel } from '../contrato';
import * as turf from '../../geo';
import maplibregl from 'maplibre-gl';
import { modoAnalisis, ponerCartel, quitarCartel, marcarSeleccion, quitarMarca, centrarEn, nombreSel, alturaSel } from '../_f5a/vista';

type Pos = [number, number];
type FC = GeoJSON.FeatureCollection;
const EMPTY: FC = { type: 'FeatureCollection', features: [] };
const S = 'materia-';

// ------------------------------------------------------------------ parámetros con fuente
/** Fracción en masa de áridos en el hormigón: 70–85 % (Kosmatka & Wilson, PCA, Design and Control of Concrete Mixtures, 16.ª ed., 2016). */
const ARIDO_EN_HORMIGON = { lo: 0.7, c: 0.78, hi: 0.85 };
/** Densidad aparente del árido suelto: 1200–1750 kg/m³ (misma fuente, PCA 2016). Para dibujar la montaña. */
const DENS_ARIDO = 1.5; // t/m³
/** Ángulo de reposo de una pila de grava (~35°); solo para la forma del volumen fantasma. */
const ANG_REPOSO = 35;
/** Carbono incorporado: 600 kgCO2e/m² en promedio (ciclo de vida), 70 % antes del uso → ~420 «upfront».
 *  Línea base upfront Dinamarca 222 y Finlandia 333 kgCO2e/m² (Le Den et al. 2022, Ramboll/AAU, doi:10.5281/zenodo.6397514).
 *  Piso chileno: edificio residencial de hormigón en Santiago, 167 kgCO2e/m² de la cuna a la construcción (Felmer et al. 2022, doi:10.3390/su14031249). */
const CO2 = { lo: 167, c: 420, hi: 600 }; // kgCO2e/m² de superficie construida (benchmark europeo: confianza 'estimado')
/** Demanda de áridos de la RM 2022: 28,3 Mt/año (CChC 2022, reparto por población de 68 Mt nacionales; cota inferior). */
const ARIDOS_RM_T_ANIO = 28.3e6;
/** Camión tolva de referencia (supuesto de conversión, no medición). */
const CAMION_T = 20;
const ALTURA_PISO = 3.0;

const NR_S = ['industrial', 'warehouse', 'manufacture', 'factory'];
const NR_C = ['commercial', 'retail', 'office', 'school', 'university', 'college', 'kindergarten', 'hospital', 'clinic', 'civic', 'government',
  'public', 'hotel', 'supermarket', 'service', 'religious', 'church', 'train_station', 'transportation'];

interface Mat { p25: number; p50: number; p75: number; n_datos_region: number }
interface Tipo { nombre: string; rasmi: string; p25: number; p50: number; p75: number; mat: Record<string, Mat> }
interface MI { region: string; tipos: Record<string, Tipo> }
interface Com { n: number; huella: number; sup: number; vol: number; t25: number; t50: number; t75: number; hormigon: number; acero: number; ladrillo: number }

// Paleta: rampa desde el color del estrato suelo (#84cc16) hasta el blanco cálido de la ciudad.
const RAMPA: [number, string][] = [[0, '#1c1917'], [2, '#283618'], [5, '#3f6212'], [12, '#84cc16'], [25, '#d9f99d'], [45, '#fefce8']];
const TIPO_FUENTE: Record<string, { nombre: string; color: string }> = {
  aridos: { nombre: 'Pozo / cantera de áridos', color: '#84cc16' },
  caliza: { nombre: 'Caliza y puzolana (cemento)', color: '#e5e7eb' },
  cemento: { nombre: 'Planta de cemento', color: '#f5f5f4' },
  hormigon: { nombre: 'Planta de hormigón', color: '#d9f99d' },
  relleno: { nombre: 'Relleno sanitario', color: '#a16207' },
  esteril: { nombre: 'Botadero de estéril', color: '#9a3412' },
  relave: { nombre: 'Depósito de relaves', color: '#c2410c' },
  mina: { nombre: 'Rajo minero', color: '#c2410c' },
};

const st = {
  mi: null as MI | null, com: {} as Record<string, Com>, grilla: EMPTY, fuentes: EMPTY,
  activo: false, cinta: true, raf: 0, fase: 0, ultimo: 0, prevEdif: null as string | null,
  variantes: {} as Partial<Record<'A' | 'B', CalcProyecto>>,
};

const fmt = (v: number, d = 0) => v.toLocaleString('es-CL', { maximumFractionDigits: d, minimumFractionDigits: d });
const fmtT = (t: number) => (t >= 1e6 ? `${fmt(t / 1e6, 1)} millones de t` : t >= 1e4 ? `${fmt(t / 1e3, 0)} mil t` : `${fmt(t, 0)} t`);
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

function tipoDe(uso: string, pisos: number): string {
  const u = (uso || '').toLowerCase();
  if (NR_S.some((k) => u.includes(k)) || u.includes('industr') || u.includes('bodega')) return 'NR_S';
  if (NR_C.some((k) => u.includes(k)) || /comerc|oficin|educa|salud|equip/.test(u)) return 'NR_C';
  return pisos <= 2 ? 'RS_M' : pisos <= 4 ? 'RM_M' : 'RM_C';
}

/** Expresión MapLibre: toneladas de material por m² de huella = pisos × intensidad RASMI (p50) de la tipología. */
function exprTm2(mi: MI): any {
  const k = (t: string) => mi.tipos[t].p50 / 1000;
  const h = ['coalesce', ['get', 'height'], ['*', ['coalesce', ['get', 'num_floors'], 2], 3.2]];
  const pisos = ['max', 1, ['round', ['/', h, ALTURA_PISO]]];
  const cls = ['coalesce', ['get', 'class'], ''];
  const ki = ['case', ['in', cls, ['literal', NR_S]], k('NR_S'), ['in', cls, ['literal', NR_C]], k('NR_C'),
    ['<=', pisos, 2], k('RS_M'), ['<=', pisos, 4], k('RM_M'), k('RM_C')];
  return ['*', pisos, ki];
}

// ------------------------------------------------------------------ fuentes cercanas
interface Fuente { tipo: string; nombre: string; pos: Pos; dist: number; area: number }
function cercanas(p: Pos, tipos: string[], n: number): Fuente[] {
  const out: Fuente[] = [];
  for (const f of st.fuentes.features) {
    const q = f.properties as any; if (!tipos.includes(q.tipo)) continue;
    const pos = (f.geometry as GeoJSON.Point).coordinates as Pos;
    // F5a: nodos OSM sueltos (sin polígono) en pleno centro no son pozos de extracción (p. ej. «Filippo», node/4630984071,
    // a 1,3 km de la Plaza de Armas: es un local de venta). Se excluyen a menos de 6 km de la Plaza.
    if (q.tipo === 'aridos' && !q.area_ha && turf.distance(pos, [-70.6506, -33.4378]) < 6) continue;
    out.push({ tipo: q.tipo, nombre: q.nombre || TIPO_FUENTE[q.tipo]?.nombre || q.tipo, pos, dist: turf.distance(p, pos), area: q.area_ha || 0 });
  }
  out.sort((a, b) => a.dist - b.dist);
  // Evita repetir pozos pegados (el mismo pozo partido en varios polígonos de OSM): mínimo 1,2 km entre orígenes.
  const sel: Fuente[] = [];
  for (const f of out) { if (sel.every((s) => turf.distance(s.pos, f.pos) > 1.2)) sel.push(f); if (sel.length >= n) break; }
  return sel;
}

// ------------------------------------------------------------------ arcos 3D (fill-extrusion por tramos)
interface Flujo { desde: Pos; hasta: Pos; t: number; tipo: string; escala?: number }
function arcos(flujos: Flujo[]): { tramos: FC; suelo: FC } {
  const tramos: any[] = [], suelo: any[] = [];
  const tmax = Math.max(1, ...flujos.map((f) => f.t));
  for (const f of flujos) {
    const dkm = turf.distance(f.desde, f.hasta);
    const w = Math.sqrt(f.t / tmax);
    const H = Math.min(3500, Math.max(220, dkm * 190) * (f.escala ?? 1)); // altura de la cumbre del arco (m)
    const ancho = (4 + 16 * w) * Math.min(2.5, Math.max(0.6, dkm / 5)) * (f.escala ?? 1) ** 1.6; // m (a escala ciudad, más ancho para leerse)
    // Tramos muy cortos (largo de arco / ~4 m, contando la subida): la cinta se ve continua, sin escalones.
    const largo = dkm * 1000 + 2 * H;
    const N = Math.min(1600, Math.max(200, Math.round(largo / (4 * (f.escala ?? 1)))));
    const grosor = Math.max(2.5, Math.min(8, ancho * 0.2)) * (f.escala ?? 1);
    const pts: Pos[] = []; const z: number[] = [];
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      pts.push([f.desde[0] + (f.hasta[0] - f.desde[0]) * s, f.desde[1] + (f.hasta[1] - f.desde[1]) * s]);
      z.push(H * 4 * s * (1 - s));
    }
    const lat = (f.desde[1] + f.hasta[1]) / 2;
    const kx = 111320 * Math.cos((lat * Math.PI) / 180), ky = 110540;
    const dx = (f.hasta[0] - f.desde[0]) * kx, dy = (f.hasta[1] - f.desde[1]) * ky, L = Math.hypot(dx, dy) || 1;
    const nx = (-dy / L) * (ancho / 2) / kx, ny = (dx / L) * (ancho / 2) / ky;
    for (let i = 0; i < N; i++) {
      const a = pts[i], b = pts[i + 1];
      const ring = [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny], [a[0] + nx, a[1] + ny]];
      const zm = (z[i] + z[i + 1]) / 2, dz = Math.abs(z[i + 1] - z[i]) / 2;
      tramos.push({ type: 'Feature', properties: { s: i / N, b: Math.max(0, zm - dz - grosor / 2), h: zm + dz + grosor / 2, tipo: f.tipo },
        geometry: { type: 'Polygon', coordinates: [ring] } });
    }
    suelo.push({ type: 'Feature', properties: { w: 3.5 + 7 * w, tipo: f.tipo }, geometry: { type: 'LineString', coordinates: pts } });
  }
  return { tramos: { type: 'FeatureCollection', features: tramos }, suelo: { type: 'FeatureCollection', features: suelo } };
}

/** «Su montaña»: cono de árido suelto (ángulo de reposo) junto al proyecto, como discos apilados. */
function montana(centro: Pos, offsetM: number, vol: number): { fc: FC; r: number; h: number; k: number } {
  const tan = Math.tan((ANG_REPOSO * Math.PI) / 180);
  const r0 = Math.cbrt((3 * vol) / (Math.PI * tan)), h0 = r0 * tan;
  // Exageración solo visual (se declara en la etiqueta): que la montaña alcance ~60 m de alto y se lea entre edificios.
  const k = Math.min(4, Math.max(1, Math.ceil(60 / Math.max(1, h0))));
  const r = r0 * k, h = h0 * k;
  // Al oeste del proyecto, separada del pilar de luz del núcleo.
  const c = turf.destination(centro, (offsetM + r + 60) / 1000, 270).geometry.coordinates as Pos;
  const n = 16, feats: any[] = [];
  for (let k = 0; k < n; k++) {
    const rk = r * (1 - k / n); // cono por capas
    if (rk < 0.8) break;
    feats.push({ ...turf.circle(c, rk / 1000, { steps: 40 }), properties: { b: (h * k) / n, h: (h * (k + 1)) / n, k } });
  }
  feats.push({ type: 'Feature', properties: { etiqueta: '' }, geometry: { type: 'Point', coordinates: c } });
  return { fc: { type: 'FeatureCollection', features: feats }, r: r0, h: h0, k };
}

// ------------------------------------------------------------------ cálculos
interface CalcProyecto {
  variante: 'A' | 'B'; tipo: string; sup: number; pisos: number; masa: [number, number, number];
  hormigon: number; acero: number; aridos: [number, number, number]; co2: [number, number, number]; camiones: number;
  volArido: number; fuente?: Fuente; mats: [string, number][];
}
const MAT_ES: Record<string, string> = { concrete: 'Hormigón', brick: 'Ladrillo', wood: 'Madera', steel: 'Acero', glass: 'Vidrio', plastics: 'Plásticos', aluminum: 'Aluminio', copper: 'Cobre' };

function calcProyecto(p: ProyectoSel): CalcProyecto {
  const mi = st.mi!;
  const huella = turf.area(p.poligono);
  const pisos = Math.max(1, p.pisos || Math.round(p.altura / ALTURA_PISO));
  const tipo = tipoDe(p.uso, pisos);
  const T = mi.tipos[tipo]; const sup = huella * pisos;
  const hormigon = (sup * T.mat.concrete.p50) / 1000;
  const aridos: [number, number, number] = [(sup * T.mat.concrete.p25 * ARIDO_EN_HORMIGON.lo) / 1000, hormigon * ARIDO_EN_HORMIGON.c, (sup * T.mat.concrete.p75 * ARIDO_EN_HORMIGON.hi) / 1000];
  const c = turf.centroid(p.poligono).geometry.coordinates as Pos;
  return {
    variante: p.variante, tipo, sup, pisos, masa: [(sup * T.p25) / 1000, (sup * T.p50) / 1000, (sup * T.p75) / 1000],
    hormigon, acero: (sup * T.mat.steel.p50) / 1000, aridos,
    co2: [(sup * CO2.lo) / 1000, (sup * CO2.c) / 1000, (sup * CO2.hi) / 1000], camiones: Math.ceil(aridos[1] / CAMION_T),
    volArido: aridos[1] / DENS_ARIDO, fuente: cercanas(c, ['aridos'], 1)[0],
    mats: Object.entries(T.mat).map(([k, v]) => [k, (sup * v.p50) / 1000] as [string, number]).sort((a, b) => b[1] - a[1]),
  };
}

function sumaZona(z: GeoJSON.Feature): Com {
  const r: Com = { n: 0, huella: 0, sup: 0, vol: 0, t25: 0, t50: 0, t75: 0, hormigon: 0, acero: 0, ladrillo: 0 };
  const bb = turf.bbox(z);
  for (const f of st.grilla.features) {
    const ring = (f.geometry as GeoJSON.Polygon).coordinates[0];
    const c: Pos = [(ring[0][0] + ring[2][0]) / 2, (ring[0][1] + ring[2][1]) / 2];
    if (c[0] < bb[0] || c[0] > bb[2] || c[1] < bb[1] || c[1] > bb[3]) continue;
    if (!turf.booleanPointInPolygon(turf.point(c), z)) continue;
    const q = f.properties as any;
    r.n += q.n; r.sup += q.s; r.t25 += q.t25; r.t50 += q.t; r.t75 += q.t75; r.hormigon += q.hor;
  }
  return r;
}

// ------------------------------------------------------------------ dibujo
function set(map: MLMap, id: string, fc: FC) { (map.getSource(S + id) as GeoJSONSource | undefined)?.setData(fc as any); }

function dibujarFlujos(map: MLMap, destino: Pos, tAridos: number, extra: Flujo[] = [], escala = 1) {
  const ar = cercanas(destino, ['aridos'], 4);
  // Reparto ilustrativo por gravedad (∝ 1/d²) entre los 4 pozos más cercanos: el origen real de cada camión no es dato abierto.
  const w = ar.map((f) => 1 / Math.max(0.5, f.dist) ** 2); const sw = w.reduce((a, b) => a + b, 0) || 1;
  const flujos: Flujo[] = ar.map((f, i) => ({ desde: f.pos, hasta: destino, t: (tAridos * w[i]) / sw, tipo: 'aridos', escala }));
  const a = arcos([...flujos, ...extra]);
  set(map, 'arcos', a.tramos); set(map, 'arcos-suelo', a.suelo);
  set(map, 'origenes', { type: 'FeatureCollection', features: [...ar, ...extra.map((e) => ({ pos: e.desde, nombre: '', dist: 0 }))].map((f: any) => turf.point(f.pos, { nombre: f.nombre ? `${f.nombre} · ${fmt(f.dist, 1)} km` : '' })) });
  return ar;
}

function anim(map: MLMap) {
  cancelAnimationFrame(st.raf);
  const BASE = '#84cc16', BRILLO = '#ffffff'; const LINEA = '#a3e635';
  const t0 = performance.now();
  const loop = (t: number) => {
    if (!st.activo) return;
    // rendimiento: el pulso recorre los arcos durante 3 ciclos (~7 s) y se pausa mientras la cámara se mueve
    if (t - t0 > 7200) { st.raf = 0; return; }
    st.raf = requestAnimationFrame(loop);
    if (t - st.ultimo < 40 || map.isMoving()) return; // ~25 Hz de actualización de estilo; el render sigue a 60
    st.fase = (t / 2400) % 1; st.ultimo = t;
    if (!map.getLayer(S + 'arcos')) return;
    const f = st.fase;
    const d: any = ['%', ['+', ['-', ['get', 's'], f], 1], 1];
    map.setPaintProperty(S + 'arcos', 'fill-extrusion-color', ['interpolate', ['linear'], d,
      0, BRILLO, 0.02, '#ecfccb', 0.07, '#a3e635', 0.3, '#65a30d', 0.75, BASE, 0.93, '#84cc16', 0.995, '#ecfccb', 1, BRILLO]);
    // Pulso en el suelo: cola difusa detrás de la cabeza brillante (line-progress va de 0 en el pozo a 1 en el destino).
    const st0: [number, string][] = [[0, BASE]];
    const a = f - 0.18, b = f - 0.04, c = f, e = f + 0.015;
    const st0b: [number, string][] = [[0, LINEA]]; st0.length = 0; st0.push(...st0b);
    for (const [x, col] of [[a, LINEA], [b, '#ecfccb'], [c, BRILLO], [e, LINEA]] as [number, string][]) if (x > st0[st0.length - 1][0] + 1e-4 && x < 1) st0.push([x, col]);
    st0.push([1, LINEA]);
    map.setPaintProperty(S + 'arcos-suelo', 'line-gradient', ['interpolate', ['linear'], ['line-progress'], ...st0.flat()] as any);
  };
  st.raf = requestAnimationFrame(loop);
}

const CAPAS = ['grilla', 'edif', 'fuentes-pol', 'fuentes-pol-l', 'fuentes-halo', 'fuentes', 'fuentes-txt', 'arcos-halo', 'arcos-suelo', 'arcos', 'origenes', 'montana', 'montana-halo', 'montana-txt'];

// ------------------------------------------------------------------ módulo
const modulo: ModuloSim = {
  id: 'materia',
  escala: { zoomMin: 14, zoomMax: 17 },
  nombre: 'De la cantera a la manzana',
  pregunta: '¿Cuánto material pesa lo construido aquí, cuántos áridos sacados de los ríos y cuánto CO₂ trae consigo, y de dónde viene?',
  estratos: ['suelo', 'ciudad'],
  orden: 60,
  ciencia: {
    metodo: 'Stock construido: huella (Overture) × pisos (altura/3 m) = superficie construida; × intensidad material (kg/m²) de RASMI p25–p50–p75 '
      + 'para Latinoamérica (LAM-M) según tipología asignada por uso y altura (≤2 pisos albañilería unifamiliar, 3–4 albañilería multifamiliar, '
      + '5+ hormigón armado; industrial acero; otros no residenciales hormigón). Áridos = 70–85 % de la masa del hormigón (PCA). Carbono incorporado '
      + 'upfront = superficie × 167–600 kgCO2e/m² (piso: edificio de hormigón medido en Santiago, Felmer 2022; central 420 = 70 % de 600, promedio europeo de Le Den 2022). Origen: pozos y canteras de OSM, '
      + 'caliza/puzolana de SERNAGEOMIN; reparto del árido entre los 4 pozos más cercanos ∝ 1/d² (ilustrativo, el origen real no es dato abierto). '
      + 'Fase A1–A5 de EN 15978.',
    refs: [
      'Fishman T. et al. (2024) RASMI: Global ranges of building material intensities differentiated by region, structure, and function. Scientific Data 11:418. doi:10.1038/s41597-024-03190-7 (datos: doi:10.5281/zenodo.10782341, v20230905)',
      'Heeren N., Fishman T. (2019) A database seed for a community-driven material intensity research platform. Scientific Data 6:23. doi:10.1038/s41597-019-0021-x',
      'Le Den X., Steinmann J., Röck M., Birgisdottir H. et al. (2022) Towards embodied carbon benchmarks for buildings in Europe. Ramboll/Aalborg Univ. doi:10.5281/zenodo.6397514',
      'Kosmatka S.H., Wilson M.L. (2016) Design and Control of Concrete Mixtures, 16th ed. Portland Cement Association (áridos 70–85 % de la masa; densidad aparente 1200–1750 kg/m³)',
      'Felmer G., Morales-Vera R., Astroza R., González I., Puettmann M., Wishnie M. (2022) A Lifecycle Assessment of a Low-Energy Mass-Timber Building and Mainstream Concrete Alternative in Central Chile. Sustainability 14:1249. doi:10.3390/su14031249 (hormigón: 167 kgCO2e/m² cuna-construcción)',
      'CChC, Gerencia de Estudios (2022) Una aproximación de la demanda de áridos de largo plazo en Chile (68 Mt/año nacional; RM 28,3 Mt, reparto por población). https://cambioclimatico.mop.gob.cl/archivos/sites/2/2024/12/17.-Informe-Proyeccion-Aridos-Chile-v4-OP-19-07-24.pdf',
      'CEN (2011) EN 15978: Sustainability of construction works — Assessment of environmental performance of buildings',
      'OpenStreetMap contributors (2026) landuse=quarry/landfill, plantas de hormigón y cemento, RM (ODbL)',
      'SERNAGEOMIN (2025) Instalaciones mineras; (2026) Catastro de depósitos de relaves',
    ],
  },

  async init(_ctx: Contexto) {
    // Lo pesado (JSON, GeoJSON y capas) se carga en el primer activar(true) o leer(): ver cargar().
  },

  activar(ctx: Contexto, on: boolean) {
    const map = ctx.map; st.activo = on;
    // Una capa protagonista: los edificios del núcleo ceden su lugar a los coloreados por masa.
    if (map.getLayer('edificios')) {
      if (on) { st.prevEdif = (map.getLayoutProperty('edificios', 'visibility') as string) ?? 'visible'; map.setLayoutProperty('edificios', 'visibility', 'none'); }
      else if (st.prevEdif) map.setLayoutProperty('edificios', 'visibility', st.prevEdif as any);
    }
    modoAnalisis('materia', on);
    if (on) cartel(ctx, ultSel); else { quitarCartel('materia'); quitarMarca('materia'); }
    if (on && !st.mi) { cargar(ctx).then(() => mostrar(map)).catch(console.error); return; }
    mostrar(map);
  },

  async leer(ctx: Contexto, sel: Seleccion): Promise<Lectura[]> {
    await cargar(ctx);
    return leerCargado(ctx, sel);
  },

  async panel(ctx: Contexto, sel: Seleccion, el: HTMLElement) {
    if (!st.mi) { el.innerHTML = '<div class="note">Cargando datos de materiales…</div>'; await cargar(ctx); }
    ultSel = sel;
    const v = valorSel(sel);
    if (st.activo) {
      marcarSeleccion('materia', ctx.map, sel.punto, `<b>${esc(nombreSel(sel))}</b> · ${esc(v.corto)}`);
      cartel(ctx, sel); centrarEn(ctx.map, sel, 14.5, 17);
    }
    pintarPanel(sel, el);
  },
};

function mostrar(map: MLMap) {
  const on = st.activo;
  for (const id of CAPAS) if (map.getLayer(S + id)) map.setLayoutProperty(S + id, 'visibility', on && !(id === 'arcos' && st.cinta === false) ? 'visible' : 'none');
  if (on) anim(map); else cancelAnimationFrame(st.raf);
}

let carga: Promise<void> | null = null;
/** Carga datos y capas una sola vez (promesa cacheada); se reintenta si falló. */
function cargar(ctx: Contexto): Promise<void> {
  carga ??= cargarDatos(ctx).catch((e) => { carga = null; throw e; });
  return carga;
}

async function cargarDatos(ctx: Contexto) {
    const map = ctx.map;
    const [mi, com, grilla, fuentes] = await Promise.all([
      fetch(ctx.data('sim/materia/web/mi.json')).then((r) => r.json()),
      fetch(ctx.data('sim/materia/web/comunas.json')).then((r) => r.json()),
      fetch(ctx.data('sim/materia/web/grilla.geojson')).then((r) => r.json()),
      fetch(ctx.data('sim/materia/web/fuentes.geojson')).then((r) => r.json()),
    ]);
    Object.assign(st, { mi, com, grilla, fuentes });
    const before = (id: string) => (map.getLayer(id) ? id : undefined);
    const hid = { visibility: 'none' as const };
    for (const id of ['arcos', 'origenes', 'montana']) map.addSource(S + id, { type: 'geojson', data: EMPTY });
    map.addSource(S + 'arcos-suelo', { type: 'geojson', data: EMPTY, lineMetrics: true } as any);
    map.addSource(S + 'grilla', { type: 'geojson', data: grilla });
    map.addSource(S + 'fuentes', { type: 'geojson', data: fuentes });
    map.addSource(S + 'fuentes-pol', { type: 'geojson', data: ctx.data('sim/materia/web/fuentes_pol.geojson') });
    map.addSource(S + 'bld', { type: 'vector', url: `pmtiles://${location.origin}${ctx.data('base/web/buildings.pmtiles')}` });
    // nodos de venta de áridos en pleno centro (no son pozos): ver cercanas()
    const noPozo: any = ['!', ['in', ['get', 'fuente'], ['literal', ['OSM node/4630984071', 'OSM node/8576815585']]]];
    const colTipo: any = ['match', ['get', 'tipo'], ...Object.entries(TIPO_FUENTE).flatMap(([k, v]) => [k, v.color]), '#84cc16'];

    // Escala ciudad: columnas de 500 m con la masa construida de cada celda.
    map.addLayer({ id: S + 'grilla', type: 'fill-extrusion', source: S + 'grilla', layout: hid,
      paint: {
        'fill-extrusion-color': ['interpolate', ['linear'], ['get', 't'], 0, '#0f1a03', 2e5, '#1f3306', 6e5, '#3f6212', 1.2e6, '#84cc16', 2e6, '#ecfccb'],
        // √t: 2 Mt → ~1,3 km, 100 mil t → ~280 m. A escala barrio queda como baldosa plana tenue (se lee la celda donde no hay huellas Overture)
        'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13.6, ['*', ['sqrt', ['get', 't']], 0.9], 14.2, 1.5],
        'fill-extrusion-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0.85, 13.2, 0.75, 14.2, 0.3], 'fill-extrusion-vertical-gradient': true,
      } } as any, before('anchor-buildings'));
    // Escala barrio: cada edificio coloreado por toneladas de material por m² de suelo.
    map.addLayer({ id: S + 'edif', type: 'fill-extrusion', source: S + 'bld', 'source-layer': 'buildings', minzoom: 13.6, layout: hid,
      paint: {
        'fill-extrusion-color': ['interpolate', ['linear'], exprTm2(mi), ...RAMPA.flat()],
        'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13.6, 0, 14.6, ['coalesce', ['get', 'height'], 6]],
        'fill-extrusion-base': ['coalesce', ['get', 'min_height'], 0],
        'fill-extrusion-opacity': 0.93, 'fill-extrusion-vertical-gradient': true,
      } } as any, before('anchor-buildings'));
    map.addLayer({ id: S + 'fuentes-pol', type: 'fill', source: S + 'fuentes-pol', layout: hid,
      paint: { 'fill-color': colTipo, 'fill-opacity': 0.28 } } as any, before('anchor-data'));
    map.addLayer({ id: S + 'fuentes-pol-l', type: 'line', source: S + 'fuentes-pol', layout: hid,
      paint: { 'line-color': colTipo, 'line-width': 1.6, 'line-blur': 0.6, 'line-opacity': 0.9 } } as any, before('anchor-overlay'));
    map.addLayer({ id: S + 'fuentes-halo', type: 'circle', source: S + 'fuentes', filter: noPozo, layout: hid,
      paint: { 'circle-color': colTipo, 'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 6, 14, 16], 'circle-blur': 1, 'circle-opacity': 0.55 } } as any, before('anchor-overlay'));
    map.addLayer({ id: S + 'fuentes', type: 'circle', source: S + 'fuentes', filter: noPozo, layout: hid,
      paint: { 'circle-color': colTipo, 'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 2, 14, 4.5], 'circle-stroke-color': '#0a0910', 'circle-stroke-width': 0.8 } } as any, before('anchor-overlay'));
    map.addLayer({ id: S + 'fuentes-txt', type: 'symbol', source: S + 'fuentes', minzoom: 10.5, filter: ['all', noPozo, ['!=', ['get', 'nombre'], '']], layout: { ...hid,
      'text-field': ['get', 'nombre'], 'text-font': ['Noto Sans Regular'], 'text-size': 10.5, 'text-offset': [0, 1.1], 'text-anchor': 'top', 'text-max-width': 12 },
      paint: { 'text-color': '#ecfccb', 'text-halo-color': '#0a0910', 'text-halo-width': 1.4 } } as any, before('anchor-overlay'));
    // Línea en el suelo: halo ancho y difuso + núcleo con pulso animado (line-gradient).
    map.addLayer({ id: S + 'arcos-halo', type: 'line', source: S + 'arcos-suelo', layout: { ...hid, 'line-cap': 'round' },
      paint: { 'line-color': '#84cc16', 'line-width': ['*', ['get', 'w'], 4], 'line-blur': ['*', ['get', 'w'], 3], 'line-opacity': 0.55 } } as any, before('anchor-overlay'));
    map.addLayer({ id: S + 'arcos-suelo', type: 'line', source: S + 'arcos-suelo', layout: { ...hid, 'line-cap': 'round' },
      paint: { 'line-width': ['get', 'w'], 'line-blur': 1.2, 'line-opacity': 0.95,
        'line-gradient': ['interpolate', ['linear'], ['line-progress'], 0, '#3f6212', 1, '#a3e635'] } } as any, before('anchor-overlay'));
    map.addLayer({ id: S + 'arcos', type: 'fill-extrusion', source: S + 'arcos', maxzoom: 14.5, layout: hid,
      paint: { 'fill-extrusion-color': '#84cc16', 'fill-extrusion-base': ['get', 'b'], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': 0.92,
        'fill-extrusion-vertical-gradient': false } } as any, before('anchor-overlay'));
    map.addLayer({ id: S + 'origenes', type: 'symbol', source: S + 'origenes', layout: { ...hid,
      'text-field': ['get', 'nombre'], 'text-font': ['Noto Sans Bold'], 'text-size': 11.5, 'text-offset': [0, -1.4], 'text-allow-overlap': false },
      paint: { 'text-color': '#d9f99d', 'text-halo-color': '#0a0910', 'text-halo-width': 1.6 } } as any, before('anchor-overlay'));
    map.addLayer({ id: S + 'montana', type: 'fill-extrusion', source: S + 'montana', filter: ['==', ['geometry-type'], 'Polygon'], layout: hid,
      paint: { 'fill-extrusion-color': ['interpolate', ['linear'], ['get', 'k'], 0, '#bef264', 15, '#fefce8'], 'fill-extrusion-base': ['get', 'b'],
        'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': 0.8, 'fill-extrusion-vertical-gradient': true } } as any, before('anchor-overlay'));
    // Halo en la base de la montaña para que se lea aunque haya edificios delante.
    map.addLayer({ id: S + 'montana-halo', type: 'line', source: S + 'montana', filter: ['all', ['==', ['geometry-type'], 'Polygon'], ['==', ['get', 'k'], 0]], layout: hid,
      paint: { 'line-color': '#ecfccb', 'line-width': 10, 'line-blur': 8, 'line-opacity': 0.85 } } as any, before('anchor-overlay'));
    map.addLayer({ id: S + 'montana-txt', type: 'symbol', source: S + 'montana', filter: ['==', ['geometry-type'], 'Point'], layout: { ...hid,
      'text-field': ['get', 'etiqueta'], 'text-font': ['Noto Sans Bold'], 'text-size': 12, 'text-offset': [0, -2.2], 'text-max-width': 14, 'text-allow-overlap': true },
      paint: { 'text-color': '#fefce8', 'text-halo-color': '#1a2e05', 'text-halo-width': 1.8 } } as any, before('anchor-overlay'));
    tooltips(map);
  }

function tooltips(map: MLMap) {
  const pop = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 8 });
  const tip = (capa: string, html: (p: any) => string) => {
    map.on('mousemove', S + capa, (e) => { const p: any = e.features?.[0]?.properties; if (!p || !st.activo) return;
      map.getCanvas().style.cursor = 'pointer'; pop.setLngLat(e.lngLat).setHTML(`<div class="mono" style="font-size:11px;line-height:1.45">${html(p)}</div>`).addTo(map); });
    map.on('mouseleave', S + capa, () => { map.getCanvas().style.cursor = ''; pop.remove(); });
  };
  const mi = st.mi!;
  tip('edif', (p) => {
    const h = Number(p.height) || (Number(p.num_floors) || 2) * 3.2; const pisos = Math.max(1, Math.round(h / ALTURA_PISO));
    const t = tipoDe(String(p.class ?? ''), pisos); const tm2 = (pisos * mi.tipos[t].p50) / 1000;
    return `<b style="color:#d9f99d">${fmt(tm2, 1)} t de material por m² de suelo</b><br>${pisos} pisos · ${esc(mi.tipos[t].nombre)}<br><span style="opacity:.7">modelado · RASMI × Overture</span>`;
  });
  tip('fuentes', (p) => `<b style="color:#d9f99d">${esc(TIPO_FUENTE[p.tipo]?.nombre ?? p.tipo)}</b><br>${esc(String(p.nombre || 'sin nombre'))}${p.area_ha ? ` · ${fmt(Number(p.area_ha), 1)} ha` : ''}<br><span style="opacity:.7">medido · OSM / SERNAGEOMIN</span>`);
  tip('grilla', (p) => `<b style="color:#d9f99d">${fmtT(Number(p.t))} en esta celda de 500 m</b><br>${fmt(Number(p.n))} edificios<br><span style="opacity:.7">modelado · RASMI × Overture</span>`);
}

function leerCargado(ctx: Contexto, sel: Seleccion): Lectura[] {
    if (!st.mi) return [];
    const map = ctx.map; const out: Lectura[] = [];
    const RAS = 'RASMI (Fishman et al. 2024) × Overture';
    set(map, 'montana', EMPTY);
    // Con un proyecto seleccionado solo queda la línea con pulso en el suelo; la cinta 3D es para la escala ciudad.
    st.cinta = !(sel.tipo === 'proyecto' && sel.proyecto);
    if (map.getLayer(S + 'arcos')) map.setLayoutProperty(S + 'arcos', 'visibility', st.activo && st.cinta ? 'visible' : 'none');
    const pe = sel.proyecto ?? proyEdificio(sel);
    if (pe) {
      const c = calcProyecto(pe); if (sel.proyecto) st.variantes[c.variante] = c;
      const cen = turf.centroid(pe.poligono).geometry.coordinates as Pos;
      const bb = turf.bbox(pe.poligono);
      const semi = turf.distance([bb[0], bb[1]], [bb[2], bb[3]]) * 500;
      const cem = cercanas(cen, ['caliza', 'cemento'], 1).map((f) => ({ desde: f.pos, hasta: cen, t: c.aridos[1] * 0.25, tipo: 'caliza' })); // grosor solo visual (cemento), no es cifra
      dibujarFlujos(map, cen, c.aridos[1], cem);
      const m = montana(cen, semi, c.volArido);
      (m.fc.features[m.fc.features.length - 1].properties as any).etiqueta = `Su montaña: ${fmt(c.volArido)} m³ de áridos · ${fmt(m.h, 0)} m de alto${m.k > 1 ? ` (dibujada ×${m.k} para verla)` : ''}`;
      set(map, 'montana', m.fc);
      out.push(
        { estrato: 'ciudad', etiqueta: `Masa de materiales (variante ${c.variante})`, valor: fmt(c.masa[1]), unidad: 't', nivel: Math.min(1, c.masa[1] / 120000),
          confianza: 'modelado', fuente: RAS, detalle: `Entre ${fmtT(c.masa[0])} y ${fmtT(c.masa[2])} para ${fmt(c.sup)} m² de ${st.mi.tipos[c.tipo].nombre.toLowerCase()}.` },
        { estrato: 'ciudad', etiqueta: 'Carbono incorporado (antes de habitarlo)', valor: fmt(c.co2[1]), unidad: 't CO₂e', nivel: Math.min(1, c.co2[1] / 40000),
          confianza: 'estimado', fuente: 'Felmer et al. 2022 (Chile) · Le Den et al. 2022 (Europa)', detalle: `Rango ${fmt(c.co2[0])}–${fmt(c.co2[2])} t CO₂e: piso = un edificio de hormigón medido en Santiago (167 kg/m²), techo = promedio europeo (600).` },
        { estrato: 'suelo', etiqueta: 'Áridos que consume', valor: fmt(c.aridos[1]), unidad: 't', nivel: Math.min(1, c.aridos[1] / 60000),
          confianza: 'modelado', fuente: 'RASMI × PCA 2016', detalle: `≈ ${fmt(c.camiones)} camiones de ${CAMION_T} t (${fmt((c.aridos[1] / ARIDOS_RM_T_ANIO) * 365, 1)} días de la demanda de áridos de la RM); rango ${fmtT(c.aridos[0])}–${fmtT(c.aridos[2])}.` },
      );
      if (c.fuente) out.push({ estrato: 'suelo', etiqueta: 'Pozo de áridos más cercano', valor: fmt(c.fuente.dist, 1), unidad: 'km', nivel: Math.min(1, c.fuente.dist / 40),
        confianza: 'medido', fuente: 'OpenStreetMap landuse=quarry', detalle: `${c.fuente.nombre || 'Pozo sin nombre'} (en línea recta).` });
      return out;
    }
    let tot: Com | null = null; let nombre = '';
    if (sel.tipo === 'zona' && sel.zona) { tot = sumaZona(sel.zona); nombre = 'la zona'; }
    else if (sel.cut && st.com[sel.cut]) { tot = st.com[sel.cut]; nombre = 'la comuna'; }
    const destino = sel.punto;
    if (tot && tot.t50 > 0) {
      const ar = tot.hormigon * ARIDO_EN_HORMIGON.c;
      dibujarFlujos(map, destino, ar, [], 4); // escala ciudad: arcos más altos y anchos que las columnas
      out.push(
        { estrato: 'ciudad', etiqueta: `Masa construida en ${nombre}`, valor: fmt(tot.t50 / 1e6, 2), unidad: 'millones t', nivel: Math.min(1, tot.t50 / 5.6e7),
          confianza: 'modelado', fuente: RAS, detalle: `Rango ${fmtT(tot.t25)}–${fmtT(tot.t75)} en ${fmt(tot.sup / 1e6, 1)} millones de m² construidos (estimados).` },
        { estrato: 'suelo', etiqueta: 'Áridos guardados en sus edificios', valor: fmt(ar / 1e6, 2), unidad: 'millones t', nivel: Math.min(1, ar / 2.5e7),
          confianza: 'modelado', fuente: 'RASMI × PCA 2016', detalle: `Unos ${fmt(ar / CAMION_T / 1000, 0)} mil camiones de ${CAMION_T} t; equivale a ${fmt(ar / ARIDOS_RM_T_ANIO, 1)} años de toda la demanda de áridos de la RM (CChC 2022).` },
        { estrato: 'ciudad', etiqueta: 'Carbono incorporado del stock', valor: fmt((tot.sup * CO2.c) / 1e9, 2), unidad: 'millones t CO₂e', nivel: Math.min(1, (tot.sup * CO2.c) / 1e9 / 20),
          confianza: 'estimado', fuente: 'Le Den et al. 2022 (benchmark europeo)', detalle: 'Si se construyera hoy con prácticas europeas medias; orden de magnitud.' },
      );
    } else {
      set(map, 'arcos', EMPTY); set(map, 'arcos-suelo', EMPTY); set(map, 'origenes', EMPTY);
    }
    const f = cercanas(destino, ['aridos'], 1)[0];
    if (f) out.push({ estrato: 'suelo', etiqueta: 'Pozo de áridos más cercano', valor: fmt(f.dist, 1), unidad: 'km', nivel: Math.min(1, f.dist / 40),
      confianza: 'medido', fuente: 'OpenStreetMap landuse=quarry', detalle: f.nombre || 'Pozo sin nombre' });
    return out;
}

let ultSel: Seleccion | null = null;

/** Edificio seleccionado (zona con _edificio) como proyecto equivalente para calcular su material. */
function proyEdificio(sel: Seleccion): ProyectoSel | null {
  const pr: any = (sel.zona as any)?.properties;
  if (!sel.zona || !pr?._edificio || !/Polygon/.test(sel.zona.geometry.type)) return null;
  const h = alturaSel(sel) ?? 6;
  const poligono = sel.zona.geometry.type === 'Polygon' ? sel.zona as any : turf.polygon((sel.zona.geometry as any).coordinates[0]) as any;
  return { poligono, altura: h, pisos: Math.max(1, Math.round(h / ALTURA_PISO)), uso: String(pr.class ?? pr.subtype ?? ''), variante: 'A' };
}
function celdaEn(p: Pos): any | null {
  for (const f of st.grilla.features) { const r = (f.geometry as GeoJSON.Polygon).coordinates[0];
    const xs = r.map((c) => c[0]), ys = r.map((c) => c[1]);
    if (p[0] >= Math.min(...xs) && p[0] <= Math.max(...xs) && p[1] >= Math.min(...ys) && p[1] <= Math.max(...ys)) return f.properties; }
  return null;
}
/** Valor principal de la selección para el pin, el cartel y la tarjeta. */
function valorSel(sel: Seleccion): { valor: string; corto: string; largo: string } {
  if (!st.mi) return { valor: '…', corto: 'cargando…', largo: '' };
  const pe = sel.proyecto ?? proyEdificio(sel);
  if (pe) { const c = calcProyecto(pe);
    return { valor: `${fmtT(c.masa[1])} de material`, corto: `${fmtT(c.masa[1])} · ${fmt(c.camiones)} camiones de áridos`,
      largo: `${fmt(c.sup)} m² construidos (${c.pisos} pisos, ${st.mi.tipos[c.tipo].nombre.toLowerCase()}); rango ${fmtT(c.masa[0])}–${fmtT(c.masa[2])}. ${fmt(c.aridos[1])} t de áridos${c.fuente ? `, el pozo más cercano está a ${fmt(c.fuente.dist, 1)} km` : ''}. Modelado (RASMI).` }; }
  if (sel.tipo === 'zona' && sel.zona) { const t = sumaZona(sel.zona);
    if (t.t50 > 0) return { valor: `${fmtT(t.t50)} construidas`, corto: `${fmtT(t.t50)} de material`,
      largo: `${fmt(t.sup / 1e3, 0)} mil m² construidos en la zona; ${fmtT(t.hormigon * ARIDO_EN_HORMIGON.c)} de áridos guardados. Rango ${fmtT(t.t25)}–${fmtT(t.t75)}. Modelado (RASMI).` }; }
  const q = celdaEn(sel.punto);
  if (q && q.t > 0) return { valor: `${fmtT(q.t)} en su cuadra de 500 m`, corto: `${fmtT(q.t)} en 500 m`,
    largo: `La celda de 500 × 500 m que rodea el punto guarda ${fmtT(q.t)} de material en ${fmt(q.n)} edificios (${fmt(q.s / 1e3, 0)} mil m² construidos). Modelado (RASMI).` };
  return { valor: 'Sin edificios mapeados', corto: 'sin edificios mapeados', largo: 'No hay edificios en la base (Overture) en esta celda de 500 m.' };
}

function cartel(ctx: Contexto, sel: Seleccion | null) {
  const map = ctx.map;
  const v = sel ? valorSel(sel) : null;
  const regional = () => {
    if (!sel) return;
    const fs = cercanas(sel.punto, ['aridos'], 4);
    const b = new maplibregl.LngLatBounds(sel.punto, sel.punto); fs.forEach((f) => b.extend(f.pos));
    map.fitBounds(b, { padding: { top: 140, bottom: 80, left: 420, right: 420 }, maxZoom: 13, duration: 1200 });
    regionalOn = true; cartel(ctx, sel);   // ahora con «Volver a mi selección»
  };
  ponerCartel('materia', {
    titulo: 'De la cantera a la manzana',
    linea: 'Cada edificio, coloreado por las toneladas de material que guarda por m² de suelo. La línea verde va a los pozos de áridos más cercanos.',
    rampa: { titulo: 'Material construido (t por m² de suelo)', colores: RAMPA.map((r) => r[1]), marcas: ['0', '5', '12', '25', '45+'] },
    leyenda: [{ color: TIPO_FUENTE.aridos.color, texto: 'Pozo de áridos', forma: 'punto' }, { color: TIPO_FUENTE.caliza.color, texto: 'Caliza / cemento', forma: 'punto' },
      { color: '#a3e635', texto: 'Flujo ilustrativo de áridos', forma: 'linea' }],
  }, v ? `<b>${esc(nombreSel(sel!))}</b> · ${esc(v.corto)}` : 'Elige un edificio o haz clic en el mapa para pesar lo construido.',
  sel && regionalOn ? () => { regionalOn = false; map.easeTo({ center: sel.punto, zoom: 15.5, duration: 1000 }); cartel(ctx, sel); } : undefined,
  sel && !regionalOn ? { texto: '↗ Ver de dónde vienen los áridos', fn: regional } : undefined);
}
let regionalOn = false;

function pintarPanel(sel: Seleccion, el: HTMLElement) {
    if (!st.mi) return;
    const ley = `<div class="cats" style="margin:6px 0">${['aridos', 'caliza', 'hormigon', 'relleno', 'relave'].map((k) => `<span style="--c:${TIPO_FUENTE[k].color}">${TIPO_FUENTE[k].nombre}</span>`).join('')}</div>
      <div class="ramp" style="background:linear-gradient(90deg,${RAMPA.map((r) => r[1]).join(',')})"></div><div class="ramp-l"><span>0 t/m² de suelo</span><span>12</span><span>45+</span></div>`;
    let html = '';
    if (sel.tipo === 'proyecto') {
      const A = st.variantes.A, B = st.variantes.B; const cur = st.variantes[sel.proyecto?.variante ?? 'A'];
      if (cur) {
        const max = cur.mats[0][1];
        html += `<div class="mat-big" style="font:600 22px ui-monospace,monospace;color:#d9f99d">${fmtT(cur.masa[1])}</div>
          <div class="note">de materiales (rango ${fmtT(cur.masa[0])}–${fmtT(cur.masa[2])}) · ${fmt(cur.sup)} m² · ${esc(st.mi.tipos[cur.tipo].nombre)} · modelado</div>
          <div style="margin:8px 0">${cur.mats.filter((m) => m[1] > 0.5).map(([k, v]) => `<div style="display:flex;gap:6px;align-items:center;font-size:12px">
            <span style="width:70px">${MAT_ES[k]}</span><span style="flex:1;height:7px;background:#e8eaed;border-radius:4px"><span style="display:block;height:7px;border-radius:4px;width:${(100 * v) / max}%;background:#84cc16"></span></span>
            <span style="width:72px;text-align:right">${fmtT(v)}</span></div>`).join('')}</div>
          <div><b>${fmt(cur.camiones)}</b> camiones de ${CAMION_T} t de áridos · CO₂e ≈ <b>${fmtT(cur.co2[1])}</b> (${fmt(cur.co2[0])}–${fmt(cur.co2[2])}, estimado)</div>
          ${cur.fuente ? `<div class="note">Pozo más cercano: ${esc(cur.fuente.nombre || 'sin nombre')} a ${fmt(cur.fuente.dist, 1)} km en línea recta (≈ ${fmt(cur.camiones * cur.fuente.dist * 2)} km-camión ida y vuelta).</div>` : ''}`;
        if (A && B) {
          const row = (n: string, a: number, b: number, u = 't') => `<tr><td>${n}</td><td>${fmt(a)} ${u}</td><td>${fmt(b)} ${u}</td><td style="color:${b > a ? '#fca5a5' : '#bef264'}">${b > a ? '+' : ''}${fmt(((b - a) / a) * 100, 0)} %</td></tr>`;
          html += `<table style="width:100%;font-size:12px;margin-top:8px"><tr><th></th><th>A</th><th>B</th><th>B vs A</th></tr>
            ${row('Materiales', A.masa[1], B.masa[1])}${row('Áridos', A.aridos[1], B.aridos[1])}${row('Camiones', A.camiones, B.camiones, '')}${row('CO₂e', A.co2[1], B.co2[1])}</table>`;
        } else html += '<div class="note">Cambia de variante (A/B) para comparar.</div>';
      }
    } else {
      const v = valorSel(sel);
      const pe = proyEdificio(sel);
      const cur = pe ? calcProyecto(pe) : null;
      html += `<div class="kpis" style="margin:4px 0 8px"><div class="kpi" style="grid-column:1/-1;border-left:3px solid #84cc16">
        <div class="mono" style="font-size:11px;letter-spacing:.1em;color:var(--tx-2);text-transform:uppercase">${esc(nombreSel(sel))}</div>
        <div style="font:600 20px var(--mono);color:#d9f99d;margin-top:2px">${esc(v.valor)}</div>
        <div style="color:var(--tx-2);margin-top:3px">${esc(v.largo)}</div></div></div>`;
      if (cur) {
        const max = cur.mats[0][1];
        html += `<div style="margin:8px 0">${cur.mats.filter((m) => m[1] > 0.5).map(([k, x]) => `<div style="display:flex;gap:6px;align-items:center;font-size:12px">
            <span style="width:70px">${MAT_ES[k]}</span><span style="flex:1;height:7px;background:#e8eaed;border-radius:4px"><span style="display:block;height:7px;border-radius:4px;width:${(100 * x) / max}%;background:#84cc16"></span></span>
            <span style="width:72px;text-align:right">${fmtT(x)}</span></div>`).join('')}</div>`;
      }
      const com = sel.cut ? st.com[sel.cut] : null;
      if (com) html += `<div class="sec" style="margin-top:8px">Contexto · comuna</div><div class="note">Masa construida de la comuna: <b>${fmtT(com.t50)}</b> (rango ${fmtT(com.t25)}–${fmtT(com.t75)}) · modelado.</div>`;
    }
    ponerHtml(el, `${html}${ley}<details class="metodo"><summary>ⓘ Método y fuentes</summary><div class="note">Huella × pisos × intensidad material RASMI (Latinoamérica, p25–p75); áridos 70–85 % del hormigón (PCA); CO₂e 167–600 kg/m² (Santiago, Felmer et al. 2022 – Europa, Le Den et al. 2022). El origen real de los áridos no es dato abierto.</div></details>`);
}

/** Reemplaza el HTML solo si cambió, conservando el scroll del panel y el estado de <details>. */
function ponerHtml(el: HTMLElement, html: string) {
  if ((el as any).__html === html) return;
  const sc = el.closest('.panel') as HTMLElement | null; const top = sc?.scrollTop ?? 0;
  const abiertos = [...el.querySelectorAll('details')].map((d) => d.open);
  el.innerHTML = html; (el as any).__html = html;
  el.querySelectorAll('details').forEach((d, i) => { if (abiertos[i]) d.open = true; });
  if (sc) sc.scrollTop = top;
}

export default modulo;
