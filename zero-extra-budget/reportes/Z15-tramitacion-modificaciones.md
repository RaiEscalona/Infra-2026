# Z15 — Normativa y tramitación de modificaciones de proyecto en Chile

**Agente Z15** · Proyecto Zero Extra Budget (NETEO) · Consulta: 2026-12-05 · Versión 1.0

Entregables: este informe, `data/modification_permits_cl.json` (70 registros, con reglas de decisión y constantes) y `data/modification_permits_cl.csv`. Auxiliares en `scratch/Z15/`: textos vigentes de la LGUC, la OGUC, las leyes 21.718, 21.826, 21.442, 17.336, 17.288 y 20.071; DDU 531, 542, 546, 555; `build_dataset.py`; `registro_pruebas.md`.

Convención: "verificado" significa que leí el texto oficial vigente (BCN, versión indicada) o la circular en PDF. Lo que tomé de sitios privados o de una tesis va marcado como C. Las interpretaciones mías van marcadas como "inferencia".

---

## 1. Resumen ejecutivo

1. **Regla general (LGUC art. 116, texto de la Ley 21.718):** construir, reconstruir, reparar, alterar, ampliar y demoler requiere permiso de la DOM, a solicitud del propietario. La Ordenanza (OGUC) fija las excepciones sin permiso y las "técnicas habilitantes alternativas" (declaración jurada), que no pueden ser más gravosas que el permiso.
2. **Desde el 2026-04-25 hay un tercer carril, la declaración jurada de inicio de obras (DS 10/2025, DDU 542).** Incluye alteraciones, reparaciones y reconstrucciones de edificios existentes que no sean patrimoniales. La DOM archiva sin revisar antes y cobra 0,75% del presupuesto. Es obligatoria cuando corresponde: la DOM no puede dar permiso en esos casos. Cambia la ruta por defecto para cualquier cambio estructural en edificios existentes.
3. **Modificar un proyecto con permiso y sin recepción** es una "modificación de proyecto" (OGUC 5.1.17). Cuesta 0,75% del presupuesto prorrateado por la superficie cuya estructura cambia, más 1,5% sobre la superficie que aumenta. Rige el plazo del art. 118 LGUC: **25 días hábiles (15 con revisor independiente)** desde la Ley 21.826 (2026-06-24). Plazo real observado: 147 a 225 días.
4. **Sin cambio normativo, la modificación no tiene tope de aumento de superficie** (DDU 531). Si cambió el PRC o la OGUC, puede acogerse a la norma nueva o mantener la antigua con un tope acumulado de **5%** de aumento (OGUC 5.1.18).
5. **Qué no requiere permiso en un edificio recibido (OGUC 5.1.2):** mantención; obras no estructurales interiores o de fachada que no amplíen superficie ni cambien carga de ocupación o destino (con expediente de archivo, salvo vivienda); elementos exteriores sobrepuestos sin cimientos (DDU 546 incluye pérgolas con cubierta liviana); paneles solares; jardinería y paisajismo en predio privado. **La OGUC no menciona techos verdes ni fachadas verdes**: su trámite depende de si tocan la estructura (inferencia, ver EE-06 y EE-07).
6. **La OGUC admite expresamente vegetación, jardineras, terrazas y paneles solares en la azotea del último piso** (art. 2.6.3): paneles hasta 2 m; vegetación y jardineras sin pasar la mitad de la altura de la baranda; equipos hasta 25% de la azotea y 3,5 m; baranda máxima 1,5 m con 80% de transparencia.
7. **Quién firma:** propietario y arquitecto firman la solicitud; calculista y revisor de cálculo si cambia la estructura; revisor independiente obligatorio en edificios de uso público (más de 100 personas de carga de ocupación) y voluntario en el resto; ITO obligatorio en uso público.
8. **Derechos de autor (Ley 17.336 art. 71 G):** el arquitecto no puede impedir las modificaciones que decida el propietario; solo puede oponerse a que se mencione su nombre. El derecho moral de integridad (art. 14 n.2) limita las deformaciones, según una tesis (C).
9. **Copropiedad (Ley 21.442):** fachadas, muros exteriores y techumbres son bienes comunes. Alteraciones: mayoría absoluta de derechos. Construcciones en bienes comunes: 66% con notario. El texto tiene una ambigüedad entre el art. 14 n.15 y el cuadro del art. 15; recomiendo usar 66% cuando hay obra construida.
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
- **Contraloría**:
  - Dictamen **E552568/2024**: en permisos vigentes no invalidados que infringen la norma, solo se aceptan modificaciones que bajen alturas o suban mínimos; no las que amplíen máximos. La norma incumplida en el permiso original funciona como techo.
  - Dictamen **32.882/2019**: pasado el plazo de dos años para invalidar (Ley 19.880 art. 53), la DOM examina la modificación con las normas urbanísticas válidamente aplicables.
  - Dictamen **29.101/2006** (citado por la DDU 546): los elementos exteriores sobrepuestos del art. 5.1.2 n.2 no incluyen recintos habitables como contenedores.
  - Dictamen **OF77798/2026** (2026-04-22, solo título leído): obra menor de ampliación de viviendas de hasta 520 UF se rige por el art. 166 LGUC.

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
| Reducir estacionamientos | Estacionamientos (2.4.1) | Mínimo fijado por el PRC; ampliaciones cumplen por lo que amplían; alteraciones solo si cambian el destino |
| Podio o subterráneo permeable | Ocupación (2.6.3) | Primer subterráneo hasta 70% del predio salvo que el IPT permita más |
| Cambiar número de viviendas | Densidad y aportes | Densidad máxima del PRC; aportes al espacio público antes de la recepción (LGUC 179) |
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
- **Límite:** una tesis de magíster de la U. de Chile (2016, C) sostiene que la excepción no es absoluta frente al derecho moral de integridad, que impide deformaciones o mutilaciones (art. 14 n.2; irrenunciable por art. 16). Es una cuestión de hecho. No encontré sentencias que apliquen el art. 71 G.
- **Para NETEO:** modificar el edificio del propietario no requiere consentimiento del arquitecto. Reutilizar los planos para otro edificio sí requiere autorización (art. 20). Conviene registrar la autoría en el modelo y advertir sobre la mención del nombre.

