# A — Normativa de accesibilidad y población con discapacidad (AccessChile → NETEO)

Fecha: 2026-12-05. Material analizado, del repo de Rai, que se leyó sin editar nada (`~/proyectos/Infra-2026/accesschile/`):
`BRIEFING.md`, `reportes/01-normativa.md`, `02-demografia.md`, `03-discapacidades.md` y `datos/disability_population_sample.json`.
Contexto NETEO: `BRIEF.md` (Pivote NETEO), `investigacion/neteo/{DISENO,arquitectura_sistema,evaluador_diseno,metricas,generacion_optimizacion}.md`,
`data/neteo/{coeficientes,intervenciones}.json` y `escena_base_13101021005024.json`.

Marcas usadas en este documento:
- **[V-yo]**: lo comprobé hoy en la fuente primaria. Las pruebas están en la sección 5.
- **[V-Rai]**: Rai lo declara verificado y yo no lo repetí.
- **[L]**: fuente secundaria según Rai.

---

## 1. Qué aporta (hallazgos y cifras clave)

### 1.1 Normativa (informe 01, el más sólido de los tres)

| Hallazgo | Cifra | Fuente | Estado |
|---|---|---|---|
| El art. 2.2.8 de la OGUC (espacio público) fue **reemplazado por el DS 30/2023 MINVU**, publicado en el DO el 15-05-2023. El texto del "DS 50" que circula (y la copia de Croma) es el de 2016 y está desactualizado para el espacio público | — | BCN idNorma 1192183 | [V-yo] |
| Ruta accesible en veredas: ancho libre igual al de la vereda, con **mínimo de 1,20 m**. Altura libre de **2,10 m** | 1,20 m / 2,10 m | OGUC 2.2.8 n.º 1, tabla (DS 30/2023) | [V-yo], leído en la imagen de la tabla |
| Ruta accesible en circulaciones interiores de plazas, parques y áreas verdes: **mínimo 2,00 m** (antes 1,50 m) | 2,00 m | OGUC 2.2.8 n.º 1 | [V-yo] |
| Aceras existentes con obstáculos que no se pueden retirar, **"tales como árboles"** o postes: la ruta puede bajar hasta **0,90 m**. Si la acera ya mide menos de 0,90 m, no se exige ancho mínimo | 0,90 m | OGUC 2.2.8, incisos finales | [V-yo] |
| Desniveles laterales de más de **0,30 m** junto a una ruta accesible requieren baranda de 0,95 m o un antepecho. En parques y bordes de humedal la baranda puede omitirse si abajo hay superficie blanda o vegetación y el desnivel es de 0,30 m o menos, o si hay un talud de pendiente máxima **30 %**. En ese caso se exige podotáctil de alerta de 0,4 a 0,6 m y una señal vertical | 0,30 m / 30 % | OGUC 2.2.8 n.º 1 | [V-yo] |
| Rebaje de vereda: pendiente máxima de 12 % si el largo L es de 1,5 m o menos; ancho igual al de la vereda, con mínimo de 1,20 m; 0 cm de resalte con la calzada | 12 % / 1,20 m | 2.2.8 n.º 2 | [V-yo], el ancho |
| **Alcorques** a nivel de la vereda y con contraste cromático. Rejillas, tapas y alcorques sin separaciones de más de **1,5 cm** | 1,5 cm | 2.2.8 n.º 8 y n.º 9 d) | [V-yo] |
| Bancos: asiento de 0,45 m o más, apoyabrazos, respaldo de 105° como máximo y espacio lateral libre de 0,90 × 1,20 m | — | 2.2.8 n.º 9 a) | [V-yo] |
| Postes y bolardos fuera de la ruta, alineados con la solera y con contraste; bolardos de **1 m o más** | 1,0 m | 2.2.8 n.º 9 e) | [V-yo] |
| Vereda y calzada al mismo nivel con bolardos (calle compartida): franja podotáctil de alerta continua | — | 2.2.8 n.º 9 f) | [V-yo] |
| Huella podotáctil de guía solo en veredas de **6 m o más** y en circulaciones de parques de **4 m o más** | 6 m / 4 m | 2.2.8 n.º 5 | [V-yo] |
| Parques y plazas de **2 ha o más**: baño público universal a 50 m o menos de los estacionamientos para personas con discapacidad y del paradero, y a 100 m o menos de los juegos. Desde 5 ha, las distancias se duplican | 2 ha | 2.2.8 n.º 10 (exigible desde 15-05-2025) | [V-yo] |
| Rampa en edificios: **i % ≤ 12,8 − 0,5333·L**, con descanso cada 9 m; bajo 5 % se considera plano inclinado | fórmula | OGUC 4.1.7 n.º 2 | [V-yo] |
| Ruta interior en edificios: **1,10 m o más** (igual a la vía de evacuación) y altura de 2,10 m. Pasillos hacia atención de público: 1,50 m. Puertas: 0,90 m | — | 4.1.7 n.º 1 y 4 | [V-yo] 1,10 m; [V-Rai] el resto |
| Ascensor obligatorio: vivienda de **6 o más** pisos; otros usos de **5 o más**; salud y ELEAM de 2 o más | 6 / 5 / 2 | OGUC 4.1.11 n.º 1 a) | [V-yo] |
| Estacionamientos para personas con discapacidad: en edificios, según una tabla por tramos; en espacio público, 1 % o más con un mínimo de 2, de 5 × 2,5 m más una franja de 1,10 m | — | 2.4.2 y 2.2.8 n.º 11 | [V-yo] 5 × 2,5 + 1,10 |
| Edificios anteriores a 1994: régimen propio (i % ≤ 13,14 − 0,57·L; pasillos de 1,40 m), que se exige al pedir un permiso de alteración | — | OGUC, artículo transitorio | [V-Rai] |
| Multa de **10 a 120 UTM** por la acción ante el Juzgado de Policía Local (JPL), que se duplica si hay reincidencia | 10–120 UTM | Ley 20.422 art. 58 | [V-yo] |
| El plazo para adecuar edificios existentes venció el 04-03-2019; el de espacios públicos y transporte, el 10-02-2018. Según la Contraloría (dictámenes E10529N25 y D418N26), la accesibilidad no es requisito del permiso ni de la recepción: el control depende de denuncias | — | Ley 20.422, 1.º transitorio; Contraloría | [V-Rai] |
| La norma es casi solo física y visual. No hay cifras para lo cognitivo, lo sensorial ni el TEA | — | conteo en el texto de la OGUC | [V-Rai] |
| Matriz de **54 reglas** con artículo: 11 automatizables, 27 parciales y 16 no automatizables. Están en JSON en el Anexo A de `01-normativa.md` | — | Rai | El archivo `reglas_accesibilidad.json` **no está en el repo**, pero el Anexo A trae el arreglo completo |

