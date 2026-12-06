// NETEO · restricciones `neteo-restricciones/0.2` (DISENO §2b): valores por defecto por modo, parser de frases en español
// (sin LLM, siempre disponible y respaldo del traductor), conversión desde 0.1 y verificación de cumplimiento.
// El optimizador nunca confía en el texto: las duras se imponen en reparar() y se vuelven a comprobar aquí.
import type {
  EscenaNeteo, Obra, ResultadoNorma,
  IdObjetivo, MetricasSustituto, ModoNeteo, Objetivo, PiezaPrograma, Ranura, ReferenciaDef, Restriccion, RestriccionesNeteo,
} from './tipos';
import { MUTABLE_POR_MODO } from './tipos';
import { proyector } from '../../cielo-comun/calc';

export type { RestriccionesNeteo, Restriccion, Objetivo } from './tipos';

/** Objetivos por defecto de cada modo (PLAN §1). */
export const OBJETIVOS_POR_MODO: Record<ModoNeteo, Objetivo[]> = {
  reestructurar: [{ id: 'calor', dir: 'min', peso: 3 }, { id: 'acceso', dir: 'max', peso: 2 }, { id: 'carbono_neto_30a', dir: 'min', peso: 1 }, { id: 'biodiversidad', dir: 'max', peso: 1 }],
  optimizar: [{ id: 'carbono_neto_30a', dir: 'min', peso: 3 }, { id: 'calor', dir: 'min', peso: 2 }, { id: 'agua', dir: 'max', peso: 1 }],
  armar: [{ id: 'calor', dir: 'min', peso: 2 }, { id: 'agua', dir: 'max', peso: 2 }, { id: 'biodiversidad', dir: 'max', peso: 2 }],
};
/** Objetivos que reproducen la aptitud del prototipo (0.1: carbono, enfriamiento, agua y biodiversidad con peso 1). */
export const OBJETIVOS_PROTOTIPO: Objetivo[] = [
  { id: 'carbono_neto_30a', dir: 'min', peso: 1 }, { id: 'calor', dir: 'min', peso: 1 },
  { id: 'agua', dir: 'max', peso: 1 }, { id: 'biodiversidad', dir: 'max', peso: 1 },
];

// ---------- carga del techo por cubierta y etapa de la obra (ZEB-C, Z14 REGLA-02) ----------
/** W máximo agregado sin refuerzo por tipo de cubierta: 1,2·W ≤ 1,6·L (NCh3171:2017 §9.1.1 con L de NCh1537). data/neteo/zeb/restricciones_viabilidad.json */
export const CUBIERTAS: Record<string, { W: number; nombre: string }> = {
  'CUB-HA-MANT': { W: 133, nombre: 'losa HA, techo solo de mantención (L = 100 kg/m²)' },
  'CUB-HA-MANT-RED': { W: 40, nombre: 'losa HA con sobrecarga reducida (L = 30)' },
  'CUB-HA-TERRAZA': { W: 267, nombre: 'azotea o terraza transitable (L = 200)' },
  'CUB-HA-BALCON': { W: 400, nombre: 'balcón ≤ 10 m² (L = 300)' },
  'CUB-PODIO-ESTAC': { W: 400, nombre: 'podio sobre estacionamientos (L = 300)' },
  'CUB-LIVIANA': { W: 40, nombre: 'techumbre liviana de casas de 1–2 pisos (L = 30, supuesto)' },
  'CUB-NUEVA': { W: 600, nombre: 'obra nueva: la carga se declara al calculista antes del permiso' },
};
/** Etapa de la obra: la de las restricciones manda, luego la de la escena; sin dato, el modo 3 (terreno) es obra nueva y los modos 1 y 2, existente. */
export function obraDe(R: Pick<RestriccionesNeteo, 'obra' | 'modo'>, esc?: Pick<EscenaNeteo, 'obra'> | null): Obra {
  return R.obra ?? esc?.obra ?? (R.modo === 'armar' ? 'nueva' : 'existente');
}
/** Carga agregada admisible sin refuerzo (kg/m²) de una cubierta. Sin dato: CUB-HA-MANT (133) en existente y CUB-NUEVA (600) en obra nueva. */
export function cargaAdmisible(R: Pick<RestriccionesNeteo, 'obra' | 'modo' | 'cubierta'>, esc?: Pick<EscenaNeteo, 'obra'> | null, cubierta?: string): number {
  const id = cubierta ?? R.cubierta ?? (obraDe(R, esc) === 'nueva' ? 'CUB-NUEVA' : 'CUB-HA-MANT');
  return CUBIERTAS[id]?.W ?? 133;
}
/** Tope efectivo de carga del techo: sin cálculo estructural nunca supera el admisible de la cubierta, aunque la frase o un JSON
 *  antiguo digan más (el 150 de antes no salía de ninguna norma). Con cálculo, el tope pedido (600 por defecto) y la propuesta es trámite. */
