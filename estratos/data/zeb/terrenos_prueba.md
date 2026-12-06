# Terrenos de prueba para «Ubicar proyecto nuevo»

## 1. Terreno en calle Ossa, junto a Av. Echeñique (Lynch Norte, La Reina, límite con Ñuñoa)

| Dato | Valor |
|---|---|
| Punto elegido en el mapa | −33,44495, −70,57160 (panel «Ubicar proyecto nuevo», 06-12-2026) |
| Dirección más cercana (Nominatim/OSM, geocodificación inversa) | calle Ossa, barrio Lynch Norte, La Reina, Región Metropolitana, 8320000 |
| Comuna según `fallback/comunas.geojson` | La Reina (CUT 13113) |
| Referencia buscada | Avenida Echeñique 5495, Barrio Pucará, Ñuñoa (−33,44632, −70,57352), a ~250 m al suroeste |
| Proyecto probado | Dúplex de buildingSMART (`data/zeb/duplex/modelo.ifc`), 8 m de alto, giro 80° desde el norte |
| Mapa | https://www.google.com/maps?q=-33.44495,-70.57160 |

Notas:
- El punto cae en La Reina, a pocos metros del límite con Ñuñoa (Av. Ossa / Av. Echeñique). La dirección exacta del predio
  no está en OSM: verificar el rol y la dirección en el SII o en la Dirección de Obras antes de usarlo fuera de la demo.
- Que el terreno esté vacío se observó en la imagen satelital del visor (Esri); no está verificado en terreno.
- Cómo reproducir: en `http://127.0.0.1:5219`, buscar «Avenida Echeñique 5495», hacer clic derecho sobre el terreno →
  «Ubicar proyecto nuevo aquí» → Dúplex → giro 80° → «Ver en 3D con su entorno».
