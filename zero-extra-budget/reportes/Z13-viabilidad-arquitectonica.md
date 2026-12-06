# Z13 · Viabilidad arquitectónica e intención de diseño

Agente Z13 · fecha de consulta 2026-12-05 · Zero Extra Budget (NETEO)

Entregables: este informe, `data/element_modifiability_architecture.json` (+ `.csv`) y auxiliares en `scratch/Z13/`.
El JSON trae 66 elementos, 22 fuentes y el mapeo de las 49 intervenciones de `intervenciones.json` al nivel de aprobación que requieren.

---

## 1. Resumen ejecutivo

La pregunta es qué puede cambiar el software sin romper el proyecto. Mi respuesta, con datos reales de un expediente chileno y de un IFC abierto:

1. **El permiso chileno no guarda la intención del arquitecto.** El art. 5.1.6 de la OGUC pide planos (ubicación, emplazamiento, plantas, cortes, elevaciones, cubiertas, cierro), cuadro de superficies, especificaciones técnicas (EETT) y, según el caso, memoria de cálculo, de accesibilidad y proyectos de especialidad. **No exige una memoria arquitectónica.** La intención vive en la DIA o memoria voluntaria, en el folleto de ventas y en la cabeza del arquitecto.
2. **Las restricciones más peligrosas son holguras mínimas que ninguna lectura geométrica detecta.** En el expediente real que obtuve (Edificio Prat-Lira, Santiago, 409 departamentos) la altura libre es 2,35 m contra un mínimo de 2,30 m: **5 cm de holgura** para cualquier capa nueva de piso o cielo. La superficie común es 19,86 % de la útil contra un tope de 20 %: **22,4 m² de holgura** antes de recalcular constructibilidad.
3. **El IFC abierto que analicé (Duplex, Revit 2011) no contiene intención.** No tiene ninguna `IfcObjective`, `IfcConstraint`, `IfcClassification`, `IfcZone` ni documento asociado (0 en cada una). Muchos Psets traen el nombre de la propiedad como valor ("FloorCovering", "Fire Rating"), `LoadBearing = True` figura en 20 de 20 losas incluyendo 14 pisos terminados, y la ubicación geográfica es Chicago. Solo se pueden leer con seguridad nombres y áreas de recintos, dimensiones de vanos, capas de muros y `IsExternal`/`LoadBearing` en elementos obvios.
4. **IFC sí tiene dónde guardar la intención**, y casi nadie lo usa: `IfcObjective` con `ObjectiveQualifier = DESIGNINTENT` (IFC2X3, IFC4 e IFC4X3), `Pset_SpaceOccupancyRequirements.IsOutlookDesirable`, `Pset_BuildingUse.NarrativeText`, `Pset_SiteCommon.BuildingHeightLimit`. NETEO puede **escribir** estas marcas al devolver el modelo.
5. **Taxonomía propuesta: 66 elementos en 4 niveles**: N0 libre (1), N1 equivalencia de desempeño (16), N2 validación del arquitecto (20), N3 no modificable (29). Capas: 17 elementos de especificación, 14 de intención, 15 normativos, 8 de seguridad, 6 comerciales, 5 estructurales y 1 mixto.
6. **De las 49 intervenciones de NETEO, solo 6 son N1 dentro de un predio con permiso** (techo frío, hormigón bajo en clínker, lecho seco, desellado, jardín xerófito, pradera nativa). **18 son N2**: necesitan que el arquitecto acepte o ajuste. Otras 7 caen en espacio libre del predio, 11 en espacio público y 7 solo caben en anteproyecto u obra nueva. Esto cambia el producto: el modo por defecto debe ser "proponer con dossier para el arquitecto", no "aplicar".
7. **La ley chilena no da veto absoluto al arquitecto** (Ley 17.336 art. 71 G permite al propietario modificar obras de arquitectura), pero sí lo hacen la responsabilidad profesional, la tramitación de modificaciones y, para unidades ya prometidas, la protección del consumidor. Un caso judicial (SERNAC con Constructora Santa Beatriz) declaró abusiva la cláusula de modificación unilateral de planos.
8. **Value engineering mal hecho es un riesgo documentado**, aunque con evidencia de otros países: 70 % de los proyectos de Nairobi (N = 288) lo usan como recorte de costos, y un estudio de UCL (n = 14) ubica la pérdida de intención en el paso del diseño a la construcción. La guía AIA-MBA define toda sustitución posterior a la licitación como value engineering y desaconseja "o equivalente" sin definir qué es equivalente. Eso es exactamente lo que el nivel N1 resuelve con criterios medibles.
9. **Lo que Zero Extra Budget gana con esto**: los ahorros de CAPEX más seguros están en N1 (aislación, vidrio, revestimiento equivalente, mezcla de hormigón, pavimentos, sanitarios). Lo que el producto debe negarse a hacer sin arquitecto (N2/N3) es lo que da más impacto visible (fachadas, techos habitables, programa).

---

## 2. Hallazgos principales

### 2.1 Cómo se documenta un proyecto de arquitectura en Chile

**Lo que exige la OGUC** (art. 5.1.6, permiso de obra nueva; 5.1.5 para anteproyecto; verificado en el texto):

| Documento | Qué trae | Dato útil para la IA | Límite |
|---|---|---|---|
| Planos de ubicación y emplazamiento | Silueta del edificio acotada, distancias a deslindes, puntos de aplicación de rasantes, accesos | Huella, ocupación, accesos, norte | No dice por qué se implantó así |
| Plantas de todos los pisos | Recintos, destinos, cotas suficientes para calcular la superficie | Distribución, núcleos, programa | Los recintos se rotulan, no se justifican |
| Cortes y elevaciones | Niveles, líneas de suelo natural, rasantes, altura, escaleras, ascensores, **altura libre bajo vigas** | Alturas, ritmo de fachada | Elevaciones sin leyenda de materiales (Prat-Lira A-07/A-08) |
| Planta de cubiertas | Pendientes, remates, casetas | Qué hay arriba | Poca información de carga |
| Cuadro de superficies | Superficies parciales y cálculo de carga de ocupación | m² útil, común, edificada | La división útil/común no existe en IFC |
| Especificaciones técnicas | Partidas, cumplimiento de fuego y térmico (4.1.10) | Materiales y soluciones: **es donde está la especificación** | Texto libre en PDF |
| Plano y memoria de accesibilidad | Ruta accesible, rampas, memoria suscrita por el arquitecto | Ruta que no se puede tocar | Edificios del art. 4.1.7 |
| Cálculo estructural | Memoria y planos (Z14) | Qué es portante | Documento separado |
| Carpeta de ascensores | Plano general, EETT, estudio | Cabinas y capacidades | Documento separado |
| Plano de cierro, comparativo de sombras, topografía | Según el caso | Contexto | Opcionales |

El formulario MINVU 15-1 (Informe Favorable del Revisor Independiente, julio 2026) es una buena guía de **qué verifica la DOM y dónde**: para cada artículo de los Capítulos 1 a 3 del Título 4 pide el "antecedente de verificación (N° de lámina, EETT, etc.)". Sirve como lista de los datos que la IA necesita para evaluar cada elemento.

**Lo que no exige y es crucial:** una memoria de diseño. Los artículos 5.1.5 y 5.1.6 no la piden, excepto la memoria de accesibilidad. La DIA que el titular presenta al SEIA sí incluye una descripción (en Prat-Lira, 37 páginas) y es la fuente de intención más accesible que encontré.

