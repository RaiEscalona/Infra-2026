// NETEO · Web Worker del motor. Mensajes en tipos.ts (AlWorker / DelWorker), arquitectura_sistema.md §7.
// Uso: new Worker(new URL('./motor/worker.ts', import.meta.url), { type: 'module' })
// La corrida avanza en tramos de ~40 ms; entre tramos cede el hilo (para atender `cancelar`) y cada 250 ms emite `avance`.
import type { AlWorker, DelWorker, DisponerPrograma, EscenaNeteo, Finalista, RestriccionesNeteo } from './tipos';
import { COEF_PROTOTIPO, registrarEspecies, buffers, crearCorrida, elegirFinalistas, materializar, preparar, registrarPrograma, resumen, TECHOS, FACHADAS, SUELOS, genomaVacio, type Coef, type Elite, type Prep } from './motor';
import { parsearRestricciones, presupuestoEdificio, violaciones, cargarNormas, normasRegistradas } from './restricciones';
import { cargarViabilidad, viabilidadRegistrada, viabilidadYNormas } from './viabilidad';
import { evaluarCompleto, frenteAReferencia, cargarCoeficientes, type CoefCompletos } from './evaluador';
import { aplicarSombra } from './sombra';
import { cargarReglasAcceso } from './accesibilidad';
import { cargarAcceso, registrarPaquetesDeEscena } from './acceso';
import { disponerPrograma as disponerProgramaEstatico } from './programa';
import { finalistasDePlan, type ClimaLocal } from './plan_worker';

const ctx = self as unknown as { postMessage: (m: DelWorker, t?: Transferable[]) => void; onmessage: ((ev: MessageEvent<AlWorker>) => void) | null };
const enviar = (m: DelWorker, t?: Transferable[]) => ctx.postMessage(m, t);

let escena: EscenaNeteo | null = null;
let C: Coef = COEF_PROTOTIPO;
let K: CoefCompletos | null = null;
let corridaActual = '';
let reglasAcceso: unknown = null;
let especiesCargadas = false;
let clima: ClimaLocal = {};   // MV: LST y NDVI de la escena en vivo (extras.clima) para el plan del edificio
const planEscenas = new Map<string, EscenaNeteo>();   // MV: escenas de las alternativas del plan por celda
const corridas = new Map<string, { prep: Prep; R: RestriccionesNeteo; archivo: Map<string, Elite> }>();

// programa.ts (agente A2) es opcional: si existe, se registra; si no, el modo 3 lo avisa.
// Import estático (el import dinámico con ruta en variable funcionaba en dev pero daba 404 en el build de producción).
registrarPrograma(disponerProgramaEstatico as unknown as DisponerPrograma);

const ceder = () => new Promise<void>(r => setTimeout(r, 0));

ctx.onmessage = async (ev) => {
  const msg = ev.data;
  try {
    if (msg.tipo === 'cargar') {
      escena = msg.escena; clima = ((msg.extras as any)?.clima ?? {}) as ClimaLocal;
      if (msg.coef) C = msg.coef as Coef;
      K = K ?? (await cargarCoeficientes().catch(() => null));
      if (!reglasAcceso) reglasAcceso = await cargarReglasAcceso().catch(() => null);
      // ZEB (M6): viabilidad y tramitación por intervención, y datos de las normas nuevas (humedales, lumínica)
      if (!viabilidadRegistrada()) await cargarViabilidad().catch(() => null);
      if (!normasRegistradas()) await cargarNormas().catch(() => null);
      // eje Acceso: paquetes estimados de una escena en vivo (extras.paquetesAcceso) o, si no vienen, los precalculados de H por id
      const pa = (msg.extras as any)?.paquetesAcceso;
      if (pa !== undefined) registrarPaquetesDeEscena(escena.id ?? '', pa);
      else if (escena.id) await cargarAcceso(escena.id).catch(() => null);
      if (!especiesCargadas) { especiesCargadas = true; await fetch('/data/neteo/especies.json').then(r => r.json()).then(registrarEspecies).catch(() => null); }
      const p = preparar(escena);
      enviar({ tipo: 'preparada', resumen: { edificios: p.edificios.length, aristas: p.edificios.reduce((s, e) => s + e.aristas.length, 0), medianeras: p.edificios.reduce((s, e) => s + e.aristas.filter(a => a.medianera).length, 0), areaLibre: Math.round(p.areaLibre), calles: p.calles.length } });
    } else if (msg.tipo === 'parsear') {
      enviar({ tipo: 'restricciones', idPedido: msg.idPedido, restricciones: parsearRestricciones(msg.texto, msg.modo, msg.base) });
    } else if (msg.tipo === 'cancelar') {
      if (corridaActual === msg.idCorrida) corridaActual = '';
    } else if (msg.tipo === 'optimizar') {
      if (!escena) throw new Error('primero hay que cargar una escena');
      await optimizar(presupuestoEdificio(msg.restricciones), msg.iter ?? 20000, msg.semilla ?? 7, msg.idCorrida);   // con foco: presupuesto del edificio si no viene uno explícito
    } else if (msg.tipo === 'materializar') {
      const c = corridas.get(msg.idCorrida); if (!c || !escena) throw new Error('corrida desconocida');
      const ep = planEscenas.get(`${msg.idCorrida}|${msg.celda.join(',')}`);
      if (ep) { const b = buffers(ep); enviar({ tipo: 'escena', idCorrida: msg.idCorrida, celda: msg.celda, escena: ep, buffers: b }, [b.pv.buffer, b.fachadas.buffer, b.plantas.buffer]); return; }
      const e = c.archivo.get(msg.celda.join(',')); if (!e) throw new Error('celda vacía');
      const esc = materializar(escena, c.prep, e.g, e.m, C);
      viabilidadYNormas(esc, c.R, C.techos as any);   // anota viabilidad y tramitación en cada intervención
      const b = buffers(esc);
      enviar({ tipo: 'escena', idCorrida: msg.idCorrida, celda: msg.celda, escena: esc, buffers: b }, [b.pv.buffer, b.fachadas.buffer, b.plantas.buffer]);
    }
  } catch (err) {
    enviar({ tipo: 'error', idCorrida: (msg as any).idCorrida, mensaje: String((err as Error)?.message ?? err) });
  }
};