### 2.7 Ley 21.718 y cambios posteriores (resumen para el software)

| Fecha | Norma | Efecto |
|---|---|---|
| 2024-11-29 | Ley 21.718 (publicación) | Nuevo art. 116 (técnicas habilitantes), 116 bis (revisor solidario), 118, 118 bis a quáter (reclamos), 119 bis, 144 bis, 145, 146; art. 20 prescribe en 1 año si no requería permiso |
| ~2025-01-14 | Ley 21.718 (vigencia general, 45 días) | Cambios generales |
| 2025-05-30 | Ley 21.718 arts. 116 bis C, 118, 118 bis-quáter | Plazo de 30 días corridos (60 si carga >= 1.000; mitad con revisor); silencio negativo; reclamo SEREMI (DDU 525) |
| 2026-02-23 | DS 10/2025 (publicación) | Capítulo 1.6 de la OGUC (declaraciones juradas) |
| 2026-04-25 | DS 10/2025 (vigencia) y DDU 542 | Declaración jurada de inicio de obras, de término, de obras auxiliares; nuevos arts. 119 bis, 144 bis, 145, 146 |
| 2026-05-29 | DDU 546 | Pérgolas autosoportantes sin cimientos no requieren permiso ni declaración |
| 2026-06-24 | Ley 21.826 y DDU 555 | 25 días hábiles (15 con revisor; 50/30 si carga >= 1.000; 15 obras menores); examen de admisibilidad en 5 días hábiles; la recepción queda sujeta al art. 118; reclamo SEREMI resuelto en 40 días hábiles |
| 2026 | DS 68/2026 | Ajusta OGUC 1.5.1 sobre IMIV (referencia vía DDU 555, no leído directamente) |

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

