# Reglas para agentes de módulo
1. Lee ESTRATOS.md, visor/src/sim/contrato.ts, ideas/ronda1.md, ideas/FINALISTAS.md, y los CATALOGO.md / web/ de data/* que uses.
   Revisa visor/src (main.ts, project.ts, buildings.ts, night.ts, geo.ts) para reusar utilidades: importa desde '../../geo' etc., no las copies.
2. Escribe SOLO en: visor/src/sim/<id>/ (export default un ModuloSim en index.ts), scripts/sim/<id>/, data/sim/<id>/ (web/ para lo que sirve el visor).
   No edites main.ts ni otros archivos del núcleo ni de otros módulos; si necesitas algo del núcleo, déjalo pedido en visor/src/sim/<id>/PEDIDOS.md.
   No agregues dependencias npm (MapLibre GL 5 + pmtiles + TypeScript; cálculo pesado en Python offline con `uv run --with ...`).
   Los datos de data/<cat>/ son de solo lectura (otros agentes aún los están generando: si falta algo, búscalo/derívalo tú en data/sim/<id>/).
3. Ciencia: cada cálculo con método explícito y referencia verificada (autor, año, DOI/URL) en `ciencia`. Cifras con `confianza`. Si una fórmula
   no está verificada, no la muestres como cifra. Nada inventado.
4. Visual: sigue ESTRATOS.md (colores por estrato, luz/volumen, animación suave, rendimiento 60 fps; nada de GeoJSON > 20 MB: usa PMTiles,
   tippecanoe por docker rootless montando solo ~/proyectos/infra-futuro/data, o agregados).
5. Verifica: `cd visor && npm run typecheck` sin errores en tus archivos; levanta TU propio vite en tu puerto asignado
   (`timeout 1500 npx vite --host 127.0.0.1 --port <PUERTO> --strictPort` en segundo plano), prueba con playwright-core (ya instalado; ver
   visor/scripts/capturas.mjs) activando tu módulo y sondeando un punto real; guarda capturas en visor/capturas/sim-<id>-*.png. Mira las capturas
   y corrige lo feo. Al terminar, detén tu vite y tu navegador.
6. Entrega visor/src/sim/<id>/README.md: qué pregunta responde, método, datos, limitaciones, cómo se ve en la demo (una frase para el guion).
7. Plazo 90 minutos (a los ~45 debe haber algo visible funcionando). Todo comando de red con `timeout`. Nada pesado en /tmp. Solo puedes borrar lo
   que tú creaste en tus carpetas; nunca rm -rf de carpetas compartidas. Docker: borra tus contenedores por nombre. Sin perfiles AWS. Sin commits.
