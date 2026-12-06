// NETEO · I1 paso 3 "Validar" y el flujo de 5 pasos en el panel (1 Subir · 2 Ubicar · 3 Validar · 4 Netear · 5 Mirar).
// Semáforo al soltar: escala, dentro del predio, choque con vecinos, altura del PRC (módulo normativa + data/urbano),
// sombra sobre los vecinos y apoyo en el terreno. Cada chequeo dice su fuente y su confianza.
// Dueño: G · IFC. Lo que C conecta a index.ts: `montarIfc(...)` (panel completo) o, por partes, `cargarIfc` →
// `ColocadorIfc` → `validarUbicacion` → `escenaParaNetear` (escena para el Worker) → `cambiosPorGuid`/`csvCambiosPorGuid`.
import type { Map as MLMap } from 'maplibre-gl';
import type { P, EscenaNeteo, ParcelaNeteo } from '../motor/tipos';
import type { Confianza } from '../motor/tipos';
import { sunPosition, booleanPointInPolygon } from '../../../geo';
import { cargarArchivoIfc, precalentarIfc, esEnvolvente, type ModeloIfc } from './cargar';
import { ColocadorIfc, escenaParaNetear, cambiosPorGuid, csvCambiosPorGuid, dentro, distSeg, ifcALocal, localALonlat, type EscenaIfc, type Pose, type Imanes } from './ubicar';

export type Semaforo = 'verde' | 'ambar' | 'rojo';
export interface Chequeo { id: string; nombre: string; estado: Semaforo; valor: string; detalle: string; fuente: string; confianza: Confianza }

const anillo = (poli: P[][]): P[] => { const r = poli[0] ?? []; return r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r.slice(0, -1) : r; };
const centroide = (r: P[]): P => [r.reduce((s, p) => s + p[0], 0) / (r.length || 1), r.reduce((s, p) => s + p[1], 0) / (r.length || 1)];
function cruzan(a: P[], b: P[]): boolean {
  const cr = (o: P, p: P, q: P) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) {
    const p = a[i], q = a[(i + 1) % a.length], r = b[j], s = b[(j + 1) % b.length];
    const d1 = cr(r, s, p), d2 = cr(r, s, q), d3 = cr(p, q, r), d4 = cr(p, q, s);
    if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
  }
  return false;
}
/** Área de traslape aproximada (grilla de 0,5 m sobre `a`). */
function traslape(a: P[], b: P[]): number {
  if (!cruzan(a, b) && !a.some((p) => dentro(p, b)) && !b.some((p) => dentro(p, a))) return 0;
  const xs = a.map((p) => p[0]), ys = a.map((p) => p[1]), h = 0.5; let n = 0;
  for (let x = Math.min(...xs) + h / 2; x < Math.max(...xs); x += h) for (let y = Math.min(...ys) + h / 2; y < Math.max(...ys); y += h)
    if (dentro([x, y], a) && dentro([x, y], b)) n++;
  return n * h * h;
}
const cascoP = (pts: P[]): P[] => {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p;
  const cr = (o: P, a: P, b: P) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: P[] = [], up: P[] = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
};
const f1 = (v: number) => (Math.abs(v) < 0.05 ? 0 : v).toLocaleString('es-CL', { maximumFractionDigits: 1 });

