# 18 · El 3D de una zona seleccionada: cómo asegurar que sea fiel, se vea bien y nunca quede roto

**Commit de main revisado:** `fd0c64c` ("Zero Extra Budget: paneles o techo verde visibles en la azotea…"), corrido en local el 6-dic-2026 a las 02:24.

Para Jean. Este documento tiene tres partes:
- **§1:** lo que vimos al usar el producto en vivo.
- **§2-§3:** qué significa "correcto" y cómo medirlo.
- **§4-§5:** los respaldos. Cuando falte o falle un dato, la escena debe seguir viéndose bien y decir la verdad sobre lo que muestra. Esconder o borrar el objeto no basta.

Lo que todavía no está implementado o no se pudo probar va marcado **[teórico]**. Puede que simplemente no esté hecho aún.

---

## 1. Prueba en vivo (Chrome, visor de `main` en local)

**Ambiente.** El visor de `fd0c64c` corrió con `npm run dev` desde una copia fuera del repo. Hay tres archivos que **no están en git** y por eso faltaron en la prueba:
- `data/base/web/buildings.pmtiles`: edificios de Overture.
- `data/base/web/roads.pmtiles`: calles de Overture.
- Las celdas de `data/sim/sector2050/web/celdas/`.

Tampoco había llave de Google ni de Cesium, así que el Fotorrealista quedó deshabilitado y mostró "cómo activarlo". La prueba ejerce justo el camino **sin fuentes principales**, que es el que interesa para los respaldos.

**Flujo probado:** Radio → centro en Santiago centro (−33,4422, −70,6460) → radio de 233 m (17 ha) → *¿Qué hacer aquí?* → Reestructurar → Netear → Mirar desde aquí → Vista dron.

| Paso | Qué pasó | Lectura |
|---|---|---|
| Selección y menú | OK. El radio se fija con dos clics y el menú aparece junto a la selección | — |
| Línea base | OK, y rápida: 1.384 personas, 246 de 60+, 141 con discapacidad (medido); 37,7 °C de superficie y 6 % de copa (modelado) | Los datos de la línea base no dependen de los edificios, por eso salen |
| Ir a la escena | La cámara queda **dentro de la torre de estratos** (el cilindro de colores), que tapa toda la zona | Al ir a la escena, la torre debería bajar de opacidad o apartarse |
| Netear | 20.203 alternativas evaluadas en 1,3 s, pero **"ninguna propuesta interviene techos ni fachadas: no hay recomendada"**. El mapa cayó a 5 fps durante el cálculo | Sin edificios no hay techos ni fachadas que intervenir: **el hueco de datos se convierte en "no hay plan"** |
| Mirar desde aquí (calle) | **Una llanura beige vacía**, con los edificios solo a lo lejos. Verde visible (GVI) 0,0 % | La selección quedó sin edificios |
| Vista dron | La zona seleccionada es un **hueco**: suelo beige con solo las líneas de las calles. Los edificios aparecen únicamente **fuera** del radio | Ver la causa abajo |

**Causa (leída en el código).** La escena de la selección (`sim/neteo/escena_viva.ts:385-415`) tiene una cadena de dos fuentes de edificios:
1. el corte del sector 2050;
2. si falta, `buildings.pmtiles`;
3. si también falta, **nada**: anota "falta" en la cobertura y sigue con cero edificios.

El entorno de la inmersión (`inmersion/entorno.ts:9-10`) sí cae a los edificios de **OpenFreeMap (OSM)**, que el mapa ya tenía cargados. El resultado: el contexto alrededor tiene ciudad y la zona elegida, la más importante, queda vacía.

En el ambiente de Jean, con `buildings.pmtiles`, esto probablemente se ve bien. Pero el mismo hueco aparece en cuatro casos:
- en cualquier lugar fuera de la cobertura de ese archivo, que según el propio código cubre Santiago, Valparaíso y Concepción;
- en una manzana donde Overture no trae huellas;
- si la carga falla;
- en cualquier despliegue donde el archivo no se suba.

