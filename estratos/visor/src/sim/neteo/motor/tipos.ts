// NETEO · contratos compartidos del motor (dueño: agente A · motor). Lo consumen C (visor), D (3D), A2 (programa), G (IFC), E.
// Esquemas: escena `neteo-escena/0.1` (arquitectura_sistema.md §2), restricciones `neteo-restricciones/0.2` (DISENO §2b),
// métricas con la forma `Metrica` de evaluador_diseno.md y mensajes del Worker (arquitectura_sistema.md §7).
// Solo tipos y constantes: sin dependencias, se puede importar desde el Worker, el hilo principal y scripts de Node.
// Cambios de firma: avisar en visor/src/sim/neteo/PEDIDOS.md. Solo se AGREGAN campos opcionales.

export type P = [number, number];                 // metros locales (EPSG:32719 relativo a origen_utm)
export type Confianza = 'medido' | 'modelado' | 'estimado';
export interface Dist { central: number; p10: number; p90: number }

// ============================== ESCENA neteo-escena/0.1 ==============================
export type Orientacion = 'N' | 'O' | 'E' | 'S';
/** Etapa de la obra (ZEB-C): el mismo cambio puede ser no viable en un edificio existente y un trámite en obra nueva. */
export type Obra = 'existente' | 'nueva';
/** Nivel de viabilidad de una intervención (ZEB-C, Z16): de menor a mayor restricción. */
export type NivelViabilidad = 'automatico' | 'revision' | 'tramite' | 'no_viable';
export interface ViabilidadIntervencion { nivel: NivelViabilidad; etiqueta: string; condicion?: string; fuente: string }
export interface TramitacionIntervencion { tramite: string; etiqueta: string; aprueba: string[]; aprueba_ficha: string; plazo: string; costo?: string; confianza: string; fuente: string }
/** Semáforo agregado de una finalista: verde = solo revisión, ámbar = algún trámite, rojo = algo no viable. */
export interface SemaforoViabilidad {
  color: 'verde' | 'ambar' | 'rojo'; nivel: NivelViabilidad; obra: Obra; texto: string;
  conteo: Record<NivelViabilidad, number>;
  por_tipo: { tipo: string; catalogo: string | null; n: number; viabilidad: ViabilidadIntervencion; tramitacion: TramitacionIntervencion | null }[];
  un_ingreso?: string;
}
export interface ParcelaNeteo {
  id: string; tipo: 'manzana' | 'predio' | 'terreno'; poligono: P[][]; area_m2: number;
  normativa?: { altura_max_m?: number; constructibilidad?: number; ocupacion?: number; zona?: string; usos_permitidos?: string[]; usos_prohibidos?: string[] };
  censo?: Record<string, number>;                // n_per, n_dificultad_mover, n_65_mas… (agregado por manzana)
}
export interface TechoNeteo { ifc_guid?: string; apto_pv?: boolean; apto_techo_verde?: boolean; tipo: string; fraccion?: number; area_m2?: number; kwp?: number; habitat?: string | null; factor_sombra?: number }
export interface FachadaNeteo { ifc_guid?: string; arista: [P, P]; orientacion: Orientacion; tipo: string; z_desde: number; z_hasta: number; habitat?: string | null }
export interface EdificioNeteo {
  id: string; clase?: string; huella: P[][]; area_m2: number; altura_m: number; pisos?: number; altura_fuente?: string;
  patrimonio?: boolean; ifc_guid?: string; uso?: string;
  techo?: TechoNeteo; fachadas: FachadaNeteo[];
  intervenciones?: { elemento: 'techo' | 'fachada' | 'volumen' | 'programa'; tipo: string; regla?: string; ifc_guid?: string; viabilidad?: ViabilidadIntervencion; tramitacion?: TramitacionIntervencion | null }[];
  termica?: { u_techo?: number; u_muro?: number; vidrio_frac?: Partial<Record<Orientacion, number>> };   // W/m²K y fracción de vidrio por orientación (IFC o proyecto)
  cubierta?: string;                             // id de carga_admisible_por_cubierta (ZEB-C); sin dato: CUB-HA-MANT (133 kg/m²) en existente
  en_parcela?: boolean;                          // false = vecino fuera de las parcelas (fijo)
  nuevo?: boolean;                               // pieza creada por el programa (modo 3) o volumen nuevo (modo 2)
  foco?: boolean;                                // edificio seleccionado (Edificio → Optimizar): las intervenciones se concentran aquí
  /** Cambio de volumen (V5): niveles escalonados que reemplazan la caja original, con la superficie útil a ±2 %. */
  volumen?: { tipo: 'terrazas_cascada' | 'podio_escalonado'; niveles: { huella: P[]; z0: number; z1: number; pisos: number }[]; terraza_m2: number; m2_util: number; m2_util_original: number; m2_reubicados: number; altura_m: number };
}
export interface CalleNeteo {
  id: string; clase: string; nombre?: string; eje: P[]; bloqueada?: boolean;
  ancho_vereda_m?: number; ancho_vereda_fuente?: 'osm' | 'estimado' | 'medido';   // accesibilidad (M3)
}
export interface SuperficieNeteo { existente?: boolean; tipo: string; area_m2: number; habitat?: string | null; poligono?: P[][]; calle?: string; en_ruta_accesible?: boolean }
export interface VegetacionNeteo {
  pos: P; tipo: string; especie?: string; altura_m: number; t_aparicion?: number; calle?: string;
  ubicacion?: 'vereda' | 'oreja' | 'bandejon' | 'predio';     // dónde quedó el árbol (M3)
  regla?: string;                                             // "por qué está aquí" (V4)
  existente?: boolean;                                        // árbol/planta de la línea base: fijo, nunca se quita (B: CHM Meta 1 m)
  radio_copa_m?: number;
}
export interface FaseAnimacion { fase: 'desconstruir' | 'techos' | 'fachadas' | 'suelo' | 'crecer' | 'programa'; t0: number; dur: number; objetivos: string[]; efecto: string }
export interface EscenaNeteo {
  version: 'neteo-escena/0.1';
  id?: string;
  entrada: 'zona' | 'proyecto' | 'terreno';
  obra?: Obra;                                    // ZEB-C: sin dato, se deduce del modo (1 y 2 existente, 3 nueva)
  origen: { manzent?: string; cut?: string; comuna?: string; crs_local?: string; origen_utm: P; lonlat?: P };
  censo?: Record<string, number>;
  parcelas: ParcelaNeteo[];
  edificios: EdificioNeteo[];
  /** ISS2 (#7): huellas de TODAS las construcciones del mapa (Overture) en la zona, en metros locales: el suelo plantable las excluye
   *  aunque el catastro de la escena no las traiga. */
  huellas_ocupadas?: P[][];
  calles: CalleNeteo[];
  superficies?: SuperficieNeteo[];
  vegetacion?: VegetacionNeteo[];
  animacion?: { duracion_s: number; fases: FaseAnimacion[] };
  metricas?: unknown;
  restricciones?: unknown;
  optimizacion?: unknown;
  avisos?: string[];
  confianza?: string;
  /** Obras de accesibilidad compradas (M4): rebajes, ensanches de vereda, cruces elevados, bancas. `pos` en metros locales (aprox.). */
  obras_acceso?: { id: string; tipologia: string; costo_uf: number; evidencia: string; lonlat: [number, number]; pos?: P }[];
  /** Rutas accesibles completas (paquetes de H) con su geometría en lon/lat. */
  rutas_accesibles?: { id: string; destino: string; largo_m: number; personas: Record<string, number>; geometria?: [number, number][] }[];
}

