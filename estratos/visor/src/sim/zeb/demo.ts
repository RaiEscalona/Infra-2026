// Banco de pruebas aislado del módulo zeb (sin mapa). Uso: /src/sim/zeb/demo.html?id=duplex
import { abrirEdificio, montarSelector } from './flujo';

const data = (r: string) => `/data/${r}`;
const { lista, aviso, fallo } = await montarSelector(document.getElementById('sel')!, data);
const id = new URLSearchParams(location.search).get('id');
const e = id ? lista.find((x) => x.id === id) : null;
if (e) abrirEdificio(data, e, aviso).catch(fallo);
(window as any).__zebDemo = { lista };
