// Módulo asamblea — idea 9 "Asamblea de 1,5 millones: participación que negocia, no que vota" (estrato gente).
// Une la selección del visor (zona o proyecto) con What If Chile: quién vive ahí (agregado sin LLM), corrida real en
// vivo por SSE filtrada a las comunas del área, A vs B por segmento y una variante B sugerida por las objeciones.
import type { ModuloSim, Contexto, Seleccion, Lectura } from '../contrato';
import { esc, fmt } from '../../datalayers';
import * as V from './visual';
import maplibregl from 'maplibre-gl';
import { leyenda, tooltip } from '../../leyenda';
import { cargarBase, areaDe, comunasDe, perfilPonderado, nombreComuna, perfil, usaPoligono, jitter, type Comunas, type Perfil } from './datos';
import { estado, muestraPorComunas, correr, reproducir, grabaciones, type Agente, type Caso, type Evento, type Grabacion, type Flujo } from './adaptador';
import { proyDe, textoPropuesta, MITIGACIONES, resumir, segmentos, objeciones, cambios, posturaDe, DIMENSIONES, wilson, apoyoPorVotoReal, type Resp, type Proy } from './negociacion';

const ROSA = '#f472b6';
const MAX_AGENTES = 250; // tope de la hackathon por corrida (ver README)

// ---------------------------------------------------------------- estado
let ctx: Contexto; let el: HTMLElement; let activo = false;
let sel: Seleccion | null = null; let tSel = 0;
let radioKm = 1.5; let nAgentes = 200;
let com: Comunas | null = null; let area: any = null;
let agentes: Agente[] = []; let muestraId = ''; let muestraClave = '';
let motor: { nombre: string; modelo: string } | null = null; let motorRevisado = false;
let lista: { archivo: string; titulo: string; fecha: string }[] = [];
let textoA = '', textoB = ''; let editA = false, editB = false;
let mitig: string[] = []; let proyA: Proy | null = null, proyB: Proy | null = null;
let otras: Lectura[] = [];
const resp: [Map<number, Resp>, Map<number, Resp>] = [new Map(), new Map()];
const voces: [Map<number, string>, Map<number, string>] = [new Map(), new Map()];
let slots: number[] = []; // caso del evento → 0 (A) | 1 (B)
let vistaK: 0 | 1 = 0; let flujo: Flujo | null = null; let corriendo = false; let fase = '';
let corregir = false; let metricas: any = null; let avisos = 0; let error = '';
let grab: Grabacion | null = null; let deGrabacion = '';
const resultados = new Map<string, { A?: number; B?: number; n: number }>();

const clave = (s: Seleccion) => `${s.tipo}:${s.punto[0].toFixed(4)},${s.punto[1].toFixed(4)}`;
const pct = (x: number) => `${Math.round(x * 100)} %`;

// ---------------------------------------------------------------- módulo
const asamblea: ModuloSim = {
  id: 'asamblea',
  nombre: 'Asamblea: 1,5 millones de vecinos simulados',
  pregunta: '¿Quién vive alrededor, qué opinaría de este proyecto y qué cambio movería más apoyo?',
  estratos: ['gente'],
  orden: 80,
  ciencia: {
    metodo: 'Agentes sintéticos de What If Chile: 1.546.322 personas reales del Censo 2024 (1 agente ≈ 10 personas de 14+) con variables imputadas de Casen 2024 y de la Encuesta CEP N° 96; cada agente responde una encuesta fija de 5 preguntas (1 a 7) con Claude Haiku, anclada por un pronóstico nacional y por grupos (Opus). Validado contra 82 preguntas de encuestas reales: error medio 8,2 puntos en % de acuerdo (6,6–6,9 con referencias), a nivel nacional y por grupos, NO por comuna. Selección → comunas: puntos sorteados por población de manzana (Censo 2024) dentro de un radio de 1–2 km. La variante B atiende la objeción más frecuente en las frases de quienes no apoyan (conteo de palabras clave, a la vista en negociacion.ts).',
    refs: [
      'INE (2025). Censo de Población y Vivienda 2024, bases agregadas y cartografía. https://censo2024.ine.gob.cl/',
      'Ministerio de Desarrollo Social y Familia (2025). Encuesta Casen 2024. https://observatorio.ministeriodesarrollosocial.gob.cl/',
      'Centro de Estudios Públicos (2026). Estudio Nacional de Opinión Pública N° 96, abril-mayo 2026. https://www.cepchile.cl/',
      'What If Chile (2026). VALIDACION.md y FUNCIONAMIENTO.md, ~/japs/venture-what-if/what-if-chile (validación contra 82 preguntas de encuestas reales).',
      'Argyle, L. P. et al. (2023). Out of One, Many: Using Language Models to Simulate Human Samples. Political Analysis 31(3). https://doi.org/10.1017/pan.2023.2',
    ],
  },

  async init(c) {
    ctx = c;
    V.init(c.map);
    el = c.panel('Asamblea · participación que negocia');
    el.classList.add('asm');
    await cargarBase(c.data);
    c.alCambiarEscenario((e) => {
      const v = e.variante === 'B' ? 1 : 0;
      if (activo && v !== vistaK && resp[v].size) cambiarVista(v);
    });
    render();
  },

  activar(_c, on) {
    activo = on; V.visible(on);
    mapaInteractivo(on);
    if (on) {
      if (!motorRevisado) revisarMotor();
      if (sel) prepararSeleccion(); else render();
    } else if (flujo && !corriendo) { /* nada */ }
  },

  async leer(c, s) {
    await cargarBase(c.data);
    // las sub-lecturas por comuna de una zona (el núcleo las pide después de la principal) no cambian la selección
    const esSub = s.tipo === 'zona' && sel?.tipo === 'zona' && sel.zona !== s.zona && Date.now() - tSel < 5000 && (s.zona as any)?.properties?.cut === s.cut;
    if (esSub) return lecturasPerfil(new Map([[s.cut!, perfil(s.cut!)?.personas_14mas ?? 0]]), null);
    const cambia = !sel || clave(sel) !== clave(s);
    if (s.proyecto) { const p = proyDe(s); if (s.proyecto.variante === 'B') proyB = p; else proyA = p; }
    sel = s; tSel = Date.now();
    area = areaDe(s, radioKm);
    com = await comunasDe(s, area, c.data);
    if (cambia) { otras = []; if (!corriendo) limpiarResultados(); }
    if (activo) prepararSeleccion();
    leerOtros(s);
    return lecturasPerfil(com.pesos, resultados.get(clave(s)) ?? null);
  },
};
export default asamblea;

