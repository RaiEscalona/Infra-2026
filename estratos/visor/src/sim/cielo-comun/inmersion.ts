// Cielo Común · inmersión: pararse en la calle y mirar el cielo real de esa noche, con la contaminación lumínica del lugar.
// Usa el motor genérico de src/inmersion/. Cifras: brillo artificial modelado (VIIRS + Walker calibrado con Globe at Night,
// módulo boveda), brillo natural y lunar (Krisciunas y Schaefer 1991), magnitud límite estimada (Unihedron/Schaefer).
import type { Map as MLMap } from 'maplibre-gl';
import type { Contexto, Seleccion } from '../contrato';
import { entrarInmersion, cargarThree, DEG, dirAltAz, type EscenaInmersion } from '../../inmersion/motor';
import { edificiosCeldas } from '../../render/entorno_celdas';
import { edificiosDelMapa, mallaEdificios, relieve, elevaciones, calles, suelo, pEncendidas, type Edificio } from '../../inmersion/entorno';
import { crearCielo, cargarAstro, brilloNl, magANl, nlAMag, nelm, masaAire, eqVec, type ParamCielo } from '../../inmersion/cielo';
import { indexar, horizonte, dentro, tsl, fechaLocal, gammaEn } from './calc';
import { emision, hav } from '../boveda/modelo';
import { sunPosition } from '../../geo';

// RADIO: horizonte que tapa estrellas (como cielo-comun). RADIO_MALLA: edificios dibujados; cubre también la cámara de entrega
// (~430 m detrás del observador), para que el primer cuadro de Three calce con el último del mapa.
const RADIO_MALLA = 850;
const RADIO = 460, OJO = 1.7, NAT_SQM = 22.0, K_EXT = 0.2;

export const NOMBRES_ES: Record<string, string> = {
  Cru: 'Cruz del Sur', Ori: 'Orión', Sco: 'Escorpión', Sgr: 'Sagitario', Cen: 'Centauro', CMa: 'Can Mayor', CMi: 'Can Menor', Car: 'Quilla',
  Vel: 'Vela', Pup: 'Popa', Tau: 'Tauro', Gem: 'Géminis', Leo: 'Leo', Vir: 'Virgo', Lib: 'Libra', Aqr: 'Acuario', Cap: 'Capricornio',
  Psc: 'Peces', Ari: 'Aries', Cnc: 'Cáncer', UMa: 'Osa Mayor', UMi: 'Osa Menor', Cas: 'Casiopea', Cyg: 'Cisne', Lyr: 'Lira', Aql: 'Águila',
  Peg: 'Pegaso', And: 'Andrómeda', Per: 'Perseo', Aur: 'Auriga', Boo: 'Boyero', Her: 'Hércules', Oph: 'Ofiuco', Eri: 'Erídano', Gru: 'Grulla',
  Pav: 'Pavo', Tuc: 'Tucán', Hyi: 'Hidra Macho', Hya: 'Hidra', Crv: 'Cuervo', Lup: 'Lobo', Ara: 'Altar', TrA: 'Triángulo Austral', Mus: 'Mosca',
  Phe: 'Fénix', Dor: 'Dorado', Col: 'Paloma', Lep: 'Liebre', Cet: 'Ballena', PsA: 'Pez Austral', Crt: 'Copa', Cor: 'Corona Boreal', CrA: 'Corona Austral',
  Ind: 'Indio', Pic: 'Pintor', Ret: 'Retículo', Vol: 'Pez Volador', Cha: 'Camaleón', Aps: 'Ave del Paraíso', Oct: 'Octante', Mon: 'Unicornio',
  Del: 'Delfín', Sge: 'Flecha', Ser: 'Serpiente', Sct: 'Escudo', Tri: 'Triángulo', Dra: 'Dragón', Cep: 'Cefeo', Lac: 'Lagarto', Lyn: 'Lince',
  CVn: 'Lebreles', Com: 'Cabellera de Berenice', LMi: 'León Menor', Cam: 'Jirafa', Vul: 'Zorra', Equ: 'Caballito', Scl: 'Escultor', For: 'Horno',
  Cae: 'Cincel', Hor: 'Reloj', Ant: 'Máquina Neumática', Pyx: 'Brújula', Sex: 'Sextante', Mic: 'Microscopio', Tel: 'Telescopio', Nor: 'Escuadra',
  Cir: 'Compás', Men: 'Mesa', Ant2: '',
};

// ---------------------------------------------------------------- datos (cacheados entre entradas)
type Catalogo = { estrellas: [number, number, number, number, string, string][]; lineas: Record<string, [number, number][]>; nombres_con: Record<string, string> };
let catP: Promise<Catalogo> | null = null;
let celdasP: Promise<{ x: number; y: number; e: number[]; g: number }[]> | null = null;
let metaP: Promise<any> | null = null;
let comunasP: Promise<any[]> | null = null;
let ganP: Promise<{ lon: number; lat: number; sqm: number }[]> | null = null;
const json = (u: string) => fetch(u).then((r) => { if (!r.ok) throw new Error(`${r.status} ${u}`); return r.json(); });

function cargar(data: (r: string) => string) {
  catP ??= json(data('sim/cielo-comun/web/estrellas.json'));
  celdasP ??= json(data('sim/boveda/web/celdas_luz.geojson')).then((g) => g.features.map((f: any) => {
    const p = f.properties; return { x: p.x, y: p.y, g: p.g ?? 0, e: [14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24].map((a) => Number(p[`e${a}`] ?? 0)) };
  })).catch(() => []);
  metaP ??= json(data('sim/boveda/web/meta.json')).catch(() => ({}));
  comunasP ??= json(data('sim/boveda/web/comunas_luz.json')).catch(() => []);
  ganP ??= json(data('extra/web/globeatnight_chile.geojson')).then((g) => g.features
    .filter((f: any) => f.properties.sqm_mag_arcsec2 > 10 && f.properties.sqm_mag_arcsec2 < 23)
    .map((f: any) => ({ lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], sqm: f.properties.sqm_mag_arcsec2 }))).catch(() => []);
  return Promise.all([catP, celdasP, metaP, comunasP, ganP]);
}

