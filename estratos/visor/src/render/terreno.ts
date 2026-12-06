// R1 · terreno adaptativo. El relieve 3D es el cuello de botella al mover el mapa: con terreno MapLibre dibuja todas las capas
// en texturas (render-to-texture) y las drapea sobre la malla del relieve. Medido (GPU real, 1440×900, paneo z15.5 en Santiago):
// ~31 fps con terreno contra ~60 sin él. Santiago es casi plano a escala de manzana, así que sobre z15 el relieve no aporta nada
// visible: se apaga con un fundido de la exageración (la cámara sigue la cota del centro en cada cuadro, así que el suelo no salta)
// y vuelve al alejarse (z < 14,6), al mirar lejos (pitch alto) o al irse a más de 3 km de donde se comprobó que era plano.
//
// Respeta al usuario: envuelve map.setTerrain/getTerrain. Si alguien apaga el relieve (casilla «Terreno 3D», modo vector) queda
// apagado; si lo enciende o cambia la exageración, se guarda como deseo y se aplica cuando corresponda.
import type { Map as MLMap, TerrainSpecification } from 'maplibre-gl';

export interface OpcionesTerreno { zApagar: number; zEncender: number; relieveMax: number; pitchMax: number; radioPlanoM: number; msFundido: number }
const DEF: OpcionesTerreno = { zApagar: 15, zEncender: 14.6, relieveMax: 45, pitchMax: 72, radioPlanoM: 8000, msFundido: 450 };
const instalados = new WeakMap<MLMap, any>();

const suave = (k: number) => k * k * (3 - 2 * k);

