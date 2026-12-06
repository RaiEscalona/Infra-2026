# NETEO (módulo del visor)

**Pregunta:** ¿qué le cambio a esta cuadra, a este proyecto o a este sitio para que netee carbono, calor, agua y acceso, con esta plata?

**Panel (agente C):** selector de modo (Reestructurar / Optimizar / Armar), escena de demostración por modo con su botón
"Ir a la escena" (la única acción que mueve la cámara), y tres estados:
1. **Encargo**: la frase, qué se puede cambiar (`mutable`), chips editables de restricciones (y del programa en el modo 3) y el
   catálogo de objetivos de DISENO §2b con dirección y peso (hasta 4). Captura de CO₂ y producción de O₂ llevan siempre su
   magnitud frente a evitar cemento, calculada desde `coeficientes.json`.
2. **Alternativas**: el mapa de élites se llena con los mensajes `avance` del Worker; mini-Pareto (inversión contra el primer
   objetivo con dato); tres tarjetas.
3. **Detalle**: ficha "manzana neta" con base, propuesta y Δ (p10–p90 cuando el evaluador M2 la entregue), confianza y fuente
   de cada cifra, quién paga (se paga sola, incentivo, fondo público) y quién aprueba.

**Conexiones:** `motor/worker.ts` (A), `capa3d.ts` (D), `inmersion.ts` (E), `ifc/*` (G), por `import.meta.glob`: si falta
alguno, el panel sigue con la corrida precalculada `data/neteo/escenas/<id>/resultado.json` y lo dice. V4 en `porque.ts`
(clic en un árbol o edificio de la propuesta), V6 en `cobertura.ts` (zona rayada sin evidencia observada) y accesibilidad del
panel (teclado, resumen textual, `prefers-reduced-motion`).

**Limitaciones:** sin M2 las cifras son del sustituto (confianza "estimado", sin banda). Las etiquetas Antes/Después del
selector A/B dependen del núcleo (PEDIDOS.md).

**Frase para el guion:** "Escribo lo que quiero y lo que no se toca; NETEO prueba veinte mil versiones en dos segundos y me
deja tres, cada cifra con su fuente."
