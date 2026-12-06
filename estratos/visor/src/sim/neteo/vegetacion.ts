// NETEO · V2 (agente D · 3D). Constructor COMPARTIDO de vegetación y suelos para el mapa (capa3d.ts) y la inmersión (E, V3).
// Firma (PLAN §5): instancias(THREE, escena, aMundo) → { objetos, ponerT(t), ponerVariante(v) } (+ ponerMes, ponerMostrar, liberar).
//
// Qué dibuja (todo con InstancedMesh, una llamada de dibujo por silueta):
//  - Árboles, arbustos, hierbas y cubresuelos de `escena.vegetacion`, con 13 siluetas low-poly según el estrato y la forma de
//    `data/neteo/especies.json` (forma_3d.silueta, densidad_copa, copa_diametro_m) y color de follaje y floración por mes.
//  - Plantas de los techos verdes (techo_verde_nativo, biosolar) en manchas de 5–15 de una especie (estetica.md §2.4) y de las
//    jardineras de fachada (brise_jardinera), que cuelgan hacia afuera.
//  - Suelos de `escena.superficies`: miyawaki (mulch bajo el bosquete), jardín de lluvia (borde de bolones, grava y lámina de
//    agua) y pavimento permeable (veredas de adoquín con junta verde). Si la superficie no trae polígono (escena 0.1 solo da el
//    área), se deriva: miyawaki y jardín de lluvia de las plantas que los forman; el pavimento como anillo de vereda alrededor
//    de la manzana con ancho = área / perímetro (tope 4 m). Es una representación, no un dato del motor.
//  - Sombras de contacto (disco hacia el SE, sol de tarde de verano) bajo árboles y arbustos.
// Animación: cada instancia guarda su nacimiento (aNac) y el vertex shader la hace crecer con rebote suave según `uT`.
import type { EscenaNeteo, EdificioNeteo, FachadaNeteo, P } from './motor/tipos';
import { uniformesAnim, parchear, texturaSombra, DESFASE_ESCANEO, SOL, type UniformesAnim } from './shaders';
import { arbolesRealistas, type ArbolesRealistas, type ArbolEntrada } from '../../render/fotorreal_arboles';
import { follajeFachada, ruido2, fbm2, CELDA, type Tarjeta } from './follaje_fachada';

/** (x, y) en metros locales de la escena → [X, Y, Z] en el mundo de Three (Y arriba; Y = cota del suelo en ese punto). */
export type AMundo = (x: number, y: number) => [number, number, number];
export interface Instancias {
  objetos: any[];                       // THREE.Object3D listos para escena.add(...objetos)
  ponerT(t: number): void;              // segundos de la animación (0 → duracion; ≥ duracion = estado final)
  ponerVariante(v: 'A' | 'B'): void;    // 'A' = antes (hoy), 'B' = después (propuesta)
  ponerMostrar?(f: number): void;       // 0..1 continuo (para fundir antes/después con una onda)
  ponerMes?(mes: number): void;         // 1..12: follaje y floración
  ponerDetalle?(n: number): void;       // 0 = cerca (copas de 80 tri por lóbulo), 1 = lejos (20 tri): LOD por zoom
  ponerRealce?(f: number): void;        // 0..1 halo lila tenue sobre lo nuevo
  liberar?(): void;
  duracion?: number;                    // duración total de la animación en s (escaneo + fases de la escena)
  uniformes?: UniformesAnim;
  stats?: { instancias: number; mallas: number; triangulos: number };
  /** R1: árboles realistas de R2 (racimos de hojas + impostores). `nuevos` es lo que revela el después. */
  realistas?: { existentes: ArbolesRealistas | null; nuevos: ArbolesRealistas | null };
}

