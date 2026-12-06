// El sector 2050 · política de dato faltante (diseño de Grass §6, criterio §9.4).
// Una regla cuya entrada es null o tiene confianza S NUNCA produce "permitida": produce "condicionada" con la llave
// "verificar <dato> con <autoridad>" y el dato faltante nombrado. "excluida" se respeta (un dato que sí está y prohíbe, prohíbe).
// Se integra con el semáforo de viabilidad de M6 (motor/viabilidad.ts) por `nivelConDatos`: un nivel 'automatico' con datos
// faltantes sube a 'revision' (nunca baja un nivel más restrictivo).
import type { Attr, EstadoRegla, Objeto, ResultadoRegla } from './tipos';
import type { NivelViabilidad } from '../neteo/motor/tipos';

/** Quién puede verificar cada dato (llave de la condición). */
export const AUTORIDAD_DATO: Record<string, string> = {
  altura_ocuc_m: 'DOM', zona_prc: 'DOM', usos_permitidos: 'DOM', dominio: 'SII o DOM', material: 'SII o DOM', clase: 'DOM',
  zch: 'SEREMI MINVU', mh: 'CMN', altura: 'DOM', pisos: 'DOM', ancho_m: 'SERVIU o DOM', existe_osm: 'DOM', en_desuso: 'empresas de telecomunicaciones (Ley 21.172)',
  soterrado: 'distribuidora eléctrica', tecnologia: 'municipio (alumbrado público)', temperatura_k: 'municipio (alumbrado público)', fhs_pct: 'municipio (alumbrado público)',
  zona_luminica: 'SMA', ruido_ld: 'MMA', libre_frac: 'DOM', albedo: 'DOM',
};
const NOMBRE: Record<string, string> = { altura_ocuc_m: 'altura máxima', zona_prc: 'zona PRC', usos_permitidos: 'usos permitidos', dominio: 'dominio', zch: 'zona de conservación histórica', mh: 'monumento histórico' };

export const faltante = (a: Attr | undefined | null) => !a || a.v === null || a.v === undefined || a.conf === 'S' || (a.v === 'desconocido');

/**
 * Aplica la política a un resultado de regla. `entradas` = atributos que la regla leyó (por nombre).
 * Si la regla da 'permitida' y alguna entrada falta (null, conf S o dominio desconocido) → 'condicionada: verificar …'.
 */
export function aplicarPolitica(base: { estado: EstadoRegla; motivo: string; autoridad?: string; llave?: string }, entradas: Record<string, Attr | undefined | null>): ResultadoRegla {
  if (base.estado === 'excluida') return { ...base };
  const faltan = Object.entries(entradas).filter(([, a]) => faltante(a)).map(([k]) => k).sort();
  if (!faltan.length) return { ...base };
  const auts = [...new Set(faltan.map(k => AUTORIDAD_DATO[k] ?? 'DOM'))];
  const llave = faltan.map(k => `verificar ${NOMBRE[k] ?? k} con ${AUTORIDAD_DATO[k] ?? 'DOM'}`).join('; ');
  if (base.estado === 'permitida') return { estado: 'condicionada', llave, autoridad: auts.join(' · '), dato_faltante: faltan, motivo: `${base.motivo} — condicionada por falta de datos (§6)` };
  return { ...base, llave: [base.llave, llave].filter(Boolean).join('; '), autoridad: [base.autoridad, ...auts].filter(Boolean).join(' · '), dato_faltante: faltan };
}

/** Regla de ejemplo y de prueba (§9.4): ¿se puede agregar un volumen de `altura_extra_m` sobre el edificio? */
export function reglaAlturaMaxima(ed: Objeto, altura_extra_m = 0): ResultadoRegla {
  const h = ed.attrs.altura, max = ed.attrs.altura_ocuc_m, zch = ed.attrs.zch, mh = ed.attrs.mh;
  let base: { estado: EstadoRegla; motivo: string; autoridad?: string; llave?: string };
  if (mh?.v === true) base = { estado: 'condicionada', motivo: 'monumento histórico', autoridad: 'CMN', llave: 'autorización del CMN' };
  else if (max?.v != null && h?.v != null && Number(h.v) + altura_extra_m > Number(max.v)) base = { estado: 'excluida', motivo: `supera la altura máxima (${max.v} m)` };
  else base = { estado: 'permitida', motivo: 'bajo la altura máxima' };
  return aplicarPolitica(base, { altura_ocuc_m: max, altura: h, zch, dominio: ed.attrs.dominio });
}
/** Regla genérica de intervención sobre un objeto (techo, fachada, vereda…): lee dominio, zona y patrimonio. */
export function reglaIntervencion(ob: Objeto, lee: string[] = ob.attrs.zch ? ['dominio', 'zch', 'mh'] : ['dominio']): ResultadoRegla {
  const ent: Record<string, Attr | undefined> = {}; for (const k of lee) ent[k] = ob.attrs[k];
  if (ob.cut === 'compartido') return aplicarPolitica({ estado: 'condicionada', motivo: 'tramo en el límite comunal', autoridad: 'ambos alcaldes', llave: 'convenio entre municipios (costo 50/50, supuesto)' }, ent);
  const d = ob.attrs.dominio?.v;
  if (d && d !== 'bnup' && d !== 'fiscal_municipal' && d !== 'desconocido')
    return aplicarPolitica({ estado: 'condicionada', motivo: `dominio ${d}`, autoridad: d === 'copropiedad' ? 'asamblea de copropietarios' : d === 'fiscal_otro' ? 'órgano dueño (convenio)' : 'dueño', llave: d === 'copropiedad' ? 'acuerdo de asamblea (Ley 21.442)' : 'decisión del dueño' }, ent);
  if (ob.attrs.mh?.v === true) return aplicarPolitica({ estado: 'condicionada', motivo: 'monumento histórico', autoridad: 'CMN', llave: 'autorización del CMN' }, ent);
  return aplicarPolitica({ estado: 'permitida', motivo: 'acción directa municipal sobre BNUP o bien municipal' }, ent);
}

const ORDEN: NivelViabilidad[] = ['automatico', 'revision', 'tramite', 'no_viable'];
/** Puente con el semáforo de M6: datos faltantes suben 'automatico' a 'revision' (nunca bajan). */
export function nivelConDatos(nivel: NivelViabilidad, r: ResultadoRegla): { nivel: NivelViabilidad; condicion?: string } {
  if (r.estado === 'excluida') return { nivel: 'no_viable', condicion: r.motivo };
  if (r.estado === 'condicionada') return { nivel: ORDEN.indexOf(nivel) < 1 ? 'revision' : nivel, condicion: r.llave };
  return { nivel };
}
/** Conteo por pedazo de cuántos objetos quedan condicionados SOLO por falta de datos (lista de catastros a levantar, §6). */
export function condicionadosPorDatos(objs: Objeto[]): { total: number; por_dato: Record<string, number> } {
  const por: Record<string, number> = {}; let total = 0;
  for (const ob of objs) {
    if (!['techo', 'fachada', 'vereda', 'sitio', 'luminaria', 'cable', 'estacionamiento', 'tramo'].includes(ob.tipo)) continue;
    const r = reglaIntervencion(ob);
    if (r.estado === 'condicionada' && r.dato_faltante?.length && /falta de datos/.test(r.motivo)) { total++; for (const d of r.dato_faltante) por[d] = (por[d] ?? 0) + 1; }
  }
  return { total, por_dato: por };
}
