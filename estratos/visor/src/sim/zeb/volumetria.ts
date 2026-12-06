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

/** Ángulo (rad) del lado más largo del polígono en el plano x-z: el eje con que se alinean equipos, paneles y plantas. */
export function ejePrincipal(P: [number, number][]): number {
  let best = 0, ang = 0;
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > best) { best = L; ang = Math.atan2(b[1] - a[1], b[0] - a[0]); } }
  return ang;
}
export function dentroPoli(P: [number, number][], x: number, z: number): boolean {
  let ins = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < ((P[j][0] - P[i][0]) * (z - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) ins = !ins;
  return ins;
}
export function distBorde(P: [number, number][], x: number, z: number): number {
  let m = Infinity;
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(a[0] + t * dx - x, a[1] + t * dz - z)); }
  return m;
}
/** Un rectángulo (centro, ancho a lo largo del eje, fondo perpendicular, ángulo) cabe en el polígono con un margen libre a cada borde. */
export function rectCabe(P: [number, number][], cx: number, cz: number, ancho: number, fondo: number, ang: number, margen: number): boolean {
  const c = Math.cos(ang), s = Math.sin(ang);
  for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) {
    const x = cx + (u * ancho / 2) * c - (v * fondo / 2) * s, z = cz + (u * ancho / 2) * s + (v * fondo / 2) * c;
    if (!dentroPoli(P, x, z) || distBorde(P, x, z) < margen) return false;
  }
  return true;
}
/** Centros de una grilla alineada al eje, con paso (du, dv), cuyos rectángulos caben con margen; opcionalmente fuera de zonas ocupadas. */
export function grillaAlineada(P: [number, number][], ang: number, du: number, dv: number, ancho: number, fondo: number, margen: number, libre: (x: number, z: number) => boolean = () => true): [number, number][] {
  const c = Math.cos(ang), s = Math.sin(ang), U = P.map(([x, z]) => x * c + z * s), V = P.map(([x, z]) => -x * s + z * c), out: [number, number][] = [];
  for (let u = Math.min(...U) + du / 2; u < Math.max(...U); u += du) for (let v = Math.min(...V) + dv / 2; v < Math.max(...V); v += dv) {
    const x = u * c - v * s, z = u * s + v * c; if (rectCabe(P, x, z, ancho, fondo, ang, margen) && libre(x, z)) out.push([x, z]);
  }
  return out;
}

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

