// Salida · Respuesta fundada a las observaciones vecinales (doc 14 §7.2 y §13; Ley 21.455 art. 34).
// Imprime lo que produjo comunidad.ts: cada respuesta con su capa (viabilidad legal, pertinencia técnica, oportunidad o
// diagnóstico), sus citas y la tabla de números con el origen de cada uno (solver, matriz, regla, plan, línea base).
import { type EntradaSalida, type Salida, abrirSalida, entradaDesde, csv, documento, esc, num } from './comun';
import { ART34 } from '../comunidad';

const CAPA: Record<string, string> = { viabilidad_legal: 'Viabilidad legal', pertinencia_tecnica: 'Pertinencia técnica', oportunidad: 'Oportunidad', diagnostico: 'Diagnóstico', acogida: 'Acogida', considerada: 'Considerada' };

export function respuestaFundada(e: EntradaSalida): Salida {
  const rs = e.respuestas ?? [];
  const avisos = rs.length ? [] : ['No hay observaciones respondidas para este plan.'];
  const pend = rs.filter((r) => r.estado === 'pendiente').length;
  if (pend) avisos.push(`${pend} observaciones quedan pendientes (clasificación sin confirmar o contrafactual sin correr): no se responden con números que el motor no calculó.`);
  const cuerpo = `<p class="sub">Respuesta fundada a cada observación, «considerando criterios de viabilidad legal, pertinencia técnica y oportunidad» (<a href="${esc(ART34.url)}">${esc(ART34.norma)}, art. ${esc(ART34.articulo)}</a>).
Todos los números salen del solver, de la matriz de impacto, de las reglas o del plan; ninguno de un modelo de lenguaje. Cada observación pesa por la población de su manzana y ninguna veta.</p>
${avisos.map((a) => `<p class="aviso">${esc(a)}</p>`).join('')}
${rs.map((r, i) => `<h2>Observación ${i + 1} · ${esc(r.estado)}${r.capa ? ` · ${esc(CAPA[r.capa] ?? r.capa)}` : ''}</h2>
<p>${esc(r.texto)}</p>
<table><tr><th>Número</th><th>Valor</th><th>Origen</th><th>Referencia</th></tr>${r.numeros.map((n) => `<tr><td>${esc(n.que)}</td><td class="n">${num(n.valor, 2)} ${esc(n.unidad)}</td><td>${esc(n.origen)}</td><td><small>${esc(n.ref)}</small></td></tr>`).join('') || '<tr><td colspan="4" class="sub">sin números</td></tr>'}</table>
<p class="sub">Citas: ${r.citas.map((c) => `${c.url ? `<a href="${esc(c.url)}">` : ''}${esc(c.norma)} art. ${esc(c.articulo)}${c.url ? '</a>' : ''}`).join(' · ')}${r.acciones.length ? ` · acciones: ${esc(r.acciones.join(', '))}` : ''} · peso: ${num(r.peso_pob, 0)} habitantes de la manzana · ${esc(r.obs_id)}</p>`).join('')}`;
  const cols = ['obs_id', 'estado', 'capa', 'texto', 'numeros', 'citas', 'acciones', 'peso_pob', 'plan_id'];
  const filas = rs.map((r) => ({ obs_id: r.obs_id, estado: r.estado, capa: r.capa ?? '', texto: r.texto,
    numeros: r.numeros.map((n) => `${n.clave}=${n.valor} ${n.unidad} [${n.origen}]`).join(' | '), citas: r.citas.map((c) => `${c.norma} art. ${c.articulo}`).join(' | '),
    acciones: r.acciones.join(' '), peso_pob: r.peso_pob, plan_id: r.plan_id }));
  return { id: 'respuesta_fundada', titulo: 'Respuesta fundada a observaciones', nombre: `respuesta_fundada_${e.plan.plan_id}`, html: documento('Respuesta fundada a observaciones', cuerpo, e), csv: csv(cols, filas), avisos };
}

/** Botón del panel de P1: arma la entrada desde el panel y abre la salida. */
export default async function abrir(x: unknown): Promise<Salida> { const s = respuestaFundada(await entradaDesde(x)); abrirSalida(s); return s; }
