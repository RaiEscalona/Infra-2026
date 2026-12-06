# Z14 — Viabilidad estructural de las modificaciones que propone NETEO

Agente Z14 · Zero Extra Budget · fecha de consulta: 2026-12-05 · dataset: `data/structural_constraints.json` (+ `.csv`, 65 registros) · auxiliares: `scratch/Z14/`

---

## 1. Resumen ejecutivo

**Conclusión central.** En un edificio chileno de muros de hormigón armado (HA), casi todo lo que NETEO puede proponer en *techo, fachada y materiales* es estructuralmente viable **si es liviano o si se declara al calculista antes de dimensionar (obra nueva)**. Lo que casi nunca es viable sin ingeniero es tocar **muros, subterráneos, f'c o espesores**. La IA puede hacer chequeos de orden de magnitud (carga agregada vs. reserva, fracción de peso sísmico, saturación axial aproximada), pero **no puede certificar capacidad**: el IFC de arquitectura no trae cargas, armaduras ni modelo analítico.

Hallazgos que cambian el diseño del MVP (todos con cifra y fuente):

1. **El flag `LoadBearing` del IFC no es confiable.** En el IFC real *Duplex* (Revit) los 57 muros declaran el flag, pero solo 7 (12 %) son `True` y son los muros de fundación; los muros exteriores de bloque/ladrillo y los medianeros CMU salen `False`. Además 20 de 21 losas son `True` aunque Revit las marca `Structural=False` (incluye pisos de terminación). Con ese flag la densidad de muros da 0 % sobre la fundación. Regla: **False = desconocido**, nunca "se puede perforar".
2. **Ninguno de los 3 IFC probados permite verificar capacidad.** `IfcStructuralAnalysisModel`: 0 en Duplex y en el ejemplo de web-ifc; solo el IFC exportado desde ETABS lo trae (32 miembros de línea, 13 de superficie, 4 casos de carga) y ese archivo no tiene ningún `IfcWall` ni `IfcSlab`. Modelo físico y modelo analítico viven en archivos distintos.
3. **Un techo verde extensivo chileno pesa más que lo supuesto en el repo.** Manual UCentral/FONDEF (ene-2024): 120 kg/m² a 6 cm, 200 a 10 cm, 250 a 15 cm de sustrato; semi-intensivo 250–500; intensivo >500. El repo tenía 80–150 / 150–300 / 400–700. Una cubierta diseñada solo para mantención (1,0 kPa, NCh1537) tiene reserva mayorada de 160 kg/m² → admite **≤133 kg/m²** agregados sin refuerzo: cabe el de 6 cm, no el de 10 ni el de 15 cm.
4. **Bosquetes sobre podio: el rango del repo (1.000–1.500 kg/m²) es bajo.** 1 m de suelo húmedo compactado = 1.500–2.200 kg/m² (NCh1537 Anexo A) contra 300 kg/m² de sobrecarga de estacionamiento (NCh1537:2009): 5–7 veces. Solo obra nueva con ingeniero.
5. **Una jardinera de borde puede consumir el balcón entero.** Balcón de 1,2 m, sobrecarga 3,0 kPa (NCh1537:2009, ≤10 m²): jardineras de 175–345 kg/ml generan 81 %–152 % del momento de la sobrecarga de diseño. El repo (150–300 kg/ml) está bien, pero debe marcar "solo con ingeniero".
6. **El FV lastrado sobre losa plana pesa 30–100 kg/m², no 15–25.** Módulo Jinko de 27–28 kg en 2,58 m² = 10,5–10,8 kg/m²; con rieles 15–25; lastrado plano 30–60, alta inclinación/exposición 75–100. La regla de la SEC (RGR 02/2024): **memoria de cálculo si el peso FV ≥ 10 % del peso sísmico** (o ≥ 30 kW). En un edificio de 10 pisos, 60 kg/m² en toda la azotea es solo 0,6–0,8 %; un bosquete de 1.000 kg/m² en 5 pisos sería 19–25 %.
7. **Bajar el grado del hormigón puede romper el límite axial de los muros.** DS 60: Pu ≤ 0,35·f'c·Ag. Al pasar de G30 a G25 la razón axial sube 1,2×; el muro debe estar hoy en ≤0,29. En 2010 las razones iban de 0,05 a 0,45 (la mayoría 0,10–0,15) (NIST GCR 14-917-25). Con densidad de muros de 1,5 % y G30, un edificio de 12 pisos ya estaría en ≈0,33 (estimación propia, confianza baja).
8. **Cambió el marco normativo en 2026.** NCh433:2026 declarada oficial (D.E. 28, D.O. 10-ago-2026), vigente 6 meses después (≈10-feb-2027); NCh430:2026 aprobada por el INN en sept-2026 (~10 % más exigente que el DS 60; oficialización no verificada); NCh432:2025 (viento) oficial desde ago-2026 e incluye FV y equipos de techo; NCh1198:2024 y NCh3171 (edición 2017) ya oficiales (D.E. 54/2024). Hoy rigen aún NCh433 mod. 2009 + DS 61 y DS 60.
9. **Reparar cuesta caro y es evitable.** Reparar un edificio de muros HA (Viña del Mar, 11 pisos) costó ≈33 % del edificio nuevo (40 % de eso en estructura); otro edificio costó ≈33 % tras 1985 y ≈5 % tras 2010 (reparación de losas); caso Las Condes 2024: 360,92 UF por demoler un muro estructural; Limonares: 1.200 MM CLP por 9 edificios (2011); Hipólito Salas: ≈600 MM CLP por 30 departamentos (2016, estimado SERVIU).
10. **Revisor independiente (LGUC 116 bis A, OGUC 5.1.25):** obligatorio en conjuntos de vivienda ≥3 pisos, oficinas ≥3 pisos, uso público y edificios de emergencia. Es una variable que la app puede leer del programa del proyecto.

**Cómo encaja en Zero Extra Budget:** estructuralmente neutros o favorables al CAPEX: techo verde extensivo ligero que reemplaza grava (≈0 kg/m² neto), FV de rieles, aislación exterior ligera, cemento con adiciones (con descimbre verificado por madurez), ≤10 % de árido reciclado, techo frío. **Con costo estructural no cubierto por el presupuesto** (no pueden "pagarse" con ahorros operacionales): semi-intensivo/intensivo, bosquete, estanques de azotea, refuerzos, cualquier rediseño de muros. La app debe mostrarlos en rojo o proponerlos solo en obra nueva con la partida del calculista.

