// El sector 2050 · ModuloSim (doc 14 §14). Dueño: P1.
// leer() = diagnóstico del corte; panel() = la tubería completa:
//   corte (S) → candidatos y física (P2) → reglas (P3) → MILP (P1, highs-js en Worker) → plan (P1) → salidas (P3).
// init() = capas s50-*; el A/B global muestra la base (A) o "el plan" (B), y el slider de año recorre el plan.
import type { Map as MLMap, MapMouseEvent } from 'maplibre-gl';
import maplibregl from 'maplibre-gl';
import type { Polygon, MultiPolygon } from 'geojson';
import type { ModuloSim, Contexto, Seleccion, Lectura } from '../contrato';
import type { Actor, Candidato, CorteListo, Horizontes, Objeto, Plan, Veredicto } from './tipos';
import { cortar } from './corte';
import { mostrarDiagnostico, quitarDiagnostico } from './diagnostico';
import { cargarCatalogo, generarCandidatos, geomSombra, podar, monedaDe, VERSION_CANDIDATOS } from './candidatos';
import { matrizImpacto, METODO_FISICA } from './fisica';
import { cargarReglas, filtrar, enriquecerPatrimonio, type Normativa } from './reglas';
import { registrarObservacion, confirmar, responder } from './comunidad';
import { construir, frente, navegar, curvaPresupuesto, crearContrafactual, valorFondos, type FondoDef, type Contrafactual, type EntradaMilp, type Frente, type Modelo, type Solucion, resolverFinal, contrafactualRS } from './milp';
import type { Motor, ResCorrida } from './motor_highs';
import { compilar, aplicar, mostrarPlanNativo, ponerAnio, quitarPlan, rangoAnios, featuresPlan, CAPAS_PLAN } from './plan';
import { leyenda, tooltip, num } from '../../leyenda';
import { area as turfArea } from '../../geo';
import { manifiesto, runId, cadena, descargar, hashDe, VERSION_MILP, type Manifiesto, type Versiones } from './traza';
import { HIGHS_VERSION } from './milp.worker';

// ── Solver en Worker ─────────────────────────────────────────────────────────────────────────────
let worker: Worker | null = null; let wid = 0;
const pend = new Map<number, (r: any) => void>();
function w(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./milp.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (ev) => { const f = pend.get(ev.data.id); pend.delete(ev.data.id); f?.(ev.data); };
  }
  return worker;
}
const pedir = <T>(msg: any, transfer: Transferable[] = []) => new Promise<T>((ok, mal) => { const id = ++wid; pend.set(id, (r) => (r.ok ? ok(r.r as T) : mal(new Error(r.error)))); w().postMessage({ id, ...msg }, transfer); });
let claveW: string | null = null, cargaW = 0;
/** Cola: una tarea de solver a la vez (las que cambian de modelo no se mezclan con la navegación). */
let cola: Promise<unknown> = Promise.resolve();
export const enCola = <T>(f: () => Promise<T>): Promise<T> => { const p = cola.then(f, f); cola = p.catch(() => {}); return p; };
/** Motor persistente en el Worker (doc 15 §A3): el modelo se carga una vez; cada resolución solo manda costos, cotas y arranque. */
export const motorWorker: Motor = {
  async cargar(md, clave) { await pedir({ op: 'cargar', md, clave }); claveW = clave; cargaW++; },
  clave: () => claveW,
  carga: () => cargaW,
  correr: (c) => pedir<ResCorrida>({ op: 'correr', c }),
  iis: (cols) => pedir({ op: 'iis', cols }),
};

// ── Estado ───────────────────────────────────────────────────────────────────────────────────────
interface Corrida {
  corte: CorteListo; objetos: Map<string, Objeto>; entrada: EntradaMilp; modelo: Modelo; N: Normativa;
  podados: number; fuera: number; frente: Frente | null; plan: Plan | null; sol: Solucion | null; man: Manifiesto | null;
  versiones: Partial<Versiones>; run_id: string; anio: number; tiempos: Record<string, number>;
  contrafactual?: (f: { incluir?: string[]; excluir?: string[] }) => Promise<Contrafactual | null>;
  respuestas?: unknown[];
}
let C: Corrida | null = null;
let ctxG: Contexto | null = null;
let dataG: (r: string) => string = (r) => `/data/${r}`;
let activo = false;
let popup: maplibregl.Popup | null = null;

const zonaFueraDeEscala = (g: Polygon | MultiPolygon) => { const a = areaKm2(g); return a > 0.25 || a < 0.03; };
const areaKm2 = (g: Polygon | MultiPolygon) => { try { return turfArea({ type: 'Feature', properties: {}, geometry: g } as any) / 1e6; } catch { return 0; } };
const gapTxt = (g: number | null | undefined) => (g && g > 1e-4 ? ` · a lo más ${fmt(g * 100)} % del óptimo` : '');
const fmt = (x: number, d = 1) => (Number.isFinite(x) ? x.toLocaleString('es-CL', { maximumFractionDigits: d }) : '—');

/** F3b (QA3 G6): cada medida en palabras, en singular y plural. */
const MEDIDA_TXT: Record<string, [string, string]> = {
  arbol_vereda: ['árbol nuevo en la vereda', 'árboles nuevos en las veredas'],
  arbol_porte_bajo: ['árbol de porte bajo (bajo los cables)', 'árboles de porte bajo (bajo los cables)'],
  toldo: ['toldo de sombra', 'toldos de sombra'],
  fv: ['techo con paneles solares', 'techos con paneles solares'],
  techo_frio: ['techo pintado claro (techo frío)', 'techos pintados claros (techos fríos)'],
  zona30: ['calle calmada a 30 km/h', 'calles calmadas a 30 km/h'],
  asfalto_silencioso: ['tramo de asfalto silencioso', 'tramos de asfalto silencioso'],
  led_calido_fco: ['luminaria LED cálida', 'luminarias LED cálidas'],
  retiro_cables_desuso: ['retiro de cables en desuso', 'retiros de cables en desuso'],
  parking_a_plaza: ['estacionamiento convertido en plaza', 'estacionamientos convertidos en plazas'],
};
const OP_TXT: Record<string, string> = { add: '', modify: ' (mejora de lo existente)', remove: ' (se retira)' };
/** «CERRO NAVIA» → «Cerro Navia» (los nombres SINIM vienen en mayúsculas). */
const titulo = (t: string) => (t === t.toUpperCase() ? t.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : t);
const plural = (n: number, uno: string, varios: string) => `${fmt(n, 0)} ${n === 1 ? uno : varios}`;
/** Lista de obras del plan en frases: «12 árboles nuevos en las veredas», «1 techo con paneles solares (mejora de lo existente)». */
function obrasEnPalabras(acciones: { medida: string[]; op: string }[]): string[] {
  const n = new Map<string, number>();
  for (const a of acciones) { const k = `${a.medida.join('+')}|${a.op}`; n.set(k, (n.get(k) ?? 0) + 1); }
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([k, c]) => {
    const [med, op] = k.split('|');
    const [uno, varios] = med.split('+').length === 1 && MEDIDA_TXT[med] ? MEDIDA_TXT[med] : [med.split('+').map((m) => MEDIDA_TXT[m]?.[0] ?? m).join(' + '), med.split('+').map((m) => MEDIDA_TXT[m]?.[1] ?? m).join(' + ')];
    return plural(c, uno, varios) + (OP_TXT[op] ?? '');
  });
}
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

