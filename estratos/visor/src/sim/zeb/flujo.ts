// Zero Extra Budget · carga de un edificio precalculado (data/zeb/<id>/) o de un IFC subido, y apertura del visor antes/después.
import { mallaIfc } from '../neteo/ifc/malla';
import { cantidades, escenarios, type Catalogo, type Resultado } from './calculo';
import { cubicarEnNavegador } from './cubicar';
import { abrirVisor, type VisorZeb } from './visor3d';

export interface EdificioIdx { id: string; nombre: string; ubicacion?: string | null; licencia?: string | null; origen?: string | null; ifc: string; resultado: string; elementos: number }
type Data = (r: string) => string;
type Aviso = (txt: string) => void;

let catP: Promise<Catalogo> | null = null;
export const catalogo = (data: Data) => (catP ??= fetch(data('zeb/catalogo.json')).then((r) => { if (!r.ok) throw new Error('falta data/zeb/catalogo.json'); return r.json(); }));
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
  aviso('');
  return abrirVisor(malla, res, cat, { ctx });
}

/** IFC subido en vivo: geometría, cubicación y escenarios en el navegador (versión simple). */
export async function abrirArchivo(data: Data, f: File, aviso: Aviso = () => {}): Promise<VisorZeb> {
  const cat = await catalogo(data);
  aviso(`Leyendo ${f.name}…`);
  const buf = await f.arrayBuffer();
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
  return abrirVisor(malla, res, cat);
}

/** Lista de edificios y selector de archivo, en cualquier contenedor (panel del visor o página de demo). */
export async function montarSelector(el: HTMLElement, data: Data) {
  const lista = await edificios(data);
  el.innerHTML = `
    <p style="margin:0 0 8px">Mismo proyecto, mismo presupuesto, menos carbono: abre un edificio en BIM y compáralo antes y después.</p>
    <div class="zeb-lista">${lista.map((e) => `<button class="zeb-abrir" data-id="${e.id}" style="display:block;width:100%;text-align:left;margin:4px 0;padding:8px">
      <b>${e.nombre}</b><br><small>${e.elementos} elementos${e.ubicacion ? ' · ' + e.ubicacion : ''}${e.licencia ? ' · ' + e.licencia : ''}</small></button>`).join('') || '<small>No hay edificios procesados (scripts/zeb/procesar.py).</small>'}</div>
    <label style="display:block;margin-top:10px">Subir un IFC propio (se calcula en el navegador):<br><input type="file" accept=".ifc" class="zeb-archivo"></label>
    <p class="zeb-estado" role="status" aria-live="polite" style="min-height:1.4em;color:#8b949e"></p>`;
  const estado = el.querySelector<HTMLElement>('.zeb-estado')!;
  const aviso = (t: string) => (estado.textContent = t);
  const fallo = (e: unknown) => { console.error('[zeb]', e); aviso(`No se pudo abrir: ${(e as any)?.message ?? e}`); };
  el.querySelectorAll<HTMLButtonElement>('.zeb-abrir').forEach((b) => (b.onclick = () => abrirEdificio(data, lista.find((x) => x.id === b.dataset.id)!, aviso).catch(fallo)));
  el.querySelector<HTMLInputElement>('.zeb-archivo')!.onchange = (ev) => { const f = (ev.target as HTMLInputElement).files?.[0]; if (f) abrirArchivo(data, f, aviso).catch(fallo); };
  return { lista, aviso, fallo };
}
