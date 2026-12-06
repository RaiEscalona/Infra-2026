# Diseño técnico: etapas ② a ⑧ de "El sector 2050"

Documento autocontenido para el agente que implementa sobre Estratos. Continúa `13_escena_base_diseno.md` (etapa ①: escena base y corte libre por comuna), que ya fue entregado. Aquí se diseñan las etapas que faltan: candidatos (②), filtro de reglas (③), optimizador (④), plan como lista de cambios (⑤), escena del plan (⑥), verificación física (⑦) y trazabilidad (⑧), más la entrada de la comunidad y las salidas.

Lo que este documento cambia del 13 está en el **Anexo A**. Hay que leerlo antes de implementar, porque las respuestas del usuario generalizaron dos ideas del 13: quién planifica y el horizonte.

Fecha: 6-dic-2026. Los respaldos de cada número están en `research_notes/Capa de decisión con peso real/`: `efectos_medidas.md` (efectos), `costos_financiamiento.md` (costos y fondos), `reglas_codificables.md` y `reglas_con_llave.md` (reglas y llaves), `optimizacion_formulacion.md` (MILP), `comunidad_datos.md` (comunidad) y `evaluacion_social_paccc.md` (SNI y PACCC).

Convención: **"verificar"** marca un dato o una base legal que no se confirmó en fuente primaria y que debe revisarse antes de mostrarlo como hecho.

---

## 1. Decisiones del usuario

Las decisiones D1 a D6 están en el documento 13. Estas se tomaron el 5 y 6 de diciembre de 2026.

| # | Decisión | Consecuencia de diseño |
|---|---|---|
| D7 | Catálogo: las 8 medidas del informe **+ asfalto silencioso**, que solo se ofrece combinado con zona 30 | 9 medidas y 11 opciones por objeto (sección 4) |
| D8 | **Los privados entran al MILP** con el costo de un incentivo y una probabilidad de adopción | Las medidas sobre techos privados y copropiedades son candidatos con efecto esperado (4.4) |
| D9 | Los efectos se miden como **efecto anual equivalente** y dependen de los parámetros del usuario (horizonte, tasa) | Costo y efecto quedan en la misma base anual (5.1) |
| D10 | Meta de ruido de tráfico: **criterio del mapa MMA, Ld 65 / Ln 55 dB**; la guía OMS se muestra como referencia | 5.3 |
| D11 | Equidad: **peso prioritario editable + piso por manzana**; el Gini se reporta después de optimizar | 8.6 |
| D12 | Fondos externos en **dos etapas**: el plan propio funciona aunque se rechacen todos, y se calcula cuánto vale postular | 8.5 |
| D13 | Frente de Pareto principal: **adaptación frente a mitigación** | 8.3 |
| D14 | **La app es genérica en cuanto a quién planifica**: un municipio que quiere reconstruir una zona, un organismo público o un privado que quiere cambiar o agregar algo. Las salidas son atajos según el actor: IDI, PACCC, trámites para privados, etc. | Concepto de **actor** (2.1) y salidas por actor (sección 13) |
| D15 | Comunidad: pesos automáticos + **registro de decisiones formales** (veto o medida fija) + **observaciones vecinales con respuesta fundada** (art. 34 Ley 21.455) | Sección 7 |
| D16 | El plan se ve en **MapLibre**, con el A/B global y un slider de año | Sección 10 |
| D17 | **El diseño no depende de 2050.** Un proyecto de 3 años o un plan de 10 deben funcionar igual. 2050 es solo una referencia: los hitos que se quieren alcanzar ese año (carbono neutralidad, planes verdes), contra los que se mide si el plan "va encaminado" | Horizontes como parámetros (2.2) e hitos (2.3). La variante B del A/B global pasa a llamarse **"el plan"**, no "plan 2050" |

---

## 2. Conceptos transversales nuevos

### 2.1 Actor: quién planifica

Cada corrida declara un **actor**. El actor decide cuatro cosas: con qué plata se paga, en qué moneda se mide el beneficio, qué objetos puede intervenir directamente y qué salidas se le ofrecen.

```ts
type Actor =
  | { tipo: 'municipio'; cuts: string[] }                  // uno o varios municipios (D3: presupuesto por comuna)
  | { tipo: 'organismo_publico'; nombre: string }           // GORE, SERVIU, ministerio: un presupuesto propio
  | { tipo: 'privado'; nombre?: string; predios: string[] } // propietario, inmobiliaria, comunidad (bld_id que controla)
```

**Qué relación tiene el actor con cada objeto.** El atributo `dominio` del documento 13 dice de quién es un objeto. La relación entre ese dueño y el actor dice qué hace falta para intervenirlo:

| Dominio del objeto \ Actor | municipio | organismo_publico | privado |
|---|---|---|---|
| `bnup` de su comuna | **directo** | permiso o convenio con el municipio | permiso municipal de uso de BNUP |
| `bnup` de otra comuna, o `compartido` | convenio entre municipios | permiso o convenio | permiso municipal |
| `fiscal_municipal` | directo | convenio | — (no candidato) |
| `fiscal_otro` | convenio con el órgano dueño | directo si es suyo; si no, convenio | — |
| `privado` / `copropiedad` | **incentivo con probabilidad de adopción** (D8) | incentivo con probabilidad | **directo** si el predio está en `predios`; si no, no es candidato |
| `desconocido` | condicionada: verificar dominio | ídem | ídem |

Las relaciones "permiso" y "convenio" se convierten en **llaves** de la etapa ③ (sección 6.4). La relación "incentivo" se convierte en un **candidato de efecto esperado** (4.4).

**Moneda según el actor:**

| | Público (municipio, organismo) | Privado |
|---|---|---|
| Costos | Sin IVA, a precios sociales cuando corresponde (metodología SNI) | Con IVA, a precio de mercado |
| Energía | Precio social de la energía 2026: **124,8 CLP/kWh** en baja tensión | Tarifa eléctrica del cliente (parámetro; dato de la distribuidora, **verificar**) |
| Carbono | Precio social **$71.801/tCO₂e**, solo para carbono **no eléctrico** (el de la electricidad ya está dentro de los 124,8 CLP/kWh) | No se monetiza por defecto; se reporta en toneladas |
| Tasa de descuento | **5,5 %** social | Parámetro (valor inicial 8 %, supuesto) |

Fuente de los precios sociales: [Precios Sociales 2026](https://sni.gob.cl/wp-content/uploads/Precios-Sociales-2026.pdf), en pesos al 31-12-2025.

### 2.2 Horizontes: todo es parámetro (D17)

| Parámetro | Qué es | Valor inicial | Editable |
|---|---|---|---|
| `t0` | Año de inicio del plan | Año actual | Sí |
| `H_ejec` | **Ventana de ejecución**: plazo dentro del cual cada acción debe estar iniciada y dentro del cual se suma el presupuesto | Municipio: **4 años** (periodo alcaldicio, D6). Organismo: 4. Privado: 3 | Sí, de 1 a 30 años |
| `H_eval` | **Horizonte de evaluación**: hasta cuándo se cuentan costos y efectos | `'vida_util'`: cada medida se evalúa en su propia vida útil, como hace el SNI con el CAE | Sí: un número de años común a todas las medidas |
| `hitos` | Años y metas de referencia (2.3) | Los de la tabla 2.3 | Sí, se pueden agregar |

**Tramos de ejecución.** La ventana se parte en tramos de hasta 4 años (`H_ejec = 3` → un tramo; `10` → tramos de 4, 4 y 2). Cada candidato puede ejecutarse en un tramo (variable `x_{k,b}`, sección 8). Con `H_ejec ≤ 4` hay un solo tramo y el modelo es el de un periodo. Así funciona igual un proyecto de 3 años que un plan de 10 o de 25 años, sin un caso especial para 2050.

**Si la ventana excede el periodo alcaldicio.** Cuando `t0 + H_ejec` pasa el fin del periodo alcaldicio vigente, todo compromiso que cruce ese límite lleva la llave "acuerdo de 2/3 del concejo" (art. 65 j) Ley 18.695, según `reglas_con_llave.md`). La fecha de término del periodo se toma de la próxima elección municipal (**verificar** la fecha).

### 2.3 Hitos: 2050 como referencia, no como dependencia

Un hito es una meta con año, fuente e indicador. La app muestra **"encaminado"**: qué fracción de la trayectoria necesaria hasta ese hito cubre el plan en este corte. La trayectoria es lineal desde la línea base en `t0` hasta la meta en el año del hito.

