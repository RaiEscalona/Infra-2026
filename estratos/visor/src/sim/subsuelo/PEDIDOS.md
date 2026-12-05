# Pedidos del módulo subsuelo al núcleo

1. **Atenuar los edificios del núcleo.** Al activarse, el módulo baja la opacidad de la capa `edificios` a 0,35 con
   `setPaintProperty` y la restaura al desactivarse. Si el núcleo atenúa por su cuenta las capas cuando hay un
   protagonista (`body.sim-activo`), avisen y saco esa línea.
2. **Llamar a `panel?()` del módulo.** `sim-core` no lo llama hoy. El módulo lo implementa como lista simple; si no se va
   a usar, no pasa nada.
3. **Etiquetas largas en el sondaje.** En el SVG del sondaje, cuando la etiqueta y el valor son largos se pisan (por
   ejemplo, "Tipo de suelo sísmico" con "Finos con napa somera (≈ Unidad VII)"). Pido truncar el valor o pasarlo a una
   segunda línea.