function lecturasPerfil(pesos: Map<string, number>, r: { A?: number; B?: number; n: number } | null): Lectura[] {
  if (!pesos.size) return [];
  const pp = perfilPonderado(pesos);
  const out: Lectura[] = [
    { estrato: 'gente', etiqueta: 'Vecinos de 14+ años en el área', valor: Math.round(pp.personas), unidad: 'personas', nivel: Math.min(1, pp.personas / 120000),
      confianza: 'estimado', fuente: 'INE Censo 2024 vía agentes What If', detalle: `${[...pesos.keys()].map(nombreComuna).join(', ')}; reparto por población de manzana.` },
    { estrato: 'gente', etiqueta: 'Confían en su municipalidad', valor: Math.round(pp.pct_confia_municipalidad), unidad: '%', nivel: pp.pct_confia_municipalidad / 100,
      confianza: 'estimado', fuente: 'CEP N° 96 imputada a agentes', detalle: 'Imputado de un donante parecido; no es una medición comunal.' },
  ];
  if (r?.A !== undefined) out.unshift({ estrato: 'gente', etiqueta: 'Apoyo simulado a la propuesta A', valor: Math.round(r.A * 100), unidad: '%', nivel: r.A,
    confianza: 'modelado', fuente: `What If Chile · ${r.n} agentes`, detalle: 'Respuestas simuladas por un modelo de lenguaje; validado a nivel nacional, no comunal.' });
  if (r?.B !== undefined) out.splice(1, 0, { estrato: 'gente', etiqueta: 'Apoyo simulado a la variante B', valor: Math.round(r.B * 100), unidad: '%', nivel: r.B,
    confianza: 'modelado', fuente: `What If Chile · ${r.n} agentes`, detalle: 'Misma muestra de vecinos que A.' });
  return out;
}

/** Lecturas de los otros módulos (sombra, carbono, riesgo…) para contarlas en la propuesta. */
async function leerOtros(s: Seleccion) {
  const regs: any[] = (window as any).__visor?.sims?.regs ?? [];
  const ls = await Promise.all(regs.filter((r) => r.ok && r.mod.id !== 'asamblea' && !r.mod.id.startsWith('_')).map((r) =>
    Promise.race([r.mod.leer(r.ctx, s), new Promise<Lectura[]>((res) => setTimeout(() => res([]), 6000))]).catch(() => [] as Lectura[])));
  if (sel !== s) return;
  otras = ls.flat().filter((l) => l && l.etiqueta && l.valor !== undefined);
  if (!editA) { textoA = propuesta(false); if (activo) render(); }
}

function propuesta(b: boolean) {
  if (!sel) return '';
  const coms = com ? [...com.pesos.entries()].sort((x, y) => y[1] - x[1]).map(([c]) => nombreComuna(c)) : [];
  if (b && proyB && proyA && (proyB.pisos !== proyA.pisos || proyB.uso !== proyA.uso)) return textoPropuesta(sel, proyB, coms, radioKm, otras, mitig);
  return textoPropuesta(sel, b ? proyA ?? proyDe(sel) : proyA ?? proyDe(sel), coms, radioKm, otras, b ? mitig : []);
}

function limpiarResultados() {
  resp[0].clear(); resp[1].clear(); voces[0].clear(); voces[1].clear(); vistaK = 0; metricas = null; avisos = 0; error = ''; grab = null; deGrabacion = '';
  mitig = []; editA = false; editB = false; textoB = '';
}

async function revisarMotor() {
  motorRevisado = true;
  const [e, g] = await Promise.all([estado(), grabaciones(ctx.data)]);
  motor = e?.motor ?? null; lista = g;
  render();
  if (sel && activo) prepararSeleccion();
}

/** Selección nueva con el módulo activo: área, texto A, y (si hay backend) la muestra real de vecinos — gratis. */
let tPrep = 0;
function prepararSeleccion() {
  if (!sel || !com) return;
  V.area(area, radioKm);
  if (!editA) textoA = propuesta(false);
  if (!editB) textoB = textoA && mitig.length ? propuesta(true) : textoB;
  render();
  clearTimeout(tPrep);
  tPrep = window.setTimeout(cargarVecinos, 500);
}

async function cargarVecinos() {
  if (!sel || !com || corriendo) return;
  const k = `${clave(sel)}|${radioKm}|${nAgentes}`;
  if (k === muestraClave && agentes.length) return;
  const puntos = com.puntos;
  const punto = (cut: string, i: number): [number, number] => { const ps = puntos.get(cut) ?? [sel!.punto]; return jitter(ps[(i * 2654435761) % ps.length >>> 0] ?? ps[0], i); };
  if (motor) {
    try {
      const m = await muestraPorComunas(com.pesos, nAgentes, punto);
      agentes = m.agentes; muestraId = m.muestra; muestraClave = k; error = '';
    } catch (e) { error = `No se pudo pedir la muestra: ${(e as Error).message}`; agentes = []; }
  } else {
    // sin backend: solo lugares donde vive gente (no son agentes) para ver el área
    agentes = []; let n = 0;
    com.pesos.forEach((w, cut) => { const ps = puntos.get(cut) ?? []; const q = Math.round((nAgentes * w) / [...com!.pesos.values()].reduce((a, b) => a + b, 0));
      // F9: los puntos se reparten parejo entre las manzanas (paso fijo, no los primeros) y se mueven dentro de la suya;
      // cada uno trae un perfil sorteado de su comuna (Censo 2024 / Casen 2024) para mostrarlo antes de consultar
      const paso = ps.length / Math.max(1, q);
      for (let j = 0; j < q && ps.length; j++) { const k = ++n; const p = jitter(ps[Math.floor(j * paso) % ps.length], k * 7 + j); agentes.push({ i: -k, ...perfilSorteado(perfil(cut), k), cut, comuna: nombreComuna(cut), lon: p[0], lat: p[1] }); } });
    muestraClave = ''; muestraId = '';
  }
  V.ponerAgentes(agentes, radioKm, sel?.punto);
  // la cámara es del usuario: encuadrar solo con el botón «Encuadrar la zona» del panel
  render();
}

