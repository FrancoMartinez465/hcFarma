import { supabase } from './supabase';
import type { PedidoItemResumen, PedidoResumen, PerfilCliente } from '../types/database';

export const PEDIDOS_POR_PAGINA = 25;
const FILAS_POR_CONSULTA = 1000;

export type Periodo = 'todo' | 'hoy' | '7dias' | '30dias';

export interface FiltrosPedidos {
  texto: string;
  sucursalId: string;
  periodo: Periodo;
  usuarioId: string | null;
}

export interface PedidoAdmin extends PedidoResumen {
  user_id: string | null;
  items: PedidoItemResumen[];
}

export interface UsuarioConPedidos {
  userId: string;
  nombre: string;
  telefono: string | null;
  cantidadPedidos: number;
  ultimoPedido: string | null;
}

function inicioDePeriodo(periodo: Periodo): string | null {
  if (periodo === 'todo') return null;
  const fecha = new Date();
  fecha.setHours(0, 0, 0, 0);
  if (periodo === '7dias') fecha.setDate(fecha.getDate() - 6);
  if (periodo === '30dias') fecha.setDate(fecha.getDate() - 29);
  return fecha.toISOString();
}

/** Arma la búsqueda por nombre, teléfono o número de pedido. */
export function condicionBusqueda(texto: string): string | null {
  // Los símbolos con significado especial en la consulta se cambian por un comodín.
  const limpio = texto
    .trim()
    .replace(/^#/, '')
    .replace(/[^\p{L}\p{N}\s@.+-]+/gu, '*');
  if (!/[\p{L}\p{N}]/u.test(limpio)) return null;

  const condiciones = [`cliente_nombre.ilike."*${limpio}*"`];

  const digitos = limpio.replace(/\D/g, '');
  if (/^[\d\s+-]+$/.test(limpio) && digitos) {
    // Encuentra "351 555-1234" aunque se escriba todo junto.
    const patron = digitos.length >= 6 ? digitos.split('').join('*') : digitos;
    condiciones.push(`cliente_telefono.ilike."*${patron}*"`);
  }

  if (/^[0-9a-f]{4,8}$/i.test(limpio)) {
    // El número que ve el cliente son los primeros 8 caracteres del id.
    const desde = limpio.toLowerCase().padEnd(8, '0');
    const hasta = limpio.toLowerCase().padEnd(8, 'f');
    condiciones.push(
      `and(id.gte.${desde}-0000-0000-0000-000000000000,id.lte.${hasta}-ffff-ffff-ffff-ffffffffffff)`
    );
  }

  return condiciones.join(',');
}

/** Trae una página de pedidos de todos los usuarios, del más nuevo al más viejo. */
export async function buscarPedidos(
  filtros: FiltrosPedidos,
  desde: number
): Promise<{ pedidos: PedidoAdmin[]; total: number }> {
  let consulta = supabase.from('pedidos').select('*', { count: 'exact' });
  if (filtros.usuarioId) consulta = consulta.eq('user_id', filtros.usuarioId);
  if (filtros.sucursalId) consulta = consulta.eq('sucursal_id', filtros.sucursalId);
  const inicio = inicioDePeriodo(filtros.periodo);
  if (inicio) consulta = consulta.gte('created_at', inicio);
  const busqueda = condicionBusqueda(filtros.texto);
  if (busqueda) consulta = consulta.or(busqueda);

  const { data, count, error } = await consulta
    .order('created_at', { ascending: false })
    .order('id')
    .range(desde, desde + PEDIDOS_POR_PAGINA - 1);
  if (error) throw error;

  const filas = (data as Omit<PedidoAdmin, 'items'>[] | null) ?? [];
  if (filas.length === 0) return { pedidos: [], total: count ?? 0 };

  const { data: items, error: errorItems } = await supabase
    .from('pedido_items')
    .select('*')
    .in(
      'pedido_id',
      filas.map((pedido) => pedido.id)
    );
  if (errorItems) throw errorItems;

  const itemsPorPedido = new Map<string, PedidoItemResumen[]>();
  for (const item of (items as PedidoItemResumen[] | null) ?? []) {
    itemsPorPedido.set(item.pedido_id, [...(itemsPorPedido.get(item.pedido_id) ?? []), item]);
  }

  return {
    pedidos: filas.map((pedido) => ({ ...pedido, items: itemsPorPedido.get(pedido.id) ?? [] })),
    total: count ?? filas.length,
  };
}

/** Supabase devuelve hasta 1000 filas por consulta: se piden de a tandas. */
async function traerTodas<T>(
  tabla: 'perfiles' | 'pedidos',
  columnas: string,
  orden: string
): Promise<T[]> {
  const filas: T[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from(tabla)
      .select(columnas)
      .order(orden)
      .range(filas.length, filas.length + FILAS_POR_CONSULTA - 1);
    if (error) throw error;
    const tanda = (data as T[] | null) ?? [];
    filas.push(...tanda);
    if (tanda.length < FILAS_POR_CONSULTA) return filas;
  }
}

/** Todos los clientes con perfil o con algún pedido, y cuántos pedidos hizo cada uno. */
export async function cargarUsuariosConPedidos(): Promise<UsuarioConPedidos[]> {
  const [perfiles, pedidos] = await Promise.all([
    traerTodas<Pick<PerfilCliente, 'user_id' | 'nombre' | 'telefono'>>(
      'perfiles',
      'user_id, nombre, telefono',
      'user_id'
    ),
    traerTodas<
      Pick<PedidoAdmin, 'user_id' | 'cliente_nombre' | 'cliente_telefono' | 'created_at'>
    >('pedidos', 'id, user_id, cliente_nombre, cliente_telefono, created_at', 'id'),
  ]);

  const usuarios = new Map<string, UsuarioConPedidos>();
  for (const perfil of perfiles) {
    usuarios.set(perfil.user_id, {
      userId: perfil.user_id,
      nombre: perfil.nombre?.trim() || 'Sin nombre',
      telefono: perfil.telefono?.trim() || null,
      cantidadPedidos: 0,
      ultimoPedido: null,
    });
  }

  for (const pedido of pedidos) {
    if (!pedido.user_id) continue;
    const usuario = usuarios.get(pedido.user_id) ?? {
      userId: pedido.user_id,
      nombre: pedido.cliente_nombre?.trim() || 'Sin nombre',
      telefono: null,
      cantidadPedidos: 0,
      ultimoPedido: null,
    };
    usuario.cantidadPedidos += 1;
    usuario.telefono ??= pedido.cliente_telefono?.trim() || null;
    if (!usuario.ultimoPedido || pedido.created_at > usuario.ultimoPedido) {
      usuario.ultimoPedido = pedido.created_at;
    }
    usuarios.set(pedido.user_id, usuario);
  }

  return [...usuarios.values()].sort(
    (a, b) =>
      (b.ultimoPedido ?? '').localeCompare(a.ultimoPedido ?? '') ||
      a.nombre.localeCompare(b.nombre, 'es')
  );
}
