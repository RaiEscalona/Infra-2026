// NETEO: la ciudad, con las cuentas claras. Módulo del visor (ModuloSim 'neteo'): tres modos (Reestructurar, Optimizar, Armar)
// con un solo motor de objetivos y restricciones (DISENO §2b). Este archivo es del agente C · visor y conecta lo que exportan
// los demás: motor/worker.ts (A), capa3d.ts (D), inmersion.ts (E) e ifc/* (G). Si alguno aún no existe, el panel funciona con
// las corridas precalculadas de data/neteo/ y lo dice en pantalla.
import { presupuestoEdificio } from './motor/restricciones';
import './estilos.css';
import type { ModuloSim, Contexto, Seleccion, Lectura } from '../contrato';
import { MUTABLE_POR_MODO, type DelWorker, type AlWorker, type EscenaNeteo, type ModoNeteo, type RestriccionesNeteo, type Restriccion, type PiezaPrograma } from './motor/tipos';
import { render, renderParte, pintarAvance, type EstadoNeteo, type InfoEscena, type Acciones, type Vista, type Parte } from './panel';
import { deMotor, dePrototipo, METR, type FinVista, type TablaCoef, type Coef } from './ficha';
import { montarCobertura, quitarCobertura } from './cobertura';
import { activarPorque, habilitarPorque } from './porque';

// ---------------------------------------------------------------- módulos de otros agentes (opcionales: el build no falla si faltan)
const WORKER = import.meta.glob('./motor/worker.ts', { query: '?worker', import: 'default' }) as Record<string, () => Promise<new () => Worker>>;
const OPC = import.meta.glob(['./capa3d.ts', './inmersion.ts', './ifc/cargar.ts', './ifc/ubicar.ts', './ifc/validar.ts']) as Record<string, () => Promise<any>>;
async function opcional(path: string): Promise<any | null> {
  const f = OPC[path]; if (!f) return null;
  try { return await f(); } catch (e) { console.warn(`[neteo] ${path} no cargó`, e); return null; }
}
const fn = (m: any, nombres: string[]) => { for (const n of nombres) if (typeof m?.[n] === 'function') return m[n] as (...a: any[]) => any; return null; };

// ---------------------------------------------------------------- escenas de demostración (una por modo; PLAN §1)
interface DefEscena extends InfoEscena { dir: string; respaldoUrl: string; respaldoBase: string; texto: string; pitch: number; bearing: number }
const ESCENAS: Record<ModoNeteo, DefEscena> = {
  reestructurar: {
    id: 'm1-cerro-navia', dir: 'neteo/escenas/m1-cerro-navia', nombre: 'Cerro Navia', lugar: '6 manzanas residenciales de Cerro Navia',
    centro: [-70.738, -33.4204], zoom: 16.6, pitch: 58, bearing: -25,
    respaldoUrl: 'neteo/escena_resultado_A.json', respaldoBase: 'neteo/escena_base_13101021005024.json',
    texto: 'Fachadas, techos y suelo (sin tocar calles), con el mismo presupuesto que repavimentar las veredas igual que antes',
  },
  optimizar: {
    id: 'm2-ifc', dir: 'neteo/escenas/m2-ifc', nombre: 'Proyecto IFC', lugar: 'IFC de muestra en un predio residencial de Cerro Navia',
    centro: [-70.7372, -33.4205], zoom: 17.8, pitch: 62, bearing: 20,
    respaldoUrl: 'neteo/escena_resultado_A.json', respaldoBase: 'neteo/escena_base_13101021005024.json',
    texto: 'm² útiles al menos los del proyecto, presupuesto adicional hasta 1.500 UF, cumplir normativa y accesibilidad',
  },
  armar: {
    id: 'm3-eriazo', dir: 'neteo/escenas/m3-eriazo', nombre: 'Sitio eriazo', lugar: 'Colina · 10,7 ha en zona que permite vivienda',
    centro: [-70.6669, -33.3103], zoom: 16, pitch: 55, bearing: 0,
    respaldoUrl: 'neteo/escena_resultado_A.json', respaldoBase: 'neteo/escena_base_13101021005024.json',
    texto: '20 casas de 2 pisos y 60 m² con patio, y un parque de 2.000 m²',
  },
};

/** Encargos de demostración por modo: cada uno trae sus restricciones*.json y su resultado*.json precalculado (guion R3/R8). */
interface DefEncargo { id: string; n: string; sufijo?: string; dir?: string; dirDemo?: string; nombre?: string; lugar?: string; mismoEncargo?: boolean }
/** Precalculados congelados para la demo y la asamblea (data/neteo/escenas/m1-cerro-navia/demo/LEEME.md). */
const DEMO_M1 = 'neteo/escenas/m1-cerro-navia/demo';
const ENCARGOS: Record<ModoNeteo, DefEncargo[]> = {
  reestructurar: [{ id: '', n: 'Solo fachadas y techos', sufijo: '_solo_fachadas', dirDemo: DEMO_M1 }, { id: 'calle_vivible', n: 'Calle vivible', sufijo: '_calle_vivible', dirDemo: DEMO_M1 },
    { id: 'calle_vivible_v2', n: 'Calle vivible v2 · 2,6× presupuesto', sufijo: '_calle_vivible_v2', dirDemo: DEMO_M1,
      lugar: 'Otro presupuesto: 2,6 × repavimentar (todas las veredas malas de 2011 + rutas obligatorias + sombra)' },
    { id: 'ambiciosa', n: 'Ambiciosa ×10', sufijo: '_ambiciosa', dirDemo: DEMO_M1 }],
  optimizar: [],
  armar: [{ id: '', n: 'Colina' }, { id: 'pudahuel', n: 'Pudahuel (rechazo)', dir: 'neteo/escenas/m3-eriazo-pudahuel', nombre: 'Eriazo de Pudahuel', lugar: '48 ha en zona L del PRC (no permite vivienda)', mismoEncargo: true }],
};
const encargoDef = () => ENCARGOS[S.modo].find((e) => e.id === S.encargo) ?? { id: '', n: '' };
/** Grabaciones de la asamblea (agente I) por encargo del modo 1. */
// la asamblea usa su grabación por defecto (neteo_m1_final.json, con todas las propuestas del modo 1)
const ASAMBLEA = import.meta.glob('./asamblea.ts') as Record<string, () => Promise<any>>;

/** Restricciones por defecto de cada modo (DISENO §2b). `mutable` sale de MUTABLE_POR_MODO del motor. */
function presetR(modo: ModoNeteo, texto: string): RestriccionesNeteo {
  const reglas: Restriccion[] = [{ regla: 'normativa' }, { regla: 'accesibilidad_oguc_2_2_8' }, { regla: 'no_empeorar_acceso' }];
  const base = { version: 'neteo-restricciones/0.2' as const, modo, mutable: [...MUTABLE_POR_MODO[modo]], texto_original: texto, notas: [] as string[] };
  if (modo === 'reestructurar') return { ...base, mutable: ['fachadas', 'techos', 'suelo'],
    referencias: { base: { tipo: 'linea_base' }, X: { tipo: 'escena', id: 'repavimentacion_convencional' } },
    restricciones: [{ metrica: 'costo.capex_uf', op: '==', relativo_a: 'X', factor: 1, tol: 0.02, nota: 'mismo presupuesto que repavimentar las veredas igual que antes (acera SERVIU 1,0089 UF/m²)' }, ...reglas, { regla: 'solo_nativas' }],
    objetivos: [{ id: 'calor', dir: 'min', peso: 3 }, { id: 'acceso', dir: 'max', peso: 2 }] };
  if (modo === 'optimizar') return { ...base,
    referencias: { base: { tipo: 'linea_base' } },
    restricciones: [{ metrica: 'superficie.util_m2', op: '>=', relativo_a: 'base', factor: 1 }, { metrica: 'costo.capex_uf', op: '<=', valor: 1500 }, ...reglas],
    objetivos: [{ id: 'carbono_neto_30a', dir: 'min', peso: 2 }, { id: 'calor', dir: 'min', peso: 1 }] };
  return { ...base,
    restricciones: [...reglas, { regla: 'solo_nativas' }],
    programa: [{ pieza: 'casa', cantidad: 20, caracteristicas: { m2: 60, pisos: 2, patio_min_m2: 20 } }, { pieza: 'parque', cantidad: 1, caracteristicas: { m2_min: 2000 } }],
    objetivos: [{ id: 'calor', dir: 'min', peso: 2 }, { id: 'agua', dir: 'max', peso: 2 }, { id: 'biodiversidad', dir: 'max', peso: 1 }] };
}