// ---------------- Normativa (módulo normativa: prc/<cut>.geojson para la zona; altura_lite.geojson = base OCUC/ECO ~2010) ----------------
const cacheJ = new Map<string, Promise<any>>();
const getJ = (url: string) => { if (!cacheJ.has(url)) cacheJ.set(url, fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null)); return cacheJ.get(url)!; };
export interface NormaPunto { zona: string | null; nombre_zona: string | null; usos_permitidos: string | null; altura_max_m: number | null; fuente_altura: string; cut: string | null }
export async function normaEn(lonlat: P, cut: string | null, data: (r: string) => string, predio?: ParcelaNeteo | null): Promise<NormaPunto> {
  const out: NormaPunto = { zona: predio?.normativa?.zona ?? null, nombre_zona: null, usos_permitidos: null, altura_max_m: null, fuente_altura: '', cut };
  const nP = predio?.normativa as (ParcelaNeteo['normativa'] & { nombre_zona?: string; usos_permitidos?: any }) | undefined;
  if (nP?.altura_max_m != null) { out.altura_max_m = nP.altura_max_m; out.fuente_altura = 'escena (parcela.normativa)'; }
  if (cut) {
    const prc = await getJ(data(`sim/normativa/web/prc/${cut}.geojson`));
    const f = prc?.features?.find((x: any) => booleanPointInPolygon(lonlat, x));
    if (f) { out.zona = f.properties.zona; out.nombre_zona = f.properties.nombre_zona; out.usos_permitidos = f.properties.usos_permitidos; }
  }
  if (out.altura_max_m == null) {
    const alt = await getJ(data('sim/normativa/web/altura_lite.geojson'));
    const f = alt?.features?.find((x: any) => booleanPointInPolygon(lonlat, x) && x.properties.altura_max_m > 0);
    if (f) { out.altura_max_m = f.properties.altura_max_m; out.fuente_altura = `OCUC/ECO ~${f.properties.ano ?? 2010} (${f.properties.fuente ?? 'PRC'} ${f.properties.cod_prc ?? ''}, ${f.properties.chequeo_vigencia ?? 'sin chequeo'})`; }
  }
  return out;
}

// ---------------- Sombra sobre vecinos (21 de junio, 9 a 17 h, cada 30 min) ----------------
/** Horas en que el centro del techo de cada vecino queda en la sombra del proyecto (prisma de la huella con su altura). */
export function horasSombraVecinos(huella: P[], altura: number, vecinos: { id: string; huella: P[]; altura_m: number }[], lonlat: P, anio = new Date().getFullYear()) {
  const horas = new Map<string, number>();
  for (let hLocal = 9; hLocal <= 17; hLocal += 0.5) {
    const d = new Date(Date.UTC(anio, 5, 21, 0, 0) + (hLocal + 4) * 3600e3);        // Chile continental en invierno: UTC−4
    const s = sunPosition(d, lonlat[1], lonlat[0]);
    if (s.alt <= 2) continue;
    const t = 1 / Math.tan((s.alt * Math.PI) / 180), dir: P = [-Math.sin((s.az * Math.PI) / 180), -Math.cos((s.az * Math.PI) / 180)];
    for (const v of vecinos) {
      const dz = altura - v.altura_m; if (dz <= 0) continue;
      const L = dz * t; const sombra = cascoP([...huella, ...huella.map((p) => [p[0] + dir[0] * L, p[1] + dir[1] * L] as P)]);
      if (dentro(centroide(v.huella), sombra)) horas.set(v.id, (horas.get(v.id) ?? 0) + 0.5);
    }
  }
  return horas;
}

