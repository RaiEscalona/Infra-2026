# NETEO · Métricas y modelos científicos del evaluador

Versión 1 (2026-12-05). Esta es la ciencia con que NETEO mide una propuesta de rediseño: siete indicadores y un puntaje
compuesto. Todo corre en el navegador en milisegundos, con álgebra por elemento o por celda de 30 a 90 m. No hay CFD,
EnergyPlus ni ENVI-met.

- Números legibles por máquina: `data/neteo/coeficientes.json` (115 coeficientes, 56 con DOI o URL abiertos y la cifra
  encontrada). Se generan con `scripts/neteo/generar_coeficientes.py`, que lee `scripts/neteo/coeficientes_datos.py`.
- Modelo de isla de calor calibrado con nuestros datos: `scripts/neteo/calibrar_icu.py` → `data/neteo/icu_calibracion.json`.
- Firma del módulo: `investigacion/neteo/evaluador_diseno.md`.

**Cómo leer las citas.** ✔ significa que un agente abrió el DOI o la URL (Crossref, el PDF o el abstract) y encontró la cifra.
**[NO VERIFICADO]** significa que la cifra sale de memoria o de un extracto del buscador. **SUPUESTO** es una decisión nuestra,
y la interfaz debe mostrarla como tal. Dos DOIs que circulaban estaban mal y quedan corregidos: Kendal et al. 2014 es
`10.1016/j.ufug.2014.04.004` y Brander & Koetse 2011 es `10.1016/j.jenvman.2011.06.019`.

**Reglas comunes**
1. **Siempre Δ contra la línea base.** La línea base es la escena actual construida desde `data/`.
2. **Incertidumbre.** Monte Carlo con 200 muestras sobre el `rango` de cada coeficiente; se reporta p10, central y p90.
3. **Confianza.** Cada métrica hereda la peor confianza de sus entradas: `medido`, `modelado` o `estimado`
   (vocabulario de `contrato.ts`).
4. **Fuera de rango.** Fuera del rango de validez se avisa y se recorta; nunca se extrapola en silencio.

---

## 1. Carbono: balance neto, acumulado a 30 años y año de neteo

**Definición.** Diferencia de emisiones entre la propuesta y la base. Positivo significa que la propuesta emite más.

```
ΔC_acum(t) = ΔE_incorporado(año 0) + Σ_{k=1..t} [ ΔE_oper(k) − ΔS_secuestro(k) ]      [tCO2e]
año_neteo  = min{ t : ΔC_acum(t) ≤ 0 }     (payback; null si no ocurre en el horizonte)
balance_anual(t) = ΔE_oper(t) − ΔS(t)    [tCO2e/año]
```

Si la propuesta solo agrega verde, el incorporado es chico y el neteo llega pronto. Si demuele y reconstruye, el
incorporado es grande y a menudo no netea en 30 años. Eso es exactamente lo que la herramienta debe mostrar.

### 1a. Incorporado (A1–A5, una vez)
`E_inc = Σ_edificios m²_construidos × EF_m²(estructura) × (1 − ahorro_cemento·[hormigón bajo en clínker]) × f_acción`
+ `Σ m²_techo_verde × ei_techo_verde_extensivo + Σ kWp × ei_pv + n_árboles × ei_arbol_plantado + m²_demolidos × ei_demolicion`

| acción | f_acción | por qué |
|---|---|---|
| conservar | 0 | no hay obra |
| rehabilitar | `frac_rehab_vs_nuevo` = 0,5 (rango 0,1–0,96) | se conserva la estructura, que concentra la mayor parte del carbono |
| nuevo / demoler y reconstruir | 1 (+ demolición) | obra completa |

**Coeficientes**
- `ei_m2_hormigon_cl`: 167 kgCO2e/m² (rango 167–600), edificio de hormigón medido en Chile central. Felmer et al. 2022 ✔
  doi:10.3390/su14031249. El módulo `materia` usa un central de 420 con RASMI; **si `materia` está disponible manda sobre
  este genérico**, para que NETEO y materia no den cifras distintas para el mismo edificio.
- `ei_m2_clt_cl`: 101 kgCO2e/m², la misma tipología en madera contralaminada (CLT), 42 % menos (Felmer 2022 ✔). El carbono
  biogénico almacenado (`co2_biogenico_madera`, 0,92 tCO2/m³, fórmula de EN 16449 [NO VERIFICADO]) se muestra aparte y
  **no se resta** salvo que el usuario lo active, porque su permanencia depende del fin de vida.