/** Respaldo del parser del Worker: reconoce las frases de la demo (arquitectura_sistema.md §3.2). Gana el chip más estricto. */
function interpretarLocal(texto: string, modo: ModoNeteo, prev: RestriccionesNeteo): { R: RestriccionesNeteo; sin: string[] } {
  const t = texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const R = presetR(modo, texto); R.objetivos = prev.objetivos;
  // V2 7c: solo lo que el texto pide; las reglas que ya estaban las devuelve conservarAjustes (no se suman las del preset)
  R.restricciones = [];
  if (/normativa/.test(t)) R.restricciones.push({ regla: 'normativa' });
  if (/accesib/.test(t)) R.restricciones.push({ regla: 'accesibilidad_oguc_2_2_8' });
  const num = (s: string) => Number(s.replace(/\./g, '').replace(',', '.'));
  const usados: string[] = [];
  if (/solo fachadas( y techos)?/.test(t)) { R.mutable = /techos/.test(t) ? ['fachadas', 'techos'] : ['fachadas']; usados.push('solo fachadas'); }
  else if (/fachadas/.test(t) && /techos/.test(t)) { R.mutable = ['fachadas', 'techos', ...(/suelo/.test(t) ? ['suelo' as const] : [])]; usados.push('fachadas'); }
  if (/(sin|no) (tocar|cambiar|modificar) (las )?calles/.test(t)) { R.mutable = R.mutable.filter((x) => x !== 'calles'); usados.push('calles'); }
  else if (/(se puede|puedes|cambiar|tocar) (las )?calles/.test(t)) R.mutable = [...new Set([...R.mutable, 'calles' as const])];
  if (/mismo presupuesto que renovar/.test(t)) { R.restricciones.unshift({ metrica: 'costo.capex_uf', op: '<=', relativo_a: 'X', factor: 1 }); usados.push('presupuesto'); }
  else if (/mismo presupuesto que/.test(t)) { R.referencias = { ...(R.referencias ?? {}), X: { tipo: 'escena', id: 'repavimentacion_convencional' } }; R.restricciones.unshift({ metrica: 'costo.capex_uf', op: '==', relativo_a: 'X', factor: 1, tol: 0.02 }); usados.push('presupuesto'); }
  else { const m = /presupuesto(?: adicional)?(?: de| hasta| <=| ≤| maximo)?\s*([\d.,]+)\s*(mil)?\s*uf/.exec(t); if (m) { R.restricciones.unshift({ metrica: 'costo.capex_uf', op: '<=', valor: num(m[1]) * (m[2] ? 1000 : 1) }); usados.push('presupuesto'); } }
  const ag = /agua\s*(?:<|≤|menor a|hasta)\s*([\d.,]+)\s*m3/.exec(t); if (ag) R.restricciones.push({ metrica: 'agua.riego_verano_m3', op: '<=', valor: num(ag[1]) });
  if (/m(2|²) (utiles )?(al menos|minimo|>=|≥).{0,20}(proyecto|base)|m(2|²) utiles al menos/.test(t)) R.restricciones.unshift({ metrica: 'superficie.util_m2', op: '>=', relativo_a: 'base', factor: 1 });
  // "calle vivible": la frase pide la ruta accesible o arreglar veredas (no basta con nombrar "repavimentar las veredas")
  if (/ruta accesible|calle vivible|(arreglar|reparar|primero) (las )?veredas|veredas? (firmes|parejas|accesibles)/.test(t)) {
    if (!R.restricciones.some((r) => 'regla' in r && r.regla === 'ruta_accesible')) R.restricciones.push({ regla: 'ruta_accesible', params: { origen: 'escena' } });
    if (!/(sin|no) (tocar|cambiar|modificar) (las )?calles/.test(t)) R.mutable = [...new Set(['calles' as const, ...R.mutable])];
    usados.push('ruta accesible');
  }
  // "maximizar sombra" o "más sombra": objetivo de calor en la vereda (la sombra es su métrica de apoyo)
  if (/(maximizar|maximiza|mas|más|aumentar|harta) (la )?sombra|sombra (maxima|máxima)/.test(t) && !R.objetivos.some((o) => o.id === 'calor')) {
    R.objetivos = [...R.objetivos, { id: 'calor' as const, dir: 'min' as const, peso: 3 }].slice(0, 4); usados.push('sombra');
  }
  if (/nativas/.test(t) && !R.restricciones.some((r) => 'regla' in r && r.regla === 'solo_nativas')) R.restricciones.push({ regla: 'solo_nativas' });
  const prog: PiezaPrograma[] = [];
  const ca = /(\d+)\s*casas?(?: de)?(?:\s*(\d+)\s*pisos?)?(?:\s*y)?(?:\s*(\d+)\s*m(?:2|²))?/.exec(t);
  if (ca) prog.push({ pieza: 'casa', cantidad: Number(ca[1]), caracteristicas: { pisos: Number(ca[2] ?? 2), m2: Number(ca[3] ?? 60), patio_min_m2: /patio/.test(t) ? 20 : undefined } });
  const pq = /parque de\s*([\d.,]+)\s*m(?:2|²)/.exec(t); if (pq) prog.push({ pieza: 'parque', cantidad: 1, caracteristicas: { m2_min: num(pq[1]) } });
  if (/edificios/.test(t) && !/(sin|no) (tocar|cambiar|modificar) (los )?edificios/.test(t) && modo === 'optimizar' && !R.mutable.includes('edificios')) R.mutable = [...R.mutable, 'edificios'];
  if (prog.length) { R.programa = prog; if (!R.mutable.includes('programa')) R.mutable = ['programa', ...R.mutable]; }
  else if (modo !== 'armar') delete R.programa;
  else { R.programa = prev.programa ?? R.programa; if (!R.mutable.includes('programa')) R.mutable = ['programa', ...R.mutable]; }   // armar: el programa que había, no el del ejemplo
  const sin: string[] = [];
  const frag = texto.split(/[,;]| y (?=[a-záéíóú])/i).map((x) => x.trim()).filter(Boolean);
  for (const f of frag) {
    const g = f.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    if (!/(fachad|techo|calle|presupuesto|agua|m2|m²|nativ|casa|parque|normativ|accesib|patio|vereda|piso|suelo|sombra|repavimentar|edific|optimiz)/.test(g)) sin.push(f);
  }
  return { R: conservarAjustes(R, prev), sin };
}

/** Al reinterpretar el texto no se pierden los ajustes del usuario: objetivos y restricciones numéricas (presupuesto, agua…)
 *  que ya estaban. Si el texto trae la misma métrica con el mismo operador y la misma referencia, gana la versión del usuario. */
