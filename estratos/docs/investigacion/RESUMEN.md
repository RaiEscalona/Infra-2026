# RESUMEN: los 10 hallazgos para decidir la idea y armar el pitch

Fuentes detalladas en papers.md (37 referencias verificadas por DOI, Crossref, Europe PMC o arXiv), estado_del_arte.md, noticias_y_redes.md y datos_extra.md. Las cifras vienen de esos archivos; lo que no se pudo verificar va marcado allí.

1. **La norma lumínica rige desde el 19-10-2026 en todo Chile, pero no hay con qué fiscalizarla.**
   - El DS 1/2022 del MMA exige 2.200 o 2.700 K y apagado a medianoche.
   - De 109 licitaciones de alumbrado en comunas protegidas, el 44 % no cumplía la norma (Fundación Cielos de Chile, dic-2025).
   - La SMA recibió 324 denuncias entre oct-2024 y may-2026.
   - En todo Chile hay solo 6.859 luminarias mapeadas en OSM, y datos.gob.cl no tiene ningún inventario de alumbrado.
   - En suma, es una normativa con usuario real (municipios, SMA, CChC) y un dato que falta. Calza exacto con el desafío: "información dispersa e ilegible".

2. **Proyecto vs. cielo es un caso real y reciente, y nadie lo evaluó antes.**
   - Según ESO, INNA (AES Andes, hidrógeno verde) habría aumentado la luz sobre el VLT de Paranal en al menos 35 % y sobre CTAO-Sur en más de 50 %. AES Andes desistió en ene/feb-2026.
   - Ninguno de 118 proyectos industriales en zonas astronómicas evaluó su impacto lumínico en el SEIA.
   - Por eso "impacto en el barrio" se puede extender a "impacto de un proyecto en la ciudad **y** en el cielo".

3. **Chile es el activo astronómico del mundo y lo está perdiendo.**
   - Para 2025 se proyectaba que más del 70 % de la infraestructura astronómica mundial estaría en Atacama (Blanc 2017).
   - 2/3 de los grandes observatorios del mundo ya superan el umbral crítico del 10 % de brillo artificial (Falchi et al. 2023).
   - El brillo del cielo crece entre 7 y 10 % al año según 51.351 observaciones ciudadanas (Kyba et al. 2023, Science).
   - El "cielo desde arriba" (satélites y basura espacial) ya aportaría alrededor de 10 % sobre el brillo natural (Kocifaj et al. 2021).

4. **La correlación científica entre luz nocturna y salud y riqueza es defendible.**
   - Salud: la luz exterior azul se asocia a cáncer de mama con OR 1,47 (Garcia-Saenz 2018) y la luz al dormir a obesidad con RR 1,19 (Park 2019).
   - Riqueza: la luz nocturna predice el PIB (Henderson 2012), y luz más imágenes diurnas explican hasta 75 % de la variación de pobreza local (Jean 2016, Science).
   - Tierra y salud, la evidencia más dura del set:
     - El arsénico del agua en Antofagasta se asoció a una mortalidad por cáncer de vejiga 6 a 8 veces mayor (SMR 6,0 en hombres y 8,2 en mujeres; Smith 1998).
     - El efecto persiste 40 años después de la exposición infantil (OR 8,11; Steinmaus 2014).
     - En Puchuncaví, el riesgo cancerígeno modelado por arsénico en el suelo para niños supera el umbral en el 27 % del territorio (Tapia-Gatica 2020).
   - **Límite honesto:** salvo el arsénico, son asociaciones, muchas ecológicas. Por eso la plataforma debe decir "comunas con más X tienen más Y" y nunca "vivir aquí causa Y". En Chile, con Censo 2024 y CASEN, la luz complementa, no reemplaza.

5. **El calor y el verde urbanos tienen evidencia fuerte y local.**
   - En Europa, la isla de calor causó unas 6.700 muertes en el verano de 2015, y 30 % de cobertura arbórea evitaría cerca de 1/3 de ellas (Iungman 2023, Lancet).
   - Crecer con poco verde se asocia a hasta 55 % más riesgo psiquiátrico (Engemann 2019, PNAS).
   - En Santiago, las comunas de nivel socioeconómico bajo y medio tienen islas de calor más intensas (Sarricolea 2022).
   - Ambiente ya calculó NDVI, así que esta capa sale casi gratis.