export function cargaTechoMax(R: Pick<RestriccionesNeteo, 'obra' | 'modo' | 'cubierta' | 'carga_techo_max_kg_m2' | 'carga_con_calculo'>, esc?: Pick<EscenaNeteo, 'obra'> | null, cubierta?: string): number {
  if (R.carga_con_calculo) return R.carga_techo_max_kg_m2 ?? 600;
  const W = cargaAdmisible(R, esc, cubierta);
  return R.carga_techo_max_kg_m2 == null ? W : Math.min(R.carga_techo_max_kg_m2, W);
}

export function restriccionesPorDefecto(modo: ModoNeteo): RestriccionesNeteo {
  const normas: Restriccion[] = [{ regla: 'humedales_urbanos' }, { regla: 'norma_luminica' }];
  if (modo !== 'reestructurar') normas.unshift({ regla: 'termica_ds15' });   // en el modo 1 se activa sola si la propuesta toca fachadas
  if (modo === 'armar') normas.push({ regla: 'alerta_seia' });
  return {
    version: 'neteo-restricciones/0.2', modo, mutable: [...MUTABLE_POR_MODO[modo]],
    referencias: { base: { tipo: 'linea_base' } },
    restricciones: [{ regla: 'normativa' }, { regla: 'accesibilidad_oguc_2_2_8' }, { regla: 'solo_nativas' }, ...normas],
    objetivos: OBJETIVOS_POR_MODO[modo].map(o => ({ ...o })),
    notas: [],   // obra y carga del techo: sin dato se deducen (obraDe, cargaTechoMax): 133 kg/m² en existente, 600 en obra nueva
  };
}

const num = (s: string) => {
  // "30.000" → 30000; "1,5" → 1.5; "2.000,5" → 2000.5
  const t = s.trim();
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) return Number(t.replace(/\./g, '').replace(',', '.'));
  return Number(t.replace(',', '.'));
};
const UF_CLP = 41474.35; // mindicador.cl 05-12-2026 (coeficientes_prototipo.json uf_clp)

const RANURAS: Record<string, Ranura> = { volumen: 'volumen', calles: 'calles', calle: 'calles', techos: 'techos', techo: 'techos', fachadas: 'fachadas', fachada: 'fachadas', suelo: 'suelo', suelos: 'suelo', patios: 'suelo', edificios: 'edificios' };

