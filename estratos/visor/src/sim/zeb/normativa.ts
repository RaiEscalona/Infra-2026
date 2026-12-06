// Zero Extra Budget · alertas normativas de un proyecto NUEVO según su ubicación. Reglas con artículo verificado en Ley Chile (vía Croma).
// No reemplazan la revisión de la DOM ni del revisor independiente: levantan la alerta y dicen qué justificar.
import type { Resultado } from './calculo';

export interface Pda { id: string; nombre: string; norma: string; url: string; comunas: string[] | '*'; region?: string; vivienda_nueva: string; verificado: string }
export interface Incentivo { id: string; nombre: string; categoria: string; estado: string; ambito: string; cut: string[]; aplicabilidad: string; normativa: string; monto: string; beneficiarios: string; nota: string }
export interface NormasLocales { zonas: { zona: string; altitud: string; meridiano: string }[]; u: Record<string, Record<string, number | null>>; pda: Pda[];
  nacionales: { id: string; titulo: string; detalle: string; norma: string; url: string }[]; incentivos: Incentivo[] }
export interface Ubicacion { comuna: string | null; region: string | null; fuente: string; lat?: number; lon?: number; cut?: string | null; normas?: NormasLocales }
export interface Alerta { nivel: 'incumple' | 'revisar'; titulo: string; detalle: string; justificar?: string; norma: string; url: string; elementos: string[] }

const sinTilde = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
// DS 31/2016 MMA (PPDA RM), art. 73: Zona A = provincia de Santiago + San Bernardo y Puente Alto; Zona B = resto de la región
const ZONA_A = ['cerrillos', 'cerro navia', 'conchali', 'el bosque', 'estacion central', 'huechuraba', 'independencia', 'la cisterna', 'la granja', 'la florida', 'la pintana', 'la reina',
  'las condes', 'lo barnechea', 'lo espejo', 'lo prado', 'macul', 'maipu', 'nunoa', 'pedro aguirre cerda', 'penalolen', 'providencia', 'pudahuel', 'quilicura', 'quinta normal', 'recoleta',
  'renca', 'san miguel', 'san joaquin', 'san ramon', 'santiago', 'vitacura', 'san bernardo', 'puente alto'];
const PPDA = 'https://www.bcn.cl/leychile/navegar?idNorma=1111283';

let comunasP: Promise<any> | null = null, localP: Promise<any> | null = null;
const local = () => (localP ??= fetch('/data/zeb/normativa_local.json').then((r) => r.json()).catch(() => null));
/** Zona térmica, plan de descontaminación, requisitos nacionales e incentivos que aplican a la comuna (data/zeb/normativa_local.json). */
async function normasDe(comuna: string | null, region: string | null, cut: string | null): Promise<NormasLocales | undefined> {
  const L = await local(); if (!L) return undefined;
  const c = comuna ? sinTilde(comuna) : '';
  const pda = (L.pda as Pda[]).filter((p) => (p.comunas === '*' ? !!region && new RegExp(p.region ?? '^$', 'i').test(region) : p.comunas.includes(c)));
  const inc = (L.incentivos as Incentivo[]).filter((i) => !i.cut.length || (!!cut && i.cut.includes(cut)));
  return { zonas: L.zonas_termicas[c] ?? [], u: L.u_max, pda, nacionales: L.nacionales, incentivos: inc };
}
const comunas = () => (comunasP ??= fetch('/fallback/comunas.geojson').then((r) => r.json()).catch(() => ({ features: [] })));
export async function listaComunas(): Promise<{ nombre: string; region: string }[]> {
  return (await comunas()).features.map((f: any) => ({ nombre: f.properties.nombre, region: f.properties.region })).sort((a: any, b: any) => a.nombre.localeCompare(b.nombre, 'es'));
}