### 1.2 Población (informes 02 y 03 y muestra JSON)

| Hallazgo | Cifra | Fuente | Estado |
|---|---|---|---|
| Censo 2024 (set corto del Grupo de Washington, "mucha dificultad o no puede", 5 años o más) | **1.950.388 personas con discapacidad (PcD), 11,1 %**; 811.489 hombres y 1.138.899 mujeres; 839.336 de 65 o más | INE ArcGIS `CENSO2024_H4_gdb/FeatureServer/1` | [V-yo] |
| Por dominio | caminar **908.712 (5,2 %)**, ver 847.002 (4,8 %), recordar 498.237 (2,8 %), oír 399.070 (2,3 %), autocuidado 302.103 (1,7 %), comunicarse 199.711 (1,1 %) | igual que la fila anterior | [V-yo]. El informe 03 lo daba como [L]; en realidad está verificado |
| "Algo de dificultad", que es la demanda amplia del diseño universal | 2,76 millones para ver y 1,31 millones para caminar | P1-Discapacidad.xlsx | [V-Rai] |
| Conteos de PcD y de los 6 dominios **por manzana** en todo Chile (197.032 manzanas o entidades) | suma 1.950.382 | Base manzana-entidad del INE | [V-yo] en **nuestro** `data/social/censo/censo2024_manzanas_chile.parquet` (ver 3.1) |
| El % de personas de 60+ explica solo el 18,5 % de la varianza de la tasa de PcD por manzana (25 % en movilidad): **hay que usar el dato real, no el proxy de edad** | R² 0,185 | cálculo de Rai | [V-Rai] |
| Gradiente social: entre comunas, la prevalencia correlaciona con la pobreza SAE (Spearman 0,68) más que con el envejecimiento (0,65). Va de 4,4 % (Lo Barnechea) a 17,0 % (Lota) | — | Rai | [V-Rai] |
| RM | 694.469 PcD de 5+ (9,9 %); 1.392.727 personas de 60+ (18,8 %) | muestra JSON | [V-Rai] |
| ENDIDE 2022: solo el **8,1 %** de los adultos con discapacidad usa silla de ruedas. El transporte público es "difícil o muy difícil" para el **50 %** de ellos, frente al 10,1 % de los adultos sin discapacidad. El 5,49 % de los adultos tiene dificultad severa o extrema para "salir a la calle" | — | microdatos ENDIDE, cálculo de Rai | [V-Rai] (reprodujo las cifras oficiales de 17,6 % y 9,8 %) |
| Dependencia funcional: no está en el Censo. Aparece en el RSH por **unidad vecinal** (297.497 personas con dependencia moderada o postradas) | — | BIDAT, `ind_427_430_202611.csv` | [V-yo]: el CSV responde y está por UV. Ojo: **solo incluye el tramo 0–40 % de la Calificación Socioeconómica (CSE)** |
| El Registro Nacional de la Discapacidad (RND) cubre solo el 11,6 % de los adultos con discapacidad | — | ENDIDE | [V-Rai]. No sirve como denominador |
| Propuesta de "7 lentes": Ruedas, Marcha y fatiga, Visión, Audición, Comprensión, Sensorial, Cuidados | — | informe 03 | marco conceptual |

