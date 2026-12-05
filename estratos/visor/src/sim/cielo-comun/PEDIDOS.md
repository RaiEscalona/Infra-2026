# Pedidos de cielo-comun al núcleo

1. **Variante B real**: hoy `sondearProyecto` manda la misma geometría con `variante: 'B'`, y el módulo arma su propia B (podio + torre girada, misma superficie). Si el núcleo define una geometría B, que la pase en `ProyectoSel` (por ejemplo `prismas?: {poligono, base, altura}[]`) y el módulo la usará en lugar de la suya.
2. **Re-sondeo al cambiar fecha u hora**: el módulo recalcula solo si está activo (con debounce de 450 ms). Si el núcleo prefiere controlar eso, basta con exponer `sondear` de nuevo con la misma selección.
3. **Zoom mínimo**: el cálculo usa las teselas de edificios cargadas. Sería útil que el modo Sondear acerque a zoom ≥ 15 cuando el clic se hace más lejos.
