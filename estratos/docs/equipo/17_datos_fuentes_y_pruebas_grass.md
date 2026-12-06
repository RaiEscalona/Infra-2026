# 17 · Datos de "El sector 2050": qué falta, de dónde sacarlo y cómo leerlo (con pruebas)

**Commit de main revisado:** `e8a47ca` ("Zero Extra Budget: Prat-Lira…", cabeza de main a las 01:46 del 6-dic-2026). Los archivos que este documento corrige (`scripts/sim/sector2050/` y `data/sim/sector2050/web/`) no cambian desde `12e05e9`. Las seis investigaciones (partes A-F) se hicieron contra `5af9336`; entre `5af9336` y `e8a47ca` solo cambió código del visor (`milp.ts`, `motor_highs.ts`, `plan.ts`), nada de datos ni reglas.

Para Jean. Fecha: 6-dic-2026. Documento autocontenido. Las secciones 1 a 6 son la síntesis: qué cambiar, en qué archivo y con qué valor. Las partes A a F, más abajo, traen para cada dato:
- las opciones de fuente, con URL, licencia, cobertura y acceso;
- el doble chequeo con una segunda fuente;
- la prueba real de descarga y lectura (comando, resultado y muestra);
- el snippet de lectura;
- la confianza propuesta.

**Dónde están las pruebas:** los scripts están en `anexos/datos/pruebas/<A-F>/`. Las rutas de este documento son relativas a `investigacion/ideas_torneo/`. Cada script lee la descarga que recibe como argumento. Las descargas quedaron en el scratchpad de la sesión, que no es durable: para repetir una prueba se vuelve a bajar con el comando que trae cada bloque. Python se corre así: `uv run --with <libs> python3 -I <script> <ruta>`.

**Confianza:**
- **A:** dato oficial verificado.
- **B:** fuente seria con un supuesto menor.
- **C:** derivado o proxy.
- **S:** supuesto editable.

---

## 1. Lo que cambia el plan (por orden de impacto)

Los cuatro primeros cambian **cuánta plata ve el optimizador** y **qué fachadas exceden la norma de ruido**. Con eso cambian los planes del frente, no solo los números de las tarjetas.

| # | Archivo → campo | Hoy | Propuesto | Conf. | Fuente (parte) |
|---|---|---|---|---|---|
| 1 | `parametros.json` → `f_inv` | 0,15 × disponibilidad (S) | **Inversión real por comuna, indicador SINIM IADM22**. La fracción real es 0,03-0,05: hoy se sobrestima ×5,8 en Santiago y ×2,6 en Providencia | A por comuna | SINIM; cuadra al peso con la cuenta pública de Providencia (C §1) |
| 2 | `parametros.json` → `mant_clp_m2_anio` | 1.500 (S) | **Por comuna: ITER008 / MAVM**. La mediana del Gran Santiago 2024 es **4.112 CLP/m²·año**. Filtrar Independencia, Renca y La Pintana, que traen un MAVM imposible | A comuna, B mediana | SINIM (C §1). **Doble chequeo independiente:** el contrato de Recoleta da 4.920 CLP/m²·año con IVA (D §1) |
| 3 | `fondos.json` → FRIL | p_adj 0,5 (S) | **No disponible en las 34 comunas del Gran Santiago.** La Res. 694/2026 del GORE RM dice "Se exceptúan de esta convocatoria las comunas urbanas" | A | C §2 |
| 4 | `fondos.json` → PMU `tope` | 5.000 UTM (S, "sin confirmar") | **2.500 UTM** (glosa 05 del PMU, proyecto de Ley de Presupuestos 2026). Los datos lo confirman: 84 de 86 PMU aprobados en 2026 quedan bajo el umbral y 36 están justo debajo | B (proyecto de ley; el texto promulgado no se pudo leer) | C §2 |
| 5 | `fisica.ts` (energía en fachada) + `precios.json` → `ruido.*` | El proxy sobrestima **+7,8 dB** en promedio (RMSE 8,7) contra 12 estaciones del MMA | Tres cambios: (a) ponderar cada tramo por el ángulo que subtiende desde la fachada, porque hoy cada pedazo de Overture se suma como una línea infinita; (b) término de buses por clase de vía (≈ 1 bus = 10 autos), porque hoy la Alameda suma +9,9 dB; (c) `proxy_ln_menos_ld_db` **8 → 5** (medido: 5,5). Con eso el sesgo queda en +3,6 dB y el RMSE en 5,1 | C (12 puntos) | B §2. Explica por qué 494 de 564 fachadas excedían Ld 65. Con Ln − Ld = 5, **la meta nocturna (Ln 55) pasa a ser la que manda** |
| 6 | `generar.py` → nuevo `buses_h` por `seg:<id>` | Ausente (PEDIDOS P3) | GTFS DTPM `GTFS_20261114_v2.zip`, que vence el 31-12-2026. Usar la punta 07-08 h para R10/R11, el promedio diurno para Ld y el nocturno para Ln. En Santiago centro, 541 de 1.519 tramos tienen buses; la Alameda llega a 323 bus/h. Contra `tp_paradas` de Estratos difiere menos de 5 % | B | B §3 |
| 7 | `precios.json` → `actor.privado.clp_kwh` | 190 (S) | **237** (lo 237, c 240, hi 256), con IVA: pliego BT1 de Enel desde el 1-dic-2026, comuna Santiago | A | D §3 (leído en el navegador; curl recibe la página anti-bot) |
| 8 | `precios.json` → `energia.fv_kwh_kwp_anio` | 1.510 / 1.730 / 1.830 (PVGIS) | **1.400 / 1.500 / 1.730**. El Explorador Solar del Ministerio de Energía da 1.482-1.514 en 4 puntos de la RM; PVGIS da 13-20 % más | B | D §5. Cierra la diferencia anotada en PEDIDOS. Se compensa en parte con el #7 en la FV del privado |
| 9 | `catalogo.json` → zona 30 `capex` | 18.000 / 36.600 / 70.000 CLP/ml (resalto de 3,3 M) | **10.000 / 23.000 / 56.000**: resaltos municipales de la RM de 1,1-2,2 M netos (El Bosque, Quinta Normal) | B | D §1 |
| 10 | `catalogo.json` → LED `capex` | (S) | 417-532 mil netos por luminaria instalada en recambio (Mercado Público RM); Maipú 2017: 314.514 | B | D §1, A §7 |
| 11 | `catalogo.json` → plaza `capex` | Estándar de 4-5,5 UF/m² | Adjudicaciones reales de 1,1-3,3 UF/m² (cota baja) | B | D §1 |
| 12 | `precios.json` → `carbono.ei_*` | Seis supuestos S | EPD extranjeras verificadas (no hay fuente chilena abierta): asfalto 3,5/6/7,5 kg/m²; toldo 340/500/900 kg/u; LED 25/60/90 kg/u; techo frío 0,3/1,0/3,1 kg/m²; zona 30 1/3/8 kg/ml; árbol 13/20/45 kg/u. El acero galvanizado del toldo usa **2,48** t/t, no 1,92 | B / C | D §6 |
| 13 | `precios.json` → `energia.horas_alumbrado_anio` | 4.100 (S) | **3.970 / 4.155 / 4.282** según el umbral de encendido (efemérides de Santiago). El 4.100 cae dentro del rango | B | A §5 |
| 14 | `parametros.json` → `altura_arbol_osm_m` | 8 | **7,5**: el catastro de Las Condes da 7,51 en 90.983 árboles; la altura de OSM en el centro da 7,7 | B | A §3. La copa de 6 m sigue S: no hay dato público de diámetro de copa medido |
| 15 | `precios.json` → `moneda.UTM_clp` | 69.760 (S) | **72.802** (dic-2026, SII = mindicador). Para los umbrales SNI 2026 se usa la UTM de dic-2025: **69.542** | A | C §5 |
| 16 | `hitos.json` | `linea_base` null; metas sin número | `hitos[0].linea_base` = **3,10 tCO₂e/hab** (Santiago 2022, HuellaChile, 1.634,2 kt). `hitos[1].meta` = **95 Mt** en 2030 (NDC p. 49); `hitos[2].meta` = **90 Mt** en 2035 (p. 22). Son metas nacionales: en el corte se expresan como % de reducción | A comuna / C corte | E §3-4. Falta el año base nacional del inventario |
| 17 | `generar.py` → manzana | No lee `n_edad_0_5` | Agregarlo al SELECT y al esquema. El Censo 2024 por manzana trae 60+, 0-5 y discapacidad **sin supresión** en Santiago; en las 34 comunas solo hay 2/2/1 celdas suprimidas. Excluir el "contenedor comunal" (1,3 % de la población, sin polígono) | A | E §1 |
| 18 | `comunas.json` / manzana → nuevo `n_techo_liviano` | Ausente | Techo de zinc, fonolita o precario por manzana (Censo 2024). Santiago 14,9 %; Cerro Navia 77,5 %. Da un dato real a la meta "cubierta fresca sobre viviendas vulnerables" (doc 14 §8.3); el umbral de "vulnerable" queda S | A | E §2 |
| 19 | `parametros.json` → `aporte_min_espacio_publico_pct` | 3 comunas | **Las 52 comunas de la RM** (Res. Ex. 1323/2025), en JSON listo para pegar | A | C §2 |
| 20 | `fondos.json` → Espacios Públicos `p_adjudicacion` | 0,4 (S) | **0,40** con fuente: el DS 27/2025 dice "brecha del 60% de iniciativas que no logran financiamiento". Reglas: 3.000-30.000 UF; ejecución directa solo hasta 6.000 UF | B (nacional) | C §2-3 |
| 21 | `parametros.json` → `fin_periodo_alcaldicio` | 2028 (S) | Fin del periodo **2028-12-06** (art. 83); elección **2028-10-29** (art. 106) | A regla / B fecha | C §7 |

**Efecto conjunto sobre la plata (#1-#4):** el pozo de inversión municipal baja 3-5 veces. El FRIL desaparece en el Gran Santiago y el PMU queda acotado a 2.500 UTM (≈ 182 M CLP). La mantención de las plazas cuesta 2,7 veces más. Los planes del frente serán más chicos y la restricción de mantención va a pesar más: es esperable, y es el comportamiento correcto. Conviene volver a correr el frente en un corte conocido para ver cuánto cambia antes de mostrarlo.

---

## 2. Reglas: cómo quedan

Antes: 9 verificadas, 5 interpretadas, 6 por verificar, R18 documento, R20 diseño. Con lo encontrado, **10 reglas pueden pasar a "verificada"**: las 6 por verificar y 4 de las 5 interpretadas (todas menos R08). Eso deja 19 verificadas, 1 interpretada, R18 y R20.

**Pendiente:** ninguna de estas frases se probó con `compilar_reglas.py`. El caché de textos que lee el compilador (el extracto de Croma) no está en git. Cada frase se comprobó una vez en el texto vigente de BCN o en el PDF primario. Corre el compilador con ellas y avisa cuáles no encuentra.

| Regla | Hoy | Queda | Fuente y frase para `fuente.buscar` | Parte |
|---|---|---|---|---|
| R01 uso prohibido PRC | interpretada | **verificada** | OGUC 2.1.31: `que no son Bienes Nacionales de uso público`. **Nuevo:** la capa MINVU IDE `IPT/Áreas_verdes_IPT` (5.227 polígonos en el bbox) da el área verde normativa sin heurística | F §1, §3 |
| R06 Zona Típica / MH | verificada | verificada, **más alcance** | Ley 17.288 art. 30 (ZT) incluye cables e instalaciones eléctricas, así que hay que sumar `retiro_cables_desuso`. Para los MH se citan los arts. 11 y 12, no el 30. Sumar los **puntos** CMN para los MH sin polígono | F §5-6 |
| R08 obra no estructural de cubierta | interpretada | **sigue interpretada** | Cambiar a `texto: oguc` y `buscar: Elementos exteriores sobrepuestos que no requieran cimientos`. Ningún numeral de 5.1.2 nombra la cubierta: el techo frío sigue siendo lectura nuestra | F §1 |
| R09 zona 30 | verificar | **verificada** | Ley de Tránsito art. 2 n.º 54 (zona de tránsito calmado de 40, 30 o 20 km/h) y art. 146 (la declara el municipio con informe previo de la SEREMITT), versión BCN del 22-10-2026. Procedimiento: Res. Ex. 2.671/2020 MTT, modificada por la 2.356/2021. Las frases están en B §6 | B §6 |
| R10 vía estructurante o con buses | verificar | **verificada (dato B)** | Capa `PRMS_AGOL_2024/FeatureServer/7` (MINVU/SERVIU RM en ArcGIS Online; 3.246 tramos en el bbox, troncal y expresa), más `buses_h`. Reemplaza `objeto.clase` de OSM. No declara licencia | B §5, F §4 |
| R11 estacionamiento en BNUP con transporte público | verificar | **verificada** | Ley de Tránsito arts. 158, 160 y 161. El art. 161 exige autorización del MTT para destinar una calzada a otro uso. Dato: `buses_h` más las pistas bus de OSM (89 ways en el centro) | B §5 |
| R13 catastro de luminarias | verificar | **verificada** | Res. Ex. 130/2024 de la Subsecretaría de Energía, Anexo 1 (reemplaza a la Res. Ex. 46/2023). Frase: `Catastro del parque actual de luminarias a intervenir que dé cuenta de la situación del alumbrado existente`; si se busca en el PDF del Diario Oficial: `PLANILLA DE CATASTRO`. La "RIS Alumbrado Público 2025" del MDSF no se encontró | A §4 |
| R15 ancho libre peatonal | interpretada | **verificada** | OGUC 2.2.8: `sean temporales o permanentes, no podrán interrumpir o entorpecer la ruta accesible`. **1,20 m** en veredas y 2,00 m en plazas y parques. La excepción de 0,90 m vale solo para obstáculos existentes que no se pueden retirar: **no aplica a un árbol o toldo nuevo** | F §1-2 |
| R16 uso de BNUP por terceros | interpretada | **verificada** | Ley 18.695 art. 36 (permisos "esencialmente precarios") más 63 f) y 65 k). Agregar el texto `ley18695` al compilador | C §6, F §8 |
| R17 escasez hídrica | verificar | **verificada; hoy no se activa** | Código de Aguas art. 314: `podrá declarar zonas de escasez hídrica ante una situación de severa sequía por un período máximo de un año`. Al 6-dic-2026 hay **0 decretos vigentes en la RM**: el último caducó el 20-dic-2024 y hay una solicitud del Maipo pendiente desde mayo. Entonces `ctx.escasez_hidrica = false` en las 34 comunas | E §5 |
| R19 5.000 UTM | verificar | **verificada, con umbral por fondo** | NIP 2026 §2.1.2: `Nivel 0: Exención de la evaluación ex ante para proyectos con costo menor a 5.000 UTM`. A PMU y FRIL no los rige la NIP sino su glosa: FRIL 5.000 UTM, **PMU 2.500 UTM** | C §4 |
| R21 compromiso que cruza el periodo alcaldicio | interpretada | **verificada** | Ley 18.695 art. 65 j): acuerdo de **dos tercios** del concejo (versión BCN del 2026-08-12) | C §6, F §8 |
| R22 DS 14/2024 | verificada | verificada | Confirmado: el art. 32 deroga el DS 38/2011, el art. 31 fija la vigencia el 27-08-2028 y el considerando 7 excluye el tránsito vehicular | B §7 |
| **Nueva** | — | proponer | Ley 18.695 art. 65 j): los contratos de **500 UTM o más** requieren acuerdo de la mayoría absoluta del concejo. Es una llave de concejo para cualquier plan sobre ese monto | C §6 |
| K_COPROP / K_CMN / K_LEY21172 | — | confirmadas | Ley 21.442 arts. 14 y 15: 50 % + 1 de los derechos para alterar bienes comunes, 66 % para construir en ellos (FV = construcción y techo frío = alteración es lectura nuestra, B). Ley 21.172: 5 meses desde la calificación de desecho; si el operador no cumple, el municipio retira a su costa | F §6-7 |

**Riesgo normativo abierto:** la OGUC vigente es la del DS 68, del 02-10-2026, y no toca los artículos que usamos. El 11-nov el Tribunal Constitucional declaró admisible un requerimiento en su contra y no encontramos sentencia. `version_consultada` debe quedar en 2026-10-02 (F §1).

---

## 3. Lo que solo puede conseguir una persona (login, formulario o permiso)

Ninguno de estos datos se pidió: todos exigen datos personales o una cuenta.

| Dato | Qué hay que hacer | Para qué | Parte |
|---|---|---|---|
| SII detalle catastral (material, año, destino, pisos por predio) | Alguien con RUT y Clave Tributaria baja el archivo por comuna (`BRTMPCATASNL`) | Dominio y material pasan de C a A; R20 | A §2 |
| Aura: temperatura por manzana (CC BY 4.0) | Formulario con nombre y correo, una comuna por solicitud. Se une por `manzent` (18 de 20 códigos del Censo 2024 coinciden) | Validar la sombra y priorizar por calor | E §6 |
| Mapa de ruido MMA 2023 en SIG | Solicitud por Ley de Transparencia del shapefile del estudio | Reemplazar el proxy por fachada | B §1 |
| Ticket de la API de Mercado Público | Se pide con nombre, RUT y correo (la descarga masiva mensual es libre y ya se usó) | Buscar precios por texto sin bajar meses enteros | D §1 |
| Catastro de arbolado de Las Condes y capas de Providencia | **No declaran licencia.** Pedir permiso al municipio antes de mostrarlas en Estratos | Altura real de árboles, ancho real de vereda, terrazas en BNUP | A §3, §7 |
| Tasa de aprobación del PMU | SUBDERE en Línea pide login | Reemplazar p_adj del PMU (hoy S; el proxy C es que 30 de 34 comunas recibieron PMU los tres años) | C §3 |

---

## 4. Lo que sigue siendo supuesto (y por qué)

- **Techo frío y asfalto silencioso:** no tienen ninguna compra municipal en la RM (0 líneas en 34 meses). Sus costos siguen S, desde EPA y FHWA. El retiro de cables tiene una sola orden.
- **Plantación de árbol:** hay pocos datos y muy dispersos. Armando árbol, tutor y plantación da 48-60 mil con IVA. Contratada con mantención da 261-317 mil (Providencia).
- **Copa de árbol (6 m, madura 8 m):** no hay ninguna fuente pública de diámetro de copa medido.
  - El mapa de altura de copa de Meta **queda descartado para árboles de calle**: los subestima unos 5 m y no detecta el 36 %.
  - El NDVI de Sentinel-2 sirve solo para la fracción de copa por celda de 10 m (r = 0,58).
- **Luminaria base (sodio 150 W, 15.000 lm, FHS 10 %):** no hay catastro municipal abierto en el Gran Santiago. OSM tiene 1.869 luminarias, ninguna con potencia.
  - El sodio de alta presión era el 77-89 % del parque nacional (DIPRES 2018, B).
  - Por el DS 1/2022, el FHS de la LED nueva es 0 (A).
  - Excluir del recambio las 174 luminarias que OSM ya marca LED.
- **Flujos vehiculares y velocidades reales:** no hay nada público por calle. La UOCT vende sus conteos a 7,36 UF por intersección.
- **Altura máxima por zona del PRC:** ninguna capa oficial la trae para el Gran Santiago, salvo Lo Barnechea (`AMAXED`). En Providencia los usos dicen "Según art. 2.3 de la Ordenanza Local", así que la heurística `uso_simpl` no puede leer nada ahí.
- **p_adopción de los privados (0,3 / 0,15):** no hay dato. La línea base de la FV ya instalada sí existe: TE4 de la CNE/SEC, con 13.558 instalaciones y 134,9 MW en la RM (D §8).
- **Google 2.5D:** se baja sin Earth Engine: 25 tiles en un bucket público de GCS, legibles por rango HTTP, y `google25d.py` funciona tal cual. Pero **sobrestima 12-18 m las casas bajas junto a torres**. Por manzana sirve (B); por huella no (C).

---

## 5. Cuidados al aplicar

1. **Homogeneizar UF, IVA y gastos generales en el catálogo.**
   - El listado SERVIU RM es costo directo en UF de 38.900, sin gastos generales, utilidades ni IVA.
   - El de Valparaíso trae IVA y 40 % de gastos generales y utilidades.
   - Agregar `incluye_gg` y `uf_base` en cada medida. Si no, se comparan costos que no son comparables: el recapado con gastos generales e IVA da 80-97 mil/m², contra los 52.515 directos (D §2).
2. **Los precios del SNI** (5,5 %, 124,8 CLP/kWh y 71.801 CLP/tCO₂e) están en **pesos al 31-12-2025**, confirmados con página (D §7). No mezclarlos con precios de 2026 sin reajuste.
3. **El GTFS vence el 31-12-2026.** Guardar la versión (`V171`) en `fuentes` y volver a bajarlo en enero.
4. **Los siniestros de CONASET** se ubican en la intersección. Contarlos por eje o por nodo, no por tramo corto (B §8).
5. **El ancho real de vereda en Providencia** tiene una mediana de 5,1 m y un p10 de 2,0 m, contra 1,5-3 m supuestos. Si se usa ahí y no en el resto, el corte mezcla dos calidades de dato. Marcar la confianza por objeto (A §7).

---

## 6. Datos nuevos útiles (no estaban en la lista)

| Dato | Fuente | Para qué | Parte |
|---|---|---|---|
| Capa de áreas verdes de los PRC | MINVU IDE `IPT/Áreas_verdes_IPT` | R01 sin heurística | F §3 |
| Rasante de 70° en la RM | OGUC 2.6.3 (PDF MINVU, B) | El visor de normativa dice no tenerla | F §8 |
| Siniestros CONASET 2020-2025 por tramo | CONASET | Fundamentar la zona 30 (Res. 2.356/2021, punto 4.2 a) | B §8 |
| LST Landsat de verano por celda | Planetary Computer STAC, sin login | Validar la sombra: el 11-feb-2026 va de 30,7 °C (Santa Lucía) a 38,8 °C (Alameda poniente) | E §6 |
| Pobreza SAE 2024 comunal | MDSF | Contexto de equidad en `comunas.json` | E §2 |
| PM2,5 SINCA por estación | SINCA CSV, sin login | Contexto (Parque O'Higgins 2025: 21,1 µg/m³) | E §8 |
| Fondo Común Municipal y gasto en alumbrado por comuna | SINIM FCM001, IADM93 | Contexto de la plata y línea base del LED | C §8 |
| FV instalada por comuna | Dataset TE4 CNE/SEC | Línea base de FV | D §8 |
| Terrazas en BNUP, señales y parquímetros | ArcGIS público de Providencia (sin licencia declarada) | R16, R15 y R11 | A §6-7 |
| Vida útil oficial de veredas: 12 años | SERVIU / SII | `vida_util` de la plaza | D §8 |

---

# Partes A-F: fuentes, pruebas y lectura por dato

Cada parte es el informe completo de una investigación, sin recortes. Los encabezados bajan un nivel y las rutas `pruebas/…` se reescribieron como `anexos/datos/pruebas/…`. Las referencias "C §1", "B §3", etc., de las secciones 1 a 6 apuntan al ítem numerado dentro de cada parte.

## A. Escena física: edificios, árboles y luminarias

**Commit de main revisado:** 5af9336 (los archivos de datos y reglas leídos no cambian desde 12e05e9)

Investigación del 6-dic-2026 (agente A). Pruebas en `anexos/datos/pruebas/A/`; descargas en `/tmp/claude-1000/s/856672935749/scratchpad/datos_descargas/A/`.

### Resumen

| Ítem | Mejor fuente | Prueba | Confianza propuesta | Acción para Jean |
|---|---|---|---|---|
| 1. Alturas Google 2.5D | GeoTIFF público en GCS `open-buildings-temporal-data/v1/geotiffs/…` (sin Earth Engine; 25 tiles cubren Gran Santiago) + GHSL ANBH 2018 como doble chequeo | **OK**: ventana de Santiago centro leída por HTTP range, 1.480 huellas muestreadas; G25 vs GHSL por celda de 100 m: −0,7 m de diferencia mediana | B por manzana; C por huella baja junto a torres (sesgo +12 a +18 m vs OSM) | Recortar banda 2 de los 25 tiles a `data/base/raw/google_25d/` y correr `google25d.py` tal cual; agregar filtro de derrame en huellas < 300 m² |
| 2. SII catastral | Detalle Catastral SII por comuna (`BRTMPCATASNL`: material, calidad, año, destino, pisos) | **Falla** (requiere RUT + Clave Tributaria). **OK** parcial: capa pública `Predios_vista` de Providencia con roles SII (12.240 predios, destino, avalúo; sin material ni año) | A si una persona lo baja; hoy C | Pedir a alguien con Clave Tributaria la descarga de 13101/13134/13135 y comunas piloto; usar Providencia ya |
| 3. Copas de árboles | Catastro de arbolado de Las Condes (90.983 árboles con especie, altura, DAP) + NDVI Sentinel-2 para fracción de copa | **OK**: CHM Meta probado y **descartado para altura de árbol de calle** (−5 m vs campo, 36 % sin detectar); NDVI vs CHM r = 0,58 | B altura 7,5 m (dos fuentes: catastro 7,51 y OSM 7,7); C copa | `altura_arbol_osm_m` 8 → 7,5; usar catastro en Las Condes; capa `frac_copa_10m` desde NDVI; copa sigue S |
| 4. Luminarias | Formato oficial de catastro (Res. Ex. 46/2023 → 130/2024 Subsecretaría de Energía) + DIPRES 2018 (SAP 77-89 % del parque) + DS 1/2022 MMA (FHS 0 % en LED nuevo) | **OK** documentos; **falla** catastro municipal abierto (no existe en Gran Santiago); OSM 1.869 luminarias, ninguna con W | Sodio base B (2013); potencia/flujo siguen S; FHS LED = 0 A | R13 → Res. Ex. 130/2024 Anexo 1 con frase literal; excluir del recambio las 174 OSM `lamp_type=LED/led` |
| 5. Horas de alumbrado | Efemérides (astral/NOAA) para −33,44/−70,66 | **OK**: 3.970 / 4.155 / 4.282 h (−6° / −3° / −0,833°) | B | `horas_alumbrado_anio` → lo 3.970, c 4.155, hi 4.282 |
| 6. Estacionamientos | OSM (no hay SECTRA ni catastro); parquímetros Providencia para BNUP | **OK**: 2.709 `amenity=parking` en Gran Santiago, solo 1.027 con `parking=surface`; Providencia 1.911 calzos | C (OSM); A para parquímetros Providencia | Aceptar `amenity=parking` sin `parking=*` como C-; cargar parquímetros para R11 |
| 7. Nuevos | Solera + predios de Providencia (ancho real de vereda), terrazas en BNUP, señales, LED $314.514 Maipú | **OK**: ancho BNUP mediano 5,1 m (p10 2,0) en 56 manzanas | B | Reemplazar `vereda_ancho_m` en Providencia; usar terrazas para R16/R15 |

#### 1. Alturas de edificios (Google Open Buildings 2.5D Temporal)
- **Para qué lo usa la tubería:** `scripts/sim/sector2050/google25d.py` lee `data/base/raw/google_25d/*.tif` y escribe `data/sim/sector2050/alturas_google25d.parquet` (`h_google2023`, `h_google2023_p90`, `n_px`). Sombra de toldos/árboles, FV y techo frío dependen de la altura; el pendiente 2 de `snapshot.json` ("sin raster; se usa `height_src` de Estratos").
- **Estado hoy:** ausente (el raster no está). Altura sale de `height_src` (overture, pisos, ghsl, ghsl_censo, defecto, censo_deptos).
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | **Open Buildings 2.5D Temporal, GeoTIFF en GCS (sin Earth Engine)** | Manifiestos: `https://storage.googleapis.com/open-buildings-temporal-data/v1/manifests/97_EPSG_32719_2023_06_30.json` (y `91_`, `93_`, `95_`, `bd_`, `bf_` para EPSG 32719). Tile de Santiago centro: `https://storage.googleapis.com/open-buildings-temporal-data/v1/geotiffs/9662c_2023_06_30/tile_uC5JezMZfDo.tif` | Google Research | CC BY 4.0 u ODbL 1.0 (catálogo EE: https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_Research_open-buildings-temporal_v1) | Todo Gran Santiago: **25 tiles** de 12,5 × 12,5 km (lista en `anexos/datos/pruebas/A/g25d_tiles_gran_santiago.txt`) | GeoTIFF float32 tileado 512×512, deflate, 3 bandas (`building_fractional_count`, `building_height`, `building_presence`), 0,5 m, UTM 19S, nodata −99, con overviews | Imágenes 2023 (epoch 2023-01-01 a 2023-12-27 en el manifiesto); archivo subido 2024-10-31 | Libre, HTTP range; el bucket es listable (`https://storage.googleapis.com/storage/v1/b/open-buildings-temporal-data/o?prefix=v1/`) |
  | Lista de URLs por país (tercero) | https://github.com/saiga143/google-2.5d-bulk-download (`urls_part1.zip` → `CHL_2023.txt`, 8.753 URLs) | DEPRIMAP, Karlstad Univ. (https://sola.kau.se/deprimap/2025/07/15/google-25d-download/) | la del dato | Chile entero | txt de URLs | jul-2025 | Libre |
  | Earth Engine `GOOGLE/Research/open-buildings-temporal/v1` | https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_Research_open-buildings-temporal_v1 | Google | igual | igual | export EE | igual | Requiere cuenta EE (ya no hace falta) |
  | **Doble chequeo: GHSL GHS-BUILT-H ANBH 2018, 100 m** | `https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL/GHS_BUILT_H_GLOBE_R2023A/GHS_BUILT_H_ANBH_E2018_GLOBE_R2023A_54009_100/V1-0/tiles/GHS_BUILT_H_ANBH_E2018_GLOBE_R2023A_54009_100_V1_0_R14_C12.zip` | JRC (Comisión Europea) | CC BY 4.0 | Global; Gran Santiago en el tile R14_C12 | GeoTIFF Mollweide 100 m | 2018 (R2023A) | Libre (zip de 4,1 MB) |
  | Overture `height` / `num_floors` (release 2026-11-18.0) | `s3://overturemaps-us-west-2/release/2026-11-18.0/theme=buildings/type=building/*` | Overture Maps (fuente OSM en Santiago) | ODbL | Parcial: en la ventana probada 67 de 1.501 huellas con `height` y 95 con `num_floors` | GeoParquet | nov-2026 | Libre |

- **Prueba realizada (2026-12-06 01:23-01:28 −03):**
  1. Manifiestos públicos: `curl` a los 6 JSON de EPSG:32719 (51 kB a 3,5 MB c/u). `uv run --with pyproj python3 -I anexos/datos/pruebas/A/g25d_buscar_tile.py <dir_manifiestos> -70.66 -33.44` → punto UTM 345695, 6298701; tile `9662c_2023_06_30/tile_uC5JezMZfDo.tif`, extensión (344912, 6298236, 357412, 6310736).
  2. `curl -I` al tile: HTTP 200, 1.212.951.152 B, `last-modified: Thu, 31 Oct 2024`. rasterio por `/vsicurl/`: 25000×25000 px, 3 bandas con descripción, `building_height` = **banda 2**.
  3. Huellas: `anexos/datos/pruebas/A/overture_edificios_bbox.py` (duckdb sobre S3 de Overture) en bbox −70.665, −33.443, −70.650, −33.433 → 1.501 huellas (1.015 OSM, 336 Google Open Buildings, 150 Microsoft).
  4. `anexos/datos/pruebas/A/g25d_muestrear.py` (lee solo la ventana por HTTP range, 2824×2262 px, 40 s): 1.480 de 1.501 huellas con píxel válido (las 21 sin píxel tienen área mediana 28 m²). Mediana de huella: 12,0 m. Muestra:

     | id Overture | height OSM | pisos OSM | área m² | G25 mediana | G25 p90 |
     |---|---|---|---|---|---|
     | c1b35c53-b611-4659-9b69-a32f16f1c136 | — | 28 | 1.402 | 90,0 | 95,0 |
     | 2db51f6e-0391-40cd-b2f2-7098365a28d0 | 60,0 | — | 729 | 70,5 | 85,0 |
     | 43712bdc-fcd0-4967-9798-daf4246a6f4d | 42,0 | 15 | 1.336 | 35,0 | 80,5 |
     | 0a76e544-9d7b-4845-9792-b072734668a9 | 25,2 | 9 | 1.288 | 55,5 | 69,5 |
     | 69f2588d-2b11-40dc-9d66-a88d1bff4601 | — | 2 | 1.047 | 22,5 | 25,5 |

  5. Contra OSM (106 huellas con `height` o `pisos×3`): correlación 0,75, pero **sesgo +13,6 m** (mediana) y MAE 15,9 m; el sesgo es mayor en edificios bajos (≤6 m: OSM 6, G25 21). En el centro denso el modelo "derrama" la altura de las torres vecinas sobre las casas.
  6. Doble chequeo independiente con GHSL ANBH 2018 (`anexos/datos/pruebas/A/ghsl_vs_g25.py`): 175 celdas de 100 m; mediana GHSL 25,8 m vs G25 24,6 m (ponderado por área); diferencia mediana −0,7 m; correlación 0,66. **A escala de manzana G25 y GHSL coinciden; a escala de huella, G25 sobreestima casas bajas junto a torres.**
- **Cómo se lee:**
  ```python
  import rasterio; from rasterio import windows; from rasterio.warp import transform_bounds
  url = "/vsicurl/https://storage.googleapis.com/open-buildings-temporal-data/v1/geotiffs/9662c_2023_06_30/tile_uC5JezMZfDo.tif"
  with rasterio.open(url) as s:
      b = s.descriptions.index("building_height") + 1          # = 2
      w = windows.from_bounds(*transform_bounds("EPSG:4326", s.crs, -70.665, -33.443, -70.650, -33.433), transform=s.transform)
      h = s.read(b, window=w)                                    # m; 0 = sin edificio; -99 = nodata
  ```
  Para Gran Santiago: recorrer las 25 URLs de `g25d_tiles_gran_santiago.txt` (cambiar `gs://` por `https://storage.googleapis.com/`). Para Santiago 13101 basta con los tiles que tocan el polígono comunal.
- **Valor obtenido:** alturas por huella (ejemplos arriba); confianza propuesta **B** para manzana/celda (concuerda con GHSL), **C** para huellas bajas en entorno denso (sesgo +12 a +18 m frente a OSM).
- **Cómo entra al código:** `google25d.py` funciona sin cambios si se copian los tiles a `data/base/raw/google_25d/` (el script elige bien la banda 2 por su descripción). Para no bajar ~30 GB (25 × 1,2 GB), Jean puede recortar con rasterio por `/vsicurl/` solo la banda 2 en el bbox de Estratos (un GeoTIFF por tile) y dejarlos en esa carpeta. Mantener la regla de prioridad actual (overture y pisos ganan) y **agregar**: si `h_google2023` > 2 × altura vecina de referencia y la huella es < 300 m², usar el p25 o erosionar la huella 1 m antes de muestrear; reportar `n_px`.
- **Riesgos y límites:** tamaño (1,2 GB por tile; usar lecturas por ventana); techo del modelo 100 m (valores máximos vistos 99,5 m); derrame de altura en bordes; el año es 2023 (edificios nuevos posteriores no están). Licencia CC BY 4.0: citar "Google Open Buildings 2.5D Temporal".

#### 2. SII detalle catastral
- **Para qué lo usa la tubería:** pendiente 1 de `snapshot.json` ("SII detalle catastral: sin acceso; dominio y material en C desde `class` de Overture"). Material y año de construcción condicionan techo frío y FV (R08, obra no estructural de cubierta), destino separa privado/público (`p_adopción` privados) y la altura por pisos.
- **Estado hoy:** C (proxy `class` de Overture).
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | **Detalle Catastral y Rol de Cobro por comuna** (4 archivos: `BRTMPCATASN_COMUNAS` 1 fila por rol, `BRTMPCATASNL_COMUNAS` 1 fila por línea de construcción) | Estructura pública: https://www.sii.cl/bbrr/descargas/estructura_detalle_catastral.pdf ; enlace de descarga en https://www.sii.cl/destacados/transparencia/index.html ("Detalle Catastral y ROL de cobro") que apunta a `https://zeusr.sii.cl/AUT2000/InicioAutenticacion/IngresoRutClave.html?https://www4.sii.cl/sismunInternet6/?caller=DETALLE_CAT_Y_ROL_COBRO` | SII | sin licencia explícita [no verificado] | todas las comunas, histórico nacional | texto plano separado por `|`, sin encabezado | vigente (semestral) | **Login con RUT y Clave Tributaria** |
  | Mapas SII (visor público de predios, avalúo y destino por manzana/predio) | https://www4.sii.cl/mapasui/internet/ | SII | — | nacional | app web (Leaflet + servicios JSON `.../mapasui/services/data/mapasFacadeService/getPredioNacional`, `getFeatureInfo`) | vigente | Visor sin login; el uso automatizado de sus servicios no está autorizado ni documentado |
  | Consulta de antecedentes de un bien raíz | https://www.sii.cl/preguntas_frecuentes/aval_contrib_bbrr/001_165_8774.htm | SII | — | predio a predio | web | página actualizada 07-04-2026 | RUT y Clave Tributaria; un tercero solo ve "información básica del bien raíz" |
  | Datos abiertos (datos.gob.cl) | https://datos.gob.cl/api/3/action/package_search?q=catastro | — | — | — | — | — | 19 conjuntos con "catastro", **ninguno del SII de bienes raíces** (consulta 2026-12-06 01:30; las búsquedas "SII", "bienes raices" y "avaluo" devolvieron 0 o error 502) |

- **Campos que trae el archivo no agrícola de líneas (`BRTMPCATASNL`), según la estructura publicada:** comuna, manzana, predio, n° de línea, **código de material estructural** (A acero, B hormigón armado, C albañilería, E madera, F adobe, G perfiles metálicos, K prefabricado; GA/GB/GC/GE/GL/GF y techumbres apoyadas TA/TE/TL), **calidad** (1 superior a 5 inferior), **año de la línea de construcción**, superficie (m²), **destino** (H habitacional, C comercio, O oficina, Z estacionamiento, W sitio eriazo, etc.), condición especial (SB subterráneo, MS mansarda, CA construcción abierta…) y **número de pisos**. El de roles (`BRTMPCATASN`) trae dirección, avalúo total, contribución, destino principal, superficie de terreno y rol padre/bien común. No trae geometría: se une por manzana-predio con la cartografía de Mapas SII o del Catastro de la comuna.
- **Prueba realizada (2026-12-06 01:31 −03):** `curl https://www.sii.cl/bbrr/descargas/estructura_detalle_catastral.pdf` → HTTP 200, 193.231 B; leído con `pdftotext`. `curl https://www.sii.cl/destacados/transparencia/index.html` → HTTP 200; el enlace "Detalle Catastral y ROL de cobro" lleva al login AUT2000 (RUT + clave). Mapas SII: `curl https://www4.sii.cl/mapasui/internet/` → HTTP 200 (app Angular); en sus JS (`/mapasui/common/js/services.js`) están los servicios `getPredioNacional` y `getFeatureInfo`. **No consulté esos servicios**: llamar en forma automatizada a un servicio del SII no documentado como API pública quedó fuera de lo permitido en esta sesión. Tampoco hay navegador disponible para probar el visor.
- **Cómo se lee (cuando una persona baje el archivo):**
  ```python
  import duckdb
  cols = ["comuna","manzana","predio","linea","material","calidad","anio","sup_m2","destino","cond_esp","pisos"]
  duckdb.sql(f"""SELECT destino, material, median(anio) anio_med, sum(sup_m2) m2, max(pisos) pisos_max
     FROM read_csv('BRTMPCATASNL_13101.txt', delim='|', header=false, names={cols}, all_varchar=true)
     GROUP BY ALL ORDER BY m2 DESC""")
  ```
  Ojo: el código de comuna es el **código SII** (tabla de la estructura), que no coincide con el INE: Santiago = 13101 **y además 13134 y 13135**; Providencia = 15103 (INE 13123); Ñuñoa = 15105; Las Condes = 15108; Maipú = 14109; Puente Alto = 16301. Hace falta una tabla de paso SII→INE.
- **Vía municipal (nuevo, probado):** la Municipalidad de Providencia publica en su ArcGIS (org "MUNICIPALIDAD DE PROVIDENCIA") la capa **`Predios_vista`** con los campos del archivo de roles del SII unidos a la geometría del predio: https://services5.arcgis.com/HBydSh3UXvRchl5X/arcgis/rest/services/Predios_vista/FeatureServer/0 (ítem `b9d6099ae1ef4dcaa3da57e9a1ef2d91`, modificado 2026-09-07, acceso público). Campos: `Rol_Base, N__Manzana, N__Predial, Dirección_Nombre_Predio, Avalúo_Total, Contribución, Cód__Destino, Avalúo_Exento, Cód__Com__BC1, Manzana_BC1, Predio_BC1, Sup__Terreno, Cód__Ubicación, lat, lng`. Prueba 2026-12-06 01:47: `returnCountOnly` → **12.240 predios**; destino H 8.224, O 1.804, C 1.337, E 247, V 157, S 116, G 104, I 65. **No trae material ni año** (esos están en el archivo de líneas `NL`). Misma org: `Zonificación_y_Normativa_Urbanística_por_Predio_` (259.949 filas: manzana, predio, rol, uso de suelo y área de edificación del PRC, p. ej. "Edificación Continua, máximo 3 pisos, mas aislada Libre"), útil para R01. Pedir a otras municipalidades la misma capa: los municipios descargan el rol semestral desde el SII con un funcionario autorizado (guía SII: https://www.sii.cl/sitios_de_interes/guia_rol.htm, vista solo en el resultado de búsqueda); si pueden republicarlo es **[no verificado]**.
- **Valor obtenido:** ninguno (sin login). Confianza propuesta si se obtiene: **A** (registro oficial), con desfase de la tasación y sin geometría propia.
- **Cómo entra al código:** nueva tabla `data/base/sii_lineas.parquet` (manzana-predio → material, año, destino, pisos); unión espacial por rol con la cartografía de manzanas SII; reemplaza el proxy `class` de Overture en dominio/material (C → A). La regla R08 podría usar `material ∈ {E, F, TE, TL}` (madera/adobe) para bloquear FV pesada.
- **Riesgos y límites:** login obligatorio (una persona con RUT y Clave Tributaria tiene que bajarlo; una resolución SII de 2004, https://www.sii.cl/documentos/resoluciones/2004/reso119.doc, fijaría un precio por predio para información catastral detallada **[no verificado: solo lo vi citado en un resultado de búsqueda, no abrí el documento]**); condiciones de uso no publicadas; datos personales (dirección + avalúo): agregar por manzana antes de mostrar.

#### 3. Copas de árboles
- **Para qué lo usa la tubería:** `parametros.json` → `altura_arbol_osm_m` (8) y `copa_arbol_osm_m` (6); objetos `tree:osm:<osm_id>` en `generar.py` (CATALOGO.md: "OSM; sin copas NDVI aún"); sombra existente, sitios de plantación libres, `seq_kgco2_m2copa_anio` × m² de copa. Pendiente 5 de `snapshot.json`.
- **Estado hoy:** S (valores fijos) y cobertura OSM parcial.
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | **Catastro de arbolado de Las Condes (republicado en ArcGIS Online)** | https://services1.arcgis.com/PRbPsCbRWXrN5OXD/arcgis/rest/services/Arbolado_Urbano_Las_Condes/FeatureServer/0 (ítem `451bea94d7ee4d6692fe17b3cfe25e26`) | Capa pública subida por la cuenta `fabiola.ponce_GEOUSACH` (Ingeniería Geomática USACH) el 2023-06-18; los datos parecen del catastro municipal (QR en árboles: https://www.theclinic.cl/2024/01/23/arboles-codigo-qr-que-informacion-arbolado-entregan/) **[origen municipal no verificado]** | sin licencia declarada | Solo Las Condes: **90.983 árboles** | Feature Service (JSON, GeoJSON, PBF; 2.000 por página) | `fc_creacio` 2019-04-10 a 2021-05-14 | Libre, sin login |
  | **Meta/WRI Global Canopy Height 1 m** (Tolan et al. 2024) | https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/210231031.tif (un solo tile quadkey 210231031 cubre todo el bbox de Estratos); índice `.../tiles.geojson`; fecha de imagen `.../CHM_acquisition_date.tif` | Meta + WRI (AWS Open Data, https://registry.opendata.aws/dataforgood-fb-forests/) | CC BY 4.0 | Todo Gran Santiago | GeoTIFF uint8 (m), EPSG:3857, 1,194 m (≈1,0 m en terreno), en tiras de 1 fila (no tileado) | Imagen ≈ 2019,9 en Santiago (valor 19,92 del ráster de fechas en −70,66/−33,44 y −70,59/−33,414) | Libre; tile de 332 MB, lectura por ventana |
  | **Sentinel-2 L2A NDVI 10 m** (Planetary Computer) | STAC https://planetarycomputer.microsoft.com/api/stac/v1 , colección `sentinel-2-l2a`; escena usada `S2C_MSIL2A_20260211T143741_R096_T19HCC_20260211T182116` | ESA Copernicus / Microsoft | Copernicus (libre) | Todo Gran Santiago (tile T19HCC) | COG | cada 5 días; escena 2026-02-11, 0,001 % nubes | Libre (firma SAS anónima) |
  | OSM `natural=tree` | Overpass | OSM | ODbL | Parcial (ver conteos abajo) | — | vivo | Libre |
  | Catastros municipales de Providencia, Santiago, Ñuñoa | **[no encontrados como descarga]**: búsqueda en datos.gob.cl (`q=arbolado` → error 502; `q=arboles` → 0) y en ArcGIS Online (`q=arbolado (Santiago OR Providencia OR Ñuñoa …) AND type:"Feature Service"` → solo Las Condes, ejercicios académicos de Recoleta con 247 puntos sin atributos y un trabajo de curso con 262) | — | — | — | — | — | — |
  | Estudios U. de Chile (Hernández 2016, parcelas de muestreo) | https://www.gep.uchile.cl/ecourbe/Estructura%20y%20composici%c3%b3n%20del%20arbolado%20de%20Santiago%20-%20Hern%c3%a1ndez%202016.pdf | U. de Chile | — | muestra de Gran Santiago | PDF | 2016 | Libre (no es capa por árbol) [no abierto] |

- **Prueba realizada (2026-12-06 01:29-01:36 −03):**
  1. Meta CHM, Santiago centro (bbox −70,670/−33,450/−70,650/−33,435): `uv run --with rasterio --with numpy python3 -I anexos/datos/pruebas/A/chm_ventana.py <url> -70.67 -33.45 -70.65 -33.435 centro_chm.tif` → 1675×1864 px en 6,6 s; 7,8 % de píxeles con copa ≥2 m; altura p50/p90/máx 4/10/29 m.
  2. **Validación contra altura de campo (Las Condes):** 1.910 árboles del catastro en bbox −70,595/−33,418/−70,585/−33,410 (`query ... &f=geojson`, HTTP 200, 440.631 B) + ventana CHM; `anexos/datos/pruebas/A/copas_chm.py`. Resultado: **CHM subestima**: altura de campo media 9,2 m vs CHM 4,5 m; error mediano −5,0 m; MAE 5,6 m; correlación 0,41; 36 % de los árboles con CHM < 2 m en un radio de 3 m (no "vistos"). Con radio 10 m el error baja a −2,0 m (parte es desfase de posición, parte es copa angosta que el modelo no resuelve). Muestra:

     | id | especie | altura campo (m) | CHM máx. r=3 m | copa CHM (m) |
     |---|---|---|---|---|
     | 39933 | Tulipero | 12 | 10 | 7,1 |
     | 57417 | Castaño de la India | 5 | 1 | 0 |
     | 57435 | Tulipero | 10 | 2 | 0 |
     | 57439 | Ciruelo de Flor | 5 | 0 | 0 |
     | 57443 | Jacaranda | 8 | 3 | 0 |

     Por especie (mediana campo/CHM): Tulipero 9,0/4,0 (n=572), Liquidámbar 12,0/4,0 (176), Plátano oriental 11,0/5,0 (53).
  3. Sentinel-2 NDVI (`anexos/datos/pruebas/A/s2_ndvi_ventana.py`, corrige el offset +1000 de baseline ≥04.00; la escena es baseline 05.12): misma ventana de Santiago centro, 169×189 celdas; NDVI > 0,4 en 9,0 % (CHM ≥2 m: 7,8 %). Doble chequeo `anexos/datos/pruebas/A/ndvi_vs_chm.py`: correlación 0,58 entre NDVI y fracción de copa CHM por celda de 10 m; celdas con NDVI > 0,6 tienen 53 % de copa CHM, con NDVI ≤ 0,2 solo 2 %.
  4. Catastro Las Condes, especies más frecuentes (estadística del servicio): Liquidámbar 17.453, Acer negundo 7.233, Tulipero 6.559, Jacaranda 5.888, Melia 5.484, Quillay 5.285. Altura media de los 90.983: **7,51 m**. Campos: `especie, tipo, edad_relat, dap` (clases "De 10 a 20 cm"…), `altura, ubicacion, direccion, latitud, longitud`. **No trae diámetro de copa.**
  5. **Segundo chequeo con árboles OSM de Santiago centro** (Overpass `node[natural=tree](-33.45,-70.67,-33.435,-70.65); out body;` → 2.152 nodos, 228 con `height`, 0 con `diameter_crown`) + misma ventana CHM, `copas_chm.py`: altura OSM media 7,7 m vs CHM 3,9 m; error mediano −4,0 m; correlación 0,39; 43 % de los árboles sin copa ≥2 m en CHM; copa CHM p50 2,5 m (p75 10,8 m). Por especie (altura OSM/CHM/copa CHM): *Melia azedarach* 7,5/5,0/1,6 (n=65), *Platanus × hispanica* 12,0/7,5/8,4 (24), *Quillaja saponaria* 5,0/2,0/0 (31). Valores de `height` más frecuentes en OSM: 10 m (29), 7 (27), 9 (21), 8 (19). La media OSM de 7,7 m coincide con los 7,5 m del catastro de Las Condes (dos fuentes independientes).
  6. **Cobertura de OSM contra catastro de campo:** en el mismo bbox de Las Condes (−70,595/−33,418/−70,585/−33,410) OSM tiene **264** `natural=tree` (Overpass `out count`, 2026-12-06 01:45) contra **1.910** del catastro: OSM cubre ≈14 % de los árboles allí. En todo el bbox de Estratos OSM tiene 78.448 `natural=tree`; Las Condes sola tiene 90.983 en el catastro.
  7. Conteos OSM de Gran Santiago: ver ítem 7.
- **Cómo se lee:**
  ```python
  # Catastro Las Condes (paginar de a 2.000 con resultOffset)
  url = ("https://services1.arcgis.com/PRbPsCbRWXrN5OXD/arcgis/rest/services/Arbolado_Urbano_Las_Condes/FeatureServer/0/query"
         "?where=1%3D1&outFields=especie,altura,dap,edad_relat&outSR=4326&f=geojson&resultOffset=0&resultRecordCount=2000")
  # CHM: chm_ventana.py <url_chm> oeste sur este norte salida.tif ; copas_chm.py salida.tif arboles.geojson copas.csv
  ```
  Para Santiago 13101 y el resto de Gran Santiago: el mismo tile CHM (210231031) y la misma escena S2 (T19HCC).
- **Valor obtenido:** altura media de árbol urbano en Las Condes 7,51 m (n = 90.983, catastro de campo; confianza **B** por el origen no confirmado de la capa); CHM Meta no sirve para altura de árbol de calle (sesgo −5 m, 36 % sin detectar: **C**); NDVI S2 sirve para **fracción de copa** a 10 m (**C**, correlación 0,58 con CHM).
- **Cómo entra al código:**
  - `altura_arbol_osm_m`: cambiar 8 → **7,5** (lo 5, hi 12) con fuente "catastro de arbolado Las Condes, 90.983 árboles 2019-2021, media 7,51 m" (B); en Las Condes usar la altura por árbol del catastro (unión por cercanía < 3 m con `tree:osm`, o reemplazar los árboles OSM por los del catastro).
  - `copa_arbol_osm_m` (6): no hay dato de copa medido público. Proponer copa por especie desde la altura (relación alometría copa/altura de la literatura, S) y **calibrar con CHM solo donde CHM ≥ 5 m**; marcar los árboles OSM sin copa visible en CHM como "copa joven".
  - Nuevo campo de escena: `frac_copa_10m` desde NDVI (umbral 0,4) para sombra existente en veredas sin árbol OSM, y para no proponer árbol donde ya hay copa.
- **Riesgos y límites:** la capa de Las Condes no es de la municipalidad (republicación sin licencia declarada: pedir permiso o el original a la Dirección de Medio Ambiente de Las Condes antes de mostrarla); el CHM es de ~2019 y subestima copas urbanas angostas; NDVI mezcla pasto y árboles (usar CHM ≥ 3 m para separarlos); el tile CHM no está tileado (cada ventana baja filas completas: ~5 MB por km de alto).

#### 4. Luminarias
- **Para qué lo usa la tubería:** `precios.json` → `potencia_luminaria_base_w` (lo 100 / c 150 / hi 250, S), `flujo_luminaria_base_lm` (15.000, S), `fhs_base_frac` (0,03 / 0,10 / 0,20, S); objetos `lamp:osm:<id>` y `lamp:gen:<seg>:<L|R>:<k>` (CATALOGO.md: generadas cada 30 m por lado si no hay luminaria OSM a 20 m; `parametros.json` → `luminaria_paso_m` 30); regla **R13** "Catastro de luminarias antes del recambio" (`reglas.yaml`, `fuente: { norma: "RIS Alumbrado Público 2025 (MDSF)", articulo: "—", url: "", texto: null }`, confianza `verificar`).
- **Estado hoy:** S (potencia, flujo, FHS); R13 sin texto fuente.
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | **Formato oficial de catastro (Anexo 1 "Planilla de catastro")** de la Res. Ex. 46/2023, reemplazada por la **Res. Ex. 130/2024** (DO 05-06-2024, CVE 2500957) de la Subsecretaría de Energía | https://energia.gob.cl/sites/default/files/res_esu_0046_2023.pdf ; https://www.diariooficial.interior.gob.cl/publicaciones/2024/06/05/43868/01/2500957.pdf | Subsecretaría de Energía | oficial | nacional (todo proyecto de recambio masivo) | PDF (la planilla es Excel en el trámite) | 2023 / 2024 | Libre |
  | Catastro nacional BID-Ministerio de Energía 2013 (citado por DIPRES) | https://www.dipres.gob.cl/597/articles-177362_informe_final.pdf (pág. 7-8) | DIPRES (evaluación del Programa de Recambio, ene-jul 2018) | oficial | nacional: **≈2.420.000 luminarias; sodio alta presión 77 % a 89 % del parque** | PDF | 2013-2014 | Libre (el catastro mismo no está publicado) |
  | Declaraciones TE2 de puesta en servicio de alumbrado público ante la SEC (exigen memoria con luminaria, eficacia lm/W, fotometría IES, sistema de encendido) | Res. Ex. SEC 43.184/2026 (DO 26-11-2026, CVE 2904850): https://www.diariooficial.interior.gob.cl/publicaciones/2026/11/26/44609/01/2904850.pdf | SEC | — | nacional, solo obras nuevas/recambios declarados | trámite | vigente | **No publicado como datos**; solicitud por Ley de Transparencia |
  | **DS 1/2022 MMA, norma lumínica** (límite de flujo hacia arriba) | https://www.bcn.cl/leychile/navegar?idNorma=1197027 (versión publicada 2023-10-18, no derogada) | MMA | oficial | nacional | texto legal | 2023 | Libre |
  | OSM `highway=street_lamp` | Overpass | OSM | ODbL | **1.869 nodos en todo el bbox de Estratos** | — | vivo | Libre |
  | Catastros municipales publicados | **[no encontrados]**: datos.gob.cl `q=luminarias` → 1 resultado (Valdivia, kmz de áreas deportivas), `q=alumbrado` → 0; ArcGIS Online `q=luminarias (comunas de Gran Santiago) AND type:"Feature Service"` → 0 catastros municipales (solo un trabajo de curso de postes "sin luminaria" de San Miguel); el portal ArcGIS de la Municipalidad de Providencia (162 servicios públicos, org `HBydSh3UXvRchl5X`) no tiene capa de alumbrado | — | — | — | — | — | — |

- **Prueba realizada (2026-12-06):**
  1. `pdftotext` de la Res. Ex. 46/2023 (HTTP 200, 945.506 B): el Anexo 1 define una fila por luminaria con columnas: N° correlativo, N° municipal, sector, calle, tipo de calle (vehicular/peatonal), clasificación de alumbrado de la vía (P1, P2, M1…), disposición, poste (N° rótulo, material, N° luminarias, altura de montaje, separación al siguiente, ancho de calzada o acera, brazo), **potencia actual (W)**, **lámpara actual (SAP, SBP, HM, Mercurio, LED, Inducción, otra)**, **tipo de encendido (fotocelda centralizada, fotocelda individual, interruptor horario, reloj astronómico)**, antigüedad (años), tipo de luminaria, conexión a red (circuito medido AP / directa sin medidor).
  2. Informe DIPRES (HTTP 200, 1,8 MB) → texto citado: "el país tenía, a la fecha, aproximadamente 2.420.000 luminarias de alumbrado público… vapor de sodio de alta presión, representando entre un 77% a un 89% del parque total". Mismo informe, tabla de licitaciones: **Maipú 2017, 5.554 luminarias LED, $1.746.813.040 con IVA = $314.514 por luminaria instalada** (ID 2770-21-LR17).
  3. DS 1/2022 MMA (XML de LeyChile, HTTP 200): art. 5 N° 1.2: "Una distribución de intensidad luminosa de 0 candelas, para un ángulo gama mayor a 90°, por cada 1.000 lúmenes de luminaria" y N° 1.1: "entre 0,00 y 0,49 candelas por cada 1.000 lúmenes" a 90°. Es decir, **FHS = 0 % para luminaria nueva o recambiada**.
  4. Overpass (`anexos/datos/pruebas/A/overpass_conteos.sh` y `node[highway=street_lamp](-33.654,-70.855,-33.296,-70.445);out body;`): 1.869 luminarias OSM en Gran Santiago; 160 en el bbox chico de Santiago centro (−33,450/−70,670/−33,435/−70,650). Etiquetas: `lamp_type` en 198 (LED 104 + led 70, sodium 4, electric 17, incandescent 2), `light:method` LED 18, `height` 136, `lamp_mount` 188, `operator` 6. **Ninguna con potencia (W).**
  5. RIS Alumbrado Público 2025 (MDSF): **[no verificado]**: búsquedas web "Requisitos de Información Sectorial alumbrado público 2025" y en sni.gob.cl sin resultado; no encontré el PDF.
- **Cómo se lee:** OSM: `jq '[.elements[].tags.lamp_type // empty] | group_by(.) | map({t:.[0], n:length})' gs.json`. Catastro municipal (cuando un municipio lo entregue en el formato del Anexo 1): `pandas.read_excel(...)[["Potencia actual (W)", "Lámpara actual", "Tipo Encendido"]]`.
- **Valor obtenido:**
  - Tecnología base: **sodio alta presión (SAP) es el 77-89 % del parque nacional** (catastro BID 2013 citado por DIPRES 2018): respalda "sodio" como base (B para 2013; hoy el parque tiene más LED tras ~200.000 recambios del programa y recambios municipales como Maipú: el supuesto queda **C** para 2026).
  - Potencia 150 W y 15.000 lm: **[no verificado]** con fuente chilena; sigue S. (Referencia física: SAP 150 W tubular entrega del orden de 14.000-17.500 lm según fabricante; no lo confirmé en una ficha en esta sesión.)
  - FHS de la luminaria LED nueva: **0 %** por DS 1/2022 MMA art. 5 (A). FHS base de la luminaria antigua: sigue S.
- **Cómo entra al código:**
  - **R13**: cambiar la fuente a la Res. Ex. 130/2024 Subsecretaría de Energía, Anexo N° 1 "Planilla de catastro" (instructivo de evaluación técnica de proyectos de recambio masivo), con `texto` = frase literal de la Res. Ex. 46/2023 (Tabla 1): **"Catastro del parque actual de luminarias a intervenir que dé cuenta de la situación del alumbrado existente"**. Ojo: en el PDF del Diario Oficial de la Res. Ex. 130/2024 la tabla de antecedentes no sale como texto (`pdftotext` solo extrae los títulos "ANEXO Nº 1" y **"PLANILLA DE CATASTRO"**); si el compilador busca en ese PDF, usar `"PLANILLA DE CATASTRO"`. Mantener RIS MDSF como segunda fuente solo si alguien consigue el PDF.
  - `fhs_base_frac`: agregar nota "meta LED = 0 (DS 1/2022 MMA art. 5 N° 1.2)" y usarla en el escenario post-recambio.
  - Nuevo (precio): `led_calido_fco` costo unitario de referencia **$314.514 por luminaria instalada (Maipú 2017, licitación 2770-21-LR17, vía DIPRES)**, reajustar por IPC.
  - Para luminarias OSM con `lamp_type=LED|led`: marcar `tecnologia = "LED"` y excluirlas del recambio (hoy se tratan como base sodio).
- **Riesgos y límites:** no hay catastro municipal abierto en Gran Santiago (los catastros existen en cada proyecto de recambio presentado a la Subsecretaría: pedirlos por Ley de Transparencia a la Subsecretaría de Energía o a cada municipio); OSM cubre < 1 % del parque (2.420.000 nacionales; Gran Santiago tiene ~40 % de la población); el dato de 77-89 % es de 2013.

#### 5. Horas de alumbrado al año
- **Para qué lo usa la tubería:** `precios.json` → `horas_alumbrado_anio` (v 4100, conf S, "Doc 14 §5.4"); multiplica la potencia de la luminaria para el ahorro kWh y CO₂ del LED (`led_calido_fco`).
- **Estado hoy:** S.
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | **Cálculo astronómico (efemérides)** | librería `astral` 3.x (https://github.com/sffjunkie/astral), algoritmo NOAA | — (cálculo propio) | Apache 2.0 | Santiago −33,44 / −70,66 (válido para todo Gran Santiago: la diferencia de latitud de 0,36° cambia < 0,3 %) | script | año 2025 | Libre |
  | Catastro oficial: Res. Ex. 46/2023 y Res. Ex. 130/2024 Subsecretaría de Energía, Anexo 1 "Planilla de catastro", columna "Tipo Encendido": fotocelda centralizada, fotocelda individual, interruptor horario, reloj astronómico | https://energia.gob.cl/sites/default/files/res_esu_0046_2023.pdf ; https://www.diariooficial.interior.gob.cl/publicaciones/2024/06/05/43868/01/2500957.pdf | Subsecretaría de Energía | oficial | nacional | PDF | 2023 / 2024 | Libre |
  | Cifra oficial chilena de horas/año | **[no verificado]**: busqué en el informe DIPRES del Programa de Recambio (https://www.dipres.gob.cl/597/articles-177362_informe_final.pdf, texto completo con `pdftotext`), Res. Ex. 46/2023, Res. Ex. 130/2024, Res. Ex. SEC 43.184/2026 (https://www.diariooficial.interior.gob.cl/publicaciones/2026/11/26/44609/01/2904850.pdf) y el libro PNUD de alumbrado (https://www.undp.org/sites/g/files/zskgke326/files/migration/cl/undp_cl_medambiente_libro_Alumbrado_publico_parte_I.pdf): ninguno trae un número de horas anuales | | | | | | |

- **Prueba realizada (2026-12-06 01:21 −03):** `uv run --with astral python3 -I anexos/datos/pruebas/A/horas_alumbrado.py 2025`. Resultado real:

  | Criterio de encendido (altura del sol) | h/año | h/noche promedio | mínima (20-dic) | máxima (20-jun) |
  |---|---|---|---|---|
  | −0,833° (puesta a salida oficial) | 4.281,8 | 11,73 | 9,46 | 13,90 |
  | −3° (fotocelda típica, encendido algo después de la puesta) | 4.154,5 | 11,38 | 9,08 | 13,53 |
  | −6° (fin del crepúsculo civil) | 3.970,0 | 10,88 | 8,51 | 13,01 |

- **Cómo se lee:** `time_at_elevation(Observer(-33.44, -70.66), elev, fecha, SunDirection.SETTING)` hasta el `RISING` del día siguiente; sumar el año.
- **Valor obtenido:** 4.155 h/año (rango 3.970-4.282). El supuesto de 4.100 h cae dentro del rango y a −1,3 % del valor central. Confianza propuesta **B** (cálculo físico exacto; el supuesto menor es el umbral de la fotocelda, que no está publicado para Santiago).
- **Cómo entra al código:** `horas_alumbrado_anio` → `{"v": {"lo": 3970, "c": 4155, "hi": 4282}, "fuente": "Efemérides astral (NOAA) para −33,44/−70,66, año 2025: noche entre altura solar −3° (c), −6° (lo) y −0,833° (hi); anexos/datos/pruebas/A/horas_alumbrado.py", "conf": "B"}`. Si la comuna usa reducción de flujo nocturno (telegestión), aplicarlo en la potencia, no en las horas.
- **Riesgos y límites:** no incluye horas de falla ni apagado parcial; con fotocelda individual el encendido real depende de la sensibilidad y suciedad del sensor.

#### 6. Estacionamientos de superficie
- **Para qué lo usa la tubería:** objetos `park:osm:<w|r id>` (CATALOGO.md: "OSM `amenity=parking` de superficie, bajado por Overpass") → candidato "estacionamiento → plaza"; regla R11 (estacionamiento en BNUP de vía con transporte público).
- **Estado hoy:** C (OSM, cobertura desconocida).
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | OSM `amenity=parking` + `parking=surface` | Overpass https://overpass-api.de/api/interpreter | OSM | ODbL | Gran Santiago, parcial | JSON | vivo (base 2026-12-06T04:36Z) | Libre |
  | OSM estacionamiento en calle (`parking=street_side|lane|on_street`, `parking:left/right/both`, `parking:lane:*`) | Overpass | OSM | ODbL | muy parcial | JSON | vivo | Libre |
  | **Parquímetros de Providencia** (tramos de calle con N° de calzos y tarifa) | https://services5.arcgis.com/HBydSh3UXvRchl5X/arcgis/rest/services/Parqu%C3%ADmetros_/FeatureServer/0 (ítem `d6650159d1df4b3c88d29e25e1a7b07a`, org "MUNICIPALIDAD DE PROVIDENCIA") | Municipalidad de Providencia | sin licencia declarada | Providencia: 96 tramos; **1.911 calzos de automóvil**, 23 de moto, 9 de discapacidad | tabla sin geometría (calle, tramo desde/hasta, calzos, tarifa $/min, horario) | editado 2026-08 (`lastEditDate` 1786119884509) | Libre |
  | Estacionamientos para personas con movilidad reducida, Providencia | https://services5.arcgis.com/HBydSh3UXvRchl5X/arcgis/rest/services/Estacionamientos_Personas_con_Movilidad_Reducida_/FeatureServer/0 | Municipalidad de Providencia | sin licencia declarada | 261 registros (dirección, tramo, lado, cupos) | tabla | 2026 | Libre |
  | SII destino `Z` (Estacionamiento) en el detalle catastral | ver ítem 2 | SII | — | todas las comunas (predios privados con destino estacionamiento) | txt | semestral | Login RUT + Clave |
  | SECTRA / MTT catastro de estacionamientos | **[no encontrado]** (búsqueda web "SECTRA catastro estacionamientos Santiago … shapefile": solo estudios ODECU de tarifas y tesis) | — | — | — | — | — | — |

- **Prueba realizada (2026-12-06 01:20-01:40 −03, `anexos/datos/pruebas/A/overpass_conteos.sh`):**

  | Consulta | bbox chico Santiago centro (≈1,9 × 1,7 km) | Gran Santiago (bbox Estratos) |
  |---|---|---|
  | `nwr[amenity=parking]` | 57 (5 nodos, 52 vías) | 2.709 (591 nodos, 2.114 vías, 4 relaciones) |
  | `nwr[amenity=parking][parking=surface]` | 18 vías | 1.027 (158 nodos, 867 vías, 2 relaciones) |
  | Estacionamiento en calle (`parking=street_side|lane|on_street` o `parking:left/right/both`, `parking:lane:both`) | 39 vías | 1.383 (27 nodos, 1.356 vías) |

  Providencia: `query?outStatistics=sum(Cantidad_Calzos) group by Tipo_Vehiculo` → Automóvil 1.911, Moto 23, Discapacidad 3 + Discapacitado 6.
- **Cómo se lee:** `curl --data-urlencode 'data=[out:json];nwr[amenity=parking][parking=surface](S,O,N,E);out geom;' https://overpass-api.de/api/interpreter`; para Santiago 13101 usar `area["ref"="13101"]` o el polígono comunal. Parquímetros: `.../FeatureServer/0/query?where=1%3D1&outFields=*&f=json` y georreferenciar cada tramo (calle entre `Tramo_Desde` y `Tramo_Hasta`) sobre los ejes de Overture/OSM.
- **Valor obtenido:** conteos arriba. Solo 38 % de los `amenity=parking` de Gran Santiago dice `parking=surface` explícito (1.027 de 2.709): el resto (sin `parking=*`) puede ser superficie o subterráneo. Confianza **C**.
- **Cómo entra al código:** en `generar.py` aceptar como superficie `parking=surface` **y** `amenity=parking` sin `parking=*` ni `building=*`/`layer<0`, marcando el segundo grupo con `conf: "C-"`; para R11, cargar los tramos de parquímetros de Providencia como estacionamiento en BNUP verificado (A, comuna piloto). No hay fuente mejor que OSM para estacionamientos privados de superficie en todo Gran Santiago sin SII.
- **Riesgos y límites:** OSM subrepresenta estacionamientos de supermercados y condominios en la periferia; no hay forma de validar cobertura sin imagen aérea (no se probó). Parquímetros: sin geometría y solo Providencia.

#### 7. Nuevos

##### 7a. Ancho real de vereda (nuevo): solera y predios de Providencia
- **Para qué lo usa la tubería:** `parametros.json` → `vereda_ancho_m` (por clase: primary 3,0; secondary 2,5; tertiary 2,0; residential 1,5; living_street 1,2; service 1,0) y `sitio_ancho_min_vereda_m` (2,0); regla R15 (ancho libre peatonal, OGUC 2.2.8 / DS 30/2023); sitios de árbol y toldo.
- **Estado hoy:** S (anchos por clase de vía).
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | **Polígonos de solera + predios, Providencia** | https://services5.arcgis.com/HBydSh3UXvRchl5X/arcgis/rest/services/TERRAZAS_EN_BNUP_23042026_WFL1/FeatureServer (capa 2 `SOLERA`, 1.176 polígonos; capa 1 `Predios_Providencia_30-12-2025`, 12.305 polígonos) | Municipalidad de Providencia | sin licencia declarada | Providencia | Feature Service | predios al 30-12-2025; servicio 2026-04-23 | Libre |
  | OSM `footway=sidewalk` con `width` / `sidewalk:*:width` | Overpass | OSM | ODbL | casi nula (ver tabla OSM abajo) | — | vivo | Libre |
  | Catastro de veredas SERVIU/MINVU | **[no encontrado]** (búsqueda web "catastro veredas ancho Gran Santiago datos abiertos SERVIU OR MINVU"): solo guías y programas | — | — | — | — | — | — |

- **Prueba realizada (2026-12-06 01:48 −03):** `query` por bbox −70,615/−33,428/−70,605/−33,420 (HTTP 200: solera 266.421 B, 89 polígonos; predios 292.046 B, 539 polígonos) y `uv run --with shapely --with pyproj --with numpy python3 -I anexos/datos/pruebas/A/ancho_vereda_providencia.py solera.geojson predios.geojson` (muestrea cada 5 m el borde de la solera y mide al predio más cercano; descarta > 15 m). Resultado: 56 manzanas, 5.260 puntos; ancho BNUP solera→línea oficial p10/p25/p50/p75/p90 = **2,0/3,0/5,1/7,2/9,9 m**; mediana por manzana p25/p50/p75 = 4,3/5,4/6,8 m; 10 % de los puntos < 2,0 m y 4 % < 1,5 m.
- **Valor obtenido:** en Providencia el BNUP peatonal (vereda + platabanda) mide 5,1 m de mediana, muy por encima de los 1,5-3,0 m supuestos. Confianza **B** (geometría municipal; el ancho incluye platabanda y antejardín no, porque se mide hasta el límite de predio).
- **Cómo entra al código:** para Providencia, reemplazar `vereda_ancho_m` por el ancho medido por tramo (unión del punto medio del tramo con el ancho de la solera más cercana). Para el resto, mantener S pero recalibrar con la distribución de Providencia por clase de vía (cruzar con `Vialidad_Comunal`, campo `CLASE`).
- **Riesgos y límites:** solo una comuna; el ancho libre peatonal (R15) es menor que el BNUP (descontar platabanda y mobiliario).

##### 7b. Terrazas en BNUP de Providencia (nuevo; para R16)
- https://services5.arcgis.com/HBydSh3UXvRchl5X/arcgis/rest/services/TERRAZAS_EN_BNUP_23042026_WFL1/FeatureServer/0 : 553 permisos de terraza en BNUP (puntos) con tipo, subtipo ("BNUP MESAS SEMESTRAL"), zona y **m²** (`USER_MTS2_`). También trae RUT y razón social del permisionario: no mostrar esos campos. Sirve para R16 (uso de BNUP por terceros) y para restar ancho libre en R15. Confianza A para Providencia.

##### 7c. Señales de tránsito, parquímetros y vialidad de Providencia (nuevo)
- `Señales_verticales_de_tránsito_` (10.914 registros, tabla: tipo, calle, código de señal), `Vialidad_Comunal` (2.105 ejes con `CLASE`, `CATEGORIA`), `Parquímetros_` (ítem 6). Útiles para R09 (zona 30: hoy no hay señal de velocidad en el modelo) y R10/R11.

##### 7d. Postes y cables aéreos (OSM)
- `power=pole` + `man_made=utility_pole`: **2.287** nodos en Gran Santiago y **0** en el bbox chico de Santiago centro; `power=minor_line|line` + `telecom=line`: **272** vías en Gran Santiago, 0 en el centro. Cobertura casi nula: los cables `cab:gen:*` deben seguir generados (`cable_paso_m` 35, S). No encontré catastro público de postes de Enel ni de cables de telecomunicaciones **[no buscado a fondo]**.

##### 7e. Precio de referencia LED instalado (nuevo, para `precios.json`)
- Informe DIPRES del Programa de Recambio (https://www.dipres.gob.cl/597/articles-177362_informe_final.pdf, tabla de licitaciones en base a mercadopublico.cl): Maipú 2017, licitación 2770-21-LR17, 5.554 luminarias, $1.746.813.040 con IVA → **$314.514 por luminaria instalada**; rango en las 16 licitaciones de la tabla: $314.514 (Maipú) a $919.629 (Puerto Cisnes). Confianza B (licitación real, 2017: reajustar).

##### 7f. Tabla de conteos OSM (Overpass, 2026-12-06 01:20-01:50 −03, `anexos/datos/pruebas/A/overpass_conteos.sh`)

| Etiqueta | bbox chico Santiago centro | Gran Santiago |
|---|---|---|
| `highway=street_lamp` | 160 | 1.869 |
| … con `lamp_type` | 2 | 198 |
| `natural=tree` | 2.152 | 78.448 |
| … con `height` | 228 | 3.219 |
| … con `diameter_crown` | 0 | 169 |
| … con especie/género | 588 | 7.790 |
| `natural=tree_row` (vías) | 0 | 491 |
| `amenity=parking` | 57 | 2.709 |
| … `parking=surface` | 18 | 1.027 |
| estacionamiento en calle | 39 | 1.383 |
| `power=pole` / `utility_pole` | 0 | 2.287 |
| `power=minor_line|line`, `telecom=line` | 0 | 272 |
| `footway=sidewalk` (vías) | 32 | 11.534 |
| … con ancho | 0 | 61 |
| edificios con `height` o `building:levels` | 262 | 23.153 |

---

## B. Ruido y movilidad: datos para "El sector 2050"

**Commit de main revisado:** 5af9336 (los archivos de datos y reglas leídos no cambian desde 12e05e9)

Investigación del 6-dic-2026, de 01:20 a 01:40 (hora de Chile). Los scripts están en `anexos/datos/pruebas/B/` y las descargas en `/tmp/claude-1000/s/856672935749/scratchpad/datos_descargas/B/`. El código citado (`fisica.ts`, `generar.py`, `reglas.yaml`, `precios.json`) se leyó de las copias de solo lectura indicadas en el BRIEF. Las referencias a `estratos/data/movilidad/CATALOGO.md` vienen del clon local, que puede estar atrás de main.

### Resumen

| Ítem | Mejor fuente | Prueba | Confianza propuesta | Acción para Jean |
|---|---|---|---|---|
| 1. Mapa de ruido MMA 2023 | No hay SIG público. Lo que sí hay: (a) exposición por comuna (`limites_comunales_v2.js` del visor), (b) Red de Monitoreo MMA con Ld/Ln medidos (`DATA_Ld_Ln.csv`) | Visor: teselas PNG z11-12, solo Ld, sin leyenda y con píxeles de 32 m: **no sirve por fachada**. El ZIP "alta resolución" (219,7 MB) es **un solo PDF**. Comunas y red de monitoreo: **OK** | Comuna: A. Teselas: no usar | Mantener `ruido_mapa_mma = null`. Usar la exposición comunal y las 12 estaciones como validación. Pedir el shapefile al MMA por Ley de Transparencia |
| 2. Calibración del proxy | Red de Monitoreo MMA (12 estaciones del Gran Santiago, Ld 2023 y Ld/Ln de marzo de 2024) + UACh 2015 (aporte de los buses) | **OK.** El proxy actual sobrestima en **+7,8 dB en promedio** (RMSE 8,7). Ln − Ld medido = **−5,5 dB** (mediana −5), no −8 | C (calibrado con 12 puntos) | Tres cambios: (1) ángulo subtendido por tramo en `energiaFachada`; (2) término de buses por clase; (3) `proxy_ln_menos_ld_db` 8 → 5. Con (1) y (2) el sesgo queda en +3,6 dB y el RMSE en 5,1 |
| 3. GTFS DTPM, buses/h | https://www.dtpm.cl/descargas/gtfs/GTFS_20261114_v2.zip (V171, vigente del 14-11 al 31-12-2026) | **OK.** En Santiago centro, de 07 a 08 h: 370 paradas y 541 de 1.519 tramos Overture con buses. Alameda llega a 323 bus/h (ambos sentidos) | B (dato oficial; el cruce con los tramos es geométrico) | Agregar `buses_h` por `seg:<id>` en `generar.py`: punta 07-08 para R10/R11, promedio 07-23 para Ld y 23-07 para Ln |
| 4. Flujos vehiculares | No existe nada público por arco o intersección. La UOCT vende sus conteos (7,36 UF por intersección) | datos.gob.cl: 0 resultados para "conteo" o "flujo vehicular" | — | Seguir con el proxy por clase. Usar el Q implícito por clase (ítem 2) |
| 5. R10 / R11 | R10: capa PRMS `B1_Vialidad_Prm99_wgs` (SERVIU RM en ArcGIS Online). R11: Ley de Tránsito arts. 158, 160 y 161 + Res. Ex. 388/2007 MTT + carriles bus de OSM | **OK.** 153 arcos PRMS en el centro (134 troncales y 17 expresas). 395 tramos Overture caen sobre la red PRMS. Hay 89 *ways* OSM con pista bus | R10: B. R11: A (ley) / C (dato) | R10: `prms in (troncal, expresa) or buses_h > 0`. R11: citar arts. 158 y 161 y detectar con `buses_h > 0` u OSM `busway`/`bus:lanes` |
| 6. R09 zona 30 | DFL 1/2007, arts. 2 n.º 54, 145 y 146 (versión BCN del 22-10-2026), Ley 21.103 y Res. Ex. 2.671/2020 MTT (modificada por la Res. Ex. 2.356/2021) | **OK.** Textos literales leídos del XML de BCN y del Diario Oficial | A | Fijar `fuente.texto`. Las frases para `buscar` van abajo |
| 7. DS 38 / DS 14 | DS 14/2024 MMA, idNorma 1221783 | **OK.** Art. 32 deroga el DS 38/2011. Art. 31: vigencia 30 meses después de la publicación (27-02-2026), es decir, el 27-08-2028. El considerando 7 excluye el tránsito vehicular | A | R-DS14 ya está bien. Las frases más precisas para `buscar` van abajo |
| 8. Nuevos | (a) Siniestros CONASET por tramo; (b) perfil horario de ruido MMA; (c) carriles bus OSM; (d) normas de emisión de ruido de buses (DS 129/2002 MTT) y vehículos (DS 7/2015 MMA) | (a) **OK**: 4.491 siniestros en el centro y 98 % asignados a un tramo | B | (a) Como dato de fundamentación de la zona 30 (Res. 2.356/2021, punto 4.2 a). No hay velocidades reales por arco públicas |

---

#### 1. Mapa de Ruido MMA (Gran Santiago Urbano 2023)

- **Para qué lo usa la tubería:** en `fisica.ts`, `calcularRuido` busca `ruido_ld`/`ruido_ln` por fachada y, si existen y no son S, escala el reparto a ese nivel. En `generar.py`, `ruido_mapa_mma` está en `None` (línea 538) y aparece como pendiente en la línea 622.
- **Estado hoy:** ausente. Se usa el proxy.
- **Opciones de fuente:**

| Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
|---|---|---|---|---|---|---|---|
| Visor (teselas) | `https://ruido.mma.gob.cl/wp-content/mapas/gsu_2024/data/01_Ld/{z}/{x}/{y}.png` (visor en https://ruido.mma.gob.cl/wp-content/mapas/gsu_2024/) | MMA, Depto. Ruido, Lumínica y Olores | Sin licencia explícita | 35 comunas del GSU | PNG en Leaflet, z11-12, **solo Ld** (las rutas `02_Ln`, `01_Ln` y `Ln` dan 404) | Atribución "Abril 2024" | Libre |
| Exposición por comuna | https://ruido.mma.gob.cl/wp-content/mapas/gsu_2024/data/limites_comunales_v2.js | MMA | Sin licencia explícita | 35 comunas | GeoJSON dentro de un JS (`N_DIA`, `P_DIA`, `N_NOCHE`, `P_NOCHE`) | 2024 | Libre |
| Minuta (doble chequeo de las cifras comunales) | https://ruido.mma.gob.cl/wp-content/uploads/2024/04/Minuta_Mapa_de_Ruido_Gran_Santiago_DRLO_MMA_2024.pdf | MMA | — | 35 comunas | PDF (684 KB) | 24-04-2024 | Libre |
| "Mapa en alta resolución" | https://ruido.mma.gob.cl/wp-content/uploads/2024/12/Mapa-de-Ruido-GSU-2023-MMA-2024.zip (también 2023/12/Mapa-de-Ruido-GSU-2023.zip, del mismo tamaño) | MMA | — | GSU | ZIP de 219.657.508 B con **un solo archivo**: `Mapa de Ruido GSU 2023 [MMA 2024].pdf` | 2024 | Libre, pero es una imagen |
| Red de Monitoreo de Ruido (Ld/Ln medidos) | https://drlo-mma.quarto.pub/red-ruido-mma/www/DATA_Ld_Ln.csv y `.../DATA_perfil_horario.csv` (enlazados desde https://ruido.mma.gob.cl/red-de-monitoreo-de-ruido-ambiental/) | MMA | Sin licencia explícita | 12 estaciones en el Gran Santiago, más Valparaíso y Concepción | CSV | Marzo de 2024 | Libre |
| Ld anual 2023 por estación y coordenadas | https://dataruido.mma.gob.cl/mapa2 (objetos `stations` y `data.levels` en el HTML) | MMA | — | 12 estaciones en el GS | JSON embebido | Año 2023 | Libre |
| Informe del estudio 2023 (ACR Acústica) | Ficha de geonetwork uuid `ac1616ad-aec6-438b-a854-6f62735aaf23` en http://catalogador.mma.gob.cl:8080/geonetwork | MMA | "Reproducción total o parcial citando la autoría" | GSU | PDF | Ficha creada el 11-09-2023 | **El enlace da 404** (probé http, https y :8080) |
| Shapefile o raster Ld/Ln | No publicado. El informe UACh de 2015 (https://ruido.mma.gob.cl/wp-content/uploads/2025/04/UACH_Informe_Final_FASE_VF-VF.pdf) dice: "Los mapas de ruido se entregan como nuevas coberturas shapefile, de acuerdo a las Especificaciones Técnicas para los productos cartográficos del Ministerio del Medio Ambiente" | MMA | — | — | SHP | — | **Solicitud por Ley 20.285** |

- **Prueba realizada (6-dic-2026, 01:21-01:31):**
  - `curl -sSI` a los dos ZIP: 200, `Content-Length: 219657508`. Leí el directorio central del ZIP con un *range request* de los últimos 400 KB: "entries 1 … Mapa de Ruido GSU 2023 [MMA 2024].pdf".
  - Teselas: `data/01_Ld/12/1244/2452.png` dio 200 (PNG de 256×256, 38.213 colores, con antialiasing). Probé `02_Ln`, `01_Ln`, `02_Ld` y `Ln`: todas dieron 404. Las rutas de leyenda (`leyenda.png`, `legend.png`, `tilemapresource.xml`) también dieron 404 y el directorio `data/` da 403.
  - `anexos/datos/pruebas/B/b1_teselas_mma.py` lee el color en 8 estaciones y 5 fachadas del centro. Resultado: el color **no ordena** el nivel medido. Por ejemplo, Independencia (54 dB medido) sale rojo oscuro (157,0,0) y San Miguel (64 dB) sale azul (0,92,164). Dos fachadas del centro caen en un píxel transparente. El píxel mide ≈ 31,9 m: mezcla la calzada con el interior de la manzana. **Conclusión: las teselas no permiten leer Ld ni Ln por fachada.**
  - Exposición comunal (`limites_comunales_v2.js`, 111 KB, 35 comunas). Santiago: Ld ≥ 65 → 97.936 personas (15 %); Ln ≥ 55 → 114.922 (17 %). Vitacura: 24 % y 28 %. Padre Hurtado: 2 %. Total del GSU: 843.837 (12 %) y 1.028.858 (15 %).
  - **Doble chequeo:** la minuta PDF (pdftotext) trae las mismas cifras comunales, con Santiago 97936 / 15 % y 114922 / 17 %. También fija el método: periodo diurno de 7 a 23 h y nocturno de 23 a 7 h; 13.590 km de vías modeladas; tránsito calibrado con 39 cámaras, 66 conteos UOCT, 50 pórticos y datos de Red; clasificación vial expresa, troncal, colectora, servicio y local más autopistas. **No hay Lden publicado**, solo Ld y Ln.
- **Cómo se lee (exposición comunal):**
  ```python
  import json, urllib.request
  s = urllib.request.urlopen("https://ruido.mma.gob.cl/wp-content/mapas/gsu_2024/data/limites_comunales_v2.js").read().decode()
  d = json.loads(s[s.find('{'):])
  stgo = [f['properties'] for f in d['features'] if f['properties']['COMUNA'] == 'SANTIAGO'][0]   # P_DIA 0.15, P_NOCHE 0.17
  ```
  El JS no trae el CUT: se cruza por nombre o espacialmente (geometría en CRS84).
- **Valor obtenido:** porcentaje de población con Ld ≥ 65 y Ln ≥ 55 por comuna (A). No hay valor por fachada.
- **Cómo entra al código:** no hay `ruido_ld`/`ruido_ln` por fachada que cargar. Propongo un campo nuevo de validación, `precios.json → ruido.mma_pct_pob_ld65_comuna` (y `_ln55`), con la tabla de 35 comunas (A). La tubería puede mostrar "el proxy dice X % de fachadas > 65, el MMA dice 15 % de la población" para Santiago. Hoy PEDIDOS.md reporta 494 de 564 fachadas sobre Ld 65 en el corte de prueba, lo que confirma que el proxy sobrestima (ver ítem 2).
- **Riesgos y límites:** sin licencia explícita. La exposición se pondera por población y no se compara uno a uno con fachadas. Camino para el SIG: una persona hace una solicitud de acceso a la información (Ley 20.285) al MMA en https://www.portaltransparencia.cl pidiendo "las coberturas SIG (shapefile o raster) de Ld y Ln del Mapa de Ruido del Gran Santiago Urbano 2023 y el informe 'Levantamiento de información para la actualización del Mapa de Ruido del Gran Santiago urbano y autopistas' (uuid ac1616ad…)". Plazo legal: 20 días hábiles.

#### 2. Proxy de ruido (calibración)

- **Para qué lo usa la tubería:** `precios.json → ruido.proxy_ld10m_por_clase_db` (motorway 78 … residential 59), `proxy_ln_menos_ld_db` = 8 y `proxy_bus_db_por_10bus_h` = 1,5. En `fisica.ts`, `emisionTramo` calcula `Ld = tabla[clase] + 10·log10(1 + (B/10)·(10^(1,5/10) − 1))`, y `energiaFachada` suma por tramo `em · d0/max(5, d)` hasta 100 m.
- **Estado hoy:** S en las tres.
- **Opciones de fuente:**

| Opción | URL | Quién | Licencia | Cobertura | Formato | Fecha | Acceso |
|---|---|---|---|---|---|---|---|
| Red de Monitoreo MMA, Ld/Ln medidos | https://drlo-mma.quarto.pub/red-ruido-mma/www/DATA_Ld_Ln.csv | MMA | — | 11 estaciones del GS con Ld y Ln (marzo de 2024) y 12 con Ld anual 2023 (https://dataruido.mma.gob.cl/mapa2) | CSV / JSON | 2023-2024 | Libre |
| Perfil horario medido (Leq por hora) | https://drlo-mma.quarto.pub/red-ruido-mma/www/DATA_perfil_horario.csv | MMA | — | Las mismas estaciones | CSV (480 filas) | Marzo de 2024 | Libre |
| Aporte de los buses al ruido por tipo de vía (Chile) | Informe UACh Fase V, tabla 5: https://ruido.mma.gob.cl/wp-content/uploads/2025/04/UACH_Informe_Final_FASE_VF-VF.pdf | MMA / UACh | — | Valdivia, Temuco y La Serena (no Santiago) | PDF | 2015 | Libre |
| CNOSSOS-EU (método de referencia) | https://eur-lex.europa.eu/eli/dir/2015/996/oj y https://eur-lex.europa.eu/eli/dir_del/2021/1226/oj | UE | Libre | — | Coeficientes por banda de octava | 2015/2021 | Libre |

- **Prueba realizada (01:24-01:30):**
  1. `curl` a `DATA_Ld_Ln.csv` → 200, 1.065 B, 20 estaciones. Gran Santiago (marzo de 2024), Ld/Ln: Alameda 71/68, Autopista Central 75/72, Cerro Navia 56/49, El Bosque 63/58, Independencia 53/46, La Florida 64/60, Las Condes 66/59, Providencia 62/55, Puente Alto 67/63, San Bernardo 68/64, San Miguel 63/59, Ñuñoa 55/46. **Ld − Ln = 3 a 9 dB, media 5,5 y mediana 5,0.** En vías troncales cargadas (Alameda) y en la autopista es 3 dB.
  2. `b2a_overture_estaciones.py` baja los segmentos Overture (release 2026-11-18.0, S3) a unos 150 m de cada estación. Luego `b3b_gtfs_buses_h.py` calcula buses/h por tramo en las ventanas 7-23, 7-8, 0-7 y 23-31 h. Por último, `b2b_calibrar_proxy.py` replica el proxy exacto de `fisica.ts` en la coordenada de cada estación y lo compara con lo medido:

| Estación | Ld 2023 medido | V0 (proxy actual) | V1 (+ ángulo) | V2 (+ ángulo y buses por clase) |
|---|---|---|---|---|
| El Bosque | 62 | 71,7 | 67,4 | 65,2 |
| Alameda | 71 | 79,3 | 78,7 | 71,1 |
| San Miguel | 64 | 79,6 | 76,9 | 73,0 |
| Independencia | 54 | 65,3 | 60,5 | 60,5 |
| Autopista Central | 75 | 79,6 | 77,5 | 76,3 |
| Ñuñoa | 55 | 67,7 | 64,9 | 64,9 |
| Las Condes | 67 | 69,6 | 65,5 | 65,5 |
| La Florida | 65 | 70,1 | 67,3 | 64,8 |
| Providencia | 63 | 64,9 | 62,9 | 62,9 |
| Cerro Navia | 56 | 63,7 | 60,3 | 60,3 |
| San Joaquín | 67 | 71,2 | 70,6 | 70,6 |
| San Bernardo | 68 | 77,4 | 74,7 | 74,6 |
| **Sesgo medio / RMSE** | | **+7,8 / 8,7** | +5,0 / 6,4 | **+3,6 / 5,1** (3,6 sin el sesgo) |

  Con buses de punta (V0p) el resultado es casi igual (+7,9).
- **Diagnóstico (por qué sobrestima):**
  1. **Suma de tramos como líneas infinitas.** Overture corta cada calle en cada intersección. `energiaFachada` trata cada pedazo como una fuente lineal infinita (`d0/d`), así que la misma calle cuenta varias veces y se suman las transversales. La corrección física para un tramo recto finito es `(d0/h)·(α2 − α1)/π`, donde α son los ángulos con que se ven los extremos desde la fachada y h la distancia perpendicular. Solo con esto el sesgo baja 2,8 dB.
  2. **Término de buses.** `10·log10(1 + 0,0412·B)` equivale a suponer que la vía lleva unos 24 "buses equivalentes" de tránsito base, es decir, unos 240 autos/h si un bus pesa como 10 autos. Eso calza con una calle local, pero sobrestima en una troncal: con los 214 bus/h que mide el GTFS en el tramo de la Alameda frente a la estación, el término suma +9,9 dB. El informe UACh (tabla 5) modela entre +0,96 dB (expresa) y +5,4 dB (local) por la locomoción colectiva. Con el término por clase de V2, la Alameda pasa de 79,3 a 71,1 dB, contra 71 medidos.
  3. **Ln − Ld:** el proxy usa −8 dB; la red MMA mide −5,5 en promedio y −3 en ejes de buses y autopistas. **El proxy subestima la noche.** Esto importa porque la meta Ln 55 pasa a ser la restricción activa.
  4. **Tabla por clase:** es coherente con CRTN, según el cual Leq a unos 10 m ≈ 37,2 + 10·log10(Q veh/h) a 50 km/h. Primary 72 dB implica unos 3.000 veh/h, secondary 69 unos 1.500 y residential 59 unos 150. Esos órdenes son razonables para Santiago. Queda un sesgo de +3,6 dB que en parte puede deberse a dónde está el micrófono de cada estación (altura y retiro no publicados).
- **Cómo se lee:**
  ```python
  import pandas as pd
  m = pd.read_csv("https://drlo-mma.quarto.pub/red-ruido-mma/www/DATA_Ld_Ln.csv", encoding="utf-8-sig")
  gs = m[m.estacion_region == "Gran Santiago"]; print((gs.Ld - gs.Ln).describe())   # media 5,5
  ```
- **Valor propuesto y confianza:**
  - `proxy_ln_menos_ld_db`: 8 → **5** (C; mediana de 11 estaciones MMA de marzo de 2024; rango 3-9). Si se quiere por clase: 3 en motorway/trunk/primary con buses y 7 en residential/living_street.
  - `proxy_bus_db_por_10bus_h`: reemplazar por **`proxy_bus_autos_equiv` = 10** (C; CRTN: un pesado ≈ 10 autos en energía a 50 km/h). La fórmula sería `Ld = L_clase + 10·log10(1 + 10·B / Q_clase)` con `Q_clase = 10^((L_clase − 37,2)/10)`. Con buses eléctricos (en la mitad o más de la flota Red), 10 queda del lado conservador. **[no verificado]** con coeficientes CNOSSOS por banda: no los calculé.
  - Corrección geométrica en `energiaFachada` (cambio de código, no de precio): factor `Δα/π` por subtramo.
  - Opcional: `proxy_offset_db` = **−3,5** (C; sesgo residual de V2 contra 12 estaciones; RMSE luego de aplicarlo: 3,6 dB).
- **Cómo entra al código:** los campos de `precios.json → ruido` indicados arriba y `fisica.ts → emisionTramo/energiaFachada`. La etiqueta de método pasaría a "proxy calibrado con Red de Monitoreo MMA (12 est.)". Para Ld se usa `buses_h` promedio de 07 a 23 y para Ln el promedio de 23 a 07, no la punta.
- **Riesgos y límites:** son solo 12 puntos, uno por comuna, sin ninguna fachada de calle peatonal. Las coordenadas son de la institución que aloja el equipo, no del micrófono. Los datos son de marzo de 2024 (Ld/Ln) y del año 2023 (Ld). V2 todavía sobrestima en San Miguel (+9) y San Bernardo (+6,6), probablemente por tramos `service` o `primary` cercanos que Overture clasifica alto.

#### 3. GTFS de buses de Santiago (DTPM)

- **Para qué lo usa la tubería:** `objeto.buses_h`, que usan las reglas R10 y R11 (`reglas.yaml`), y `t.attrs.buses_h` en `fisica.ts → emisionTramo`. PEDIDOS.md [P3] pide "traer `buses_h` (GTFS) para R10/R11".
- **Estado hoy:** ausente (R10 queda condicionada por dato faltante).
- **Opciones de fuente:**

| Opción | URL | Quién | Licencia | Cobertura | Formato | Fecha | Acceso |
|---|---|---|---|---|---|---|---|
| GTFS vigente | https://www.dtpm.cl/descargas/gtfs/GTFS_20261114_v2.zip (página: https://www.dtpm.cl/index.php/gtfs-vigente) | DTPM (MTT) | **Sin licencia explícita** en la página (`agency`: Red Metropolitana de Movilidad, Metro, EFE y BAA) | Gran Santiago completo, más Nos y el bus al aeropuerto | GTFS por frecuencias (`frequencies.txt`). `stop_times` trae tiempos relativos al inicio del viaje | `feed_version` V171.20261114; válido del 14-11 al 31-12-2026; Last-Modified 16-11-2026. Se renueva con cada Programa de Operación (históricos en https://www.dtpm.cl/index.php/programas-de-operacion/gtfs-historicos) | Libre (12,8 MB) |
| Derivado ya en Estratos | `estratos/data/movilidad/tp_paradas.parquet` (`veh_h_punta_am`, 07-09) y `tp_rutas.parquet` | Estratos, desde el mismo GTFS | — | 12.495 paradas | Parquet | 05-12-2026 | Repo |

- **Prueba realizada (01:20-01:36):**
  - `curl` → 200, 12.829.198 B. Contenido: `stop_times.txt` de 51 MB, `shapes.txt` de 14,8 MB y `frequencies.txt` con 14.520 filas. Servicios: `L` (lunes a viernes), `LJ` (lunes a jueves), `V`, `S`, `D` y `F`. Hay 415 rutas `RM` de bus (route_type 3).
  - Bajé los segmentos Overture del centro (bbox −70,665 −33,452 −70,635 −33,432) con `b3a_overture_centro.py`: 2.606 segmentos `road`, de los cuales 1.519 son vehiculares.
  - `b3b_gtfs_buses_h.py <zip> <seg.parquet> <out> 7 8` usa L + LJ y solo buses RM: 6.608 viajes, todos con frecuencia. Resultado en 07-08 h: **370 paradas** en el bbox y **541 de 1.519 tramos con buses**.
    - Paradas con más buses: PA215 "Parada 5 / (M) La Moneda" 115 bus/h; PA169 "(M) Universidad Católica" 109; PA168 "(M) Santa Lucía" 97; PA341 96; PA338 87.
    - Por clase (mediana de los tramos con buses / máximo): primary 36,5 / 323 (212 de 257 tramos con buses); secondary 18 / 132 (163 de 246); tertiary 20 / 104 (82 de 161); residential 2 de 248 tramos.
    - Tramo con más buses: `seg:6a4f37d3-6e82-40bd-a236-b502647a184e` (Alameda), 323 bus/h en ambos sentidos y 57 shapes.
  - **Doble chequeo** contra `tp_paradas.parquet` de Estratos (código independiente, ventana 07-09): PA215 125,0 (mío) vs 122,7; PA169 110,5 vs 111,7; PA168 100,5 vs 100,7; PA341 101,5 vs 98,1; PA338 92,0 vs 87,4. Las diferencias son menores a 5 %.
- **Cómo cruzar con `seg:<id>` (lo que hace el script):**
  1. Proyectar los shapes y los segmentos a UTM 19S (EPSG:32719).
  2. Un shape "usa" un segmento si los puntos al 25, 50 y 75 % del segmento quedan a menos de 12 m del shape y las direcciones son paralelas (|cos| > 0,9).
  3. Los buses/h que aporta ese shape al tramo son los que pasan por su parada más cercana al punto medio del tramo, en la ventana pedida (salida + offset de la parada).
  4. Se suman los shapes de ambos sentidos.

  Por qué no usar solo paradas: hay tramos sin parada (expresos o calles entre paraderos) y paradas en la vereda de una calle paralela. Ese error se evita con los shapes.
  ```bash
  uv run --with pandas --with shapely --with pyproj --with pyarrow python3 -I anexos/datos/pruebas/B/b3b_gtfs_buses_h.py GTFS_20261114_v2.zip vialidad_bbox.parquet salida/ 7 8
  # salida/buses_h_por_tramo_centro.csv: seg,class,name,largo_m,buses_h,n_shapes,shapes
  ```
  Para Gran Santiago se pasa `vialidad_santiago.parquet` con sus columnas `id`, `class`, `name` y `wkb`. Ojo: el script espera la columna `wkb`; en `generar.py` la geometría viene de `ST_AsWKB(geometry)`. El costo está en el bucle Python por tramo; para unos 300.000 tramos conviene vectorizar o paralelizar.
- **Valor obtenido:** `buses_h` por tramo. B: el dato es oficial y el cruce geométrico puede perder o duplicar en calzadas dobles a menos de 12 m.
- **Cómo entra al código:** en `generar.py`, en la sección de tramos (línea 343 y siguientes), agregar a cada tramo `buses_h_punta` (07-08, para R10/R11), `buses_h_dia` (07-23, para Ld) y `buses_h_noche` (23-07, para Ln), con `fuente = "GTFS DTPM V171.20261114"`.
- **Riesgos y límites:** sin licencia explícita. El feed vence el 31-12-2026, así que hay que bajar el siguiente. Las calzadas paralelas cercanas (bandejón) pueden sumar los buses del otro sentido; para R10/R11 da igual, pero para el ruido es mejor repartir los buses por sentido.

#### 4. Flujos vehiculares (UOCT, SECTRA, EOD)

- **Para qué lo usa la tubería:** reemplazaría la tabla `proxy_ld10m_por_clase_db` por una emisión física (Q y % de pesados).
- **Estado hoy:** ausente (proxy S).
- **Opciones:**

| Opción | URL | Quién | Acceso | Resultado |
|---|---|---|---|---|
| Conteos UOCT (continuos, periódicos y de estaciones de medida) | https://www.chileatiende.gob.cl/fichas/23628/1/pdf | UOCT / MTT | **Pago** | "Conteos continuos de tráfico vehicular: 7,3603 UF por intersección"; "Conteos periódicos: 0,1963 UF por intersección/hora". Se piden a ventasrm.uoct@mtt.gob.cl |
| datos.gob.cl | API CKAN `package_search?q=conteo` / `q=flujo vehicular` | — | Libre | **0 resultados** (01:34). Con `q=vehicular` aparecen 93, todos de permisos de circulación |
| Conteos del estudio del mapa de ruido 2023 | Ficha uuid `ac1616ad…` (39 cámaras, 66 conteos UOCT y 50 pórticos según la minuta) | MMA | 404 | No accesible |
| EOD 2012 | Ya está en `estratos/data/movilidad/eod2012_*` | SECTRA | Libre | Viajes OD por zona, **no por arco** |
| Velocidades reales por arco (Waze/Google, "Traffic UOCT") | — | Privados / UOCT | No pública | **No hay** fuente abierta. Waze for Cities exige un convenio con el municipio [no verificado en detalle] |

- **Prueba realizada:** `curl` a la ficha PDF de ChileAtiende → 200, 12 KB (tarifas copiadas arriba). Consulta CKAN a datos.gob.cl → 0 resultados.
- **Valor y confianza:** no hay valor por arco. Propongo seguir con el proxy por clase y exponer el Q implícito (`Q_clase = 10^((L_clase − 37,2)/10)`) como dato S editable.
- **Riesgos:** comprar conteos para una comuna piloto (unas 20 intersecciones × 7,36 UF ≈ 147 UF) sería la única vía para tener valores A.

#### 5. R10 (vía estructurante o con buses) y R11 (estacionamiento en BNUP de vía con TP)

- **Para qué lo usa la tubería:** `reglas.yaml` R10 `aplica_si: objeto.clase in ['trunk','primary','secondary'] or objeto.buses_h > 0` y R11 `objeto.dominio == 'bnup' and objeto.buses_h > 0`. Ambas tienen `fuente.url` vacío.
- **Estado hoy:** verificar.
- **Opciones (R10, red estructurante):**

| Opción | URL | Quién | Licencia | Cobertura | Formato | Fecha | Acceso |
|---|---|---|---|---|---|---|---|
| Vialidad PRMS (troncales y expresas) | https://services3.arcgis.com/cTnMkBRk4HWkUCRo/arcgis/rest/services/PRMS_AGOL_2024/FeatureServer/7 (`B1_Vialidad_Prm99_wgs`) | SERVIU RM (owner `SERVIU13_ADMIN`) | Sin licencia explícita (servicio público) | RM, 3.630 arcos | Feature Service (GeoJSON por query). Campos: `NOM_VIA`, `COD_M99`, `TRA_M99`, `AMN_M99` (ancho m), `TIPO_V_M99`, `COM_TRA1/2` | Última edición del servicio: 09-07-2024 | Libre |
| IDE MINVU, PRMS oficial | https://geoide.minvu.cl/server/rest/services/IPT/PRMS/FeatureServer | MINVU | Uso libre con atribución | RM | Capas 0-6: resguardo, riesgo, rural, uso de suelo, LU. **No trae vialidad** | — | Libre |
| Red vial básica del MTT (DS 83/1985) | Citada en la Res. Ex. 2.356/2021 MTT ("Decreto Supremo Nº 83, de 1985 … que define redes viales básicas") | MTT | — | — | **No encontré una capa SIG** | 1985 | [no verificado] |

- **Prueba realizada (01:32-01:37):**
  - `b5_prms_vialidad.py`: count total 3.630; bbox del centro → **153 arcos (134 troncales, 17 expresas y 2 "sin tipo")**. Ejemplos: Alameda (9), Ismael Valdés Vergara (7), Norte-Sur (expresa, 7), Santo Domingo (7), San Antonio (7). Muestra: `{'NOM_VIA': 'RANCAGUA', 'COD_M99': 'T10C', 'TRA_M99': 'PORTUGAL - VICU¥A MACKENNA', 'AMN_M99': '22', 'TIPO_V_M99': 'TRONCAL'}`. Hay que normalizar la codificación: aparece ¥ por Ñ.
  - `b5b_cruce_prms_overture.py` cruza con Overture usando 25 m y |cos| > 0,9. **395 de 1.520 tramos vehiculares caen sobre la red PRMS**: 156 primary, 133 secondary, 35 unclassified, 30 service, 16 tertiary, 9+2 motorway. De los tramos PRMS, 292 tienen buses y 103 no; fuera de la PRMS, 249 tramos tienen buses.
  - Comparación de la regla actual (`clase ∈ {trunk, primary, secondary} o buses_h > 0`) con la propuesta (`prms o buses_h > 0`): coinciden en 1.427 de 1.520 tramos (94 %). Hay 59 tramos que hoy activan R10 sin estar en la PRMS ni tener buses (secondary de OSM) y 34 tramos PRMS que hoy no la activan (service, tertiary y unclassified de OSM).
- **R10, norma:** Res. Ex. 2.671/2020 MTT, modificada por la Res. Ex. 2.356/2021 (Diario Oficial 27-07-2021, CVE 1982761: https://www.diariooficial.interior.gob.cl/publicaciones/2021/07/27/43012/01/1982761.pdf). En el punto 4.2 a), la SEREMITT evalúa "si desincentivan el tránsito de paso y mejoran la accesibilidad y seguridad del transporte público mayor, sin generar perjuicio en las condiciones de operación de éste". El punto 1.4.2 exige describir los "trazados de transporte público". Si la ZTC solo incluye vías locales según el DS 83/1985, se acepta un plano esquemático. Esto respalda R10: una ZTC sobre una vía con buses o de la red básica exige demostrar que no perjudica la operación del TP.
  - Propuesta: `fuente: { norma: "Res. Ex. 2.671/2020 MTT mod. por Res. Ex. 2.356/2021", articulo: "punto 4.2 a)", url: "https://www.diariooficial.interior.gob.cl/publicaciones/2021/07/27/43012/01/1982761.pdf", buscar: "sin generar perjuicio en las condiciones de operación de éste" }`. Para el dato: `objeto.prms in ['TRONCAL','EXPRESA'] or objeto.buses_h_punta > 0`.
- **R11, norma (DFL 1/2007, BCN, versión del 22-10-2026):**
  - Art. 158: "Las Municipalidades podrán prohibir el estacionamiento o limitar su tiempo en horas y lugares determinados, colocando la señalización reglamentaria." Quitar estacionamientos es facultad municipal.
  - Art. 160 n.º 1: prohíbe en las vías públicas e infraestructura del transporte público "Destinar las calzadas de calles o caminos a otro uso que no sea el tránsito de vehículos".
  - Art. 161: "El Ministerio de Transportes y Telecomunicaciones podrá autorizar, en casos calificados, que una determinada avenida o calle sea destinada a un uso distinto del tránsito de vehículos." **Convertir calzada en plaza requiere autorización del MTT (SEREMITT)**, con o sin buses. En una vía con buses, además pesa el art. 160 ("Las vías públicas y la infraestructura destinada a los servicios de transporte público deberán destinarse a cumplir su objetivo").
  - Vías exclusivas: Res. Ex. 388/2007 MTT, "Establece vías exclusivas en ciudad de Santiago" (BCN idNorma 258205, versión del 18-11-2025), por ejemplo Santa Rosa, San Pablo e Irarrázaval en horarios punta.
  - Propuesta: `fuente: { norma: "DFL 1/2007 (Ley de Tránsito)", articulo: "158, 160 y 161", url: "https://www.bcn.cl/leychile/navegar?idNorma=1007469", buscar: "que una determinada avenida o calle sea destinada a un uso" }`.
- **R11, dato que lo detecta:** `buses_h_punta > 0` del GTFS (ítem 3). Como segundo dato, las pistas solo bus y vías exclusivas de OSM. Overpass (espejo overpass.private.coffee, 01:34) en el centro devolvió **89 *ways*** con `busway`/`bus:lanes`: Alameda (`busway=lane`/`right_lane`), Manuel Rodríguez, San Pablo, Santa Rosa, Merced, Amunátegui, entre otras. DTPM informa 87 km de corredores, 29,1 km de VEX y 330 km-sentido de PSB (https://www.dtpm.cl/index.php/infraestructura/infraestructura-vial), pero **no publica la capa SIG**.
- **Riesgos y límites:** la capa PRMS es del PRMS (actualizado con el sufijo "M99") y está publicada por SERVIU, no por la IDE oficial. El PRMS no incluye colectoras (esas están en los PRC). OSM tiene pistas bus incompletas fuera del centro [no verificado].

#### 6. R09 (zona 30 / zona de tránsito calmado)

- **Para qué lo usa la tubería:** `reglas.yaml` R09, hoy con `texto: null` y confianza "verificar" (el mensaje dice "Croma no trae el DFL 1/2007").
- **Fuente:** BCN LeyChile, XML `https://www.leychile.cl/Consulta/obtxml?opt=7&idNorma=1007469` (200, 588 KB, `fechaVersion="2026-10-22"`, no derogado). Script: `anexos/datos/pruebas/B/b6_bcn_articulos.py`.
- **Textos literales:**
  - **Art. 2 n.º 54** (definición): "Zona de tránsito calmado: Vía o conjunto de vías emplazadas en zonas urbanas, definidas dentro de una determinada área geográfica, en las que a través de condiciones físicas u operacionales de las vías se establecen velocidades máximas de circulación inferiores a las establecidas en esta ley, pudiendo éstas ser de 40 kilómetros por hora, 30 kilómetros por hora o 20 kilómetros por hora;"
  - **Art. 145** (versión del 04-08-2018), 1.1: "Vehículos de menos de 3.860 kilogramos de peso bruto vehicular y motocicletas: 50 kilómetros por hora." 1.2: buses y camiones, "50 kilómetros por hora".
  - **Art. 146** (versión del 10-05-2018), inc. 1: "Las Municipalidades en las zonas urbanas … previo estudio elaborado de acuerdo a los criterios que contemple el Manual de Señalización de Tránsito … podrán aumentar o disminuir los límites de velocidad establecidos en esta ley, para una determinada vía o parte de ésta." Inc. 2: "Asimismo, las Municipalidades en las zonas urbanas, por razones fundadas, podrán establecer zonas de tránsito calmado en áreas residenciales o de alta concentración de comercio y servicios, entre otras." Inc. 3: "Estas modificaciones deberán contar con informe previo del Ministerio de Transportes y Telecomunicaciones, a través de la Secretaría Regional Ministerial competente, y deberán darse a conocer por medio de señales oficiales." Inc. 4: "En Zona de Escuela, en horarios de entrada y salida de los alumnos, los vehículos no podrán circular a más de treinta kilómetros por hora."
  - **Ley 21.103** (idNorma 1121440, versión del 04-08-2018): "Reemplázase, en el ordinal 1.1 del número 1 del artículo 145 … la frase "60 kilómetros por hora", por la siguiente: "50 kilómetros por hora"."
  - **Procedimiento:** Res. Ex. 2.671/2020 MTT, "Fija procedimiento para la emisión de informes previos para establecer zonas de tránsito calmado" (Diario Oficial 26-11-2020, CVE 1852733: https://www.diariooficial.interior.gob.cl/publicaciones/2020/11/26/42815/01/1852733.pdf), modificada por la Res. Ex. 2.356/2021 (CVE 1982761). Exige ficha, memoria explicativa, catastro (incluye "Lugares de estacionamiento en calzada" y "Servicios de transporte público … y sus trazados") y plazo de evaluación.
  - **Guía técnica:** CONASET-MINVU, "Guía para la implementación de Zonas de Tránsito Calmado" (noviembre de 2025, 76 pp.): https://www.minvu.gob.cl/wp-content/uploads/2020/09/Guia-ZTC_nov_2025.pdf. Los resaltos se rigen por el DS 200/2012 MTT y la Res. Ex. 2944/2023.
- **Quién la declara:** la municipalidad (art. 146 inc. 2), con informe previo de la SEREMITT (inc. 3; Res. Ex. 2.671/2020).
- **Frases propuestas para `fuente.buscar`:** cada una queda en un tramo del XML sin notas al margen intercaladas. BCN intercala "LEY Nº… Art. … D.O." entre líneas, así que conviene probar las frases después de `_norm`.
  - R09 (principal): `"podrán establecer zonas de tránsito"` (art. 146 inc. 2).
  - R09 (informe previo): `"Estas modificaciones deberán contar con informe previo"`.
  - R09 (velocidades de la ZTC): `"pudiendo éstas ser de 40 kilómetros por hora, 30 kilómetros por hora o 20 kilómetros por hora"`.
  - Límite urbano: `"bruto vehicular y motocicletas: 50 kilómetros por hora"`.
- **Cómo entra al código:** en R09, `fuente: { norma: "DFL 1/2007 (Ley de Tránsito)", articulo: "2 n.º 54, 145 y 146", url: "https://www.bcn.cl/leychile/navegar?idNorma=1007469", texto: "normativa:1007469", buscar: "podrán establecer zonas de tránsito" }`. Si Croma no tiene el DFL, hay que agregarlo a `normativa:` desde el XML de BCN. Corrijo una cosa del mensaje actual: el procedimiento es la **Res. Ex. 2.671/2020, modificada por la 2.356/2021**.
- **Confianza:** A.

#### 7. DS 38/2011 → DS 14/2024 MMA

- **Fuente:** XML BCN `obtxml?opt=7&idNorma=1221783` (200, 556 KB, `fechaVersion="2026-04-09"`). Promulgado el 01-04-2024 y **publicado el 27-02-2026**. Título: "Establece norma de emisión de ruido para fuentes fijas, elaborado a partir de la revisión del decreto supremo N° 38, de 2011, del Ministerio del Medio Ambiente".
- **Textos literales:**
  - Art. 1: "El objetivo de la presente norma es controlar las emisiones de ruido provenientes de las fuentes fijas de ruido para proteger la salud de las personas."
  - Art. 3: "Las fuentes que deben cumplir con las disposiciones de la presente norma de emisión son las fuentes fijas de ruido, las cuales corresponden a toda actividad, proceso, operación, movimientos o ejecución de faenas que se desarrollen en un predio, recinto o establecimiento espacialmente determinado…"
  - Considerando 7 (encabezado): "no se consideran fuentes fijas de ruido a: a) Las fuentes móviles ni su circulación a través de redes de infraestructura de transporte de carga y/o pasajeros, como el tránsito vehicular, el tránsito ferroviario, el tránsito marítimo y el tránsito aéreo."
  - Art. 31: "La presente norma entrará en vigencia 30 meses después de su publicación en el Diario Oficial", es decir, el 27-08-2028. Para proyectos que ingresen al SEIA desde la publicación, rige a los 18 meses.
  - Art. 32: "Derógase el decreto supremo N° 38, de 2011, del Ministerio del Medio Ambiente … a partir de la entrada en vigencia el presente decreto".
- **Conclusión:** confirmado. El DS 14/2024 reemplaza al DS 38/2011 desde el 27-08-2028 y regula solo fuentes fijas: el tránsito vehicular queda excluido de forma expresa. El ruido del tráfico se regula solo por emisión vehicular: DS 129/2002 MTT para buses y DS 7/2015 MMA para livianos, medianos y motos (según la minuta MMA de 2024). No existe norma de calidad de ruido (el MMA dice que la está elaborando). Por eso la meta 65/55 es un criterio OCDE/MMA y no una obligación legal.
- **`buscar`:** la regla actual usa `"fuentes fijas de ruido"`, que aparece 15 veces. Una frase más precisa del articulado es `"Derógase el decreto supremo N° 38, de 2011, del Ministerio del Medio Ambiente"` (art. 32). Si el compilador lee el encabezado: `"Las fuentes móviles ni su circulación a través de redes de infraestructura de transporte"`.
- **Confianza:** A.

#### 8. Nuevos

**8a. (nuevo) Siniestros CONASET por tramo, para fundamentar la zona 30**
- **Para qué:** dar fundamento a R09/R10. La SEREMITT evalúa si la ZTC reduce "siniestros de tránsito o riesgo de éstos" (Res. 2.356/2021, punto 4.2 a). También sirve para priorizar candidatos `zona30` en el MILP.
- **Fuente:** https://services3.arcgis.com/vaJl1B5HEzZj7154/arcgis/rest/services/Base_SINIESTROS_2020_2025/FeatureServer/0 (CONASET, base de Carabineros, 2020-2025). Estratos ya lo tiene en `estratos/data/movilidad/siniestros.parquet`.
- **Prueba (01:35):** `b8_siniestros_por_tramo.py` encontró **4.491 siniestros** en el bbox del centro: 637 en 2020, 899 en 2021, 766 en 2022, 885 en 2023, 706 en 2024 y 598 en 2025. El 98 % quedó asignado a un `seg:` a menos de 20 m. Por clase: primary 1.849 (34 fallecidos), secondary 962, tertiary 550, residential 365. Campos: `AÑO, FALLECIDOS, GRAVES, Atropello, Calle_Uno, Calle_Dos`.
- **Límite:** Carabineros georreferencia muchos siniestros en la intersección (por ejemplo, 150 en un tramo de 17,6 m de Vicuña Mackenna en Plaza Italia), así que conviene agregar por nodo o por eje y no por tramo corto. Confianza B.
- **Cómo entra:** un atributo `siniestros_6a` por tramo o eje, y un mensaje en R09 ("tramo con N siniestros 2020-2025").

**8b. (nuevo) Perfil horario de ruido medido:** `DATA_Ld_Ln.csv` / `DATA_perfil_horario.csv` (ítem 2). Leq por hora en 12 estaciones permite justificar Ln − Ld y, si se quisiera, Lden. Es la validación A del proxy.

**8c. (nuevo) Carriles bus de OSM:** 89 *ways* en el centro con `busway`/`bus:lanes`. Es la segunda señal para R11 y sirve para excluir `parking_a_plaza` en pistas solo bus. ODbL.

**8d. Lo que no existe en abierto:**
- velocidades reales por arco (Waze, Google, "Traffic UOCT");
- conteos de la UOCT (se venden);
- la capa SIG de vías prioritarias de DTPM;
- el SIG del mapa de ruido MMA 2023 (solo por transparencia).

### Archivos de prueba
- `anexos/datos/pruebas/B/b1_teselas_mma.py`: colores de las teselas del visor MMA en puntos.
- `anexos/datos/pruebas/B/b2a_overture_estaciones.py`: segmentos Overture alrededor de las 12 estaciones MMA.
- `anexos/datos/pruebas/B/b2b_calibrar_proxy.py`: proxy V0/V1/V2 contra lo medido.
- `anexos/datos/pruebas/B/b3a_overture_centro.py`: segmentos Overture de Santiago centro.
- `anexos/datos/pruebas/B/b3b_gtfs_buses_h.py`: buses/h por parada y por `seg:<id>`.
- `anexos/datos/pruebas/B/b5_prms_vialidad.py`: vialidad PRMS por bbox.
- `anexos/datos/pruebas/B/b5b_cruce_prms_overture.py`: PRMS × Overture × buses (regla R10).
- `anexos/datos/pruebas/B/b6_bcn_articulos.py`: extractor de artículos desde el XML de BCN.
- `anexos/datos/pruebas/B/b8_siniestros_por_tramo.py`: siniestros CONASET por tramo.

---

## C. Presupuesto municipal y fondos externos

**Commit de main revisado:** 5af9336 (los archivos de datos y reglas leídos no cambian desde 12e05e9)

Investigación del 6-dic-2026. Pruebas en `anexos/datos/pruebas/C/`; descargas en `/tmp/claude-1000/s/856672935749/scratchpad/datos_descargas/C/`. Scripts: `item1_sinim.py` y `item1_analisis.py` (SINIM), `item2_4_documentos.sh` (FRIL, PMU, EP, NIP: baja los PDF y muestra las frases citadas; corrido de nuevo a las 01:37 con los mismos tamaños y frases), `item3_pmu_aprobados.py`, `item5_utm.sh`, `item6_bcn_articulos.py` (Ley 18.695).

### Resumen

| Ítem | Mejor fuente | Prueba | Confianza propuesta | Acción para Jean |
|---|---|---|---|---|
| 1. SINIM inversión y mantención | datos.sinim.gov.cl, Excel de `obtener_datos_municipales.php` (IADM22, ITER008, MAVM), con cookie de sesión | **OK**: 52 comunas × 16 indicadores × 2023-2025; cuadra al peso con la cuenta pública de Providencia | A por comuna; B la mediana | Reemplazar `f_inv × disponibilidad` por IADM22 real (f_inv real 0,03-0,05, no 0,15) y `mant_clp_m2_anio` 1.500 → ITER008 real o 4.100 de respaldo |
| 2. FRIL, PMU, Espacios Públicos | Instructivo FRIL GORE RM Res. 694/2026; glosa 05 PMU (DIPRES, proyecto LP 2026); Res. Ex. 1323/2025 MINVU + DS 27/2025 | **OK** (PDF bajados y leídos) | A FRIL y EP; B PMU (proyecto de ley) | FRIL 2026 **excluye las comunas urbanas** (solo 18 rurales); PMU tope 2.500 UTM, no 5.000; pegar tabla EP de 52 comunas |
| 3. Probabilidad de adjudicación | DS 27/2025 (EP: 60 % no logra financiamiento); informes Art. 14 a) PMU; SINIM RPMU11 | **parcial**: tasa EP nacional; PMU solo aprobados (86) | B (EP 0,40); C (PMU); A FRIL urbano = 0 | EP `p = 0,4` con fuente; FRIL `p = 0` para comunas urbanas; PMU sigue S |
| 4. R19 5.000 UTM | NIP 2026 §2.1.2 + Of. Ord. N° 1/2026 + instructivo de exención (sni.gob.cl) | **OK** | verificada | `buscar: "Nivel 0: Exención de la evaluación ex ante para proyectos con costo menor a 5.000 UTM"`; umbral por fondo (FRIL 5.000, PMU 2.500 UTM) |
| 5. UTM del mes | SII utm2026.htm + mindicador.cl | **OK** (coinciden) | A | `UTM_clp` = 72.802 (dic-2026); 5.000 UTM = 364.010.000 CLP; para umbrales SNI 2026 usar dic-2025 = 69.542 |
| 6. R16 y R21 (Ley 18.695) | BCN XML `obtxml?opt=7&idNorma=251693` (versión 2026-08-12) | **OK** | verificada | R21 `buscar` art. 65 j); R16 citar art. 36 + 63 f/g + 65 k; agregar texto "ley18695" al compilador |
| 7. Periodo alcaldicio | Ley 18.695 art. 57, 83, 106 (BCN) + calendario de prensa que cita al Servel | **OK** (Servel directo sin dato) | A regla; B fecha | Fin de periodo 2028-12-06; elección 2028-10-29 |
| 8. Nuevos | SINIM FCM001, IADM39, IADM93; art. 65 j) 500 UTM; BIP en BIDAT | OK (SINIM); BIDAT sin bajar | A | Campos FCM y mantención de alumbrado por comuna; llave de concejo ≥ 500 UTM |

### 1. SINIM: inversión municipal y mantención de áreas verdes

- **Para qué lo usa la tubería:** `generar.py` → `comunas.json` → `inversion_anual_ref_mclp` (hoy `disp × pob × f_inv / 1000`, con `parametros.json` → `f_inv = 0.15`) y `mantencion_anual_ref_mclp` (hoy `m² parques+plazas SINIM 2024 × mant_clp_m2_anio / 1e6`, con `mant_clp_m2_anio = 1500`). Ambos con `*_conf: 'S'`.
- **Estado hoy:** S (los dos). Con esta prueba pasan a A.
- **Indicadores exactos en SINIM** (catálogo leído desde `/datos_municipales/obtener_datos_filtros.php` el 2026-12-06):

  | id_dato | Código | Nombre SINIM | Unidad | Área / subárea |
  |---|---|---|---|---|
  | 1103 | **IADM22** | Inversión Municipal (fórmula `[2643]` = 9.º de los 13 sumandos del gasto total IADM11; con el orden 21, 22, 23, 24, 25, 26, 29, 30, 31, 32, 33, 34, 35 del clasificador corresponde al **subtítulo 31 "Iniciativas de inversión"**, devengado: inferido, C; cuadra con la "inversión ejecutada" de la cuenta pública de Providencia) | M$ | 01 Adm. y Finanzas / F. Transferencias e inversión (170) |
  | 1095 | IADM14 | Participación de la Inversión en el Gasto Total | % | 1 / 170 |
  | 1096 | IADM15 | Participación de Inversión con Recursos Propios sobre Inversión Total | % | 1 / 170 |
  | 1097 | IADM16 | Participación de Inversión con Recursos Externos sobre la Inversión Total | % | 1 / 170 |
  | 1092 | IADM10 | Disponibilidad Presupuestaria Municipal por Habitante (la que usa hoy la tubería) | M$/hab | 1 / 21 |
  | 1093 | IADM11 | Gastos Municipales (Gasto Total Devengado) | M$ | 1 / 22 |
  | 3924 | **ITER008** | Servicios de Mantención de Jardines (desde 2009) = BSMJGI + BSMJSC (cuenta 22.08.003, devengado) | M$ | 06 Desarrollo territorial / B. Servicios básicos (41) |
  | 4040 | IADM120 | Servicios de Mantención de Jardines, total gastos devengados (mismo valor que ITER008) | M$ | 1 / 370 |
  | 512 | **MAVM** | Superficie en m² de Áreas Verdes con Mantenimiento | m² | 4 / 41 |
  | 759 | ITER009 | m² de áreas verdes con mantenimiento por habitante | m²/hab | 4 / 41 |
  | 3925 | IADM93 | Servicios de Mantención de Alumbrado Público (nuevo, útil para LED) | M$ | 1 / 370 |
  | 3883 | RPMU11 | PMU, egresos registrados (nuevo, ver ítem 3) | M$ | 1 / 485 |
  | 4248 | FCM001 | FCM percibido al 31-dic (nuevo, ítem 8) | M$ | 1 / 508 |
  | 571 | ITPC | Población comunal estimada INE (denominador de IADM10) | hab | 6 / 50 |

- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | SINIM, "Datos municipales", botón Excel | `https://datos.sinim.gov.cl/datos_municipales/obtener_datos_municipales.php?area[]=..&subarea[]=..&variables[]=..&periodos[]=..&regiones[]=131&municipios[]=..&corrmon=0` (página: https://datos.sinim.gov.cl/datos_municipales.php) | SUBDERE (fuente primaria: BEP municipal y formularios SINIM) | CC BY 2.0 CL (pie del sitio: http://creativecommons.org/licenses/by/2.0/cl/) | 345 comunas; las 52 de la RM | SpreadsheetML (XML de Excel 2003) | 2002-2025 (2025 ya cargado) | Libre, sin login; **exige cookie de sesión** de la página (sin ella responde HTML vacío) |
  | Cuenta pública 2025 de Providencia (doble chequeo) | https://providencia.cl/provi/site/docs/20260422/20260422172158/cuenta_publica___resumen_ejecutivo.pdf | Municipalidad de Providencia | — | 1 comuna | PDF 12,5 MB | abr-2026 | Libre |
  | Contraloría / Portal de Transparencia (ejecución presupuestaria) | https://www.portaltransparencia.cl/ | CPLT / municipios | — | cada municipio por separado | HTML/PDF dispares | — | **[no verificado]**: no se probó; la búsqueda no devolvió el balance de ejecución de Santiago (solo informes DIPRES del GORE). |

- **Prueba realizada** (2026-12-06 01:22-01:23 −03):
  - `python3 -I anexos/datos/pruebas/C/item1_sinim.py /tmp/claude-1000/s/856672935749/scratchpad/datos_descargas/C/sinim_rm` → `HTTP 200 application/x-msexcel 152413 bytes`; `filas 52 comunas; 2496 valores` (16 indicadores × 3 años × 52 comunas). Ids internos: RM = 131, municipios 477-528 (Santiago 477, La Pintana 488, Providencia 499), periodos 24 = 2023, 25 = 2024, 26 = 2025.
  - Muestra (`sinim_rm.csv`):
    ```
    cut,municipio,codigo,nombre,anio,valor
    13101,SANTIAGO,IADM22,(M$) Inversión Municipal,2024,5496789
    13101,SANTIAGO,ITER008,(M$) Servicios de Mantención de Jardines (desde 2009),2024,8192279
    13101,SANTIAGO,MAVM,(MTS²) Superficie en M2 de Areas Verdes con Mantenimiento,2024,1974830
    13123,PROVIDENCIA,IADM22,(M$) Inversión Municipal,2025,12273983
    13112,LA PINTANA,IADM22,(M$) Inversión Municipal,2025,4970956
    ```
  - `python3 -I anexos/datos/pruebas/C/item1_analisis.py .../sinim_rm/sinim_rm.csv` (salida abajo).
  - **Doble chequeo:** la cuenta pública 2025 de Providencia (PDF de arriba, `pdftotext`) dice "El año 2025 se comprometieron un total de M$18.636.620, de los cuales se ejecutaron **M$12.273.983**" = SINIM IADM22 2025 = 12.273.983 (exacto); gasto total 2025 "M$204.431.201" vs IADM11 204.431.196 (dif. 5 M$); "696.798 m2" de áreas verdes = MAVM 2025 = 696.798 (exacto).

- **Cómo se lee:**
  ```python
  import duckdb
  q = """WITH s AS (SELECT cut, anio, codigo, try_cast(valor AS DOUBLE) v FROM read_csv('sinim_rm.csv', all_varchar=true))
  SELECT cut, avg(v) FILTER (codigo='IADM22')/1000 AS inv_mclp,            -- MM$ (M$/1000)
         avg(v) FILTER (codigo='ITER008')/1000 AS mant_jardines_mclp,
         sum(v) FILTER (codigo='ITER008')*1000 / sum(v) FILTER (codigo='MAVM') AS mant_clp_m2
  FROM s WHERE anio IN ('2023','2024','2025') GROUP BY cut"""
  duckdb.sql(q).filter("cut = '13101'").show()          # Santiago
  # Gran Santiago: filtrar cut IN (13101..13132, 13201, 13401)
  ```

- **Valor obtenido** (M$ nominales de cada año; MM$ = millones de CLP):

  | Comuna | Año | Inversión real IADM22 (MM$) | % del gasto | f_inv real = IADM22 / (IADM10 × pob) | Tubería hoy con 0,15 (MM$) | Mant. jardines ITER008 (MM$) | m² AV mantenidas | **CLP/m²·año real** |
  |---|---|---|---|---|---|---|---|---|
  | Santiago | 2023 | 6.565 | 3,10 | 0,033 | 30.297 | 8.028 | 2.108.333 | 3.808 |
  | Santiago | 2024 | 5.497 | 2,47 | 0,026 | 31.829 | 8.192 | 1.974.830 | 4.148 |
  | Santiago | 2025 | 4.234 | 1,89 | 0,019 | 33.102 | 7.935 | 2.088.398 | 3.799 |
  | Providencia | 2023 | 10.325 | 5,76 | 0,059 | 26.324 | 4.868 | 760.184 | 6.404 |
  | Providencia | 2024 | 11.272 | 5,77 | 0,059 | 28.885 | 5.277 | 752.570 | 7.012 |
  | Providencia | 2025 | 12.274 | 6,00 | 0,060 | 30.433 | 5.007 | 696.798 | 7.186 |
  | La Pintana | 2023 | 1.629 | 4,40 | 0,039 | 6.330 | sin dato | 868.757 | — |
  | La Pintana | 2024 | 4.429 | 9,51 | 0,099 | 6.735 | 31 | 808.520 | 38 (no sirve) |
  | La Pintana | 2025 | 4.971 | 9,44 | 0,099 | 7.533 | 902 | 777.165 | 1.160 (dudoso) |

  ("Tubería hoy" recalculado con la población SINIM; la tubería usa la del Censo 2024, la diferencia es menor.)

  **Gran Santiago (34 comunas: 13101-13132, Puente Alto, San Bernardo):**

  | Año | f_inv agregado | f_inv mediana (p10-p90) | f_inv solo recursos propios (IADM22 × IADM15), mediana (p10-p90) | Mant. CLP/m² agregado | Mant. mediana (p10-p90), n |
  |---|---|---|---|---|---|
  | 2023 | 0,040 | 0,026 (0,009-0,066) | 0,023 (0,006-0,066) | 3.741 | 3.808 (1.727-5.948), 27 |
  | 2024 | 0,050 | 0,037 (0,018-0,099) | 0,031 (0,002-0,096) | 4.233 | 4.112 (2.021-6.153), 26 |
  | 2025 | 0,036 | 0,027 (0,007-0,089) | 0,028 (0,004-0,083) | 4.427 | 4.294 (1.482-6.769), 27 |

  Conclusión: **`f_inv = 0,15` sobrestima la inversión 4-6 veces** (Santiago ×5,8; Providencia ×2,6; La Pintana ×1,5); el valor real del Gran Santiago está entre 0,03 y 0,05. **`mant_clp_m2_anio = 1.500` subestima ~2,8 veces**: la mediana es ~4.100 CLP/m²·año (2024). Para mantención se excluyeron valores fuera de 500-20.000 CLP/m² (errores de MAVM: Independencia 3,6 M CLP/m² y Renca 2,7 M CLP/m² en 2024; o municipios que mantienen con personal propio y casi no registran 22.08.003: La Pintana 38, San Miguel 436). Sin dato de ITER008 o MAVM en 2024: Cerrillos, Estación Central, La Cisterna, Lo Espejo.
- **Confianza propuesta:** **A** para IADM22, ITER008 y MAVM por comuna (dato oficial, cuadra al peso con la cuenta pública de Providencia). **B** para la mediana de Gran Santiago como respaldo de las comunas sin dato o con dato raro.
- **Cómo entra al código:**
  1. Agregar a `sinim.parquet` (o a un `sinim_presupuesto.parquet` nuevo) las columnas `inversion_municipal_{2023,2024,2025}_mclp` (IADM22), `inv_pct_propios_*` (IADM15), `mant_jardines_*_mclp` (ITER008), `m2_av_mantenidas_*` (MAVM), `mant_alumbrado_*_mclp` (IADM93), con `item1_sinim.py` como descargador.
  2. En `generar.py`: `inversion_anual_ref_mclp = promedio 2023-2025 de IADM22/1000` (o × IADM15/100 si se quiere solo capacidad propia), `inversion_src = 'SINIM IADM22 (subt. 31) 2023-2025'`, `inversion_conf = 'A'`. `mantencion_anual_ref_mclp = ITER008/1000`, `mantencion_conf = 'A'`; si falta o está fuera de 500-20.000 CLP/m², usar `MAVM × 4.100 / 1e6` con conf B.
  3. `parametros.json`: `f_inv = 0.035` (mediana 2023-2025 del Gran Santiago, solo para comunas sin dato) y `mant_clp_m2_anio = 4100` (mediana 2024), con nota "SINIM IADM22 e ITER008/MAVM, 34 comunas, 2023-2025".
- **Riesgos y límites:** M$ nominales (usar `corrmon=1` para corrección monetaria si se quiere CLP reales); el servicio es un PHP interno sin API documentada (puede cambiar, depende de la cookie); IADM22 solo cuenta el subtítulo 31, no las transferencias de capital (33) ni compras de activos (29); incluye fondos externos (PMU, FRIL) que ya modela `fondos.json`: para no contarlos doble, usar la parte propia (IADM15); ITER008 omite la mantención hecha con personal municipal (La Pintana); MAVM viene de formulario autodeclarado y tiene errores gruesos (Independencia, Renca).

### 2. FRIL, PMU y Espacios Públicos

- **Para qué lo usa la tubería:** `fondos.json` → `fondos[].tope`, `aporte_municipal_min`, `exige`, `demora_meses`, `elegibles`; `parametros.json` → `aporte_min_espacio_publico_pct` (hoy solo 13101, 13123, 13112); `comunas.json` → `aporte_min_ep_pct`.
- **Estado hoy:** FRIL tope B, PMU tope S ("sin confirmar"), EP tope B y aporte B parcial. **Tres hallazgos que cambian el modelo:** (1) el FRIL 2026 del Gobierno de Santiago **excluye las comunas urbanas**; (2) el umbral del PMU no es 5.000 UTM sino **2.500 UTM**; (3) la tabla de aporte de EP está completa para las 52 comunas (abajo).

#### 2a. FRIL (Gobierno de Santiago, convocatoria 2026)

| Opción | URL exacta | Quién publica | Formato | Fecha | Acceso |
|---|---|---|---|---|---|
| Instructivo FRIL, Res. N° 694 del 11-05-2026 (fuente primaria) | https://www.gobiernosantiago.cl/wp-content/uploads/2026/10/154-INSTRUCTIVO_FRIL_RES_N_694_F_11_05_2026-accesible.pdf (enlazado desde https://www.gobiernosantiago.cl/inversion-regional/) | Gobierno Regional Metropolitano de Santiago | PDF 24 p., 2,78 MB | 11-05-2026 | Libre |
| Planillas FRIL 2026 (ficha IDI, flujo de caja, rendición) | https://www.gobiernosantiago.cl/wp-content/uploads/2026/05/3.-FICHA-IDENTIFICACION_FRIL_2026.xlsx (y hermanas en la misma página) | GORE RM | XLSX | may-2026 | Libre, **[no abiertas]** |
| Circular 5 Proceso de Inversión 2026 | https://www.gobiernosantiago.cl/wp-content/uploads/2026/10/152-Circular-5-Proceso-de-Inversion-2026-accesible.pdf | GORE RM | PDF 13 p. | 2026 | descargada, **[no leída en detalle]** |
| Nota de prensa (doble chequeo del plazo y de "solo rurales") | https://www.mediabanco.com/municipios-rurales-pueden-postular-al-fril-2026-hasta-el-25-de-agosto/ | Mediabanco | HTML | 10-08-2026 | bloqueada por Cloudflare; leída solo vía buscador |

- **Prueba:** `curl` 2026-12-06 01:34 −03 → `200 2780737` bytes; `pdftotext -layout` → 2.661 líneas.
- **Texto literal clave:**
  - Tope: "Los proyectos que postulen a FRIL 2026, deberán considerar un monto igual o inferior a 5000 U.T.M., cada uno, valorizado al 1 de enero del año presupuestario vigente (esto es, inferiores o iguales a $348.755.000 calculados a enero de 2026), y no requerirán Informe Favorable del Ministerio de Desarrollo Social y Familia. […] **Se exceptúan de esta convocatoria las comunas urbanas de la Región Metropolitana.**"
  - Comunas: "La convocatoria está orientada a los Municipios rurales la de Región Metropolitana […]". Las 18 comunas, **$1.000.000.000 cada una**: Colina, Lampa, Tiltil, Pirque, San José de Maipo, Buin, Calera de Tango, Paine, Alhué, Curacaví, María Pinto, Melipilla, San Pedro, El Monte, Isla de Maipo, Padre Hurtado, Peñaflor, Talagante. Ninguna de las 34 del Gran Santiago (sí Padre Hurtado y Calera de Tango, que tocan el bbox).
  - Foco 2026: "Vialidad y Movilidad Rural" (Ley 21.692, FATCON): "mejoramiento de vías, aceras, platabandas, ciclo vías, […] veredas, […] paraderos, alumbrado público, estacionamientos de bicicletas".
  - No financia: "a) Mantenciones en general. […] c) Aquellas susceptibles de asimilar con servicios a la comunidad del subtitulo 22". Fraccionamiento prohibido "incluso cuando esas etapas constructivas se planteen de menos de 5.000 UTM cada una".
  - Aporte municipal: no hay mínimo; "En caso de contemplarse cofinanciamiento municipal, será requisito contar con la aprobación del Concejo Municipal". Mantención: el instructivo **no** trae un compromiso de mantención explícito (búsqueda de "manten" sin resultado de ese tipo) → `exige[0]` de `fondos.json` queda como supuesto.
  - Plazos: oficio de convocatoria hasta 31-mar; **postulación hasta 25-ago-2026**; admisibilidad 15-dic-2026; resolución desde 16-dic-2026; "etapa de inversión se operativizará en el año presupuestario 2027". Demora real postulación → convenio ≈ 8-12 meses (hoy `demora_meses` 5-7-9).
- **Cómo entra al código:** FRIL → `tope: { v: 5000, unidad: "UTM al 1-ene (348.755.000 CLP en 2026)", fuente: "GORE RM Res. 694/2026", conf: "A" }`; `elegibles_cut: [13202, 13203, 13301, 13302, 13303, 13402, 13403, 13404, 13501, 13502, 13503, 13504, 13505, 13601, 13602, 13603, 13604, 13605]` → **solo las 18 rurales** (CUT verificados contra la lista de municipios de SINIM; no incluye Puente Alto 13201 ni San Bernardo 13401); para las 34 comunas del Gran Santiago, `p_adjudicacion = 0` en 2026 (o `modelado: false` para comunas urbanas); `elegibles` medidas: `zona30`, `asfalto_silencioso`, `led_calido_fco`, `arbol_vereda` (vereda/ciclovía) sí; `toldo` y `parking_a_plaza` dudosas con el foco "vialidad y movilidad"; `demora_meses: { lo: 8, c: 10, hi: 14 }`.
- **Riesgos:** la focalización rural es una decisión anual del CORE (2027 puede cambiar); el instructivo exige ingresar los antecedentes al BIP.

#### 2b. PMU (SUBDERE)

| Opción | URL exacta | Quién publica | Formato | Fecha | Acceso |
|---|---|---|---|---|---|
| Proyecto de Ley de Presupuestos 2026, Partida 05-05-03, glosa 05 | https://www.dipres.gob.cl/597/articles-386795_doc_pdf.pdf | DIPRES | PDF | sep-2025 (proyecto; la ley es la 21.796) | Libre |
| Proyecto de Ley de Presupuestos 2027, misma partida | https://www.dipres.gob.cl/597/articles-430237_doc_pdf.pdf | DIPRES | PDF | 2026 | Libre |
| Informes Art. 14 a) PMU 1.° y 2.° trimestre 2026 (proyectos aprobados) | https://www.subdere.gov.cl/sites/default/files/Art.%2014%20a%29%20-%201%C2%B0T%202026%20PMU%20%28DM%29.pdf · https://www.subdere.gov.cl/sites/default/files/Art.%2014%20a%29%20-%202%C2%B0T%202026%20-%20PMU%20%28DM%29.pdf | SUBDERE | PDF | 2026 | Libre |
| Guía de postulación PMU/PMB (manual) | https://www.sinim.gov.cl/archivos/home/757/Manual_PMU_digital.pdf | SUBDERE | PDF | dic-2020 (vieja) | Libre |
| Guía Operativa PMU vigente | — | SUBDERE | — | — | **[no encontrada]**: búsquedas en subdere.gov.cl sin resultado; SUBDERE en Línea (https://www.subdereenlinea.gov.cl/) exige login |

- **Prueba:** `curl` 2026-12-06 01:30 −03: Art. 14 a) T1 `200 843911`, T2 `200 854261`; DIPRES 386795 `200 169550`, 430237 `200 170201`.
- **Texto literal clave (glosa 05, proyecto LP 2026):** "Con estos recursos se financiarán proyectos de inversión postulados por municipalidades y asociaciones municipales con personalidad jurídica orientados a generar empleo, a mejorar la seguridad ciudadana […] y que permitan mejorar la calidad de vida de la población más vulnerable, los que deberán cumplir con los criterios de selección definidos en el Decreto Nº 946, de 1993, del Ministerio del Interior." · "**Los proyectos de costo total inferior a 2.500 UTM quedarán exentos del informe del Ministerio de Desarrollo Social y Familia a que se refiere el Artículo 19 bis del D.L. Nº 1.263 de 1975.**" · Distribución: "b.1) […] se distribuirá entre las regiones del país un 75% de estos recursos en el mes de diciembre del año 2025, en proporción directa al número de desempleados […] Corresponderá a los Consejos Regionales resolver, a más tardar el 30 de marzo del año 2026 […] la distribución de los recursos entre las comunas. Las municipalidades tendrán un plazo no mayor a cuatro meses a partir de la decisión del Consejo Regional respectivo, para presentar […] los proyectos"; b.2) el 25 % restante para emergencias por resolución de SUBDERE. Asignación 2026 (proyecto): M$ 71.387.942. En el **proyecto 2027 el umbral sube a 3.000 UTM** ("Los proyectos de costo total inferior a 3.000 UTM quedarán exentos del informe").
- **Doble chequeo empírico** (`item3_pmu_aprobados.py`): 86 proyectos PMU aprobados en T1+T2 2026; mediana **156,0 MM CLP**, p90 168,1 MM; **84 de 86 bajo 2.500 UTM** (2.500 × UTM dic-2025 69.542 = 173.855.000 CLP) y **36 de 86 entre 160 y 173,86 MM**, apiñados justo bajo el umbral (el mayor bajo el umbral: 173.739.780). Solo 2 lo superan (273,96 MM y 626,96 MM, presumiblemente con RS). El manual 2020 decía "preferentemente proyectos menores a $60 millones": **obsoleto** (85 de 86 lo superan).
- **Mantención y aporte:** el manual PMU exige "Compromiso municipal para gastos de operación y mantención" y "Acuerdo del Concejo Municipal: cuando se comprometan recursos propios". Sin aporte mínimo.
- **Cómo entra al código:** PMU → `tope: { v: 2500, unidad: "UTM (dic. año anterior; 173.855.000 CLP para 2026)", fuente: "Ley de Presupuestos 2026, 05-05-03 glosa 05 (proyecto DIPRES); 3.000 UTM en el proyecto 2027", conf: "B" }`; `monto_tipico_clp: 156e6`; `exige` + "compromiso municipal de operación y mantención"; `demora_meses`: CORE decide al 30-mar, municipio postula en ≤ 4 meses → `{ lo: 4, c: 6, hi: 9 }` está bien.
- **Riesgos:** leí el **proyecto** de ley 2026, no la Ley 21.796 publicada (el XML de BCN devolvió `401 API con autenticación mediante API-KEY` en el segundo intento); la glosa suele pasar sin cambios, pero queda en B. La Guía Operativa vigente no se encontró.

#### 2c. Programa de Espacios Públicos (MINVU)

| Opción | URL exacta | Quién publica | Formato | Fecha | Acceso |
|---|---|---|---|---|---|
| Res. Ex. 1323 del 30-05-2025, Llamado Regular 2025-2026 (fuente primaria, con Anexo N° 1 de aportes) | https://seremirm.minvu.gob.cl/wp-content/uploads/2025/06/Res_Ex_1323_30052025_Llamado_Regular_2025_comp.pdf | SEREMI MINVU RM | PDF 73 p., 5,39 MB | 30-05-2025 | Libre |
| DS 27/2025 V. y U. que modifica el DS 312/2006 (DO 08-04-2026) | https://www.diariooficial.interior.gob.cl/publicaciones/2026/04/08/44419/01/2792214.pdf · BCN https://www.bcn.cl/leychile/navegar?idNorma=1223570 | MINVU / Diario Oficial | PDF 3 p. | 08-04-2026 | Libre |
| Llamado 2026-2027 | — | — | — | — | **[no encontrado]**: la API de medios de seremirm.minvu.gob.cl (`/wp-json/wp/v2/media?search=...`) no trae llamado EP 2026; la Res. 1323 sigue siendo la última publicada en la RM |

- **Prueba:** `curl` 2026-12-06 01:31 −03 → `200 5386272`; `pdftotext -layout` → 4.428 líneas; tabla del Anexo N° 1 en líneas 1700-1768.
- **Reglas vigentes (Res. 1323/2025, literal):** "El proyecto deberá corresponder a una obra terminada y operable, cuyo costo sectorial, incluido el diseño, no podrá exceder de 30.000 U.F. ni ser inferior a 3.000 U.F. El valor de la U.F. a considerar, será la de la fecha de la presente Resolución" (UF 30-05-2025 = 39.186,92 → 117,6 a 1.175,6 MM CLP). "los proyectos deberán concursar directamente a la etapa de Diseño, la que será financiada en su totalidad por el presupuesto sectorial del MINVU"; "podrán postular en forma directa a la etapa de Ejecución, proyectos con diseño terminado, cuyo monto no supere las 6.000 UF" (235,1 MM CLP). Estándar "4 a 5,5 UF/m2", "superficie promedio de 7.000 m2". "En el costo de las obras no se incluirán los gastos de su mantención." Mantención: "se sugiere que el Concejo Municipal declare el compromiso de asumir la mantención y operación […]. Para efectos de la postulación, no se requiere el cálculo de los gastos de la administración, operación ni mantenimiento sino el compromiso por parte del Municipio." Aportes mínimos "definidos en función de los Ingresos Propios Permanentes (SINIM 2017), y el número de habitantes por comuna (Censo 2017)". Calendario 2025: cierre de postulación 27-jun-2025 13:00, observaciones hasta 4-ago-2025.
- **DS 27/2025 (cambio de foco):** el programa pasa a financiar "espacios públicos que contribuyan a incrementar la vitalidad en áreas centrales de entidades urbanas del país que presentan deterioro"; nuevos criterios de priorización (art. 7°): "Focalización Socioeconómica de la comuna beneficiada. Deterioro funcional. Deterioro físico. Participación Ciudadana. Localización patrimonial. Pertenencia a Plan de Inversiones de Obras Urbanas."
- **Tabla completa del aporte municipal mínimo, RM (Anexo N° 1, Res. 1323/2025), en %:**

  | CUT | Comuna | % | CUT | Comuna | % | CUT | Comuna | % |
  |---|---|---|---|---|---|---|---|---|
  | 13101 | Santiago | 5 | 13119 | Maipú | 1 | 13302 | Lampa | 3 |
  | 13102 | Cerrillos | 3 | 13120 | Ñuñoa | 3 | 13303 | Tiltil | 2 |
  | 13103 | Cerro Navia | 0 | 13121 | Pedro Aguirre Cerda | 0 | 13401 | San Bernardo | 1 |
  | 13104 | Conchalí | 1 | 13122 | Peñalolén | 2 | 13402 | Buin | 2 |
  | 13105 | El Bosque | 0 | 13123 | Providencia | 11 | 13403 | Calera de Tango | 3 |
  | 13106 | Estación Central | 2 | 13124 | Pudahuel | 2 | 13404 | Paine | 1 |
  | 13107 | Huechuraba | 6 | 13125 | Quilicura | 3 | 13501 | Melipilla | 1 |
  | 13108 | Independencia | 2 | 13126 | Quinta Normal | 1 | 13502 | Alhué | 5 |
  | 13109 | La Cisterna | 2 | 13127 | Recoleta | 2 | 13503 | Curacaví | 1 |
  | 13110 | La Florida | 1 | 13128 | Renca | 2 | 13504 | María Pinto | 2 |
  | 13111 | La Granja | 0 | 13129 | San Joaquín | 2 | 13505 | San Pedro | 1 |
  | 13112 | La Pintana | 0 | 13130 | San Miguel | 2 | 13601 | Talagante | 1 |
  | 13113 | La Reina | 4 | 13131 | San Ramón | 0 | 13602 | El Monte | 1 |
  | 13114 | Las Condes | 10 | 13132 | Vitacura | 13 | 13603 | Isla de Maipo | 1 |
  | 13115 | Lo Barnechea | 12 | 13201 | Puente Alto | 0 | 13604 | Padre Hurtado | 1 |
  | 13116 | Lo Espejo | 0 | 13202 | Pirque | 3 | 13605 | Peñaflor | 1 |
  | 13117 | Lo Prado | 0 | 13203 | San José de Maipo | 3 | | | |
  | 13118 | Macul | 2 | 13301 | Colina | 3 | | | |

  (52 comunas. CUT asignados por nombre y verificados contra `id_legal` de la lista de municipios RM de SINIM.)

  Listo para pegar en `parametros.json`:
  ```json
  "aporte_min_espacio_publico_pct": {"13101":5,"13102":3,"13103":0,"13104":1,"13105":0,"13106":2,"13107":6,"13108":2,"13109":2,"13110":1,"13111":0,"13112":0,"13113":4,"13114":10,"13115":12,"13116":0,"13117":0,"13118":2,"13119":1,"13120":3,"13121":0,"13122":2,"13123":11,"13124":2,"13125":3,"13126":1,"13127":2,"13128":2,"13129":2,"13130":2,"13131":0,"13132":13,"13201":0,"13202":3,"13203":3,"13301":3,"13302":3,"13303":2,"13401":1,"13402":2,"13403":3,"13404":1,"13501":1,"13502":5,"13503":1,"13504":2,"13505":1,"13601":1,"13602":1,"13603":1,"13604":1,"13605":1}
  ```
- **Confianza:** A (transcrito de la resolución; los tres valores que ya estaban, 5/11/0, coinciden).
- **Cómo entra al código:** `parametros.json` → `aporte_min_espacio_publico_pct` (arriba), `aporte_nota: "Res. Ex. 1323/2025 SEREMI MINVU RM, Anexo N° 1 (52 comunas)"`; `fondos.json` EP → `aporte_municipal_min.por_cut` = tabla/100, `resto: null` se elimina; `tope: { lo: 3000, hi: 30000, unidad: "UF costo sectorial incl. diseño (UF 30-05-2025)", conf: "A" }`; agregar `tope_ejecucion_directa_uf: 6000`; `exige` + "compromiso del concejo de mantención y operación", "área central de entidad urbana con deterioro (DS 27/2025)".
- **Riesgos:** si MINVU abre un llamado 2026-2027 con el DS 27/2025, la tabla de aportes puede cambiar (hoy está calculada con SINIM 2017 y Censo 2017).

### 3. Probabilidad de adjudicación

- **Para qué lo usa la tubería:** `fondos.json` → `fondos[].p_adjudicacion` (FRIL 0,5; PMU 0,5; EP 0,4; FNDR 0,3; todos S).
- **Estado hoy:** S.
- **Fuentes probadas:**

  | Opción | URL exacta | Quién publica | Qué trae | Acceso | Resultado |
  |---|---|---|---|---|---|
  | DS 27/2025 V. y U., considerandos c) y d) | https://www.diariooficial.interior.gob.cl/publicaciones/2026/04/08/44419/01/2792214.pdf | MINVU | tasa nacional de EP | Libre | **dato útil** |
  | Informes Art. 14 a) PMU 2026 | (URL en 2b) | SUBDERE | solo aprobados (86 proyectos, 4 en la RM) | Libre | sin postulados → no da tasa |
  | SINIM RPMU11 (PMU egresos) 2023-2025 | (ítem 1) | SUBDERE | monto PMU por comuna y año | Libre | proxy de "recibe algún PMU" |
  | SUBDERE en Línea | https://www.subdereenlinea.gov.cl/ | SUBDERE | estado de cada postulación | **login** | no probado |
  | BIP del MDSF (BIDAT) "Iniciativas de inversión del BIP, por años, al 30-11-2026" y "Historial RATE 2019-2025" | https://bidat.gob.cl/details/ficha/dataset/registro-de-proyectos-de-inversion · https://bidat.gob.cl/details/ficha/dataset/historial-rate-de-iniciativas-de-inversion-ingresadas-al-sni-por-ano-presupuestario-2019-2025 | MDSF | todas las IDI con RATE (RS/FI/OT), región, comuna, fuente | Libre, pero la descarga es un POST con token CSRF que arma un zip (`/details/recursos/init-descarga`); `inversiones_2025.csv` pesa 42.560.568 bytes | **[no descargado]** por falta de tiempo: la URL relativa `/dataset/.../download/inversiones_2025.csv` da 404 en bidat.gob.cl |
  | datos.gob.cl (CKAN) | `https://datos.gob.cl/api/3/action/package_search?q=FRIL` | varios | — | Libre | 3 resultados, ninguno RM ni reciente (FRIL O'Higgins 2012) |

- **Prueba realizada:** `python3 -I anexos/datos/pruebas/C/item3_pmu_aprobados.py f1.txt f2.txt sinim_rm.csv` (2026-12-06 01:33 −03). Resultado:
  ```
  filas PMU aprobadas (T1+T2 2026): 86 | monto mediana 155964745.5 p90 168055066 max 626955644
  en RM: 4  (Lo Espejo 167.917.925; Colina 36.733.277; San Joaquín 168.550.530, repetido en T1 y T2)
  2023: comunas GS con PMU>0: 31/34 | mediana M$ 372590 | total MM$ 19369
  2024: comunas GS con PMU>0: 31/34 | mediana M$ 682837 | total MM$ 20911
  2025: comunas GS con PMU>0: 32/34 | mediana M$ 333855 | total MM$ 11479
  comunas GS por nº de años (de 3) con PMU>0: {0: 2, 2: 2, 3: 30}
  ```
- **Valores obtenidos:**
  - **Espacios Públicos (nacional): ≈ 0,40.** DS 27/2025, considerando c): "pese a haberse financiado más de 300 proyectos en este periodo (aproximadamente 17 por año), existe una brecha del 60% de iniciativas que no logran financiamiento". Considerando d): "durante el periodo 2022-2025, el Programa de Espacios Públicos alcanzó financiamiento para 289 iniciativas en fases de diseño y ejecución, solamente 172 alcanzaron a solicitar los recursos autorizados" (172/289 = 0,60 de los seleccionados llegan a pedir recursos). Probabilidad de que un proyecto postulado termine con obra financiada ≈ 0,40 × 0,60 ≈ **0,24** si se exige llegar a ejecución. Confianza **B** (cifra oficial nacional, no por comuna).
  - **PMU:** no hay tasa postulados/aprobados pública sin login. Proxy: 30 de 34 comunas del Gran Santiago registraron egresos PMU los 3 años 2023-2025 (Santiago, La Pintana sí; **Providencia 0 en 2024**). La probabilidad de que la comuna obtenga **algún** PMU al año es ≈ 0,9; no es la probabilidad de un proyecto dado. Confianza C.
  - **FRIL:** para las 34 comunas del Gran Santiago, **0** en la convocatoria 2026 (excluidas, ítem 2a). Para las 18 rurales, el CORE asignó un marco de $1.000 MM por comuna: la "adjudicación" depende de admisibilidad, no de un concurso. Confianza A (regla), sin tasa.
- **Cómo entra al código:** EP → `p_adjudicacion: { v: 0.4, fuente: "DS 27/2025 V. y U. consid. c): brecha del 60 % sin financiamiento (nacional)", conf: "B" }` y nota "0,24 si se exige llegar a ejecución (consid. d)"; FRIL → `p_adjudicacion_por_cut`: 0 para comunas urbanas; PMU → mantener 0,5 como S, con nota del proxy C. Paso siguiente (para Jean o una persona): bajar `inversiones_2025.csv` del BIDAT desde el navegador y contar RATE "RS" vs. total por comuna y fuente (FNDR) para el FNDR > 5.000 UTM.
- **Riesgos:** la tasa de EP es nacional; la RM tiene más competencia; el proxy PMU confunde "recibió" con "postuló".

### 4. Regla R19 (5.000 UTM)

- **Para qué lo usa la tubería:** `reglas.yaml` → R19 (`fuente: NIP 2026, "exención 5.000 UTM", url: https://sni.gob.cl/, texto: null`, confianza `verificar`); `fondos.json` → FRIL y PMU `tope`; MILP (binaria `e_p` por proyecto, §8.4).
- **Estado hoy:** verificar. **Con esta lectura: verificada para el SNI y el FRIL; para el PMU el umbral es otro (2.500 UTM).**
- **Fuentes:**

  | Opción | URL exacta | Quién publica | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|
  | NIP 2026 (anexo del Of. Ord. N° 1 conjunto MH-MDSF del 30-01-2026) | https://sni.gob.cl/wp-content/uploads/NIP_2026.pdf | MDSF / DIPRES | PDF 76 p. (texto) | 03-02-2026 | Libre |
  | Of. Ord. N° 1 del 30-01-2026 que establece las NIP 2026 | https://sni.gob.cl/wp-content/uploads/Ord_No1_MINHAC_MDSF_NIP_2026.pdf | MH + MDSF | PDF escaneado 14 p. (OCR con tesseract) | 02-02-2026 | Libre |
  | Instructivo de exención 5.000 UTM (2025 en adelante) | https://sni.gob.cl/wp-content/uploads/instructivo_exencion_5k_UTM_a_2025.pdf | MDSF | PDF 5 p. | 06-01-2025 | Libre |
  | Instructivo de proporcionalidad SNI 2025 | https://sni.gob.cl/wp-content/uploads/Instructivo_proporcionalidad_SNI_2025-1.pdf | MDSF | PDF 24 p. | 30-01-2025 | Libre |
  | Oficio N° 12 conjunto, ajustes NIP 2026 (24-09-2026) | https://sni.gob.cl/wp-content/uploads/Oficio-12-conjunto-ajustes-NIP-2026.pdf | MH + MDSF | PDF escaneado 4 p. (OCR) | sep-2026 | Libre; **no toca la exención** (solo arrastre, hitos de control, conservaciones de emergencia) |

- **Prueba:** los PDF se encontraron con la API de WordPress del SNI: `curl 'https://sni.gob.cl/wp-json/wp/v2/media?search=NIP%202026'` (y `search=exencion`, `search=proporcionalidad`); descargas 2026-12-06 01:28 −03 (`NIP_2026.pdf 200 1675401`, `Oficio-12… 200 394632`, `Ord_No1… 200 3319546`). `https://sni.gob.cl/normas-procedimientos` da 404.
- **Texto literal:**
  - NIP 2026, §2.1.2: "el principio de proporcionalidad en la postulación de proyectos al SNI se plasmará en cuatro niveles incrementales […] **1. Nivel 0: Exención de la evaluación ex ante para proyectos con costo menor a 5.000 UTM.**"
  - Of. Ord. N° 1/2026 (OCR), 2.2.1: deben contar con informe del MDSF "Todas las iniciativas de inversión del sector público imputables al Subtítulo 31 […] a excepción de las glosas específicas contenidas en la ley de presupuestos vigente y de las exenciones aplicables a proyectos cuyo costo total de ejecución no supere las 5.000 Unidades Tributarias Mensuales (UTM), valorizadas a diciembre de 2025, de acuerdo con el instructivo de proporcionalidad". 2.2.2: también "Los proyectos de municipalidades que se financien con aportes específicos del gobierno central, a través de transferencias de capital (Subtítulo 33), cuando éstos correspondan a más del 50% del costo".
  - Instructivo exención: "aplican para la exención de la evaluación ex ante dentro del Sistema Nacional de Inversiones (SNI) a los proyectos postulados a la etapa de Ejecución, cuyo monto total no supere las 5.000 Unidades Tributarias Mensuales (UTM) al momento de su postulación" (nota 2: "Valorizadas a diciembre del año calendario anterior"). No pueden acogerse: proyectos por tramos o etapas, los que requieren EIA/DIA, aprobación del CMN o del SEIM (Ley 20.958) no tramitadas, o gestiones previas de terreno. Requiere descriptor BIP "Proyecto menor a 5.000 UTM" y carta + estudio preinversional simplificado. Si por licitación o modificación supera 5.000 UTM, "deberá someterse a evaluación ex ante".
- **¿Aplica a PMU y FRIL?** No por la NIP: ambos son transferencias del subtítulo 33 a municipios y se rigen por **su glosa** (la excepción "glosas específicas" del Of. N° 1):
  - FRIL RM: la glosa/instructivo fija ≤ 5.000 UTM al 1-ene sin informe MDSF (texto en 2a). **Aplica 5.000 UTM.**
  - PMU: glosa 05: exentos del informe MDSF bajo **2.500 UTM** (3.000 en el proyecto 2027). Sobre eso necesita RS.
- **Valor:** umbral NIP 2026 = 5.000 × UTM dic-2025 (69.542, SII) = **347.710.000 CLP**; FRIL RM usa la UTM de enero 2026 → 348.755.000 CLP; PMU = 2.500 × 69.542 = **173.855.000 CLP**.
- **Frase para `fuente.buscar`** (texto de `NIP_2026.pdf`, extraíble con pdftotext): `"Nivel 0: Exención de la evaluación ex ante para proyectos con costo menor a 5.000 UTM"`. Para PMU (nueva regla o variante R19b): `"Los proyectos de costo total inferior a 2.500 UTM quedarán exentos del informe"` (DIPRES 386795). Para FRIL: `"deberán considerar un monto igual o inferior a 5000 U.T.M., cada uno"`.
- **Cómo entra al código:** R19 → `fuente: { norma: "NIP 2026 (Of. Ord. N°1 MH-MDSF 30-01-2026)", articulo: "2.1.2 Nivel 0", url: "https://sni.gob.cl/wp-content/uploads/NIP_2026.pdf", texto: "nip2026", buscar: "Nivel 0: Exención de la evaluación ex ante para proyectos con costo menor a 5.000 UTM" }`, confianza `verificada`; agregar `"nip2026"` a `EXTRACT`/`texto()` de `compilar_reglas.py` (hoy no lee PDF). Umbral por fondo: `umbral_rs_utm`: FRIL 5000, PMU 2500, EP: ejecución directa ≤ 6.000 UF (conservación).
- **Riesgos:** la exención se formaliza cada año por oficio conjunto ("Si en un determinado año presupuestario no se formaliza la exención […] quedan sin efecto", instructivo de proporcionalidad, nota 3); el Of. N° 1 y el N° 12 son escaneos (OCR, revisar a ojo antes de citar textual en la demo).

### 5. UTM del mes

- **Para qué lo usa la tubería:** `precios.json` → `UTM_clp` (hoy `v: 69760`, conf S, "verificar el mes"); tope de 5.000 UTM de FRIL/PMU en `fondos.json` → `tope`; regla R19; umbral de 500 UTM del art. 65 j) (ítem 6, nuevo).
- **Estado hoy:** S (69.760 no coincide con ningún mes de 2026; el más cercano es enero 2026 = 69.751).
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | SII, tabla anual UTM-UTA-IPC (oficial) | https://www.sii.cl/valores_y_fechas/utm/utm2026.htm | Servicio de Impuestos Internos | uso público | nacional | HTML | mensual (dic-2026 ya publicado) | Libre |
  | mindicador.cl (API no oficial, replica BCCh/SII) | https://mindicador.cl/api/utm/2026 (año) y `https://mindicador.cl/api/utm/dd-mm-aaaa` (día) | mindicador.cl (privado) | sin licencia declarada | nacional | JSON | mensual | Libre, sin clave |
  | Banco Central (BDE / API SIETE) | https://si3.bcentral.cl/siete | BCCh | — | nacional | JSON | — | requiere registro de usuario: **[no probado]** |

- **Prueba realizada** (2026-12-06 01:20 −03): `anexos/datos/pruebas/C/item5_utm.sh <dir>` → `mindicador 200 747` bytes y `sii 200 8071` bytes. Las dos fuentes coinciden mes a mes:

  | Mes 2026 | UTM (CLP) | 5.000 UTM (CLP) | 500 UTM (CLP) |
  |---|---|---|---|
  | Enero | 69.751 | 348.755.000 | 34.875.500 |
  | Abril | 69.889 | 349.445.000 | 34.944.500 |
  | Junio | 71.506 | 357.530.000 | 35.753.000 |
  | Septiembre | 71.721 | 358.605.000 | 35.860.500 |
  | Noviembre | 72.440 | 362.200.000 | 36.220.000 |
  | **Diciembre** | **72.802** | **364.010.000** | **36.401.000** |

  Texto SII (extracto): "Noviembre 72.440 869.280 Diciembre 72.802 873.624". UF de hoy (mindicador, `https://mindicador.cl/api/uf/06-12-2026`): 41.481,24 CLP (útil para el tope en UF de Espacios Públicos).
- **Cómo se lee:** `curl -s https://mindicador.cl/api/utm/2026 | jq '.serie[] | select(.fecha|startswith("2026-12")) | .valor'` → `72802`.
- **Valor obtenido:** UTM diciembre 2026 = **72.802 CLP**; 5.000 UTM = **364.010.000 CLP** (≈ 364,0 MM$). Confianza **A** (SII, confirmado por mindicador).
- **Cómo entra al código:** `precios.json` → `UTM_clp: { v: 72802, fuente: "SII utm2026.htm, diciembre 2026 (= mindicador.cl)", conf: "A" }`. Mejor aún: guardar el mes (`"mes": "2026-12"`) y recalcular en cada corrida con la API de mindicador, con el SII como respaldo.
- **Riesgos y límites:** la UTM cambia cada mes (+4,4 % en 2026): los topes en UTM de FRIL/PMU se evalúan con la UTM del mes de postulación o del decreto; mindicador no es oficial (sin SLA).

### 6. Reglas R16 y R21 (Ley 18.695)

- **Para qué lo usa la tubería:** `reglas.yaml` → R16 (`fuente: Ley 18.695, 63 f) y 65`, `texto: null`, confianza `interpretada`, llave `K_PERMISO_BNUP`) y R21 (`65 j)`, `K_CONCEJO_2_3`).
- **Estado hoy:** interpretada, sin texto. **Con esta lectura: verificada** (las dos letras existen y dicen lo que la regla supone; R16 conviene citar art. 36 y 65 k además de 63 f).
- **Fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | BCN LeyChile, DFL 1/2006 (texto refundido Ley 18.695), XML | https://www.leychile.cl/Consulta/obtxml?opt=7&idNorma=251693 | Biblioteca del Congreso Nacional | uso libre con cita | nacional | XML (354.663 bytes) | `fechaVersion="2026-08-12"` | Libre |
  | Misma norma, vista web | https://www.bcn.cl/leychile/navegar?idNorma=251693 | BCN | — | — | HTML | — | Libre |

- **Prueba realizada** (2026-12-06 01:23 −03): `curl -o l18695.xml 'https://www.leychile.cl/Consulta/obtxml?opt=7&idNorma=251693'` → `200 354663 text/xml`; `python3 -I anexos/datos/pruebas/C/item6_bcn_articulos.py l18695.xml 5 36 57 63 65 83 106` extrae los artículos (versión de la norma 2026-08-12; art. 36 sin cambios desde 2006-07-26; art. 63 versión 2026-08-12; art. 65 versión 2026-02-16).
- **Texto literal vigente:**
  - **Art. 36** (versión 2006-07-26): "Los bienes municipales o nacionales de uso público, incluido su subsuelo, que administre la municipalidad, podrán ser objeto de concesiones y permisos. Los permisos serán esencialmente precarios y podrán ser modificados o dejados sin efecto, sin derecho a indemnización."
  - **Art. 63 f)** (versión 2026-08-12): "El alcalde tendrá las siguientes atribuciones: […] f) Administrar los bienes municipales y nacionales de uso público de la comuna que correspondan en conformidad a esta ley; g) Otorgar, renovar y poner término a permisos municipales;"
  - **Art. 5 c)** (atribución esencial): "Administrar los bienes municipales y nacionales de uso público, incluido su subsuelo, existentes en la comuna, salvo que, en atención a su naturaleza o fines y de conformidad a la ley, la administración de estos últimos corresponda a otros órganos de la Administración del Estado."
  - **Art. 65** (versión 2026-02-16), letras que exigen acuerdo del concejo pertinentes: "a) Aprobar el plan comunal de desarrollo y el presupuesto municipal, y sus modificaciones, […] los programas de inversión correspondientes y las políticas […] de concesiones, permisos y licitaciones;" · "d) Establecer derechos por los servicios municipales y por los permisos y concesiones;" · "f) […] arrendar por un plazo superior a cuatro años […] bienes inmuebles municipales" · "**j) Suscribir los convenios de programación a que se refieren los artículos 8º bis y 8º ter y celebrar los convenios y contratos que involucren montos iguales o superiores al equivalente a 500 unidades tributarias mensuales, y que requerirán el acuerdo de la mayoría absoluta del concejo; no obstante, aquellos que comprometan al municipio por un plazo que exceda el período alcaldicio, requerirán el acuerdo de los dos tercios de dicho concejo.**" · "**k) Otorgar concesiones municipales, renovarlas y ponerles término.**" · "b) Aprobar […] el plan de inversiones en infraestructura de movilidad y espacio público".
- **Frases propuestas para `fuente.buscar`** (el compilador normaliza espacios con `_norm`, así que los saltos de línea de BCN no importan):
  - R21: `buscar: "aquellos que comprometan al municipio por un plazo que exceda el período alcaldicio, requerirán el acuerdo de los dos tercios de dicho concejo"` (ojo: "período" con tilde).
  - R16: `buscar: "podrán ser objeto de concesiones y permisos"` (art. 36) y, si se admite una segunda, `"Otorgar concesiones municipales, renovarlas y ponerles término"` (art. 65 k).
  - Nuevo (R21 bis o parte de R19): `buscar: "involucren montos iguales o superiores al equivalente a 500 unidades tributarias mensuales"`: todo contrato o convenio municipal ≥ 500 UTM (36,4 MM$ en dic-2026) necesita mayoría absoluta del concejo, aunque no cruce el periodo.
- **Cómo entra al código:** R16 → `fuente: { norma: "DFL 1/2006 (Ley 18.695)", articulo: "36, 63 f) y 65 k)", url: "https://www.bcn.cl/leychile/navegar?idNorma=251693", texto: "ley18695", buscar: "podrán ser objeto de concesiones y permisos" }`, confianza `verificada`; R21 → `articulo: "65 j)"`, `buscar` de arriba, `verificada`. `compilar_reglas.py` no tiene hoy texto local de la 18.695 (`EXTRACT` solo trae oguc, lguc, monumentos): agregar `"ley18695"` apuntando al XML de `obtxml?opt=7&idNorma=251693` (o a una caché Croma de la norma 251693). Mensaje R16 corregido: "Un tercero que ocupa BNUP necesita permiso (precario, lo otorga el alcalde, art. 63 g) o concesión (acuerdo del concejo, art. 65 k); los BNUP pueden ser objeto de concesiones y permisos (art. 36)".
- **Riesgos y límites:** el art. 65 se modificó el 2026-02-16 y el 63 el 2026-08-12 (cambios de seguridad pública, no tocan j, k ni f); volver a bajar el XML antes de cada demo y comparar `fechaVersion`.

### 7. Periodo alcaldicio

- **Para qué lo usa la tubería:** regla R21 (`aplica_si: "ctx.anio > ctx.fin_periodo"`), `hitos.json` (fin del periodo alcaldicio, hoy "2028, Servel").
- **Estado hoy:** C (año sin fecha exacta).
- **Fuentes y doble chequeo:**

  | Opción | URL exacta | Quién publica | Qué dice | Acceso |
  |---|---|---|---|---|
  | Ley 18.695 art. 57, 83 y 106 (texto vigente, XML del ítem 6) | https://www.leychile.cl/Consulta/obtxml?opt=7&idNorma=251693 | BCN | Art. 57: "Su mandato durará cuatro años y podrá ser reelegido." Art. 83: "El concejo se instalará el día seis de diciembre del año de la elección respectiva […] En todo caso, el período de los cargos de alcalde y de concejal se computará siempre a partir de dicha fecha." Art. 106: "Las elecciones municipales se efectuarán cada cuatro años, el último domingo del mes de octubre." | Libre |
  | Calendario electoral publicado tras la elección presidencial de dic-2025 (prensa que cita al Servel) | https://www.emol.com/noticias/Nacional/2025/11/17/1183253/calendario-elecciones-chile-2028-2029.html · https://www.biobiochile.cl/noticias/servicios/toma-nota/2025/12/15/con-un-descanso-de-tres-anos-revisa-cuando-son-y-que-se-votara-en-las-proximas-elecciones.shtml | Emol, BioBioChile | Elecciones regionales y municipales el **29 de octubre de 2028**; primarias 9-jul-2028; segunda vuelta de gobernadores 26-nov-2028 | Libre (leído vía buscador, resumen) |
  | Servel | https://www.servel.cl/ | Servel | **[no verificado]**: la portada (HTTP 200, 270 KB) no menciona 2028; `/calendario-electoral/` da 404. | Libre |

- **Prueba realizada:** extracción de los art. 57, 83, 106 con `item6_bcn_articulos.py` (2026-12-06 01:24 −03); cálculo del último domingo de octubre: 2024 → 2024-10-27, 2028 → **2028-10-29** (coincide con el calendario de prensa).
- **Valor obtenido:** periodo actual **6-dic-2024 a 6-dic-2028** (las elecciones de 2024 fueron el 26-27 de octubre, https://www.cnnchile.com/pais/sellos-especiales-urnas-mesa-revisa-aqui-detalles-elecciones-26-27-octubre/, y por art. 83 el periodo corre desde el 6-dic-2024). Próxima elección municipal: **domingo 29-oct-2028**; asunción: **6-dic-2028**. Hoy (6-dic-2026) es exactamente la mitad del periodo. Confianza **A** para la regla de la ley (art. 83 y 106), **B** para la fecha 29-10-2028 (calculada desde la ley y confirmada por prensa, no leída en servel.cl).
- **Cómo entra al código:** `hitos.json` → hito `fin_periodo_alcaldicio`: `fecha: "2028-12-06"`, `anio: 2028`, `fuente: "Ley 18.695 art. 57, 83 y 106 (BCN, versión 2026-08-12); elección 2028-10-29"`, conf A; `ctx.fin_periodo = 2028` (si R21 compara por año, un compromiso firmado en 2026 que dura más allá del 6-dic-2028 ya cae en 2/3).
- **Riesgos y límites:** una ley puede mover la elección o cambiar su formato (en 2024 se votó en dos días, 26-27 de octubre, no en el "último domingo" solo); revisar servel.cl cuando publique el calendario oficial 2028.

### 8. Datos nuevos

#### 8a. Fondo Común Municipal y aporte al FCM por comuna (nuevo)
- **Para qué serviría:** `comunas.json` → nuevo campo `fcm_recibido_mclp` / `fcm_aportado_mclp`; explica por qué La Pintana invierte con poca disponibilidad propia y sirve para el texto de equidad del visor.
- **Fuente:** SINIM `FCM001` (FCM percibido al 31-dic, fuente TGR) e `IADM39` (monto transferido al FCM), ya incluidos en `item1_sinim.py` (mismo CSV).
- **Valores 2025 (M$):** FCM recibido: Santiago 15.178.179; Providencia 3.542.058; **La Pintana 31.691.927** (60 % de su gasto total). Aporte al FCM: Santiago 45.892.973; **Providencia 69.804.941** (doble chequeo: la cuenta pública 2025 de Providencia dice "M$69.804.940"); La Pintana 1.655.248. Gran Santiago 2025: recibe 577.516 MM$, aporta 519.061 MM$.
- **Confianza:** A.

#### 8b. Gasto en mantención de alumbrado público (nuevo, para `led_calido_fco`)
- **Fuente:** SINIM `IADM93` "Servicios de Mantención de Alumbrado Público" (M$), en el mismo CSV.
- **Valores 2025 (M$):** Santiago 4.379.419; Providencia 360.241; La Pintana 254.565; Gran Santiago 36.323 MM$. Sirve como línea base de OPEX de alumbrado por comuna (comparar con el ahorro LED de `precios.json`); el consumo eléctrico va en otra cuenta (22.05), no buscada aquí.
- **Confianza:** A (dato), C como proxy de costo por luminaria (falta el catastro de luminarias, R13).

#### 8c. Umbral de 500 UTM para contratos municipales (nuevo, regla)
- Ley 18.695 art. 65 j): contratos y convenios "iguales o superiores al equivalente a 500 unidades tributarias mensuales" requieren mayoría absoluta del concejo (36.401.000 CLP con la UTM de dic-2026). Propuesta: llave `K_CONCEJO_MAYORIA` para todo paquete municipal ≥ 500 UTM, aunque no cruce el periodo. Confianza A (ítem 6).

#### 8d. Gobierno de Santiago: Circular 5 Proceso de Inversión 2026 (nuevo, sin leer)
- https://www.gobiernosantiago.cl/wp-content/uploads/2026/10/152-Circular-5-Proceso-de-Inversion-2026-accesible.pdf (descargada, 13 p., 1.647 líneas de texto): debería traer el calendario FNDR 2026-2027 del GORE RM, útil para `fondos.json` → FNDR `demora_meses`. **[no leída]**.

#### 8e. Banco Integrado de Proyectos (BIP) en BIDAT (nuevo, sin descargar)
- https://bidat.gob.cl/details/ficha/dataset/registro-de-proyectos-de-inversion: CSV por año (2019-2027, `inversiones_2025.csv` 42,6 MB; `base_inversiones_19-27.csv` 380,9 MB) con todas las iniciativas del SNI y su RATE. Permitiría la tasa de RS por comuna y fuente (FNDR) y la cartera municipal real en el polígono. La descarga pasa por un formulario con token (hacerla desde el navegador). **[no probado]**.

---

## D. Costos unitarios, tarifas y carbono incorporado (sector 2050)

**Commit de main revisado:** 5af9336 (los archivos de datos y reglas leídos no cambian desde 12e05e9)

Investigación del 6-dic-2026. Pruebas en `anexos/datos/pruebas/D/`; descargas (no confiables) en el scratchpad `datos_descargas/D/`.

### Resumen

| Ítem | Mejor fuente | Prueba | Confianza propuesta | Acción para Jean |
|---|---|---|---|---|
| 1. Mercado Público, precios municipales RM | Descarga masiva mensual de licitaciones y OC (`transparenciachc.blob.core.windows.net/lic-da` y `oc-da`), libre | OK: 34 meses de licitaciones (2.698 líneas RM) + 6 meses de OC | B (resalto, LED, plaza), C (árbol, áreas verdes), S (techo frío, asfalto silencioso: 0 resultados) | Resalto 1,3-2,6 M c/IVA (no 3,3 M) → zona 30 ≈ 10/23/56 mil/ml; LED instalado 420-633 mil c/IVA; plaza 1,1-3,3 UF/m² neto; árbol: 48-60 mil c/IVA por partes (árbol+tutor+plantación) vs 261-317 mil contratado con mantención |
| 2. Tablas oficiales | Res. Ex. 1323/2025 SEREMI MINVU RM (listado SERVIU RM) + Res. Ex. 3711/3803 SERVIU Valparaíso | OK (PDF abiertos, partidas verificadas con grep) | A cifras, B/C tratamiento IVA/GG | Marcar `incluye_gg` y `uf_base`; RM es costo directo en UF 38.900 → recapado c/GG+IVA ≈ 80-97 mil/m² |
| 3. Tarifa BT1 Enel | PDF mensual Enel "Tarifas Suministro 8T_VAD 5T Diciembre 2026" | OK en navegador (curl bloqueado por anti-bot) | A | `actor.privado.clp_kwh` = 237 (lo 237, c 240, hi 256) en vez de 190 |
| 4. Trámite SEC FV (TE4) | DS 57/2019 (LeyChile + DO) y SEC | OK | A | `fv.duracion_obra_meses` 2/3/6 (24 si compra pública); tope 300 kW; nuevo dataset TE4 por comuna |
| 5. Explorador Solar (nuevo) | `solar.minenergia.cl/python-router` (PVSimple) | OK (endpoint no documentado) | B | `fv_kwh_kwp_anio` = 1.400 / 1.500 / 1.730 (Explorador 1.482-1.514 en 4 puntos RM; PVGIS 13-20 % más alto) |
| 6. Carbono incorporado | EPD: NAPA (asfalto), AGA/STI (acero), Signify (LED), GAF/NSF (techo), Svevia (termoplástico), USDA (árbol) | OK (PDF abiertos) | B (asfalto, toldo, LED, techo), C (zona 30, árbol) | Asfalto 3,5/6/7,5; toldo 340/500/900; LED 25/60/90; techo 0,3/1,0/3,1; zona 30 1/3/8; árbol 13/20/45; acero galvanizado 2,48 t/t |
| 7. Precios sociales SNI 2026 | Informe MDSF (PDF) | OK | A | Valores confirmados: TSD 5,5 % (pág. 4), energía BT 124,8 (pág. 19), carbono 71.801 (pág. 17); pesos al 31-12-2025 |
| 8. Otros (nuevo) | DIPRES alumbrado, topes Pav. Participativa, vida útil SERVIU/SII, poda Independencia | OK | A/B | Vida útil veredas 12 años; LED 325.728 ($2018); topes 97.700/m²; poda 93-180 mil; homogeneizar UF/IVA/GG |

Pruebas hechas en parte por tres subagentes (tablas oficiales, SNI+SEC, carbono); los valores clave se verificaron después con `grep` sobre sus extractos (Res. 1323: partidas 2.13, 4.1.11, 7.2; SERVIU V: 17.12, 19.11, 19.12; SNI págs. 4, 17, 19; NAPA 53,7; GAF 1,01; AGA 2,48).

### 1. Mercado Público (ChileCompra): precios unitarios municipales RM

- **Para qué lo usa la tubería:** `catalogo.json` → `capex.v` (lo/c/hi) y `opex_anual` de `arbol_vereda`, `toldo`, `techo_frio`, `zona30`, `asfalto_silencioso`, `led_calido_fco`, `retiro_cables_desuso`, `parking_a_plaza`; hoy B/C/S (ver tabla al final del bloque).
- **Estado hoy:** verificar (doc 14 §17 pide "buscar en Mercado Público").
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | Descarga masiva mensual de **licitaciones** (una fila por oferta y línea; trae `MontoUnitarioOferta`, `CantidadAdjudicada`, `MontoLineaAdjudica`, `Oferta seleccionada`, `ComunaUnidad`, `sector`) | `https://transparenciachc.blob.core.windows.net/lic-da/AAAA-M.zip` (índice: https://datos-abiertos.chilecompra.cl/descargas) | Dirección ChileCompra | datos abiertos [licencia exacta no verificada] | todo Chile, todos los organismos | ZIP con CSV `;` latin-1 (~15-26 MB zip, ~290 MB csv) | mensual, archivos regenerados (Last-Modified 05-12-2026) | **libre** |
  | Descarga masiva mensual de **órdenes de compra** (una fila por ítem; `precioNeto`, `cantidad`, `UnidadMedida`, `EsCompraAgil`, `EsTratoDirecto`, `Codigo_ConvenioMarco`, `CiudadUnidadCompra`) | `https://transparenciachc.blob.core.windows.net/oc-da/AAAA-M.zip` | ChileCompra | idem | todo Chile | ZIP ~85-100 MB, CSV ~700 MB | mensual | **libre** |
  | API OCDS (sin ticket) | `https://api.mercadopublico.cl/APISOCDS/OCDS/listaOCDSAgnoMes/AAAA/MM/<offset>/<limit>` y `…/tender/<código>`, `…/award/<código>` | ChileCompra | OCDS | todo Chile | JSON OCDS 1.2 | en línea | **libre**, pero **sin búsqueda por texto** (lista por mes: mar-2025 = 9.339 procesos) |
  | API Mercado Público clásica | `https://api.mercadopublico.cl/servicios/v1/publico/licitaciones.json?…&ticket=…` (doc: https://api.mercadopublico.cl/modules/api.aspx) | ChileCompra | — | todo Chile | JSON | en línea | **ticket**: se pide en https://api.mercadopublico.cl/modules/Participa.aspx con motivo "Solicitud de ticket", nombre, RUT, **correo** y teléfono (no se pidió); sin ticket responde `{"Codigo":203,"Mensaje":"Ticket no válido."}` |

- **Prueba realizada (6-dic-2026, 01:20-01:45):**
  - `curl -sI` a `lic-da/2025-1.zip` (200, 14.153.038 B), `oc-da/2025-1.zip` (200, 85.454.921 B), `oc-da/2026-6.zip` (200, 99.349.007 B), `lic-da/2026-9.zip` (200, 16.758.897 B).
  - **Licitaciones 2024-01 a 2026-10 (34 meses):** `anexos/datos/pruebas/D/baja_lic.sh <dir> 2024-1 … 2026-10` baja cada zip, lo filtra en streaming con `python3 -I anexos/datos/pruebas/D/filtra_chilecompra.py lic <zip> <salida>` (RM + sector Municipalidades o SERVIU + oferta "Seleccionada" + regex por ítem) y lo borra. Ej.: 2026-9 → 142.635 filas leídas, 35 filas útiles; total **2.698 líneas adjudicadas** (plaza 932, LED 793, áreas verdes 329, toldo 319, asfalto 213, árbol 110, mantención de árbol 85, resalto 79; **techo frío 0, asfalto silencioso 0, retiro de cables 0**).
  - **Órdenes de compra** (2024-11, 2025-3, 2025-9, 2025-11, 2026-3, 2026-6): `anexos/datos/pruebas/D/baja_oc.sh` + mismo filtro modo `oc` (ej. 2026-3: 416.331 filas, 481 útiles). Lectura: `python3 -I anexos/datos/pruebas/D/analiza_lic.py <dir> <ítem> [regex]` y `analiza_oc.py`.
  - **Aviso de cuota:** descomprimir un CSV de OC (700 MB) llenó la cuota de /tmp; por eso todo se filtra sin descomprimir a disco.
- **Cómo se lee (Santiago 13101 y Gran Santiago):**
  ```python
  import duckdb  # sobre los f_*.csv ya filtrados (UTF-8)
  duckdb.sql("""SELECT CodigoExterno, FechaAdjudicacion, NombreOrganismo, ComunaUnidad, CantidadAdjudicada, UnidadMedida,
                       MontoUnitarioOferta, MontoLineaAdjudica, "Descripcion linea Adquisicion"
                FROM read_csv('f_*.csv', all_varchar=true)
                WHERE _items LIKE '%resalto%' AND ComunaUnidad='Santiago'""")   # quitar el filtro de comuna para Gran Santiago
  ```
  Ojo: `ComunaUnidad` es la dirección de la unidad compradora (hay municipios de otras regiones con unidad en Santiago o Las Condes: filtrar también por `NombreOrganismo`).
- **Valor obtenido (montos de oferta adjudicada, en general netos sin IVA; × 1,19 para comparar con el catálogo, que trae IVA):**

  | Ítem | Código, fecha, comuna | Cantidad | Monto | Precio unitario neto | Catálogo hoy |
  |---|---|---|---|---|---|
  | **Plantación de árbol** | 2723-28-LE26, 18-06-2026, Buin ("Provisión y Plantación de 35 Árboles en Parque O'Higgins") | 35 | 27.300.000 | **780.000/árbol** (parque, ejemplares grandes) | 135-200 mil c/IVA |
  | | 2490-78-LP25, 10-10-2025, Providencia ("Provisión, plantación y mantención 100 Platanus hispanica" / "471 árboles urbanos con mezclas de sustrato") | 100 / 471 | 21.937.500 / 125.394.875 | **219.375 / 266.231 por árbol** (incluye mantención por el plazo del contrato) | |
  | | 2412-30-L124, 30-05-2024, Lo Prado (solo suministro) | 30+26+26 árboles 2,2 m; 82 tutores | — | árbol 20.000-27.000; tutor impregnado 4.000 | |
  | | 2403-103-L124, 07-08-2024, Peñalolén | 100 tutores coligüe | — | tutor 2.665 | |
  | | OC 2407-589-SE25, 11-09-2025, Renca (construcción plaza Los Júbilos, ítem "plantación de árboles") | 6 | 108.000 | **18.000/árbol** (solo plantación) | |
  | | OC 2667-783-SE25, 10-09-2025, Vitacura ("Plantación de 31 ejemplares arbóreos en sustrato técnico") | 31 | 6,758 UTM | 0,218 UTM ≈ **15.200/árbol** a UTM 69.760 (solo plantación) | |
  | **Mantención/poda de árbol** (OPEX) | 584264-57-SE26, 23-03-2026, Independencia (contrato 20-LQ25) | 83 / 135 / 25 | — | poda de formación P1 93.000, P2 180.000; poda de rebaje 104.000-196.000; extracción 65.000-305.000 | OPEX 15-60 mil/año |
  | | 584264-79-SE25, 31-03-2025, Independencia (contrato 56-LQ22) | 2 / 33 | — | poda formación P1 85.000, P2 165.000 | |
  | **Toldo / sombreadero** | 188-172-AG25, 17-03-2025, Corp. municipal La Florida (compra ágil) | 3 | 1.800.000 | toldo vela UV 3,5 × 3,5 m **con tensado e instalación 600.000** | 3,7-9,7 M c/IVA (estructura de acero) |
  | | 2788-303-AG25, 06-03-2025, Paine | 3 | 1.462.500 | toldo proyectante 3,0 × 2,5 m 487.500 | |
  | | 2453-15-R124, 29-02-2024, Quinta Normal | 1 | 3.679.100 | toldo vela (SECPLA) 3.679.100 | |
  | | 2490-1-LE24, 19-02-2024, Providencia ("Provisión e instalación de toldos en Parque Bustamante") | global | 16.799.200 | [cantidad no en datos] | |
  | **Resalto reductor** | 1191688-76-LP24, 03-07-2024, El Bosque ("Construcción 57 reductores de velocidad") | 57 | 62.790.960 | **1.101.596/u** | 3.318.230/u (SERVIU V) |
  | | 2455-175-SE24 (OC de 2455-60-LQ24), 12-03-2025, Quinta Normal ("construcción de 31 reductores de velocidad etapa II") | 31 | 68.719.625 | **2.216.762/u** | |
  | | 2413-34-LE24, 18-06-2024, Lo Prado (tres tipos de resalto, 986 m²) | 986 m² | 40.880.000 | **41.460/m²**; 2413-6-LP25 (19-03-2025): lomillo 55.000/m², lomo de toro 25.000/m², acera continua 38.000/m² | |
  | | Señal de resalto PG-8a/8b instalada: 2453-79-L124 (Quinta Normal, 17-07-2024) | 2+2 | — | 132.000-133.200/señal | señalética ~1.000/ml |
  | **Recapado / bacheo asfáltico** | 2413-15-LP24, 13-03-2024 y 2413-29-LP25, 07-08-2025, Lo Prado | m² | — | bacheo superficial asfáltico **69.500 → 48.000/m²** | recapado 52.515/m² (directo) |
  | | 2933-84-LE24, 26-12-2024, Alhué (bacheo superficial mezcla caliente, 640 m²) | 640 m² | 25.209.600 | **39.390/m²** | |
  | | 2403-33-LQ25, 11-07-2025, Peñalolén (suministro concreto asfáltico Banda IV-A-12) | 1.000 m³ | 141.628.000 | 141.628/m³ material → **5.665/m² para 4 cm** (solo material) | |
  | | Fresado y recarpeteo: 2275-90-LR24 La Pintana (3 líneas, 248-538 M), 2455-73-LQ24 y 2455-120-LQ25 Quinta Normal (119 M y 93 M) | global | — | sin m² en los datos (están en las bases) | |
  | **Luminaria LED instalada** | 1191688-68-LR26, 08-10-2026, El Bosque ("Recambio de 600 puntos existentes de iluminación") | 600 | 318.960.000 | **531.600/u** (632.604 c/IVA) | 310-400 mil c/IVA |
  | | 1191688-110-LR24, 12-09-2024, El Bosque (844 luminarias viales LED con nodo y telegestión 5 años) | 844 | 351.960.706 | **417.015/u** | |
  | | 1191688-3-LP26 y 1191688-4-LP26, 02-04-2026, El Bosque (mejoramiento de tramos, 434 y 404 luminarias) | 434 / 404 | 255.940.129 / 257.842.607 | 589.724 / 638.224 (probablemente con postación) | |
  | | 218-42-CO26, 28-09-2026, San Joaquín (35 luminarias frontis estadio) | 35 | 22.006.625 | 628.761 | |
  | | Solo suministro: 2296-91-LE24 Conchalí LED vial 100 W 154.300; 2407-45-L124 Renca 90 W 123.382; 2674-30-R125 Melipilla Pagoda 60 W 135.500; 3658-162-AG25 Calera de Tango Cronos S250 182.500 | | | 123-183 mil | |
  | **Plaza (construcción/mejoramiento)** | 2434-76-H224, 16-12-2024, Estación Central (Plaza René Schneider, 3.697 m²) | 3.697 m² | 225.707.463 | **61.052/m²** (1,47 UF) | 166-228 mil c/IVA (4-5,5 UF) |
  | | 2793-224-LE24, 18-02-2025, Huechuraba (2 plazas, 1.047,86 m²) | 1.048 m² | 47.801.714 | **45.618/m²** (1,10 UF) | |
  | | 2699-10-LQ25, 24-06-2025, La Reina (Plaza Dragones, 865,07 m²) | 865 m² | 118.459.552 | **136.936/m²** (3,30 UF) | |
  | **Mantención de áreas verdes** | 2373-90-LR24, 24-02-2025, Recoleta (433.149 m²) | 1 mes | 3.598,6 UF/mes | **4.135 CLP/m²·año neto** (4.920 c/IVA) a UF 41.474; OC 2373-26-SE26 (feb-2026) 4.599,67 UF/mes incl. arbolado | 1.625-4.000 |
  | **Techo frío, asfalto silencioso, retiro de cables** | 34 meses de licitaciones + OC: 0 líneas para "techo frío / pintura reflectante / cool roof", 0 para "silencioso / fonoabsorbente"; retiro de cables: 1 OC (2453-216-AG26, Quinta Normal, retiro de cableado en desuso + certificación de fibra, 1.800.000 global) | — | — | **no hay mercado municipal RM** | S |

- **Confianza propuesta:** B para resalto (2 contratos RM con conteo), LED instalado (2 contratos de recambio con conteo), plaza (3 contratos con m²) y mantención de áreas verdes (1 contrato con m², C); C para plantación (pocos y heterogéneos); S se mantiene para techo frío y asfalto silencioso.
- **Cómo entra al código (comparación con `catalogo.json`, todo con IVA):**
  - `zona30.capex`: el resalto municipal RM cuesta **1,3-2,6 M c/IVA** (El Bosque 1,31 M; Quinta Normal 2,64 M), no 3,32 M (SERVIU V con 40 % GG). Recalcular `cp` con resalto 1,31/2,0/2,64 M c/IVA cada 200/100/50 m + demarcación (47.994 × 0,05 m²/ml ≈ 2.400) + señalética (~1.000/ml) → zona 30 ≈ **10.000 / 23.000 / 56.000 CLP/ml** (hoy 18.000 / 36.600 / 70.000). Conf B (precio) / S (separación).
  - `led_calido_fco.capex`: subir a `{lo: 420000, c: 500000, hi: 633000}` c/IVA (El Bosque 2024: 496 mil; 2026: 633 mil; SERVIU V 372-416 mil a UF feb-2025). Conf B.
  - `arbol_vereda.capex`: armado por partes, árbol 2,2 m 20-27 mil + tutor 3-4 mil + plantación 15-18 mil ≈ **40-50 mil neto (48-60 mil c/IVA)** sin sustrato ni riego; contratado con mantención por el plazo del contrato, 261-317 mil c/IVA (Providencia). El rango 135-200 mil queda entre ambos. Propuesta `{lo: 60000, c: 165000, hi: 320000}`, conf C.
  - `arbol_vereda.opex_anual`: una poda de formación cuesta 85-180 mil neto/u (Independencia), compatible con 50.564/año si la poda es cada 2-3 años (S).
  - `parking_a_plaza.capex`: los mejoramientos de plaza adjudicados van de 1,1 a 3,3 UF/m² neto (54-163 mil c/IVA), bajo el estándar 4-5,5 UF/m²; **ojo** que estacionamiento→plaza incluye demolición de pavimento. Propuesta `{lo: 75000, c: 150000, hi: 228000}`, conf B/C.
  - `parking_a_plaza.opex_anual`: Recoleta 4.920 c/IVA respalda el `hi` 4.000 (subir hi a 5.000).
  - `toldo.capex`: los toldos tipo vela con instalación cuestan 0,5-0,7 M c/IVA (no comparables a la estructura de acero de 3,7-9,7 M del SERVIU); agregar una variante "toldo vela" barata (nuevo) con vida útil 3-5 años (S).
- **Riesgos y límites:** muchas líneas son "Global" o "1 Unidad" (el detalle está en las bases PDF, no en los datos); montos netos (supuesto de que la oferta es neta: la mayoría de las descripciones lo dice); las OC traen también contratos de arriendo y eventos (filtrados a mano); se descargaron ~350 MB de licitaciones y ~6 meses de OC (~570 MB), uno a la vez y borrados tras filtrar.


### 2. Tablas oficiales de precios unitarios (doble chequeo)

- **Para qué lo usa la tubería:** `catalogo.json` → `capex`, `opex_anual` y `vida_util` de todas las medidas (fuentes "Listado SERVIU RM 2025, Res. Ex. 1323/2025" y "SERVIU Valparaíso Res. Ex. 3803/2025").
- **Estado hoy:** B/C/S según ítem; la tubería cita los listados pero no dice si traen IVA ni gastos generales.
- **Opciones de fuente (abiertas y verificadas, subagente, 6-dic-2026 01:28-01:34):**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | D1 Res. Ex. 1323 (30-may-2025), Llamado Regular Espacios Públicos 2025-26; anexo "Listado Referencial Precios Unitarios 2025 SERVIU RM" (págs. 42-52, UF ref. $38.900) | https://seremirm.minvu.gob.cl/wp-content/uploads/2025/06/Res_Ex_1323_30052025_Llamado_Regular_2025_comp.pdf | **SEREMI MINVU RM** (el listado es del SERVIU RM) | pública | RM | PDF 73 págs. | may-2025 | libre (HTTP 200, 5.386.272 B) |
  | D2 Res. Ex. 3803 SERVIU Valparaíso (17-abr-2025), Obras Nuevas 2025 | https://serviuvalparaiso.minvu.gob.cl/wp-content/uploads/2025/04/RES.-EX.-N%C2%B0-3803-DE-FECHA-17-04-2025-LISTADO-OBRAS-NUEVAS.pdf | SERVIU Valparaíso | pública | V Región | PDF 6 págs. (solo UF) | abr-2025 | libre (HTTP 200, 1.359.305 B) |
  | D3 Res. Ex. 3711 SERVIU Valparaíso (14-abr-2025), Espacios Públicos 2025 (CLP y UF; trae luminarias y paisajismo) | https://serviuvalparaiso.minvu.gob.cl/wp-content/uploads/2025/04/RES.-EX.-3711-DE-FECHA-14-04-2025-LISTADO-E.E.P.P.pdf | SERVIU Valparaíso | pública | V Región | PDF 7 págs. | abr-2025 | libre (HTTP 200, 1.409.570 B) |
  | D4 Res. Ex. 1.651 MINVU (DO 11-nov-2025), topes Pavimentación Participativa 35° llamado | https://www.diariooficial.interior.gob.cl/publicaciones/2025/11/11/44296/01/2723920.pdf | MINVU | pública | por región | PDF | nov-2025 | libre (HTTP 200, 197.162 B) |
  | D5 DIPRES, evaluación "Programa Recambio de Alumbrado Público" (SubEnergía) | https://www.dipres.gob.cl/597/articles-177362_informe_final.pdf | DIPRES | pública | nacional | PDF | 2018 | libre (HTTP 200, 1.854.135 B) |
  | D6 SERVIU Metropolitano, "Cap. 1 Diseño Estructural de Pavimentos" | https://pavimentacion.metropolitana.minvu.cl/doc/MPALL/mpall3docs/Cap%201%20Diseno%20Estructural%20de%20Pavimentos.pdf | SERVIU RM | pública | RM | PDF | 2019 | libre (HTTP 200, 2.109.663 B) |
  | D7 SII, tabla de vida útil de bienes físicos (tributaria) | https://www.sii.cl/pagina/valores/bienes/tabla_vida_enero.htm | SII | pública | nacional | HTML | Res. SII 43/2002 | libre |
  | ONDAC | https://www.ondac.com | privado | comercial | — | software | — | **pago** (no usado) |

- **Qué declaran los listados:** D2/D3: "Los Precios Unitarios incluyen un 40% por concepto de gastos generales y utilidades" e "incluyen 19% I.V.A." (factor 1,666; UF 28-02-2025 = 38.647,94); columna C.U. = costo directo, P.U. = con todo. D1 (RM): **no dice** IVA ni GG; su instructivo (pág. 68) pide sumar GG 15-30 % y utilidades 5-15 % → los precios RM son **costo directo** (inferido, C).
- **Prueba realizada:** `curl -sSL` de cada PDF (códigos arriba), `pdftotext -layout`, y `python3 -I anexos/datos/pruebas/D/extrae_partidas_oficiales.py <txt> <códigos…>`. Verificación propia de 7 partidas con `grep` sobre los textos extraídos (líneas 59, 81, 468, 797 de `listado.txt`; 301, 354, 355 de `sv3711.txt`): coinciden.
- **Valor obtenido por ítem:**

  | Ítem (modelo) | Partida oficial | Valor | Lectura |
  |---|---|---|---|
  | Plantación árbol (135-200 mil) | D1 4.6.x árbol 15.000-75.210 (Jacarandá 2,0-2,5 m 40.756) + 4.2.3 ahoyadura 9.285 + 4.5.3 tutor 3.894 + 4.3.1 sustrato 30.274/m³ (pág. 47); D3 20.14 Jacarandá+tutor 89.942, 20.9 Liquidámbar+tutor 116.683, 20.3 ahoyadura 102.879/m³ (pág. 6) | RM ≈ 69 mil directo → 83-100 mil con GG → ~119 mil con IVA; V Región ≈ 116-143 mil todo incluido. **Ninguna trae riego inicial** | el `lo` 135 mil cuadra solo sumando riego y reajuste; C |
  | Mantención árbol nuevo (50.564/año) | D1 4.1.11 "MANEJO ARBOLADO NUEVO", n°, **$50.564 = 1,2998 UF** (pág. 46); 4.1.12 manejo existente 63.296 | exacto | la partida **no dice período**: "anual" es supuesto; C |
  | Toldo (3,7-9,7 M) | D1 3.7.4 TS-004 3.699.186 a 3.7.9 CP-TS-006 9.677.321 ("incluyen traslado e instalación", págs. 44-45) | exacto | rango A; los 25 m² por unidad no están en el listado (S) |
  | Techo frío | no hay partida en D1-D3 | — | S |
  | Resalto (3.318.230/u) | D3 17.12 "Resalto vehicular de asfalto con demarcación (L=3,7 m; H=0,75 m)" P.U. **80,0068 UF** (C.U. 48,0233), 3.092.097 CLP a UF feb-2025; 17.11 cojín berlinés 51,878 UF (pág. 5) | 3.318.230 = 80,0068 × 41.474 | B (otra región, incluye IVA y 40 % GG) |
  | Demarcación termoplástica (47.994/m²) | D3 17.1 P.U. 1,1572 UF (44.723 a UF feb-2025); RM 1.8.19 "Restitución demarcaciones" 29.564/m² (pág. 42) | 47.994 = 1,1572 × 41.474 | B |
  | Recapado (52.515/m²) | D1 2.13 y 1.9.19 "Recapado con asfalto modificado e=0,07 m" **1,35 UF = 52.515** (pág. 42); 2.14 recarpeteo sobre asfalto 22.951; 2.12 fresado 10.503; D3 8.4 carpeta e=0,07 P.U. 1,0714 UF (41.409 todo incluido) | exacto, pero RM es costo directo en UF 38.900 | con GG+IVA y UF actual: 52.515 × (41.474/38.900) × 1,2-1,45 × 1,19 ≈ **80-97 mil/m²** |
  | Topes Pavimentación Participativa RM (D4) | repavimentación calles 97.700, pasajes 98.500, aceras 47.400 CLP/m² | topes, no precios | B |
  | Luminaria LED (310-400 mil) | D3 19.11 LED 60 W Pagoda **372.356** (9,6346 UF), 19.12 LED 120 W **415.710** (10,7563 UF), 19.13 LED 180 W 758.704 (pág. 6), todo incluido, sin poste; D1 7.8.4 HAPILED 71 W 582.137 (directo); D5 Cuadro 9: **325.728 por luminaria (moneda 2018)**, promedio de 152.831 luminarias 2015-2018 | a UF 41.474: 400-446 mil | B; el modelo queda bajo |
  | Retiro red aérea (22.797/ml) | D1 7.2 "RETIRO RED AÉREA" ml 22.797 = 0,586 UF (pág. 51) | exacto | A cifra, B en IVA/GG |
  | Plaza (4-5,5 UF/m²) | D1 considerando 7.e (pág. 2) e instructivo (pág. 68): "estándar de calidad … 4 a 5,5 UF/m2", superficie media 7.000 m²; en 2024 (Res. Ex. 451/2024) era 3,8-4,5 UF/m² | exacto | A como estándar de postulación, no costo medido |
  | Mantención áreas verdes | no hay tabla oficial (el informe UC 2016 citado dio HTTP 404) | — | C |
  | Vida útil | D6 pág. 17: veredas "vida útil esperada … 12 años" (cita DS 411/1948 art. 6); D7 (tributaria): caminos 20 años, alumbrado público 10 años | — | A veredas; B uso de SII |

- **Cómo se lee:** `pdftotext -layout Res_Ex_1323_….pdf listado.txt; grep -nE "^ *(2\.13|4\.1\.11|7\.2) " listado.txt`.
- **Confianza propuesta:** ver columna; A para cifras exactas de la tabla, B/C para su tratamiento de IVA y GG.
- **Cómo entra al código:** (1) **homogeneizar**: todos los valores RM están en UF 38.900 y sin GG; los de Valparaíso, con IVA y 40 % GG a UF 41.474. Proponer en `catalogo.json` un campo `incluye_gg` y convertir RM con `× 41.474/38.900 × 1,30 (GG+util) × 1,19 (IVA)` cuando `iva_incluido: true`. Con UF 41.474 sin recargos: recapado 55.990, retiro red aérea 24.304, manejo arbolado 53.908, toldos 3,94-10,32 M. (2) `led_calido_fco.capex` → `{lo: 372000, c: 420000, hi: 530000}` (D3 + Mercado Público §1). (3) `asfalto_silencioso.capex`: base recapado con GG+IVA ~80-97 mil/m² × factor silencioso (S). (4) `vida_util` de acera/plaza: 12 años para pavimento de vereda (A) frente a los 30 actuales (S).
- **Riesgos y límites:** Valparaíso ≠ RM; MOP Vialidad (Volumen 9), REDEVU, PMU/FRIL, RIS e Itemizado MINVU **no** traen precios públicos encontrables [no verificado]; ONDAC es de pago.


### 3. Tarifa BT1 Enel (precio variable para el actor privado)

- **Para qué lo usa la tubería:** `precios.json` → `actor.privado.clp_kwh` (hoy `{v: 190, conf: S}`); valoriza el ahorro de FV y LED para el actor privado (con IVA).
- **Estado hoy:** S (190 CLP/kWh, "verificar").
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | Pliego "Tarifas Suministro Eléctrico 8T_VAD 5T Diciembre de 2026" | https://www.enel.cl/content/dam/enel-cl/es/personas/informacion-de-utilidad/tarifas-y-reglamentos/tarifas/tarifas-reguladas/2026/Enel%20Distribuci%C3%B3n%20Chile%20SA._Tarifas%20Suministro%20El%C3%A9ctrico%208T_%20VAD%205T%20Diciembre%20de%202026.pdf | Enel Distribución Chile S.A. (publicación obligatoria, art. 191 DFL 4/2006) | sin licencia declarada (documento regulatorio público) | comunas de la concesión Enel, una columna por comuna (35 columnas, Cerrillos … Vitacura) | PDF 18 págs., 4,29 MB | vigente desde 01-12-2026; un PDF por mes en la página de tarifas | libre en navegador; **curl recibe la página anti-bot de Imperva** (HTTP 200, 5.996 B HTML) |
  | Índice de PDFs mensuales | https://www.enel.cl/es/clientes/tarifas-y-regulacion/tarifas.html | Enel | — | — | HTML | — | igual (solo navegador) |
  | Base legal del pliego | Decreto 5T/2024 (VAD) y 8T/2026 (precio de nudo promedio), Ministerio de Energía; Res. Ex. CNE 662/2026 y 312/2026 (citados en el encabezado del PDF) | MinEnergía / CNE | pública | nacional | Diario Oficial | 2024-2026 | libre [no abiertos en esta prueba] |
  | Notas de prensa (solo contexto) | p. ej. https://www.reporteminero.cl/noticia/noticias/2026/06/alza-tarifaria-julio-consumo-electricidad-artefactos-invierno-chile (cita ~236 CLP/kWh BT1 Gran Santiago) | prensa | — | — | HTML | jun-2026 | libre; **no usar como fuente** |

- **Prueba realizada (6-dic-2026, 01:20-01:30):** curl al PDF → HTTP 200 pero HTML anti-bot de 5.996 B (no se intentó sortear). Lectura en Chrome (navegación normal): `fetch()` del PDF en la pestaña → HTTP 200, `application/pdf`, 4.294.032 B, 18 páginas. Texto extraído en el navegador (streams FlateDecode + operadores TJ: 474 filas) y encabezados/fila (6) leídos en pantalla. Registro completo y snippet JS en `anexos/datos/pruebas/D/enel_pliego_navegador.md`.
- **Valor obtenido (Santiago, Tarifa BT1, red BT_AA aérea, tramo ETR T1 ≤ 200 kWh/mes promedio del año anterior, con IVA):**

  | Cargo | $ neto | $ con IVA |
  |---|---|---|
  | Cargo fijo mensual ($/mes) | 620,252 | 738,100 |
  | Transporte de electricidad (2) ($/kWh) | 17,218 | 20,489 |
  | Cargo por energía (3) ($/kWh) | 136,169 | 162,041 |
  | Compras de potencia (4) ($/kWh) | 25,078 | 29,843 |
  | Potencia base distribución (5), BT_AA T1 ($/kWh) | 20,925 | 24,901 |
  | Electricidad consumida (6) = (3)+(4)+(5) | 182,1722 | 216,785 |
  | Cargo por servicio público ($/kWh) | 0,911 | impreso 0,000 en la columna "$ IVA" |

  **Precio variable con IVA = (2) + (6) = 237,27 CLP/kWh** (+0,9-1,1 de servicio público). Rango por tipo de red y tramo: BT_AA T6 243,33; BT_SS T1 247,64; BT_SS T6 256,21. Con el cargo fijo, una boleta de 180 kWh = 43.447 CLP → 241,4 CLP/kWh medio. Las columnas de las comunas urbanas son idénticas; difieren Colina (potencia base 45,57 c/IVA), Renca (energía 153,269) y Tiltil (dos columnas).
- **Cómo se lee (para Jean):** no hay API; el valor se toma del PDF mensual. Fórmula: `clp_kwh_privado = Transporte(2)_IVA + ElectricidadConsumida(6)_IVA[red, ETR]`. Ejemplo Santiago 13101: 20,489 + 216,785 = 237,27. Para Gran Santiago (concesión Enel): el mismo valor salvo Colina, Renca y Tiltil. Las comunas o sectores de la RM servidos por otras distribuidoras usan otro pliego [no verificado cuáles]; el PDF de Enel trae 35 columnas de comuna en las págs. 1-2 (Tiltil aparece dos veces).
- **Confianza propuesta:** **A** (pliego oficial vigente, leído y cuadrado: (3)+(4)+(5) = (6) exacto).
- **Cómo entra al código:** `actor.privado.clp_kwh = {v: {lo: 237, c: 240, hi: 256}, fuente: "Enel Distribución, Tarifas Suministro BT1 dic-2026 (Dto. 5T/2024, 8T/2026), Santiago BT_AA T1 = 20,489 + 216,785; hi = BT_SS T6", conf: "A"}`. El 190 actual subestima el ahorro privado en ~25 %.
- **Riesgos y límites:** el pliego cambia cada mes o semestre (julio 2026 subió 3,9-4,2 % según prensa); el ETR depende del consumo del hogar; para FV con net billing la energía **inyectada** no se paga a 237 sino a un precio menor (componente de energía/potencia, art. 149 bis LGSE) [no verificado el valor exacto]: el ahorro por autoconsumo sí vale 237. FET: recargo solo sobre 350 kWh/mes.


### 4. Trámite SEC de FV (TE4, Ley 20.571 / 21.118, DS 57/2019)

- **Para qué lo usa la tubería:** `catalogo.json` → `fv.duracion_obra_meses` (hoy 2, S) y la narrativa de plazos; regla de potencia máxima (300 kW).
- **Estado hoy:** supuesto (duración 2 meses, S).
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | DS 57/2019 Reglamento de generación distribuida para autoconsumo | https://www.bcn.cl/leychile/navegar?idNorma=1149788 (texto en Diario Oficial: https://www.diariooficial.interior.gob.cl/publicaciones/2020/09/24/42763/01/1819801.pdf) | BCN / Diario Oficial | pública | nacional | HTML/PDF 28 págs. | publicado 24-09-2020, versión única vigente desde 06-11-2020 | libre (PDF DO: HTTP 200, 2.094.929 B) |
  | Ley 21.118 (límite 300 kW) | https://www.bcn.cl/leychile/navegar?idNorma=1125560 | BCN | pública | nacional | HTML | 17-11-2018 | libre |
  | Página TE4 de la SEC | https://www.sec.cl/gda/declaracion-te4/ ; formularios SI/SC/NC: https://www.sec.cl/formularios/ ; e-declarador: https://wlhttp.sec.cl/edeclaradorTE4/usuario_declarador.jsp | SEC | — | nacional | HTML/ZIP | formularios del 06-11-2020 | libre (declarar exige instalador autorizado con cuenta) |
  | Norma Técnica Net Billing (BT) | https://www.cne.cl/wp-content/uploads/2020/08/Norma-Técnica-Netbilling-2019.pdf | CNE | pública | nacional | PDF 47 págs. | jun-2019 | libre (HTTP 200, 867.647 B) |
  | Ficha ChileAtiende TE4 | https://www.chileatiende.gob.cl/fichas/48597/1/pdf | SEC/ChileAtiende | — | — | PDF | 19-02-2026 | libre (HTML dio 403) |
  | **Nuevo:** dataset de instalaciones TE4 por comuna | https://datos.gob.cl/dataset/f68a4c2b-605d-44fb-a485-c8a9a09b0e4e/resource/564d9030-c410-4633-b4d7-e67df8ca9d37/download/netbilling.csv | CNE (fuente SEC) | CC-BY | nacional, por instalación con comuna | CSV | datos hasta 28-02-2026 (recurso 01-04-2026) | libre |

- **Prueba realizada (6-dic-2026, 01:28-01:33, subagente):** `curl -sSL` a DO, NT y dataset: HTTP 200. `netbilling.csv`: 2.702.198 B, 39.636 filas, columnas `fecha_ingreso, anio, mes, potencia_kw, tecnologia, region, comuna, orden, fecha_act`; RM 13.558 filas, 134.878 kW (nacional 466.705 kW). Muestra RM: `28/02/2026, 2026, 2, "8,0", Solar Fotovoltaica, RM, San Miguel` · `…"3,72"…Puente Alto` · `…"8,0"…Lo Barnechea`.
- **Valor obtenido (DS 57, días hábiles, art. 5):** respuesta a la Solicitud de Conexión 5-10 días (art. 15 a), 20 días (+10 zonas de baja densidad) si supera capacidad o hay cambio de empalme (art. 15 c); manifestación de conformidad hasta 20 días (art. 19); vigencia para instalar, declarar TE4 y presentar la Notificación de Conexión: **6 meses prorrogable 6** (art. 24), **hasta 24 meses si se compra con fondos públicos** (art. 24 b); conexión: fecha en ≤ 5 días desde la NC y conexión/supervisión dentro de 10 días (art. 29). El TE4 lo hace un instalador eléctrico autorizado (arts. 25-26), sin costo; la SEC responde en ~10 días hábiles (ChileAtiende, B). Límite **300 kW** (Ley 21.118; DS 57 art. 2 a). Aviso SEC: desde 01-01-2026 solo inversores con protección AFCI (Res. Ex. SEC 33.038/2025).
- **Cómo se lee (dataset nuevo):** `duckdb -c "SELECT comuna, count(*) n, sum(replace(potencia_kw,',','.')::DOUBLE) kw FROM read_csv('netbilling.csv', all_varchar=true) WHERE region='RM' GROUP BY 1 ORDER BY kw DESC"`; para Santiago 13101 filtrar `comuna='Santiago'`. Filtrar con la lista de comunas RM: la columna `region='RM'` trae comunas mal asignadas (108 distintas).
- **Confianza propuesta:** A (plazos y límite, DS 57 verificado contra DO); B (10 días de la SEC); A con errores de datos (dataset).
- **Cómo entra al código:** `fv.duracion_obra_meses` = `{lo: 2, c: 3, hi: 6}` (suma de plazos legales ~2-3 meses en caso simple, techo legal 6 meses; 24 meses si es compra pública) con conf B; regla de tope `kwp <= 300` (A). El dataset TE4 sirve como **línea base de FV existente por comuna** (nuevo).
- **Riesgos y límites:** la NT 2019 aún cita el DS 71 (prevalece el DS 57); no se verificó si hay modificación del DS 57 en 2026; el dataset no distingue residencial/municipal y 2026 solo trae ene-feb.


### 5. Explorador Solar (Ministerio de Energía / U. de Chile) — nuevo

- **Para qué lo usa la tubería:** `precios.json` → `energia.fv_kwh_kwp_anio` (hoy `{lo 1510, c 1730, hi 1830}`, PVGIS ERA5, conf B).
- **Estado hoy:** B, con una diferencia anotada en PEDIDOS.md (doc 14 proponía 1.400).
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | Explorador Solar, endpoint interno `python-router` (el que usa la web) | `https://solar.minenergia.cl/python-router/<JSON url-encoded>` con `{"tipo":"PVSimple","datos":{lat,lon,modulo,perdidas,modelo}}`; también `VistaRapida`, `Disponibilidad` | Ministerio de Energía / Depto. Geofísica U. de Chile | no declarada | todo Chile, punto a punto (serie 2004-2016) | JSON | servicio vivo | libre, **no documentado** (sin ticket) |
  | Web | https://solar.minenergia.cl/fotovoltaico | idem | — | — | HTML/PDF de reporte | — | libre |
  | PVGIS v5.3 (JRC) | `https://re.jrc.ec.europa.eu/api/v5_3/PVcalc?lat=..&lon=..&peakpower=1&loss=14&angle=10&aspect=180&raddatabase=PVGIS-ERA5&outputformat=json` | Comisión Europea JRC | uso libre con cita | global (para Chile solo ERA5 o SARAH3; NSRDB ya no se acepta: HTTP 400) | JSON | ERA5 2005-2023 | libre |

- **Prueba realizada (6-dic-2026, 01:28-01:33):** `python3 -I anexos/datos/pruebas/D/explorador_solar.py <dir> lat lon incl` (el cuerpo JSON se copió del request real que hace la web, capturado en Chrome; los primeros intentos con cuerpo incompleto dieron `_serverStatus: error … 'Isc'` y `… 'C0'`). Respuesta: HTTP 200, ~32,7 KB, `_serverStatus: ok`, campos `TA` (kWh/año), `PA` (13 años 2004-2016), `PM` (12 meses), `PH`, `FP` (factor de planta). PVGIS con el mismo punto: HTTP 200, 5.207 B.
- **Valor obtenido (1 kWp, 14 % pérdidas, inversor 96 %, fijo, mirando al norte):**

  | Punto | Incl. | Explorador Solar `TA` (kWh/kWp·año) | PVGIS ERA5 `E_y` |
  |---|---|---|---|
  | Santiago centro (−33,4429; −70,6539) | 10° | **1.483,6** (FP 0,17; años 1.374-1.639) | 1.733,0 |
  | Santiago centro | 30° | 1.527,9 | 1.830,9 |
  | Maipú aprox. (−33,511; −70,758) | 10° | 1.496,9 | 1.671,1 |
  | Puente Alto aprox. (−33,61; −70,575) | 10° | 1.513,6 | 1.735,1 |
  | Las Condes aprox. (−33,40; −70,57) | 10° | 1.482,1 | 1.749,4 |

  `VistaRapida` (Santiago centro): GHI 5,30 kWh/m²·día (≈1.935 kWh/m²·año), 2004-2016. Irradiancia en plano a 10°: Explorador ≈ 2.032 kWh/m²·año vs PVGIS 2.262 (+11 %). **PVGIS queda 13-20 % sobre el Explorador**; el Explorador (modelo satelital calibrado con estaciones chilenas) respalda el 1.400 (1.350-1.500) del doc 14 más que el 1.730.
- **Cómo se lee:** `python3 -I anexos/datos/pruebas/D/explorador_solar.py /ruta/salida -33.4429 -70.6539 10` → imprime `.TA`. En Python: `json.load(f)["_serverData"]["TA"]`. Para Gran Santiago la variación entre puntos es ±2 % (1.482-1.514 a 10°): basta un valor regional o 5-10 puntos (llamada ~10-20 s cada una; no martillar el servicio).
- **Confianza propuesta:** B (servicio oficial, pero endpoint no documentado y serie 2004-2016).
- **Cómo entra al código:** `energia.fv_kwh_kwp_anio = {lo: 1400, c: 1500, hi: 1730, fuente: "Explorador Solar MinEnergía/UChile PVSimple 1 kWp, 10°, 14 % pérdidas: 1.482-1.514 kWh/kWp en 4 puntos RM (c redondeado); hi = PVGIS ERA5", conf: "B"}`. Cierra la diferencia anotada en PEDIDOS.md.
- **Riesgos y límites:** endpoint interno que puede cambiar sin aviso; sin licencia declarada; la serie termina en 2016; PVGIS ERA5 tiende a sobreestimar radiación en Chile central (la diferencia observada es consistente con eso, [no verificado con literatura]).


### 6. Carbono incorporado

- **Para qué lo usa la tubería:** `precios.json` → `carbono.ei_asfalto_kgco2_m2`, `ei_toldo_kgco2_u`, `ei_led_kgco2_u`, `ei_techo_frio_kgco2_m2`, `ei_zona30_kgco2_ml`, `ei_arbol_kgco2_u` (todos S); referencia `ef_hormigon_cl` 320 kgCO₂e/m³ y `ef_acero_promedio` 1,92.
- **Estado hoy:** S en los seis.
- **Opciones de fuente (abiertas y verificadas por subagente, 6-dic-2026; extractos .txt en `datos_descargas/D/carbono/`, cálculos en `anexos/datos/pruebas/D/carbono_calculos.py`):**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | NAPA SIP-109 "The Carbon Footprint of Asphalt Pavements" | https://pa-asphalt.org/images/NAPA-SIP109-TheCarbonFootprintOfAsphaltPavements-March2024.pdf | NAPA (EE. UU.) | descarga libre | EE. UU. | PDF | mar-2024 | libre (HTTP 200, 2.391.098 B) |
  | EPD acero galvanizado (AGA) | https://www.azz.com/wp-content/uploads/2023/02/2022-EPD-AGA-Hot-Dip-Galvanized-Steel-After-Fabrication.pdf | American Galvanizers Association (UL EPD 4790062268.101.1) | EPD pública | N. América | PDF | abr-2022 | libre (200, 761.889 B) |
  | EPD HSS (Steel Tube Institute) | https://steeltubeinstitute.org/wp-content/uploads/2026/01/sti-epd-industry-average-hss.pdf | STI (UL 4790021087.101.1) | pública | N. América | PDF | jul-2021 (**vencida** jul-2026) | libre (200, 837.100 B) |
  | worldsteel "World Steel in Figures 2026" | https://worldsteel.org/wp-content/uploads/World-Steel-in-Figures-2026.pdf | worldsteel | pública | mundial (Chile 0,5 Mt 2025, 100 % horno eléctrico, p. 6) | PDF | 2026 | libre (200, 2.399.433 B) |
  | EPD luminarias Signify (EN 15804+A2, EPD Hub) | AluRoad gen2 Mini: https://www.signify.com/api/assets/v1/file/Signify/content/EPD-AluRoad-gen2-Mini-910925869631-March-2025/EPD_AluRoad_gen2_Mini_910925869631_March_2025.pdf · MileWide gen2 small (HUB-4474): https://www.signify.com/api/assets/v1/file/Signify/content/EPD-MileWide-LED-gen2-small-BRP435-BPP435-Ref-910770236458/MileWide_LED_gen2_liten.pdf · Luma gen2 Mini: https://www.signify.com/api/assets/v1/file/Signify/content/EPD-LUMA-GEN2-MINI-BGP703-Ref-910925867229-updated/Luma_gen2.pdf | Signify | EPD pública | Europa | PDF | 2024-2025 | libre (200) |
  | EPD recubrimiento acrílico de techo (GAF) | https://info.nsf.org/Certified/Sustain/ProdCert/EPD10918.pdf · https://info.nsf.org/Certified/Sustain/ProdCert/EPD10919.pdf | NSF / GAF | EPD pública | EE. UU. | PDF | 2024-2029 | libre (200) |
  | EPD termoplástico de demarcación (Svevia) | NEPD-6529-5789: https://www.epd-norge.no/getfile.php/1358783-1715071823/EPDer/Byggevarer/Teknisk-kjemiske%20byggevareprodukter/NEPD-6529-5789_Thermoplastic-road-marking-material-HN-55-P4.pdf · NEPD-6524-5783: https://www.epd-norge.no/getfile.php/1358767-1715071292/EPDer/Byggevarer/Teknisk-kjemiske%20byggevareprodukter/NEPD-6524-5783_Thermoplastic-road-marking-material-E-150-P5.pdf | EPD-Norge | pública | Noruega | PDF | 2024-2029 | libre (200) |
  | LCA de árbol de vivero y plantación | McPherson, Kendall & Albers 2015, UF&UG 14:388-397: https://research.fs.usda.gov/download/treesearch/48332.pdf ; Kendall & McPherson 2012, Int J LCA 17:444-452: https://research.fs.usda.gov/download/treesearch/39840.pdf | USDA Forest Service | pública | California | PDF | 2012/2015 | libre (200) |
  | Hoja de ruta cemento y hormigón Chile 2023 | https://unfccc.int/ttclear/TNA/CHL-Other_Concrete_and_Cement_Industry_Roadmap_2023.pdf | Chile (vía UNFCCC TT:CLEAR) | pública | Chile | PDF 30 págs. | 2023 | curl recibe anti-bot (212 B); se leyó con WebFetch |
  | ICE database (Circular Ecology) | https://circularecology.com/embodied-carbon-footprint-database.html | Circular Ecology / U. Bath | **licencia educativa no permite uso en cálculos de proyecto desde 30-09-2026** | — | XLSX tras formulario | V5.0 jun-2026 | formulario (no usado) |
  | ECOBASE / Huella Construcción (CChC-CDT) | ecobase.cl redirige a una empresa sin relación; huellaconstruccion.cl sin respuesta | — | — | — | — | — | **no disponible** [no verificado] |

- **Prueba realizada:** curl de cada PDF (códigos y tamaños arriba), `pdftotext`, lectura de tablas; verificación propia por `grep` de NAPA 53,7, GAF 1,01E+00 (A1-A3) y AGA 2,48E+03 kgCO₂e/t (HDG HSS). Fallaron: NAPA SIP-108 (403), AISC EPD (403), worldsteel Sustainability-Indicators-2025 (404), Melón LOWCO2MIX (404), informe MOP 2023 (500), DAP Polpaico (solo nota de prensa: 179 kgCO₂e/m³, https://portalinnova.cl/chile-avanza-en-construccion-sostenible-polpaico-obtiene-certificacion-ambiental-clave-para-su-hormigon-y-lanza-solucion-con-39-menos-emisiones/, [no verificado el documento]).
- **Valor obtenido y propuesta:**

  | Campo | Hoy (lo/c/hi) | Propuesta (lo/c/hi) | Base | Conf. |
  |---|---|---|---|---|
  | `ei_asfalto_kgco2_m2` (recapado 4 cm) | 3 / 6 / 10 | **3,5 / 6 / 7,5** | 0,04 m × 2,35-2,40 t/m³ = 94-96 kg/m² × NAPA A1-A3 53,7 kgCO₂e/"ton" (p. 14; 37,9 con 50 % RAP, p. 30; 64,6 con áridos a 100 mi, p. 20) + A4 0,07-0,72; "ton" probablemente corta (→ 59,2/t métrica). Contraste ICE v3 vía Climatiq 51,1 kgCO₂e/t (C). No incluye fresado ni riego de liga | B |
  | `ei_toldo_kgco2_u` (~200 kg acero) | 150 / 400 / 900 | **340 / 500 / 900** | lo 200 kg × 1,71 t/t (HSS sin galvanizar, STI Tabla 2, p. 7); c 200 × 2,48 (HSS galvanizado, AGA Tabla 11, p. 14); hi + fundaciones 1,15 m³ × 320 (S). El 1,92 del modelo es **solo CO₂ de acero crudo** (worldsteel p. 3; en CO₂e 2,18), no el producto galvanizado | B (hi C) |
  | `ei_led_kgco2_u` (sin poste) | 20 / 40 / 80 | **25 / 60 / 90** | Signify A1-A3 (GWP-fossil): AluRoad Mini 26,6 (3,3 kg, 4.002 lm, p. 8, autodeclarada); MileWide small 61,6 (8,4 kg, 8.499 lm, 67,5 W, p. 8); Luma Mini 88,0 (10,1 kg, 10.800 lm, p. 7). ≈ 7-9 kgCO₂e por kg de luminaria | B |
  | `ei_techo_frio_kgco2_m2` | 0,5 / 1,5 / 3 | **0,3 / 1,0 / 3,1** | GAF Acrylic Top Coat A1-A3 1,01 kgCO₂e/m² (2,0 L/m², 34 mils; NSF EPD10918 p. 11; con A4-A5-B4 1,85; ciclo 2,16); hi GAF HydroStop 3,13 (EPD10919); lo derivado para pintura delgada 0,3-0,5 L/m² (C) | B/C |
  | `ei_zona30_kgco2_ml` | 0,5 / 2 / 5 | **1 / 3 / 8** | lomo de toro DS 200/2011 MTT art. 2: 5-7,5 cm de alto, 3,7 m de largo (leído en espejo iura.cl; BCN no cargó) → (2/3 × 3,7 × h) × 7 m = 0,86-1,29 m³ → 120-180 kgCO₂e en asfalto, 276-414 en hormigón a 320; termoplástico 1,21-1,41 kgCO₂e/kg (NEPD p. 6); separación 60-150 m y dosis 3-6 kg/m² (S) | C |
  | `ei_arbol_kgco2_u` | 20 / 50 / 150 | **13 / 20 / 45** | McPherson et al. 2015 (p. 390, Tablas 1-2): vivero árbol #15 (~3,8 cm DAP) 15,3 kg CO₂ (10,45-25,75) + inspección 2,6-14,5 + plantación 0,1-2,8; tutores de vivero 0,02 kg (Kendall & McPherson 2012, Tabla 2). **No incluye riego** (en LA es la mayor fuente) | B/C |
  | `ef_hormigon_cl` | 320 | **mantener 320** (lo 180 / hi 400) | Hoja de ruta 2023: clínker 930 kgCO₂/t (p. 14), 354 kg cemento/m³ y 3,8 MtCO₂ / 14,5 Mm³ (p. 14 y 17) → ~262 kgCO₂/m³ solo cemento+electricidad; Polpaico GN35 179 (prensa) | B/C |
  | `ef_acero_promedio` | 1,92 tCO₂/t | **2,48 tCO₂e/t para acero galvanizado de mobiliario** (1,71 sin galvanizar) | AGA / STI; Chile importa la mayoría del acero estructural | B |

- **Cómo se lee:** `python3 -I anexos/datos/pruebas/D/carbono_calculos.py` reimprime cada derivación; para cambiar supuestos (separación de resaltos, ancho de calzada, masa del toldo) editar las constantes al inicio.
- **Confianza propuesta:** B en asfalto, toldo, LED, techo frío (EPD extranjeras verificadas); C en zona 30 y árbol (geometría o contexto supuestos). Ninguna fuente chilena abierta de factores (ECOBASE/Huella Construcción no accesibles).
- **Cómo entra al código:** reemplazar los seis `ei_*` por los valores de la tabla con `conf` B/C y la URL de la EPD en `fuente`; cambiar `ef_acero_promedio` a 2,48 para productos galvanizados. Si la tubería quiere riego del árbol, modelarlo como OPEX hídrico aparte.
- **Riesgos y límites:** EPD de EE. UU./Europa (mezcla eléctrica distinta a Chile); la EPD de STI venció; ICE ya no es usable para proyectos con la licencia educativa; DS 200/2011 no se leyó en BCN (espejo).


### 7. Precios sociales 2026 del SNI

- **Para qué lo usa la tubería:** `precios.json` → `actor.publico.tasa` (0,055), `actor.publico.clp_kwh` (124,8), `actor.publico.clp_tco2_no_elec` (71.801), `actor.publico.con_iva` (false).
- **Estado hoy:** A declarado; ahora **confirmado con página**.
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | Informe Precios Sociales 2026 | https://sni.gob.cl/wp-content/uploads/Precios-Sociales-2026.pdf | MDSF, Subsecretaría de Evaluación Social (División de Evaluación Social de Inversiones) | no indicada | nacional | PDF 20 págs. | portada 31-mar-2026 | libre |
  | Página SNI de precios sociales | https://sni.gob.cl/formulacion-de-iniciativas/precios-sociales/ | MDSF | — | — | HTML | revisada 06-12-2026 | libre (enlaza el mismo PDF y una nota técnica del precio del metano 2026) |

- **Prueba realizada (6-dic-2026 01:28, subagente):** `curl -sSL -o precios2026.pdf https://sni.gob.cl/wp-content/uploads/Precios-Sociales-2026.pdf` → HTTP 200, `application/pdf`, 838.272 B, 20 págs.; `pdftotext -layout`. Ojo: la página n del PDF lleva impreso el número n−1.
- **Valor obtenido (páginas del PDF):**
  - Tasa social de descuento **5,5 %**: pág. 2 (tabla resumen 2026) y pág. 4, sección 1.1, Tabla 1.1 ("Tasa Social de Descuento (TSD) 5,5%"). Tasa única, sin esquema decreciente.
  - Precio social de la energía **124,8 CLP/kWh baja tensión** (alta tensión 119,8): pág. 19, sección 5.3, Tabla 5.3; y pág. 2. Ajustado "mediante la eliminación de distorsiones como los impuestos" (pág. 19) → sin IVA.
  - Precio social del carbono **71.801 CLP/tCO₂e**: pág. 17, sección 5.1, Tabla 5.1 (78,8 USD/t 2026 interpolado entre 32,5 USD 2020 y 264,15 USD 2050 × 911,18 CLP/USD al 30-12-2025; 78,8 × 911,18 = 71.801 ✔). GWP100: CH₄ 28, N₂O 265 (pág. 18, Tabla 5.2).
  - Moneda: CLP al 31-12-2025 (nota 1, pág. 2).
- **Otros precios útiles (nuevo):** factor de corrección social de la mano de obra calificada 0,97 / semicalificada 0,95 / no calificada 0,91 (pág. 5, Tabla 1.3); divisa 1,00 (pág. 6); valor social del tiempo urbano 3.338 CLP/h en vehículo, 6.676 espera y caminata (pág. 8, Tabla 2.1); deporte y recreación 2.792 CLP/h (pág. 11); valor de la vida estadística 60.000 UF = 2.383.677.600 CLP (pág. 12, Tabla 3.1). **No trae precio social del agua.**
- **Cómo se lee:** `pdftotext -layout -f 17 -l 19 Precios-Sociales-2026.pdf - | grep -E "71.801|124,8"`.
- **Confianza propuesta:** A (los tres valores); B (que la energía va sin IVA, inferido del texto).
- **Cómo entra al código:** sin cambio de valores; agregar la página a cada `fuente` ("pág. 4 Tabla 1.1", "pág. 19 Tabla 5.3", "pág. 17 Tabla 5.1"); anotar que los precios están en pesos del 31-12-2025 (para reajustar si se mezcla con CLP 2026). Si la tubería valora tiempo de caminata (sombra, zona 30), usar 6.676 CLP/h.
- **Riesgos y límites:** la Tabla 4.4 (pág. 16) se titula "2025" (errata aparente); los precios se actualizan cada marzo.


### 8. Otros datos nuevos de costos

#### 8.1 Homogeneizar UF, IVA y gastos generales (nuevo, importante)
- **Para qué:** todos los `capex` de `catalogo.json`.
- **Estado hoy:** mezcla sin marcar: listado SERVIU RM en UF 38.900 y a **costo directo** (sin GG ni utilidades; IVA no declarado); listado SERVIU Valparaíso con IVA y 40 % GG+utilidades (UF 38.647,94); Mercado Público neto; catálogo dice `iva_incluido: true` para casi todo.
- **Fuente:** Res. Ex. 1323/2025, instructivo pág. 68 (GG 15-30 %, utilidades 5-15 %); Res. Ex. 3711/3803 SERVIU V notas finales ("incluyen un 40% … gastos generales y utilidades", "incluyen 19% I.V.A.").
- **Cómo entra al código:** agregar `incluye_gg` y `uf_base` por medida; convertir RM a CLP 2026 × (41.474,35/38.900) = ×1,066, × (1 + GG+util) y × 1,19. Confianza C (factores de GG del instructivo).

#### 8.2 Vida útil oficial
- **Para qué:** `vida_util` de `parking_a_plaza`, `asfalto_silencioso`, `led_calido_fco`.
- **Valores:** veredas de baldosa u hormigón **12 años** (SERVIU RM, Manual de Pavimentación Cap. 1, pág. 17, cita DS 411/1948 art. 6; https://pavimentacion.metropolitana.minvu.cl/doc/MPALL/mpall3docs/Cap%201%20Diseno%20Estructural%20de%20Pavimentos.pdf) → A. Tabla tributaria SII (Res. 43/2002, https://www.sii.cl/pagina/valores/bienes/tabla_vida_enero.htm): "Otras construcciones definitivas (caminos…)" 20 años; "Alumbrado público" 10 años → B como proxy (es contable, no técnica). Calzadas: el manual SERVIU diseña por ejes equivalentes, sin años [no verificado norma con años].
- **Cómo entra:** `led_calido_fco.vida_util` 15 (S) → mantener 15 pero citar SII 10 como `lo`; `parking_a_plaza.vida_util` 30 → pavimento 12 años + equipamiento (separar si se puede).

#### 8.3 Programa de recambio de alumbrado (DIPRES 2018)
- **Valor:** costo promedio adjudicado **325.728 CLP por luminaria (moneda 2018)** sobre 152.831 luminarias 2015-2018 (Cuadro 9, págs. 18-19, https://www.dipres.gob.cl/597/articles-177362_informe_final.pdf). Vida de la fuente LED solo como L70 (IES TM-21), sin años. Confianza B. Sirve como tercer punto para `led_calido_fco.capex`.

#### 8.4 Topes de Pavimentación Participativa 35° llamado (RM)
- **Valor:** repavimentación calles 97.700, pasajes 98.500, aceras 47.400 CLP/m²; pavimentación calles 96.800 (Res. Ex. 1.651 MINVU, DO 11-11-2025, https://www.diariooficial.interior.gob.cl/publicaciones/2025/11/11/44296/01/2723920.pdf). Son **topes** del programa, útiles como `hi` de recapado/plaza. Confianza B.

#### 8.5 Precios unitarios de poda y extracción (OPEX de arbolado)
- **Valor:** Independencia 2026 (OC 584264-57-SE26): poda de formación 93.000-180.000, poda de rebaje 104.000-196.000, extracción 65.000-305.000, tocones 65.000-207.000 CLP neto/u (§1). Recoleta: mantención arbórea 1.181,42 UF/mes (2373-90-LR24, sin conteo de árboles). Confianza B (un contrato con precios por tipo).
- **Cómo entra:** `arbol_vereda.opex_anual` = poda de formación cada 3 años (93-180 mil / 3 ≈ 31-60 mil/año neto) + riego; respalda el rango 15-60 mil.

#### 8.6 Línea base de FV por comuna (TE4)
- Ver §4: `netbilling.csv` (CNE/SEC, CC-BY), 13.558 instalaciones y 134,9 MW en la RM a feb-2026. Sirve para no proponer FV donde ya hay y para calibrar `p_adopcion` privada (nuevo).

#### 8.7 Historia de tarifas Enel
- La página de tarifas de Enel publica un PDF por mes (2026 completo); con ellos se puede armar la serie de `clp_kwh` privado y su variación semestral (dato para la sensibilidad `lo/hi`). Mismo método de lectura que §3 (solo navegador).

#### 8.8 Mantención de alumbrado público
- OC sin conteo de luminarias: 3666-8-SE25 (Tiltil, mantención de alumbrado enero 2025, 3.311.228 CLP/mes); Santiago, contrato 2582-18-LR20 (OC 2582-3702-SE25 y 2582-3759-SE25, 2025): mantención LED sin recambio 919,33 UF/mes, LED con recambio 6.418,42 UF/mes, vapor sin recambio 506,38 UF/mes → falta el parque de luminarias de Santiago para dividir (el catastro RIS de R13 lo daría) [no verificado por luminaria]. `led_calido_fco.opex_anual` sigue en 0 (S).

---

## E. Población vulnerable, clima, agua y carbono (investigación de datos, 6-dic-2026)

**Commit de main revisado:** 5af9336 (los archivos de datos y reglas leídos no cambian desde 12e05e9)

### Resumen

| Ítem | Mejor fuente | Prueba | Confianza propuesta | Acción para Jean |
|---|---|---|---|---|
| 1. Censo 2024 por manzana | INE `Base_manzana_entidad_CPV24.zip` / `<CUT>_manzana_entidad_CPV24.xlsx` (bucket `bktdescargascenso2024`), CC BY-SA 4.0 | OK: 13101 = 1.294 filas, 60+, 0-5 y discapacidad **0 suprimidas**; Gran Santiago 42.999 filas, 2/2/1 suprimidas | A | Agregar `n_edad_0_5` al SELECT y al esquema `manzana` de `generar.py` (hoy no se lee); excluir el "contenedor comunal" (1,3 % de la población, sin polígono); marcar el pendiente del Censo como resuelto |
| 2. Hogares vulnerables | Censo 2024 por manzana (techo zinc/fonolita/precario, hacinamiento) + SAE 2024 comunal (MDSF) | OK: Santiago 31.472 viviendas con techo liviano (14,9 %); pobreza ingresos 10,2 %, multidimensional 17,9 %. IPS 2022: enlace roto | A (manzana), B (SAE) | Campo `n_techo_liviano` por manzana; definir vivienda vulnerable para §8.3 (umbral S); `pobreza_*_sae2024` en `comunas.json` |
| 3. HuellaChile comunal | MMA, Inventario comunal GEI RM 2022 (PDF, Tabla 2) | OK: Santiago **1.634,2 ktCO₂e** (2022), 527.014 hab → **3,10 tCO₂e/hab** | A (comuna), C (corte) | `hitos[0].linea_base.v = 3.10` tCO₂e/hab/año, año base 2022, conf C al prorratear |
| 4. NDC 2025 y Ley 21.455 | NDC Chile Actualización 2025 (MMA, la URL de `hitos.json` funciona) + LeyChile XML | OK: 2030 ≤ 95 Mt (p. 49) y 1.100 Mt 2020-2030 (p. 21); 2035 ≤ 90 Mt y 480 Mt 2031-2035 (p. 22); peak 2025; art. 4° Ley 21.455 (v. 2025-07-11) | A | `hitos[1].meta = 95`, `hitos[2].meta = 90` (MtCO₂eq nacionales sin UTCUTS); escalar al corte como % de reducción (C) |
| 5. R17 escasez hídrica | DGA "Decretos de escasez" + planilla histórica XLS; Código de Aguas art. 314 | OK: **0 decretos vigentes en la RM** (5 vigentes en Chile, ninguno RM); último RM caducó 20-dic-2024; solicitud Maipo pendiente | A | `ctx.escasez_hidrica = false` en las 34 comunas; `fuente.buscar` = "podrá declarar zonas de escasez hídrica ante una situación de severa sequía por un período máximo de un año"; especies: quillay, maitén, algarrobo (CONAF 2026, B) |
| 6. Islas de calor / LST | Landsat C2 L2 vía Planetary Computer STAC (sin login) + Aura (API pública y descarga CC BY 4.0) | OK: LST 11-feb-2026 30,7-38,8 °C en 5 puntos; Aura 18/20 MANZENT 2024 coinciden; descarga masiva Aura requiere formulario | A (LST), B (Aura) | Pedir CSV de Aura por comuna (una persona, formulario) y unir por `manzent`; script de mediana LST de verano por celda |
| 7. Área verde por habitante | SIEDU BPU_29 (INE, matriz XLSM) + SINIM 2024 | OK: Santiago 4,64 m²/hab (SIEDU, solo línea de base); 5,35 (SINIM 2024 / Censo 2024) | A (vieja) / B | `linea_base_comuna` 4,64 en `piva_gore_rm`; la meta 11,7 sigue B (prensa, documento PIVA no encontrado) |
| 8. Nuevos | SINCA CSV por estación (PM2,5), Aura, techo por manzana, SAE 2024 | SINCA OK (Parque O'Higgins 2025: 21,1 µg/m³, 20 días > 50); PPDA LeyChile 401 | A / C | `pm25_media_anual` en `comunas.json` (contexto) |

### 1. Censo 2024 por manzana (INE)

- **Para qué lo usa la tubería:** `generar.py` lee `data/base/manzanas_censo2024.parquet` (`FUENTES['ine_censo2024_manzanas']`) y escribe por manzana `n_per, n_60 (=n_edad_60_mas), n_vp, n_viv_hacinadas, n_dificultad_mover, n_discapacidad`; peso prioritario λ = 1,5 (doc 14 §8.6) sobre beneficiarios 60+, <5 y con discapacidad. **Hallazgo:** `generar.py` (copia leída) **no lee `n_edad_0_5`** (no está en el SELECT ni en el esquema `'manzana': [...]`), así que hoy el λ no puede contar menores de 5 aunque el dato existe.
- **Estado hoy:** verificar → **cerrado (A)**: el INE publica 60+, 0-5 y discapacidad por manzana, y en Gran Santiago casi no hay supresión en esas variables.
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | Base manzana-entidad nacional | https://storage.googleapis.com/bktdescargascenso2024/Datos_agregados/Base_manzana_entidad_CPV24.zip | INE | CC BY-SA 4.0 ([términos INE](https://www.ine.gob.cl/terminos-de-uso-y-licencia-de-datos-abiertos)) | todo Chile, todas las comunas | ZIP 25,5 MB → CSV `;` 115,9 MB, 212 columnas | 2025-12-15 | libre, sin login |
  | Tabla por comuna | https://storage.googleapis.com/bktdescargascenso2024/Datos_agregados/manzana_entidad/13101_manzana_entidad_CPV24.xlsx (patrón `<CUT>_manzana_entidad_CPV24.xlsx`) | INE | CC BY-SA 4.0 | 1 comuna | XLSX, 1 hoja `Base_manzana_entidad` | 2025-12-15 | libre |
  | Cartografía censal (capa `Manzanas_CPV24` con los mismos atributos; suprimidos = NULL) | https://storage.googleapis.com/bktdescargascenso2024/Cartografia/GEOPARQUET/Cartografía_censo2024_R13.zip (63,6 MB; también `GPKG/Cartografia_censo2024_R13.zip` 64,5 MB y `GDB/…R13.gdb.zip` 39,7 MB) | INE | CC BY-SA 4.0 | RM | GeoParquet / GPKG / GDB | 2025-12-15 | libre |
  | Diccionario | https://storage.googleapis.com/bktdescargascenso2024/Datos_agregados/diccionario_variables_glosas_censo2024.xlsx | INE | — | — | XLSX | 2025-12-16 | libre |
  | Manual de uso de la cartografía (reglas de confidencialidad) | https://storage.googleapis.com/bktdescargascenso2024/Datos_agregados/Manual_uso_cartografia_CPV2024.pdf | INE | — | — | PDF 1 MB | 2025-12-16 | libre |
  | Base zona-localidad (escala mayor) | https://storage.googleapis.com/bktdescargascenso2024/Datos_agregados/Base_zona_localidad_CPV24.zip | INE | CC BY-SA 4.0 | todo Chile | ZIP 2,9 MB | 2025-12-16 | libre |

  El bucket es listable: `curl "https://storage.googleapis.com/bktdescargascenso2024?max-keys=1000"` (XML con todas las llaves y tamaños).

- **Variables por manzana (diccionario, hoja `Dicionario`):** `n_per`, sexo, edades `n_edad_0_5`, `n_edad_6_13`, `n_edad_14_17`, `n_edad_18_24`, `n_edad_25_44`, `n_edad_45_59`, `n_edad_60_mas` ("Personas de 60 años o más"; universo: personas en viviendas particulares, colectivas y en situación de calle), `prom_edad`; dificultades `n_dificultad_ver/oir/mover/cogni/cuidado/comunic` y `n_discapacidad` ("Personas con discapacidad (declara mucha dificultad o imposibilidad para realizar algunas de las actividades del módulo de salud)", universo: personas de 5 años o más); hogares `n_hog`, `n_hog_unipersonales`, `n_hog_60` (hogares solo de 60+), `n_hog_menores`, `n_jefatura_mujer`, tenencia; viviendas `n_vp`, `n_vp_ocupada`, tipo (casa, depto, mediagua…), dormitorios, `n_viv_hacinadas`, `n_viv_irrecuperables`, `n_deficit_cuantitativo`; **materialidad** de paredes, **techo** (`n_mat_techo_tejas/hormigon/zinc/fibrocemento/fonolita/paja/precarios/sin_cubierta`) y piso; agua, saneamiento, combustible de calefacción, internet, transporte al trabajo, educación, ocupación.
- **Supresión (manual INE §3 y §4.1):** (a) "indeterminación geográfica": manzanas con 1 a 3 viviendas particulares ocupadas con morador presente se **fusionan** con manzanas vecinas del mismo estrato (geometría y datos); (b) supresión con `*` en manzanas con pocos casos, "asociados exclusivamente a las variables que caracterizan personas" (en la cartografía aparece como NULL); (c) un "contenedor comunal" por comuna (`CONTENEDOR_COMUNAL=1`, `MANZENT` = `<CUT>991999999`) junta operativos especiales y personas en situación de calle: existe solo en la tabla, **no tiene polígono**.
- **Prueba realizada (2026-12-06 01:20-01:23 -03):**
  - `curl` de `13101_manzana_entidad_CPV24.xlsx` → HTTP 200, 962.219 B; diccionario → 200, 2.817.852 B; base nacional → 200, 25.468.009 B (filtrada a RM: 52.646 filas, se borró el zip).
  - Scripts: `anexos/datos/pruebas/E/e1_censo_manzana.py`, `e1b_contenedor.py`, `e1c_gran_santiago.py`, `e1d_diccionario.py`; salidas en `anexos/datos/pruebas/E/e1*_salida.txt`.
  - **Santiago 13101:** 1.294 filas (1.293 manzanas urbanas + 1 contenedor), 212 columnas. `n_edad_60_mas`, `n_edad_0_5`, `n_discapacidad`, `n_dificultad_*` y toda la vivienda/materialidad: **1.294/1.294 con dato, 0 suprimidas**. Suprimidas solo: `n_inmigrantes` 69, `n_nacionalidad` 68, `n_pueblos_orig` 303, `n_afrodescendencia` 377, `n_lengua_indigena` 450, `n_religion` 10. Sumas: personas 438.856; 60+ 52.506; 0-5 21.569; discapacidad 30.848; dificultad para moverse 11.501. Contenedor comunal: 6.775 personas (843 de 60+, 290 de 0-5, 688 con discapacidad) sin manzana.
  - Muestra: `13101011001008`: n_per 188, n_hog 123, n_vp 144, 60+ 49, 0-5 0, disc 11; `13101011001011`: 368, 200, 235, 69, 19, 21; `13101011001012`: 697, 451, 547, 112, 10, 42.
  - **Gran Santiago (34 comunas: 13101-13132, Puente Alto, San Bernardo):** 42.999 filas; `n_edad_60_mas` suprimido en **2** filas, `n_edad_0_5` en **2**, `n_discapacidad` en **1**; población 6.260.194, de la cual 83.319 (1,3 %) en contenedores sin polígono; 60+ 1.205.916; 0-5 351.093; discapacidad 590.758. Tabla por comuna en `e1c_salida.txt`.
  - **Doble chequeo:** la población de Santiago (438.856), Puente Alto (568.086) y Maipú (503.635) coincide con el reporte comunal de BCN ([bcn.cl/siit/reportescomunales/comunas_v.html?idcom=13101](https://www.bcn.cl/siit/reportescomunales/comunas_v.html?idcom=13101)) y la prensa ([La Tercera](https://www.latercera.com/que-pasa/noticia/maipu-y-valparaiso-las-comunas-que-mas-habitantes-perdieron-y-lampa-y-san-miguel-las-que-mas-ganaron-segun-censo/)).
- **Cómo se lee:**
  ```python
  import duckdb
  con = duckdb.connect()
  con.execute("create table t as select * from read_csv('rm.csv', delim=';', header=true, all_varchar=true)")
  # '*' → NULL con try_cast; excluir contenedor (sin polígono)
  con.sql("""select lpad(CUT,5,'0') cut, MANZENT manzent, try_cast(n_edad_60_mas as int) n_60,
             try_cast(n_edad_0_5 as int) n_0_5, try_cast(n_discapacidad as int) n_disc
             from t where CONTENEDOR_COMUNAL='0' and CUT='13101'""")
  ```
  Unir a la geometría por `MANZENT` (capa `Manzanas_CPV24` de la cartografía R13).
- **Valor obtenido:** ver arriba. **Confianza A** (dato oficial INE, verificado contra BCN).
- **Cómo entra al código:** en `generar.py`, agregar `COALESCE(n_edad_0_5,0)` al SELECT de manzanas y `n_0_5` al esquema `'manzana'`; el λ = 1,5 de §8.6 puede usar beneficiarios = n_60 + n_0_5 + n_discapacidad (ojo: se solapan; si se quiere personas únicas, usar `max` o solo 60+ y 0-5 y dejar discapacidad como agravante). Marcar el pendiente del inventario ("Censo 2024 por manzana: si trae 60+, menores de 5 y discapacidad sin supresión") como **resuelto: sí, sin supresión en 42.996/42.999 filas de Gran Santiago**. Para techo: `n_mat_techo_zinc + n_mat_techo_fonolita + n_mat_techo_precarios` (ítem 2).
- **Riesgos y límites:** CC BY-SA obliga a atribuir y compartir derivados con la misma licencia; las manzanas fusionadas por indeterminación no calzan 1:1 con el catastro; 1,3 % de la población (contenedor) no tiene manzana (repartirlo por comuna o ignorarlo y decirlo); discapacidad del censo es por "mucha dificultad o no puede" (Grupo de Washington), no el Registro Nacional de la Discapacidad. Si se quiere otra escala: la base zona-localidad y el ENDISC III (2022, regional, [senadis.gob.cl](https://www.senadis.gob.cl/)) [no verificado: no se bajó ENDISC]; el Registro Nacional de la Discapacidad (Registro Civil) solo publica agregados comunales y no hace falta.

### 2. Hogares vulnerables (meta "cubierta fresca sobre viviendas vulnerables", doc 14 §8.3)

- **Para qué lo usa la tubería:** marcar qué techos cuentan para la meta de §8.3 (techo frío / cubierta fresca sobre vivienda vulnerable) y ponderar beneficiarios. Hoy `generar.py` solo trae `n_viv_hacinadas` por manzana; el material del techo del edificio sale de `class` de Overture (C).
- **Estado hoy:** C/ausente → **propuesta A a escala de manzana con el Censo 2024** + contexto comunal A/B con SAE 2024. Nada de datos personales.
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | **Censo 2024 por manzana: materialidad del techo, hacinamiento, irrecuperables, mediagua** (mejor) | misma base del ítem 1 (`Base_manzana_entidad_CPV24.zip`) | INE | CC BY-SA 4.0 | todas las manzanas urbanas | CSV/XLSX | 2025-12 | libre |
  | Pobreza por ingresos comunal SAE 2024 | https://observatorio.ministeriodesarrollosocial.gob.cl/storage/docs/pobreza-comunal/2024/SAE_ingresos_2024.xlsx (página: https://observatorio.ministeriodesarrollosocial.gob.cl/pobreza-comunal-2024) | MDSF, Observatorio Social (Casen 2024 + Fay-Herriot) | sin licencia explícita en la página [no verificado] | 345 comunas | XLSX 60 KB | 2026 | libre |
  | Pobreza multidimensional comunal SAE 2024 | https://observatorio.ministeriodesarrollosocial.gob.cl/storage/docs/pobreza-comunal/2024/SAE_multidimensional_2024.xlsx | MDSF | ídem | 345 comunas | XLSX 56 KB | 2026 | libre |
  | Índice de Prioridad Social (IPS) RM 2022 | https://www.desarrollosocialyfamilia.gob.cl/storage/docs/INDICE-DE-PRIORIDAD-SOCIAL-2022_V2.pdf | SEREMI DS RM | — | 52 comunas RM | PDF | may-2022 | **roto**: 302 → home de `midesof.gob.cl`; en `midesof.gob.cl/storage/docs/…` da 404 |
  | RSH agregado | no hay tabla pública comunal/UV encontrada; el MDSF publica una **muestra** innominada del RSH en CKAN (doc. metodológico dic-2025: https://bid-ckan.ministeriodesarrollosocial.gob.cl/dataset/df71a718-d849-4c2b-8cb5-c69585b44a58/resource/8041d2de-4a5c-4363-9934-f6bc8f167f74/download/documento-metodologico-muestra-rsh-diciembre-2025.pdf), representativa por región y tramo, no por comuna; los reportes comunales BCN traen algunos indicadores RSH (https://www.bcn.cl/siit/reportescomunales/comunas_v.html?idcom=13101) | MDSF / BCN | — | región / comuna | PDF/HTML | 2025 | libre [no verificado el detalle] |
  | Índice de Bienestar Territorial (IBT) | sin descarga pública encontrada; contacto `contactoibt@uai.cl` según SUBDERE (https://www.subdere.gov.cl/node/81650) | CIT UAI + SUBDERE | — | ciudades | — | — | no descargable [no verificado] |

- **Prueba realizada (2026-12-06 01:24-01:27 -03):**
  - SAE 2024: `curl -A "Mozilla/5.0" -o SAE_ingresos_2024.xlsx https://observatorio.ministeriodesarrollosocial.gob.cl/storage/docs/pobreza-comunal/2024/SAE_ingresos_2024.xlsx` → HTTP 200, 60.618 B (multidimensional: 200, 56.485 B). Script `anexos/datos/pruebas/E/e2_sae.py`, salida `e2_salida.txt`. Hoja `Sheet1`, encabezado en fila 3: `Código | Región | Nombre comuna | Número de personas según proyecciones | Número de personas en pobreza | Porcentaje | Límite inferior | Límite superior | Presencia en muestra Casen | Tipo de estimación SAE`. Fila Santiago: `13101 | Metropolitana | Santiago | 547366 | 55681 | 0,1017 | 0,0728 | 0,1307 | Sí | Directa y Sintética (Fay-Herriot)`; multidimensional: 97.825 personas, **17,9 %** (IC 13,8-22,0 %).
  - Censo por manzana: `anexos/datos/pruebas/E/e2b_censo_vivienda.py <rm.csv>` (salida `e2b_salida.txt`). "Techo liviano" = zinc + fonolita + precarios + sin cubierta + paja, sobre viviendas particulares ocupadas. Gran Santiago, % de viviendas con techo liviano: Cerro Navia 77,5 %, San Ramón 75,2 %, La Granja 66,0 %, La Pintana 65,8 % … Santiago 14,9 % (31.472 de 211.435; 19.388 hacinadas; 570 irrecuperables), Las Condes 6,1 %. Top manzanas de Santiago: `13101071001010` (477 viviendas, 334 con techo de zinc, 69 hacinadas), `13101081001007` (706; 161; 50), `13101051002020` (207; 158; 63).
  - IPS 2022: `curl -sL` → termina en `https://www.midesof.gob.cl/` (HTML, no PDF): **falla**, el ministerio cambió de dominio y el PDF no está en la ruta nueva (404).
  - **Doble chequeo:** el orden comunal del techo liviano calza con el IPS 2022 según prensa (La Pintana, Lo Espejo y Cerro Navia como comunas de mayor prioridad; https://www.elciudadano.com/?p=882960) y con la pobreza SAE.
- **Cómo se lee:**
  ```python
  # manzana: viviendas vulnerables para la meta §8.3
  con.sql("""select MANZENT, try_cast(n_vp_ocupada as int) vpo,
     coalesce(try_cast(n_mat_techo_zinc as int),0)+coalesce(try_cast(n_mat_techo_fonolita as int),0)
     +coalesce(try_cast(n_mat_techo_precarios as int),0)+coalesce(try_cast(n_mat_techo_sin_cubierta as int),0) techo_liviano,
     try_cast(n_viv_hacinadas as int) hac from t where CUT='13101' and CONTENEDOR_COMUNAL='0'""")
  # comuna: pandas.read_excel('SAE_ingresos_2024.xlsx', header=2) → columna 'Porcentaje de personas en situacion de pobreza de ingresos 2024'
  ```
- **Valor obtenido:** Santiago: 31.472 viviendas con techo liviano (14,9 %); pobreza ingresos 10,2 %, multidimensional 17,9 % (SAE 2024). **Confianza:** A (Censo, conteo oficial por manzana) para el techo; B para SAE (estimación modelada con IC ancho).
- **Cómo entra al código:** en `generar.py` agregar al esquema `'manzana'` `n_techo_liviano` (suma anterior) y `n_vpo`; definir "vivienda vulnerable" para §8.3 como **edificio residencial bajo (casa) en manzana con `techo_liviano/vpo ≥ 0,5` o `n_viv_hacinadas/vpo ≥ 0,1`** (umbral S, editable), y ponderar el beneficio del techo frío por `techo_liviano/vpo` de la manzana (que además es lo que más se calienta: zinc). Nuevo campo comunal en `comunas.json`: `pobreza_ingresos_sae2024`, `pobreza_multi_sae2024` (contexto, no regla).
- **Riesgos y límites:** el Censo no dice cuál edificio tiene el techo de zinc (es conteo por manzana): asignar a casas de 1-2 pisos de la manzana es un proxy C; SAE usa proyección de población (547.366 en Santiago) distinta del Censo 2024 (438.856), así que no mezclar denominadores; RSH por UV o manzana no es público (y no debe pedirse micro-dato); IPS 2022 con enlace roto.

### 3. HuellaChile (MMA): inventario comunal de GEI

- **Para qué lo usa la tubería:** `hitos.json` → `hitos[0].linea_base` (`v`, `fuente`, `conf`), indicador `co2_total_corte` (tCO₂e/año). Hoy `v: null`, `conf: S`, "HuellaChile no está descargado".
- **Estado hoy:** ausente → **cerrado para 2022 (A, publicado por MMA)**.
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | Inventario comunal de GEI RM 2022 (GPC nivel Básico) | https://huellachile.mma.gob.cl/wp-content/uploads/2025/04/13-Inventario-Comunal-Metropolitana.pdf | MMA, Programa HuellaChile (División de Cambio Climático) | sin licencia explícita (documento público del Estado) | **las 52 comunas de la RM** | PDF 100 págs., 3,38 MB; Tabla 2 "Resumen de resultados por comuna" | año 2022, doc. 31-mar-2025, v1 | libre |
  | Plataforma HuellaChile, módulo comunal ("Descargar archivos" → PDF + Excel de 8 pestañas) | https://huellachile.mma.gob.cl/ (webinar 9-abr-2026: https://huellachile.mma.gob.cl/wp-content/uploads/2026/04/PPT-HuellaChile-Webinar-09042026-comunal.pdf) | MMA | — | comunas con acceso | XLSX | — | **login municipal** (solo el municipio) |
  | Inventarios regionales SNICHILE (control de orden de magnitud) | https://snichile.mma.gob.cl/ | MMA | — | región | XLSX | — | libre [no verificado: no se bajó] |

  No se encontró inventario comunal 2023 o posterior publicado en abierto [búsqueda web y webinar 2026 revisados].

- **Prueba realizada (2026-12-06 01:26 -03):** `bash anexos/datos/pruebas/E/e3_huellachile.sh <dir>` → HTTP 200, 3.379.240 B, PDF 100 págs. Salida en `e3_salida.txt`:
  - Región: **33.904,2 kt CO₂e** (2022; Alcance 1: 18.883,8; Alcance 2: 7.130,7; Alcance 3: 7.889,7); energía estacionaria 37 %, transporte 38 %, residuos 25 %; 8.310.984 habitantes → **4,1 tCO₂e/hab**.
  - **Santiago (13101): Total 1.634 kt CO₂e** (figura 2: 1.634,2) = energía estacionaria 879 (residencial-comercial 548, industrial 331) + transporte 435 (carretera 407, ferroviario 26) + residuos 320; Alcance 1: 820, 2: 472, 3: 341; habitantes usados **527.014**; "emisiones por habitante" **3** (redondeado; 1.634.200 / 527.014 = **3,10 tCO₂e/hab**); emisiones por superficie 74.281 tCO₂e/km². Informativas (no suman): residuos de terceros 162 kt, CO₂ biogénico 38 kt.
  - Otras del corte (figura 2, kt CO₂e): Pudahuel 3.157,8; Las Condes 2.262,4; Puente Alto 1.797,3; Maipú 1.720,5; Providencia 1.100,2; Ñuñoa 731,6; Lo Espejo 216,3.
  - **Doble chequeo:** consistencia interna (figura 2 = tabla 2 = suma de sectores 879+435+320). No hay segunda fuente independiente a nivel comunal; el total regional se puede contrastar con SNICHILE [no hecho].
- **Cómo se lee:** PDF → `pdftotext -layout` → bloque de la Tabla 2 (ver `e3_huellachile.sh`). Para todas las comunas sin transcribir a mano: `pdfplumber` sobre las páginas de la Tabla 2 (una tabla por cada 7-9 comunas; columnas = comunas, filas = subsectores) y leer filas `Total Emisiones (kt CO2e)` y `Habitantes`.
- **Valor obtenido:** Santiago 2022: 1.634,2 ktCO₂e/año; 3,10 tCO₂e/hab/año (población HuellaChile 527.014). **Confianza A** para el total comunal (oficial MMA); **C** al bajarlo al corte (prorrateo por habitante o por superficie construida).
- **Cómo entra al código:** `hitos[0].linea_base = { "v": 3.10, "unidad": "tCO₂e/hab/año (comuna, 2022)", "fuente": "HuellaChile MMA, Inventario comunal GEI RM 2022, Tabla 2", "url": "https://huellachile.mma.gob.cl/wp-content/uploads/2025/04/13-Inventario-Comunal-Metropolitana.pdf", "conf": "C" }` y la línea base del corte = 3,10 × población del corte (Censo 2024 por manzana) — conf C por prorrateo. Mejor aún, prorratear por sector: transporte (435 kt) por km de vía/tráfico, residencial-comercial (548) por población, industrial (331) por superficie industrial; guardar `por_sector` con los valores de Santiago. Año base t0 = 2022.
- **Riesgos y límites:** la población de HuellaChile (527.014, proyección INE) no es la del Censo 2024 (438.856): con Censo el per cápita sube a 3,72 — usar el mismo denominador que el inventario; nivel GPC "Básico" (sin AFOLU ni procesos industriales); incluye Alcance 2 (electricidad) y 3 (residuos fuera de la comuna); PDF, no tabla: hay que parsear; sin serie temporal (un solo año).

### 4. NDC 2025 de Chile y Ley 21.455

- **Para qué lo usa la tubería:** `hitos.json` → `hitos[1]` (`ndc_2030`) y `hitos[2]` (`ndc_2035`), hoy `meta: null`, `conf: S`, "verificar"; `hitos[0]` (carbono neutralidad 2050) ya cita Ley 21.455 art. 4°.
- **Estado hoy:** verificar → **cerrado (A)**. La URL de `hitos.json` (`https://cambioclimatico.mma.gob.cl/documentos/ndc-chile-2025.pdf`) **sí existe** (HTTP 200, 14.035.783 B, 81 págs., creado 25-ago-2025; trae folio de expediente 5558-5638 en la cabecera).
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | NDC Chile, Actualización 2025 (versión aprobada por el Consejo de Ministros para la Sustentabilidad el 25-jun-2025) | https://cambioclimatico.mma.gob.cl/documentos/ndc-chile-2025.pdf | MMA | documento oficial | nacional | PDF 81 págs. | ago-2025 | libre |
  | Misma NDC en la CMNUCC | https://unfccc.int/sites/default/files/2025-09/NDC-2025-220925%201.pdf | Gobierno de Chile / UNFCCC | — | nacional | PDF | 22-sep-2025 | **bloqueado a curl** (Incapsula: devuelve 212 B de HTML) |
  | Ley 21.455 Marco de Cambio Climático, texto vigente | https://www.bcn.cl/leychile/navegar?idNorma=1177286 (XML: https://www.leychile.cl/Consulta/obtxml?opt=7&idNorma=1177286) | BCN | — | nacional | HTML/XML | versión 2025-07-11 | libre |
  | Segunda fuente (independiente) | https://climateactiontracker.org/countries/chile/2035-ndc/ | Climate Action Tracker | — | — | HTML | sep-2025 | libre |

- **Prueba realizada (2026-12-06 01:27-01:30 -03):** `bash anexos/datos/pruebas/E/e4_ndc_ley.sh <dir>` (salida `e4_salida.txt`):
  - NDC (página impresa = página PDF + 1):
    - **p. 21:** "cumplir con un presupuesto de emisiones de 1.100 MtCO2eq entre 2020 y 2030".
    - **p. 22, compromiso M3:** "Chile se compromete a un presupuesto nacional de emisiones de GEI que no superará las 480 MtCO2eq entre 2031 y 2035, y a no superar un nivel de emisiones de GEI de 90 MtCO2eq en 2035, considerando las fuentes de emisión del Primer Informe Bienal de Transparencia de Chile". También M3: "que el sector Transporte alcance un máximo de emisiones de GEI (peak) a 2030".
    - **p. 49, tabla de información (NDC 2020 ajustada):** "M1_1 2020-2030 Límite de emisiones acumuladas entre 2020 y 2030 de 1.100 MtCO2eq"; "M1_2 2025 Emisiones posteriores a 2025 no serán mayores que las de ese año"; "M1_3 2030 En 2030 las emisiones totales no superarán las 95 MtCO2eq" (fuentes INGEI sin UTCUTS, metodologías del 1BTR).
    - p. 23, M8: metano: revertir la tendencia a 2025 y −10 % a 2035 respecto del máximo histórico.
  - Ley 21.455 (XML LeyChile, `fechaVersion="2025-07-11"`, HTTP 200, 181.529 B): **Artículo 4°.- Meta de Mitigación.** "A más tardar el año 2050 se deberá alcanzar la neutralidad de emisiones de gases de efecto invernadero. Dicha meta será evaluada cada cinco años por el Ministerio del Medio Ambiente, conforme a los instrumentos establecidos en la presente ley." (Leído con Python; el `grep` final del script no calza por cómo viene codificado el "°": se deja anotado.)
  - **Doble chequeo:** Climate Action Tracker reporta el mismo 90 MtCO₂e en 2035 y presupuesto ≤ 480 MtCO₂e 2031-2035, presentado el 23-sep-2025. El borrador de mar-2025 decía 490 y 91: **no usar el borrador**.
- **Cómo se lee:** `pdftotext -f 21 -l 21 ndc.pdf -` y buscar "presupuesto nacional de emisiones" (ver script).
- **Valores:** 2030: ≤ 95 MtCO₂eq/año y presupuesto 2020-2030 ≤ 1.100 MtCO₂eq; peak nacional 2025 (las emisiones posteriores a 2025 no superan las de 2025); 2035: ≤ 90 MtCO₂eq/año y presupuesto 2031-2035 ≤ 480 MtCO₂eq; transporte: peak a 2030; 2050: neutralidad (Ley 21.455 art. 4°). **Confianza A.**
- **Cómo entra al código:**
  - `hitos[1]` → `"meta": 95, "unidad": "MtCO₂eq/año nacionales (sin UTCUTS)", "fuente": "NDC Chile Actualización 2025, p. 49, M1_3 («En 2030 las emisiones totales no superarán las 95 MtCO2eq»); presupuesto 2020-2030 de 1.100 MtCO2eq (p. 21)", "conf": "A", "estado": "verificada"`.
  - `hitos[2]` → `"meta": 90`, fuente "NDC Chile Actualización 2025, p. 22, M3 («…no superará las 480 MtCO2eq entre 2031 y 2035, y a no superar un nivel de emisiones de GEI de 90 MtCO2eq en 2035»)", `conf: A`.
  - Como el indicador del corte es `co2_total_corte` (t/año locales), la meta nacional no se puede copiar: convertirla en **fracción de reducción** respecto del año base nacional del mismo inventario (INGEI) y aplicarla a la línea base HuellaChile del corte. El valor nacional del año base **[no verificado]**: hay que leerlo del 1BTR/INGEI (https://snichile.mma.gob.cl/) antes de calcular el %. Marcar el hito como "referencia nacional escalada (C)".
  - `hitos[0].version_consultada` ya dice 2025-07-11: coincide con el XML.
- **Riesgos y límites:** metas nacionales y en MtCO₂eq sin UTCUTS; el NDC no asigna metas a comunas; la UNFCCC bloquea descargas automatizadas (usar la copia MMA); la versión MMA es la aprobada en junio, la presentada en septiembre tiene las mismas cifras según CAT (no se pudo comparar el PDF de la UNFCCC byte a byte).

### 5. Regla R17 (escasez hídrica) y especies de bajo riego

- **Para qué lo usa la tubería:** `reglas.yaml` → R17 (`aplica_si: "ctx.escasez_hidrica == true"`, medidas `arbol_vereda`, `arbol_porte_bajo`, ajuste `{especie: "nativa de bajo riego", opex_factor: 0.6, copa_madura_factor: 0.8, conf: S}`, `fuente: {norma: "Decretos de escasez hídrica DGA", url: "https://dga.mop.gob.cl/", texto: null}`, `confianza: verificar`).
- **Estado hoy:** verificar → **cerrado: al 6-dic-2026 no hay decreto vigente en ninguna comuna de la RM** (A). R17 debe evaluar `false` en todo Gran Santiago.
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | Página "Decretos de escasez" (bloque "Decretos declaración zona de escasez vigentes" con caducidad) | https://dga.mop.gob.cl/derechos-de-agua/proteccion-de-las-fuentes/decretos-de-escasez-2/ | DGA (MOP) | — | Chile | HTML + PDF de cada decreto | lista al 28-jul-2026; mapa "vigentes al 19-08-2026" | libre |
  | Planilla histórica 2008-2026 (año, región, decreto, caducidad, zona) | https://dga.mop.gob.cl/uploads/sites/13/2024/07/Decretos_zonas_escasez_historico_04-09-2026.xls | DGA | — | Chile | XLS 90 KB, 269 filas | guardada 4-sep-2026 | libre |
  | Código de Aguas art. 314 (base legal) | https://www.bcn.cl/leychile/navegar?idNorma=5605 (XML `https://www.leychile.cl/Consulta/obtxml?opt=7&idNorma=5605`) | BCN | — | — | XML | versión 2026-10-09 | libre |
  | Diario Oficial (publicación de cada decreto MOP) | https://www.diariooficial.interior.gob.cl/ | Ministerio del Interior | — | — | PDF | diaria | libre (búsqueda manual) |

- **Prueba realizada (2026-12-06 01:29-01:33 -03):**
  - `curl -L https://dga.mop.gob.cl/derechos-de-agua/proteccion-de-las-fuentes/decretos-de-escasez-2/` → HTTP 200, 177.728 B. Bloque "Decretos declaración zona de escasez vigentes": **5 decretos, ninguno en la RM**: MOP N°179/2026 (Elqui, caduca 13-07-2027), N°184/2026 (Lluta Bajo, Arica y Parinacota, 24-07-2027), N°185/2026 (Choapa, 24-07-2027), N°177/2026 (Limarí, 10-07-2027), N°93/2026 (Chiloé, 16-03-2027).
  - Planilla XLS: `uv run --with pandas --with xlrd python3 -I anexos/datos/pruebas/E/e5_dga_escasez.py historico.xls` (salida `e5_salida.txt`): 269 filas 2008-2026; **81 decretos han cubierto la RM**, el último **N°251 de 20-dic-2023 (Chacabuco / Til Til), caducó 20-dic-2024**. Vigentes por caducidad ≥ 2026-12-06: los mismos 5 de la página (doble chequeo página = planilla). RM vigentes: **0**.
  - Últimos de la RM que tocaron el Gran Santiago (todos caducados): N°160/2022 (San José de Maipo, Pirque, **Puente Alto, San Bernardo**, Isla de Maipo, Buin; caducó 22-sep-2023); N°178/2022 (**Pudahuel**; 17-oct-2023); N°161/2022 (Padre Hurtado, Peñaflor, Talagante, El Monte; 23-sep-2023).
  - Pendiente: la Junta de Vigilancia del Río Maipo 1ª Sección y Aguas Andinas pidieron el 26-may-2026 declarar escasez en la 1ª sección del Maipo ([El Mostrador, 5-jun-2026](https://www.elmostrador.cl/noticias/pais/2026/06/05/piden-declarar-escasez-hidrica-en-la-principal-cuenca-que-abastece-a-santiago/); [Emol, 3-jul-2026](https://www.emol.com/noticias/Nacional/2026/07/03/1204491/estres-hidrico-escasez-lluvias-embalses.html)). **No se encontró decreto dictado** en la página DGA ni en la planilla (al 4-sep-2026) [no verificado después de esa fecha en el Diario Oficial].
  - Código de Aguas, XML LeyChile versión 2026-10-09 (HTTP 200, 560.601 B), **art. 314 inc. 1°**: "El Presidente de la República, a petición y con informe de la Dirección General de Aguas, podrá declarar zonas de escasez hídrica ante una situación de severa sequía por un período máximo de un año, prorrogable sucesivamente, previo informe de la citada Dirección, para cada período de prórroga."
- **Cómo se lee (lista vigente, reproducible):**
  ```python
  # e5_dga_escasez.py: lee la planilla, normaliza la caducidad (texto "20 de diciembre de 2024" o fecha Excel)
  vig = t[(t.cad >= pd.Timestamp('2026-12-06')) & t.region.str.contains('Metropolitana')]
  # comunas: buscar los nombres de las 34 comunas del corte en la columna 'zona' (texto libre: "Comunas de ...", "Provincia de ...")
  ```
  Ojo: la columna `zona` es texto libre (comunas, provincias, cuencas o sectores hidrogeológicos): hay que mapear provincia → comunas (Provincia de Santiago = 32 comunas; Cordillera = Puente Alto, Pirque, San José de Maipo; Maipo = San Bernardo, Buin, Calera de Tango, Paine).
- **`fuente.buscar` propuesto (frase literal):** para la norma: `"podrá declarar zonas de escasez hídrica ante una situación de severa sequía por un período máximo de un año"` (Código de Aguas art. 314, idNorma 5605). Para cada decreto (título en la página DGA y en LeyChile): `"declara zona de escasez hídrica"`.
- **Especies de bajo riego (ajuste de copa de R17):**
  - **Oficial nacional:** no se encontró una guía MINVU o CONAF vigente con una lista de especies por requerimiento hídrico. El estudio MINVU "Arbolado urbano como elemento estructurante del paisaje natural urbano" (https://www.minvu.gob.cl/wp-content/uploads/2021/04/Informe-Final-Arbolado-urbano-como-elemento-estructurante-del-paisaje-natural-urbano.pdf, 121 págs., bajado y revisado) define la variable "tolerancia a la sequía" (días que soporta sin agua) pero su tabla de especies (Tabla 11) es por macrozona, sin valor hídrico por especie.
  - **Programa de Arborización Urbana 2026 RM (CONAF):** 18.000 plantas a los 52 municipios, 14.000 nativas "como quillay, maitén y algarrobo, … seleccionadas por su alta resistencia hídrica" ([CNN Chile](https://www.cnnchile.com/pais/programa-arborizacion-urbana-2026-se-entregaran-18-mil-plantas-a-los-52-municipios-de-la-region-metropolitana/); la frase es del medio, no cita textual de CONAF; B).
  - **Municipal oficial (Lo Barnechea, DIMAO, 21-mar-2022):** https://lobarnechea.cl/wp-content/uploads/2022/03/Manual-de-especies-recomendadas-y-arbolado-urbano-21032022-.pdf (82 págs.) lista 32 árboles "recomendados … en relación a sus bajos requerimientos hídricos", con ficha de riego. Nativos: Algarrobo chileno (*Prosopis chilensis*, "Riego: bajo", "extremadamente eficiente con el consumo de agua"), Espino (*Acacia caven*), Chañar (*Geoffroea decorticans*), Quillay (*Quillaja saponaria*), Maitén (*Maytenus boaria*), Molle (*Schinus latifolius*), Peumo (*Cryptocarya alba*), Belloto del norte (*Beilschmiedia miersii*), Patagua, Pimiento (*Schinus molle*), Acacia visco; exóticos: Tipuana, Jacaranda, Brachychiton, Parkinsonia, Algarrobo europeo, Gleditsia, Sófora, entre otros. No recomienda por alto requerimiento hídrico: castaño de la India, liquidámbar, tulipero, acer japonés, magnolio, coníferas. (La asignación riego ↔ especie del PDF en dos columnas no se pudo extraer de forma confiable con `pdftotext`, salvo el algarrobo: revisar las fichas a mano antes de cargar valores por especie.)
- **Valor obtenido:** `ctx.escasez_hidrica = false` para las 34 comunas del Gran Santiago al 2026-12-06. **Confianza A** (página DGA y planilla coinciden).
- **Cómo entra al código:** R17 → `fuente: {norma: "Código de Aguas, art. 314; decretos MOP de zona de escasez hídrica (lista DGA)", articulo: "314", url: "https://dga.mop.gob.cl/derechos-de-agua/proteccion-de-las-fuentes/decretos-de-escasez-2/", texto: "podrá declarar zonas de escasez hídrica ante una situación de severa sequía por un período máximo de un año"}`, `confianza: A`; `ctx.escasez_hidrica` por comuna desde la planilla (filtro caducidad ≥ fecha del plan). Dado que hoy es `false`, mostrar R17 como "no aplica (sin decreto vigente; solicitud Maipo pendiente desde may-2026)". El ajuste `especie: "nativa de bajo riego"` puede citar el programa CONAF 2026 (quillay, maitén, algarrobo) y la lista de Lo Barnechea; `opex_factor 0,6` y `copa_madura_factor 0,8` siguen S.
- **Riesgos y límites:** la planilla se actualiza a mano (última 4-sep-2026): si sale el decreto del Maipo, cubriría la 1ª sección (probablemente Puente Alto, Pirque, San José de Maipo, San Bernardo, como en 2021-2022), no las 32 comunas de la provincia de Santiago; el texto de `zona` no es estructurado; la guía de especies citada es municipal, no nacional.

### 6. Islas de calor y temperatura superficial (nuevo, para validar la sombra)

- **Para qué lo usa la tubería:** validar la física de sombra/árboles (`fisica.ts`) y priorizar celdas calientes: hoy la sombra es geométrica y no hay dato térmico. Propuesta: (a) LST Landsat por celda de 30 m como *proxy* de dónde hace más calor a las 11:30 de un día de verano; (b) Aura por manzana (temperatura del **aire**, isla de calor, Humidex, zona climática local) como capa de beneficio y de validación; (c) cifra GORE (1,26 M personas en islas de calor) como contexto del hito.
- **Estado hoy:** ausente → **Landsat y Aura funcionan sin login** (A para el dato satelital; B para Aura, modelo académico).
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | Landsat 8/9 Collection 2 Level-2, banda ST (`lwir11`) vía STAC | https://planetarycomputer.microsoft.com/api/stac/v1 (colección `landsat-c2-l2`; firma pública: `https://planetarycomputer.microsoft.com/api/sas/v1/sign?href=…`) | USGS, espejo Microsoft Planetary Computer | dominio público (USGS) | todo Gran Santiago (path/row 233/083) | COG GeoTIFF 30 m (uint16; K = DN × 0,00341802 + 149) | cada 8 días combinando L8+L9; ~14:33 UTC (11:33 hora de verano) | libre, sin cuenta |
  | Landsat C2 L2 original | https://earthexplorer.usgs.gov/ ; s3://usgs-landsat/collection02/ | USGS | dominio público | ídem | COG | ídem | EarthExplorer exige cuenta; el bucket S3 es *requester pays* |
  | **Aura** (temperatura del aire, isla de calor, Humidex y ZCL por manzana) | https://auramodel.cl/descargas ; API pública `https://api.auramodel.cl/v1/descargas/opciones`, `/v1/temperatura/stats`, `/v1/temperatura/actual/{manzana_id}?estacion=verano&hora=dia` | U. de Chile + CR2 + GORE RM | **CC BY 4.0** (según `/v1/descargas/opciones`) | 53.004 manzanas, 58 comunas; Santiago 1.470 | GPKG o CSV por comuna (descarga) / JSON (API) | — | descarga masiva: formulario con nombre, correo, institución y captcha Turnstile (link 7 días, 3 descargas); API por manzana: libre |
  | PIVA GORE RM (1.257.000 personas en islas de calor, mediciones 2018-2020; 3,7 → 11,7 m²/hab en 10 años) | prensa: https://eldinamo.cl/pais/2026/12/01/ante-calor-extremo-santiago-presenta-plan-que-permitiria-triplicar-las-areas-verdes-por-habitante | GORE RM | — | RM | — | 1-dic-2026 | **documento primario no encontrado** en gobiernosantiago.cl [no verificado] |

- **Prueba realizada (2026-12-06 01:32-01:38 -03):**
  - Landsat: `uv run --with pystac-client --with rasterio --with pyproj python3 -I anexos/datos/pruebas/E/e6_landsat_lst.py 2026-01-01/2026-02-28` (lee 5 píxeles por rango HTTP, no baja la escena; salida `e6_salida.txt`). 4 escenas con nubes < 10 %; elegida **LC08_L2SP_233083_20260211_02_T1** (11-feb-2026 14:33 UTC, nubes 0,29 %), CRS EPSG:32619, 30 m. LST:

    | Punto | lon, lat | LST (°C) |
    |---|---|---|
    | Plaza de Armas | −70,6506, −33,4378 | 35,4 |
    | Parque Forestal | −70,6400, −33,4355 | 31,0 |
    | Cerro Santa Lucía | −70,6435, −33,4404 | 30,7 |
    | Parque O'Higgins | −70,6600, −33,4640 | 34,7 |
    | Alameda / Estación Central | −70,6790, −33,4515 | 38,8 |

    Diferencia vegetado vs. pavimentado ≈ 8 °C (Santa Lucía 30,7 vs Alameda poniente 38,8): coherente con el orden esperado. (El punto de Parque O'Higgins puede caer en la elipse pavimentada.)
  - Aura: `python3 -I anexos/datos/pruebas/E/e6b_aura_api.py <rm.csv>` (salida `e6b_salida.txt`). `/v1/descargas/opciones` → HTTP 200: licencia CC BY 4.0, 53.004 manzanas, cita sugerida "Plataforma AURA. Datos de clima urbano a escala de manzana, Región Metropolitana de Santiago. Universidad de Chile, Centro de Ciencia del Clima y la Resiliencia (CR2) y Gobierno Regional Metropolitano de Santiago. https://auramodel.cl"; campos `manzana_id, comuna, macrozona, zcl, temp_verano_dia/noche, temp_invierno_dia/noche, isla_calor_verano_dia/noche, isla_calor_invierno_dia/noche, confort_termico`. `/v1/temperatura/stats`: promedio RM verano día 28,93 °C, noche 19,80 °C. **18 de 20 MANZENT del Censo 2024 de Santiago existen en Aura** (el `manzana_id` es el mismo código de manzana censal). Muestra: `13101071002016` B3 verano día 29,79 / noche 20,23 °C; `13101021005015` B2 30,22 / 22,55; `13101111003002` B6 28,51 / 20,97.
  - **Aura sí publica datos descargables** (GPKG/CSV por comuna, CC BY 4.0), pero la descarga masiva pide formulario con datos personales y captcha: **no se hizo** (lo tiene que pedir una persona del equipo, una solicitud por comuna).
- **Cómo se lee:**
  ```python
  # Landsat: ver e6_landsat_lst.py (pystac-client + firma SAS pública + rasterio.sample)
  lst_c = dn * 0.00341802 + 149.0 - 273.15
  # Aura por manzana (API, solo para muestras; para Gran Santiago pedir el CSV por comuna):
  # GET https://api.auramodel.cl/v1/temperatura/actual/13101071002016?estacion=verano&hora=dia → {"temperatura": 29.79, "zcl_actual": "B3"}
  # unir a la tubería por manzent = manzana_id
  ```
- **Valor obtenido:** LST 30,7-38,8 °C en 5 puntos de Santiago centro (11-feb-2026, 11:33); Aura temperatura del aire verano día ~29,5-30,2 °C por manzana en Santiago. **Confianza:** A (Landsat, dato físico; ojo: temperatura de superficie, no del aire), B (Aura: modelo publicado por U. de Chile/CR2/GORE).
- **Cómo entra al código:** nuevo campo por manzana `aura_isla_calor_verano_dia` y `aura_humidex` (de la descarga por comuna) en el esquema `'manzana'`; úsese como multiplicador de beneficio de sombra (árbol, toldo) y como validación: correlación entre `sombra_m2` modelada y LST/aire por manzana. Nuevo script de tubería `lst_landsat.py` que guarda la mediana de LST de enero-febrero por celda (varias escenas, filtro QA_PIXEL de nubes) para Gran Santiago. Hito GORE: dejar `piva_gore_rm` en B con la URL de prensa hasta tener el documento.
- **Riesgos y límites:** LST es temperatura de superficie a media mañana (no máxima de la tarde ni del aire) y a 30 m (resample de 100 m TIRS); techos metálicos dan LST alta aunque la calle esté fresca; Aura no permite bajar todo sin formulario y la API no debe usarse para barrer 53.000 manzanas (pedir el archivo); falta el documento primario del PIVA.

### 7. Área verde por habitante (hito GORE)

- **Para qué lo usa la tubería:** `hitos.json` → `piva_gore_rm` (`indicador: area_verde_m2_hab`, `meta: 11.7`, `linea_base: {v: 3.7, fuente: "PIVA GORE RM (promedio regional)", conf: B}`); `generar.py` ya lee de SINIM `superficie_parques_urbanos_2024_m2` y `superficie_plazas_2024_m2` para `comunas.json`.
- **Estado hoy:** B (cifra de prensa) → **línea base comunal oficial A disponible (SIEDU, pero vieja)** + SINIM 2024 como segunda fuente (B).
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | SIEDU, indicador **BPU_29** "Superficie de áreas verdes públicas por habitante" (m²/hab; estándar CNDU "desde 10 m²/hab") | matriz: https://geodatos.ine.cl/Geografia_APPS/Publico/matriz_siedu_publicacion.xlsm (enlazada desde https://www.ine.gob.cl/herramientas/portal-de-mapas/siedu y https://www.ine.gob.cl/estadisticas/medio-ambiente/sistema-de-indicadores-y-estandares-de-desarrollo-urbano) | INE + MINVU + CNDU | CC BY-SA 4.0 (INE) | 117 comunas de capitales regionales y conurbaciones; **las 34 del Gran Santiago** | XLSM 516 KB (hojas `LÍNEA DE BASE` … `QUINTA MEDICIÓN`) | archivo modificado 21-sep-2026; **BPU_29 solo en línea de base** (población Censo 2017, según el manual de metadatos) | libre |
  | Cartografía SIEDU 5ª medición | https://www.ine.gob.cl/docs/default-source/sistema-de-indicadores-y-estandares-de-desarrollo-urbano/cartografia/5-medici%c3%b3n/cartografia-siedu-5-medici%c3%b3n.zip | INE | CC BY-SA 4.0 | ídem | ZIP | — | libre [no bajado] |
  | SINIM 2024 (parques urbanos + plazas, m²) | https://datos.sinim.gov.cl/ [URL no verificada en esta sesión] (ya en `data/social/indicadores/sinim.parquet` del repo, columnas `superficie_parques_urbanos_2024_m2`, `superficie_plazas_2024_m2`, `m2_areas_verdes_por_hab_2024`, `areas_verdes_dato_sospechoso`) | SUBDERE (autorreporte municipal) | — | 345 comunas | parquet (repo) | 2024 | libre |
  | PIVA GORE RM (3,7 m²/hab regional → 11,7) | prensa: https://eldinamo.cl/pais/2026/12/01/ante-calor-extremo-santiago-presenta-plan-que-permitiria-triplicar-las-areas-verdes-por-habitante | GORE RM | — | RM | — | 1-dic-2026 | documento primario no encontrado |

- **Prueba realizada (2026-12-06 01:36-01:40 -03):**
  - `curl -o matriz.xlsm https://geodatos.ine.cl/Geografia_APPS/Publico/matriz_siedu_publicacion.xlsm` → HTTP 200, 516.275 B. `uv run --with pandas --with openpyxl python3 -I anexos/datos/pruebas/E/e7_siedu.py matriz.xlsm` (salida `e7_salida.txt`): columna 13, `ID INDICADOR = BPU_29`, `MEDIDA = m²/hab`; **117/117 comunas con dato en línea de base; 0 en la 2ª a 5ª medición** ("Sin medición").
  - Valores línea de base (m²/hab): **Santiago 4,64**; Providencia 14,94; Vitacura 18,67; Recoleta 18,58 (incluye Parque Metropolitano); Lo Barnechea 15,21; Cerrillos 14,58; La Reina 13,99; Huechuraba 10,78; Ñuñoa 2,44; El Bosque 2,03; San Miguel 1,97; La Cisterna 1,78; Independencia 1,55; Puente Alto 4,41; San Bernardo 4,07; La Pintana 3,47. Solo 7 de las 34 comunas del corte llegan al estándar de 10 m²/hab (Cerrillos, Huechuraba, La Reina, Lo Barnechea, Providencia, Recoleta, Vitacura).
  - **Doble chequeo** con SINIM 2024 / Censo 2024 (`anexos/datos/pruebas/E/e7b_sinim_av.py`, salida `e7b_salida.txt`): Santiago (1.592.984 m² parques + 756.436 m² plazas) / 438.856 hab = **5,35 m²/hab** (SIEDU 4,64); Providencia 20,17 (14,94); Vitacura 7,69 (18,67: SINIM no cuenta los parques que SIEDU sí); Ñuñoa 2,65 (2,44); La Pintana 4,31 (3,47); Puente Alto 6,56 (4,41). Orden de magnitud consistente en Santiago, Ñuñoa, La Pintana; discrepancias grandes en comunas con parques metropolitanos (definiciones distintas).
- **Cómo se lee:** ver `e7_siedu.py` (hoja `LÍNEA DE BASE`, fila 10 = `ID INDICADOR`, columna con `BPU_29`; CUT en la columna 6; datos desde la fila 14). La tabla por ciudad (fila de "GRAN SANTIAGO | 13001") está en otro bloque con otro orden de columnas: **no se pudo leer un valor de BPU_29 para la ciudad** sin ambigüedad.
- **Valor obtenido:** Santiago 4,64 m²/hab (SIEDU línea base, A pero con población 2017); 5,35 m²/hab (SINIM 2024 / Censo 2024, B).
- **Cómo entra al código:** en `comunas.json` agregar `av_m2_hab_siedu` (BPU_29, A, año base de la línea de base) junto a `m2_areas_verdes_por_hab_2024` de SINIM (B); en `hitos.json` → `piva_gore_rm.linea_base` mantener 3,7 regional (B, prensa) y agregar `linea_base_comuna: {v: 4.64, fuente: "SIEDU INE-MINVU-CNDU, BPU_29, línea de base", url: "https://geodatos.ine.cl/Geografia_APPS/Publico/matriz_siedu_publicacion.xlsm", conf: "A"}`. Para el avance del plan en el corte: m² de plaza nueva (estacionamiento → plaza) / población del corte (Censo 2024 por manzana).
- **Riesgos y límites:** SIEDU BPU_29 no se actualizó después de la línea de base (población 2017); SINIM es autorreporte municipal con bandera `areas_verdes_dato_sospechoso`; la meta 11,7 es regional y de prensa; definiciones distintas (área verde pública "consolidada" vs. parques + plazas declarados).

### 8. Nuevos datos útiles

#### 8.1 Calidad del aire SINCA por estación (nuevo)
- **Para qué lo usa la tubería:** contexto de salud por comuna y co-beneficio de árboles/zona 30 (PM2,5); hoy ausente. No es regla: es indicador de contexto en `comunas.json`.
- **Estado hoy:** ausente → **funciona sin login (A)**.
- **Fuente:** SINCA, MMA. Ficha de estación: https://sinca.mma.gob.cl/index.php/estacion/index/key/D14 (título "Estación Parque O'Higgins"). Export CSV directo (sin login): `https://sinca.mma.gob.cl/cgi-bin/APUB-MMA/apub.tsindico2.cgi?outtype=xcl&macro=./RM/D14/Cal/PM25//PM25.diario.diario.ic&from=250101&to=251231&path=/usr/airviro/data/CONAMA/&lang=esp&rsrc=&macropath=` (cambiar `D14` por la estación y `PM25` por `PM10`, `O3`, etc.). Formato: CSV `;` con columnas `FECHA (YYMMDD);HORA (HHMM);Registros validados;Registros preliminares;Registros no validados`. Cobertura: ~11 estaciones de la red MACAM en Gran Santiago [número no verificado], datos horarios y diarios.
- **Prueba (2026-12-06 01:37 -03):** HTTP 200, 6.586 B, 365 líneas. `python3 -I anexos/datos/pruebas/E/e8_sinca.py pm25.csv` (salida `e8_salida.txt`): Parque O'Higgins 2025: 354 días con dato, **promedio 21,1 µg/m³ PM2,5**, máximo 70, **20 días sobre 50 µg/m³** (umbral diario de la norma primaria de MP2,5, DS 12/2011 MMA [artículo no verificado en esta sesión]). Muestra: 250101 → 11; 250710 → 53; 250712 → 65.
- **Cómo entra:** `comunas.json` → `pm25_media_anual` de la estación más cercana (C para la comuna, A para la estación).
- **Riesgos:** pocas estaciones (asignación por cercanía); el CGI es antiguo y puede cambiar; respetar baja frecuencia de consulta.

#### 8.2 Plan de Prevención y Descontaminación Atmosférica RM (nuevo, contexto)
- DS 31/2016 MMA, publicado en el Diario Oficial el 24-nov-2017: https://www.diariooficial.interior.gob.cl/publicaciones/2017/11/24/41916/01/1297693.pdf; LeyChile idNorma 1111283 según copia FAOLEX (https://faolex.fao.org/docs/pdf/chi172345.pdf). **Prueba:** `curl "https://www.leychile.cl/Consulta/obtxml?opt=7&idNorma=1111283"` → **HTTP 401** (1.536 B) a las 01:39; no se pudo leer el texto vigente ni verificar artículos sobre arborización o calefacción [no verificado]. Útil para Jean solo como contexto (restricción de leña, episodios críticos), no como regla de la tubería.

#### 8.3 Aura por manzana (ver ítem 6)
- Lo más útil nuevo: **temperatura del aire, isla de calor y Humidex por manzana censal, CC BY 4.0**, con el mismo código `MANZENT` del Censo 2024 (18/20 coinciden en Santiago). Pedir los CSV por comuna (formulario) da la capa de calor por manzana para todo el Gran Santiago sin modelar nada.

#### 8.4 Materialidad del techo por manzana (ver ítem 2)
- `n_mat_techo_zinc`, `n_mat_techo_fonolita`, `n_mat_techo_precarios` del Censo 2024 por manzana permiten focalizar "techo frío" en manzanas con techo metálico (que además son las más calientes): Cerro Navia 77,5 %, San Ramón 75,2 % de viviendas con techo liviano vs. Las Condes 6,1 %. Reemplaza el proxy `class` de Overture para material de cubierta a nivel de manzana.

#### 8.5 Pobreza comunal SAE 2024 (ver ítem 2)
- `SAE_ingresos_2024.xlsx` y `SAE_multidimensional_2024.xlsx` (MDSF, Casen 2024): ingresos y multidimensional por comuna con intervalo de confianza; más reciente que el IPS 2022 (cuyo PDF hoy está roto).

---

## F · Normas urbanas, planes reguladores y patrimonio (6-dic-2026)

**Commit de main revisado:** 5af9336 (los archivos de datos y reglas leídos no cambian desde 12e05e9)

Archivos del repo leídos (solo lectura, `git show origin/main:`): `scripts/sim/sector2050/reglas.yaml`, `compilar_reglas.py`, `scripts/sim/normativa/prep_zonas.py`, `data/urbano/CATALOGO.md`, `data/neteo/accesibilidad/reglas.json`, `data/sim/normativa/web/prc/{13101,13123}.geojson`, `altura_lite.geojson`, `data/urbano/web/{cmn_monumentos_poligonos,ipt_patrimonio_zch,ipt_patrimonio_ich}.geojson`. Pruebas en `anexos/datos/pruebas/F/`; descargas en `/tmp/claude-1000/s/856672935749/scratchpad/datos_descargas/F/`.

**Cómo se leyó BCN.** `curl` a bcn.cl y nuevo.leychile.cl devuelve **HTTP 401** (01:20 -03) y WebFetch solo ve la página de carga en JavaScript. El texto vigente se leyó con el servicio JSON que usa la propia página (`https://nuevo.leychile.cl/servicios/Navegar/get_norma_json?idNorma=<id>`), en una pestaña de Chrome abierta en bcn.cl, sin credenciales (script `anexos/datos/pruebas/F/f5_bcn_frases_navegador.js`). Las tablas de BCN son **imágenes** (`https://servicios-leychile.bcn.cl/Navegar/imagen/JPG/<n>.jpg`, bajadas con curl, HTTP 200). Segunda fuente independiente para la OGUC: el texto compilado por MINVU, `https://www.minvu.gob.cl/wp-content/uploads/2019/05/OGUC-Marzo-2026-D.S.-N%C2%B02-D.O.-16-03-2026.pdf` (HTTP 200, 3,48 MB, 27.535 líneas con `pdftotext -layout`; no incluye el DS 68).

**Ojo con el compilador.** BCN intercala notas de modificación dentro del texto (p. ej. "cualquiera sea Decreto 33, VIVIENDAArt. 2D.O. 08.04.2014su propietario"). Una frase de `fuente.buscar` que cruce una nota no se encuentra. Todas las frases propuestas abajo se probaron en el texto BCN del 6-dic y aparecen **exactamente 1 vez** y sin nota en medio. No pude probarlas contra el extracto Croma local (`data/sim/normativa/raw/…/30a917ac6e8a1401.json` no está en git). Si el extracto Croma del Título 5 está trunco (lo dice R04), R08 seguirá sin encontrarse: hay que re-extraer la OGUC (versión 02-OCT-2026) o agregar el PDF MINVU como `texto`.

### Resumen

| Ítem | Mejor fuente | Prueba | Confianza propuesta | Acción para Jean |
|---|---|---|---|---|
| 1 Estado OGUC | BCN idNorma=8201, "Última Versión 02-OCT-2026, Decreto 68" | OK (texto BCN + PDF MINVU mar-2026) | A | El DS 68 **no toca** 2.1.31, 2.2.8, 2.6.3 ni 5.1.2. Sigue impugnado ante el TC (admisible 11-nov; sin sentencia hallada). Cambiar `buscar` de R01, R08 y R15 (frases abajo) y re-extraer la OGUC; `version_consultada` → 2026-10-02 |
| 2 Ancho libre peatonal | OGUC 2.2.8 n.º 1 (tabla, imagen BCN 166492) + PDF MINVU | OK, doble fuente | A para 1,20 m | `ancho_min_m: 1.2` queda. La excepción de 0,90 m **no** sirve para obstáculos nuevos (árbol o toldo); agregar el n.º 9 e) y el inciso de ocupación de BNUP |
| 3 PRC como datos | MINVU IDE `IPT/PRC_RM_Norte` y `PRC_RM_Sur` (la misma que ya se usa) | OK: Santiago 192 y Providencia 270 polígonos, iguales al repo | A para la zona; C para el uso; sin altura | No hay capa oficial abierta con altura por zona para Gran Santiago (solo Lo Barnechea, `AMAXED`). **Nuevo:** `IPT/Áreas_verdes_IPT` (5.227 polígonos en el bbox) para R01. Providencia trae los usos como "Según art. 2.3 de la Ordenanza Local": `uso_simpl` no sirve ahí |
| 4 PRMS | Zonificación: MINVU IDE `IPT/PRMS/5`. **Vialidad estructurante:** MINVU AGOL `PRMS_AGOL_2024/7` (3.630 tramos, 3.246 en el bbox; TRONCAL/EXPRESA) | OK | A (oficial MINVU/SERVIU RM; sin licencia declarada) | Usar la capa 7 en R10 en vez de `objeto.clase` de OSM |
| 5 Patrimonio | CMN `Polígonos_Oficiales_Monumentos_Nacionales_1` (editada 2026-10-22) + MINVU IDE `IPT/Patrimonio` | OK: 206 polígonos en el bbox, **idénticos al repo**; el decreto más nuevo es del 12-08-2026 | A (cartografía "referencial" según el CMN) | No hay capa más reciente. Sumar los **puntos** CMN para los MH sin polígono |
| 6 Ley 21.442 / 17.288 | BCN 1174663 (versión 2026-09-23) y 28892 (versión 2026-11-01) | OK | A | K_COPROP: art. 14 n.º 14-15 + art. 15 (cuadro): 50 % + 1 de los derechos (alteración de bienes comunes) o 66 % (construcción en bienes comunes). K_CMN: arts. 11-12 (MH) y 30 (ZT) |
| 7 Ley 21.172 | BCN 1135160 (versión única 2019-08-20) | OK | A | La frase de R14 está verificada. Plazo de 5 meses desde la calificación de desecho, "salvo… casos justificados". El municipio puede retirar a costa del operador |
| 8 Nuevos | OGUC 2.6.3 (rasante 70° en la RM), 2.3.2 (aceras de 2,00 m en adecuaciones de vías), Ley 18.695 arts. 36 y 65 j)/k), Ley 21.850, DS 10/2026 | Parcial | A/B | R16 y R21 pueden pasar a "verificada" (frases abajo). Rasantes: dato que el visor dice no tener |

---

#### 1. Estado de la OGUC (DS 68/2026) y frases para R01, R08 y R15

- **Para qué lo usa la tubería:** `reglas.yaml` R01 (2.1.31), R02/R03 (2.6.3), R04 (2.1.24), R08 (5.1.2), R15 (2.2.8); `compilar_reglas.py` busca `fuente.buscar` en `texto: oguc` (extracto Croma de BCN), `tramitacion` (Z15) o `accesibilidad` (NETEO).
- **Estado hoy:** R01, R08 y R15 están en "interpretada"; R08 y R15 buscan su frase en JSON derivados (Z15, NETEO), no en la norma.
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | BCN Ley Chile (texto vigente) | https://www.bcn.cl/leychile/navegar?idNorma=8201 ; JSON: https://nuevo.leychile.cl/servicios/Navegar/get_norma_json?idNorma=8201 | Biblioteca del Congreso Nacional | Texto legal (público) | Nacional | HTML/JSON (1,8 MB); tablas como JPG | Última versión 02-OCT-2026 (DS 68) | Libre desde el navegador; curl/urllib → 401 |
  | OGUC compilada por MINVU | https://www.minvu.gob.cl/wp-content/uploads/2019/05/OGUC-Marzo-2026-D.S.-N%C2%B02-D.O.-16-03-2026.pdf | MINVU | Público | Nacional | PDF con texto (tablas en texto) | Marzo 2026 (hasta DS 2, D.O. 16-03-2026; **sin DS 68**) | Libre, curl 200 |

- **Hechos verificados (BCN, 6-dic-2026):**
  - Encabezado: "Versión: Última Versión - 02-OCT-2026" y "Última modificación: 02-OCT-2026 - Decreto 68". Versiones vigentes en metadatos: desde 2026-10-02 (última), 2026-06-22 (intermedia), 2026-04-25 (intermedia; DS 10/2026 entra en vigencia), 2026-03-16.
  - El DS 68 (notas "D.O. 02.10.2026") modifica solo los arts. **1.5.1, 2.1.17, 2.1.22, 2.4.1, 2.6.4, 2.6.5, 2.6.6 (suprimido), 2.6.7, 2.6.9, 2.6.19, 5.1.1, 7.2.1 y 7.2.3** (cada nota se asignó al último encabezado "Artículo x.x.x" que la precede). Toca densidad (coeficiente 2,8 hab/viv y 1,4 bien localizado), estacionamientos y conjunto armónico. **No cambia 2.1.31, 2.2.8, 2.6.3 ni 5.1.2.**
  - Toma de razón de Contraloría con alcances (OF186904/2026, 1-oct-2026) y publicación en el D.O. el 2-oct-2026 según prensa: https://www.latercera.com/nacional/noticia/reves-para-los-alcaldes-contraloria-toma-razon-de-cambios-del-minvu-a-la-ordenanza-de-urbanismo-y-construcciones-cuestionados-por-municipios/ y https://www.ecija.com/actualidad-insights/nuevas-reglas-para-el-desarrollo-inmobiliario-en-chile-que-cambia-con-la-modificacion-de-la-oguc/ . **Vigente pero impugnado:** requerimiento de 46 diputados ante el TC, declarado admisible el 11-nov-2026 (https://www.emol.com/noticias/Economia/2026/11/11/1216821/tc-admite-requerimiento-ordenanza-construccion.html); Contraloría defendió el decreto ante el TC (https://www.biobiochile.cl/noticias/nacional/chile/2026/11/21/contraloria-defiende-ante-el-tc-decreto-del-minvu-y-descarta-vulneracion-a-autonomia-municipal.shtml); al 23-nov faltaba fijar la vista de la causa (https://emol.com/noticias/Economia/2026/11/23/1217879/batalla-oguc-descargos-tribunal-constitucional.html). **[no verificado]** si hay sentencia o suspensión en diciembre: no la encontré y no consulté tribunalconstitucional.cl. Hay además una acción de la Fundación Defendamos la Ciudad pidiendo dejar sin efecto el decreto (https://www.df.cl/empresas/construccion/fundacion-defendamos-la-ciudad-solicita-hacerse-parte-en-juicio-contra).
  - **Nuevo (2026):** el DS 10/2026 (D.O. 23-02-2026, vigente desde el 25-04-2026) crea el Capítulo 1.6, "Técnicas habilitantes alternativas a la autorización o permiso" (art. 1.6.1: habilitan obras "sin requerir la dictación previa de un permiso", p. ej. con declaración jurada). No modifica 5.1.2. **[no verificado]** si cubre techo frío o FV.
- **Texto literal vigente (BCN, versión 02-OCT-2026) y frase propuesta:**
  - **R01 · 2.1.31:** "El tipo de uso Area Verde definida en los Instrumentos de Planificación Territorial se refiere a los parques, plazas y áreas libres destinadas a área verde, que no son Bienes Nacionales de uso público, cualquiera sea su propietario…". Más abajo: "Las áreas verdes públicas o privadas señaladas como tales en los Instrumentos de Planificación Territorial sólo podrán ser destinadas a otros usos mediante modificación…". Ojo: BCN escribe **"Area"** sin tilde y MINVU "Área"; la frase actual de R01 ya aparece en BCN.
    - `buscar` propuesto: **`que no son Bienes Nacionales de uso público`** (1 aparición en BCN y 1 en MINVU; no depende de la tilde).
    - Para la exclusión, mejor: **`sólo podrán ser destinadas a otros usos mediante modificación`** (1 en BCN).
    - Lo que sigue siendo interpretación: que el PRC prohíba el uso. La regla puede pasar a "verificada" en la cita, pero `uso_simpl` sigue siendo heurístico (ver ítem 3).
  - **R08 · 5.1.2:** "El permiso no será necesario cuando se trate de: 1. Obras de carácter no estructural al interior o en la fachada de una edificación existente… 2. Elementos exteriores sobrepuestos que no requieran cimientos. 3. Cierros… 4. Obras de mantención. …". **No hay numeral que nombre la "cubierta"**: el n.º 1 habla de "interior o fachada". El techo frío entra como n.º 4 (pintura o recubrimiento = mantención) o n.º 2 (membrana sobrepuesta sin cimientos). Eso es lectura nuestra.
    - `buscar` propuesto (con `texto: oguc`, no `tramitacion`): **`Elementos exteriores sobrepuestos que no requieran cimientos`**. Las 420 letras de extracto alcanzan a mostrar "4. Obras de mantención.".
    - Confianza honesta: verificada la cita, **interpretada** la aplicación a techo frío. Recomiendo dejar R08 en "interpretada", con la cita BCN en lugar de Z15.
    - Cierre del artículo (también literal): "la ejecución de las obras que no requieren permiso… no exime al propietario del cumplimento de todas y cada una de las normas legales…".
  - **R15 · 2.2.8:** ver ítem 2. Frases propuestas (`texto: oguc`):
    - **`deberán instalarse en la acera a un costado de la ruta accesible, alineados con la solera`** (n.º 9 e).
    - **`sean temporales o permanentes, no podrán interrumpir o entorpecer la ruta accesible`** (inciso de ocupación del espacio público). Es la base literal de la exclusión de toldos y mobiliario.
    - El 1,20 m está **solo en la tabla-imagen**, así que ninguna frase de BCN lo contiene: "con un mínimo de 1,20 m" aparece 1 vez, pero en el n.º 2 b), que trata del ancho de la **rampa**.
  - **R02/R03 · 2.6.3 (sin cambios):** las frases actuales `paneles solares, los que no podrán sobrepasar los 2 m de` y `no ocupen más del 25% de la superficie` aparecen 1 vez en BCN 02-OCT-2026 y 1 vez en MINVU.
- **Prueba realizada:**
  - 2026-12-06 01:21 -03: `curl -L …OGUC-Marzo-2026…pdf` → 200, 3.484.072 B. `pdftotext -layout` → `oguc_mar2026.txt`.
  - `python3 -I anexos/datos/pruebas/F/f0_frases_oguc_minvu.py …/minvu_oguc/oguc_mar2026.txt` → conteos 1 en todas las frases propuestas. "Area" sin tilde da 0 y "Ancho de la vereda, con un mínimo de 1,20 m" da 0 (tabla partida en columnas).
  - 01:22-01:40: `anexos/datos/pruebas/F/f5_bcn_frases_navegador.js` en Chrome → `{"8201":{"v":"Última Versión 2026-10-02","f":"1,1,1,1,1,1,1,1,1,1,1,1,0"}, "28892":{"v":"Última Versión 2026-11-01","f":"1,1,1,1"}, "251693":{"v":"Última Versión 2026-08-12","f":"1,1"}, "1135160":{"v":"Única 2019-08-20","f":"1,1"}, "1174663":{"v":"Última Versión 2026-09-23","f":"1,1,1"}}`. El 0 final de 8201 es "Ancho de la vereda" (tabla-imagen).
- **Cómo se lee:** `python3 -I f0_frases_oguc_minvu.py <oguc.txt>` (frase → conteo + contexto); o el JS de f5 en una pestaña de bcn.cl.
- **Confianza propuesta:** A para los textos citados (dos fuentes oficiales coinciden en 2.1.31, 2.2.8, 2.6.3 y 5.1.2); la aplicación a cada medida queda como está (interpretada en R01 y R08).
- **Cómo entra al código:**
  - R01: `buscar: "que no son Bienes Nacionales de uso público"`.
  - R08: `texto: oguc`, `buscar: "Elementos exteriores sobrepuestos que no requieran cimientos"`, `articulo: "5.1.2 n.º 2 y 4"`.
  - R15: `texto: oguc`, `buscar: "sean temporales o permanentes, no podrán interrumpir o entorpecer la ruta accesible"`, `articulo: "2.2.8 n.º 1 (tabla) y n.º 9 e)"`.
  - En `parametros` o `version_consultada_defecto`: "BCN 02-OCT-2026 (DS 68)".
  - Re-extraer `oguc` con Croma (el texto cambió el 02-10-2026) o agregar a `texto()` una fuente `oguc_minvu` que lea el PDF MINVU (sirve para todo menos el DS 68, que no toca estas reglas).
- **Riesgos y límites:**
  - Si el TC acoge el requerimiento, cambian los artículos del DS 68, no los que usa El sector 2050.
  - El PDF MINVU de marzo de 2026 no incluye el DS 68.
  - BCN bloquea clientes automáticos (401), así que la re-extracción tiene que pasar por Croma o por el navegador.

#### 2. Ancho libre peatonal mínimo (OGUC 2.2.8)

- **Para qué lo usa la tubería:** R15, `constantes.ancho_min_m: 1.2`, `ocupa_m` por medida; `aplica_si: objeto.ancho_libre_m - regla.ocupa_m < regla.ancho_min_m`.
- **Estado hoy:** 1,2 m interpretada (vía NETEO ACC-01).
- **Valor obtenido (tabla de 2.2.8 n.º 1, "DIMENSIONES DE LA RUTA ACCESIBLE"):**
  - VEREDAS: "Ancho de la vereda, con un mínimo de 1,20 m." Altura libre mínima 2,10 m.
  - Circulaciones peatonales al interior de espacios públicos (plazas, parques, áreas verdes públicas): "Al menos una ruta accesible cuyo ancho corresponderá al ancho de la circulación, con un mínimo de 2,00 m."
  - Doble fuente: imagen BCN `https://servicios-leychile.bcn.cl/Navegar/imagen/JPG/166492.jpg` (HTTP 200, 22.891 B, leída) y PDF MINVU p. PLANIF. 2-17 (mayo 2023, DS 30/2023).
- **Casos y matices (literal, BCN y MINVU):**
  - Ámbito: "los nuevos espacios públicos y/o aquellos existentes que se remodelen".
  - Los elementos verticales (postes, señales, bolardos) "deberán instalarse en la acera a un costado de la ruta accesible, alineados con la solera". Alcorques: "protección cuyo nivel corresponderá al nivel de la vereda" (n.º 9 d). Rejillas y tapas de alcorque: separaciones ≤ 1,5 cm, y fuera de la ruta accesible (n.º 8).
  - Ocupación de BNUP: "Las autorizaciones que se concedan para la ocupación del espacio público, sean temporales o permanentes, no podrán interrumpir o entorpecer la ruta accesible ni el rebaje de vereda." Aplica a toldos y mesas.
  - Excepción de 0,90 m: en repavimentación o remodelación, si hay obstáculos "que no sea posible retirar, tales como árboles, postes…", "el ancho de la ruta accesible podrá ser rebajado a no menos de 0,90 m"; con aceras existentes < 0,90 m el ancho no es exigible. **Lectura para la tubería:** un árbol o toldo **nuevo** no es un obstáculo "que no sea posible retirar", así que la regla de 1,20 m es la correcta para candidatos nuevos y la de 0,90 m no aplica.
  - **Nuevo, 2.3.2 (DS 32/2024, D.O. 06-07-2024):** en obras de adecuación de vías existentes (redistribución de veredas y platabandas, gestión de velocidad, ciclovías): "aceras a ambos costados de la vía, con un ancho mínimo de 2,00 m., las que deberán considerar la respectiva ruta accesible"; el SERVIU puede autorizar menos. En zona 30 (zonas de tránsito calmado): "el ancho mínimo de las calzadas pavimentadas será de 3,50 m". Útil para `zona30` y `parking_a_plaza`.
- **Prueba realizada:** ver ítem 1 (f0, f5) más la imagen 166492 descargada con `curl` a las 01:3x.
- **Cómo se lee:** constante; no hay dato espacial. El ancho de vereda (`objeto.ancho_libre_m`) sigue viniendo de la tubería.
- **Confianza propuesta:** **A** para 1,20 m (vereda), 2,00 m (circulación en parques) y 2,10 m (altura libre).
- **Cómo entra al código:**
  - R15: `ancho_min_m: 1.2` con cita "OGUC 2.2.8 n.º 1, tabla (BCN img 166492; MINVU PLANIF. 2-17)".
  - Agregar `ancho_min_parque_m: 2.0` si se generan árboles dentro de plazas.
  - Toldo: medir `ocupa_m` en la franja junto a la solera (n.º 9 e) y nunca en la ruta.
- **Riesgos y límites:** "Ancho de la vereda, con un mínimo de 1,20 m" significa que toda la vereda es ruta; el árbol va en la platabanda o franja de solera, no en la vereda. Si `ancho_libre_m` mide la acera completa, la resta es correcta; si mide solo la vereda, el árbol no debería restar.

#### 3. Planes reguladores comunales (PRC) como datos

- **Para qué lo usa la tubería:**
  - `data/sim/normativa/web/prc/<cut>.geojson` (zona, usos, `uso_simpl`), que alimenta R01 (`objeto.area_verde_prohibida`).
  - `altura_lite.geojson` (OCUC ~2010), que alimenta R03 (`objeto.altura_ocuc_m`).
- **Estado hoy:**
  - Zona: A (MINVU). Uso: C (texto libre con heurística).
  - Altura: C/S (base ~2010; 633 zonas en 25 comunas, 272 con altura; Santiago 80 de ~150 zonas sin altura).
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | MINVU IDE PRC RM (la que ya se usa) | https://geoide.minvu.cl/server/rest/services/IPT/PRC_RM_Norte/FeatureServer y …/PRC_RM_Sur/FeatureServer | MINVU (IDE) | "Datos abiertos MINVU, uso libre con atribución" (según CATALOGO.md del repo; el servicio no trae texto de licencia) | Las 32 comunas de la Provincia de Santiago + Puente Alto, San Bernardo, Padre Hurtado, Colina, Talagante, etc.; La Pintana (1 polígono), San Ramón (4), Lo Espejo (5) y Quilicura (10) casi vacías | ArcGIS REST → GeoJSON; campos `ZONA, NOM, UPERM, UPROH, P_DO, N_DOC, T_DO` | Decretos 1989-2025 | Libre, sin login; tope de 2.000 registros por consulta (paginar) |
  | Misma IDE, Lo Barnechea con normas numéricas | …/PRC_RM_Norte/FeatureServer/13 | MINVU | ídem | 1 comuna | campos `AMAXED, RAS, DEN, CC, COS, ANTJ, DIST` | Decreto 0970, 09-10-2025 | Libre |
  | **Nuevo:** MINVU IDE Áreas verdes de IPT | https://geoide.minvu.cl/server/rest/services/IPT/%C3%81reas_verdes_IPT/FeatureServer/0 | MINVU | ídem | 38 comunas RM; 5.227 polígonos en el bbox de Gran Santiago | `Zona, COMUNA, NOMBRE, TIPO_AV, Ha` | s/f | Libre |
  | OCUC normativa AMS (la que ya se usa para altura) | https://services9.arcgis.com/kKJR3Qt68ohAWuet/arcgis/rest/services/Normativa_vigente_PRMS_junto_las_manzanas_próximas_al_metro | Observatorio de Ciudades UC | citar fuente | 25 comunas, entorno Metro | ArcGIS REST | ~2010 | Libre |
  | Portal IPT MINVU (estado de los IPT, no geometría) | https://www.minvu.gob.cl/elementos-tecnicos/planes-reguladores-2023/portal-de-instrumentos-de-planificacion-territorial/ | MINVU | público | Nacional | web | tiempo real (según MINVU) | HTTP 200 |
  | IDE MINVU (catálogo y visor) | https://ide.minvu.cl/ | MINVU | ídem | Nacional | visor | — | HTTP 200 |
  | Observatorio Urbano MINVU | https://www.observatoriourbano.cl/ | MINVU | — | — | — | — | **HTTP 403** a curl (01:30); **[no verificado]** |
  | Texto refundido de PRC (Santiago, Providencia, …) | https://modulor.cl/planes-reguladores/santiago/ | Tercero (no oficial) | — | varias | HTML | Santiago "jun-2026" | Libre; **no oficial, no usar como A** |

- **Prueba realizada (2026-12-06 01:27-01:30 -03):**
  - `python3 -I anexos/datos/pruebas/F/f1_listar_capas.py …/geoide_ipt <PRC_RM_Norte> <PRC_RM_Sur>`: 34 + 28 capas con campos y nº de registros (log en `datos_descargas/F/geoide_ipt/prc_rm.txt`).
  - `python3 -I anexos/datos/pruebas/F/f3_muestras.py …/F/muestras`:
    - `prc_santiago`: 0,45 MB, 192 polígonos, 14 zonas. Ej.: `{'ZONA':'A','UPERM':'Residencial; Equipamiento de todo tipo, con excepciones; …','UPROH':'Todo uso no mencionado como permitido. Mayor detalle en Ordenanza','P_DO':'27/01/1990','N_DOC':'26','T_DO':'Resolución'}`.
    - `prc_providencia`: 0,67 MB, 270 polígonos, 20 zonas. Ej.: `{'ZONA':'PzV','NOM':'PzV Plazas Vecinales','UPERM':'Según art. 2.3 de la Ordenanza Local','P_DO':'23/01/2007','N_DOC':'101'}`.
    - `prc_lo_barnechea`: 14 MB, 2.000+ polígonos (exceeded=True). `AMAXED` (m): 0 (988), 10 (775), 4 (116), 14 (107), 21 (14).
    - `av_ipt_gs`: `TIPO_AV` AV_E 1.124, AV_DUP 796, AV 75, AV_SIN_DUP 5 (primeras 2.000).
  - `python3 -I anexos/datos/pruebas/F/f4_comparar.py …/repo_copia …/muestras`: PRC 13101 y 13123 **idénticos al repo** (mismos polígonos, zonas y fecha de documento). Ningún campo de altura en ninguna capa PRC de Gran Santiago salvo Lo Barnechea.
- **Cómo se lee (Santiago 13101 y Gran Santiago):**
  ```python
  import json, urllib.request, urllib.parse
  G = "https://geoide.minvu.cl/server/rest/services/IPT"
  def q(url, **p):
      p = {"where": "1=1", "outFields": "*", "f": "geojson", "outSR": 4326, **p}
      return json.load(urllib.request.urlopen(url + "/query?" + urllib.parse.urlencode(p), timeout=120))["features"]
  # Santiago: zona y usos en un punto (Plaza de Armas)
  pt = dict(geometry="-70.6506,-33.4378", geometryType="esriGeometryPoint", inSR=4326, spatialRel="esriSpatialRelIntersects")
  z = q(f"{G}/PRC_RM_Norte/FeatureServer/31", **pt)[0]["properties"]; print(z["ZONA"], z["UPERM"][:80])
  # Gran Santiago: áreas verdes de IPT (paginar de a 2000 con resultOffset)
  bb = dict(geometry="-70.855,-33.654,-70.445,-33.296", geometryType="esriGeometryEnvelope", inSR=4326, spatialRel="esriSpatialRelIntersects")
  av = [f for off in range(0, 6000, 2000) for f in q(f"{G}/%C3%81reas_verdes_IPT/FeatureServer/0", resultOffset=off, resultRecordCount=2000, **bb)]
  ```
  Corrido (`anexos/datos/pruebas/F/f6_snippet_lectura.py`, 2026-12-06 01:35): "Santiago, Plaza de Armas: F Zona F | Equipamiento de culto y cultura"; "Áreas verdes IPT en Gran Santiago: 5227"; "Vialidad PRMS en Gran Santiago: 3246 (TRONCAL 2608, EXPRESA 593, SIN TIPO 45)".
- **Valor obtenido:** zona y usos por polígono (A en geometría y atributos tal como los publica MINVU). Altura máxima PRC por zona: **no existe en fuente abierta oficial para Gran Santiago**, salvo Lo Barnechea (`AMAXED`, decreto 2025).
- **Confianza propuesta:**
  - Zona: A.
  - `uso_simpl`: C. En Providencia el texto de uso es "Según art. 2.3 de la Ordenanza Local", así que la heurística no puede leer nada y debería quedar `sin_dato`, no `otro`.
  - Altura OCUC: C.
- **Cómo entra al código:**
  - R01: agregar el atributo `objeto.av_ipt` (intersección con `Áreas_verdes_IPT`). Si es true y el predio no es BNUP, la regla cita 2.1.31 sin heurística. Es más directo que `area_verde_prohibida` desde `uso_simpl`.
  - `prep_zonas.py`: marcar `uso_simpl = null` cuando `UPERM` empieza con "Según art." para que R01 dé `sin_dato`.
  - Para Lo Barnechea (13115), reemplazar `altura_ocuc_m` por `AMAXED`.
- **Riesgos y límites:**
  - El servicio no declara licencia.
  - La fecha `P_DO` de Santiago (27/01/1990) es la del PRC original y no refleja modificaciones posteriores (p. ej. la de 2018 mencionada en el D.O.: https://www.diariooficial.interior.gob.cl/publicaciones/2018/05/31/42070/01/1406722.pdf). **[no verificado]** si MINVU incorporó las modificaciones a la geometría.
  - `TIPO_AV` no está documentado (AV / AV_E / AV_DUP / AV_SIN_DUP): **[no verificado]** su significado. Hay que deduplicar antes de sumar hectáreas.
  - Tope de 2.000 registros por consulta.

#### 4. PRMS: zonificación y vialidad estructurante

- **Para qué lo usa la tubería:** R10 (`objeto.clase in [trunk, primary, secondary] or buses_h > 0`; hoy la clase sale de OSM); la zonificación PRMS ya está en `data/urbano/prms_uso_suelo`.
- **Estado hoy:** R10 "verificar"; la vialidad estructurante PRMS no está en el repo (las capas 0-6 de la IDE no la traen).
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | **Vialidad PRMS (nuevo)** | https://services3.arcgis.com/cTnMkBRk4HWkUCRo/ArcGIS/rest/services/PRMS_AGOL_2024/FeatureServer/7 (`B1_Vialidad_Prm99_wgs`) | MINVU, organización AGOL "Ministerio de Vivienda y Urbanismo - Centro de Estudios", owner `SERVIU13_ADMIN`, ítem 4ff5a467fdc247929bd4276a39cc478a | público, `licenseInfo` vacío | RM: 3.630 tramos; 3.246 en el bbox | polilíneas; `NOM_VIA, COD_M99, TRA_M99, AMN_M99` (ancho mínimo, m), `TIPO_V_M99` (TRONCAL/EXPRESA), `COM_TRA1/2` | ítem modificado 2024-07-09 | Libre |
  | Condición de vialidad, art. 49 PRMS | …/PRMS_AGOL_2024/FeatureServer/13 | ídem | ídem | 322 tramos | `NOMBRE_VíA, ANCH_MIN_L, VIALIDAD` | 2024 | Libre |
  | Zonificación PRMS (la que ya se usa) | https://geoide.minvu.cl/server/rest/services/IPT/PRMS/FeatureServer/5 | MINVU IDE | ídem | RM, 1.750 polígonos | `ZONA, NOMBRE, UPREF, UPERM, UPROH, NORMA` | PRMS + modificaciones | Libre |
  | Copia antigua | https://services3.arcgis.com/cTnMkBRk4HWkUCRo/ArcGIS/rest/services/13_PRMS_2/FeatureServer | MINVU AGOL | ídem | RM (sin vialidad) | — | 2015 | Libre |

- **Prueba realizada (01:28-01:30):**
  - `python3 -I anexos/datos/pruebas/F/f2_capas_agol.py <PRMS_AGOL_2024> <13_PRMS_2> …` lista 18 capas.
  - `f3_muestras.py` → `prms_vialidad_gs`: 1,15 MB, 2.000 de 3.246 tramos. `TIPO_V_M99`: TRONCAL 1.644, EXPRESA 353, SIN TIPO 3. Ej.: `{'NOM_VIA':'GENERAL RAMON FREIRE','COD_M99':'T8P','AMN_M99':'74','TIPO_V_M99':'TRONCAL','COM_TRA1':'MAIPU'}`.
  - `prms_uso_suelo_santiago`: 12 polígonos (Parque Almagro, Cerro Santa Lucía…, `UPREF` "Área Verde").
- **Cómo se lee:** misma función `q()` del ítem 3, con `{A}/PRMS_AGOL_2024/FeatureServer/7` y bbox, paginando de a 2.000 (`anexos/datos/pruebas/F/f6_snippet_lectura.py`: 3.246 tramos en Gran Santiago, TRONCAL 2.608, EXPRESA 593, SIN TIPO 45). Luego se buffera 15 m y se cruza con los tramos de calle del sector: `objeto.via_prms = TIPO_V_M99`.
- **Confianza propuesta:** A (dato publicado por MINVU/SERVIU RM). El PRMS solo define vías **troncales y expresas**; las colectoras y de servicio son del PRC.
- **Cómo entra al código:**
  - R10: `aplica_si: "objeto.via_prms in ['TRONCAL','EXPRESA'] or objeto.buses_h > 0"`, con `fuente: { norma: "PRMS (Res. 20/1994) — vialidad estructurante", url: <capa 7> }`. Así deja de depender de la clase OSM.
  - El resto (buses_h) es tema del ítem GTFS.
- **Riesgos y límites:**
  - Sin licencia explícita.
  - Es una capa de "M99" (modificación PRMS de 1999?): **[no verificado]** que incluya modificaciones posteriores a 2024.
  - Owner SERVIU RM, no la IDE oficial.

#### 5. Patrimonio: Zonas Típicas, Monumentos Históricos, ICH/ZCH (R06/R07)

- **Para qué lo usa la tubería:** `objeto.mh` (R06 → K_CMN) desde `cmn_monumentos_poligonos.geojson`; `objeto.zch` (R07 → K_DOM_ZCH) desde `ipt_patrimonio_zch.geojson` (+ ICH).
- **Estado hoy:** A, descargado en dic-2026 (commit 5b0c8ce, 2026-12-05).
- **Opciones de fuente:**

  | Opción | URL exacta | Quién publica | Licencia | Cobertura | Formato | Fecha | Acceso |
  |---|---|---|---|---|---|---|---|
  | CMN polígonos oficiales (MH, ZT, SN) | https://services2.arcgis.com/mQ0T5ijzGExuCc9o/arcgis/rest/services/Pol%C3%ADgonos_Oficiales_Monumentos_Nacionales_1/FeatureServer/0 | Consejo de Monumentos Nacionales (org AGOL "geoportalcmn") | `licenseInfo`: cartografía "**referencial**"; lo oficial son los decretos y planos; uso "bajo estricta responsabilidad" | Nacional, 734 | polígonos; `CODIGO, NOMBRE, CATEGORIA, NUM_DEC, FCH_DEC, URL_DEC` | capa editada **2026-10-22**; ítem 2025-04-16 | Libre |
  | CMN puntos oficiales | …/Puntos_Oficiales_Monumentos_Nacionales_(Vista)/FeatureServer/0 | CMN | ídem | Nacional, 1.438 | puntos | vigente | Libre |
  | ZCH / ICH de los IPT | https://geoide.minvu.cl/server/rest/services/IPT/Patrimonio/FeatureServer/1 (ZCH, 267) y /0 (ICH, 4.151) | MINVU IDE | ídem MINVU | 72 / 101 comunas; ZCH en Gran Santiago: 13101 (17), 13123 (22), 13119 (7), 13401 (12)… | polígonos | s/f | Libre |
  | ZCH dentro de los servicios PRC | …/PRC_RM_Norte/FeatureServer/20 (Providencia_ZCH, 22), …/PRC_RM_Sur/FeatureServer/14 (PAC Patrimonio, 7) | MINVU IDE | ídem | por comuna | polígonos | — | Libre |
  | Copia vieja de ICH/ZCH | https://services3.arcgis.com/cTnMkBRk4HWkUCRo/ArcGIS/rest/services/InmueblesPatrimonialesMinvu/FeatureServer | MINVU AGOL | — | 3.633 ICH / 210 ZCH | — | 2019-2020 | **más vieja; no usar** |

- **Prueba realizada (01:29-01:30):**
  - `f3_muestras.py` → `cmn_poligonos_gs`: 0,69 MB, 206 polígonos en el bbox (MH 167, ZT 39).
  - `f4_comparar.py`: el repo tiene 734 en total y 206 en el bbox; los códigos que hay hoy y no en el repo son `[]`, así que **la copia del repo está al día**.
  - Decretos más nuevos en el bbox: 2026-04-08 (Fondo Documental Balmes-Barrios; Roca Negra, Assler) y 2026-08-12 (Casas de Nicanor Parra).
  - `lastEditDate` de la capa: 2026-10-22. Conteo total por API: 734.
- **Cómo se lee:** `q(C + "/Pol%C3%ADgonos_Oficiales_Monumentos_Nacionales_1/FeatureServer/0", **bb)` y luego `CATEGORIA in ('Monumento Histórico','Zona Típica o Pintoresca','Zona Típica')`.
- **Confianza propuesta:** A (fuente CMN, misma versión que el repo), con la advertencia del propio CMN de que la cartografía es referencial.
- **Cómo entra al código:**
  - Sin cambio de datos.
  - Agregar los **puntos** CMN con un buffer chico (p. ej. 15 m, S) para los MH sin plano oficial: el CMN advierte que "no todos los Monumentos Nacionales poseen un Plano Oficial".
  - Separar `objeto.mh` (art. 11-12) de `objeto.zt` (art. 30) para citar bien (ítem 6).
  - Para ZCH, unir `IPT/Patrimonio/1` con las capas ZCH de los servicios PRC (Providencia ya coincide: 22 y 22).
- **Riesgos y límites:**
  - Polígonos referenciales.
  - ZCH sin fecha de capa.
  - Tope de 2.000 registros.

#### 6. Ley 21.442 (copropiedad) y Ley 17.288 (monumentos): llaves K_COPROP y K_CMN

- **Para qué lo usa la tubería:** `llaves.json` K_COPROP (`mecanismo.articulo: "quórum de asamblea (verificar artículo)"`), K_CMN (art. 30); regla R06.
- **Estado hoy:** K_COPROP sin artículo; R06 verificada, pero cita el art. 30 también para los MH.
- **Ley 21.442** (BCN idNorma 1174663; "Última Versión" desde **2026-09-23**, modificada por la Ley 21.842, que trata de mallas anti caídas y no de techos):
  - **Art. 14** (texto en BCN): "Las siguientes materias solo podrán tratarse en sesiones extraordinarias de la asamblea: … 7) Gastos o inversiones extraordinarias que excedan, en un período de doce meses, el equivalente a seis cuotas de gastos comunes ordinarios del total del condominio. … 14) Obras de alteración o ampliaciones del condominio o sus unidades. 15) Construcciones en los bienes comunes, alteraciones y cambios de destino de dichos bienes, incluso de aquellos asignados en uso y goce exclusivo."
  - **Art. 15** (cuadro; en BCN es imagen: `…/imagen/JPG/180518.jpg`, `180520.jpg`, `180522.jpg`, leídas):
    - "Extraordinaria de mayoría absoluta": constitución y acuerdo con "Mayoría absoluta de derechos". Incluye "c) Gastos o inversiones extraordinarias que excedan…" y "h) Alteraciones a los bienes comunes".
    - "Extraordinaria de mayoría reforzada": constitución "Al menos, las personas que representen el 66% de los derechos"; acuerdo con "Mayoría reforzada de derechos equivalente al 66%". Incluye "g) Obras de ampliaciones del condominio, ampliaciones o alteraciones de sus unidades" y "h) Construcciones en los bienes comunes y cambios de destino de dichos bienes…".
    - El art. 15 admite además consulta por escrito.
  - **Lectura para la tubería:**
    - Techo frío (pintura o membrana en techumbre común) = alteración de bien común → 50 % + 1 de los derechos.
    - FV con estructura sobre techo común = construcción en bienes comunes → 66 %.
    - Si el gasto supera 6 cuotas de gasto común ordinario en 12 meses, se requiere sesión extraordinaria de mayoría absoluta.
    - Coincide con la nota actual "50 % + 1 o 66 %".
  - Las techumbres son bienes comunes por definición: la ley define los bienes de dominio común incluyendo "los elementos constructivos estructurales horizontales y verticales, como muros, fachadas, losas y techumbres" (texto BCN; **[no verificado]** el número exacto de artículo).
  - `buscar` propuesto (si la llave gana verificación): **`Construcciones en los bienes comunes, alteraciones y cambios de destino de dichos bienes`** (1 en BCN). Los porcentajes no son buscables (imagen).
- **Ley 17.288** (BCN idNorma 28892; "Última Versión" desde **2026-11-01**, modificada por la **Ley 21.850**, D.O. 17.10.2026, en arts. 22, 26 y 26 bis, que tratan de arqueología e "intervenciones menores"):
  - **Art. 11 (MH):** "todo trabajo de conservación, reparación o restauración de ellos, estará sujeto a su autorización previa".
  - **Art. 12 (MH particular):** "no podrá destruirlo, transformarlo o repararlo, ni hacer en sus alrededores construcción alguna, sin haber obtenido previamente autorización del Consejo de Monumentos Nacionales".
  - **Art. 30 (ZT):** "1.- Para hacer construcciones nuevas en una zona declarada típica o pintoresca, o para ejecutar obras de reconstrucción o de mera conservación, se requerirá la autorización previa del Consejo de Monumentos Nacionales… 2.- En las zonas declaradas típicas o pintorescas se sujetarán al reglamento de esta ley los anuncios, avisos o carteles, los estacionamientos de automóviles…, los hilos telegráficos o telefónicos y, en general, las instalaciones eléctricas, los quioscos, postes…".
  - El n.º 2 alcanza también a `retiro_cables_desuso` y `led_calido_fco` en ZT. Hoy R06 no incluye `retiro_cables_desuso`.
  - `buscar` propuesto: R06 para ZT, **`se requerirá la autorización previa del Consejo de Monumentos Nacionales`** (1 en BCN; la frase actual también aparece 1 vez). Regla o cita para MH: **`todo trabajo de conservación, reparación o restauración de ellos, estará sujeto a su autorización previa`** (art. 11; 1 en BCN).
- **Prueba realizada:** f5 (ver ítem 1): conteos 1,1,1 (21.442) y 1,1,1,1 (17.288). Imágenes de los cuadros: `curl` a `servicios-leychile.bcn.cl/Navegar/imagen/JPG/1805{16..23}.jpg` → 200 (17-48 kB).
- **Confianza propuesta:** A en la cita. La clasificación techo frío = alteración y FV = construcción es interpretación (B).
- **Cómo entra al código:**
  - K_COPROP: `mecanismo: { norma: "Ley 21.442", articulo: "14 n.º 7, 14 y 15; 15 (cuadro: mayoría absoluta / reforzada 66 %)" }`. Opcional: separar `K_COPROP_50` (techo frío) y `K_COPROP_66` (FV).
  - R06: dividir en ZT (art. 30) y MH (arts. 11-12), y agregar `retiro_cables_desuso` a las medidas de ZT.
- **Riesgos y límites:**
  - Los cuadros de BCN son imágenes (no buscables).
  - El reglamento de la Ley 21.442 (DS 7/2025, https://www.bcn.cl/leychile/navegar?idNorma=1210089) no se revisó: **[no verificado]**.

#### 7. Ley 21.172 (retiro de cables en desuso): K_LEY21172

- **Para qué lo usa la tubería:** R14 (`buscar: "no podrá superar los cinco meses desde la calificación de desecho"`), llave K_LEY21172 (`plazo: [3, 5, 8]`).
- **Estado hoy:** verificada (texto Croma).
- **Fuente:** BCN idNorma 1135160, versión **única** desde 2019-08-20. Art. 1 intercala incisos en el **art. 18 de la Ley 18.168**.
- **Cita literal:**
  - "En caso de que tales elementos hayan dejado de ser utilizados para los fines del o de los servicios autorizados, serán calificados como desechos y deberán ser retirados por la respectiva concesionaria o permisionaria a su costa…"
  - "El plazo para proceder a su ordenación o retiro no podrá superar los cinco meses desde la calificación de desecho, salvo en aquellos casos justificados que se señalen en la citada normativa."
  - Multa "de cien a mil unidades tributarias mensuales" (JPL, a beneficio municipal).
  - "en caso de no proceder la concesionaria o permisionaria al retiro requerido dentro de plazo, los municipios podrán retirar estos elementos a costa de aquéllas… exigiendo el reembolso de todos los costos asociados".
  - Art. transitorio: la normativa de la letra b) del art. 24 debía dictarse en 90 días.
- **Prueba realizada:** f5 → conteo 1 en "no podrá superar los cinco meses desde la calificación de desecho" y 1 en "los municipios podrán retirar estos elementos a costa de aquéllas".
- **Confianza propuesta:** A. El plazo de 5 meses corre **desde la calificación de desecho**, que define la norma técnica de SUBTEL. Antes hay una etapa (catastro y notificación) que la ley no acota: **[no verificado]** el plazo de la norma técnica (Res. SUBTEL).
- **Cómo entra al código:**
  - Sin cambio en la frase.
  - Sugerencia: en la nota de K_LEY21172 decir "5 meses desde la calificación de desecho, más el tiempo de calificación (S)".
  - Agregar como mecanismo alternativo el retiro municipal a costa del operador (mismo inciso).
- **Riesgos y límites:** la Ley 18.168 consolidada pudo cambiar después (no revisé idNorma de la LGT).

#### 8. Otros datos nuevos de normativa urbana

- **Rasantes (nuevo, OGUC 2.6.3):** el README del módulo normativa dice que el ángulo "está en una tabla-imagen que no se pudo leer". En el PDF MINVU está en texto: "Metropolitana de Santiago … **70º**" (grupo Valparaíso a Los Ríos; 80º en el norte, 60º en Los Lagos-Magallanes). Además, "los edificios aislados de cinco o más pisos ubicados en zonas sin límite de altura, no podrán ocupar un volumen edificado superior al 90% del volumen teórico".
  - Confianza **B**: la diagramación del PDF agrupa las regiones en columnas y no comparé con la imagen BCN.
  - DS 68 no toca 2.6.3.
  - Entra en R02/R03 (paneles que sobrepasen 2 m "deberán considerarse como fachadas sin vano y cumplir con… rasantes") y en la envolvente del visor de normativa.
- **Ley 18.695 (R16 y R21 pueden pasar a "verificada"):** BCN idNorma 251693 (metadatos: última versión 2026-08-12).
  - Art. 36: "Los bienes municipales o nacionales de uso público… podrán ser objeto de concesiones y permisos. **Los permisos serán esencialmente precarios** y podrán ser modificados o dejados sin efecto, sin derecho a indemnización."
  - Art. 65 k): "Otorgar concesiones municipales, renovarlas y ponerles término…".
  - Art. 65 **j)**: convenios y contratos ≥ 500 UTM requieren mayoría absoluta del concejo; los que "comprometan al municipio por un plazo que exceda el período alcaldicio, requerirán el acuerdo de los dos tercios de dicho concejo".
  - Frases (1 en BCN): R16 `Los permisos serán esencialmente precarios`, con `articulo: "36 y 65 k)"`; R21 `omprometan al municipio por un plazo que exceda el período alcaldicio` (BCN parte "c|omprometan" con una nota; frase fea pero única).
  - Croma no trae el DFL 1/2006: habría que agregar la fuente.
  - **[no verificado]** qué versión trae el JSON: hay una versión "con vigencia diferida por evento" listada primero.
- **Ley 21.850 (nuevo, D.O. 17-10-2026):** modifica la Ley 17.288. El art. 26 bis exime de autorización las "intervenciones menores" sobre patrimonio arqueológico, según un reglamento pendiente. No cambia el art. 30 (ZT). Relevante para excavación de alcorques o plazas en zonas con hallazgos.
- **DS 10/2026 (nuevo):** técnicas habilitantes alternativas al permiso (OGUC Cap. 1.6, vigente desde el 25-04-2026). Ver ítem 1.
- **Ordenanzas municipales de arbolado:** no hallé una ordenanza de Santiago con distancias de plantación. Hay prensa que cita la "Ordenanza N° 78" de Santiago (sanción de hasta 5 UTM por tala): **[no verificado]**, sin texto primario. Referencias técnicas no normativas: MINVU, "Arbolado urbano como elemento estructurante" (https://www.minvu.gob.cl/wp-content/uploads/2021/04/Informe-Final-Arbolado-urbano-como-elemento-estructurante-del-paisaje-natural-urbano.pdf). Para la tubería, la base legal verificable es OGUC 2.2.8 n.º 9 d)-e) (ítem 2).
- **Permisos de ocupación de BNUP para toldos:** base legal en el art. 36 de la Ley 18.695 (permiso precario) y OGUC 2.2.8 (no interrumpir la ruta accesible). Los derechos que se cobran están en la ordenanza de derechos municipales de cada comuna: **[no verificado]**, no busqué montos.

### Riesgos generales
- BCN no admite clientes automáticos (HTTP 401): la verificación depende de Croma o del navegador.
- El DS 68 está vigente pero ante el TC; no toca las reglas de El sector 2050.
- Ninguna fuente abierta oficial trae la **altura máxima PRC** por zona para Gran Santiago, salvo Lo Barnechea. La altura de R03 seguirá en C.

---

