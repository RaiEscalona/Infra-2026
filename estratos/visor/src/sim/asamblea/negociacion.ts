// "Negocia, no vota": arma la propuesta en lenguaje natural, resume respuestas por segmento, detecta qué objeción pesa
// más en las frases de quienes no apoyan y propone la variante B que la atiende (para correrla con los mismos vecinos).
import * as turf from '../../geo';
import { sunAt } from '../../project';
import type { Seleccion, Lectura } from '../contrato';
import type { Agente } from './adaptador';

const USO: Record<string, string> = {
  residencial: 'de departamentos', oficinas: 'de oficinas', mixto: 'de uso mixto (departamentos con comercio en el primer piso)',
  equipamiento: 'de equipamiento (salud, educación o servicios)',
};
const n0 = (x: number) => Math.round(x).toLocaleString('es-CL');

export interface Proy { pisos: number; altura: number; uso: string; planta: number; centro: [number, number] }
export function proyDe(sel: Seleccion): Proy | null {
  if (!sel.proyecto) return null;
  const p = sel.proyecto;
  return { pisos: p.pisos, altura: p.altura, uso: p.uso, planta: turf.area(p.poligono), centro: turf.centroid(p.poligono).geometry.coordinates as [number, number] };
}

/** Largo de la sombra a mediodía (13:00 hora local ≈ mediodía solar en Santiago) del 21 de junio, el día de sol más bajo. */
export function sombraInvierno(p: Proy) {
  const s = sunAt(p.centro[0], p.centro[1], `${new Date().getFullYear()}-06-21`, 13);
  return s.alt > 0 ? p.altura / Math.tan((s.alt * Math.PI) / 180) : null;
}

export interface Mitigacion { id: string; nombre: string; texto: string; claves: RegExp; aplica?: (p: Proy) => Proy }
export const MITIGACIONES: Mitigacion[] = [
  { id: 'altura', nombre: 'Bajar altura', claves: /sombra|\bsol\b|luz natural|altura|alt[oa]s?\b|pisos|torre|vista|privacidad|escala|rascacielo|edificio(s)? grande/,
    texto: 'El edificio baja de altura y se escalona hacia las casas vecinas.', aplica: (p) => ({ ...p, pisos: Math.max(4, Math.round(p.pisos * 0.6)), altura: Math.max(12, Math.round(p.altura * 0.6)) }) },
  { id: 'verde', nombre: 'Plaza pública', claves: /verde|plaza|[aá]rbol|parque|espacio(s)? p[uú]blico|naturaleza|pulm[oó]n/,
    texto: 'El 30 % del terreno se cede como plaza pública arborizada, abierta al barrio y mantenida por el proyecto.' },
  { id: 'trafico', nombre: 'Menos autos', claves: /tr[aá]fico|tr[aá]nsito|autos?\b|congesti|estacionamiento|taco|vial|calles? (colapsad|llen)|movilidad|transporte/,
    texto: 'Tiene la mitad de los estacionamientos habituales, financia una ciclovía y mejora los paraderos de la cuadra, con un estudio de impacto vial cuyas medidas son obligatorias.' },
  { id: 'vivienda', nombre: 'Vivienda asequible', claves: /precio|car[oa]s?\b|arriendo|gentrific|plusval|especula|lucro|negocio|inmobiliari|asequible|acceso a (la )?vivienda|ricos|elite/,
    texto: 'El 20 % de los departamentos se reserva para arriendo a precio asequible para familias que ya viven en la comuna.' },
  { id: 'servicios', nombre: 'Servicios del barrio', claves: /servicio|colegio|consultorio|cesfam|agua|alcantarillado|hacinamiento|densidad|colaps|infraestructura|basura|sobrepobla/,
    texto: 'El primer piso aloja un jardín infantil y una sede vecinal abiertos al barrio, y el proyecto paga la ampliación de la red de agua y alcantarillado.' },
  { id: 'obra', nombre: 'Obra con reglas', claves: /ruido|obra|polvo|construcci[oó]n|molestia|seguridad|delincuencia|consulta|participa|no (nos|me) (preguntan|consultan)|vecinos (no|sin)/,
    texto: 'La obra trabaja de lunes a viernes de 8 a 18 h, con control de polvo y ruido medido y publicado, y una mesa vecinal con poder de reclamo durante toda la construcción.' },
];

