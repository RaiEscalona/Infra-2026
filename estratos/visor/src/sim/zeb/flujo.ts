// Zero Extra Budget · carga de un edificio precalculado (data/zeb/<id>/) o de un IFC subido, y apertura del visor antes/después.
import type { MallaIfc } from '../neteo/ifc/malla';
import { mallaIfc } from '../neteo/ifc/malla';
import { alertasNormativas, listaComunas, ubicacionDe } from './normativa';
import { cantidades, escenarios, type Catalogo, type Resultado } from './calculo';
import { cubicarEnNavegador } from './cubicar';
import { abrirVisor, type VisorZeb } from './visor3d';

export interface EdificioIdx { id: string; nombre: string; ubicacion?: string | null; licencia?: string | null; origen?: string | null; ifc: string; resultado: string; elementos: number }
type Data = (r: string) => string;
type Aviso = (txt: string) => void;

let catP: Promise<Catalogo> | null = null;
// BIM 06-12: el catálogo (64 KB) viaja dentro del mismo chunk que el visor (sin ida y vuelta de red, y abre aunque data/zeb/ no esté
// publicado: en producción respondía 403). Se sigue editando en data/zeb/catalogo.json con scripts/zeb/catalogo.py; el build lo recoge.
export const catalogo = (_data: Data) => (catP ??= import('../../../../data/zeb/catalogo.json').then((m) => (m.default ?? m) as unknown as Catalogo));
export async function edificios(data: Data): Promise<EdificioIdx[]> {
  const r = await fetch(data('zeb/edificios.json')); if (!r.ok) return [];
  return ((await r.json()).edificios ?? []) as EdificioIdx[];
}

/** Edificio precalculado con procesar.py: mismo resultado que Python, geometría desde su IFC. */
export async function abrirEdificio(data: Data, e: EdificioIdx, aviso: Aviso = () => {}): Promise<VisorZeb> {
  aviso(`Cargando ${e.nombre}…`);
  const [cat, res, buf, ctx] = await Promise.all([catalogo(data), fetch(data(e.resultado)).then((r) => r.json() as Promise<Resultado>), fetch(data(e.ifc)).then((r) => r.arrayBuffer()),
    fetch(data(`zeb/${e.id}/contexto.json`)).then((r) => (r.ok ? r.json() : undefined)).catch(() => undefined)]);
  aviso('Armando la geometría del IFC…');
  const malla = await mallaIfc(buf, e.id + '.ifc');
  res.origen_calculo = 'python';
  const ubicacion = await ubicacionDe({ texto: e.ubicacion ?? null, buf });
  aviso('');
  return abrirVisor(malla, res, cat, { ctx, ubicacion, alertas: alertasNormativas(res, ubicacion, malla), ifc: { nombre: e.id + '.ifc', buf } });
}

/** IFC subido en vivo: geometría, cubicación y escenarios en el navegador (versión simple). */
export async function resultadoNavegador(cat: Catalogo, buf: ArrayBuffer, nombre: string, aviso: Aviso): Promise<{ malla: MallaIfc; res: Resultado }> {
  aviso(`Leyendo ${nombre}…`);
  const malla = await mallaIfc(buf.slice(0), nombre);
  aviso('Cubicando materiales…');
  const { elementos, avisos } = await cubicarEnNavegador(buf.slice(0), malla, cat);
  const fuentes: Record<string, number> = {}; for (const e of elementos) fuentes[e.fuente_volumen] = (fuentes[e.fuente_volumen] ?? 0) + 1;
  const res: Resultado = {
    version: 'zeb-resultado/0.1', id: 'subido', nombre, archivo: nombre, esquema: malla.esquema, catalogo: cat.version, origen_calculo: 'navegador',
    calidad: { elementos: elementos.length, sin_partida: elementos.filter((e) => !e.partidas.length).length,
      partidas_inferidas: elementos.reduce((s, e) => s + e.partidas.filter((p) => p.inferido).length, 0), fuente_volumen: fuentes, avisos },
    cantidades: cantidades(elementos, cat), escenarios: escenarios(elementos, cat), elementos,
  };
  aviso(''); return { malla, res };
}