export interface EntradaValidacion {
  col: ColocadorIfc; base: EscenaNeteo | null; data: (r: string) => string; map?: MLMap;
}
/** Corre los seis chequeos. Rápido (< 50 ms con ~100 vecinos) salvo la primera lectura de la normativa. */
export async function validarUbicacion({ col, base, data, map }: EntradaValidacion): Promise<Chequeo[]> {
  const out: Chequeo[] = [];
  const res = col.res, huella = col.huellaLocal(), ll = col.centroLonlat();
  // 1. Escala
  const dim = Math.max(res.ancho_m, res.largo_m);
  const escOk = res.altura_m >= 2.5 && res.altura_m <= 300 && dim >= 3 && dim <= 500;
  out.push({ id: 'escala', nombre: 'Escala plausible', estado: escOk ? 'verde' : 'rojo', valor: `${f1(res.ancho_m)} × ${f1(res.largo_m)} m, ${f1(res.altura_m)} m de alto`,
    detalle: escOk ? `Unidad del archivo: ${col.modelo.unidad.nombre}.` : `Mide ${f1(dim)} m: revisa si las unidades son mm o m.`, fuente: 'IFC (IfcProject.UnitsInContext)', confianza: 'medido' });
  // 2. Dentro del predio
  const predio = base?.parcelas.find((p) => dentro([col.pose.x, col.pose.y], anillo(p.poligono))) ?? null;
  if (!predio) out.push({ id: 'predio', nombre: 'Dentro del predio', estado: 'rojo', valor: 'fuera', detalle: 'El centro del proyecto no cae en ningún predio ni manzana de la escena.', fuente: base?.id ?? 'sin escena base', confianza: 'medido' });
  else {
    const r = anillo(predio.poligono);
    const fuera = huella.filter((p) => !dentro(p, r)).map((p) => Math.min(...r.map((a, i) => distSeg(p, a, r[(i + 1) % r.length]).d)));
    const maxF = fuera.length ? Math.max(...fuera) : 0;
    out.push({ id: 'predio', nombre: 'Dentro del predio', estado: maxF < 0.3 ? 'verde' : maxF < 1.5 ? 'ambar' : 'rojo',
      valor: maxF < 0.3 ? 'sí' : `sobresale ${f1(maxF)} m`, detalle: `${predio.tipo} ${predio.id} (${f1(predio.area_m2)} m²)${maxF >= 0.3 ? ': invade la vereda o el vecino.' : '.'}`,
      fuente: 'escena: manzanas INE / predio', confianza: predio.tipo === 'predio' ? 'medido' : 'estimado' });
  }
  // 3. Choque con vecinos (huellas de la escena; los que quedan con el centro bajo el proyecto se consideran reemplazados)
  const vecinos = (base?.edificios ?? []).map((e) => ({ id: e.id, huella: anillo(e.huella), altura_m: e.altura_m, enParcela: !!(e as { en_parcela?: boolean }).en_parcela }))
    .filter((v) => v.huella.length >= 3);
  // reemplazados: la casa existente del predio (en_parcela, de la escena de B) o cualquier edificio con su centro bajo el proyecto
  // F3: reemplazados = centro bajo el proyecto, o el edificio que contiene el centro del proyecto (en vivo todos son en_parcela)
  const reempl = vecinos.filter((v) => dentro(centroide(v.huella), huella) || dentro([col.pose.x, col.pose.y], v.huella));
  const otros = vecinos.filter((v) => !reempl.includes(v));
  const choques = otros.map((v) => ({ v, a: traslape(huella, v.huella) })).filter((c) => c.a > 0.05).sort((a, b) => b.a - a.a);
  const aTot = choques.reduce((s, c) => s + c.a, 0);
  out.push({ id: 'vecinos', nombre: 'Choque con vecinos', estado: !choques.length ? 'verde' : aTot < 2 ? 'ambar' : 'rojo',
    valor: choques.length ? `${choques.length} edificio(s), ${f1(aTot)} m²` : 'sin choque',
    detalle: (reempl.length ? `Reemplaza ${reempl.length} edificio(s) existente(s) bajo su huella. ` : '') + (choques.length ? `Toca huellas vecinas (mayor: ${f1(choques[0].a)} m²).` : 'No toca huellas vecinas.'),
    fuente: 'huellas Overture/OSM de la escena', confianza: 'medido' });
  // 4. Altura máxima PRC
  const norma = await normaEn(ll, base?.origen.cut ?? null, data, predio);
  if (norma.altura_max_m == null) out.push({ id: 'altura', nombre: 'Altura PRC', estado: 'ambar', valor: `${f1(res.altura_m)} m · máx. sin dato`,
    detalle: `Zona ${norma.zona ?? '?'}${norma.nombre_zona ? ` (${norma.nombre_zona})` : ''}. La altura de esta zona está solo en la ordenanza PDF del PRC; no hay dato abierto. Revisar a mano.`,
    fuente: 'normativa: prc/<cut>.geojson (MINVU IDE); altura_lite (OCUC) sin cobertura', confianza: 'estimado' });
  else {
    const ex = res.altura_m - norma.altura_max_m;
    out.push({ id: 'altura', nombre: 'Altura PRC', estado: ex <= 0 ? 'verde' : 'rojo', valor: `${f1(res.altura_m)} m de ${f1(norma.altura_max_m)} m`,
      detalle: `Zona ${norma.zona ?? '?'}. ${ex > 0 ? `Excede en ${f1(ex)} m.` : 'Cumple.'} Rasantes (OGUC 2.6.3) no evaluadas.`, fuente: norma.fuente_altura, confianza: 'estimado' });
  }
  // 5. Sombra sobre vecinos
  const sombra = horasSombraVecinos(huella, res.altura_m, otros, ll);
  const maxH = Math.max(0, ...sombra.values());
  out.push({ id: 'sombra', nombre: 'Sombra a vecinos', estado: maxH < 1 ? 'verde' : maxH <= 3 ? 'ambar' : 'rojo',
    valor: sombra.size ? `${sombra.size} techo(s), máx. ${f1(maxH)} h` : 'no sombrea techos',
    detalle: '21 de junio, 9–17 h: horas en que el centro del techo vecino queda bajo la sombra del proyecto. Umbral de la demo (verde < 1 h, rojo > 3 h), no norma.',
    fuente: 'posición solar NOAA (geo.ts) + prismas de la escena', confianza: 'modelado' });
  // 6. Apoyo en el terreno
  const z0 = res.nivelTerreno, zMin = Math.min(...col.modelo.elementos.filter(esEnvolvente).map((e) => e.base));
  const sub = Math.max(0, z0 - zMin);
  let desnivel: number | null = null;
  const ter = map?.getTerrain?.();
  if (map && ter) {
    const ex = ter.exaggeration || 1;
    const zs = huella.map((p) => map.queryTerrainElevation(localALonlat(col.marco, p) as [number, number])).filter((z): z is number => z != null).map((z) => z / ex);
    if (zs.length) desnivel = Math.max(...zs) - Math.min(...zs);
  }
  out.push({ id: 'terreno', nombre: 'Apoyo en el terreno', estado: desnivel == null ? 'ambar' : desnivel < 1 ? 'verde' : desnivel < 3 ? 'ambar' : 'rojo',
    valor: desnivel == null ? 'sin DEM activo' : `desnivel ${f1(desnivel)} m bajo la huella`,
    detalle: `Nivel 0 del IFC = piso a cota ${f1(z0)} m; ${sub > 0.3 ? `bajo el terreno ${f1(sub)} m (fundaciones o subterráneo).` : 'sin partes enterradas.'}` +
      (desnivel == null ? ' Activa el relieve para medir la pendiente.' : ''),
    fuente: desnivel == null ? 'IFC' : 'DEM Terrarium (AWS) del mapa', confianza: desnivel == null ? 'estimado' : 'modelado' });
  return out;
}
export const peor = (c: Chequeo[]): Semaforo => (c.some((x) => x.estado === 'rojo') ? 'rojo' : c.some((x) => x.estado === 'ambar') ? 'ambar' : 'verde');