| Hito | Meta | Indicador del corte | Fuente | Estado |
|---|---|---|---|---|
| Carbono neutralidad 2050 | Emisiones netas cero | tCO₂e/año del corte | Ley 21.455 | Línea base del corte desde HuellaChile comunal, por habitante (confianza C); **HuellaChile no está descargado** |
| NDC 2030 / 2035 | Hitos intermedios de emisiones | ídem | [NDC Chile 2025](https://cambioclimatico.mma.gob.cl/documentos/ndc-chile-2025.pdf) | **Verificar** las cifras exactas antes de cargarlas |
| Áreas verdes GORE RM (PIVA, 10 años) | De 3,7 a 11,7 m²/hab | m² de área verde pública / hab. del corte | Plan de Infraestructura Verde y Azul, 1-dic-2026 (`costos_financiamiento.md`) | Cargable |
| DS 1/2022 lumínica | 100 % de las luminarias cumplen al recambio | % de luminarias que cumplen | DS 1/2022 MMA art. 11 | En revisión (decreto de agosto 2026) |
| DS 14/2024 ruido | Reemplaza al DS 38 (~27-08-2028) | Regla con vigencia, no meta | Diario Oficial 27-02-2026 | Regla de la etapa ③ |

El slider de año del visor recorre desde `t0` hasta `max(t0 + H_eval, último hito)`. **Pedido al núcleo:** el rango de `Escenario.anio` debe aceptar ese tope en vez de fijarlo en 2040. Se reemplaza el pedido "año hasta 2050" del informe.

---

## 3. Contrato de datos entre etapas

Todas las etapas comparten estos tipos. El nombre del campo es el contrato: una etapa no cambia los campos de otra.

```ts
// ── Catálogo (dueño: etapa ②) ───────────────────────────────────────
interface Rango { lo: number; c: number; hi: number }           // bajo, central, alto
interface Citado<T> { v: T; fuente: string; url?: string; conf: 'A'|'B'|'C'|'S' }

interface Medida {
  id: MedidaId;                       // 'arbol_vereda', 'toldo', ...
  familia: string;                    // agrupa proyectos para 5.000 UTM (8.4)
  nombre_idi: string;                 // "proceso + objeto" para la ficha IDI
  aplica_a: TipoObjeto[];
  capex: Citado<Rango>;               // CLP 2026 por unidad
  unidad: 'u' | 'm2' | 'ml' | 'kWp';
  opex_anual: Citado<Rango>;          // CLP 2026 por unidad al año
  vida_util: Citado<number>;          // años
  duracion_obra_meses: Citado<number>;
  efectos: ParamEfecto[];             // parámetros físicos (sección 5), no el efecto ya calculado
  render: RenderSpec;                 // cómo se dibuja (sección 10)
}
interface Opcion { id: string; medidas: MedidaId[]; tipo_objeto: TipoObjeto }  // combinación enumerada

// ── Candidatos (dueño: etapa ②) ─────────────────────────────────────
interface Candidato {
  id: string;                         // 'cand:<objeto_id>:<opcion_id>'
  objeto_id: string; opcion_id: string;
  relacion: 'directo'|'permiso'|'convenio'|'incentivo';           // 2.1
  paga: { cut: string; frac: number }[];                          // a qué comuna(s) se carga el costo
  cantidad: number;                   // u, m², ml o kWp
  capex: Rango; opex_anual: Rango; cae: Rango;                    // CLP 2026
  p_adopcion?: Citado<number>;        // solo si relacion = 'incentivo'
  costo_incentivo?: Rango;            // lo que paga el actor público
  params: Record<string, number|string>;
}

// ── Veredictos (dueño: etapa ③) ─────────────────────────────────────
interface Veredicto {
  candidato_id: string;
  estado: 'permitida'|'condicionada'|'excluida';
  reglas: { regla_id: string; resultado: 'pasa'|'falla'|'condiciona'|'sin_dato'; cita: Cita }[];
  llaves: Llave[];                    // vacías si permitida
  datos_faltantes: string[];          // atributos null o S que condicionaron (política del doc 13, sección 6)
  inicio_min: number;                 // meses desde t0 hasta que puede iniciar
  motivo: string;                     // texto corto para el registro "¿por qué no?"
}
interface Cita { norma: string; articulo: string; url: string; version_consultada: string }
interface Llave {
  id: string; autoridad: string; mecanismo: Cita;
  plazo_meses: Rango; costo: Rango; prob: Citado<number>;
  municipio_puede_solo: boolean;
}

// ── Física (dueño: etapa ② física / ⑦) ──────────────────────────────
type Indicador = 'sombra'|'ruido_d'|'ruido_n'|'energia'|'co2_no_elec'|'co2_incorp'|'luz_fhs'|'area_verde'|'cable';
interface MatrizImpacto {
  metodo_version: string;
  base: { indicador: Indicador; receptor_id: string; valor: number }[];
  cobertura: { receptor_id: string; paso: number; cands: string[]; base_cubierto: boolean }[];   // sombra (5.2)
  efecto: { indicador: Indicador; receptor_id: string; candidato_id: string; valor: Rango }[];    // resto
  perfil_anual: Record<string, number[]>;  // candidato_id → factor de efecto por año desde la ejecución (crecimiento)
}

// ── Plan (dueño: etapa ④ elige, etapa ⑤ compila) ───────────────────
interface Plan {
  plan_id: string; run_id: string; padre?: string;     // padre = plan del que deriva (comparación)
  snapshot_id: string; actor: Actor;
  horizontes: { t0: number; H_ejec: number; H_eval: number|'vida_util' };
  acciones: Cambio[];
  indicadores: Record<string /*cut|'total'*/, Record<Indicador, Rango>>;
  punto_frente?: { eje_adaptacion: number; eje_mitigacion: number; referencia: Record<string, number> };
}
interface Cambio {
  accion_id: string;                  // 'act:<plan_id>:<n>'
  op: 'add'|'modify'|'remove';
  target_id: string;                  // objeto existente (modify/remove) o nuevo id derivado (add)
  candidato_id: string; medida: MedidaId[]; tramo: number;          // tramo de ejecución (2.2)
  params: Record<string, number|string>;
  estado_regla: Veredicto['estado']; llaves: string[];
  costo: { capex: Rango; opex_anual: Rango; paga: Candidato['paga'] };
  efectos_estimados: Partial<Record<Indicador, Rango>>;
  procedencia: { candidato_id: string; reglas: string[]; insumos: string[]; run_id: string };
}
```

**Regla de los ID nuevos (`op: 'add'`).** Un objeto creado por el plan recibe un ID derivado del objeto sobre el que se crea: `tree:new:<sitio_id>`, `pv:new:<roof_id>`, `plaza:new:<park_id>`. Así el mismo candidato produce el mismo ID en cualquier plan, y dos planes se comparan objeto por objeto.

---

## 4. Etapa ② a: catálogo y candidatos

### 4.1 Las 9 medidas y sus 11 opciones (D7)

| Objeto | Opciones mutuamente excluyentes | Notas |
|---|---|---|
| `sitio` | `arbol_vereda` · `arbol_porte_bajo` · `toldo` | `arbol_porte_bajo` es la misma medida con otra especie y una copa menor. Bajo red aérea es la única opción de árbol sin precedencia. `arbol_vereda` bajo cable exige retirar antes el cable (8.2) |
| `techo` | `fv` · `techo_frio` · `fv+techo_frio` (FV en el área libre, techo frío en el resto) | Con D7 no entra techo verde |
| `tramo` | `zona30` · `zona30+asfalto_silencioso` | El asfalto solo, sin zona 30, no se ofrece (D7) |
| `luminaria` | `led_calido_fco` | LED cálido (≤2.700 K) full cut-off certificado |
| `cable` | `retiro_cables_desuso` | Ley 21.172; el soterramiento no entra en la versión mínima (costo de $8-10 millones por metro lineal) |
| `estacionamiento` | `parking_a_plaza` | Incluye N árboles según el área (parámetro: 1 cada 40 m²) |

Enumerar las combinaciones por objeto vuelve exactas las interacciones dentro del objeto: FV y techo frío compiten por el mismo m², y zona 30 rinde menos sobre asfalto silencioso. Esto se logra sin términos cuadráticos.

### 4.2 Costos, vida útil y efectos por medida

Valores iniciales. Todos son `Citado` y editables en la interfaz. Las cifras marcadas "cp" son cálculos propios de las notas a partir de fuentes citadas.

| Medida | CAPEX (CLP 2026) | OPEX anual | Vida útil | Fuente y confianza |
|---|---|---|---|---|
| Árbol de vereda | $135.000-195.000/u con faenas, GG, utilidades e IVA (cp) | ~$50.564/u (manejo de árbol nuevo; proxy) + agua | 40 años (S) | Listado SERVIU RM 2025, Res. Ex. 1323/2025 · B |
| Toldo de sombra | $3,7-9,7 millones/u | 2 % del CAPEX (S) | 10 años (S) | SERVIU RM 2025 · B |
| Techo frío | Sin cifra chilena: supuesto declarado por m² | ~0 | 10 años (S) | S |
| FV en techo | ~$567.000/kWp (tramo 30-100 kW); 1.429 USD/kW (1-5 kW) | 1 % del CAPEX (S) | 25 años | Índice de Precios FV 2025, Ministerio de Energía · B |
| LED cálido full cut-off | $310.000-400.000 por luminaria instalada | Ahorro 50-59 % de energía | 15 años (S) | Casos municipales (Maipú) · B |
| Zona 30 | Señalización y elementos de calmado: supuesto por ml | Bajo (S) | 10 años (S) | S; **buscar** en Mercado Público |
| Asfalto silencioso | Recapado $52.515/m² × factor de mezcla silenciosa (S) | — | 8-10 años (pierde ~1 dB en 6 años) | SERVIU RM 2025 + FHWA · C |
| Retiro de cables en desuso | ~$0 municipal (a costa del operador, Ley 21.172); retiro de red aérea $22.797/ml si lo hace el municipio | — | — | BCN Ley Fácil; SERVIU · B |
| Estacionamiento → plaza | Pavimento + mobiliario + árboles (partidas SERVIU) | Mantención de área verde: ~$4.000/m²/año (proxy Providencia 2017 reajustado, **verificar**) | 30 años (S) | SERVIU · C |

El CAE se calcula con la tasa del actor (2.1): `CAE = VAC × r(1+r)^n / ((1+r)^n − 1)`, con `n` igual a la vida útil, o `H_eval` con valor residual si el usuario fija un horizonte común.

**Mantención como restricción.** El OPEX de cada candidato entra a la restricción de mantención de su comuna (`Mant_ref`, documento 13, 5.4), separada del presupuesto de inversión. Casi ningún fondo paga mantención, y el FRIL exige que el concejo la comprometa por toda la vida útil.

### 4.3 Generación de candidatos

Se generan en el navegador, al cortar:

```
para cada objeto o en CorteListo.objetos (decidibles):
  rel = relacion(actor, o.dominio)            # tabla 2.1; si es "—", no hay candidato
  para cada opción op aplicable a o.tipo:
    params = dimensionar(o, op)                # kWp = área_techo × f_libre × 0,18 kWp/m² (≈5,5 m²/kWp, S)
                                               # tope de 300 kW por inmueble para net billing (regla R05)
    cand = Candidato(o, op, rel, params, costos(op, params, actor))
```

**Poda por dominancia antes del MILP.** Dentro de un mismo objeto se elimina una opción que cuesta más y rinde igual o menos en **todos** los indicadores que otra opción del mismo objeto. Es exacta, porque nunca puede estar en un óptimo, y reduce variables. Las opciones eliminadas quedan en el registro con el motivo "dominada por `<opción>`".

### 4.4 Privados: candidatos de efecto esperado (D8)

Cuando el actor es público y el objeto es privado o copropiedad, el candidato representa **un programa de incentivo**, no una obra:

- **Costo para el actor:** `costo_incentivo` (parámetro por medida; inicial: 30 % del CAPEX como subsidio, S). Al presupuesto entra el **costo esperado**, `p_adopcion × costo_incentivo`, porque el subsidio solo se paga a quien adopta. El Monte Carlo (8.7) reporta la **probabilidad de sobregiro** del programa. El OPEX de la obra privada no entra a `Mant_c`: lo paga el dueño.
- **Efecto:** `p_adopcion × efecto físico`. Valores iniciales: privado unifamiliar 0,3 y copropiedad 0,15. Son **supuestos sin datos de adopción**, rotulados S. La copropiedad requiere asamblea con quórum de 50 % + 1 o 66 % de los derechos según la materia (Ley 21.442).
- **En el plan** la acción aparece como "incentivo", con el instrumento (programa municipal, ordenanza, ESCO) y la llave "asamblea de copropietarios" cuando corresponde.
- **No entra a la ficha IDI de inversión municipal** (sección 13), porque no es inversión pública en infraestructura.
- **El Monte Carlo** (8.7) sortea la adopción como Bernoulli con `p_adopcion`. Así el reporte dice "cumple la meta en X % de los escenarios", sin esconder que depende de decisiones ajenas.

---

## 5. Etapa ② b: física y matriz de impacto

### 5.1 Efecto anual equivalente (D9)

Cada efecto se calcula por año desde que se ejecuta la acción, se descuenta con la tasa del actor y se anualiza en el mismo horizonte que el costo:

```
EAE_k = [ Σ_{a=0}^{n−1} e_k · g_k(a) / (1+r)^(a + d_k) ] × r(1+r)^n / ((1+r)^n − 1)

  e_k     efecto pleno (por receptor e indicador)
  g_k(a)  perfil de maduración ∈ [0,1] a "a" años de ejecutada (árbol: logística a madurez; resto: 1)
  d_k     años desde t0 hasta la ejecución = max(inicio del tramo b, inicio_min de las llaves)
  n       vida útil (o H_eval)        r  tasa del actor
```

Con esto, un árbol y un toldo se comparan en la misma base que su CAE. Si el usuario cambia la tasa o el horizonte, el EAE se recalcula: no hay un año fijo de medición (D9, D17). El slider de año muestra el efecto **en ese año** (`e_k · g_k(año − t_ejec)`), no el EAE.

**Perfil de árbol `g(a)`:** el diámetro de copa crece de forma logística, desde el tamaño de plantación (2,5-3 m de altura, copa ~1 m) hasta la copa madura del grupo de especie, en 15 años (S). El nivel de riesgo hídrico de la comuna (módulo `subsuelo`, escasez hídrica) cambia el grupo de especie recomendado y su copa madura (sección 6).

### 5.2 Sombra peatonal: cobertura exacta, sin pares

**Receptores:** los puntos de vereda cada 2 m del documento 13 (3.6).

**Ventana solar:** tres días de diseño de verano (21-dic, 21-ene, 21-feb), de 10:00 a 18:00 hora local, cada 30 minutos (parámetro). Se usan solo los pasos con el sol sobre 20°, coherente con el anillo de contexto del documento 13.

**Sombras por proyección analítica** (en el navegador, función pura):
- **Prisma** (edificio, toldo): la sombra es la suma de Minkowski de la huella con el segmento que va desde 0 hasta `−(h / tan α)·(sin A, cos A)`. Para un toldo se usa la cubierta a su altura, sin base.
- **Copa** (árbol): una elipse en el suelo, desplazada `(z_centro / tan α)` en la dirección opuesta al sol y estirada `1/sin α` en esa dirección. La transmisividad `τ` es 0,2 (S, copa densa en verano).
- **El paso `t` está cubierto en el receptor `r`** si `r` cae dentro de alguna sombra en `t`.

**Formulación exacta de cobertura** (problema de cobertura máxima, Church y ReVelle 1974):

```
para cada (r, t) con base no cubierta:
  C_rt = { candidatos k cuya sombra cubre r en t }
  s_rt ∈ [0,1] continua,   s_rt ≤ Σ_{k∈C_rt} (1 − τ_k) x_k
sombra = Σ_{r,t} w_r · s_rt · Δt
```

Como el modelo maximiza, `s_rt = min(1, Σ…)`. **Las superposiciones de sombra quedan exactas sin pares de interacción ni McCormick**, y la saturación es exacta. Mejora la versión del informe, que necesitaba pares marcados. La única aproximación está en las copas superpuestas: con n copas, la cota lineal da `min(1, Σ(1−τ))` en vez del valor exacto `1 − Πτ`. Es **optimista**, con un error máximo de τ² = 0,04 por paso cubierto por dos o más copas con τ = 0,2. Se declara en la ficha de modelo. Con toldos (τ = 0) es exacta.

**Tiempo dentro de la cobertura.** El mínimo no conmuta con el descuento (el EAE de `min(1, ·)` no es el `min` de los EAE), así que la cobertura se calcula **por bloques de años calendario**. El horizonte de evaluación agregado `T_eval` (= `H_eval` si es un número; si es `'vida_util'`, 25 años, S) se divide en Y bloques (inicial: 3 bloques, años 1-5, 6-15 y 16-T_eval). Para cada bloque y, y para cada candidato ejecutado en el tramo b, se usa la copa que el árbol tiene a la mitad del bloque según `g(a)`, o 0 si ya pasó su vida útil. Con eso se arman conjuntos de cobertura `C_rt^{y}` y variables `s_{g,y}`. El indicador es `Σ_y W_y Σ_g peso_g s_{g,y}`, donde `W_y` es el peso descontado y anualizado del bloque. Así el modelo sigue siendo lineal y es exacto dentro de cada bloque, a costa de multiplicar por Y las variables continuas, que hay que medir en 15.1. **Respaldo** si el tamaño no cabe: un solo bloque con la copa madura, multiplicada por el factor EAE de cada candidato. Ese respaldo es una cota superior y se rotula como tal.

**Compresión.** Los pares `(r, t)` con el mismo conjunto `C_rt` se agrupan en una sola variable, con peso igual a la suma de sus pesos. Así el número de variables continuas es el de conjuntos de cobertura **distintos**, no el de receptores × pasos. Se mide en la prueba de la primera hora (sección 15).

**Peso del receptor `w_r`** = proxy de peatones (clase de vía, cercanía a paraderos GTFS; C) × factor prioritario de la manzana más cercana (8.6).

### 5.3 Ruido en energía acústica (D10)

- **Línea base por fachada:** `Ld`, `Ln` del Mapa de Ruido MMA 2023 donde exista (35 comunas). Si no, proxy por clase de vía y buses por hora, rotulado "proxy, no CNOSSOS".
- **Contribución de cada tramo:** la energía de la fachada `E_f = 10^(L_f/10)` se reparte entre los tramos a menos de 100 m, en proporción a `emisión_s / distancia`. La emisión del tramo sale de la clase y los buses por hora (C). Este reparto es el supuesto central del modelo y va declarado.
- **Efecto de una opción del tramo `s`:** `ρ = 10^(−ΔdB/10)`. Valores (A, `efectos_medidas.md`): zona 30 = **−2 dB** (−1,6 a −3); zona 30 + asfalto silencioso = **−3 dB** combinado, que es menor que la suma porque la velocidad rinde menos sobre asfalto silencioso (S, dentro de los rangos citados).
- **Restricción lineal exacta:**
  `E_f = E_f⁰ − Σ_k E_{s(k)→f} (1 − ρ_k) x_k`   y   `E_f ≤ 10^(L*/10) + M_f (1 − z_f)`, con `M_f = E_f⁰ − 10^(L*/10)`
- **Meta `L*`:** Ld 65 y Ln 55 (criterio del mapa MMA). `z_f` vale 1 si la fachada pasa a cumplir.
- **Indicador:** residentes en fachadas que pasan a cumplir (`Σ residentes_f · z_f`) como meta con slider, más el ΔdB medio ponderado por residentes como reporte. La guía OMS (Ln 45 dB) se muestra como línea de referencia.
- **Por qué no se cita el DS 38:** regula fuentes fijas y no el tráfico (**verificar** antes del pitch). Una calle calma nunca "cumple el DS 38".

### 5.4 Energía y carbono

- **FV:** `kWh = kWp × 1.400 kWh/kWp/año` (rango 1.350-1.500, B). Para un actor público, el beneficio social es `kWh × 124,8 CLP`. El CO₂ (`kWh × 0,2017 tCO₂e/MWh`, factor 2024, Cochilco) se **reporta pero no se suma** en pesos, para no contar dos veces.
- **LED:** `kWh_ahorrados = potencia_base × horas_año × 0,55` (rango 0,50-0,59). Las horas de alumbrado son un parámetro (~4.100 h/año, S).
- **Techo frío:** no aporta a la mitigación en la versión mínima. Aporta a la meta "m² de cubierta fresca sobre viviendas vulnerables" (8.3).
- **Árbol:** el secuestro de carbono (~1 kgCO₂/m² de copa al año) se reporta y no se vende como medida de carbono: un árbol de 50 m² de copa equivale a unos $3.600 al año al precio social, frente a $50.564 de manejo (cp).
- **Zona 30:** **no reduce CO₂** (la evidencia muestra +1,5 % en la red). Su beneficio es ruido y seguridad.
- **Carbono incorporado:** el de las medidas que construyen (plaza, pavimento) sale de los factores de `materia` y se reporta en el año de ejecución.

### 5.5 Luz, área verde y cables

- **Luz:** por luminaria, el flujo hemisférico superior (FHS) base (S si la luminaria es generada) y el cumplimiento del DS 1. El recambio deja el FHS en 0 y la luminaria pasa a cumplir. El indicador es el % de luminarias que cumplen y el FHS evitado. **No es un eje del frente:** el LED se elige por energía y el DS 1 actúa como regla (sección 6).
- **Área verde:** m² de área verde pública por habitante del corte. Lo aporta `parking_a_plaza`. Sirve para la meta del hito GORE (2.3).
- **Cables:** metros de cable aéreo en desuso retirados. Es una métrica reportada y una precedencia del árbol (8.2).

---

## 6. Etapa ③: reglas en tres estados

### 6.1 Formato

Las reglas son datos (`reglas.yaml`, compilado a `reglas.json`) y se evalúan en el navegador:

```yaml
- id: R06
  medidas: [fv, techo_frio, fv+techo_frio, arbol_vereda, toldo, parking_a_plaza]
  aplica_si: "objeto.zt == true or objeto.mh == true"
  efecto: condiciona
  llave: K_CMN
  fuente: { norma: "Ley 17.288", articulo: "30", url: "https://iura.cl/17288/30", version_consultada: "2026-12-05" }
  vigencia: { desde: null, hasta: null }
  confianza: verificada        # verificada | interpretada | supuesto
  mensaje: "Toda obra en Zona Típica o Monumento Histórico requiere autorización previa del CMN."
```

**Evaluación de una regla** sobre un candidato y su objeto: `pasa`, `falla` (si `efecto: excluye`), `condiciona` o `sin_dato`. Da `sin_dato` cuando algún atributo de la condición es `null` o tiene confianza S.

**Agregación del veredicto:**
1. Si alguna regla da `falla` → **excluida**.
2. Si no, y alguna da `sin_dato` → **condicionada**, con la llave "verificar `<dato>` con `<autoridad>`" (política del documento 13, sección 6).
3. Si no, y alguna da `condiciona` → **condicionada**, con todas sus llaves.
4. Si no → **permitida**.

**Plazo y probabilidad de varias llaves.** Las llaves de autoridades distintas se tramitan en paralelo, así que el plazo es el **máximo** de los plazos y la probabilidad es el **producto** de las probabilidades. Ambas cosas son supuestos declarados.

**Vigencia en el tiempo.** Una regla se evalúa en el año en que se ejecutaría la acción. Si cambia dentro de la ventana (el DS 14/2024 desde ~27-08-2028), el candidato tiene veredictos distintos por tramo y el optimizador ve el que corresponde a cada `x_{k,b}`.

**"No cabe en la ventana" no es un estado legal.** La regla es que la acción debe **iniciarse** dentro de la ventana (2.2): si `inicio_min > H_ejec`, el candidato sigue siendo legalmente "condicionada", pero el optimizador no lo considera. Se registra aparte como "fuera de ventana: la llave K tarda ~N meses". Así una ventana más larga lo vuelve elegible sin tocar las reglas.

### 6.2 Reglas de la versión mínima

| ID | Medida | Regla | Efecto | Base | Confianza |
|---|---|---|---|---|---|
| R01 | Todas | Uso prohibido en la zona PRC (UPROH) | Excluye | PRC de la comuna (decreto en la capa) | Interpretada: los usos son texto libre (`uso_simpl` heurístico) |
| R02 | fv | Paneles a más de 2 m sobre la azotea sin cumplir rasante | Excluye (se dimensiona para no exceder) | OGUC 2.6.3 | Verificada |
| R03 | fv, techo_frio | Elementos sobre la altura máxima que ocupen más del 25 % de la azotea | Excluye; si falta la altura OCUC → `sin_dato` | OGUC 2.6.3 | Verificada |
| R04 | fv | FV de autoconsumo: sin permiso, con expediente posterior | Permite | OGUC 5.1.2 | Verificada |
| R05 | fv | Potencia > 300 kW por inmueble: queda fuera de net billing | Tope de dimensionamiento | Ley 21.118 | Verificada |
| R06 | Obras exteriores | Zona Típica o Monumento Histórico | Condiciona: K_CMN | Ley 17.288 art. 30 | Verificada |
| R07 | Obras exteriores | ICH o ZCH | Condiciona: K_DOM_ZCH | LGUC art. 60/60 bis; OGUC 5.1.4 | Verificada |
| R08 | techo_frio | Obra no estructural de cubierta: sin permiso | Permite | OGUC 5.1.2 | Interpretada |
| R09 | zona30* | Velocidad ∈ {40, 30, 20} km/h y decreto municipal con informe de SEREMITT | Condiciona: K_ZTC | Ley de Tránsito arts. 145-146; Res. Ex. 2671 MTT | Verificada |
| R10 | zona30* | Vía estructurante PRMS o con buses | Condiciona: K_SEREMITT_RED (coordinación adicional) | Capa PRMS; GTFS | Interpretada (**verificar** el requisito) |
| R11 | parking_a_plaza | Estacionamiento en BNUP de vía con transporte público | Condiciona: K_SEREMITT_RED | `reglas_con_llave.md` §5 | Interpretada |
| R12 | led_calido_fco | La luminaria nueva debe cumplir el DS 1 (FHS 0; ≤2.700 K en zonas protegidas) | Requisito de especificación, permite | DS 1/2022 arts. 5-6 | Verificada (en revisión) |
| R13 | led_calido_fco | El recambio exige catastro de luminarias (RIS Alumbrado 2025); con luminaria generada (S) → `sin_dato` | Condiciona: "levantar catastro" | RIS Alumbrado 2025 | Verificada |
| R14 | retiro_cables_desuso | El operador debe retirar a su costa; el municipio notifica | Condiciona: K_LEY21172 (~5 meses) | Ley 21.172 | Verificada |
| R15 | arbol_vereda, toldo | Ancho libre peatonal mínimo después de la obra | Excluye si no queda; `sin_dato` si el ancho es S | OGUC 2.2.8 (**verificar** el valor) | Interpretada |
| R16 | toldo, parking_a_plaza (actor no municipal) | Uso de BNUP por terceros | Condiciona: K_PERMISO_BNUP | Ley 18.695 art. 65 k) y d) | Interpretada |
| R17 | arbol_vereda | Comuna con decreto de escasez hídrica | Penaliza: especie nativa de bajo riego (cambia `g(a)` y el OPEX) | DGA; módulo `subsuelo` | Verificada (dato) |
| R18 | Todas | Decisión comunitaria formal: veto o medida fija | Excluye o fija | Documento cargado (sección 7) | Según el documento |
| R19 | Todas (actor público) | Proyecto > 5.000 UTM | No es una regla legal: es la binaria `e_p` (8.4) | NIP 2026 | Verificada |
| R20 | Todas | La relación del actor con el objeto es permiso, convenio o incentivo | Condiciona con la llave de la tabla 2.1 | 2.1 | Diseño |