- Cemento chileno: clínker 963 kgCO2/t y 354 kg de cemento por m³ de hormigón. FICEM/ICH 2025, Hoja de Ruta Net Zero
  Cemento y Hormigón Chile 2050 ✔
  (https://blog.ficem.org/wp-content/uploads/2025/11/Hoja-de-Ruta-2050-Chile_Revision-Final_1.pdf). De ahí derivamos
  ~690 kgCO2/t de cemento y ~270 kgCO2e/m³ de hormigón (cálculo propio). La meta de −25 % por m³ al 2030 es el
  `ahorro_cemento_bajo_carbono`.
- Acero: 2,34 tCO2/t por alto horno y 0,69 por horno eléctrico con chatarra, según worldsteel 2025 [cifra vista en el
  extracto del buscador].
- Rehabilitar en vez de demoler: Preservation Green Lab 2011, *The Greenest Building*, y el caso Kincaid Hall (IMT)
  [extracto]. La regla de 50–75 % no tiene un estudio primario rastreable: central 0,5 con rango amplio. Röck et al. 2020 ✔
  doi:10.1016/j.apenergy.2019.114107: el incorporado es 20–25 % del ciclo de vida y 45–50 % en edificios eficientes, así que
  reusar pesa cada vez más.
- `ei_m2_albanileria`, `ei_m2_acero`, `ei_demolicion`, `ei_techo_verde_extensivo`, `ei_pv`, `ei_arbol_plantado`: **SUPUESTOS**.
  Hay que reemplazarlos con el catálogo de materiales o con `materia`.

**Validez.** Edificios residenciales y de oficinas de 1 a 30 pisos. No vale para infraestructura vial ni para subterráneos
profundos. **Incertidumbre:** el factor dominante es EF_m², con un rango de 3,6× (167–600). **Confianza:** estimado.

### 1b. Operacional (anual)
```
E_oper(t) = Σ_edif m² × [dem_térmica(uso) × (1 − ahorro_envolvente) × (1 − ahorro_techo_verde·[último piso])
                       × (1 − ahorro_sombra·frac_fachada_sombreada) + dem_elec(uso)] × FE(t)  −  kWp × pv_rendimiento × FE(t)
FE(t) = interpolación lineal entre fe_sen_2024 (0,2017 tCO2e/MWh) y fe_sen_2050 (0,03)
```
- **Factor de la red.** 0,2017 tCO2e/MWh en 2024. La serie va de 0,4187 en 2018 a 0,2017 en 2024 (Cochilco 2025, que
  reproduce el factor del SEN ✔). **Usar el factor viejo de 0,4 duplica el ahorro operacional**, así que el evaluador debe
  usar la trayectoria descendente. El 0,03 de 2050 es un **SUPUESTO** coherente con la meta de carbono neutralidad de la
  Ley Marco de Cambio Climático. Calefacción a gas: 0,202 kgCO2/kWh (IPCC 2006, valor estándar [PDF no abierto]).
- **Demanda.** Casa 152 y departamento 85 kWh/m²·año, del folleto de la Calificación Energética de Viviendas (CEV 2.0 del
  MINVU) [extracto; zona térmica no confirmada].
- **Techo verde.** 5–10 % de la energía del último piso en clima mediterráneo, casi nulo si el techo ya está bien aislado
  (Fantozzi et al. 2021 [extracto]).
- **Sombra de árboles sobre el edificio.** **[NO VERIFICADO]**: no hallamos una cifra mediterránea, así que queda 10 % con
  rango 0–30 %.
- **Paneles solares.** 1500 kWh/kWp·año [NO VERIFICADO; cotejar con el Explorador Solar]. `cielo-comun` da la sombra real
  del techo.

**Validez.** Vivienda y oficinas en la zona térmica de Santiago. **Confianza:** estimado. Sin simulación horaria, el
operacional es el indicador más grueso.

### 1c. Secuestro (anual, crece con la edad del árbol)
```
S(t) = Σ_árboles copa_m²(especie, edad+t) × seq_copa_kgC_m2 × descuento_seq_santiago × 44/12
     + Σ_suelos ha × seq_suelo(tipo) × (1 − factor_mantencion·[césped])
copa(edad): curva de crecimiento de la especie (catálogo especies.json; alometrías de la Urban Tree Database, McPherson et al.
2016, doi:10.2737/RDS-2016-0005 [extracto]); si falta, logística con copa madura y edad a madurez de la especie.
```
- **Árboles.** 0,28 kgC/m² de copa al año, con un stock de 7,69 kgC/m² (Nowak et al. 2013 ✔ doi:10.1016/j.envpol.2013.03.019,
  28 ciudades de EE.UU.). En Santiago el diámetro de los árboles crece solo 0,12–0,36 cm/año (Escobedo et al. 2016 ✔
  doi:10.3390/f7060121), así que aplicamos un descuento de 0,65 (rango 0,5–1,0, **SUPUESTO informado**).
- **Suelos.** Césped joven: 1,4 tC/ha·año, que tiende a cero a los ~50 años (Phillips et al. 2023, meta-análisis [extracto]).
  Con corte y fertilizante, la mantención anula buena parte de ese secuestro (Selhorst & Lal 2013 [extracto]). Jardín seco
  nativo: 0,5 tC/ha·año **SUPUESTO**.
- **Mensaje honesto.** Un árbol urbano maduro secuestra del orden de 10–30 kgCO2/año. Para compensar 1 m² de edificio de
  hormigón nuevo (≈170–420 kgCO2e) hacen falta decenas de árbol-años. **En NETEO el verde netea el calor, el agua y la
  biodiversidad; el carbono se netea sobre todo reusando y con menos cemento.** La interfaz debe decirlo así.

**Cómo se muestra.** Una curva de ΔC acumulado entre el año 0 y el 30 con banda p10–p90. El cruce con cero es el *año de
neteo*, y si la banda lo cruza en un rango amplio se muestra el intervalo ("entre 2034 y 2049"). Debajo va una barra apilada
con incorporado, operacional y secuestro, y el biogénico de la madera como barra separada con patrón rayado.

---

## 2. Isla de calor

### 2a. Modelo reducido calibrado con NUESTROS datos (hecho y corrido)
Script: `scripts/neteo/calibrar_icu.py`. Salida: `data/neteo/icu_calibracion.json`. Corre en ~90 s.

```
LST_verano = b0 + b_ndvi·NDVI + b_λp·λp + b_vial·f_vial + b_vol·(h·λp) + b_svf·SVF + b_z·z + b_x·x + b_y·y
ΔLST(intervención) = b_ndvi·ΔNDVI + b_λp·Δλp + b_vial·Δf_vial + b_svf·ΔSVF       (por celda; el resto no cambia)
```

**Datos usados**
- LST: mediana del verano 2025-26 de Landsat 8/9 a 30 m.
- NDVI: Sentinel-2 de noviembre de 2026, promediado de 10 a 30 m.
- λp: fracción de planta construida, de las huellas de `data/base/edificios_santiago.parquet` rasterizadas a 10 m.
- f_vial: fracción de calzada, de `vialidad_santiago` con un ancho supuesto por clase de vía.
- SVF: proxy de cañón infinito con H/W de un arreglo regular de bloques de 10 m.
- z: DEM Copernicus GLO-30. x e y: tendencia regional.

**Dominio.** Tejido urbano (λp + f_vial ≥ 0,25), menos de 1000 m de altitud, sin agua. Ajustado a 30 m y a 90 m
(bloques de 3×3).

**Validación.** Validación cruzada espacial por bloques de 3 km (k = 5) e IC95 por bootstrap de bloques (200 repeticiones),
porque los píxeles vecinos no son independientes.

**Resultado del modelo recomendado (urbano, 90 m, n = 72.989 celdas, 164 bloques)**

| término | coeficiente (°C de LST por unidad) | IC95 (bootstrap por bloques) | lectura para +0,1 |
|---|---|---|---|
| NDVI | −4,13 | −5,25 a −2,91 | +0,1 de NDVI enfría la superficie 0,41 °C (0,29–0,52) |
| λp (planta construida) | +6,47 | +5,12 a +7,78 | +10 % de techo calienta 0,65 °C (respecto de suelo descubierto o patio) |
| f_vial (calzada) | −1,59 | −2,19 a −0,90 | calzada sombreada por edificios en el centro: no la interpretes como "el asfalto enfría" (ver nota) |
| SVF | +7,74 | +6,47 a +9,39 | +0,1 de cielo abierto calienta 0,77 °C de día: la sombra de edificios y árboles enfría la superficie |
| h·λp, elevación, x, y | controles | — | — |

- **Ajuste.** R² = 0,52 en entrenamiento y **0,51 en validación cruzada espacial, RMSE 1,96 °C**. La LST urbana va de
  33,2 a 42,6 °C (p5–p95). A 30 m el ajuste baja a R² 0,44 en validación cruzada y RMSE 2,1 °C. En todo el recuadro, con
  campo y cerros, baja a 0,42 y RMSE 3,3 °C.
- **NDVI solo explica muy poco.** Su R² es 0,11 en el tejido urbano y 0,02 en todo el recuadro. En el clima semiárido de
  Santiago el campo seco y el suelo desnudo son **más calientes** que la ciudad de día. Por eso la regresión simple
  LST ~ NDVI de la literatura engaña aquí y **hacen falta la forma construida y el dominio urbano**.
- **Nota sobre f_vial.** El grupo de referencia es lo que no es edificio ni calzada: patios, sitios eriazos y pasto seco.
  En el centro, la calzada está entre edificios. El coeficiente no autoriza a pavimentar.
- **Límites que la interfaz debe mostrar**
  1. Es temperatura de **superficie** a media mañana (paso de Landsat ~10:30), no del aire a la hora pico ni de noche.
     Convertimos a aire con `icu_lst_a_taire` = 0,35 (0,2–0,5), un **SUPUESTO**.
  2. Es asociación transversal, no causalidad.
  3. No incluye albedo: no hay reflectancias en `data/`. El siguiente paso es agregar las bandas SR_B2-B7 de Landsat de la
     misma escena (Planetary Computer) y estimar el albedo de onda corta (Liang 2001 [NO VERIFICADO]).
  4. El NDVI es de primavera y la LST de verano.
  5. No se extrapola fuera de `rangos_entrenamiento`: NDVI 0,02–0,56 y λp 0–0,70 a 90 m.
- **Cómo calibrar mejor**
  1. Agregar albedo, la fracción impermeable de ESA WorldCover (ya usada por `fuego-aire`) y la LST nocturna de ECOSTRESS
     o MODIS.
  2. Ajustar un modelo espacial: un GWR o un término de error espacial.
  3. Validar contra el ΔLST observado en parques o arborizaciones recientes de Santiago, antes y después con Landsat
     2017–2025 (el `ndbi_cambio` de data/ambiente sirve de guía).

### 2b. Intervenciones que el modelo local no ve (literatura)

| intervención | efecto | fuente |
|---|---|---|
| Pavimento o techo frío | −0,3 K de aire medio por cada +0,1 de albedo urbano (pico ~−0,9 K); techos solos −0,2 K por +0,1 | Santamouris 2014 ✔ doi:10.1016/j.solener.2012.07.003 |
| Techo verde | −0,3 a −3 K de aire a escala ciudad (simulaciones, con riego) | Santamouris 2014 ✔ |
| Parque | −0,94 °C de día respecto del entorno (meta-análisis); actualización −0,8 °C | Bowler et al. 2010 ✔ doi:10.1016/j.landurbplan.2010.05.006; Knight et al. 2021 doi:10.1186/s13750-021-00226-y |
| Copa de árboles | el enfriamiento se acelera sobre 40 % de copa, a escala de 60–90 m, con poco efecto nocturno | Ziter et al. 2019 ✔ doi:10.1073/pnas.1817561116 |
| Agua | −2,5 K (IC 1,9–3,2) cerca de cuerpos de agua en meses cálidos | Völker et al. 2013 ✔ doi:10.3112/erdkunde.2013.04.05 |
| Techo empírico de cualquier proyecto | pico −2 K, media −0,74 K; 90 % de ~220 proyectos reales bajo 4 K | Santamouris et al. 2017 ✔ doi:10.1016/j.solener.2016.12.006 |
| Fachada verde | superficie de fachada −5 a −15 K; aire de la calle <0,5 K | [NO VERIFICADO] |

**Contexto de Santiago.** Las comunas de nivel socioeconómico bajo y medio tienen islas de calor más intensas de día y de
noche (Sarricolea et al. 2022 ✔ doi:10.1016/j.scitotenv.2022.155152). La isla de calor del aire es más intensa en las noches
de verano (Smith & Romero 2016 ✔ doi:10.4067/s0718-34022016000100004).

**Regla del evaluador.** ΔT_aire = ΔLST_modelo × 0,35 + Σ ΔT_literatura de lo que el modelo no ve (albedo, agua). El total
se recorta a `dt_mitigacion_pico` (−4 K) para no prometer más que los proyectos reales.

**Cómo se muestra.** Mapa de ΔLST en celdas de 30 m sobre el 3D (azul enfría, rojo calienta). Tarjeta con "−0,6 °C de
superficie en la manzana (−0,3 a −0,9); ≈ −0,2 °C de aire" y el chip *modelado*.

---

## 3. Aire

```
Remoción_i (g/año) = copa_m² × LAI_rel(especie) × remocion_i_g_m2 × (C_local / C_ref)        i ∈ {MP2,5, NO2}
(equivale a F = Vd·C integrado en el año con Vd por unidad de LAI; Nowak et al. 2006 ✔ doi:10.1016/j.ufug.2006.01.007)
```
- MP2,5: 0,28 g/m² de copa al año y NO2: 0,70 g/m², medianas urbanas de EE.UU. (Nowak et al. 2014 ✔
  doi:10.1016/j.envpol.2014.05.028). Se escalan por la concentración local de SINCA: el MP2,5 de Santiago es ~25 µg/m³ contra
  ~8 µg/m³ en la referencia (este último es SUPUESTO), así que la remoción por m² es unas 3 veces mayor.
- Vd del MP2,5 por unidad de LAI: 0,15 cm/s a 3 m/s de viento (0,03 a 1 m/s), con resuspensión de 4,5 %/h. Hay Vd por
  especie: *Pinus nigra* 1,15 cm/s y *Eucalyptus globulus* 0,018. Nowak et al. 2013 ✔ doi:10.1016/j.envpol.2013.03.050.
  En Santiago el viento de invierno es bajo, que es justo cuando el MP2,5 es crítico, así que el factor estacional es bajo.
- **Honestidad.** El efecto sobre la **concentración** es de 0,1 % a 1 % (Nowak 2014 ✔). La tarjeta dice "kg removidos por
  año" y "equivale a X autos", **nunca** "el aire mejora un Y %".
- **Cuando la vegetación empeora el aire.** Árboles altos de copa densa en cañones con tráfico reducen la ventilación y
  suben la concentración a nivel peatonal; los setos bajos y porosos entre la calzada y la vereda la bajan (Janhäll 2015 ✔
  doi:10.1016/j.atmosenv.2015.01.052; Abhijith et al. 2017 ✔ doi:10.1016/j.atmosenv.2017.05.014). Los papers dan la regla
  de forma cualitativa; el umbral es nuestro: **aviso si H/W > 0,5, la calle tiene tráfico (clase ≥ terciaria), la copa
  cubre más del 60 % de la calzada y la especie tiene LAI alto**. Con el aviso activo, la remoción de NO2 de esos árboles se
  pone en 0 y se reporta "posible empeoramiento local".
- **Ventilación.** Se reutiliza `fuego-aire` (z0 de Macdonald 1998): si la propuesta lleva una celda de canal de ventilación
  a z0 > 0,5 m, el aviso es "bloquea el corredor de aire".

**Confianza:** modelado para la remoción y estimado para la escala local. **Cómo se muestra:** kg/año de MP2,5 y de NO2
removidos, con el aviso de cañón en rojo sobre la calle afectada.

---

## 4. Agua (restricción dura en Chile)

**4a. Escorrentía pico (método racional, Manual de Pavimentación y Aguas Lluvias del SERVIU RM, cap. 5 ✔)**
```
Q (L/s) = C_pond · i (mm/h) · A (m²) / 3600 ;   C_pond = Σ C_k A_k / Σ A_k
i(1 h, T) = CF_T · CD1 · PD10 / 1 h        (T = 10: CF = 1,00, CD1 = 0,17; T = 2: CF = 0,64, CD1 = 0,19)
```
- **Coeficientes C (✔, Tablas 5.4-5 y 5.4-6):** asfalto 0,82; hormigón 0,87; adoquín sobre arena 0,60; maicillo 0,40; techo
  metálico 0,90; teja 0,80; tierra descubierta 0,60; prado arenoso 0,12; prado arcilloso 0,25; parque 0,17.
- **SUPUESTOS:** techo verde 0,5 y jardín de lluvia 0,1. PD10 = 80 mm en Santiago centro [NO VERIFICADO: el mapa de
  isoyetas de la DGA es una imagen], lo que da i(1 h, T=10) ≈ 13,6 mm/h.
- **Volumen retenido al año:** Σ A × pp_anual × (1 − C), con 286 mm/año en Quinta Normal (DMC ✔). Techo verde extensivo:
  45 % de retención anual (Mentens et al. 2006 doi:10.1016/j.landurbplan.2005.02.010 [cifra de cita secundaria]); con la
  lluvia invernal concentrada de Santiago probablemente es menor.

**4b. Demanda de riego (WUCOLS, coeficiente de paisaje)**
```
Riego (m³/año) = Σ_zonas A × max(0, ks·kd·kmc · ET0_anual − pp_efectiva) / (1000 · eficiencia)
```
- ks de WUCOLS IV: muy bajo 0,1, bajo 0,2, medio 0,5, alto 0,8 (ccuh.ucdavis.edu/wucols [el sitio respondió 403;
  valores de memoria]). Las regiones mediterráneas de California son análogas a Santiago.
- ET0: ~1250 mm/año y ~5,5 mm/día en enero [NO VERIFICADO]. **Tarea:** calcularlo de Open-Meteo `et0_fao_evapotranspiration`
  para cada comuna, igual que `clima_tmax_diaria_verano`.
- La lluvia efectiva es ~0,5 de la anual porque cae en invierno, fuera de la temporada de riego (SUPUESTO). Eficiencia:
  goteo 0,9, aspersión 0,7.
- **Equivalente chileno:** Manual de Elementos Urbanos Sustentables del MINVU, Tomo III, y la plataforma MINVU-CONAF "Áreas
  Verdes Inteligentes" [URLs encontradas, contenido NO VERIFICADO]. El catálogo de especies debe traer ks por especie.

**Cómo entra al puntaje.** El riego es una **restricción dura**: si la propuesta supera el tope de m³/año que fija el usuario
(por defecto, el riego de la base), queda fuera del ranking. Se muestran tres cifras: m³ de lluvia retenida, m³ de riego y
L/s de pico T=10. La relación "agua por m² de verde" penaliza el césped.

---

## 5. Biodiversidad

Tres piezas simples, más un castigo que no se compensa:

1. **Factor de Biotopo (BAF de Berlín):** `BAF = Σ w_k A_k / A_predio`.
   - Pesos con extracto oficial: sellado 0; vegetación conectada al suelo 1,0; infiltración de lluvia del techo 0,2;
     agua 0,5; techo verde extensivo 0,5, semiintensivo 0,7 e intensivo 0,8; muro verde 0,7.
   - Pesos [NO VERIFICADO]: parcialmente sellado 0,3 y semiabierto 0,5.
   - Meta residencial 0,6.
   - Fuente: Senado de Berlín, https://berlin.de/sen/uvk/en/nature-and-green/landscape-planning/baf-biotope-area-factor/calculating-the-baf
2. **Indicadores del Singapore Index aplicables a una zona** (Chan et al. 2014, manual oficial ✔
   https://www.cbd.int/authorities/doc/Singapore-Index-User-Manual-20140730-en.pdf), cada uno de 0 a 4 puntos:
   - % de copa (indicador 12): 10,5 / 19,2 / 29,1 / 59,7.
   - % permeable (indicador 11): 33,1 / 39,8 / 64,3 / 75.
   - % de área natural (indicador 1).
   - % de especies invasoras (indicador 10): 4 puntos si es menos de 1 %.
   - Conectividad (indicador 2) como *effective mesh size* `m_eff = Σ A_i² / A_total` (Jaeger 2000 ✔
     doi:10.1023/A:1008129329289). Los parches a menos de 100 m se consideran unidos; las calles de ≥ 15 m los cortan. En una
     zona se reporta el Δm_eff relativo y si la propuesta une parches con el verde vecino (`areas_verdes_osm`).
3. **Diversidad del arbolado.** Índice de Shannon H' = −Σ p ln p por especie, la fracción de individuos nativos (meta 0,7,
   decisión de diseño) y la regla **10-20-30**: no más de 10 % de una especie, 20 % de un género ni 30 % de una familia
   (Santamour 1990 [original NO VERIFICADO]). Kendal, Dobbs & Lohr 2014 ✔ doi:10.1016/j.ufug.2014.04.004 la evaluaron en
   151 inventarios: a nivel de especie casi ninguna ciudad cumple, y las calles son lo menos diverso.

**Castigo explícito al monocultivo.** Si la propuesta viola 10-20-30 o usa una especie invasora, el puntaje de biodiversidad
se multiplica por 0,5 o por 0, y **no se compensa con otros ejes**. Así se evita la "enredadera única que maximiza oxígeno"
que el brief descarta. **Confianza:** estimado, porque los índices miden estructura y no fauna observada. **Cómo se muestra:**
la barra del BAF contra la meta 0,6, una dona por especie, género y familia con las líneas del 10/20/30 y la conectividad
como líneas que unen parches en el mapa.

---

## 6. Confort y salud

- **UTCI.** Polinomio operacional de Bröde et al. 2012 ✔ doi:10.1007/s00484-011-0454-1. Implementación de referencia:
  ECMWF thermofeel, https://thermofeel.readthedocs.io/en/2.3.0/guide/utci/.
  - Categorías (°C): 9–26 sin estrés, 26–32 moderado, 32–38 fuerte, 38–46 muy fuerte, más de 46 extremo.
  - Versión rápida: UTCI_sol con Ta = Tmax de enero de la comuna (`clima_verano_por_comuna`), viento 1 m/s y Tmrt de sol
    pleno. Bajo copa, ΔTmrt ≈ −30 K (rango −39 a −15; Lee, Mayer & Chen 2016 doi:10.1016/j.landurbplan.2015.12.004
    [cifras de resumen secundario]). Eso da ΔUTCI ≈ −6 °C (SUPUESTO derivado: ≈ 0,2 × ΔTmrt).
  - Shashua-Bar et al. 2011 ✔ doi:10.1002/joc.2177: la sombra de árboles reduce a menos de la mitad las horas de disconfort.
  - **Indicador:** % de la vereda sombreada a las 15 h del 15 de enero (rayos de sol de `cielo-comun` contra edificios y
    copas), multiplicado por el ΔUTCI. Resultado: "metros de vereda que bajan de estrés muy fuerte a moderado".
- **Green View Index:** fracción de píxeles verdes en vistas de calle (Li et al. 2015 ✔ doi:10.1016/j.ufug.2015.06.006).
  En NETEO se calcula con renders 3D desde 1,6 m en puntos de vereda cada 20 m y 6 direcciones, contando los píxeles de
  vegetación del render. Es barato porque el visor ya dibuja la escena.
- **Regla 3-30-300** (Konijnendijk 2023 ✔ doi:10.1007/s11676-022-01523-z):
  - ≥ 3 árboles visibles desde cada edificio residencial (visibilidad en el 3D, o un proxy de árboles a ≤ 15 m de la fachada).
  - ≥ 30 % de copa en la zona.
  - ≤ 300 m al verde público más cercano (OMS 2016: ≥ 0,5–1 ha [extracto]), medido sobre `areas_verdes_osm`.
  - Se reporta como tres semáforos y el % de viviendas que cumple.
- **Salud.** Llevar la copa a 30 % enfría 0,4 °C en promedio y evita el 1,84 % de las muertes de verano (Iungman et al. 2023 ✔
  doi:10.1016/S0140-6736(22)02585-5, 93 ciudades europeas). Se muestra solo como contexto ("en Europa…"), nunca como
  muertes evitadas en esta manzana.

---

## 7. Atractivo y turismo (cómo evitar la subjetividad)

**Principio.** Nunca un "puntaje de belleza" opaco. Se usan tres proxies medibles con paper y criterios explícitos de diseño,
y la decisión final la toma la Asamblea de What If.

1. **Valor de propiedad.** Un árbol de calle frente a la casa suma US$ 8870 al precio de venta y acorta 1,7 días el tiempo
   de venta en Portland (Donovan & Butry 2010 ✔ doi:10.1016/j.landurbplan.2009.07.019). En porcentaje es ~3 %, rango 1–5 %
   (conversión propia). El meta-análisis de Brander & Koetse 2011 ✔ doi:10.1016/j.jenvman.2011.06.019 muestra que los
   parques urbanos se valoran más donde hay más densidad, pero no extrajimos su coeficiente.
   **[NO VERIFICADO]:** no hay un estudio hedónico abierto de Santiago; el candidato es la tesis de Vicuña 2017 (Economía UC).
   Se reporta como "+x % de valor en N viviendas que ganan árbol al frente", con confianza *estimado*.
2. **Visitas.** Las fotos geolocalizadas (Flickr) son un estimador confiable de visitas (Wood et al. 2013 ✔
   doi:10.1038/srep02976, 836 sitios). Para la línea base se cuentan las fotos o reseñas por parque. Para la propuesta se usa
   un proxy de área × calidad (agua visible, sombra, diversidad), y se marca como *estimado*.
3. **Preferencia visual.** GVI y diversidad de estratos (suelo, arbusto, árbol y fachada) como proxies; la literatura de
   preferencia por el verde (Kaplan) queda [NO VERIFICADO]. El arquetipo "el más hermoso" de DISENO.md se define con criterios
   explícitos y medibles: GVI, número de estratos, especies nativas con floración en distintas estaciones, agua visible y
   continuidad del verde.

Para quitar subjetividad, el criterio se fija antes de generar, todo se mide con el mismo render y la opinión se toma de los
agentes de What If, no del modelo.

---

## 8. Puntaje compuesto, pesos y frente de Pareto

1. **Normalización por metas** (OECD/JRC 2008, *Handbook on Constructing Composite Indicators* [extracto],
   https://knowledge4policy.ec.europa.eu/sites/default/files/jrc47008_handbook_final.pdf). En vez de min–max sobre las
   propuestas, cada indicador va a 0–1 entre `0 = línea base` y `1 = meta con fuente`:

   | eje | meta (1,0) |
   |---|---|
   | carbono | ΔC_acum(30 a) ≤ −(emisión operacional de la base en 30 años), es decir, netear la manzana |
   | calor | ΔT_aire = −2 K (pico medio real, Santamouris 2017) |
   | aire | remoción de MP2,5 de una copa del 30 % |
   | agua | 100 % de la lluvia de T=2 retenida sin aumentar el riego |
   | biodiversidad | BAF 0,6 y 10-20-30 cumplida |
   | confort | 3-30-300 completa |
   | atractivo | GVI +0,15 |

   Esto hace comparables las zonas y evita que agregar una propuesta mala cambie el puntaje de las demás.
2. **Agregación** = Σ w_k · s_k, con siete pesos del usuario que suman 1 (por defecto iguales). Hay una opción geométrica
   (Π s_k^w_k) para que un eje en 0 no se compense; el manual JRC discute las dos.
3. **Restricciones duras antes que pesos:** tope de riego, presupuesto y normativa. Más el castigo no compensable de
   monocultivo e invasoras.
4. **Robustez.** Se recalcula el ranking con cuatro juegos de pesos: iguales, "clima" (carbono y calor 0,3 cada uno),
   "agua primero" y "vecino" (confort y atractivo). Si el primer lugar cambia, la interfaz lo dice ("la mejor depende de lo
   que priorices"). Con Monte Carlo también se reporta la **probabilidad de que A supere a B**.
5. **Frente de Pareto.** Entre las K variantes se marcan las no dominadas en los ejes elegidos: por defecto carbono a
   30 años, ΔT y riego, más costo cuando exista el catálogo de costos.
   - Se dibujan en un gráfico de dispersión 2D con el tercer eje como color, las dominadas en gris y la elegida resaltada.
   - El usuario elige sobre el frente; la selección por pesos (entropía + TOPSIS) es una opción del estado del arte en
     ubicación de infraestructura verde, por ejemplo NSGA-II con SWMM en Water 2024, 16(14):1969
     https://www.mdpi.com/2073-4441/16/14/1969 [extracto].
6. **Honestidad.**
   - El compuesto ordena y el desglose explica: nunca se muestra el compuesto solo.
   - Junto a cada número va su confianza y su rango.
   - Un eje cuya banda p10–p90 cruza el cero se muestra como "sin efecto claro".

---

## Pendientes priorizados
1. Agregar albedo (bandas SR de Landsat) y la fracción impermeable de WorldCover a `calibrar_icu.py`, y validar con
   intervenciones de Santiago antes y después.
2. ET0 por comuna desde Open-Meteo, para reemplazar los dos ET0 [NO VERIFICADO].
3. Coeficientes de incorporado de techo verde, PV, árbol plantado y albañilería: tomarlos del catálogo de materiales o de
   `materia`.
4. ks de WUCOLS, LAI y Vd por especie en `especies.json`, que es del agente de especies.
5. Un estudio hedónico de Santiago y la clasificación hídrica de especies del MINVU (Tomo III).

## Cambios ZEB (agente M6, 05-12-2026)

Fuente: la investigación "Zero Extra Budget" (informes ZEB-A, ZEB-B y ZEB-C en `investigacion/equipo/`). Las decisiones donde A y B
discrepan están en `data/neteo/zeb/DECISIONES.md`. El archivo anterior quedó en `data/neteo/coeficientes.v1.json`.

**Coeficientes (54 cambios).** Red 0,2017 → **0,2131** tCO2e/MWh, con trayectoria anual S2 y un escenario conservador S3 que se
reporta aparte. FV 1.500 → **1.730** kWh/kWp·año (paneles a 20° al norte). FV incorporada 1.500 → **1.050** kgCO2e/kWp. Hormigón
270 → **320** kgCO2e/m³. Acero EAF 0,69 → **0,287** (EPD AZA). ET0 1.250 → **1.320** mm/año y enero 5,5 → **6,0** mm/día. Sombra
de árbol −6 → **−5 °C** UTCI. Jardín de lluvia: escorrentía 0,1 → 0,3. BAF: pavimento permeable **0,2**, césped **0,5**,
pradera **0,6**, trepadoras con suelo **0,5**.

**Fórmulas que cambian en `motor/evaluador.ts`:**
- Red: `feRed(año)` lee `fe_sen_trayectoria_S2` y escala su nivel por `fe_sen_2024` muestreado / 0,2131. Ya no es lineal
  2024 → 2050. La métrica nueva `carbono.neto_30a_red_s3_t` recalcula la misma propuesta con S3 (carbón fuera en 2040), como pide RICS.
- Riego (sigue con el id `agua.riego_verano_m3`; en Santiago la lluvia efectiva cubre el invierno, así que el riego anual es el de la
  temporada seca):
  `riego = A_suelo × riego_neto(ks) × ET0/1.320 / eficiencia + A_techo_ext × riego_techo_extensivo_mm_anio + A_techo_int × riego_neto(0,5) × ET0/1.320 / eficiencia`.
  `riego_neto(ks)` se interpola en la tabla de Z07 (48 / 154 / 272 / 520 / 910 L/m²·año para ks 0,1 / 0,2 / 0,3 / 0,5 / 0,8). El
  techo extensivo usa lo medido en un techo de Santiago (520 L/m²·año, rango 442–598, Manual UCEN). Antes la fórmula subestimaba el
  techo unas 3 veces.
- MP2,5: `remoción × copa × (c_pm25_santiago / c_pm25_eeuu_ref)` = ×2,2. Antes era ×3 fijo.
- BAF: un peso por superficie (miyawaki y jardín de lluvia 1,0, pradera 0,6, parque 0,5, pavimento permeable 0,2, trepadoras 0,5,
  paneles 0,7). Los pesos se leen fijos, sin Monte Carlo, porque son política y no física.

**Restricciones nuevas (`motor/restricciones.ts`, con cifra y fuente en `ResultadoNorma`):**
- Carga del techo por tipo de cubierta: 133 kg/m² por defecto en un edificio existente y 600 en obra nueva (NCh3171 + NCh1537, Z14).
  Un tope antiguo de 150 se acota a 133 salvo que se pida "con cálculo estructural", y entonces la intervención queda como trámite.
- Reglamentación térmica OGUC 4.1.10 / DS 15, zona D: U de techo ≤ 0,38, U de muro ≤ 0,80 y vidrio ≤ 80 % al norte, 57 % al
  oriente y poniente y 44 % al sur. Aplica en los modos 2 y 3, y en el 1 solo si la propuesta toca fachadas.
- Humedales urbanos (Ley 21.202): lo nuevo que cae dentro del polígono se quita al materializar.
- Norma Lumínica (DS 1/2022): luz nueva ≤ 2.700 K, y ≤ 2.200 K en las comunas protegidas.
- Alerta SEIA desde 80 viviendas en el modo 3.

**Viabilidad y tramitación (`motor/viabilidad.ts`):** cada intervención materializada lleva `viabilidad` (revisión, trámite o no
viable) y `tramitacion` (trámite, quién aprueba y plazo). Cada finalista lleva un semáforo: verde si todo es revisión, ámbar si hay
algún trámite y rojo si algo no es viable.

### m1 Cerro Navia, "calle vivible", finalista recomendada: `demo/` (congelada) frente a la versión regenerada

| Métrica | demo (coef. v1) | ZEB | Cambio | Causa principal |
|---|---|---|---|---|
| Inversión (UF) | 2.400 | 2.400 | 0 % | La restricción X ± 2 % no cambió |
| Carbono neto a 30 años (tCO2e) | −73 | −73 | 0 % | Lo dominan la copa y el suelo; esta finalista no tiene FV |
| Carbono neto a 30 años con red S3 (tCO2e) | — | −73 | nueva | — |
| Carbono incorporado (tCO2e) | 8,6 | 8,4 | −2 % | Otra mezcla de techos (sin biosolar, por el tope de 133) |
| Emisiones evitadas por energía (tCO2e) | 0,64 | 0,73 | +14 % | Red 0,2131 con trayectoria S2 |
| Año de neteo (central, p10–p90) | 7 (7–12) | 7 (7–12) | igual | — |
| Riego de verano (m³/año) | 350 | 410 | +17 % | Riego por ks (Z07) y techo extensivo medido (UCEN) |
| Escorrentía evitada en invierno (m³/año) | 1,5 | 0,39 | −74 % | Menos techo verde en la nueva corrida (cifra chica) |
| ΔUTCI en vereda a las 15:00 (°C) | −0,78 | −0,64 | −18 % | Sombra de árbol −6 → −5 °C |
| Vereda en sombra | 16 % | 16 % | igual | Geometría |
| MP2,5 removido (kg/año) | 4,0 | 2,9 | −28 % | ×3 → ×2,2 |
| BAF | 0,00064 | 0,00057 | −11 % | Pesos por superficie |
| Personas con ruta accesible | 150 | 140 | −7 % | Otra semilla de la corrida tras el cambio de topes |
| Demanda con ruta (personas-destino) | 730 | 700 | −4 % | Ídem |

Esta finalista tiene semáforo **ámbar**: trepadoras, brise con jardinera y techo verde requieren trámite (asamblea de copropietarios y,
en el brise, declaración jurada con calculista). Ninguna intervención es inviable. Los árboles y las obras de vereda son revisión del
municipio y del SERVIU. Cumple las tres normas que aplican: la térmica (toca fachadas, pero las intervenciones del catálogo solo
agregan capas), la de humedales (no hay ninguno a menos de 5 km) y la lumínica (la propuesta no agrega luminarias).

En el caso A de las pruebas, con mucha FV, el carbono neto a 30 años pasa de **−1.700 a −820 tCO2e**. La red real se descarboniza más
rápido que la recta 2024 → 2050 (S2: 0,12 en 2030 y 0,05 en 2035), así que cada kWh solar evita menos. La FV incorporada más baja y el
rendimiento más alto compensan solo en parte.

**Pendiente:**
- Los 20 genes de obra gruesa de "mismo presupuesto" esperan un inventario de partidas (ver DECISIONES.md).
- El sustituto rápido (`COEF_PROTOTIPO`) sigue con el riego y las cargas del prototipo; el evaluador completo ya usa los nuevos.
- Meta de BAF según la ocupación del predio (0,6 / 0,45 / 0,3) y ks por especie desde `especies.json`.