### 2.2 Caso real: Edificio Prat-Lira (SEIA, DIA expediente 2141091964)

Descargué el Anexo 3 de la DIA: **"Planos de Arquitectura" de 13 páginas** (portada + láminas A-01 a A-12, formato A1, fechadas 11-06-2018, con rótulo de la arquitecta y de la inmobiliaria). La DIA dice que son concordantes con el expediente ingresado a la DOM de Santiago el 13-06-2018. **Es el proyecto ingresado, no verifiqué que sea el permiso finalmente aprobado.**

| Lámina | Contenido |
|---|---|
| A-01 | Planta 2° subterráneo |
| A-02 | Ubicación, emplazamiento y 1° subterráneo |
| A-03 / A-04 | Planta 1° piso y 2° piso |
| A-05 | Planta tipo 3° al 9° piso |
| A-06 | Azotea |
| A-07 / A-08 | Elevaciones Poniente y Sur; Oriente y Norte |
| A-09 | Cortes A-A y B-B |
| A-10 | Polígonos y resumen de superficies, cálculo de ancho de escalera y pasillo |
| A-11 | Cuadro de superficies por departamento |
| A-12 | Accesibilidad universal |

**Datos extraídos del texto vectorial de las láminas** (con PyMuPDF; no hubo que hacer OCR):

| Dato | Valor | Dónde |
|---|---|---|
| Departamentos | 409 (24,0 a 49,98 m² útil; media 38,0 m²) | A-11, conteo propio; coincide con la DIA |
| Distribución por tamaño | 34 de ≤ 30 m², 261 de 30-40 m², 114 de 40-50 m² (todos < 50 m²) | A-11, conteo propio |
| Superficie total edificada | 26.261,41 m² (sobre terreno 19.543,04; bajo terreno 6.718,37) | A-10; coincide con la DIA |
| Útil habitacional / común | 16.304,50 m² / 3.238,54 m² (19,86 %); máximo permitido 3.260,90 m² (20 %) | A-10 |
| Piso a piso | 2,50 m en todos los pisos (niveles +0,00 a +22,50; azotea +25,00) | A-07, A-09 |
| Altura libre | 2,35 m (cota "235 / 15": libre más losa de 15 cm) | A-09 |
| Escaleras | 2 de 1,50 m y 2 de 1,40 m, calculadas con 15 m² por persona (996 personas del 2° al 9° piso) | A-10 |
| Pasillo tipo | 124,9 personas por piso tipo; mínimo OGUC 1,10 m | A-10 |
| Resistencia al fuego | Rótulos F-30 y F-60 sobre muros | A-05, A-06 |
| Ascensores | Cabinas 135 x 140 cm y 160 x 140 cm; 3 por núcleo, 2 núcleos | A-05, A-12, DIA |
| Estacionamientos | 204 vehiculares y 124 de bicicletas | DIA |
| Cierros | Reja h = 1,40 m, cierro h = 1,80 m | A-12 |

**Información de intención que hay en la DIA** (Descripción del Proyecto, §A.2.2 a A.2.3):

- Volumen en "L" de 9 pisos, con dos núcleos independientes (uno al hall de acceso, otro a equipamientos y patio interior).
- "Pasillos comunes con iluminación natural, aumentando considerablemente la calidad espacial y habitabilidad."
- "Barandas acristaladas" como parte de la iluminación natural de los departamentos.
- **Especificaciones ya mejoradas**: ventanas de PVC con termopanel y aislación exterior EIFS en toda la envolvente; calefacción eléctrica por convectores; WC de doble descarga y griferías con aireador; iluminación LED con sensores.
- **Intención declarada que restringe**: "las salas técnicas se encuentran en nivel de subterráneos y se han proyectado de manera tal que no hay zonas ruidosas y/o molestas sobre unidades habitables". Una propuesta que lleve calderas o inversores a la azotea contradice esto.

**Las tres restricciones ocultas que encontré** (aquí es donde un lector de geometría falla):

| Restricción | Cifra | Qué rompería |
|---|---|---|
| Altura libre | 2,35 m vs mínimo 2,30 m (OGUC 4.1.1) = **5 cm** | Piso flotante, aislación acústica o térmica de piso, cielo falso, trasdosado |
| Superficie común | 19,86 % vs tope 20 % (OGUC 6.1.5) = **22,36 m²** | Escalera nueva, acceso a techo verde habitable, sala común adicional |
| Programa | 409 unidades < 50 m², segmento que concentra el 52 % de la oferta nacional (CChC) | Cualquier cambio de metraje o distribución de unidades prometidas |

Nota: el expediente **no declara** DFL 2 ni "vivienda económica". El tope de 20 % de superficie común que aparece en A-10 corresponde a la regla del art. 6.1.5 para vivienda económica; que el proyecto se acoja a ese régimen es mi inferencia (confianza media).

**Inconsistencias que también aparecen** (y que una IA debe tolerar): la DIA cita un terreno de 4.612,6 m² mientras A-10 declara "terreno bruto 4.964,04 m²"; la suma de los 409 departamentos que parseé (útil + ½ terraza = 16.595,4 m²) no cuadra con el total útil habitacional declarado (16.304,5 m², diferencia 1,8 %); no pude decodificar las siglas "TDA", "R", "L" y "V/F" que se repiten en las plantas (no hay leyenda en las láminas).

### 2.3 Caso IFC abierto: Duplex Apartment (buildingSMART Community)

Archivo `Duplex_A_20110907.ifc` (IFC2X3, exportado de Revit Architecture 2011, 2,38 MB, CC BY 4.0). Descargado de la fuente y con SHA-256 idéntico al de Z10 y Z14. Analizado con `ifcopenshell` (scripts en `scratch/Z13/`).

| Contenido | Cantidad |
|---|---|
| IfcSpace | 21 (2 unidades A y B, 2 niveles, escalera y cubierta) |
| IfcWall / IfcWallStandardCase | 57 |
| IfcSlab | 21 (14 son pisos terminados, no estructura) |
| IfcWindow / IfcDoor | 24 / 14 |
| IfcOpeningElement | 50 |
| IfcRelSpaceBoundary | 265 (solo 14 de las 24 ventanas quedan asociadas a un recinto) |
| IfcBeam / IfcColumn / IfcFooting | 8 / 0 / 7 |
| IfcPropertySet | 1.459 |
| **IfcObjective, IfcConstraint, IfcRelAssociatesConstraint, IfcRelAssociatesDocument, IfcClassification, IfcZone, IfcSystem, IfcGroup** | **0 de cada una** |

**Lo que se puede leer con confianza razonable:**
- Función y área de cada recinto por nombre (Living Room 30,1 m², Kitchen 13,9 m², Bedroom 26,1 y 26,2 m², Bathroom 4,0 y 5,4 m²); altura de recinto 2,6 m (2,9 m en pasillo de nivel 2).
- Capas de cada muro con material y espesor: el muro exterior es "Brick on Block" de 6 capas (ladrillo 92 mm, cámara 25 mm, aislación rígida 50 mm, bloque 193 mm, perfil metálico 41 mm, yeso-cartón 16 mm); el tabique es yeso-cartón + perfil de 92 mm.
- Dimensiones de ventanas (24) y antepecho (22 de 24).
- `LoadBearing` e `IsExternal` en muros de fundación (7 de 7, correctos).
- Una cubierta "Live Roof over Wood Joist Flat Roof" con capa "Site - Grass" de 64 mm sobre EPDM y 76 mm de aislación: **un techo verde existe en el modelo, pero como una capa de material, sin especie, sustrato ni carga**.