**Lo que no hay:** ordenanzas comunales (arbolado, publicidad, ruido) y parámetros de los PRC fuera de los usos. Es una **brecha declarada** en la ficha de modelo. No se generan reglas que no se puedan citar.

### 6.3 Corpus legal

Hay que agregar al `corpus.json` de `normativa` los artículos que citan las reglas y que hoy no están: DS 38, DS 14/2024, Ley 21.455, Ley 21.172, Ley 21.118, Ley de Tránsito arts. 145-146, Ley 21.442 y Ley 18.695 art. 65. Cada uno con la versión consultada. La **nueva OGUC (DS 68)** está impugnada ante el TC y en tribunales: hay que **verificar** si cambia la numeración o el contenido de 2.6.3, 5.1.2, 5.1.4 y 2.2.8. Si es así, cada regla cita la versión vigente con la marca "impugnada".

### 6.4 Llaves

| ID | Autoridad | Plazo (meses) | Probabilidad | ¿Municipio solo? | Base |
|---|---|---|---|---|---|
| K_CMN | Consejo de Monumentos Nacionales | 2 / 6 / 30 (60 días nominales; ~900 observados) | S (sin datos) | No | Ley 17.288; La Tercera (Contraloría) |
| K_DOM_ZCH | DOM / SEREMI MINVU | 1 / 3 / 6 (S) | Alta (S) | Parcial | LGUC 60 bis |
| K_ZTC | Municipio + informe previo SEREMITT | 2 / 3 / 4 (5 + ≤20 días hábiles de revisión) | Alta (S) | Parcial | Art. 146; Res. Ex. 2671 |
| K_SEREMITT_RED | SEREMITT / UOCT / DTPM | 3 / 6 / 12 (S) | Media (S) | No | `reglas_con_llave.md` |
| K_LEY21172 | Operador de telecomunicaciones, notificado por el municipio | 3 / 5 / 8 | Alta (S) | Sí (notifica) | Ley 21.172 |
| K_PERMISO_BNUP | Alcalde / concejo | 1 / 2 / 4 (S) | Alta (S) | — | Ley 18.695 art. 65 |
| K_CONVENIO_MUNI | Ambos alcaldes y concejos | 3 / 6 / 12 (S) | Media (S) | No | Diseño (tramos compartidos) |
| K_COPROP | Asamblea de copropietarios | 1 / 2 / 3 por edificio | `p_adopcion` | No | Ley 21.442 |
| K_CONCEJO_2_3 | Concejo con 2/3 | 1 / 2 / 3 (S) | Media (S) | Sí | Art. 65 j) Ley 18.695 |
| K_VERIFICAR | La autoridad del dato faltante | 1 / 2 / 3 (S) | Alta (S) | Según el dato | Política del documento 13 |
| K_FONDO_* | GORE/CORE, SUBDERE, MINVU | FRIL ~5-9 meses hasta convenio | S (sin datos de adjudicación) | No (postula) | Sección 8.5 |