// ============================== RESTRICCIONES neteo-restricciones/0.2 ==============================
export type ModoNeteo = 'reestructurar' | 'optimizar' | 'armar';
/** 'arboles_vereda' (F11): árboles nuevos en las veredas que dejan 1,20 m libres, sin tocar calzadas (ni orejas ni pavimento de calle). */
export type Ranura = 'calles' | 'edificios' | 'fachadas' | 'techos' | 'suelo' | 'programa' | 'volumen' | 'arboles_vereda';
export const MUTABLE_POR_MODO: Record<ModoNeteo, Ranura[]> = {
  reestructurar: ['fachadas', 'techos', 'suelo'],
  optimizar: ['fachadas', 'techos', 'suelo', 'edificios'],
  armar: ['programa', 'fachadas', 'techos', 'suelo'],
};

/** Id de métrica del sustituto (ver METRICAS). Se aceptan también ids sueltos para extensiones. */
export type IdMetrica =
  | 'costo.capex_uf' | 'costo.mantencion_uf_anio'
  | 'carbono.neto_30a_t' | 'carbono.incorporado_t' | 'carbono.evitado_30a_t' | 'carbono.captura_t_anio' | 'carbono.o2_t_anio'
  | 'calor.utci_vereda_c' | 'calor.sombra_vereda_frac' | 'calor.dlst_c'
  | 'agua.escorrentia_invierno_m3' | 'agua.riego_verano_m3' | 'agua.neta_m3'
  | 'biodiversidad.baf' | 'biodiversidad.shannon' | 'biodiversidad.nativas_frac' | 'biodiversidad.regla_102030'
  | 'aire.mp25_kg_anio'
  | 'acceso.personas' | 'acceso.tramos_empeorados'
  | 'belleza.indice'
  | 'superficie.util_m2'
  | 'energia.pv_kwh_anio'
  | (string & {});

