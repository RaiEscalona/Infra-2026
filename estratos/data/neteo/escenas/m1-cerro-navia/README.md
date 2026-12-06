# m1-cerro-navia: qué archivo es cuál

Escena: 6 manzanas alrededor de 13103081003045 (Cerro Navia), `base.json` y `linea_base.json` (agente B).
Referencia X = repavimentar las veredas igual que antes = 2.332 m² × 1,0089 UF/m² = **2.352,5 UF**.
Cada par `restricciones_<v>.json` → `resultado_<v>.json` se recalcula con el mismo motor y semilla 7:
`bash scripts/neteo/pruebas/variante.sh m1-cerro-navia <v>` (el par sin sufijo, con `node scripts/neteo/escenas/precalcular.mjs m1-cerro-navia`).

| Encargo en el panel | Archivos | Qué es | Cifras de la recomendada |
|---|---|---|---|
| **Solo fachadas y techos** | `*_solo_fachadas.json` | La propuesta que **votó la asamblea W1** (41 % contra 74 % de repavimentar). Mismo presupuesto (X ± 2 %), sin tocar calles, sin ruta obligatoria; `paquetes_acceso: false` reproduce la corrida anterior al eje Acceso. | 2.397 UF; sombra en vereda 3,5 % → 6 %; ΔUTCI −0,15 °C; carbono neto 30 años −13 t (las mismas del texto votado) |
| (por defecto) | `restricciones.json` / `resultado.json` | Igual que la anterior, más la **ruta accesible al CESFAM obligatoria** (pedido del coordinador tras W1). Es lo que carga el panel si no se elige encargo. | 2.400 UF; ruta al CESFAM y al paradero; 300 personas con dificultad para caminar ganan ruta |
| **Calle vivible** | `*_calle_vivible.json` | Mismo presupuesto; calles mutables solo para veredas, árboles y cruces; rutas de la escena al CESFAM, paradero y plaza obligatorias; objetivos calor, acceso y transformación visible. | 2.399 UF; 150 personas; sombra 3,5 % → 16 %; ΔUTCI −0,78 °C; carbono −73 t |
| **Calle vivible v2** | `*_calle_vivible_v2.json` | Además, **todos los 55 tramos de vereda en mal estado (precenso 2011)**. **No cabe en X**: lo mínimo (veredas + rutas) cuesta 4.898 UF (+108 %). Se corre con 6.097 UF (+159 %) = ese mínimo + lo que la calle vivible gasta en sombra y verde. Ver `no_cabe_en_X`. | 6.218 UF; 55 → 0 tramos en mal estado; 230 personas; sombra 3,5 % → 13 %; ΔUTCI −0,55 °C |
| **Calle vivible v3** | `*_calle_vivible_v3.json` | Mismo presupuesto (X ± 2 %); los tramos en mal estado (2011) **de las rutas que salen de las 6 manzanas** (6 tramos, alcance `rutas_obligatorias`) y las rutas al CESFAM, paradero y plaza, obligatorios; con lo que sobra, sombra y verde. **Cabe**: lo obligatorio cuesta 1.116 UF (47 % de X). Esos 6 tramos ya eran parte de las rutas obligatorias, así que la calle vivible también los arreglaba. | 2.393 UF; 6 → 0 tramos malos en las rutas de la escena (55 → 49 en todo el piloto); 110 personas; sombra 3,5 % → 16 %; ΔUTCI −0,77 °C; carbono −77 t; 11 tipologías, 10-20-30 cumple |
| **Ambiciosa ×10** | `*_ambiciosa.json` | Sin tocar edificios; fachadas, techos, veredas y calles locales; capex ≤ 10 × X; riego de verano ≤ lluvia retenida en invierno. Trae la alternativa `transformadora` (> 50 % de techos aptos y fachadas a la calle). | Recomendada 23.500 UF (10 × X); sombra 3,5 % → 25 %; ΔUTCI −1,3 °C; carbono −410 t. Transformadora: 53 % de techos aptos y 55 % de fachadas, 23.300 UF |

Notas honestas:
- Con el presupuesto X **ninguna** variante puede cambiar más del 50 % de los techos aptos y de las fachadas: solo esa envolvente cuesta
  ≈ 13.600 UF (5,8 × X). Por eso la alternativa "transformadora" existe solo en la ambiciosa.
- `anioNeteo` es el primer año en que el acumulado central cruza 0 (hay prueba). Cuando el PV domina, ese año ≈ carbono incorporado
  por kWp ÷ emisión evitada por kWp y año, independiente del tamaño: por eso m1 y m2 dan el mismo año (10).
- Agua: el límite de la ambiciosa (balance anual ≥ 0) lo aplica el sustituto. El evaluador completo, con su propio modelo, da en la
  recomendada riego 2.300 m³ contra 2.200 m³ de escorrentía evitada (casi igual), pero en la transformadora riego 1.600 contra 1.200 m³:
  según el evaluador esa alternativa riega más de lo que retiene. Se muestran por separado (no se netean sin estanque).
