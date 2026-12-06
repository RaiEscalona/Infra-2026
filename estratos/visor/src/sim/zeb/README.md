# zeb · Zero Extra Budget en BIM (módulo del visor)

**Pregunta:** ¿cómo bajo la huella de carbono de este edificio con el mismo presupuesto?

Abre un edificio en 3D desde su IFC y lo muestra **antes y después** con un divisor: a la izquierda el proyecto original, a la derecha
con las sustituciones que bajan el carbono incorporado (A1-A3) sin subir el costo de las partidas. Cada cambio dice quién lo aprueba.

## Cómo se usa
- **Banco de pruebas sin mapa:** `npm run dev` y abre `/src/sim/zeb/demo.html?id=duplex` (o `?id=fzk-haus`), o sube un IFC propio ahí.
- **En el visor:** `/?explorar=1`, módulo «Zero Extra Budget (BIM)». También `window.__zeb.abrir('duplex')` o `window.__zeb.abrirArchivo(file)`
  para conectarlo desde el shell de NETEO.
- **Controles:** arrastrar gira, Shift o botón derecho desplaza, rueda acerca, clic en un elemento muestra su ficha. Teclado: flechas, `+`/`-`,
  `[`/`]` mueven el divisor, Esc cierra. Arriba se elige hasta dónde se permite cambiar y el color (carbono por m³, cambios por viabilidad, colores IFC).

## Caso chileno: Quinta Monroy (ELEMENTAL, Iquique, 2004)
Las descargas de edificios chilenos (`~/Descargas/BIM-Chile`) traen planos CAD (DWG) y PDF, **no IFC**. Por eso el bloque tipo de Quinta Monroy
(2 casas de 6,00 × 6,05 m y 3 dúplex de 3,00 × 6,05 m) se **reconstruyó en IFC4, LOD 200**, con `scripts/zeb/modelos/quinta_monroy.py`
a partir de los planos donados por ELEMENTAL: grilla, niveles (±0,00 / +2,34 / +4,68 / +7,32) y materialidad (bloqueta 39×19×14, losa H.A. 10 cm,
viga H.A. 35×14, plancha de zinc, tabiques Volcometal, marcos de pino). Vanos, tabiques, entrepiso de madera, cimientos y radier son supuestos
y el docstring del script los lista. "Diseñado en base a dibujos planimétricos donados por Elemental".
```bash
uv run --with ifcopenshell scripts/zeb/modelos/quinta_monroy.py /tmp/quinta_monroy.ifc
uv run --with ifcopenshell scripts/zeb/procesar.py /tmp/quinta_monroy.ifc --id quinta-monroy --nombre "Quinta Monroy, Iquique (ELEMENTAL, 2004) · bloque tipo"
```
Resultado: −22,8 % de carbono A1-A3 con el mismo costo (solo especificación) y −43,6 % con −$306 mil (con validación profesional).

## Lo Barnechea (ELEMENTAL, Santiago, 2007-2010)
Par de casas pareadas de 4,50 × 6,00 m en tres niveles con techo a dos aguas, reconstruido igual que Quinta Monroy
(`scripts/zeb/modelos/lo_barnechea.py`, utilidades en `modelos/_base.py`): ladrillo Santiago Te, pilares, cadenas y losa H.A., techumbre
Metalcon con aislación de 80 mm, OSB y zincalum 0,4 mm, tabiques de pino con volcanita (RH en baño) y ventanas de aluminio.

## Edificio Prat-Lira (Santiago, DIA 2018): cambios de diseño
Edificio en "L" de 9 pisos y 2 subterráneos con 409 departamentos, reconstruido desde el expediente público del SEIA
(`scripts/zeb/modelos/prat_lira.py`): muros H.A. con EIFS, ventanas PVC con termopanel, losas de 15 cm, piso a piso 2,50 m, azotea plana.
`data/zeb/prat-lira/contexto.json` lo trata como anteproyecto (para mostrar cambios de diseño) y trae el candado de estacionamientos
(PRC de Santiago art. 39; llave DS 68 en el TC). Medidas de diseño (Z06, zona D): redistribuir o reducir vidrio, alero en ventanas norte,
techo frío y EIFS de 100 mm. Cada una trae su ahorro de energía de operación (kWh/año), que se convierte a carbono a 30 años con la red que
se descarboniza y entra al objetivo del optimizador, pero nunca paga el presupuesto. En el «después» se dibujan las ventanas que pasan a muro,
los aleros y los paneles.