**Ranking de llaves:** después de optimizar, se re-resuelve con cada llave activa "girada": plazo 0 y probabilidad 1 para las condicionadas que la usan. Las llaves se ordenan por **mejora del indicador por mes de espera**: "pedir ZTC 30 km/h: +X residentes bajo la meta, ~3 meses, la gestionas con la SEREMITT". Son re-resoluciones, no duales: en un problema entero los duales no son precios sombra confiables.

---

## 7. Comunidad (D15)

### 7.1 Tres entradas, cada una con su rol

| Entrada | Cómo llega | Rol en la tubería |
|---|---|---|
| **Pesos automáticos** | Censo 2024 por manzana: 60+, menores de 5, discapacidad (**verificar** que estén en la descarga por manzana); denuncias de ruido SMA por comuna | Peso prioritario `w` (8.6) y urgencia del indicador de ruido |
| **Decisión formal** | Formulario: tipo ∈ {plebiscito vinculante, contrato de barrio QMB, presupuesto participativo adjudicado, acuerdo de concejo}, polígono, efecto ∈ {vetar medidas, fijar acción}, URL del documento, fecha | Regla R18: **excluye** (veto) o **fija** `x_k = 1`. Es lo único que puede vetar o fijar |
| **Observación vecinal** | Formulario: texto, polígono o objeto opcional, medida opcional, autor (anónimo permitido), fecha | Se convierte en una pregunta a la tubería y produce una **respuesta fundada** (7.2) |

