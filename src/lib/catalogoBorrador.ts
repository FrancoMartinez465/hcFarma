export interface ProductoBorrador {
  id: string;
  codigoBarras: string;
  nombre: string;
  marca: string;
  rubro: string;
  /** Sucursales donde está. Falta en las listas guardadas antes de poder elegirlas. */
  sucursales?: string[];
  /** null mientras falta completarlo. */
  precio: number | null;
  foto: Blob | null;
  /** Nombre con el que ya está cargado en la página, si existe. */
  existente: string | null;
  creado: number;
}

const BASE = 'hcfarma-catalogo';
const TABLA = 'productos';

/** Ejecuta una operación sobre la lista guardada en este navegador, que admite fotos. */
function operar<T>(
  modo: IDBTransactionMode,
  accion: (tabla: IDBObjectStore) => IDBRequest<T> | void
): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const apertura = indexedDB.open(BASE, 1);
    apertura.onupgradeneeded = () => apertura.result.createObjectStore(TABLA, { keyPath: 'id' });
    apertura.onerror = () => reject(apertura.error);
    apertura.onsuccess = () => {
      const base = apertura.result;
      const transaccion = base.transaction(TABLA, modo);
      const pedido = accion(transaccion.objectStore(TABLA));
      transaccion.oncomplete = () => {
        base.close();
        resolve(pedido?.result);
      };
      transaccion.onabort = () => {
        base.close();
        reject(transaccion.error);
      };
    };
  });
}

export async function leerBorrador(): Promise<ProductoBorrador[]> {
  const productos = await operar<ProductoBorrador[]>('readonly', (tabla) => tabla.getAll());
  return (productos ?? []).sort((a, b) => b.creado - a.creado);
}

export async function guardarEnBorrador(producto: ProductoBorrador): Promise<void> {
  await operar('readwrite', (tabla) => tabla.put(producto));
}

export async function quitarDelBorrador(ids: string[]): Promise<void> {
  await operar('readwrite', (tabla) => ids.forEach((id) => tabla.delete(id)));
}