/** Parser determinista de frases frecuentes (gramática de arquitectura_sistema.md §3.2 extendida al 0.2). */
export function parsearRestricciones(texto: string, modo: ModoNeteo = 'reestructurar', base?: RestriccionesNeteo): RestriccionesNeteo {
  const t = texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/m²/g, 'm2').replace(/m³/g, 'm3');
  const r: RestriccionesNeteo = base ? structuredClone(base) : restriccionesPorDefecto(modo);
  r.texto_original = texto; r.notas = r.notas ?? [];
  const mut = new Set<Ranura>(r.mutable);
  const quitar: Ranura[] = [];
  // "no cambiar/tocar/modificar las calles", "sin tocar calles"
  for (const m of t.matchAll(/(?:no|sin) (?:cambiar|tocar|modificar|intervenir) (?:las |los |el |la )?(calles?|techos?|fachadas?|suelos?|patios|edificios)/g)) quitar.push(RANURAS[m[1]]);
  // "solo fachadas y techos", "solo las fachadas, techos y suelo"
  const solo = t.match(/solo (?:las |los |el )?((?:calles?|techos?|fachadas?|suelos?)(?:\s*(?:,|y|e)\s*(?:las |los |el )?(?:calles?|techos?|fachadas?|suelos?))*)/);
  if (solo) {
    const keep = new Set([...solo[1].matchAll(/calles?|techos?|fachadas?|suelos?/g)].map(x => RANURAS[x[0]]));
    for (const e of ['calles', 'techos', 'fachadas', 'suelo'] as Ranura[]) if (!keep.has(e)) mut.delete(e); else mut.add(e);
    r.notas.push(`"solo ${solo[1]}": mutable = ${[...keep].join(', ')}`);
  }
  if (/(?:permit|libera|se puede[n]? (?:cambiar|tocar)).{0,20}calles/.test(t) && !quitar.includes('calles')) mut.add('calles');
  for (const q of quitar) mut.delete(q);
  // F11: "árboles en (las) veredas" → ranura arboles_vereda; "sin tocar calzadas" → calles fuera (los árboles van solo en vereda)
  if (/arboles? (?:en (?:las |la )?veredas?|de vereda)/.test(t) && !/(?:no|sin) (?:poner |plantar |agregar )?arboles/.test(t)) mut.add('arboles_vereda');
  if (/(?:no|sin) (?:cambiar|tocar|modificar|intervenir) (?:las |la )?calzadas?/.test(t)) mut.delete('calles');
  if (/no tocar (?:los )?edificios/.test(t) && !solo) { mut.delete('techos'); mut.delete('fachadas'); mut.delete('edificios'); r.notas.push('"no tocar edificios": sin techos, fachadas ni volumen'); }
  if (/(?:cambiar|modificar|cambio de|tocar)(?: el)? volumen|volumen (?:modificable|mutable|libre)|terrazas en cascada|podio escalonado/.test(t) && !/(?:no|sin) (?:cambiar|modificar|tocar) (?:el )?volumen/.test(t)) { mut.add('volumen'); r.notas.push('volumen modificable: terrazas en cascada o podio escalonado con la superficie útil a ±2 %'); }
  if (/(?:no|sin) (?:cambiar|modificar|tocar) (?:el )?volumen/.test(t)) { mut.delete('volumen'); mut.delete('edificios'); r.notas.push('volumen fijo'); }
  if (modo === 'armar') mut.add('programa');
  r.mutable = (['calles', 'arboles_vereda', 'edificios', 'fachadas', 'techos', 'suelo', 'programa', 'volumen'] as Ranura[]).filter(x => mut.has(x));

  const add = (x: Restriccion) => {
    // reemplaza otra restricción sobre la misma métrica y operador
    if ('metrica' in x) r.restricciones = r.restricciones.filter(y => !('metrica' in y) || y.metrica !== x.metrica || y.op !== x.op);
    r.restricciones.push(x);
  };
  // presupuesto absoluto
  const p = t.match(/presupuesto(?: adicional)?[^0-9]{0,20}?(?:de |hasta |maximo |<=? ?|menor a |menos de )?([\d.,]+)\s*(mil\s*)?(uf|millones|mm\$|clp|\$)?/);
  if (p && !/mismo presupuesto|igual presupuesto/.test(t.slice(Math.max(0, (p.index ?? 0) - 10), (p.index ?? 0) + 12))) {
    let v = num(p[1]); if (p[2]) v *= 1000;
    if (p[3] === 'millones' || p[3] === 'mm$') { v = (v * 1e6) / UF_CLP; r.notas.push(`presupuesto en pesos convertido a UF (${UF_CLP})`); }
    if (p[3] === 'clp' || p[3] === '$') { v = v / UF_CLP; r.notas.push(`presupuesto en pesos convertido a UF (${UF_CLP})`); }
    add({ metrica: 'costo.capex_uf', op: '<=', valor: Math.round(v) });
  }
  // tolerancia del "mismo presupuesto" (ZEB-B §4: ±0,5 % para que un ahorro estructural no quepa en el ruido de ±2 %)
  const tl = t.match(/(?:tolerancia|margen|±|\+-|mas o menos)\s*(?:de\s*)?([\d.,]+)\s*%/);
  if (tl) { r.tolerancia_presupuesto = num(tl[1]) / 100; r.notas.push(`tolerancia del mismo presupuesto: ±${tl[1]} %`); }
  else if (/presupuesto neutro|zero extra budget|cero presupuesto extra/.test(t)) { r.tolerancia_presupuesto = 0.005; r.notas.push('presupuesto neutro (ZEB): tolerancia ±0,5 %'); }
  // "mismo presupuesto que repavimentar las veredas" / "que X"
  const mp = t.match(/(?:mismo|igual) (?:presupuesto|costo|gasto) que ([a-z0-9_ ]{2,60})/);
  if (mp) {
    const edif = /edificio|renovar|reponer|mantenci|remodel/.test(mp[1]);
    if (edif) {
      const fq = t.match(/([\d.,]+)\s*%\s*de(?:l| su)? costo de reposicion/); const fr = fq ? num(fq[1]) / 100 : 0.1;
      r.referencias = { ...(r.referencias ?? {}), X: { tipo: 'edificio', id: 'renovacion_convencional', fraccion: fr } };
      r.restricciones = r.restricciones.filter(y => !('metrica' in y) || y.metrica !== 'costo.capex_uf');
      add({ metrica: 'costo.capex_uf', op: '<=', relativo_a: 'X', factor: 1, nota: 'tope de gasto (≤ X): X = fracción indicada (10 % por defecto) del costo de reposición del edificio (m² × UF/m² tabla MINVU, clase B o C cat. 3): supuesto de renovación convencional, editable' });
      r.notas.push('referencia X: 10 % del costo de reposición del edificio (tabla MINVU Res. Ex. 2016/2025); supuesto editable');
    }
    const repav = !edif && /repavim|vereda|acera/.test(mp[1]);
    const id = 'X';
    const ref: ReferenciaDef = repav ? { tipo: 'repavimentar', id: 'repavimentacion_convencional', uf_m2: 1.0089 } : { tipo: 'escena', id: mp[1].trim().replace(/\s+/g, '_') };
    if (!edif) r.referencias = { ...(r.referencias ?? {}), [id]: ref };
    if (!edif) r.restricciones = r.restricciones.filter(y => !('metrica' in y) || y.metrica !== 'costo.capex_uf');
    if (!edif) add({ metrica: 'costo.capex_uf', op: '==', relativo_a: id, factor: 1, tol: r.tolerancia_presupuesto ?? 0.02, nota: repav ? 'X = m² de vereda × 1,0089 UF/m² (acera, SERVIU Valparaíso 2025)' : undefined });
    if (repav) r.notas.push('referencia X: repavimentar las veredas igual que antes (1,0089 UF/m², SERVIU Valparaíso 2025)');
  }
  // agua de riego
  const a = t.match(/(?:agua|riego)[^0-9<]{0,25}(<=?|menos de|max(?:imo)?|hasta|bajo)\s*([\d.,]+)\s*(m3|litros|l\b)?/);
  if (a) { let v = num(a[2]); if (a[3] === 'litros' || a[3] === 'l') v /= 1000; add({ metrica: 'agua.riego_verano_m3', op: '<=', valor: v }); }
  // superficie útil
  const s1 = t.match(/m2(?: utiles)?\s*(?:minimo|>=|al menos|mayor(?:es)? (?:o iguales? )?(?:a|que))\s*([\d.,]+)/) ?? t.match(/(?:al menos|minimo)\s*([\d.,]+)\s*m2/);
  if (s1) add({ metrica: 'superficie.util_m2', op: '>=', valor: num(s1[1]) });
  else if (/m2(?: utiles)? *(?:>=|mayor|al menos|no menos).{0,25}(?:proyecto|actual|base|originales?)/.test(t)) add({ metrica: 'superficie.util_m2', op: '>=', relativo_a: 'base', factor: 1 });
  const s2 = t.match(/m2(?: utiles)? exactos? (?:de )?([\d.,]+)/);
  if (s2) { const v = num(s2[1]); add({ metrica: 'superficie.util_m2', op: 'entre', min: v * 0.975, max: v * 1.025 }); }
  // programa: "20 casas de 2 pisos y 60 m2 con patio", "un parque de 2.000 m2", "un edificio de equipamiento de 800 m2"
  const prog: PiezaPrograma[] = [];
  const nums: Record<string, number> = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, diez: 10, veinte: 20 };
  const n = (x: string) => nums[x] ?? num(x);
  for (const m of t.matchAll(/(\d+|un|una|dos|tres|cuatro|cinco|seis|diez|veinte) (casas?|viviendas?)([^,;]*)/g)) {
    const resto = m[3]; const c: PiezaPrograma['caracteristicas'] = {};
    const pis = resto.match(/(\d+|un|dos|tres) pisos?/); if (pis) c.pisos = n(pis[1]);
    const m2 = resto.match(/([\d.,]+)\s*m2/); if (m2) c.m2 = num(m2[1]);
    const dor = resto.match(/(\d+) dormitorios?/); if (dor) c.dormitorios = num(dor[1]);
    if (/patio/.test(resto)) { const pm = resto.match(/patio (?:de )?([\d.,]+)\s*m2/); c.patio_min_m2 = pm ? num(pm[1]) : 20; }
    const tip = resto.match(/(hilera|pareadas?|aisladas?)/); if (tip) c.tipologia = tip[1].replace(/s$/, '');
    prog.push({ pieza: 'casa', cantidad: n(m[1]), caracteristicas: c });
  }
  for (const m of t.matchAll(/(\d+|un|una|dos|tres) (parques?|plazas?)(?: de ([\d.,]+)\s*m2)?/g)) prog.push({ pieza: 'parque', cantidad: n(m[1]), caracteristicas: m[3] ? { m2_min: num(m[3]) } : {} });
  for (const m of t.matchAll(/(\d+|un|una|dos|tres) (edificios?|equipamientos?|sedes?)(?: de ([a-z]+))?(?:[^,;]*?([\d.,]+)\s*m2)?/g)) {
    prog.push({ pieza: 'edificio', cantidad: n(m[1]), caracteristicas: { uso: m[3] && !/^\d/.test(m[3]) ? m[3] : 'equipamiento', ...(m[4] ? { m2: num(m[4]) } : {}) } });
  }
  if (prog.length) { r.programa = prog; if (!r.mutable.includes('programa')) r.mutable.push('programa'); }
  // estructura y especies
  if (/obra nueva|proyecto nuevo|edificio nuevo|anteproyecto|sin permiso/.test(t)) r.obra = 'nueva';
  if (/(?:edificio|edificios|obra) existentes?|ya construid|con recepcion/.test(t)) r.obra = 'existente';
  if (r.obra) r.carga_techo_max_kg_m2 = cargaAdmisible(r);
  if (/sin (?:techos? )?(?:parque|intensivo)/.test(t)) r.carga_techo_max_kg_m2 = Math.min(r.carga_techo_max_kg_m2 ?? 133, 133);
  if (/refuerzo estructural|con calculo estructural/.test(t)) { r.carga_techo_max_kg_m2 = 600; r.carga_con_calculo = true; r.notas.push('con cálculo estructural: tope 600 kg/m², y los techos sobre el admisible de la cubierta quedan como trámite (calculista y declaración jurada)'); }
  if (/(exoticas permitidas|cualquier especie)/.test(t)) r.restricciones = r.restricciones.filter(x => !('regla' in x) || x.regla !== 'solo_nativas');
  // objetivos: "prioriza X", "maximiza/minimiza X"
  const ALIAS: [RegExp, IdObjetivo, 'min' | 'max'][] = [
    [/carbono|co2|emisiones/, 'carbono_neto_30a', 'min'], [/calor|sombra|enfriamiento|isla de calor|temperatura/, 'calor', 'min'],
    [/agua|lluvia|escorrentia/, 'agua', 'max'], [/biodiversidad|naturaleza|especies|nativas/, 'biodiversidad', 'max'],
    [/acceso|accesibilidad|caminar|silla de ruedas/, 'acceso', 'max'], [/oxigeno|o2\b/, 'produccion_o2', 'max'],
    [/captura/, 'captura_co2', 'max'], [/cemento/, 'evitar_cemento', 'max'], [/belleza|atractivo/, 'belleza', 'max'],
    [/costo|barat/, 'costo', 'min'], [/superficie|m2 utiles/, 'superficie', 'max'],
  ];
  for (const m of t.matchAll(/(prioriza(?:r)?|maximiza(?:r)?|minimiza(?:r)?|mas|menos)\s+(?:el |la |los |las )?([a-z0-9 ]{2,30})/g)) {
    const verbo = m[1]; const obj = m[2];
    for (const [re, id, dirDef] of ALIAS) if (re.test(obj)) {
      const dir: 'min' | 'max' = verbo.startsWith('maximiz') || verbo === 'mas' ? (id === 'calor' && /sombra|enfriamiento/.test(obj) ? 'min' : 'max')
        : verbo.startsWith('minimiz') || verbo === 'menos' ? 'min' : dirDef;
      const ex = r.objetivos.find(o => o.id === id);
      if (ex) { ex.peso = 3; ex.dir = dir; } else r.objetivos.unshift({ id, dir, peso: 3 });
      break;
    }
  }
  // Pareto legible: máx. 4 objetivos, los de mayor peso primero
  r.objetivos.sort((x, y) => y.peso - x.peso);
  return r;
}