### 7.2 Respuesta fundada por observación (art. 34 Ley 21.455)

La ley exige responder cada observación "considerando criterios de viabilidad legal, pertinencia técnica y oportunidad". La tubería ya produce esas tres capas, así que cada observación se clasifica y se responde con datos del motor:

| Tipo de observación | Qué hace la tubería | Respuesta |
|---|---|---|
| Pide una medida en un lugar ("árboles en calle X") | Busca los candidatos que la cumplen | **Acogida** si están en el plan (con el ID de la acción). Si no: **viabilidad legal** (regla y artículo de la exclusión), **pertinencia técnica** (efecto físico bajo, con el número), u **oportunidad**: contrafactual "forzarla costaría $X o restaría Y de sombra en otra parte" |
| Se opone a una medida ("no quiten estacionamientos en X") | Peso negativo sobre esos candidatos; contrafactual sin ellos | **Considerada**: el plan cambió o no cambió, y cuánto cuesta respetarla |
| Señala un problema ("hay mucho ruido de noche") | Cruza con el indicador y la línea base | **Diagnóstico**: el valor medido o el proxy, y qué acciones del plan lo atacan |

**Clasificación del texto.** Un LLM puede proponer el tipo, el lugar y la medida, pero **un humano confirma**. Todos los números de la respuesta salen del solver y de la matriz, **nunca del LLM**.

**Peso de una observación:** se pondera por la población de la manzana en que cae, no por cantidad de mensajes, para no premiar a quien tiene más tiempo y conexión. Una observación nunca veta: solo una decisión formal veta.

### 7.3 What If de `asamblea`

Corre el plan elegido y la variante sin la acción más discutida con las mismas personas sintéticas, y muestra quién cambia de postura. Tarda 80-110 s por corrida, así que **no entra al lazo de optimización**: se ejecuta sobre el plan final o se usa una corrida grabada en la demo (`asamblea/README.md`). Sirve para anticipar la reacción, no para decidir.

---

## 8. Etapa ④: optimizador

### 8.1 Conjuntos y variables

```
K        candidatos no excluidos y que caben en la ventana
B        tramos de ejecución (2.2); b ∈ B
O        objetos; K_o opciones del objeto o
C        comunas del corte (para actor municipio; 1 "bolsa" para otros actores)
P        proyectos = (comuna, familia de medida) para la regla de 5.000 UTM
F        fondos externos postulables (sección 8.5)

x_{k,b} ∈ {0,1}   ejecutar k en el tramo b (b ≥ tramo de inicio_min(k))
s_g ≥ 0          sombra de un grupo de cobertura g (5.2)
z_f ∈ {0,1}      la fachada f pasa a cumplir la meta de ruido
e_p ∈ {0,1}      el proyecto p cruza 5.000 UTM
u_j ≥ 0          beneficio de la manzana j (para el piso de equidad)
s_{g,y} ∈ [0,1]  fracción cubierta del grupo de cobertura g en el bloque de años y (5.2)
h_m ≥ 0          holgura de la meta elástica m
y_f ∈ {0,1}      postular al fondo f (solo en la sección 8.5)
```

### 8.2 Restricciones

```
Σ_{k∈K_o} Σ_b x_{k,b} ≤ 1                                   exclusividad por objeto y por tiempo
Σ_{k: paga c} frac_kc · capex_k · x_{k,b} ≤ B_c,b                presupuesto propio por comuna y tramo (D3); los fondos solo en 8.5
Σ_{k} frac_kc · opex_k · Σ_{b' ≤ b} x_{k,b'} ≤ Mant_inc_c      OPEX nuevo acumulado ≤ capacidad anual adicional de la comuna
x_{k,b} = 0  si una decisión formal veta k;   Σ_b x_{k,b} = 1  si la fija
Σ_{b'≤b} x_{cable(s),b'} ≥ x_{arbol(s),b}                   precedencia: retirar el cable antes de plantar en el sitio s
s_{g,y} ≤ Σ_{(k,b): cubre g en y} (1−τ_k)·x_{k,b} ;  s_{g,y} ≤ 1     cobertura de sombra por bloque (5.2)
E_f restricciones de 5.3 por fachada y periodo (día/noche)
Σ_{k∈p} capex_k Σ_b (x⁰_{k,b} + x¹_{k,b}) ≤ U5000 + M_p·e_p    5.000 UTM sobre TODA la ventana (partir por tramos sería fraccionar)
x⁰_{k,b} ≤ 1 − e_p ;  x¹_{k,b} ≤ e_p                          variante sin RS (x⁰) y con evaluación ex ante (x¹)
x_{k,b} = x⁰_{k,b} + x¹_{k,b}
```

- **`B_c,b`** = `B_ref(c)` del documento 13 (5.4), repartido por tramo en proporción a sus años.
- **`Mant_inc_c`** es la **capacidad anual adicional** de mantención: el OPEX nuevo que la comuna puede absorber al año. No es `Mant_ref`, que es el gasto total actual del pedazo: con el total, la restricción casi nunca se activaría. Inicial: `Mant_inc_c = f_margen × Mant_ref(c)`, con `f_margen = 5 %` (S, editable). Corrige el documento 13 (Anexo A).
- **Cómo se cumple la regla de 5.000 UTM.** Solo los proyectos cuyo CAPEX potencial supera `U5000` llevan las dos variantes. La variante `x¹` (con evaluación ex ante) tiene su inicio corrido en `demora_RS` (S: 6-12 meses), lo que cambia `d_k` y por lo tanto su EAE, y un costo de estudio preinversional (S). Si con esa demora no cabe en la ventana, `x¹` no existe y el proyecto queda topado en `U5000`. `M_p` = CAPEX total de los candidatos de p menos `U5000`.
- **Probabilidad de las llaves en el objetivo.** Un candidato condicionado aporta a los indicadores `prob(llaves) × efecto`, igual que el incentivo privado aporta `p_adopcion × efecto`, pero su CAPEX se reserva completo, porque si la llave se gira hay que pagarlo. El Monte Carlo sortea cada llave como Bernoulli. El ranking de llaves (6.4) re-resuelve con prob = 1 y plazo = 0. **`U5000`** = 5.000 × el valor de la UTM del mes citado. En 2026 son ~$348,8 millones, y el documento del GORE muestra dos valores distintos, así que se cita la UTM usada.
- **Las metas** (ruido, luz, área verde, cubierta fresca, piso de equidad) son **elásticas**: cada una lleva una holgura `h_m`. Así siempre hay solución, y la holgura se muestra como "la meta no se alcanza por X; la restricción activa es Y". **Las holguras se resuelven en forma lexicográfica:** primero se minimiza la suma normalizada de holguras, y luego se calcula el frente con las holguras fijas en ese mínimo (más una tolerancia de 1 %). Así las metas no se transan contra los ejes y el frente es Pareto respecto de ADAPT y MITIG entre los planes que cumplen las metas lo más posible.

### 8.3 Ejes y metas (D13)

| Rol | Indicador | Unidad |
|---|---|---|
| **Eje 1: adaptación** | `ADAPT = Σ_y W_y Σ_g peso_g · s_{g,y}` (sombra peatonal ponderada, anualizada por bloques, 5.2) | horas·m de vereda sombreada ponderada al año |
| **Eje 2: mitigación** | `MITIG`: para un actor público, beneficio social anual de energía (kWh × 124,8) + CO₂ no eléctrico × $71.801; para un privado, ahorro privado anual | CLP/año (EAE) |
| Meta con slider | Residentes en fachadas que pasan a cumplir Ld 65 / Ln 55 | personas |
| Meta con slider | m² de área verde pública por habitante (hito GORE) | m²/hab |
| Meta con slider | % de luminarias que cumplen el DS 1 | % |
| Meta con slider | m² de cubierta fresca sobre viviendas de hogares vulnerables | m² |
| Restricción | Piso de equidad por manzana (8.6) | — |
| Desempate | Costo total CAE, minimizado con peso mínimo | CLP/año |