// ============================== catálogo de especies (de data/neteo/especies.json, compactado) ==============================
// [id, científico, común, tipo, altura media m, copa media m, silueta, densidad, follaje, flor, otoño, floración, caducifolia]
type FilaEsp = [string, string, string, string, number, number, string, number, string, string | null, string | null, number[], number[]];
const CATALOGO: FilaEsp[] = [["quillay","Quillaja saponaria","Quillay","arbol",10.5,7.5,"globosa",0.7,"#5f7a45","#f1ecc8",null,[11,12,1],[]],["peumo","Cryptocarya alba","Peumo","arbol",14.0,9.0,"globosa",0.85,"#3f6b3a","#e8e3b0",null,[11,12,1,2],[]],["boldo","Peumus boldus","Boldo","arbol",6.0,4.5,"globosa",0.75,"#4d6a43","#f4f0dc",null,[6,7,8,9],[]],["maiten","Maytenus boaria","Maitén","arbol",11.5,6.5,"pendula",0.55,"#6f8f4e","#d9d6a0",null,[8,9,10],[]],["litre","Lithraea caustica","Litre","arbol",7.0,6.0,"globosa",0.75,"#4b6338","#e6e3b8",null,[10,11,12],[]],["algarrobo","Prosopis chilensis","Algarrobo","arbol",8.5,8.0,"parasol",0.45,"#8aa05a","#e9d66b",null,[10,11,12],[6,7,8]],["espino","Vachellia caven","Espino","arbol",4.0,4.5,"parasol",0.4,"#7e9450","#f4c430",null,[8,9,10],[6,7]],["molle","Schinus latifolius","Molle","arbol",5.5,4.5,"globosa",0.65,"#557048","#efe9c4",null,[9,10,11],[]],["pimiento","Schinus areira","Pimiento","arbol",11.5,10.0,"pendula",0.55,"#6b8a4a","#f1edc5",null,[10,11,12],[]],["patagua","Crinodendron patagua","Patagua","arbol",11.5,6.5,"columnar",0.8,"#3d6340","#f7f5ee",null,[11,12,1],[]],["canelo","Drimys winteri","Canelo","arbol",15.0,6.0,"columnar",0.7,"#5b7f4f","#ffffff",null,[9,10,11,12],[]],["belloto_norte","Beilschmiedia miersii","Belloto del norte","arbol",17.5,9.0,"globosa",0.85,"#35593a","#e6e2b5",null,[10,11],[]],["lingue","Persea lingue","Lingue","arbol",22.5,10.0,"globosa",0.85,"#2f5233","#e4e1b0",null,[10,11,12],[]],["palma_chilena","Jubaea chilensis","Palma chilena","palmera",20.0,7.5,"parasol",0.6,"#5a6e4a","#c9a34a",null,[11,12,1],[]],["chanar","Geoffroea decorticans","Chañar","arbol",7.0,5.5,"globosa",0.45,"#7c9455","#f2b71c",null,[9,10],[6,7,8]],["sauce_chileno","Salix humboldtiana","Sauce chileno","arbol",15.0,6.5,"columnar",0.5,"#8aab5a","#e3e08a","#d7c05a",[8,9,10],[5,6,7,8]],["arrayan","Luma apiculata","Arrayán (temu rojo)","arbol",10.5,6.0,"globosa",0.8,"#3e5f36","#ffffff",null,[1,2,3],[]],["jacaranda","Jacaranda mimosifolia","Jacarandá","arbol",11.5,10.0,"parasol",0.5,"#5f8a4a","#8a6fd1",null,[10,11,12],[8,9]],["brachichito","Brachychiton populneus","Brachichito","arbol",11.5,6.5,"columnar",0.7,"#4f6f3e","#f0e2d0",null,[11,12],[]],["ceibo","Erythrina crista-galli","Ceibo","arbol",6.5,6.5,"extendida",0.5,"#6c8f4d","#c8102e",null,[10,11,12,1,2],[6,7,8]],["tilo","Tilia × europaea","Tilo","arbol",20.0,11.0,"globosa",0.85,"#5a8a3e","#f1e9a0","#e3c04a",[11,12],[5,6,7,8,9]],["liquidambar","Liquidambar styraciflua","Liquidámbar","arbol",20.0,10.0,"columnar",0.8,"#4b7a3a","#c8c88a","#b0302a",[9,10],[6,7,8,9]],["platano_oriental","Platanus × hispanica","Plátano oriental","arbol",27.5,16.0,"globosa",0.8,"#5e8a40","#b8b06a","#c49a4a",[9,10],[5,6,7,8]],["olivo","Olea europaea","Olivo","arbol",7.5,6.5,"globosa",0.6,"#7a8a6a","#f1eccc",null,[10,11],[]],["arbol_del_cielo","Ailanthus altissima","Árbol del cielo","arbol",15.0,8.0,"extendida",0.6,"#6e8f4a","#e0d690","#d8c060",[11,12],[5,6,7,8]],["colliguay","Colliguaja odorifera","Colliguay","arbusto",1.8,1.5,"globosa",0.6,"#5e7a4a","#c84a3a","#c0503a",[8,9,10],[]],["tevo","Retanilla trinervia","Tevo / trevo","arbusto",2.8,2.2,"extendida",0.4,"#6a8550","#f5f0d8",null,[8,9,10],[1,2,3]],["romerillo","Baccharis linearis","Romerillo","arbusto",1.2,1.0,"globosa",0.5,"#6f8f55","#f2efd8",null,[2,3,4,5],[]],["chagual","Puya chilensis","Chagual","suculenta",2.5,1.5,"roseta",0.7,"#8a9a7a","#d9e06a",null,[10,11,12],[]],["huingan","Schinus polygamus","Huingán","arbusto",3.5,3.0,"globosa",0.6,"#5d7448","#efe9c4",null,[9,10,11],[]],["guayacan","Porlieria chilensis","Guayacán","arbusto",2.8,2.2,"globosa",0.65,"#3f5a35","#6a5ab0",null,[9,10,11],[]],["salvia_blanca","Sphacele salviae","Salvia blanca","arbusto",1.5,1.2,"globosa",0.55,"#9aa98a","#d9b8e0",null,[9,10,11,12],[]],["mitique","Podanthus mitiqui","Mitique","arbusto",1.8,1.5,"globosa",0.55,"#5f7d48","#f3cf2a",null,[10,11,12],[]],["chilca","Baccharis salicifolia","Chilca","arbusto",2.2,1.5,"globosa",0.55,"#5c7f45","#f0eed8",null,[12,1,2,3,4],[]],["palqui","Cestrum parqui","Palqui","arbusto",2.0,1.5,"globosa",0.55,"#4f7a3e","#e8d84a",null,[10,11,12,1],[]],["escallonia","Escallonia rubra","Siete camisas / Escallonia","arbusto",2.0,1.5,"globosa",0.75,"#3e6a3a","#c2185b",null,[11,12,1,2],[]],["tupa","Lobelia polyphylla","Tupa / Lobelia","arbusto",1.5,0.8,"columnar",0.5,"#4d6b40","#8a1538",null,[10,11,12,1],[]],["maqui","Aristotelia chilensis","Maqui","arbusto",3.5,3.0,"globosa",0.65,"#4a7a3a","#f1efd0",null,[9,10,11],[]],["copihue","Lapageria rosea","Copihue","trepadora",5.5,1.5,"pendula",0.4,"#2f5a35","#d0103a",null,[3,4,5,6,7],[]],["voqui","Bomarea salsilla","Salsilla / voqui","trepadora",2.0,0.8,"pendula",0.3,"#5a7f45","#b0306a",null,[9,10,11],[1,2,3,4]],["soldadito","Tropaeolum tricolor","Soldadito / relicario","trepadora",1.5,0.8,"pendula",0.25,"#6a8f4a","#e0402a",null,[7,8,9,10],[12,1,2,3,4]],["clavel_del_campo","Mutisia ilicifolia","Clavel del campo","trepadora",2.0,1.5,"pendula",0.4,"#6a7f55","#e8a0c0",null,[9,10,11,12,1],[]],["buganvilia","Bougainvillea spectabilis","Buganvilia","trepadora",5.5,3.5,"extendida",0.6,"#3f6a35","#c2186b",null,[10,11,12,1,2,3,4],[]],["hardenbergia","Hardenbergia violacea","Hardenbergia","trepadora",3.0,1.5,"pendula",0.55,"#3e6038","#6a3aa8",null,[7,8,9],[]],["parthenocissus","Parthenocissus tricuspidata","Parra virgen","trepadora",15.0,10.0,"rastrera",0.85,"#3f7a3a","#c8d08a","#b0202a",[11,12],[5,6,7,8,9]],["pata_de_guanaco","Cistanthe grandiflora","Pata de guanaco / doquilla","suculenta",0.6,0.6,"roseta",0.5,"#7a9a8a","#d6249a",null,[10,11,12,1,2],[]],["sedum","Sedum spp.","Sedum (doca chica)","suculenta",0.1,0.3,"rastrera",0.8,"#8aa06a","#f3d84a","#b0503a",[10,11,12],[]],["carpobrotus","Carpobrotus edulis","Doca / uña de gato","suculenta",0.2,2.0,"rastrera",0.9,"#6f9a4a","#f2b8d0",null,[9,10,11],[]],["echeveria","Echeveria spp.","Echeveria","suculenta",0.2,0.2,"roseta",0.9,"#9ab0a8","#f08a5a",null,[9,10,11],[]],["coiron","Nassella chilensis","Coirón / flechilla","herbacea",0.6,0.4,"globosa",0.5,"#a6a86a","#d8cfa0","#c8b07a",[9,10,11],[]],["alstroemeria","Alstroemeria ligtu","Liuto / alstroemeria","herbacea",0.6,0.4,"globosa",0.45,"#6a8f55","#f0a0b0",null,[10,11,12],[1,2,3,4]],["oxalis","Oxalis rosea","Culle / oxalis","herbacea",0.2,0.3,"rastrera",0.45,"#7aa05a","#e86aa0",null,[8,9,10],[12,1,2,3]],["dichondra","Dichondra sericea","Oreja de ratón / dichondra","cubresuelo",0.1,0.7,"rastrera",0.85,"#6a9a50","#e8e8c0",null,[10,11,12],[]],["frankenia","Frankenia chilensis","Hierba del salitre","cubresuelo",0.2,0.6,"rastrera",0.7,"#8aa080","#f0c0d8",null,[10,11,12,1],[]],["lippia","Phyla nodiflora","Lippia / tiquitiqui","cubresuelo",0.1,1.0,"rastrera",0.85,"#5f8a50","#f0e0f0",null,[11,12,1,2,3],[]],["escarchada","Mesembryanthemum crystallinum","Escarchada","suculenta",0.1,0.4,"rastrera",0.7,"#9ab070","#f5f0e0","#c05040",[9,10,11],[]],["bulbine","Bulbine frutescens","Bulbine","suculenta",0.4,0.4,"roseta",0.6,"#7aa05a","#f3b02a",null,[8,9,10,11,12,1,2,3],[]],["corontillo","Escallonia pulverulenta","Corontillo","arbusto",3.5,2.2,"columnar",0.6,"#5a7a45","#f5f2e0",null,[11,12,1],[]],["naranjillo","Citronella mucronata","Naranjillo","arbol",10.5,6.0,"globosa",0.8,"#3a5a35","#f0ead0",null,[10,11,12],[]]] as FilaEsp[];
// Especies que el motor usa y que no están en el catálogo (humedal estacional del jardín de lluvia).
const EXTRA: FilaEsp[] = [
  ['mimulus', 'Mimulus luteus', 'Berro amarillo', 'herbacea', 0.5, 0.5, 'globosa', 0.6, '#6f9442', '#f2c230', null, [9, 10, 11, 12, 1, 2, 3], []],
  ['equisetum', 'Equisetum bogotense', 'Hierba del platero', 'junco', 0.5, 0.35, 'columnar', 0.5, '#6b8f3a', null, null, [], []],
  ['cyperus', 'Cyperus eragrostis', 'Cortadera', 'junco', 0.8, 0.6, 'columnar', 0.5, '#5f7f3c', '#b5a46a', null, [12, 1, 2, 3], []],
  ['juncus', 'Juncus procerus', 'Junquillo', 'junco', 1.0, 0.5, 'columnar', 0.5, '#4f6e35', '#8a6e45', null, [11, 12, 1], []],
];
const ALIAS: Record<string, string> = { 'acacia caven': 'espino', 'vachellia caven': 'espino' };
export interface Especie { id: string; cientifico: string; comun: string; tipo: string; altura: number; copa: number; silueta: string; densidad: number; follaje: string; flor: string | null; otono: string | null; floracion: number[]; caduca: number[] }
const ESPECIES: Especie[] = [...CATALOGO, ...EXTRA].map((f) => ({ id: f[0], cientifico: f[1], comun: f[2], tipo: f[3], altura: f[4], copa: f[5], silueta: f[6], densidad: f[7], follaje: f[8], flor: f[9], otono: f[10], floracion: f[11], caduca: f[12] }));
const POR_ID = new Map(ESPECIES.map((e) => [e.id, e]));

/** Busca la especie por id, nombre científico o el nombre común entre paréntesis ("Quillaja saponaria (quillay)"). */
export function especie(nombre: string | undefined, tipo = '', semilla = 0): Especie {
  const n = (nombre ?? '').toLowerCase();
  if (POR_ID.has(n)) return POR_ID.get(n)!;
  const cient = n.split('(')[0].trim();
  const alias = ALIAS[cient]; if (alias) return POR_ID.get(alias)!;
  const comun = /\(([^)]+)\)/.exec(n)?.[1]?.trim();
  const e = ESPECIES.find((s) => s.cientifico.toLowerCase() === cient) ?? ESPECIES.find((s) => cient && s.cientifico.toLowerCase().startsWith(cient.split(' ')[0] + ' ' + (cient.split(' ')[1] ?? '')))
    ?? (comun ? ESPECIES.find((s) => s.comun.toLowerCase() === comun || s.id === comun) : undefined);
  if (e) return e;
  // G19 (doc 19 §3.1, causa 1): sin especie reconocida ya no es siempre quillay. Se elige dentro del grupo apto para el tipo
  // (uso_neteo de especies.json) con semilla estable (posición): misma zona → misma escena; otra zona → otra mezcla.
  const grupo = RESPALDO[tipo] ?? RESPALDO.arbol_calle;
  return POR_ID.get(grupo[Math.floor(semilla * grupo.length) % grupo.length]) ?? POR_ID.get('quillay')!;
}
/** Grupos de respaldo por tipo (de uso_neteo en data/neteo/especies.json, solo nativas; calle sin WUCOLS H). */
const RESPALDO: Record<string, string[]> = {
  arbol_calle: ['quillay', 'maiten', 'algarrobo', 'pimiento', 'chanar', 'molle', 'boldo', 'litre'],
  miyawaki: ['colliguay', 'quillay', 'peumo', 'litre', 'boldo', 'tevo', 'romerillo', 'huingan', 'guayacan', 'mitique', 'maqui', 'corontillo'],
  jardin_lluvia: ['juncus', 'cyperus', 'equisetum', 'mimulus', 'chilca', 'coiron', 'alstroemeria', 'lippia'],
  pradera_nativa: ['coiron', 'alstroemeria', 'oxalis', 'pata_de_guanaco', 'frankenia', 'romerillo', 'chagual'],
};
/** Plantas de techo según el tipo de techo que decidió el motor (uso_neteo techo_extensivo / techo_intensivo de especies.json). */
const TECHO_ESP: Record<string, string[]> = {
  techo_extensivo_sedum_nativas: ['sedum', 'frankenia', 'pata_de_guanaco', 'oxalis'],                       // extensivo: sustrato 8-12 cm
  techo_verde_nativo: ['pata_de_guanaco', 'coiron', 'frankenia', 'oxalis', 'sedum'],
  biosolar: ['frankenia', 'sedum', 'oxalis', 'pata_de_guanaco'],                                            // bajo los paneles: solo estrato bajo
  techo_habitat_arido: ['chagual', 'pata_de_guanaco', 'coiron', 'romerillo', 'frankenia'],                  // sequía alta, VL
  techo_semiintensivo_pradera_nativa: ['coiron', 'alstroemeria', 'oxalis', 'salvia_blanca', 'lippia', 'frankenia'],
  techo_parque: ['colliguay', 'escallonia', 'tupa', 'salvia_blanca', 'alstroemeria', 'lippia', 'romerillo', 'chagual'],
};
/** Trepadoras por orientación de la cara (notas y tolerancias de especies.json): el copihue solo en cara sur con riego; la
 *  buganvilia no en el sur (heladas); al norte y poniente, las de sequía alta. */