/** Brillo artificial en el cenit (fracción del natural) con Walker (1977) calibrado (boveda), cuánto viene de < 8 km y de qué azimut. */
function luzArtificial(celdas: { x: number; y: number; e: number[]; g: number }[], C: number, lon: number, lat: number, anio: number) {
  let I = 0, Icerca = 0; const dir = new Float64Array(36);
  for (const c of celdas) {
    const d = hav(lon, lat, c.x, c.y); if (d >= 300) continue;
    const k = 0.01 * emision(c as any, anio) * Math.max(d, 1) ** -2.5;
    I += k;
    if (d < 8) Icerca += k;
    else {
      const y = Math.sin((c.x - lon) * DEG) * Math.cos(c.y * DEG), x = Math.cos(lat * DEG) * Math.sin(c.y * DEG) - Math.sin(lat * DEG) * Math.cos(c.y * DEG) * Math.cos((c.x - lon) * DEG);
      const az = ((Math.atan2(y, x) / DEG) + 360) % 360;
      dir[Math.floor(az / 10) % 36] += k;
    }
  }
  const lejos = I - Icerca;
  const sm = new Float32Array(36);
  for (let i = 0; i < 36; i++) sm[i] = (dir[(i + 35) % 36] + 2 * dir[i] + dir[(i + 1) % 36]) / 4;
  const media = sm.reduce((a, b) => a + b, 0) / 36;
  for (let i = 0; i < 36; i++) sm[i] = media > 0 ? sm[i] / media : 1;
  return { frac: I * C, cerca: I > 0 ? Icerca / I : 0.5, dir: sm, I, lejos };
}

/** Variante B (mismo criterio que index.ts): podio de 4 pisos + torre al 70 % lineal girada 30°, misma superficie. */
function proyectoEdificios(sel: Seleccion, pj: (lon: number, lat: number) => [number, number], variante: 'A' | 'B'): Edificio[] {
  const P = sel.proyecto; if (!P) return [];
  const ring = P.poligono.geometry.coordinates[0].map((q) => pj(q[0], q[1]));
  const pisos = Math.max(1, P.pisos || Math.round(P.altura / 3)); const hp = P.altura / pisos;
  if (variante !== 'B' || pisos <= 5) return [{ ring, h: P.altura, base: 0, uso: 1 }];
  const xa = ring.slice(0, -1); const cx = xa.reduce((s, p) => s + p[0], 0) / xa.length, cy = xa.reduce((s, p) => s + p[1], 0) / xa.length;
  const rot = 30 * DEG, s = 0.7;
  const torre = ring.map(([x, y]) => { const dx = (x - cx) * s, dy = (y - cy) * s; return [cx + dx * Math.cos(rot) - dy * Math.sin(rot), cy + dx * Math.sin(rot) + dy * Math.cos(rot)] as [number, number]; });
  const hT = (4 + Math.ceil((pisos - 4) / (s * s))) * hp;
  return [{ ring, h: 4 * hp, base: 0, uso: 1 }, { ring: torre, h: hT, base: 0, uso: 1 }];
}