export async function abrirArchivo(data: Data, f: File, aviso: Aviso = () => {}, comuna: string | null = null): Promise<VisorZeb> {
  const cat = await catalogo(data);
  aviso(`Leyendo ${f.name}…`);
  const buf = await f.arrayBuffer();
  const ubicacion = await ubicacionDe({ comuna, buf: buf.slice(0, Math.min(buf.byteLength, 4e6)) });   // antes de que el worker tome el búfer
  const malla = await mallaIfc(buf.slice(0), f.name);
  aviso('Cubicando materiales…');
  const { elementos, avisos } = await cubicarEnNavegador(buf, malla, cat);
  const fuentes: Record<string, number> = {}; for (const e of elementos) fuentes[e.fuente_volumen] = (fuentes[e.fuente_volumen] ?? 0) + 1;
  const res: Resultado = {
    version: 'zeb-resultado/0.1', id: 'subido', nombre: f.name, archivo: f.name, esquema: malla.esquema, catalogo: cat.version, origen_calculo: 'navegador',
    calidad: { elementos: elementos.length, sin_partida: elementos.filter((e) => !e.partidas.length).length,
      partidas_inferidas: elementos.reduce((s, e) => s + e.partidas.filter((p) => p.inferido).length, 0), fuente_volumen: fuentes, avisos },
    cantidades: cantidades(elementos, cat), escenarios: escenarios(elementos, cat), elementos,
  };
  aviso('');
  return abrirVisor(malla, res, cat, { ubicacion, alertas: alertasNormativas(res, ubicacion, malla), ifc: { nombre: f.name, buf } });
}

/** Lista de edificios y selector de archivo, en cualquier contenedor (panel del visor o página de demo). */
export async function montarSelector(el: HTMLElement, data: Data) {
  const lista = await edificios(data);
  el.innerHTML = `
    <p style="margin:0 0 8px"><b>Edificios nuevos (proyecto).</b> Mismo proyecto, mismo presupuesto, menos carbono: abre el BIM de un proyecto y compáralo antes y después, con las alertas normativas de su ubicación. Para edificios existentes usa el clic derecho en el mapa.</p>
    <div class="zeb-lista">${lista.map((e) => `<button class="zeb-abrir" data-id="${e.id}" style="display:block;width:100%;text-align:left;margin:4px 0;padding:10px 12px;background:#fff;color:#202124;border:1px solid #dadce0;border-radius:10px;cursor:pointer;font:inherit">
      <b>${e.nombre}</b><br><small>${e.elementos} elementos${e.ubicacion ? ' · ' + e.ubicacion : ''}${e.licencia ? ' · ' + e.licencia.replace(/\s*\(uso como gu[ií]a, citar\)/i, '') : ''}</small></button>`).join('') || '<small>No hay edificios procesados (scripts/zeb/procesar.py).</small>'}</div>
    <label style="display:block;margin-top:10px">Comuna del proyecto (si el IFC no trae coordenadas):<br><input list="zeb-comunas" class="zeb-comuna" placeholder="p. ej. Ñuñoa" style="background:#fff;color:#202124;border:1px solid #80868b;border-radius:8px;padding:6px 8px;width:260px"></label>
    <datalist id="zeb-comunas"></datalist>
    <label style="display:block;margin-top:8px">Subir el IFC del proyecto (se calcula en el navegador):<br><input type="file" accept=".ifc" class="zeb-archivo"></label>
    <p class="zeb-estado" role="status" aria-live="polite" style="min-height:1.4em;color:#5f6368"></p>`;
  const estado = el.querySelector<HTMLElement>('.zeb-estado')!;
  const aviso = (t: string) => (estado.textContent = t);
  const fallo = (e: unknown) => { console.error('[zeb]', e); aviso(`No se pudo abrir: ${(e as any)?.message ?? e}`); };
  el.querySelectorAll<HTMLButtonElement>('.zeb-abrir').forEach((b) => (b.onclick = () => abrirEdificio(data, lista.find((x) => x.id === b.dataset.id)!, aviso).catch(fallo)));
  listaComunas().then((cs) => { el.querySelector('#zeb-comunas')!.innerHTML = cs.map((c) => `<option value="${c.nombre}">${c.region}</option>`).join(''); });
  el.querySelector<HTMLInputElement>('.zeb-archivo')!.onchange = (ev) => { const f = (ev.target as HTMLInputElement).files?.[0]; if (f) abrirArchivo(data, f, aviso, el.querySelector<HTMLInputElement>('.zeb-comuna')!.value || null).catch(fallo); };
  return { lista, aviso, fallo };
}