const TREP_ORIENT: Record<string, string[]> = {
  S: ['copihue', 'parthenocissus', 'hardenbergia', 'voqui'],
  N: ['buganvilia', 'clavel_del_campo', 'soldadito', 'hardenbergia'],
  O: ['buganvilia', 'clavel_del_campo', 'soldadito', 'parthenocissus'],
  E: ['parthenocissus', 'hardenbergia', 'soldadito', 'voqui'],
};
/** Jardineras por orientación: N y O (sol y calor de tarde) xerófitas VL-L; E y S, las de riego medio que prefieren umbría. */
const JARD_ORIENT: Record<string, string[]> = {
  N: ['pata_de_guanaco', 'romerillo', 'mitique', 'salvia_blanca', 'tupa'],
  O: ['pata_de_guanaco', 'chagual', 'romerillo', 'salvia_blanca', 'mitique'],
  E: ['escallonia', 'alstroemeria', 'tupa', 'salvia_blanca', 'soldadito'],
  S: ['maqui', 'escallonia', 'alstroemeria', 'dichondra', 'soldadito'],
};

// ============================== siluetas low-poly ==============================
export type Silueta = 'globosa_densa' | 'globosa_abierta' | 'pendula' | 'parasol' | 'columnar' | 'palma' | 'arbusto' | 'arbusto_col'
  | 'mata' | 'junco' | 'roseta' | 'tapiz' | 'colgante';
export function silueta(e: Especie): Silueta {
  if (e.tipo === 'arbol') return e.silueta === 'pendula' ? 'pendula' : (e.silueta === 'parasol' || e.silueta === 'extendida') ? 'parasol'
    : e.silueta === 'columnar' ? 'columnar' : e.densidad >= 0.75 ? 'globosa_densa' : 'globosa_abierta';
  if (e.tipo === 'palmera') return 'palma';
  if (e.tipo === 'arbusto') return e.silueta === 'columnar' ? 'arbusto_col' : 'arbusto';
  if (e.tipo === 'junco') return 'junco';
  if (e.tipo === 'trepadora') return 'colgante';
  if (e.silueta === 'roseta') return 'roseta';
  if (e.silueta === 'rastrera' || e.tipo === 'cubresuelo') return 'tapiz';
  return 'mata';
}
/** Relación ancho/alto de la silueta unitaria (la copa se escala aparte por especie). */
const ESTRATO_ARBOL = new Set<Silueta>(['globosa_densa', 'globosa_abierta', 'pendula', 'parasol', 'columnar', 'palma']);

// generador determinista
export function rng(semilla: number) { let s = semilla >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const hash3 = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

/** Acumula triángulos no indexados con color (oclusión) y parte (0 tronco, 1 follaje, 2 flor). */
class Molde {
  p: number[] = []; c: number[] = []; parte: number[] = [];
  constructor(private THREE: any, private detalle = 1) {}
  private volcar(g: any, parte: number, f: (v: number[]) => number[], ao: (x: number, y: number, z: number) => number) {
    const ni = g.index ? g.toNonIndexed() : g; const a = ni.attributes.position.array as Float32Array;
    for (let i = 0; i < a.length; i += 3) {
      const v = f([a[i], a[i + 1], a[i + 2]]); this.p.push(v[0], v[1], v[2]);
      const o = ao(v[0], v[1], v[2]); this.c.push(o, o, o); this.parte.push(parte);
    }
    g.dispose?.(); if (ni !== g) ni.dispose?.();
  }
  /** Lóbulo de follaje: icosaedro deformado por ruido (bordes irregulares, facetado). */
  lobulo(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, amp: number, tono: number, det = 1, parte = 1, yMin = 0, yMax = 1) {
    // copas suaves (E, ronda final): icosfera con un nivel más de subdivisión y menos ruido; las normales se suavizan en geometria()
    const g = new this.THREE.IcosahedronGeometry(1, Math.min(det, this.detalle) + (this.detalle >= 1 ? 1 : 0));
    const sx = hash3(cx, cy, cz) * 10; amp *= 0.45;
    this.volcar(g, parte, ([x, y, z]) => {
      const k = 1 + amp * (hash3(Math.round(x * 50) + sx, Math.round(y * 50), Math.round(z * 50)) - 0.5) * 2;
      return [cx + x * rx * k, cy + y * ry * k * (y < 0 ? 0.8 : 1), cz + z * rz * k];
    }, (x, y, z) => {
      const alt = Math.min(1, Math.max(0, (y - yMin) / Math.max(1e-3, yMax - yMin)));
      const borde = Math.min(1, Math.hypot(x - cx, z - cz) / Math.max(rx, rz));   // el interior de la mata, más oscuro
      return tono * (0.5 + 0.38 * alt + 0.17 * borde);
    });
  }
  /** Rama o tronco: prisma de 5 lados entre dos puntos. */
  rama(a: number[], b: number[], r0: number, r1: number, parte = 0) {
    const T = this.THREE; const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = d.length();
    const g = new T.CylinderGeometry(r1, r0, L, 5, 1, true); g.translate(0, L / 2, 0);
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    const m = new T.Matrix4().compose(new T.Vector3(a[0], a[1], a[2]), q, new T.Vector3(1, 1, 1)); g.applyMatrix4(m);
    this.volcar(g, parte, (v) => v, (_x, y) => 0.75 + 0.25 * Math.min(1, y));
  }
  /** Hoja o tallo fino: pirámide triangular de la base a la punta, aplanada. */
  hoja(base: number[], punta: number[], ancho: number, parte = 1, tono = 1) {
    const T = this.THREE; const g = new T.ConeGeometry(ancho, 1, 3, 1, false); g.translate(0, 0.5, 0); g.scale(1, 1, 0.35);
    const d = new T.Vector3(punta[0] - base[0], punta[1] - base[1], punta[2] - base[2]); const L = d.length();
    g.scale(1, L, 1);
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(base[0], base[1], base[2]), q, new T.Vector3(1, 1, 1)));
    this.volcar(g, parte, (v) => v, (_x, y) => tono * (0.55 + 0.45 * Math.min(1, y / Math.max(0.05, punta[1]))));
  }
  /** Flores o frutos: puntitos sobre la superficie de la copa (parte 2: toman el color de flor solo en los meses de floración). */
  flores(n: number, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, r: number, semilla: number, soloArriba = true) {
    // sin flores sueltas: aun pegadas a la copa se leían como rombos flotantes (E, ronda final); la floración queda en el tono
    if (n > 0) return;
    const R = rng(semilla);
    for (let i = 0; i < n; i++) {
      const th = R() * Math.PI * 2; const ph = soloArriba ? R() * 1.2 : R() * Math.PI;
      // pegadas a la copa y más chicas: los octaedros flotando se leían como un error (E, ronda final)
      const x = cx + Math.sin(ph) * Math.cos(th) * rx * 0.96, y = cy + Math.cos(ph) * ry * 0.96, z = cz + Math.sin(ph) * Math.sin(th) * rz * 0.96;
      const g = new this.THREE.IcosahedronGeometry(r * 0.55, 0);
      this.volcar(g, 2, (v) => [v[0] + x, v[1] + y, v[2] + z], () => 1.1);
    }
  }
  geometria() {
    const T = this.THREE; const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aParte', new T.Float32BufferAttribute(this.parte, 1));
    g.computeVertexNormals(); g.computeBoundingSphere();
    // follaje con normales suaves (promedio por posición): copas redondeadas en vez de poliedros (E, ronda final)
    const N = g.attributes.normal.array as Float32Array, Pp = this.p, acc = new Map<string, number[]>();
    const k = (i: number) => `${Pp[i * 3].toFixed(3)},${Pp[i * 3 + 1].toFixed(3)},${Pp[i * 3 + 2].toFixed(3)}`;
    const n = Pp.length / 3;
    for (let i = 0; i < n; i++) { if (this.parte[i] !== 1) continue; const q = acc.get(k(i)) ?? [0, 0, 0]; q[0] += N[i * 3]; q[1] += N[i * 3 + 1]; q[2] += N[i * 3 + 2]; acc.set(k(i), q); }
    for (let i = 0; i < n; i++) { if (this.parte[i] !== 1) continue; const q = acc.get(k(i))!; const l = Math.hypot(q[0], q[1], q[2]) || 1; N[i * 3] = q[0] / l; N[i * 3 + 1] = q[1] / l; N[i * 3 + 2] = q[2] / l; }
    return g;
  }
}