// ---------------- Flujo completo en el panel ----------------
export interface OpcionesFlujo {
  map: MLMap;
  data: (ruta: string) => string;
  /** Escena base del modo 2 (objeto o ruta en data/, p. ej. 'neteo/escenas/m2-ifc/base.json'). Si falla, se intenta la de Cerro Navia. */
  base?: EscenaNeteo | string;
  /** Paso 4: C recibe la escena con el IFC ubicado y la manda al Worker del motor (`{ tipo: 'cargar', escena }`). */
  alNetear?: (escena: EscenaIfc, chequeos: Chequeo[]) => void;
  /** Paso 5: entrar en primera persona (lo implementa E/C). */
  alMirar?: () => void;
  /** Sin la zona de subida (el modelo ya viene leído: ubicarIfc). */
  soloUbicar?: boolean;
  /** Pose inicial si el archivo no trae georreferencia válida (si no, queda flotando bajo el cursor hasta el clic). */
  poseInicial?: Pose;
  /** Cambio de estado (para que C sincronice la barra de pasos u otra UI). */
  alCambiar?: (s: EstadoFlujo) => void;
}
export interface EstadoFlujo { paso: 1 | 2 | 3 | 4 | 5; modelo: ModeloIfc | null; pose: Pose | null; imanes: Imanes | null; chequeos: Chequeo[]; escena: EscenaIfc | null; msCarga: number | null }
export interface FlujoIfc {
  cargarArchivo(f: File): Promise<ModeloIfc>;
  cargarModelo(m: ModeloIfc, msCarga?: number): Promise<ModeloIfc>;
  colocarEn(lonlat: P, rot?: number): Promise<Chequeo[]>;
  validar(): Promise<Chequeo[]>;
  netear(): EscenaIfc | null;
  /** Paso 5/X1: con la escena resultado de `materializar`, el CSV de cambios por GUID (también lo descarga si `descargar`). */
  csv(resultado: EscenaNeteo, descargar?: boolean): string;
  estado(): EstadoFlujo;
  destruir(): void;
}

