// IFC cargados por el usuario para un edificio del mapa, guardados en ESTE navegador (IndexedDB) y asociados al ID del edificio.
// No se comparten con el equipo: para eso hay que subir el IFC al repositorio y declararlo en data/zeb/vinculos.json.
export interface IfcLocal { id: string; nombre: string; fecha: string; bytes: number; buf: ArrayBuffer }

const DB = 'zeb-ifc-local', ALM = 'ifc';
function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, mal) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(ALM)) r.result.createObjectStore(ALM, { keyPath: 'id' }); };
    r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error);
  });
}
async function tx<T>(modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await abrir();
  return new Promise((ok, mal) => { const q = f(db.transaction(ALM, modo).objectStore(ALM)); q.onsuccess = () => ok(q.result); q.onerror = () => mal(q.error); }).finally(() => db.close()) as Promise<T>;
}
export async function guardarIfcLocal(id: string, f: File): Promise<IfcLocal> {
  const reg: IfcLocal = { id, nombre: f.name, fecha: new Date().toISOString(), bytes: f.size, buf: await f.arrayBuffer() };
  await tx('readwrite', (s) => s.put(reg)); return reg;
}
export const leerIfcLocal = (id: string) => tx<IfcLocal | undefined>('readonly', (s) => s.get(id)).catch(() => undefined);
export const borrarIfcLocal = (id: string) => tx('readwrite', (s) => s.delete(id));
