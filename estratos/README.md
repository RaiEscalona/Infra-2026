# Estratos + NETEO

Hack Infra Futuro, track 01 Sociedad, Ciudades y Territorio (CChC). Todo vive en esta carpeta `estratos/` para no chocar con el
resto del repo. Lo que está hecho y lo que está en curso: **[ESTADO.md](ESTADO.md)**.

- **Estratos**: visor 3D de Chile en el navegador. Cualquier punto, zona o proyecto se «sondea» con una columna que va de la roca a
  las estrellas (roca, agua, suelo, ciudad, aire, luz, cielo, gente, norma). Tiene 8 módulos con datos reales y el modo inmersivo
  «Mirar desde aquí», en primera persona: cielo real y contaminación lumínica.
- **NETEO** (en construcción, es el foco): toma una zona existente, un edificio o plano BIM/IFC, o un terreno vacío, y genera en
  3D la mejor reconstrucción bajo objetivos y restricciones para netear la huella ambiental (carbono, calor, agua, biodiversidad)
  y dejar la calle accesible. Después se recorre el antes y el después en primera persona. Diseño y plan en
  [docs/neteo/DISENO.md](docs/neteo/DISENO.md) y [docs/neteo/PLAN.md](docs/neteo/PLAN.md).

## Levantarlo local (5 minutos)

Requisitos: Node 20 o más nuevo, git y, para los datos grandes, `gh` con sesión iniciada (el repo es privado).

```bash
git clone git@github.com:RaiEscalona/Infra-2026.git
cd Infra-2026/estratos/visor
npm ci            # instala maplibre-gl, pmtiles, vite y typescript
npm run dev       # abre http://127.0.0.1:5180
```

Con eso ya funcionan:
- el mapa 3D;
- los 8 módulos (subsuelo, cielo común, bóveda, fuego y aire, barrio, materia, normativa, asamblea);
- «Mirar desde aquí»;
- las capas de `data/*/web` que pesan menos de 50 MB.

Three.js se carga desde CDN, así que hace falta internet.

**Datos grandes (opcional, recomendado).** Hay archivos de más de 50 MB fuera de git: los edificios con altura de Santiago,
Valparaíso, Concepción y Chile, las calles y algunos parquet. Están en el release `datos`. Sin ellos el visor usa los edificios
de OpenStreetMap. Para bajarlos:

```bash
cd Infra-2026/estratos
gh auth login                       # solo la primera vez
bash herramientas/descargar_grandes.sh   # baja lo listado en grandes.txt (~1,5 GB en total)
```

**Build de producción** (más fluido, mejor para presentar):

```bash
cd estratos/visor && npm run build && npm run preview   # http://127.0.0.1:5181
```

### Cómo usarlo

1. La vista parte en Santiago centro. Con **Satélite / Vector / Noche** (arriba) cambias el fondo.
2. **Simulaciones** (izquierda): activa un módulo. Cada uno tiene su escala; la cámara se ajusta y recuerda tu vista.
3. **Sondear** (arriba a la derecha): haz clic en el mapa y se levanta la columna de estratos. El resultado aparece a la derecha.
4. **Polígono / Radio / Proyecto**: dibuja una zona o un edificio nuevo. **A/B** (abajo) compara variantes. La barra de abajo
   mueve la fecha, la hora y el año (2014–2040).
5. **Mirar desde aquí**: con Cielo Común activo y un punto seleccionado, entras a la calle en primera persona. Dentro puedes
   cambiar entre cielo de hoy, sin luz artificial y con proyecto. Con Esc vuelves al mapa.
6. **↶ volver a mi vista** deshace cualquier movimiento automático de la cámara.

### Extras opcionales