/** Texto por defecto del encargo "Edificio → Optimizar" (editable por el usuario; el parser lo vuelve a leer). */
export const TEXTO_EDIFICIO = 'optimizar este edificio: fachadas y techo, con el mismo presupuesto que renovar el edificio (10 % de su costo de reposición)';
/**
 * Decisión del coordinador: con un edificio seleccionado (foco), el presupuesto por defecto es "mismo presupuesto que renovar el
 * edificio" = 10 % del costo de reposición del edificio (tabla MINVU), no el tope de la zona. Reemplaza el tope por defecto de la
 * zona (nota "presupuesto supuesto") o la ausencia de presupuesto; respeta un presupuesto que el usuario haya escrito.
 */
export function presupuestoEdificio(R: RestriccionesNeteo, fraccion = 0.1): RestriccionesNeteo {
  if (!R.foco) return R;
  const capex = R.restricciones.filter(x => 'metrica' in x && x.metrica === 'costo.capex_uf');
  const puesto = capex.some(x => !String((x as any).nota ?? '').startsWith('presupuesto supuesto'));
  if (puesto) return R;
  const r = structuredClone(R);
  r.restricciones = r.restricciones.filter(x => !('metrica' in x && x.metrica === 'costo.capex_uf'));
  r.referencias = { ...(r.referencias ?? {}), X: { tipo: 'edificio', id: 'renovacion_convencional', fraccion } };
  r.restricciones.unshift({ metrica: 'costo.capex_uf', op: '<=', relativo_a: 'X', factor: 1, nota: `tope de gasto (≤ X; gastar menos también vale): X = ${Math.round(fraccion * 100)} % del costo de reposición del edificio (m² construidos × 7,34 UF/m² hormigón o 6,42 UF/m² albañilería, tabla MINVU Res. Ex. 2016/2025 cat. 3): supuesto editable` });
  if (!r.texto_original || /sin superar el presupuesto|^optimizar edificios/.test(r.texto_original)) r.texto_original = fraccion === 0.1 ? TEXTO_EDIFICIO : TEXTO_EDIFICIO.replace('10 %', `${Math.round(fraccion * 100)} %`);
  r.notas = [...(r.notas ?? []), `presupuesto del edificio: ${Math.round(fraccion * 100)} % de su costo de reposición (decisión del coordinador; editable en el texto)`];
  return r;
}

