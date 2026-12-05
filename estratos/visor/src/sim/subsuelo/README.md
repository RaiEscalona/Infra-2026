# Subsuelo: resonancia y agua (estratos roca, agua, suelo)

Ideas 3 (Resonancia), 7 (Agua bajo los pies) y 4 (Testigo: lecturas bajo tierra del sondaje).

## Qué pregunta responde
¿Este suelo hace vibrar más a un edificio de esta altura? ¿Cuántos pisos conviene evitar aquí? ¿Hay agua somera bajo el
terreno, el acuífero está cerrado a derechos nuevos y cuántas veces se decretó escasez?

## Método
1. **Tipo de suelo sísmico.** Unidades de Leyton et al. (2011) asignadas desde la geología SERNAGEOMIN 1:1.000.000:
   - `Pl3t` (secuencias volcánicas pleistocenas, Ignimbrita Pudahuel) → Unidad VI, cenizas.
   - `Q1`/`Qf` (sedimentos cuaternarios) → Unidad II, gravas del Mapocho y del Maipo.
   - `Q1`/`Qf` dentro de una zona de napa freática del PRMS → tratado como finos saturados (≈ Unidad VII). Esta regla es
     del módulo y queda marcada **estimado**.
   - Las unidades anteriores al Cuaternario → Unidad I, roca.
2. **Periodo y Vs30 del suelo** por unidad, de Leyton et al. 2011: en VI y VII, T0 ≥ 0,5 s (Tabla 1) y Vs30 de 150 a 400 m/s
   (Tabla 2). En II, T0 < 0,5 s y Vs30 de 400 a 800 m/s; en grava no se identificó un periodo característico. El rango
   observado en la cuenca va de 0,05 a 2 s, por eso la banda del suelo blando se fija en 0,5 a 2 s.
3. **Periodo del edificio** T ≈ 0,1·N (ASCE 7-16, ec. 12.8-8). N viene de `num_floors` de Overture o de altura/3,2 m.
4. **Cociente** q = T / T_suelo, con T_suelo el punto de la banda [0,5; 2] s más cercano a T. Se marca posible
   resonancia cuando 0,8 ≤ q ≤ 1,25 (umbral del módulo). Con esa regla, en suelo blando conviene evitar o estudiar con
   H/V los edificios de **5 a 20 pisos** (4 a 25 con el margen).
5. **Agua.** Se intersecta el punto con:
   - las napas freáticas del PRMS;
   - los sectores acuíferos de la DGA (SHAC), que pueden ser zona de prohibición, área de restricción o sector abierto;
   - los decretos de escasez hídrica de 2008 a 2022, contando los años distintos con decreto;
   - el pozo de control de nivel de la DGA más cercano;
   - los derechos de agua subterránea concedidos a menos de 1 km (cuántos y cuántos l/s suman).
6. **Suelo.** Clase de capacidad de uso de CIREN; Vs30 por unidad.
7. **Fallas.** Distancia a la traza de la Falla San Ramón (UC y GEM) y pertenencia a la franja de amenaza del PRMS.

## Datos
- `data/sim/subsuelo/web/zonas_suelo.geojson`: zonas sísmicas, generadas por `scripts/sim/subsuelo/preparar.py`.
- `data/sim/subsuelo/web/edificios_resonancia.pmtiles`: 112.379 edificios sobre suelo blando con `n`, `t`, `q`, `r` e `i`.
  467 quedan en posible resonancia: solo se evalúan los que tienen pisos confiables (num_floors de Overture o altura medida); naves, galpones y alturas satelitales GHSL se excluyen porque su altura no equivale a pisos.
- `agua_derechos_dga.geojson`: 3.026 derechos de agua subterránea con 57.143 l/s concedidos, sacados de la planilla DGA de la XIII Región por `derechos.py`.
- `agua_shac_dga.geojson`, `agua_escasez_dga.geojson` (generado por `escasez.py`), `agua_pozos_nivel_dga.geojson` y
  `suelo_cus_ciren.geojson`, recortados al Gran Santiago.
- Se leen directo: `data/ambiente/web/riesgos_prms_napas.geojson`, `riesgos_fallas_activas_gem.geojson` y
  `riesgos_amenaza_falla_san_ramon.geojson`.

## Lecturas que entrega a la columna
- **roca:** tipo de suelo sísmico, periodo del suelo, geología superficial, pisos en posible resonancia, resonancia del
  proyecto (si hay proyecto) y distancia a la Falla San Ramón.
- **agua:** napa somera (sí o no), estado del acuífero, años con decreto de escasez, distancia al pozo DGA y caudal subterráneo concedido a menos de 1 km.
- **suelo:** capacidad de uso CIREN y Vs30.

## Limitaciones (honestas)
- **No es un mapa de periodos medido punto a punto.** Es la tabla por unidad de Leyton et al. (2011) aplicada a una
  geología 1:1M. El mapa de Pastén (2007), con 264 puntos H/V, no es público como dato.
- La regla "napa somera ⇒ finos" es un proxy: la Unidad VII real (limos y arcillas del norte) no coincide exactamente.
- T = 0,1·N viene de la norma de EE. UU. para marcos. Los edificios chilenos de muros suelen ser más rígidos (T menor),
  así que el rango de pisos podría correrse hacia arriba. NCh433 exige el periodo del análisis modal, no una fórmula.
- **Profundidad de napa:** no hay serie abierta procesada. Solo se dice si el PRMS marca napa somera, y el pozo DGA más
  cercano indica dónde se mide.
- **Subsidencia InSAR:** no se encontró un producto abierto listo para Santiago (el EGMS cubre solo Europa). No se muestra
  ninguna cifra.
- Derechos de agua: es caudal **concedido**, no extraído. Se corrigieron dos errores de digitación evidentes (caudal anual > 10× la mediana mensual), y los puntos sin datum se asumieron PSAD56 (75 puntos, marcados en `flags`). Ver `agua_derechos_resumen.json`.

## Cómo se ve en la demo
Se activa el módulo y la cuenca se tiñe de naranja donde hay cenizas y finos, y de azul donde la napa está somera. Al
sondear Pudahuel (por ejemplo, -70,7375 / -33,445, donde se juntan bloques de 5 a 20 pisos sobre ceniza), se abre en el suelo un corte de anillos (suelo verde, agua celeste, roca naranja) del que salen ondas
sísmicas, y los edificios de 5 a 20 pisos que están en resonancia con el suelo laten en amarillo. El resto queda oscuro.

**Frase para el guion:** "Bajo Pudahuel hay ceniza volcánica que vibra con un periodo de medio segundo a dos. Estos
edificios amarillos vibran igual: el suelo y la altura se amplifican."

## Referencias
Ver `ciencia.refs` en `index.ts`:
- Leyton et al. 2011 (ISSMGE 5ICEGE)
- Bonnefoy-Claudet et al. 2009 (GJI, doi:10.1111/j.1365-246X.2008.04020.x)
- ASCE 7-16
- SERNAGEOMIN 2003
- PRMS
- DGA
- CIREN
- Vargas et al. 2014 (Geology, doi:10.1130/G35741.1)
- GEM
