# Hackathon Infra Futuro — Track 01 Sociedad, Ciudades y Territorio (CChC)
"La información con que se planifican las ciudades está dispersa y es ilegible. Construye software que la ordene y la haga entendible."
Ejes: normativa urbana (qué se puede construir, dónde, quién decide) · datos desconectados (municipios, ministerios, privados) ·
impacto en el barrio (tráfico, servicios, áreas verdes, riesgos de un proyecto) · uso real de la ciudad (sensores, cámaras, satélite) ·
participación ciudadana (más que sí/no; tenemos What If Chile: ~1,5M agentes del Censo 2024 que responden propuestas, ~/japs/venture-what-if/what-if-chile) ·
entender y decidir (útil para alguien real).

Producto (idea en definición): todo Chile en 3D en el navegador (mejor que "Santiaguito" de Platanus Hack), acercarse, seleccionar zonas,
ver capas de muchas disciplinas cruzadas (APIs, registros, satélite, simulación de opinión).

## Convenciones de datos (obligatorias para todos los agentes)
- Raíz: ~/proyectos/infra-futuro. Cada categoría en data/<cat>/ : base, urbano, movilidad, ambiente, social.
- Descargas crudas en data/<cat>/raw/ (no se versionan). Procesado en data/<cat>/ como GeoParquet (EPSG:4326) y, para la web,
  PMTiles (vectorial o raster) o GeoJSON liviano (<20 MB) en data/<cat>/web/.
- Clave territorial común: código comuna CUT (5 dígitos, string con cero a la izquierda) y, si existe, código de manzana INE.
- Cada categoría mantiene data/<cat>/CATALOGO.md (tabla: dataset, fuente+URL, licencia, cobertura, fecha, formato/archivo, filas, campos clave,
  para qué sirve en el track) y data/<cat>/manifest.json (lista de capas listas para el visor: id, nombre, archivo web, tipo geom, campo a colorear, unidades).
- Scripts reproducibles en scripts/<cat>/ (Python con uv: `uv run --with duckdb,geopandas,... script.py`). DuckDB con extensión spatial es la herramienta preferida.
- Herramientas faltantes (tippecanoe, gdal, pmtiles, osmium) vía docker rootless (ej. `docker run --rm -v $PWD/data:/data ...`), montando SOLO la carpeta de datos del proyecto.

## Giro en exploración (19:05): cielo + tierra + ciudad
Chile concentra gran parte de la capacidad astronómica mundial (ESO, ALMA, Rubin, GMT, CTA) y tiene datos abiertos de suelos,
geología, minería y agricultura. Idea en exploración: algo futurista pero con correlación científica que una el universo/cielo
(contaminación lumínica, observatorios, satélites, clima espacial) y la tierra (suelos, geología, minería, agua) con ciudades y sociedad.
Categorías nuevas: data/cielo, data/territorio. Investigación en investigacion/, iteración de ideas en ideas/.