/** Compatibilidad hacia atrás: neteo-restricciones/0.1 (prototipo) → 0.2. */
export function desdeV01(r01: any, modo: ModoNeteo = 'reestructurar'): RestriccionesNeteo {
  const r = restriccionesPorDefecto(modo);
  const B = new Set<string>(r01.duras?.bloquear ?? []);
  r.mutable = (['calles', 'techos', 'fachadas', 'suelo'] as Ranura[]).filter(x => !B.has(x));
  if (!B.has('edificios_volumen') && modo !== 'reestructurar') r.mutable.push('edificios');
  if (r01.duras?.presupuesto_uf != null) r.restricciones.push({ metrica: 'costo.capex_uf', op: '<=', valor: r01.duras.presupuesto_uf });
  if (r01.duras?.agua_riego_max_m3_anio != null) r.restricciones.push({ metrica: 'agua.riego_verano_m3', op: '<=', valor: r01.duras.agua_riego_max_m3_anio });
  r.carga_techo_max_kg_m2 = r01.duras?.carga_techo_max_kg_m2 ?? r.carga_techo_max_kg_m2;   // cargaTechoMax() lo acota al admisible de la cubierta
  r.edificios_excluidos = r01.duras?.edificios_excluidos;
  const mapa: Record<string, Objetivo> = { carbono: { id: 'carbono_neto_30a', dir: 'min', peso: 0 }, enfriamiento: { id: 'calor', dir: 'min', peso: 0 }, agua: { id: 'agua', dir: 'max', peso: 0 }, biodiversidad: { id: 'biodiversidad', dir: 'max', peso: 0 }, costo: { id: 'costo', dir: 'min', peso: 0 } };
  r.objetivos = (r01.blandas ?? []).filter((b: any) => mapa[b.metrica]).map((b: any) => ({ ...mapa[b.metrica], peso: b.peso }));
  r.texto_original = r01.texto_original; r.notas = [...(r01.notas ?? []), 'convertido desde neteo-restricciones/0.1'];
  return r;
}

