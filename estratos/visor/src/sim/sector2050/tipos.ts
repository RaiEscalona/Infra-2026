// El sector 2050 · etapa ① (escena base con objetos e ID). Tipos del diseño de Grass
// (investigacion/equipo/13_escena_base_diseno_grass.md §3 y §8). Solo tipos y constantes: sin dependencias.
import type { Polygon, Geometry } from 'geojson';

export type Conf = 'A' | 'B' | 'C' | 'S';
export const CONFS: Conf[] = ['A', 'B', 'C', 'S'];
/** Atributo con valor, fuente (id de snapshot.json → fuentes) y confianza (A oficial probado · B oficial no probado o abierto
 *  incompleto · C inferido · S supuesto editable). */
export interface Attr<T = unknown> { v: T | null; src: string; conf: Conf }

export type TipoObjeto =
  | 'edificio' | 'techo' | 'fachada' | 'tramo' | 'vereda' | 'arbol' | 'estacionamiento' | 'manzana'
  | 'sitio' | 'luminaria' | 'cable';
export const TIPOS: TipoObjeto[] = ['edificio', 'techo', 'fachada', 'tramo', 'vereda', 'arbol', 'estacionamiento', 'manzana', 'sitio', 'luminaria', 'cable'];

export type Dominio = 'bnup' | 'fiscal_municipal' | 'fiscal_otro' | 'privado' | 'copropiedad' | 'desconocido';

export interface Objeto {
  id: string;
  tipo: TipoObjeto;
  ancla: [number, number];             // lon, lat (decide corte, comuna y celda)
  geom: Geometry;                      // huella, línea o punto (lon/lat)
  cut: string | 'compartido';
  comunas?: string[];                  // solo si cut = 'compartido'
  generado: boolean;
  gen?: { regla: string; version: string };
  padre?: string;                      // id del objeto padre (techo, fachada, vereda, sitio, luminaria gen., cable)
  attrs: Record<string, Attr>;
}

export interface Receptor {
  id: string;
  tipo: 'vereda' | 'fachada' | 'manzana' | 'cielo';
  pos?: [number, number];
  cut: string;
  peso: Attr<number>;
  ref?: string;                        // objeto asociado (vereda, fachada, manzana)
}

export interface EntradasComuna {
  cut: string; nombre: string;
  zona_luminica: Attr<string>;
  ruido_mapa_mma: Attr<boolean>;
  aporte_min_espacio_publico_pct: Attr<number>;
  pob_comuna: Attr<number>;
  inversion_anual_ref_mclp: Attr<number>;
  mantencion_anual_ref_mclp: Attr<number>;
  anios_ventana: number;
}

export type Calidad = Partial<Record<TipoObjeto, Record<Conf, number>>>;

export interface Pedazo {
  cut: string;
  nombre: string;
  objetos_ids: string[];
  pob: number; pob_60: number;
  B_ref: number; Mant_ref: number;           // millones de CLP (ventana completa / anual)
  B_ref_attr: Attr<number>; Mant_ref_attr: Attr<number>;
  entradas: EntradasComuna;
  calidad: Calidad;
  area_m2: number;                           // solo para mostrar (grilla de 10 m), no entra al optimizador
  ancla: [number, number];                   // punto para dibujar el pilar DENTRO del pedazo (§7.2)
}

export interface CorteListo {
  snapshot_id: string;
  corte: Polygon;
  objetos: Objeto[];
  contexto: Objeto[];
  receptores: Receptor[];
  pedazos: Pedazo[];
  compartidos: string[];
  avisos: string[];
  ms: number;
  tiempos: Record<string, number>;
  /** Tope de optimización (§7.1): ~2.000 candidatos o 4 km². */
  sobre_tope: boolean;
}