**El costo no es un eje**, porque ya lo fija el presupuesto por comuna. Su efecto se explica con la **curva valor-presupuesto** (D4): re-resolver con B ∈ {0,5; 0,75; 1; 1,25; 1,5; 2} × B_ref por comuna, dejando fijas las demás.

### 8.4 Resolución y navegación

1. **Tabla de pagos lexicográfica:** maximizar ADAPT y luego MITIG, y al revés, para obtener el punto ideal y el nadir.
2. **Frente con ε-restricción aumentado (AUGMECON2):** maximizar ADAPT sujeto a MITIG ≥ ε_i, para 10-15 valores de ε. Devuelve planes eficientes, incluidos los "no soportados" que la suma ponderada nunca encuentra (Mavrotas y Florios).
3. **Navegación por punto de referencia:** cuando el usuario mueve los sliders de aspiración, se resuelve un solo MILP con la función de logro de Wierzbicki: `min max_g λ_g (ref_g − f_g)/(ideal_g − nadir_g) + ρ Σ_g (…)`. Cada movimiento redibuja el plan.
4. Las metas de la tabla 8.3 entran como restricciones elásticas en todos los pasos.

**Por qué no es ingenuo:**
- No hay ranking ni suma ponderada.
- Las interacciones de sombra son exactas por cobertura.
- El ruido es exacto en energía.
- Las combinaciones dentro de un objeto son exactas por enumeración.
- El presupuesto y la mantención son por comuna y por tramo.
- La regla de 5.000 UTM la decide el propio modelo.
- La equidad entra con piso y peso explícitos.

### 8.5 Fondos externos en dos etapas (D12)

Se aplica **sobre el punto del frente que el usuario eligió**, no a lo largo de todo el frente, para que el tamaño del problema siga siendo manejable.

```
Etapa 1 (hoy):  x^I_{k,b} ∈ {0,1} con el presupuesto propio ;  y_f ∈ {0,1} postular al fondo f
                Σ capex·x^I + Σ_f aporte_f·monto_f·y_f ≤ B_c,b        la contraparte se reserva al postular
Escenarios ω ∈ {0,1}^F (aprobado o rechazado por fondo), prob(ω) = Π p_f^ω_f (1−p_f)^(1−ω_f)
Etapa 2 (ω):    x^II_{k,b,ω} ∈ {0,1} adicionales, financiados con Σ_f ω_f·y_f·monto_f, solo para medidas elegibles del fondo f,
                en tramos posteriores a la demora del fondo
                Σ_{k∈K_o} Σ_b (x^I_{k,b} + x^II_{k,b,ω}) ≤ 1  para todo ω      exclusividad conjunta
                OPEX de x^I + x^II_ω ≤ Mant_inc_c  para todo ω                 la mantención que exige el FRIL tiene que caber si se gana
Objetivo:       el mismo punto de referencia, sobre el valor esperado de los indicadores
Coherencia:     x¹ tiene que funcionar solo (ω = 0): no se compromete nada que dependa de un fondo
```

- **Fondos de la versión mínima:** FRIL (GORE; < 5.000 UTM; exige que el concejo comprometa la mantención), PMU (SUBDERE; la regla de 5.000 UTM está **sin confirmar**) y Espacios Públicos MINVU (3.000-30.000 UF, con aporte municipal mínimo por comuna: Santiago 5 %, Providencia 11 %, La Pintana 0 %). Las fuentes están en `costos_financiamiento.md`.
- **Tamaño:** como máximo F = 4 fondos en total (16 escenarios). Con más comunas o fondos se usan los 4 con más monto elegible y el resto se muestra como "postulable, sin modelar".
- **Probabilidades:** no hay datos de adjudicación. Son parámetros S que el usuario puede mover, con un aviso.
- **Qué se reporta:**
  - **Valor de la opción de postular:** ganancia esperada de la solución en dos etapas frente al plan sin fondos (y = 0). No es el VSS clásico (RP − EEV), que también se puede reportar como "cuánto se pierde si se planifica con el promedio de los fondos".
  - **Valor de saber hoy** (EVPI): cuánto valdría conocer hoy el resultado de la postulación.
  - Frase: "postular a FRIL vale X horas·m de sombra esperadas; saber hoy el resultado valdría Y".
- **Respaldo si highs-js no alcanza:** cada fondo pasa a ser una llave determinista con monto y demora, y su probabilidad solo se muestra.

### 8.6 Equidad (D11)

- **Peso prioritario del receptor:** `w_r = peatones_r × (1 + Σ_v (λ_v − 1)·frac_v(manzana))`, para los grupos v ∈ {60+, < 5, discapacidad}, con `λ_v = 1,5` por defecto, editable y visible ("cada persona mayor cuenta 1,5 veces").
- **Piso por manzana, relativo a lo alcanzable:** `u_j ≥ φ · u_j^max` para toda manzana j con población y con `u_j^max > 0`. `u_j` es el beneficio de adaptación de los receptores de la manzana, **sin** el peso prioritario (que ya está en el objetivo, para no contarlo dos veces). `u_j^max` es el beneficio que tendría j si se ejecutaran todos sus candidatos posibles, sin presupuesto; se calcula antes del MILP. Así un piso no empuja a bajar el promedio cuando una manzana no tiene nada factible: esas manzanas quedan fuera del piso y se reportan como "sin opciones físicas". `φ` se edita (inicial 0,3). La meta es elástica.
- **Reporte ex post:** el índice de Gini del beneficio por manzana y la manzana peor servida. El Gini no entra al modelo, porque puede premiar nivelar hacia abajo.

### 8.7 Incertidumbre, explicación y solver

- **Monte Carlo del plan fijo:** 500 sorteos de los coeficientes `Rango` (triangular lo/c/hi), de la adopción privada y de cada llave (Bernoulli). Se reporta "cumple la meta de ruido en X % de los escenarios" y el intervalo de cada indicador. Es solo álgebra lineal y corre en un Web Worker.
- **Frecuencia de selección:** 30 re-resoluciones con coeficientes sorteados, en segundo plano. En el 3D, la opacidad de cada acción refleja con qué frecuencia aparece en el óptimo.
- **Explicaciones (re-resolviendo):**
  - La curva valor-presupuesto (8.3).
  - El costo de una regla o llave (6.4).
  - El contrafactual por acción: "sin esta acción, el mejor plan alternativo pierde Δ".
  - El costo de forzar algo, usado por la respuesta fundada (7.2).
  - Las holguras de las metas elásticas: "qué te impide llegar".
- **IIS:** con metas elásticas casi nunca hace falta. Si las restricciones duras (vetos, fijaciones y presupuesto) son incompatibles entre sí, se usa el IIS de highs-js si existe (**verificar** en `types.d.ts`). Si no, se aplica eliminación de restricciones duras una por una.
- **Solver:** highs-js (HiGHS en WebAssembly, licencia MIT), cargado por CDN con `import()` dinámico, dentro de un Web Worker, con gap del 1 % y un límite de tiempo de 10 s por resolución. **Hay que medirlo en la primera hora** (sección 15). Si una resolución típica tarda más de 10 s, se aplican en este orden:
  1. Bajar el tope de candidatos del corte.
  2. Agrupar los sitios contiguos en tramos de 3 sitios como una sola decisión, para reducir variables (con aviso).
  3. Precalcular en Python el frente del corte de la demo como red de seguridad.

---

## 9. Etapa ⑤: plan como lista de cambios

- El optimizador entrega los `x_{k,b} = 1`. La etapa ⑤ los **compila** en `Cambio[]` (sección 3), en orden: primero los tramos y, dentro de cada uno, las precedencias (cables antes de árboles).
- **Compilación por medida:**

| Medida | op | target_id | params |
|---|---|---|---|
| arbol_vereda / arbol_porte_bajo | add | `tree:new:<sitio_id>` | especie o grupo, copa madura, `g(a)` |
| toldo | add | `shade:new:<sitio_id>` | altura, área |
| fv / techo_frio / combinación | modify | `roof:<bld>:r1` | kWp, m² de FV, m² fríos, albedo |
| zona30 / +asfalto | modify | `seg:<id>` | velocidad 30, superficie |
| led_calido_fco | modify | `lamp:<id>` | K, FHS 0, W |
| retiro_cables_desuso | remove | `cab:gen:<…>` | — |
| parking_a_plaza | remove + add | `park:osm:<id>` → `plaza:new:<park_id>` y `tree:new:<park_id>:<n>` | área, n árboles |

- **JSON Patch:** cada `Cambio` se puede expresar como operaciones RFC 6902 sobre la escena (`/objetos/<id>`), para aplicarlas mecánicamente y auditarlas.
- **Comparar planes** es comparar dos listas sobre el mismo `snapshot_id`: acciones solo en A, solo en B y comunes con parámetros distintos, más la diferencia de indicadores. `padre` registra de qué plan deriva una variante ("plan comunidad" frente a "plan presupuesto mínimo").

---

## 10. Etapa ⑥: escena del plan y render (D16, D17)

- **`aplicar(base, plan, año) → escena`** es una función **pura y determinista**: la misma base, plan y año producen siempre la misma escena y el mismo hash. El año solo cambia el estado de las acciones (no iniciada, en obra o ejecutada, según su tramo y `inicio_min`) y la madurez `g(a)` de los árboles.
- **Render en MapLibre, con capas propias del módulo** (`s50-base`, `s50-plan`, `s50-diff`):
  - Árbol: prisma de copa (`fill-extrusion` con base en la altura del tronco) cuyo diámetro sigue `g(a)`.
  - Toldo: prisma delgado a ~3 m.
  - FV y techo frío: prisma delgado sobre el techo, en dos colores.
  - Zona 30: la línea del tramo con un ancho y color propios.
  - Plaza: un polígono verde más sus árboles.
  - Luminaria: un círculo con color según el cumplimiento del DS 1.
  - Cable retirado: una línea discontinua que desaparece.