/** Texto de la propuesta para los agentes. Solo hechos del proyecto y de los otros módulos (con su confianza). */
export function textoPropuesta(sel: Seleccion, p: Proy | null, comunas: string[], radioKm: number, lecturas: Lectura[], mitig: string[] = []): string {
  const lugar = comunas.length ? (comunas.length === 1 ? `la comuna de ${comunas[0]}` : `${comunas[0]} (en el límite con ${comunas.slice(1, 3).join(' y ')})`) : 'tu barrio';
  const ms = MITIGACIONES.filter((m) => mitig.includes(m.id));
  let q = p; for (const m of ms) if (m.aplica && q) q = m.aplica(q);
  const partes: string[] = [];
  if (q) {
    partes.push(`Una inmobiliaria privada propone construir en ${lugar}, a menos de ${String(radioKm).replace('.', ',')} km de tu casa, un edificio ${USO[q.uso] ?? ''} de ${q.pisos} pisos (${Math.round(q.altura)} m de altura) sobre una planta de unos ${n0(q.planta)} m², con cerca de ${n0(q.planta * q.pisos)} m² construidos.`);
    const L = sombraInvierno(q);
    if (L) partes.push(`Según el estudio de asoleamiento, a mediodía del 21 de junio su sombra se extiende unos ${n0(L)} m hacia el sur.`);
  } else {
    partes.push(`El municipio propone permitir edificios de hasta 8 pisos en las avenidas principales de ${lugar}, a cambio de que cada proyecto nuevo aporte veredas anchas y árboles.`);
  }
  const otras = lecturas.filter((l) => l.estrato !== 'gente').slice(0, 4);
  if (otras.length) partes.push('Otros estudios del lugar: ' + otras.map((l) => `${l.etiqueta.toLowerCase()} ${typeof l.valor === 'number' ? n0(l.valor) : l.valor}${l.unidad ? ' ' + l.unidad : ''} (${l.confianza})`).join('; ') + '.');
  for (const m of ms) partes.push(m.texto);
  return partes.join(' ');
}

// ---------------------------------------------------------------- resúmenes
export type Resp = { a: number; p: number[]; f: string };
export interface Grupo { nombre: string; n: number; favor: number; contra: number; indeciso: number; p1: number }
export const posturaDe = (a: number): 1 | 2 | 3 => (a >= 5 ? 1 : a <= 3 ? 3 : 2);

/** Intervalo de Wilson al 95 % para una proporción (Wilson, 1927). */
export function wilson(p: number, n: number): [number, number] {
  if (!n) return [0, 0]; const z = 1.96, d = 1 + (z * z) / n, c = p + (z * z) / (2 * n), m = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [Math.max(0, (c - m) / d), Math.min(1, (c + m) / d)];
}

/**
 * Corrección OPCIONAL por voto real: dentro de cada comuna, repondera a los agentes que (por imputación) votaron Jara o
 * Kast en la 2ª vuelta 2025 para que su proporción iguale el resultado SERVEL de esa comuna (post-estratificación simple);
 * blanco/nulo/no votó pesan 1. Si en la comuna falta alguno de los dos grupos, sus agentes pesan 1.
 */
export function apoyoPorVotoReal(ag: Agente[], r: Map<number, Resp>, real: (cut: string) => { kast?: number; jara?: number } | undefined) {
  const porCut = new Map<string, Agente[]>(); for (const a of ag) if (r.has(a.i)) (porCut.get(a.cut) ?? porCut.set(a.cut, []).get(a.cut)!).push(a);
  let sw = 0, sf = 0, corregidas = 0;
  porCut.forEach((lst, cut) => {
    const rr = real(cut); const j = lst.filter((a) => a.voto === 0).length, k = lst.filter((a) => a.voto === 1).length;
    let wj = 1, wk = 1;
    if (rr?.kast !== undefined && rr.jara !== undefined && j && k) { const jk = j + k; wk = (rr.kast / 100) / (k / jk); wj = (rr.jara / 100) / (j / jk); corregidas++; }
    for (const a of lst) { const w = a.voto === 0 ? wj : a.voto === 1 ? wk : 1; sw += w; if (posturaDe(r.get(a.i)!.a) === 1) sf += w; }
  });
  return { favor: sw ? sf / sw : 0, comunas: corregidas, total: porCut.size };
}

const tramoEdad = (e: number) => (e < 30 ? '18–29' : e < 45 ? '30–44' : e < 65 ? '45–64' : '65+');
const tramoNse = (q: number) => (q <= 1 ? 'Quintiles 1–2' : q === 2 ? 'Quintil 3' : 'Quintiles 4–5');
const tramoPol = (t: string) => (/izquierda/i.test(t) ? 'Izquierda' : /derecha/i.test(t) ? 'Derecha' : /centro/i.test(t) ? 'Centro' : 'Sin posición');
const tramoTen = (t: string) => (/propia/i.test(t) ? 'Propietarios' : /arrend/i.test(t) ? 'Arrendatarios' : 'Otra tenencia');

