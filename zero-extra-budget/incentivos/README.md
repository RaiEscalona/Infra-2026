# Motor de incentivos ZeroDelta

Ejecutar con Python 3.10 o posterior desde la raíz de `Infra-2026`. El evaluador usa la biblioteca estándar y los datasets versionados en `zero-extra-budget/datos`.

```bash
python3 zero-extra-budget/incentivos/motor.py zero-extra-budget/incentivos/ejemplo_aguilucho.json
python3 zero-extra-budget/incentivos/motor.py zero-extra-budget/incentivos/ejemplo_rehabilitacion.json
python3 -m unittest discover -s zero-extra-budget/incentivos -v
```

La interfaz programática es `evaluar(proyecto, catalogo, cobertura_por_cut, fecha)` en `motor.py`. Cada ficha devuelve requisitos pendientes e incumplidos, datos para la intervención y claves de fuentes. El campo `acceso_permiso` indica la condición al permiso de un bono CVS y puede devolver su magnitud teórica mientras la recepción aún está pendiente. Una respuesta `elegible_preliminar` indica que el proyecto declaró satisfacer la regla y que el instrumento está disponible en el corte consultado. La DOM, SERVIU, entidad bancaria o autoridad competente valida la evidencia del proyecto.

## Entrada del proyecto

| Objeto | Datos y representación |
|---|---|
| `predio` | CUT de cinco caracteres, zona con el código del catálogo, versión aplicable del CIP y comprobaciones de plano y polígono. `superficie_computable_m2` corresponde a la base urbanística del expediente. |
| `edificio` | `tipo` nuevo o existente, destino, superficies, características y fechas de permisos cuando correspondan. |
| `solicitante`, `operacion` | Tipo de titular y de acto. Para un crédito a comprador evaluar desde ese titular. |
| `diseno`, `documentos`, `finanzas`, `energia`, `agua` | Datos y evidencias de cada ficha, identificados por rutas de campo en `regla` y en las listas de pendientes. Las fracciones se expresan de 0 a 1. Los controles `confirmado`, `validado` o similares representan comprobaciones del expediente. |
| `evaluar_combinacion` | Lista opcional de IDs. Es obligatoria cuando el presupuesto mezcla flujos de más de un incentivo. Seleccionar solo el ID 5+8 de Lo Barnechea para ese escenario. |
| `guardas` | `intencion`, `prestaciones`, `normativa`, `estructura` e `impacto_menor`. Cada una requiere validación explícita de la variante. Un valor faltante impide declarar viabilidad. |
| `presupuesto` | Titular, fecha de fin de obra, presupuesto base y propuesta bruta en CLP a la misma base de precios, y flujos incrementales con ID, tipo, titular, monto CLP, fecha, estado, evidencia e ID de instrumento cuando corresponde. El monto se registra positivo y el tipo establece su tratamiento. |

Usar `null` o dejar un campo ausente si se desconoce. Un `false` expresa que la condición fue evaluada y falla. El operador `alguno` verifica alternativas. Para una zona o régimen legal con evidencia parcial, conservar el dato como pendiente. El flag `--fecha` permite reproducir ventanas expresamente versionadas hasta el corte. Las fichas comerciales sin ventana histórica y los estados consignados a una sola fecha son una foto del corte. Para una operación posterior se necesita actualizar el catálogo.

El objeto opcional `proyeccion_operacional` acepta uno o varios bloques, todos con datos anuales.

| Bloque | Campos |
|---|---|
| `net_billing` | `generacion_kwh`, `autoconsumo_kwh`, `inyeccion_kwh`, `tarifa_evitable_clp_kwh`, `tarifa_inyeccion_clp_kwh`, `operacion_mantencion_incremental_clp`. |
| `aguas_grises` | `volumen_sustituido_m3`, `agua_tratada_disponible_m3`, `demanda_uso_compatible_m3`, `tarifa_variable_evitable_clp_m3`, `operacion_mantencion_monitoreo_incremental_clp`. |
| `esco` | `ahorro_bruto_normalizado_clp`, `pago_esco_clp`, `operacion_mantencion_incremental_clp`. |