function zonaDe(sel: Seleccion): Polygon | MultiPolygon {
  // F5b: en Explorar la selección puede ser una comuna entera (126 mil objetos, el navegador no aguanta): ahí se usa el cuadrado de 300 m
  // F9: un edificio (huella < 0,03 km²) daba 3 objetos: el contexto pasa al cuadrado de 300 m alrededor
  if (sel.zona && !(enExplorar && zonaFueraDeEscala(sel.zona.geometry))) return sel.zona.geometry;
  const [lon, lat] = sel.punto; const dx = 150 / (111320 * Math.cos(lat * Math.PI / 180)), dy = 150 / 111320;
  return { type: 'Polygon', coordinates: [[[lon - dx, lat - dy], [lon + dx, lat - dy], [lon + dx, lat + dy], [lon - dx, lat + dy], [lon - dx, lat - dy]]] };
}

/** Tubería hasta el modelo (sin resolver). Pura salvo las cargas de datos. */
export async function prepararTuberia(ctx: Pick<Contexto, 'data'>, geom: Polygon | MultiPolygon, op: { actor?: Actor; horizontes?: Partial<Horizontes>; params?: EntradaMilp['params'] } = {}): Promise<Omit<Corrida, 'frente' | 'plan' | 'sol' | 'man' | 'anio'>> {
  const T: Record<string, number> = {}; let t = performance.now(); const marca = (k: string) => { T[k] = Math.round(performance.now() - t); t = performance.now(); };
  const corte = await cortar(geom);
  if (!corte) throw new Error('el corte no devolvió objetos (¿fuera de Gran Santiago?)');
  marca('corte');
  const actor: Actor = op.actor ?? { tipo: 'municipio', cuts: corte.pedazos.map(p => p.cut) };
  const horizontes: Horizontes = { t0: new Date().getFullYear() + 1, H_ejec: 4, H_eval: 'vida_util', ...(op.horizontes ?? {}) };
  const base = ctx.data('');
  const [{ catalogo, precios }, N] = await Promise.all([cargarCatalogo(base.endsWith('/') ? base : base + '/'), cargarReglas(ctx.data)]);
  marca('datos');
  const mon = monedaDe(actor, precios);
  const rc = generarCandidatos(corte, { actor, horizontes, catalogo, precios });
  marca('candidatos');
  const geoms = geomSombra(corte, rc.candidatos, catalogo, precios);
  const fis = matrizImpacto(corte, rc.candidatos, geoms, catalogo, precios, { horizontes, tasa: mon.tasa, agruparPorManzana: true });
  marca('fisica');
  const objetos = new Map(corte.objetos.map(o => [o.id, o]));
  // Patrimonio (ZCH, MH/ZT) de los objetos de calle antes de las reglas: sin esto R06/R07 dan sin_dato en todos (P3).
  await enriquecerPatrimonio(corte.objetos, ctx.data);
  marca('patrimonio');
  const opciones = Object.fromEntries((catalogo as any).opciones?.map((o: any) => [o.id, o.medidas]) ?? []);
  const filt0 = filtrar(rc.candidatos, objetos, { actor, horizontes, opciones }, N);
  const vmap = new Map(filt0.veredictos.map(v => [v.candidato_id, v]));
  const mismo = (a: Candidato, b: Candidato) => { const va = vmap.get(a.id), vb = vmap.get(b.id); return a.relacion === b.relacion && a.p_adopcion?.v === b.p_adopcion?.v && va?.estado === vb?.estado && va?.inicio_min === vb?.inicio_min && (va?.llaves.map(l => l.id).join() === vb?.llaves.map(l => l.id).join()); };
  const pd = podar(rc.candidatos, fis.matriz, fis.grupos, mismo);
  const vivos = new Set(pd.candidatos.map(c => c.id));
  const veredictos: Veredicto[] = filt0.veredictos.filter(v => vivos.has(v.candidato_id));
  marca('reglas_y_poda');
  const entrada: EntradaMilp = {
    actor, horizontes, moneda: { tasa: mon.tasa, clp_kwh: mon.clp_kwh, clp_tco2_no_elec: mon.clp_tco2_no_elec, con_iva: mon.con_iva },
    candidatos: pd.candidatos, veredictos, matriz: fis.matriz, pedazos: corte.pedazos, receptores: corte.receptores,
    grupos: fis.grupos, bloques: fis.sombra.bloques.map(b => ({ y: b.y, W: b.W })),
    catalogo: (catalogo as any).medidas, n_luminarias: corte.objetos.filter(o => o.tipo === 'luminaria').length,
    params: { ...(op.params ?? {}) },
  };
  const modelo = construir(entrada);
  marca('modelo');
  const versiones: Partial<Versiones> = { catalogo: `${(catalogo as any).version ?? '?'}+${hashDe(catalogo).slice(0, 8)}`, reglas: `${N.version}+${hashDe(N.reglas).slice(0, 8)}`, fisica: METODO_FISICA, precios: (precios as any).version ?? 'PreciosSociales2026', codigo: `${VERSION_CANDIDATOS} · ${VERSION_MILP}`, milp: VERSION_MILP };
  return { corte, objetos, entrada, modelo, N, podados: pd.podados.length, fuera: modelo.fuera_de_ventana.length + filt0.fuera_de_ventana.length, versiones, run_id: runId({ s: corte.snapshot_id, actor, horizontes, v: versiones, c: corte.corte }), tiempos: T };
}

function elegirPlan(sol: Solucion) {
  if (!C) return;
  C.sol = sol;
  C.plan = compilar(sol, { entrada: C.entrada, objetos: C.objetos, snapshot_id: C.corte.snapshot_id, run_id: C.run_id, versiones: C.versiones, punto_frente: { eje_adaptacion: sol.adapt, eje_mitigacion: sol.mitig, referencia: {} } });
  C.anio = C.plan.horizontes.t0 + C.plan.horizontes.H_ejec;
  if (C.frente) C.contrafactual = ((f) => { const cf = crearContrafactual(C!.modelo, motorWorker, C!.frente!, sol, C!.run_id); return enCola(() => cf(f)); }) as Corrida['contrafactual'];
  pintar();
}
function pintar() {
  if (!C?.plan || !ctxG || !activo) return;
  const v = ctxG.escenario?.().variante ?? 'B';
  mostrarPlanNativo(ctxG.map, C.corte, C.plan, C.anio, v);   // una escritura por plan; año y A/B sin reescribir datos (doc 15 T3)
  if (enExplorar) { if (v === 'B') quitarDiagnostico(ctxG.map); else mostrarDiagnostico(ctxG.map, C.corte); leyendaPlan(); }
  if (enExplorar) { columnaVisible(ctxG.map, v !== 'B'); pinesObras(ctxG.map, v === 'B'); if (v === 'B') { offTipDiag?.(); offTipDiag = null; } }
  const h = document.getElementById('s50-hash'); if (h) h.textContent = `escena ${aplicar(C.corte, C.plan, C.anio).hash} · año ${C.anio}`;
}