export async function volumetria(ed: EdificioSel): Promise<{ malla: MallaIfc; res: Resultado; lados: Lado[]; aMarco: (ll: number[]) => [number, number] }> {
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
  // (1) Ventanas SUPUESTAS por regla: piso a piso según uso (vivienda 2,6 m: altura libre mínima OGUC 4.1.1 + losa; Prat-Lira mide 2,50 m;
  //     oficinas y comercio 3,5 m, supuesto), ~25 % de vidrio por fachada y ~25 % de vidrio por fachada (rango típico de vivienda 20-35 %), vanos de 1,4 × 1,3 m.
  const uso = String(ed.props?.class ?? ed.props?.clase ?? ed.props?.subtype ?? ''), PISO = /office|commercial|retail|oficina|comerc/i.test(uso) ? 3.5 : 2.6, WWR = 0.25, VW = 1.4, VH = 1.3, pisos = Math.max(1, Math.round(h / PISO));
  let nv = 0;
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 2.5) return;
    const tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L, nx = -tz, nz = tx, porPiso = Math.max(1, Math.floor((L * PISO * WWR) / (VW * VH)));
    const paso = L / porPiso, o = orientDe(azimut(nx, nz));
    for (let k = 0; k < pisos; k++) for (let j = 0; j < porPiso; j++) {
      const s = paso * (j + 0.5), y0 = k * PISO + 0.9; if (y0 + VH > h - 0.3) continue;
      const cx = a[0] + tx * s + nx * 0.03, cz = a[1] + tz * s + nz * 0.03, dx = tx * VW / 2, dz = tz * VW / 2;
      const tri = [cx - dx, y0, cz - dz, cx + dx, y0, cz + dz, cx + dx, y0 + VH, cz + dz, cx - dx, y0, cz - dz, cx + dx, y0 + VH, cz + dz, cx - dx, y0 + VH, cz - dz];
      const guid = `${ed.id}#v${++nv}`, li = lote(guid, 'ventana', [0.55, 0.7, 0.82, 0.5], tri);
      elementos.push({ expressId: 2000 + nv, guid, ifcTipo: 'IFCWINDOW', tipo: 'ventana', partes: [{ lote: li, inicio: 0, cuenta: 6 }] });
      els.push({ guid, clase: 'IFCWINDOW', nombre: `Ventana supuesta ${ORIENT_TXT[o]} piso ${k + 1}`, piso: `Piso ${k + 1}`, volumen_m3: 0, fuente_volumen: `regla: 25 % de vidrio, un piso cada ${PISO} m (supuesto)`, partidas: [] });
    }
  });
  // (2) Equipos de techo SUPUESTOS: en edificios de 9 m o más, 1 a 3 bloques (clima, estanques, salas de máquinas) que ocupan ~20 % de la cubierta.
  if (h >= 9) {
    // centros candidatos de una grilla alineada al edificio, ordenados por lejanía al borde; cada bloque cabe con 0,5 m de margen y no se topa con otro
    const ang = ejePrincipal(pts), c = Math.cos(ang), s = Math.sin(ang), n = ed.area_m2 > 400 ? 3 : ed.area_m2 > 150 ? 2 : 1;
    let lado = Math.max(1.5, Math.min(6, Math.sqrt((ed.area_m2 * 0.2) / n)));
    let puestos: [number, number][] = [];
    for (let intento = 0; intento < 4 && !puestos.length; intento++, lado *= 0.75) {
      const cand = grillaAlineada(pts, ang, 1, 1, lado, lado, 0.5).sort((p, q) => distBorde(pts, q[0], q[1]) - distBorde(pts, p[0], p[1]));
      for (const p of cand) { if (puestos.length >= n) break; if (puestos.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > lado * 1.5 + 1)) puestos.push(p); }
    }
    lado /= 0.75;
    puestos.forEach(([cx, cz], k) => {
      const e = lado / 2, y0 = h, y1 = h + 1.4;
      const cc = [[-e, -e], [e, -e], [e, e], [-e, e]].map(([u, v]) => [cx + u * c - v * s, cz + u * s + v * c]), tri: number[] = [];
      for (let q = 0; q < 4; q++) { const p0 = cc[q], p1 = cc[(q + 1) % 4]; tri.push(p0[0], y0, p0[1], p1[0], y0, p1[1], p1[0], y1, p1[1], p0[0], y0, p0[1], p1[0], y1, p1[1], p0[0], y1, p0[1]); }
      tri.push(cc[0][0], y1, cc[0][1], cc[1][0], y1, cc[1][1], cc[2][0], y1, cc[2][1], cc[0][0], y1, cc[0][1], cc[2][0], y1, cc[2][1], cc[3][0], y1, cc[3][1]);
      const guid = `${ed.id}#equipo${k + 1}`, li = lote(guid, 'otro', [0.55, 0.56, 0.6, 1], tri);
      elementos.push({ expressId: 3000 + k, guid, ifcTipo: 'IFCBUILDINGELEMENTPROXY', tipo: 'otro', partes: [{ lote: li, inicio: 0, cuenta: tri.length / 3 }] });
      els.push({ guid, clase: 'IFCBUILDINGELEMENTPROXY', nombre: 'Equipos de clima y salas de máquinas (supuesto)', piso: 'Cubierta', volumen_m3: lado * lado * 1.4, fuente_volumen: 'regla: ~20 % de la cubierta en edificios de 9 m o más (supuesto)', partidas: [] });
    });
  }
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
  const [lon0, lat0] = ed.centro, kx = 111320 * Math.cos((lat0 * Math.PI) / 180), r0 = ed.geom.coordinates[0].slice(0, -1) as [number, number][];
  const px = r0.map(([lo]) => (lo - lon0) * kx), pz = r0.map(([, la]) => -(la - lat0) * 110540), cx0 = (Math.min(...px) + Math.max(...px)) / 2, cz0 = (Math.min(...pz) + Math.max(...pz)) / 2;
  return { malla, res, lados, aMarco: (ll) => [(ll[0] - lon0) * kx - cx0, -(ll[1] - lat0) * 110540 - cz0] };
}
