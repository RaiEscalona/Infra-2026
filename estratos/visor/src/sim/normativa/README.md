# Norma y quién decide (`normativa`, estrato `norma`, rojo #ef4444)

**Pregunta:** ¿qué se puede construir aquí, quién decide cada paso del permiso y qué se ha judicializado en esta comuna?

**Frase para el guion:** "Pongo un edificio en Estación Central: aparecen los planos rojos de la altura que permite el plan, el exceso del
proyecto se enciende en rojo oscuro, y al lado está el camino del permiso (DOM, SEREMI, SEA, CMN, Contraloría, Cortes) con los 34
dictámenes y fallos que ya hubo en esa comuna, cada uno con su enlace a la fuente, todo leído con Croma."

## Qué muestra
- **Lecturas `norma` en la columna:** zona PRC en el punto (usos permitidos), altura máxima normativa, proyecto sobre o bajo esa altura,
  protección patrimonial (CMN / ZCH), zona de la norma lumínica DS 1/2022 y número de casos de conflicto urbano en la comuna.
- **Panel:** cifras clave, "camino del permiso" como línea de tiempo con la autoridad de cada paso y el artículo que lo manda (enlace a
  Ley Chile, con extracto al pasar el mouse); los pasos que no aplican al punto quedan atenuados (p. ej. CMN fuera de zona típica, SEA
  e IMIV si no hay proyecto). Debajo, los precedentes de la comuna (Contraloría, Cortes de Apelaciones, Suprema) y el corpus completo.
- **Mapa:** halo rojo tenue en las comunas con historial de dictámenes y fallos urbanos (opacidad ∝ √casos); con un proyecto, planos
  verticales rojos translúcidos en el borde del predio hasta la altura máxima y el volumen que la excede en rojo oscuro.

## Método y datos
- Corpus (`data/sim/normativa/web/corpus.json`, 36 artículos en 10 temas): LGUC, OGUC, Ley 20.958, Ley 21.450, Ley 21.718, DS 1/2022
  MMA, Ley 17.288 y Ley 19.300. Las normas posteriores a ~2000 salen de Croma Ley Chile (`/cl/leychile/norm/v1`); las anteriores no están
  en ese dataset y se leyeron con Croma Extract sobre el XML oficial de BCN. Artículos elegidos a mano; texto de la fuente.
- Precedentes (`precedentes.json`, `conflicto_comunas.json`): 2.560 dictámenes y fallos únicos tras filtrar ruido, 1.722 geolocalizados
  en 239 comunas, publicados 1.500. Geolocalización por patrón explícito ("Municipalidad de X", "comuna de X", "DOM de X"…) en materia,
  destinatario o carátula; Dominga/Andes Iron asignado a La Higuera a mano. Temas por palabras clave.
- Zona PRC: `data/urbano` (MINVU IDE, 43 comunas RM) partido por comuna en `web/prc/<cut>.geojson`. Altura: base OCUC/ECO ~2010
  (25 comunas, entorno Metro), marcada `estimado` porque está desactualizada. Patrimonio: CMN y ZCH de `data/urbano`. Lumínica: `data/cielo`.
- Croma: 206 créditos en total, todo cacheado en `data/sim/normativa/raw/`. Detalle en `data/sim/normativa/CROMA.md`.
  El visor solo lee archivos precomputados; la key nunca llega al navegador.

## Demo y verificación
- Capturas: `visor/capturas/sim-normativa-01-halos.png` (halos de conflicto), `-02-estacion-central.png` (lecturas `norma` en la
  columna), `-03-envolvente.png` (proyecto de prueba en Estación Central, sin envolvente porque ese punto no tiene altura en la base OCUC).
  Script: `node src/sim/normativa/capturas.mjs http://127.0.0.1:5197` (desde `visor/`).
- Para ver los planos rojos en la demo, ubica el proyecto donde haya altura normativa, por ejemplo en Santiago centro, zona A1, 50 m
  (-70.6555, -33.4399), con más de 17 pisos para que se encienda el exceso.

## Limitaciones
- La altura normativa es de ~2010 y solo cubre 25 comunas; fuera de ellas no se dibuja la envolvente. No se dibujan rasantes: el ángulo
  de la OGUC 2.6.3 está en una tabla-imagen que no se pudo leer como texto, y no se muestra una cifra sin verificar.
- El borde de la envolvente es el contorno del proyecto, no el deslinde del predio (no hay catastro predial abierto).
- El camino del permiso es la secuencia general de la ley; si un proyecto entra al SEIA depende de los umbrales del reglamento (DS 40/2012),
  que el módulo no evalúa.
- Geolocalización por texto: "comuna de X" en un fallo puede ser el domicilio de una parte; los casos sin municipio nombrado quedan fuera.
  PJUD corta en 1000 resultados por búsqueda, así que la muestra se inclina a lo reciente y a las comunas con más litigio.
- Los enlaces de PJUD son rol + tribunal (el Poder Judicial no da URL pública permanente).
