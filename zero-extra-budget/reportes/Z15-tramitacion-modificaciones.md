# Z15 — Normativa y tramitación de modificaciones de proyecto en Chile

**Agente Z15** · Proyecto Zero Extra Budget (NETEO) · Consulta: 2026-12-05 · Versión 2.0 (ronda 2, con Croma)

Entregables: este informe, `data/modification_permits_cl.json` (79 registros, con reglas de decisión, constantes y el bloque `verificacion_croma`) y `data/modification_permits_cl.csv` (35 columnas). Respaldos de la versión 1: `*.v1.*`. Auxiliares en `scratch/Z15/`: textos vigentes de la LGUC, la OGUC, las leyes 21.718, 21.826, 21.442, 17.336, 17.288 y 20.071; DDU 531, 542, 546, 555; `build_dataset.py` (v1); `build_dataset_r2.py` (v2); `r2/` (notas de la ronda 2, texto del DS 68/2026 y del DS 10/2025 desde Croma, art. 1 de la Ley 21.718, documento de la Cámara sobre el boletín 15.254-14); `registro_pruebas.md`.

Convención: "verificado" significa que leí el texto oficial vigente (BCN, versión indicada) o la circular en PDF. Desde la ronda 2 existe además "verificado con Croma": contrastado el 2026-12-05 con Contraloría, Ley Chile, Poder Judicial o Tribunal Constitucional a través de Croma. Lo que tomé de sitios privados o de una tesis va marcado como C. Las interpretaciones mías van marcadas como "inferencia".

---

## Cambios en la ronda 2 (con Croma)

Croma estaba disponible (`mcp_list_tools` con `server_name: croma`). Resultado: 45 de 79 registros quedan con `verificado_croma = true` (16 con alcance total, 29 parcial y DA-01 `false` pero con evidencia parcial); 34 siguen en `false`.

**Confirmado**

- Los cuatro dictámenes de la versión 1 existen y dicen lo que citaba, leídos en contraloria.cl a través de Croma (los tres primeros íntegros; OF77798/2026 salvo los últimos 1.752 caracteres, que la salida de Croma truncó): E552568/2024, 32.882/2019, 29.101/2006 y OF77798/2026. Reemplazo los espejos (Folium, BuscadorConstitucional) por la URL oficial `https://www.contraloria.cl/pdfbuscador/dictamenes/<ID>/html`.
- Ley 21.826 art. 1 n.6 a n.8 (25 días hábiles; 15 con revisor; 50 y 30 si la carga de ocupación es de 1.000 o más; 15 para obras menores; admisibilidad en 5 días hábiles; reclamo en 30 días; SEREMI en 40 días hábiles; rebaja de 50% de los derechos) y sus tres artículos transitorios: vigencia desde la publicación (2026-06-24) y solo para solicitudes y reclamos posteriores.
- Ley 21.718 art. 1: LGUC 18 (responsabilidad del arquitecto y del calculista), 116 inc. 1 y 9 (lista de normas urbanísticas), 116 bis (revisor solidario, no supervisa cálculo), 116 bis A (revisor de cálculo solidario) y art. 20 (prescripción de 1 año).
- DS 10/2025 (norm_id 1221690): OGUC 1.6.3 a 1.6.12 y 5.1.4 n.3; la declaración jurada de inicio rige 3 años (1.6.7); modificar después de archivada exige repetir el procedimiento (1.6.8); si deja de ser apta no se sigue sin permiso (1.6.9).
- OGUC 5.1.18 inc. 2 (tope de 5% de aumento de superficie con las normas del permiso), citado textual en el dictamen E268358/2022.
- OGUC 2.6.3 incs. 20 a 23 (azotea: 25%, 3,5 m, 2 m para paneles, mitad de la baranda, baranda de 1,5 m con 80% de transparencia), citados textual en los dictámenes E191273/2022 y E327513/2023.
- Ley 21.442 art. 14 n.14 y n.15, art. 15 inc. 4 y art. 26 (textos leídos).
- No existe ningún requerimiento ni sentencia del Tribunal Constitucional contra el DS 68/2026 (3 consultas a `tc_cl_rulings_search`). El control que sí hubo fue la toma de razón de la Contraloría con alcances (Dictamen OF186904/2026, 2026-10-01).

**Corregido**

1. **DS 68/2026 no solo "ajusta el IMIV".** La versión 1 decía eso. El decreto (DO 44.564-B, 2026-10-02) cambia además la densidad (OGUC 2.1.22: de 4 a 2,8 habitantes por vivienda; 1,4 cerca de metro, tren o teleférico), los estacionamientos (2.4.1: rebaja de hasta la mitad), los conjuntos armónicos (2.6.4 a 2.6.9 y 2.6.19), los estudios de riesgo (2.1.17), la recepción simultánea estatal (5.1.1) y trae un artículo transitorio que reabre la modificación de permisos sin recepción (nuevo registro OC-14).
2. **Ley 21.442, cuadro del art. 15.** La versión 1 decía que un proyecto de ley (boletín 15.254-14) "busca precisar" la ambigüedad. Ese proyecto ya es la Ley 21.508 (DO 2022-11-10). Su resumen oficial en BCN confirma el cuadro: alteraciones de bienes comunes en mayoría absoluta; ampliaciones, alteraciones de unidades y construcciones en bienes comunes en mayoría reforzada (66%). El cuadro sigue siendo imagen en BCN y en Croma, así que el contenido se verificó por el resumen y por el documento de la Cámara. Lo que no se armonizó es el texto del art. 14 n.15, que todavía junta "construcciones, alteraciones y cambios de destino".
3. **Dictamen OF77798/2026**: en la versión 1 solo había leído el título. Ya lo leí: el art. 166 LGUC (ampliaciones hasta 520 UF) se aplica con el permiso de obra menor simplificado del 5.1.4 n.2 A; superficie original más ampliaciones hasta 140 m2; no se exige el adosamiento del 2.6.2; la DOM certifica la tasación. Es el registro nuevo EE-17.
4. **Dictamen 29.101/2006**: se confirma la cita de la versión 1, pero conviene precisar el alcance. Trata de un campamento minero de contenedores que son recintos habitables (Sierra Gorda); aplicarlo a pérgolas u otros elementos livianos es una analogía, no una regla general (EE-03).
5. **Revisor de cálculo**: la versión 1 presentaba la responsabilidad solidaria solo para el revisor independiente. El art. 1 n.9 de la Ley 21.718 también la aplica al revisor de cálculo (LGUC 116 bis A inc. 3) y el revisor independiente no supervisa el cálculo estructural (116 bis inc. 2).

**Agregado**

- Registros nuevos (9): OC-14 (ventana transitoria del DS 68, tope de 20% y 2 años), OC-15 (modificar permisos que infringen una norma y no fueron invalidados), OC-16 (invalidación de una modificación o recepción ya aprobada), OC-17 (no hay silencio positivo si la DOM rechazó), NU-11 (sombras y elementos sobre la altura), CP-06 (Ley Valentín), EE-17 (ampliación de vivienda de hasta 520 UF), DA-02 (obra de autor), PA-05 (obra fuera de zona típica).
- Dictámenes nuevos: E268358/2022 (la modificación de un permiso no tiene que ajustarse a los elementos sustantivos del anteproyecto; caducidad solo por el 1.4.17), OF186904/2026, D154/2026 (extiende la doctrina de E552568 a permisos otorgados según la DDU 478 en condominios tipo B), E191273/2022 y E327513/2023 (azoteas y sombras), más los asuntos de E92705/2025, E357182/2023, E20761/2025 y 3.272/2020.
- Jurisprudencia: CS Rol 14063-2024 (el arquitecto patrocinante no es interesado en la invalidación del art. 53 Ley 19.880); CS Rol 14895-2025 (no hay silencio positivo si la DOM rechazó expresamente); CS Rol 251020-2023 (derecho moral de integridad: indemnización por alterar un memorial); TC Rol 17051-2026 (LGUC art. 20, multa de hasta 20% del presupuesto).
- Ley 21.842 ("Ley Valentín", 2026-09-23): el reglamento de copropiedad no puede prohibir mallas ni limitadores de ventanas; obligación exigible desde 2028-09-23.
- Campos nuevos del dataset: `verificado_croma`, `croma_alcance`, `croma_verificacion`, `url_oficial`; bloque `verificacion_croma`; constantes `ds68_2026`, `ley_21826`; reglas D11 a D13.

**Sin resolver con Croma**