const fmtN = (n: number) => n.toLocaleString('es-CL', { maximumFractionDigits: 0 });
const f1 = (n: number) => n.toLocaleString('es-CL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const hhmm = (h: number) => { const x = ((h % 24) + 24) % 24; return `${String(Math.floor(x)).padStart(2, '0')}:${String(Math.round((x % 1) * 60) % 60).padStart(2, '0')}`; };

type Modo = 'hoy' | 'natural' | 'proyecto';
export interface OpcionesEntrar { hora?: number; fecha?: string; modo?: Modo; constelaciones?: boolean; sinTransicion?: boolean }

export async function entrarCielo(ctx: Contexto, sel: Seleccion, op: OpcionesEntrar = {}): Promise<() => void> {
  const map = ctx.map as MLMap;
  const esc = ctx.escenario() as any;
  const fechaTxt: string = op.fecha ?? esc.fechaTxt ?? new Date().toISOString().slice(0, 10);
  const anioLuz = Math.min(2040, Math.max(2014, esc.anio ?? 2024));
  const variante: 'A' | 'B' = esc.variante ?? sel.proyecto?.variante ?? 'A';
  let [lon, lat] = sel.punto;
  const datos = cargar(ctx.data);
  const astroP = cargarAstro();

  // edificios antes del vuelo (vista actual) para elegir el punto de calle y hacia dónde mirar
  // con el mapa lejos (zoom < 15) la consulta decodificaría cientos de miles de huellas: se omite
  const pre = map.getZoom() >= 15 ? edificiosDelMapa(map, lon, lat, RADIO_MALLA) : { edificios: [] as Edificio[], fuente: '', zooms: {} };
  {
    const pj0 = (lo: number, la: number): [number, number] => [(lo - lon) * 111320 * Math.cos(lat * DEG), (la - lat) * 110540];
    const obs = [...pre.edificios, ...proyectoEdificios(sel, pj0, 'A')].map((e, id) => ({ xy: e.ring.flat(), h: e.h, id }));
    const ix = indexar(obs);
    if (dentro(ix, 0, 0) >= 0) {
      buscar: for (let r = 3; r < 120; r += 3) for (let a = 0; a < 360; a += 15) { const x = r * Math.sin(a * DEG), y = r * Math.cos(a * DEG); if (dentro(ix, x, y) < 0) { lon += x / (111320 * Math.cos(lat * DEG)); lat += y / 110540; break buscar; } }
    }
  }
  const dx = (sel.punto[0] - lon) * 111320 * Math.cos(lat * DEG), dy = (sel.punto[1] - lat) * 110540;
  const obs0 = pre.edificios.map((e, id) => ({ xy: e.ring.flatMap(([x, y]) => [x + dx, y + dy]), h: e.h, id }));
  const g0 = horizonte(indexar(obs0), 0, 0, 72, RADIO, OJO);
  // la calle: el azimut con el horizonte más bajo (suavizado); la mirada final sube hacia el polo sur celeste/centro del cielo
  let rumbo = 0, mejor = Infinity;
  for (let k = 0; k < 72; k++) { let s = 0; for (let j = -2; j <= 2; j++) s += g0[(k + j + 72) % 72]; if (s < mejor) { mejor = s; rumbo = k * 5; } }

  // precargas en paralelo al vuelo del mapa: Three, textura de la Vía Láctea (con mipmaps) y relieve
  const texP = cargarThree().then((T) => new T.TextureLoader().loadAsync(ctx.data('inmersion/via_lactea_4k.jpg'))).catch(() => null);
  const elevP = elevaciones(lon, lat, 10, 3);

  let hora = op.hora ?? (esc.hora >= 19 || esc.hora < 6 ? esc.hora : 23);
  if (hora < 12) hora += 24; // la noche corre de 18 a 30 (06:00 del día siguiente)
  let modo: Modo = op.modo ?? 'hoy';
  let constel = op.constelaciones ?? false;

  let salir: () => void = () => {};
  let frQuitar: () => void = () => {};
  salir = await entrarInmersion({
    map, lon, lat, ojo: OJO, rumbo: (op as any).rumbo ?? rumbo, miradaFinal: { alt: (op as any).alt ?? 48 }, duracionMirada: 4.3, rapido: op.sinTransicion,
    alSalir: () => { (window as any).__inmersion.estado = null; frQuitar(); },
    construir: async (e: EscenaInmersion) => {
      const { THREE, scene } = e;
      // R1: malla real (Google, R2) como entorno, pedida ya: el motor espera el detalle mostrando el progreso; null = respaldo
      const frP = e.fotorreal();   // velo con progreso real hasta que la malla quede nítida (máx. 120 s; red de Jean lenta)
      // R1: todos los edificios del entorno desde las celdas de sector2050 (Worker), no solo lo que el mapa tenga en pantalla
      const celdasEdP = edificiosCeldas(lon, lat, RADIO_MALLA, ctx.data('')).catch(() => [] as Edificio[]);
      const [cat, celdas, meta, comunas, gan] = await datos;
      const C = meta?.calibracion_gan?.C_mediana_obs_sobre_modelo ?? 0.383;

      // ---- entorno (se arma en trozos, cediendo el hilo, mientras el mapa sigue su vuelo)
      await e.teselas();
      let post = edificiosDelMapa(map, lon, lat, RADIO_MALLA);
      // si las teselas del punto aún no están "renderizables" (p. ej. al entrar dos veces seguidas), forzar cuadros y reintentar
      for (let i = 0; i < 8 && post.edificios.length < 4; i++) {
        map.triggerRepaint();
        await new Promise((r) => setTimeout(r, 300));
        post = edificiosDelMapa(map, lon, lat, RADIO_MALLA);
      }
      // solo las huellas de después del vuelo (zoom alto); las de antes pueden venir de teselas simplificadas
      const desdeCeldas = await celdasEdP;
      const eds: Edificio[] = desdeCeldas.length > post.edificios.length ? desdeCeldas : post.edificios.length > 3 ? post.edificios
        : pre.edificios.map((x) => ({ ...x, ring: x.ring.map(([a, b]) => [a + dx, b + dy] as [number, number]), holes: x.holes?.map((h) => h.map(([a, b]) => [a + dx, b + dy] as [number, number])), borde: undefined }));
      const ca = calles(THREE, map, lon, lat);
      const proyEds = proyectoEdificios(sel, (lo, la) => e.pj.xy(lo, la), variante);
      const obs = eds.map((x, id) => ({ xy: x.ring.flat(), h: x.h, id }));
      const ixTodo = indexar([...obs, ...proyEds.map((x, i) => ({ xy: x.ring.flat(), h: x.h, id: 90000 + i }))]);
      // observador al eje de la calle más cercana (a < 60 m), mirando a lo largo de ella; si no hay calle, fuera de las huellas
      let ox = 0, oy = 0, rumboCalle: number | undefined;
      {
        let mejorD = Infinity;
        for (const [x1, y1, x2, y2] of ca.ejes) {
          const L2 = (x2 - x1) ** 2 + (y2 - y1) ** 2; if (L2 < 4) continue;
          const t = Math.max(0, Math.min(1, (-x1 * (x2 - x1) - y1 * (y2 - y1)) / L2));
          const px = x1 + t * (x2 - x1), py = y1 + t * (y2 - y1), d = px * px + py * py;
          if (d < mejorD && d < 60 * 60 && dentro(ixTodo, px, py) < 0) { mejorD = d; ox = px; oy = py; rumboCalle = ((Math.atan2(x2 - x1, y2 - y1) / DEG) + 360) % 360; }
        }
        if (!Number.isFinite(mejorD) && dentro(ixTodo, 0, 0) >= 0) buscar: for (let r = 2; r < 150; r += 2) for (let a = 0; a < 360; a += 10) { const x = r * Math.sin(a * DEG), y = r * Math.cos(a * DEG); if (dentro(ixTodo, x, y) < 0) { ox = x; oy = y; break buscar; } }
      }
      const gUrb = horizonte(indexar(obs), ox, oy, 360, RADIO, OJO);
      // de los dos sentidos de la calle, el de horizonte más bajo
      if (rumboCalle != null) { const sum = (az: number) => { let t = 0; for (let k = -6; k <= 6; k++) t += gUrb[(Math.round(az) + k + 360) % 360]; return t; }; if (sum(rumboCalle + 180) < sum(rumboCalle)) rumboCalle = (rumboCalle + 180) % 360; }
      e.ojoEn(ox, -oy, (op as any).rumbo ?? rumboCalle ?? rumbo);   // el mapa ya puede bajar a la pose de entrega
      await e.ceder();
      const mEd = mallaEdificios(THREE, eds); scene.add(mEd);
      scene.add(ca.grupo);
      const sue = suelo(THREE); scene.add(sue);
      {
        const fr = await frP;
        if (fr) try {
          // con la malla real: fuera las cajas y el suelo procedurales; la malla va en tono nocturno (sin ventanas inventadas:
          // solo se oscurece y enfría su color horneado de día), y el observador se ajusta a un punto libre de la calle real
          // R1 (bug «cámara bajo la malla»): el ojo solo va sobre la malla si un raycast vertical confirma calle o plaza libre en
          // la pose final (suelo ≈ 0 del marco calibrado y nada encima); si no, buscarCalle, y si tampoco, sin malla (respaldo)
          const segura = (x: number, z: number) => { const s0 = fr.fr.alturaEn?.(x, z, 'suelo'), t0 = fr.fr.alturaEn?.(x, z, 'techo'); return s0 != null && Math.abs(s0) < 1.2 && (t0 == null || t0 - s0 < 0.6); };
          let okPose = segura(ox, -oy);
          if (!okPose) { const c = fr.fr.buscarCalle?.(ox, -oy, 30); if (c && segura(c.x, c.z)) { ox = c.x; oy = -c.z; e.ojoEn(ox, -oy, (op as any).rumbo ?? rumboCalle ?? rumbo); okPose = true; } }
          // si a nivel de calle no es seguro: VISTA DRON, 25–40 m sobre la azotea o la plaza, mirando al cielo (con la malla real)
          let altoDron: number | null = null;
          if (!okPose) {
            // sobre la altura de los vecinos: h_max a 150 m + 15 m (mín. 28 m); el cielo se mira desde ahí sin nada encima
            const hmax = Math.max(0, ...eds.filter((b) => { const c = b.ring[0]; return Math.hypot(c[0] - ox, c[1] - oy) < 150; }).map((b) => b.h));
            const t = fr.fr.alturaEn?.(ox, -oy, 'techo'); altoDron = Math.max(28, hmax + 15, (t ?? 0) + 15); e.ojoEn(ox, -oy, (op as any).rumbo ?? rumboCalle ?? rumbo, altoDron);
          }
          (window as any).__inmersion.cieloPose = { segura: okPose, dron: altoDron };
          e.camera.near = 0.5; e.camera.updateProjectionMatrix();   // nunca ver el interior de la malla de cerca
          mEd.visible = false; sue.visible = false;
          const noche = new THREE.Color(0.15, 0.16, 0.23);
          const teñir = () => fr.fr.raiz.traverse((o: any) => { const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []; for (const m of ms) if (m.isMeshBasicMaterial && !m.userData.r1Noche) { m.userData.r1Color = m.color.getHex(); m.color.copy(noche); m.userData.r1Noche = true; } });
          teñir(); const off = fr.fr.alCambiar(teñir);
          const c = fr.fr.buscarCalle?.(ox, -oy, 20); if (c) { ox = c.x; oy = -c.z; e.ojoEn(ox, -oy, (op as any).rumbo ?? rumboCalle ?? rumbo); }
          const q0 = (window as any).__inmersion; if (q0) q0.cieloFotorreal = true;
          const prevSalir = (window as any).__inmersion?.alSalirFr; void prevSalir; frQuitar = () => { off(); fr.fr.raiz.traverse((o: any) => { const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []; for (const m of ms) if (m.userData?.r1Noche) { m.color.setHex(m.userData.r1Color ?? 0xffffff); delete m.userData.r1Noche; } }); fr.fr.raiz.visible = true; };   // el mapa recupera la malla de día y visible
        } catch (err) { if (String(err).includes('pose-insegura')) { mEd.visible = true; sue.visible = true; } else console.warn('[cielo] fotorreal', err); }
      }
      await e.ceder();
      const mProy = proyEds.length ? mallaEdificios(THREE, proyEds, { proyecto: true }) : null;
      if (mProy) { mProy.material.uniforms.uCrece.value = 0; mProy.visible = false; scene.add(mProy); }
      const gProy = proyEds.length ? horizonte(ixTodo, ox, oy, 360, RADIO, OJO) : gUrb;
      await e.ceder();
      const relP = relieve(THREE, lon, lat, OJO, 30000, elevP);
      const rel = await relP; scene.add(rel.malla);
      await e.ceder();
      const gTer = rel.horizonte;

      // ---- cielo
      const est = cat.estrellas.map((s) => ({ ra: s[0], dec: s[1], v: s[2], k: s[3] }));
      const lineas = Object.values(cat.lineas).flat();
      const texVL = await texP;
      const cielo = crearCielo(THREE, { estrellas: est, lineas, texVL, viaLactea: texVL ? undefined : ctx.data('inmersion/via_lactea_4k.jpg'), lat });
      await e.ceder();
      scene.add(cielo.grupo);
      const luz = luzArtificial(celdas, C, lon, lat, anioLuz);
      const natZ = magANl(NAT_SQM);
      // Si hay ≥ 5 mediciones SQM de Globe at Night a < 3 km, el cenit de hoy usa su mediana (medido) y el modelo solo
      // aporta la forma y la tendencia al año del escenario; si no, el cenit es el del modelo (modelado).
      const cercanos = gan.filter((g) => hav(lon, lat, g.lon, g.lat) < 3).map((g) => g.sqm).sort((a, b) => a - b);
      const ganMed = cercanos.length >= 3 ? cercanos[Math.floor(cercanos.length / 2)] : null;
      const artModelo = natZ * luz.frac;
      const usaGan = ganMed != null && cercanos.length >= 5;
      const tendencia = anioLuz > 2024 ? luz.frac / Math.max(1e-9, luzArtificial(celdas, C, lon, lat, 2024).frac) : 1;
      const artHoy = usaGan ? Math.max(0, magANl(ganMed!) - natZ) * tendencia : artModelo;
      const P: ParamCielo = { natZ, artZ: artHoy, cerca: luz.cerca, dir: luz.dir, k: K_EXT, luna: { dir: [0, -1, 0], alt: -90, fase: 90, on: false } };
      const Astro = await astroP.catch(() => null);
      const obsA = Astro ? new Astro.Observer(lat, lon, 0) : null;

      // centros de constelaciones (promedio de sus estrellas de figura) para las etiquetas
      const centros = Object.entries(cat.lineas).map(([con, ls]) => {
        const ids = new Set(ls.flat()); let x = 0, y = 0, z = 0;
        for (const i of ids) { const v = eqVec(cat.estrellas[i][0], cat.estrellas[i][1]); x += v[0]; y += v[1]; z += v[2]; }
        const n = Math.hypot(x, y, z) || 1; return { con, v: new THREE.Vector3(x / n, y / n, z / n), nombre: NOMBRES_ES[con] ?? cat.nombres_con[con] ?? con };
      }).filter((c) => c.nombre);

      // ---- interfaz
      const comuna = comunas.length ? comunas.reduce((b: any, c: any) => (hav(lon, lat, c.lon, c.lat) < hav(lon, lat, b.lon, b.lat) ? c : b)) : null;
      const ui = e.ui;
      ui.innerHTML = `
        <style>
          .inm-ui-capa .inm-f{opacity:0;transition:opacity 1.2s ease .2s}
          .inm-ui-capa.inm-listo .inm-f{opacity:1}
          .inm-top{position:absolute;top:22px;left:0;right:0;text-align:center;font-size:12px;letter-spacing:.22em;text-transform:uppercase;color:rgba(233,231,245,.72);text-shadow:0 1px 8px #000}
          .inm-salir{position:absolute;top:16px;right:18px;pointer-events:auto;background:rgba(10,10,16,.35);color:#cfcbe6;border:1px solid rgba(167,139,250,.35);border-radius:999px;padding:7px 14px;font:11px ui-monospace,monospace;letter-spacing:.14em;cursor:pointer;backdrop-filter:blur(6px)}
          .inm-salir:hover{border-color:#a78bfa;color:#fff}
          .inm-abajo{position:absolute;left:0;right:0;bottom:22px;display:flex;flex-direction:column;align-items:center;gap:12px;text-shadow:0 1px 10px #000}
          .inm-cifra{font:200 64px/1 ui-sans-serif,system-ui,sans-serif;letter-spacing:-.02em;color:#f5f3ff;font-variant-numeric:tabular-nums}
          .inm-sub{font-size:12px;letter-spacing:.12em;color:rgba(233,231,245,.75);text-align:center}
          .inm-seg{pointer-events:auto;display:flex;gap:2px;padding:3px;border-radius:999px;background:rgba(10,10,16,.45);border:1px solid rgba(255,255,255,.08);backdrop-filter:blur(8px)}
          .inm-seg button{background:none;border:0;color:#bdb8d6;font:11px ui-monospace,monospace;letter-spacing:.12em;text-transform:uppercase;padding:8px 14px;border-radius:999px;cursor:pointer;transition:all .35s ease}
          .inm-seg button.on{background:rgba(167,139,250,.22);color:#fff;box-shadow:inset 0 0 0 1px rgba(167,139,250,.55)}
          .inm-seg button:disabled{opacity:.3;cursor:default}
          .inm-fila{pointer-events:auto;display:flex;align-items:center;gap:12px;font-size:11px;color:#bdb8d6;letter-spacing:.1em}
          .inm-fila input[type=range]{width:min(420px,60vw);accent-color:#a78bfa}
          .inm-chip{background:none;border:1px solid rgba(255,255,255,.14);color:#bdb8d6;border-radius:999px;padding:5px 11px;font:11px ui-monospace,monospace;letter-spacing:.1em;cursor:pointer}
          .inm-chip.on{border-color:#a78bfa;color:#fff}
          /* F4 (QA4 M2): fuentes plegadas tras ⓘ (antes tapaban la fila del Time-lapse) */
          .inm-info{position:absolute;right:18px;bottom:18px;pointer-events:auto;background:rgba(10,10,16,.45);color:#cfcbe6;border:1px solid rgba(255,255,255,.16);border-radius:999px;padding:6px 11px;font:11px ui-monospace,monospace;letter-spacing:.12em;cursor:pointer;backdrop-filter:blur(8px)}
          .inm-info[aria-expanded="true"]{border-color:#a78bfa;color:#fff}
          .inm-fuente{position:absolute;right:18px;bottom:56px;width:min(340px,calc(100vw - 32px));max-height:50vh;overflow:auto;pointer-events:auto;padding:12px 14px;border-radius:12px;background:rgba(10,10,16,.85);border:1px solid rgba(255,255,255,.1);font-size:10px;line-height:1.55;color:rgba(220,216,240,.85);letter-spacing:.03em;display:none}
          .inm-fuente.on{display:block}
          .inm-lbl{position:absolute;transform:translate(-50%,-50%);font:10px ui-monospace,monospace;letter-spacing:.18em;text-transform:uppercase;color:rgba(196,181,253,.55);white-space:nowrap;transition:opacity .6s}
          /* F4 (QA4 G4): móvil: botones en una fila arriba, encabezado debajo, controles compactos abajo */
          @media (max-width:640px){
            .inm-salir{top:10px;right:12px;padding:7px 11px;font-size:10px}
            .inm-top{top:52px;left:12px;right:12px;text-align:left;font-size:10px;letter-spacing:.12em;line-height:1.45}
            .inm-info{top:10px;bottom:auto;right:auto;left:12px;padding:6px 9px;font-size:10px}
            .inm-fuente{top:48px;bottom:auto;left:12px;right:12px;width:auto}
            .inm-abajo{bottom:12px;gap:8px}
            .inm-cifra{font-size:44px}.inm-sub{font-size:10.5px;padding:0 12px}
            .inm-seg button{padding:7px 9px;font-size:10px;letter-spacing:.06em}
            .inm-fila{flex-wrap:wrap;justify-content:center;gap:8px;padding:0 12px}
            .inm-fila input[type=range]{width:calc(100vw - 120px);order:3}
            .inm-fila .inm-h0,.inm-fila .inm-h1{display:none}
          }
        </style>
        <div class="inm-lbls"></div>
        <div class="inm-top inm-f"></div>
        <button class="inm-salir inm-ui inm-f" title="Salir (Esc)">SALIR · ESC</button>
        <div class="inm-abajo inm-f">
          <div class="inm-cifra">—</div>
          <div class="inm-sub"></div>
          <div class="inm-seg inm-ui">
            <button data-m="hoy">Hoy</button><button data-m="natural">Sin luz artificial</button><button data-m="proyecto" ${proyEds.length ? '' : 'disabled title="Dibuja un proyecto para compararlo"'}>Proyecto ${variante}</button>
          </div>
          <div class="inm-fila inm-ui">
            <button class="inm-chip" data-a="con">Constelaciones</button>
            <span class="inm-h0">19:00</span><input type="range" min="18.5" max="30" step="0.05"><span class="inm-h1">06:00</span>
            <button class="inm-chip" data-a="lapso">▶ Time-lapse</button>
          </div>
        </div>
        <button class="inm-info inm-ui inm-f" aria-expanded="false" title="Fuentes y método">ⓘ fuentes</button>
        <div class="inm-fuente inm-ui inm-f"></div>`;
      const $ = (s: string) => ui.querySelector(s) as HTMLElement;
      const rango = $('input[type=range]') as HTMLInputElement; rango.value = String(hora);
      $('.inm-salir').onclick = () => salir();
      $('.inm-info').onclick = () => { const f = $('.inm-fuente'); const on = !f.classList.contains('on'); f.classList.toggle('on', on); $('.inm-info').setAttribute('aria-expanded', String(on)); };
      const lbls = $('.inm-lbls');
      const lblEls = centros.map((c) => { const d = document.createElement('div'); d.className = 'inm-lbl'; d.textContent = c.nombre; d.style.opacity = '0'; lbls.appendChild(d); return d; });

      // ---- estado de la noche
      let artObj = modo === 'natural' ? 0 : artHoy, artAct = artObj;
      let lapso = false;
      let fecha = new Date(), solAlt = -30;
      const nombreSitio = (comuna?.comuna ?? '').toUpperCase();
      const latTxt = `${f1(Math.abs(lat))}°${lat < 0 ? 'S' : 'N'} ${f1(Math.abs(lon))}°${lon < 0 ? 'O' : 'E'}`;

      const contar = (art: number, g: Float32Array | Float32Array[]) => {
        const p: ParamCielo = { ...P, artZ: art };
        const lst = tsl(fecha, lon); let n = 0;
        const gs = Array.isArray(g) ? g : [g];
        for (const s of cat.estrellas) {
          const H = (lst - s[0]) * DEG, d = s[1] * DEG, la = lat * DEG;
          const alt = Math.asin(Math.sin(la) * Math.sin(d) + Math.cos(la) * Math.cos(d) * Math.cos(H)) / DEG;
          if (alt <= 0) continue;
          const az = ((Math.atan2(-Math.sin(H), Math.tan(d) * Math.cos(la) - Math.sin(la) * Math.cos(H)) / DEG) + 360) % 360;
          let tap = false; for (const gg of gs) if (alt * DEG <= gammaEn(gg, az)) { tap = true; break; }
          if (tap) continue;
          const b = brilloNl(p, alt, az, dirAltAz(alt, az));
          if (s[2] + K_EXT * (masaAire(alt) - 1) < nelm(nlAMag(b.nat + b.art + b.luna))) n++;
        }
        return n;
      };

      const actualizarTiempo = () => {
        marca = true;
        const h = ((hora % 24) + 24) % 24;
        const [y, m, d] = fechaTxt.split('-').map(Number);
        const base = new Date(Date.UTC(y, m - 1, d + (hora >= 24 ? 1 : 0)));
        fecha = fechaLocal(base.toISOString().slice(0, 10), h);
        solAlt = sunPosition(fecha, lat, lon).alt;
        cielo.orientar(lat, tsl(fecha, lon));
        if (Astro && obsA) {
          const eqL = Astro.Equator(Astro.Body.Moon, fecha, obsA, false, true), hL = Astro.Horizon(fecha, obsA, eqL.ra, eqL.dec, false);
          const eqLd = Astro.Equator(Astro.Body.Moon, fecha, obsA, true, true); const hLd = Astro.Horizon(fecha, obsA, eqLd.ra, eqLd.dec, false);
          const il = Astro.Illumination(Astro.Body.Moon, fecha);
          const eqS = Astro.Equator(Astro.Body.Sun, fecha, obsA, true, true); const hS = Astro.Horizon(fecha, obsA, eqS.ra, eqS.dec, false);
          P.luna = { dir: dirAltAz(hLd.altitude, hLd.azimuth), alt: hLd.altitude, fase: il.phase_angle, on: hLd.altitude > 0 };
          void hL;
          cielo.lunaEn(hLd.altitude, hLd.azimuth, dirAltAz(hS.altitude, hS.azimuth), il.phase_fraction, e.camera);
          (cielo as any)._sol = dirAltAz(hS.altitude, hS.azimuth); (cielo as any)._luna = hLd; (cielo as any)._fase = il.phase_fraction;
          cielo.planetas([Astro.Body.Venus, Astro.Body.Jupiter, Astro.Body.Mars, Astro.Body.Saturn, Astro.Body.Mercury].map((b) => {
            const q = Astro.Equator(b, fecha, obsA, false, true); return { ra: q.ra * 15, dec: q.dec, mag: Astro.Illumination(b, fecha).mag };
          }));
        }
        const pe = pEncendidas(h);
        for (const mm of [mEd, mProy]) mm?.material.uniforms.uP.value.set(pe.res, pe.ofi, pe.otr);
        $('.inm-top').textContent = `${nombreSitio ? nombreSitio + ' · ' : ''}${latTxt} · ${fecha.toLocaleDateString('es-CL', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric', timeZone: 'America/Santiago' })} · ${hhmm(h)}`;
        recontar();
      };

      let marca = true;
      let nHoy = 0, nNat = 0, nProy = 0, nNatProy = 0;
      const recontar = () => {
        nNat = contar(0, [gUrb, gTer]);
        nHoy = contar(artHoy, [gUrb, gTer]);
        nProy = proyEds.length ? contar(artHoy, [gProy, gTer]) : nHoy;
        nNatProy = proyEds.length ? contar(0, [gProy, gTer]) : nNat;
        pintarCifra();
      };
      const pintarCifra = () => {
        marca = true;
        const n = modo === 'natural' ? nNat : modo === 'proyecto' ? nProy : nHoy;
        $('.inm-cifra').textContent = fmtN(n);
        const sub = modo === 'natural' ? `estrellas a simple vista sin luz artificial · los edificios y cerros igual tapan parte`
          : modo === 'proyecto' ? `estrellas visibles con el proyecto ${variante} · la torre tapa ${fmtN(nHoy - nProy)} de las que hoy se ven y ${fmtN(nNat - nNatProy)} del cielo sin luz`
          : `estrellas visibles · de las ~${fmtN(nNat)} que habría sin luz artificial`;
        $('.inm-sub').textContent = sub;
        const sqmZ = nlAMag(natZ + (modo === 'natural' ? 0 : artHoy) + (P.luna.on ? brilloNl(P, 90, 0, [0, 1, 0]).luna : 0));
        const pctTxt = (x: number) => (x >= 10 ? `${fmtN(x)}×` : `${fmtN(x * 100)} %`);
        const brillo = modo === 'natural' ? '<b style="color:rgba(220,215,245,.75)">Cielo natural</b> (22,0 mag/arcsec² en el cenit).'
          : usaGan ? `<b style="color:rgba(220,215,245,.75)">Cielo de hoy: medido</b>, mediana de ${cercanos.length} lecturas SQM de Globe at Night a menos de 3 km (${f1(ganMed!)} mag/arcsec²)${tendencia !== 1 ? `, llevada a ${anioLuz} con la tendencia VIIRS` : ''}. El modelo VIIRS + Walker (1977) calibrado da ${f1(nlAMag(natZ + artModelo))}.`
          : `<b style="color:rgba(220,215,245,.75)">Brillo artificial ${pctTxt(luz.frac)} del natural: modelado</b> (VIIRS ${anioLuz} + Walker 1977, calibrado con ${meta?.calibracion_gan?.n_mediciones_sqm ?? 286} SQM de Globe at Night).${ganMed ? ` Globe at Night a menos de 3 km: ${f1(ganMed)} (n = ${cercanos.length}).` : ''}`;
        $('.inm-fuente').innerHTML = `${brillo} Cenit ≈ ${f1(sqmZ)} mag/arcsec²; magnitud límite ≈ ${f1(nelm(sqmZ))} (estimado, Schaefer/Unihedron).
          ${P.luna.on ? `Luna sobre el horizonte, ${Math.round(((cielo as any)._fase ?? 0) * 100)} % iluminada (brillo de Krisciunas y Schaefer 1991).` : 'Luna bajo el horizonte.'} Ventanas y luminarias: ilustrativas.`;
        ui.querySelectorAll('.inm-seg button').forEach((b) => b.classList.toggle('on', (b as HTMLElement).dataset.m === modo));
        $('[data-a=con]').classList.toggle('on', constel);
        $('[data-a=lapso]').classList.toggle('on', lapso);
      };
      const ponerModo = (m: Modo) => {
        modo = m; artObj = m === 'natural' ? 0 : artHoy;
        if (mProy) mProy.visible = true;
        pintarCifra();
      };
      ui.querySelectorAll('.inm-seg button').forEach((b) => ((b as HTMLElement).onclick = () => ponerModo((b as HTMLElement).dataset.m as Modo)));
      $('[data-a=con]').onclick = () => { constel = !constel; pintarCifra(); };
      $('[data-a=lapso]').onclick = () => { lapso = !lapso; pintarCifra(); };
      rango.oninput = () => { hora = Number(rango.value); actualizarTiempo(); };

      actualizarTiempo();
      cielo.fijar({ ...P, artZ: artAct });

      // color del resplandor (para niebla, muros y suelo) según el brillo artificial
      const colArt = new THREE.Color(1.0, 0.62, 0.34);
      const tmp = new THREE.Vector3(); const tmpC = new THREE.Color();
      let tCont = 0;
      let notaPrev = -1;
      e.alCuadro((t, dt) => {
        let cambio = marca; marca = false;
        if (lapso) cambio = true;
        if (Math.abs(artObj - artAct) > natZ * 0.002) cambio = true;
        if (Math.abs((constel ? 1 : 0) - cielo.uLin.uOp.value) > 0.002) cambio = true;
        if (mProy && Math.abs((modo === 'proyecto' ? 1 : 0) - mProy.material.uniforms.uCrece.value) > 0.002) cambio = true;
        if (lapso) { hora += dt * 0.6; if (hora > 30) hora = 18.5; rango.value = String(hora); tCont += dt; if (tCont > 0.25) { tCont = 0; actualizarTiempo(); } else cielo.orientar(lat, tsl(new Date(fecha.getTime() + 0), lon)); }
        artAct += (artObj - artAct) * Math.min(1, dt * 2.2);
        cielo.fijar({ ...P, artZ: artAct });
        const noche = Math.min(e.progreso(), Math.max(0, Math.min(1, (-solAlt - 4) / 12)));
        if (noche !== notaPrev) { cambio = true; notaPrev = noche; }
        cielo.uBov.uNoche.value = noche; cielo.uEst.uNoche.value = noche;
        cielo.uLin.uOp.value += ((constel ? 1 : 0) - cielo.uLin.uOp.value) * Math.min(1, dt * 3);
        cielo.alCuadro(t, e.camera, e.renderer);
        if ((cielo as any)._sol) cielo.lunaEn((cielo as any)._luna.altitude, (cielo as any)._luna.azimuth, (cielo as any)._sol, (cielo as any)._fase, e.camera);
        // resplandor del horizonte → niebla y reflejo en muros
        // mismo mapeo que la bóveda (cielo.ts): color del cielo a ~5° (niebla) y del cielo medio (luz sobre muros y suelo)
        const lin = (L: number) => 0.0016 * Math.pow(L, 0.62) * 1.6;
        const mix = artAct / (artAct + natZ * 2.5);
        tmpC.setRGB(0.55, 0.62, 0.85).lerp(colArt, mix).multiplyScalar(lin((natZ * 2.5 + artAct * 2.6) / 54) * 0.85);
        const crep = new THREE.Color(0.2, 0.2, 0.3).multiplyScalar(0.25);
        tmpC.lerp(crep, 1 - noche);
        const dens = 0.00035 + 0.0009 * Math.min(1, artAct / (natZ * 30));
        for (const mm of [mEd, mProy, sue, ...ca.grupo.children.slice(0, 1)]) {
          const u = mm?.material?.uniforms; if (!u) continue;
          u.uNiebla.value.copy(tmpC); u.uNieblaD.value = dens; if (u.uCielo) u.uCielo.value.copy(tmpC).multiplyScalar(0.7);
          if (u.uNoche) u.uNoche.value = noche;
          if (u.uCalle) u.uCalle.value.setRGB(1.0, 0.6, 0.28).multiplyScalar(0.03 * noche * (ca.nLuminarias > 0 ? 1 : 0.4));
        }
        rel.malla.material.uniforms.uNiebla.value.copy(tmpC); rel.malla.material.uniforms.uNieblaD.value = dens * 0.35; rel.malla.material.uniforms.uCielo.value.copy(tmpC);
        const lunaW = P.luna.on ? Math.max(0, (cielo as any)._fase ?? 0) : 0;
        rel.malla.material.uniforms.uLuna.value.set(...P.luna.dir, lunaW);
        ca.matL.uniforms.uNoche.value = noche; ca.matC.uniforms.uNoche.value = noche;
        if (mProy) { const u = mProy.material.uniforms; const obj = modo === 'proyecto' ? 1 : 0; u.uCrece.value += (obj - u.uCrece.value) * Math.min(1, dt * 1.8); mProy.visible = u.uCrece.value > 0.003; u.uNoche.value = noche; }
        // etiquetas de constelaciones
        const op = cielo.uLin.uOp.value; const W = window.innerWidth, Hh = window.innerHeight;
        const M = cielo.uEst.uEq2W.value;
        centros.forEach((c, i) => {
          const el = lblEls[i];
          if (op < 0.02) { if (el.style.opacity !== '0') el.style.opacity = '0'; return; }
          tmp.copy(c.v).applyMatrix3(M);
          if (tmp.y < 0.08) { el.style.opacity = '0'; return; }
          tmp.multiplyScalar(1000).add(e.camera.position).project(e.camera);
          if (tmp.z > 1 || Math.abs(tmp.x) > 1.1 || Math.abs(tmp.y) > 1.1) { el.style.opacity = '0'; return; }
          el.style.left = `${((tmp.x + 1) / 2) * W}px`; el.style.top = `${((1 - tmp.y) / 2) * Hh}px`; el.style.opacity = String(op * 0.9);
        });
        return cambio;
      });

      (window as any).__inmersion.estado = {
        get modo() { return modo; }, ponerModo, get n() { return { hoy: nHoy, natural: nNat, proyecto: nProy, naturalProyecto: nNatProy }; },
        luz, sqmCenit: nlAMag(natZ + artHoy), sqmModelo: nlAMag(natZ + artModelo), usaGan, nelmHoy: nelm(nlAMag(natZ + artHoy)), ganMed, nGan: cercanos.length,
        observador: [ox, oy], zoomsEdif: post.zooms, horizonteUrbano: Array.from(gUrb, (x) => x / DEG), horizonteProyecto: Array.from(gProy, (x) => x / DEG), edificios: eds.length, fuenteEdif: post.edificios.length ? post.fuente : pre.fuente, relieve: rel.ok, luminarias: ca.nLuminarias, rumbo: (op as any).rumbo ?? rumboCalle ?? rumbo,
        ponerHora: (h: number) => { hora = h < 12 ? h + 24 : h; rango.value = String(hora); actualizarTiempo(); },
        constelaciones: (on: boolean) => { constel = on; pintarCifra(); },
        mirar: (alt: number, az: number, fov?: number) => { e.mirada.alt = alt; e.mirada.az = az; if (fov) e.mirada.fov = fov; },
        luna: () => (cielo as any)._luna,
      };
    },
  });
  return salir;
}

/** Contexto mínimo desde el visor (para probar con window.__inmersion.entrar mientras el núcleo no tiene el botón). */
function ctxGlobal(): Contexto | null {
  const v = (window as any).__visor; if (!v?.map) return null;
  return { map: v.map, data: (r: string) => `/data/${r}`, escenario: () => v.sims?.escenario ?? { fecha: new Date(), anio: 2024 }, alCambiarEscenario: () => {}, panel: () => document.createElement('div') };
}
const w = window as any;
w.__inmersion = Object.assign(w.__inmersion ?? {}, {
  entrar: (lon: number, lat: number, op: OpcionesEntrar & { proyecto?: Seleccion['proyecto'] } = {}) => {
    const ctx = ctxGlobal(); if (!ctx) throw new Error('visor no listo');
    return entrarCielo(ctx, { tipo: op.proyecto ? 'proyecto' : 'punto', punto: [lon, lat], proyecto: op.proyecto }, op);
  },
});
