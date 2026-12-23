import { achicarFoto } from './imagenes';
import { supabase } from './supabase';
import type { ProductoAdmin } from '../types/database';

export type EstadoFoto = 'lista' | 'sin-producto' | 'repetida' | 'subida' | 'error';

export interface FotoAsignada {
  id: string;
  archivo: File;
  vistaPrevia: string;
  producto: ProductoAdmin | null;
  estado: EstadoFoto;
}

function normalizarCodigo(codigo: string): string {
  return codigo.toLowerCase().replace(/\s+/g, '');
}

/** Busca el producto cuyo código, interno o de barras, es el nombre del archivo. */
function buscarProducto(archivo: File, productos: ProductoAdmin[]): ProductoAdmin | null {
  const codigo = normalizarCodigo(archivo.name.replace(/\.[^.]+$/, ''));
  if (!codigo) return null;
  const porCodigo = productos.filter((p) => normalizarCodigo(p.codigo) === codigo);
  if (porCodigo.length > 0) return porCodigo.length === 1 ? porCodigo[0] : null;
  const porBarras = productos.filter((p) => normalizarCodigo(p.codigo_barras ?? '') === codigo);
  return porBarras.length === 1 ? porBarras[0] : null;
}

export function asignarFotos(archivos: File[], productos: ProductoAdmin[]): FotoAsignada[] {
  const usados = new Set<string>();
  return archivos.map((archivo, indice) => {
    const producto = buscarProducto(archivo, productos);
    let estado: EstadoFoto = 'sin-producto';
    if (producto) {
      estado = usados.has(producto.id) ? 'repetida' : 'lista';
      usados.add(producto.id);
    }
    return {
      id: `${indice}-${archivo.name}`,
      archivo,
      vistaPrevia: URL.createObjectURL(archivo),
      producto,
      estado,
    };
  });
}

/** Sube la foto y la deja como principal del producto. */
export async function subirFotoDeProducto(archivo: Blob, productoId: string): Promise<void> {
  const foto = await achicarFoto(archivo);
  const ruta = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.jpg`;
  const { error } = await supabase.storage.from('productos').upload(ruta, foto, {
    cacheControl: '3600',
    contentType: 'image/jpeg',
    upsert: false,
  });
  if (error) throw error;

  const { data } = supabase.storage.from('productos').getPublicUrl(ruta);
  const { data: actualizados, error: errorProducto } = await supabase
    .from('productos')
    .update({ imagen_url: data.publicUrl, updated_at: new Date().toISOString() })
    .eq('id', productoId)
    .select('id');
  if (errorProducto) throw errorProducto;
  if (!actualizados?.length) throw new Error('No se encontró el producto.');
}

/** Sube las fotos que vinieron dentro de una lista ya importada, según el código. */
export async function subirFotosDeLista(
  fotos: Map<string, Blob>,
  reemplazar: boolean,
  onProgreso: (hechas: number, total: number) => void
): Promise<{ subidas: number; fallidas: number }> {
  const CODIGOS_POR_CONSULTA = 100;
  const SUBIDAS_A_LA_VEZ = 4;
  const codigos = [...fotos.keys()];
  const pendientes: { id: string; foto: Blob }[] = [];
  let encontrados = 0;

  for (let i = 0; i < codigos.length; i += CODIGOS_POR_CONSULTA) {
    const { data, error } = await supabase
      .from('productos')
      .select('id, codigo, imagen_url')
      .in('codigo', codigos.slice(i, i + CODIGOS_POR_CONSULTA));
    if (error) throw error;
    for (const producto of data) {
      const foto = fotos.get(producto.codigo);
      if (!foto) continue;
      encontrados++;
      if (reemplazar || !producto.imagen_url) pendientes.push({ id: producto.id, foto });
    }
  }

  const total = pendientes.length;
  let subidas = 0;
  let hechas = 0;
  onProgreso(hechas, total);
  const subirPendientes = async () => {
    for (let item = pendientes.shift(); item; item = pendientes.shift()) {
      try {
        await subirFotoDeProducto(item.foto, item.id);
        subidas++;
      } catch {
        // Se sigue con las demás: la cantidad que falló se informa al final.
      }
      onProgreso(++hechas, total);
    }
  };
  await Promise.all(Array.from({ length: SUBIDAS_A_LA_VEZ }, subirPendientes));

  const sinProducto = codigos.length - encontrados;
  return { subidas, fallidas: total - subidas + sinProducto };
}