6. **El hueco de mercado está en cruzar fuentes.**
   - Data Observatory publica astronomía (ALeRCE) y observación de la Tierra (Data Cube) por separado y **sin API pública**: descarga manual con DOI.
   - Light Pollution Map no conoce la norma chilena.
   - Los visores del Estado (SIEDU, INE, MINVU) no ven el cielo, y hoy geoportal.cl dio error 500, ide.cl no respondió y observatoriourbano.cl tiene TLS roto.
   - Un agregador con caché, versiones y fuentes citadas ya aporta valor.

7. **Competidor directo: "Santiaguito" de Platanus Hack 26** (team-14, 20 al 22-11-2026).
   - Es un chat, un simulador en Rust de viajes al trabajo con el Censo 2024 y una maqueta 3D.
   - Nos diferenciamos por cuatro cosas:
     - Escala nacional y no solo Santiago.
     - Cielo y tierra además de la ciudad.
     - Normativa legible.
     - **Opinión** simulada con What If (1,5 M agentes) en vez de viajes.
   - No hay población sintética nacional abierta en Chile; Replica la vende en EE. UU.

8. **La ciudadanía ya mide su cielo, y eso es participación más allá del sí o el no.**
   - Hay 7.086 observaciones de Globe at Night en Chile (2006-2025), 1.541 de ellas con fotómetro.
   - La mediana del cielo con fotómetro SQM, en comunas con al menos 20 lecturas, cambia mucho entre lugares: Río Hurtado 21,6, Vicuña 21,3, La Serena 18,3, Concepción 17,4 y Antofagasta 16,6 mag/arcsec². Entre Río Hurtado y Antofagasta hay 4,9 magnitudes, unas 90 veces más brillo de cielo (10^(0,4·4,9)), a solo unos cientos de km.
   - Propuesta: medición ciudadana para calibrar el satélite, más What If para simular la opinión sobre una ordenanza lumínica, más la votación real graduada.

9. **"Tierra" visible desde el espacio, con datos ya en disco.**
   - En las detecciones térmicas FIRMS tipo 2 aparecen fundiciones y acerías: Machalí/Caletones 2.954, Calama 2.040, Catemu/Chagres 1.656, Potrerillos 1.310 y Huachipato 317 (2023-2025).
   - Territorio tiene relaves y arsénico. Hay 839 depósitos de relaves según Sernageomin (nov-2026).
   - Gancho de esta semana: seis plantas de agua potable de Santiago se detuvieron por descargas de Los Bronces (1 al 3-dic-2026).
   - El sistema cielo, cerro, mina y ciudad es uno solo y nadie lo ve completo.

10. **Contexto institucional y del jurado.**
    - Lo que pide la CChC:
      - US$252.589 millones de infraestructura a 10 años (IDS 2026-2035), con la ciudad como ítem mayor.
      - La Ley 21.770 de permisología (sep-2025), que obliga a hacer los planes reguladores en 18 a 24 meses y por lo tanto a tener los datos del territorio listos.
    - Lo que impresiona al jurado:
      - Una pregunta concreta respondida en vivo ("si se instala este proyecto aquí, ¿qué pasa con mi barrio y con el cielo?").
      - Fuentes chilenas visibles.
      - Supuestos del modelo explícitos, sobre todo en la simulación con LLM:
        - Un agente LLM con solo datos demográficos acierta cerca de 60 % de las respuestas de una persona, frente a cerca de 80 % de consistencia humana (Park et al. 2024).
        - Los agentes tienen menos varianza que las personas y son sensibles al prompt (Bisbee 2024).
        - Representan mal a los adultos mayores (Santurkar 2023).
        - What If debe presentarse como exploración de escenarios, no como encuesta.
      - Un usuario con nombre.
      - 3D rápido con datos precalculados.
      - Capas en vivo sin clave: USGS sismos, NOAA Kp, ALeRCE y CelesTrak.

**Idea que sale de esto (para el agente de ideación):** un "evaluador de impacto cielo-tierra-barrio".
- Se elige un punto o un proyecto en el Chile 3D.
- La herramienta muestra:
  - lo que permite la norma (PRC y DS 1/2022);
  - lo que dice el satélite (luz, calor, verde, fuego industrial);
  - lo que miden los vecinos (Globe at Night);
  - qué observatorio y qué población quedan afectados;
  - cómo reaccionaría la comuna (What If), con supuestos visibles.
- Usuarios: DOM municipal, SMA o MMA y desarrolladores de la CChC antes de entrar al SEIA.