export type ReferenciaDef =
  | { tipo: 'linea_base' }
  | { tipo: 'escena'; id: string; escena?: EscenaNeteo; valores?: Partial<Record<string, number>> }
  /** "repavimentar las veredas igual que antes": capex = m² de vereda × uf_m2 (acera SERVIU Valparaíso 2025: 1,0089 UF/m²). */
  | { tipo: 'repavimentar'; id?: string; uf_m2?: number; m2_vereda?: number; valores?: Partial<Record<string, number>> }
  /** Costo de referencia del edificio foco: m² útiles × UF/m² de la tabla MINVU (clase B o C, categoría 3) × fracción (renovación). */
  | { tipo: 'edificio'; id?: string; uf_m2?: number; fraccion?: number; valores?: Partial<Record<string, number>> };
/** `valores` fija la referencia sin evaluarla (p. ej. X calculado por B en restricciones.json); manda sobre lo demás. */

export type OpRango = '<=' | '>=' | '<' | '>' | '==';
export type Restriccion =
  | { metrica: IdMetrica; op: OpRango; valor: number; tol?: number; nota?: string }                                  // rango o igualdad absoluta
  | { metrica: IdMetrica; op: OpRango; relativo_a: string; factor?: number; tol?: number; nota?: string }            // relativa a una referencia
  | { metrica: IdMetrica; op: 'entre'; min: number; max: number; nota?: string }                                      // banda
  | { regla: 'normativa' | 'accesibilidad_oguc_2_2_8' | 'solo_nativas' | 'no_empeorar_acceso' | (string & {}); params?: Record<string, unknown> };

export type TipoPieza = 'casa' | 'parque' | 'edificio' | (string & {});
/** Pieza del programa (modo 3, y opcional en 2). La cantidad es dura (igualdad). */
export interface PiezaPrograma {
  pieza: TipoPieza; cantidad: number;
  caracteristicas: {
    m2?: number; m2_min?: number; pisos?: number; pisos_max?: number; dormitorios?: number; patio_min_m2?: number;
    uso?: string; tipologia?: 'hilera' | 'pareada' | 'aislada' | (string & {});
    [k: string]: unknown;
  };
}

export type IdObjetivo = 'carbono_neto_30a' | 'evitar_cemento' | 'captura_co2' | 'produccion_o2' | 'calor' | 'aire' | 'agua'
  | 'agua_riego' | 'biodiversidad' | 'acceso' | 'belleza' | 'costo' | 'superficie'
  | 'transformacion';   // transformación visible (estetica.md §6): opcional, no reemplaza a la ciencia
export interface Objetivo { id: IdObjetivo; dir: 'min' | 'max'; peso: number }