## Flujo del plan (plan.ts), según el esquema del equipo
① modelo con GUID → ② candidatos (partida × medida, con costo, carbono, plazo y efecto estructural) → ③ filtro (permitida, condicionada o
excluida con su regla) → ④ optimizador (mínimo carbono con costo + costo del plazo ≤ base y días ≤ máximo) → ⑤ plan por GUID →
**⑤b segunda revisión de todos los guardrails** (G1 presupuesto recalculado por elemento, G2 presupuesto con precios pesimistas, G3 plazo,
G4 etapa, G5 estructura, G6 fuego, G7 humedad, G8 confianza); si algo falla se excluye el cambio responsable y se vuelve a ④ →
⑥ 3D del plan → ⑦ datos verificados frente a estimados → ⑧ ID reproducible y plan descargable en JSON. Cada descarte queda en «¿Por qué no?».
Restricciones editables en la ficha: etapa, días extra aceptados, cobrar el plazo (gastos generales por día, `data/zeb/<id>/contexto.json`)
y neutralidad con precios pesimistas. Cada cambio tiene casilla: desmarcarla re-optimiza el plan sin él.

## Agregar un edificio (por ejemplo, los que se encuentren en Chile)
```bash
cd estratos
uv run scripts/zeb/catalogo.py                       # solo si cambió el catálogo
uv run --with ifcopenshell scripts/zeb/procesar.py RUTA/edificio.ifc --id mi-edificio --nombre "Edificio X, Ñuñoa" \
  --ubicacion "Ñuñoa, RM" --licencia "..." --origen "URL o quién lo entregó"
```
Deja `data/zeb/<id>/modelo.ifc` y `resultado.json`, y lo agrega a `data/zeb/edificios.json`. Imprime la calidad del modelo (cuántos elementos
quedaron sin partida o con material inferido): si es alta, agrega reglas en `scripts/zeb/catalogo.py` (`REGLAS`, regex compatibles con JS).

## Método
1. **Cubicación por elemento** (`procesar.py`, IfcOpenShell): volumen de `IfcElementQuantity`, si no del Pset de Revit, si no de la geometría.
   Con capas (`IfcMaterialLayerSet`), el volumen se reparte por espesor y el área es volumen / espesor total.
2. **Partidas** (`data/zeb/catalogo.json`): reglas por nombre de material o clase IFC. Sin material, muros y losas se suponen de hormigón (marcado «inferido»).
3. **Escenarios:** por partida se elige la base o una sustitución permitida por el nivel (solo especificación → con validación profesional →
   con modificación de proyecto). Se minimiza kgCO2e con costo ≤ costo base, por enumeración exacta. El navegador (`calculo.ts`) usa el mismo
   algoritmo; para IFC subidos también cubica (`cubicar.ts`, web-ifc), en versión simple.

## Datos y fuentes
Factores y precios del dataset Z01 de `zero-extra-budget/` (EPD de AZA, CAP, Volcán; DAP Polpaico; tabla MINVU DS 27 2026; cotizaciones),
viabilidad de los informes Z13, Z14 y Z15. Cada cifra lleva fuente, tipo y confianza en la ficha.

## Limitaciones (decirlas en la demo)
- Los precios de hormigón y acero son de **suministro**: el total es del material de las partidas cubicadas, no el presupuesto de la obra.
- **Supuestos:** el precio del hormigón de bajo carbono (+3 %, Polpaico solo cotiza) y la cuantía de acero (80 kg/m³; el IFC no trae la armadura).
- Yeso-cartón, puertas, madera y perfiles de acero usan valores **ilustrativos** del prototipo Z10.
- Los dos IFC de prueba son modelos abiertos extranjeros (Dúplex de buildingSMART, FZK-Haus del KIT), no edificios chilenos.
- En IFC subidos, las ventanas compuestas (IfcWindow con IfcPlate) pueden quedar sub-cubicadas; el cálculo en Python es la referencia.
- Los ahorros de operación (energía, agua) no se usan para pagar cambios.

**Frase para el guion:** "Subo el IFC del proyecto; con el mismo presupuesto baja 42 % el carbono de sus materiales, y cada cambio dice quién lo firma."