// ---------------- Desde el mapa principal: edificio seleccionado → oportunidades → BIM 3D ----------------
import type { Map as MLMap } from 'maplibre-gl';
import type { EdificioSel } from '../../edificio_sel';
import { borrarIfcLocal, guardarIfcLocal, leerIfcLocal } from './ifc_local';
import { volumetria } from './volumetria';
import { mostrarCarga } from './carga';
import { TEMA } from './tema';
import { CSS_OP, carasDe, evaluar, orientaciones, tarjetaHTML, type DatosEdificio, type Variante } from './oportunidades';

export interface Vinculo { edificio_id: string; zeb: string; tipo: 'especifico' | 'bloque_tipo'; nota: string }
// BIM 06-12: vínculos se leen una vez por sesión (antes un fetch en serie en cada apertura, ~1 s en producción)
let vincP: Promise<Vinculo[]> | null = null;
const vinculos = (data: Data) => (vincP ??= fetch(data('zeb/vinculos.json')).then((r) => (r.ok ? r.json() : {})).then((j: any) => (j.vinculos ?? []) as Vinculo[]).catch(() => { vincP = null; return []; }));
export async function vinculoDe(data: Data, id: string): Promise<{ v: Vinculo; e: EdificioIdx } | null> {
  const v = (await vinculos(data)).find((x: Vinculo) => x.edificio_id === id); if (!v) return null;
  const e = (await edificios(data)).find((x) => x.id === v.zeb); return e ? { v, e } : null;
}
const escH = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Insumos del edificio desde el mapa: área de techo (huella), vecinos con altura para sombras, contexto LST/NDVI (asíncrono). */
export function datosEdificio(ed: EdificioSel, map: MLMap | null): DatosEdificio {
  let vecinos: number | null = null;
  const L = map?.getLayer('edificios') as any;
  if (map && L) { vecinos = 0; const seen = new Set<string>();
    for (const f of map.querySourceFeatures(L.source, { sourceLayer: L.sourceLayer })) {
      if (!(Number((f.properties as any)?.height) > 0) || f.geometry.type !== 'Polygon') continue;
      const c = (f.geometry as any).coordinates[0][0], k = `${c[0].toFixed(6)},${c[1].toFixed(6)}`; if (seen.has(k)) continue; seen.add(k);
      const dx = (c[0] - ed.centro[0]) * 93000, dy = (c[1] - ed.centro[1]) * 111000, d = Math.hypot(dx, dy); if (d > 5 && d < 60) vecinos++; } }
  return { ed, caras: [], areaTecho: ed.area_m2, areaTechoFuente: 'aproximación desde la huella del mapa (cubierta plana supuesta)', pendienteTecho: 0, vecinosConAltura: vecinos, insumos: {} };
}