**Lo que no se puede confiar:**
- `LoadBearing = True` en los 20 IfcSlab con Pset, incluidos 8 pisos de madera y 6 de cerámica; el parámetro estructural de Revit (`Structural`) dice `False` en todos. Hay que cruzar con el modelo estructural.
- `IsExternal = True` en los 4 muros divisorios entre unidades (CMU) e `IsExternal = False` en la cubierta.
- Propiedades que traen el nombre de la propiedad como valor: `FloorCovering`, `WallCovering`, `CeilingCovering`, `LoadCapacity`, `FireRating`, `Fire Rating`, `IsFireExit`, `Finish`, `Color`, `Material`, `ExpectedLife`: es la plantilla COBie sin llenar.
- Georreferencia: latitud 41°52′ N, longitud 87°38′ O (Chicago); `TrueNorth = (0, 1, 0)`. **Ejemplo del patrón "ubicación por defecto" que el borrador de ingesta ya describe para Boston.**
- Los rumbos de las ventanas que calculé desde la orientación local son ambiguos en el sentido (dentro/fuera): no los usé para conclusiones.
- Relación vano/piso (área de vano, no de vidrio): sala 0,44; dormitorios 0,28 y 0,35; cocina 0,12. Útil como dato, no como intención.

### 2.4 Dónde cabe la intención en IFC (verificado con el esquema)

| Mecanismo IFC | Qué guarda | Verificado en |
|---|---|---|
| `IfcObjective` + `IfcRelAssociatesConstraint`, `ObjectiveQualifier ∈ {DESIGNINTENT, CODECOMPLIANCE, SPECIFICATION, REQUIREMENT, HEALTHANDSAFETY, ...}` | Restricción asociada a cualquier objeto, con texto y fuente | `ifcopenshell.schema_by_name` para IFC2X3, IFC4 y IFC4X3 |
| `Pset_SpaceOccupancyRequirements.IsOutlookDesirable`, `MinimumHeadroom` | Vista deseada y altura libre mínima por recinto | Plantillas IFC4 de ifcopenshell |
| `Pset_SpaceFireSafetyRequirements` (`FireExit`, `AirPressurization`, `SprinklerProtection`) | Seguridad de recinto | Idem, y exigido por el Estándar BIM de Planbim |
| `Pset_BuildingUse.NarrativeText` | Texto libre: la memoria | Idem |
| `Pset_SiteCommon` (`BuildableArea`, `SiteCoverageRatio`, `FloorAreaRatio`, `BuildingHeightLimit`) | Normas urbanísticas | Idem |
| `Pset_*Common.FireRating`, `AcousticRating`, `ThermalTransmittance` | Desempeño exigido por elemento | Idem |
| `IfcRelAssociatesDocument` / `IfcDocumentReference` | Vínculo a la memoria o las EETT | Esquema |

El revisor IFC Studio, que implementa el Estándar BIM para Proyectos Públicos v1.1 (Planbim/CORFO, IFC4), exige por ejemplo para `IfcSpace` los atributos `Name`, `LongName`, `PredefinedType` y los Psets `Pset_SpaceCommon` y `Pset_SpaceFireSafetyRequirements`. Es la referencia chilena de qué debería traer un IFC bien hecho. Ningún dato de esa lista es "intención de diseño" propiamente tal.

### 2.5 Criterios de diseño y por qué existen

La literatura de intención arquitectónica en BIM la resume en tres dimensiones (Chen, Lyu y Pitt, 2026): **distribución espacial** (adyacencias, circulaciones, proporciones, zonificación), **materialidad** (textura, reflectividad, desempeño térmico, color) y **funcionalidad** (uso previsto, adaptabilidad, respuesta al contexto). Las tres son vulnerables, sobre todo en el paso del diseño a la construcción.

| Criterio | Por qué lo decide el arquitecto | Cómo se ve en el edificio | Dato verificable |
|---|---|---|---|
| Orientación y asoleamiento | Sol de invierno, sobrecalentamiento y vistas | Posición de dormitorios, tamaño de vanos por fachada | MINVU-CES: 90 % de los recintos habitables con ≥ 1 h de sol directo en el solsticio de invierno; vidrio oriente + poniente ≤ 50 % del vidrio norte; sombreamiento efectivo del 90 % del vidrio en verano (confianza media: no verifiqué si es obligatorio) |
| Relación con la calle y el contexto | Seguridad percibida, vida urbana, identidad | Accesos, cierros, primer piso, antejardín | Prat-Lira: hall de doble altura, reja de 1,40 m |
| Programa y distribución | Vender unidades eficientes y habitables | Mix de tipologías, recintos, cocina integrada | 52 % de la oferta nacional < 50 m²; multifamily del Gran Santiago: 41,5 m² medio y 47,8 % de 1D1B |
| Circulaciones y núcleos | Evacuación, costo por m² vendible | Núcleos, pasillos, escaleras | OGUC 4.2: 40 m a escalera, 1,10 m de ancho |
| Modulación y grilla | Estructura repetitiva y costo | Piso tipo, ejes, ritmo de vanos | Prat-Lira: 2,50 m piso a piso, ritmo de 120 + 130 cm (cotas de elevación) |
| Proporción de fachada | Identidad y armonía | Relación vano/muro, retranqueos | Sin dato normativo |
| Materialidad | Durabilidad, mantención, presupuesto, identidad | Revestimientos, terminaciones | EETT (no dibujada en elevaciones) |
| Vistas y privacidad | Valor de venta y confort | Posición de ventanas, terrazas, cierros | `IsOutlookDesirable` rara vez llena; sin fuente verificada de criterios cuantitativos |
| Ventas inmobiliarias | Cumplir lo ofrecido | m² vendibles, estacionamientos, tipologías | LGUC: lo ofrecido en la publicidad se incorpora al contrato |

Nota de honestidad: para *vistas, privacidad y proporción de fachada* no encontré fuentes cuantitativas verificables; son criterios de oficio y los marqué como `supuesto` o de confianza media en el dataset.

### 2.6 Habitabilidad mínima (OGUC Título 4, verificado en el texto BCN del 02-10-2026)

