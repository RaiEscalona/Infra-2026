// NETEO · restricciones `neteo-restricciones/0.2` (DISENO §2b): valores por defecto por modo, parser de frases en español
// (sin LLM, siempre disponible y respaldo del traductor), conversión desde 0.1 y verificación de cumplimiento.
// El optimizador nunca confía en el texto: las duras se imponen en reparar() y se vuelven a comprobar aquí.
import type {
  IdObjetivo, MetricasSustituto, ModoNeteo, Objetivo, PiezaPrograma, Ranura, ReferenciaDef, Restriccion, RestriccionesNeteo,
} from './tipos';
import { MUTABLE_POR_MODO } from './tipos';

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

export function restriccionesPorDefecto(modo: ModoNeteo): RestriccionesNeteo {
  return {
    version: 'neteo-restricciones/0.2', modo, mutable: [...MUTABLE_POR_MODO[modo]],
    referencias: { base: { tipo: 'linea_base' } },
    restricciones: [{ regla: 'normativa' }, { regla: 'accesibilidad_oguc_2_2_8' }, { regla: 'solo_nativas' }],
    objetivos: OBJETIVOS_POR_MODO[modo].map(o => ({ ...o })),
    carga_techo_max_kg_m2: 150, notas: [],
  };
}

const num = (s: string) => {
  // "30.000" → 30000; "1,5" → 1.5; "2.000,5" → 2000.5
  const t = s.trim();
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) return Number(t.replace(/\./g, '').replace(',', '.'));
  return Number(t.replace(',', '.'));
};
const UF_CLP = 41474.35; // mindicador.cl 05-12-2026 (coeficientes_prototipo.json uf_clp)

const RANURAS: Record<string, Ranura> = { calles: 'calles', calle: 'calles', techos: 'techos', techo: 'techos', fachadas: 'fachadas', fachada: 'fachadas', suelo: 'suelo', suelos: 'suelo', patios: 'suelo', edificios: 'edificios' };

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
  if (/no tocar (?:los )?edificios/.test(t) && !solo) { mut.delete('techos'); mut.delete('fachadas'); mut.delete('edificios'); r.notas.push('"no tocar edificios": sin techos, fachadas ni volumen'); }
  if (modo === 'armar') mut.add('programa');
  r.mutable = (['calles', 'edificios', 'fachadas', 'techos', 'suelo', 'programa'] as Ranura[]).filter(x => mut.has(x));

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
  // "mismo presupuesto que repavimentar las veredas" / "que X"
  const mp = t.match(/(?:mismo|igual) (?:presupuesto|costo|gasto) que ([a-z0-9_ ]{2,60})/);
  if (mp) {
    const repav = /repavim|vereda|acera/.test(mp[1]);
    const id = 'X';
    const ref: ReferenciaDef = repav ? { tipo: 'repavimentar', id: 'repavimentacion_convencional', uf_m2: 1.0089 } : { tipo: 'escena', id: mp[1].trim().replace(/\s+/g, '_') };
    r.referencias = { ...(r.referencias ?? {}), [id]: ref };
    r.restricciones = r.restricciones.filter(y => !('metrica' in y) || y.metrica !== 'costo.capex_uf');
    add({ metrica: 'costo.capex_uf', op: '==', relativo_a: id, factor: 1, tol: 0.02, nota: repav ? 'X = m² de vereda × 1,0089 UF/m² (acera, SERVIU Valparaíso 2025)' : undefined });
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
  if (/sin (?:techos? )?(?:parque|intensivo)/.test(t)) r.carga_techo_max_kg_m2 = 150;
  if (/refuerzo estructural|con calculo estructural/.test(t)) r.carga_techo_max_kg_m2 = 600;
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

/** Compatibilidad hacia atrás: neteo-restricciones/0.1 (prototipo) → 0.2. */
export function desdeV01(r01: any, modo: ModoNeteo = 'reestructurar'): RestriccionesNeteo {
  const r = restriccionesPorDefecto(modo);
  const B = new Set<string>(r01.duras?.bloquear ?? []);
  r.mutable = (['calles', 'techos', 'fachadas', 'suelo'] as Ranura[]).filter(x => !B.has(x));
  if (!B.has('edificios_volumen') && modo !== 'reestructurar') r.mutable.push('edificios');
  if (r01.duras?.presupuesto_uf != null) r.restricciones.push({ metrica: 'costo.capex_uf', op: '<=', valor: r01.duras.presupuesto_uf });
  if (r01.duras?.agua_riego_max_m3_anio != null) r.restricciones.push({ metrica: 'agua.riego_verano_m3', op: '<=', valor: r01.duras.agua_riego_max_m3_anio });
  r.carga_techo_max_kg_m2 = r01.duras?.carga_techo_max_kg_m2;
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
