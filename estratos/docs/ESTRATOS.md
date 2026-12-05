# Estratos — una sola experiencia del subsuelo a las estrellas

Decisión de Jean (19:23): se construyen TODAS las ideas (ideas/ronda1.md 1–10 + Cielo Común + Bóveda) como módulos de una sola
experiencia. Lo que las une visualmente es la COLUMNA: en cualquier punto, zona o proyecto que se seleccione aparece un pilar de luz
que atraviesa los estratos Roca → Agua → Suelo → Ciudad → Aire → Luz → Cielo → Gente. Cada módulo aporta Lecturas
(src/sim/contrato.ts) y cada lectura enciende una sección del pilar con el color de su estrato y alto según `nivel`.

## Lenguaje visual (obligatorio para todos los módulos)
- Fondo oscuro, acento lila #a78bfa, títulos en monoespaciada, texto en español de vecino. Colores por estrato: los de ESTRATOS en contrato.ts;
  cada módulo usa el color de su estrato principal (y rampas que partan de él), nunca paletas propias arbitrarias.
- En 3D: luz y volumen antes que polígonos planos. Preferir fill-extrusion, halos, líneas con brillo, partículas sutiles; animaciones
  suaves (300–800 ms, ease-out); nada parpadea. Una capa a la vez protagonista: al activar un módulo, el resto baja de opacidad.
- Bajo tierra: como MapLibre no muestra debajo del terreno, la parte subterránea se dibuja en el "sondaje" (franja vertical SVG en el
  panel, de la roca a las estrellas, sincronizada con el pilar 3D) y con cortes/halos en superficie.
- Toda cifra lleva confianza (medido / modelado / estimado) y fuente. Sin cifras inventadas.
- Controles globales del núcleo: fecha y hora (sol y sombras), año 2014–2040 (escenarios), y A/B del proyecto.

## Módulos (carpeta visor/src/sim/<id>/, cálculo pesado en scripts/sim/<id>/, datos derivados en data/sim/<id>/web/)
| id | Ideas | Estratos |
|---|---|---|
| cielo-comun | 1 Cielo Común (factor de cielo visible, horas de sol 21-jun, estrellas visibles desde la calle) + checklist Norma Lumínica | cielo, ciudad, luz |
| boveda | 2 Bóveda (brillo de cielo sobre observatorios, IAU 10 %, 2040, recambio DS 1) + 5 Luz que delata (VIIRS como uso real y desarrollo) | luz, cielo |
| subsuelo | 3 Resonancia (periodo del suelo vs periodo del edificio) + 7 Agua bajo los pies (napas, pozos, subsidencia) + 4 Testigo (sondaje) | roca, agua, suelo |
| fuego-aire | 6 Interfaz de fuego (interfaz urbano-forestal) + 8 Corredores de aire (rugosidad de edificios, viento, inversión, MP2,5) | suelo, aire |
| materia | 10 De la cantera a la manzana (volumen → materiales → carbono incorporado, canteras/áridos, relaves) | suelo, ciudad |
| asamblea | 9 Asamblea de 1,5 millones (What If Chile: participación que negocia, A/B, segmentos) | gente |
| normativa | Croma: Ley Chile, Contraloría, Poder Judicial, SII, CMF → qué se puede construir, quién decide, qué se ha judicializado | norma |