/** Geometría unitaria de cada silueta: base en y = 0, alto total 1, ancho de copa 1 (se escala por instancia). */
function moldear(THREE: any, s: Silueta, lod = 0) {
  const m = new Molde(THREE, ESTRATO_ARBOL.has(s) && lod === 0 ? 1 : 0); const R = rng(s.length * 977 + s.charCodeAt(0));
  const anillo = (n: number, rad: number, y0: number, y1: number, r: number, ry: number, amp: number, yMin: number, yMax: number, fase = 0) => {
    for (let i = 0; i < n; i++) {
      const a = fase + (i / n) * Math.PI * 2 + R() * 0.5; const rr = rad * (0.8 + R() * 0.4);
      m.lobulo(Math.cos(a) * rr, y0 + R() * (y1 - y0), Math.sin(a) * rr, r * (0.85 + R() * 0.3), ry * (0.85 + R() * 0.3), r * (0.85 + R() * 0.3), 0.16, 0.86 + R() * 0.2, 1, 1, yMin, yMax);
    }
  };
  switch (s) {
    case 'globosa_densa': {   // peumo, litre, boldo: copa compacta y redonda, tronco corto
      m.rama([0, 0, 0], [0, 0.38, 0], 0.035, 0.026);
      m.rama([0, 0.3, 0], [0.12, 0.52, 0.04], 0.02, 0.012); m.rama([0, 0.3, 0], [-0.1, 0.5, -0.06], 0.02, 0.012);
      m.lobulo(0, 0.64, 0, 0.4, 0.27, 0.4, 0.14, 0.95, 1, 1, 0.35, 1);
      anillo(5, 0.22, 0.52, 0.68, 0.24, 0.2, 0.16, 0.35, 1);
      m.lobulo(0.04, 0.85, -0.03, 0.24, 0.15, 0.24, 0.16, 1.05, 1, 1, 0.35, 1);
      m.flores(14, 0, 0.66, 0, 0.42, 0.3, 0.42, 0.028, 11);
      break;
    }
    case 'globosa_abierta': { // quillay, molle, chañar: copa irregular con claros, ramas a la vista
      m.rama([0, 0, 0], [0.03, 0.42, 0], 0.03, 0.022);
      for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4; m.rama([0.03, 0.36, 0], [Math.cos(a) * 0.24, 0.62, Math.sin(a) * 0.24], 0.016, 0.008); }
      anillo(4, 0.27, 0.55, 0.72, 0.2, 0.16, 0.2, 0.4, 1, 0.3);
      anillo(3, 0.12, 0.74, 0.86, 0.19, 0.14, 0.2, 0.4, 1, 1.2);
      m.flores(12, 0, 0.7, 0, 0.42, 0.24, 0.42, 0.026, 13);
      break;
    }
    case 'pendula': {         // maitén, pimiento: copa alta que cae en cortinas
      m.rama([0, 0, 0], [0, 0.58, 0], 0.03, 0.02);
      m.lobulo(0, 0.8, 0, 0.3, 0.17, 0.3, 0.16, 1.02, 1, 1, 0.3, 1);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + R() * 0.3; const rr = 0.3 + R() * 0.1;
        m.lobulo(Math.cos(a) * rr, 0.55 + R() * 0.12, Math.sin(a) * rr, 0.1, 0.24 + R() * 0.06, 0.1, 0.2, 0.82 + R() * 0.2, 1, 1, 0.3, 1);
      }
      m.flores(10, 0, 0.8, 0, 0.32, 0.18, 0.32, 0.022, 17);
      break;
    }
    case 'parasol': {         // espino, algarrobo: tronco torcido que se abre en ramas y copa plana tipo sombrilla
      m.rama([0, 0, 0], [0.05, 0.32, 0.02], 0.03, 0.022);
      m.rama([0.05, 0.32, 0.02], [-0.02, 0.5, 0.0], 0.022, 0.016);
      for (let i = 0; i < 4; i++) { const a = i * 1.6 + 0.3; m.rama([0.03, 0.42, 0.01], [Math.cos(a) * 0.3, 0.74, Math.sin(a) * 0.3], 0.014, 0.007); }
      anillo(4, 0.24, 0.78, 0.84, 0.27, 0.1, 0.22, 0.6, 1);
      m.lobulo(0, 0.88, 0, 0.26, 0.09, 0.26, 0.2, 1.08, 1, 1, 0.6, 1);
      m.flores(16, 0, 0.85, 0, 0.48, 0.12, 0.48, 0.022, 19);
      break;
    }
    case 'columnar': {        // patagua, sauce, liquidámbar: copa vertical apilada
      m.rama([0, 0, 0], [0, 0.3, 0], 0.03, 0.024);
      const capas = 5;
      for (let i = 0; i < capas; i++) {
        const y = 0.3 + (i / (capas - 1)) * 0.56; const r = 0.3 * (1 - 0.45 * (i / (capas - 1)));
        m.lobulo((R() - 0.5) * 0.06, y, (R() - 0.5) * 0.06, r, 0.14, r, 0.16, 0.85 + 0.25 * (i / capas), 1, 1, 0.2, 1);
      }
      m.flores(10, 0, 0.6, 0, 0.28, 0.35, 0.28, 0.022, 23, false);
      break;
    }
    case 'palma': {           // palma chilena: tronco grueso y abombado, penacho de frondas arqueadas
      m.rama([0, 0, 0], [0, 0.42, 0], 0.075, 0.085, 0); m.rama([0, 0.42, 0], [0, 0.8, 0], 0.085, 0.065, 0);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + R() * 0.2; const sube = 0.08 + R() * 0.12; const largo = 0.42 + R() * 0.1;
        let px = 0, py = 0.82, pz = 0;
        for (let k = 0; k < 3; k++) {     // tres tramos arqueados
          const f = (k + 1) / 3; const nx = Math.cos(a) * largo * f, nz = Math.sin(a) * largo * f;
          const ny = 0.82 + sube * Math.sin(f * Math.PI * 0.9) - 0.12 * f * f;
          m.hoja([px, py, pz], [nx, ny, nz], 0.045 * (1 - k * 0.25), 1, 0.9 + k * 0.08); px = nx; py = ny; pz = nz;
        }
      }
      m.flores(6, 0, 0.78, 0, 0.07, 0.03, 0.07, 0.03, 29);
      break;
    }
    case 'arbusto': {         // colliguay, romerillo, maqui: mata de varios lóbulos desde el suelo
      anillo(4, 0.22, 0.32, 0.45, 0.28, 0.3, 0.18, 0, 1);
      m.lobulo(0, 0.62, 0, 0.3, 0.3, 0.3, 0.16, 1.05, 1, 1, 0, 1);
      m.flores(12, 0, 0.5, 0, 0.45, 0.42, 0.45, 0.04, 31);
      break;
    }
    case 'arbusto_col': {     // corontillo, tupa: mata erguida
      for (let i = 0; i < 4; i++) m.lobulo((R() - 0.5) * 0.15, 0.22 + i * 0.22, (R() - 0.5) * 0.15, 0.32 - i * 0.04, 0.2, 0.32 - i * 0.04, 0.18, 0.88 + i * 0.06, 1, 1, 0, 1);
      m.flores(12, 0, 0.6, 0, 0.32, 0.4, 0.32, 0.04, 37, false);
      break;
    }
    case 'mata': {            // coirón, alstroemeria, mimulus: macolla de hojas finas con flores en las puntas
      for (let i = 0; i < 16; i++) {
        const a = R() * Math.PI * 2; const inc = 0.15 + R() * 0.4; const L = 0.75 + R() * 0.25;
        const punta = [Math.cos(a) * inc * L, L * Math.cos(inc * 0.9), Math.sin(a) * inc * L];
        m.hoja([0, 0, 0], punta, 0.05, 1, 0.8 + R() * 0.3);
        if (i % 3 === 0) m.flores(1, punta[0], punta[1], punta[2], 0.01, 0.01, 0.01, 0.07, 41 + i);
      }
      break;
    }
    case 'junco': {           // junquillo, equisetum, cortadera: tallos verticales finos, penachos
      for (let i = 0; i < 18; i++) {
        const a = R() * Math.PI * 2; const r = R() * 0.18; const L = 0.7 + R() * 0.3; const inc = 0.04 + R() * 0.12;
        const b = [Math.cos(a) * r, 0, Math.sin(a) * r]; const p = [b[0] + Math.cos(a) * inc, L, b[2] + Math.sin(a) * inc];
        m.hoja(b, p, 0.025, 1, 0.8 + R() * 0.3);
        if (i % 4 === 0) m.flores(1, p[0], p[1], p[2], 0.01, 0.01, 0.01, 0.05, 43 + i);
      }
      break;
    }
    case 'roseta': {          // chagual, pata de guanaco: roseta de hojas rígidas y vara floral
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + R() * 0.2; const inc = 0.6 + R() * 0.5;
        m.hoja([0, 0.02, 0], [Math.cos(a) * 0.5 * Math.sin(inc), 0.4 * Math.cos(inc) + 0.05, Math.sin(a) * 0.5 * Math.sin(inc)], 0.07, 1, 0.85 + R() * 0.2);
      }
      m.rama([0, 0.1, 0], [0.02, 0.85, 0], 0.025, 0.015, 1);
      m.lobulo(0.02, 0.88, 0, 0.07, 0.13, 0.07, 0.2, 1, 0, 2);
      break;
    }
    case 'tapiz': {           // sedum, frankenia, dichondra: cojín bajo con flores
      for (let i = 0; i < 6; i++) { const a = R() * Math.PI * 2; const r = R() * 0.28; m.lobulo(Math.cos(a) * r, 0.25, Math.sin(a) * r, 0.24, 0.3, 0.24, 0.25, 0.85 + R() * 0.25, 1, 1, 0, 0.6); }
      m.flores(18, 0, 0.3, 0, 0.42, 0.35, 0.42, 0.045, 47);
      break;
    }
    case 'colgante': {        // plantas de jardinera: mata arriba que cae hacia afuera (+Z local = afuera de la fachada)
      m.lobulo(0, 0.55, -0.05, 0.38, 0.28, 0.3, 0.18, 1, 1, 1, -0.6, 1);
      m.lobulo(0.18, 0.15, 0.3, 0.16, 0.45, 0.12, 0.22, 0.85, 1, 1, -0.6, 1);
      m.lobulo(-0.2, 0.05, 0.28, 0.14, 0.5, 0.11, 0.22, 0.8, 1, 1, -0.6, 1);
      m.flores(12, 0, 0.45, 0.05, 0.4, 0.4, 0.35, 0.04, 53, false);
      break;
    }
  }
  return m.geometria();
}

