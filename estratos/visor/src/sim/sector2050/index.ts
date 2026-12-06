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
import { cargarReglas, filtrar, type Normativa } from './reglas';
import { construir, frente, navegar, curvaPresupuesto, type EntradaMilp, type Frente, type Modelo, type Resolver, type SolLP, type Solucion } from './milp';
import { compilar, aplicar, mostrarPlan, quitarPlan, rangoAnios, CAPAS_PLAN } from './plan';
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
export const resolverWorker: Resolver = (lp, opciones) => new Promise<SolLP>((ok, mal) => {
  const id = ++wid; pend.set(id, (r) => (r.ok ? ok({ Status: r.Status, ObjectiveValue: r.ObjectiveValue, valores: r.valores, ms: r.ms }) : mal(new Error(r.error))));
  w().postMessage({ id, lp, opts: opciones });
});
export const iisWorker = (lp: string) => new Promise<string[]>((ok, mal) => { const id = ++wid; pend.set(id, (r) => (r.ok ? ok(r.filas) : mal(new Error(r.error)))); w().postMessage({ id, iis: lp }); });

// ── Estado ───────────────────────────────────────────────────────────────────────────────────────
interface Corrida {
  corte: CorteListo; objetos: Map<string, Objeto>; entrada: EntradaMilp; modelo: Modelo; N: Normativa;
  podados: number; fuera: number; frente: Frente | null; plan: Plan | null; sol: Solucion | null; man: Manifiesto | null;
  versiones: Partial<Versiones>; run_id: string; anio: number; tiempos: Record<string, number>;
}
let C: Corrida | null = null;
let ctxG: Contexto | null = null;
let activo = false;
let popup: maplibregl.Popup | null = null;

const fmt = (x: number, d = 1) => (Number.isFinite(x) ? x.toLocaleString('es-CL', { maximumFractionDigits: d }) : '—');
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

function zonaDe(sel: Seleccion): Polygon | MultiPolygon {
  if (sel.zona) return sel.zona.geometry;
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
  pintar();
}
function pintar() {
  if (!C?.plan || !ctxG || !activo) return;
  const v = ctxG.escenario().variante ?? 'B';
  const escena = aplicar(C.corte, C.plan, C.anio);
  mostrarPlan(ctxG.map, escena, v);
  const h = document.getElementById('s50-hash'); if (h) h.textContent = `escena ${escena.hash} · ${escena.objetos.length} objetos · año ${C.anio}`;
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

// ── Panel ────────────────────────────────────────────────────────────────────────────────────────
const SALIDAS = import.meta.glob('./salidas/*.ts');

async function correr(el: HTMLElement, ctx: Contexto, sel: Seleccion) {
  const $ = (id: string) => el.querySelector<HTMLElement>('#' + id)!;
  const est = $('s50-estado'); const log = (s: string) => { est.innerHTML += `<div>${s}</div>`; };
  est.innerHTML = '';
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
    const m = C.modelo;
    log(`corte ${C.corte.pedazos.map(p => p.nombre).join(' + ')} · ${C.entrada.candidatos.length} candidatos (${C.podados} podados por dominancia, ${C.fuera} fuera de ventana) · ${m.vars.length} binarias · ${m.grupos.length} grupos de sombra · ${m.fachadas.length} fachadas · ${Object.entries(C.tiempos).map(([k, v]) => `${k} ${v} ms`).join(', ')}`);
    if (m.vars.length > 1500) log(`<b>aviso</b>: ${m.vars.length} binarias supera el tope interactivo medido (~1.500, §15.1); cada resolución puede tocar el límite de 10 s (respaldo §8.7: cortar más chico).`);
    for (const a of m.avisos) log('aviso: ' + esc(a));
    log('④ MILP: holguras lexicográficas, tabla de pagos y frente AUGMECON2 (highs-js ' + HIGHS_VERSION + ' en Worker)…');
    const lista = $('s50-frente'); lista.innerHTML = '';
    const fr = await frente(m, resolverWorker, (s) => {
      const b = document.createElement('button'); b.className = 's50-pt';
      b.textContent = `ADAPT ${fmt(s.adapt, 0)} · MITIG $${fmt(s.mitig)} M/año · ${s.elegidas.length} acciones · $${fmt(s.costo, 0)} M`;
      b.onclick = () => { elegirPlan(s); resumen(el); };
      lista.appendChild(b);
    });
    C.frente = fr;
    C.man = manifiesto({
      run_id: C.run_id, snapshot_id: C.corte.snapshot_id, versiones: C.versiones,
      solver: { nombre: 'highs-js', version: HIGHS_VERSION, gap: m.p.gap, tiempo_s: fr.ms_total / 1000, estado: fr.planes.length ? 'ok' : 'sin_solucion', resoluciones: fr.resoluciones },
      actor: C.entrada.actor, horizontes: C.entrada.horizontes, corte: C.corte.corte,
      parametros_usuario: { referencia: {}, metas: m.p.metas as any, pesos_equidad: { phi: m.p.phi }, fondos: {}, B_factor: m.p.B_factor, f_margen: m.p.f_margen },
      comunidad: { decisiones: [], observaciones: [] }, fuentes: [], planes: [],
    });
    log(`frente: ${fr.planes.length} planes en ${fmt(fr.ms_total / 1000)} s (${fr.resoluciones} resoluciones, la más lenta ${fmt(fr.ms_max / 1000)} s). Holgura mínima de metas ${fmt(fr.holgura_min, 3)} ${Object.entries(fr.holguras).map(([k, v]) => v > 1e-6 ? `· meta ${k} no se alcanza por ${fmt(v)}` : '').join(' ')}`);
    if (fr.planes[0]) elegirPlan(fr.planes[0]);
    resumen(el);
  } catch (err) {
    log(`<b style="color:#ff6b6b">error</b>: ${esc(String((err as Error).message ?? err))}`);
  }
}