- **Color por estado:** sin cambio, agregado, modificado o eliminado. Las acciones de **incentivo privado** llevan trama (son un efecto esperado, no una obra segura). La opacidad sigue la frecuencia de selección (8.7).
- **A/B global:** A es la base y **B es "el plan"** (D17: no "plan 2050"). Cuando el módulo está activo, la variante B del núcleo es el plan elegido. El resto de los módulos que lean `Seleccion.plan?` (pedido al núcleo) verán la misma escena.
- **Slider de año:** desde `t0` hasta `max(t0 + H_eval, último hito)`, con marcas en los hitos (2.3) y en el fin de cada tramo de ejecución.

---

## 11. Etapa ⑦: verificación física

Las verificaciones son honestas sobre lo que cada una puede comprobar:

| Indicador | Qué se verifica | Con qué | Qué puede salir distinto |
|---|---|---|---|
| Sombra | La estimación por proyección frente al trazado de horizonte del worker de `cielo-comun` (`horasSol`) sobre la escena aplicada, en una muestra de receptores | `cielo-comun/calc.ts`, importado sin editarlo; los objetos nuevos como `Obstaculo[]` y los eliminados filtrados por ID | Diferencias de método: copas opacas en `cielo-comun` frente a τ en la proyección, y relieve. **No** salen de superposiciones, porque la cobertura ya es exacta |
| Ruido | Consistencia: recalcular `E_f` con la escena aplicada | El mismo modelo | Nada por construcción. Se declara que es una comprobación de consistencia, no una validación |
| Energía y CO₂ | Recalcular con las cantidades finales (kWp reales tras dimensionar) | El mismo modelo | Redondeos de dimensionamiento |
| Externa | Protocolo antes y después con control (BACI) por acción | LST Landsat (`sat_lst_landsat_verano2026.tif` como línea base) | Lo que el modelo no captura. La evidencia ex post de techos fríos y verdes es mixta (ICF, Chicago City Hall) |

- **Umbral:** si la sombra verificada difiere en más de 10 % de la estimada en el corte, se recalibra `τ` y la ventana solar, se re-optimiza **una vez** y se muestran los dos números ("estimado / verificado"). Es la flecha de retorno del diagrama: "el optimizador propone, la física verifica".
- **Protocolo BACI por acción:** cada acción sale con su indicador, su línea base satelital, una zona de control comparable y la **fecha de la próxima medición**, que va a la ficha de indicadores del PACCC (medio de verificación).

---

## 12. Etapa ⑧: trazabilidad

### 12.1 Manifiesto por corrida

```json
{
  "run_id": "run:2026-12-06T10:32:11Z:3f9a",
  "snapshot_id": "<del documento 13>",
  "versiones": {
    "catalogo": "1.0.0+<hash>", "reglas": "1.0.0+<hash>", "fisica": "1.0.0+<hash>",
    "precios": "PreciosSociales2026", "codigo": "<git sha del módulo>"
  },
  "solver": { "nombre": "highs-js", "version": "…", "gap": 0.01, "tiempo_s": 0, "estado": "optimal" },
  "actor": {}, "horizontes": {}, "corte": "<GeoJSON>",
  "parametros_usuario": { "referencia": {}, "metas": {}, "pesos_equidad": {}, "fondos": {} },
  "comunidad": { "decisiones": ["<id + url + hash>"], "observaciones": ["<id + hash>"] },
  "semillas": { "montecarlo": 42 },
  "fuentes": [{ "id": "…", "url": "…", "fecha_descarga": "…", "licencia": "…", "hash": "…" }]
}
```

- **Modelo W3C PROV:**
  - Entidades: snapshot, catálogo, reglas, insumos comunitarios, candidatos, plan, escena e indicadores.
  - Actividades: filtrar, optimizar, compilar, aplicar y verificar.
  - Agentes: el actor, la comunidad, el software y el solver.
  - Cada `Cambio.procedencia` enlaza las tres primeras.
- **Clic en un objeto cambiado:** muestra la cadena completa. Dato (atributos con fuente y confianza) → regla (veredicto y artículo) → insumo (decisión u observación) → cálculo (efecto, costo, CAE) → corrida (`run_id`).
- **El ID del plan va impreso en cada salida** y permite reproducir la recomendación meses después con las mismas versiones.

### 12.2 Datos que cambian (idea pospuesta del usuario)

Cada fuente tiene su ritmo de actualización, y un plan presentado al concejo no puede cambiar solo. Al abrir un plan guardado, la app compara su `snapshot_id` y sus versiones con los actuales. Si hay versiones nuevas, ofrece **recalcular como plan hijo** y muestra la diferencia de los dos planes sobre la misma base (sección 9). El plan original no se toca.

---

## 13. Salidas: atajos según el actor (D14)

Las salidas son plantillas que se llenan con el plan. Formato: **HTML imprimible** (sin dependencias) y **CSV** con los nombres de campo oficiales. Todas llevan el ID del plan, la fecha y las versiones.

| Atajo | Para | Contenido | Campos destino |
|---|---|---|---|
| **Ficha IDI + estudio preinversional simplificado** | Actor público | Un proyecto por (comuna, familia), con nombre "proceso + objeto + localización"; problema y diagnóstico (línea base); población objetivo (Censo); alternativas (puntos del frente); presupuesto (CAPEX, OPEX, CAE al 5,5 %); aviso de 5.000 UTM y exclusiones de la exención (CMN, SEIM, EIA) | NIP 2026, Anexo N°1; instructivo de exención 5.000 UTM |
| **Matriz de medidas y ficha de indicadores PACCC** | Municipio | Por comuna: nombre, objetivo, alcance territorial, beneficiarios, plazo, costos fijo y operacional, fuente de financiamiento; indicadores con fórmula, meta, frecuencia y medio de verificación (protocolo BACI); avance hacia los hitos | Guía PNUD/MMA 2023, Listados 9 y 10; Ley 21.455 art. 12 |
| **Respuesta fundada** | Actor público con observaciones | Una respuesta por observación, con capa y cita (7.2) | Ley 21.455 art. 34 |
| **Planilla de evaluación social** | Actor público | CAE/VAC o VAN social; kWh a 124,8; carbono a $71.801; supuestos y rangos | Precios Sociales 2026 |
| **Camino del permiso** | Privado (y público para sus llaves) | Por acción: trámite, autoridad, artículo y plazo, reutilizando `camino()` de `normativa` | OGUC, Ley de Tránsito, Ley 17.288 |
| **Expediente FV de autoconsumo** | Privado | kWp ≤ 300 kW, generación estimada, ahorro, recordatorio del expediente posterior (OGUC 5.1.2) y de la declaración ante la SEC (**verificar** el formulario vigente) | Ley 21.118 |
| **Solicitud de uso de BNUP** | Privado u organismo | Árboles o toldo frente al predio, con plano y especificación | Ley 18.695 art. 65 |
| **Resumen para decidir** | Cualquiera | Una página: antes y después, costo, qué quedó fuera y por qué, avance hacia los hitos y la tabla de llaves | — |
| **Datos abiertos del plan** | Cualquiera | `plan.json`, `cambios.geojson` y `run_manifest.json` | — |

La lista de atajos es **extensible**: un atajo nuevo es una plantilla más sobre el mismo `Plan`, sin cambiar la tubería.

---

## 14. Integración con Estratos

```
Infra-2026/estratos/  (los crea el agente del compañero; nada de esto edita el núcleo)
  scripts/sim/sector2050/            escena base (documento 13) + compilar reglas.yaml → reglas.json
  data/sim/sector2050/web/
    catalogo.json  reglas.json  llaves.json  precios.json  hitos.json  fondos.json
  visor/src/sim/sector2050/
    index.ts        ModuloSim: leer() = diagnóstico; panel() = la tubería; init() = capas s50-*
    corte.ts        documento 13 (CorteListo)
    candidatos.ts   sección 4
    fisica.ts       sección 5 (sombra por proyección, ruido, energía)
    reglas.ts       sección 6
    comunidad.ts    sección 7
    milp.ts         sección 8 (construye el modelo en formato LP; highs-js en un Worker)
    plan.ts         secciones 9 y 10 (compilar, aplicar, comparar)
    verificar.ts    sección 11 (importa ../cielo-comun/calc sin editarlo)
    traza.ts        sección 12
    salidas/        sección 13 (una plantilla por atajo)
    PEDIDOS.md
```

**Pedidos al núcleo** (en `PEDIDOS.md`, de menor a mayor costo; los del documento 13 siguen vigentes):
1. El pilar por comuna mide la comuna entera (documento 13, 7.2).
2. El rango de `Escenario.anio` debe llegar hasta un tope dinámico (2.3); reemplaza "año hasta 2050".
3. `Seleccion.plan?: { base: string; plan_id: string; cambios: Cambio[] }`, para que otros módulos lean la escena del plan.
4. Ocultar edificios del núcleo por ID (filtro o `feature-state`), para mostrar los eliminados.
5. La variante B del A/B global la define el módulo activo (B = "el plan").
6. Agregar la categoría `extra` a `CATS`.

**Sin dependencias npm nuevas.** highs-js se carga por CDN con `import()` dinámico, igual que Three.js en `src/inmersion/motor.ts`.

---

## 15. Orden de construcción y versión mínima

### 15.1 La primera hora: medir antes de construir

1. **highs-js:** generar una instancia sintética con la forma de la sección 8, con 2.000 binarias, 5.000 grupos de cobertura, 300 fachadas con `z_f` y 2 comunas. Hay que medir el tiempo en un Worker con gap del 1 % y verificar si expone IIS.
2. **Sombra por proyección:** medir cuánto tarda en un corte de 500 × 500 m en Santiago centro, y cuántos grupos de cobertura distintos quedan después de comprimir.