---

## 2. Qué sirve para NETEO y cómo

### 2.1 La idea en una frase

NETEO llena las calles de árboles, jardines de lluvia, biozanjas, pérgolas y pavimentos permeables. **Ese verde es justo lo que más choca con la ruta accesible**: alcorques, ramas bajas, desniveles laterales, superficies sueltas y bancos mal ubicados. Por eso la accesibilidad entra dos veces:

1. **Como restricción dura en `reparar()`**. Es ley y no se puede desactivar con una frase: ninguna propuesta puede dejar una vereda con menos de 1,20 m libres por poner un árbol.
2. **Como objetivo y métrica de co-beneficio**: cuántas personas con dificultad para caminar o ver, y cuántas de 60 años o más, viven cerca de los tramos que la propuesta deja conformes y sombreados. Así el "neteo" ambiental también se lee como inclusión. En la pauta del jurado de la CChC, Impacto pesa 35 %.

Esto no lo hace ninguna herramienta biofílica. Es un diferenciador concreto frente al "una enredadera maximiza oxígeno".

### 2.2 Reglas paramétricas para el generador (modo 1, zona existente, y modo 3, terreno vacío)

| id NETEO | Elemento del genoma | Regla | Cifra | Artículo | Tipo |
|---|---|---|---|---|---|
| ACC-01 | árboles, jardineras, pérgolas o bancos en vereda | Ancho libre continuo de la ruta igual al ancho de la vereda menos la franja de mobiliario, y **≥ 1,20 m** | 1,20 | OGUC 2.2.8 n.º 1 | dura |
| ACC-02 | lo mismo, con un **árbol existente** | Se acepta un ancho de 0,90 a 1,20 m solo si el obstáculo es un árbol **existente** (`Arbol.existente = true`). Un árbol **nuevo** nunca justifica bajar de 1,20 m: es una decisión de diseño | 0,90 | 2.2.8, incisos finales | dura con excepción |
| ACC-03 | copa de árboles, pérgolas, toldos, fachada verde en voladizo | Altura libre sobre la ruta **≥ 2,10 m**: fuste mínimo o poda de formación; base de la pérgola a 2,10 m o más | 2,10 | 2.2.8 n.º 1 | dura (para árboles jóvenes, aviso de poda) |
| ACC-04 | `calle_arbol_*`, `calle_suelo_estructural` | Alcorque con protección a nivel de la vereda, juntas de 1,5 cm o menos y contraste cromático. Agrega costo por árbol (rejilla o pavimento permeable a nivel) | 1,5 cm | 2.2.8 n.º 8 y 9 d) | dura (costo obligatorio) |
| ACC-05 | `agua_jardin_lluvia`, `calle_biozanja`, `agua_lecho_seco_piedra`, `agua_humedal_urbano` junto a la ruta | Desnivel lateral de 0,30 m o menos, **o** talud blando de pendiente ≤ 30 %, **o** baranda de 0,95 m con borde de 0,30 m. Sin baranda: franja podotáctil de alerta de 0,4 a 0,6 m más una señal vertical | 0,30 m / 30 % | 2.2.8 n.º 1 | dura (el reparador elige la opción más barata) |
| ACC-06 | `calle_pavimento_permeable`, maicillo, piedra | La ruta accesible no puede ser de superficie suelta. Maicillo o grava solo **fuera** de la ruta; dentro de ella, adoquín permeable o pavimento drenante firme y antideslizante | — | 2.2.8 (ruta "libre de obstáculos"); dictamen CGR 025015N18 (antideslizante) | dura, criterio del dictamen; la norma no trae cifra |
| ACC-07 | `parque_*` y senderos interiores | Al menos una ruta de **≥ 2,00 m** que conecte los accesos; podotáctil de guía si la circulación mide 4 m o más | 2,00 / 4 | 2.2.8 n.º 1 y 5 | dura |
| ACC-08 | parque nuevo o remodelado de 2 ha o más | Baño universal a 50 m o menos del paradero y de los estacionamientos para personas con discapacidad, y a 100 m o menos de los juegos (distancias al doble desde 5 ha) | 2 ha | 2.2.8 n.º 10 | dura (elemento obligatorio con costo) |
| ACC-09 | `calle_superilla_pacificada` (calzada a nivel) | Bolardos de 1 m o más con contraste y franja podotáctil continua junto a ellos | 1,0 m | 2.2.8 n.º 9 e), f) | dura |
| ACC-10 | bancos (hoy no están en el catálogo; conviene sumarlos bajo sombra) | Asiento de 0,45 m o más, apoyabrazos, respaldo de 105° como máximo y espacio de 0,90 × 1,20 m a un costado, **fuera** de la ruta | — | 2.2.8 n.º 9 a) | dura en la geometría |
| ACC-11 | cruces que la propuesta toque | Si se repavimenta, el rebaje es obligatorio: pendiente ≤ 12 % (L ≤ 1,5 m), ancho ≥ 1,20 m y 0 cm de resalte | 12 % / 1,20 | 2.2.8 n.º 2; CGR E10529N25 | dura cuando hay `calles` desbloqueadas; si no, es oportunidad (métrica) |
| ACC-12 | edificio nuevo (modo 3) o `demoler_y_reconstruir` | Ascensor desde 6 pisos en vivienda y desde 5 en otros usos: suma costo y carbono incorporado. **Afecta al optimizador**: 5 pisos de madera sin ascensor pueden ganar a 6 con ascensor | 6 / 5 | 4.1.11 n.º 1 a) | dura |
| ACC-13 | acceso al edificio, `edificio_podio_escalonado`, `edificio_terrazas_cielo`, `edificio_primer_piso_permeable` | Rampas con i % ≤ 12,8 − 0,5333·L, descanso cada 9 m y ancho de 0,90 m o más fuera de la vía de evacuación. Ruta interior de 1,10 m o más | fórmula | 4.1.7 n.º 1 y 2 | dura en modos 2 y 3 |
| ACC-14 | **modo 2 (IFC)** | Con IFC se vuelven computables reglas que AccessChile marca como "no automatizables": ancho de puertas (`IfcDoor.OverallWidth` ≥ 0,90 m), rampas (`IfcRamp`), ascensores por número de pisos y baños (`IfcSpace`). El régimen se elige por año del permiso (anterior a 1994, 1994–2016 o desde 2016) | ver ED-02 a ED-13 de Rai | 4.1.7 y transitorio | validación del proyecto entrante. **Por verificar** si `ifc_a_escena.mjs` expone puertas y rampas |