**Ambigüedad:** el art. 14 n.15 menciona "construcciones, alteraciones y cambios de destino" en una sola materia, mientras el cuadro del art. 15 pone "alteraciones" en mayoría absoluta y "construcciones" en 66%. Lo leí en las imágenes del cuadro del texto de BCN. Un proyecto de ley (boletín 15.254-14) busca precisarlo. Criterio conservador: 66% si hay obra construida (paneles, techo verde, estructura de fachada).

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
| Dictamen E552568 (2024) | Contraloría (vía Folium) | https://folium.cl/regulatorio/cgr/cgr-9275ace1005af95584258bb8004e98a3 | B | 2026-12-05 |
| Dictamen 32.882 (2019) | Contraloría (vía BuscadorConstitucional) | https://buscadorconstitucional.cl/dictamen/32882/2019 | B | 2026-12-05 |
| Dictámenes 29.101/2006 y OF77798/2026 | Contraloría | citados en DDU 546 y en https://folium.cl/regulatorio/cgr/materia/permisos-edificacion-urbanizacion | E (no leídos completos) | 2026-12-05 |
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

- **Dataset normativo:** `data/modification_permits_cl.json` (70 registros) y `.csv` (31 columnas). Por etapa: 2 anteproyecto, 2 permiso en trámite, 15 obra en construcción, 3 recepción, 23 edificio existente, 25 transversales. Automatizable: 20 sí, 34 parcial, 16 no. Tipo: 65 oficial, 3 estimado, 2 literatura.
- **Reglas de decisión** (D1 a D10) y **constantes** (derechos, plazos, UF, UTM, cuota de ahorro) dentro del JSON.
- **Textos completos** en `scratch/Z15/*.txt` y `oguc_arts.json`, `lguc_arts.json`, `ley21442_arts.json` (artículos separados) para consultas por artículo.
- **Capas geoespaciales** para detectar protección: ICH 4.151, ZCH 267, polígonos CMN 734; PRC por región con zona y uso permitido/prohibido.

## 5. Pruebas de acceso

| Prueba | Resultado |
|---|---|
| Croma MCP (`mcp_list_tools croma`) | "Server `croma` not found in configuration". No se usó. |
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

## 7. Cobertura

- **Geográfica:** nacional. La LGUC, la OGUC y las leyes rigen igual en todo el país. Las diferencias locales vienen del PRC (no recolecté los PRC individuales) y de la capacidad de cada DOM.
- **Temporal:** textos vigentes al 2026-12-05. Cambios futuros relevantes: ajuste de la OGUC 1.4.10 y 1.2.5 a la ley; proyecto de ley 15.254-14 sobre la Ley 21.442; posibles nuevas circulares DDU.

## 8. Limitaciones

1. Croma no estaba disponible: usé BCN directo, PDFs MINVU y buscadores. Los dictámenes de Contraloría los leí vía espejos (Folium, BuscadorConstitucional); no consulté el buscador oficial de Contraloría.
2. **Clasificación de techos y fachadas verdes: inferencia mía.** La OGUC no los regula; la DOM puede resolver distinto. Recomendar consulta previa a la DOM.
3. El cuadro de quórums de la Ley 21.442 está en imágenes; lo leí visualmente. Hay ambigüedad entre los arts. 14 n.15 y 15.
4. **Plazo y derecho del cambio de destino** no están claros en una sola norma (OGUC 1.4.10 y art. 130 no lo listan expresamente).
5. No obtuve plazos de la SEREMI para ICH/ZCH, ni tarifas de revisores de cálculo, ITO, ni honorarios actuales de arquitectos (el único arancel es de 2007).
6. Los valores 4T 2026 de la tabla de costos unitarios provienen de sitios privados; el oficio MINVU no se pudo leer.
7. La tabla de rasantes y la tabla de transmitancias térmicas de la OGUC están como imagen y no se extrajeron.
8. No leí el DS 68/2026 ni el DS 10/2025 completo (solo el extracto en Diario Oficial vía buscador y las circulares que lo explican); el texto vigente de la OGUC en BCN sí incorpora sus cambios.
9. Los plazos reales provienen de estudios privados sobre obra nueva; no hay medición pública para modificaciones.
10. No se verificó la API de DOM en Línea (no encontré API pública).

## 9. Oportunidades de innovación

1. **Clasificador automático de cambios** (diff entre modelo aprobado y propuesto) que asigna el carril: sin trámite, expediente, declaración jurada, obra menor, permiso o modificación de proyecto. 20 registros son totalmente automatizables y 34 parcialmente.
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

## 11. Preguntas pendientes