---

## 2. Hallazgos principales (cuantificados)

### 2.1 Tipología chilena dominante y por qué los muros casi no se tocan

| Rasgo | Cifra | Fuente |
|---|---|---|
| HA es la forma de construcción predominante sobre 4 pisos | "predominant form of construction" | Wallace et al., Earthquake Spectra 2012 |
| Edificios en zonas afectadas el 27F; con daño severo | ≈10.000; <1 % | U. de Chile, DIC, 25-nov-2026 |
| Inventario de edificios de muros HA y dañados | ≈2.000; 36 dañados (25 reparados, 8 demolidos, 2 pendientes) | Hube et al. (ACI 2018) |
| Densidad de muros (área muros / área planta) | 1,5–3,5 % histórico; ≤1 % en edificios recientes | Wood 1991 (cit. Aranda 2012); Bonelli et al. 2012 |
| Espesor de losas / muros típicos | losas 150–200 mm; muros 170–200 mm | Restrepo/Bonelli (ACI 2012); NIST GCR 14-917-25 |
| Subterráneos y fundación | 1–2 niveles de estacionamiento, radier/losa de fundación, casi sin pilotes | Restrepo/Bonelli (ACI 2012) |
| Peso por piso | 150–200 psf ≈ 730–980 kg/m² | NIST GCR 14-917-25 (cita Massone 2012) |
| Razón axial de muros (Pu/Ag·f'c) | 0,05–0,45; mayoría 0,10–0,15 | NIST GCR 14-917-25 |
| Dónde se dañó | 1.º y 2.º piso y 1.º subterráneo, cerca de irregularidades verticales (muros "bandera") | Jünemann 2015; Yáñez y Silva 2017; Concepción WCEE 2012 |
| Elementos del sistema resistente dañados | <10 % (poca redistribución inelástica) | WCEE 2012 Concepción |

**Por qué casi no se perforan ni eliminan** (síntesis con evidencia):
1. **Un mismo muro hace tres cosas**: carga gravitacional, resiste el sismo y es tabique divisorio/cortafuego entre unidades (la OGUC exigía muros divisorios entre viviendas; Calderón 2007, cit. Aranda 2012). Quitarlo cambia las tres.
2. **El diseño está gobernado por rigidez**: NCh433 limita la deriva de entrepiso a 0,002 h (Of96 5.9.2); AICE destaca que Chile tiene derivas "bastante más estrictas" que otros códigos. Menos muros = más deriva = incumple.
3. **Los muros son frágiles si fallan por compresión/corte** y ya trabajan con razón axial alta; DS 60 fija Pu ≤ 0,35 f'c Ag y verificación de inestabilidad si t < lu/16. NCh430:2026 agrega topes medibles (acortamiento del hormigón de borde ≤ 8‰; acero ≤ 3 %).
4. **Los vanos crean pilares cortos y muros bandera**, donde se concentró el daño del 2010; el edificio arquetipo ya tiene muros "significativamente perforados cerca de la base" y caminos de carga difíciles de evaluar (Restrepo/Bonelli).
5. **Marco legal**: muros soportantes, losas, fachadas y techumbres son bienes comunes (Ley 21.442); OGUC 5.1.2 solo exime de permiso obras *no estructurales*; el cálculo original y el revisor (OGUC 5.1.25) son la referencia.

### 2.2 Cargas de los cambios ambientales vs. NCh1537

Reglas base verificadas en texto: NCh1537.Of86 (cl. 5.3, 6.1, 6.2, 7.2, Anexo A) y NCh1537:2009 (cl. 4.2, 5.1.1, 5.3, Anexo A). Valores de Tabla 4 (2009) leídos de diapositiva universitaria y blog que cita la norma → confianza media.

| Elemento NCh1537 | Valor | kg/m² |
|---|---|---|
| Vivienda, áreas de uso general / dormitorios | 2,0 kPa | 200 |
| Balcones ≤10 m² (2009; Of86: 2,5 kPa) | 3,0 kPa | 300 |
| Corredores, escalas, lugares de uso público (2009; Of86: 4,0) | 5,0 kPa | 500 |
| Estacionamientos livianos (2009; Of86: 5,0) | 3,0 kPa | 300 |
| Techo accesible solo para mantención | 1,0 kPa, reducible hasta 0,3 | 100 → 30 |
| Techo transitable (azotea/terraza) | carga del uso (cl. 5.3.1) | 200–500 |

| Intervención | Carga (kg/m² saturado salvo nota) | Fuente | ¿Cabe en cubierta de mantención (≤133)? |
|---|---|---|---|
| Techo verde extensivo ligero (sedum, ≤10 cm) | 50–170 | Grupo Técnico Techos Verdes 2017 | Sí si ≤133; reemplaza grava de 90–100 |
| Extensivo nativo 6 / 10 / 15 cm | 120 / 200 / 250 | Manual UCentral 2024 | Solo el de 6 cm |
| Semi-intensivo | 250–500 | Manual UCentral 2024 | No |
| Intensivo / huerto | >500 (≥340 mínimo ZinCo) | UCentral; ZinCo | No; + carga de uso |
| Bosquete/arbolado sobre podio | 1.500–2.200 (1 m de suelo) | NCh1537 Anexo A (cálculo propio) | No; 5–7× la sobrecarga de estacionamiento |
| Techo azul 3–8 cm de agua | 30–80 | NCh1537 Anexo A | Sí |
| Estanque de azotea | 100 por cada 10 cm de agua | NCh1537 Anexo A | No (puntual) |
| FV rieles paralelos | 15–25 sobre el arreglo | Jinko (10,5–10,8) + rieles | Sí |
| FV lastrado plano | 30–60 (hasta 75–100) | Solar Surveys; Mantiero | Depende |
| Jardinera de borde de balcón | 175–345 kg/ml | cálculo propio | Ver 2.3 |
| Aislación exterior (EIFS) | 5–30 (pesado hasta 80) | COAATH; Sto | Sí |
| Muro vivo modular | 60–120 | repo (no verificado) | Anclaje, no peso |

### 2.3 Chequeos que sí puede hacer la IA (con fórmulas y casos)

Cálculos en `scratch/Z14/calc_checks.py` → `calc_checks_result.json`.

**R-A. Reserva de cubierta/losa.** Condición conservadora (NCh3171:2017 §9.1.1, combinación 1,2D+1,6L): `1,2·W_agregado ≤ 1,6·L_diseño_original`. Resultado: cubierta de mantención (L=100) → W ≤ 133 kg/m²; con L reducida (30) → ≤ 40; terraza de vivienda (200) → ≤ 267; balcón (300) → ≤ 400. Ignora sobrerresistencia (conservador) y no descuenta lo que se retira (grava): ambas cosas se corrigen en la UI.

**R-B. Fracción de peso sísmico** (NCh433 §5.5.1: D + 0,25L; §6.2.3.3 permite sobrecarga de techo nula): `ΔW/(N·(D+0,25L))` con 730–980 kg/m² por piso. Techo verde extensivo de 250 kg/m²: 4,9–6,4 % (N=5), 2,4–3,2 % (N=10), 1,6–2,1 % (N=15). Bosquete de 1.000 kg/m²: 19–25 % (N=5), 9,7–12,7 % (N=10). El momento de volcamiento sube ≈2·ΔW/((N+1)·W_piso): 9,2 % (N=5) a 2,6 % (N=20) para 250 kg/m². Umbral externo útil: SEC ≥10 %.

**R-C. Jardineras en balcón.** Momento de la jardinera de borde / momento de la sobrecarga de diseño (balcón 1,2 m, 300 kg/m²): 0,25×0,4 m a 1.500 kg/m³ → 175 kg/ml = 81 %; 0,30×0,4 a 1.600 → 217 kg/ml = 100 %; 0,40×0,5 → 345 kg/ml = 152 % (mayorado 1,2M/1,6Ml = 61 %, 75 %, 114 %). Debe ir "solo con ingeniero" en existentes.

**R-D. Saturación axial aproximada** `Pu/(f'c·Ag) ≈ N·qu/(ρ·f'c)`, qu=1,2D+L=12,2 kPa (NIST Tabla A-8). Con ρ=3 %, G30: N=12 → 0,16; N=20 → 0,27; N=25 → 0,34. Con ρ=1,5 %, G30: N=12 → 0,33; N=16 → 0,44. Efecto de bajar f'c: umbral que debe cumplir hoy el muro para seguir ≤0,35: G30→G25 ≤0,29; G35→G30 ≤0,30; G30→G20 ≤0,23. Confianza baja: supone que todo el muro soporta gravedad y no incluye amplificación dinámica (Jünemann 2015).

**R-E. Densidad de muros** por piso y dirección: `Σ área de muros HA / área de planta`. Típico 1,5–3,5 %; dn ≥ 1,15 % daño leve, 0,85–1,15 moderado, 0,50–0,85 severo, <0,50 grave (Moroni y Astroza 2002, tabla en Aranda 2012; base de la tabla no verificada). Ver el límite del IFC en la sección 5.

**Lo que NO puede hacer sin ingeniero:** capacidad a flexocompresión/corte de un muro con vano, armadura y confinamiento, punzonamiento de losas, anclajes con viento/sismo, empujes de suelo y subpresión, estabilidad fuera del plano, interacción suelo–estructura, evaluación de edificios sin planos de cálculo.

### 2.4 Sustituciones de material

| Cambio | Efecto estructural | Regla | ¿Chequeable? |
|---|---|---|---|
| G30 → G25 (o menor) | Razón axial ×1,2; E −8,7 % (4700√f'c) | DS 60: Pu ≤ 0,35 f'c Ag | Parcial (necesita Pu del cálculo) |
| Cemento con adiciones / puzolánico | Misma capacidad a 28 d; descimbre más lento | NCh170:2016: fondos de losa ≥13 MPa con reapuntalamiento; puntales >75 % f'c; por plazo: muros 12 h, fondo losa 4 d, fondo viga/puntal losa 10 d, puntal viga 14 d (T ≥ 10 °C); madurez NCh3565 | Sí (curva de resistencia) |
| Árido reciclado | Menor E, más retracción | NCh163:2024: solo grueso, ≤10 %, absorción ≤7 % (más: especificación sectorial); NCh430/ACI no habilitan amplio uso estructural | Sí |
| Menor espesor de losa/muro | −25 kg/m² por cm; menos rigidez/flecha | DS 60 (lu/16, ACI 318S-08) | Parcial |
| Madera (marco-plataforma) | Masa mucho menor (pino 513 vs HA 2.500 kg/m³) | NCh1198:2024; NCh433; hasta 6 pisos; OGUC 4.3 fuego | No |
| Acero | Masa menor, otra rigidez | NCh427/1:2016 (base AISC 360) | No |
| Albañilería | Cambia el sistema | NCh2123 = **confinada**; NCh1928 = **armada** | No |

### 2.5 Revisión independiente (cuándo es obligatoria)

LGUC art. 116 bis A (Ley 19.748) + OGUC 5.1.25–5.1.26. Obligatoria: edificios de uso público (>100 personas); conjuntos de viviendas contratados por SERVIU; conjuntos de viviendas sociales de ≥3 pisos; conjuntos de viviendas de ≥3 pisos no sociales; edificios de oficinas privadas de ≥3 pisos; edificios que deben operar en emergencias; cálculo con normas extranjeras. El informe favorable se presenta con la solicitud de permiso. Voluntaria en el resto. **Aplicación a modificaciones de proyecto en edificios existentes: no confirmada (pasa a Z15).**

---

## 3. Fuentes verificadas

Clasificación A oficial estructurado · B oficial que requiere extracción · C abierto no oficial/colaborativo · D estimado/modelo · E inaccesible o incompleto. Todas consultadas el 2026-12-05.

| Fuente | Organismo | URL | Clase |
|---|---|---|---|
| NCh1537.Of86 (texto completo, 25 pp.) | INN/MINVU (copia ingsoluciones.cl) | https://ingsoluciones.cl/wp-content/uploads/2025/08/norma-nch1537-cargas-permanentes-y-sobrecargas-de-uso-en-edificios.pdf | B |
| NCh1537:2009 (índice, cl. 4–8 y Anexos; Tabla 4 incompleta) | INN (copia pdfcoffee) | https://pdfcoffee.com/nch-1537-2009-diseo-estructural-cargas-de-uso-7-pdf-free.html | B/E |
| NCh1537:2009 Tabla 4 (viviendas, corredores, estacionamientos) | U. de Chile CI3201 (diapositivas) | https://www.u-cursos.cl/ingenieria/2016/2/CI3201/1/material_docente/bajar?id_material=1494111 | C |
| Balcones en NCh1537:2009 | Criterio Técnico | https://criteriotecnico.cl/publicaciones/peso-balcon-jacuzzi/ | C |
| NCh433.Of96 (cl. 5.5, 5.9, 6.2) | INN (copia Cáritas) | https://www.caritaschile.org/planrespuesta/upfiles/userfile/files/28-NCh-433-Of-1996-Diseno-sismico-de-edificios.pdf | B |
| prNCh433:2026 versión final comité (5.5.1, 5.9) | INN (snippet studylib) | https://studylib.net/doc/28552814/nch00433-2026-044 | C/E |
| NCh433:2026 oficial (D.E. 28, 10-ago-2026) | AICE; BCN | https://aice.cl/web/minvu-oficializara-la-nch4332026-para-el-diseno-sismico-de-edificios/ | B |
| NCh433:2026 "refundido" DS61+mod2009 | AICE | https://aice.cl/web/nch4332026-actualiza-el-diseno-sismico-de-edificios-sin-modificar-de-forma-radical-los-criterios-vigentes/ | B |
| DS 60/2011 hormigón armado (artículos 1–5) | MINVU/BCN | https://www.bcn.cl/leychile/navegar?idNorma=1034100 | A (tablas con adecuaciones: solo vía OCR/terceros) |
| DS 60: 0,35 f'c Ag; lu/16 | Music y Ponce 2014; Scribd OCR | https://www.researchgate.net/publication/274138650_IMPLICANCIA_DE_NORMAS_NCH_433_-_DECRETO_61_Y_NCH_430_-_DECRETO_60_EN_EL_DISENO_DE_MUROS | C |
| DS 61 (clasificación Vs30, espectros) | WCEE 2012; MDPI | https://www.mdpi.com/2076-3417/11/22/10754 | C |
| NCh430:2026 aprobada INN; seminario U. de Chile | INN; U. de Chile DIC | https://ingcivil.uchile.cl/noticias/247769/limitar-el-dano-la-nueva-nch430-convierte-en-norma-16-anos-de-lecciones | B |
| Modernización normativa (433, 432, 430, 1198, 431) | INN | https://www.inn.cl/contenedor-de-articulos/la-division-de-normas-del-inn-presenta-los-avances-sustantivos-en-la-modernizacion-de-la-normativa-nacional-de-diseno-estructural/ | B |
| NCh432:2025 oficializada (D.O. 18-ago-2026) | MOP-DGOP; Colegio de Ingenieros | https://dgop.mop.gob.cl/mop-impulsa-la-modernizacion-de-la-construccion-con-nueva-norma-de-diseno-estructural-frente-al-viento/ | B |
| NCh3171:2017 combinaciones; D.E. 54/2024 | INN; Diario Oficial | https://studylib.es/doc/8989851/9-combinaciones-de-carga | B/C |
| NCh1198:2024 | CIM-UC; Diario Oficial | https://madera.uc.cl/noticias/minvu-oficializa-nueva-norma-de-calculo-estructural-para-madera-que-permite-avanzar-hacia-su-utilizacion-en-mediana-altura | B |
| NCh427/1:2016 (D.E. 292/2018 MOP) | BCN | https://www.bcn.cl/leychile/Navegar?idNorma=1118648 | A |
| NCh2123 (confinada) / NCh1928 (armada) | BCN dto 216/2003; Polpaico | https://www.bcn.cl/leychile/navegar?idNorma=216061 | A/B |
| NCh163:2024 áridos (reciclados ≤10 %) | ICH Hormigón al Día | https://hormigonaldia.ich.cl/recomendaciones-tecnicas/norma-nch163-2024-aridos-hormigon-economia-circular/ | B |
| NCh170:2016 (15.2 desmolde y descimbre) | INN (copia doku.pub) | https://doku.pub/documents/nch170-2016-d0nx6k3zpelz | B |
| Ley 19.748 (LGUC 116 bis A) | BCN | https://www.bcn.cl/leychile/navegar?idNorma=188734 | A |
| OGUC 5.1.25 (casos de revisor) | Catálogo Arquitectura; Pinedo Ingeniería | https://www.catalogoarquitectura.cl/cl/biblioteca/informe-favorable-de-revisor-de-proyecto-de-calculo-estructural | B |
| OGUC 5.1.2 (obras exentas) | Modulor; MINVU DDU 474 | https://modulor.cl/oguc/titulo-5/capitulo-1/disposiciones-generales-y-permisos-de-edificacion/ | B |
| OGUC azotea 100 % (DS 58/2019) | BCN | https://www.bcn.cl/leychile/navegar?idNorma=1129304 | A |
| NCh3626:2020 techos verdes (≤15 % pendiente) | MINVU D.E. 37/2021; ZinCo | https://www.bcn.cl/leychile/Navegar?idNorma=1163051&idVersion=2021-07-29 | A/C |
| Ley 21.442 (bienes comunes) | BCN | https://www.leychile.cl/leychile/Navegar?idNorma=1174663&idVersion=2026-09-23 | A |
| Manual de Manejo de Techos Verdes (nativas) | U. Central / FONDEF | https://arquitecturadelpaisaje.ucentral.cl/pdf/manual_techos_verdes_.pdf | C |
| Recomendaciones técnicas cubiertas vegetales (2017) | Grupo Técnico de Techos Verdes | https://pdfcoffee.com/recomendaciones-tecnicas-para-proyectos-de-cubiertas-vegetales-proyecto-techos-verdes-pdf-free.html | C |
| ZinCo Andina (peso extensivo/intensivo) | ZinCo | https://www.zinco-greenroof.cl/faq/capacidad-de-carga-y-grosor-cubiertas-techos-verdes | C |
| Instrucción RGR N°02/2024 (FV; regla 10 %) | SEC | https://www.sec.cl/sitio-web/descargar/460/pmgd/46291/rgr_n_02-2024_v11_rex_33038.pdf | A |
| Ficha Jinko Tiger Neo (27–28 kg; 2278×1134 mm) | Jinko | https://nastechsolar.com/content/SOLAR%20PANELS/03%20JINKO/Datasheet%20Jinko%20Tiger%20Neo%20JKM580-605N-72HL4-%28V%29.pdf | C |
| Cargas de FV sobre techo (15–25; 30–60; hasta 100) | Solar Surveys; Mantiero | https://solarsurveys.co.uk/solar-panel-roof-load | C |
| NIST GCR 14-917-25 (diseño de edificios de muros, Maule 2010) | NIST | https://tsapps.nist.gov/publication/get_pdf.cfm?pub_id=916206 | B |
| Daños 2010 en Viña del Mar; densidad de muros | Aranda et al., WCEE 2012 | https://www.iitk.ac.in/nicee/wcee/article/WCEE2012_2008.pdf | C |
| Muros HA en Chile, espesores y densidad | Bonelli et al., NZSEE 2012 | https://www.nzsee.org.nz/db/2012/Paper117.pdf | C |
| Estadística de edificios dañados | Jünemann et al. 2015 | https://www.ing.uc.cl/publicaciones/a-statistical-analysis-of-reinforced-concrete-wall-buildings-damaged-during-the-2010-chile-earthquake/ | C |
| Edificios reparados tras 2010 | Hube et al., ACI 2018 | https://www.concrete.org/portals/0/files/pdf/webinars/ws_F18_Hube.pdf | C |
| Costo de reparación Limonares; Hipólito Salas | BioBioChile | https://www.biobiochile.cl/noticias/2011/05/17/obras-de-reparacion-en-conjunto-habitacional-limonares-de-vina-del-mar-presentan-60-de-avance.shtml | C |
| Pset_WallCommon.LoadBearing | buildingSMART IFC 4.3 | https://standards.buildingsmart.org/IFC/RELEASE/IFC4_3/HTML/lexical/Pset_WallCommon.htm | A |
| Structural Usage de muros en Revit | Autodesk | https://help.autodesk.com/cloudhelp/2024/ENU/Revit-ArchDesign/files/GUID-09424EC8-02FC-4210-AA6F-9CD6598CFF48.htm | A |
| IFC de prueba (Duplex, web-ifc, ETABS) | buildingSMART community; ThatOpen; IfcOpenShell | ver sección 5 | A/C |

---

## 4. Datos efectivamente disponibles

- **`data/structural_constraints.json` y `.csv`** (65 registros): 19 referencias normativas (`REF-`), 17 intervenciones ambientales (`INT-`), 16 de muros/hormigón/subterráneo/geometría (`EST-`), 8 reglas computables (`REGLA-`), 5 casos chilenos (`CASO-`). 27 registros chequeables "sí", 23 "parcial", 15 "no". Tipos: 28 oficial, 17 literatura, 8 estimado, 5 supuesto, 4 medido, 3 cotización.
- **Datos que NETEO debe pedir al usuario** porque ningún IFC los entrega: N.º de pisos, sistema estructural (muros HA / pórticos / albañilería / madera), grado de hormigón, espesor de losas, sobrecarga de diseño de la cubierta, año del permiso y norma sísmica aplicable, presencia de revisor, estudio de mecánica de suelos, existencia de subterráneo.
- **Costos estructurales en CLP/UF por m²:** solo casos puntuales (Limonares, Hipólito Salas, caso Las Condes) y porcentajes sobre costo de obra (5–33 %). No hay lista pública de costo de refuerzo por m² en Chile; las cifras USD/m² de blogs de retrofit se descartaron (sin fuente trazable).

---

## 5. Pruebas de acceso

### 5.1 Prueba IFC (la pedida en la misión)

Entorno: `uv run --with ifcopenshell python ...` (scripts `ifc_loadbearing.py`, `ifc_crosstab.py`, `ifc_structural_counts.py`, `ifc_materials_check.py`, `ifc_wall_density.py` en `scratch/Z14/`). Archivos en `scratch/Z14/ifc/`.

Descargas: `curl` del Duplex (`github.com/buildingsmart-community/Community-Sample-Test-Files/raw/main/IFC 2.3.0.1 (IFC 2x3)/Duplex Apartment/Duplex_A_20110907.ifc`, 2.380.763 bytes, 200); `raw.githubusercontent.com/ThatOpen/engine_web-ifc/main/examples/example.ifc` (413.681 bytes, 200); `raw.githubusercontent.com/IfcOpenShell/analysis-models/master/ifcFiles/building_01.ifc` (68.522 bytes, 200). Primeros intentos de URL (rutas inventadas) dieron 404.

**Resultado 1 — Duplex (IFC2X3, Revit Architecture 2011, modelo de arquitectura, 2 pisos):**

| Clase | N | Con flag `LoadBearing` | `True` | Comentario |
|---|---|---|---|---|
| IfcWall + IfcWallStandardCase | 57 | **57 (100 %)** | **7 (12 %)** | Los 7 `True` son muros de fundación de hormigón (`Foundation - Concrete 417/435 mm`, `Structural Usage = 1`). `False`: 12 "Exterior - Brick on Block" y 4 "Party Wall - CMU" (en una casa con vigas de acero y entrepiso de madera esos muros probablemente cargan; es inferencia mía), 18+8+6+2 tabiques |
| IfcSlab | 21 | 20 | 20 | Los 20 tienen `Structural=False` en Revit; incluye "Finish Floor - Wood/Ceramic Tile" |
| IfcBeam | 8 | 8 | 8 | Perfiles W310/W410, con `Start/End Fx..Mz` analíticos de Revit |
| IfcFooting | 7 | **0** | — | Sin `Pset_FootingCommon` |
| IfcRoof, IfcStair, IfcMember | 1/2/4 | 0 | — | Sin flag |
| Puertas y ventanas | 14/24 | 0 | — | No aplica |

`IfcStructuralAnalysisModel` = 0, `IfcStructuralMember` = 0. Material: 57/57 muros con `IfcMaterialLayerSetUsage`.

**Resultado 2 — `example.ifc` de web-ifc (IFC2X3, mezcla de acero y HA):** muros 17/17 `True`; vigas 43/43 `True`; columnas 42/42 `True`; losas 2/9 con flag (las 2 `True`), 7 sin flag; 4 `IfcBuildingElementProxy` (vigas) sin flag. Material de muro: "Basic Wall:150 Concrete" (150 mm). Sin modelo analítico. Aquí el flag es completo salvo en losas y proxies, lo que muestra que depende del exportador y del modelador.

**Resultado 3 — `building_01.ifc` (IFC4, ETABS, vista de análisis estructural):** `IfcStructuralAnalysisModel` 1, `IfcStructuralCurveMember` 32, `IfcStructuralSurfaceMember` 13, `IfcStructuralPointConnection` 40, `IfcStructuralLoadCase` 4, `IfcStructuralPlanarAction` 14. **Cero** `IfcWall`/`IfcSlab`.

**Lectura:**
- `LoadBearing` es un `IfcBoolean` sin estado "no informado": un `False` puede ser "tabique", "no modelado como estructural" o simplemente el valor por defecto. Revit asigna por defecto Structural Usage = *non-bearing* con la herramienta Muro y *bearing* con la herramienta Muro Estructural (Autodesk), y versiones antiguas del exportador ponían `True` a vigas y miembros automáticamente (issue revit-ifc #72). El resultado depende de quién modeló.
- Densidad de muros (`ifc_wall_density.py`): en el Duplex, con `LoadBearing=True` la densidad es 0 % en los niveles 1 y 2 (solo fundación); con todos los muros salió 12–16 %, valor no interpretable (incluye tabiques de yeso-cartón). En el ejemplo de web-ifc dio 2,15 % en el nivel 1 (área de muros 5,0 m² sobre 234,7 m² de losa; estructura mixta de acero, sin sentido sísmico). **Conclusión: no se puede calcular una densidad de muros sísmica con solo el flag; hace falta clasificar por material + espesor + continuidad vertical + confirmación del usuario.**
- Cobertura real del dato en estos 3 archivos: flag presente en 100 % de muros (Duplex) y 100 % (web-ifc); pero concordancia plausible con la realidad estructural en el Duplex ≈ baja; modelo analítico 1 de 3 y sin geometría física.

### 5.2 Otras pruebas y fallas

| Intento | Resultado |
|---|---|
| Servidor MCP `croma` (indicado en el briefing) | **No disponible**: `mcp_list_servers` devolvió solo Playwright y linear. Se usaron `web_search`, `webfetch` y `curl` |
| `webfetch` studylib.net / studylib.es / WCEE 2017 (Yáñez) / pdfcoffee de NCh3171 | 403 o sin contenido; se usaron los extractos del buscador |
| `webfetch` BCN `Navegar?idNorma=1226873` (D.E. 28/2026) | "Este proceso demora demasiado" (JS); se confirmó vía AICE y extractos del buscador del propio BCN |
| DS 60 en MINVU (PDF de 25 pp.) | Imagen sin texto; `pypdf` extrajo 442 caracteres; sin `tesseract`. Los artículos 0,35 f'c Ag y lu/16 se confirmaron con Music y Ponce 2014 y el extracto OCR del DS 60 en Scribd |
| NCh1537:2009 Tabla 4 | pdfcoffee muestra vista previa truncada; valores de viviendas/estacionamientos tomados de diapositivas universitarias; texto de cl. 4.2, 5.1.1, 5.3 y 7.1 sí verificado |
| NCh433:2026 texto | Venta INN (CLP 89.250 con IVA, "Visualización"); no se compró. Se usó la versión final de comité vista en extracto |
| DNS | Fallas intermitentes (códigos 000 en curl) resueltas reintentando |
| `curl` NIST GCR 14-917-25 | 16 MB, 200 OK, 322 páginas; texto extraído con `pypdf` |

---

## 6. Ejemplos reales

1. **Edificio de Las Condes (2024):** una copropietaria demolió un muro estructural para unir logia y terraza; paralizada por la administración; la Corte de Apelaciones de Santiago la condenó a pagar 360,92 UF ($13,5 MM) a la constructora que reparó (LUN, 6-jun-2024).
2. **Limonares, Viña del Mar:** reparación estructural de 9 edificios (muros, pilares y cadenas) con ≈1.200 MM CLP (BioBio 2011).
3. **Hipólito Salas, Concepción:** 30 departamentos; reparación de ≈600 MM CLP presupuestada seis años después del 27F.
4. **Edificios de muros HA reparados (PUC):** Edificio 2 (Viña del Mar, 11 pisos, 1 subterráneo, 1998): ≈33 % del costo del edificio nuevo, 40 % de eso en elementos estructurales; Edificio 1 (15 pisos, 1970): ≈33 % tras 1985 y ≈5 % tras 2010 (losas). Tras 2010 solo 8 de 36 dañados se demolieron (22 % de los dañados; 0,4 % del inventario de ~2.000).
5. **Alto Río (Concepción):** colapsó con más densidad de muros en piso 1 y subterráneo 1 que el edificio patrón Tajamar; muros de 200 mm (7,9 in); muestra que la densidad sola no basta (Yáñez y Silva 2017; NIST).
6. **Santiago Centro (2025):** refuerzo al corte con fibra de carbono (370 g/m², Simpson Strong-Tie) de muros de plantas altas por déficit de f'c; sin costo publicado. Es el escenario de riesgo de "bajar f'c" sin verificar.
7. **Cubierta de grava → techo verde:** ZinCo Andina: extensivo 120 kg/m² saturado vs grava 90–100 kg/m²; "fácilmente sustituible".

---

## 7. Cobertura

- **Geográfica:** Chile (normas nacionales, sismicidad alta en todo el territorio). El edificio patrón es el de muros HA de zona central (Santiago, Viña del Mar, Concepción). Sin datos regionalizados de viento (NCh432:2025 trae mapa nuevo) ni de nieve (NCh431 en actualización).
- **Temporal:** normas vigentes al 2026-12-05 y transición 2026–2027. Evidencia de daño: 1985 y 2010. Costos de reparación 2011–2024.
- **Tipologías:** muros HA (principal), albañilería (confinada/armada), madera marco-plataforma, acero. No se cubren estructuras industriales (NCh2369), puentes ni edificios patrimoniales (prNCh03389 en consulta).

---

## 8. Limitaciones

- No existe una tabla pública oficial de "reserva de carga por tipología"; la regla R-A usa solo la sobrecarga de uso original como reserva (conservadora) y no considera sobrerresistencia real.
- Valores de NCh1537:2009 Tabla 4 con confianza media (fuente secundaria); NCh1537 Anexos A y B de 2009 no se pudieron abrir (se usó Of86).
- DS 60: contenidos de las "adecuaciones" verificados por terceros, no leídos del PDF oficial.
- Las cifras de FV lastrado son de Reino Unido/Italia; el lastre chileno depende de NCh432:2025.
- Cifras del repo para muro vivo (60–120 kg/m²), fachadas trepadoras (5–15) y techo frío (1–3) no verificadas externamente (marcadas `supuesto`).
- La prueba IFC cubre 3 archivos; ninguno es chileno ni de muros HA de gran altura. La conclusión sobre el flag es cualitativa; faltaría una muestra de IFC de proyectos reales con planos de cálculo.
- La densidad de muros y la saturación axial son estimaciones de orden de magnitud para alertar, no para aprobar.
- Costos estructurales por m²: no hay cifra pública verificable; los casos entregan costos totales y porcentajes.

---

## 9. Oportunidades de innovación

1. **"Semáforo estructural" por intervención**, explicable: cada propuesta muestra la regla (R-A…R-E), el dato usado y la confianza, y se convierte en rojo cuando el dato necesario no existe en el IFC. El borrador SOTA del repo (`_borrador_sota.md`) no menciona razonamiento estructural explícito sobre el IFC en ningún competidor (por contrastar con Z11).
2. **Ficha estructural mínima en la ingesta** (8 campos, sección 4) que convierte "no sé" en preguntas concretas y permite el cálculo de reserva.
3. **Detector de inconsistencias del IFC** (flag vs. material vs. `Structural`; losas de acabado `True`; fundaciones sin flag): sirve como puntaje de calidad del modelo y como argumento de valor ante la CChC.
4. **Mapa de elementos congelados:** muros HA continuos, núcleos, muros de fachada con vanos, losas con shafts y primeros pisos/subterráneos se pintan como "no modificar" en el visor 3D; el optimizador solo ve techos, fachadas livianas y materiales.
5. **Generador de "carta al calculista":** para obra nueva, exporta la lista de cargas ambientales (kg/m² por nivel y por elemento) con su norma, para que el calculista las incorpore antes del dimensionamiento (así no hay refuerzo después).
6. **Alerta de vigencia normativa** por fecha de ingreso del permiso (NCh433:2026 desde ≈10-feb-2027; NCh430:2026 por oficializar).

---

## 10. Recomendaciones para el MVP (y cómo encaja en Zero Extra Budget)

**Reglas de producto:**

| Veredicto | Qué | Condición |
|---|---|---|
| **Permitir** (verde) | Techo frío; aislación exterior ≤30 kg/m²; FV de rieles (15–25 kg/m²); reemplazo de grava por extensivo ligero (neto ≈0); cemento con adiciones con descimbre por madurez; ≤10 % árido reciclado; techo azul ≤8 cm con desagüe de emergencia | En obra nueva: declarar al calculista. En existente: confirmar que no hay cambio estructural |
| **Permitir con chequeo** (amarillo) | Extensivo de 6–15 cm; FV lastrado; jardineras (solo si el balcón es nuevo y declarado); estanque en suelo/subterráneo; pérgolas/quinchos | R-A: `1,2·W ≤ 1,6·L`; R-B: <10 % del peso sísmico; viento (NCh432:2025); si faltan datos, pedir memoria |
| **Solo con ingeniero** (rojo) | Semi-intensivo/intensivo/huerto en existente; bosquete en podio; estanque en azotea; muro vivo; jardineras en balcón existente; bajar f'c o espesores; cambio de sistema (HA→albañilería/madera/acero) | Memoria de cálculo firmada; revisor si aplica 5.1.25; asamblea (Ley 21.442) |
| **Bloquear** | Perforar o eliminar muros HA, eliminar o reducir subterráneos en proyecto aprobado, abrir losas cerca de muros, modificar muros bandera | Congelado por defecto; solo se desbloquea con confirmación del usuario de que hay ingeniero |

**Encaje con presupuesto neutro:** las medidas verdes son las que no gastan estructura; las rojas **no pueden "pagarse" con ahorros operacionales** (regla dura del briefing). Reducir hormigón (G30→G25, losas más delgadas) es la mayor palanca de CAPEX y de carbono, pero es también la que más riesgo estructural tiene (límite axial 0,35, deriva 0,002, caso Santiago Centro) y requiere al calculista y al revisor. Recomendación: no ofrecerla como ahorro automático; ofrecerla como "oportunidad a evaluar con el calculista" con la regla R-D visible.

**Para la demo (modo 2, IFC de un predio):** mostrar el informe de calidad del IFC (Duplex: 12 % de muros `True`, 20/21 losas `True` inconsistentes), la lista de elementos congelados y un techo extensivo de 6 cm aprobado por R-A (120 ≤ 133) frente a uno de 15 cm rechazado (250 > 133) con la razón.

---

## 11. Preguntas pendientes

1. Tabla 4 oficial de NCh1537:2009 completa (¿jardineras, techos verdes accesibles, terrazas de vivienda distintas de "balcones"?). ¿La Tabla 4 fija un valor de carga de techo que sustituya al 1,0 kPa de Of86?
2. ¿NCh430:2026 fue declarada oficial por MINVU? ¿Cuándo rige? ¿Mantiene 0,35 f'c Ag?
3. NCh433:2026: cortes mínimos, nuevas derivas (Tabla 5) y qué dice sobre sobrecarga de techo en el peso sísmico.
4. ¿La exigencia de revisor (OGUC 5.1.25) aplica a una *modificación de proyecto* de un edificio ya recibido? (Z15)
5. ¿NCh3626:2020 contiene requisitos de capacidad estructural o de informe de ingeniero? (solo se verificó alcance: pendiente ≤15 %).
6. Costo de la memoria de cálculo y del revisor por m² (CLP/UF); costo de refuerzo con FRP/encamisado en Chile.
7. ¿Hasta cuántos pisos admite Chile CLT? (NCh1198:2024 + NCh433 cubren marco-plataforma hasta 6 pisos; el repo dice 8).
8. Muestra de IFC chilenos reales de proyectos con cálculo (CChC/BIM Forum) para medir la completitud real de `LoadBearing`.
9. Base de los umbrales de densidad de Moroni y Astroza (¿por dirección? ¿por piso o global?).

---

## 12. Qué confirma, corrige o refuta del repo

| Dato del repo | Estado | Detalle |
|---|---|---|
| `DISENO.md` ~l.259: "techos existentes solo admiten extensivo (≤150 kg/m²) salvo refuerzo" | **Corrige** | El extensivo chileno de 10 cm pesa 200 y el de 15 cm 250 kg/m² (UCentral 2024). El límite práctico en cubierta de mantención es ≈133 kg/m² (R-A). Solo cabe el de ≈6 cm |
| `DISENO.md`: cambiar el techo exige acuerdo de asamblea (Ley 21.442) | **Confirma** | Las techumbres, muros soportantes y fachadas son bienes comunes (art. 1 y 2 N°3) |
| `techo_extensivo_sedum_nativas`: 80–150 kg/m² | **Corrige** | 120–250 (nativas, 6–15 cm); Grupo Técnico 2017: 50–170 para sedum ligero |
| `techo_extensivo…`: `pendiente_max_grados: 30` | **Refuta** | NCh3626:2020 aplica a cubiertas ≤15 % (≈8,5°); más allá no hay norma |
| `techo_semiintensivo`: 150–300 | **Corrige** | UCentral: 250–500; Grupo Técnico: 150–250 |
| `techo_intensivo_huerto`: 400–700 | **Confirma** | Coherente con >500 / >245 / ≥340 |
| `techo_bosquete_podio`: 1.000–1.500 | **Corrige** | 1 m de suelo = 1.500–2.200 kg/m² (NCh1537 Anexo A) |
| `techo_solar_fv`: 15–25 | **Confirma** para rieles; **Corrige** para lastrado | Lastrado 30–60 (hasta 100) |
| `fachada_jardineras_balcon`: 150–300 kg/ml, "requiere verificación" | **Confirma** | Cálculo propio 175–345 kg/ml; consume 81–152 % del momento de la sobrecarga del balcón |
| `fachada_muro_vivo_modular`: 60–120; `fachada_trepadora`: 5–15 | **No verificado** | Sin fuente chilena; marcado `supuesto` |
| `techo_azul_retencion`: 30–80 | **Confirma** | = 3–8 cm de agua |
| `edificio_madera_masiva`: pisos_max 8 | **No verificado** | NCh1198:2024 cubre marco-plataforma hasta 6 pisos |
| `edificio_reuso_adaptativo`: "evaluación sísmica NCh433" | **Matiza** | No hay norma oficial de evaluación de edificios existentes que yo encuentre; prNCh03389 en consulta pública (26-nov a 17-dic-2026) |
| `edificio_hormigon_bajo_carbono`: "NCh170" | **Completa** | También DS 60/NCh430 (0,35 f'c Ag), NCh163:2024 (≤10 % reciclado) y descimbre NCh170 15.2 |
| Briefing: "NCh 2123 (albañilería armada)" | **Corrige** | NCh2123 es albañilería **confinada**; la armada es NCh1928 |
| Briefing: normas "NCh 433 y DS 61, NCh 430 y DS 60" | **Actualiza** | NCh433:2026 oficial (rige ≈feb-2027) y NCh430:2026 aprobada; NCh432 ya no es la de 1971 |

---

## Notas para otros agentes

- **Z01 (materiales) y Z03 (carbono):** bajar G30→G25 es la palanca de carbono más tentadora, pero está acotada por DS 60 (Pu ≤ 0,35 f'c Ag), por la deriva y por el descimbre (NCh170). Para áridos reciclados el tope normativo es 10 % (NCh163:2024, absorción ≤7 %). Cemento con adiciones: validar siempre curva a 3/7/28 d; el caso de Santiago Centro (refuerzo FRP por déficit de f'c) es el riesgo de calidad.
- **Z02 y Z10 (presupuesto, optimización):** costo estructural de un cambio ambiental no tiene lista pública; la estrategia segura es "declarar cargas al calculista antes" (en obra nueva). Referencias de costo de reparar mal: 5–33 % del edificio nuevo; 360,92 UF por un muro demolido.
- **Z06 (diseño pasivo):** aislación exterior y ventanas no son problema estructural (5–30 kg/m²); sí lo son las ampliaciones de vanos en muros HA o albañilería.
- **Z08 y Z15 (normativa y tramitación):** OGUC 5.1.2 solo exime obras *no estructurales*; confirmar si el revisor (5.1.25) aplica a modificaciones; techos verdes: OGUC DS 58/2019 permite 100 % de azotea (25 % construcciones, 75 % terrazas/vegetación/FV) y NCh3626:2020 (≤15 %). Vigencias: NCh433:2026 ≈10-feb-2027.
- **Z09 (datos y APIs):** el IFC no basta para estructura; agregar "ficha estructural mínima" y datos de permiso (DOM). Pedir a CChC un conjunto de IFC chilenos reales.
- **Z12 (casos chilenos):** casos de reparación y costos están en `CASO-01..05`; el edificio patrón Tajamar vs. Alto Río está en Yáñez y Silva 2017.
- **Z13 y Z16 (arquitectura y modelo de razonamiento):** el muro que el arquitecto dibujó como "divisorio" suele ser estructural y cortafuego; usar la regla "False = desconocido". El modelo de razonamiento debería tratar la estructura como restricción dura (bloqueo) y los techos/fachadas como variables con reserva (R-A, R-B).