Huecos del esquema actual que impiden aplicar estas reglas:
- `escena.calles` trae solo `eje`, `clase` y `bloqueada`, **sin ancho de vereda ni de calzada**.
- `Superficie` no distingue vereda de ruta accesible.
- `Arbol` no tiene altura de fuste.
- `Edificio` no tiene año de permiso ni "atiende público".

### 2.3 Forma exacta propuesta

**a) Restricciones (`neteo-restricciones/0.2`)**: un bloque nuevo, activo por defecto y fuera de la gramática de "bloquear". La frase del usuario no puede apagarlo; solo puede pedir `prioriza accesibilidad`, que pasa a las métricas blandas.

```jsonc
"duras": {
  // … lo existente …
  "accesibilidad": {
    "activa": true,                          // solo el modo "boceto" la apaga, y se avisa en la explicación
    "regimen": "oguc_2.2.8_ds30_2023",       // modo 2: "4.1.7_ds50" | "transitorio_pre1994" según el año del permiso
    "ruta_vereda_ancho_min_m": 1.20,         // OGUC 2.2.8 n.º 1
    "ruta_vereda_ancho_excepcional_min_m": 0.90, // 2.2.8 incisos finales, solo con obstáculo existente
    "ruta_parque_ancho_min_m": 2.00,         // 2.2.8 n.º 1
    "altura_libre_min_m": 2.10,              // 2.2.8 n.º 1
    "desnivel_lateral_max_sin_baranda_m": 0.30, // 2.2.8 n.º 1
    "talud_blando_pendiente_max_pct": 30,    // 2.2.8 n.º 1
    "separacion_rejillas_alcorques_max_cm": 1.5, // 2.2.8 n.º 8 y 9 d)
    "rebaje": { "pendiente_max_pct": 12, "largo_max_m": 1.5, "ancho_min_m": 1.20, "resalte_max_cm": 0 }, // 2.2.8 n.º 2
    "transicion_pendiente_max_pct": 10,      // 2.2.8 n.º 3 y 4
    "podotactil_guia_desde_ancho_m": { "vereda": 6, "circulacion_parque": 4 }, // 2.2.8 n.º 5
    "banco": { "asiento_min_m": 0.45, "respaldo_max_grados": 105, "apoyabrazos": true, "espacio_lateral_m": [0.90, 1.20] }, // 2.2.8 n.º 9 a)
    "bolardo_altura_min_m": 1.0,             // 2.2.8 n.º 9 e)
    "banos_parque_desde_ha": 2,              // 2.2.8 n.º 10
    "rampa_edificio_pct": "12.8 - 0.5333*L", // OGUC 4.1.7 n.º 2 (pre-1994: "13.14 - 0.57*L")
    "ruta_interior_min_m": 1.10, "puerta_min_m": 0.90, // 4.1.7 n.º 1 y 4
    "ascensor_desde_pisos": { "vivienda": 6, "otros": 5, "salud_eleam": 2 } // 4.1.11 n.º 1 a)
  }
}
```