Con esos dos números se fijan el tope del corte y el paso de los receptores. Si la resolución tarda más de 10 s, se aplican los respaldos de la sección 8.7.

### 15.2 Versión mínima frente a versión completa

| Componente | Mínima (hackathon) | Completa |
|---|---|---|
| Actor | Municipio (con D3) y privado | + organismo público; varios actores negociando |
| Horizonte | Tramos de 4 años, EAE con tasa del actor | + reprogramación por año dentro del tramo |
| Medidas | Las 9 (D7) | + techo verde, calefacción, aislación, soterramiento |
| Sombra | Cobertura exacta por proyección | + transmisividad por especie y estación |
| Ruido | Energía con reparto por distancia; mapa MMA o proxy | CNOSSOS-EU |
| Reglas | R01-R20 | + ordenanzas comunales y parámetros PRC transcritos por comuna |
| Fondos | Dos etapas con F ≤ 4 sobre el punto elegido | Dos etapas en todo el frente |
| Multiobjetivo | Frente ε de 10-15 planes + punto de referencia | + compromiso entre actores |
| Incertidumbre | Monte Carlo + frecuencia de selección | + robustez Γ (Bertsimas-Sim), minimax regret |
| Comunidad | Formularios + respuesta fundada + What If grabado | + clasificación asistida a escala; What If en vivo |
| Salidas | IDI, PACCC, respuesta fundada, camino del permiso, resumen | Todas las de la tabla 13 |
| Verificación | Sombra con `cielo-comun`; protocolo BACI escrito | BACI ejecutado con nuevas imágenes |

### 15.3 Orden sugerido

1. Medición (15.1).
2. Catálogo y candidatos (4).
3. Sombra y energía (5.2, 5.4).
4. Reglas R01-R16 (6).
5. MILP de un tramo con presupuesto por comuna y frente ε (8.1-8.4).
6. Plan, `aplicar()` y render con A/B (9, 10).
7. Manifiesto (12).
8. Ruido (5.3).
9. Comunidad (7).
10. Fondos en dos etapas (8.5).
11. Monte Carlo y explicaciones (8.7).
12. Verificación (11).
13. Salidas (13).

---

## 16. Criterios de aceptación

1. **Contrato:** cada etapa produce exactamente los tipos de la sección 3; una prueba valida un corte de punta a punta.
2. **Nada permitido por omisión:** con una comuna sin altura OCUC, ninguna FV sobre un techo a la altura máxima sale permitida (R03 → `sin_dato`).
3. **Exactitud de la sombra:** en un caso de prueba con dos toldos (τ = 0) cuyas sombras se superponen, el indicador es igual al área cubierta, sin doble conteo. Con dos árboles (τ = 0,2), el error frente a `1 − Πτ` es como máximo 0,04 por paso superpuesto.
4. **Ruido exacto:** `E_f` del modelo coincide con el recálculo por fachada dentro de 1e-6.
5. **Comunas:** en un corte de dos comunas, ningún presupuesto comunal se excede, y la suma de los indicadores de los pedazos es igual al total.
6. **Horizontes (D17):** las ventanas de 3, 4, 10 y 25 años corren sin cambiar código. Para un mismo problema de un solo objetivo (maximizar ADAPT con las mismas metas y un presupuesto anual constante), el **óptimo no disminuye** al alargar la ventana, porque el conjunto factible crece. El plan navegado por punto de referencia no tiene por qué ser monótono, porque el ideal y el nadir cambian.
7. **Determinismo:** la misma entrada (snapshot, parámetros y semilla) produce el mismo plan, el mismo `plan_id` y el mismo hash de escena.
8. **Respuesta fundada:** cada observación de prueba recibe una respuesta que cita la regla, el número o el contrafactual, y ningún número sale del LLM.
9. **Privados:** una acción de incentivo nunca aparece en la ficha IDI y siempre muestra su probabilidad de adopción.
10. **Trazabilidad:** desde cualquier objeto cambiado se llega a su fuente, regla, insumo y corrida.

---

## 17. Pendientes de verificar antes del pitch

| Tema | Qué verificar | Dónde |
|---|---|---|
| DS 38 y tráfico | Que no regula ruido de tráfico | Texto del DS 38/2011 en BCN |
| Mapa de Ruido MMA 2023 | Formato de descarga, licencia y cobertura | `ruido.mma.gob.cl/mapas-de-ruido/` |
| Nueva OGUC (DS 68) | Si cambia 2.6.3, 5.1.2, 5.1.4 y 2.2.8, y el estado de la impugnación | BCN; prensa de nov-2026 |
| OGUC 2.2.8 | Ancho libre peatonal mínimo exacto | modulor.cl o BCN |
| DS 1/2022 art. 11 | Plazos municipales y la revisión de agosto 2026 | Diario Oficial |
| SINIM | Nombre del indicador de gasto en inversión y en mantención de áreas verdes | `datos.sinim.gov.cl` |
| HuellaChile | Descarga de inventarios comunales 2022 | MMA |
| NDC 2025 | Cifras de los hitos 2030 y 2035 | Documento NDC |
| Censo 2024 por manzana | Que trae 60+, menores de 5 y discapacidad sin supresión | `manzanas_censo2024.parquet` |
| Tarifa eléctrica | Tarifa BT1 vigente de la distribuidora para el actor privado | Enel / CNE |
| Periodo alcaldicio | Fecha de la próxima elección municipal | Servel |
| highs-js | IIS, tiempos, peso por CDN | `types.d.ts`; prueba 15.1 |
| Costos sin cifra chilena | Techo frío, asfalto silencioso, zona 30 por ml | Mercado Público (OCDS) |
| PMU | Si rige la regla de 5.000 UTM sin RS | SUBDERE |
| Formulario SEC | El trámite de declaración de FV vigente | SEC |

---

## 18. Decisiones del diseñador (para revisión del usuario)

1. La **relación actor × dominio** (tabla 2.1) define directo, permiso, convenio o incentivo.
2. La **moneda depende del actor**: precios sociales para el público y precios de mercado para el privado.
3. **`H_ejec` se parte en tramos de hasta 4 años**; así cualquier horizonte usa el mismo modelo.
4. **La sombra se modela como cobertura exacta** con variables continuas comprimidas, sin pares de interacción.
5. **El ruido se reparte entre tramos por emisión y distancia** (supuesto central, declarado).
6. **Zona 30 + asfalto rinde −3 dB combinado** (dentro de los rangos citados, S).
7. **"Fuera de ventana" no es un estado legal**: se registra aparte.
8. **Llaves en paralelo**: el plazo es el máximo y la probabilidad el producto.
9. **Los fondos en dos etapas se calculan sobre el punto elegido del frente**, con F ≤ 4.
10. **El costo es desempate, no eje**: lo explica la curva valor-presupuesto.
11. **El incentivo a privados** cuesta 30 % del CAPEX, con adopción de 0,3 en casas y 0,15 en copropiedades (todo S).
12. **Las metas son elásticas** y su holgura se muestra.
13. **Una observación vecinal pesa por población, nunca veta**; un LLM puede clasificarla, pero un humano confirma.
14. **La verificación de ruido es solo consistencia**; la validación externa es el protocolo BACI.
15. **Las salidas son HTML imprimible + CSV**, con la lista de atajos extensible.
16. **La variante B se llama "el plan"**, sin año.
17. **La sombra se calcula por bloques de años** (Y = 3) para respetar el crecimiento y el descuento; el respaldo es un solo bloque, rotulado como cota superior.
18. **Las condicionadas aportan efecto esperado** (prob. de llave × efecto), con el CAPEX reservado completo.
19. **El incentivo privado entra al presupuesto como costo esperado**, y se reporta el riesgo de sobregiro.
20. **El piso de equidad es relativo a lo alcanzable por manzana**, sin peso prioritario.
21. **La regla de 5.000 UTM se aplica a toda la ventana**, con variantes con y sin evaluación ex ante.
22. **Las metas elásticas se resuelven antes del frente**, en forma lexicográfica.
23. **La mantención se limita con una capacidad anual adicional** (`Mant_inc_c` = 5 % de `Mant_ref`, S), no con el gasto total.

---

## Anexo A: cambios al documento 13 ya entregado

| Sección del 13 | Qué cambia | Por qué |
|---|---|---|
| D6 y 5.4 (`años_ventana = 4`; "2050 es el horizonte de los efectos") | `años_ventana` pasa a ser `H_ejec`: 4 años es el valor inicial **solo para municipio**, y cualquier valor es válido. **2050 deja de ser el horizonte de los efectos**: los efectos se evalúan en `H_eval` (vida útil por defecto) y 2050 es solo un hito de referencia (2.3) | D17 |
| 3.5 Dominio (tabla "efecto en etapa ② y ③") | El dominio sigue siendo un atributo absoluto del objeto, pero su efecto depende del **actor** (tabla 2.1). La columna "efecto" del 13 corresponde al caso actor = municipio | D14 |
| 5.4 y 5.5 (presupuesto por comuna, una ficha por municipio) | Rige para el actor **municipio**. Un organismo público o un privado tienen un solo presupuesto, pero el costo y el beneficio se siguen reportando por comuna | D14 |
| 7.2, pedido "año hasta 2050" | Se reemplaza por un tope dinámico (2.3) | D17 |
| 1 ("la etapa ② recibe…") | `CorteListo` se mantiene sin cambios; la etapa ② agrega el actor y los horizontes como entradas propias | — |
| 5.4, `Mant_ref` | `Mant_ref` sigue siendo el gasto actual de mantención atribuible al pedazo, pero **la restricción del MILP usa `Mant_inc_c`**, la capacidad anual adicional (8.2) | Con el total, la restricción casi nunca se activaría |
| Tope de 2.000 candidatos | Con D8, los techos privados suman candidatos: un corte de 500 × 500 m puede superar el tope. Se mantiene el tope y se ajusta con la medición de 15.1 | D8 |
