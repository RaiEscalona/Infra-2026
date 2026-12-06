// Zero Extra Budget · «Modelo aproximado del mapa»: volumetría 3D básica desde la huella y la altura de un edificio del mapa, en el mismo
// formato que la malla IFC de NETEO (sim/neteo/ifc/malla.ts) para que el visor antes/después la use igual que un IFC. Cada lado de la huella
// es un elemento (muro) con su cara de fachada como anclaje, y la cubierta es plana (forma estimada).
import { cargarThree } from '../../inmersion/motor';
import type { MallaIfc, LoteMalla, ElementoMalla, CaraMuro, TechoAnclaje } from '../neteo/ifc/malla';
import type { EdificioSel } from '../../edificio_sel';
import type { Elemento, Resultado } from './calculo';

export const ORIENT = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
export const ORIENT_TXT: Record<string, string> = { N: 'norte', NE: 'nororiente', E: 'oriente', SE: 'suroriente', S: 'sur', SO: 'surponiente', O: 'poniente', NO: 'norponiente' };
/** Azimut (0 = norte, horario) de una normal en el marco del visor (x = este, z = −norte). */
export const azimut = (nx: number, nz: number) => ((Math.atan2(nx, -nz) * 180) / Math.PI + 360) % 360;
export const orientDe = (az: number) => ORIENT[Math.round(az / 45) % 8];

export interface Lado { i: number; guid: string; orient: string; azimut: number; largo: number; alto: number; area: number }

/** Huella (lon/lat) → anillo en metros, marco del visor (x este, z −norte), centrado en la caja y en sentido antihorario visto desde arriba. */
function anillo(ed: EdificioSel): [number, number][] {
  const r = ed.geom.coordinates[0].slice(0, -1) as [number, number][];
  const [lon0, lat0] = ed.centro, kx = 111320 * Math.cos((lat0 * Math.PI) / 180), ky = 110540;
  let pts = r.map(([lo, la]) => [(lo - lon0) * kx, -(la - lat0) * ky] as [number, number]);
  const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  pts = pts.map(([x, z]) => [x - cx, z - cz]);
  let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; }
  return s > 0 ? pts.reverse() : pts;                      // en (x, z) con z hacia el sur, «antihorario desde arriba» es área negativa
}

export async function volumetria(ed: EdificioSel): Promise<{ malla: MallaIfc; res: Resultado; lados: Lado[] }> {
  const THREE = await cargarThree();
  const h = ed.altura_m ?? 9, pts = anillo(ed);
  const lotes: LoteMalla[] = [], elementos: ElementoMalla[] = [], fachadas: CaraMuro[] = [], lados: Lado[] = [], els: Elemento[] = [];
  const lote = (clave: string, tipo: LoteMalla['tipo'], color: [number, number, number, number], tri: number[]) => {
    const pos = new Float32Array(tri), idx = new Uint32Array(tri.length / 3).map((_, i) => i), nor = new Float32Array(tri.length);
    for (let i = 0; i < tri.length; i += 9) {
      const ux = tri[i + 3] - tri[i], uy = tri[i + 4] - tri[i + 1], uz = tri[i + 5] - tri[i + 2], vx = tri[i + 6] - tri[i], vy = tri[i + 7] - tri[i + 1], vz = tri[i + 8] - tri[i + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      for (let k = 0; k < 3; k++) { nor[i + k * 3] = nx; nor[i + k * 3 + 1] = ny; nor[i + k * 3 + 2] = nz; }
    }
    lotes.push({ clave, tipo, color, pos, nor, idx }); return lotes.length - 1;
  };
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.5) return;
    const nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;     // normal hacia afuera (anillo antihorario desde arriba; z apunta al sur)
    const az = azimut(nx, nz), o = orientDe(az), guid = `${ed.id}#lado${i + 1}`;
    const tri = [a[0], 0, a[1], b[0], 0, b[1], b[0], h, b[1], a[0], 0, a[1], b[0], h, b[1], a[0], h, a[1]];
    const li = lote(guid, 'muro', [0.82, 0.8, 0.76, 1], tri);
    elementos.push({ expressId: i + 1, guid, ifcTipo: 'IFCWALL', tipo: 'muro', partes: [{ lote: li, inicio: 0, cuenta: 6 }] });
    fachadas.push({ expressId: i + 1, guid, punto: [(a[0] + b[0]) / 2, h / 2, (a[1] + b[1]) / 2], normal: [nx, 0, nz], ancho: L, alto: h });
    lados.push({ i: i + 1, guid, orient: o, azimut: Math.round(az), largo: L, alto: h, area: L * h });
    els.push({ guid, clase: 'IFCWALL', nombre: `Fachada ${ORIENT_TXT[o]} (lado ${i + 1}, ${L.toFixed(1)} m)`, piso: null, volumen_m3: L * h * 0.2, fuente_volumen: 'huella × altura del mapa (estimado)', partidas: [] });
  });
  const tris = THREE.ShapeUtils.triangulateShape(pts.map(([x, z]: [number, number]) => new THREE.Vector2(x, z)), []) as number[][];
  const techo: number[] = [], sup: number[] = [];
  for (const t of tris) for (const k of t) { techo.push(pts[k][0], h, pts[k][1]); sup.push(pts[k][0], h + 0.05, pts[k][1]); }
  const guidT = `${ed.id}#cubierta`, li = lote(guidT, 'cubierta', [0.7, 0.7, 0.72, 1], techo);
  elementos.push({ expressId: 999, guid: guidT, ifcTipo: 'IFCROOF', tipo: 'cubierta', partes: [{ lote: li, inicio: 0, cuenta: techo.length / 3 }] });
  const techos: TechoAnclaje[] = [{ expressId: 999, guid: guidT, ifcTipo: 'IFCROOF', poligono: pts, cota: h, pendiente_grados: 0, area_m2: ed.area_m2, superficie: sup }];
  els.push({ guid: guidT, clase: 'IFCROOF', nombre: 'Cubierta plana (forma estimada desde la huella)', piso: null, volumen_m3: ed.area_m2 * 0.2, fuente_volumen: 'huella del mapa', partidas: [] });
  const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
  const malla = {
    archivo: `${ed.id} (modelo aproximado del mapa)`, esquema: 'mapa', unidad: 'metro', escalaUnidad: 1, escalaAplicada: 1, origenIfc: [0, 0, 0], centroPlanta: [0, 0], nivel: 0,
    caja: { min: [Math.min(...xs), 0, Math.min(...zs)], max: [Math.max(...xs), h, Math.max(...zs)] }, lotes, instancias: [], elementos,
    anclajes: { fachadas, techos, centro: [0, 0], huella: pts }, triangulos: lotes.reduce((s, l) => s + l.idx.length / 3, 0), omitidos: 0,
    ms: { wasm: 0, abrir: 0, geometria: 0, armar: 0, worker: 0, total: 0 },
  } as unknown as MallaIfc;
  const res: Resultado = {
    version: 'zeb-resultado/0.1', id: ed.id, nombre: 'Modelo aproximado del mapa', archivo: '', esquema: 'mapa', catalogo: '', origen_calculo: 'navegador',
    calidad: { elementos: els.length, sin_partida: els.length, partidas_inferidas: 0, fuente_volumen: { 'huella × altura del mapa': els.length }, avisos: {} },
    cantidades: {}, escenarios: {} as any, elementos: els,
  };
  return { malla, res, lados };
}