async function optimizar(R: RestriccionesNeteo, iter: number, semilla: number, id: string) {
  corridaActual = id;
  const t0 = performance.now();
  const prep = preparar(escena!, R);
  const avisosSombra = aplicarSombra(prep, escena!);
  // semilla tipo "concepto de arquitecto" (la misma del prototipo)
  const concepto = genomaVacio(prep);
  concepto.techo.forEach(x => { x.t = TECHOS.indexOf('biosolar'); x.f = 0.8; });
  concepto.fachada.forEach(x => { x.t = FACHADAS.indexOf('brise_jardinera'); x.f = 0.3; });
  concepto.suelo[SUELOS.indexOf('miyawaki')] = 0.4; concepto.suelo[SUELOS.indexOf('jardin_lluvia')] = 0.2;
  concepto.calle = { arboles: 0.8, permeable: 0.5 };
  const c = crearCorrida(prep, R, C, { iter, semilla, semillas: [concepto], escena: escena! });
  corridas.clear(); corridas.set(id, { prep, R, archivo: c.archivo });
  let ultimo = -Infinity;   // el primer tramo ya emite avance: el mapa de élites empieza a llenarse de inmediato
  while (!c.hecha()) {
    const tt = performance.now();
    while (!c.hecha() && performance.now() - tt < 40) c.paso(200);
    if (performance.now() - ultimo >= 250 || c.hecha()) {
      ultimo = performance.now();
      const mapa = [...c.archivo.values()].map(e => ({ celda: e.celda, aptitud: e.fit, m: resumen(e.mp) }));
      enviar({ tipo: 'avance', idCorrida: id, evals: c.evals, celdas: c.archivo.size, mejor: mapa.reduce((m, x) => Math.max(m, x.aptitud), -Infinity), mapa, ms: Math.round(performance.now() - t0) });
    }
    await ceder();
    if (corridaActual !== id) return;   // cancelada o reemplazada
  }
  const res = c.resultado();
  const avisos = [...avisosSombra];
  if (!res.elites.length) {
    const mot = c.motivos().slice(0, 3).map(([m, n]) => `${m} (${n})`).join('; ');
    enviar({ tipo: 'error', idCorrida: id, mensaje: `ninguna propuesta cumple las restricciones duras: ${mot}` }); return;
  }
  if (c.descartadas) avisos.push(`${c.descartadas} de ${c.evals} propuestas descartadas por restricciones duras (${c.motivos().slice(0, 2).map(([m]) => m).join('; ')})`);
  // MV: con edificio en foco, A, B y C son estrategias distintas armadas con el catálogo de edificio (plan_edificio.ts)
  if (prep.foco.length) {
    const pl = finalistasDePlan(escena!, prep, R, C, K, res, clima, semilla);
    if (pl.lista.length) {
      planEscenas.clear(); for (const x of pl.escenas) planEscenas.set(`${id}|${x.celda.join(',')}`, x.escena);
      avisos.push(...pl.avisos, ...(res.avisos ?? []).filter(a => !/fachadas visibles|brise-soleil/.test(a)));
      enviar({ tipo: 'finalistas', idCorrida: id, lista: pl.lista, pareto: res.pareto.map(e => e.celda), evals: res.evals, ms: Math.round(performance.now() - t0), referencias: res.refs, descartadas: res.descartadas, avisos });
      return;
    }
  }
  const fin = elegirFinalistas(res, 5);
  avisos.push(...(res.avisos ?? []));
  const lista: Finalista[] = fin.map(f => {
    const esc = materializar(escena!, prep, f.e.g, f.e.m, C);
    const metricas = evaluarCompleto(esc, escena!, prep, f.e, K, C, { muestras: 200, semilla });
    metricas.frente_a_referencia = frenteAReferencia(f.e.mp['costo.capex_uf'], res.refs);
    const vn = viabilidadYNormas(esc, R, C.techos as any);
    return { nombre: f.nombre, etiqueta: f.etiqueta, celda: f.e.celda, aptitud: f.e.fit, sustituto: f.e.mp, metricas, cumple: violaciones(f.e.mp, R, res.refs, 1e-3).length === 0 && vn.cumpleNormas,
      avisos: [...metricas.avisos, ...vn.avisos], viabilidad: vn.viabilidad, normas: vn.normas };
  });
  enviar({ tipo: 'finalistas', idCorrida: id, lista, pareto: res.pareto.map(e => e.celda), evals: res.evals, ms: Math.round(performance.now() - t0), referencias: res.refs, descartadas: res.descartadas, avisos });
}