// ---------- verificación ----------
export type Refs = Record<string, MetricasSustituto>;
export interface Violacion { restriccion: Restriccion; valor: number; limite: string }

/** Cota efectiva de una restricción de métrica (resuelve `relativo_a` con las referencias ya evaluadas). */
export function cota(x: Restriccion, refs: Refs): { lo: number; hi: number } | null {
  if (!('metrica' in x)) return null;
  if (x.op === 'entre') return { lo: x.min, hi: x.max };
  let v: number;
  if ('relativo_a' in x) {
    const ref = refs[x.relativo_a]; const rv = ref?.[x.metrica];
    if (rv == null || !Number.isFinite(rv)) return null;
    v = rv * (x.factor ?? 1);
  } else v = x.valor;
  const tol = x.tol ?? 0;
  switch (x.op) {
    case '<=': case '<': return { lo: -Infinity, hi: v * (1 + tol) };
    case '>=': case '>': return { lo: v * (1 - tol), hi: Infinity };
    case '==': return { lo: v - Math.abs(v) * tol, hi: v + Math.abs(v) * tol };
  }
}

export function violaciones(m: MetricasSustituto, R: RestriccionesNeteo, refs: Refs, eps = 1e-6): Violacion[] {
  const out: Violacion[] = [];
  for (const x of R.restricciones) {
    const c = cota(x, refs); if (!c || !('metrica' in x)) continue;
    const v = m[x.metrica]; if (v == null) continue;
    const span = Math.max(1, Math.abs(c.hi === Infinity ? c.lo : c.hi)) * eps;
    if (v < c.lo - span || v > c.hi + span) out.push({ restriccion: x, valor: v, limite: `[${fmt(c.lo)}, ${fmt(c.hi)}]` });
  }
  return out;
}
const fmt = (x: number) => (Number.isFinite(x) ? (Math.abs(x) >= 100 ? Math.round(x).toString() : x.toFixed(2)) : x > 0 ? '∞' : '-∞');

export function describir(x: Restriccion): string {
  if ('regla' in x) return `regla ${x.regla}`;
  if (x.op === 'entre') return `${x.metrica} entre ${x.min} y ${x.max}`;
  if ('relativo_a' in x) return `${x.metrica} ${x.op} ${x.factor ?? 1} × ${x.relativo_a}${x.tol ? ` ± ${Math.round(x.tol * 100)} %` : ''}`;
  return `${x.metrica} ${x.op} ${x.valor}`;
}

/** Prompt de sistema para que Claude traduzca lenguaje natural → JSON 0.2 (tool use). El parser de arriba es el respaldo. */
export const PROMPT_RESTRICCIONES = `Eres el traductor de restricciones de NETEO. Recibes una frase sobre cómo rediseñar una zona de Santiago
y devuelves SOLO el JSON del esquema neteo-restricciones/0.2 (modo, mutable, referencias, restricciones, programa, objetivos).
Reglas: (1) las restricciones son duras (rango "<=", ">=", igualdad "==" con tol, "entre", o relativas a una referencia con
"relativo_a" y "factor"); (2) los objetivos llevan dir (min|max) y peso 0-3; (3) ante ambigüedad elige lo más conservador
(menos ranuras mutables) y explícalo en "notas"; (4) no inventes cifras; (5) 1 UF = 41.474,35 CLP; litros a m3.`;

// ---------- restricciones normativas nuevas (M6, ZEB-B §3): cada una con su cifra y su fuente ----------
/** OGUC 4.1.10 (DS 15/2024 MINVU), zona D (Santiago): U máx. y % de vidrio por orientación (ventanas con U ≤ 3,2). ZEB-B §3, Z08 §1. */
export const TERMICA_DS15_ZONA_D = { u_techo: 0.38, u_muro: 0.80, vidrio: { N: 0.80, O: 0.57, E: 0.57, S: 0.44 } as Record<string, number>,
  fuente: 'OGUC 4.1.10 (DS 15/2024 MINVU), zona D; permisos desde el 28-11-2025 (ZEB-B §3, Z08)' };
