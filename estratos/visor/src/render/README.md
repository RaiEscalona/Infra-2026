# render/ (R2: fotorrealismo, BIM y look realista)

## Modo Fotorrealista: `fotorreal.ts`
Usa **3DTilesRendererJS** (`3d-tiles-renderer@0.3.46`, NASA-AMMOS) sobre el mismo Three r160 del visor.
- Se eligió en vez de deck.gl (el `photoreal.ts` anterior) por cuatro razones:
  - La misma malla y la misma caché sirven en el mapa (capa custom de MapLibre, que comparte profundidad con la capa NETEO) y en la primera persona.
  - Hay raycast contra la malla real.
  - Los materiales se pueden parchar para el recorte y el divisor.
  - El LOD va por error de pantalla: `errorTarget` es 16 px en el mapa y 6 px en la primera persona.
- Las versiones son fijas y quedan en `public/vendor/` con los imports reescritos a la copia local de three. Así hay una sola instancia de Three; la regla está en `vendor/LEEME_R2.md`.
- La caché LRU es de 0,35 a 0,6 GB. La descarga usa 24 conexiones y se parsean 4 teselas a la vez. En reposo el mapa no repinta.

### Activarlo (no se crearon cuentas ni keys)
1. **Google Map Tiles API**, recomendado:
   - En Google Cloud Console crea un proyecto con facturación activa; la Map Tiles API tiene cuota gratuita mensual.
   - Ve a *APIs y servicios → Biblioteca → "Map Tiles API" → Habilitar*.
   - En *Credenciales → Crear API key*, restríngela a "Map Tiles API" y a los referrers del visor.
   - Escribe en `visor/.env.local` la línea `VITE_GOOGLE_MAPS_KEY=...` y reinicia vite.
2. **Cesium ion**, alternativa con token gratis:
   - Crea una cuenta en ion.cesium.com.
   - En *Asset Depot* agrega "Google Photorealistic 3D Tiles" (asset **2275207**) a *My Assets*.
   - Crea un token con acceso a ese asset y escribe `VITE_CESIUM_ION_TOKEN=...` en `visor/.env.local`.
   - Vite solo expone variables con prefijo `VITE_`. También se puede guardar el token en `localStorage['fotorreal.ionToken']`; la key de Google va en `fotorreal.googleKey`.
3. **Sin key**, `?fotorreal=muestra` carga un tileset público de fotogrametría: AGI HQ, de S3 con CORS abierto. Se reubica en el punto del mapa y sirve para probar el pipeline completo.

Prioridad de las fuentes: Google, luego ion y por último muestra. `?fotorreal=google|ion|muestra` fuerza una de ellas. Sin ninguna fuente, `#btn-foto` queda deshabilitado y su tooltip explica cómo activarlo (`COMO_ACTIVAR`).

### API
- `crearCapaFotorreal(map)`: capa del mapa, insertada bajo las etiquetas.
- `fotorrealEnInmersion(esc)`: lo mismo en la escena de `entrarInmersion`.
- `obtenerFotorreal()`: devuelve la instancia única, `fr`, con estos métodos:
  - `alturaEn(x, z, 'suelo'|'techo')`: raycast. Para el suelo toma la cota baja de un anillo de muestras, porque la fotogrametría es una sola superficie.
  - `recortar(huellas)`: el corte sigue el suelo real con una grilla de 1,5 m, mínimo en una ventana de 7,5 m y 0,35 m de margen. Quita autos, árboles y el edificio reemplazado sin abrir un hoyo en la vereda.
  - `ponerDivisor(x01)`: la izquierda muestra el antes y la derecha el después, igual que en `capa3d.ponerDivisor`.
  - `ajustarEscenaAFotorreal(fr, escena, aLonLat)`: lleva `altura_m` de cada edificio al techo real, para que los techos verdes y los paneles de capa3d se apoyen en él, y limita las fachadas a esa altura.
- `?fotorreal=…` y `window.__fotorreal`, para pruebas.

## BIM real: `sim/neteo/ifc/malla*.ts`
- Usa web-ifc `StreamAllMeshes` en un Worker. Fusiona por material, con BufferGeometry indexada, y agrupa en instancias las geometrías que se repiten 3 veces o más.
- Los colores salen del IFC y el vidrio queda transparente.
- `crearCapaBim(map, malla, lonlat, rot)` lo dibuja en el mapa y `grupoParaInmersion` en la primera persona. La capa tiene `ponerDivisor` y `ponerBase`; esta última sirve para apoyarla en el suelo real del fotorrealista.
- Anclajes: las caras exteriores de IfcWall reciben fachadas verdes y la IfcSlab o IfcRoof de cubierta recibe techo verde o FV.

## Sin key: `fotorreal_procedural.ts` y `fotorreal_arboles.ts`
- `mallaEdificiosPro` reemplaza directamente a `mallaEdificios`. Agrega ventanas por piso, zócalo con vitrinas, cornisa, balcones, PBR por uso, techos a dos aguas en casas y una oclusión ambiental barata.
- `sueloSatelital` arma el suelo con teselas ESRI.
- `arbolesRealistas` dibuja los árboles con un atlas generado en canvas por especie: cerca, como cruz más tarjetas de hojas con alpha-to-coverage; lejos, como impostor.
- Pruebas y capturas: `visor/scripts/r2/*` y `visor/capturas/render/`.

## Caché de teselas entre visitas (`public/sw-teselas.js`)
Encabezados reales, medidos el 06-12-2026 con el token de ion del proyecto:

| Recurso | Cache-Control | Qué hace el SW |
|---|---|---|
| `api.cesium.com/v1/assets/2275207/endpoint` | `no-cache` | No lo intercepta |
| `tile.googleapis.com/v1/3dtiles/root.json` (trae la sesión) | `private, max-age=0, must-revalidate` + `Expires: 1990` | Nunca lo guarda |
| `tile.googleapis.com/v1/3dtiles/datasets/…/*.glb` y `*.json` | `private, max-age=14400, must-revalidate` (4 h) | Lo guarda como máximo 4 h y luego lo vuelve a pedir |

- La clave de caché es la URL sin `key`, `session` ni `access_token`. La sesión cambia en cada visita, así que sin esto la caché HTTP del navegador no reusa nada de una visita a otra, aunque el encabezado permita 4 h.
- `private` admite cachés del navegador, y Cache Storage lo es.
- No se descarga nada que la sesión no haya pedido para mostrar (los términos de Google y Cesium prohíben precalcular o descargar en masa). La precarga (`precargarZona`) es streaming normal de la sesión, desde el punto de vista hacia afuera.
- `?sincache` desactiva el registro del SW.

## Nitidez y espera (sin estados intermedios feos)
- `fr.progreso()` da el progreso real; `fr.esperarDetalle(ms)` resuelve cuando la malla lleva 2,5 s sin carga, después de al menos 5 recorridos con las cámaras actuales.
- La inmersión debe esperar eso antes del fundido. Ver PEDIDOS.md, sección Para R1.
- Bugs corregidos:
  - el plugin de Google, registrado por ion, forzaba `errorTarget` 40;
  - el mapa dejaba de repintar cuando la cola se vaciaba por un instante, y quedaba congelado en LOD grueso;
  - la calibración del suelo con teselas gruesas llegó a mover la malla 900 m hacia abajo (vista vacía): ahora va en pasos de ±60 m como máximo y dentro de un rango plausible.