| Artículo | Exigencia verificada |
|---|---|
| 4.1.1 | Altura mínima piso a cielo 2,30 m en obra terminada (2 m bajo vigas e instalaciones). **Vigente desde 2002** según anotación BCN (D. 217/2002) |
| 4.1.2 | Todo local habitable con al menos una ventana al exterior; **dormitorios con distancia libre horizontal de 1,5 m** frente a la ventana. Se admiten ventanas fijas selladas con ductos o climatización con respaldo, salvo dormitorios y recintos con artefactos de combustión |
| 4.1.3 | Baños, cocinas y lavaderos sin ventana: ducto individual o colectivo de ≥ 0,16 m², exclusivo, indicado en planos de arquitectura y estructura; sale 1 m sobre la cubierta y a 3 m de obstáculos |
| 4.1.6 | Entre unidades: ≥ 45 dB(A) de aislación aérea; ≤ 75 dB de impacto en entrepisos |
| 4.1.7 | Ruta accesible: ancho ≥ 1,10 m (1,50 m si atiende público), rampa 8 % hasta 9 m, desnivel entre juntas ≤ 0,5 cm |
| 4.1.10 | Envolvente térmica en uso residencial: transmitancia, condensación, infiltración y ventilación; acreditable con listado oficial, ensayo o memoria; **la propone el arquitecto en las EETT** |
| 4.1.13 / 4.1.14 | Distancias libres frente a vanos de recintos habitables entre edificios no contiguos: 4 m (vano hasta 3,5 m de altura), 6 m (hasta 7 m), 8 m (sobre 7 m); dentro de un mismo edificio, 6 m entre fachadas con vano y 3 m si una no tiene vano |
| 4.1.16 / 4.1.17 | Aguas lluvias canalizadas, no derramadas a la vía pública; reutilización de aguas grises obligatoria desde 5.000 m² (optativa en vivienda) |
| 4.2.6 / 4.2.7 / 4.2.11 | Altura libre en vías de evacuación 2,10 m; baranda ≥ 0,95 m con 50-100 kg/m; huella ≥ 0,28 m, contrahuella 0,13-0,18 m |
| 4.2.13 / 4.2.18 / 4.2.24 | 40 m (60 m con rociadores) de la puerta a la escalera; pasillo ≥ 1,10 m; puerta de escape con hoja nominal ≥ 0,85 m |
| 4.3.5 / 4.3.6 / 4.3.7 / 4.3.14 | Resistencia al fuego por tipo de elemento; muro cortina con relleno F-60 y, desde 10 pisos, dinteles y antepechos F-60; zona vertical de seguridad desde 7 pisos; muros cortafuego se prolongan 0,50 m sobre la cubierta |

**DS 49** (Fondo Solidario, Cuadro Normativo 2026) solo aplica a vivienda subsidiada. Como referencia de habitabilidad mínima por recinto: estar-comedor 9,40 m² (ancho 2,10 m), dormitorio principal 7,20 m² (2,60 m), segundo dormitorio 7,00 m² (2,20 m), baño 2,50 m² (3,50 m² con lavadora; ancho 1,10 m), cocina 4,00 m² (5,00 m² con lavadora; ancho 1,30 m). La lógica del cuadro es útil: **verifica que el mobiliario mínimo quepa**, no solo la superficie.

### 2.7 Qué se puede cambiar y qué no: la taxonomía

Cuatro niveles (definiciones completas en el JSON):

| Nivel | Nombre | Regla | Elementos |
|---|---|---|---|
| N0 | Libre | Sin efecto sobre intención, seguridad ni norma; se registra y se revisa el presupuesto | 1 |
| N1 | Equivalencia de desempeño | Especificación sustituible por otra con desempeño medible igual o mayor y apariencia equivalente si es visible; se actualizan EETT | 16 |
| N2 | Validación del arquitecto | Toca intención, composición, programa vendido o requiere modificación del permiso; la IA propone, el arquitecto firma | 20 |
| N3 | No modificable | Estructura, seguridad, límites normativos, programa contractual; requiere rediseño y nueva tramitación | 29 |

**Cómo decide la IA el nivel** (preguntas en este orden; el primer "sí" de las preguntas 1 a 3 fija el nivel y la pregunta 4 es un modificador posterior):

1. ¿Es estructura, seguridad de vida (evacuación, fuego, caída), un límite normativo medido o un compromiso contractual con compradores? → **N3**.
2. ¿Cambia la posición, forma, dimensión o proporción de algo visible desde la calle o desde las unidades, el programa de espacios comunes o el uso de la cubierta? → **N2**.
3. ¿Cambia un material, producto o solución por otra que se puede probar equivalente con ficha, ensayo o listado oficial, sin cambiar lo visible? → **N1**.
4. Modificador: si el cambio depende de una holgura numérica (altura libre, superficie común, carga de losa, distancia entre fachadas), se evalúa contra esa holgura; si la supera, el elemento sube a N3.
5. Si ninguna de las anteriores aplica → **N0**.

Ejemplos de la capa "especificación vs intención" (el criterio central que pidió la misión):

| De especificación (sustituible con equivalencia) | De intención (no tocar sin el arquitecto) |
|---|---|
| Aislación térmica (EIFS vs otra con igual R y fuego) | Ritmo y modulación de fachada |
| Vidrio y perfil en el mismo vano | Tamaño, posición y proporción de vanos |
| Revestimiento con igual color, textura y despiece | Color, textura o materialidad visible nueva |
| Mezcla de hormigón oculto (con visto bueno del calculista) | Hormigón a la vista |
| Pavimento exterior fuera de la ruta accesible | Posición de accesos y cierros |
| Vegetación de antejardín con la misma función | Arbolado existente y relación con el contexto |
| Pavimento interior con igual acústica y espesor | Distribución interior de la unidad |
| Artefactos sanitarios y luminarias | Programa de espacios comunes; salas técnicas fuera de unidades habitables |
| Especies de un techo verde ya proyectado | Nuevo uso de la cubierta (verde, solar, huerto) |
| Acabado de baranda (misma altura, carga y transparencia) | Geometría de barandas y antepechos (N3) |

Resumen por grupo (66 elementos): Envolvente y cubierta 15; Circulación y seguridad 12; Terminaciones e instalaciones 11; Implantación y contexto 10; Programa y distribución 9; Estructura 6 (resumen, detalle en Z14); Contexto legal 3.

### 2.8 Mapeo de las 49 intervenciones de NETEO

Cada intervención se mapeó a los elementos que **modifica** (fijan el nivel de aprobación) y los que **debe verificar sin cambiarlos** (generan condiciones, por ejemplo carga de losa para Z14). Resultado:

| Ámbito | Intervenciones | N1 | N2 | N3 |
|---|---|---|---|---|
| Dentro del predio de un proyecto con permiso | 24 | 6 | 18 | 0 |
| Espacio libre del predio (parque, humedal) | 7 | 4 | 3 | 0 |
| Espacio público (calle, cauce): decide el municipio | 11 | 8 | 3 | 0 |
| Solo anteproyecto u obra nueva | 7 | 0 | 1 | 6 |
| **Total** | **49** | **18** | **25** | **6** |

Las 6 N1 con permiso: `techo_frio_alto_albedo`, `edificio_hormigon_bajo_carbono`, `agua_lecho_seco_piedra`, `suelo_despavimentacion`, `suelo_jardin_seco_xerofito`, `suelo_pradera_nativa`. Las intervenciones de fachada y techo que más impacto prometen son N2 (14 de 16) y 12 de esas 16 requieren además verificación estructural (Z14); en total 16 de las 49 tocan o deben verificar estructura. Detalle por intervención en `scratch/Z13/intervenciones_vs_modificabilidad.csv` y en la clave `mapeo_intervenciones` del JSON.

### 2.9 Cómo puede la IA inferir la intención (y qué no puede)

