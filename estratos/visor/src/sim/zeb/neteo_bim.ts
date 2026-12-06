// BIM 06-12 · «Ver en BIM 3D» del resultado de Optimizar de NETEO. Un solo producto: NETEO decide QUÉ cambiar (motor, objetivos y
// restricciones) y este visor lo muestra en BIM 3D realista con el cálculo de zeb (carbono incorporado de cada medida, inversión,
// carbono a 30 años) como parte del mismo resultado.
//  - Geometría: el edificio foco de la escena resultante (huella × altura, o los niveles escalonados si el motor cambió el volumen).
//  - Después: techos, fachadas y plantas con los MISMOS constructores de NETEO (fachadas.ts, vegetacion.ts), no una copia.
//  - Cifras: arriba las del motor de NETEO (alternativa elegida); debajo, las de zeb para las medidas equivalentes (paneles,
//    techo verde, enredaderas), con su carbono incorporado A1-A3. Si hay un IFC vinculado al edificio, abre ese modelo con su plan.
import type { EscenaNeteo, EdificioNeteo, P } from '../neteo/motor/tipos';
import type { EdificioSel } from '../../edificio_sel';
import { mostrarCarga } from './carga';
import { catalogo, datosEdificio } from './flujo';
import { abrirVisor, type VisorZeb } from './visor3d';
import { volumetria } from './volumetria';
import type { Variante } from './oportunidades';

type Data = (r: string) => string;
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const num = (x: number, d = 0) => x.toLocaleString('es-CL', { maximumFractionDigits: d });

/** Edificio foco de la escena: el marcado `foco`, si no el intervenido de mayor huella. */
export function edificioFoco(esc: EscenaNeteo): EdificioNeteo | null {
  return esc.edificios.find((e) => e.foco) ?? [...esc.edificios].filter((e) => e.intervenciones?.length).sort((a, b) => b.area_m2 - a.area_m2)[0] ?? null;
}

/** Variante de zeb equivalente a lo que hizo el motor en el edificio (para que zeb calcule su carbono incorporado y su inversión). */
export function varianteDe(e: EdificioNeteo): Variante {
  const iv = e.intervenciones ?? [];
  const techo = iv.find((x) => x.elemento === 'techo')?.tipo ?? e.techo?.tipo ?? '';
  const fach = iv.some((x) => x.elemento === 'fachada');
  const t = /solar|pv|fv|bio/i.test(techo) ? 'paneles' : /verde|sedum|jard/i.test(techo) ? 'verde' : null;
  return { medida: (t ?? (fach ? 'trepadoras' : 'paneles')) as any, techo: t as any, fachada: fach } as Variante;
}

/** Huella local (x este, y norte) → EdificioSel sintético en lon/lat alrededor del origen de la escena (volumetria lo vuelve a metros). */
function selDe(escena: EscenaNeteo, e: EdificioNeteo): EdificioSel {
  const [lon0, lat0] = escena.origen.lonlat ?? [-70.65, -33.44];
  const kx = 111320 * Math.cos((lat0 * Math.PI) / 180), ky = 110540;
  const anillo = e.huella[0].map(([x, y]) => [lon0 + x / kx, lat0 + y / ky]);
  if (anillo.length && (anillo[0][0] !== anillo[anillo.length - 1][0] || anillo[0][1] !== anillo[anillo.length - 1][1])) anillo.push(anillo[0]);
  const cx = anillo.reduce((s, p) => s + p[0], 0) / anillo.length, cy = anillo.reduce((s, p) => s + p[1], 0) / anillo.length;
  return { id: e.id, idEstable: !e.id.startsWith('geo:'), fuente: 'escena de NETEO (Optimizar)', confianza: 'B' as any, geom: { type: 'Polygon', coordinates: [anillo] } as any,
    centro: [cx, cy], area_m2: e.area_m2, altura_m: e.altura_m, alturaFuente: e.altura_fuente ?? 'escena NETEO', alturaEstimada: false, pisos: e.pisos ?? null,
    contiene: true, distancia_m: 0, props: { class: e.uso ?? e.clase ?? '' } };
}