1. ¿Qué plazo y derecho aplica a la autorización de cambio de destino en la práctica? (verificar con una DOM).
2. ¿Cómo clasifican las DOM los techos y fachadas verdes: 5.1.2 n.1, alteración o permiso? Consultar a 3 DOM (Santiago, Providencia, Concepción) y a la SEREMI.
3. ¿Cuál es el plazo de la SEREMI para autorizar intervenciones en ICH/ZCH?
4. ¿Qué dice el cuadro de rasantes de la OGUC 2.6.3 por zona? (imagen sin extraer).
5. ¿Existe una API o set de datos abierto de plazos por DOM y de PRC con alturas y coeficientes? (SIIT/IDE Chile; no confirmado).
6. ¿Cuál es el valor exacto de la tabla de costos unitarios en el oficio MINVU de octubre 2026?
7. ¿Cómo resolverá la Contraloría o el Congreso la ambigüedad del art. 14 n.15 vs 15 de la Ley 21.442?

## 12. Qué confirma, corrige o refuta del repo

| Elemento del repo | Resultado |
|---|---|
| `accesschile/reportes/01-normativa.md`: Ley 21.718 modifica el art. 28 de la Ley 20.422 (fiscalización DOM) | **Confirmado** en el texto de la Ley 21.718 art. 11 (leído en BCN). |
| Mismo informe: Ley 21.718 vigente "~2025-01-14" | **Confirmado** (45 días corridos), **completado**: los plazos del art. 118 y los reclamos rigen desde 2025-05-30, y la Ley 21.826 (2026-06-24) los reescribió a 25 días hábiles. Un modelo que use "30 días" estaría desactualizado. |
| Mismo informe: OGUC vigente versión 2026-10-02; art. 5.1.6 n.14 versión 2026-04-25 | **Confirmado**; 5.1.2, 5.1.3, 5.1.4 y 5.1.6 son versión 2026-04-25 (DS 10/2025). |
| Mismo informe: accesibilidad se fiscaliza después de la recepción (OGUC 5.2.9) | **Confirmado** (5.2.9 y 1.6.14: la DOM puede fiscalizar accesibilidad después de la declaración de término). |
| `docs/neteo/_casos_chile_y_costos.md` (costos sin fuente chilena) | No toca derechos: aquí aporto la tabla oficial de derechos (art. 130) y ejemplo de cálculo. |
| `intervenciones.json` (techos verdes, fachadas, paneles): sin columna de trámite | **Completado**: cada intervención relacionada tiene registros con su trámite (campo `intervenciones_neteo`). |
| Supuesto implícito de que "techo verde" tiene trámite propio | **Refutado**: la OGUC no lo regula; se clasifica por si toca estructura (EE-06; inferencia). |

---

## Notas para otros agentes

- **Z13 (arquitectura e intención):** el art. 71 G de la Ley 17.336 permite al propietario modificar sin consentimiento del arquitecto; el límite es deformar o mutilar. Útil para definir qué elementos "intocables" por intención de diseño recomienda proteger el software (no es una restricción legal dura).
- **Z14 (estructura):** definiciones legales de "elemento de estructura" (cimientos, muros soportantes, pilares, techumbres, torres) y de "reparación" (cambio de techumbre es reparación). Si un cambio toca eso, requiere calculista; OGUC 5.1.7 y 5.1.25. Excepción de cálculo: edificaciones menores de 100 m², obras menores y clases C, D, E, F con carga menor a 20 personas.
- **Z02 y Z10 (presupuesto y optimización):** sumar al presupuesto el costo del trámite: 0,75%-1,5% más honorarios; 30% menos con revisor. Tabla de costos unitarios: clase B categoría 2 = $413.817/m² (4T 2026, fuente C).
- **Z08 (normativa e incentivos):** la DDU 542 y el DS 10/2025 amplían la declaración jurada; el art. 5.1.2 n.9 exime de permiso la fotovoltaica de autoconsumo (con expediente).
- **Z09 (datos y APIs):** `geoide.minvu.cl/server/rest/services/IPT/...` (ArcGIS REST, sin clave) tiene ICH, ZCH y PRC por región; `idepat.patrimoniocultural.gob.cl` tiene polígonos CMN. Las capas PRC no traen alturas ni coeficientes.
- **Z16 (integración):** use `reglas_decision_neteo` (D1 a D10) como esqueleto de la dimensión normativa y el campo `automatizable` para decidir qué verificar con reglas y qué derivar a un humano.