**Es el ejemplo exacto de lo que este documento quiere evitar.**

**No se pudo probar:**
- La malla fotorrealista de Google: no hay llave.
- La escena con Overture y las celdas del sector 2050: no están en git.
- BIM e IFC.

Esas partes quedan como [teórico].

---

## 2. Qué significa "correcto" (cuatro capas)

| Capa | Pregunta | Ejemplo de falla |
|---|---|---|
| **Geometría** | ¿Está cada edificio y árbol donde está, con su forma y su altura reales? | Casas bajas junto a torres que Google 2.5D sube 12-18 m (md 17, A §1); huellas simplificadas en zoom bajo (las "cuñas" que ya corrigió `entorno.ts`) |
| **Apariencia** | ¿Se parece a lo real: material, color, ventanas, techo? | Todo gris o todo igual; ventanas que no calzan con los pisos; techo de color inventado |
| **Coherencia** | ¿Calza todo entre sí? | Huecos (lo de §1), objetos flotando o enterrados, edificios duplicados (malla Google y prisma a la vez), costuras en el borde de la selección, el plan apoyado en un techo que no existe |
| **Honestidad** | ¿La escena dice qué es medido y qué es estimado? | Un edificio inventado que se ve igual que uno medido, y sobre el que el optimizador propone FV como si fuera real |

Las tres primeras capas hacen que se vea bien. La cuarta es la que hace que se pueda creer, y es la que conecta con los datos que entrega la escena (§5).

---

## 3. Cómo verificarlo: pruebas concretas

Jean ya tiene la infraestructura para casi todas: `playwright-core`, `scripts/capturas.mjs`, `scripts/r2/*`, la cobertura de `escena_viva` y el raycast de `fotorreal.alturaEn`. Las pruebas van de la más barata a la más cara.

### 3.1 Prueba del hueco (la que habría detectado §1)

En la selección se compara:
- **la fracción construida esperada:** GHSL built-up, o la fracción de techo que ve el satélite;
- **la fracción cubierta por huellas en la escena.**

Si la cobertura es menor que la mitad de lo esperado, hay un hueco: hay que activar el respaldo (§4.1) y avisar.
- **Dato:** GHSL ya se probó en el md 17 (A §1).
- **Costo:** una consulta por selección.

### 3.2 Prueba de alturas con segunda fuente

Para cada edificio se compara su altura con una segunda fuente independiente:
- **Con llave:** `fr.alturaEn(x, z, 'techo')`, el raycast contra la malla de Google.
- **Sin llave:** Google 2.5D o GHSL por celda de 100 m.

Se marcan los **atípicos**: diferencia mayor que max(6 m, 30 %), o altura fuera del rango de la manzana (p10-p90 de sus vecinos). El resultado es un % de edificios con altura confirmada, que va a la cobertura.

### 3.3 Prueba de flotantes y enterrados

Para cada árbol, toldo, panel o edificio se hace un raycast al suelo (o al techo, si va sobre uno). Si la separación es mayor que 0,3 m, el objeto queda mal apoyado y se corrige solo (§4). Se cuenta cuántos se corrigieron.

### 3.4 Prueba de duplicados y costuras

- **Duplicados:** dos geometrías con huellas que se solapan más del 60 %, o la malla fotorrealista y un prisma en el mismo lugar. `fca8908` ya cuida esto último ("nunca ambos superpuestos"): la prueba lo confirma.
- **Costuras:** en el borde de la selección, los edificios de adentro y los de afuera deben venir de la **misma fuente**, o no deben mostrar una diferencia de estilo brusca.

### 3.5 Capturas de referencia en cinco zonas

Se toman capturas fijas, con cámara, hora y fecha fijas, de cinco zonas que cubren los casos difíciles:

| Zona | Por qué |
|---|---|
| Santiago centro (Paris-Londres) | Mezcla de patrimonio, torres y casas |
| Providencia (Nueva Providencia) | Torres altas, copa densa |
| Cerro Navia | Casas bajas, techos livianos, poca copa |
| La Pintana | Datos SINIM malos (md 17): prueba de datos faltantes |
| Lo Barnechea (ladera) | Relieve fuerte: flotantes y enterrados |

Cada captura se compara con la anterior por diferencia de píxeles, para detectar regresiones, y con una **lista de revisión humana** de 8 preguntas:
1. ¿Hay huecos?
2. ¿Hay objetos flotando?
3. ¿Hay duplicados?
4. ¿Las alturas son plausibles?
5. ¿El material calza con el uso?
6. ¿Hay costuras?
7. ¿El plan se ve?
8. ¿Se distingue lo estimado?

Jean ya guarda capturas en `visor/capturas/`: esto las ordena y las convierte en prueba.

### 3.6 Prueba de fuente ausente [teórico]

Se corre la misma selección **simulando el 404** de cada fuente, una por una:
- `buildings.pmtiles`;
- `roads.pmtiles`;
- las celdas del sector 2050;
- la llave de Google;
- las teselas del satélite.

Criterio de aprobación: **la escena nunca queda vacía**, cae al siguiente nivel de §4 y la cobertura dice cuál usó. Esta prueba es la que convierte "funciona en mi máquina" en "funciona en el despliegue". En esta sesión se hizo a mano, sin querer, y falló.

---

## 4. Respaldos: degradar con elegancia, nunca esconder

**Principio.** Cuando un dato falta o sale mal, la escena baja **un nivel de detalle**, no a cero. Todo lo que se muestra sigue el mismo lenguaje visual: **"maqueta de arquitecto con contexto fotografiado"**.
- **Lo medido** lleva su textura real o su material por uso.
- **Lo estimado** se dibuja como volumetría limpia, del mismo color cálido que una maqueta de cartón piedra, con la misma luz y la misma sombra.

Una maqueta bien hecha se ve intencional, no rota. El contraste entre lo medido y lo estimado se lee como diseño, y a la vez dice la verdad.

**Qué no hacer** (todo esto se lee como error):
- borrar el objeto;
- dejarlo transparente o en alambre;
- pintarlo de rojo;
- usar el gris por defecto de MapLibre.

### 4.1 Edificios: escalera de seis niveles

| Nivel | Fuente | Cómo se ve | Confianza |
|---|---|---|---|
| E0 | BIM / IFC (proyecto nuevo) | Geometría y materiales del IFC | medido |
| E1 | Malla fotorrealista de Google, recortada | Foto real | medido |
| E2 | Huella de Overture + altura medida (Overture `height` o pisos) | Material por uso + ventanas por piso + **color de techo tomado del satélite** (§4.3) | medido |
| E3 | Huella de Overture u OSM + altura estimada (Google 2.5D, GHSL o pisos × 2,6 m) | Igual que E2 | estimado |
| E4 | Huella de OSM (OpenFreeMap, ya cargada en el mapa) + altura **por tipología de la manzana**: mediana de los vecinos con altura conocida | Volumetría de maqueta | estimado |
| E5 | **Sin huellas**: masa de manzana generada desde la fracción construida (GHSL o satélite). La manzana se divide en lotes según la tipología del entorno y se levanta cada lote a la altura típica [teórico] | Volumetría de maqueta, un poco más simple | supuesto |

**Correcciones antes de bajar de nivel.** Cada corrección queda anotada en el objeto.

| Problema | Respaldo | Nunca |
|---|---|---|
| Altura atípica o fuentes que no coinciden (§3.2) | Usar la fuente que calza con los vecinos. Si ninguna calza, el percentil 75 de la manzana | Torres fantasma de 40 m sobre casas |
| Huella inválida: se cruza a sí misma o tiene astillas de menos de 2 m² | Repararla (`buffer(0)`). Si es una astilla, unirla al vecino | Descartar en silencio (es lo que hace hoy `a < 2`) |
| Huella duplicada por teselas | Quedarse con la de mayor zoom (ya existe en `entorno.ts`) | — |
| La selección corta un edificio | Mostrarlo **completo**, con la selección como contorno. La física cuenta solo la parte de adentro | Medio edificio |
| Falla el recorte del fotorrealista (hueco en la malla) | Rellenar con un edificio E2-E4 de la misma huella | Agujero en la foto |

