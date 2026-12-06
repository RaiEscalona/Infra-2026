// Zero Extra Budget · «Ubicar proyecto»: primer paso para evaluar una obra nueva. Se marca el terreno en el mapa, se elige el proyecto
// (precalculado o IFC propio), se gira y se ve su huella extruida dentro de la cuadra; luego se abre el visor antes/después con los
// edificios vecinos (sombras), la comuna del punto (normativa, incentivos) y el sol del lugar.
import type { Map as MLMap, GeoJSONSource } from 'maplibre-gl';
import { mallaIfc, type MallaIfc } from '../neteo/ifc/malla';
import { abrirVisor } from './visor3d';
import { catalogo, edificios, resultadoNavegador, type EdificioIdx } from './flujo';
import { alertasNormativas, ubicacionDe } from './normativa';
import type { Resultado } from './calculo';

type Data = (r: string) => string;
const KX = (lat: number) => 111320 * Math.cos((lat * Math.PI) / 180), KY = 110540;
/** Marco del proyecto (x este, z sur, en metros, girado rot° horario) ↔ lon/lat alrededor del punto elegido. */
const aLonLat = (p: [number, number], rot: number, [x, z]: [number, number]): [number, number] => {
  const d = Math.hypot(x, z), b = Math.atan2(x, -z) + (rot * Math.PI) / 180;
  return [p[0] + (d * Math.sin(b)) / KX(p[1]), p[1] + (d * Math.cos(b)) / KY];
};
const aModelo = (p: [number, number], rot: number, [lon, lat]: number[]): [number, number] => {
  const x = (lon - p[0]) * KX(p[1]), n = (lat - p[1]) * KY, d = Math.hypot(x, n), b = Math.atan2(x, n) - (rot * Math.PI) / 180;
  return [d * Math.sin(b), -d * Math.cos(b)];
};