/** IfcSite: RefLatitude/RefLongitude (grados, minutos, segundos) leídos del texto STEP. */
export function sitioIfc(buf: ArrayBuffer): { lat: number; lon: number } | null {
  if (!buf?.byteLength) return null;
  const txt = new TextDecoder('latin1').decode(new Uint8Array(buf, 0, Math.min(buf.byteLength, 4e6)));
  const linea = txt.match(/IFCSITE\s*\(([^;]*)\);/i)?.[1]; if (!linea) return null;
  const tuplas = [...linea.matchAll(/\((-?\d+),(-?\d+),(-?\d+)(?:,(-?\d+))?\)/g)].map((m) => { const g = [m[1], m[2], m[3], m[4] ?? '0'].map(Number);
    const s = g.find((x) => x !== 0) ?? 0; return (s < 0 ? -1 : 1) * (Math.abs(g[0]) + Math.abs(g[1]) / 60 + (Math.abs(g[2]) + Math.abs(g[3]) / 1e6) / 3600); });
  return tuplas.length >= 2 && (tuplas[0] || tuplas[1]) ? { lat: tuplas[0], lon: tuplas[1] } : null;
}
function dentro(anillo: number[][], x: number, y: number) { let r = false; for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) { const [xi, yi] = anillo[i], [xj, yj] = anillo[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) r = !r; } return r; }

/** Ubicación del proyecto: comuna elegida por el usuario, coordenadas del IfcSite o texto «Comuna, Región» del índice. */
export async function ubicacionDe(opc: { comuna?: string | null; texto?: string | null; buf?: ArrayBuffer | null; punto?: { lat: number; lon: number } | null }): Promise<Ubicacion> {
  const fs = (await comunas()).features as any[];
  const porNombre = (n: string) => fs.find((f) => sinTilde(f.properties.nombre) === sinTilde(n));
  const con = async (u: Ubicacion, f?: any): Promise<Ubicacion> => { u.cut = f?.properties?.cut ?? null;
    if (u.lat == null && f) { const pts = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).flat(2) as number[][]; u.lon = pts.reduce((s, q) => s + q[0], 0) / pts.length; u.lat = pts.reduce((s, q) => s + q[1], 0) / pts.length; } u.normas = await normasDe(u.comuna, u.region, u.cut ?? null); return u; };
  if (opc.comuna) { const f = porNombre(opc.comuna); if (f) return con({ comuna: f.properties.nombre, region: f.properties.region, fuente: 'comuna indicada por el usuario' }, f); }
  const s = opc.punto ?? (opc.buf ? sitioIfc(opc.buf) : null);
  if (s) {
    const f = fs.find((f) => { const g = f.geometry; const polis = g.type === 'Polygon' ? [g.coordinates] : g.coordinates; return polis.some((p: number[][][]) => dentro(p[0], s.lon, s.lat)); });
    if (f) return con({ comuna: f.properties.nombre, region: f.properties.region, fuente: `${opc.punto ? 'punto elegido en el mapa' : 'coordenadas del IfcSite'} (${s.lat.toFixed(4)}, ${s.lon.toFixed(4)})`, ...s }, f);
  }
  if (opc.texto) { const f = porNombre(opc.texto.split(',')[0]); if (f) return con({ comuna: f.properties.nombre, region: f.properties.region, fuente: 'ubicación declarada del modelo' }, f); }
  return { comuna: null, region: null, fuente: s ? 'el IfcSite tiene coordenadas fuera de Chile' : 'sin ubicación: indica la comuna para revisar normas locales', ...(s ?? {}) };
}

const RE_FUEGO = /chimene|hogar abierto|fireplace|chimney|kamin|schornstein|salamandra|brasero|estufa a le[ñn]a|calefactor a le[ñn]a|cocina a le[ñn]a/i;