**Regla para la física y el optimizador** (la de "el LOD nunca alimenta la física", ver doc 15 §B):
- **E0-E3:** cuentan para todo.
- **E4-E5 sí cuentan para la sombra y el ruido,** porque un hueco es peor que una estimación.
- **E4-E5 no generan candidatos propios:** nada de FV ni techo frío sobre un edificio inventado. Si se quiere, aparecen como "a verificar".

Con esto, lo de §1 habría dado un plan con etiquetas de "estimado", en vez de "no hay recomendada".

### 4.2 Árboles

| Nivel | Fuente | Cómo se ve |
|---|---|---|
| A0 | Catastro municipal (Las Condes: especie, altura, DAP) | Árbol realista por especie (`arbolesRealistas`) |
| A1 | Punto OSM + altura de 7,5 m (md 17) + copa por especie, o genérica | Árbol realista genérico |
| A2 | Sin puntos, pero el NDVI de Sentinel-2 muestra copa [teórico] | **Masa de copas**: árboles genéricos instanciados con la densidad del NDVI en la celda |
| A3 | Nada | No se inventan árboles. Es el único caso donde "no mostrar" es correcto, porque inventar copa cambia la sombra a favor del plan |

Correcciones:
- **Árbol sobre un edificio o en la calzada:** se mueve al punto de vereda más cercano dentro de 8 m. Si no hay vereda, se deja y se marca.
- **Flotando o enterrado:** se ajusta al suelo con el raycast.
- **Copa que atraviesa una fachada:** se reduce la copa, no se borra el árbol.

### 4.3 Texturas y materiales

| Nivel | Fuente | Cómo se ve |
|---|---|---|
| T0 | Foto real (malla de Google) | — |
| T1 | Procedural por **uso de Overture** (`class`: residencial, comercial, educación…), con ventanas por piso calzadas a la altura | Ya existe: `mallaEdificiosPro` |
| T2 | **Color del techo muestreado del satélite** en la huella, como mediana de los píxeles ESRI ya cargados como suelo [teórico] | Barato y muy efectivo: los techos de zinc, teja y hormigón quedan con su color real, aunque la fachada siga siendo procedural |
| T3 | Sin uso conocido: material por **tipología de la manzana** (casas de 1-2 pisos con muro claro y techo a dos aguas; bloques de 3-5 pisos; torres) | Procedural |
| T4 | Nada | El blanco cálido de maqueta con oclusión ambiental. Nunca el gris por defecto |

**Dato nuevo que ayuda:** el Censo 2024 por manzana trae el material del techo (zinc, fonolita, losa; md 17, E §2). Con eso, T3 puede elegir el material de techo **con dato**, sin adivinar.

### 4.4 Suelo, calles y relieve

| Elemento | Respaldo en cadena |
|---|---|
| Suelo | Satélite drapeado → procedural por clase de calle (asfalto, vereda, platabanda) → tono neutro de maqueta |
| Calles | Overture `roads` → OSM de OpenFreeMap (ya cargado) → **derivadas de las manzanas**: el espacio entre manzanas del Censo es calle [teórico] |
| Relieve | Terrarium → plano (ya es así), sin dejar objetos enterrados (§3.3) |

### 4.5 Objetos del plan (toldos, FV, techo frío, árboles nuevos)