/** Estados de una regla (§6). Faltar un dato nunca produce 'permitida'. */
export type EstadoRegla = 'permitida' | 'condicionada' | 'excluida';
export interface ResultadoRegla { estado: EstadoRegla; llave?: string; autoridad?: string; dato_faltante?: string[]; motivo: string }

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// Etapas ② a ⑧ (doc 14, §3). Contrato entre etapas: el nombre del campo es el contrato; una etapa
// no cambia los campos de otra. Dueño del archivo: P1. Pedir cambios en PEDIDOS.md.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

// ── Actor y horizontes (§2.1, §2.2) ──────────────────────────────────────────────────────────────
export type Actor =
  | { tipo: 'municipio'; cuts: string[] }
  | { tipo: 'organismo_publico'; nombre: string }
  | { tipo: 'privado'; nombre?: string; predios: string[] };
export type Relacion = 'directo' | 'permiso' | 'convenio' | 'incentivo';
export interface Horizontes { t0: number; H_ejec: number; H_eval: number | 'vida_util' }
/** Tramos de ejecución de hasta 4 años (§2.2): H_ejec=10 → [{0,4},{4,4},{8,2}] (años desde t0). */
export interface Tramo { b: number; desde: number; anios: number }
export function tramos(H_ejec: number): Tramo[] {
  const out: Tramo[] = []; let d = 0, b = 0;
  while (d < H_ejec) { const a = Math.min(4, H_ejec - d); out.push({ b: b++, desde: d, anios: a }); d += a; }
  return out;
}
/** Moneda por actor (§2.1). Precios Sociales 2026 (SNI), pesos al 31-12-2025. */
export interface Moneda { tasa: number; clp_kwh: number; clp_tco2_no_elec: number; con_iva: boolean }
export const MONEDA_PUBLICA: Moneda = { tasa: 0.055, clp_kwh: 124.8, clp_tco2_no_elec: 71801, con_iva: false };
export const MONEDA_PRIVADA: Moneda = { tasa: 0.08, clp_kwh: 0, clp_tco2_no_elec: 0, con_iva: true }; // clp_kwh: tarifa del cliente (verificar)
export interface Hito { id: string; anio: number; meta: number; indicador: string; fuente: string; url?: string; conf: Conf }

// ── Catálogo (dueño: etapa ②) ────────────────────────────────────────────────────────────────────
export interface Rango { lo: number; c: number; hi: number }
export interface Citado<T> { v: T; fuente: string; url?: string; conf: Conf }
export type MedidaId =
  | 'arbol_vereda' | 'arbol_porte_bajo' | 'toldo' | 'fv' | 'techo_frio' | 'zona30' | 'asfalto_silencioso'
  | 'led_calido_fco' | 'retiro_cables_desuso' | 'parking_a_plaza';
/** Parámetro físico de una medida (§5): el efecto se calcula en fisica.ts, no se guarda ya calculado. */
export interface ParamEfecto { indicador: Indicador; param: string; valor: Citado<Rango | number | string>; nota?: string }
/** Cómo se dibuja una acción en la escena del plan (§10). */
export interface RenderSpec {
  forma: 'copa' | 'prisma' | 'capa_techo' | 'linea' | 'poligono' | 'circulo' | 'linea_retirada';
  color: string; altura_m?: number; base_m?: number; ancho_px?: number;
}
export interface Medida {
  id: MedidaId;
  familia: string;                    // agrupa proyectos para 5.000 UTM (8.4)
  nombre_idi: string;
  aplica_a: TipoObjeto[];
  capex: Citado<Rango>;               // CLP 2026 por unidad
  unidad: 'u' | 'm2' | 'ml' | 'kWp';
  opex_anual: Citado<Rango>;
  vida_util: Citado<number>;
  duracion_obra_meses: Citado<number>;
  efectos: ParamEfecto[];
  render: RenderSpec;
}
export interface Opcion { id: string; medidas: MedidaId[]; tipo_objeto: TipoObjeto }