const METRS: [string, string, (v: number) => string][] = [
  ['carbono.neto_30a_t', 'Carbono a 30 años', (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${num(Math.abs(v), 1)} t`],
  ['costo.capex_uf', 'Inversión', (v) => `${num(v)} UF`],
  ['energia.pv_kwh_anio', 'Energía solar', (v) => `${num(v)} kWh/año`],
  ['carbono.incorporado_t', 'Carbono incorporado', (v) => `${num(v, 1)} t`],
];
function bloqueNeteo(fin: any, e: EdificioNeteo, alternativa: string): string {
  const m = fin?.metricas?.metricas ?? fin?.ev?.metricas ?? {};
  const tiles = METRS.filter(([id]) => m[id] && Number.isFinite(m[id].delta?.central ?? m[id].propuesta?.central)).slice(0, 3).map(([id, n, f]) => {
    const d = id === 'costo.capex_uf' || id === 'energia.pv_kwh_anio' ? m[id].propuesta.central : m[id].delta.central;
    const cl = id.startsWith('carbono') ? (d < 0 ? 'neg' : d > 0 ? 'pos' : '') : '';
    return `<div class="kpi${id === 'carbono.neto_30a_t' ? ' hero' : ''}"><small>${n}${id.startsWith('carbono') ? ' (cambio)' : ''}</small><b class="${cl}">${f(d)}</b><small>motor NETEO · ${esc(m[id].confianza ?? '')}</small></div>`;
  });
  const iv = (e.intervenciones ?? []).map((x) => `${x.elemento}: ${String(x.tipo).replace(/_/g, ' ')}`);
  return `<div class="neteo"><h3 style="margin:0 0 6px">Resultado de Optimizar · ${esc(alternativa)}</h3>
    ${tiles.length ? `<div class="kpis">${tiles.join('')}</div>` : ''}
    <details><summary><small>Qué cambió el motor en este edificio (${iv.length})</small></summary><ul>${[...new Set(iv)].map((x) => `<li>${esc(x)}</li>`).join('')}${e.volumen ? `<li>volumen: ${esc(e.volumen.tipo.replace(/_/g, ' '))}, ${num(e.volumen.terraza_m2)} m² de terrazas</li>` : ''}</ul></details>
    <p style="margin:8px 0 0"><small>Cifras del motor para toda la propuesta. Debajo, zeb calcula solo este edificio con su catálogo de materiales (carbono incorporado A1-A3, inversión en CLP y balance a 30 años): por eso las cifras no coinciden.</small></p></div>`;
}

export async function abrirResultadoNeteo(data: Data, a: { escena: EscenaNeteo; fin: any; alternativa?: string; map?: any; alCerrar?: () => void }): Promise<VisorZeb> {
  const carga = mostrarCarga('Abriendo el resultado en BIM 3D');
  try {
    const e = edificioFoco(a.escena); if (!e) throw new Error('la propuesta no tiene un edificio intervenido');
    carga.paso('Leyendo el edificio de la propuesta…', 0.2);
    const ed = selDe(a.escena, e);
    const [cat, vol] = await Promise.all([catalogo(data), volumetria(ed)]);
    carga.paso('Armando materiales, luz y vegetación…', 0.6);
    const datos = datosEdificio(ed, a.map ?? null);
    const variante = varianteDe(e);
    // marco del visor: volumetria centra la huella (x, −y) en su caja; aMundo lleva metros locales de la escena a ese marco
    const xs = e.huella[0].map((p) => p[0]), ys = e.huella[0].map((p) => -p[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...ys) + Math.max(...ys)) / 2;
    const aMundo = (x: number, y: number): [number, number, number] => [x - cx, 0, -y - cz];
    const veg = (a.escena.vegetacion ?? []).filter((v) => { const [x, y] = v.pos; return xs.some(() => true) && x > Math.min(...xs) - 25 && x < Math.max(...xs) + 25 && -y > Math.min(...ys) - 25 && -y < Math.max(...ys) + 25; });
    const sub: EscenaNeteo = { ...a.escena, edificios: [{ ...e, foco: true }], vegetacion: veg, superficies: [], calles: [], obras_acceso: [], rutas_accesibles: [], __sinDespegue: true } as unknown as EscenaNeteo;
    // BIMF 06-12: el «Antes» usa la malla fotorrealista anclada en el centro de la caja de la huella (mismo marco que aMundo)
    const [lon0, lat0] = a.escena.origen.lonlat ?? [-70.65, -33.44];
    const fotorreal = { lonlat: [lon0 + cx / (111320 * Math.cos((lat0 * Math.PI) / 180)), lat0 - cz / 110540] as [number, number], margen: 15 };
    const v = await abrirVisor(vol.malla, vol.res, cat, { fotorreal,
      etiqueta: `Alternativa: ${String(a.alternativa ?? a.fin?.etiqueta ?? 'elegida').replace(/_/g, ' ')}`, alCerrar: a.alCerrar, neteo: bloqueNeteo(a.fin, e, a.alternativa ?? a.fin?.etiqueta ?? 'alternativa elegida'),
      oportunidad: { variante, datos, sinGeometria: true },
      // INM: si la alternativa actúa en el techo (FV, biosolar, verde, equipos) la cámara mira desde más arriba para ver las hileras
      elevacion: (e.techo?.tipo && e.techo.tipo !== 'plano') || ((e.intervenciones ?? []) as any[]).some((x) => /^(en_fv_techo|techo_|en_bomba_calor|en_clima_vrf|en_solar_termico)/.test(String(x.plan_id ?? ''))) ? 0.95 : 0.5,
      alAmbiente: (_amb, escenas) => {
        // después = constructores de NETEO (techos, fachadas, jardineras y plantas), mismo look que el mapa y la inmersión
        import('../neteo/fachadas').then(async (F) => {
          const THREE = await (await import('../../inmersion/motor')).cargarThree();
          const V = await import('../neteo/vegetacion');
          // la piel nueva sale solo con envolvente (fachadas.ts, tienePielNueva); los equipos del plan (bomba de calor, colectores…) de intervenciones3d
          const I = await import('../neteo/intervenciones3d');
          for (const ins of [F.instancias(THREE, sub, aMundo, { fantasmas: false }), V.instancias(THREE, sub, aMundo, { sombras: false }), I.instancias(THREE, sub, aMundo as any)]) {
            ins.ponerVariante('B'); ins.ponerT(1e5); ins.ponerRealce?.(0);
            for (const o of ins.objetos) { o.traverse?.((q: any) => { if (q.isMesh || q.isInstancedMesh) { q.castShadow = true; q.receiveShadow = true; } }); escenas[1].add(o); }
          }
          // volumen nuevo (terrazas o podio escalonado): reemplaza la caja en el después
          if (e.volumen?.niveles?.length) {
            const g = new THREE.Group(); const mat = new THREE.MeshStandardMaterial({ color: 0xe2ddd2, roughness: 0.9 });
            for (const n of e.volumen.niveles) {
              const sh = new THREE.Shape(n.huella.map(([x, y]: P) => { const w = aMundo(x, y); return new THREE.Vector2(w[0], -w[2]); }));
              const geo = new THREE.ExtrudeGeometry(sh, { depth: n.z1 - n.z0, bevelEnabled: false }); geo.rotateX(-Math.PI / 2); geo.translate(0, n.z0, 0);
              const me = new THREE.Mesh(geo, mat); me.castShadow = me.receiveShadow = true; g.add(me);
            }
            escenas[1].traverse((o: any) => { if (o.userData?.malla !== undefined) o.visible = false; }); escenas[1].add(g);
          }
          (window as any).__zebPedir?.();
        }).catch((err) => console.warn('[bim] constructores de NETEO', err));
      },
    });
    carga.cerrar(); return v;
  } catch (err: any) { carga.error(`No se pudo abrir el resultado en BIM 3D: ${err?.message ?? err}`); throw err; }
}