| Método | Qué infiere | Evidencia | Confiabilidad |
|---|---|---|---|
| Reglas sobre geometría y IFC | Función de recinto por nombre, núcleos, fachadas exteriores, huella, **holguras** (altura libre − 2,30 m; común/útil − 20 %) | Análisis del Duplex y de Prat-Lira | Alta para holguras si el dato existe; media para el resto |
| Detección de repetición | Piso tipo, módulo de fachada y grilla → candidato a "ritmo" (N2) | Prat-Lira: niveles cada 2,50 m, 409 departamentos en pocas tipologías | Alta para detectar repetición; no explica por qué |
| Reglas normativas codificadas (OGUC) | Límites N3 y mínimos de habitabilidad | Sección 2.6 | Alta, si la versión de la norma es la vigente al permiso (la altura mínima cambió en 2002) |
| LLM sobre texto (DIA, EETT, folleto) | Declaraciones de intención y especificación ("EIFS", "salas técnicas en subterráneo", "pasillos con luz natural") | Prat-Lira DIA | Media. Exigir cita textual y página; sin cita, el hallazgo no vale |
| GNN, LLM o VLM para función de recintos | Tipo de recinto cuando falta el nombre | Energies 2022 (GNN); J. Build. Eng. 2024 (STS + LLM); tesis TUM 2026 (VLM mejor que LLM); eCAADe 2025 (los autores reportan 100 % en clasificación de bloques, 98 % en masas de espacio y hasta 96 % de similitud en consultas Cypher) | Media; los dormitorios son los más mal clasificados |
| Preguntas al arquitecto | Prioridades, no negociables, criterio estético | Molavi et al. (2003): 30 años de investigación en design rationale no lograron hacerlo práctico por el costo de capturarlo; proponen reusar los documentos que ya se producen | Alta, pero hay que mantenerlas pocas |
| Registro de decisiones del usuario (IBIS, "design episodes") | Intención explícita para proyectos futuros | Conklin y Yakemovic (1991); add-in Revit de CAADRIA 2022 | Alta, costo de captura |

**Lo que la IA no puede inferir** (debe preguntarse o declararse desconocido): por qué se eligió el ritmo y los materiales; vistas deseadas; compromisos con compradores (qué unidades tienen promesa); acuerdos con vecinos o con la DOM; preferencias del mandante; si un elemento ya fue "optimizado" por el equipo; patrimonio no declarado; calidad percibida. Wyke et al. documentan en la industria danesa que el design rationale casi nunca se registra y vive implícito en CAD, correos y actas.

### 2.10 Value engineering que destruye arquitectura: evidencia

- **Chen, Lyu y Pitt (2026)**: la pérdida de intención ocurre sobre todo en el paso diseño → construcción y construcción → operación; causas: falta de documentación de la razón, simplificación del modelo en la entrega, comunicación fragmentada y ausencia de metadatos. **n = 14** (8 arquitectos), por eso es evidencia débil.
- **Nairobi (N = 288)**: en 70 % de los proyectos el value engineering se aplica como recorte de costos y no para crear valor; 96 % lo extiende a la fase de construcción contra la recomendación de los expertos.
- **Arquitectos sudafricanos**: donde se usó value management fue siempre guiado por minimizar costos.
- **AIA-MBA Joint Committee (EE. UU.)**: las sustituciones posteriores a la licitación se consideran value engineering; recomienda definir producto base y alternativas aceptables con modelo y marca, y desaconseja "o equivalente" sin criterio.

No encontré un estudio chileno verificable. La conclusión práctica para el producto: cada propuesta N1 debe llevar **criterio de equivalencia medible** (campo `criterio_de_equivalencia` del dataset) y cada N2 un dossier; así el cambio no queda como "o equivalente".

### 2.11 Marco legal que condiciona al arquitecto y al mandante

- **Ley 17.336, art. 14**: el autor puede oponerse a toda deformación, mutilación o modificación hecha sin consentimiento. **Art. 71 G**: en obras de arquitectura el propietario puede introducir modificaciones sin consentimiento del autor, que solo puede oponerse a que se use su nombre. Una tesis de la U. de Chile (2016) sostiene que la excepción no es absoluta frente a la mutilación o deformación. No es asesoría legal.
- **Modificación de proyecto**: cambios a lo aprobado se tramitan ante la DOM (formato MINVU 15-2; Z15 la ubica en OGUC 5.1.17, que no verifiqué por mi cuenta); el detalle lo cubre Z15.
- **Venta en verde**: lo ofrecido en la publicidad se incorpora al contrato (LGUC, texto del D. 458/1975); la Circular Interpretativa SERNAC RE 495/2023 aplica la Ley del Consumidor a reservas y promesas; el caso SERNAC con Constructora Santa Beatriz declaró abusiva la cláusula que permitía modificar planos unilateralmente.
- **Consecuencia**: el software necesita un dato comercial que ningún plano ni IFC trae: **qué unidades y qué terminaciones tienen promesa firmada**. Ver elemento `leg_promesa_compraventa`.

---

## 3. Fuentes verificadas

Clasificación: A oficial estructurado directo · B oficial que requiere extracción · C abierto no oficial o colaborativo · D estimado · E inaccesible. Todas consultadas el 2026-12-05.

