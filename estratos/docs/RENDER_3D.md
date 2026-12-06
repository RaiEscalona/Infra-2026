# Render 3D de NETEO — encargo de Jean (23:50)
Palabras de Jean: "debe ir muy fluido pese a la cantidad de cosas; la calidad debería ser muy buena; BIM 3D da estructuras
hiperrealistas y con eso podemos hacer un antes y después bueno; incluso usar Google Earth/Maps para comparar la zona o recrear en 3D,
pero que vaya fluido, que es lo más importante; las animaciones de zoom para pasar a primera persona o de cambiar de vista deben correr
súper fluido; tener solo edificios de polígonos no nos sirve".

Metas medibles (GPU real, 1440×900, medir con visor/scripts/medir_fps.mjs y scripts/inmersion/medir.mjs):
- Mapa en reposo 0 repintados; paneo ≥ 50 fps en Santiago con NETEO activo; transición mapa → primera persona sin cuadros > 33 ms.
- Primera persona ≥ 55 fps con el antes/después completo.
- Calidad: edificios con aspecto real (fotorrealista con Google 3D Tiles cuando hay key; si no, modelos con materiales y detalle), BIM con su geometría real.

Agentes: R1 (rendimiento y transiciones) y R2 (fotorrealismo y BIM). Propiedad de archivos en sus prompts. Mismas reglas de
CONSTRUCCION_NETEO.md. Solo ~/proyectos/infra-futuro.