export const DIMENSIONES: { id: string; nombre: string; de: (a: Agente) => string; orden?: string[] }[] = [
  { id: 'edad', nombre: 'Edad', de: (a) => tramoEdad(a.edad), orden: ['18–29', '30–44', '45–64', '65+'] },
  { id: 'nse', nombre: 'Nivel socioeconómico (imputado, Casen)', de: (a) => tramoNse(a.quintil), orden: ['Quintiles 1–2', 'Quintil 3', 'Quintiles 4–5'] },
  { id: 'pol', nombre: 'Posición política (imputada, CEP)', de: (a) => tramoPol(a.pol), orden: ['Izquierda', 'Centro', 'Derecha', 'Sin posición'] },
  { id: 'ten', nombre: 'Vivienda', de: (a) => tramoTen(a.ten), orden: ['Propietarios', 'Arrendatarios', 'Otra tenencia'] },
  { id: 'comuna', nombre: 'Comuna', de: (a) => a.comuna },
];

export function resumir(ag: Agente[], r: Map<number, Resp>, filtro: (a: Agente) => boolean = () => true): Grupo & { medias: number[] } {
  let n = 0, f = 0, c = 0, i = 0; const s = [0, 0, 0, 0, 0];
  for (const a of ag) {
    const x = r.get(a.i); if (!x || !filtro(a)) continue;
    n++; const p = posturaDe(x.a); if (p === 1) f++; else if (p === 3) c++; else i++;
    x.p.forEach((v, k) => (s[k] += v));
  }
  return { nombre: 'Total', n, favor: n ? f / n : 0, contra: n ? c / n : 0, indeciso: n ? i / n : 0, p1: n ? s[0] / n : 0, medias: s.map((v) => (n ? v / n : 0)) };
}

export const MIN_GRUPO = 15;
export function segmentos(ag: Agente[], r: Map<number, Resp>, dim: (typeof DIMENSIONES)[number]): Grupo[] {
  const nombres = dim.orden ?? [...new Set(ag.map(dim.de))].sort();
  const gs = nombres.map((g) => ({ ...resumir(ag, r, (a) => dim.de(a) === g), nombre: g })).filter((g) => g.n > 0);
  if (dim.id !== 'comuna') return gs;
  // comunas con pocos agentes se agrupan: su % solo sería ruido de muestra
  const chicas = new Set(gs.filter((g) => g.n < MIN_GRUPO).map((g) => g.nombre));
  if (chicas.size < 2) return gs;
  return [...gs.filter((g) => !chicas.has(g.nombre)), { ...resumir(ag, r, (a) => chicas.has(dim.de(a))), nombre: `Otras ${chicas.size} comunas (<${MIN_GRUPO} c/u)` }];
}

/** Objeciones: cuántas frases de quienes NO apoyan (p1 ≤ 4) tocan cada tema (expresiones regulares a la vista en MITIGACIONES). */
export function objeciones(ag: Agente[], r: Map<number, Resp>, voces: Map<number, string>) {
  const frases: string[] = [];
  for (const a of ag) { const x = r.get(a.i); if (!x || x.a > 4) continue; const f = voces.get(a.i) || x.f; if (f) frases.push(norm(f)); }
  const conteo = MITIGACIONES.map((m) => ({ m, n: frases.filter((f) => m.claves.test(f)).length })).sort((a, b) => b.n - a.n);
  return { total: frases.length, conteo };
}
const norm = (s: string) => s.toLowerCase();

/** Lo que más movió entre A y B por segmento (Δ puntos de % a favor). */
export function cambios(ag: Agente[], ra: Map<number, Resp>, rb: Map<number, Resp>) {
  const out: { dim: string; g: string; d: number; n: number }[] = [];
  for (const dim of DIMENSIONES) {
    const A = segmentos(ag, ra, dim), B = segmentos(ag, rb, dim);
    for (const b of B) { const a = A.find((x) => x.nombre === b.nombre); if (a && b.n >= 8) out.push({ dim: dim.nombre, g: b.nombre, d: (b.favor - a.favor) * 100, n: b.n }); }
  }
  return out.sort((x, y) => Math.abs(y.d) - Math.abs(x.d));
}