| ID | Fuente | Organismo | URL exacta | Clase |
|---|---|---|---|---|
| S01 | OGUC Título 4 Cap. 1 (4.1.1 a 4.1.17), versión BCN 02-10-2026 | MINVU / BCN (leído vía espejo modulor.cl) | https://modulor.cl/oguc/titulo-4/capitulo-1/de-las-condiciones-de-habitabilidad/ · https://www.bcn.cl/leychile/navegar?idNorma=8201 | B |
| S02 | Formato Tipo 15-1 Informe Favorable de Revisor Independiente (julio 2026), checklist de Cap. 1-3 del Título 4 | MINVU | https://www.minvu.gob.cl/wp-content/uploads/2019/07/15-1-Solicitud-de-Permiso-o-DJ_JULIO-2026.pdf | B |
| S03 | OGUC arts. 5.1.5 y 5.1.6 | MINVU / BCN (vía modulor.cl) | https://modulor.cl/oguc/titulo-5/capitulo-1/disposiciones-generales-y-permisos-de-edificacion/ | B |
| S04 | DIA "Edificio Prat - Lira", expediente 2141091964: Anexo 3 Planos de Arquitectura y Descripción del Proyecto | SEA / Inmobiliaria Paz SpA | http://seia.sea.gob.cl/expediente/ficha/fichaPrincipal.php?id_expediente=2141091964&modo=ficha · http://seia.sea.gob.cl/archivos/2018/07/30/Anexo_N_3_Planos.rar · http://seia.sea.gob.cl/archivos/2018/07/30/Descripcion_Del_Proyecto_O_Actividad.pdf | B |
| S05 | OGUC arts. 6.1.2 y 6.1.5; DDU 110 | MINVU | https://modulor.cl/oguc/titulo-6/capitulo-1/disposiciones-generales-y-definiciones/ · https://www.minvu.gob.cl/wp-content/uploads/2019/06/Cir110.pdf | B |
| S06 | DFL 2 de 1959, arts. 1 y 14 | Min. Hacienda / BCN | https://www.bcn.cl/leychile/navegar?idNorma=3483 | A |
| S07 | Ley 17.336 arts. 14 y 71 G; tesis Molina Necul 2016 | WIPO Lex / BCN / U. de Chile | https://www.wipo.int/wipolex/es/legislation/details/18880 · https://repositorio.uchile.cl/handle/2250/146466 | B / C |
| S08 | Cuadro Normativo Abreviado, Fondo Solidario D.S. 49 | MINVU | https://www.minvu.gob.cl/wp-content/uploads/2026/08/Cuadro-Normativo-Abreviado-Llamado.pdf | B |
| S09 | Estándares de Construcción Sustentable para Viviendas, Tomo II Energía §2.2.1 | MINVU | https://csustentable.minvu.gob.cl/wp-content/uploads/2018/03/EST%C3%81NDARES-DE-CONSTRUCCI%C3%93N-SUSTENTABLE-PARA-VIVIENDAS-DE-CHILE-TOMO-II-ENERGIA.pdf | B |
| S10 | Duplex Apartment IFC (Duplex_A_20110907.ifc) | buildingSMART Community | https://github.com/buildingsmart-community/Community-Sample-Test-Files/tree/main/IFC%202.3.0.1%20(IFC%202x3)/Duplex%20Apartment | C |
| S11 | Estándar BIM para Proyectos Públicos y Matriz de Información de Entidades; revisor IFC Studio | CORFO / Planbim | https://planbim.gitbook.io/matriz-de-informacion-de-entidades-bim · https://revisionifc.ifcstudio.cl/ | B |
| S12 | Chen, Lyu y Pitt (2026), KADSA 2:588-616 | UCL | https://discovery.ucl.ac.uk/id/eprint/10226567/7/Lyu_Paper16.pdf | C |
| S13 | Wyke, Jensen y Svidt, design rationale en la industria danesa | Aalborg U. | https://vbn.aau.dk/ws/portalfiles/portal/465953393/Design_rationale_documentation_and_exchange_in_the_Danish.pdf | C |
| S14 | Molavi et al. 2003; Conklin y Yakemovic 1991; Regli et al. 1997 | ASCE / ACM / Drexel | https://ascelibrary.com/doi/10.1061/%28ASCE%291076-0431%282003%299%3A2%2862%29 | C |
| S15 | AIA-MBA Joint Committee, Bidding C-6 | AIA / MBA | https://aiambajointcommittee.org/bidding/ | C |
| S16 | Estudios de value engineering (Nairobi; arquitectos sudafricanos) | Revistas | https://doi.org/10.66563/k5401c12 · https://doi.org/10.1108/14714171011037192 | C |
| S17 | Enriquecimiento semántico de IFC (GNN, STS+LLM, LLM/VLM) | MDPI / Elsevier / TUM | https://www.mdpi.com/1996-1073/15/8/2937 · https://doi.org/10.1016/j.jobe.2024.110312 · https://mediatum.ub.tum.de/doc/1859322/document.pdf | C |
| S18 | Mercado: CChC INI 2T2025, BDO Multifamily 52, Colliers 4T2025 | CChC / BDO / Colliers | https://cchc.cl/documents/431409/539255/Informe%2BNacional%2BInmobiliario%2BINI%2B2do%2Btrimestre%2B2025%2B-%2BOrlando%2BRobles.pdf/5d9834be-97b3-11e6-cb03-a8e45c7be330?t=1756830164249 | B / C |
| S19 | SERNAC Circular RE 495/2023; caso Santa Beatriz (Morales y Gatica 2021) | SERNAC / Rev. de Derecho | https://www.sernac.cl/portal/618/articles-84778_archivo_01.pdf · https://doi.org/10.21703/issn0717-0599/2021.n38-08 | B |
| S20 | Decreto 28/2015 MINVU; DDU 503 (2024) | MINVU / BCN | https://www.bcn.cl/leychile/Navegar?idNorma=1078876 | B |
| S21 | Análisis propio del Duplex (ifcopenshell) | Z13 | `scratch/Z13/` | C |
| S22 | Repo Infra-2026 (`_borrador_ingesta.md`, `arquitectura_sistema.md`, `intervenciones.json`) | Equipo | ruta local | A |

---

## 4. Datos efectivamente disponibles

| Archivo | Contenido |
|---|---|
| `data/element_modifiability_architecture.json` | 66 elementos con nivel, capa, criterio protector, razón, dato necesario, vista en IFC y en plano, criterio de equivalencia, umbrales verificados con fuente, fuentes, tipo y confianza; 22 fuentes; mapeo de 49 intervenciones |
| `data/element_modifiability_architecture.csv` | Los 66 elementos en formato tabular |
| `scratch/Z13/intervenciones_vs_modificabilidad.csv` | Mapeo de las 49 intervenciones (elementos que modifica y que verifica, nivel, condiciones) |
| `scratch/Z13/seia/` | DIA de Prat-Lira: lista de documentos, Anexo 3 en RAR, PDF de arquitectura extraído, texto de las láminas (`planos_arq.txt`), texto de la descripción, imágenes de láminas |
| `scratch/Z13/prat_lira_deptos_parsed.json` | 409 departamentos con útil, media terraza y total |
| `scratch/Z13/ifc/Duplex_A_20110907.ifc` y `ifc_duplex_*.json` | IFC y resultados de inventario, Psets, relleno de propiedades y ventanas por recinto |
| `scratch/Z13/minvu_15_1.txt`, `oguc_t4c1.txt`, `t5c1.txt` | Texto extraído de la checklist y de la OGUC |
| `scratch/Z13/build_dataset.py` | Script que genera todo el dataset (reproducible) |

---

## 5. Pruebas de acceso

| Consulta o comando (2026-12-05) | Resultado |
|---|---|
| `mcp_list_servers` | Solo Playwright y linear: **el servidor Croma del briefing no estaba disponible**. Usé `web_search`, `webfetch`, `curl` y `uv run` |
| `curl` a `https://seia.sea.gob.cl/expediente/xhr_documentos.php?id_expediente=2141091964` | 200, 94.624 B: lista de 70 documentos del expediente |
| `curl` a `https://seia.sea.gob.cl/documentos/documento.php?idDocumento=2141091968` | 200, 21.000 B: DIA con enlaces a los anexos |
| `curl` a `http://seia.sea.gob.cl/archivos/2018/07/30/Anexo_N_3_Planos.rar` | 200, 20.796.626 B, RAR v4 con 7 PDF (la petición `HEAD` respondió `text/html`, engañosa) |
| Extracción RAR con `uv run --with unrar-cffi` (el módulo es `unrar.cffi`, no `unrar_cffi`) | OK: `1. Planos de Arquitectura.pdf`, 13.548.799 B |
| `pypdf` sobre el PDF de arquitectura | **Falló**: `LimitReachedError: Reached maximum number of tokens per stream` (dibujo CAD denso) |
| `pymupdf` sobre el mismo PDF | OK: 13 páginas, texto vectorial extraído; render a PNG para inspección |
| `webfetch` del PDF de UCL | Devolvió binario ilegible; usé `curl` + `pymupdf` (29 páginas) |
| `curl` a `https://modulor.cl/oguc/titulo-5/capitulo-1/de-los-permisos-de-edificacion/` | 404 (URL inventada); la correcta es `.../disposiciones-generales-y-permisos-de-edificacion/` |
| `curl` al IFC en `media.githubusercontent.com` (Git LFS) | 200, 2.380.763 B; SHA-256 igual al de Z10 y Z14 |
| `ifcopenshell` 4 scripts | OK; esquema y plantillas Pset IFC4 consultadas sin red |
| Exploración web de estudios chilenos de value engineering y de un expediente DOM completo | **No encontré** un expediente aprobado de DOM publicado con láminas, ni estudios chilenos de VE |

Costo y condiciones: todas las fuentes usadas son de acceso libre sin clave. El archivo del SEIA es público.

---

## 6. Ejemplos reales: qué intención se extrae de cada fuente