/** Abre el visor antes/después del edificio: con IFC vinculado al inmueble, ese modelo; si no, la volumetría «Modelo aproximado del mapa». */
export async function abrirEnBim(data: Data, ed: EdificioSel, variante: Variante | null, map: MLMap | null, aviso: Aviso = () => {}, alCerrar?: () => void): Promise<VisorZeb> {
  // BIM 06-12: progreso real en pantalla (antes solo un aviso efímero, y un fallo de red dejaba al usuario esperando sin saber)
  const carga = mostrarCarga('Abriendo el edificio en BIM 3D'); let k = 0;
  const avisoP: Aviso = (t) => { if (t) carga.paso(t, Math.min(0.9, 0.25 + 0.2 * k++)); };
  carga.paso('Preparando el motor 3D y los materiales…', 0.12);
  try { const v = await abrirEnBimInterno(data, ed, variante, map, avisoP, alCerrar); carga.cerrar(); return v; }
  catch (e: any) { carga.error(`No se pudo abrir el visor: ${e?.message ?? e}`, () => { abrirEnBim(data, ed, variante, map, aviso, alCerrar).catch(() => {}); }); throw e; }
}
async function abrirEnBimInterno(data: Data, ed: EdificioSel, variante: Variante | null, map: MLMap | null, aviso: Aviso, alCerrar?: () => void): Promise<VisorZeb> {
  // en paralelo: catálogo, vínculo, IFC local y volumetría (antes en serie)
  const [cat, local, vin, volP] = await Promise.all([catalogo(data), leerIfcLocal(ed.id), vinculoDe(data, ed.id), Promise.resolve(volumetria(ed).catch(() => null))]);
  const datos = datosEdificio(ed, map);
  const v: Variante = variante ?? { medida: 'paneles' };
  const reabrir = (nv: Variante) => abrirEnBim(data, ed, nv, map, aviso, alCerrar).catch((e) => aviso(`No se pudo abrir el visor: ${e?.message ?? e}`));
  // cargar un IFC para este edificio: se guarda en este navegador con el ID del edificio y se reabre el mismo visor sobre él
  const alCargarIfc = async (f: File) => {
    try { aviso(`Guardando ${f.name} para este edificio…`); await guardarIfcLocal(ed.id, f); }
    catch (e: any) { aviso(`No se pudo guardar en el navegador (${e?.message ?? e}); se abre solo en esta sesión`); }
    reabrir(v);
  };
  const conTecho = (malla: MallaIfc, fuente: string) => {
    const techos = malla.anclajes?.techos ?? []; datos.areaTecho = techos.reduce((s, t) => s + t.area_m2, 0) || datos.areaTecho;
    datos.areaTechoFuente = techos.length ? fuente : datos.areaTechoFuente; datos.pendienteTecho = Math.max(0, ...techos.map((t) => t.pendiente_grados));
  };
  if (local) {
    const { malla, res } = await resultadoNavegador(cat, local.buf, local.nombre, aviso); conTecho(malla, 'caras superiores de la cubierta del IFC cargado');
    res.nombre = local.nombre;
    const etiqueta = `IFC cargado por ti · ${local.nombre} · guardado en este navegador el ${new Date(local.fecha).toLocaleDateString('es-CL')}`;
    return abrirVisor(malla, res, cat, { etiqueta, alCerrar, oportunidad: { variante: v, datos, alCargarIfc,
      alQuitarIfc: async () => { await borrarIfcLocal(ed.id); reabrir(v); } } });
  }
  if (vin) {
    aviso(`Cargando el IFC vinculado (${vin.e.nombre})…`);
    const [res, buf] = await Promise.all([fetch(data(vin.e.resultado)).then((r) => r.json() as Promise<Resultado>), fetch(data(vin.e.ifc)).then((r) => r.arrayBuffer())]);
    const malla = await mallaIfc(buf, vin.e.id + '.ifc'); res.origen_calculo = 'python'; aviso('');
    conTecho(malla, 'caras superiores de la cubierta del IFC');
    const etiqueta = `IFC vinculado a este edificio${vin.v.tipo === 'bloque_tipo' ? ' (bloque tipo, correspondencia declarada)' : ''}`;
    return abrirVisor(malla, res, cat, { etiqueta, alCerrar, ...(variante ? { oportunidad: { variante: v, datos, alCargarIfc } } : {}) });
  }
  aviso('Armando el modelo aproximado del mapa…');
  const { malla, res, aMarco } = volP ?? (await volumetria(ed)); aviso('');
  // vecinos del mapa (≤ 120 m) en el marco del modelo aproximado: se ven translúcidos y sombrean la cubierta (paneles)
  const vecinos: { anillo: [number, number][]; h: number }[] = [], L = map?.getLayer('edificios') as any, vistos = new Set<string>();
  for (const f of map && L ? map.querySourceFeatures(L.source, { sourceLayer: L.sourceLayer }) : []) {
    const h = Number((f.properties as any)?.height); if (!(h > 0) || f.geometry.type !== 'Polygon') continue;
    const ring = (f.geometry as any).coordinates[0] as number[][], k = ring[0].join(','); if (vistos.has(k)) continue; vistos.add(k);
    const loc = ring.slice(0, -1).map(aMarco), cx = loc.reduce((s, q) => s + q[0], 0) / loc.length, cz = loc.reduce((s, q) => s + q[1], 0) / loc.length, d = Math.hypot(cx, cz);
    if (d > 120 || d < Math.sqrt(ed.area_m2) * 0.5) continue; vecinos.push({ anillo: loc, h });
  }
  const etiqueta = `Modelo aproximado del mapa · altura ${ed.altura_m == null ? 'supuesta (9 m)' : ed.alturaEstimada ? 'estimada' : 'medida'} · cubierta plana estimada`;
  return abrirVisor(malla, res, cat, { etiqueta, alCerrar, entorno: { vecinos, rot: 0 }, oportunidad: { variante: v, datos, alCargarIfc } });
}