| Qué | Cómo | Notas |
|---|---|---|
| Llegadas de buses en vivo (módulo barrio) | `timeout 3h python3 scripts/movilidad/proxy_tiempo_real.py --port 8788` | Usa el backend interno de «¿Cuándo llega?». Bike Santiago funciona sin proxy |
| Asamblea en vivo (What If Chile) | Solo en el PC de Jean (`scripts/sim/asamblea/levantar_whatif.sh`) | Sin el backend, el panel reproduce una corrida grabada |
| Modo fotorrealista | `VITE_GOOGLE_MAPS_KEY=<key> npm run dev` | Google Photorealistic 3D Tiles; sin key el botón queda desactivado |
| Normativa (Croma) | No hace falta key: los datos de Croma ya vienen precalculados en `data/sim/normativa/web/` | La key nunca se sube al repo |

### Probar el motor de NETEO sin interfaz

```bash
cd estratos
bash scripts/neteo/pruebas/correr.sh                          # 30 pruebas del motor
node scripts/neteo/escenas/precalcular.mjs m1-cerro-navia     # vuelve a optimizar la escena del modo 1
```

Las escenas de la demo están en `data/neteo/escenas/`:
- `m1-cerro-navia`: reestructurar una zona.
- `m2-ifc`: optimizar una estructura.
- `m3-eriazo`: armar un proyecto en un eriazo de Colina.
- `m3-eriazo-pudahuel`: el caso donde la norma rechaza vivienda.
- `stgo-centro`.

## Estructura

| Carpeta | Contenido |
|---|---|
| `ESTADO.md` | Qué está terminado y qué está en curso |
| `docs/` | Brief, diseño de Estratos, ideas, investigación (papers verificados), `neteo/` (diseño, plan, métricas, generación, biofilia, UX, guion de demo) y `accesschile/` (análisis del trabajo de Rai) |
| `data/<cat>/` | Datos por disciplina: base, urbano, movilidad, ambiente, social, cielo, territorio, extra y accesschile. Cada una trae `CATALOGO.md` (fuente, licencia, cobertura), `manifest.json` (capas para el visor) y `web/` (lo que sirve el visor). La clave común es el CUT de comuna |
| `data/neteo/` | Coeficientes con fuente, 49 intervenciones, 59 especies, escenas de los 3 modos y accesibilidad (reglas OGUC, costos SERVIU, Project Sidewalk, rutas) |
| `data/sim/<módulo>/` | Datos derivados de cada módulo |
| `scripts/` | Extracción y procesamiento reproducibles (Python con `uv`, Node) |
| `visor/` | App Vite + TypeScript + MapLibre GL 5. Los módulos están en `visor/src/sim/<id>/` con el contrato `visor/src/sim/contrato.ts`; la inmersión en `visor/src/inmersion/`; NETEO en `visor/src/sim/neteo/` |
| `herramientas/` | `sync_repo.sh` (sube lo terminado) y `descargar_grandes.sh` |

Los datos crudos (`raw/`) no se versionan.

### Escena base con objetos (sector 2050)
Las celdas de objetos de Gran Santiago (`data/sim/sector2050/web/celdas/`, ~132 MB) están en el release `datos` como tar:
```bash
cd Infra-2026/estratos
gh release download datos -R RaiEscalona/Infra-2026 -p data__sim__sector2050__web__celdas.tar -O /tmp/celdas.tar && tar -C data/sim/sector2050/web -xf /tmp/celdas.tar
```
Sin ellas, la escena en vivo usa el camino anterior (PMTiles).

### Santiago 3D precalculado (3D Tiles locales, ~586 MB)
```bash
cd Infra-2026/estratos
gh release download datos -R RaiEscalona/Infra-2026 -p data__render__tiles3d.tar -O /tmp/tiles3d.tar && mkdir -p data/render && tar -C data/render -xf /tmp/tiles3d.tar
```
O regenerarlo desde las celdas de sector2050: `node scripts/render/tiles3d/generar.mjs` (~10 s).
Fotorrealista (Google 3D Tiles vía Cesium ion): poner `VITE_CESIUM_ION_TOKEN=...` en `visor/.env.local` (no se versiona).
