// Zero Extra Budget · cubicación en el navegador para un IFC subido en vivo (versión simple de scripts/zeb/procesar.py).
// Un Worker propio con web-ifc 0.0.81 (local en /vendor, respaldo en CDN, mismo patrón que sim/neteo/ifc) lee GUID, clase, nombre,
// piso, materiales y capas, y cantidades declaradas (IfcElementQuantity). Si el IFC no declara volumen, se mide en la malla.
import { WEB_IFC_BASE, WEB_IFC_VERSION } from '../neteo/ifc/cargar';
import type { MallaIfc } from '../neteo/ifc/malla';
import { regla, type Catalogo, type Elemento, type PartidaElemento } from './calculo';
import { medidas, triangulosElemento } from './malla_util';

interface Capa { material: string; espesor: number | null }
interface Meta { guid: string; clase: string; nombre: string | null; piso: string | null; capas: Capa[]; volumen: number | null; escala: number }

const WORKER = (base: string, local: string) => `
let api = null, W = null;
async function iniciar() {
  if (api) return;
  let b = '${local}';
  try { W = await import(b + 'web-ifc-api.js'); } catch (e) { b = '${base}'; W = await import(b + 'web-ifc-api.js'); }
  api = new W.IfcAPI(); api.SetWasmPath(b, true); await api.Init(undefined, true);
}
const v = (x) => (x && typeof x === 'object' && 'value' in x ? x.value : x);
self.onmessage = async (ev) => {
  try {
    await iniciar();
    const m = api.OpenModel(new Uint8Array(ev.data.datos), { COORDINATE_TO_ORIGIN: false });
    const L = (id) => api.GetLine(m, id, false);
    const ids = (t) => { if (t == null) return []; const r = api.GetLineIDsWithType(m, t, true), o = []; for (let i = 0; i < r.size(); i++) o.push(r.get(i)); return o; };
    let escala = 1;
    for (const pid of ids(W.IFCPROJECT)) { const ua = v(L(pid).UnitsInContext); if (!ua) continue;
      for (const ref of L(ua).Units ?? []) { const u = L(v(ref)); if (v(u.UnitType) !== 'LENGTHUNIT') continue;
        if (u.type === W.IFCSIUNIT) escala = ({ MILLI: 1e-3, CENTI: 1e-2, DECI: 1e-1, KILO: 1e3 })[v(u.Prefix)] ?? 1;
        else if (/foot|feet/i.test(v(u.Name))) escala = 0.3048; else if (/inch/i.test(v(u.Name))) escala = 0.0254; } }
    const nombreMat = (id) => (id ? v(L(id).Name) ?? '' : '');
    const capasDe = (id) => {
      const t = api.GetLineType(m, id), l = L(id);
      if (t === W.IFCMATERIALLAYERSETUSAGE) return capasDe(v(l.ForLayerSet));
      if (t === W.IFCMATERIALLAYERSET) return (l.MaterialLayers ?? []).map((r) => { const c = L(v(r)); return { material: nombreMat(v(c.Material)), espesor: +v(c.LayerThickness) || 0 }; });
      if (t === W.IFCMATERIAL) return [{ material: v(l.Name) ?? '', espesor: null }];
      if (t === W.IFCMATERIALLIST) return (l.Materials ?? []).map((r) => ({ material: nombreMat(v(r)), espesor: null }));
      if (t === W.IFCMATERIALCONSTITUENTSET) return (l.MaterialConstituents ?? []).map((r) => ({ material: nombreMat(v(L(v(r)).Material)), espesor: null }));
      if (t === W.IFCMATERIALPROFILESETUSAGE) return capasDe(v(l.ForProfileSet));
      if (t === W.IFCMATERIALPROFILESET) return (l.MaterialProfiles ?? []).map((r) => ({ material: nombreMat(v(L(v(r)).Material)), espesor: null }));
      return [];
    };
    const capas = new Map(), vol = new Map(), piso = new Map();
    for (const id of ids(W.IFCRELASSOCIATESMATERIAL)) { const r = L(id); let c = [];
      try { c = capasDe(v(r.RelatingMaterial)); } catch (e) {}
      for (const o of r.RelatedObjects ?? []) capas.set(v(o), c); }
    for (const id of ids(W.IFCRELDEFINESBYPROPERTIES)) { const r = L(id), pd = v(r.RelatingPropertyDefinition);
      if (!pd || api.GetLineType(m, pd) !== W.IFCELEMENTQUANTITY) continue;
      let best = null;
      for (const q of L(pd).Quantities ?? []) { const ql = L(v(q)); if (ql.type !== W.IFCQUANTITYVOLUME) continue;
        const n = String(v(ql.Name) ?? ''), val = +v(ql.VolumeValue); if (!(val > 0)) continue;
        if (best == null || /net/i.test(n)) best = val; }
      if (best != null) for (const o of r.RelatedObjects ?? []) vol.set(v(o), best); }
    for (const id of ids(W.IFCRELCONTAINEDINSPATIALSTRUCTURE)) { const r = L(id), n = v(L(v(r.RelatingStructure)).Name) ?? null;
      for (const o of r.RelatedElements ?? []) piso.set(v(o), n); }
    const meta = {};
    for (const [eid] of new Map([...capas, ...vol, ...piso])) {
      try { const l = L(eid); if (!l.GlobalId) continue;
        meta[eid] = { guid: v(l.GlobalId), clase: api.GetNameFromTypeCode(api.GetLineType(m, eid)), nombre: v(l.Name) ?? null,
          piso: piso.get(eid) ?? null, capas: (capas.get(eid) ?? []).map((c) => ({ material: c.material, espesor: c.espesor == null ? null : c.espesor * escala })),
          volumen: vol.get(eid) ?? null, escala }; } catch (e) {}
    }
    api.CloseModel(m);
    self.postMessage({ ok: true, meta });
  } catch (e) { self.postMessage({ ok: false, error: String(e && e.message || e) }); }
};`;