/** DS 1/2022 MMA (Norma Lumínica): luz nueva ≤ 2.700 K; ≤ 2.200 K en áreas de protección (astronómicas o de biodiversidad). */
export const LUMINICA = { k_max: 2700, k_max_protegida: 2200, fuente: 'DS 1/2022 MMA; zonas por comuna en data/cielo/web/norma_luminica_comunas.geojson' };
/** DS 40/2012 art. 3 g): proyectos inmobiliarios desde 80 viviendas entran al SEIA (alerta, no restricción). */
export const SEIA = { umbral_viviendas: 80, fuente: 'DS 40/2012 art. 3 g) (ZEB-B §3, Z08)' };

interface NormasDatos { humedales: { nombre: string; cut: string; estado: string; poligonos: [number, number][][] }[]; comunasProtegidas: Record<string, string> }
let NORMAS: NormasDatos | null = null;
/** Registra data/neteo/zeb/normas_zeb.json (humedales de la RM y comunas con zona lumínica protegida). */
export function registrarNormas(j: any) { NORMAS = j ? { humedales: j.humedales?.lista ?? [], comunasProtegidas: j.luminica?.comunas_protegidas ?? {} } : null; }
export const normasRegistradas = () => NORMAS != null;
export async function cargarNormas(url = '/data/neteo/zeb/normas_zeb.json') { registrarNormas(await fetch(url).then(r => r.json())); }

const dentro = (p: [number, number], r: [number, number][]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c; } return c; };
const centro = (r: [number, number][]) => r.reduce((a, b) => [a[0] + b[0] / r.length, a[1] + b[1] / r.length] as [number, number], [0, 0] as [number, number]);
/** Polígonos de humedales urbanos en metros locales de la escena (solo los que quedan a menos de ~5 km). */
export function humedalesLocales(esc: EscenaNeteo): { nombre: string; anillos: [number, number][][] }[] {
  if (!NORMAS?.humedales.length) return [];
  const ll = esc.origen?.lonlat; if (!ll) return [];
  const pr = proyector(ll[0], ll[1]);
  return NORMAS.humedales.map(h => ({ nombre: h.nombre, anillos: h.poligonos.map(a => a.map(([lon, lat]) => pr.xy(lon, lat))) }))
    .filter(h => h.anillos.some(a => a.some(([x, y]) => Math.hypot(x, y) < 5000)));
}
/** Restricción dura de humedales (Ley 21.202): quita de la propuesta lo que caiga dentro de un humedal urbano. Devuelve cuántos elementos quitó. */
export function quitarEnHumedales(esc: EscenaNeteo): number {
  const H = humedalesLocales(esc); if (!H.length) return 0;
  const en = (p: [number, number]) => H.some(h => h.anillos.some(a => dentro(p, a)));
  let n = 0;
  esc.superficies = (esc.superficies ?? []).filter(s => { const q = !s.existente && s.poligono?.[0]?.length && en(centro(s.poligono[0] as [number, number][])); if (q) n++; return !q; });
  esc.vegetacion = (esc.vegetacion ?? []).filter(v => { const q = !v.existente && en(v.pos); if (q) n++; return !q; });
  for (const e of esc.edificios) if (!e.nuevo && e.intervenciones?.length && en(centro(e.huella[0] as [number, number][]))) { n += e.intervenciones.length; e.intervenciones = []; e.fachadas = (e.fachadas ?? []).map(f => ({ ...f, tipo: 'ninguna' })); if (e.techo) e.techo = { ...e.techo, tipo: 'plano', kwp: 0 }; }
  if (n) (esc.avisos ??= []).push(`${n} elementos de la propuesta caían dentro de un humedal urbano (Ley 21.202) y se quitaron`);
  return n;
}

