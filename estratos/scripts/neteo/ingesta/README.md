# Ingesta de proyectos → escena de volúmenes (Neteo)

Scripts de prueba (Node ≥ 20, ESM) que convierten un proyecto en una lista de volúmenes
`{tipo, huella:[[x,y]...] (m), base, tope}` con georreferencia. Hallazgos en
`investigacion/neteo/_borrador_ingesta.md`.

## Dependencias (fuera del repo)

```bash
mkdir -p ~/.cache/claude-tmp/neteo-ingesta && cd ~/.cache/claude-tmp/neteo-ingesta
echo '{"name":"neteo-ingesta","private":true,"type":"module"}' > package.json
timeout 180 npm install --save-exact web-ifc@0.0.81 dxf-parser@1.1.2
```

Los scripts resuelven los paquetes con `createRequire` desde `~/.cache/claude-tmp/neteo-ingesta`
(`NODE_PATH` no aplica a `import` ESM). Para otra carpeta: `NETEO_INGESTA_DIR=/ruta node ...`.

## Uso

```bash
S=~/proyectos/infra-futuro/scripts/neteo/ingesta
# IFC (2x3 / 4 / 4.3)
node $S/ifc_a_escena.mjs modelo.ifc salida.json          # --max N recorta la lista
# DXF de planta (LWPOLYLINE/POLYLINE cerradas; tipo por capa; altura = espesor o por defecto)
node $S/generar_dxf_ejemplo.mjs planta.dxf
node $S/dxf_a_escena.mjs planta.dxf salida.json --origen -33.4489,-70.6693 --rotacion 0
# Georreferenciar una escena (DXF o imagen en píxeles) con 2 puntos de control
node $S/georef_2puntos.mjs salida.json "x1,y1,lat1,lon1" "x2,y2,lat2,lon2" geo.json
```

`imagen_a_escena.schema.json`: esquema de salida para el camino "imagen de plano → visión";
el prompt está en el borrador de investigación. No hay script que llame a la API (sin costo).

Ejemplo de salida: `data/neteo/ingesta_ejemplo_ifc.json` (Building-Architecture IFC4 de
buildingSMART/Sample-Test-Files).