Cada bloque es una proyección de ingeniería. El motor verifica volúmenes compatibles y calcula cada saldo por separado. Para un contrato ESCO que incluye fotovoltaica o aguas grises, evitar sumar el saldo contractual y el ahorro que ya integra.

## Salida económica

- `delta_capex_obra_clp` mide el costo efectivo de la obra contra el presupuesto base. La propuesta bruta incluye honorarios, certificación, obras inducidas, contingencias y costos de ejecutar la variante. El ahorro documentado por partida se resta una sola vez.
- `delta_inversion_tras_aportes_no_reembolsables_clp` aplica a esa diferencia los subsidios o efectos tributarios acreditados para el titular y disponibles a más tardar al cierre. Un subsidio pagado después queda en el total de flujos.
- `delta_recursos_propios_al_cierre_clp` incorpora desembolsos financieros y servicio de deuda hasta el cierre. La vía de rebaja financiera usa `rebaja_servicio_deuda` junto al servicio bruto correspondiente.
- Los ingresos adicionales, el ahorro operacional y los flujos pendientes se muestran en sus propias categorías. El modelo compara el acumulado al cierre. Un proyecto puede requerir capital puente antes de cobrar un subsidio o de recibir un desembolso.
- Una combinación incompatible o pendiente bloquea los flujos relacionados. La declaración de viabilidad requiere que los incentivos seleccionados sean elegibles y compatibles. Las dos banderas de neutralidad exigen que las cinco guardas se cumplan. El escenario de costo de obra y el de aporte neto tienen banderas independientes.
- Acreditar cada flujo por su documento y partida. Un `id` identifica un solo flujo y se rechazan IDs repetidos. El código no puede detectar dos documentos distintos usados para imputar la misma partida económica ni sustituir la revisión de titularidad. Declarar en el presupuesto el precio de la UF, fecha de conversión y costos que ya figuran en la propuesta bruta cuando corresponda.

### Ejemplos

- **Edificio nuevo en El Aguilucho.** Con 800 m² computables y coeficiente base 1,10, el CVS llevaría el coeficiente a 1,43 y añadiría 264 m² teóricos. En el ejemplo la precertificación está acreditada y falta la evidencia de recepción. La diferencia de CAPEX es favorable por un ahorro de obra supuesto de 16 millones frente a un sobrecosto bruto de 15 millones. La viabilidad del escenario seleccionado sigue condicionada a la recepción. La venta futura proyectada queda excluida.
- **Rehabilitación residencial.** La obra aumenta 2,5 millones de pesos y un pago SERVIU ya adjudicado, supuesto en el ejemplo, compensa el aporte del propietario al cierre. El CAPEX de la obra sigue aumentando 2,5 millones. La convocatoria de 2026 figura cerrada y el eventual ahorro de calefacción queda como proyección.

## Datasets y actualización

- `incentivos_edificios_cl.json` y su CSV incluyen fuentes, estados, normativa, destinatarios, medidas, montos, reglas y compatibilidad. Los objetos de una celda CSV se serializan como JSON.
- `incentivos_cobertura_comunal_cl.csv` contiene los 346 CUT, el contraste referencial con GeoIDE y el estado de revisión jurídica.
- `incentivos_casos_rehabilitacion_cl.json` y su CSV contienen casos de edificios existentes y el tipo de evidencia de resultados.

Editar las fichas en `generar_catalogo.py` y ejecutar `python3 zero-extra-budget/incentivos/generar_catalogo.py`. Para actualizar la cobertura ejecutar `python3 zero-extra-budget/incentivos/catastro_comunal.py`, que consulta fuentes públicas y comprueba los 346 CUT. Actualizar las fuentes, su corte y las ventanas antes de distribuir un nuevo snapshot. El cálculo de superficie edificable parte de parámetros de entrada y requiere revisión geométrica del proyecto para determinar superficie utilizable, vendible y costo marginal.