/** Perfil determinista sorteado con las proporciones de la comuna (no es una persona: sirve para ver quién vive ahí antes de consultar). */
function perfilSorteado(pf: Perfil | undefined, k: number) {
  let sd = (k * 48271) % 2147483647 || 7; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  if (!pf) return { edad: 0, quintil: 0, genero: 0, pol: '', ten: '' };
  const edad = Math.round(Math.max(14, Math.min(90, pf.edad_media + (r() + r() + r() - 1.5) * 34)));
  const q1 = pf.pct_quintil_1 / 100, q5 = pf.pct_quintil_5 / 100, med = Math.max(0, 1 - q1 - q5) / 3; let u = r();
  const quintil = u < q1 ? 1 : (u -= q1) < med ? 2 : (u -= med) < med ? 3 : (u -= med) < med ? 4 : 5;
  const genero = r() * 100 < pf.pct_mujeres ? 1 : 0;
  const ten = r() * 100 < pf.pct_vivienda_propia ? 'Propia' : 'Arrendada u otra';
  const pol = (() => { let v = r() * (pf.pct_izquierda + pf.pct_centro + pf.pct_derecha + pf.pct_no_se_ubica);
    if ((v -= pf.pct_izquierda) < 0) return 'Izquierda'; if ((v -= pf.pct_centro) < 0) return 'Centro'; if ((v -= pf.pct_derecha) < 0) return 'Derecha'; return 'No se ubica'; })();
  return { edad, quintil, genero, pol, ten };
}

// ---------------------------------------------------------------- corridas
function onEvento(e: Evento) {
  const d = e.data;
  if (e.tipo === 'inicio') { fase = 'Los vecinos están leyendo la propuesta…'; }
  else if (e.tipo === 'respuestas') {
    const s = slots[d.caso] ?? 0;
    if (s === 1 && vistaK === 0) vistaK = 1;
    for (const [i, a, f, p] of d.r) {
      resp[s].set(i, { a, f: f ?? '', p: p ?? [a] });
      if (s === vistaK) V.responder(i, posturaDe(a));
    }
    fase = s === 1 ? 'Variante B: los vecinos reconsideran…' : 'Llegan respuestas…';
  } else if (e.tipo === 'voces') { const s = slots[d.caso] ?? 0; for (const [i, f] of d.r) voces[s].set(i, f); }
  else if (e.tipo === 'aviso') avisos++;
  else if (e.tipo === 'caso_listo') { /* el resumen se recalcula de las respuestas */ }
  else if (e.tipo === 'fin') { metricas = d.metricas; fase = ''; }
  if (e.tipo === 'metricas' || d?.metricas) metricas = d.metricas;
  renderPronto();
}

async function consultar(conB: boolean) {
  if (!sel || corriendo) return;
  if (!motor) { error = 'No hay backend de What If: reproduce una grabación o levántalo (README).'; render(); return; }
  if (!agentes.length || agentes[0].i < 0) await cargarVecinos();
  if (!agentes.length) return;
  const casos: Caso[] = conB ? [{ id: 'a', texto: textoA }, { id: 'b', texto: textoB }] : [{ id: 'a', texto: textoA }];
  const llamadas = agentes.length;
  if (!confirm(`Esto lanza una corrida real en What If Chile (${motor.nombre}, ${motor.modelo}): ${llamadas} vecinos${conB ? ' responden la variante B (A sale de la caché)' : ''}. Tiene costo o consume cuota. ¿Seguir?`)) return;
  if (!conB) { resp[0].clear(); voces[0].clear(); V.ponerAgentes(agentes, radioKm, sel?.punto); }
  resp[1].clear(); voces[1].clear();
  slots = conB ? [0, 1] : [0]; vistaK = 0; corriendo = true; error = ''; avisos = 0; deGrabacion = ''; fase = 'Enviando la propuesta…';
  render();
  const f = correr(muestraId, agentes.map((a) => a.i), casos, onEvento); flujo = f;
  try { await f.fin; } catch (e) { error = (e as Error).message; }
  corriendo = false; flujo = null; fase = '';
  guardarResultado();
  const g: Grabacion = grab && conB ? grab : {
    version: 1, fecha: new Date().toISOString(), titulo: tituloLugar(), motor, muestra: muestraId,
    lugar: lugarActual(), agentes, casos, eventos: f.eventos,
  };
  if (conB) (g as any).negociacion = { casos, eventos: f.eventos, mitig };
  grab = g; (window as any).__asamblea = { ultima: grab };
  if (conB) cambiarVista(1);
  render();
}

function lugarActual(): Grabacion['lugar'] {
  const m = ctx.map; const c = m.getCenter();
  return { centro: [c.lng, c.lat], zoom: m.getZoom(), pitch: m.getPitch(), bearing: m.getBearing(), radioKm,
    sel: sel ? { tipo: sel.tipo, punto: sel.punto, cut: sel.cut, zona: sel.tipo === 'zona' ? sel.zona : undefined,
      proyecto: sel.proyecto ? { ...sel.proyecto } : undefined } : null };
}
const tituloLugar = () => {
  const coms = com ? [...com.pesos.entries()].sort((x, y) => y[1] - x[1]).map(([c]) => nombreComuna(c)) : [];
  return `${sel?.proyecto ? `Edificio de ${sel.proyecto.pisos} pisos` : 'Zona'} · ${coms.slice(0, 2).join(' / ')}`;
};