Lo ideal es que estas cifras vivan en un archivo propio, `data/neteo/normas_accesibilidad.json`, generado desde el Anexo A de Rai con `id`, `articulo`, `valor` y `verificado`. Así el bloque de restricciones solo lo referencia y no copia números. No va en `coeficientes.json`, porque esas cifras son umbrales legales y no tienen rango ni confianza.

**b) Esquema de escena (`evaluador_diseno.md`)**: campos mínimos que hay que agregar.
`Calle.ancho_vereda_m: [izq, der]`; `Calle.ancho_calzada_m`; `Superficie.tipo += 'vereda'` y `Superficie.ruta_accesible: boolean`; `Arbol.altura_fuste_m`; `Edificio.anio_permiso`; `Edificio.atiende_publico`.

**c) `reparar()`**: pseudocódigo para `motor.ts`.

```ts
for (const tramo of veredas(escena)) {
  const libre = tramo.ancho - ocupacion(tramo, ['arbol_nuevo','jardinera','banco','pergola','biozanja']);
  const minimo = tramo.obstaculosExistentes ? R.accesibilidad.ruta_vereda_ancho_excepcional_min_m
                                            : R.accesibilidad.ruta_vereda_ancho_min_m;
  if (libre < minimo) quitarOMoverElementosNuevos(tramo, minimo); // primero a la franja de estacionamiento si las calles no están bloqueadas
  forzarAlcorqueANivel(tramo);                                    // costo + rejilla
  for (const s of sudsJuntoARuta(tramo)) if (s.desnivel > 0.30 && s.talud > 0.30) agregarBarandaOPodotactil(s);
}
```

Caso de demo: con `no cambiar calles` y una vereda de 1,5 m, el reparador no puede plantar árboles de copa grande en ella. NETEO lo **informa** ("libera la franja de estacionamiento y los árboles van en la calzada"), en línea con el principio 3 de `DISENO.md` ("Lo que no se puede netear se dice").

**d) Métricas y objetivo (`coeficientes.json`, nuevo indicador `inclusion`)**. Van con el mismo esquema de campos y se agregan en `scripts/neteo/generar_coeficientes.py`, no a mano:

```jsonc
{ "id": "pcd_prevalencia_cl", "valor": 0.111, "unidad": "fracción de 5+ con discapacidad (WG, mucha dificultad o no puede)",
  "rango": [0.104, 0.111], "indicador": "inclusion", "fuente": "INE Censo 2024, CENSO2024_H4_gdb FeatureServer/1 (CASEN 2024: 10,45 %)",
  "doi_url": "https://services5.arcgis.com/hUyD8u3TeZLKPe4T/arcgis/rest/services/CENSO2024_H4_gdb/FeatureServer/1",
  "verificado": true, "confianza": "alta", "validez": "Chile 2024; no comparable con ENDISC 17,6 %", "nota": "solo respaldo; usar conteos por manzana" },
{ "id": "pcd_dif_caminar_cl", "valor": 0.052, "unidad": "fracción 5+", "indicador": "inclusion", "verificado": true, "confianza": "alta", "fuente": "ídem" },
{ "id": "pcd_dif_ver_cl", "valor": 0.048, "unidad": "fracción 5+", "indicador": "inclusion", "verificado": true, "confianza": "alta", "fuente": "ídem" },
{ "id": "pcd_transporte_dificil", "valor": 0.50, "unidad": "fracción de adultos con discapacidad que encuentran el transporte público difícil o muy difícil",
  "indicador": "inclusion", "fuente": "ENDIDE 2022, microdatos, cálculo de AccessChile (informe 03)", "verificado": false, "confianza": "media" },
{ "id": "radio_caminata_beneficio_m", "valor": 400, "unidad": "m", "rango": [300, 500], "indicador": "inclusion",
  "fuente": "Supuesto (5 min a pie; Rai usa 400 m; ITDP ≤500 m a transporte)", "verificado": false, "confianza": "baja", "nota": "SUPUESTO" }
```

Métricas del evaluador. Se reportan **por separado** y sin sumar, porque los dominios no son excluyentes y la suma de los 6 da 3,15 millones contra 1,95 millones de PcD:
- `acc_vereda_conforme_pct`: % de metros de vereda de la zona con ruta de 1,20 m o más y 2,10 m de altura libre, antes y después.
- `acc_beneficiados_{mover,ver,60mas,pcd}`: Σ `n_dificultad_mover`, `n_dificultad_ver`, `n_edad_60_mas` y `n_discapacidad` de las manzanas cuyo centroide está a 400 m o menos de un tramo que pasa de no conforme a conforme, o que gana sombra.
- `acc_sombra_vulnerable`: metros de vereda sombreada a las 15 h × (personas de 60+ y PcD en 400 m). Se une al `dutci_sombra_arbol` (−6 °C) que ya existe. La sombra vale más donde vive gente más vulnerable al calor.
- Lente "Marcha y fatiga" del informe 03: distancia máxima entre bancos bajo sombra. **No hay cifra normativa**; es buena práctica, rotulada como tal.

Ejemplo real con nuestros datos (`censo2024_manzanas_rm.parquet`, manzanas tocadas por los edificios de cada piloto; el % se calcula sobre la población total, no sobre la de 5+):

| Piloto | Manzanas | Personas | PcD | Dif. caminar | Dif. ver | 60+ | % PcD | % caminar | % 60+ |
|---|---|---|---|---|---|---|---|---|---|
| santiago-centro | 25 | 4.598 | 318 | 118 | 146 | 570 | 6,9 | 2,6 | 12,4 |
| cerro-navia | 55 | 5.307 | 620 | 350 | 218 | 1.126 | 11,7 | 6,6 | 21,2 |
| eriazo-pudahuel | 0 (sin manzana) | — | — | — | — | — | — | — | — |

Con poblaciones parecidas, **Cerro Navia tiene 3 veces más personas con dificultad para caminar que Santiago Centro**. Es el argumento de equidad para el guion de la demo. El eriazo no tiene población propia, así que su métrica de inclusión debe usar un buffer de 400 m.

---

## 3. Qué datos conviene extraer completos