export function alertasNormativas(res: Resultado, ub: Ubicacion, malla?: { elementos: { guid: string; ifcTipo: string }[] }): Alerta[] {
  const out: Alerta[] = [];
  const fuego: { nombre?: string | null; guid: string }[] = res.elementos.filter((e) => /IFCCHIMNEY/i.test(e.clase) || RE_FUEGO.test(e.nombre ?? ''));
  // también las chimeneas sin material (no cubicadas): por la clase IFC de la geometría
  for (const em of malla?.elementos ?? []) if (/IFCCHIMNEY/i.test(em.ifcTipo) && !fuego.some((f) => f.guid === em.guid)) fuego.push({ guid: em.guid, nombre: 'IfcChimney sin material' });
  if (fuego.length) {
    const rm = !!ub.region && /metropolitana/i.test(ub.region), zA = rm && !!ub.comuna && ZONA_A.includes(sinTilde(ub.comuna));
    const els = fuego.map((e) => e.nombre ?? e.guid);
    if (rm) {
      out.push({ nivel: 'incumple', titulo: `Chimenea en la Región Metropolitana (${ub.comuna})`, elementos: els,
        detalle: 'El PPDA de la RM prohíbe en toda la región el uso de chimeneas de hogar abierto, salamandras, braseros y artefactos similares que usen o puedan usar leña, carbón vegetal u otros derivados de la madera, para cualquier fin (art. 77).'
          + (zA ? ` ${ub.comuna} está en la Zona A: además se prohíben calefactores y cocinas a leña; solo se permiten artefactos a pellet que cumplan el límite de emisión (art. 74).` : ''),
        justificar: 'Si es decorativa, déjalo explícito en el proyecto: sin conexión a leña ni carbón (por ejemplo, a gas o bioetanol) y sin ducto que permita quemar leña.',
        norma: 'DS 31/2016 del Ministerio del Medio Ambiente (PPDA de la Región Metropolitana), arts. 74 y 77', url: PPDA });
    } else if (ub.normas?.pda.some((p) => p.id !== 'pda_otros' && p.id !== 'pda_quillota')) {
      const p = ub.normas.pda.find((p) => p.id !== 'pda_otros' && p.id !== 'pda_quillota')!;
      out.push({ nivel: 'incumple', titulo: `Chimenea o artefacto a leña en zona con plan de descontaminación (${ub.comuna})`, elementos: els, detalle: `${p.nombre}: ${p.vivienda_nueva}`,
        justificar: 'Si es decorativa, déjalo explícito en el proyecto (sin leña ni carbón y sin ducto para quemarla) y acredita el sistema de calefacción que la reemplaza.', norma: p.norma, url: p.url });
    } else {
      out.push({ nivel: 'revisar', titulo: 'Chimenea o artefacto a leña', elementos: els,
        detalle: ub.region ? `En ${ub.region} puede regir un plan de descontaminación (PDA) con restricciones a la leña: verifica el plan vigente de la comuna.` : 'Sin ubicación no se puede revisar el plan de descontaminación que aplica: indica la comuna.',
        norma: 'Plan de descontaminación atmosférica de la zona (si existe)', url: 'https://ppda.mma.gob.cl/' });
    }
  }
  return out;
}

/** Filtro determinista de lo que APLICA al proyecto: planes que solo regulan chimeneas o leña aparecen si el modelo las tiene;
 *  los que exigen algo a toda vivienda nueva (calefacción no leña, estándar térmico), siempre; SEIA solo si se conoce que son ≥ 80 viviendas;
 *  incentivos: solo vigentes o cotizables y pensados para obra nueva (no subsidios a viviendas existentes ni programas cerrados). */
const SOLO_FUEGO = new Set(['ppda_rm', 'pda_osorno', 'pda_talca', 'pda_curico', 'pda_coyhaique']);
const NO_OBRA_NUEVA = /^(ds27|casa_solar|fomento|cev_existente|ces_existente|bancoestado_retrofit|techos_solares|esco|solar_termico|antofagasta|aguilucho_borrador|papudo_modificacion|pac_incentivos|ces_nuevo)/;
export function aplicables(N: NormasLocales, conFuego: boolean, viviendas: number | null) {
  return {
    pda: N.pda.filter((p) => !SOLO_FUEGO.has(p.id) || conFuego),
    nacionales: N.nacionales.filter((x) => x.id === 'cev' || (x.id === 'seia' && viviendas != null && viviendas >= 80)),
    incentivos: N.incentivos.filter((i) => /^(vigente|comercial|transitorio)$/.test(i.estado) && !NO_OBRA_NUEVA.test(i.id)),
  };
}