const CSS = `
.nifc{font:12px var(--sans,system-ui);color:var(--tx,#e5e7eb);display:flex;flex-direction:column;gap:10px}
.nifc-pasos{display:flex;gap:2px;font-size:10.5px}.nifc-pasos span{flex:1;text-align:center;padding:5px 2px;border-radius:4px;background:rgba(255,255,255,.05);color:#9ca3af}
.nifc-pasos span.on{background:#a78bfa;color:#140b2e;font-weight:600}.nifc-pasos span.ok{background:rgba(167,139,250,.25);color:#e9e3f7}
.nifc-drop{border:1.5px dashed rgba(167,139,250,.6);border-radius:8px;padding:14px;text-align:center;color:#c4b5fd;cursor:pointer}
.nifc-drop.sobre{background:rgba(167,139,250,.15)}.nifc-drop small{display:block;color:#9ca3af;margin-top:4px}
.nifc-ficha{display:grid;grid-template-columns:auto 1fr;gap:2px 10px;font-size:11.5px}.nifc-ficha b{color:#9ca3af;font-weight:500}
.nifc-aviso{border-left:3px solid #f59e0b;background:rgba(245,158,11,.12);padding:7px 9px;border-radius:4px;color:#fde68a}
.nifc-aviso.ok{border-color:#a78bfa;background:rgba(167,139,250,.12);color:#e9e3f7}
.nifc-nota{color:#9ca3af;font-size:11px}
.nifc-giro{display:flex;gap:6px;align-items:center}.nifc-giro input{width:64px;background:#111;border:1px solid #333;color:inherit;border-radius:4px;padding:3px 5px}
.nifc button{background:rgba(255,255,255,.07);border:1px solid #333;color:inherit;border-radius:5px;padding:4px 8px;cursor:pointer;font:inherit}
.nifc button.prim{background:#a78bfa;color:#140b2e;border:0;font-weight:600;padding:8px}.nifc button:disabled{opacity:.4;cursor:default}
.nifc-sem{display:flex;flex-direction:column;gap:5px}.nifc-sem div{display:grid;grid-template-columns:12px 1fr auto;gap:6px;align-items:start}
.nifc-sem i{width:10px;height:10px;border-radius:50%;margin-top:3px}.nifc-sem i.verde{background:#22c55e}.nifc-sem i.ambar{background:#f59e0b}.nifc-sem i.rojo{background:#ef4444}
.nifc-sem em{font-style:normal;color:#9ca3af;display:block;font-size:10.5px}.nifc-ubicar .nifc-sem em{display:none}.nifc-ubicar .nifc-sem div{cursor:help}
.nifc-leido{font-size:13px;color:#e9e3f7}.nifc-leido b{color:#fff}.nifc-det summary{cursor:pointer;color:#9ca3af;font-size:11px}.nifc-det[open] summary{margin-bottom:6px}.nifc-sem code{font-size:11px;color:#e5e7eb;white-space:nowrap}
`;