export function terrenoAdaptativo(map: MLMap, op: Partial<OpcionesTerreno> = {}) {
  if (instalados.has(map)) return instalados.get(map);
  const O = { ...DEF, ...op };
  const m: any = map;
  const setOrig = map.setTerrain.bind(map);
  const getOrig = map.getTerrain.bind(map);
  let deseo: TerrainSpecification | null = getOrig() ? { ...getOrig()! } : null;   // lo que pidió el usuario o el estilo
  let tCambio = -1e9; let apagadoPorMi = false, planoEn: [number, number] | null = null, anim = 0, ocupado = false, activo = true;
  const st = { cambios: 0, ultimo: '', relieve: NaN };

  const fundir = (desde: number, hasta: number) => new Promise<void>((res) => {
    cancelAnimationFrame(anim); const t0 = performance.now();
    const paso = (now: number) => {
      const t = m.terrain; if (!t) return res();
      const k = Math.min(1, (now - t0) / O.msFundido); t.exaggeration = desde + (hasta - desde) * suave(k);
      map.triggerRepaint();
      if (k < 1) anim = requestAnimationFrame(paso); else res();
    };
    anim = requestAnimationFrame(paso);
  });

  /** Relieve visible (m, sin exageración): rango de cotas en anillos alrededor del centro, del radio que cubre la vista.
   *  Sin map.unproject: con relieve cada unproject lee la GPU (readPixels síncrono). queryTerrainElevation lee el DEM en CPU. */
  const relieve = () => {
    const c = map.getCenter(); const ex = m.terrain?.exaggeration || 1;
    const mpp = (40075016.686 * Math.cos((c.lat * Math.PI) / 180)) / (512 * 2 ** map.getZoom());
    const R = Math.min(2500, mpp * map.getCanvas().clientHeight * 0.9);   // la parte de la vista donde el relieve se notaría
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < 12; i++) for (const k of [0, 0.35, 0.7, 1]) {
      const a = (i / 12) * 2 * Math.PI; const e = map.queryTerrainElevation([c.lng + (Math.cos(a) * R * k) / 93300, c.lat + (Math.sin(a) * R * k) / 111100]);
      if (e == null) continue; lo = Math.min(lo, e / ex); hi = Math.max(hi, e / ex);
    }
    return hi - lo;
  };
  const distM = (a: [number, number], b: [number, number]) => Math.hypot((a[0] - b[0]) * 93300, (a[1] - b[1]) * 111100);

  const apagar = async () => {
    ocupado = true; apagadoPorMi = true; const c = map.getCenter(); planoEn = [c.lng, c.lat];
    await fundir(m.terrain?.exaggeration ?? 1, 0);
    if (apagadoPorMi && deseo) setOrig(null);
    st.cambios++; st.ultimo = 'apagado'; ocupado = false; tCambio = performance.now();
  };
  const encender = async () => {
    if (!deseo) return;
    ocupado = true; apagadoPorMi = false; planoEn = null;
    setOrig({ ...deseo, exaggeration: 0 });
    // espera las teselas del relieve (vienen de la caché HTTP) antes de levantarlo, con plazo
    const t0 = performance.now();
    while (performance.now() - t0 < 1500 && !map.isSourceLoaded(deseo.source)) await new Promise((r) => setTimeout(r, 50));
    await fundir(0, deseo.exaggeration ?? 1);
    st.cambios++; st.ultimo = 'encendido'; ocupado = false; tCambio = performance.now();
  };

  const evaluar = () => {
    if (!activo || ocupado || !deseo || m._removed) return;
    if (performance.now() - tCambio < 1500) return;   // histéresis temporal: nunca dos cambios seguidos (cada encendido recarga el DEM)
    if ((window as any).__visor?.mapaPausado) return;
    const z = map.getZoom(), p = map.getPitch(); const c = map.getCenter(); const cc: [number, number] = [c.lng, c.lat];
    if (getOrig()) {
      if (z < O.zApagar || p > O.pitchMax) return;
      const r = relieve(); st.relieve = Math.round(r);
      if (r < O.relieveMax) apagar();
    } else if (apagadoPorMi) {
      if (z < O.zEncender || p > O.pitchMax || (planoEn && distM(cc, planoEn) > O.radioPlanoM)) encender();
    }
  };
  map.on('moveend', evaluar);
  // La escala de MapLibre (ScaleControl) hace 2 map.unproject por cuadro al mover; con relieve, cada uno es un readPixels
  // síncrono (perfil: ~525 ms de bloqueo en una entrada a primera persona). Se actualiza solo al terminar el movimiento.
  const escalas = () => { for (const ctl of (m._controls ?? [])) if (ctl?._onMove && ctl.constructor?.name !== 'NavigationControl' && ctl._container?.classList?.contains('maplibregl-ctrl-scale') && !ctl.__r1) { map.off('move', ctl._onMove); map.on('moveend', ctl._onMove); ctl.__r1 = true; } };
  escalas(); setTimeout(escalas, 2000);
  // al alejarse mucho durante un vuelo, el relieve vuelve antes de terminar (se ve llegar el cerro, no aparecer)
  map.on('zoom', () => { if (apagadoPorMi && !ocupado && map.getZoom() < O.zEncender - 1.2) encender(); });

  m.setTerrain = (o: TerrainSpecification | null) => {
    deseo = o ? { ...o } : null;
    if (!o) { apagadoPorMi = false; cancelAnimationFrame(anim); ocupado = false; return setOrig(null); }
    if (apagadoPorMi) return map;                // queda guardado: se aplica al volver a una vista donde el relieve se ve
    if (getOrig() && m.terrain && getOrig()!.source === o.source) {   // solo cambia la exageración: sin reconstruir el relieve
      m.terrain.exaggeration = o.exaggeration ?? 1; if (m.terrain.options) m.terrain.options.exaggeration = m.terrain.exaggeration; map.triggerRepaint(); return map;
    }
    return setOrig(o);
  };
  m.getTerrain = () => (apagadoPorMi ? deseo : getOrig());

  const api = {
    estado: () => ({ deseo, real: getOrig(), apagadoPorMi, ocupado, ...st }),
    activar(a: boolean) { activo = a; if (!a && apagadoPorMi) encender(); else evaluar(); },
    /** Fuerza ahora el relieve plano (p. ej. antes de entrar a primera persona) o lo devuelve; resuelve al terminar el fundido. */
    async plano(on: boolean) { if (on && getOrig() && deseo) await apagar(); else if (!on && apagadoPorMi) await encender(); },
    /** Apaga el relieve (con fundido) si es plano en un radio alrededor del punto; true si quedó plano. Para entrar a primera
     *  persona con la cámara de Three calzando exacto con la del mapa (sin relieve la geometría de ambos es la misma). */
    async planoEn(lon: number, lat: number, radioM = 500): Promise<boolean> {
      if (!getOrig()) return !deseo || apagadoPorMi;
      const ex = m.terrain?.exaggeration || 1; let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < 12; i++) for (const r of [0, radioM / 2, radioM]) {
        const a = (i / 12) * 2 * Math.PI; const e = map.queryTerrainElevation([lon + (Math.cos(a) * r) / 93300, lat + (Math.sin(a) * r) / 111100]);
        if (e == null) continue; lo = Math.min(lo, e / ex); hi = Math.max(hi, e / ex);
      }
      st.relieve = Math.round(hi - lo);
      if (!(hi - lo < O.relieveMax)) return false;
      await apagar(); return true;
    },
    evaluar,
  };
  instalados.set(map, api);
  ((window as any).__render ??= {}).terreno = api;
  setTimeout(evaluar, 500);
  return api;
}