function guardarResultado() {
  if (!sel) return;
  const r: { A?: number; B?: number; n: number } = { n: resp[0].size };
  if (resp[0].size) r.A = resumir(agentes, resp[0]).favor;
  if (resp[1].size) r.B = resumir(agentes, resp[1]).favor;
  resultados.set(clave(sel), r);
}

async function reproducirGrabacion(archivo: string, vel: number) {
  if (corriendo) return;
  const g: Grabacion = await (await fetch(ctx.data(`sim/asamblea/web/grabaciones/${archivo}`))).json();
  limpiarResultados();
  const s = g.lugar.sel; radioKm = g.lugar.radioKm;
  sel = { tipo: s.tipo, punto: s.punto, cut: s.cut, zona: s.zona, proyecto: s.proyecto } as Seleccion; tSel = Date.now();
  if (s.proyecto) proyA = proyDe(sel);
  area = areaDe(sel, radioKm); com = await comunasDe(sel, area, ctx.data);
  agentes = g.agentes; muestraClave = ''; textoA = g.casos[0].texto; editA = true;
  const neg = (g as any).negociacion as { casos: Caso[]; eventos: Evento[]; mitig: string[] } | undefined;
  if (neg) { textoB = neg.casos[1]?.texto ?? ''; editB = true; mitig = neg.mitig ?? []; }
  deGrabacion = `${g.titulo} · corrida real del ${new Date(g.fecha).toLocaleString('es-CL', { dateStyle: 'medium', timeStyle: 'short' })} · ${g.motor?.nombre ?? ''} ${g.motor?.modelo ?? ''}`;
  V.area(area, radioKm); V.ponerAgentes(agentes, radioKm, sel?.punto);
  ctx.map.easeTo({ center: g.lugar.centro, zoom: g.lugar.zoom, pitch: g.lugar.pitch, bearing: g.lugar.bearing, duration: 1600 });
  corriendo = true; slots = [0]; fase = 'Reproduciendo grabación…'; render();
  await new Promise((r) => setTimeout(r, 1700));
  flujo = reproducir(g, onEvento, vel); await flujo.fin;
  corriendo = false; flujo = null; fase = ''; grab = g; guardarResultado(); render();
}

async function reproducirNegociacion(vel: number) {
  const neg = (grab as any)?.negociacion; if (!neg || corriendo) return;
  resp[1].clear(); voces[1].clear(); slots = [0, 1]; corriendo = true; fase = 'Reproduciendo negociación…'; render();
  flujo = reproducir({ ...grab!, eventos: neg.eventos }, onEvento, vel); await flujo.fin;
  corriendo = false; flujo = null; fase = ''; guardarResultado(); cambiarVista(1); render();
}

function cambiarVista(k: 0 | 1) {
  if (!resp[k].size) return;
  vistaK = k;
  V.vista(new Map([...resp[k].entries()].map(([i, r]) => [i, posturaDe(r.a)])));
  render();
}

function descargar() {
  if (!grab) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(grab)], { type: 'application/json' }));
  a.download = `asamblea_${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '')}.json`; a.click();
}

// ---------------------------------------------------------------- panel
let tRender = 0;
function renderPronto() { if (!tRender) tRender = window.setTimeout(() => { tRender = 0; renderVivo(); if (activo) ponerLeyenda(); }, 220); }

const ESTILO = `<style>
.asm .k2{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin:6px 0}
.asm .k2 div{background:rgba(244,114,182,.06);border:1px solid rgba(244,114,182,.18);border-radius:6px;padding:5px 7px}
.asm .k2 b{display:block;font:600 15px var(--mono);color:#fce7f3}.asm .k2 small{color:var(--tx-3);font-size:10.5px}
.asm textarea{width:100%;min-height:92px;background:#0d0a10;border:1px solid var(--line-2);border-radius:6px;color:var(--tx);font:12px/1.45 var(--sans);padding:7px;resize:vertical}
.asm textarea:focus{outline:none;border-color:${ROSA}}
.asm .go{width:100%;margin:6px 0;padding:8px;border-radius:7px;border:1px solid ${ROSA};background:rgba(244,114,182,.14);color:#fce7f3;font:600 12.5px var(--sans);cursor:pointer;transition:background .3s}
.asm .go:hover{background:rgba(244,114,182,.28)}.asm .go:disabled{opacity:.45;cursor:default}
.asm .sec2{font:600 10.5px var(--mono);letter-spacing:.08em;color:${ROSA};margin:12px 0 4px;text-transform:uppercase}
.asm .bar3{display:flex;height:12px;border-radius:3px;overflow:hidden;background:#1a1218}.asm .bar3 i{display:block;height:100%;transition:width .5s ease-out}
.asm .ab{display:grid;grid-template-columns:22px 1fr 44px;gap:6px;align-items:center;margin:3px 0;font:11.5px var(--mono)}
.asm table{width:100%;border-collapse:collapse;font-size:11px}.asm td{padding:2px 3px;border-bottom:1px solid var(--line)}
.asm td.n{font-family:var(--mono);text-align:right;white-space:nowrap}.asm .up{color:#f9a8d4}.asm .dn{color:#be185d}
.asm .voz{border-left:2px solid ${ROSA};padding:3px 8px;margin:5px 0;color:#e9d5e0;font-size:11.5px;font-style:italic}
.asm .voz.c{border-color:#9d174d}.asm .voz small{display:block;font-style:normal;color:var(--tx-3);font-size:10px}
.asm .chips{display:flex;flex-wrap:wrap;gap:4px;margin:5px 0}.asm .chip{font-size:11px;padding:3px 7px;border-radius:12px;border:1px solid var(--line-2);cursor:pointer;background:none;color:var(--tx-2)}
.asm .chip.on{border-color:${ROSA};color:#fce7f3;background:rgba(244,114,182,.15)}
.asm .seg2{display:inline-flex;border:1px solid var(--line-2);border-radius:6px;overflow:hidden}.asm .seg2 button{background:none;border:0;color:var(--tx-2);padding:3px 10px;cursor:pointer;font:600 11px var(--mono)}
.asm .seg2 button.on{background:${ROSA};color:#1a0612}
.asm .estado{font:11px var(--mono);color:var(--tx-2);display:flex;gap:6px;align-items:center}.asm .estado i{width:7px;height:7px;border-radius:50%;background:${ROSA};box-shadow:0 0 8px ${ROSA}}
.asm .estado i.off{background:#4b4858;box-shadow:none}.asm .pulse{animation:asmp 1.4s ease-in-out infinite}@keyframes asmp{50%{opacity:.35}}
.asm .ctl{display:flex;gap:8px;align-items:center;font-size:11.5px;color:var(--tx-2);margin:4px 0}.asm .ctl input[type=range]{flex:1;accent-color:${ROSA}}
.asm .err{color:var(--bad);font-size:11.5px}.asm .lst2 div{display:flex;justify-content:space-between;gap:6px;font-size:11.5px;padding:2px 0}
</style>`;