- **El techo no tiene altura confiable:** apoyar el objeto en la altura de la malla (raycast). Si no hay malla, usar `altura_m`.
- **El objeto choca con algo:** se desliza a lo largo de la fachada o de la vereda hasta un lugar libre.
- **No cabe en ningún lugar:** se muestra como **ficha flotante** sobre el lote ("+3 árboles, sin lugar en vereda"). **El plan nunca pierde un objeto en silencio**, porque su costo y su efecto ya se contaron.
- **El plan tiene objetos pero ninguno es visible desde el punto elegido:** la inmersión ya lo dice ("el antes y el después se ven iguales"). Además, debería **ofrecer el punto más cercano desde donde sí se ve** [teórico].

### 4.6 Mientras carga

Nunca se muestra una escena a medias. Jean ya resolvió varias piezas:
- espera con tope y velo (`afc0a7c`);
- prismas bajo z13;
- "la malla nítida no vuelve a polígonos" (`fca8908`).

El respaldo de carga es el nivel E4 (las huellas OSM ya cargadas), dibujado de inmediato y reemplazado por E2 o E1 con un fundido.

---

## 5. Lo que la escena entrega como datos

Cada objeto de la escena debería llevar tres campos. Ya existen en parte: `altura_fuente`, `altura_estimada` y la `cobertura` de `escena_viva`.

```ts
nivel: 'E0'|'E1'|…|'E5' | 'A0'…'A3' | 'T0'…'T4'   // qué escalón de §4 se usó
fuente: string                                    // 'overture', 'osm-openfreemap', 'ghsl', 'tipologia-manzana', …
correcciones: string[]                            // 'altura atipica -> p75 manzana', 'arbol movido 3 m a vereda', …
```

Con eso, la escena entrega dos cosas:

1. **Un resumen de fidelidad** en el panel. Por ejemplo: *"Escena: 82 % de los edificios con altura medida, 15 % estimada, 3 % supuesta; 41 árboles de OSM, copa estimada; textura de techo desde el satélite"*. La cobertura de `escena_viva` ya hace esto por fuente; falta hacerlo **por objeto** y con el nivel usado.
2. **Una vista "¿qué es medido?"** [teórico]: un interruptor que tiñe suavemente la escena por confianza (medido, estimado o supuesto), con los mismos tonos de la maqueta y sin rojo. Es la prueba visual de honestidad, y responde la pregunta "¿esto es real?" sin un párrafo.

Y una regla de salida: **todo número que la escena entrega lleva el peor nivel de los objetos que lo producen.** Si la sombra de la vereda usa edificios E4, la cifra de sombra sale como "estimada", aunque el cálculo sea exacto.

---

## 6. Orden sugerido para Jean

1. **Cadena de edificios hasta E4** en `escena_viva.ts`: agregar las huellas de OSM de OpenFreeMap que el mapa ya tiene, con altura por tipología de la manzana. Arregla lo de §1 directamente y es un cambio chico.
2. **Prueba del hueco (§3.1) y prueba de fuente ausente (§3.6)** en Playwright, para que no vuelva a pasar.
3. **Campos `nivel`, `fuente` y `correcciones` por objeto**, más el resumen de fidelidad en el panel (§5).
4. **Color de techo desde el satélite (T2)** y material de techo desde el Censo: es la mayor ganancia visual por esfuerzo cuando no hay Google.
5. **Correcciones de árboles** (§4.2) y **objetos del plan que no caben** (§4.5).
6. **Capturas de referencia de las cinco zonas** (§3.5).
7. **Detalle de interfaz:** al "Ir a la escena", que la torre de estratos baje de opacidad.

## 7. Límites de esta revisión

- **Sin llave de Google:** no se vio el camino fotorrealista, que es el de mejor calidad.
- **Datos fuera de git:** sin `buildings.pmtiles`, `roads.pmtiles` ni las celdas del sector 2050. El hueco de §1 se debe a eso, y en el equipo de Jean puede no aparecer. El riesgo de despliegue sí es real.
- **Los 5 fps durante "Netear"** se midieron en esta máquina, con el visor en modo dev. No es una medición de rendimiento.