/** Panel del modo 2 con los 5 pasos. Precalienta web-ifc al montarse (carga diferida: solo ocurre si el usuario entra al modo 2). */
export function montarIfc(el: HTMLElement, op: OpcionesFlujo): FlujoIfc {
  const s: EstadoFlujo = { paso: 1, modelo: null, pose: null, imanes: null, chequeos: [], escena: null, msCarga: null };
  let col: ColocadorIfc | null = null, base: EscenaNeteo | null = null, aceptoAmbar = false, timerVal = 0;
  const basePromesa: Promise<EscenaNeteo | null> = (async () => {
    if (op.base && typeof op.base === 'object') return op.base;
    for (const ruta of [typeof op.base === 'string' ? op.base : 'neteo/escenas/m2-ifc/base.json', 'neteo/escenas/m1-cerro-navia/base.json']) {
      const j = await getJ(op.data(ruta)); if (j?.version === 'neteo-escena/0.1') return j as EscenaNeteo;
    }
    return null;
  })().then((b) => (base = b));
  precalentarIfc().catch(() => { /* se reintenta al cargar */ });

  el.innerHTML = `<style>${CSS}</style><div class="nifc">
    <div class="nifc-pasos">${['Subir', 'Ubicar', 'Validar', 'Netear', 'Mirar'].map((t, i) => `<span data-p="${i + 1}">${i + 1} ${t}</span>`).join('')}</div>
    <label class="nifc-drop">Arrastra un <b>.ifc</b> aquí o sobre el mapa<small>IFC2X3 / IFC4 · se lee en tu navegador, no se sube a ningún servidor</small><input type="file" accept=".ifc" hidden></label>
    <div class="nifc-leido" hidden></div>
    <details class="nifc-det" hidden><summary>Detalle técnico</summary><div class="nifc-ficha"></div></details>
    <div class="nifc-aviso" hidden></div>
    <div class="nifc-giro" hidden><button data-g="-1" title="Girar −1° (tecla [)">−1°</button><input type="number" step="1" title="Norte del proyecto (°)"><span>°</span><button data-g="1" title="Girar +1° (tecla ])">+1°</button><span class="nifc-nota">flechas: 0,5 m · Shift: libre</span></div>
    <div class="nifc-sem" hidden></div>
    <button class="prim" data-a="netear" disabled>Netear este proyecto</button>
    <button data-a="mirar" hidden>Mirar desde aquí</button>
    <div class="nifc-nota" data-n></div></div>`;
  const $ = <T extends HTMLElement>(q: string) => el.querySelector(q) as T;
  const drop = $<HTMLLabelElement>('.nifc-drop'), input = drop.querySelector('input') as HTMLInputElement;
  const ficha = $<HTMLDivElement>('.nifc-ficha'), aviso = $<HTMLDivElement>('.nifc-aviso'), giro = $<HTMLDivElement>('.nifc-giro');
  const sem = $<HTMLDivElement>('.nifc-sem'), bNet = $<HTMLButtonElement>('[data-a=netear]'), bMir = $<HTMLButtonElement>('[data-a=mirar]'), nota = $<HTMLDivElement>('[data-n]');
  const rotIn = giro.querySelector('input') as HTMLInputElement;
  const pintarPasos = () => { el.querySelectorAll<HTMLElement>('.nifc-pasos span').forEach((x) => { const p = +x.dataset.p!; x.className = p === s.paso ? 'on' : p < s.paso ? 'ok' : ''; }); op.alCambiar?.({ ...s }); };
  const pintarSem = () => {
    sem.hidden = !s.chequeos.length;
    sem.innerHTML = s.chequeos.map((c) => `<div title="${op.soloUbicar ? `${c.detalle} — ` : ''}${c.fuente} · ${c.confianza}"><i class="${c.estado}"></i><span>${c.nombre}<em>${c.detalle}</em></span><code>${c.valor}</code></div>`).join('');
    const p = peor(s.chequeos);
    bNet.disabled = !s.chequeos.length || p === 'rojo';
    bNet.textContent = p === 'ambar' && !aceptoAmbar ? 'Aceptar avisos y netear' : 'Netear este proyecto';
  };
  const validar = async () => {
    if (!col) return [];
    s.chequeos = await validarUbicacion({ col, base, data: op.data, map: op.map });
    if (s.paso < 3) s.paso = 3;
    pintarSem(); pintarPasos(); return s.chequeos;
  };

  const cargarArchivo = async (f: File) => {
    nota.textContent = `Leyendo ${f.name}…`;
    const t = performance.now();
    let m: ModeloIfc;
    try { m = await cargarArchivoIfc(f); } catch (e) { nota.textContent = String((e as Error).message ?? e); throw e; }
    return cargarModelo(m, Math.round(performance.now() - t));
  };
  const cargarModelo = async (m: ModeloIfc, msCarga?: number) => {
    s.msCarga = msCarga ?? null;
    await basePromesa;
    col?.destruir();
    s.modelo = m; s.paso = 2; s.chequeos = []; s.escena = null; aceptoAmbar = false;
    col = new ColocadorIfc(op.map, m, { base, alCambiar: (pose, im, fase) => {
      s.pose = pose; s.imanes = im; rotIn.value = String(Math.round(pose.rot * 10) / 10);
      nota.textContent = [im.alineado && im.calle ? `Imán: paralelo a ${im.calle.nombre ?? 'la calle'}` : '', im.enLinea ? 'en la línea del predio' : '',
        im.distanciaLinea_m != null && !im.enLinea ? `a ${f1(im.distanciaLinea_m)} m de la línea del predio` : ''].filter(Boolean).join(' · ');
      if (fase === 'soltar' || fase === 'girar') { clearTimeout(timerVal); timerVal = window.setTimeout(validar, fase === 'girar' ? 150 : 0); }
    } });
    s.pose = col.pose;
    const conteo = Object.entries(m.conteo).filter(([, v]) => v).map(([k, v]) => `${v} ${k.replace('Ifc', '')}`).join(', ');
    // F12 (V5 §3): tres líneas a la vista («Modelo leído: N elementos» y medidas); la ficha técnica va plegada
    const det = $<HTMLDetailsElement>('.nifc-det'), leido = $<HTMLDivElement>('.nifc-leido');
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const e of m.elementos) for (const q of e.huella ?? []) if (Number.isFinite(q[0]) && Number.isFinite(q[1])) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    const dims = Number.isFinite(x0) ? ` · ${Math.round(x1 - x0)} × ${Math.round(y1 - y0)} m` : '';
    leido.hidden = false; det.hidden = false;
    leido.innerHTML = `<b>Modelo leído: ${m.elementos.length.toLocaleString('es-CL')} elementos</b><br>${m.archivo}${m.pisos.length ? ` · ${m.pisos.length} piso${m.pisos.length === 1 ? '' : 's'}` : ''}${dims}`;
    ficha.innerHTML = `<b>Archivo</b><span>${m.archivo} (${f1(m.bytes / 1024)} KB)</span><b>Esquema</b><span>${m.esquema}</span>
      <b>Programa</b><span>${m.aplicacion ?? '—'}</span><b>Autor</b><span>${m.autor ?? '—'}</span><b>Pisos</b><span>${m.pisos.map((p) => p.nombre).join(', ') || '—'}</span>
      <b>Elementos</b><span>${conteo}</span><b>Unidad</b><span>${m.unidad.nombre}</span><b>Lectura</b><span>${s.msCarga ?? m.ms.total} ms (web-ifc ${m.ms.worker} ms)</span>`;
    const d = col.diag;
    aviso.hidden = false; aviso.className = 'nifc-aviso' + (d.estado === 'ok' ? ' ok' : '');
    aviso.innerHTML = d.estado === 'ok' ? 'Ubicación del archivo ●' : op.soloUbicar ? 'Haz clic sobre el predio para soltarlo; arrastra la manija blanca para girarlo.' : `<b>${d.mensaje}</b><br>Haz clic sobre el predio para soltarlo; arrastra la manija blanca para girarlo.`;
    if (op.soloUbicar) { if (d.estado !== 'ok') ficha.insertAdjacentHTML('beforeend', `<b>Ubicación</b><span>${d.mensaje}</span>`); for (const a of m.avisos) ficha.insertAdjacentHTML('beforeend', `<b>Aviso</b><span>${a}</span>`); }
    else for (const a of m.avisos) aviso.innerHTML += `<br><span class="nifc-nota">${a}</span>`;
    giro.hidden = false; rotIn.value = String(Math.round(col.pose.rot));
    if (d.estado === 'ok') await validar();
    else if (op.poseInicial) { col.fijarPose(op.poseInicial); clearTimeout(timerVal); await validar(); }
    else { nota.textContent = 'Mueve el mouse sobre el mapa: el edificio sigue al cursor.'; pintarSem(); }
    pintarPasos();
    return m;
  };

  input.addEventListener('change', () => { const f = input.files?.[0]; if (f) cargarArchivo(f).catch(() => {}); });
  const onDrag = (e: DragEvent) => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); drop.classList.add('sobre'); } };
  const onDrop = (e: DragEvent) => {
    const f = [...(e.dataTransfer?.files ?? [])].find((x) => /\.ifc$/i.test(x.name)); drop.classList.remove('sobre');
    if (!f) return; e.preventDefault(); cargarArchivo(f).catch(() => {});
  };
  const cont = op.map.getContainer();
  for (const t of [drop, cont]) { t.addEventListener('dragover', onDrag as any); t.addEventListener('drop', onDrop as any); }
  drop.addEventListener('dragleave', () => drop.classList.remove('sobre'));
  giro.addEventListener('click', (e) => { const g = (e.target as HTMLElement).closest<HTMLElement>('[data-g]'); if (g && col) col.girar(+g.dataset.g!, false); });
  rotIn.addEventListener('change', () => { if (col) col.girar(+rotIn.value - col.pose.rot, false); });

  const netear = (): EscenaIfc | null => {
    if (!col || !s.modelo) return null;
    const p = peor(s.chequeos);
    if (p === 'rojo') return null;
    if (p === 'ambar' && !aceptoAmbar) { aceptoAmbar = true; }
    s.escena = escenaParaNetear(s.modelo, col.pose, base);
    s.escena.avisos = [...(s.escena.avisos ?? []), ...s.chequeos.filter((c) => c.estado !== 'verde').map((c) => `${c.nombre}: ${c.valor} (${c.estado}).`)];
    s.paso = 4; bMir.hidden = !op.alMirar; pintarSem(); pintarPasos();
    op.alNetear?.(s.escena, s.chequeos);
    return s.escena;
  };
  bNet.addEventListener('click', () => netear());
  bMir.addEventListener('click', () => { s.paso = 5; pintarPasos(); op.alMirar?.(); });

  // F12 (V5 §3): un solo asistente. La tarjeta del mapa solo ubica; los pasos viven en el panel NETEO
  if (op.soloUbicar) { drop.hidden = true; el.querySelector('.nifc-pasos')?.remove(); el.querySelector('.nifc')?.classList.add('nifc-ubicar'); }
  pintarPasos();
  return {
    cargarArchivo, cargarModelo,
    async colocarEn(lonlat, rot) { if (!col) throw new Error('primero carga un IFC'); col.colocarEn(lonlat, rot); clearTimeout(timerVal); return validar(); },
    validar, netear,
    csv(resultado, descargar = false) {
      if (!s.escena) return '';
      const txt = csvCambiosPorGuid(cambiosPorGuid(s.escena, resultado));
      if (descargar) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv' })); a.download = `cambios_por_guid_${s.modelo?.archivo.replace(/\.ifc$/i, '')}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
      return txt;
    },
    estado: () => ({ ...s }),
    destruir() { col?.destruir(); col = null; for (const t of [drop, cont]) { t.removeEventListener('dragover', onDrag as any); t.removeEventListener('drop', onDrop as any); } el.innerHTML = ''; },
  };
}