function conservarAjustes(R: RestriccionesNeteo, prev: RestriccionesNeteo): RestriccionesNeteo {
  if (prev.objetivos?.length) R.objetivos = [...prev.objetivos, ...(R.objetivos ?? []).filter((o) => !prev.objetivos.some((p) => p.id === o.id))].slice(0, 4);
  const clave = (r: any) => `${r.metrica}|${r.op}|${r.relativo_a ?? ''}`;
  const previas = prev.restricciones.filter((r) => 'metrica' in r) as any[];
  const nuevas = R.restricciones.map((r: any) => ('metrica' in r ? previas.find((p) => clave(p) === clave(r)) ?? r : r));
  for (const p of previas) if (!nuevas.some((r: any) => 'metrica' in r && r.metrica === p.metrica)) nuevas.unshift(p);
  // las reglas del encargo (y las del modo edificio) se conservan: el texto solo agrega
  for (const p of prev.restricciones) if ('regla' in p && !nuevas.some((r: any) => 'regla' in r && r.regla === p.regla)) nuevas.push(p);
  R.restricciones = nuevas;
  if (prev.referencias && !R.referencias) R.referencias = prev.referencias;
  // Optimizar edificio (QA3): el foco, la carga de techo y el alcance (fachadas y techos) no se pierden al escribir,
  // salvo que el texto nombre explícitamente qué se puede cambiar
  if (viva && focoViva) {
    // V3 1e': los mutables del modo edificio se conservan; el texto solo suma lo que nombra (o acota con "solo …").
    // "edificio" en "optimizar este edificio" es el foco, no la ranura "edificios": no se suma.
    const t = (R.texto_original ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (!/\bsolo\b/.test(t)) {
      const NOMBRE: Partial<Record<string, RegExp>> = { fachadas: /fachad/, techos: /techo/, suelo: /suelo|patio/, calles: /calle/, volumen: /volumen|terraza|podio/ };
      const pedidas = R.mutable.filter((x) => NOMBRE[x]?.test(t) && !new RegExp(`(no|sin) (tocar|cambiar|modificar) (el |la |los |las )?${NOMBRE[x]!.source}`).test(t));
      R.mutable = [...new Set([...prev.mutable.filter((x) => !/(no|sin) (tocar|cambiar|modificar)/.test(t) || R.mutable.includes(x)), ...pedidas])];
    }
    Object.assign(R, focoViva);
    for (const k of ['carga_techo_max_kg_m2', 'foco'] as const) if ((prev as any)[k] != null && (R as any)[k] == null) (R as any)[k] = (prev as any)[k];
  }
  return R;
}

// ---------------------------------------------------------------- estado
let ctxG: Contexto | null = null;
let root: HTMLElement | null = null;
let activo = false;
const S: EstadoNeteo = {
  modo: 'reestructurar', vista: 'encargo', texto: ESCENAS.reestructurar.texto, R: presetR('reestructurar', ESCENAS.reestructurar.texto), sinInterpretar: [],
  escena: ESCENAS.reestructurar, motor: 'cargando', corrida: null, fins: [], elegida: 0, avisos: [], descartadas: 0, variante: 'A',
  coef: null, escenaRes: null, base: null, encargo: '', encargos: ENCARGOS.reestructurar.map(({ id, n }) => ({ id, n })), lineaBase: null,
};
const datos: Partial<Record<ModoNeteo, { base: EscenaNeteo | null; resultado: any; restricciones: any; lineaBase: any; respaldo: boolean }>> = {};
let worker: Worker | null = null;
let workerListo: Promise<boolean> | null = null;
let corridaId = '';
let pedidoParse = '';
let capa: any = null;
let capaBim: any = null;       // U: malla real del IFC (ifc/malla_capa.ts de R2), colocada con la pose de ubicar.ts
/** F11: mientras hay un IFC neteado, el mapa base no dibuja los edificios que el proyecto reemplaza (si no, la torre del mapa
 *  tapa el modelo IFC y sus intervenciones). Guarda el filtro previo de cada capa para restaurarlo al salir del IFC. */
let ocultosIfc: { capa: string; previo: any }[] = [];
function restaurarOcultosIfc() {
  const m = ctxG?.map; if (!m) { ocultosIfc = []; return; }
  for (const o of ocultosIfc) try { if (m.getLayer(o.capa)) m.setFilter(o.capa, o.previo ?? null); } catch { /* */ }
  ocultosIfc = [];
}
function ocultarReemplazadosIfc(puntos: [number, number][]) {
  restaurarOcultosIfc(); const m = ctxG?.map; if (!m || !puntos.length) return;
  const geo = { type: 'MultiPoint', coordinates: puntos };
  for (const capaId of ['edificios', 'santiago-prismas']) {
    if (!m.getLayer(capaId)) continue;
    const previo = m.getFilter(capaId) ?? null;
    try { m.setFilter(capaId, ['all', ['>', ['distance', geo], 0], ...(previo ? [previo] : [])] as any); ocultosIfc.push({ capa: capaId, previo }); } catch { /* MapLibre sin `distance` */ }
  }
}
/** F11: el BIM real muestra las intervenciones que eligió el motor sobre el modelo IFC (fachadas y techo). */
function intervencionesEnBim(escena: EscenaNeteo | null) {
  const id = (S.base as any)?.ifc?.edificio_id; if (!capaBim || !id) return;
  const e = escena?.edificios?.find((x) => x.id === id);
  const iv = (e?.intervenciones ?? []) as any[];
  const techo = iv.find((x) => x.elemento === 'techo')?.tipo as string | undefined;
  try { capaBim.ponerIntervenciones?.({ fachadas: iv.some((x) => x.elemento === 'fachada'), techo: !!techo, techoTipo: techo && /solar|pv|bio/.test(techo) ? 'fv' : 'verde' }); } catch (err) { console.warn('[neteo] BIM intervenciones', err); }
}
let viva = false;
let genEscena = 0;
let focoViva: Partial<RestriccionesNeteo> | null = null;   // U: Edificio → Optimizar (foco y tope de carga); sobrevive a la reinterpretación del texto             // U: cada aplicarModo/usarEscena invalida las cargas anteriores (una carga de ejemplo lenta no pisa la escena en vivo)              // U: escena construida en vivo desde la selección (escena_viva.ts); nunca se usa el precalculado
let netearPendiente = false;   // D: tras apretar Netear la capa queda en el DESPUÉS, anima y encuadra en aérea (una vez)
let reproduccion = 0;

// F13: plazo de 20 s y un reintento; nunca una espera infinita (con la red cargada una lectura podía quedar en cola para siempre)
const getJSON1 = (url: string) => fetch(url, { signal: AbortSignal.timeout(20000), priority: 'high' } as RequestInit).then((r) => (r.ok ? r.json() : null));
const getJSON = (url: string) => getJSON1(url).catch(() => getJSON1(url)).catch(() => null);
/** F13: si el motor no confirma la escena en este plazo, se muestra el error (con «Reintentar» en el panel) en vez del spinner. */
const PLAZO_MOTOR_MS = 30000;
let plazoMotor = 0;
const montados = new Map<HTMLElement, Parte>();
const repintar = () => { if (root) render(root, S, acciones); for (const [el, p] of montados) if (el.isConnected) renderParte(el, p, S, acciones); else montados.delete(el); };
const pintarVivo = () => { if (root) pintarAvance(root, S); for (const [el, p] of montados) if (p === 'alternativas') pintarAvance(el, S); };
/** Lleva el scroll del panel lateral al inicio de NETEO (no mueve la cámara). */
const alPanel = () => root?.scrollIntoView({ block: 'start', behavior: reducido() ? 'auto' : 'smooth' });

// ---------------------------------------------------------------- datos de cada escena
async function cargarDatosEscena(modo: ModoNeteo) {
  if (datos[modo]) return datos[modo]!;
  const d = ESCENAS[modo]; const c = ctxG!;
  const en = ENCARGOS[modo].find((e) => e.id === S.encargo); const dir = en?.dir ?? d.dir; const dirR = en?.dirDemo ?? dir; const suf = en?.sufijo ?? '';
  const [base, resultado, restr, lb] = await Promise.all([
    getJSON(c.data(`${dir}/base.json`)), getJSON(c.data(`${dirR}/resultado${suf}.json`)), getJSON(c.data(`${dirR}/restricciones${suf}.json`)), getJSON(c.data(`${dir}/linea_base.json`)),
  ]);
  const respaldo = !base || !resultado;
  const out = {
    base: (base ?? await getJSON(c.data(d.respaldoBase))) as EscenaNeteo | null,
    resultado: resultado ?? await getJSON(c.data(d.respaldoUrl)), restricciones: restr, lineaBase: lb, respaldo,
  };
  datos[modo] = out;
  return out;
}

async function aplicarModo(modo: ModoNeteo, conservarTexto = false) {
  focoViva = null; viva = false; (S as any).viva = false; editado = false; const gen = ++genEscena;
  S.modo = modo; S.vista = 'encargo'; corridaId = ''; cancelAnimationFrame(reproduccion); if (S.motor === 'error') S.motor = worker ? 'listo' : S.motor; S.fins = []; S.corrida = null; S.escenaRes = null; S.avisos = []; S.descartadas = 0; S.ifcNombre = undefined; S.ifcError = undefined; S.ifcPendiente = undefined; restaurarOcultosIfc();
  const d = ESCENAS[modo];
  if (!conservarTexto) S.texto = d.texto;
  S.encargos = ENCARGOS[modo].map(({ id, n }) => ({ id, n }));
  if (!ENCARGOS[modo].some((e) => e.id === S.encargo)) S.encargo = '';
  const en = encargoDef();
  S.escena = { ...d, ...(en.nombre ? { nombre: en.nombre } : {}), ...(en.lugar ? { lugar: en.lugar } : {}) };
  S.asamblea = undefined;
  S.R = presetR(modo, S.texto);
  repintar();
  const D = await cargarDatosEscena(modo);
  if (S.modo !== modo || gen !== genEscena) return;
  if (D.restricciones?.version === 'neteo-restricciones/0.2' && !encargoDef().mismoEncargo) { S.R = D.restricciones; S.texto = D.restricciones.texto_original ?? S.texto; }
  const X = D.restricciones?.referencias?.X?.valores?.['costo.capex_uf'];
  S.escena = { ...S.escena, X: typeof X === 'number' ? X : null,
    respaldo: D.respaldo ? 'Escena del modo aún sin precalcular: se usa la manzana de Santiago centro (prototipo) como respaldo.' : undefined,
    normaAviso: avisoNorma(D.base) };
  S.base = D.base; S.lineaBase = D.lineaBase ?? null;
  cargarAsamblea(modo);
  const ll = D.base?.origen?.lonlat; if (ll && !D.respaldo) S.escena.centro = ll;
  repintar();
  if (D.base) cargarEnMotor(D.base);
}
async function cargarAsamblea(modo: ModoNeteo) {
  const ruta = modo === 'reestructurar' ? 'default' : undefined;
  const carga = ASAMBLEA['./asamblea.ts'];
  if (!ruta || !carga || !ctxG) return;
  try {
    const m = await carga(); const enc = S.encargo;
    // la asamblea sigue al encargo: resalta su ronda y muestra el arco completo (75 · 41 · 68 · 65)
    const html = await m.asambleaDeEncargo(ctxG.data, enc);
    if (S.modo !== modo || S.encargo !== enc || viva) return;
    S.asamblea = html; if (S.vista === 'detalle') repintar();
  } catch (e) { console.warn('[neteo] asamblea', ruta, e); }
}
/** U: marca que viene una escena en vivo (antes de construirla): desde aquí nada puede caer en el ejemplo ni en la escena anterior. */
function prepararViva(modo: ModoNeteo) {
  viva = true; (S as any).viva = true; ++genEscena; S.modo = modo; S.vista = 'encargo'; corridaId = ''; cancelAnimationFrame(reproduccion);
  S.fins = []; S.corrida = null; S.escenaRes = null; S.avisos = []; S.encargo = ''; S.encargos = []; S.base = null;
  S.motor = worker ? 'cargando' : S.motor; S.trabajando = 'Construyendo la escena de tu selección…';
  capa?.quitar?.(); capa = null; realce?.quitarRealce(ctxG?.map); repintar();
}
/** U: usa una escena construida en vivo desde la selección (escena_viva.ts: escena, lineaBase, restriccionesPorDefecto, paquetesAcceso).
 *  Como aplicarModo, pero sin escena de ejemplo ni corrida precalculada: el motor netea ahí mismo. */
async function usarEscena(modo: ModoNeteo, r: { escena: EscenaNeteo; lineaBase?: any; restriccionesPorDefecto?: RestriccionesNeteo; paquetesAcceso?: any; nombre?: string; lugar?: string; foco?: { lonlat?: [number, number]; edificios?: string[] }; existente?: boolean }) {
  viva = true; (S as any).viva = true; ++genEscena; editado = false;
  S.modo = modo; S.vista = 'encargo'; corridaId = ''; cancelAnimationFrame(reproduccion); if (S.motor === 'error') S.motor = worker ? 'listo' : S.motor;
  S.fins = []; S.corrida = null; S.escenaRes = null; S.avisos = []; S.descartadas = 0; S.ifcNombre = undefined; S.ifcError = undefined; S.ifcPendiente = undefined; S.asamblea = undefined; restaurarOcultosIfc();
  S.encargo = ''; S.encargos = [];
  const R = r.restriccionesPorDefecto ?? presetR(modo, ESCENAS[modo].texto);
  // Edificio → Optimizar: el motor concentra el cambio en el edificio (A); volumen solo si el usuario lo marca
  // F10: en Reestructurar el foco conserva las veredas del modo (entorno) y no suma la ranura «edificios»
  focoViva = r.foco ? { foco: r.foco, ...(r.existente !== false ? { carga_techo_max_kg_m2: 133 } : {}), ...(modo === 'reestructurar' ? { entorno: true } : {}) } : null;
  if (focoViva) { Object.assign(R, focoViva, { mutable: modo === 'reestructurar' ? R.mutable.filter((x) => x !== 'edificios' && x !== 'volumen') : ['fachadas', 'techos'] }); Object.assign(R, presupuestoEdificio(R)); }   // A: presupuesto del edificio (10 % de reposición), editable en el texto
  S.R = R; S.texto = R.texto_original ?? ESCENAS[modo].texto; S.sinInterpretar = [];
  const ll = (r.escena as any)?.origen?.lonlat as [number, number] | undefined;
  const X = (R as any)?.referencias?.X?.valores?.['costo.capex_uf'];
  S.escena = { id: String(r.escena.id ?? 'viva'), nombre: r.nombre ?? 'Tu selección', lugar: r.lugar ?? 'Escena construida en vivo desde la selección',
    centro: ll ?? ESCENAS[modo].centro, zoom: 17, X: typeof X === 'number' ? X : null, normaAviso: avisoNorma(r.escena) };
  S.base = r.escena; S.lineaBase = r.lineaBase ?? null; S.trabajando = undefined;
  datos[modo] = undefined;   // la escena de ejemplo del modo se vuelve a leer si se elige un ejemplo
  capa?.quitar?.(); capa = null; realce?.quitarRealce(ctxG?.map);
  repintar();
  // MV: LST y NDVI de la línea base en vivo para el plan del edificio (por qué de cada intervención)
  const lbC = (r.lineaBase as any)?.calor?.lst_verano_c, lbN = (r.lineaBase as any)?.verde?.ndvi ?? (r.lineaBase as any)?.calor?.ndvi;
  const numLB = (x: any): number | null => (x == null ? null : typeof x === 'number' ? x : numLB(x.central ?? x.valor ?? x.media ?? x.v));
  await cargarEnMotor(r.escena, { ...(r.paquetesAcceso ? { paquetesAcceso: r.paquetesAcceso } : {}), clima: { lst: numLB(lbC), ndvi: numLB(lbN) } });
}
function avisoNorma(b: EscenaNeteo | null): string | undefined {
  const n: any = b?.parcelas?.[0]?.normativa; if (!n) return undefined;
  if (n.residencial_permitido === false) return `La zona ${n.zona ?? ''} del PRC no permite vivienda: el motor rechazará las casas y lo dirá.`;
  if (n.usos_prohibidos?.some((u: string) => /residencial|vivienda/i.test(u))) return `La zona ${n.zona ?? ''} del PRC no permite vivienda: el motor rechazará las casas y lo dirá.`;
  return undefined;
}

// ---------------------------------------------------------------- Worker del motor (A)
function iniciarWorker(): Promise<boolean> {
  if (workerListo) return workerListo;
  workerListo = (async () => {
    const carga = WORKER['./motor/worker.ts'];
    if (!carga) { S.motor = 'ausente'; repintar(); return false; }
    try {
      const W = await carga(); worker = new W();
      worker.onmessage = (ev: MessageEvent<DelWorker>) => alMensaje(ev.data);
      worker.onerror = (e) => { S.motor = 'error'; S.motorMsg = e.message; repintar(); };
      return true;
    } catch (e) { S.motor = 'ausente'; S.motorMsg = String(e); repintar(); return false; }
  })();
  return workerListo;
}

async function cargarEnMotor(base: EscenaNeteo, extras: Record<string, unknown> = {}) {
  if (!(await iniciarWorker()) || !worker) return;
  S.motor = 'cargando'; repintar();
  clearTimeout(plazoMotor);
  const gen = genEscena;
  plazoMotor = window.setTimeout(() => { if (S.motor === 'cargando' && gen === genEscena) { S.motor = 'error'; S.motorMsg = `sin respuesta en ${PLAZO_MOTOR_MS / 1000} s`; repintar(); } }, PLAZO_MOTOR_MS);
  ultimaCarga = { base, extras };
  // coef: el motor usa sus propios coeficientes (formato del prototipo); data/neteo/coeficientes.json tiene otra forma
  const [ia, ra] = await Promise.all([getJSON(ctxG!.data('neteo/accesibilidad/intervenciones_accesibles.json')), getJSON(ctxG!.data('neteo/accesibilidad/reglas.json'))]);
  post({ tipo: 'cargar', escena: base, extras: { intervencionesAccesibles: ia ?? undefined, reglasAcceso: ra ?? undefined, ...extras } as any });
}
const post = (m: AlWorker) => worker?.postMessage(m);
let ultimaCarga: { base: EscenaNeteo; extras: Record<string, unknown> } | null = null;
/** F13: «Reintentar» del aviso del motor: vuelve a cargar la última escena en el motor. */
function reintentarMotor() { if (ultimaCarga) void cargarEnMotor(ultimaCarga.base, ultimaCarga.extras); }

function alMensaje(m: DelWorker) {
  switch (m.tipo) {
    case 'preparada': clearTimeout(plazoMotor); S.motor = 'listo'; S.motorMsg = undefined; repintar(); break;
    case 'restricciones':
      if (m.idPedido !== pedidoParse) return;
      { const sin = S.sinInterpretar; S.R = conservarAjustes(m.restricciones, S.R); S.sinInterpretar = sin; repintar(); }
      break;
    case 'avance':
      if (m.idCorrida !== corridaId || !S.corrida) return;
      Object.assign(S.corrida, { evals: m.evals, celdas: m.celdas, mejor: m.mejor, mapa: m.mapa, ms: m.ms });
      pintarVivo();
      break;
    case 'finalistas': {
      if (m.idCorrida !== corridaId || !S.corrida) return;
      const ref = m.referencias?.base;
      S.fins = m.lista.map((f) => deMotor(f, ref, 'motor'));
      S.avisos = m.avisos ?? []; S.descartadas = m.descartadas ?? 0;
      Object.assign(S.corrida, { evals: m.evals, fin: performance.now() });
      S.elegida = 0; repintar();
      if (S.fins[0]) post({ tipo: 'materializar', idCorrida: corridaId, celda: S.fins[0].celda });
      break;
    }
    case 'escena':
      if (m.idCorrida !== corridaId) return;
      S.escenaRes = m.escena; mostrarEnMapa(m.escena, m.buffers); if (S.vista === 'detalle') repintar();
      break;
    case 'error':
      console.error('[neteo] motor', m.mensaje);
      // rechazo de la norma o de las restricciones: es un resultado, no una falla (no se reemplaza por el precalculado)
      if (/^ninguna propuesta cumple/.test(m.mensaje) && S.corrida && (!m.idCorrida || m.idCorrida === corridaId)) {
        S.corrida.fin = performance.now(); S.fins = []; S.avisos = m.mensaje.replace(/^ninguna propuesta cumple las restricciones duras:\s*/, '').split(/;\s*/).map((x) => x.replace(/\s*\(\d+\)$/, '')).filter((x, i, a) => a.indexOf(x) === i);
        S.avisos.unshift('Ninguna propuesta cumple las restricciones duras.'); repintar(); break;
      }
      if ((!m.idCorrida || m.idCorrida === corridaId) && S.corrida?.origen === 'motor' && !S.corrida.fin && !S.fins.length) { S.motor = 'error'; S.motorMsg = m.mensaje; if (viva) { S.corrida.fin = performance.now(); S.avisos = [`El motor falló en esta escena: ${m.mensaje}`]; repintar(); } else repetirPrecalculado(); }
      else { S.motor = S.motor === 'cargando' ? 'error' : S.motor; S.motorMsg = m.mensaje; repintar(); }
      break;
  }
}

// ---------------------------------------------------------------- NETEAR
function netear() {
  if (S.ifcError || S.ifcPendiente) { S.vista = 'encargo'; repintar(); return; }   // F3: con un IFC inválido o sin ubicar no se netea el edificio del mapa
  if (viva && !(worker && S.motor === 'listo')) {
    // escena en vivo: se espera al motor (cargando la escena) hasta 10 s; nunca se usa la corrida precalculada de otra ciudad
    const t0 = performance.now(); S.vista = 'alternativas'; repintar();
    const esperar = () => { if (worker && S.motor === 'listo') netear(); else if (performance.now() - t0 < 10000 && S.motor !== 'error' && S.motor !== 'ausente') setTimeout(esperar, 150);
      else { S.avisos = [`El motor no quedó listo para esta escena (${S.motorMsg ?? S.motor}).`]; repintar(); } };
    esperar(); return;
  }
  netearPendiente = true;
  S.vista = 'alternativas'; S.fins = []; S.avisos = []; S.descartadas = 0; S.escenaRes = null;
  corridaId = `c${Date.now().toString(36)}`;
  // modo demo: los ejemplos con corrida congelada (demo/) se reproducen SIEMPRE desde ella, para que las cifras calcen con el guion
  if (esDemo()) { S.motorMsg = undefined; repetirPrecalculado(); return; }
  if (worker && S.motor === 'listo') {
    S.corrida = { id: corridaId, t0: performance.now(), evals: 0, celdas: 0, mejor: 0, mapa: [], ms: 0, origen: 'motor' };
    repintar(); alPanel();
    post({ tipo: 'optimizar', restricciones: JSON.parse(JSON.stringify(viva && focoViva ? { ...S.R, ...focoViva } : S.R)), iter: 20000, semilla: 1, idCorrida: corridaId });
    // si el motor no responde en 8 s se usa la corrida precalculada (la demo no puede quedar colgada)
    // el modo Armar (programa) tarda más: 15 s; el resto, 8 s
    const id = corridaId; const plazo = S.modo === 'armar' ? 15 : 8;
    setTimeout(() => { if (viva) return; if (corridaId === id && !S.fins.length && !S.corrida?.fin) { post({ tipo: 'cancelar', idCorrida: id }); corridaId = `${id}-pre`; S.motorMsg = `sin respuesta en ${plazo} s`; S.motor = 'error'; repetirPrecalculado(); } }, plazo * 1000);
  } else repetirPrecalculado();
}

/** DEMO (recorrido del pitch): carga el resultado del motor precalculado para el edificio de la demo
 *  (data/neteo/escenas/demo-edificio/, ver scripts/demo/precalcular.mjs) sin correr el motor, y construye la escena animada. */
async function reproducirDemo(d: { base: EscenaNeteo; R: RestriccionesNeteo; texto?: string; escena: any; lineaBase?: any; avisos?: string[]; fins: any[]; escenas: EscenaNeteo[] }, elegida = 0) {
  viva = true; (S as any).viva = true; ++genEscena; editado = false; cancelAnimationFrame(reproduccion);
  S.modo = 'optimizar'; S.encargo = ''; S.encargos = []; S.R = d.R; S.texto = d.texto ?? S.texto; S.sinInterpretar = [];
  S.escena = d.escena; S.base = d.base; S.lineaBase = d.lineaBase ?? null; S.avisos = d.avisos ?? []; S.descartadas = 0;
  S.ifcNombre = undefined; S.ifcError = undefined; S.ifcPendiente = undefined; S.asamblea = undefined; S.trabajando = undefined;
  focoViva = d.R?.foco ? { foco: d.R.foco, carga_techo_max_kg_m2: 133 } as any : null;
  capa?.quitar?.(); capa = null; realce?.quitarRealce(ctxG?.map);
  S.fins = d.fins.map((f, i) => ({ ...f, escena: d.escenas[i] }));
  S.elegida = elegida; corridaId = 'demo';
  S.corrida = { id: 'demo', t0: performance.now(), evals: 0, celdas: S.fins.length, mejor: 0, mapa: [], ms: 0, origen: 'precalculado', fin: performance.now() } as any;
  S.vista = 'alternativas'; repintar();
  netearPendiente = true; S.escenaRes = d.escenas[elegida];
  await mostrarEnMapa(S.escenaRes!, null);
}
/** Ejemplo con corrida congelada (data/neteo/escenas/m1-cerro-navia/demo/, solo lectura) y encargo sin editar. */
function esDemo(): boolean {
  if (viva || editado) return false;
  const D = datos[S.modo]; const en = encargoDef();
  return !!en.dirDemo && D?.resultado?.version === 'neteo-resultado/0.1' && !D.respaldo;
}
(window as any).__neteoDemo = () => esDemo();

/** Repite la corrida precalculada con su historial real (evals, celdas, mejor) y sus alternativas. No inventa nichos. */
function repetirPrecalculado() {
  // regla absoluta: con selección en vivo jamás se usa una corrida precalculada (son de las escenas de ejemplo, p. ej. Cerro Navia)
  if (viva) { if (S.corrida) S.corrida.fin = performance.now(); S.fins = []; S.avisos = [`No se pudo netear esta selección: ${S.motorMsg ?? 'el motor en vivo no está disponible'}.`]; repintar(); return; }
  const D = datos[S.modo]; const res = D?.resultado;
  const nuevo = res?.version === 'neteo-resultado/0.1';
  const fins: FinVista[] = nuevo ? (res.finalistas ?? []).map((f: any) => deMotor(f, res.referencias?.base, 'precalculado')) : dePrototipo(res);
  const t0 = performance.now(); const id = corridaId;
  // nuevo formato: el mapa de élites real de la corrida guardada; prototipo: solo las celdas conocidas de sus alternativas
  const mapa = nuevo ? (res.mapa ?? []) : fins.map((f) => ({ celda: f.celda, aptitud: f.aptitud, m: { capex_uf: f.sus['costo.capex_uf'] ?? 0, carbono_neto_30a_t: NaN, utci_vereda_c: NaN, sombra_vereda_frac: NaN, agua_neta_m3: NaN, baf: NaN, acceso_personas: NaN } }));
  const total = nuevo ? res.evals : res?.optimizacion?.evaluaciones;
  const hist: { evals: number; celdas: number; mejor: number }[] = nuevo ? [] : res?.optimizacion?.historial ?? [];
  const dur = 2000;
  S.corrida = { id, t0, evals: 0, celdas: 0, mejor: 0, mapa: [], ms: 0, origen: 'precalculado', total };
  repintar(); alPanel();
  cancelAnimationFrame(reproduccion);
  let ultimo = 0;
  const paso = (now: number) => {
    if (corridaId !== id || !S.corrida) return;
    const u = Math.min(1, (now - t0) / dur);
    if (now - ultimo > 120 || u >= 1) {   // ritmo de los mensajes `avance`
      ultimo = now;
      const h = hist[Math.min(hist.length - 1, Math.floor(u * hist.length))];
      const n = Math.ceil(u * mapa.length);
      Object.assign(S.corrida, h ? { evals: h.evals, celdas: h.celdas, mejor: h.mejor } : { evals: Math.round(u * (total ?? 0)), celdas: n });
      S.corrida.mapa = mapa.slice(0, n);
      pintarVivo();
    }
    if (u < 1) { reproduccion = requestAnimationFrame(paso); return; }
    S.corrida.evals = total ?? S.corrida.evals; S.corrida.celdas = nuevo ? mapa.length : res?.optimizacion?.celdas_llenas ?? S.corrida.celdas;
    S.corrida.fin = performance.now();
    S.fins = fins.slice(0, 3); S.elegida = 0;
    S.avisos = res?.avisos ?? []; S.descartadas = res?.descartadas ?? 0;
    repintar();
    S.escenaRes = fins[0]?.escena ?? (res?.version === 'neteo-escena/0.1' ? res : null);
    if (S.escenaRes) mostrarEnMapa(S.escenaRes, null);
  };
  reproduccion = requestAnimationFrame(paso);
}

// ---------------------------------------------------------------- capa 3D en el mapa (D)
const DEBUG = new URLSearchParams(location.search).has('debug');
const reducido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let realce: typeof import('./realce_mapa') | null = null;
async function mostrarEnMapa(escena: EscenaNeteo, buffers: any) {
  const m = await opcional('./capa3d.ts');
  const montar = fn(m, ['montarCapa3d', 'montar', 'crearCapa3d', 'capa3d']) ?? (typeof m?.default === 'function' ? m.default : null);
  if (!montar || !ctxG) return;
  if (S.ifcNombre) intervencionesEnBim(escena);   // F11: el modelo IFC real lleva las intervenciones de la alternativa elegida
  // V5 #6: lo intervenido en color pleno (verde vegetal, lila lo demás) y sin las cajas grises del mapa encima
  try { realce ??= await import('./realce_mapa'); realce.pintarIntervenidos(ctxG.map, escena, { ocultarMapa: !S.ifcNombre }); realce.ponerVarianteRealce(ctxG.map, S.variante); } catch (e) { console.warn('[neteo] realce', e); }
  try {
    if (capa && typeof capa.actualizar === 'function') capa.actualizar(escena, buffers);
    else { capa?.quitar?.(); capa = await montar(ctxG.map, escena, { buffers, variante: S.variante, reducido: reducido(), base: S.base }); }
    capa?.ponerVariante?.(S.variante);
    capa?.reservar?.(S.fins.map((f) => f.escena).filter(Boolean));   // R4 (T1): las otras finalistas se construyen en ratos ociosos; elegirlas no reconstruye
    if (netearPendiente && capa) {
      netearPendiente = false;
      // el "después" queda fijo en el selector global A/B (notifica a todos los módulos y a esta capa)
      const bB = document.querySelector<HTMLButtonElement>('#g-ab button[data-v="B"]');
      if (ctxG.escenario().variante !== 'B') { if (bB) bB.click(); else { ctxG.escenario().variante = 'B'; S.variante = 'B'; capa.ponerVariante?.('B'); realce?.ponerVarianteRealce(ctxG.map, 'B'); } }
      capa.reproducir?.();
      // F11: con un IFC el encuadre va al modelo (un proyecto de pocos pisos queda oculto entre torres en la vista de la zona)
      const llIfc = S.ifcNombre ? (S.base as any)?.origen?.lonlat as [number, number] | undefined : undefined;
      if (llIfc) ctxG.map.flyTo({ center: llIfc, zoom: 19.4, pitch: 40, bearing: ctxG.map.getBearing(), duration: reducido() ? 0 : 1600, essential: true });
      // V5 #6: la cámara va a lo intervenido (no a la zona entera); si no hay nada intervenido, el encuadre aéreo de siempre
      // DEMO: el recorrido automático mueve su propia cámara (no se encuadra aquí)
      else if (!(window as any).__demoActiva && !(realce?.encuadrarPropuesta(ctxG.map, escena, S.modo, !reducido()))) capa.encuadreAereo?.({ animar: !reducido() });   // única vez que la cámara se mueve sola: la pidió Netear
    }
    if (reducido()) capa?.saltar?.();
  } catch (e) { console.warn('[neteo] capa3d', e); }
  // la capa rayada "sin evidencia observada" es de diagnóstico: solo con ?debug (en la demo parecía un error y tapaba el después)
  if (DEBUG && S.R.objetivos.some((o) => o.id === 'acceso')) montarCobertura(ctxG.map, escena, ctxG.data); else quitarCobertura(ctxG.map);
  activarPorque(ctxG.map, escena, S.base, ctxG.data);
}

/** Editar el encargo invalida las finalistas (QA3): el paso Netear vuelve a buscar con las reglas nuevas, y el ejemplo deja
 *  de reproducir la corrida grabada (ya no es el encargo del guion). */
let editado = false;
function invalidar() {
  editado = true;
  if (!S.fins.length && !S.corrida) return;
  corridaId = ''; cancelAnimationFrame(reproduccion);
  S.fins = []; S.corrida = null; S.escenaRes = null; S.avisos = []; S.descartadas = 0; S.elegida = 0;
}

// ---------------------------------------------------------------- acciones del panel
const selDeEscena = (): Seleccion => ({ tipo: 'zona', punto: S.escena.centro, neteo: { modo: S.modo, escenaUrl: ctxG?.data(`${ESCENAS[S.modo].dir}/base.json`) } });
const acciones: Acciones = {
  reintentarMotor,
  // con selección en vivo, cambiar de modo reconstruye la escena de la selección (shell), nunca carga el ejemplo
  modo: (m) => { if (m === S.modo) return; if (viva) { (window as any).__visor?.shell?.accion?.(m); return; } S.encargo = ''; aplicarModo(m); },
  encargo: (id) => { if (viva || id === S.encargo) return; S.encargo = id; delete datos[S.modo]; aplicarModo(S.modo); },
  irEscena: () => {
    // única acción que mueve la cámara (regla del visor): la pide el usuario con este botón
    if (viva) { if (capa?.encuadreAereo) capa.encuadreAereo({ animar: !reducido() }); else ctxG?.map.easeTo({ center: S.escena.centro, zoom: 17, pitch: 50, duration: 1200 }); return; }
    const e = ESCENAS[S.modo];
    ctxG?.map.flyTo({ center: S.escena.centro ?? e.centro, zoom: e.zoom, pitch: e.pitch, bearing: e.bearing, duration: 1800, essential: true });
    Promise.resolve((window as any).__visor?.sims?.sondear?.(selDeEscena())).then(alPanel);
  },
  netear,
  interpretar: (t) => {
    S.texto = t;
    // V2 7c: el parser parte vacío (sin objetivos ni reglas por defecto): devuelve solo lo que el texto pide, y conservarAjustes
    // le suma lo que ya existía. Antes partía de restriccionesPorDefecto y sumaba carbono, biodiversidad y 3 reglas que nadie pidió.
    if (worker && S.motor === 'listo') {
      pedidoParse = `p${Date.now().toString(36)}`;
      const base: RestriccionesNeteo = { ...structuredClone(S.R), mutable: [...MUTABLE_POR_MODO[S.modo]], objetivos: [], restricciones: [], notas: [] };
      post({ tipo: 'parsear', texto: t, modo: S.modo, idPedido: pedidoParse, base });
    }
    const { R, sin } = interpretarLocal(t, S.modo, S.R); S.R = R; S.sinInterpretar = sin; invalidar(); repintar();
  },
  elegir: (i) => {
    S.elegida = i; const f = S.fins[i]; repintar();
    if (!f) return;
    if (f.escena) { S.escenaRes = f.escena; mostrarEnMapa(f.escena, null); }
    else if (worker && S.corrida?.origen === 'motor') post({ tipo: 'materializar', idCorrida: corridaId, celda: f.celda });
  },
  vista: (v: Vista) => { S.vista = v; repintar(); alPanel(); },
  mirar: async () => {
    if (viva && !(S.fins.length && S.escenaRes)) { S.avisos = ['Primero netea esta selección: «Mirar desde aquí» usa la propuesta de tu selección.']; repintar(); return; }
    let b = document.getElementById('btn-entrar');
    if (!b) { await (window as any).__visor?.sims?.sondear?.(selDeEscena()); b = document.getElementById('btn-entrar'); }
    b?.click();
  },
  cambio: () => { S.R.texto_original = S.texto; invalidar(); repintar(); },
  cargarIfc: async (file) => {
    // F3 (QA3 B2/G1): un solo flujo. Leer → ubicar y validar en la tarjeta del mapa (su botón «Netear este proyecto» es el único
    // llamado a la acción) → el panel pasa al encargo del IFC y la corrida optimiza el modelo IFC, no el edificio del mapa.
    S.ifcError = undefined; S.ifcPendiente = undefined; S.trabajando = `Leyendo ${file.name}…`; repintar();
    try {
      const mc = await opcional('./ifc/cargar.ts');
      const cargar = fn(mc, ['cargarIfc', 'cargar', 'ifcAEscena']);
      if (!cargar) throw new Error('la carga de IFC (ifc/cargar.ts) aún no está disponible');
      const base0 = S.base;
      let escena: EscenaNeteo = await cargar(file, { map: ctxG!.map, centro: S.escena.centro, ...(viva && S.base ? { base: S.base } : {}) });
      const mu = await opcional('./ifc/ubicar.ts');
      const ubicar = fn(mu, ['ubicarIfc', 'ubicar']);
      // mientras el usuario ubica, el panel no dice «Leyendo…» ni ofrece otro Netear: indica dónde seguir
      S.trabajando = undefined; S.ifcPendiente = file.name; repintar();
      if (ubicar) escena = (await ubicar(ctxG!.map, escena, { centro: S.escena.centro })) ?? escena;
      S.trabajando = `Preparando ${file.name} para netear…`; repintar();
      // BIM real (R2): la geometría del modelo en el mapa, en la pose que dejó el ubicador (centro de planta → lon/lat)
      try {
        const pose = (escena as any).ifc?.pose; const o = (escena as any).origen?.origen_utm;
        if (pose && o && ctxG) {
          const [mm, mcap, mub] = await Promise.all([import('./ifc/malla'), import('./ifc/malla_capa'), import('./ifc/ubicar')]);
          const malla = await mm.mallaIfc(await file.arrayBuffer(), file.name);
          const ll = mub.localALonlat({ origenUtm: o, centroIfc: malla.centroPlanta, nivelTerreno: 0 }, [pose.x, pose.y]) as [number, number];
          capaBim?.quitar?.(); capaBim = await mcap.crearCapaBim(ctxG.map, malla, ll, pose.rot);
        }
        // F11: el edificio del mapa que el IFC reemplaza deja de dibujarse (su centro y el del IFC; el filtro usa `distance`)
        if (pose && o) {
          const mub = await import('./ifc/ubicar'); const marco = { origenUtm: o, centroIfc: [0, 0] as [number, number], nivelTerreno: 0 };
          const quedan = new Set(escena.edificios.map((x) => x.id));
          const centro = (h: any): [number, number] | null => { const r = (Array.isArray(h?.[0]?.[0]) ? h[0] : h) as [number, number][]; if (!r?.length) return null; return [r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length]; };
          const pts = [[pose.x, pose.y] as [number, number], ...((base0?.edificios ?? []).filter((x) => !quedan.has(x.id)).map((x) => centro(x.huella)).filter(Boolean) as [number, number][])];
          ocultarReemplazadosIfc(pts.map((p) => mub.localALonlat(marco as any, p) as [number, number]));
        }
      } catch (e) { console.warn('[neteo] BIM real', e); }
      // el IFC es el edificio a optimizar: el foco en el edificio del mapa ya no aplica
      // F10 (V3 4d): con IFC solo el modelo IFC es intervenible: es el foco (y la referencia X del tope de gasto se calcula sobre él)
      const idIfc = (escena as any).ifc?.edificio_id ?? escena.edificios[0]?.id;
      focoViva = idIfc ? { foco: { edificios: [idIfc] } } : null; delete (S.R as any).carga_techo_max_kg_m2;
      if (focoViva) { Object.assign(S.R, focoViva, { mutable: ['fachadas', 'techos', ...(S.R.mutable ?? []).filter((x) => x === 'volumen')] as any }); delete (S.R as any).entorno; S.R = presupuestoEdificio(S.R); } else delete (S.R as any).foco;
      S.base = escena; S.ifcNombre = file.name; S.ifcPendiente = undefined;
      { const ed = escena.edificios.find((x) => x.id === idIfc); S.escena = { ...S.escena, nombre: `Proyecto IFC · ${file.name}`, lugar: ed ? `${Math.round(ed.area_m2).toLocaleString('es-CL')} m² de planta · ${Math.round(ed.altura_m)} m de alto${ed.pisos ? ` · ${ed.pisos} piso${ed.pisos === 1 ? '' : 's'}` : ''}` : S.escena.lugar }; } S.vista = 'encargo'; S.fins = []; S.corrida = null; S.escenaRes = null; S.avisos = [];
      datos.optimizar = { base: escena, resultado: datos.optimizar?.resultado, restricciones: null, lineaBase: null, respaldo: false };
      S.trabajando = undefined; repintar();
      await cargarEnMotor(escena);
      netear();   // el usuario ya pulsó «Netear este proyecto» en la tarjeta: la corrida es la del IFC
      return;
    } catch (e) {
      const msg = String((e as any)?.message ?? e);
      S.ifcError = msg; S.ifcPendiente = undefined; S.ifcNombre = undefined; S.avisos = [msg]; console.warn('[neteo] IFC', e);
    }
    S.trabajando = undefined; repintar();
  },
  reproducir: () => { capa?.reproducir?.(); },
};

// ---------------------------------------------------------------- lecturas para la columna
function lecturas(): Lectura[] {
  const f = S.fins[S.elegida]; if (!f) return [];
  const out: Lectura[] = [];
  const ids = ['acceso.personas', 'calor.utci_vereda_c', 'calor.dt_c', 'calor.dlst_c', 'carbono.neto_30a_t', 'proto.co2_neto_t_anio', 'agua.escorrentia_invierno_m3', 'proto.agua_retenida_m3', 'biodiversidad.baf', 'proto.especies_nativas'];
  for (const id of ids) {
    const v = f.sus[id]; const d = METR[id]; if (v == null || !d) continue;
    const m = f.ev?.metricas?.[id]; const b = f.base[id];
    const delta = m ? m.delta.central : b != null ? v - b : v;
    out.push({
      estrato: d.estrato, etiqueta: `NETEO · ${d.n}`, valor: Number(delta.toPrecision(2)), unidad: d.u,
      nivel: Math.max(0.1, Math.min(1, Math.abs(delta) / (Math.abs(b ?? 0) + Math.abs(delta) || 1))),
      confianza: m?.confianza ?? f.confianza, fuente: m?.fuentes?.join(', ') || f.fuente,
      detalle: `Cambio con la alternativa ${f.etiqueta} frente a la línea base.`,
    });
    if (out.length >= 5) break;
  }
  return out;
}

// ---------------------------------------------------------------- módulo
const modulo: ModuloSim = {
  id: 'neteo',
  nombre: 'NETEO',
  pregunta: '¿Qué le cambio a esta cuadra o a este proyecto para que netee carbono, calor, agua y acceso, con esta plata?',
  estratos: ['ciudad', 'aire', 'agua', 'suelo', 'gente'],
  orden: 5,
  ciencia: {
    metodo: 'Tres modos con un solo motor de objetivos y restricciones (neteo-restricciones/0.2): MAP-Elites con reparación sobre un sustituto rápido, '
      + 'frente de Pareto sobre hasta 4 objetivos y evaluador completo con Monte Carlo (p10–p90) para las finalistas. Restricciones duras: '
      + 'presupuesto (rango o igual a una referencia), normativa, ruta accesible OGUC 2.2.8 (≥ 1,20 m libres) y no empeorar ningún tramo.',
    refs: [
      'Mouret y Clune 2015, Illuminating search spaces by mapping elites, arXiv:1504.04909',
      'Nowak et al. 2013, Environ. Pollut. 178:229, doi:10.1016/j.envpol.2013.03.019 (secuestro por copa)',
      'Nowak, Hoehn y Crane 2007, Arboriculture & Urban Forestry 33:220 (O₂ = C × 32/12)',
      'Felmer et al. 2022, Sustainability 14:1249, doi:10.3390/su14031249 (carbono incorporado, Chile)',
      'OGUC art. 2.2.8 (texto vigente, DS 30/2023): ruta accesible',
      'data/neteo/coeficientes.json (cada cifra cita su id)',
    ],
  },
  async init(ctx) {
    ctxG = ctx;
    ctx.alCambiarEscenario((e) => {
      capa?.ponerEscenario?.(e);
      const v = e.variante ?? 'A'; if (v === S.variante) return;
      S.variante = v; capa?.ponerVariante?.(v); realce?.ponerVarianteRealce(ctxG?.map, v);
      if (activo && root && S.vista !== 'encargo') repintar();
    });
    // coeficientes para los rótulos de magnitud (captura y O₂ frente a evitar cemento)
    getJSON(ctx.data('neteo/coeficientes.json')).then((j) => {

      const t: TablaCoef = new Map(); for (const c of j?.coeficientes ?? []) t.set(c.id, c as Coef);
      S.coef = t; if (activo) repintar();
    });
  },
  activar(ctx, on) {
    activo = on;
    const e = ctx.escenario();
    if (on) {
      e.etiquetasAB = ['Antes', 'Después'];   // pedido al núcleo: que el selector A/B lo lea (PEDIDOS.md)
      root = ctx.panel('NETEO · la ciudad con las cuentas claras');
      root.classList.add('ne-root');
      S.variante = e.variante ?? 'A';
      if (!datos[S.modo] && !viva) aplicarModo(S.modo, true); else repintar();   // con selección en vivo nunca se carga el ejemplo
      capa?.mostrar?.(true); habilitarPorque(true);
    } else {
      delete e.etiquetasAB;
      capa?.mostrar?.(false); capa?.quitar?.(); capa = null; realce?.quitarRealce(ctxG?.map); quitarCobertura(ctx.map); habilitarPorque(false);
    }
  },
  async leer() { return lecturas(); },
  async panel(_ctx, _sel, el) {
    if (root && !el.contains(root)) { el.innerHTML = ''; el.appendChild(root); }
    repintar();
  },
  async entrar(ctx, sel) {
    const m = await opcional('./inmersion.ts');
    const f = fn(m, ['entrarNeteo', 'entrar', 'entrarInmersionNeteo']);
    if (!f) throw new Error('La inmersión de NETEO (inmersion.ts) aún no está disponible');
    // con selección en vivo la inmersión usa SIEMPRE la propuesta de esta selección (sin ella, inmersion.ts caía en la escena m1)
    if (viva && !(S.fins.length && S.escenaRes)) throw new Error('Primero netea esta selección');
    return f(ctx, sel, { escena: S.escenaRes, base: S.base, variante: S.variante, reducido: reducido(), alternativa: S.fins[S.elegida]?.etiqueta });
  },
};
/** Piezas montables por paso para el stepper de U (main/shell): devuelven una función para desmontar. */
function montar(el: HTMLElement, parte: Parte) { montados.set(el, parte); renderParte(el, parte, S, acciones); return () => { montados.delete(el); }; }
export const montarEncargo = (el: HTMLElement) => montar(el, 'encargo');
export const montarAlternativas = (el: HTMLElement) => montar(el, 'alternativas');
export const montarFicha = (el: HTMLElement) => montar(el, 'ficha');
export const montarLineaBase = (el: HTMLElement) => montar(el, 'lineaBase');
export const neteoAcciones = acciones;
(window as any).__neteo = { S, acciones, netear, reproducirDemo, aplicarModo, usarEscena, prepararViva, get viva() { return viva; }, get capa() { return capa; }, get capaBim() { return capaBim; }, montarEncargo, montarAlternativas, montarFicha, montarLineaBase };
export default modulo;