function onClickPlan(e: MapMouseEvent) {
  if (!C?.plan || !ctxG) return;
  const f = ctxG.map.queryRenderedFeatures(e.point, { layers: CAPAS_PLAN.filter(id => ctxG!.map.getLayer(id)) })[0];
  if (!f) return;
  const acc = C.plan.acciones.find(a => a.accion_id === f.properties?.accion_id); if (!acc) return;
  const cand = C.entrada.candidatos.find(c => c.id === acc.candidato_id);
  const ch = cadena(acc, { plan: C.plan, objeto: C.objetos.get(cand?.objeto_id ?? acc.target_id), candidato: cand, veredicto: C.entrada.veredictos.find(v => v.candidato_id === acc.candidato_id), manifiesto: C.man ?? undefined });
  const html = `<div style="max-width:340px;max-height:300px;overflow:auto;font:12px system-ui"><b>${esc(acc.target_id)}</b><br>${ch.map(x => `<div><span style="opacity:.6">${x.paso}</span> · <b>${esc(x.titulo)}</b>: ${esc(x.detalle)}${x.conf ? ` <i>(${x.conf})</i>` : ''}${x.fuente ? ` <span style="opacity:.6">[${esc(x.fuente)}]</span>` : ''}</div>`).join('')}</div>`;
  popup?.remove(); popup = new maplibregl.Popup({ maxWidth: '360px' }).setLngLat(e.lngLat).setHTML(html).addTo(ctxG.map);
}

// ── F5b: estado inicial visible, leyenda y tooltip (Explorar) ───────────────────────────────────
const NOMBRE_TIPO: Record<string, string> = { edificio: 'Edificios', techo: 'Techos', fachada: 'Fachadas', tramo: 'Calles', vereda: 'Veredas', arbol: 'Árboles',
  estacionamiento: 'Estacionamientos', manzana: 'Manzanas', sitio: 'Sitios eriazos', luminaria: 'Luminarias', cable: 'Cables aéreos' };
const COLOR_TIPO: Record<string, string> = { edificio: '#9aa7ff', techo: '#ff7ad9', fachada: '#ff9f43', tramo: '#e8e8e8', vereda: '#4dd0e1', arbol: '#5ee36a',
  estacionamiento: '#c792ea', manzana: '#ffd54f', sitio: '#a5d6a7', luminaria: '#fff176', cable: '#ef5350' };   // = diagnostico.ts
const MEDIDA: Record<string, string> = { arbol_porte_bajo: 'Árboles de porte bajo', arbol_vereda: 'Árboles en la vereda', asfalto_silencioso: 'Asfalto silencioso',
  fv: 'Paneles solares en techos', led_calido_fco: 'Luminarias LED cálidas', parking_a_plaza: 'Estacionamiento a plaza', retiro_cables_desuso: 'Retiro de cables en desuso',
  techo_frio: 'Techo frío (claro)', toldo: 'Toldos de sombra' };