export async function abrirUbicar(map: MLMap, data: Data, punto: [number, number]) {
  document.getElementById('zeb-ubicar')?.remove();
  const lista = await edificios(data);
  const el = document.createElement('aside'); el.id = 'zeb-ubicar'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Ubicar proyecto nuevo');
  el.style.cssText = 'position:fixed;top:70px;right:12px;z-index:1900;width:min(360px,94vw);background:#0d1117;color:#e6edf3;border:1px solid #30363d;border-radius:10px;padding:12px 14px;font:13px/1.45 system-ui,sans-serif;box-shadow:0 8px 24px #0008';
  el.innerHTML = `<div style="display:flex;justify-content:space-between"><b>Ubicar proyecto nuevo</b><button id="ub-x" aria-label="Cerrar" style="background:none;border:0;color:inherit;cursor:pointer">✕</button></div>
    <p style="margin:4px 0;color:#8b949e">Terreno en ${punto[1].toFixed(5)}, ${punto[0].toFixed(5)}. Elige el proyecto, gíralo y míralo dentro de su cuadra.</p>
    <label>Proyecto <select id="ub-p" style="width:100%;margin:4px 0;background:#161b22;color:inherit;border:1px solid #30363d;border-radius:6px;padding:5px"><option value="">— elige —</option>${lista.map((e) => `<option value="${e.id}">${e.nombre}</option>`).join('')}<option value="__ifc">Subir un IFC…</option></select></label>
    <input id="ub-f" type="file" accept=".ifc" style="display:none">
    <label style="display:block;margin-top:6px">Giro: <b id="ub-rt">0°</b> <small>(desde el norte, sentido horario)</small><input id="ub-r" type="range" min="0" max="355" step="5" value="0" style="width:100%"></label>
    <p id="ub-e" role="status" style="min-height:1.3em;color:#8b949e;margin:4px 0"></p>
    <button id="ub-ver" disabled style="width:100%;padding:8px;border-radius:8px;border:1px solid #2f81f7;background:#1f6feb;color:#fff;cursor:pointer;font:inherit">Ver en 3D con su entorno</button>`;
  document.body.appendChild(el);
  const $ = <T extends HTMLElement>(s: string) => el.querySelector<T>(s)!;
  const est = (t: string) => ($('#ub-e').textContent = t);
  let sel: { malla: MallaIfc; res: Resultado; ctx?: any; buf: ArrayBuffer; nombre: string } | null = null, rot = 0;
  // vista previa: huella del proyecto extruida a su altura, en la posición y el giro elegidos
  const SRC = 'zeb-ubicar';
  if (!map.getSource(SRC)) {
    map.addSource(SRC, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: SRC, type: 'fill-extrusion', source: SRC, paint: { 'fill-extrusion-color': '#2f81f7', 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': 0.85 } });
  }
  const previa = () => {
    const h = sel ? sel.malla.caja.max[1] - Math.max(0, sel.malla.caja.min[1]) : 0, hu = (sel?.malla.anclajes as any)?.huella as [number, number][] | undefined;
    const anillo = hu?.length ? hu : sel ? [[sel.malla.caja.min[0], sel.malla.caja.min[2]], [sel.malla.caja.max[0], sel.malla.caja.min[2]], [sel.malla.caja.max[0], sel.malla.caja.max[2]], [sel.malla.caja.min[0], sel.malla.caja.max[2]]] as [number, number][] : [];
    const ring = anillo.map((q) => aLonLat(punto, rot, q)); if (ring.length) ring.push(ring[0]);
    (map.getSource(SRC) as GeoJSONSource).setData({ type: 'FeatureCollection', features: ring.length ? [{ type: 'Feature', properties: { h }, geometry: { type: 'Polygon', coordinates: [ring] } }] : [] } as any);
  };
  const cargar = async (e: EdificioIdx | null, f?: File) => {
    $<HTMLButtonElement>('#ub-ver').disabled = true; est('Cargando el modelo…');
    try {
      if (e) {
        const [res, buf, ctx] = await Promise.all([fetch(data(e.resultado)).then((r) => r.json() as Promise<Resultado>), fetch(data(e.ifc)).then((r) => r.arrayBuffer()),
          fetch(data(`zeb/${e.id}/contexto.json`)).then((r) => (r.ok ? r.json() : undefined)).catch(() => undefined)]);
        res.origen_calculo = 'python'; sel = { malla: await mallaIfc(buf.slice(0), e.id + '.ifc'), res, ctx, buf, nombre: e.nombre };
      } else if (f) {
        const buf = await f.arrayBuffer(), { malla, res } = await resultadoNavegador(await catalogo(data), buf.slice(0), f.name, est); sel = { malla, res, buf, nombre: f.name };
      }
      previa(); est(sel ? `${sel.nombre}: ${Math.round(sel.malla.caja.max[1] - Math.max(0, sel.malla.caja.min[1]))} m de alto. Gíralo con el control.` : '');
      $<HTMLButtonElement>('#ub-ver').disabled = !sel;
    } catch (err: any) { est(`No se pudo cargar: ${err?.message ?? err}`); }
  };
  $<HTMLSelectElement>('#ub-p').onchange = (ev) => { const v = (ev.target as HTMLSelectElement).value; if (v === '__ifc') $<HTMLInputElement>('#ub-f').click(); else if (v) cargar(lista.find((x) => x.id === v)!); };
  $<HTMLInputElement>('#ub-f').onchange = () => { const f = $<HTMLInputElement>('#ub-f').files?.[0]; if (f) cargar(null, f); };
  $<HTMLInputElement>('#ub-r').oninput = () => { rot = +$<HTMLInputElement>('#ub-r').value; $('#ub-rt').textContent = `${rot}°`; previa(); };
  const cerrar = () => { el.remove(); (map.getSource(SRC) as GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: [] } as any); };
  $('#ub-x').onclick = cerrar;
  window.addEventListener('zeb-visor-cerrado', cerrar, { once: true });   // al cerrar el visor se vuelve al mapa, sin el panel
  $('#ub-ver').onclick = async () => {
    if (!sel) return; est('Leyendo el entorno…');
    // vecinos: edificios con altura de la capa del mapa a ≤ 120 m del punto (sin el lugar del proyecto)
    const L = map.getLayer('edificios') as any, vistos = new Set<string>(), vecinos: { anillo: [number, number][]; h: number }[] = [];
    const r = Math.max(sel.malla.caja.max[0] - sel.malla.caja.min[0], sel.malla.caja.max[2] - sel.malla.caja.min[2]) / 2;
    for (const f of L ? map.querySourceFeatures(L.source, { sourceLayer: L.sourceLayer }) : []) {
      const h = Number((f.properties as any)?.height ?? (f.properties as any)?.render_height); if (!(h > 0) || f.geometry.type !== 'Polygon') continue;
      const ring = (f.geometry as any).coordinates[0] as number[][], k = ring[0].join(','); if (vistos.has(k)) continue; vistos.add(k);
      const loc = ring.slice(0, -1).map((c) => aModelo(punto, rot, c)), cx = loc.reduce((s, q) => s + q[0], 0) / loc.length, cz = loc.reduce((s, q) => s + q[1], 0) / loc.length;
      const d = Math.hypot(cx, cz); if (d > 120 || d < r * 1.1) continue;   // fuera del radio o donde va el proyecto (se reemplaza)
      vecinos.push({ anillo: loc, h });
    }
    const ubicacion = await ubicacionDe({ punto: { lat: punto[1], lon: punto[0] } });
    est('');
    abrirVisor(sel.malla, sel.res, await catalogo(data), { ctx: sel.ctx, ubicacion, alertas: alertasNormativas(sel.res, ubicacion, sel.malla), entorno: { vecinos, rot }, ifc: { nombre: sel.nombre.replace(/[^\w.-]+/g, '_') + '.ifc', buf: sel.buf },
      etiqueta: `Ubicado en ${ubicacion.comuna ?? 'el mapa'} · giro ${rot}° · ${vecinos.length} edificios vecinos` });
  };
  return { cerrar };
}