| Dimensión | Planos Prat-Lira (PDF vectorial) | DIA Prat-Lira (texto) | IFC Duplex |
|---|---|---|---|
| Programa y mix | **Sí**: 409 unidades, tamaños, cuadro de superficies | Resumen | Parcial: 2 unidades, función de recintos por nombre |
| Alturas y modulación | **Sí**: 2,50 m piso a piso, 2,35 m libre | No | Parcial (elevaciones de pisos y alturas de recintos) |
| Holguras normativas | **Sí**, calculables (5 cm, 22,4 m²) | No | No (faltan norma y superficies común/útil) |
| Circulación y evacuación | **Sí**: escaleras, pasillos, distancias, F-xx | Resumen | Parcial (IfcStair) |
| Materialidad | **No** en láminas (elevaciones sin leyenda) | **Sí**: EIFS, PVC termopanel, LED, convectores | Parcial: capas con nombre y espesor; acabados con texto de plantilla |
| Orientación | Flecha de norte | Descripción general | **No**: ubicación por defecto (Chicago) |
| Estructura | Solo indirecta | No | Parcial y poco confiable (`LoadBearing`) |
| Intención declarada | No | **Sí**: pasillos con luz, salas técnicas en subterráneo, jardines | **No** (0 objetos de restricción o documento) |
| Compromisos comerciales | No | No | No |
| Georreferencia | Emplazamiento acotado, sin coordenadas | Dirección | No |

Cada columna aporta algo que las otras no: **ninguna sola fuente basta**. La combinación mínima viable para NETEO es planos + EETT/DIA + datos comerciales.

---

## 7. Cobertura

- **Geográfica**: un edificio residencial de 9 pisos en Santiago centro (zona B del plan regulador) y un dúplex genérico estadounidense. Normas OGUC de aplicación nacional; el PRC y los planes de descontaminación (por ejemplo para Región Metropolitana) pueden endurecer exigencias y no se estudiaron.
- **Temporal**: planos de junio de 2018; normas OGUC en versión BCN del 02-10-2026; mercado 2025.
- **Tipologías**: vivienda colectiva en altura de hormigón. No cubre vivienda unifamiliar, albañilería confinada, madera, equipamiento ni oficinas.

## 8. Limitaciones

- **Una sola muestra real** de láminas de arquitectura. No obtuve un permiso aprobado de la DOM ni EETT completas de ningún proyecto; la materialidad de Prat-Lira solo la conozco por la DIA.
- Los **niveles de modificabilidad son un criterio propuesto por Z13**, no una norma. Los umbrales numéricos sí están verificados, pero la asignación de nivel por elemento es juicio razonado (tipo `literatura`, `supuesto` u `oficial` marcado en cada registro).
- **No evalué costos** (Z02), **ni cálculos estructurales** (Z14), **ni trámites** (Z15).
- Criterios de vistas, privacidad y proporción de fachada: sin fuente cuantitativa.
- Interpretaciones sin confirmar: que Prat-Lira esté acogido a vivienda económica; significado de las siglas "TDA", "R", "L" y "V/F".
- Mi análisis de orientación de ventanas del Duplex tiene ambigüedad de sentido y no se usó para conclusiones.
- El estudio UCL tiene n = 14; los estudios de value engineering son de otros países.
- Ordenanzas municipales de arbolado y copropiedad (Ley 21.442) no verificadas.
- No cruce con `Infra-2026/accesschile/`.

## 9. Oportunidades de innovación