function leerMeta(datos: ArrayBuffer): Promise<Record<number, Meta>> {
  const local = new URL(`/vendor/web-ifc@${WEB_IFC_VERSION}/`, location.href).href;
  const url = URL.createObjectURL(new Blob([WORKER(WEB_IFC_BASE, local)], { type: 'text/javascript' }));
  const w = new Worker(url, { type: 'module', name: 'zeb-cubicar' });
  return new Promise((ok, ko) => {
    w.onmessage = (ev) => { w.terminate(); URL.revokeObjectURL(url); ev.data.ok ? ok(ev.data.meta) : ko(new Error(ev.data.error)); };
    w.onerror = (ev) => { w.terminate(); ko(new Error(ev.message || 'falló el Worker de cubicación')); };
    w.postMessage({ datos }, [datos]);
  });
}

const OMITIR = /IFCOPENINGELEMENT|IFCSPACE|IFCFURNISHINGELEMENT|IFCFURNITURE|IFCANNOTATION|IFCVIRTUALELEMENT/i;

/** IFC (se copia antes de pasarlo al Worker) + su malla → elementos con partidas, como `resultado.json` de procesar.py. */
export async function cubicarEnNavegador(datos: ArrayBuffer, malla: MallaIfc, cat: Catalogo): Promise<{ elementos: Elemento[]; avisos: Record<string, number> }> {
  const meta = await leerMeta(datos.slice(0));
  const porGuid = new Map(Object.values(meta).map((x) => [x.guid, x]));
  const avisos: Record<string, number> = {}; const aviso = (k: string) => (avisos[k] = (avisos[k] ?? 0) + 1);
  const elementos: Elemento[] = [];
  for (const em of malla.elementos) {
    const mt = porGuid.get(em.guid);
    const clase = (mt?.clase ?? em.ifcTipo).toUpperCase();
    if (OMITIR.test(clase)) continue;
    const { volumen: vg, dims } = medidas(triangulosElemento(malla, em).pos);
    const vol = mt?.volumen ?? vg; const fuente = mt?.volumen ? 'IfcElementQuantity' : 'geometría';
    if (!(vol > 0)) { aviso('elemento sin volumen'); continue; }
    const capas = mt?.capas?.length ? mt.capas : [{ material: '', espesor: null }];
    const espTotal = capas.reduce((s, c) => s + (c.espesor ?? 0), 0);
    const partidas: PartidaElemento[] = [];
    for (const c of capas) {
      let r = c.material ? regla(cat, c.material, clase) : null;
      if (r && r.campo === 'material' && r.partida === null) continue;
      if (!r) r = regla(cat, '', clase);
      if (!r || !r.partida) { aviso(`sin partida: ${c.material || clase}`); continue; }
      const frac = espTotal > 0 && c.espesor ? c.espesor / espTotal : 1 / capas.length;
      let cant = r.base === 'volumen' ? vol * frac : r.base === 'masa_acero' ? vol * frac * 7850 : r.base === 'area_ventana' ? dims[2] * dims[1]
        : espTotal > 0 ? vol / espTotal : dims[2] * dims[1];
      cant *= r.fraccion ?? 1;
      if (cant > 0) partidas.push({ partida: r.partida, cantidad: Math.round(cant * 1e4) / 1e4, material: c.material || null, inferido: !!r.inferido || !c.material });
    }
    elementos.push({ guid: em.guid, clase, nombre: mt?.nombre ?? null, piso: mt?.piso ?? null, volumen_m3: Math.round(vol * 1e4) / 1e4, fuente_volumen: fuente, partidas });
  }
  return { elementos, avisos };
}