- La LGUC (DFL 458), la OGUC (DS 47/1992), la Ley 17.336, la Ley 17.288 y la Ley 20.071 no están en la copia de Croma (consultas por tipo y número: 0 resultados). Siguen en BCN. Lo que la OGUC dice en cada artículo solo se pudo contrastar donde un dictamen, el DS 10 o el DS 68 lo citan.
- Ninguna de las 5 primeras sentencias (de 17 resultados) que devuelve `pjud_supreme_court_rulings_search` aplica el art. 71 G de la Ley 17.336; no revisé las otras 12.
- Plazo y derechos del cambio de destino, plazo de la SEREMI para ICH y ZCH, honorarios de revisores y valores de la tabla de costos unitarios 4T 2026: no hay fuente oficial en Croma.
- El contenido del artículo transitorio del DS 33/2024 que el Decreto 2/2026 amplía (de 18 a 30 meses) no se leyó.

---

## 1. Resumen ejecutivo

1. **Regla general (LGUC art. 116, texto de la Ley 21.718):** construir, reconstruir, reparar, alterar, ampliar y demoler requiere permiso de la DOM, a solicitud del propietario. La Ordenanza (OGUC) fija las excepciones sin permiso y las "técnicas habilitantes alternativas" (declaración jurada), que no pueden ser más gravosas que el permiso.
2. **Desde el 2026-04-25 hay un tercer carril, la declaración jurada de inicio de obras (DS 10/2025, DDU 542).** Incluye alteraciones, reparaciones y reconstrucciones de edificios existentes que no sean patrimoniales. La DOM archiva sin revisar antes y cobra 0,75% del presupuesto. Es obligatoria cuando corresponde: la DOM no puede dar permiso en esos casos. Cambia la ruta por defecto para cualquier cambio estructural en edificios existentes.
3. **Modificar un proyecto con permiso y sin recepción** es una "modificación de proyecto" (OGUC 5.1.17). Cuesta 0,75% del presupuesto prorrateado por la superficie cuya estructura cambia, más 1,5% sobre la superficie que aumenta. Rige el plazo del art. 118 LGUC: **25 días hábiles (15 con revisor independiente)** desde la Ley 21.826 (2026-06-24). Plazo real observado: 147 a 225 días.
4. **Sin cambio normativo, la modificación no tiene tope de aumento de superficie** (DDU 531). Si cambió el PRC o la OGUC, puede acogerse a la norma nueva o mantener la antigua con un tope acumulado de **5%** de aumento (OGUC 5.1.18). **Novedad del DS 68/2026 (2026-10-02):** los permisos otorgados antes de su vigencia y sin recepción pueden acogerse a las normas nuevas con una modificación de proyecto, con un aumento de hasta **20%**, dentro de 2 años (OC-14).
5. **Qué no requiere permiso en un edificio recibido (OGUC 5.1.2):** mantención; obras no estructurales interiores o de fachada que no amplíen superficie ni cambien carga de ocupación o destino (con expediente de archivo, salvo vivienda); elementos exteriores sobrepuestos sin cimientos (DDU 546 incluye pérgolas con cubierta liviana); paneles solares; jardinería y paisajismo en predio privado. **La OGUC no menciona techos verdes ni fachadas verdes**: su trámite depende de si tocan la estructura (inferencia, ver EE-06 y EE-07).
6. **La OGUC admite expresamente vegetación, jardineras, terrazas y paneles solares en la azotea del último piso** (art. 2.6.3): paneles hasta 2 m; vegetación y jardineras sin pasar la mitad de la altura de la baranda; equipos hasta 25% de la azotea y 3,5 m; baranda máxima 1,5 m con 80% de transparencia.
7. **Quién firma:** propietario y arquitecto firman la solicitud; calculista y revisor de cálculo si cambia la estructura; revisor independiente obligatorio en edificios de uso público (más de 100 personas de carga de ocupación) y voluntario en el resto; ITO obligatorio en uso público.
8. **Derechos de autor (Ley 17.336 art. 71 G):** el arquitecto no puede impedir las modificaciones que decida el propietario; solo puede oponerse a que se mencione su nombre. El derecho moral de integridad (art. 14 n.2) limita las deformaciones, según una tesis (C).
9. **Copropiedad (Ley 21.442):** fachadas, muros exteriores y techumbres son bienes comunes. Alteraciones: mayoría absoluta de derechos. Construcciones en bienes comunes: 66% con notario. El texto tiene una ambigüedad entre el art. 14 n.15 y el cuadro del art. 15 (la Ley 21.508 de 2022 corrigió el cuadro, no el art. 14); recomiendo usar 66% cuando hay obra construida. **Ley 21.842 (2026-09-23):** el reglamento no puede prohibir mallas ni limitadores de ventanas (CP-06).
10. **Patrimonio:** Monumento Histórico y Zona Típica requieren autorización previa del CMN (sin costo; 60 días en zona típica; vía abreviada de 15 días hábiles para conservación). ICH y ZCH requieren autorización de la SEREMI (LGUC 60 bis). Las capas MINVU y CMN responden por API sin clave.
11. **Dato clave para el software:** el PRC de MINVU geoide entrega zona y uso permitido o prohibido, pero **no alturas, coeficientes ni rasantes**. Esos números hay que sacarlos del Certificado de Informaciones Previas (CIP).

---

## 2. Hallazgos principales

### 2.1 Mapa legal de las cinco etapas

| Etapa | Qué se puede cambiar | Trámite | Plazo legal | Costo | Registros |
|---|---|---|---|---|---|
| Anteproyecto aprobado | Todo el diseño, mientras no supere las normas consideradas | Ninguno propio; se ingresa el permiso dentro de la vigencia (180 días; 1 año en casos grandes) | DOM: 15 días | Sin tarifa en art. 130 | AP-01, AP-02 |
| Permiso en trámite | Lo que responda al acta de observaciones | Se subsana en el mismo expediente | 60 días corridos para subsanar; 25 días hábiles DOM | Derecho del permiso: 1,5% obra nueva/ampliación | PT-01, PT-02 |
| Obra en construcción (permiso sin recepción) | Cualquier variante, alteración o cambio | Modificación de proyecto (5.1.17); variaciones menores con la recepción (5.2.8) | 25 días hábiles (15 con revisor) | 0,75% prorrateado + 1,5% sobre superficie nueva; -30% con revisor | OC-01 a OC-13 |
| Recepción final | Documentos as-built, variaciones menores | Recepción definitiva con declaración de cambios | Art. 118 (25/15 días hábiles) | 1 cuota de ahorro por certificado | RF-01 a RF-03 |
| Edificio existente (con recepción) | Ver tabla 2.2 | Sin trámite, expediente, declaración jurada, obra menor, permiso o cambio de destino | Según carril | Según carril | EE-01 a EE-16 |

### 2.2 Clasificación de cambios en un edificio existente (OGUC vigente al 2026-12-05)

Definiciones verificadas (OGUC art. 1.1.2): **alteración** es toda supresión o adición que afecta un elemento de estructura o de las fachadas, más restauración, rehabilitación y remodelación; **reparación** es renovar parte de un elemento de estructura (cimientos, muro soportante, pilar o **cambio de techumbre**); **ampliación** es aumento de superficie después de la recepción; **obra menor** es una obra interior o de fachada que no altera la estructura pero cambia la carga de ocupación o el destino, o una ampliación de hasta **100 m² acumulados**; **mantención** es cambiar hojas de puertas y ventanas, estucos, pavimentos, cielos, cubiertas y canales de aguas lluvia, pintura y cañerías.

| Cambio | Carril | Registro |
|---|---|---|
| Pintura, cambio de hojas de ventanas, reparación de canales | Sin trámite | EE-01 |
| Tabiques no soportantes, revestimiento de fachada, vanos sin tocar muro portante; sin cambiar superficie, carga ni destino | Sin permiso; expediente a la DOM al terminar (viviendas exentas) | EE-02, EE-08 |
| Pérgola, parrón, toldo, estructura liviana sobrepuesta sin cimientos | Sin trámite | EE-03 |
| Paneles solares térmicos o fotovoltaicos | Sin permiso; fotovoltaica con expediente (planos, respuesta de la distribuidora, comunicación a la SEC) | EE-04 |
| Jardinería, praderas, riego en suelo privado | Sin permiso | EE-05 |
| Techo verde liviano sin tocar estructura (inferencia) | 5.1.2 n.1 con expediente | EE-06 caso A |
| Techo verde que sobrecarga o reemplaza techumbre (inferencia) | Declaración jurada de inicio de obras (alteración/reparación), con calculista | EE-06 caso B |
| Fachada verde o muro vivo anclado (inferencia) | 5.1.2 n.1 o n.2; declaración jurada si toca estructura | EE-07 |
| Abrir muros portantes, reforzar, cambiar techumbre | Declaración jurada de inicio de obras (0,75%) | EE-09 |
| Lo anterior en ICH, ZCH, Monumento o Zona Típica | Permiso + autorización SEREMI o CMN | EE-10, PA-01 a PA-03 |
| Cambia la carga de ocupación o la actividad sin ampliar | Permiso de obra menor (15 días hábiles; 1%) | EE-16 |
| Ampliar hasta 100 m² acumulados | Permiso de obra menor (15 días hábiles; 1,5%) | EE-11 |
| Ampliar más de 100 m² | Permiso de edificación (25/15 días hábiles; 1,5%) | EE-12 |
| Ampliar un edificio con permiso pero sin recepción | Modificación de proyecto | EE-13 |
| Cambio de destino | Autorización de cambio de destino (30 días según OGUC; por confirmar) | EE-14 |
| Demolición parcial o total | Declaración jurada (no patrimonial) o permiso (0,5%) | EE-15 |