export interface RestriccionesNeteo {
  version: 'neteo-restricciones/0.2';
  modo: ModoNeteo;
  mutable: Ranura[];
  referencias?: Record<string, ReferenciaDef>;      // "base" siempre existe implícitamente
  restricciones: Restriccion[];
  programa?: PiezaPrograma[];
  objetivos: Objetivo[];                            // Pareto sobre los primeros 4
  edificios_excluidos?: string[];                   // patrimonio
  /** Edificio(s) seleccionados (Edificio → Optimizar): por id o por un punto lon/lat dentro de la huella. */
  foco?: { edificios?: string[]; lonlat?: [number, number] };
  /** Con foco: true permite además intervenir el entorno (suelo, calles); por defecto solo el edificio. */
  entorno?: boolean;
  /** Con foco: false desactiva el mínimo de fachadas visibles (2 orientaciones, ≥ 9 m de altura cubierta). */
  fachadas_visibles?: boolean;
  carga_techo_max_kg_m2?: number;                   // tope explícito; sin cálculo estructural no puede superar el de la cubierta (133 en existente, ZEB-C)
  carga_con_calculo?: boolean;                      // "con cálculo estructural": el tope sube y las propuestas quedan como trámite (calculista)
  obra?: Obra;                                      // etapa (ZEB-C); manda sobre escena.obra
  cubierta?: string;                                // tipo de cubierta por defecto (data/neteo/zeb/restricciones_viabilidad.json)
  tolerancia_presupuesto?: number;                  // "mismo presupuesto": tolerancia relativa (0,02 por defecto; ZEB propone 0,005)
  paquetes_acceso?: boolean;                        // false = no usar los paquetes de ruta de H (reproduce corridas anteriores a M4)
  texto_original?: string;
  notas?: string[];
}

// ============================== PROGRAMA (modo 3; lo implementa A2 en motor/programa.ts) ==============================
/** Genes del programa: los decide el optimizador; programa.ts los traduce a piezas colocadas. Valores en [0,1). */
export interface GenomaPrograma {  // un gen por pieza en `genes` (largo = Σ cantidad) más 4 globales
  disposicion: number; orientacion: number; tipologia: number; reparto: number; genes: number[] }
export interface PiezaColocada {
  id: string; pieza: TipoPieza; huella: P[]; altura_m: number; pisos: number; m2_util: number;
  uso: string; tipologia?: string; patio?: P[]; techo_m2: number;
}
export interface ResultadoPrograma {
  piezas: PiezaColocada[];
  ok: boolean;                                      // cumple cantidades, sin choques, dentro del sitio
  m2_util: number; area_parque_m2: number; area_libre_m2: number;
  avisos: string[];                                 // p. ej. "la zona AVUP del PRC no permite uso residencial"
  rechazadas?: { pieza: TipoPieza; motivo: string }[];
}
/** Firma que debe exportar motor/programa.ts como `disponerPrograma`. Pura y determinista. */
export type DisponerPrograma = (sitio: { poligono: P[]; normativa?: ParcelaNeteo['normativa']; calles: CalleNeteo[] },
  programa: PiezaPrograma[], g: GenomaPrograma) => ResultadoPrograma;

// ============================== MÉTRICAS ==============================
/** Salida del sustituto: plana, por id. Se calcula en microsegundos por propuesta. */
export type MetricasSustituto = Record<string, number>;

export interface Metrica {
  id: string; nombre: string; unidad: string;
  base: Dist; propuesta: Dist; delta: Dist;
  mejorEs: 'mayor' | 'menor';
  confianza: Confianza;
  fuentes: string[];                // ids de data/neteo/coeficientes.json
  estrato?: 'ciudad' | 'aire' | 'agua' | 'suelo' | 'gente';
  detalle?: string; fueraDeRango?: boolean;
}
export interface SerieCarbono { anios: number[]; acumuladoNeto: Dist[]; anioNeteo: Dist | null; nota?: string }
export interface ResultadoEvaluacion {
  escenaId: string;
  metricas: Record<string, Metrica>;
  carbono: SerieCarbono;
  avisos: string[];
  veredicto?: { netea: boolean; razones: string[] };
  /** Eje Acceso (M4): paquetes de ruta completos y la comparación "NETEO ×N frente a la regla simple" (V6). */
  acceso?: { modo_evidencia: string; nota: string; obras_uf: number; paquetes_completos: string[]; paquetes_a_medias: number;
    regla_simple: { curva: { presupuesto_uf: number; neteo: number; regla_simple: number }[]; presupuesto_uf: number; demanda_neteo: number; demanda_regla_simple: number; paquetes_neteo: number; paquetes_regla_simple: number; veces: number | null; texto: string } };
  /** Costo frente a la referencia (p. ej. X = repavimentar): capex / X. */
  frente_a_referencia?: { referencia: string; capex_uf: number; referencia_uf: number; veces: number; texto: string };   // "manzana neta": carbono < 0 en p90 y sin empeorar el agua
  ms: number;
}