function resumen(el: HTMLElement) {
  if (!C?.plan || !C.sol) return;
  const $ = (id: string) => el.querySelector<HTMLElement>('#' + id)!;
  const p = C.plan, s = C.sol;
  C.man && !C.man.planes.includes(p.plan_id) && C.man.planes.push(p.plan_id);
  const r = rangoAnios(p);
  const filas = Object.entries(s.indicadores).map(([cut, v]) => `<tr><td>${cut === 'total' ? '<b>total</b>' : esc(C!.corte.pedazos.find(x => x.cut === cut)?.nombre ?? cut)}</td><td>${fmt(v.adapt ?? 0, 0)}</td><td>${fmt(v.mitig ?? 0)}</td><td>${fmt(v.capex_mclp ?? 0, 0)}</td><td>${fmt(v.residentes_ruido ?? 0, 0)}</td></tr>`).join('');
  const porMed: Record<string, number> = {}; for (const a of p.acciones) porMed[a.medida.join('+') + ' · ' + a.op] = (porMed[a.medida.join('+') + ' · ' + a.op] ?? 0) + 1;
  $('s50-plan').innerHTML = `
    <div><b>${esc(p.plan_id)}</b> · ${esc(p.run_id)}</div>
    <div>${p.acciones.length} cambios: ${Object.entries(porMed).map(([k, n]) => `${n} ${esc(k)}`).join(', ')}</div>
    <table class="s50-t"><tr><th>pedazo</th><th>ADAPT</th><th>MITIG M$/año</th><th>CAPEX M$</th><th>res. ruido</th></tr>${filas}</table>
    ${s.utm.length ? `<div>5.000 UTM: ${s.utm.map(u => `${u.cut}/${esc(u.familia)} ${u.cruza ? 'con evaluación ex ante' : 'bajo el umbral'}`).join('; ')}</div>` : ''}
    ${s.activas.length ? `<div>restricciones activas: ${s.activas.map(esc).join('; ')}</div>` : ''}
    <label>año <input type="range" id="s50-anio" min="${r.min}" max="${r.max}" step="1" value="${C.anio}"><output id="s50-anio-o">${C.anio}</output></label>
    <div style="font-size:11px;opacity:.7">marcas: ${r.marcas.join(', ')} · A/B global: A = base, B = el plan</div>
    <div id="s50-hash" style="font-size:11px;opacity:.7"></div>
    <div class="s50-bot"><button id="s50-curva">curva valor-presupuesto</button><button id="s50-dl">plan.json + run_manifest.json</button></div>
    <div id="s50-curva-o"></div>
    <div id="s50-salidas"></div>`;
  const sl = $('s50-anio') as HTMLInputElement;
  sl.oninput = () => { C!.anio = Number(sl.value); $('s50-anio-o').textContent = sl.value; pintar(); };
  $('s50-dl').onclick = () => { descargar(`${p.plan_id.replace(/:/g, '_')}.json`, p); if (C!.man) descargar('run_manifest.json', C!.man); };
  $('s50-curva').onclick = async () => {
    const o = $('s50-curva-o'); o.textContent = 'calculando (6 resoluciones por comuna)…';
    if (!C?.frente) return;
    const ref = { adapt: s.adapt, mitig: s.mitig }; const out: string[] = [];
    for (const pd of C.corte.pedazos) {
      const cv = await curvaPresupuesto(C.entrada, resolverWorker, pd.cut, C.frente, ref);
      out.push(`<div><b>${esc(pd.nombre)}</b>: ${cv.map(x => `${x.factor}×B ($${fmt(x.B_mclp, 0)} M) → ADAPT ${fmt(x.adapt, 0)}, MITIG ${fmt(x.mitig)}`).join(' · ')}</div>`);
      o.innerHTML = out.join('');
    }
  };
  const sal = $('s50-salidas');
  const nombres = Object.keys(SALIDAS);
  sal.innerHTML = nombres.length ? `<div>salidas (P3): ${nombres.map(n => `<button data-s="${esc(n)}">${esc(n.replace('./salidas/', '').replace('.ts', ''))}</button>`).join(' ')}</div>` : '';
  sal.querySelectorAll<HTMLButtonElement>('button[data-s]').forEach(b => b.onclick = async () => {
    const mod: any = await SALIDAS[b.dataset.s!]();
    const f = mod.default ?? mod.generar ?? Object.values(mod).find(v => typeof v === 'function');
    if (typeof f === 'function') await f({ plan: p, manifiesto: C!.man, corte: C!.corte, entrada: C!.entrada, veredictos: C!.entrada.veredictos, solucion: s, frente: C!.frente });
  });
  pintar();
}