1. **"Presupuesto de holguras"**: calcular automáticamente cuánto margen tiene el proyecto antes de romper una regla (altura libre −2,30 m, común/útil −20 %, carga de losa, distancias del 4.1.13). En Prat-Lira: 5 cm y 22,4 m². Ningún competidor que lea solo geometría las ve. Es un diferenciador técnico defendible ante el jurado (Implementación técnica).
2. **Tarjeta de intención por elemento**: ficha con nivel, razón, evidencia (cita textual con página) y quién la validó; se escribe de vuelta al IFC como `IfcObjective` con `DESIGNINTENT` y se exporta como PDF.
3. **Dossier de una página para el arquitecto** por cada propuesta N2: imagen antes/después, qué cambia y qué no, cifras (m², CAPEX, carbono), norma, 3 preguntas concretas. Convierte la barrera "el arquitecto no confía" en el flujo del producto.
4. **Lectura de la DIA y las EETT con un LLM bajo regla de cita obligatoria**: extrae las declaraciones de intención y especificación y las clasifica (patrón de la gramática de restricciones ya diseñado en `arquitectura_sistema.md` §3.3: la IA propone, el verificador determinista dispone).
5. **Detector de IFC sucio**: reglas que detectan los tres patrones del Duplex (propiedad con nombre como valor, `LoadBearing` incoherente con `Structural`, ubicación por defecto) y degradan la confianza en vez de actuar.
6. **Biblioteca de equivalencias N1** con criterio medible (R, U, Rw, F-xx, ΔE, f'c): cada sustitución propuesta cita ficha o listado oficial y mantiene la trazabilidad. Responde directamente a la crítica de AIA-MBA al "o equivalente".

## 10. Recomendaciones para el MVP (cómo encaja en Zero Extra Budget)

**Principio**: ahorrar CAPEX donde el cambio es N1 y proponer, no aplicar, donde es N2. Nada en N3.

Pipeline de cinco compuertas, cada una con salida visible en el visor 3D:

| # | Compuerta | Qué hace | Dato mínimo |
|---|---|---|---|
| G0 | Contexto | Pregunta si hay permiso vigente y promesas de compraventa; carga EETT o DIA | Lista de unidades prometidas (pregunta única de alto valor) |
| G1 | Filtro duro (N3) | Descarta propuestas que tocan estructura, evacuación, fuego, volumen, programa prometido | Taxonomía del JSON |
| G2 | Holguras | Calcula los márgenes de altura libre, común/útil, carga y distancias; las muestra como "presupuesto de holgura" | Cortes, cuadro de superficies, tabla de normas |
| G3 | N1 automáticas | Propone sustituciones con criterio de equivalencia y ahorro de CAPEX (Z02) | EETT, listado de precios |
| G4 | N2 con dossier | Prepara un paquete para el arquitecto, sin aplicar nada | Imagen del visor, cifras |

**Qué construir primero** (orden):
1. Cargar `element_modifiability_architecture.json` como tabla de decisión en el motor (sustituye el `bloquear: ["fachadas", ...]` global).
2. Extender el esquema de escena con `elementos[].modificabilidad`, `holguras` y `restricciones_programa`.
3. Calcular las holguras de altura libre y superficie común (las dos más baratas de implementar y de mayor efecto demostrable).
4. Detector de IFC sucio y degradación de confianza.
5. Escritura de `IfcObjective/DESIGNINTENT` al exportar.

**Qué demostrar al jurado con Prat-Lira**: (a) el visor lee 409 unidades y los 2,50 m de modulación; (b) marca en rojo los 5 cm y los 22,4 m²; (c) propone solo las intervenciones N1 que caben (techo frío, aislación o vidrio equivalente) y arma un dossier para el techo verde (N2) con la advertencia de la superficie común.

**Preguntas máximas al arquitecto** (en el orden de valor): ¿qué unidades tienen promesa? ¿Qué materiales son parte de la identidad (no sustituibles)? ¿Hay vistas o fachadas prioritarias? ¿Se acepta cambio de color en cubiertas y fachadas ocultas? ¿Se pueden usar la azotea o el antejardín? ¿Hay compromisos con vecinos o la municipalidad? ¿Qué holguras conoce y quiere conservar?

## 11. Preguntas pendientes

1. ¿Existe en alguna municipalidad un expediente aprobado completo con EETT descargable? Convendría pedirlo por Ley de Transparencia o consultar DOM en Línea.
2. ¿El estándar CES es obligatorio para algún tipo de proyecto o solo voluntario?
3. ¿Qué dice el PRC de Santiago (zona B) sobre cierros, antejardines y publicidad en fachada? ¿Y qué ordenanzas municipales protegen el arbolado?
4. ¿Cómo regula la Ley 21.442 de copropiedad inmobiliaria los cambios en fachada y cubierta de edificios ya vendidos? (relevante para `fachada_trepadora_cables` y `techo_*`).
5. ¿Qué tan frecuente es que los IFC de proyectos chilenos cumplan el Estándar BIM de Planbim? Probar con IFC reales de licitaciones públicas.
6. Decodificar las siglas "TDA", "R", "L" y "V/F" de las plantas de Prat-Lira.
7. Verificar si el cómputo del 50 % de superficie techada y abierta (OGUC 5.1.11) aplica a las terrazas de Prat-Lira.

## 12. Qué confirma, corrige o refuta del repo

**Confirma**
- `_borrador_ingesta.md`: "no confiar ciegamente en la clase IFC" y "ubicación por defecto = sin georreferencia". El Duplex lo confirma con pisos terminados modelados como `IfcSlab`, cubierta con `IsExternal = False` y localización en Chicago (el borrador vio Boston).
- `_borrador_ingesta.md`: la huella por casco convexo sobreestima formas en L. Prat-Lira es un volumen en "L" de 9 pisos con patio interior; el casco convexo cubriría el patio.
- `intervenciones.json` `restricciones.requiere` y `normativa`: las intervenciones de fachada y techo exigen verificación estructural (carga entre 5 y 1.500 kg/m²). Se confirma y se completa con el nivel de aprobación.
- `intervenciones.json` `techo_extensivo`: "verificación estructural de losa existente" y `fachada_trepadora`: "copropiedad: acuerdo de asamblea". Coherentes con N2.

**Completa**
- `arquitectura_sistema.md` §2 (esquema `neteo-escena/0.1`) modela geometría, `patrimonio` y `altura_fuente`, pero **no tiene campos de intención, holgura ni compromiso comercial**. Propongo `elementos[].modificabilidad`, `holguras{}`, `restricciones_programa` y `promesas`.
- `intervenciones.json` no tiene campo de nivel de aprobación ni ámbito (predio, espacio público, anteproyecto). El mapeo del JSON de Z13 lo agrega.

**Corrige o matiza**
- `arquitectura_sistema.md` §3.1: `bloquear: ["edificios_volumen", "calles", "techos", "fachadas", "suelo"]` es demasiado grueso. "Fachadas" y "techos" bloquean subelementos N1 (aislación, vidrio en el mismo vano, revestimiento equivalente, membrana de cubierta) donde está el ahorro seguro de CAPEX. Debe bajarse a nivel de elemento.
- `arquitectura_sistema.md` §3.1: `carga_techo_max_kg_m2: 150 // sin cálculo estructural` es una regla aceptable, pero no sustituye el límite de **superficie común** si el techo pasa a ser habitable (N3 en Prat-Lira).
- `intervenciones.json` `edificio_terrazas_cielo`: "terrazas abiertas no computan en constructibilidad". Matiz: según la DDU 110 la superficie **techada** y abierta lateralmente se computa al 50 % (art. 5.1.11); solo la descubierta no cuenta. Revisar con Z08/Z15.
- `intervenciones.json` incluye 7 intervenciones de obra nueva (anteproyecto) y 11 de espacio público dentro del mismo catálogo que las de edificio con permiso. Para Zero Extra Budget (proyecto ya diseñado) solo 24 de 49 aplican directamente al predio con permiso.

**Refuta**: nada. No hay en el material revisado una afirmación del repo contradicha por mis datos.

---

## Notas para otros agentes

- **Z14 (estructura)**: coincido con su hallazgo independiente: `Pset_*Common.LoadBearing` no es confiable (20 de 20 losas del Duplex, incluyendo pisos terminados, figuran como portantes mientras el parámetro estructural dice `False`). Prat-Lira: losa de 0,15 m, muros de hormigón; el Anexo 3 incluye plano de profundidad de napa freática y proyecto de aguas lluvias (`scratch/Z13/seia/`). 16 de las 49 intervenciones (12 de las 16 de fachada y techo) tocan o deben verificar estructura (ver `elementos_a_verificar` y `elementos_que_modifica` con prefijo `est_`).
- **Z15 (tramitación)**: el formulario MINVU 15-2 es la "modificación de proyecto"; el formato 15-1 lista qué verifica el revisor independiente. Dos restricciones numéricas que ninguna geometría detecta (altura libre y superficie común) causarían una modificación de permiso. Ley 17.336 art. 71 G: el propietario puede modificar obras de arquitectura.
- **Z16 (integración)**: la regla de decisión de 5 preguntas de la sección 2.7 y las 5 compuertas de la sección 10 son directamente reutilizables. Sugiero que el modelo de razonamiento combine niveles N0-N3 con las otras cuatro dimensiones: estructural eleva a N3, normativa y seguridad elevan a N3, económica no cambia el nivel pero sí el orden de propuesta.
- **Z02 (presupuesto)**: los ahorros CAPEX seguros están en elementos N1; el criterio de equivalencia de cada uno está en el JSON. Prat-Lira ya incorpora EIFS, termopanel, LED con sensores, WC de doble descarga y griferías con aireador: no se pueden "proponer como mejora" porque ya están.
- **Z06 (diseño pasivo)**: CES §2.2.1: 90 % de recintos habitables con ≥ 1 h de sol directo en el solsticio de invierno; vidrio oriente + poniente ≤ 50 % del norte; 90 % de sombreamiento efectivo en verano. Prat-Lira tiene planta tipo con pasillo central y departamentos a ambos lados (doble crujía) en un volumen en "L", por lo que hay unidades orientadas a todos los rumbos; no verifiqué su cumplimiento del CES.
- **Z12 (casos chilenos)**: el caso Prat-Lira (409 departamentos, 26.261 m², 26,9 millones de dólares según SEIA) está disponible con láminas descargables en el SEIA; es un buen caso base para pruebas del visor. Otros proyectos inmobiliarios con DIA (El Parrón, Barrio Parque Santiago, Edificio Independencia Huidobro) probablemente también traen Anexo de planos; no los descargué.
- **Z09 (datos y APIs)**: el SEIA permite listar documentos con `expediente/xhr_documentos.php?id_expediente=N` y obtener los anexos con `/archivos/AAAA/MM/DD/...`; muchos anexos son `.rar`. Con `uv run --with unrar-cffi` se extraen en Python (módulo `unrar.cffi.rarfile`). Es una fuente de planos reales de arquitectura para inmobiliarios sometidos al SEIA.
- **Z10 (BIM y optimización)**: la mayor parte del dato de intención no está en el IFC; está en PDF y DIA. El IFC debe tratarse como geometría más nombres, no como verdad.