/** Resumen ligero para dibujar el mapa de élites en vivo. */
export interface MetricasResumen { capex_uf: number; carbono_neto_30a_t: number; utci_vereda_c: number; sombra_vereda_frac: number; agua_neta_m3: number; baf: number; acceso_personas: number }
export interface CeldaMapa { celda: [number, number]; aptitud: number; m: MetricasResumen }

export interface Finalista {
  nombre: string;                    // 'recomendada' | 'mas_vertical' | 'mas_diversa' | 'pareto_…'
  etiqueta: string;                  // texto para la tarjeta
  celda: [number, number];
  aptitud: number;
  sustituto: MetricasSustituto;
  metricas: ResultadoEvaluacion;     // evaluador completo con p10–p90 (M2)
  cumple: boolean;                   // todas las restricciones duras
  avisos: string[];
  viabilidad?: SemaforoViabilidad;   // ZEB-C: semáforo agregado y trámite por tipo de intervención
  normas?: ResultadoNorma[];         // restricciones normativas nuevas (M6): térmica DS 15, humedales, lumínica, SEIA
}
/** Chequeo de una norma sobre la propuesta materializada. `dura` = si no cumple, la finalista no cumple. */
export interface ResultadoNorma { regla: string; nombre: string; aplica: boolean; cumple: boolean; dura: boolean; cifra: string; fuente: string; detalle: string }

// ============================== MENSAJES DEL WORKER ==============================
export interface Coeficientes { [k: string]: unknown }

export type AlWorker =
  | { tipo: 'cargar'; escena: EscenaNeteo; coef?: Coeficientes; extras?: { intervencionesAccesibles?: unknown; reglasAcceso?: unknown;
      /** paquetes de acceso (formato de H o `paquetesEstimados()` de acceso.ts); null o sin paquetes = escena sin eje Acceso */ paquetesAcceso?: unknown } }
  | { tipo: 'parsear'; texto: string; modo: ModoNeteo; idPedido: string; base?: RestriccionesNeteo }
  | { tipo: 'optimizar'; restricciones: RestriccionesNeteo; iter?: number; semilla?: number; idCorrida: string }
  | { tipo: 'cancelar'; idCorrida: string }
  | { tipo: 'materializar'; idCorrida: string; celda: [number, number] };

export type DelWorker =
  | { tipo: 'preparada'; resumen: { edificios: number; aristas: number; medianeras: number; areaLibre: number; calles: number } }
  | { tipo: 'restricciones'; idPedido: string; restricciones: RestriccionesNeteo }
  | { tipo: 'avance'; idCorrida: string; evals: number; celdas: number; mejor: number; mapa: CeldaMapa[]; ms: number }
  | { tipo: 'finalistas'; idCorrida: string; lista: Finalista[]; pareto: [number, number][]; evals: number; ms: number;
      referencias: Record<string, MetricasSustituto>; descartadas: number; avisos: string[] }
  | { tipo: 'escena'; idCorrida: string; celda: [number, number]; escena: EscenaNeteo;
      buffers: { pv: Float32Array; fachadas: Float32Array; plantas: Float32Array } }
  | { tipo: 'error'; idCorrida?: string; mensaje: string };

/** Layout de los buffers de `escena` (stride por instancia), para D (capa3d) y E (inmersión). */
export const STRIDE = {
  pv: 4,        // x, y, z, kwp
  fachadas: 8,  // ax, ay, bx, by, z_desde, z_hasta, tipoIdx, orientIdx(N0 O1 E2 S3)
  plantas: 6,   // x, y, altura_m, tipoIdx, t_aparicion, ubicacionIdx(vereda0 oreja1 bandejon2 predio3)
} as const;