**Por qué el carril de declaración jurada importa:** la DDU 542 (2026-04-24) dice que la declaración "es obligatoria para las obras que se detallan en la OGUC, no es una opción", que los requisitos de emplazamiento se refieren a la obra y no al predio completo, y que no procede si hay cesión de suelo o áreas afectas a utilidad pública. Los plazos y la admisibilidad del art. 118 no se aplican (DDU 555, tabla 3).

### 2.3 Qué pasa con cada tipo de modificación de proyecto (obra con permiso)

- **Sin cambio de normas desde el permiso** (OC-02): se evalúa con la norma vigente al ingreso; no hay tope de aumento de superficie (DDU 531, n.6 a).
- **Con cambio de normas** (OC-03): opción A, acogerse a la nueva norma para la parte modificada; opción B, mantener la norma antigua si el aumento acumulado de superficie es **de hasta 5%** y no hay destinos hoy no admitidos (OGUC 5.1.18; DDU 328 y 531). El 5% se calcula sobre la superficie del permiso original o de la última modificación aprobada antes del cambio normativo.
- **Variaciones menores** (OC-04): detalles constructivos, instalaciones o terminaciones se aprueban junto con la recepción. Sustituir el material estructural no es una variación menor (OC-05).
- **Obras habilitadas con declaración jurada** (OC-12): se repite el mismo procedimiento con los antecedentes de 5.1.17; si el proyecto deja de ser apto para declaración, se debe obtener permiso antes de seguir (OGUC 1.6.9).
- **Contraloría** (todos verificados en contraloria.cl a través de Croma, 2026-12-05):
  - Dictamen **E552568/2024** ([oficial](https://www.contraloria.cl/pdfbuscador/dictamenes/E552568N24/html), 2024-10-15, genera jurisprudencia): en permisos vigentes no invalidados que infringen la norma, solo se aceptan modificaciones que bajen máximos (altura) o suban mínimos; no las que los amplíen. La norma incumplida en el permiso original funciona como techo. Lo aplican E92705/2025 y D154/2026.
  - Dictamen **D154/2026** ([oficial](https://www.contraloria.cl/pdfbuscador/dictamenes/D154N26/html), 2026-03-23): extiende ese criterio a permisos otorgados según la DDU 478 en condominios tipo B (rasantes y distanciamientos del 2.6.3 sí son exigibles a edificaciones aisladas en sitios de condominio tipo B); esos proyectos pueden acogerse a copropiedad si se ajustan al permiso o a la modificación autorizada.
  - Dictamen **E268358/2022** ([oficial](https://www.contraloria.cl/pdfbuscador/dictamenes/E268358N22/html), 2022-10-19, confirmado por E302280/2023): la modificación de un permiso solo debe cumplir el 5.1.18 (5% de superficie, destinos admitidos); no tiene que ajustarse a los elementos sustantivos del anteproyecto (destinos y volumetría general; OGUC 1.4.7). La caducidad del permiso solo se configura por el 1.4.17 (3 años sin trazados y excavaciones, o paralizadas 3 años).
  - Dictamen **OF186904/2026** ([oficial](https://www.contraloria.cl/pdfbuscador/dictamenes/OF186904N26/html), 2026-10-01): toma de razón del DS 68/2026 con alcances. MINVU debió retirar el decreto, eliminar su cambio al 5.1.18 y reemplazarlo por un transitorio (20% y 2 años).
  - Dictamen **32.882/2019** ([oficial](https://www.contraloria.cl/pdfbuscador/dictamenes/032882N19/html), 2019-12-23): pasado el plazo de dos años para invalidar (Ley 19.880 art. 53), la DOM examina la modificación con las normas urbanísticas válidamente aplicables (Vitacura, permiso 115/2014, "predio remanente aislado").
  - Dictámenes **E191273/2022** y **E327513/2023** ([oficial](https://www.contraloria.cl/pdfbuscador/dictamenes/E191273N22/html)): avalan la DDU 456 sobre azoteas (OGUC 2.6.3 incs. 20-23). Ejemplo de la Contraloría: terrazas, piscinas, vegetación y jardineras pueden ocupar 85% de la azotea si equipos y construcciones ocupan 15%. La sombra del volumen de la edificación incluye los elementos sobre la altura máxima.
  - Dictamen **29.101/2006** ([oficial](https://www.contraloria.cl/pdfbuscador/dictamenes/029101N06/html), citado por la DDU 546): un campamento de contenedores con recintos habitables no se exime de permiso por LGUC 116 inc. 3 ni por OGUC 5.1.2 n.2.
  - Dictamen **OF77798/2026** ([oficial](https://www.contraloria.cl/pdfbuscador/dictamenes/OF77798N26/html), 2026-04-22): el art. 166 LGUC y el 5.1.4 n.2 A de la OGUC valen para ampliaciones de viviendas de hasta 520 UF de tasación (tope de 140 m2 totales; la DOM certifica la tasación; no se exige el adosamiento del 2.6.2).
- **Poder Judicial** (Corte Suprema, ids de Croma entre paréntesis): Rol 14063-2024 (7927081; el arquitecto patrocinante no es "interesado" y la invalidación de una modificación y recepción sin audiencia del propietario es ilegal); Rol 14895-2025 (7831323; sin silencio positivo si la DOM rechazó expresamente la modificación del permiso 120/2015 de Estación Central); Rol 251020-2023 (7648139; derecho moral sobre un memorial).

### 2.4 Normas urbanísticas que un cambio no puede alterar sin nuevo permiso

La ley las define (LGUC art. 116 inc. 9, texto Ley 21.718): usos de suelo, cesiones, sistemas de agrupamiento, coeficientes de constructibilidad y de ocupación, superficie y frente predial mínimos, alturas máximas, adosamientos, distanciamientos, antejardines, ochavos, rasantes, densidades, estacionamientos, franjas de utilidad pública y áreas de riesgo o protección. La DOM solo verifica las normas urbanísticas; el resto lo certifican los profesionales bajo su responsabilidad.

Cómo afectan las intervenciones de NETEO (reglas verificadas):

| Intervención | Norma que se activa | Regla verificada |
|---|---|---|
| Cerrar terraza, invernadero, ático | Constructibilidad (OGUC 5.1.11) | Cuenta 100% si es techada y cerrada; 50% si es techada y abierta con profundidad no mayor al frente abierto; no cuentan jardineras exteriores ni cubiertas en volado por 2 lados convergentes ni espacios abiertos comunes de primer piso |
| Techo verde, terraza en azotea | Altura y azotea (2.6.3) | Resto de la azotea puede ser terraza, piscina, vegetación y jardineras mientras no pasen la mitad de la altura de las barandas; baranda máx. 1,5 m con 80% de transparencia |
| Paneles solares | Altura y distanciamiento (2.6.3) | Hasta 2 m sobre la azotea; instalaciones que pasen 2 m cuentan como fachada sin vano |
| Equipos, pérgolas, quinchos | Altura | Pueden sobrepasar la altura máxima si están en el proyecto aprobado, cumplen rasantes, ocupan hasta 25% de la azotea y hasta 3,5 m |
| Muro vivo, aislación exterior, jardineras | Distanciamientos y rasantes (2.6.3) | El distanciamiento no cuenta aleros, vigas, jardineras ni marquesinas; hasta 3,5 m: 3,0 m con vano o 1,4 m sin vano; 3,5-7 m: 3,0 m o 2,5 m; sobre 7 m: 4,0 m |
| Reducir estacionamientos | Estacionamientos (2.4.1) | Mínimo fijado por el PRC; ampliaciones cumplen por lo que amplían; alteraciones solo si cambian el destino. **DS 68/2026:** vivienda o equipamiento clase servicio a 600 m o menos de metro, tren o teleférico, o junto a vías expresas (200 m a cada lado) o troncales (100 m a cada lado), pueden rebajar hasta la mitad la dotación del PRC; se excluyen los condominios de vivienda de interés público (Ley 21.442 art. 60) |
| Podio o subterráneo permeable | Ocupación (2.6.3) | Primer subterráneo hasta 70% del predio salvo que el IPT permita más |
| Cambiar número de viviendas | Densidad y aportes | Densidad máxima del PRC; aportes al espacio público antes de la recepción (LGUC 179). **DS 68/2026 (OGUC 2.1.22):** el coeficiente de habitantes por vivienda baja de 4 a 2,8 (1,4 cerca de transporte masivo); con la misma densidad en habitantes por hectárea caben hasta 43% más viviendas (4/2,8, cálculo propio) |
| Techo y terraza con aguas lluvia | OGUC 4.1.16 | En edificios de 3 o más pisos las aguas de cubiertas y terrazas se canalizan hasta el nivel del terreno |
| Envolvente térmica | OGUC 4.1.10 | Uso residencial, educación y salud deben cumplir transmitancia, condensación e infiltración en permiso y recepción |

**Vacío normativo comprobado:** busqué en el texto vigente de la OGUC términos como vegetal, jardín, invernadero, panel y cubierta; no existe regulación específica de techos verdes ni fachadas verdes. Solo hay las menciones de la azotea (2.6.3), jardinería (5.1.2 n.8) y jardineras (5.1.11, 2.6.3).

**Plan Regulador Comunal:** puede exigir más que la OGUC (por ejemplo transparencia de cierros, antejardín, arborización). La LGUC 28 ter permite planos de detalle con características arquitectónicas obligatorias en sectores vinculados a monumentos, ICH o ZCH.

### 2.5 Responsables y firmas

| Rol | Cuándo | Qué firma o certifica | Base |
|---|---|---|---|
| Propietario | Siempre | Solicitud y planos; declaración de dominio; nuevo propietario firma en 15 días | LGUC 116; OGUC 1.2.2, 5.1.20 |
| Arquitecto | Siempre | Planos, especificaciones, lista de modificaciones, informe de recepción, expediente 5.1.2; responde civilmente | LGUC 18; OGUC 5.1.17 |
| Calculista | Si cambia la estructura | Memoria y planos de estructura modificados | OGUC 5.1.7, 5.1.17 n.11 |
| Revisor independiente | Obligatorio en uso público; voluntario en el resto | Informe favorable; reduce plazos y derechos; **solidariamente responsable** con el arquitecto (Ley 21.718) | LGUC 116 bis; OGUC 1.4.16 |
| Revisor de cálculo | Uso público, conjuntos de 3+ pisos, oficinas de 3+ pisos, edificios de emergencia, norma extranjera | Visa el cálculo modificado | LGUC 116 bis A; OGUC 5.1.25 |
| ITO | Uso público y casos de la OGUC | Informe de conformidad con el permiso y sus modificaciones | LGUC 143 |
| Constructor | Siempre | Libro de Obras; control de calidad | LGUC 143; OGUC 1.2.7 |
| DOM | Siempre | Resuelve permisos; archiva declaraciones; fiscaliza | LGUC 116-118 |

**Discrepancia detectada:** la OGUC 1.2.5 todavía dice responsabilidad "subsidiaria" del revisor independiente y la 1.4.10 todavía fija 30 días corridos; la LGUC (modificada por Leyes 21.718 y 21.826) dice solidaria y 25 días hábiles. Asumo que prevalece la ley (inferencia por jerarquía normativa; la DDU 555 aplica el art. 118 de la ley).

### 2.6 Derechos de autor del arquitecto (Ley 17.336)

- Los proyectos, bocetos y maquetas arquitectónicas están protegidos (art. 3 n.9).
- **Art. 71 G:** "En las obras de arquitectura, el autor no podrá impedir la introducción de modificaciones que el propietario decida realizar, pero podrá oponerse a la mención de su nombre como autor del proyecto." Es una norma especial que excepciona el derecho moral de oponerse a modificaciones (art. 14 n.2).
- **Límite:** una tesis de magíster de la U. de Chile (2016, C) sostiene que la excepción no es absoluta frente al derecho moral de integridad, que impide deformaciones o mutilaciones (art. 14 n.2; irrenunciable por art. 16). Es una cuestión de hecho. No encontré sentencias que apliquen el art. 71 G (ronda 2: tampoco entre las 5 primeras de las 17 sentencias de la Corte Suprema que devuelve `pjud_supreme_court_rulings_search` para "derecho de autor arquitecto obra modificación"; no revisé las otras 12). El único precedente cercano es la **CS Rol 251020-2023** (2025-01-21, [Peralta con Municipalidad de Maipú](https://www.pjud.cl/), id Croma 7648139): el autor de un memorial ganado en un concurso de arquitectura obtuvo $10.000.000 por daño moral porque la municipalidad cambió el color, eliminó los desniveles, quitó las placas y agregó láminas de acero sin su consentimiento. La Corte aplicó el art. 14 n.2 (oponerse a toda deformación, mutilación o modificación sin consentimiento previo y expreso; no cuentan los trabajos de conservación o restauración) y lo trató como obra escultórica (art. 3 n.12); además el contrato prohibía modificarla. Inferencia: el art. 71 G protege al propietario de un edificio, pero los elementos escultóricos o artísticos del proyecto (murales, esculturas, memoriales) siguen bajo el derecho moral; hay que pedir el consentimiento del autor (registro DA-02).
- **Para NETEO:** modificar el edificio del propietario no requiere consentimiento del arquitecto. Reutilizar los planos para otro edificio sí requiere autorización (art. 20). Conviene registrar la autoría en el modelo y advertir sobre la mención del nombre.

### 2.7 Ley 21.718 y cambios posteriores (resumen para el software)

| Fecha | Norma | Efecto |
|---|---|---|
| 2024-11-29 | Ley 21.718 (publicación) | Nuevo art. 116 (técnicas habilitantes), 116 bis (revisor solidario), 118, 118 bis a quáter (reclamos), 119 bis, 144 bis, 145, 146; art. 20 prescribe en 1 año si no requería permiso |
| ~2025-01-14 | Ley 21.718 (vigencia general, 45 días) | Cambios generales |
| 2025-05-30 | Ley 21.718 arts. 116 bis C, 118, 118 bis-quáter | Plazo de 30 días corridos (60 si carga >= 1.000; mitad con revisor); silencio negativo; reclamo SEREMI (DDU 525) |
| 2026-02-23 | DS 10/2025 (publicación) | Capítulo 1.6 de la OGUC (declaraciones juradas) |
| 2026-03-16 | Decreto 2/2026 | Cambia "dieciocho" por "treinta" en el transitorio del DS 33/2024 sobre caducidad de permisos (texto del transitorio no leído) |
| 2026-04-25 | DS 10/2025 (vigencia) y DDU 542 | Declaración jurada de inicio de obras, de término, de obras auxiliares; nuevos arts. 119 bis, 144 bis, 145, 146 |
| 2026-05-29 | DDU 546 | Pérgolas autosoportantes sin cimientos no requieren permiso ni declaración |
| 2026-06-24 | Ley 21.826 y DDU 555 | 25 días hábiles (15 con revisor; 50/30 si carga >= 1.000; 15 obras menores); examen de admisibilidad en 5 días hábiles; la recepción queda sujeta al art. 118; reclamo SEREMI resuelto en 40 días hábiles |
| 2026-09-23 | Ley 21.842 ("Ley Valentín") | Modifica la Ley 21.442: seguridad contra caídas; obligación exigible desde 2028-09-23 |
| 2026-10-01 / 2026-10-02 | DS 68/2026 (toma de razón con alcances: Dictamen OF186904/2026; DO 44.564-B) | Modifica OGUC 1.5.1 (IMIV), 2.1.17, 2.1.22 (densidad), 2.4.1 (estacionamientos), 2.6.4 a 2.6.9, 2.6.19, 5.1.1, 7.2.1 y 7.2.3; transitorio para permisos sin recepción: 20% y 2 años (texto leído vía Croma) |

**Plazos reales:** el promedio de tramitación fue 147 días en el primer semestre de 2026 frente a 322 en el mismo período de 2025 (GPS Property, C); atribuido a menos solicitudes. Colliers 2025: anteproyecto 148 días, permiso 225, recepción 95. El plazo legal está lejos del real.

### 2.8 Copropiedad (Ley 21.442)

| Cambio | Quórum y trámite | Fuente |
|---|---|---|
| Alteraciones a bienes comunes (fachada, muros exteriores, techumbre son bienes comunes) | Asamblea extraordinaria, mayoría absoluta de derechos | Art. 2 n.3 a), 14 n.15, 15 cuadro n.2 h) |
| Construcciones en bienes comunes y cambios de destino de esos bienes | 66% de derechos; asiste notario | Art. 15 cuadro n.3 h) |
| Obras de alteración o ampliación de unidades o del condominio | 66%; no se exige asamblea extraordinaria si el reglamento regula la obra y no afecta derechos comunes | Art. 14 n.14; art. 15 inc. 4 |
| Obra en bien común con uso y goce exclusivo (terrazas, azoteas) | Asamblea extraordinaria + permiso DOM | Art. 29 |
| Gasto extraordinario sobre 6 cuotas de gastos comunes en 12 meses | Asamblea extraordinaria | Art. 14 n.7 |
| Obras que afecten ventilación, gas, ascensores | Acuerdo de asamblea, ejecutor autorizado y permiso DOM | Art. 26 |
| Ampliaciones que cambian superficies | Modificar reglamento; DOM 30 días corridos | Arts. 26, 48, 52, 53 |

**Ambigüedad:** el art. 14 n.15 menciona "construcciones, alteraciones y cambios de destino" en una sola materia, mientras el cuadro del art. 15 pone "alteraciones" en mayoría absoluta y "construcciones" en 66%. Lo leí en las imágenes del cuadro del texto de BCN. **Ronda 2:** el cuadro viene vacío también en Croma (imagen), pero el resumen oficial de BCN de la Ley 21.508 (2022-11-10, el antiguo boletín 15.254-14) confirma que esa ley agregó "alteraciones de los bienes comunes" a la mayoría absoluta y llevó a mayoría reforzada las ampliaciones, las alteraciones de unidades y las construcciones en bienes comunes; el documento de la Cámara muestra el cuadro antes y después. El art. 14 n.15 quedó sin cambios. Criterio conservador: 66% si hay obra construida (paneles, techo verde, estructura de fachada). Verifiqué además el art. 15 inc. 4 (no se exige asamblea extraordinaria para obras de alteración o ampliación de unidades de dominio exclusivo si el reglamento las regula y no afectan derechos en bienes comunes) y el art. 26 (obras que afecten ventilación o gas: acuerdo de asamblea, ejecutor autorizado y permiso DOM).

### 2.9 Patrimonio

| Condición | Autoridad | Trámite | Plazo | Costo |
|---|---|---|---|---|
| Monumento Histórico (Ley 17.288 art. 11 y 12) | CMN | Autorización previa para conservar, reparar, restaurar, transformar y construir alrededor | Por sesión del CMN; vía abreviada 15 días hábiles para conservación de fachadas y cubiertas sin alcance estructural | Sin costo; infracción 5-200 UTM ($364.010-$14.560.400) |
| Zona Típica o Pintoresca (art. 30) | CMN | Autorización previa; solo si guarda relación con el estilo de la zona | 60 días (reglamento, copia UNESCO C); abreviado 15 días hábiles; vigencia 3 años | Sin costo |
| ICH o ZCH (LGUC 60 bis) | SEREMI MINVU | Autorización previa para refaccionar o demoler; luego permiso DOM | No verificado | Sin dato |

El texto de la OGUC 5.1.4 n.3 impide la declaración jurada si el edificio es patrimonial. Las capas ICH (4.151 registros), ZCH (267) y CMN (734 polígonos) responden sin clave (sección 5).

### 2.10 Costos verificados

| Concepto | Valor | Fuente |
|---|---|---|
| Obra nueva y ampliación | 1,5% del presupuesto | LGUC 130 n.2 |
| Alteraciones, reparaciones, obras menores | 1,0% | LGUC 130 n.3 |
| Modificación de proyecto | 0,75% (prorrata de superficie con estructura modificada; aumento de superficie a 1,5%) | LGUC 130 n.6; OGUC 5.1.14 n.5 |
| Demolición | 0,5% | LGUC 130 n.7 |
| Archivo de declaración jurada | 0,75% (el archivo de término no paga) | LGUC 130 n.12; 144 bis |
| Rebaja con revisor independiente | -30% | LGUC 116 bis |
| Rebaja si la SEREMI acoge un reclamo | -50% | LGUC 118 bis f) |
| Certificado (CIP, recepción) | 1 cuota de ahorro = $2.111,90 (nov-dic 2026) | LGUC 130 n.9; Diario Oficial |
| Presupuesto base | Tabla de Costos Unitarios MINVU (Res. 2.016/2025; 4T 2026: clase B categoría 2 $413.817/m²; categoría 3 $306.537/m²) | BCN; valores 4T de sitios privados (C) |
| Honorario revisor independiente | 30% de derechos + 6% recepción + 6% anteproyecto; mínimo 10 UF; o desde $300.000 | Colegio de Arquitectos 2007 (literatura) y sitio comercial (C) |
| CMN | Sin costo | CMN |

**Ejemplo (supuesto):** modificación que cambia la losa de 300 m² clase B categoría 3 (techo verde con refuerzo): 0,75% × 300 × $306.537 = **$689.708** (unos 16,6 UF); con revisor independiente, $482.796. Si la misma obra fuera declaración jurada de una alteración en edificio recibido: el mismo 0,75% sobre el presupuesto real. UF = $41.474,35 (2026-12-05).

---

## 3. Fuentes verificadas

| Fuente | Organismo | URL exacta | Clasif. | Consulta |
|---|---|---|---|---|
| LGUC DFL 458 (texto vigente, incluye Leyes 21.718 y 21.826) | BCN / MINVU | https://www.bcn.cl/leychile/navegar?idNorma=13560 | A | 2026-12-05 |
| OGUC DS 47/1992 (versión 2026-10-02) | BCN / MINVU | https://www.bcn.cl/leychile/navegar?idNorma=8201 | B | 2026-12-05 |
| Ley 21.718 | BCN | https://www.bcn.cl/leychile/navegar?idNorma=1208743 | A | 2026-12-05 |
| Ley 21.826 | BCN | https://www.bcn.cl/leychile/navegar?idNorma=1225430 | A | 2026-12-05 |
| Ley 21.442 (copropiedad; versión 2026-09-23) | BCN | https://www.bcn.cl/leychile/navegar?idNorma=1174663 | B (cuadro de quórum en imágenes) | 2026-12-05 |
| Ley 17.336 (propiedad intelectual) | BCN | https://www.bcn.cl/leychile/navegar?idNorma=28933 | A | 2026-12-05 |
| Ley 17.288 (monumentos nacionales) | BCN | https://www.bcn.cl/leychile/navegar?idNorma=28892 | A | 2026-12-05 |
| Ley 20.071 (revisores independientes) | BCN | https://www.bcn.cl/leychile/navegar?idNorma=244229 | A | 2026-12-05 |
| DS 10/2025 MINVU (DO 2026-02-23) | Diario Oficial | https://www.diariooficial.interior.gob.cl/publicaciones/2026/02/23/44383/01/2768519.pdf | B (extracto leído vía buscador) | 2026-12-05 |
| Resolución exenta 2.016/2025 (costos unitarios) | BCN / MINVU | https://www.bcn.cl/leychile/navegar?idNorma=1220156 | A | 2026-12-05 |
| DDU 542 (con DDU 546) | MINVU | https://www.minvu.gob.cl/wp-content/uploads/2019/06/DDU-542-complementada-por-DDU-546.pdf | B | 2026-12-05 |
| DDU 546 | MINVU | https://www.minvu.gob.cl/wp-content/uploads/2019/06/DDU-546.pdf | B | 2026-12-05 |
| DDU 555 | MINVU | https://www.minvu.gob.cl/wp-content/uploads/2019/06/DDU-555.pdf | B | 2026-12-05 |
| DDU 531 | MINVU | https://www.minvu.gob.cl/wp-content/uploads/2019/06/DDU-531.pdf | B | 2026-12-05 |
| DDU 147 (2005) | MINVU | https://www.minvu.gob.cl/wp-content/uploads/2019/06/Cir147.pdf | B (extracto de buscador) | 2026-12-05 |
| DDU 474 (2022) | MINVU | https://www.minvu.gob.cl/wp-content/uploads/2019/06/DDU-474.pdf | B (extracto) | 2026-12-05 |
| Dictamen E552568/2024 | Contraloría (vía Croma) | https://www.contraloria.cl/pdfbuscador/dictamenes/E552568N24/html (PDF: .../E552568N24/pdf) | A | 2026-12-05 |
| Dictamen 32.882/2019 | Contraloría (vía Croma) | https://www.contraloria.cl/pdfbuscador/dictamenes/032882N19/html | A | 2026-12-05 |
| Dictamen 29.101/2006 | Contraloría (vía Croma) | https://www.contraloria.cl/pdfbuscador/dictamenes/029101N06/html | A | 2026-12-05 |
| Dictamen OF77798/2026 | Contraloría (vía Croma) | https://www.contraloria.cl/pdfbuscador/dictamenes/OF77798N26/html | A (cierre del texto truncado por Croma) | 2026-12-05 |
| Dictámenes E268358/2022, OF186904/2026, D154/2026, E191273/2022, E327513/2023 | Contraloría (vía Croma) | https://www.contraloria.cl/pdfbuscador/dictamenes/{E268358N22,OF186904N26,D154N26,E191273N22,E327513N23}/html | A | 2026-12-05 |
| Dictámenes E92705/2025, E357182/2023, E20761/2025, 3.272/2020 | Contraloría (vía Croma) | https://www.contraloria.cl/pdfbuscador/dictamenes/{E92705N25,E357182N23,E20761N25,003272N20}/html | A (solo asunto y relaciones; texto no leído) | 2026-12-05 |
| Sentencias CS Rol 14063-2024, 14895-2025, 251020-2023 | Poder Judicial (vía Croma, ids 7927081, 7831323, 7648139) | https://www.pjud.cl/ (Croma no entrega URL pública del fallo) | A | 2026-12-05 |
| TC Rol 17051-2026 | Tribunal Constitucional (vía Croma) | https://tramitacion.tcchile.cl/ (documento de la sentencia en Croma) | A (solo ficha y doctrina) | 2026-12-05 |
| DS 68/2026 (norm_id 1228860), DS 10/2025 (1221690), DS 2/2026 (1222320), Ley 21.842 (1228370), Ley 21.508 (1184084) | BCN (vía Croma) | https://www.bcn.cl/leychile/navegar?idNorma=1228860 (y los otros norm_id) | A | 2026-12-05 |
| Documento del boletín 15.254-14 (cuadro del art. 15 antes y después) | Cámara de Diputados | https://www.camara.cl/verDoc.aspx?prmID=261636&prmTipo=DOCUMENTO_COMISION | B | 2026-12-05 |
| Trámites CMN (MH, ZT, abreviado) | Consejo de Monumentos Nacionales | https://www.monumentos.gob.cl/tramites/autorizacion-intervencion-monumentos-historicos (y análogas) | A | 2026-12-05 |
| Normas sobre Zonas Típicas (art. 10) | CMN, copia UNESCO | https://media.unesco.org/sites/default/files/webform/mhm001/chil_normas_zonas_pitorescas_spaorof.pdf | C | 2026-12-05 |
| ICH/ZCH, capas | MINVU geoide | https://geoide.minvu.cl/server/rest/services/IPT/Patrimonio/MapServer | A | 2026-12-05 |
| Polígonos Monumentos Nacionales | IDE Patrimonio | https://idepat.patrimoniocultural.gob.cl/server/rest/services/Producci%C3%B3nPatrimonio/Poligonos_Monumentos_Nacionales/MapServer/0 | A | 2026-12-05 |
| DOM en Línea | MINVU | https://domenlinea.minvu.cl/ | A (sin API verificada) | 2026-12-05 |
| Valores referenciales de honorarios (ed. 2007) | Colegio de Arquitectos | https://colegioarquitectos.com/noticias/wp-content/uploads/2016/05/valoresreferencialeshonorarios.pdf | C | 2026-12-05 |
| Tabla de costos unitarios 4T 2026 | Modulor (sitio privado) | https://modulor.cl/herramientas/presupuesto-dom/ | C | 2026-12-05 |
| Plazos reales | GPS Property vía La Tercera; Colliers | https://www.latercera.com/pulso/noticia/tiempo-de-tramitacion-de-permisos-de-edificacion-disminuye-a-la-mitad-y-aumentan-las-aprobaciones/ ; https://www.colliers.com/es-cl/articulos/santiago/2025-3007-permisologia | C | 2026-12-05 |
| Tesis sobre art. 71 G | U. de Chile | https://repositorio.uchile.cl/handle/2250/146466 | C | 2026-12-05 |
| UF, UTM | mindicador.cl | https://mindicador.cl/api | C | 2026-12-05 |
| Cuota de ahorro vivienda | Diario Oficial vía Boletín Virtual | https://boletinvirtual.cl/publicacion/2887513 | C | 2026-12-05 |
| Generación distribuida (300 kW) | SEC | https://www.sec.cl/sitio-web/wp-content/uploads/2024/09/Conociendo-la-Generacion-distribuida.pdf | B | 2026-12-05 |
| Ley 21.826 explicada | En Tu Terreno (sitio privado) | https://entuterreno.cl/construccion/que-agrega-ley-21826-agilizacion-permisos/ | C | 2026-12-05 |

---

## 4. Datos efectivamente disponibles

- **Dataset normativo:** `data/modification_permits_cl.json` (79 registros, versión 2.0) y `.csv` (35 columnas, UTF-8 con BOM). Por etapa: 2 anteproyecto, 2 permiso en trámite, 18 obra en construcción, 4 recepción, 27 edificio existente, 26 transversales. Automatizable: 23 sí, 37 parcial, 19 no. Tipo: 74 oficial, 3 estimado, 2 literatura. Verificado con Croma: 45 `true` (16 total, 29 parcial) y 34 `false`.
- **Reglas de decisión** (D1 a D13) y **constantes** (derechos, plazos, UF, UTM, cuota de ahorro, `ds68_2026`, `ley_21826`) dentro del JSON, más el bloque `verificacion_croma` (normas que Croma tiene y no tiene, lista de dictámenes y sentencias con URL).
- **Textos completos** en `scratch/Z15/*.txt` y `oguc_arts.json`, `lguc_arts.json`, `ley21442_arts.json` (artículos separados) para consultas por artículo.
- **Capas geoespaciales** para detectar protección: ICH 4.151, ZCH 267, polígonos CMN 734; PRC por región con zona y uso permitido/prohibido.

## 5. Pruebas de acceso

| Prueba | Resultado |
|---|---|
| Croma MCP (`mcp_list_tools croma`), versión 1 | "Server `croma` not found in configuration". No se usó. |
| Croma MCP (`mcp_list_tools croma`), ronda 2 | Servidor disponible con decenas de herramientas, entre ellas `contraloria_cl_dictamen(es_search)`, `leychile_norm(s_search)`, `leychile_articles_search`, `pjud_*`, `tc_cl_*`, `extract_markdown` |
| `contraloria_cl_dictamen` con `E552568/2024`, `32882/2019`, `29101/2006`, `OF77798/2026` | `found: true`; texto, fecha, estado, dictámenes relacionados y URL oficial en los cuatro casos |
| `contraloria_cl_dictamenes_search` (13 consultas: modificación de proyecto, 5.1.18, obra menor, cambio de destino, paneles, ICH, 5.1.2, zona típica, declaración jurada, terraza, ampliación, modificación y recepción) | Resultados útiles: E268358/2022, OF186904/2026, D154/2026, E191273/2022, 3.272/2020; 0 resultados para ICH/60 bis y para paneles solares en permisos. La búsqueda exige todas las palabras: consultas largas devuelven 0 |
| `leychile_norms_search` tipo `dfl` n.458, `decreto` n.47/1992, `ley` n.17336, 17288, 20071 | 0 resultados: LGUC, OGUC y esas leyes no están en la copia de Croma |
| `leychile_norms_search` tipo `decreto` n.68/2026, n.10/2026, n.2/2026; `ley` n.21442, 21508 | Encontrados (norm_id 1228860, 1221690, 1222320, 1174663, 1184084); texto del DS 68 y del DS 10 descargado desde el XML firmado de Croma |
| `leychile_articles_search` Ley 21.826 / Ley 21.718 / Ley 21.442 | Textos de los arts. 118, 116 bis, 18, 20, 14, 15, 26 y de los transitorios; el cuadro del art. 15 viene vacío (imagen) |
| `pjud_supreme_court_rulings_search` (2 consultas) y `pjud_supreme_court_ruling` (ids 7927081, 7831323, 7648139) | Sentencias leídas; `document_status: not_downloadable` (sin URL pública del fallo) |
| `tc_cl_rulings_search` ("decreto 68 estacionamientos", "decreto supremo 47 ordenanza general", "LGUC permiso de edificación") | Sin requerimiento contra el DS 68/2026; TC Rol 17051-2026 (LGUC art. 20) |
| `extract_markdown` del documento del boletín 15.254-14 (camara.cl) | Cuadro del art. 15 antes y después de la Ley 21.508 |
| `web_search` "cuadro quórum Ley 21.442" | Fuentes privadas (C) que ponen en 66% las ampliaciones y las construcciones en bienes comunes; algunas listan también las alteraciones de bienes comunes en 66%, lo que no coincide con el cuadro corregido por la Ley 21.508. No se usaron como evidencia; refuerzan el criterio conservador de 66% |
| `curl` a `bcn.cl/leychile/Consulta/obtxml?opt=7&idNorma=8201` sin User-Agent | HTTP 401 (CloudFront) |
| Mismo recurso en `www.leychile.cl/Consulta/obtxml?opt=7&idNorma=N` con User-Agent de navegador | HTTP 200 para 8201, 13560, 1208743, 1225430, 1174663, 28933, 28892, 244229, 1220156 |
| `geoide.minvu.cl/.../Patrimonio/MapServer/0/query?returnCountOnly=true` | `{"count":4151}` (ICH) |
| Mismo con capa 1 | `{"count":267}` (ZCH) |
| `idepat.patrimoniocultural.gob.cl/.../Poligonos_Monumentos_Nacionales/MapServer/0/query` | `{"count":734}` |
| `geoide.minvu.cl/.../PRC_Biobio/MapServer/12` | Campos: zona, nombre, uso permitido, uso prohibido, decreto; sin coeficientes |
| `mindicador.cl/api` | UF 41.474,35; UTM 72.802 |
| Página MINVU "trámite ICH/ZCH" y tabla de costos unitarios | Contenido cargado por JavaScript; sin datos |
| PDF DDU 531, 542, 546, 555, 147 con `pypdf` | Texto extraído correctamente |

## 6. Ejemplos reales

1. **Modificación en obra con norma incumplida (Estación Central):** cuatro proyectos con permiso contrario a la norma de agrupamiento continuo, no invalidados. Contraloría (E552568/2024): se pueden modificar para bajar alturas, no para subirlas.
2. **Vitacura, permiso 115/2014 (dictamen 32.882/2019):** vencido el plazo de dos años de invalidación, la DOM revisa la modificación con las normas válidas.
3. **Pérgolas (DDU 546, 2026-05-29):** una pérgola autosoportante sin cimientos, incluso con cubierta liviana, no requiere permiso ni declaración y no genera superficie edificada.
4. **Zona de conservación histórica de Santiago (oficio SEREMI RM 2021):** la SEREMI rechazó una solicitud porque la demolición interior se hizo sin autorización previa de la DOM; el orden es DOM primero, SEREMI después.
5. **Paneles en condominio:** la Ley 21.442 no menciona paneles; techo común más gasto extraordinario implican asamblea extraordinaria (blog de proveedor, C).
6. **Quinta Normal, permiso 53/2016 (dictamen E268358/2022):** una inmobiliaria pidió reducir las torres y bajar de 879 a 299 viviendas, y agregar un supermercado y un gimnasio. La DOM devolvió la solicitud por "diferencias sustanciales" con el anteproyecto; la Contraloría resolvió que la modificación solo debía cumplir el 5.1.18 (disminuía la superficie de 45.842 a 26.986 m2 y el destino comercial estaba admitido por el PRC) y que la caducidad declarada por la DOM no se ajustaba a derecho.
7. **Cerrillos, modificación de proyecto y recepción de una bodega (CS 14063-2024):** la DOM invalidó ambos actos tras el reclamo de un tercero y notificó solo al arquitecto; la Corte Suprema anuló la sentencia que lo validó porque no se oyó a la inmobiliaria propietaria.

## 7. Cobertura

- **Geográfica:** nacional. La LGUC, la OGUC y las leyes rigen igual en todo el país. Las diferencias locales vienen del PRC (no recolecté los PRC individuales) y de la capacidad de cada DOM.
- **Temporal:** textos vigentes al 2026-12-05. Cambios futuros relevantes: ajuste de la OGUC 1.4.10 y 1.2.5 a la ley; fin de la ventana transitoria del DS 68/2026 (hasta 2028-10-02, inferencia); exigibilidad de la Ley Valentín (2028-09-23); posibles nuevas circulares DDU sobre el DS 68. El proyecto de ley 15.254-14 que citaba la versión 1 ya es la Ley 21.508.

## 8. Limitaciones

1. Croma (ronda 2) no tiene la LGUC, la OGUC, la Ley 17.336, la Ley 17.288 ni la Ley 20.071, por lo que 34 de los 79 registros siguen sin verificación Croma y se apoyan en BCN y en circulares DDU. Los dictámenes ya no dependen de espejos: están leídos en contraloria.cl. Las salidas largas de Croma se truncaron en algunos textos (cierre de OF77798/2026, final de E327513/2023, inicio de CS 14895-2025), y lo no leído está marcado en `croma_verificacion`.
2. **Clasificación de techos y fachadas verdes: inferencia mía.** La OGUC no los regula; la DOM puede resolver distinto. Recomendar consulta previa a la DOM.
3. El cuadro de quórums de la Ley 21.442 está en imágenes (también en Croma); lo leí visualmente en la versión 1 y en la ronda 2 lo contrasté con el resumen de la Ley 21.508 y con el documento de la Cámara. La discrepancia entre los arts. 14 n.15 y 15 sigue en el texto.
4. **Plazo y derecho del cambio de destino** no están claros en una sola norma (OGUC 1.4.10 y art. 130 no lo listan expresamente).
5. No obtuve plazos de la SEREMI para ICH/ZCH, ni tarifas de revisores de cálculo, ITO, ni honorarios actuales de arquitectos (el único arancel es de 2007).
6. Los valores 4T 2026 de la tabla de costos unitarios provienen de sitios privados; el oficio MINVU no se pudo leer.
7. La tabla de rasantes y la tabla de transmitancias térmicas de la OGUC están como imagen y no se extrajeron.
8. Ronda 2: leí desde Croma el DS 68/2026 (articulado hasta el 5.1.1 y el transitorio, más el dictamen de toma de razón) y el DS 10/2025 (capítulo 1.6 y los cambios al 5.1.4 y al 5.1.6). No leí los arts. 7.2.1 y 7.2.3 del DS 68 ni los considerandos de ambos decretos. El DS 68 no trae cláusula de vigencia propia: asumo que rige desde su publicación (2026-10-02).
9. Los plazos reales provienen de estudios privados sobre obra nueva; no hay medición pública para modificaciones.
10. No se verificó la API de DOM en Línea (no encontré API pública).

## 9. Oportunidades de innovación

1. **Clasificador automático de cambios** (diff entre modelo aprobado y propuesto) que asigna el carril: sin trámite, expediente, declaración jurada, obra menor, permiso o modificación de proyecto. 23 registros son totalmente automatizables y 37 parcialmente.
2. **Chequeo de azotea y fachada con las reglas de 2.6.3 y 5.1.11:** son números cerrados (2 m, 25%, 3,5 m, 1,5 m, 80%, 1,4/2,5/3,0/4,0 m, 50%/100% de superficie) que se pueden codificar sin consultar a nadie.
3. **Detección de protección por API:** intersectar el predio con ICH, ZCH y polígonos CMN para bloquear rutas simplificadas.
4. **Generador de expediente:** lista de planos modificados, cuadro de superficies, estimación de derechos, y checklist de firmas (arquitecto, calculista, revisores) para cada ruta.
5. **Plan de aprobación en asamblea** para techos y fachadas en condominios: materia, quórum, costo prorrateado por derechos.
6. **Base abierta de plazos reales por comuna** con las listas mensuales que las DOM deben publicar (LGUC 116 bis C y 119 bis).

## 10. Recomendaciones para el MVP (encaje en "Zero Extra Budget")

1. **El costo del trámite es parte del CAPEX.** Incluir derechos (0,75% a 1,5%), -30% con revisor, y honorarios en el presupuesto de cada propuesta; si el ahorro del cambio no cubre el costo del trámite, NETEO debe decirlo. Ejemplo: 0,75% × $306.537/m² = $2.299/m² de losa modificada.
2. **Preferir cambios sin permiso o por declaración jurada:** sin plazo de DOM, sin revisión previa y con costo de 0% o 0,75%. Candidatos: paneles solares (5.1.2 n.5 y n.9), jardinería y despavimentación (n.8), elementos sobrepuestos sin cimientos (n.2), mantención con techo frío o cambio de hojas de ventanas (n.4).
3. **En proyectos aún sin recepción, concentrar los cambios en una sola modificación** antes de terminar la obra, y agrupar variaciones menores para la recepción (5.2.8). Evitar sustituciones estructurales tardías (OC-05) que exigen calculista y revisor.
4. **Revisar el CIP antes de proponer:** si el cambio excede una norma urbanística, descartarlo o reformularlo. La DOM no puede aprobarlo.
5. **Usar el plazo real (150 a 225 días)** en cronogramas y no el legal (25 días hábiles).
6. **Marcar siempre 3 preguntas de entrada:** ¿hay recepción?, ¿es condominio?, ¿es predio protegido? Con esas respuestas se resuelve más de la mitad del árbol (reglas D1 a D4).
7. **Advertir al usuario de la regla 71 G de la Ley 17.336** solo cuando el cambio pueda "deformar" la obra, y de la mención del autor en entregables.
8. **Lenguaje de producto:** NETEO "sugiere" y "pre-clasifica", y la DOM decide. El informe de arquitecto bajo declaración jurada es responsabilidad del profesional que firma.
9. **Ronda 2, en proyectos con permiso anterior a 2026-10-02 y sin recepción:** preguntar la fecha del permiso y ofrecer la ventana del DS 68 (20% más de superficie, 2 años; OC-14). Si NETEO baja superficie, densidad o altura, el cambio no choca con la doctrina de E552568/2024 y D154/2026 sobre permisos observados (OC-15), aunque debe cumplir las demás normas; si las sube, es inadmisible mientras subsista el incumplimiento.
10. **Ronda 2, azotea:** codificar la regla completa del 2.6.3 con el ejemplo de la Contraloría (el 25% es el máximo de equipos y construcciones; vegetación y jardineras ocupan el resto) y recalcular la sombra del volumen de la edificación cuando se agreguen elementos sobre la altura máxima (NU-03 y NU-11).
11. **Ronda 2, fachadas y balcones en condominios:** dejar espacio para mallas o limitadores de ventanas (Ley 21.842, exigible desde 2028-09-23) y no proponer cierres que impidan instalarlos (CP-06).
12. **Ronda 2, riesgo de invalidación:** guardar las notificaciones al propietario titular; una modificación aprobada puede invalidarse hasta 2 años después (OC-16), y el silencio de la DOM no la aprueba si ya fue rechazada (OC-17).

## 11. Preguntas pendientes

1. ¿Qué plazo y derecho aplica a la autorización de cambio de destino en la práctica? (verificar con una DOM).
2. ¿Cómo clasifican las DOM los techos y fachadas verdes: 5.1.2 n.1, alteración o permiso? Consultar a 3 DOM (Santiago, Providencia, Concepción) y a la SEREMI.
3. ¿Cuál es el plazo de la SEREMI para autorizar intervenciones en ICH/ZCH?
4. ¿Qué dice el cuadro de rasantes de la OGUC 2.6.3 por zona? (imagen sin extraer).
5. ¿Existe una API o set de datos abierto de plazos por DOM y de PRC con alturas y coeficientes? (SIIT/IDE Chile; no confirmado).
6. ¿Cuál es el valor exacto de la tabla de costos unitarios en el oficio MINVU de octubre 2026?
7. ¿Cómo resolverá la Contraloría o el Congreso la ambigüedad del art. 14 n.15 vs 15 de la Ley 21.442? (Ronda 2: la Ley 21.508 solo corrigió el cuadro; no hay dictamen sobre la discrepancia.)
8. ¿Desde cuándo rige exactamente el DS 68/2026 (publicado 2026-10-02) y cómo contarán las DOM los 2 años del transitorio? No busqué una circular DDU sobre el decreto (Croma no indexa circulares MINVU); hay que revisar el sitio de MINVU.
9. ¿Qué dice el artículo transitorio del DS 33/2024 que el Decreto 2/2026 amplía de 18 a 30 meses, y cómo afecta la caducidad de permisos?
10. ¿Aplica algún tribunal el art. 71 G de la Ley 17.336? Quedan 12 sentencias de la Corte Suprema por revisar en la búsqueda de la ronda 2, y no se buscó en Cortes de Apelaciones.
11. ¿Cómo tratan las DOM la "modificación" de una declaración jurada después del archivo de término? No encontré dictámenes ni sentencias al respecto en una consulta a Contraloría (la declaración jurada rige desde 2026-04-25).

## 12. Qué confirma, corrige o refuta del repo

| Elemento del repo | Resultado |
|---|---|
| `accesschile/reportes/01-normativa.md`: Ley 21.718 modifica el art. 28 de la Ley 20.422 (fiscalización DOM) | **Confirmado** en el texto de la Ley 21.718 art. 11 (leído en BCN). |
| Mismo informe: Ley 21.718 vigente "~2025-01-14" | **Confirmado** (45 días corridos), **completado**: los plazos del art. 118 y los reclamos rigen desde 2025-05-30, y la Ley 21.826 (2026-06-24) los reescribió a 25 días hábiles. Un modelo que use "30 días" estaría desactualizado. |
| Mismo informe: OGUC vigente versión 2026-10-02; art. 5.1.6 n.14 versión 2026-04-25 | **Confirmado**; 5.1.2, 5.1.3, 5.1.4 y 5.1.6 son versión 2026-04-25 (DS 10/2025). |
| Mismo informe: accesibilidad se fiscaliza después de la recepción (OGUC 5.2.9) | **Confirmado** (5.2.9 y 1.6.14: la DOM puede fiscalizar accesibilidad después de la declaración de término). |
| `docs/neteo/_casos_chile_y_costos.md` (costos sin fuente chilena) | No toca derechos: aquí aporto la tabla oficial de derechos (art. 130) y ejemplo de cálculo. |
| `intervenciones.json` (techos verdes, fachadas, paneles): sin columna de trámite | **Completado**: cada intervención relacionada tiene registros con su trámite (campo `intervenciones_neteo`). |
| Supuesto implícito de que "techo verde" tiene trámite propio | **Refutado**: la OGUC no lo regula; se clasifica por si toca estructura (EE-06; inferencia). Ronda 2: ni los dictámenes ni las sentencias consultados regulan "techo verde"; solo confirman el régimen de azotea del 2.6.3. |
| Mismo informe `accesschile`: Ley 21.718 art. 11 modifica el art. 28 de la Ley 20.422 | **Reconfirmado con Croma** (`leychile_articles_search`, art. 11 de la Ley 21.718: cambia "tanto en el momento de otorgar un permiso de edificación y su recepción" por "tanto en la ejecución"). |
| `intervenciones.json`: vínculo de cada trámite con intervenciones | Ronda 2: de los 9 registros nuevos solo CP-06 se vincula a una intervención (`fachada_trepadora_cables`); los demás son reglas transversales. |

---

## Notas para otros agentes

- **Z13 (arquitectura e intención):** el art. 71 G de la Ley 17.336 permite al propietario modificar sin consentimiento del arquitecto; el límite es deformar o mutilar. Útil para definir qué elementos "intocables" por intención de diseño recomienda proteger el software (no es una restricción legal dura).
- **Z14 (estructura):** definiciones legales de "elemento de estructura" (cimientos, muros soportantes, pilares, techumbres, torres) y de "reparación" (cambio de techumbre es reparación). Si un cambio toca eso, requiere calculista; OGUC 5.1.7 y 5.1.25. Excepción de cálculo: edificaciones menores de 100 m², obras menores y clases C, D, E, F con carga menor a 20 personas.
- **Z02 y Z10 (presupuesto y optimización):** sumar al presupuesto el costo del trámite: 0,75%-1,5% más honorarios; 30% menos con revisor. Tabla de costos unitarios: clase B categoría 2 = $413.817/m² (4T 2026, fuente C).
- **Z08 (normativa e incentivos):** la DDU 542 y el DS 10/2025 amplían la declaración jurada; el art. 5.1.2 n.9 exime de permiso la fotovoltaica de autoconsumo (con expediente).
- **Z09 (datos y APIs):** `geoide.minvu.cl/server/rest/services/IPT/...` (ArcGIS REST, sin clave) tiene ICH, ZCH y PRC por región; `idepat.patrimoniocultural.gob.cl` tiene polígonos CMN. Las capas PRC no traen alturas ni coeficientes.
- **Z16 (integración):** use `reglas_decision_neteo` (D1 a D13) como esqueleto de la dimensión normativa y el campo `automatizable` para decidir qué verificar con reglas y qué derivar a un humano. Ronda 2: filtre por `verificado_croma = true` los registros con evidencia oficial de Contraloría, Ley Chile o tribunales; los `false` descansan en BCN o en circulares DDU.
- **Z08 (normativa e incentivos), ronda 2:** el DS 68/2026 (2026-10-02) cambia densidad (4 a 2,8 hab/vivienda), estacionamientos (rebaja de hasta 50% cerca de transporte masivo) y abre una ventana de 2 años con tope de 20% para permisos sin recepción. La Ley 21.842 afecta fachadas y balcones en condominios.
- **Z02 y Z10, ronda 2:** una reducción de estacionamientos por el DS 68 podría bajar el costo de excavación y de losa de subterráneo (inferencia mía, sin cifra: sería un ahorro de CAPEX que NETEO podría usar para techos y fachadas verdes), solo en proyectos de vivienda o equipamiento servicio a 600 m o menos de metro, tren o teleférico, o junto a vías expresas o troncales; no vale en condominios de vivienda de interés público.
- **Z13 y Z14, ronda 2:** el derecho moral de integridad sí protege los elementos escultóricos del proyecto (CS 251020-2023); el art. 71 G protege al propietario solo respecto de la obra de arquitectura. El revisor independiente de arquitectura no supervisa el cálculo estructural (LGUC 116 bis inc. 2); el revisor de cálculo responde solidariamente (LGUC 116 bis A inc. 3) y el calculista responde por sus errores (LGUC 18 inc. 3).
