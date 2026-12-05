// Banco de pruebas aislado del módulo (el núcleo aún no monta src/sim/*). No forma parte del visor.
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Protocol } from 'pmtiles';
import { baseStyle } from '../../basemap';
import { ESTRATOS, type Contexto, type Seleccion } from '../contrato';
import * as turf from '../../geo';
import mod from './index';

maplibregl.addProtocol('pmtiles', new Protocol().tile);
const q = new URLSearchParams(location.search);
const map = new maplibregl.Map({ container: 'map', style: baseStyle(), center: [-70.62, -33.45], zoom: 11.2, pitch: 55, bearing: -20, maxPitch: 85,
  canvasContextAttributes: { antialias: true } } as any);
(window as any).__visor = { map };
const panelEl = document.getElementById('panel')!;
let variante: 'A' | 'B' = 'A';
const ctx: Contexto = {
  map, data: (r) => `/data/${r}`, escenario: () => ({ fecha: new Date(), anio: 2026, variante }), alCambiarEscenario: () => {},
  panel: () => panelEl,
};
const col = Object.fromEntries(ESTRATOS.map((e) => [e.id, e.color]));
async function seleccionar(sel: Seleccion) {
  const l = await mod.leer(ctx, sel);
  document.getElementById('lecturas')!.innerHTML = l.map((x) => `<div class="lect" style="--c:${col[x.estrato]}"><b>${x.etiqueta}</b>: ${typeof x.valor === 'number' ? x.valor.toLocaleString('es-CL') : x.valor} ${x.unidad ?? ''}
    <div class="note">${x.confianza} · ${x.fuente}${x.detalle ? ' · ' + x.detalle : ''}</div></div>`).join('');
  await mod.panel?.(ctx, sel, panelEl);
}
const SITIO: [number, number] = [-70.6075, -33.4245]; // Providencia (cerca de Av. Providencia / Pedro de Valdivia)
function proyecto(v: 'A' | 'B'): Seleccion {
  const pisos = v === 'A' ? 24 : 8;
  const poly = turf.polygon([[[-70.6079, -33.4247], [-70.6074, -33.4247], [-70.6074, -33.4243], [-70.6079, -33.4243], [-70.6079, -33.4247]]]);
  return { tipo: 'proyecto', punto: SITIO, cut: '13123', proyecto: { poligono: poly, altura: pisos * 3, pisos, uso: 'residencial', variante: v } };
}
async function accion(a: string) {
  if (a === 'off') return mod.activar(ctx, false);
  mod.activar(ctx, true);
  if (a === 'comuna') { await seleccionar({ tipo: 'zona', punto: [-70.6506, -33.4378], cut: '13101' }); map.easeTo({ center: [-70.66, -33.47], zoom: 10.6, pitch: 58, bearing: -15, duration: 800 }); }
  if (a === 'zona') { const z = turf.circle([-70.61, -33.425], 1.2); await seleccionar({ tipo: 'zona', punto: [-70.61, -33.425], zona: z }); map.easeTo({ center: [-70.63, -33.45], zoom: 11, pitch: 60, duration: 800 }); }
  if (a === 'A' || a === 'B') {
    if (a === 'B' && !q.has('soloB')) { variante = 'A'; await mod.leer(ctx, proyecto('A')); }
    variante = a; await seleccionar(proyecto(a));
    map.easeTo({ center: [-70.6045, -33.4255], zoom: 15.6, pitch: 66, bearing: -35, duration: 800 });
  }
}
map.on('load', async () => {
  for (const id of ['anchor-data', 'anchor-buildings', 'anchor-overlay']) if (!map.getLayer(id)) map.addLayer({ id, type: 'background', layout: { visibility: 'none' }, paint: {} } as any);
  await mod.init(ctx);
  document.querySelectorAll('button[data-a]').forEach((b) => b.addEventListener('click', () => accion((b as HTMLElement).dataset.a!)));
  if (q.get('a')) await accion(q.get('a')!);
  (window as any).__visor.ready = true;
});
