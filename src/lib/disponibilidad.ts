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