// ── Candidatos (dueño: etapa ②) ──────────────────────────────────────────────────────────────────
export interface Candidato {
  id: string;                         // 'cand:<objeto_id>:<opcion_id>'
  objeto_id: string; opcion_id: string;
  relacion: Relacion;
  paga: { cut: string; frac: number }[];
  cantidad: number;
  capex: Rango; opex_anual: Rango; cae: Rango;   // CLP 2026
  p_adopcion?: Citado<number>;
  costo_incentivo?: Rango;
  params: Record<string, number | string>;
}

// ── Veredictos (dueño: etapa ③) ──────────────────────────────────────────────────────────────────
export interface Cita { norma: string; articulo: string; url: string; version_consultada: string }
export interface Llave {
  id: string; autoridad: string; mecanismo: Cita;
  plazo_meses: Rango; costo: Rango; prob: Citado<number>;
  municipio_puede_solo: boolean;
}
export interface Veredicto {
  candidato_id: string;
  estado: EstadoRegla;
  reglas: { regla_id: string; resultado: 'pasa' | 'falla' | 'condiciona' | 'sin_dato'; cita: Cita }[];
  llaves: Llave[];
  datos_faltantes: string[];
  inicio_min: number;                 // meses desde t0
  motivo: string;
  /** Extensión (§6.1 vigencia y R18): veredicto por tramo si cambia dentro de la ventana; fijada por decisión formal. */
  por_tramo?: Record<number, EstadoRegla>;
  fija?: boolean;
}

// ── Física (dueño: etapa ② física / ⑦) ──────────────────────────────────────────────────────────
export type Indicador = 'sombra' | 'ruido_d' | 'ruido_n' | 'energia' | 'co2_no_elec' | 'co2_incorp' | 'luz_fhs' | 'area_verde' | 'cable';
export const INDICADORES: Indicador[] = ['sombra', 'ruido_d', 'ruido_n', 'energia', 'co2_no_elec', 'co2_incorp', 'luz_fhs', 'area_verde', 'cable'];
export interface MatrizImpacto {
  metodo_version: string;
  base: { indicador: Indicador; receptor_id: string; valor: number }[];
  /** paso = índice del paso solar; bloque = bloque de años y (§5.2, opcional: sin él es un solo bloque). */
  cobertura: { receptor_id: string; paso: number; cands: string[]; base_cubierto: boolean; bloque?: number }[];
  efecto: { indicador: Indicador; receptor_id: string; candidato_id: string; valor: Rango }[];
  perfil_anual: Record<string, number[]>;
  /** Grupos de cobertura ya comprimidos (fisica.ts, P2): s_g ≤ Σ coef·x_{cands}; cands '<cand>' o '<cand>@<b>'. */
  grupos?: { id: string; bloque: number; peso: number; n_pares?: number; cut: string; mz?: string; cands: string[]; coef: number[] }[];
}

// ── Plan (dueño: etapa ④ elige, etapa ⑤ compila) ────────────────────────────────────────────────
export interface Plan {
  plan_id: string; run_id: string; padre?: string;
  snapshot_id: string; actor: Actor;
  horizontes: Horizontes;
  acciones: Cambio[];
  indicadores: Record<string /*cut|'total'*/, Partial<Record<Indicador, Rango>>>;
  punto_frente?: { eje_adaptacion: number; eje_mitigacion: number; referencia: Record<string, number> };
}
export interface Cambio {
  accion_id: string;                  // 'act:<plan_id>:<n>'
  op: 'add' | 'modify' | 'remove';
  target_id: string;
  candidato_id: string; medida: MedidaId[]; tramo: number;
  params: Record<string, number | string>;
  estado_regla: Veredicto['estado']; llaves: string[];
  costo: { capex: Rango; opex_anual: Rango; paga: Candidato['paga'] };
  efectos_estimados: Partial<Record<Indicador, Rango>>;
  procedencia: { candidato_id: string; reglas: string[]; insumos: string[]; run_id: string };
}