## Desde el mapa principal: «Probar oportunidades» y «Abrir en BIM 3D»
Clic derecho sobre un edificio (o pulsación larga en móvil) o la barra de acciones de la ficha (teclado). La selección la resuelve
`src/edificio_sel.ts` (la misma de la herramienta Edificio): ID estable si la fuente lo entrega (`bld:…` de Sector 2050, id de tesela) o derivado
de la huella (`geo:…`), con fuente, confianza y altura; si el clic cae fuera, toma el más cercano y avisa para confirmar.
- **Probar oportunidades** (`flujo.ts` · `abrirOportunidades`, `oportunidades.ts`): sombra exterior (celosía o alero por lado), trepadoras frente
  a celosía en el mismo paño, aislación de cubierta (pide U actual, U propuesta y sistema para calcular kWh) y paneles (cálculo fotovoltaico del
  catálogo con supuestos visibles). Cada una dice por qué aparece, qué dato la respalda, qué falta y su estado (Estimado / Requiere datos).
  El contexto de calor y verde (Landsat LST, Sentinel NDVI) viene de `neteo/escena_viva.ts`.
- **Abrir en BIM 3D** (`abrirEnBim`): con IFC vinculado (`data/zeb/vinculos.json`, correspondencia explícita por ID) abre ese modelo; si no, la
  volumetría «Modelo aproximado del mapa» (`volumetria.ts`, huella × altura, cubierta plana estimada) con opción de cargar un IFC. Al llegar desde
  una oportunidad, el «después» muestra la propuesta (celosía, alero, trepadoras, aislación o paneles) con el lado o la cubierta en naranjo, y se
  puede cambiar de medida o de lado sin perder el edificio. Al cerrar, el mapa y la selección quedan igual.
- Prueba en el navegador: `node scripts/zeb_mapa.mjs` (con vite en 5219) recorre ambos casos.

## Cambios NETEO 06-12 (agente BIM; para Rai)
Todo localizado y marcado con `BIM 06-12` en el código. Nada cambió en el cálculo (`calculo.ts`, `plan.ts`, `oportunidades.ts`, `volumetria.ts` intactos).
- **Carga:** `catalogo()` (flujo.ts) importa `data/zeb/catalogo.json` dentro del chunk del visor (antes un fetch: en producción respondía 403
  y «Abrir en BIM 3D» fallaba sin decir nada). Se sigue editando con `scripts/zeb/catalogo.py`; el build lo recoge. Medido en el build
  local: 1,2 s en frío desde el clic. `abrirEnBim` muestra progreso real y, si falla, el error con «Reintentar» (`carga.ts`).
- **Un solo menú:** en NETEO el clic derecho ya no abre el menú suelto; «Abrir en BIM 3D» y «Oportunidades» van dentro de «¿Qué hacer aquí?»
  (shell.ts). La barra `#edif-acciones` se oculta en modo NETEO (shell.css). Fuera de NETEO todo sigue igual.
- **Realismo (`realismo.ts`):** cielo con sol real de Santiago según la hora (control ☀ en la cabecera), luz por imagen (PMREM del cielo),
  sombras PCF suaves (con prueba previa: si el GPU no las enlaza, se apagan solas), suelo con vereda, pasto y árboles, oclusión de contacto,
  y materiales PBR por clase (hormigón, revoque, vidrio físico, madera, metal, cubierta) con texturas procedurales. En `visor3d.ts`, las
  dos mallas (opaca/vidrio) pasan a una por material; `Rango.malla` es ahora el índice de clase. «Materiales IFC» se llama **Realista** y
  es la vista de entrada (lo que cambia se tiñe lila tenue); «Carbono» y «Cambios» siguen igual, con aristas. `?bimsin=sombra,env,fisico,suelo,arboles` apaga partes para diagnosticar.
- **Tema y jerarquía (`tema.ts`):** paleta de NETEO (oscuro, acento violeta) sobre el CSS original; la ficha del plan abre con el impacto
  (carbono A1-A3, inversión, carbono a 30 años o plazo) y las partidas quedan plegadas por categoría. Se quitó «(uso como guía, citar)» del selector.
- **Integración con NETEO (`neteo_bim.ts`):** «Ver en BIM 3D» en Comparar y en las alternativas de Optimizar abre ESTE visor con el
  edificio foco de la escena resultante: el después lo dibujan los constructores de NETEO (`fachadas.ts`, `vegetacion.ts`; volumen
  escalonado si el motor lo cambió) y la ficha muestra arriba las cifras del motor y debajo el cálculo de zeb para las mismas medidas.
  Opción nueva de `abrirVisor`: `neteo` (HTML de cabecera), `alAmbiente` (acceso a las escenas) y `oportunidad.sinGeometria`.
- Pruebas: `scripts/bim/medir_abrir.mjs` (tiempo y red de «Abrir en BIM 3D») y `scripts/bim/optimizar_bim.mjs` (Optimizar → Ver en BIM 3D).
