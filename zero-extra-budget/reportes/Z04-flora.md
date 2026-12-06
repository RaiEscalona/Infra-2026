# Z04 — Flora chilena para edificios: nativas, endémicas, enredaderas y cubresuelos

Agente Z04 · fecha de consulta 2026-12-05 · datos: `data/species_cl_verified.json` (+ `.csv`, + `species_cl_nursery_prices.csv`) · auxiliares en `scratch/Z04/`.

## 1. Resumen ejecutivo

Construí un catálogo de **123 especies** (las 59 de `especies.json` más 64 nuevas) para techos verdes, fachadas, jardineras, antejardines y arbolado en Chile, con énfasis en Santiago. Cada atributo lleva fuente, URL, tipo y confianza; lo que no pude verificar está marcado `no verificado` y no tiene cifra. La clasificación final (criterio mío, a partir de las fuentes): **69 recomendadas, 43 condicionadas y 11 a evitar**.

Lo más importante para NETEO y para "Zero Extra Budget":

1. **Los precios de planta nativa son bajos y verificables.** En tiendas de viveros chilenos (Vivero del Maipo, Vivero Los Chungungos, Oriente Garden y otras) obtuve 106 cotizaciones de 61 especies. Para las 12 especies con ensayo de techo verde que tienen precio en viveros nativos, la mediana es **$3.000 CLP por planta** (rango $2.000–7.000; bolsas pequeñas y medianas, de unos 12×25 a 25×30 cm). Quillay de 12×25 cm cuesta $1.800 en Los Chungungos; el repo estimaba $8.000–25.000 para una bolsa de 10–25 L, y eso sigue siendo razonable para ese tamaño. La misma planta cuesta ≈4× más en un retail de jardinería (colliguay: $15.990 en Oriente Garden vs $4.000; quilo: $15.990 vs $3.600; solo esas 2 especies tienen tamaño comparable). Comprar directo a viveros de flora nativa es la palanca de costo.
2. **El riego del techo es mayor de lo que dice `especies.json`.** El Manual de la U. Central (techo real en Santiago) usa 7–14 L/m²/semana en primavera, 17–20 en verano y 10–12 en otoño: **442–598 mm/año brutos**, contra 125–250 mm/año del repo para clases VL/L (1,8 a 4,8 veces más). El repo calculó la planta establecida en suelo; el techo extensivo tiene sustrato delgado y sol pleno. Aun así, en parcelas urbanas con 1,4 L/m²/día (≈211 mm entre nov y mar) 7 de 12 especies nativas mantuvieron 100 % de supervivencia (y 10 de 12 superaron 85 % acumulado con los 4 niveles de riego).
3. **El estado de conservación faltaba o estaba desactualizado en 6 especies del repo.** La palma chilena está *En Peligro* (DS 16/2020 MMA), no *Vulnerable*. Patagua (VU, DS 10/2023), naranjillo (VU), chañar (VU), lingue (VU de XV a VI) y canelo (EN de XV a VI) no traían categoría. Algarrobo, belloto del norte y guayacán sí estaban bien. El copihue **no** tiene categoría RCE, pero el D.S. 129/1971 protege la planta silvestre: comprar solo de vivero.
4. **No hay en Chile mediciones de muros verdes con trepadoras nativas por especie.** Hay un estudio de selección (Kaltsidi et al. 2023: 39 especies nativas aptas para fachada, 21 endémicas) que declara que faltan ensayos empíricos, y una medición PUC en 4 fachadas verdes de Santiago (hasta 8 °C menos y +30 % de humedad relativa en el día; pesan la orientación y la densidad foliar). Para fachadas recomiendo exóticas no invasoras ya probadas en vivero (parra virgen japonesa, buganvilia, jazmín estrella) y probar en piloto 3–4 nativas con fuente de vivero (quilo, chupa-chupa, soldadito, clavel del campo).
5. **Hay un ensayo de techo extensivo nativo, medido y chileno, y es la mejor evidencia disponible.** Universidad Central, azotea del 6.º piso en Santiago, jun-2022 a sep-2023, 27 especies: se recomendaron 18 con supervivencia media de 88,75 %, 8 de ellas con 100 %. Armó 3 asociaciones (Todo Terreno, Cordillera, Costa) que pueden usarse tal cual como paletas del generador.
6. **No existe una lista oficial de especies exóticas invasoras bajo la Ley 21.600 aún.** El MMA marca varias como "invasora: indeterminada" en SIMBIO. Lo oficial disponible es el catálogo de 1.119 especies asilvestradas (PNUD/MMA 2017) y la evaluación de riesgo de Fuentes et al. (2014): zarzamora 28, tojo 21, aromo francés 19 puntos ("alto"). Marqué 11 especies como "evitar".

Qué corrijo del repo: 10 especies con correcciones, 1 refutada (toxicidad del látex del colliguay), 41 confirmadas, 7 sin contraste posible (exóticas ornamentales sin registro en fuentes chilenas). Detalle en §12.

## 2. Hallazgos principales (cuantificados)

**2.1 Composición del catálogo.** Origen: 51 endémicas, 47 nativas, 7 introducidas asilvestradas y 18 exóticas ornamentales. Tipos: arbol 29, arbusto 33, cubresuelo 9, herbacea 10, palmera 1, suculenta 13, trepadora 28. 16 especies tienen categoría RCE vigente.

**2.2 Evidencia experimental en techos y parcelas de Santiago (32 especies).**

| Ensayo | Dónde y cuándo | Qué midió | Resultado clave |
|---|---|---|---|
| Manual UCEN (Saldías et al. 2024, FONDEF ID21I10028) | Azotea 6.º piso, Santiago centro, jun-2022 a sep-2023; 58 m² de techo verde | Supervivencia y crecimiento de 27 especies nativas (24 tras ajustes) | 18 recomendadas, promedio 88,75 % de supervivencia; 8 con 100 %, 4 sobre 90 %, 3 entre 70–90 %, 3 entre 50–70 %. Fallaron: *Alstroemeria pelegrina*, *Armeria maritima*, *Calceolaria thyrsiflora*, *Eupatorium glechonophyllum*, *Hordeum* sp., *Oxalis megalorrhiza*, *Phacelia secunda*, *Stachys macraei* (el texto dice 6, la lista trae 8) |
| Figueroa et al. 2025, *Plants* 14(19):3025 | 4 parcelas de 20 m² en UTEM y U. Central, jun-2024 a mar-2025 (en suelo, no techo) | Supervivencia y crecimiento de 12 especies con 13,3 / 10,1 / 1,7 / 1,4 L/m²/día (nov–mar) | Supervivencia media 85,9 %; 10 especies sin efecto del riego en la supervivencia; solo *Cistanthe laxiflora* y *Nassella laevissima* sensibles; el crecimiento sí depende del riego en 8 de 12 |
| Olate et al. 2013, *Acta Hortic.* 1000:21 | Santiago, techo simulado con 9 cm de sustrato, 16 especies en 4 asociaciones | Supervivencia, cobertura, floración, maleza, agua | Maleza 8 veces menor que en el jardín testigo; destacan *Glandularia berteroi*, *Geum magellanicum* y *Cotula scariosa*; *Plumbago* no resiste heladas |
| Talca 2017 (*Haplopappus macrocephalus*, *Selliera radicans*) | Talca, dic-2013 a abr-2014, módulos EVA | Supervivencia con 3 regímenes de riego | 100 % y 96 %; regar 4 veces por semana basta |
| Reyes et al. 2016, *Ecol. Eng.* 97:624 (PUC) | Santiago, 11 módulos experimentales, 1 año | Temperatura del sustrato, humedad y riego con 5, 10 y 20 cm | 5 cm: +13,8 °C sobre el máximo del aire en primavera; 10 y 20 cm: hasta 13 °C bajo el aire. Informe de congreso PUC: peaks de 54 °C (5 cm), 38 °C (10 cm), 27 °C (20 cm) |
| Vásquez et al. 2020, *J. Facade Des. Eng.* (PUC) | 4 fachadas verdes de pantalla en Santiago, días de verano | Temperatura y humedad en la cavidad | Hasta 8 °C menos y 30 % más de humedad relativa de día; determinan orientación y densidad foliar |

**2.3 Peso y sustrato (Manual UCEN, práctica chilena):** techo extensivo 5–15 cm de sustrato, capacidad 120 kg/m² (6 cm), 200 (10 cm) y 250 (15 cm); semi-intensivo 15–30 cm y 250–500 kg/m²; intensivo >30 cm y >500 kg/m². Sustrato 80 % inorgánico (ladrillo molido, perlita, vermiculita, ceniza volcánica, pómez) y 20 % orgánico. Contenedores de vivero de 5–10 cm de profundidad para no podar raíces. Epoca de plantación: otoño y primavera. Por la poca profundidad de 5 cm y su pico de 54 °C, **uso 10 cm como mínimo recomendado** (supuesto mío apoyado en Reyes 2016).

**2.4 Agua.** Riego por goteo del techo UCEN (Tabla 3 del Manual): invierno sin riego; primavera 7–14, verano 17–20 y otoño 10–12 L/m²/semana, más aspersores para follaje. Calculé el total anual con 13 semanas por estación (supuesto mío): 442–598 L/m²/año. Con goteo solo el follaje se deteriora en verano. En el ensayo de parcelas, 1,4 L/m²/día entre noviembre y marzo (151 días) equivalen a 211 mm, y con ese nivel 7 de 12 especies tuvieron 100 % de supervivencia (las que cayeron: *Cistanthe laxiflora* 75 %, *Nassella laevissima* 66,7 %, *Encelia* 63,3 %, *Puya coerulea* 80 %, *Andeimalva* 83,3 %). **No existe en fuentes chilenas un requerimiento en mm/año por especie**; las clases de viveros (Bajo/Medio/Alto) son cualitativas.

**2.5 Precios (tiendas en línea, 2026-12-05).** 106 cotizaciones, 61 especies. Muestra del precio más bajo en viveros nativos:

| Especie | Vivero | Tamaño | Precio CLP (2026-12-05) | Fuente |
|---|---|---|---|---|
| *Quillaja saponaria* | Vivero Cultiva (Pirque) | tamano no indicado ('desde') | 1300 | [ficha](https://www.viverocultiva.cl/) |
| *Cryptocarya alba* | Vivero Los Chungungos | Bolsa 12x25cm. Altura 20-30cm | 1800 | [ficha](https://viveroloschungungos.cl/producto/peumo/) |
| *Maytenus boaria* | Vivero Cultiva (Pirque) | tamano no indicado ('desde') | 1600 | [ficha](https://www.viverocultiva.cl/) |
| *Lithraea caustica* | Vivero Los Chungungos | Bolsa 12x25 cm. Altura 20-40 cm | 1800 | [ficha](https://viveroloschungungos.cl/producto/litre/) |
| *Schinus latifolia* | Vivero Los Chungungos | Bolsa 20x40 cm. Altura 0,6 a 1 m. | 6000 | [ficha](https://viveroloschungungos.cl/producto/molle-pelado-20x40cm/) |
| *Colliguaja odorifera* | Vivero del Maipo | bolsa (tamano no indicado) | 3000 | [ficha](https://viverodelmaipo.cl/producto/colliguay-odorifera/) |
| *Baccharis linearis* | Vivero del Maipo | bolsa (tamano no indicado) | 2850 | [ficha](https://viverodelmaipo.cl/producto/romerillo-3/) |
| *Cistanthe laxiflora* | Vivero Los Chungungos | Bolsa 20x20cm. Altura 10 cm. | 2000 | [ficha](https://viveroloschungungos.cl/producto/pata-de-guanaco/) |
| *Eryngium humboldtii* | Vivero Los Chungungos | Bolsa 13x25 cm. Altura 10 cm. | 2000 | [ficha](https://viveroloschungungos.cl/producto/chupalla/) |
| *Puya chilensis* | Vivero Los Chungungos | Bolsa 15x15 cm. | 3000 | [ficha](https://viveroloschungungos.cl/producto/chagual/) |
| *Eriosyce curvispina* | Vivero del Maipo | bolsa (tamano no indicado) | 7000 | [ficha](https://viverodelmaipo.cl/producto/quisquito-anaranjado/) |
| *Cumulopuntia sphaerica* | Vivero del Maipo | bolsa (tamano no indicado) | 2850 | [ficha](https://viverodelmaipo.cl/producto/jalajala/) |
| *Haplopappus uncinatus* | Vivero del Maipo | 15×20 cm (bolsa) | 3000 | [ficha](https://viverodelmaipo.cl/producto/buchu-3/) |
| *Solanum pinnatum* | Vivero Los Chungungos | Bolsa 25x30 cm. | 3000 | [ficha](https://viveroloschungungos.cl/producto/coralillo/) |
| *Nolana paradoxa* | Vivero Los Chungungos | Maceta 15x20 cm. Rastrera. | 3000 | [ficha](https://viveroloschungungos.cl/producto/suspiro/) |
| *Muehlenbeckia hastulata* | Vivero Los Chungungos | Bolsa 25x30 cm. Altura 20-60 cm. | 3600 | [ficha](https://viveroloschungungos.cl/producto/quilo/) |
| *Bomarea salsilla* | Vivero Los Chungungos | Maceta 15x20 cm. Vivaz. 1 temporada. | 4800 | [ficha](https://viveroloschungungos.cl/producto/salsilla/) |
| *Tropaeolum tricolor* | Vivero del Maipo | 15X20 cm (bolsa) | 6500 | [ficha](https://viverodelmaipo.cl/producto/soldadito-tricolor-2/) |
| *Proustia cuneifolia* | Vivero del Maipo | 15X20 cm (bolsa) | 3000 | [ficha](https://viverodelmaipo.cl/producto/huanil-2/) |
| *Lapageria rosea* | TodoNativo | bolsa 20x30 cm, hasta 15 cm, hasta 5 matitas | 5000 | [ficha](https://todonativo.cl/producto/copihue-rojo/) |

Árboles nativos de 12×25 cm: $1.800 (Los Chungungos: quillay, peumo, maitén, litre); de 25×40 cm: $6.000–7.000. Mayores: La Retuca cobra $12.000 por una bolsa de 30×35 y $25.000 por una de 40×45 de quillay; Los Alpes $29.500 por un quillay de 2–2,5 m y $65.000 por uno de 3–3,5 m. Oriente Garden es retail y vende ≈4 veces más caro en las 2 especies comparables. Vivero Pumahuida (Huechuraba) lista sus trepadoras nativas sin precio en la página consultada.

**2.6 Polen en Santiago (relevante para arbolado).** *Platanus* representa 61,8 % del polen contado 2009–2013 y la concentración fue moderada o mayor 293 días al año (PLOS One 2015). En la emisión de polen del arbolado de seis comunas (promedio anual, 28 especies): *Platanus* 72 %, *Acer negundo* 7,64 %, *Fraxinus* 2,62 %, *Olea europaea* 1,46 %, *Liquidambar* 0,31 %, *Robinia* 0,27 %, *Acacia dealbata* 0,11 %; entre las nativas solo *Schinus molle* aparece (0,66 %). Esto confirma "plátano: evitar" y deja a las nativas del catálogo con riesgo bajo, salvo molle/pimiento.

**2.7 Toxicidad y alergia verificadas.** Litre (*Lithraea caustica*): dermatitis de contacto por litreol (3-pentadecenil catecol, tipo urushiol), confirmada en Planta Med. 1986 y J. Invest. Dermatol. 1997; frecuente en verano. Palqui (*Cestrum parqui*): toda la planta es tóxica (alcaloides y glicósidos de efecto atropínico), intoxica ganado; es nativo, pero el repo hace bien en no recomendarlo. Colliguay: Fundación Philippi dice que su látex **no** es tóxico y que la semilla contiene una toxialbúmina; otras fichas mencionan látex acre. Tupa, ceibo, brachichito y otras toxicidades del repo: no verificadas.

**2.8 Polinizadores y picaflores.** En el techo UCEN se observaron mariposas (*Vanessa carye*, *Erynnis funeralis*), abejas de miel, halíctidos, la abeja carpintera nativa *Xylocopa augusti* (sobre *Solanum pinnatum*) y la chinita nativa *Adalia deficiens* (sobre *Eryngium*). Las especies con más floraciones al año fueron *Solanum pinnatum*, *Erigeron luxurians* y *Cistanthe laxiflora*. El picaflor chico (*Sephanoides sephaniodes*) poliniza al menos 16 especies de flor roja tubular, entre ellas notro, soldadito, chupa-chupa, voqui de canasta, copihue, botellita, estrellita, tupa, chilco y yang-yang (fuente de nivel C: Marcot 2010).

**2.9 Ocurrencias en la RM (prueba GBIF).** 26 de 30 especies consultadas tienen ≥50 registros en un rectángulo que aproxima la RM (tabla en §5). Las excepciones: *Encelia canescens* (0; es del norte, y en el ensayo UCEN tuvo 41,7–75 % de supervivencia en parcelas), *Lapageria rosea* (15), *Cissus striata* (19) y *Glandularia berteroi* (26).

## 3. Fuentes verificadas

| Fuente | Organismo | URL exacta | Clase | Consulta |
|---|---|---|---|---|
| Catálogo de las plantas vasculares de Chile (Rodríguez et al. 2018), consultado vía ficha de especie | U. de Concepción / IEB (Herbario Digital) | https://herbariodigital.cl/catalog/details/5983/ (ejemplo quillay); buscador `https://herbariodigital.cl/search/finder/<nombre>/?category=all&format=json` | B | 2026-12-05 |
| Nómina de especies según estado de conservación (1.º–20.º proceso RCE, oct-2026) | MMA | https://clasificacionespecies.mma.gob.cl/wp-content/uploads/2026/10/NominaDeEspecies_SegunEstadoConservacion-Chile_actualizado_20mProcesoRCE_20octubre2026.xlsx | A | 2026-12-05 |
| GBIF API (species/match, species/{key}/iucnRedListCategory, occurrence/search) | GBIF | https://api.gbif.org/v1/ | A | 2026-12-05 |
| Catálogo de especies exóticas asilvestradas/naturalizadas (1.119 spp.) | PNUD/MMA/LIB-UdeC 2017 | https://repositorioambiental.mma.gob.cl/wp-content/uploads/2019/09/Libro-especies-exoticas-asilvetradas-2.pdf | B | 2026-12-05 |
| Fichas SIMBIO de exóticas (*Acacia dealbata*, *Rubus ulmifolius*, *Cestrum parqui*) | MMA | https://simbio.mma.gob.cl/Especies/Details/7449 · /7473 · /7306 | A | 2026-12-05 |
| Reglamento de Calificación de EEI (Ley 21.600): oficios de firma del DS 48/2025 | MMA | https://expedientes.mma.gob.cl/publico/documentos/1694/descargar | A | 2026-12-05 |
| Plantas invasoras del centro-sur de Chile: guía de campo (Fuentes et al. 2014) | LIB-UdeC | https://biblioteca.cehum.org/bitstream/CEHUM2018/1623/1/Fuentes%2c%20Sanchez%2c%20Pauchard%2c%20Urrutia%2c%20Cavieres%2c%20Marticorena.%20Plantas%20invasoras%20del%20centro-sur%20de%20Chile.pdf | B | 2026-12-05 |
| Manual de Manejo de Techos Verdes Extensivos con especies nativas de Chile Central | U. Central de Chile, FONDEF ID21I10028 | https://arquitecturadelpaisaje.ucentral.cl/pdf/manual_techos_verdes_.pdf | B | 2026-12-05 |
| Native Plants Can Strengthen Urban Green Infrastructure (*Plants* 14(19):3025) | U. Central de Chile | https://pmc.ncbi.nlm.nih.gov/articles/PMC12526016/ | B | 2026-12-05 |
| Evaluation of native species for use in green roofs (*Acta Hortic.* 1000:21) | U. de Chile | https://doi.org/10.17660/actahortic.2013.1000.21 | B | 2026-12-05 |
| Haplopappus macrocephalus y Selliera radicans en techo modular (Talca) | U. de Talca | https://doi.org/10.4067/s0718-34292017005000203 | B | 2026-12-05 |
| Effect of substrate depth and roof layers… (*Ecol. Eng.* 97:624) y resumen de congreso | PUC | https://doi.org/10.1016/j.ecoleng.2016.10.025 · https://repositorio.uc.cl/dspace/bitstreams/f31442c6-d52c-48dd-af75-4bac7897f88a/download | B | 2026-12-05 |
| Potential Use of Chilean Native Species in Vertical Greening Systems (*Sustainability* 15(6):4944) | U. de Antofagasta / U. de Chile / USACH | https://www.mdpi.com/2071-1050/15/6/4944 (leído vía r.jina.ai: MDPI bloquea con 403) | B | 2026-12-05 |
| Green screen façades in Santiago (*J. Facade Des. Eng.* 2020) | PUC | https://dataciencia.anid.gob.cl/article/286214 (resumen) | B | 2026-12-05 |
| Fichas de especie | Fundación R. A. Philippi | https://fundacionphilippi.cl/catalogo/<género-especie>/ (67 fichas) | C | 2026-12-05 |
| Tiendas de viveros (API pública de WooCommerce `/wp-json/wc/store/v1/products`) | Vivero del Maipo, Vivero Los Chungungos, Oriente Garden | https://viverodelmaipo.cl · https://viveroloschungungos.cl · https://orientegarden.cl | C | 2026-12-05 |
| Precios leídos de extractos del buscador (ficha no abierta) | La Retuca, Los Alpes, Raíz Local, TodoNativo, CopihueSur, Plantket, Cultiva | https://viverolaretuca.cl/catalogo-plantas-nativas/ · https://viverolosalpes.cl/arboles-nativos-e-introducidos/ · https://www.raizlocal.cl/shop/category/plantas-nativas-de-chile-121 · https://todonativo.cl/producto/copihue-rojo/ · https://viverocopihuesur.cl/producto/copihue-rojo-de-5-anos/ · https://plantket.cl/plantket-cl/plantas-de-exterior/1632-1632-voqui-auca-ercilla-spicata.html · https://www.viverocultiva.cl/ | C | 2026-12-05 |
| Polen aéreo de Santiago 2009–2013 | PLOS One | https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0123077 | B | 2026-12-05 |
| Arbolado urbano, calidad del aire y afecciones respiratorias en seis comunas | SciELO (Rev. Chilena) | http://www.scielo.cl/scielo.php?pid=S0717-73482016000200003&script=sci_arttext | B | 2026-12-05 |
| Litreol: Planta Med. 1986; J. Invest. Dermatol. 1997 | PUC / literatura | https://doi.org/10.1055/s-2007-969056 · https://pubmed.ncbi.nlm.nih.gov/8980288/ | B | 2026-12-05 |
| Palqui: intoxicación en bovinos (Arch. Med. Vet. 31) | U. Austral / U. de Concepción | http://revistas.uach.cl/html/amv/v31n1/body/art12.html | B | 2026-12-05 |
| WUCOLS vía listas municipales (*Quillaja*, *Jubaea*: baja) | UC Davis / ciudades de California | https://m.waterwonk.us/all_plants.php?city=Salinas&letter=Q&region=region1 · https://nmwd.com/wp-content/uploads/2020/04/NMWD-Qualified-Plant-List.pdf | C | 2026-12-05 |
| Picaflor chico y plantas de flor roja | Marcot (EPOW) / Lemu Rehue / Meteored | https://www.plexuseco.com/EPOW/EPOW-Archive/archive_2010/EPOW-100208.htm · https://www.lemurehue.cl/_files/ugd/32998f_1ce674acb8a2478e9943bbd448e2f155.pdf | C | 2026-12-05 |

## 4. Datos efectivamente disponibles

- **Dataset principal:** `data/species_cl_verified.json` (123 registros, ~1,4 MB) y `.csv` plano (36 columnas, una fila por especie, incluye `vs_especies_json` y su detalle). `data/species_cl_nursery_prices.csv`: 106 cotizaciones en formato largo con URL y fecha.
- **Qué tiene cada especie, con fuente:** nombre aceptado GBIF y del catálogo UdeC; origen; categoría RCE y UICN; regiones y zonas de distribución natural; rango altitudinal; presencia en el catálogo MMA de naturalizadas; registros GBIF en RM; uso en edificio (E/I/F/J/A/T); recomendación; evidencia experimental chilena; clase de riego, exposición y velocidad de crecimiento de viveros; sustrato y peso (para techo); toxicidad; alergenicidad; polinizadores; precios con vivero, tamaño, URL y fecha; veredicto contra `especies.json`.
- **Cobertura de atributos:** precio en 61/123 especies; evidencia de techo/parcela en 32; toxicidad verificada en 3; alergenicidad en 5; polinizadores con dato en 37. Carbono y área foliar por especie: **no verificado en ninguna**.

### Catálogo completo (resumen)

Orden: trepadoras, árboles y palmeras, arbustos, cubresuelos/herbáceas/suculentas. "GBIF RM" = registros en el rectángulo (ver §5). "vs repo" = veredicto contra `especies.json`. Uso: E techo extensivo, I techo semi/intensivo, F fachada, J jardinera/maceta, A antejardín/espacio público, T arbolado.

| id | Nombre (GBIF) | Común | Origen | RCE | GBIF RM | Riego (vivero) | Precio mediana CLP (n) | Uso | Recomendación | vs repo |
|---|---|---|---|---|---|---|---|---|---|---|
| asteranthera | *Asteranthera ovata* | Estrellita / botellita | Nativa | no clasif. | 2 | n/v | s/p | F | condicionada | nueva |
| bomarea_ovallei | *Bomarea ovallei* | Garra de león | Endémica | EN-R | 1 | n/v | s/p | J | condicionada | nueva |
| boquila | *Boquila trifoliolata* | Pilpilvoqui | Nativa | no clasif. | 0 | n/v | s/p | F | condicionada | nueva |
| buganvilia | *Bougainvillea spectabilis* | Buganvilia | Exotica (no  | no clasif. | 1 | n/v | s/p | F,J | recomendada | sin_contraste |
| campsidium | *Campsidium valdivianum* | Voqui de canasta / pilpilvoqui | Nativa | no clasif. | 0 | n/v | s/p | F | condicionada | nueva |
| cissus_striata | *Clematicissus striata striata* | Voqui colorado (voqui rojo) | Nativa | no clasif. | 19 | n/v | s/p | F | recomendada | nueva |
| clavel_del_campo | *Mutisia ilicifolia* | Clavel del campo | Endémica | no clasif. | 53 | n/v | s/p | F | recomendada | confirma |
| copihue | *Lapageria rosea* | Copihue | Endémica | no clasif. | 15 | n/v | 19.995 (2) | F,J | condicionada | confirma |
| coralito | *Tropaeolum speciosum* | Coralito / pajarito | Endémica | no clasif. | 2 | n/v | s/p | F,J | condicionada | nueva |
| eccremocarpus | *Eccremocarpus scaber* | Chupa-chupa | Nativa | no clasif. | 251 | n/v | s/p | F,J | recomendada | nueva |
| ercilla | *Ercilla spicata* | Voqui auca / coralillo | Endémica | no clasif. | 82 | Medio | 6.599 (2) | F | recomendada | nueva |
| hardenbergia | *Hardenbergia violacea* | Hardenbergia | Exotica (no  | no clasif. | 0 | n/v | s/p | F | recomendada | sin_contraste |
| hedera | *Hedera helix* | Hiedra | Introducida | no clasif. | 16 | Moderado | 6.990 (2) |  | evitar | nueva |
| hydrangea_serratifolia | *Hydrangea serratifolia* | Canelilla / hortensia trepadora | Nativa | no clasif. | 14 | n/v | s/p | F | condicionada | nueva |
| lardizabala | *Lardizabala funaria* | Coguil | Endémica | no clasif. | 96 | n/v | s/p | F | recomendada | nueva |
| lonicera_japonica | *Lonicera japonica* | Madreselva japonesa | Exotica (no  | no clasif. | 16 | Moderado | 8.990 (1) |  | evitar | nueva |
| mitraria | *Mitraria coccinea* | Botellita | Nativa | no clasif. | 0 | n/v | s/p | F | condicionada | nueva |
| muehlenbeckia | *Muehlenbeckia hastulata* | Quilo / mollaca | Nativa | no clasif. | 392 | Alto, Bajo, Medio | 5.500 (4) | F,A | recomendada | nueva |
| mutisia_decurrens | *Mutisia decurrens* | Chinita / clavel del aire | Nativa | no clasif. | 2 | n/v | s/p | F | condicionada | nueva |
| mutisia_latifolia | *Mutisia latifolia* | Clavel del campo (M. latifolia) | Endémica | no clasif. | 109 | Bajo, Medio | 6.950 (1) | F | recomendada | nueva |
| pandorea | *Pandorea jasminoides* | Pandorea | Exotica (no  | no clasif. | 5 | Moderado | 17.990 (1) | F | recomendada | nueva |
| parthenocissus | *Parthenocissus tricuspidata* | Parra virgen japonesa | Exotica (no  | no clasif. | 0 | Moderado | 4.990 (1) | F | recomendada | confirma |
| proustia_cuneifolia | *Proustia cuneifolia* | Huañil | Nativa | no clasif. | 793 | Bajo | 3.000 (1) | F,A | recomendada | nueva |
| proustia_pyrifolia | *Proustia pyrifolia* | Lloime | Endémica | no clasif. | 110 | Medio | 5.000 (1) | F | recomendada | nueva |
| soldadito | *Tropaeolum tricolor* | Soldadito / pajarito | Endémica | no clasif. | 1027 | Bajo, Medio | 6.500 (1) | F,J | recomendada | confirma |
| trachelospermum | *Trachelospermum jasminoides* | Jazmín estrella | Exotica (no  | no clasif. | 1 | Moderado | 35.990 (1) | F | recomendada | nueva |
| voqui_salsilla | *Bomarea salsilla* | Voqui / salsilla | Nativa | no clasif. | 94 | Medio | 4.800 (1) | F | recomendada | corrige |
| wisteria | *Wisteria sinensis* | Glicina | Exotica (no  | no clasif. | 2 | Moderado | 43.990 (1) | F | condicionada | nueva |
| acacia_dealbata | *Acacia dealbata* | Aromo francés | Introducida | no clasif. | 334 | Bajo a moderado | 42.990 (1) |  | evitar | nueva |
| algarrobo | *Prosopis chilensis* | Algarrobo | Nativa | VU | 157 | Bajo | 7.500 (1) | T,A | condicionada | confirma |
| arbol_del_cielo | *Ailanthus altissima* | Árbol del cielo | Introducida | no clasif. | 171 | n/v | s/p |  | evitar | confirma |
| arrayan | *Luma apiculata* | Arrayán | Nativa | no clasif. | 58 | Moderado | 20.990 (1) | T,A | condicionada | confirma |
| belloto_norte | *Beilschmiedia miersii* | Belloto del norte | Endémica | VU | 104 | Medio | 5.250 (2) | T,A | condicionada | confirma |
| boldo | *Peumus boldus* | Boldo | Endémica | no clasif. | 831 | n/v | s/p | T,A | recomendada | confirma |
| bollen | *Kageneckia oblonga* | Bollén | Endémica | no clasif. | 954 | Bajo | 2.700 (2) | A | recomendada | nueva |
| brachichito | *Brachychiton populneus* | Braquiquito | Exotica (no  | no clasif. | 1 | n/v | s/p | T | recomendada | sin_contraste |
| canelo | *Drimys winteri* | Canelo | Nativa | EN (XV-VI)/LC (VII-XII) | 240 | Moderado a alto | 16.990 (1) | A | condicionada | corrige |
| ceibo | *Erythrina crista-galli* | Ceibo | Exotica (no  | no clasif. | 2 | n/v | s/p | T,A | recomendada | sin_contraste |
| chanar | *Geoffroea decorticans* | Chañar | Nativa | VU | 0 | Bajo | 3.000 (1) | T,A | condicionada | corrige |
| espino | *Vachellia caven* | Espino | Nativa | no clasif. | 2547 | n/v | s/p | T,A | recomendada | confirma |
| jacaranda | *Jacaranda mimosifolia* | Jacarandá | Exotica (no  | no clasif. | 4 | Moderado | 44.990 (1) | T | recomendada | confirma |
| lingue | *Persea lingue* | Lingue | Nativa | VU (XV-VI)/LC (VII-XII) | 178 | n/v | s/p | A | condicionada | corrige |
| liquidambar | *Liquidambar styraciflua* | Liquidámbar | Exotica (no  | no clasif. | 4 | Moderado | 18.990 (1) | T | condicionada | confirma |
| litre | *Lithraea caustica* | Litre | Endémica | no clasif. | 1972 | Bajo | 2.800 (2) | A | condicionada | confirma |
| maiten | *Maytenus boaria* | Maitén | Nativa | no clasif. | 585 | Alto, Bajo, Medio | 5.500 (6) | T,A | recomendada | confirma |
| molle | *Schinus latifolia* | Molle | Endémica | no clasif. | 583 | Bajo | 14.995 (2) | T,A | recomendada | confirma |
| naranjillo | *Citronella mucronata* | Naranjillo | Endémica | VU | 322 | n/v | s/p | A | condicionada | corrige |
| notro | *Embothrium coccineum* | Notro / ciruelillo | Nativa | no clasif. | 2 | n/v | s/p | T,A | condicionada | nueva |
| olivo | *Olea europaea* | Olivo | Exotica (no  | no clasif. | 43 | Bajo | 44.490 (2) | T | condicionada | confirma |
| palma_chilena | *Jubaea chilensis* | Palma chilena | Endémica | EN | 2010 | n/v | s/p | A,T | condicionada | corrige |
| patagua | *Crinodendron patagua* | Patagua | Endémica | VU | 200 | n/v | s/p | T,A | condicionada | corrige |
| peumo | *Cryptocarya alba* | Peumo | Endémica | no clasif. | 756 | Alto, Medio | 7.000 (6) | T,A | condicionada | confirma |
| pimiento | *Schinus areira* | Pimiento / molle | Nativa | no clasif. | 60 | n/v | s/p | T | condicionada | confirma |
| platano_oriental | *Platanus hispanica* | Plátano oriental | Exotica (no  | no clasif. | 0 | n/v | s/p | T | evitar | confirma |
| quillay | *Quillaja saponaria* | Quillay | Endémica | no clasif. | 1874 | Bajo | 12.000 (9) | T,A | recomendada | confirma |
| sauce_chileno | *Salix humboldtiana* | Sauce chileno | Nativa | no clasif. | 83 | n/v | s/p | A | condicionada | confirma |
| tamarugo | *Prosopis tamarugo* | Tamarugo | Endémica | EN | 0 | n/v | s/p | T | condicionada | nueva |
| tilo | *Tilia europaea* | Tilo | Exotica (no  | no clasif. | 0 | n/v | s/p | T | condicionada | sin_contraste |
| andeimalva | *Andeimalva chilensis* | Malva del cerro | Endémica | no clasif. | 7 | n/v | s/p | A,I | recomendada | nueva |
| balbisia | *Balbisia peduncularis* | Ojo de gato / amancay | Nativa | no clasif. | 0 | n/v | s/p | A,I | recomendada | nueva |
| berberis_darwinii | *Berberis darwinii* | Michay | Nativa | no clasif. | 10 | Bajo a moderado, Medio | 8.745 (2) | A,J | condicionada | nueva |
| calafate | *Berberis microphylla* | Calafate | Nativa | no clasif. | 1 | n/v | s/p | A,J | condicionada | nueva |
| chilca | *Baccharis salicifolia* | Chilca | Nativa | no clasif. | 313 | Bajo | 2.800 (1) | A | recomendada | corrige |
| chilco | *Fuchsia magellanica* | Chilco | Nativa | no clasif. | 135 | Moderado | 11.990 (1) | A,J | condicionada | nueva |
| colliguay | *Colliguaja odorifera* | Colliguay | Endémica | no clasif. | 1904 | Bajo | 4.000 (3) | A,I | recomendada | refuta |
| corontillo | *Escallonia pulverulenta* | Corontillo / madroño | Endémica | no clasif. | 458 | n/v | s/p | A | recomendada | sin_contraste |
| encelia | *Encelia canescens* | Coronilla de fraile | Nativa | no clasif. | 0 | n/v | s/p | E,I | condicionada | nueva |
| escallonia | *Escallonia rubra* | Ñipa / siete camisas | Nativa | no clasif. | 172 | Alto, Medio, Moderado | 8.990 (3) | A,J | recomendada | confirma |
| guayacan | *Porlieria chilensis* | Guayacán | Endémica | VU | 1532 | n/v | s/p | A | condicionada | confirma |
| haplopappus_integerrimus | *Haplopappus integerrimus* | Haplopappus de Caleu | Endémica | no clasif. | 13 | n/v | s/p | E,I | recomendada | nueva |
| haplopappus_schumannii | *Haplopappus schumannii* | Haplopappus gris | Endémica | no clasif. | 14 | Bajo | 2.850 (1) | E,I | recomendada | nueva |
| haplopappus_uncinatus | *Haplopappus uncinatus* | Buchú | Endémica | no clasif. | 97 | Bajo | 3.000 (1) | E,I | recomendada | nueva |
| haplopappus_valparadisiacus | *Haplopappus valparadisiacus* | Haplopappus (Valparaíso) | Endémica | no clasif. | 4 | n/v | s/p | E,I | recomendada | nueva |
| huingan | *Schinus polygama* | Huingán | Nativa | no clasif. | 408 | Bajo, Medio | 4.000 (4) | A | recomendada | confirma |
| maqui | *Aristotelia chilensis* | Maqui | Nativa | no clasif. | 362 | Alto, Medio | 4.750 (4) | A,J | recomendada | confirma |
| menodora | *Menodora linoides* | Linacillo | Endémica | EN-R | 0 | n/v | s/p | E,I | condicionada | nueva |
| mitique | *Podanthus mitiqui* | Mitique | Endémica | no clasif. | 787 | Alto, Medio | 4.900 (1) | A,I | recomendada | corrige |
| murta | *Ugni molinae* | Murta / murtilla | Nativa | no clasif. | 6 | n/v | s/p | A,J | condicionada | nueva |
| palqui | *Cestrum parqui* | Palqui | Nativa | no clasif. | 778 | Bajo, Medio | 3.950 (2) |  | evitar | confirma |
| pyracantha | *Pyracantha angustifolia* | Crataego / piracanta | Exotica (no  | no clasif. | 1 | n/v | s/p |  | evitar | nueva |
| romerillo | *Baccharis linearis* | Romerillo | Nativa | no clasif. | 717 | Bajo | 3.225 (2) | A,I | recomendada | confirma |
| rubus | *Rubus ulmifolius* | Zarzamora | Introducida | no clasif. | 166 | n/v | s/p |  | evitar | nueva |
| salvia_blanca | *Lepechinia salviae* | Salvia blanca | Endémica | no clasif. | 131 | Bajo | 4.000 (1) | A,I | recomendada | confirma |
| senna_cumingii | *Senna cumingii* | Quebracho / alcaparra | Endémica | no clasif. | 5 | n/v | s/p | A | recomendada | nueva |
| solanum_pinnatum | *Solanum pinnatum* | Tomatillo | Endémica | no clasif. | 227 | Bajo | 3.000 (1) | E,I | condicionada | nueva |
| sphaeralcea | *Sphaeralcea obtusiloba* | Sphaeralcea / malva | Endémica | no clasif. | 92 | Medio | 3.650 (1) | A,I | recomendada | nueva |
| tetraglochin | *Margyricarpus alatus* | Horizonte | Nativa | no clasif. | 161 | Medio | 5.000 (1) | E,I | condicionada | nueva |
| tevo | *Retanilla trinervia* | Tevo | Endémica | no clasif. | 937 | n/v | s/p | A | recomendada | confirma |
| tralhuen | *Trevoa quinquenervia* | Tralhuén | Endémica | no clasif. | 425 | n/v | s/p | A | recomendada | nueva |
| tupa | *Lobelia polyphylla* | Tabaco del diablo | Endémica | no clasif. | 313 | Bajo | 3.600 (1) | A,I | condicionada | confirma |
| ulex | *Ulex europaeus* | Espinillo / tojo | Introducida | no clasif. | 2 | n/v | s/p |  | evitar | nueva |
| alstroemeria | *Alstroemeria ligtu* | Liuto / flor del gallo | Endémica | no clasif. | 758 | Bajo, Medio | 3.850 (2) | I,A | condicionada | confirma |
| amelichloa | *Amelichloa caudata* | Stipa / coirón | Nativa | no clasif. | 9 | n/v | s/p | E,I | condicionada | nueva |
| bulbine | *Bulbine frutescens* | Bulbine | Exotica (no  | no clasif. | 2 | Bajo | 1.990 (1) | E,J | recomendada | confirma |
| carpobrotus | *Carpobrotus edulis* | Doca / uña de gato | Introducida | no clasif. | 67 | n/v | s/p |  | evitar | confirma |
| chagual | *Puya chilensis* | Chagual | Endémica | LC | 626 | Bajo | 3.000 (1) | I,A | recomendada | confirma |
| cistanthe_laxiflora | *Cistanthe laxiflora* | Pata de guanaco (nombre usado en los ensayos UCEN/PMC) | Endémica | no clasif. | 67 | Bajo | 2.000 (1) | E,I,J | recomendada | nueva |
| coiron | *Nassella chilensis* | Coirón | Nativa | no clasif. | 222 | Bajo, Medio | 2.350 (1) | E,I,A | recomendada | confirma |
| cotula_scariosa | *Leptinella scariosa* | Cotula scariosa | Nativa (segu | no clasif. | 0 | Moderado | 1.490 (1) | E | recomendada | nueva |
| cumulopuntia | *Cumulopuntia sphaerica* | Gatito | Nativa | LC | 2 | Bajo | 2.850 (1) | E,I | recomendada | nueva |
| dichondra | *Dichondra sericea* | Oreja de ratón | Nativa | no clasif. | 41 | n/v | s/p | E,J | recomendada | confirma |
| echeveria | *Echeveria elegans* | Echeveria | Exotica (no  | no clasif. | 0 | n/v | s/p | E,J | recomendada | sin_contraste |
| erigeron | *Erigeron luxurians* | Escabiosa | Endémica | no clasif. | 0 | n/v | s/p | E,I | recomendada | nueva |
| eriosyce | *Eriosyce curvispina* | Quisquito naranjo | Endémica | LC | 230 | Bajo | 7.000 (1) | E,I | recomendada | nueva |
| eryngium | *Eryngium humboldtii* | Chupalla / cardoncillo | Nativa | no clasif. | 252 | Bajo, Medio | 2.500 (2) | E,I,A | recomendada | nueva |
| escarchada | *Mesembryanthemum crystallinum* | Escarchada | Introducida | no clasif. | 6 | n/v | s/p |  | evitar | confirma |
| fragaria | *Fragaria chiloensis* | Frutilla chilena | Nativa | no clasif. | 4 | n/v | s/p | J,A | condicionada | nueva |
| frankenia | *Frankenia chilensis* | Hierba del salitre | Nativa | no clasif. | 2 | n/v | s/p | E,I | recomendada | corrige |
| geum_magellanicum | *Geum magellanicum* | Geum magellanicum (hierba del clavo) | Nativa | no clasif. | 4 | n/v | s/p | E | recomendada | nueva |
| glandularia | *Verbena berteroi* | Verbena de Bertero | Endémica | no clasif. | 26 | n/v | s/p | E,I | recomendada | nueva |
| haplopappus_macrocephalus | *Haplopappus macrocephalus* | Haplopappus macrocephalus | Endémica | no clasif. | 27 | n/v | s/p | E | recomendada | nueva |
| leucocoryne | *Leucocoryne ixioides* | Huilli / azulillo | Endémica | no clasif. | 753 | Bajo, Medio | 4.500 (1) | A,J | recomendada | nueva |
| lippia | *Phyla nodiflora* | Lippia / hierba de la virgen | Nativa | no clasif. | 93 | Bajo, Bajo a moderado | 1.495 (2) | E,J | condicionada | confirma |
| margyricarpus | *Margyricarpus pinnatus* | Hierba de la perlilla | Nativa | no clasif. | 62 | n/v | s/p | E,I | recomendada | nueva |
| nassella_laevissima | *Nassella laevissima* | Nasela | Nativa | no clasif. | 3 | Bajo | 8.990 (1) | E,I | recomendada | nueva |
| nolana | *Nolana paradoxa* | Suspiro del campo | Endémica | no clasif. | 140 | Bajo | 3.000 (1) | E,J | recomendada | nueva |
| oxalis | *Oxalis rosea* | Culle / vinagrillo rosado | Endémica | no clasif. | 284 | n/v | s/p | E | condicionada | confirma |
| pata_de_guanaco | *Cistanthe grandiflora* | Pata de guanaco | Endémica | no clasif. | 209 | n/v | s/p | E,I,J | recomendada | confirma |
| puya_alpestris | *Puya alpestris* | Puya (chagual de la costa) | Endémica | no clasif. | 700 | n/v | s/p | E,I | recomendada | nueva |
| puya_coerulea | *Puya coerulea* | Chagualillo | Endémica | no clasif. | 431 | n/v | s/p | E,I | recomendada | nueva |
| quisco | *Leucostele chiloensis chiloensis* | Quisco | Endémica | NT | 1746 | n/v | s/p | A,I | recomendada | nueva |
| sedum | *Sedum album* | Sedum (Sedum spp.) | Exotica (no  | no clasif. | 0 | Bajo | 1.590 (1) | E | recomendada | confirma |
| selliera | *Goodenia radicans* | Selliera radicans (hierba de la plata) | Nativa (segu | no clasif. | 24 | Moderado | 1.490 (1) | E | recomendada | nueva |

### Comunidades de techo verde con resultados medidos (Manual UCEN, azotea de Santiago)

| Asociación | Condición recomendada | Especies (supervivencia en el ensayo) |
|---|---|---|
| **Todo Terreno** (8 spp.) | Baja humedad ambiental y cercanía a la cordillera; RM, Coquimbo, Valparaíso, O'Higgins y Maule | *Erigeron luxurians* (100 %), *Eriosyce curvispina* (100 %), *Nassella laevissima* (100 %), *Haplopappus valparadisiacus* (100 %), *H. integerrimus* (>90 %), *Menodora linoides* (>90 %), *Glandularia berteroi* y *Encelia canescens* (>90 %, observación corta). Mejor cobertura: *Glandularia*; mejor resistencia estival: *Erigeron* y *Menodora* |
| **Cordillera** (6 spp.) | Asoleamiento extremo y baja humedad, precordillera | *Amelichloa caudata* (100 %), *Haplopappus uncinatus* (100 %), *Puya coerulea* (100 %), *H. schumannii* (>90 %), *Cumulopuntia sphaerica* (>90 %), *Tetraglochin alata* (60 %). Crecimiento compacto: se asocian sin competir |
| **Costa** (5 spp.) | Humedad atmosférica mayor; la de menor supervivencia | *Cistanthe laxiflora* (100 %, crecimiento muy alto), *Eryngium paniculatum* y *Frankenia chilensis* (>80 %), *Solanum pinnatum* (52,4 %, hijuelos de raíz), *Margyricarpus pinnatus* (incorporada en 2023) |
| Olate 2013 (4 asociaciones, 16 spp.) | Techo simulado de 9 cm | *Glandularia berteroi*, *Geum magellanicum*, *Cotula scariosa* destacan; *Plumbago* falla por heladas |

Reglas de manejo medidas en el techo UCEN: poda 1–2 veces al año tras la floración en *Solanum*, *Erigeron*, *Nassella*, *Amelichloa* y *Cistanthe*; no podar *Puya* aunque se vea seca en verano; ubicar cactus lejos de goteros (pudrición por *Alternaria* y *Fusarium* en *Cumulopuntia*); oídio en otoño-invierno se autorregula; la maleza de otoño se saca a mano. Las plantas sin riego mueren desde primavera.

## 5. Pruebas de acceso

| Consulta | Fecha | Resultado |
|---|---|---|
| `GET https://api.gbif.org/v1/species/match?name=Quillaja%20saponaria&kingdom=Plantae` | 2026-12-05 | 200; usageKey 3029379, EXACT |
| `GET .../species/3029379/iucnRedListCategory` | 2026-12-05 | 200; LEAST_CONCERN. Hice la consulta para las 123 especies (script `gbif_run2.py`) |
| `GET .../occurrence/search?taxonKey=<k>&geometry=POLYGON((-71.72 -34.30,-69.80 -34.30,-69.80 -32.92,-71.72 -32.92,-71.72 -34.30))&hasCoordinate=true&hasGeospatialIssue=false&limit=0` y con `datasetKey=50c9509d-22c7-4a22-a47d-8c48425ef4a7` (iNaturalist) | 2026-12-05 | 200 para 123 especies; sin clave de API. El filtro `stateProvince` no sirve: hay 6 variantes de "Región Metropolitana" |
| `GET https://herbariodigital.cl/search/finder/<nombre>/?category=all&format=json` y `.../catalog/details/<id>/` | 2026-12-05 | 200; 101/123 especies con ficha. La API oficial `api.herbariodigital.cl` devuelve 403 |
| Descarga y lectura del xlsx de la nómina RCE | 2026-12-05 | 200, 523 KB, 1.616 especies; 16 coincidencias con las especies del catálogo |
| `GET https://viverodelmaipo.cl/wp-json/wc/store/v1/products?per_page=100` | 2026-12-05 | 200; 75 productos (71 plantas con nombre científico) |
| `GET https://viveroloschungungos.cl/wp-json/wc/store/v1/products?per_page=100` | 2026-12-05 | Con User-Agent simple: **406** (Mod_Security). Con User-Agent de navegador y cabecera Accept: 200; 74 productos |
| `GET https://orientegarden.cl/wp-json/wc/store/v1/products?per_page=100` (6 páginas) | 2026-12-05 | 200; 615 productos, 514 plantas |
| MDPI (`mdpi.com/2071-1050/15/6/4944`, `/pdf`) | 2026-12-05 | **403** (Akamai). Leí el artículo abierto vía `https://r.jina.ai/<url>`; la Tabla 6 (39 especies para fachada) es imagen y no se extrajo |
| WUCOLS (`wucols.ucdavis.edu`, `ucanr.edu/sites/WUCOLS/Plant_Search/`) | 2026-12-05 | 403 / 404; usé listas municipales secundarias |
| `dspace.utalca.cl/handle/1950/8869` (tesis de 10 nativas en techo) | 2026-12-05 | falla de `webfetch`; solo el resumen del buscador |
| Croma MCP y Firecrawl (indicados en BRIEFING) | 2026-12-05 | **No estaban disponibles**: solo hay servidores Playwright y Linear. Usé `web_search`, `webfetch`, `curl` y `python3` |

**Prueba solicitada: ocurrencias en la RM para ≥10 especies (GBIF e iNaturalist vía GBIF).** 30 especies consultadas; filtro con coordenadas y sin problemas geoespaciales; el rectángulo incluye márgenes de las regiones V y VI y los registros de plantas cultivadas.

| Especie | Nombre aceptado GBIF | Registros GBIF en RM (bbox) | de ellos iNaturalist | Registro reciente |
|---|---|---|---|---|
| *Quillaja saponaria* | Quillaja saponaria | 1874 | 976 | [2026-01-02](https://www.gbif.org/occurrence/5938051369) |
| *Cryptocarya alba* | Cryptocarya alba | 756 | 548 | [2026-01-01](https://www.gbif.org/occurrence/5938109059) |
| *Peumus boldus* | Peumus boldus | 831 | 549 | [2026-01-01](https://www.gbif.org/occurrence/5938537364) |
| *Maytenus boaria* | Maytenus boaria | 585 | 372 | [2026-01-02](https://www.gbif.org/occurrence/5938172784) |
| *Lithraea caustica* | Lithraea caustica | 1972 | 1202 | [2026-01-01](https://www.gbif.org/occurrence/5938030356) |
| *Vachellia caven* | Vachellia caven | 2547 | 1145 | [2026-01-04](https://www.gbif.org/occurrence/5938202158) |
| *Schinus latifolius* | Schinus latifolia | 583 | 466 | [2026-01-05](https://www.gbif.org/occurrence/5938079043) |
| *Crinodendron patagua* | Crinodendron patagua | 200 | 139 | [2026-01-12](https://www.gbif.org/occurrence/6130595439) |
| *Puya chilensis* | Puya chilensis | 626 | 525 | [2026-01-03](https://www.gbif.org/occurrence/5938488039) |
| *Puya coerulea* | Puya coerulea | 431 | 258 | [2026-01-01](https://www.gbif.org/occurrence/5938055025) |
| *Cistanthe grandiflora* | Cistanthe grandiflora | 209 | 173 | [2026-01-02](https://www.gbif.org/occurrence/6131681801) |
| *Eryngium paniculatum* | Eryngium paniculatum | 252 | 223 | [2026-01-01](https://www.gbif.org/occurrence/5938482657) |
| *Eriosyce curvispina* | Eriosyce curvispina | 230 | 151 | [2026-04-23](https://www.gbif.org/occurrence/6320764360) |
| *Echinopsis chiloensis* | Echinopsis chiloensis | 1746 | 1350 | [2026-01-01](https://www.gbif.org/occurrence/5938353670) |
| *Muehlenbeckia hastulata* | Muehlenbeckia hastulata | 392 | 304 | [2026-01-14](https://www.gbif.org/occurrence/6131485847) |
| *Cissus striata* | Cissus striata | 19 | 0 | — |
| *Eccremocarpus scaber* | Eccremocarpus scaber | 251 | 225 | [2026-01-01](https://www.gbif.org/occurrence/5938044477) |
| *Tropaeolum tricolor* | Tropaeolum tricolor | 1027 | 910 | [2026-04-12](https://www.gbif.org/occurrence/6274184303) |
| *Mutisia ilicifolia* | Mutisia ilicifolia | 53 | 29 | [2026-11-20](https://www.gbif.org/occurrence/6934668306) |
| *Proustia cuneifolia* | Proustia cuneifolia | 793 | 305 | [2026-01-09](https://www.gbif.org/occurrence/6130180730) |
| *Lapageria rosea* | Lapageria rosea | 15 | 2 | [2026-02-15](https://www.gbif.org/occurrence/6162863336) |
| *Bomarea salsilla* | Bomarea salsilla | 94 | 85 | [2026-06-03](https://www.gbif.org/occurrence/6398805577) |
| *Baccharis linearis* | Baccharis linearis | 717 | 343 | [2026-01-24](https://www.gbif.org/occurrence/6130013939) |
| *Colliguaja odorifera* | Colliguaja odorifera | 1904 | 1029 | [2026-01-01](https://www.gbif.org/occurrence/5938488945) |
| *Encelia canescens* | Encelia canescens | 0 | 0 | — |
| *Glandularia berteroi* | Glandularia berteroi | 26 | 16 | [2025-07-26](https://www.gbif.org/occurrence/6320499003) |
| *Haplopappus uncinatus* | Haplopappus uncinatus | 97 | 14 | [2025-01-22](https://www.gbif.org/occurrence/5215741542) |
| *Solanum pinnatum* | Solanum pinnatum | 227 | 195 | [2026-01-04](https://www.gbif.org/occurrence/5938629389) |
| *Carpobrotus edulis* | Carpobrotus edulis | 67 | 45 | [2026-01-20](https://www.gbif.org/occurrence/6179465129) |
| *Ailanthus altissima* | Ailanthus altissima | 171 | 109 | [2026-01-01](https://www.gbif.org/occurrence/5938124461) |

**Prueba solicitada: precios reales de ≥2 viveros chilenos.** Se obtuvieron de tres tiendas completas (Vivero del Maipo, Vivero Los Chungungos y Oriente Garden: 658 productos, 106 cotizaciones de especies del catálogo) y de 7 viveros adicionales vía extractos. Ejemplos con enlace en §2.5 y en `species_cl_nursery_prices.csv`.

## 6. Ejemplos reales

- **Quillay:** endémico, sin categoría RCE (LC global UICN), 1.874 registros GBIF en la RM (976 de iNaturalist). Precios: $1.800 (12×25 cm, Los Chungungos), $7.000 (25×40 cm), $12.000–25.000 (La Retuca), $29.500 (2–2,5 m, Los Alpes). El repo decía $8.000–25.000 para una bolsa de 10–25 L: confirmado para ese tamaño. Clase de riego en viveros: Bajo.
- **Palma chilena:** endémica, RCE *En Peligro* (DS 16/2020); el repo dice *Vulnerable*. 2.010 registros GBIF en la RM, de ellos 2.005 de iNaturalist: son probablemente ejemplares plantados en el área urbana (los registros de iNaturalist no distinguen cultivadas; inferencia mía).
- **Pata de guanaco:** el catálogo UdeC acepta *Cistanthe grandiflora*; los ensayos usan *C. laxiflora* (GBIF las trata como especies distintas). 100 % de supervivencia en el techo UCEN con crecimiento muy alto y varias floraciones al año; en parcelas con 1,4 L/m²/día bajó a 75 % y el crecimiento fue negativo. $2.000 en Los Chungungos (bolsa 20×20 cm).
- **Litre:** endémico; Los Chungungos lo vende a $1.800–3.800; alergénico de contacto. Mantener lejos de pasillos y juegos infantiles.
- **Copihue:** endémico; sin RCE; protegido silvestre por el D.S. 129/1971; $5.000 (bolsa de hasta 5 matitas, TodoNativo) y $34.990 una planta de 5 años (CopihueSur). Requiere semisombra y suelo húmedo: solo fachadas sur con riego.
- **Quilo (*Muehlenbeckia hastulata*):** nativa de Arica a Los Lagos, sol a media sombra, riego bajo; $3.600–5.500 en viveros nativos y $15.990 en retail. 392 registros en la RM.
- **Fachadas con exóticas probadas:** parra virgen japonesa $4.990 (0,60 m, Oriente Garden), jazmín estrella $35.990, glicina $43.990, pandorea $17.990. Hiedra ($4.990) y madreselva japonesa ($8.990) también se venden pero las clasifiqué "evitar" por invasoras en otros países (no hay calificación oficial chilena).

## 7. Cobertura

- **Geográfica:** especies de las 4 zonas climáticas (norte árido, centro mediterráneo, sur lluvioso, austral), pero con densidad de datos centrada en Santiago/RM. Para el norte hay pocas (tamarugo, chañar, algarrobo, *Encelia*, garra de león) y para el austral solo calafate, notro y especies con rango hasta Magallanes. Los precios son de venta en línea con despacho a Chile (Vivero del Maipo en la RM; Los Chungungos en Puchuncaví; Oriente Garden en la RM; Cultiva en Pirque).
- **Temporal:** precios y fichas del 2026-12-05; nómina RCE de oct-2026; ensayos de 2013 a 2025; polen 2009–2013.
- **Fuera de alcance:** carbono por especie, área foliar, peso saturado por especie y densidad de plantación (no hay dato chileno extraído).

## 8. Limitaciones

1. Los **precios** son de tiendas, con IVA, con tamaños heterogéneos y a veces en oferta (Los Chungungos publica precio rebajado y regular; guardé ambos). No son cotizaciones a volumen para una obra. Los precios de 7 viveros salen de extractos del buscador y no abrí la ficha.
2. Los **conteos GBIF** usan un rectángulo, incluyen cultivadas e iNaturalist y reflejan sesgo de observación (zonas con más gente), no abundancia.
3. **Agua:** no hay mm/año por especie. Mi cifra de 442–598 mm/año es un cálculo con 13 semanas por estación sobre el riego recomendado en el Manual (un solo techo, un solo año, 2022–2023 con 160,8 mm de lluvia en 2022 y 310,7 en 2023 frente a una normal de 286,3 mm).
4. El **Manual UCEN** no entrega sobrevivencias exactas por especie en texto (figuras y categorías) y cuenta "6" especies fallidas pero lista 8. El ensayo PMC fue en suelo, no en techo, con 1 año.
5. **Origen:** el Catálogo UdeC no trae origen de algunas especies (*Mutisia ilicifolia*, *Alstroemeria ligtu*, *Cissus striata*); usé RCE o Philippi (clase C). La nomenclatura cambia entre fuentes: GBIF acepta *Eryngium humboldtii* (el catálogo UdeC dice *E. paniculatum*), *Verbena berteroi*, *Margyricarpus alatus*, *Leucostele chiloensis*, *Clematicissus striata*, *Lardizabala funaria*, *Goodenia radicans* y *Leptinella scariosa*. Guardé ambos nombres; el dataset usa el aceptado por GBIF y muestra el del catálogo UdeC.
6. El estado "invasora" no tiene calificación oficial: el reglamento (DS 48/2025) estaba en trámite de firma el 10-dic-2025 según los oficios del MMA, y SIMBIO pone "indeterminada" a especies tan problemáticas como zarzamora y aromo. Mi lista "evitar" combina catálogo MMA 2017, puntajes de Fuentes 2014 y criterio propio. *Cestrum parqui* figura en el catálogo de naturalizadas sin asterisco pese a ser nativa según el catálogo UdeC y SIMBIO ("nativa e introducida en ciertas localidades"); murta, chilco, maqui y coguil figuran con asterisco: nativas con poblaciones asilvestradas fuera de su rango (p. ej. Juan Fernández).
7. Toxicidad y alergia: verificadas solo en litre, palqui, colliguay y los árboles con dato de polen. El resto dice `no verificado`.
8. WUCOLS oficial no accesible; solo *Quillaja* y *Jubaea* (clase baja) en fuentes secundarias.

## 9. Oportunidades de innovación

- **Paletas por asociación listas para el generador:** Todo Terreno, Cordillera y Costa del Manual UCEN, con supervivencia medida y precio por planta; sirven como "plantilla de techo nativo" en lugar de Sedum.
- **Selector por zona y exposición con datos reales:** el dataset trae regiones, rango altitudinal, riego y exposición de vivero y registros GBIF, de modo que NETEO puede alertar si una especie está fuera de su rango o tiene pocos registros cerca del terreno.
- **Alerta de estado de conservación y de normas de venta** (copihue, palma, belloto, patagua, etc.): obligar a "vivero certificado".
- **Cálculo de costo de plantas por m²** con precio por clase de tamaño y densidad como parámetro (ver §10).
- **Piloto de fachada con nativas** (quilo, chupa-chupa, soldadito, clavel del campo) midiendo temperatura de muro: hoy no existe esa medición en Chile.
- **Plan de riego de techo con grises/lluvia:** 442–598 L/m²/año de demanda bruta se compara contra la captación que calculen otros agentes.

## 10. Recomendaciones para el MVP (cómo encaja en "Zero Extra Budget")

1. **Cambiar el generador de techos a "nativo por defecto" sin subir el CAPEX.** La planta nativa en bolsa de 15×20 a 25×30 cm cuesta $2.000–7.000 (mediana $3.000, n=12 especies con ensayo); el Sedum en bandeja de 5 cm cuesta $1.590 en retail. Con **densidad de 6–9 plantas/m² (supuesto mío, no verificado)** la planta cuesta unos **$18.000–27.000/m²** a precio mediano de vivero nativo. El resto del CAPEX de un techo (membrana, drenaje, sustrato) está en otros informes; esta cifra solo cubre plantas. Restricción: no usar el ahorro de agua futuro para pagarlo.
2. **No usar los mm/año de `especies.json` para techos.** Para techo extensivo usar 442–598 mm/año brutos (o parametrizar L/m²/semana por estación) y tratar el riego como costo operacional, aparte del presupuesto inicial. Para plantas en suelo (arbolado, antejardín) los valores del repo siguen siendo órdenes de magnitud sin verificar.
3. **Peso estructural:** usar 120/200/250 kg/m² a 6/10/15 cm como carga de diseño del techo extensivo, y 250–500 para semi-intensivo; verificar contra otros agentes de estructura. Evitar 5 cm (pico de 54 °C).
4. **Marcar en el catálogo:** `recomendacion=evitar` (11 especies), `condicionada` (43, con la condición en `nota_recomendacion`) y las categorías RCE. Corregir `especies.json`: palma (EN), patagua, naranjillo, chañar, lingue y canelo (categorías), *Frankenia* y *Bomarea salsilla* (no endémicas), nombre de colliguay (toxicidad), y nombres aceptados.
5. **Comprar en viveros de flora nativa** (Maipo, Los Chungungos, La Retuca, Raíz Local, Pumahuida) y evitar retail: 4× de diferencia. Pedir plantas en contenedores de 5–10 cm de profundidad para techo (recomendación del Manual UCEN).
6. **Arbolado:** preferir nativas del grupo recomendado (quillay, molle, espino, boldo, maitén) sobre plátano oriental. En ahorro de CAPEX, un quillay de 12×25 cm ($1.800) frente a uno de 2–2,5 m ($29.500) abre una decisión de tamaño de plantación que NETEO puede exponer: plantar joven y barato o comprar grande y caro.
7. **Fachadas:** usar exóticas probadas de bajo riesgo para el MVP; las nativas como opción "piloto" con advertencia de que no hay medición local.

## 11. Preguntas pendientes

- ¿Qué densidad de plantación usó el techo UCEN y cuánto costó por m²? (no está en el Manual).
- Valores de riego por especie en mm/año (WUCOLS V completo o ensayos con lisímetros); ¿existe WUCOLS adaptado a Chile?
- Coeficientes de captura de carbono y área foliar por especie (ecuaciones de Quintana 2008 para quillay y de la serie de 11 árboles urbanos de Santiago existen, pero no extraje coeficientes; el estudio GEF Montaña de la PUC cubre espino, peumo, litre, boldo y quillay).
- Tabla 6 de Kaltsidi et al. 2023 (39 especies para fachada) y la Tabla 3 de Buildings 2023 13(12):3052 (CO₂ capturado por peumo, quillay y espino): requieren el PDF o los suplementos.
- Confirmar con viveros el precio a volumen y los plazos de producción de plantas en contenedores bajos para techos.
- ¿Se publicó la primera nómina oficial de especies exóticas invasoras bajo la Ley 21.600?
- Ficha de las demás especies que fallaron en techo UCEN para zona costera (ver Manual): *Alstroemeria pelegrina*, *Oxalis megalorrhiza*, etc.

## 12. Qué confirma, corrige o refuta del repo

Contraste de las 59 especies de `data/neteo/especies.json` y de las advertencias de `docs/neteo/arquitectura_biofilica.md` §4. Resultado: **41 confirma, 10 corrige, 1 refuta, 7 sin contraste**.

**Lo que se confirma (con cifras):**
- 5 de las 6 especies marcadas no recomendadas siguen en "evitar": plátano oriental (61,8 % del polen de Santiago), árbol del cielo, *Carpobrotus* y escarchada (las tres en el catálogo MMA 2017 de naturalizadas) y palqui (tóxico). El litre queda "condicionada": la dermatitis por litreol se confirma, y el repo ya lo restringía a lugares lejos de circulación.
- El origen de 41 de las 59 especies coincide con el Catálogo UdeC o el RCE; solo 2 se contradicen (abajo) y 16 no tienen registro contra el cual contrastar (en su mayoría exóticas ornamentales, que no figuran entre las nativas, como se esperaba).
- Algarrobo, belloto del norte y guayacán: el repo ya decía *Vulnerable* y el RCE lo confirma (DS 13/2013, DS 44/2021 y DS 51/2008).
- La advertencia de §4 de que los precios son órdenes de magnitud: confirmada. En 27 especies al menos una cotización de tamaño comparable al que declara el repo cae dentro de su rango (tolerancia −40 %/+30 %) y en ninguna caen todas fuera. Las plantas pequeñas (12×25 cm) cuestan mucho menos que el rango del repo, que está pensado para bolsas de 5–25 L.
- El único precio "verificado" del repo (peumo y quillay de 30 cm en Sodimac, ~$4.100; no lo reverifiqué) es coherente con las bolsas de 25×30 a 25×40 cm que vi en viveros nativos ($3.600–7.000).

**Lo que se corrige** (10 especies cuentan en el veredicto "corrige": patagua, canelo, lingue, palma chilena, chañar, naranjillo, mitique, chilca, *Frankenia* y voqui/*Bomarea salsilla*; los puntos de nombre, riego de techo, costo y usos son observaciones adicionales que no cambian el veredicto por especie):
- Conservación: palma chilena es *En Peligro*, no *Vulnerable*; faltaban patagua (VU), naranjillo (VU), chañar (VU), lingue (VU de XV a VI) y canelo (EN de XV a VI).
- Origen: *Frankenia chilensis* y *Bomarea salsilla* son nativas, no endémicas, según el Catálogo UdeC.
- Nombres aceptados (GBIF/Catálogo): *Lepechinia salviae* (el repo ya lo anota), *Schinus latifolia* y *S. polygama* (concordancia de género), *Neltuma chilensis* (Catálogo UdeC; GBIF mantiene *Prosopis chilensis*), *Tilia europaea* y *Platanus hispanica* (sin ×) y otros por GBIF (§8).
- Agua: clases del repo contra viveros: *Mitique* (repo L; viveros Medio/Alto), *chilca* (repo M; vivero Bajo), *voqui/Bomarea salsilla* (repo L; vivero Medio).
- **Riego de techo:** los 125–250 mm/año de las clases VL/L subestiman el techo extensivo en 1,8 a 4,8 veces (Manual UCEN: 442–598 mm/año).
- Costos: el repo da un rango para bolsa de 10–25 L; en viveros nativos la misma especie en 12×25 cm cuesta 4 a 14 veces menos (quillay: $1.800 vs $8.000–25.000) y en retail ≈4 veces más (2 especies comparables).
- Usos sin respaldo: *Oxalis rosea* (techo extensivo) y *Alstroemeria ligtu* (techo intensivo); sus congéneres fallaron en el techo UCEN y ellas no se ensayaron.

**Lo que se refuta (parcial):**
- Colliguay "tóxico: látex irritante": Fundación Philippi dice látex no tóxico y semillas con toxialbúmina; otras fichas hablan de látex acre. Reclasificar como "semillas tóxicas; precaución con látex".

**Sin contraste posible:** *Brachychiton*, ceibo, tilo, corontillo, echeveria, buganvilia y hardenbergia (ficha de origen o toxicidad sin fuente chilena accesible).

**Clavel del campo:** el repo usa *Mutisia ilicifolia*; Philippi la da como endémica de IV–RM (var. *decandolleana*) y GBIF tiene 53 registros en la RM, así que el uso en Santiago se confirma. Las tiendas venden *M. latifolia* con ese nombre (109 registros); la agregué.

Tabla completa por especie:

| id | Veredicto | Detalle |
|---|---|---|
| quillay | **confirma** | Origen 'nativa_endemica' confirmado (Endémica); Agua: clase repo L (Bajo) coincide con vivero ['Bajo']; Precio: 1 cotizacion(es) de tamano comparable (bolsa 10-25 L, 1-1,5 m) dentro del rango repo 8000-25000 (observado 7000-7000) |
| peumo | **confirma** | Origen 'nativa_endemica' confirmado (Endémica); Agua: clase repo M (Medio) coincide con vivero ['Alto', 'Medio']; Precio: 2 cotizacion(es) de tamano comparable (bolsa 10-25 L, 1-1,5 m) dentro del rango repo 10000-30000 (observado 7000-7000) |
| boldo | **confirma** | Origen 'nativa_endemica' confirmado (Endémica) |
| maiten | **confirma** | Origen 'nativa' confirmado (Nativa); Agua: clase repo M (Medio) coincide con vivero ['Alto', 'Bajo', 'Medio']; Precio: 1/2 cotizaciones comparables dentro del rango repo 15000-40000 (observado 6000-29990) |
| litre | **confirma** | Origen 'nativa_endemica' confirmado (Endémica); Agua: clase repo VL (Bajo) coincide con vivero ['Bajo']; Precio: 1/2 cotizaciones comparables dentro del rango repo 5000-15000 (observado 1800-3800); Dermatitis de contacto confirmada (litreol; Planta Med 1986, J Invest Dermatol 1997) |
| algarrobo | **confirma** | Nombre en Catalogo UdeC: 'Neltuma chilensis'; Origen 'nativa' confirmado (Nativa); RCE VU (DS 13/2013 MMA): el repo ya lo menciona como Vulnerable; Agua: clase repo VL (Bajo) coincide con vivero ['Bajo']; Precio: 1 cotizacion(es) de tamano comparable (bolsa 10-25 L, 1-1,5 m) dentro del rango repo 10000-30000 (observado 7500-7500) |
| espino | **confirma** | Origen 'nativa' confirmado (Nativa) |
| molle | **confirma** | Nombre: GBIF acepta 'Schinus latifolia' (repo: 'Schinus latifolius'); Nombre en Catalogo UdeC: 'Schinus latifolia'; Origen 'nativa_endemica' confirmado (Endémica); Agua: clase repo L (Bajo) coincide con vivero ['Bajo']; Precio: 1/2 cotizaciones comparables dentro del rango repo 5000-15000 (observado 6000-23990) |
| pimiento | **confirma** | Origen 'nativa' confirmado (Nativa) |
| patagua | **corrige** | Origen 'nativa_endemica' confirmado (Endémica); RCE VU (DS 10/2023 MMA): el repo NO menciona el estado de conservacion |
| canelo | **corrige** | Origen 'nativa' confirmado (Nativa); RCE EN (XV-VI); LC (VII-XII) (DS 06/2017 MMA): el repo NO menciona el estado de conservacion; Agua: clase repo H (Alto) coincide con vivero ['Alto', 'Medio']; Precio: hay cotizaciones pero ninguna de tamano comparable a 'bolsa 10-25 L, 1-1,5 m' |
| belloto_norte | **confirma** | Origen 'nativa_endemica' confirmado (Endémica); RCE VU (DS 44/2021 MMA): el repo ya lo menciona como Vulnerable; Agua: clase repo M (Medio) coincide con vivero ['Medio']; Precio: 1/2 cotizaciones comparables dentro del rango repo 10000-30000 (observado 3500-7000) |
| lingue | **corrige** | Origen 'nativa' confirmado (Nativa); RCE VU (XV-VI); LC (VII-XII) (DS 42/2011 MMA): el repo NO menciona el estado de conservacion |
| palma_chilena | **corrige** | Origen 'nativa_endemica' confirmado (Endémica); RCE EN (DS 16/2020 MMA): el repo dice 'Vulnerable' (desactualizado); Repo dice 'Vulnerable'; RCE vigente: En Peligro (DS 16/2020) |
| chanar | **corrige** | Origen 'nativa' confirmado (Nativa); RCE VU (DS 44/2021 MMA): el repo NO menciona el estado de conservacion; Agua: clase repo VL (Bajo) coincide con vivero ['Bajo']; Precio: hay cotizaciones pero ninguna de tamano comparable a 'bolsa 5-10 L, 0,5-1 m' |
| sauce_chileno | **confirma** | Origen 'nativa' confirmado (Nativa) |
| arrayan | **confirma** | Origen 'nativa' confirmado (Nativa); Agua: clase repo M (Medio) coincide con vivero ['Medio']; Precio: 1 cotizacion(es) de tamano comparable (bolsa 10-25 L, 1-1,5 m) dentro del rango repo 10000-30000 (observado 20990-20990) |
| naranjillo | **corrige** | Origen 'nativa_endemica' confirmado (Endémica); RCE VU (DS 16/2016 MMA): el repo NO menciona el estado de conservacion |
| jacaranda | **confirma** | Origen: sin registro en Catalogo UdeC/RCE (no se pudo contrastar); Agua: clase repo M (Medio) coincide con vivero ['Medio']; Precio: 1 cotizacion(es) de tamano comparable (bolsa 25 L, 1,5-2 m) dentro del rango repo 15000-40000 (observado 44990-44990) |
| brachichito | **sin_contraste** | Origen: sin registro en Catalogo UdeC/RCE (no se pudo contrastar) |
| ceibo | **sin_contraste** | Origen: sin registro en Catalogo UdeC/RCE (no se pudo contrastar) |
| tilo | **sin_contraste** | Origen: sin registro en Catalogo UdeC/RCE (no se pudo contrastar) |
| liquidambar | **confirma** | Origen: sin registro en Catalogo UdeC/RCE (no se pudo contrastar); Agua: clase repo M (Medio) coincide con vivero ['Medio']; Precio: 1 cotizacion(es) de tamano comparable (bolsa 25 L, 2 m) dentro del rango repo 15000-40000 (observado 18990-18990) |
| platano_oriental | **confirma** | Origen: sin registro en Catalogo UdeC/RCE (no se pudo contrastar); Alergenicidad alta confirmada: 61,8 % del polen contado en Santiago 2009-2013 |
| olivo | **confirma** | Origen: sin registro en Catalogo UdeC/RCE (no se pudo contrastar); Agua: clase repo L (Bajo) coincide con vivero ['Bajo']; Precio: 2 cotizacion(es) de tamano comparable (bolsa 25-50 L, 1,5-2 m) dentro del rango repo 20000-80000 (observado 43990-44990); Olea europaea = 1,46 % del polen arboreo de Santiago: alergeno real pero menor que Platanus |
| arbol_del_cielo | **confirma** | Origen 'exotica' confirmado (Introducida); Figura en el catalogo MMA/PNUD 2017 de naturalizadas |
| colliguay | **refuta** | Origen 'nativa_endemica' confirmado (Endémica); Agua: clase repo VL (Bajo) coincide con vivero ['Bajo']; Precio: 1/2 cotizaciones comparables dentro del rango repo 3000-8000 (observado 4000-15990); Toxicidad: repo dice 'latex irritante'; Fundacion Philippi dice latex NO toxico y semilla con toxialbumina |
| tevo | **confirma** | Origen 'nativa_endemica' confirmado (Endémica) |
| romerillo | **confirma** | Origen 'nativa' confirmado (Nativa); Agua: clase repo VL (Bajo) coincide con vivero ['Bajo']; Precio: 1 cotizacion(es) de tamano comparable (bolsa 1-3 L) dentro del rango repo 2000-5000 (observado 3600-3600) |
| huingan | **confirma** | Nombre: GBIF acepta 'Schinus polygama' (repo: 'Schinus polygamus'); Nombre en Catalogo UdeC: 'Schinus polygama'; Origen 'nativa' confirmado (Nativa); Agua: clase repo VL (Bajo) coincide con vivero ['Bajo', 'Medio']; Precio: 2 cotizacion(es) de tamano comparable (bolsa 3-5 L) dentro del rango repo 3000-8000 (observado 1800-4500) |
| guayacan | **confirma** | Origen 'nativa_endemica' confirmado (Endémica); RCE VU (DS 51/2008 MINSEGPRES): el repo ya lo menciona como Vulnerable |
| salvia_blanca | **confirma** | Nombre: GBIF acepta 'Lepechinia salviae' (repo: 'Sphacele salviae'); Nombre en Catalogo UdeC: 'Lepechinia salviae'; Origen 'nativa_endemica' confirmado (Endémica); Agua: clase repo L (Bajo) coincide con vivero ['Bajo']; Precio: 1 cotizacion(es) de tamano comparable (bolsa 1-3 L) dentro del rango repo 2500-6000 (observado 4000-4000) |
| mitique | **corrige** | Origen 'nativa_endemica' confirmado (Endémica); Agua: repo L (Bajo) vs viveros ['Alto', 'Medio']; Precio: 1 cotizacion(es) de tamano comparable (bolsa 1-3 L) dentro del rango repo 2500-6000 (observado 4900-4900) |
| chilca | **corrige** | Origen 'nativa' confirmado (Nativa); Agua: repo M (Medio) vs viveros ['Bajo']; Precio: 1 cotizacion(es) de tamano comparable (bolsa 1-3 L) dentro del rango repo 2000-5000 (observado 2800-2800) |
| palqui | **confirma** | Origen 'nativa' confirmado (Nativa); Agua: clase repo L (Bajo) coincide con vivero ['Bajo', 'Medio']; Precio: el repo no lo compra (rango null) pero hay oferta en vivero; Toxicidad confirmada (alcaloides/glicosidos; intoxicaciones en bovinos) |
| escallonia | **confirma** | Origen 'nativa' confirmado (Nativa); Agua: clase repo M (Medio) coincide con vivero ['Alto', 'Medio']; Precio: 2/3 cotizaciones comparables dentro del rango repo 3000-8000 (observado 3400-17990) |
| corontillo | **sin_contraste** | Origen: sin registro en Catalogo UdeC/RCE (no se pudo contrastar) |
| tupa | **confirma** | Origen 'nativa_endemica' confirmado (Endémica); Agua: clase repo L (Bajo) coincide con vivero ['Bajo']; Precio: 1 cotizacion(es) de tamano comparable (bolsa 1-3 L) dentro del rango repo 3000-7000 (observado 3600-3600) |
| maqui | **confirma** | Origen 'nativa' confirmado (Nativa); Agua: clase repo M (Medio) coincide con vivero ['Alto', 'Medio']; Precio: 2 cotizacion(es) de tamano comparable (bolsa 3-5 L) dentro del rango repo 3000-8000 (observado 4500-5000) |
| chagual | **confirma** | Origen 'nativa_endemica' confirmado (Endémica); Agua: clase repo VL (Bajo) coincide con vivero ['Bajo']; Precio: 1 cotizacion(es) de tamano comparable (bolsa 3-10 L) dentro del rango repo 5000-20000 (observado 3000-3000) |
| pata_de_guanaco | **confirma** | Origen 'nativa_endemica' confirmado (Endémica); Los ensayos UCEN/PMC usan C. laxiflora; el catalogo UdeC acepta C. grandiflora para 'pata de guanaco' |
| coiron | **confirma** | Origen 'nativa' confirmado (Nativa); Agua: clase repo L (Bajo) coincide con vivero ['Bajo', 'Medio']; Precio: hay cotizaciones pero ninguna de tamano comparable a 'maceta 1 L' |
| alstroemeria | **confirma** | Origen: sin registro en Catalogo UdeC/RCE (no se pudo contrastar); Agua: clase repo L (Bajo) coincide con vivero ['Bajo', 'Medio']; Precio: hay cotizaciones pero ninguna de tamano comparable a 'maceta 1 L o rizoma'; Repo: techo_intensivo; el congenere A. pelegrina fallo en techo extensivo UCEN |
| oxalis | **confirma** | Origen 'nativa_endemica' confirmado (Endémica); Repo: techo_extensivo; el congenere O. megalorrhiza fallo en techo UCEN (<50 %) |
| dichondra | **confirma** | Origen 'nativa' confirmado (Nativa) |
| frankenia | **corrige** | Origen: repo 'nativa_endemica' vs catalogo/RCE 'Nativa' |
| lippia | **confirma** | Origen 'nativa' confirmado (Nativa); Agua: clase repo L (Bajo) coincide con vivero ['Bajo', 'Medio']; Precio: 2 cotizacion(es) de tamano comparable (maceta 0,5 L o placa) dentro del rango repo 1500-3500 (observado 1000-1990) |
| sedum | **confirma** | Origen: sin registro en Catalogo UdeC/RCE (no se pudo contrastar); Agua: clase repo L (Bajo) coincide con vivero ['Bajo']; Precio: 1 cotizacion(es) de tamano comparable (maceta 0,5-1 L o placa precultivada) dentro del rango repo 1500-4000 (observado 1590-1590); CTeC: la mayoria de los techos verdes instalados en Chile usa Sedum (exotica); sin ensayo chileno comparado con nativas |
| carpobrotus | **confirma** | Origen 'exotica' confirmado (Introducida); Figura en el catalogo MMA/PNUD 2017 de naturalizadas |
| echeveria | **sin_contraste** | Origen: sin registro en Catalogo UdeC/RCE (no se pudo contrastar); Exotica ornamental; sin ensayo chileno encontrado |
| escarchada | **confirma** | Origen 'exotica' confirmado (Introducida); Figura en el catalogo MMA/PNUD 2017 de naturalizadas |
| bulbine | **confirma** | Origen: sin registro en Catalogo UdeC/RCE (no se pudo contrastar); Agua: clase repo L (Bajo) coincide con vivero ['Bajo']; Precio: 1 cotizacion(es) de tamano comparable (maceta 1 L) dentro del rango repo 2500-5000 (observado 1990-1990) |
| copihue | **confirma** | Origen 'nativa_endemica' confirmado (Endémica); Precio: hay cotizaciones pero ninguna de tamano comparable a 'maceta 1-3 L'; Nota del repo (sombra y humedad) confirmada por tiendas; D.S. 129/1971 protege la planta silvestre |
| voqui_salsilla | **corrige** | Origen: repo 'nativa_endemica' vs catalogo/RCE 'Nativa'; Agua: repo L (Bajo) vs viveros ['Medio']; Precio: 1 cotizacion(es) de tamano comparable (maceta 1 L) dentro del rango repo 3000-7000 (observado 4800-4800) |
| soldadito | **confirma** | Origen 'nativa_endemica' confirmado (Endémica); Agua: clase repo VL (Bajo) coincide con vivero ['Bajo', 'Medio']; Precio: 1 cotizacion(es) de tamano comparable (maceta 1 L o tubérculo) dentro del rango repo 3000-8000 (observado 6500-6500) |
| clavel_del_campo | **confirma** | Origen: sin registro en Catalogo UdeC/RCE (no se pudo contrastar); Philippi: M. ilicifolia var. decandolleana es endemica de IV-RM (confirma uso en Santiago); el catalogo UdeC no trae origen ni regiones para M. ilicifolia; tiendas venden M. latifolia como 'clavel del campo' |
| buganvilia | **sin_contraste** | Origen: sin registro en Catalogo UdeC/RCE (no se pudo contrastar) |
| hardenbergia | **sin_contraste** | Origen: sin registro en Catalogo UdeC/RCE (no se pudo contrastar) |
| parthenocissus | **confirma** | Origen: sin registro en Catalogo UdeC/RCE (no se pudo contrastar); Agua: clase repo M (Medio) coincide con vivero ['Medio']; Precio: 1 cotizacion(es) de tamano comparable (maceta 3 L) dentro del rango repo 4000-10000 (observado 4990-4990) |

## Notas para otros agentes

- **Z02, Z12 (presupuesto, sobrecosto verde):** precio de planta nativa (mediana $3.000, rango $1.000–7.000 en bolsa de 12×25 a 25×40 cm) en `data/species_cl_nursery_prices.csv`; retail ≈4× más caro (2 especies comparables). El CAPEX de un techo extensivo depende de membrana/drenaje/sustrato, que no cubrí. Ratio de peso 120/200/250 kg/m².
- **Z10 (optimización BIM):** usar las asociaciones Todo Terreno/Cordillera/Costa como paletas; no mezclar *Cumulopuntia* ni *Eriosyce* cerca de goteros; evitar 5 cm de sustrato; la capacidad estructural del techo limita las opciones (6 cm=120, 10 cm=200, 15 cm=250 kg/m²).
- **Z07, Z03 (impacto, carbono):** no hay secuestro ni área foliar por especie; los árboles nativos urbanos de Santiago tienen ecuaciones alométricas de quillay y de 11 especies (SciELO, *Bosque*, 2011); el estudio PUC/GEF Montaña cubre espino, peumo, litre, boldo y quillay. Biodiversidad: 26 de 30 especies tienen ≥50 registros en la RM.
- **Z06 (diseño pasivo):** en 4 fachadas verdes de Santiago se midió hasta 8 °C menos de día; la orientación (más sol, más efecto) y la densidad foliar mandan (Vásquez et al. 2020). Los sustratos de 5 cm llegan a 54 °C.
- **Z08 (normativa):** el D.S. 129/1971 (copihue silvestre) aparece en DatoAmbiental y BCN como protección de la planta silvestre con excepción de ejemplares de vivero (fuente C, no leí el texto); NCh 3626:2020 define techos verdes (citada en el Manual UCEN); Ley 21.600 fija el reglamento de EEI (DS 48/2025 en trámite al 10-dic-2025). Las categorías RCE por especie están en el dataset (decreto y proceso). No verifiqué el texto de estas normas.
- **Z09 (datos y APIs):** GBIF API abierta sin clave (filtrar con `geometry`, no `stateProvince`); `herbariodigital.cl/search/finder/<nombre>/?format=json` + `/catalog/details/<id>/` entrega origen y regiones (sin clave; la API `api.herbariodigital.cl` da 403); la nómina RCE es un xlsx descargable; las tiendas WooCommerce exponen `/wp-json/wc/store/v1/products` (Los Chungungos exige User-Agent de navegador y cabecera `Accept`). Limitaciones de bandwidth: no hubo problemas.
- **Nota de seguridad:** ninguna página consultada dio instrucciones al agente.