// ============================== geometría de la escena (compartida con fachadas.ts) ==============================
export const limpiarAnillo = (a: P[]): P[] => {
  const r: P[] = [];
  for (const p of a) { const u = r[r.length - 1]; if (!u || Math.hypot(u[0] - p[0], u[1] - p[1]) > 0.05) r.push(p); }
  if (r.length > 2 && Math.hypot(r[0][0] - r[r.length - 1][0], r[0][1] - r[r.length - 1][1]) < 0.05) r.pop();
  return r;
};
export const areaFirmada = (a: P[]) => { let s = 0; for (let i = 0; i < a.length; i++) { const p = a[i], q = a[(i + 1) % a.length]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; };
export const centroide = (a: P[]): P => { let x = 0, y = 0; for (const p of a) { x += p[0]; y += p[1]; } return [x / a.length, y / a.length]; };
export function dentro(p: P, a: P[]) {
  let c = false;
  for (let i = 0, j = a.length - 1; i < a.length; j = i++) {
    const [xi, yi] = a[i], [xj, yj] = a[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
/** Desplaza un anillo `d` metros hacia afuera (d > 0) o hacia adentro (d < 0), con inglete acotado. */
export function desplazar(a: P[], d: number): P[] {
  const s = areaFirmada(a) > 0 ? 1 : -1; const n = a.length; const r: P[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = a[(i - 1 + n) % n], p1 = a[i], p2 = a[(i + 1) % n];
    const e1 = norm([p1[0] - p0[0], p1[1] - p0[1]]), e2 = norm([p2[0] - p1[0], p2[1] - p1[1]]);
    const n1: P = [e1[1] * s, -e1[0] * s], n2: P = [e2[1] * s, -e2[0] * s];   // normales hacia afuera
    let m: P = [n1[0] + n2[0], n1[1] + n2[1]]; const ml = Math.hypot(m[0], m[1]) || 1; m = [m[0] / ml, m[1] / ml];
    const k = Math.min(2.5, 1 / Math.max(0.3, m[0] * n1[0] + m[1] * n1[1]));
    r.push([p1[0] + m[0] * d * k, p1[1] + m[1] * d * k]);
  }
  return r;
}
const norm = (v: P): P => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };

/** Marco de una fachada en el mundo: pie W0, tangente t y normal n hacia afuera (en XZ), largo L. */
export function marcoFachada(e: EdificioNeteo, f: FachadaNeteo, aMundo: AMundo) {
  const c = centroide(limpiarAnillo(e.huella[0]));
  const [a, b] = f.arista; const W0 = aMundo(a[0], a[1]), W1 = aMundo(b[0], b[1]);
  const dx = W1[0] - W0[0], dz = W1[2] - W0[2]; const L = Math.hypot(dx, dz) || 1; const t = [dx / L, 0, dz / L];
  let n = [t[2], 0, -t[0]];
  const Wc = aMundo(c[0], c[1]); const mx = (W0[0] + W1[0]) / 2 - Wc[0], mz = (W0[2] + W1[2]) / 2 - Wc[2];
  if (n[0] * mx + n[2] * mz < 0) n = [-n[0], 0, -n[2]];
  return { W0, W1, t, n, L, Y0: aMundo(c[0], c[1])[1] };
}
/** Cotas de las jardineras de una fachada brise_jardinera: una por piso (3 m) entre z_desde y z_hasta. */
export function nivelesJardinera(f: FachadaNeteo) {
  const r: number[] = []; for (let z = Math.max(3, Math.ceil(f.z_desde / 3) * 3); z <= f.z_hasta - 0.6; z += 3) r.push(z);
  return r;
}
/** Tiempos de fase (con el desfase del escaneo). */
export function tiemposFases(escena: EscenaNeteo) {
  const f = (n: string, t0: number, dur: number) => { const x = escena.animacion?.fases.find((q) => q.fase === n); return { t0: (x?.t0 ?? t0) + DESFASE_ESCANEO, dur: x?.dur ?? dur }; };
  const duracion = (escena.animacion?.duracion_s ?? 16) + DESFASE_ESCANEO;
  return { desconstruir: f('desconstruir', 0, 2), techos: f('techos', 2, 3), fachadas: f('fachadas', 4, 4), suelo: f('suelo', 7, 2), crecer: f('crecer', 9, 7), duracion };
}
export const TECHO_VERDE = new Set(['techo_verde_nativo', 'techo_parque', 'biosolar', 'techo_extensivo_sedum_nativas', 'techo_semiintensivo_pradera_nativa', 'techo_habitat_arido']);

// ============================== color por mes ==============================
const PALETA_ESTACION: Record<number, string> = { 1: '#7d8b6a', 2: '#7d8b6a', 12: '#7d8b6a', 3: '#6f7d58', 4: '#6f7d58', 5: '#6f7d58', 6: '#4a5a3a', 7: '#4a5a3a', 8: '#4a5a3a', 9: '#8fae5d', 10: '#8fae5d', 11: '#8fae5d' };
function colorFollaje(THREE: any, e: Especie, mes: number, jit: number[]) {
  const c = new THREE.Color(e.follaje);
  if (e.caduca.includes(mes)) c.set(e.otono ?? '#8a7a66');
  else if (e.otono && (mes === 4 || mes === 5) && e.caduca.length) c.set(e.otono);
  c.lerp(new THREE.Color(PALETA_ESTACION[mes] ?? '#7d8b6a'), 0.18);          // tinte de la estación (estetica.md §3)
  const hsl = { h: 0, s: 0, l: 0 }; c.getHSL(hsl);
  c.setHSL(hsl.h + (jit[0] - 0.5) * 0.04, Math.min(1, Math.max(0, hsl.s + (jit[1] - 0.5) * 0.14)), Math.min(1, Math.max(0, hsl.l * (0.88 + jit[2] * 0.26))));
  return c;
}

/** Parche verde del techo: el área de la intervención (techo.area_m2) centrada en la cubierta; si no hay área, el techo entero. */
export function parcheTecho(ed: EdificioNeteo): P[] {
  const a = desplazar(limpiarAnillo(ed.huella[0]), -0.6); const total = Math.abs(areaFirmada(a));
  const area = ed.techo?.area_m2; if (!area || area >= total * 0.85 || a.length < 3) return a;
  const k = Math.sqrt(Math.max(0.05, area / total)); const c = centroide(a);
  return a.map((q) => [c[0] + (q[0] - c[0]) * k, c[1] + (q[1] - c[1]) * k] as P);
}
/** Maceteros con árbol pequeño en techos verdes (uno por ~30 m² de parche, máx. 6): los usan vegetacion (árbol) y fachadas (caja). */
export function maceterosTecho(ed: EdificioNeteo): P[] {
  const tipo = ed.techo?.tipo ?? 'plano'; if (!TECHO_VERDE.has(tipo)) return [];
  const a = parcheTecho(ed); const area = Math.abs(areaFirmada(a)); if (area < 25) return [];
  const adentro = desplazar(a, -1.2); const r: P[] = []; const n = Math.min(6, Math.floor(area / 30));
  let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
  for (const q of a) { minx = Math.min(minx, q[0]); maxx = Math.max(maxx, q[0]); miny = Math.min(miny, q[1]); maxy = Math.max(maxy, q[1]); }
  for (let y = miny + 2; y < maxy - 1 && r.length < n; y += 5.5) for (let x = minx + 2; x < maxx - 1 && r.length < n; x += 5.5) {
    const q: P = [x + ((r.length * 1.7) % 1.5), y]; if (dentro(q, adentro)) r.push(q);
  }
  return r;
}
/** Cota desde la que parte una fachada verde: las trepadoras se enraízan al pie (intervenciones.json), el resto desde z_desde. */
export const zBase = (f: FachadaNeteo) => ((f.tipo === 'enredadera_cables' && f.z_desde <= 4.5) ? 0.3 : f.z_desde);

// ============================== constructor ==============================
interface Planta { sil: Silueta; esp: Especie; X: number; Y: number; Z: number; alto: number; ancho: number; rot: number; inc: number; t0: number; dur: number; jit: number[]; sombra: boolean; prof?: number }

export function instancias(THREE: any, escena: EscenaNeteo, aMundo: AMundo, opciones: { mes?: number; sombras?: boolean; realistas?: boolean } = {}): Instancias {
  const u = uniformesAnim(); const F = tiemposFases(escena); const R = rng(9173);
  const plantas: Planta[] = [];
  const agregar = (esp: Especie, sil: Silueta, X: number, Y: number, Z: number, alto: number, ancho: number, t0: number, dur: number, rot = R() * Math.PI * 2, inc = (R() - 0.5) * 0.08) =>
    plantas.push({ sil, esp, X, Y, Z, alto, ancho, rot, inc, t0, dur, jit: [R(), R(), R()], sombra: ESTRATO_ARBOL.has(sil) || sil === 'arbusto' || sil === 'arbusto_col' });

  // 1) vegetación del motor
  for (const v of escena.vegetacion ?? []) {
    const e = especie(v.especie, v.tipo, hash3(v.pos[0], v.pos[1], 3)); const sil = silueta(e);
    const [X, Y, Z] = aMundo(v.pos[0], v.pos[1]);
    const alto = Math.max(0.15, v.altura_m) * (0.88 + R() * 0.24);
    const rel = Math.min(1.25, Math.max(0.45, e.copa / Math.max(0.3, e.altura)));
    // G19: si el motor fijó el radio de copa (rango de la especie, también lo usa la sombra), se dibuja ese; si no, la proporción del catálogo
    const jc = 0.85 + R() * 0.3; const ancho = v.radio_copa_m ? 2 * v.radio_copa_m * (0.93 + (jc - 0.85) * 0.47) : alto * rel * jc;
    const t0 = (v.t_aparicion ?? F.crecer.t0 - DESFASE_ESCANEO + R() * F.crecer.dur) + DESFASE_ESCANEO;
    const existente = v.tipo === 'arbol_existente' || v.tipo === 'existente';
    agregar(e, sil, X, Y, Z, alto, ancho, existente ? 0 : Math.min(Math.max(t0, F.crecer.t0), F.duracion - 1.4), existente ? -1 : ESTRATO_ARBOL.has(sil) ? 1.5 : 0.9);
  }

  // 2) techos verdes: manchas de una especie (drifts) con estratos bajo, medio y cubresuelo
  const ESP_TECHO_TODAS = ['sedum', 'frankenia', 'pata_de_guanaco', 'coiron', 'oxalis', 'chagual', 'romerillo', 'alstroemeria'].map((id) => POR_ID.get(id)!).filter(Boolean);
  for (const ed of escena.edificios) {
    const tipo = ed.techo?.tipo ?? 'plano'; if (!TECHO_VERDE.has(tipo)) continue;
    const ESP_TECHO = (TECHO_ESP[tipo] ?? []).map((id) => POR_ID.get(id)!).filter(Boolean); if (!ESP_TECHO.length) ESP_TECHO.push(...ESP_TECHO_TODAS);
    const anillo = parcheTecho(ed); if (anillo.length < 3) continue;
    const dentroDe = desplazar(anillo, -0.4); const c = centroide(anillo);
    const Yt = aMundo(c[0], c[1])[1] + ed.altura_m + 0.12;
    let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
    for (const p of anillo) { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); miny = Math.min(miny, p[1]); maxy = Math.max(maxy, p[1]); }
    const area = Math.abs(areaFirmada(anillo)); const frac = tipo === 'biosolar' ? 0.5 : 1;
    const n = Math.min(700, Math.round(area * frac * (tipo === 'biosolar' ? 0.4 : 0.7)));
    const semilla = hash3(c[0], c[1], 1) * 100;
    for (let i = 0, intentos = 0; i < n && intentos < n * 6; intentos++) {
      const p: P = [minx + R() * (maxx - minx), miny + R() * (maxy - miny)]; if (!dentro(p, dentroDe)) continue;
      if (tipo === 'biosolar' && Math.floor((p[1] - miny) / 2.0) % 2 === 0) continue;   // entre las filas de paneles
      i++;
      const zona = Math.floor(hash3(Math.floor(p[0] / 5), Math.floor(p[1] / 5), semilla) * ESP_TECHO.length);   // manchas de ~5 m
      if (tipo === 'techo_parque' && R() < 0.06) {   // techo parque: algunos arbolitos y arbustos de sotobosque
        const ea = POR_ID.get(R() < 0.5 ? 'boldo' : 'maqui')!; const [X, , Z] = aMundo(p[0], p[1]); const al = 1.8 + R() * 1.4;
        agregar(ea, silueta(ea), X, Yt, Z, al, al * 0.9, F.techos.t0 + 0.6 + ((p[0] - minx) / Math.max(1, maxx - minx)) * F.techos.dur * 0.8, 0.9); continue;
      }
      const e = ESP_TECHO[R() < 0.8 ? zona : Math.floor(R() * ESP_TECHO.length)]; const sil = silueta(e);
      const [X, , Z] = aMundo(p[0], p[1]);
      const alto = (sil === 'tapiz' ? 0.3 : sil === 'roseta' ? 1.0 : sil === 'arbusto' ? 1.1 : 0.7) * (0.7 + R() * 0.6);
      const barr = (p[0] - minx) / Math.max(1, maxx - minx);
      agregar(e, sil, X, Yt, Z, alto, alto * (sil === 'tapiz' ? 4.2 : 1.2), F.techos.t0 + 0.4 + barr * F.techos.dur * 0.8, 0.7);
    }
  }

  // 2b) árbol pequeño en macetero (estrato alto del techo verde)
  const ESP_MAC = ['boldo', 'maqui', 'quillay', 'litre', 'espino'].map((id) => POR_ID.get(id)!);
  for (const ed of escena.edificios) {
    const mac = maceterosTecho(ed); if (!mac.length) continue; const c = centroide(limpiarAnillo(ed.huella[0]));
    const Yt = aMundo(c[0], c[1])[1] + ed.altura_m + 0.75;
    mac.forEach((q, i) => {
      const e = ESP_MAC[(i + Math.floor(hash3(c[0], c[1], 2) * 5)) % ESP_MAC.length]; const [X, , Z] = aMundo(q[0], q[1]); const al = 2.6 + R() * 1.2;
      agregar(e, silueta(e), X, Yt, Z, al, al * 0.8, F.techos.t0 + F.techos.dur * 0.8 + i * 0.15, 1.2);
    });
  }

  // 2c + 3) V3D · follaje de fachada (trepadoras, muro vivo y jardineras) con tarjetas de racimo de hojas del atlas de los árboles
  // (follaje_fachada.ts): reemplaza las matas low-poly (prismas grises) y las bandas onduladas. Una sola llamada de dibujo.
  const tarjetas: Tarjeta[] = []; const espFach: Especie[] = []; const idxEsp = new Map<string, number>();
  const iEsp = (e: Especie) => { let i = idxEsp.get(e.id); if (i === undefined) { i = espFach.length; espFach.push(e); idxEsp.set(e.id, i); } return i; };
  for (const ed of escena.edificios) for (const f of ed.fachadas) {
    const cables = f.tipo === 'enredadera_cables'; if (!cables && f.tipo !== 'fachada_verde') continue;
    const ESP_TREP = (TREP_ORIENT[f.orientacion] ?? TREP_ORIENT.E).map((id) => POR_ID.get(id)!).filter(Boolean);
    const M = marcoFachada(ed, f, aMundo); const z0 = zBase(f); const alt = Math.max(1, Math.min(f.z_hasta, ed.altura_m) - z0);
    const sem = hash3(M.W0[0], M.W0[2], 5) * 50; const paso = cables ? 0.4 : 0.34;
    for (let s0 = 0.35; s0 < M.L - 0.35; s0 += paso) {
      // cada columna de cable (o franja del muro) tiene su especie y su altura alcanzada: el borde superior queda irregular
      const e = ESP_TREP[Math.floor(ruido2(s0 * 0.35, 0.5, sem) * ESP_TREP.length * 0.999)]; const ie = iEsp(e);
      const techo = cables ? alt * (0.72 + 0.28 * ruido2(s0 * 0.9, 3.3, sem)) : alt;
      for (let z = z0 + 0.15; z < z0 + techo - 0.1; z += paso) {
        const s = s0 + (R() - 0.5) * paso * 0.9, zz = z + (R() - 0.5) * paso * 0.9; const h = (zz - z0) / alt;
        const c = fbm2(s * 0.45, zz * 0.32, sem);
        if (cables ? c < 0.3 + 0.28 * Math.pow(h, 1.4) : c < 0.24) continue;   // claros: malla irregular, no bandas
        const off = (cables ? 0.36 : 0.3) + R() * 0.32; const ao = Math.min(1, 0.25 + (off - 0.3) * 1.6 + (c - 0.4) * 0.8);
        const fl = e.flor && R() < 0.16 ? CELDA.flor : R() < 0.22 ? CELDA.fino : CELDA.ancho;
        tarjetas.push({ x: M.W0[0] + M.t[0] * s + M.n[0] * off, y: M.Y0 + zz, z: M.W0[2] + M.t[2] * s + M.n[2] * off, nx: M.n[0], nz: M.n[2],
          tam: (cables ? 0.5 : 0.46) + R() * 0.3, rot: R() * 6.283, ao, t0: F.fachadas.t0 + 0.2 + h * F.fachadas.dur * 0.8 + R() * 0.15, dur: 0.6, celda: fl, esp: ie });
      }
    }
  }
  for (const ed of escena.edificios) for (const f of ed.fachadas) {
    if (f.tipo !== 'brise_jardinera' && f.tipo !== 'fachada_jardineras_balcon') continue;
    const ESP_JARD = (JARD_ORIENT[f.orientacion] ?? JARD_ORIENT.E).map((id) => POR_ID.get(id)!).filter(Boolean);
    const M = marcoFachada(ed, f, aMundo); const niv = nivelesJardinera(f); const sem = hash3(M.W0[0], M.W0[2], 7) * 50;
    const at = (s: number, off: number, y: number) => [M.W0[0] + M.t[0] * s + M.n[0] * off, M.Y0 + y, M.W0[2] + M.t[2] * s + M.n[2] * off];
    niv.forEach((z, k) => {
      const tz = F.fachadas.t0 + 0.3 + ((z - f.z_desde) / Math.max(1, f.z_hasta - f.z_desde)) * F.fachadas.dur * 0.75;
      for (let s = 0.3; s < M.L - 0.3; s += 0.26) {
        // manchas de 3–4 m de una especie por piso (ritmo sin monotonía)
        const e = ESP_JARD[(k * 2 + Math.floor(s / 3.4)) % ESP_JARD.length]; const ie = iEsp(e);
        // mata sobre el borde de la jardinera (sustrato a z + 0,55)
        for (let j = 0; j < 2; j++) {
          const off = 0.4 + R() * 0.5; const P0 = at(s + (R() - 0.5) * 0.2, off, z + 0.62 + R() * 0.38);
          tarjetas.push({ x: P0[0], y: P0[1], z: P0[2], nx: M.n[0], nz: M.n[2], tam: 0.55 + R() * 0.3, rot: R() * 6.283, ao: 0.45 + off * 0.5 + R() * 0.15,
            t0: tz + R() * 0.2, dur: 0.6, celda: e.flor && R() < 0.3 ? CELDA.flor : CELDA.ancho, esp: ie });
        }
        // cascada: cae por delante del canto 0,4–2,2 m (largo con ruido: borde inferior irregular); algunas posiciones sin cascada
        const largo = 0.35 + 1.85 * Math.pow(fbm2(s * 0.8, z * 0.37, sem), 1.6) * (R() < 0.18 ? 0.3 : 1);
        const sc = s + (R() - 0.5) * 0.12;
        for (let y = 0; y < largo; y += 0.17) {
          const q = y / Math.max(0.3, largo); const P0 = at(sc + Math.sin(y * 3 + s) * 0.04, 0.99 + y * 0.05 + R() * 0.06, z + 0.5 - y);
          tarjetas.push({ x: P0[0], y: P0[1], z: P0[2], nx: M.n[0], nz: M.n[2], tam: 0.44 - 0.14 * q + R() * 0.08, rot: R() * 6.283, ao: 0.85 - 0.25 * q,
            t0: tz + 0.25 + y * 0.12, dur: 0.5, celda: CELDA.fino, esp: ie, cuelga: 1 });
        }
      }
    });
  }
  const follaje = follajeFachada(THREE, u, tarjetas);

  // 4) suelos
  const suelo = construirSuelos(THREE, escena, aMundo, u, F, plantas, R);

  // ---------- R1: árboles (estrato arbóreo) como árboles realistas de R2; el resto sigue en mallas instanciadas ----------
  const usarReal = opciones.realistas ?? (globalThis as any).__neteoArbolesFacetados !== true;
  const lisExist: ArbolEntrada[] = [], lisNuevos: ArbolEntrada[] = []; let t0Nuevos = Infinity, t1Nuevos = 0;
  if (usarReal) for (let i = plantas.length - 1; i >= 0; i--) {
    const p = plantas[i];
    // árboles y TAMBIÉN arbustos de suelo (las copas facetadas de varios metros en primer plano eran arbustos); las trepadoras
    // (aplastadas contra el muro, `prof`) y las colgantes de jardinera siguen instanciadas
    const arbusto = (p.sil === 'arbusto' || p.sil === 'arbusto_col') && p.prof === undefined && p.alto >= 0.3;
    if (!ESTRATO_ARBOL.has(p.sil) && !arbusto) continue;
    // escala real de la especie (± 25 %): nada de copas gigantes por una altura de catastro mal leída
    const alto = Math.min(p.alto, Math.max(1, p.esp.altura) * 1.25), copa = Math.min(p.ancho, Math.max(0.8, p.esp.copa) * 1.25);
    const a: ArbolEntrada = { x: p.X, y: p.Y, z: p.Z, especie: p.esp.id, altura: alto, copa, semilla: i * 7919 + 13 };
    if (p.dur < 0) lisExist.push(a); else { lisNuevos.push(a); t0Nuevos = Math.min(t0Nuevos, p.t0); t1Nuevos = Math.max(t1Nuevos, p.t0 + p.dur); }
    plantas.splice(i, 1);
  }
  const realE = lisExist.length ? arbolesRealistas(THREE, lisExist, { mes: opciones.mes }) : null;
  const realN = lisNuevos.length ? arbolesRealistas(THREE, lisNuevos, { mes: opciones.mes, div: u }) : null;   // ISS2 (#5): solo los nuevos se cortan en Comparar
  for (const r of [realE, realN]) if (r) for (const ob of r.objetos) { ob.userData.realista = true; ob.frustumCulled = false; }
  // crecimiento de los nuevos: todos juntos entre el primer y el último t0 (el realista tiene un solo uMostrar por conjunto)
  let tAct = 1e9, mostrarAct = 1;
  const aplicarReal = () => { if (realN) realN.ponerMostrar(mostrarAct * Math.min(1, Math.max(0, (tAct - t0Nuevos) / Math.max(1.5, t1Nuevos - t0Nuevos)))); };

  // ---------- mallas instanciadas por silueta ----------
  const grupos = new Map<Silueta, Planta[]>(); for (const p of plantas) { if (!grupos.has(p.sil)) grupos.set(p.sil, []); grupos.get(p.sil)!.push(p); }
  const objetos: any[] = [...suelo.objetos, ...(realE?.objetos ?? []), ...(realN?.objetos ?? []), ...(follaje?.objetos ?? [])]; let tris = suelo.triangulos + (follaje?.tris ?? 0); const mallas: { m: any; ps: Planta[]; lods: any[] | null }[] = [];
  const o = new THREE.Object3D();
  for (const [sil, ps] of grupos) {
    const geo = moldear(THREE, sil, 0); const geo1 = ESTRATO_ARBOL.has(sil) ? moldear(THREE, sil, 1) : null;
    const mat = parchear(new THREE.MeshLambertMaterial({ vertexColors: true }), u, { modo: 'escala', arbol: true, tronco: sil === 'palma' ? [0.25, 0.2, 0.15] : [0.13, 0.09, 0.06] });
    const m = new THREE.InstancedMesh(geo, mat, ps.length);
    const nac = new Float32Array(ps.length * 2); const flor = new Float32Array(ps.length * 4);
    ps.forEach((p, i) => {
      o.position.set(p.X, p.Y, p.Z); o.rotation.set(p.inc, p.rot, p.inc * 0.5); o.scale.set(p.ancho, p.alto, p.ancho * (p.prof ?? (0.9 + p.jit[1] * 0.2)));
      o.updateMatrix(); m.setMatrixAt(i, o.matrix); nac[i * 2] = p.t0; nac[i * 2 + 1] = p.dur;
      m.setColorAt(i, new THREE.Color(p.esp.follaje));
    });
    const aN = new THREE.InstancedBufferAttribute(nac, 2), aF = new THREE.InstancedBufferAttribute(flor, 4);
    geo.setAttribute('aNac', aN); geo.setAttribute('aFlor', aF);
    if (geo1) { geo1.setAttribute('aNac', aN); geo1.setAttribute('aFlor', aF); }
    m.frustumCulled = false; m.name = `neteo-veg-${sil}`;
    objetos.push(m); mallas.push({ m, ps, lods: geo1 ? [geo, geo1] : null }); tris += (geo.attributes.position.count / 3) * ps.length;
  }

  // ---------- sombras de contacto ----------
  const conSombra = plantas.filter((p) => p.sombra);
  if (opciones.sombras !== false && conSombra.length) {
    const g = new THREE.CircleGeometry(0.5, 18); g.rotateX(-Math.PI / 2); g.translate(0, 0.06, 0);
    const mat = parchear(new THREE.MeshBasicMaterial({ color: 0x0b1208, transparent: true, opacity: 0.42, alphaMap: texturaSombra(THREE), depthWrite: false }), u, { modo: 'escala' });
    mat.polygonOffset = true; mat.polygonOffsetFactor = -2; mat.polygonOffsetUnits = -2;
    const m = new THREE.InstancedMesh(g, mat, conSombra.length); const nac = new Float32Array(conSombra.length * 2);
    conSombra.forEach((p, i) => {
      const d = p.alto * 0.3; o.position.set(p.X - SOL[0] * d, p.Y + 0.02, p.Z - SOL[2] * d); o.rotation.set(0, 0, 0);
      const r = p.ancho * 1.15; o.scale.set(r, 1, r * 1.25); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      nac[i * 2] = p.t0; nac[i * 2 + 1] = p.dur;
    });
    g.setAttribute('aNac', new THREE.InstancedBufferAttribute(nac, 2)); m.frustumCulled = false; m.renderOrder = 1; m.name = 'neteo-veg-sombras';
    objetos.push(m); tris += 18 * conSombra.length;
  }

  const ponerMes = (mes: number) => {
    const mm = ((Math.round(mes) - 1 + 12) % 12) + 1;
    for (const { m, ps } of mallas) {
      const fl = m.geometry.attributes.aFlor;
      ps.forEach((p, i) => {
        m.setColorAt(i, colorFollaje(THREE, p.esp, mm, p.jit));
        const enFlor = p.esp.flor && p.esp.floracion.includes(mm) ? 1 : 0; const c = new THREE.Color(p.esp.flor ?? p.esp.follaje);
        fl.array[i * 4] = c.r; fl.array[i * 4 + 1] = c.g; fl.array[i * 4 + 2] = c.b; fl.array[i * 4 + 3] = enFlor;
      });
      m.instanceColor.needsUpdate = true; fl.needsUpdate = true;
    }
    suelo.ponerMes(mm); realE?.ponerMes(mm); realN?.ponerMes(mm);
    // follaje de fachada: tinte por especie (con algo de verde: las xerófitas gris azulado se leían como piedras)
    const verde = new THREE.Color('#4f7a34');
    follaje?.tintar(espFach.map((e) => colorFollaje(THREE, e, mm, [0.5, 0.5, 0.5]).lerp(verde, 0.3)),
      espFach.map((e) => { const c = new THREE.Color(e.flor ?? e.follaje); return { r: c.r, g: c.g, b: c.b, a: e.flor && e.floracion.includes(mm) ? 1 : 0 }; }));
  };
  ponerMes(opciones.mes ?? 1);

  return {
    objetos, uniformes: u, duracion: F.duracion,
    ponerT: (t) => { u.uT.value = t; tAct = t; aplicarReal(); },
    ponerMostrar: (f) => { u.uMostrar.value = f; mostrarAct = f; aplicarReal(); },
    ponerVariante: (v) => { u.uMostrar.value = v === 'B' ? 1 : 0; mostrarAct = u.uMostrar.value; aplicarReal(); },
    ponerMes,
    ponerDetalle: (n: number) => { for (const x of mallas) if (x.lods) x.m.geometry = x.lods[Math.min(1, Math.max(0, n))]; realE?.ponerDetalle(n); realN?.ponerDetalle(n); },
    realistas: { existentes: realE, nuevos: realN },
    ponerRealce: (f: number) => { u.uRealce.value = f; },
    liberar: () => { realE?.liberar(); realN?.liberar(); follaje?.liberar(); for (const ob of objetos) { if (ob.userData?.realista || ob.name === 'neteo-follaje-fachada') continue; ob.geometry?.dispose(); ob.material?.alphaMap?.dispose(); ob.material?.map?.dispose(); ob.material?.dispose(); } },
    stats: { instancias: plantas.length + lisExist.length + lisNuevos.length + tarjetas.length, mallas: objetos.length, triangulos: Math.round(tris), arbolesRealistas: lisExist.length + lisNuevos.length } as any,
  };
}

// ============================== suelos ==============================
function texturaAdoquin(THREE: any) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
  g.fillStyle = '#6f7d4e'; g.fillRect(0, 0, 128, 128);                          // junta verde
  const R = rng(5);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) {                       // hilada trabada de adoquines 20 × 10 cm
    const ox = (y % 2) * 16; const v = 150 + Math.floor(R() * 30);
    g.fillStyle = `rgb(${v + 18},${v + 10},${v})`; g.fillRect(x * 32 + ox + 2 - (ox && x === 3 ? 0 : 0), y * 16 + 2, 28, 12);
    if (ox && x === 0) g.fillRect(2 - 16, y * 16 + 2, 28, 12);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Envolvente convexa (monotone chain). */
function envolvente(ps: P[]): P[] {
  const a = [...ps].sort((p, q) => p[0] - q[0] || p[1] - q[1]); if (a.length < 3) return a;
  const cr = (o: P, p: P, q: P) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  const lo: P[] = []; for (const p of a) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  const hi: P[] = []; for (const p of a.reverse()) { while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}
/** Agrupa puntos a menos de `d` m (enlace simple). */
function grupos(ps: P[], d: number): P[][] {
  const id = ps.map((_, i) => i); const raiz = (i: number): number => (id[i] === i ? i : (id[i] = raiz(id[i])));
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) if (Math.hypot(ps[i][0] - ps[j][0], ps[i][1] - ps[j][1]) < d) id[raiz(i)] = raiz(j);
  const m = new Map<number, P[]>(); ps.forEach((p, i) => { const r = raiz(i); if (!m.has(r)) m.set(r, []); m.get(r)!.push(p); });
  return [...m.values()];
}
/** Mancha orgánica alrededor de un grupo de plantas: envolvente + margen + suavizado (Chaikin) + ondulación. */
function mancha(ps: P[], margen: number, semilla: number): P[] {
  let h: P[];
  if (ps.length < 3) { const c = centroide(ps); h = Array.from({ length: 8 }, (_, i) => [c[0] + Math.cos(i / 8 * Math.PI * 2) * 0.5, c[1] + Math.sin(i / 8 * Math.PI * 2) * 0.5] as P); }
  else h = envolvente(ps);
  h = desplazar(h, margen);
  for (let k = 0; k < 2; k++) { const r: P[] = []; for (let i = 0; i < h.length; i++) { const p = h[i], q = h[(i + 1) % h.length]; r.push([p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25], [p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]); } h = r; }
  const c = centroide(h);
  return h.map((p, i) => { const w = 1 + 0.12 * Math.sin(i * 1.7 + semilla) ; return [c[0] + (p[0] - c[0]) * w, c[1] + (p[1] - c[1]) * w] as P; });
}

function construirSuelos(THREE: any, escena: EscenaNeteo, aMundo: AMundo, u: UniformesAnim, F: ReturnType<typeof tiemposFases>, plantas: Planta[], R: () => number) {
  const capas: Record<string, { p: number[]; c: number[]; uv: number[]; nac: number[]; barr: number[] }> = {};
  const capa = (k: string) => (capas[k] ??= { p: [], c: [], uv: [], nac: [], barr: [] });
  const sup = escena.superficies ?? [];
  const COL: Record<string, string> = { mulch: '#76664a', borde: '#8f8a80', grava: '#a39b8b', agua: '#4f7f8c', pradera: '#8a8f5a', maicillo: '#c8b48a' };
  const tSuelo = F.suelo;

  /** Polígono relleno (abanico desde el centro: las manchas son casi convexas) con barrido radial. */
  const relleno = (k: string, anillo: P[], dy: number, col: string, t0: number, dur: number) => {
    const L = capa(k); const c = centroide(anillo); const C = new THREE.Color(col);
    let rmax = 0; for (const p of anillo) rmax = Math.max(rmax, Math.hypot(p[0] - c[0], p[1] - c[1]));
    const tri = THREE.ShapeUtils.triangulateShape(anillo.map((p) => new THREE.Vector2(p[0], p[1])), []);
    for (const t of tri) for (const i of t) {
      const p = anillo[i]; const [X, Y, Z] = aMundo(p[0], p[1]);
      L.p.push(X, Y + dy, Z); const v = 0.9 + 0.2 * hash3(p[0], p[1], 3); L.c.push(C.r * v, C.g * v, C.b * v);
      L.uv.push(X / 2.4, Z / 2.4); L.nac.push(t0, dur); L.barr.push(Math.hypot(p[0] - c[0], p[1] - c[1]) / Math.max(1, rmax));
    }
  };

  // miyawaki y jardín de lluvia a partir de sus plantas
  for (const tipo of ['miyawaki', 'jardin_lluvia']) {
    const s = sup.find((x) => x.tipo === tipo); if (!s) continue;
    const pols: P[][] = s.poligono?.length ? s.poligono.map(limpiarAnillo) : grupos((escena.vegetacion ?? []).filter((v) => v.tipo === tipo).map((v) => v.pos), tipo === 'miyawaki' ? 7 : 6).map((g, i) => mancha(g, tipo === 'miyawaki' ? 2.2 : 1.6, i * 3.1));
    pols.forEach((a, i) => {
      const t0 = tSuelo.t0 + (i % 5) * 0.12;
      if (tipo === 'miyawaki') { relleno('suelo', a, 0.1, COL.mulch, t0, tSuelo.dur * 0.8); }
      else {
        relleno('suelo', a, 0.1, COL.borde, t0, tSuelo.dur * 0.7);
        relleno('suelo', desplazar(a, -0.7), 0.13, COL.grava, t0 + 0.2, tSuelo.dur * 0.7);
        const c = centroide(a); relleno('agua', a.map((p) => [c[0] + (p[0] - c[0]) * 0.42, c[1] + (p[1] - c[1]) * 0.42] as P), 0.16, COL.agua, t0 + 0.5, tSuelo.dur * 0.6);
      }
      // cubresuelo bajo el dosel (tercer estrato) para que no quede tierra pelada
      if (tipo === 'miyawaki' && a.length > 2) {
        let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
        for (const p of a) { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); miny = Math.min(miny, p[1]); maxy = Math.max(maxy, p[1]); }
        // R1: cubresuelo denso y bajo (sin mechones de pasto alto, que se veían como cartón a la altura de los ojos)
        const area = Math.abs(areaFirmada(a)); const n = Math.min(700, Math.round(area * 1.3));
        const cub = ['dichondra', 'frankenia'].map((id) => POR_ID.get(id)!).filter(Boolean);
        for (let j = 0, it = 0; j < n && it < n * 5; it++) {
          const p: P = [minx + R() * (maxx - minx), miny + R() * (maxy - miny)]; if (!dentro(p, a)) continue; j++;
          const e = cub[Math.floor(hash3(Math.floor(p[0] / 3), Math.floor(p[1] / 3), i) * cub.length)]; const sil = silueta(e);
          const [X, Y, Z] = aMundo(p[0], p[1]); const alto = 0.14 * (0.7 + R() * 0.6);
          plantas.push({ sil, esp: e, X, Y: Y + 0.08, Z, alto, ancho: 1.1 + R() * 0.6, rot: R() * 6.28, inc: 0, t0: tSuelo.t0 + tSuelo.dur * 0.5 + R() * 1.5, dur: 0.8, jit: [R(), R(), R()], sombra: false });
        }
      }
    });
  }

  // pavimento permeable: polígono si viene; si no, anillo de vereda alrededor de la manzana
  const pav = sup.find((x) => x.tipo === 'pavimento_permeable' || x.tipo === 'pavimento_permeable_calle');
  if (pav) {
    if (pav.poligono?.length) for (const a of pav.poligono) relleno('pav', limpiarAnillo(a), 0.08, '#ffffff', tSuelo.t0, tSuelo.dur);
    else {
      const parc = escena.parcelas[0]; const a = parc ? limpiarAnillo(parc.poligono[0]) : [];
      if (a.length > 2) {
        let per = 0; for (let i = 0; i < a.length; i++) per += Math.hypot(a[(i + 1) % a.length][0] - a[i][0], a[(i + 1) % a.length][1] - a[i][1]);
        const w = Math.min(4, Math.max(1.5, pav.area_m2 / per));
        const b = desplazar(a, w); const L = capa('pav'); const c = centroide(a);
        let acum = 0;
        for (let i = 0; i < a.length; i++) {
          const j = (i + 1) % a.length; const seg = Math.hypot(a[j][0] - a[i][0], a[j][1] - a[i][1]);
          const q = [a[i], a[j], b[j], a[i], b[j], b[i]];
          const bs = [acum, acum + seg, acum + seg, acum, acum + seg, acum];
          q.forEach((p, k) => {
            const [X, Y, Z] = aMundo(p[0], p[1]); L.p.push(X, Y + 0.08, Z); L.c.push(1, 1, 1); L.uv.push(X / 2.4, Z / 2.4);
            L.nac.push(tSuelo.t0, tSuelo.dur); L.barr.push(bs[k] / per);
          });
          acum += seg;
        }
        void c;
      }
    }
  }

  const objetos: any[] = []; let triangulos = 0; const mats: Record<string, any> = {};
  for (const [k, L] of Object.entries(capas)) {
    if (!L.p.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(L.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(L.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(L.uv, 2)); g.setAttribute('aNac', new THREE.Float32BufferAttribute(L.nac, 2));
    g.setAttribute('aBarr', new THREE.Float32BufferAttribute(L.barr, 1)); g.setAttribute('aTipo', new THREE.Float32BufferAttribute(new Float32Array(L.barr.length), 1)); g.computeVertexNormals();
    // asegura normales hacia arriba (el triangulado puede venir en cualquier sentido)
    const nn = g.attributes.normal.array as Float32Array; for (let i = 0; i < nn.length; i += 3) { nn[i] = 0; nn[i + 1] = 1; nn[i + 2] = 0; }
    const base = k === 'agua' ? new THREE.MeshLambertMaterial({ vertexColors: true, emissive: new THREE.Color('#1d3a44'), side: THREE.DoubleSide })
      : k === 'pav' ? new THREE.MeshLambertMaterial({ map: texturaAdoquin(THREE), side: THREE.DoubleSide })
      : new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    base.polygonOffset = true; base.polygonOffsetFactor = -1; base.polygonOffsetUnits = -1;
    const m = new THREE.Mesh(g, parchear(base, u, { modo: 'barrido' })); m.frustumCulled = false; m.name = `neteo-suelo-${k}`;
    mats[k] = base; objetos.push(m); triangulos += L.p.length / 9;
  }
  const ponerMes = (mes: number) => {   // invierno: la lámina de agua del jardín de lluvia se ve llena y más oscura
    if (mats.agua) mats.agua.emissive.set(mes >= 5 && mes <= 9 ? '#24505c' : '#1d3a44');
  };
  return { objetos, triangulos, ponerMes };
}