/** Guarda el scroll del panel y el estado de <details>, ejecuta f y los restaura. */
function conScroll(box: HTMLElement, f: () => void) {
  const sc = box.closest('.panel') as HTMLElement | null; const top = sc?.scrollTop ?? 0;
  const abiertos = [...box.querySelectorAll('details')].map((d) => d.open);
  f();
  box.querySelectorAll('details').forEach((d, i) => { if (abiertos[i]) d.open = true; });
  if (sc) sc.scrollTop = top;
}

function render() { if (el) conScroll(el, renderCrudo); if (activo) ponerLeyenda(); }

// ---------------------------------------------------------------- F5b: leyenda, tooltip y ficha de cada vecino
const QUE_SON = 'Cada punto es una persona sintética de What If Chile: representa a ~10 vecinos reales de 14+ años (Censo 2024) y vive en una manzana residencial cercana.';
function ponerLeyenda() {
  const n = V.conteo(); const resp = n.favor + n.indeciso + n.contra;
  const sinBackend = agentes.length && agentes[0].i < 0;
  leyenda({
    titulo: 'Asamblea · vecinos simulados', explica: 'Cada punto: un vecino sintético (~10 reales). Color: su postura.',
    seleccion: resp ? { etiqueta: `Apoyo en tu zona (${resp} respondieron)`, valor: `${Math.round((n.favor / resp) * 100)} % a favor`, color: V.COLOR.favor }
      : sel ? { etiqueta: 'Vecinos 14+ en el área', valor: com ? fmt(perfilPonderado(com.pesos).personas, 0) : '…', color: V.COLOR.sin } : undefined,
    items: [
      { color: V.COLOR.favor, etiqueta: 'A favor (5 a 7)', forma: 'punto', n: n.favor || undefined },
      { color: V.COLOR.indeciso, etiqueta: 'Neutral (4)', forma: 'punto', n: n.indeciso || undefined },
      { color: V.COLOR.contra, etiqueta: 'En contra (1 a 3)', forma: 'punto', n: n.contra || undefined },
      { color: V.COLOR.sin, etiqueta: sinBackend ? 'Vecinos sin consultar (clic: su perfil)' : 'Aún sin opinar', forma: 'punto', n: n.sin || undefined },
    ],
    nota: resp ? 'Haz clic en un punto para ver su perfil y lo que respondió. Las columnas suman las posturas por comuna.' : sel ? 'Consulta la propuesta (o reproduce una grabación) para ver qué opina cada uno.' : 'Haz clic en el mapa o ubica un proyecto para convocar a sus vecinos.',
  });
}
let offTip: (() => void) | null = null; let pop: maplibregl.Popup | null = null;
const POST = ['sin opinar todavía', 'a favor', 'neutral', 'en contra'];
function fichaVecino(i: number): string | null {
  const x = V.agenteDe(i); if (!x) return null; const a = x.a;
  if (a.i < 0 && !a.edad) return `<b>Vecino del área</b><br><small>${esc(a.comuna)} · sin perfil de comuna cargado</small>`;
  const r = resp[vistaK].get(i); const voz = voces[vistaK].get(i) ?? r?.f;
  const col = [V.COLOR.sin, V.COLOR.favor, V.COLOR.indeciso, V.COLOR.contra][x.p];
  return `<div style="max-width:260px"><b>${a.i < 0 ? 'Vecino tipo' : 'Persona sintética'} · ${a.edad} años${a.genero ? ' · mujer' : ' · hombre'}</b><br><small>${esc(a.comuna)} · quintil de ingreso ${a.quintil} de 5${a.ten ? ' · ' + esc(a.ten.toLowerCase()) : ''}${a.pol ? ' · política: ' + esc(a.pol.toLowerCase()) : ''}</small>
    <div style="margin-top:6px;border-left:3px solid ${col};padding-left:7px"><b style="color:${col}">${POST[x.p]}${r ? ` · ${r.a} de 7` : ''}</b>${voz ? `<br>«${esc(String(voz).slice(0, 220))}»` : ''}</div>
    <small>${x.p ? `Respuesta simulada con un modelo de lenguaje (vista ${vistaK ? 'B' : 'A'}); no es una persona real.` : a.i < 0 ? 'Perfil sorteado con las proporciones de su comuna (Censo 2024 · Casen 2024); no es una persona real. Su opinión aparece al consultar la propuesta o reproducir una grabación.' : 'Persona sintética de What If Chile; su opinión aparece al consultar la propuesta.'}</small></div>`;
}
function mapaInteractivo(on: boolean) {
  const map = ctx.map;
  offTip?.(); offTip = null; map.off('click', 'asm-pt', clicVecino); pop?.remove();
  if (!on) return;
  offTip = tooltip(map, ['asm-pt'], (f) => { const x = V.agenteDe(Number(f.properties?.i)); if (!x) return null;
    return `<b>${x.a.edad ? `${x.a.edad} años · ` : ''}${esc(x.a.comuna)}</b><br><small>${POST[x.p]} · clic para ver su perfil${x.p ? ' y su opinión' : ''}</small>`; });
  map.on('click', 'asm-pt', clicVecino);
}
function clicVecino(e: maplibregl.MapLayerMouseEvent) {
  const f = e.features?.[0]; if (!f) return; const h = fichaVecino(Number(f.properties?.i)); if (!h) return;
  pop?.remove(); pop = new maplibregl.Popup({ className: 'tt-sim', maxWidth: '300px' }).setLngLat(e.lngLat).setHTML(h).addTo(ctx.map);
}
function renderCrudo() {
  if (!el) return;
  if (!sel) {
    el.innerHTML = `${ESTILO}<div class="note"><b>1,5 millones</b> de personas sintéticas (What If Chile) representan a los vecinos reales de Chile. ${esc(QUE_SON)}</div>${estadoHtml()}
      <div class="note">Selecciona una zona o ubica un proyecto (herramienta Proyecto) para convocar a sus vecinos.</div>${grabacionesHtml()}`;
    enlazar(); return;
  }
  const pp = com ? perfilPonderado(com.pesos) : null;
  const coms = com ? [...com.pesos.entries()].sort((a, b) => b[1] - a[1]) : [];
  const tot = coms.reduce((s, [, w]) => s + w, 0) || 1;
  el.innerHTML = `${ESTILO}
    <div class="note" style="margin-bottom:6px">${esc(QUE_SON)} Verde a favor, gris neutral, rojo en contra.</div>
    ${estadoHtml()}
    ${deGrabacion ? `<div class="note">▶ Grabación: ${esc(deGrabacion)}</div>` : ''}
    <div class="sec2">Quién vive ahí · sin LLM</div>
    ${pp ? `<div class="k2"><div><b>${fmt(pp.personas, 0)}</b><small>personas 14+ en ${usaPoligono(sel, radioKm) ? 'la zona' : `${String(radioKm).replace('.', ',')} km`}</small></div>
      <div><b>${fmt(pp.edad_media, 0)}</b><small>edad media</small></div><div><b>${fmt(pp.nse_quintil_medio, 1)}</b><small>quintil medio (1–5)*</small></div>
      <div><b>${fmt(pp.pct_vivienda_propia, 0)} %</b><small>vivienda propia</small></div><div><b>${fmt(pp.pct_confia_municipalidad, 0)} %</b><small>confía en municipio*</small></div>
      <div><b>${fmt(pp.pct_participa_organizacion, 0)} %</b><small>participa en org.*</small></div></div>
      <div class="ab"><span>pol*</span><div class="bar3"><i style="width:${pp.pct_izquierda}%;background:#f9a8d4"></i><i style="width:${pp.pct_centro}%;background:#c9a9bd"></i><i style="width:${pp.pct_derecha}%;background:#9d174d"></i><i style="width:${pp.pct_no_se_ubica}%;background:#3b2a35"></i></div><span>${fmt(pp.pct_izquierda, 0)}/${fmt(pp.pct_centro, 0)}/${fmt(pp.pct_derecha, 0)}</span></div>
      <div class="note">* imputado de Casen 2024 y CEP 96, no medido por comuna.</div>
      <div class="lst2">${coms.slice(0, 6).map(([c, w]) => `<div><span>${esc(nombreComuna(c))}</span><span class="mono">${fmt((w / tot) * 100, 0)} %</span></div>`).join('')}</div>
      <div class="note">Peso por ${esc(com!.fuente)}.</div>` : ''}
    <div class="ctl"><button type="button" class="chip" id="asm-encuadrar">Encuadrar la zona</button></div>
    ${!usaPoligono(sel, radioKm) ? `<div class="ctl">Radio <span class="seg2" id="asm-radio">${[1, 1.5, 2].map((r) => `<button data-r="${r}" class="${r === radioKm ? 'on' : ''}">${String(r).replace('.', ',')} km</button>`).join('')}</span></div>` : ''}
    <div class="ctl">Vecinos <input type="range" id="asm-n" min="50" max="${MAX_AGENTES}" step="10" value="${nAgentes}"><b class="mono">${nAgentes}</b></div>
    <div class="sec2">Propuesta A</div>
    <textarea id="asm-a">${esc(textoA)}</textarea>
    <button class="go" id="asm-run" ${corriendo || !motor ? 'disabled' : ''}>Consultar a ${agentes.length && agentes[0].i >= 0 ? agentes.length : nAgentes} vecinos sintéticos</button>
    ${error ? `<div class="err">${esc(error)}</div>` : ''}
    <div id="asm-vivo"></div>
    ${grabacionesHtml()}
    <div class="note">Escenario según la composición de la población, no opinión medida.</div>
    <details class="metodo"><summary>ⓘ Método y fuentes</summary><div class="note">Barra política: izq/centro/der/no se ubica (en Las Condes los agentes votan Kast 48 % vs 78 % real). Es lo que se esperaría de la <b>composición</b> de la población del área (edad, NSE, hogar), una exploración de escenarios, no la opinión local medida. La política de los agentes es imputada y no sigue el patrón comunal real (correlación 0,49 con SERVEL entre comunas); la pobreza sí (0,84). Respuestas simuladas por un modelo de lenguaje (What If Chile), validadas a nivel nacional y por grupos, no por comuna. Los puntos no son domicilios. Las frases son generadas, no citas. Fuentes: INE Censo 2024 · Casen 2024 · CEP N° 96 (abr-may 2026).</div></details>`;
  renderVivo(); enlazar();
}

