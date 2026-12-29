import { normalizarCodigoNumerico } from './codigos';
import type { FilaDeHoja } from './importacion';
import { supabase } from './supabase';

export interface ProductoConCodigo {
  id: string;
  codigo: string;
  codigo_barras: string | null;
  nombre: string;
  precio: number;
}

/** El mismo código con y sin los ceros de adelante, según el largo de cada formato. */
function variantesDeCodigo(codigo: string): string[] {
  const corto = normalizarCodigoNumerico(codigo);
  if (!corto) return [codigo];
  return [...new Set([codigo, corto, ...[8, 12, 13, 14].map((largo) => corto.padStart(largo, '0'))])];
}

const claveDeCodigo = (codigo: string) => normalizarCodigoNumerico(codigo) || codigo;

/**
 * Busca los productos ya cargados que tienen esos códigos de barras. También mira el
 * código interno, porque un producto puede tener el de barras cargado en ese lugar.
 * El resultado se consulta con la función devuelta.
 */
export async function buscarPorCodigoBarras(
  codigos: string[]
): Promise<(codigo: string) => ProductoConCodigo[]> {
  const CODIGOS_POR_CONSULTA = 50;
  const unicos = [...new Set(codigos)];
  const porBarras = new Map<string, Map<string, ProductoConCodigo>>();
  const porInterno = new Map<string, Map<string, ProductoConCodigo>>();
  const guardar = (
    mapa: Map<string, Map<string, ProductoConCodigo>>,
    codigo: string,
    producto: ProductoConCodigo
  ) => {
    const clave = claveDeCodigo(codigo);
    mapa.set(clave, (mapa.get(clave) ?? new Map()).set(producto.id, producto));
  };

  for (let i = 0; i < unicos.length; i += CODIGOS_POR_CONSULTA) {
    const variantes = unicos.slice(i, i + CODIGOS_POR_CONSULTA).flatMap(variantesDeCodigo);
    const [barras, internos] = await Promise.all(
      ['codigo_barras', 'codigo'].map((columna) =>
        supabase
          .from('productos')
          .select('id, codigo, codigo_barras, nombre, precio')
          .in(columna, variantes)
      )
    );
    if (barras.error) throw barras.error;
    if (internos.error) throw internos.error;
    for (const p of barras.data as ProductoConCodigo[]) guardar(porBarras, p.codigo_barras!, p);
    for (const p of internos.data as ProductoConCodigo[]) guardar(porInterno, p.codigo, p);
  }

  return (codigo) => {
    const clave = claveDeCodigo(codigo);
    return [...(porBarras.get(clave) ?? porInterno.get(clave) ?? new Map()).values()];
  };
}

/**
 * Completa las filas que vienen sin código interno: si el código de barras es de un
 * producto ya cargado usa el código de ese producto, y si es nuevo usa el de barras.
 */
export async function completarCodigosInternos(filas: FilaDeHoja[]): Promise<FilaDeHoja[]> {
  const sinCodigo = filas.filter(({ producto }) => !producto.codigo);
  if (sinCodigo.length === 0) return filas;
  const buscar = await buscarPorCodigoBarras(
    sinCodigo.map(({ producto }) => producto.codigo_barras!)
  );

  return filas.map((fila) => {
    const { producto } = fila;
    if (producto.codigo) return fila;
    const barras = producto.codigo_barras!;
    const encontrados = buscar(barras);
    if (encontrados.length > 1) {
      throw new Error(
        `Ya hay más de un producto con el código de barras ${barras}. Agregá el código interno en esa fila para saber cuál actualizar.`
      );
    }
    const existente = encontrados[0];
    return {
      ...fila,
      producto: {
        ...producto,
        codigo: existente?.codigo ?? barras,
        nombre: producto.nombre || existente?.nombre || `Producto ${barras}`,
        // Se conserva el que ya estaba: puede tener los ceros que Excel borra.
        codigo_barras: existente?.codigo_barras ?? barras,
      },
    };
  });
}