const humano = (m: string) => { if (MEDIDA[m]) return m.split('+').map((x) => MEDIDA[x] ?? x).join(' + '); const t = m.replace(/[_+]/g, ' ').replace(/\s+/g, ' ').trim(); return t.charAt(0).toUpperCase() + t.slice(1); };
let corteIni: { clave: string; corte: CorteListo } | null = null;
// F9: con el plan a la vista, la columna de estratos del núcleo se oculta (tapaba la obra) y cada obra lleva un pin con su nombre
const CAPAS_COL = ['col', 'col-hl', 'col-halo-glow', 'col-sub', 'col-sub-l'];
function columnaVisible(map: MLMap, on: boolean) {
  for (const id of CAPAS_COL) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
  document.body.classList.toggle('s50-sin-columna', !on);
}
let pines: maplibregl.Marker[] = [];
function quitarPines() { for (const m of pines) m.remove(); pines = []; }
const centro = (g: any): [number, number] => {
  const pts: number[][] = []; const rec = (c: any) => { if (typeof c?.[0] === 'number') pts.push(c); else if (Array.isArray(c)) c.forEach(rec); };
  rec(g?.type === 'GeometryCollection' ? g.geometries.map((x: any) => x.coordinates) : g?.coordinates);
  const n = pts.length || 1; return [pts.reduce((a, p) => a + p[0], 0) / n, pts.reduce((a, p) => a + p[1], 0) / n];
};
function pinesObras(map: MLMap, on: boolean) {
  quitarPines();
  if (!on || !C?.plan) return;
  if (!document.getElementById('s50-pin-css')) { const st = document.createElement('style'); st.id = 's50-pin-css';
    st.textContent = `.s50-pin{pointer-events:none;display:flex;flex-direction:column;align-items:center}.s50-pin .et{background:rgba(9,9,13,.92);border:1px solid var(--c);color:#fff;font:11px/1.3 'IBM Plex Mono',monospace;padding:3px 8px;border-radius:6px;white-space:nowrap;box-shadow:0 2px 10px rgba(0,0,0,.5)}
.s50-pin .et b{color:var(--c)}.s50-pin .pt{width:16px;height:16px;border-radius:50%;border:3px solid #fff;background:var(--c);margin-top:3px;box-shadow:0 0 0 4px rgba(255,255,255,.2),0 0 16px var(--c)}
body.inmersion .s50-pin,body.modo-neteo .s50-pin{display:none!important}`; document.head.appendChild(st); }
  // un pin por obra (hasta 25); si hay más, uno por tipo de obra con su cantidad. La posición sale del objeto sobre el que actúa la obra.
  const objs = new Map(C.corte.objetos.map((o: any) => [String(o.id), o]));
  const posDe = (acc: any): [number, number] | null => {
    const id = String(acc.target_id); const cand: any = C!.entrada.candidatos.find((c: any) => c.id === acc.candidato_id);
    const ids = [cand?.objeto_id, id, id.replace(/^(tree|shade|plaza|pv):new:/, '').replace(/:\d+$/, '')].filter(Boolean).map(String);
    let o: any = null; for (const k of ids) { o = (C!.objetos as any).get?.(k) ?? objs.get(k); if (o) break; }
    if (!o) return null; const ll = o.ancla ?? centro(o.geom); return Number.isFinite(ll?.[0]) && Number.isFinite(ll?.[1]) ? ll : null;
  };
  const obras = C.plan.acciones.map((acc: any) => ({ acc, ll: posDe(acc), k: acc.op === 'remove' || acc.op === 'del' ? 'Se retira' : humano(acc.medida.join('+')), anio: Math.floor(Number(acc.params?.anio_ejec ?? C!.anio)) }))
    .filter((x: any) => x.ll);
  const grupos = new Map<string, any>();
  for (const x of obras) { const g = grupos.get(x.k); if (g) g.n++; else grupos.set(x.k, { ...x, n: 1 }); }
  const lista = obras.length <= 25 ? obras.map((x: any) => ({ ...x, n: 1 })) : [...grupos.values()];
  const COLORES = ['#3ddc84', '#fbbf24', '#4fa3ff', '#f472b6', '#a78bfa', '#ff9f43'];
  const colorDe = new Map([...grupos.keys()].map((k, i) => [k, k === 'Se retira' ? '#ff5d5d' : COLORES[i % COLORES.length]]));
  for (const x of lista) {
    const el = document.createElement('div'); el.className = 's50-pin'; el.style.setProperty('--c', colorDe.get(x.k) ?? '#3ddc84');
    el.innerHTML = `<div class="et"><b>${esc(x.k)}</b>${x.n > 1 ? ` ×${x.n}` : ''} · ${x.anio}</div><div class="pt"></div>`;
    pines.push(new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(x.ll).addTo(map));
  }
}
let offTipDiag: (() => void) | null = null;
function tooltipDiagnostico(map: MLMap, objetos: Map<string, any>) {
  offTipDiag?.(); offTipDiag = null;
  const ids = (map.getStyle()?.layers ?? []).map((l) => l.id).filter((id) => id.startsWith('s2050-diag-') && id !== 's2050-diag-corte' && id !== 's2050-diag-pedazos');
  offTipDiag = tooltip(map, ids, (f) => { const p: any = f.properties; if (!p?.tipo) return null; const o = objetos.get(String(p.id));
    const alt = o?.attrs?.altura?.v; return `<b>${esc(NOMBRE_TIPO[p.tipo]?.replace(/s$/, '') ?? p.tipo)}</b>${alt ? ` · ${esc(String(alt))} m` : ''}<br><small>${p.ctx == 1 ? 'contexto, fuera del corte' : 'dentro de la zona'} · clic para ver su ficha</small>`; });
}
let offTip: (() => void) | null = null;
let enExplorar = false;
/** Antes de calcular: lo que hay hoy en la zona (objetos del corte coloreados por tipo) y el contorno del pedazo. */
async function vistaInicial(map: MLMap, geom: Polygon | MultiPolygon) {
  const clave = JSON.stringify(geom.coordinates).slice(0, 200);
  try {
    if (corteIni?.clave !== clave) { const c = await cortar(geom); if (!c) return; corteIni = { clave, corte: c }; }
    if (!activo || C?.plan) return;
    mostrarDiagnostico(map, corteIni.corte);
    tooltipDiagnostico(map, new Map(corteIni.corte.objetos.map((o: any) => [String(o.id), o])));
    leyendaInicial(corteIni.corte);
  } catch (e) { console.warn('[sector2050] vista inicial', e); }
}
function leyendaInicial(corte: CorteListo) {
  const n: Record<string, number> = {}; for (const o of corte.objetos) n[o.tipo] = (n[o.tipo] ?? 0) + 1;
  leyenda({ titulo: 'El sector 2050 · hoy', explica: 'Lo que hay hoy en la zona, por tipo.',
    seleccion: { etiqueta: corte.pedazos.map((p) => p.nombre).join(' + '), valor: `${num(corte.objetos.length, 0)} objetos`, color: '#a78bfa' },
    items: Object.entries(n).sort((a, b) => b[1] - a[1]).map(([t, k]) => ({ color: COLOR_TIPO[t] ?? '#888', etiqueta: NOMBRE_TIPO[t] ?? t, n: k, forma: ['arbol', 'luminaria', 'sitio', 'techo'].includes(t) ? 'punto' as const : ['tramo', 'vereda', 'cable', 'fachada'].includes(t) ? 'linea' as const : 'cuadro' as const })),
    nota: 'Clic en un objeto: su ficha.' });
}
function leyendaPlan() {
  if (!C?.plan || !C.sol) return;
  const fc = featuresPlan(C.corte, C.plan); const g = new Map<string, { c: string; n: number; anio: number }>();
  for (const f of fc.features) { const p: any = f.properties; if (p.estado === 'sin_cambio') continue;
    const k = p.estado === 'eliminado' ? 'Se retira' : humano(p.medida || p.estado); const x = g.get(k) ?? { c: p.estado === 'eliminado' ? '#ff5d5d' : p.color, n: 0, anio: p.anio_ejec }; x.n++; x.anio = Math.min(x.anio, p.anio_ejec); g.set(k, x); }
  const v = ctxG?.escenario?.().variante ?? 'B';
  leyenda({ titulo: `El plan · año ${C.anio}`, explica: v === 'A' ? 'Variante A: la zona hoy, sin el plan. Pasa a B para ver las obras.' : 'Obras que el plan propone, coloreadas por tipo. Mueve el año abajo: cada obra aparece cuando se ejecuta y los árboles crecen.',
    seleccion: { etiqueta: `${num(C.plan.acciones.length, 0)} obras · ${C.corte.pedazos.map((p) => p.nombre).join(' + ')}`, valor: `$${num(C.sol.costo, 0)} M`, color: '#3ddc84' },
    items: [...g.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 9).map(([k, x]) => ({ color: x.c, etiqueta: k, n: x.n })).concat([{ color: '#8a8f98', etiqueta: 'Sin cambio', n: undefined as any }]),
    nota: 'Pasa el mouse por una obra para ver qué es; haz clic para ver por qué se eligió.' });
}

// ── Panel ────────────────────────────────────────────────────────────────────────────────────────
const SALIDAS = import.meta.glob('./salidas/{resumen,ficha_idi,paccc,respuesta,camino}.ts');