function estadoHtml() {
  // F12 (V5 §7): sin motor en vivo no se muestra nota interna; las grabaciones de abajo bastan
  if (!motor && motorRevisado) return '';
  return `<div class="estado"><i class="${motor ? '' : 'off'}"></i>${motor ? `What If en vivo · ${esc(motor.nombre)} (${esc(motor.modelo)})` : 'Buscando What If…'}</div>`;
}
function grabacionesHtml() {
  if (!lista.length) return '';
  return `<div class="sec2">Grabaciones de corridas reales</div>${lista.map((g) => `<div class="lst2"><div><span>${esc(g.titulo)}<br><small class="mono" style="color:var(--tx-3)">${esc(g.fecha)}</small></span>
    <span><button class="chip" data-g="${esc(g.archivo)}" data-v="1">▶ 1×</button> <button class="chip" data-g="${esc(g.archivo)}" data-v="3">3×</button></span></div></div>`).join('')}`;
}

function renderVivo() {
  const box = el?.querySelector('#asm-vivo') as HTMLElement | null; if (!box) return;
  const hayA = resp[0].size > 0, hayB = resp[1].size > 0;
  if (!hayA && !corriendo) { box.innerHTML = ''; (box as any).__html = ''; return; }
  const A = resumir(agentes, resp[0]), B = resumir(agentes, resp[1]);
  const barra = (g: typeof A) => `<div class="bar3"><i style="width:${g.favor * 100}%;background:${V.COLOR.favor}"></i><i style="width:${g.indeciso * 100}%;background:${V.COLOR.indeciso}"></i><i style="width:${g.contra * 100}%;background:${V.COLOR.contra}"></i></div>`;
  let h = `<div class="sec2">${corriendo ? `<span class="pulse">● en vivo</span>` : 'Resultado'} · ${resp[vistaK].size}/${agentes.length} respondieron</div>
    ${fase ? `<div class="note">${esc(fase)}</div>` : ''}
    <div class="ab"><b style="color:${ROSA}">A</b>${barra(A)}<span>${pct(A.favor)}</span></div>
    ${hayB || slots.length > 1 ? `<div class="ab"><b style="color:${ROSA}">B</b>${barra(B)}<span>${pct(B.favor)}</span></div>` : ''}
    ${(() => { const ic = (g: typeof A) => { const [lo, hi] = wilson(g.favor, g.n); return `${Math.round(lo * 100)}–${Math.round(hi * 100)} %`; };
      return `<div class="note">IC 95 % (Wilson, solo muestreo): A ${ic(A)}${hayB ? ` · B ${ic(B)}` : ''}. No incluye el error del modelo (~8 pts a nivel nacional).</div>`; })()}
    ${hayA && !corriendo ? (() => {
      const real = (c: string) => { const p = perfil(c); return p ? { kast: p.kast_real, jara: p.jara_real } : undefined; };
      const ca = apoyoPorVotoReal(agentes, resp[0], real), cb = hayB ? apoyoPorVotoReal(agentes, resp[1], real) : null;
      return `<label class="ctl"><input type="checkbox" id="asm-corr" ${corregir ? 'checked' : ''}> Corrección opcional por voto real 2025</label>` + (corregir ? `<div class="note">Reponderado para que Jara/Kast de los agentes iguale la 2ª vuelta 2025 (SERVEL) en ${ca.comunas} de ${ca.total} comunas: A ${pct(ca.favor)}${cb ? ` · B ${pct(cb.favor)}` : ''}. Rotulado como corrección: supone que el voto resume la diferencia política local.</div>` : '');
    })() : ''}
    <div class="note">■ a favor (5–7) · ■ indeciso (4) · ■ en contra (1–3), pregunta «¿estás de acuerdo?» 1–7.${metricas ? ` ${fmt(metricas.segundos ?? 0, 0)} s · ${metricas.llamadas ?? 0} llamadas${metricas.costo_usd ? ` · US$ ${fmt(metricas.costo_usd, 2)} equiv.` : ''}` : ''}${avisos ? ` · ${avisos} lotes sin respuesta` : ''}</div>`;
  if (hayB) h += `<div class="ctl">Ver en el mapa <span class="seg2" id="asm-vista"><button data-k="0" class="${vistaK === 0 ? 'on' : ''}">A</button><button data-k="1" class="${vistaK === 1 ? 'on' : ''}">B</button></span></div>`;
  if (hayA && !corriendo) {
    // segmentos A vs B
    h += `<div class="sec2">Quién apoya · por segmento</div><table>${DIMENSIONES.map((d) => {
      const sa = segmentos(agentes, resp[0], d), sb = hayB ? segmentos(agentes, resp[1], d) : [];
      return `<tr><td colspan="4" style="color:var(--tx-3);padding-top:6px">${esc(d.nombre)}</td></tr>` + sa.slice(0, 8).map((g) => {
        const b = sb.find((x) => x.nombre === g.nombre); const dd = b ? (b.favor - g.favor) * 100 : 0;
        return `<tr><td>${esc(g.nombre)} <small style="color:var(--tx-3)">n=${g.n}</small></td><td class="n">A ${pct(g.favor)}</td><td class="n">${b ? `B ${pct(b.favor)}` : ''}</td><td class="n ${dd > 0 ? 'up' : dd < 0 ? 'dn' : ''}">${b ? `${dd > 0 ? '+' : ''}${fmt(dd, 0)}` : `<span class="dn">${pct(g.contra)} ✕</span>`}</td></tr>`;
      }).join('');
    }).join('')}</table><div class="note">Con menos de ~30 agentes por grupo la diferencia puede ser ruido de muestra.</div>`;
    // voces (generadas)
    const vz = (k: 0 | 1) => [...voces[k].entries()].map(([i, f]) => ({ a: agentes.find((x) => x.i === i), r: resp[k].get(i), f })).filter((x) => x.a && x.r);
    const vs = vz(vistaK);
    const fav = vs.filter((x) => x.r!.a >= 5).slice(0, 2), con = vs.filter((x) => x.r!.a <= 3).slice(0, 3);
    const voz = (x: (typeof vs)[number], c: boolean) => `<div class="voz ${c ? 'c' : ''}">«${esc(x.f)}»<small>${x.a!.edad} años · ${esc(x.a!.comuna)} · ${esc(x.a!.ten || '')} · acuerdo ${x.r!.a}/7 — frase generada por el modelo, no es una cita</small></div>`;
    if (fav.length || con.length) h += `<div class="sec2">Argumentos (${vistaK ? 'B' : 'A'})</div>${con.map((x) => voz(x, true)).join('')}${fav.map((x) => voz(x, false)).join('')}`;
    // objeciones → variante B
    const ob = objeciones(agentes, resp[0], voces[0]);
    const top = ob.conteo.filter((x) => x.n > 0);
    if (!mitig.length && !editB) { mitig = top.length ? [top[0].m.id] : ['altura']; textoB = propuesta(true); }
    h += `<div class="sec2">Negocia · qué cambio movería más apoyo</div>
      <div class="note">De ${ob.total} frases de quienes no apoyan A: ${top.slice(0, 4).map((x) => `${esc(x.m.nombre.toLowerCase())} ${x.n}`).join(' · ') || 'ninguna toca un tema reconocible'} (conteo de palabras clave).</div>
      <div class="chips" id="asm-mit">${MITIGACIONES.map((m) => `<button class="chip ${mitig.includes(m.id) ? 'on' : ''}" data-m="${m.id}">${esc(m.nombre)}${(() => { const c = ob.conteo.find((x) => x.m.id === m.id)?.n; return c ? ` · ${c}` : ''; })()}</button>`).join('')}</div>
      <textarea id="asm-b">${esc(textoB)}</textarea>
      <button class="go" id="asm-neg" ${corriendo || !motor ? 'disabled' : ''}>Negociar: probar B con los mismos ${resp[0].size} vecinos</button>
      ${(grab as any)?.negociacion && deGrabacion ? `<button class="go" id="asm-neg-g">▶ Reproducir la negociación grabada</button>` : ''}`;
    if (hayB) {
      const cs = cambios(agentes, resp[0], resp[1]).slice(0, 5);
      const mueven = agentes.filter((a) => resp[0].get(a.i) && resp[1].get(a.i) && posturaDe(resp[0].get(a.i)!.a) !== posturaDe(resp[1].get(a.i)!.a)).length;
      h += `<div class="sec2">Qué movió B</div><div class="note">${mueven} de ${resp[1].size} vecinos cambian de postura; apoyo ${pct(A.favor)} → ${pct(B.favor)} (${B.favor >= A.favor ? '+' : ''}${fmt((B.favor - A.favor) * 100, 0)} pts).</div>
        <div class="lst2">${cs.map((c) => `<div><span>${esc(c.g)} <small style="color:var(--tx-3)">${esc(c.dim.split(' (')[0])} · n=${c.n}</small></span><span class="mono ${c.d > 0 ? 'up' : 'dn'}">${c.d > 0 ? '+' : ''}${fmt(c.d, 0)} pts</span></div>`).join('')}</div>`;
    }
    if (grab && !deGrabacion) h += `<button class="chip" id="asm-save">⤓ Guardar grabación de esta corrida</button>`;
  }
  if ((box as any).__html !== h) conScroll(box, () => { box.innerHTML = h; (box as any).__html = h; });
  enlazarVivo();
}