| Dato | Fuente / API | Costo | Estado y cruce con lo nuestro | Prioridad |
|---|---|---|---|---|
| **PcD y 6 dominios por manzana** | INE, Base manzana-entidad (bucket GCS `bktdescargascenso2024`) | gratis, sin clave | **Ya lo tenemos**: `data/social/censo/censo2024_manzanas_chile.parquet` (todo Chile, sin geometría) y `censo2024_manzanas_rm.parquet` / `zonas_rm` (RM, con geometría), con `n_discapacidad`, `n_dificultad_{ver,oir,mover,cogni,cuidado,comunic}`, `n_edad_60_mas` y `n_hog_60`. Suma 1.950.382, igual que Rai. **No hay que bajar nada**: solo conectar estas columnas al evaluador | 1 |
| Texto vigente de OGUC, DS 30/2023 y Ley 20.422 | BCN: `nuevo.leychile.cl/servicios/Navegar/get_norma_json?idNorma=8201` (OGUC, 1,8 MB), `=1010903` (Ley 20.422); XML `bcn.cl/leychile/Consulta/obtxml?opt=7&idNorma=1192183` (DS 30) | gratis | Desde este PC el XML de la OGUC y de la Ley 20.422 da **401**; el JSON funciona. Ojo: las tablas vienen como imágenes base64 | 1 (para generar `normas_accesibilidad.json`) |
| 54 reglas en JSON | Anexo A de `accesschile/reportes/01-normativa.md` (el `reglas_accesibilidad.json` de Rai no se subió) | gratis | Se parsea el bloque ```json del Anexo. Hay que corregir EP-12 y EP-03, ya actualizadas a DS 30 en el 01, frente al 03 | 1 |
| Paraderos con `wheelchair_boarding` | GTFS de Red Movilidad (DTPM) o Croma `red_movilidad_stops_search` | gratis | Nuestro `data/movilidad/tp_paradas.parquet` **no trae el campo**: hay que sumarlo desde el `stops.txt` del GTFS. Según Rai, los paraderos de calle vienen `null` y el Metro, `accessible` | 2 |
| Dependencia (moderada y postrados) y RND por unidad vecinal | BIDAT MDSF: `ind_427_430_202611.csv` y `ind_278_202512.csv`, más el shape `unidades-vecinales_2024.zip` | gratis | Comprobé que el CSV responde (HTTP 206). **Solo trae el tramo 0–40 % de la CSE**. El servidor corta las descargas largas, así que hay que verificar content-length. Sirve para la capa de cuidados en las métricas de la zona | 3 |
| P1-Discapacidad.xlsx ("algo de dificultad" por comuna) | INE | gratis | Agrega la demanda amplia del diseño universal (2,76 millones con algo de dificultad para ver). Solo llega a comuna | 3 |
| IGVUST comunal y por UV | BIDAT MDSF (shape mensual) | gratis | Es un modelo (clase D). Ya tenemos pobreza SAE en `indicadores_comunales.parquet`; agrega poco | 4 |
| ENDIDE 2022, microdatos | BIDAT MDSF (.dta) | gratis | Llega solo a región. Útil para coeficientes (transporte difícil, salir a la calle), no para mapas | 4 |
| Siniestros con atropello | ya en `data/movilidad/siniestros.parquet` (campo `atropello`) | — | Cruce posible: priorizar los rebajes y cruces de la propuesta donde hubo atropellos | 2 (gratis, ya está) |
| Project Sidewalk Santiago | API v3 `sidewalk-santiago.cs.washington.edu/v3/api/...` | gratis, sin clave | Cubre solo 15,9 km. Sirve de validación puntual en el piloto si coincide | 5 |
| Ancho de veredas | OSM `sidewalk:width` (casi vacío); cartografía municipal o SERVIU | gratis / no hay | **Es el dato que más falta.** Respaldo: ancho por clase de vía como supuesto, más edición manual en la demo | 2 (como supuesto) |
| Croma | módulo `normativa` del visor y tools `leychile_*` | ya integrado | El `leychile_norm` de Croma trae el texto de 2016 del DS 50 en 2.2.8: **no sirve para estos umbrales** | — |

---

## 4. Lo que no sirve o está débil

1. **Hay una contradicción interna en AccessChile.** El informe 03 (sección 2.2) usa cifras del DS 50/2015 que ya no rigen: ruta de 1,5 m en parques y huella podotáctil desde 3 m. El 01 y la norma vigente, que verifiqué, dicen **2,00 m y 6 m / 4 m**. Para NETEO valen solo las del 01.
2. **La muestra `disability_population_sample.json` es regional (16 regiones).** NETEO trabaja a escala de manzana y ese dato ya lo tenemos más fino. Lo único útil del archivo es contrastar definiciones (Censo, CASEN, ENDISC, RND) y armar el bloque de notas.
3. **Las definiciones no se pueden mezclar.** ENDISC da 17,6 % (escala CIF, adultos) y el Censo, 11,1 % (WG, 5+). En la RM la diferencia es de 9,9 % contra 19,1 %. NETEO debe usar solo el Censo y rotularlo así.
4. **Los registros RND y RSH miden inscripción, no prevalencia.** El RND cubre el 11,6 % de los adultos con discapacidad. La dependencia del RSH está sesgada al tramo 0–40 %.
5. **Privacidad.** 46.575 manzanas publican de 1 a 3 PcD. La manzana de la escena base, `13101021005024`, tiene 17 personas y **1 PcD**. Nunca mostrar conteos por manzana en la demo: hay que agregar al piloto o a un buffer, con al menos 10 personas por celda, como propone Rai.
6. **Las magnitudes geométricas no tienen dato abierto** (ancho de vereda, pendiente de rebajes). En el modo 1 NETEO puede **exigir** las reglas a lo que genera, pero no **auditar** lo existente sin supuestos. En la explicación hay que decir "vereda supuesta de X m".
7. **Interiores** (16 reglas "no automatizables" de Rai). Solo sirven en el modo 2 si el IFC trae puertas, rampas y espacios; con huella y altura no sirven.
8. **No aportan al generador**, aunque sirven para la narrativa: fiscalización, plazos vencidos, multas, jurisprudencia, proyectos de ley, accesibilidad web (DS 1/2015), transporte vehicular (DS 142) y estacionamientos dentro de edificios. Solo cuentan en el modo 3 con programa de estacionamientos.
9. **Lo cognitivo, lo sensorial y el TEA no tienen cifras en la norma.** Los "7 lentes" son buena idea de producto, pero en NETEO solo pueden ser criterios blandos rotulados como buena práctica (por ejemplo, ruido y sombra en senderos), no restricciones.
10. **Hay umbrales que Rai no verificó** (NCh 3180 y NCh 3269 son de pago; el manual de señalización tampoco). No se usan como restricción dura.
11. **La superficie antideslizante no tiene cifra normativa** (dictamen 025015N18). ACC-06 es un criterio, no un número: hay que decirlo así.

---

## 5. Verificación contra la fuente original (2026-12-05, todo con `timeout`)

| # | Afirmación | Fuente consultada | Resultado |
|---|---|---|---|
| 1 | Ruta accesible: 1,20 m en veredas, 2,00 m en parques y 2,10 m de altura (DS 30/2023) | `bcn.cl/leychile/Consulta/obtxml?opt=7&idNorma=1192183` (HTTP 200); tabla "Dimensiones de la ruta accesible" extraída de la imagen base64 | **Confirmado** |
| 2 | Podotáctil de guía solo en veredas de 6 m o más y circulaciones de 4 m o más; baños en parques de 2 ha o más | mismo XML | **Confirmado** |
| 3 | Excepción de 0,90 m por obstáculos "tales como árboles"; desnivel lateral de 0,30 m, talud de 30 %; alcorques a nivel con contraste; bancos y bolardos | `nuevo.leychile.cl/.../get_norma_json?idNorma=8201` (OGUC vigente, HTTP 200) | **Confirmado** (lo de los árboles y los taludes no estaba destacado en los informes de Rai) |
| 4 | Rampa i % = 12,8 − 0,5333·L; ascensor en vivienda desde 6 pisos y en otros usos desde 5 | mismo JSON de la OGUC | **Confirmado** |
| 5 | Multa de 10 a 120 UTM (Ley 20.422, art. 58) | `get_norma_json?idNorma=1010903` (HTTP 200) | **Confirmado** (el XML de la BCN da 401 para esta norma y para la OGUC; el JSON funciona) |
| 6 | Censo 2024: 1.950.388 PcD (11,1 %) y conteos por dominio | INE ArcGIS `CENSO2024_H4_gdb/FeatureServer/1/query` (HTTP 200) | **Confirmado**, cifra por cifra. Además, nuestro parquet de manzanas suma 1.950.382 |
| 7 | Dependencia del RSH por unidad vecinal | CSV del BIDAT `ind_427_430_202611.csv` (HTTP 206, primeros bytes) | **Confirmado** por UV, con el matiz del tramo 0–40 % de la CSE |
