import { supabase } from './supabase';

/**
 * Ids de las sucursales que tienen el producto. El panel guarda una fila por
 * sucursal, también para las que no lo tienen (con `disponible` en false).
 */
export async function sucursalesConProducto(productoId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('sucursal_productos')
    .select('sucursal_id')
    .eq('producto_id', productoId)
    .eq('disponible', true);
  if (error) throw error;
  return (data ?? []).map((fila) => fila.sucursal_id as string);
}

/**
 * Marca los productos como disponibles en las sucursales indicadas, según su código
 * interno. No los saca de las demás ni toca las filas que ya estaban disponibles.
 */
export async function sumarASucursales(sucursalesPorCodigo: Map<string, string[]>): Promise<void> {
  const CODIGOS_POR_CONSULTA = 100;
  const codigos = [...sucursalesPorCodigo.keys()];

  for (let i = 0; i < codigos.length; i += CODIGOS_POR_CONSULTA) {
    const { data: productos, error } = await supabase
      .from('productos')
      .select('id, codigo')
      .in('codigo', codigos.slice(i, i + CODIGOS_POR_CONSULTA));
    if (error) throw error;

    const { data: actuales, error: errorActuales } = await supabase
      .from('sucursal_productos')
      .select('producto_id, sucursal_id')
      .in('producto_id', productos.map((p) => p.id))
      .eq('disponible', true);
    if (errorActuales) throw errorActuales;

    const yaEstan = new Set(actuales.map((f) => `${f.producto_id}:${f.sucursal_id}`));
    const filas = productos.flatMap((p) =>
      (sucursalesPorCodigo.get(p.codigo) ?? [])
        .filter((sucursalId) => !yaEstan.has(`${p.id}:${sucursalId}`))
        .map((sucursalId) => ({
          sucursal_id: sucursalId,
          producto_id: p.id as string,
          disponible: true,
          stock: 10,
        }))
    );
    if (filas.length === 0) continue;
    const { error: errorFilas } = await supabase
      .from('sucursal_productos')
      .upsert(filas, { onConflict: 'sucursal_id,producto_id' });
    if (errorFilas) throw errorFilas;
  }
}