function enlazar() {
  const q = <T extends HTMLElement>(s: string) => el.querySelector(s) as T | null;
  const ta = q<HTMLTextAreaElement>('#asm-a'); if (ta) ta.oninput = () => { textoA = ta.value; editA = true; };
  const run = q<HTMLButtonElement>('#asm-run'); if (run) run.onclick = () => consultar(false);
  const n = q<HTMLInputElement>('#asm-n'); if (n) { n.oninput = () => { nAgentes = Number(n.value); (n.nextElementSibling as HTMLElement).textContent = String(nAgentes); }; n.onchange = () => { muestraClave = ''; cargarVecinos(); }; }
  q('#asm-radio')?.addEventListener('click', async (e) => {
    const b = (e.target as HTMLElement).closest('button'); if (!b || !sel || corriendo) return;
    radioKm = Number(b.dataset.r); area = areaDe(sel, radioKm); com = await comunasDe(sel, area, ctx.data); muestraClave = '';
    limpiarResultados(); prepararSeleccion();
  });
  const enc = q<HTMLButtonElement>('#asm-encuadrar'); if (enc) enc.onclick = () => { if (sel) V.encuadrar(sel.punto, radioKm); };
  el.querySelectorAll<HTMLElement>('[data-g]').forEach((b) => (b.onclick = () => reproducirGrabacion(b.dataset.g!, Number(b.dataset.v))));
  enlazarVivo();
}
function enlazarVivo() {
  const q = <T extends HTMLElement>(s: string) => el.querySelector(s) as T | null;
  const tb = q<HTMLTextAreaElement>('#asm-b'); if (tb) tb.oninput = () => { textoB = tb.value; editB = true; };
  q('#asm-mit')?.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button'); if (!b) return; const id = b.dataset.m!;
    mitig = mitig.includes(id) ? mitig.filter((x) => x !== id) : [...mitig, id]; editB = false; textoB = propuesta(true); renderVivo();
  });
  const neg = q<HTMLButtonElement>('#asm-neg'); if (neg) neg.onclick = () => consultar(true);
  const ng = q<HTMLButtonElement>('#asm-neg-g'); if (ng) ng.onclick = () => reproducirNegociacion(2);
  q('#asm-vista')?.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) cambiarVista(Number(b.dataset.k) as 0 | 1); });
  const cr = q<HTMLInputElement>('#asm-corr'); if (cr) cr.onchange = () => { corregir = cr.checked; renderVivo(); };
  const sv = q<HTMLButtonElement>('#asm-save'); if (sv) sv.onclick = descargar;
}

(window as any).__asambleaDebug = { estado: () => ({ error, sel: sel ? { tipo: sel.tipo, cut: sel.cut } : null, agentes: agentes.length, motor, resp: [resp[0].size, resp[1].size], vistaK, corriendo, textoA, textoB, mitig }) };