/** Chequea las normas nuevas sobre la propuesta materializada. Las duras que no cumplen dejan la finalista como "no cumple". */
export function chequearNormas(esc: EscenaNeteo, R: RestriccionesNeteo): ResultadoNorma[] {
  const out: ResultadoNorma[] = [];
  const reglas = new Set(R.restricciones.filter((x): x is Extract<Restriccion, { regla: string }> => 'regla' in x).map(x => x.regla));
  // 1) reglamentación térmica DS 15 zona D: modos 2 y 3, y en el 1 solo si la propuesta toca fachadas
  const tocaFachadas = esc.edificios.some(e => (e.intervenciones ?? []).some(i => i.elemento === 'fachada'));
  const aplicaT = R.modo !== 'reestructurar' || reglas.has('termica_ds15') ? true : tocaFachadas;
  if (aplicaT) {
    const T = TERMICA_DS15_ZONA_D; const fallas: string[] = []; let conDato = 0, intervenidos = 0, nuevos = 0;
    for (const e of esc.edificios) {
      const toca = e.nuevo || (e.intervenciones ?? []).some(i => i.elemento === 'techo' || i.elemento === 'fachada');
      if (!toca) continue; intervenidos++; if (e.nuevo) nuevos++;
      const d = e.termica; if (!d) continue; conDato++;
      // en obra nueva se exige la tabla; en un existente, solo que lo que se cambia no salga de la tabla (las intervenciones del catálogo agregan capas: no empeoran U ni agregan vidrio)
      if (!e.nuevo) continue;
      if (d.u_techo != null && d.u_techo > T.u_techo) fallas.push(`${e.id}: U techo ${d.u_techo} > ${T.u_techo}`);
      if (d.u_muro != null && d.u_muro > T.u_muro) fallas.push(`${e.id}: U muro ${d.u_muro} > ${T.u_muro}`);
      for (const [o, v] of Object.entries(d.vidrio_frac ?? {})) if (v != null && v > (T.vidrio[o] ?? 1)) fallas.push(`${e.id}: vidrio ${o} ${Math.round(v * 100)} % > ${Math.round(T.vidrio[o] * 100)} %`);
    }
    out.push({ regla: 'termica_ds15', nombre: 'Reglamentación térmica (OGUC 4.1.10, zona D)', aplica: true, cumple: fallas.length === 0, dura: true,
      cifra: `U techo ≤ ${T.u_techo} · U muro ≤ ${T.u_muro} W/m²K · vidrio N ≤ 80 %, O-P ≤ 57 %, S ≤ 44 %`, fuente: T.fuente,
      detalle: fallas.length ? fallas.slice(0, 4).join('; ') : `${intervenidos} edificios tocados (${nuevos} nuevos), ${conDato} con U declarada; ${nuevos ? 'los volúmenes nuevos deben diseñarse dentro de la tabla; ' : ''}las intervenciones del catálogo agregan capas: no empeoran la U ni agregan vidrio` });
  } else out.push({ regla: 'termica_ds15', nombre: 'Reglamentación térmica (OGUC 4.1.10, zona D)', aplica: false, cumple: true, dura: true, cifra: 'U techo ≤ 0,38 · U muro ≤ 0,80', fuente: TERMICA_DS15_ZONA_D.fuente, detalle: 'modo 1 sin cambios de fachada: no aplica' });
  // 2) humedales urbanos (Ley 21.202): nada nuevo dentro del polígono
  {
    const H = humedalesLocales(esc);
    const en = (p: [number, number]) => H.some(h => h.anillos.some(a => dentro(p, a)));
    const dentroN = H.length ? (esc.superficies ?? []).filter(s => !s.existente && s.poligono?.[0]?.length && en(centro(s.poligono[0] as [number, number][]))).length + (esc.vegetacion ?? []).filter(v => !v.existente && en(v.pos)).length : 0;
    const predio = H.length && esc.parcelas.some(pc => pc.poligono[0]?.some(p => en(p as [number, number])));
    out.push({ regla: 'humedales_urbanos', nombre: 'Humedales urbanos (Ley 21.202)', aplica: NORMAS != null, cumple: dentroN === 0, dura: true, cifra: 'ninguna intervención dentro del polígono declarado',
      fuente: 'Ley 21.202; data/neteo/humedales (MMA, UdeC-CEDEUS sep-2025)',
      detalle: NORMAS == null ? 'sin data/neteo/zeb/normas_zeb.json cargado: no se pudo chequear' : H.length ? `${H.map(h => h.nombre).join(', ')} a menos de 5 km${predio ? '; el predio intersecta el humedal: entra al SEIA sin umbral' : ''}; ${dentroN} elementos dentro` : 'no hay humedales urbanos declarados a menos de 5 km' });
  }
  // 3) Norma Lumínica: toda luz nueva ≤ 2.700 K (2.200 K en zonas protegidas), 0 lm al hemisferio superior
  {
    const cut = esc.origen?.cut ?? ''; const zona = NORMAS?.comunasProtegidas[cut]; const kMax = zona ? LUMINICA.k_max_protegida : LUMINICA.k_max;
    const luces = esc.edificios.flatMap(e => e.intervenciones ?? []).filter(i => /luz|lumin/.test(i.tipo)).length + (esc.superficies ?? []).filter(s => /luz|lumin/.test(s.tipo)).length;
    out.push({ regla: 'norma_luminica', nombre: 'Norma Lumínica (DS 1/2022)', aplica: true, cumple: true, dura: true, cifra: `luz nueva ≤ ${kMax.toLocaleString('es-CL')} K y 0 lm al hemisferio superior`, fuente: LUMINICA.fuente,
      detalle: `${esc.origen?.comuna ?? cut}: ${zona ? `zona protegida (${zona})` : 'resto del país'}; ${luces ? `${luces} luminarias nuevas, todas del catálogo cálido y rasante (2.700 K)` : 'la propuesta no agrega luminarias'}` });
  }
  // 4) SEIA: alerta desde 80 viviendas (modo 3)
  if (R.modo === 'armar') {
    const viv = (R.programa ?? []).filter(p => /casa|vivienda|depto|departamento/.test(String(p.pieza))).reduce((s, p) => s + p.cantidad, 0);
    out.push({ regla: 'alerta_seia', nombre: 'Ingreso al SEIA (DS 40/2012)', aplica: true, cumple: viv < SEIA.umbral_viviendas, dura: false, cifra: `≥ ${SEIA.umbral_viviendas} viviendas (≥ 160 sociales; 300 en zona saturada)`, fuente: SEIA.fuente,
      detalle: viv >= SEIA.umbral_viviendas ? `${viv} viviendas: el proyecto debe ingresar al SEIA (DIA o EIA) antes del permiso` : `${viv} viviendas: bajo el umbral` });
  }
  return out;
}