/** Tarjeta flotante sobre el mapa (la abre ubicarIfc). Resuelve con la escena ubicada al netear, o null al cerrar. */
export function abrirUbicador(map: MLMap, modelo: ModeloIfc, base: EscenaNeteo | null, pose: Pose, data: (r: string) => string): Promise<EscenaIfc | null> {
  return new Promise((resolver) => {
    const caja = document.createElement('div');
    caja.style.cssText = 'position:absolute;right:12px;top:64px;width:320px;max-height:calc(100% - 140px);overflow:auto;z-index:6;' +
      'background:var(--panel,rgba(10,10,14,.88));border:1px solid var(--line,#2a2a33);border-radius:10px;padding:12px;backdrop-filter:blur(12px)';
    const cerrar = document.createElement('button');
    cerrar.textContent = '×'; cerrar.title = 'Cerrar sin ubicar (se usa la posición sugerida)';
    cerrar.style.cssText = 'position:absolute;right:8px;top:6px;background:none;border:0;color:#9ca3af;font-size:18px;cursor:pointer';
    const cuerpo = document.createElement('div'); cuerpo.style.marginTop = '16px';
    caja.append(cerrar, cuerpo); map.getContainer().appendChild(caja);
    let hecho = false;
    const fin = (e: EscenaIfc | null) => { if (hecho) return; hecho = true; flujo.destruir(); caja.remove(); resolver(e); };
    const flujo = montarIfc(cuerpo, { map, data, base: base ?? undefined, soloUbicar: true, poseInicial: pose, alNetear: (e) => fin(e) });
    cerrar.addEventListener('click', () => fin(null));
    flujo.cargarModelo(modelo, modelo.ms.total).catch(() => fin(null));
  });
}

// Reexporta lo que C necesita, para importar todo desde un solo archivo.
export { cargarIfc, leerIfc, cargarArchivoIfc, precalentarIfc, resumirIfc, diagnosticarGeoref } from './cargar';
export { ColocadorIfc, escenaParaNetear, escenaInicial, ubicarIfc, poseSugerida, cambiosPorGuid, csvCambiosPorGuid, lonlatAUtm, utmALonlat } from './ubicar';
export type { EscenaIfc, Pose, CambioGuid } from './ubicar';
// (ifcALocal se reexporta para D: dibujar la geometría real del IFC en la escena 3D con la misma pose.)
export { ifcALocal };