const modulo: ModuloSim = {
  id: 'sector2050',
  nombre: 'El sector 2050',
  pregunta: '¿Qué conviene hacer en este pedazo de ciudad con la plata de cada comuna, qué lo impide y cómo se ve el plan año a año?',
  estratos: ['ciudad', 'luz', 'gente', 'norma'],
  ciencia: {
    metodo: 'MILP exacto (cobertura máxima de sombra, ruido en energía, presupuesto y mantención por comuna y tramo, regla de 5.000 UTM, metas elásticas lexicográficas) y frente ε AUGMECON2; highs-js en Worker.',
    refs: ['Church y ReVelle 1974 (cobertura máxima)', 'Mavrotas y Florios 2013 (AUGMECON2)', 'Wierzbicki 1980 (punto de referencia)', 'MDSF, Precios Sociales 2026', 'NIP 2026 (exención 5.000 UTM)'],
  },
  orden: 50,
  escala: { zoomMin: 15, zoomMax: 19 },
  init(ctx) {
    ctxG = ctx;
    ctx.alCambiarEscenario(() => pintar());
  },
  activar(ctx, on) {
    activo = on; ctxG = ctx;
    const map: MLMap = ctx.map;
    if (on) { map.on('click', onClickPlan); pintar(); if (C) mostrarDiagnostico(map, C.corte); }
    else { map.off('click', onClickPlan); quitarPlan(map); quitarDiagnostico(map); popup?.remove(); }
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
    ctxG = ctx;
    el.innerHTML = `
      <style>.s50 button{margin:2px 4px 2px 0}.s50-pt{display:block;width:100%;text-align:left;font-size:12px}.s50-t{font-size:11px;border-collapse:collapse}.s50-t td,.s50-t th{padding:1px 4px;border-bottom:1px solid #8884}#s50-estado{font-size:11px;opacity:.85;max-height:180px;overflow:auto}</style>
      <div class="s50">
        <div style="font-size:12px;opacity:.8">corte → candidatos (P2) → reglas (P3) → MILP → plan → salidas</div>
        <label>actor <select id="s50-actor"><option value="municipio">municipio(s) del corte</option><option value="privado">privado</option></select></label>
        <label>ventana <select id="s50-H"><option>3</option><option selected>4</option><option>10</option><option>25</option></select> años</label>
        <label>meta ruido (residentes) <input id="s50-meta-ruido" type="number" min="0" step="10" value="" style="width:70px"></label>
        <div><button id="s50-run">correr la tubería en ${sel.zona ? 'la zona' : 'un cuadrado de 300 m'}</button></div>
        <div id="s50-estado"></div>
        <div id="s50-frente"></div>
        <div id="s50-plan"></div>
      </div>`;
    el.querySelector<HTMLButtonElement>('#s50-run')!.onclick = () => correr(el, ctx, sel);
    if (C?.plan) resumen(el);
  },
};
export default modulo;
// Para pruebas y navegación por punto de referencia desde otros paneles.
export { navegar };
