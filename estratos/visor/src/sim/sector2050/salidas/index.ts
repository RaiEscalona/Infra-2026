// El sector 2050 · salidas como atajos según el actor (doc 14 §13, D14). Dueño: P3.
// La lista es extensible: un atajo nuevo es una plantilla más sobre el mismo Plan, sin tocar la tubería.
// Versión mínima (§15.2): ficha IDI, matriz PACCC, respuesta fundada, camino del permiso y resumen.
import type { Actor } from '../tipos';
import type { EntradaSalida, Salida } from './comun';
import { fichaIdi } from './ficha_idi';
import { matrizPaccc } from './paccc';
import { respuestaFundada } from './respuesta';
import { caminoPermiso, type CorpusMin } from './camino';
import { resumen } from './resumen';

export interface Atajo { id: string; titulo: string; para: Actor['tipo'][]; generar: (e: EntradaSalida, extra?: { corpus?: CorpusMin }) => Salida }
export const ATAJOS: Atajo[] = [
  { id: 'resumen', titulo: 'Resumen para decidir', para: ['municipio', 'organismo_publico', 'privado'], generar: resumen },
  { id: 'ficha_idi', titulo: 'Ficha IDI + estudio preinversional', para: ['municipio', 'organismo_publico'], generar: fichaIdi },
  { id: 'paccc', titulo: 'Matriz PACCC y ficha de indicadores', para: ['municipio'], generar: matrizPaccc },
  { id: 'respuesta_fundada', titulo: 'Respuesta fundada (art. 34 Ley 21.455)', para: ['municipio', 'organismo_publico'], generar: respuestaFundada },
  { id: 'camino_permiso', titulo: 'Camino del permiso', para: ['privado', 'municipio', 'organismo_publico'], generar: (e, x) => caminoPermiso(e, x?.corpus) },
];
export const atajosPara = (actor: Actor) => ATAJOS.filter((a) => a.para.includes(actor.tipo));
/** Genera todas las salidas que corresponden al actor del plan. */
export const generarSalidas = (e: EntradaSalida, extra?: { corpus?: CorpusMin }) => atajosPara(e.plan.actor).map((a) => a.generar(e, extra));

/** Descarga en el navegador (HTML imprimible o CSV). */
export function descargarSalida(s: Salida, tipo: 'html' | 'csv'): void {
  const b = new Blob([tipo === 'html' ? s.html : s.csv], { type: tipo === 'html' ? 'text/html;charset=utf-8' : 'text/csv;charset=utf-8' });
  const u = URL.createObjectURL(b); const a = document.createElement('a'); a.href = u; a.download = `${s.nombre.replace(/[^\w.-]+/g, '_')}.${tipo}`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000);
}
export type { EntradaSalida, Salida } from './comun';
export { encaminado } from './comun';