/** Panel «Probar oportunidades»: las cuatro oportunidades del edificio, con su estado y el paso a «Ver en BIM 3D». */
export async function abrirOportunidades(data: Data, ed: EdificioSel, map: MLMap | null, alVer: (v: Variante) => void, alCerrar?: () => void) {
  const cat = await catalogo(data), datos = datosEdificio(ed, map);
  const { malla: _m, lados } = await volumetria(ed);
  datos.caras = carasDe(lados.map((l) => ({ guid: l.guid, normal: [Math.sin((l.azimut * Math.PI) / 180), 0, -Math.cos((l.azimut * Math.PI) / 180)], ancho: l.largo, alto: l.alto })));
  const os = orientaciones(datos.caras); const v: Variante = { medida: 'trepadoras', orient: os[0] };
  if (!document.getElementById('zeb-op-css')) { const s = document.createElement('style'); s.id = 'zeb-op-css'; s.textContent = CSS_OP +
    `#zeb-op{position:fixed;top:0;right:0;bottom:0;width:min(440px,100vw);z-index:1900;background:#fff;color:#202124;font:14px/1.45 Inter,system-ui,sans-serif;overflow:auto;padding:16px;border-left:1px solid #e8eaed;box-shadow:0 2px 8px rgba(60,64,67,.3)}
     #zeb-op h2{font-size:15px;margin:0 0 4px}#zeb-op small{color:#5f6368}#zeb-op select{background:#fff;color:#202124;border:1px solid #80868b;border-radius:8px;padding:4px}`; document.head.appendChild(s); }
  if (!document.getElementById('zeb-tema-op')) { const s = document.createElement('style'); s.id = 'zeb-tema-op'; s.textContent = TEMA; document.head.appendChild(s); }
  document.getElementById('zeb-op')?.remove();
  const el = document.createElement('aside'); el.id = 'zeb-op'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Probar oportunidades'); document.body.appendChild(el);
  let entorno = '<small>Contexto de calor y verde del entorno: cargando (Landsat LST, Sentinel NDVI)…</small>';
  const cerrar = () => { el.remove(); document.removeEventListener('keydown', tecla); alCerrar?.(); };
  const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.getElementById('zeb-visor')) cerrar(); };
  document.addEventListener('keydown', tecla);
  const pintar = () => {
    el.innerHTML = `<div style="display:flex;justify-content:space-between;gap:8px"><h2>Probar oportunidades</h2><button class="zb" id="op-cerrar" aria-label="Cerrar oportunidades">Cerrar ✕</button></div>
      <p><small>Fuente: ${escH(String(ed.fuente).replace(/_buildings$/, '').replace(/_/g, ' ').replace(/^./, (c: string) => c.toUpperCase()))}<br>
        ${Math.round(ed.area_m2).toLocaleString('es-CL')} m² de planta · altura ${ed.altura_m != null ? Math.round(ed.altura_m) + ' m' : 'sin dato'} (${escH(ed.alturaFuente)}, confianza ${ed.confianza})
        ${ed.contiene ? '' : `<br><b style="color:#b06000">Edificio más cercano al clic (a ${ed.distancia_m} m): confirma en el mapa que es el que quieres evaluar.</b>`}</small></p>
      <p><small>Evaluación preliminar desde la geometría y los datos públicos. Base de comparación: seguir usando y manteniendo el edificio desde hoy.</small></p>
      <label>Lado a estudiar <select id="op-lado">${os.map((o) => `<option value="${o}" ${o === v.orient ? 'selected' : ''}>${o} · ${Math.round(datos.caras.filter((c) => c.orient === o).reduce((s, c) => s + c.ancho * c.alto, 0))} m²</option>`).join('')}</select></label>
      ${evaluar(datos, cat, v).map((e) => tarjetaHTML(e, escH, { boton: true })).join('')}
      <div class="op">${entorno}</div>
      <p><button class="zb" id="op-bim">Abrir en BIM 3D</button></p>`;
    el.querySelector<HTMLButtonElement>('#op-cerrar')!.onclick = cerrar;
    el.querySelector<HTMLSelectElement>('#op-lado')!.onchange = (e) => { v.orient = (e.target as HTMLSelectElement).value; pintar(); };
    el.querySelectorAll<HTMLButtonElement>('[data-ver]').forEach((b) => (b.onclick = () => alVer({ medida: b.dataset.ver as any, orient: v.orient })));
    el.querySelector<HTMLButtonElement>('#op-bim')!.onclick = () => alVer({ medida: 'paneles', orient: v.orient });
  };
  pintar(); el.querySelector<HTMLElement>('#op-cerrar')?.focus();
  import('../neteo/escena_viva').then(async (m) => {
    const r = await Promise.race([m.escenaDesdeSeleccion(map, { tipo: 'edificio', lonlat: ed.centro }, 'optimizar'), new Promise<null>((ok) => setTimeout(() => ok(null), 25000))]);
    const items = (r?.cobertura ?? []).filter((c: any) => /LST|NDVI|copa|verde/i.test(c.dato));
    entorno = items.length ? `<b>Contexto del entorno</b> <small>(Landsat 30 m y Sentinel-2 10 m: entorno, no la fachada)</small><ul class="res">${items.map((c: any) => `<li><b>${escH(c.dato)}</b> ${escH(c.estado)}: ${escH(c.detalle)}</li>`).join('')}</ul>`
      : '<small>Contexto del entorno: no disponible para este punto (fuera de las imágenes del Gran Santiago o sin datos).</small>';
    if (document.body.contains(el)) pintar();
  }).catch(() => { entorno = '<small>Contexto del entorno: no disponible.</small>'; if (document.body.contains(el)) pintar(); });
  return { cerrar };
}