async function correr(el: HTMLElement, ctx: Pick<Contexto, 'data'>, sel: Seleccion) {
  dataG = ctx.data;
  const $ = (id: string) => el.querySelector<HTMLElement>('#' + id)!;
  const est = $('s50-estado'); const log = (s: string) => { est.innerHTML += `<div>${s}</div>`; };
  est.innerHTML = '';
  const t0 = performance.now(); let tick = 0;
  const prog = (pct: number, txt: string) => { const b = el.querySelector<HTMLElement>('#s50-prog'); if (!b) return; b.hidden = false; b.querySelector<HTMLElement>('i')!.style.width = `${pct}%`; b.querySelector('span')!.textContent = txt; };
  const btn = el.querySelector<HTMLButtonElement>('#s50-run'); if (btn) { btn.disabled = true; btn.textContent = 'Calculando…'; }
  clearInterval(tick); tick = window.setInterval(() => { const sp = el.querySelector('#s50-prog span'); if (sp && /buscando/i.test(sp.textContent ?? '')) sp.textContent = `Buscando la mejor combinación de obras… ${Math.round((performance.now() - t0) / 1000)} s (suele tomar ~40 s)`; }, 1000);
  prog(8, 'Reuniendo lo que hay en la zona…');
  const H = Number(($('s50-H') as HTMLSelectElement).value);
  const actorTipo = ($('s50-actor') as HTMLSelectElement).value;
  const metaRuido = Number(($('s50-meta-ruido') as HTMLInputElement).value) || null;
  try {
    log('① corte, ② candidatos y física, ③ reglas…');
    const prep = await prepararTuberia(ctx, zonaDe(sel), {
      horizontes: { H_ejec: H },
      actor: actorTipo === 'privado' ? { tipo: 'privado', predios: [] } : undefined,
      params: { metas: { ruido_residentes: metaRuido, area_verde_m2: null, luz_pct: null, cubierta_fresca_m2: null } },
    });
    C = { ...prep, frente: null, plan: null, sol: null, man: null, anio: prep.entrada.horizontes.t0 };
    prog(35, `Buscando la mejor combinación de obras… (${num(prep.entrada.candidatos.length, 0)} posibles)`);
    const m = C.modelo;
    log(`corte ${C.corte.pedazos.map(p => p.nombre).join(' + ')} · ${C.entrada.candidatos.length} candidatos (${C.podados} podados por dominancia, ${C.fuera} fuera de ventana) · ${m.vars.length} binarias · ${m.grupos.length} grupos de sombra · ${m.fachadas.length} fachadas · ${Object.entries(C.tiempos).map(([k, v]) => `${k} ${v} ms`).join(', ')}`);
    if (m.vars.length > 1500) log(`<b>aviso</b>: ${m.vars.length} binarias supera el tope interactivo medido (~1.500, §15.1); cada resolución puede tocar el límite de 10 s (respaldo §8.7: cortar más chico).`);
    for (const a of m.avisos) log('aviso: ' + esc(a));
    log('④ MILP: holguras lexicográficas, tabla de pagos y frente AUGMECON2 (highs-js ' + HIGHS_VERSION + ' en Worker)…');
    const lista = $('s50-frente'); lista.innerHTML = '';
    const boton = (s: Solucion) => {
      const b = document.createElement('button'); b.className = 's50-pt';
      b.textContent = `${plural(s.elegidas.length, 'obra', 'obras')} · $${fmt(s.costo, 0)} M${s.mitig > 0.05 ? ` · ahorran $${fmt(s.mitig)} M al año` : ''}${s.adapt >= 1 ? ` · sombra ${fmt(s.adapt, 0)}` : ''}`;
      b.title = 'Sombra: puntos de sombra nueva en veredas y techos. Ahorro: millones de pesos al año en energía y emisiones evitadas.';
      b.onclick = () => { elegirPlan(s); resumen(el); };
      lista.appendChild(b);
    };
    const fr = await enCola(() => frente(m, motorWorker, boton));   // se muestran a medida que llegan…
    lista.innerHTML = ''; fr.planes.forEach(boton);        // …y al final solo los no dominados
    C.frente = fr;
    C.man = manifiesto({
      run_id: C.run_id, snapshot_id: C.corte.snapshot_id, versiones: C.versiones,
      solver: { nombre: 'highs-js', version: HIGHS_VERSION, gap: m.p.gap, tiempo_s: fr.ms_total / 1000, estado: fr.planes.length ? 'ok' : 'sin_solucion', resoluciones: fr.resoluciones },
      actor: C.entrada.actor, horizontes: C.entrada.horizontes, corte: C.corte.corte,
      parametros_usuario: { referencia: {}, metas: m.p.metas as any, pesos_equidad: { phi: m.p.phi }, fondos: {}, B_factor: m.p.B_factor, f_margen: m.p.f_margen },
      comunidad: { decisiones: [], observaciones: [] }, fuentes: [], planes: [],
    });
    log(`frente: ${fr.planes.length} planes en ${fmt(fr.ms_total / 1000)} s (${fr.resoluciones} resoluciones, la más lenta ${fmt(fr.ms_max / 1000)} s). Holgura mínima de metas ${fmt(fr.holgura_min, 3)} ${Object.entries(fr.holguras).map(([k, v]) => v > 1e-6 ? `· meta ${k} no se alcanza por ${fmt(v)}` : '').join(' ')}`);
    log(`resoluciones: ${fr.registro.map(r => `${r.etapa} ${fmt(r.ms / 1000)} s${r.estado === 'Optimal' ? '' : ' (' + r.estado + ')'}${gapTxt(r.gap)}`).join(' · ')}`);
    for (const a of fr.avisos) log('aviso: ' + esc(a));
    clearInterval(tick);
    prog(100, fr.planes.length ? `Plan listo en ${Math.round((performance.now() - t0) / 1000)} s` : 'No se encontró un plan con este presupuesto');
    el.querySelector('#s50-prog')?.classList.add('listo');
    if (btn) { btn.disabled = false; btn.textContent = 'Recalcular el plan'; }
    // en Explorar el plan se ve de inmediato: el A/B global pasa a B (el plan); A = la zona hoy
    if (enExplorar && fr.planes[0] && ctxG?.escenario?.().variante !== 'B') document.querySelector<HTMLButtonElement>('#g-ab button[data-v=B]')?.click();
    if (fr.planes[0]) elegirPlan(fr.planes[0]);
    resumen(el);
    // §A1: el plan elegido se re-resuelve en segundo plano con z_f binaria (10 s), partiendo de él; si mejora, se redibuja.
    const elegido = fr.planes[0];
    if (elegido && m.zIdx.length) enCola(() => resolverFinal(m, motorWorker, fr, elegido)).then(sf => {
      if (sf !== elegido && C?.sol === elegido) { elegirPlan(sf); resumen(el); log(`verificación con decisiones enteras: el plan se ajustó (${sf.estado}${gapTxt(sf.gap)})`); }
      else log('verificación con decisiones enteras: el plan se mantiene igual');
    }).catch(err => log('plan final: ' + esc(String(err))));
    // §A2: umbral sin evaluación ex ante (umbral_rs_utm, 2.500 UTM por defecto) como contrafactual con evaluación ex ante, en segundo plano.
    if (elegido && m.proyectos.length) enCola(() => contrafactualRS(C!.entrada, motorWorker, fr, elegido)).then(rs => {
      const o = el.querySelector<HTMLElement>('#s50-rs'); if (!o) return;
      o.innerHTML = !rs.resultados.length ? '' : `<b>${m.p.umbral_rs_utm.toLocaleString('es-CL')} UTM</b>: ${rs.mejor ? `si ${rs.mejor.proyectos.map(esc).join(' + ')} pasa${rs.mejor.proyectos.length > 1 ? 'n' : ''} por evaluación ex ante, el plan gana sombra ${fmt(rs.mejor.delta_adapt, 0)} y energía $${fmt(rs.mejor.delta_mitig)} M/año, con ~${rs.mejor.demora_meses} meses de atraso` : 'pasar por evaluación ex ante no mejora el plan'}${rs.aviso ? ' · ' + esc(rs.aviso) : ''}`;
    }).catch(err => log(`${m.p.umbral_rs_utm.toLocaleString('es-CL')} UTM: ` + esc(String(err))));
  } catch (err) {
    clearInterval(tick); prog(100, 'No se pudo calcular: ' + String((err as Error).message ?? err)); el.querySelector('#s50-prog')?.classList.add('mal');
    if (btn) { btn.disabled = false; btn.textContent = 'Calcular plan →'; }
    log(`<b style="color:#ff6b6b">error</b>: ${esc(String((err as Error).message ?? err))}`);
  }
}

/** F3b (QA3 G6): por qué el plan tiene las obras que tiene (presupuesto SINIM de la zona). */
function porQue(s: Solucion): string {
  if (!C) return '';
  const B = C.corte.pedazos.reduce((a, pd) => a + (pd.B_ref ?? 0), 0);
  const pres = `Presupuesto: $${fmt(B, 0)} M (inversión municipal SINIM, por población).`;
  if (!s.elegidas.length) return `${pres} Con ese monto y las reglas vigentes ninguna obra posible mejora la zona.`;
  const uso = B > 0 ? s.costo / B : 0;
  if (uso > 0.9) return `${pres} El plan usa $${fmt(s.costo, 0)} M: ${s.elegidas.length < 5 ? 'por eso son pocas obras, ' : ''}el dinero alcanza justo para ${s.elegidas.length === 1 ? 'esta' : 'estas'}.`;
  return `${pres} El plan usa $${fmt(s.costo, 0)} M (${fmt(uso * 100, 0)} %). No gasta todo porque las demás obras posibles no cumplen las reglas (norma, cables, ancho de vereda) o aportan muy poco para lo que cuestan.`;
}

function resumen(el: HTMLElement) {
  if (!C?.plan || !C.sol) return;
  const $ = (id: string) => el.querySelector<HTMLElement>('#' + id)!;
  const p = C.plan, s = C.sol;
  C.man && !C.man.planes.includes(p.plan_id) && C.man.planes.push(p.plan_id);
  const r = rangoAnios(p);
  // F12 (V5 §5): sin ids de depuración en pantalla y sin columnas en 0
  console.debug('[sector2050]', p.plan_id, p.run_id);
  const ind = Object.values(s.indicadores);
  const col = (k: 'adapt' | 'mitig' | 'capex_mclp' | 'residentes_ruido') => ind.some((v) => Math.abs((v as any)[k] ?? 0) >= 0.5);
  const cols: ['adapt' | 'mitig' | 'capex_mclp' | 'residentes_ruido', string, number][] = ([['adapt', 'sombra', 0], ['mitig', 'ahorro M$/año', 1], ['capex_mclp', 'inversión M$', 0], ['residentes_ruido', 'vecinos bajo 65/55 dB', 0]] as ['adapt' | 'mitig' | 'capex_mclp' | 'residentes_ruido', string, number][]).filter(([k]) => col(k));
  const filas = Object.entries(s.indicadores).map(([cut, v]) => `<tr><td>${cut === 'total' ? '<b>total</b>' : esc(titulo(C!.corte.pedazos.find(x => x.cut === cut)?.nombre ?? cut))}</td>${cols.map(([k, , d]) => `<td>${fmt((v as any)[k] ?? 0, d)}</td>`).join('')}</tr>`).join('');
  $('s50-plan').innerHTML = `
    ${p.acciones.length < 5 ? `<div class="s50-pocas" style="margin:6px 0;padding:7px 9px;border-left:3px solid #fbbf24;background:rgba(251,191,36,.1);border-radius:6px;font-size:12.5px"><b>${p.acciones.length ? `Pocas obras: el plan solo propone ${plural(p.acciones.length, 'obra', 'obras')}.` : 'El plan no propone obras.'}</b> ${p.acciones.length ? `En el mapa ${p.acciones.length === 1 ? 'está marcada' : 'están marcadas'} con ${p.acciones.length === 1 ? 'un pin' : 'pines'}. ` : ''}Abajo, por qué.</div>` : ''}
    <div class="s50-obras"><b>${p.acciones.length ? `El plan propone ${plural(p.acciones.length, 'obra', 'obras')}:` : 'El plan no propone obras.'}</b>${p.acciones.length ? `<ul>${obrasEnPalabras(p.acciones).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}</div>
    <div class="s50-porque" style="font-size:12px;opacity:.85">${porQue(s)}</div>
    <table class="s50-t"><tr><th>zona</th>${cols.map(([, t]) => `<th>${t}</th>`).join('')}</tr>${filas}</table>
    ${s.utm.filter(u => u.capex_mclp > 0).length ? `<div style="font-size:12px">Proyectos sobre ${(C.modelo?.p.umbral_rs_utm ?? 2500).toLocaleString('es-CL')} UTM necesitan evaluación del Ministerio de Desarrollo Social: ${s.utm.filter(u => u.capex_mclp > 0).map(u => `${esc(C!.corte.pedazos.find(x => x.cut === u.cut)?.nombre ?? u.cut)}, ${esc(u.familia.replace(/_/g, ' '))}: $${fmt(u.capex_mclp, 0)} M${u.tope_mclp ? ` (tope sin evaluación $${fmt(u.tope_mclp, 0)} M)` : ', con evaluación'}`).join('; ')}</div>` : ''}
    ${s.activas.length ? `<div>restricciones activas: ${s.activas.map(esc).join('; ')}</div>` : ''}
    <label>año <input type="range" id="s50-anio" min="${r.min}" max="${r.max}" step="1" value="${C.anio}"><output id="s50-anio-o">${C.anio}</output></label>
    <div style="font-size:11px;opacity:.7">años con obras: ${r.marcas.join(', ')} · «Antes» muestra la zona hoy y «Después», con el plan</div>
    <div id="s50-hash" hidden></div>
    <div class="s50-bot"><button id="s50-curva">curva valor-presupuesto</button><button id="s50-dl">plan.json + run_manifest.json</button></div>
    <div id="s50-curva-o"></div>
    <div id="s50-rs" style="font-size:11px"></div>
    <div style="font-size:11px">${s.gap !== null && s.gap > 1e-4 ? `Este plan está a lo más a ${fmt(s.gap * 100)} % del mejor posible` : 'Es el mejor plan posible con estas reglas'} · ${plural(s.indicadores.total.residentes_ruido ?? 0, 'vecino queda', 'vecinos quedan')} bajo 65 dB de día y 55 dB de noche</div>
    ${C.frente ? `<div><b>¿Qué priorizar?</b> Mueve hacia más sombra o más ahorro de energía y se recalcula el plan<br>
      <label>sombra <input type="range" id="s50-ref-a" min="${C.frente.nadir.adapt}" max="${C.frente.ideal.adapt}" step="any" value="${s.adapt}"></label>
      <label>energía <input type="range" id="s50-ref-m" min="${C.frente.nadir.mitig}" max="${Math.max(C.frente.ideal.mitig, C.frente.nadir.mitig + 1e-6)}" step="any" value="${s.mitig}"></label>
      <span id="s50-ref-o" style="font-size:11px;opacity:.7"></span></div>` : ''}
    <div class="s50-bot"><button id="s50-fondos">valor de postular a fondos</button></div><div id="s50-fondos-o" style="font-size:11px"></div>
    <div><b>observación vecinal</b> (respuesta fundada, art. 34 Ley 21.455)<br><textarea id="s50-obs" rows="2" style="width:100%" placeholder="ej.: queremos más árboles en esta cuadra"></textarea><button id="s50-obs-b">responder</button><div id="s50-obs-o" style="font-size:11px"></div></div>
    <div id="s50-salidas"></div>`;
  const sl = $('s50-anio') as HTMLInputElement;
  sl.oninput = () => { C!.anio = Number(sl.value); $('s50-anio-o').textContent = sl.value; if (ctxG) ponerAnio(ctxG.map, C!.anio); (window as any).__visor?.sims?.rangoAnio?.(r.min, r.max, C!.anio); if (enExplorar) leyendaPlan(); };   // rAF + global-state
  if (enExplorar) (window as any).__visor?.sims?.rangoAnio?.(r.min, r.max, C.anio);
  $('s50-dl').onclick = () => { descargar(`${p.plan_id.replace(/:/g, '_')}.json`, p); if (C!.man) descargar('run_manifest.json', C!.man); };
  $('s50-curva').onclick = async () => {
    const o = $('s50-curva-o'); o.textContent = 'calculando (6 resoluciones por comuna)…';
    if (!C?.frente) return;
    const ref = { adapt: s.adapt, mitig: s.mitig }; const out: string[] = [];
    for (const pd of C.corte.pedazos) {
      const cv = await enCola(() => curvaPresupuesto(C!.entrada, motorWorker, pd.cut, C!.frente!, ref));
      out.push(`<div><b>${esc(pd.nombre)}</b>: ${cv.map(x => `${x.factor}×B ($${fmt(x.B_mclp, 0)} M) → ADAPT ${fmt(x.adapt, 0)}, MITIG ${fmt(x.mitig)}`).join(' · ')}</div>`);
      o.innerHTML = out.join('');
    }
  };
  if (C.frente) {
    let tmo: ReturnType<typeof setTimeout> | undefined;
    const mover = () => { clearTimeout(tmo); tmo = setTimeout(async () => {
      const ref = { adapt: Number(($('s50-ref-a') as HTMLInputElement).value), mitig: Number(($('s50-ref-m') as HTMLInputElement).value) };
      $('s50-ref-o').textContent = 'resolviendo…';
      const sn = await enCola(() => navegar(C!.modelo, motorWorker, C!.frente!, ref));
      $('s50-ref-o').textContent = `${sn.estado} en ${fmt(sn.ms / 1000)} s${gapTxt(sn.gap)}`;
      elegirPlan(sn); resumen(el);
    }, 400); };
    $('s50-ref-a').onchange = mover; $('s50-ref-m').onchange = mover;
  }
  $('s50-fondos').onclick = async () => {
    const o = $('s50-fondos-o'); o.textContent = 'resolviendo con cada fondo ganado…';
    try {
      const fj = await (await fetch(dataG('sim/sector2050/web/fondos.json'))).json();
      const r = await enCola(() => valorFondos(C!.entrada, motorWorker, C!.frente!, { adapt: s.adapt, mitig: s.mitig }, fj.fondos as FondoDef[], undefined, s));
      const o2 = el.querySelector<HTMLElement>('#s50-fondos-o') ?? o;   // el panel pudo redibujarse mientras resolvía
      o2.innerHTML = r.no_disponibles.map(f => `<div><b>${esc(f.id)}</b>: no disponible. ${esc(f.motivo)}</div>`).join('') + r.fondos.map(f => `<div><b>${esc(f.id)}</b> (p = ${f.p}): si gana, sombra ${f.delta_adapt >= 0 ? '+' : ''}${fmt(f.delta_adapt, 0)} y energía ${f.delta_mitig >= 0 ? '+' : ''}$${fmt(f.delta_mitig)} M/año con ${f.si_gana.acciones_fondo} acciones financiadas; <b>postular vale ${fmt(f.esperado_adapt, 0)} h·m de sombra esperadas</b></div>`).join('') + `<div style="opacity:.7">Respaldo del §8.5: cada fondo como llave determinista con monto (tope) y demora; el plan propio no depende de ningún fondo. Probabilidades S salvo Espacios Públicos (B, dato nacional).</div>`;
    } catch (err) { o.textContent = 'error: ' + String((err as Error).message ?? err); }
  };
  $('s50-obs-b').onclick = async () => {
    const o = $('s50-obs-o'); const texto = ($('s50-obs') as HTMLTextAreaElement).value.trim(); if (!texto) return;
    o.textContent = 'respondiendo (con contrafactual del solver)…';
    try {
      const ob = confirmar(registrarObservacion({ texto, fecha: new Date().toISOString().slice(0, 10) }), 'panel');
      const r: any = await responder(ob, { plan: p, candidatos: C!.entrada.candidatos, veredictos: C!.entrada.veredictos, objetos: C!.corte.objetos, normativa: C!.N, matriz: C!.entrada.matriz, receptores: C!.corte.receptores, contrafactual: C!.contrafactual });
      (C!.respuestas ??= []).push(r);
      o.innerHTML = `<b>${esc(String(r.estado))}${r.capa ? ' · ' + esc(String(r.capa)) : ''}</b>: ${esc(String(r.texto))}`;
    } catch (err) { o.textContent = 'error: ' + String((err as Error).message ?? err); }
  };
  const sal = $('s50-salidas');
  const nombres = Object.keys(SALIDAS);
  sal.innerHTML = nombres.length ? `<div>salidas (P3): ${nombres.map(n => `<button data-s="${esc(n)}">${esc(n.replace('./salidas/', '').replace('.ts', ''))}</button>`).join(' ')}</div>` : '';
  sal.querySelectorAll<HTMLButtonElement>('button[data-s]').forEach(b => b.onclick = async () => {
    const mod: any = await SALIDAS[b.dataset.s!]();
    await mod.default?.({ plan: p, manifiesto: C!.man, corte: C!.corte, entrada: C!.entrada, veredictos: C!.entrada.veredictos, candidatos: C!.entrada.candidatos, solucion: s, frente: C!.frente, respuestas: C!.respuestas });
  });
  pintar();
}

const modulo: ModuloSim = {
  id: 'sector2050',
  nombre: 'El sector 2050',
  pregunta: '¿Qué conviene hacer en este pedazo de ciudad con la plata de cada comuna, qué lo impide y cómo se ve el plan año a año?',
  estratos: ['ciudad', 'luz', 'gente', 'norma'],
  ciencia: {
    metodo: 'MILP exacto (cobertura máxima de sombra, ruido en energía, presupuesto y mantención por comuna y tramo, tope sin evaluación ex ante de 2.500 UTM (PMU), metas elásticas lexicográficas) y frente ε AUGMECON2; highs-js en Worker.',
    refs: ['Church y ReVelle 1974 (cobertura máxima)', 'Mavrotas y Florios 2013 (AUGMECON2)', 'Wierzbicki 1980 (punto de referencia)', 'MDSF, Precios Sociales 2026', 'NIP 2026 (exención 5.000 UTM)', 'Ley de Presupuestos 2026, glosa 05 PMU (2.500 UTM)', 'GORE RM Res. 694/2026 (FRIL solo rural)', 'SINIM 2023-2025 (IADM22, ITER008)'],
  },
  orden: 50,
  escala: { zoomMin: 15, zoomMax: 19 },
  init(ctx) {
    ctxG = ctx;
    ctx.alCambiarEscenario((e) => {
      // el slider de año global recorre el plan (rangoAnio lo ajusta a los años del plan mientras el módulo está activo)
      if (enExplorar && C?.plan && e.anio !== C.anio) { C.anio = e.anio; ponerAnio(ctx.map, C.anio); const sl = document.getElementById('s50-anio') as HTMLInputElement | null; if (sl) { sl.value = String(e.anio); document.getElementById('s50-anio-o')!.textContent = String(e.anio); } }
      pintar();
    });
  },
  activar(ctx, on) {
    activo = on; ctxG = ctx; enExplorar = on;
    const map: MLMap = ctx.map;
    document.body.classList.toggle('s50-explorar', on);
    offTip?.(); offTip = null;
    if (on) {
      map.on('click', onClickPlan); pintar();
      if (!C?.plan) { const c = map.getCenter(); vistaInicial(map, zonaDe({ tipo: 'punto', punto: [c.lng, c.lat] })); }
      offTip = tooltip(map, CAPAS_PLAN, (f) => { const p: any = f.properties; if (!p || p.estado === 'sin_cambio') return null;
        return `<b>${esc(p.estado === 'eliminado' ? 'Se retira' : humano(p.medida || p.estado))}</b><br><small>${p.anio_ejec > (C?.anio ?? 0) ? `se ejecuta en ${p.anio_ejec}` : `hecho en ${p.anio_ejec}`}${p.incentivo == 1 ? ' · con incentivo a privados' : ''} · clic para ver por qué</small>`; });
      if (!document.getElementById('s50-css')) { const st = document.createElement('style'); st.id = 's50-css'; st.textContent = 'body.s50-explorar .s2050-diag-leyenda{display:none}'; document.head.appendChild(st); }
    } else {
      map.off('click', onClickPlan); quitarPlan(map); quitarDiagnostico(map); popup?.remove();
      offTipDiag?.(); offTipDiag = null; quitarPines(); columnaVisible(map, true);
      const a = document.getElementById('g-anio') as HTMLInputElement | null; if (a) { a.min = '2014'; a.max = '2040'; }
    }
  },
  async leer(_ctx, sel): Promise<Lectura[]> {
    if (!C) return [];
    const s = C.sol;
    const out: Lectura[] = [{ estrato: 'ciudad', etiqueta: 'Objetos del corte', valor: C.corte.objetos.length, nivel: Math.min(1, C.corte.objetos.length / 5000), confianza: 'medido', fuente: 'sector2050 · corte', detalle: `${C.corte.pedazos.length} comuna(s)` }];
    if (s && C.plan) out.push({ estrato: 'norma', etiqueta: 'Cambios del plan', valor: C.plan.acciones.length, nivel: Math.min(1, C.plan.acciones.length / 300), confianza: 'modelado', fuente: `sector2050 · ${C.plan.plan_id}`, detalle: `sombra ${fmt(s.adapt, 0)} h·m/año, energía $${fmt(s.mitig)} M/año` });
    void sel;
    return out;
  },
  async panel(ctx, sel, el) {
    ctxG = ctx; activo = true;
    montarPlan(el, sel, ctx);
    if (!C?.plan) vistaInicial(ctx.map, zonaDe(sel));
  },
};
export default modulo;

/**
 * Panel montable "Plan municipal" (para la cuarta acción de "¿Qué hacer aquí?" del shell de U).
 * `ctx` mínimo: `{ map, data? }`; sin `escenario`, se dibuja siempre la variante B (el plan). Devuelve una función para desmontar.
 */
export function montarPlan(el: HTMLElement, sel: Seleccion, ctx: Partial<Contexto> & { map: MLMap }): () => void {
  const c: Contexto = { data: (r: string) => `/data/${r}`, escenario: () => ({ fecha: new Date(), anio: new Date().getFullYear(), variante: 'B' }), alCambiarEscenario: () => {}, panel: () => el, ...ctx } as Contexto;
  ctxG = c; activo = true; dataG = c.data;
  c.map.off('click', onClickPlan); c.map.on('click', onClickPlan);
  {
    const ctx = c;
    el.innerHTML = `
      <style>.s50 button{margin:2px 4px 2px 0}.s50-pt{display:block;width:100%;text-align:left;font-size:12px}.s50-t{font-size:11px;border-collapse:collapse}.s50-t td,.s50-t th{padding:1px 4px;border-bottom:1px solid #8884}#s50-estado{font-size:11px;opacity:.85;max-height:180px;overflow:auto}
        .s50 .s50-f{display:grid;grid-template-columns:1fr auto;gap:6px 10px;align-items:center;margin:8px 0;font-size:12.5px;color:#d8d5e0}
        .s50 select,.s50 input[type=number],.s50 textarea{background:#15141c;color:#fff;border:1px solid rgba(255,255,255,.14);border-radius:6px;padding:4px 6px;font:12px Inter,system-ui,sans-serif}
        .s50 button{background:#1c1b25;color:#e7e5ee;border:1px solid rgba(255,255,255,.14);border-radius:6px;padding:4px 9px;font:12px Inter,system-ui,sans-serif;cursor:pointer}
        .s50 button:hover{border-color:#a78bfa}
        .s50 #s50-run{display:block;width:100%;margin:8px 0;padding:9px 12px;background:#7c3aed;border-color:#7c3aed;color:#fff;font-weight:600;font-size:13px}
        .s50 #s50-run:disabled{opacity:.7;cursor:progress}
        .s50-prog{margin:4px 0 10px;font-size:11.5px;color:#c9c5d4}.s50-prog .b{height:6px;border-radius:3px;background:#24222e;overflow:hidden;margin-bottom:4px}
        .s50-prog .b i{display:block;height:100%;width:0;background:linear-gradient(90deg,#7c3aed,#3ddc84);transition:width .6s ease-out}
        .s50-prog.mal .b i{background:#ef4444}.s50 details summary{cursor:pointer;color:#8b8798;font-size:11px;margin:6px 0}</style>
      <div class="s50">
        <div class="note" style="margin-bottom:6px">Qué obras hacer primero con la plata de la comuna, año a año.${sel.zona && !(enExplorar && zonaFueraDeEscala(sel.zona.geometry)) ? '' : ' Zona: 300 × 300 m en torno a tu punto.'}</div>
        <div class="s50-f">
          <label for="s50-actor">Quién paga</label><select id="s50-actor"><option value="municipio">El municipio</option><option value="privado">Un privado</option></select>
          <label for="s50-H">Plazo para hacer las obras</label><select id="s50-H"><option value="3">3 años</option><option value="4" selected>4 años</option><option value="10">10 años</option><option value="25">25 años</option></select>
          <label for="s50-meta-ruido" title="Cuántos vecinos deben quedar bajo 65 dB de día y 55 dB de noche (OMS)">Meta de ruido (vecinos bajo 65/55 dB)</label><input id="s50-meta-ruido" type="number" min="0" step="10" value="" placeholder="sin meta" style="width:84px">
        </div>
        <button id="s50-run">Calcular plan →</button>
        <div class="s50-prog" id="s50-prog" hidden><div class="b"><i></i></div><span></span></div>
        <div id="s50-frente"></div>
        <div id="s50-plan"></div>
        <details><summary>Detalle técnico del cálculo</summary><div id="s50-estado"></div></details>
      </div>`;
    el.querySelector<HTMLButtonElement>('#s50-run')!.onclick = () => correr(el, ctx, sel);
    if (C?.plan) resumen(el);
  }
  return () => { c.map.off('click', onClickPlan); quitarPlan(c.map); popup?.remove(); activo = false; };
}
// Para pruebas y navegación por punto de referencia desde otros paneles.
export { navegar };
