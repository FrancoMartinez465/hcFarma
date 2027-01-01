export interface FranjaHoraria {
  day: string;
  ranges: [string, string][];
}

export interface Sucursal {
  id: string;
  nombre: string;
  slug: string;
  direccion: string;
  whatsapp: string;
  maps_link: string | null;
  email: string | null;
  horarios: string | null;
  horarios_json: FranjaHoraria[];
  activa: boolean;
}

export interface Categoria {
  id: string;
  nombre: string;
  slug: string;
  orden: number;
  activa: boolean;
}

export interface ProductoPublico {
  id: string;
  codigo: string;
  codigo_barras?: string | null;
  nombre: string;
  marca: string | null;
  descripcion: string | null;
  categoria_id: string | null;
  precio: number;
  precio_oferta: number | null;
  imagen_url: string | null;
  imagenes_urls?: string[] | null;
  requiere_receta: boolean;
  activo: boolean;
  updated_at: string;
}

export interface ProductoAdmin extends ProductoPublico {
  codigo_barras: string | null;
  created_at: string;
}

export interface SucursalProductoDetalle {
  sucursal_id: string;
  sucursal_nombre: string;
}

export interface ProductoDetalleRpc {
  id: string;
  nombre: string;
  marca: string | null;
  descripcion: string | null;
  precio: number;
  precio_oferta: number | null;
  requiere_receta: boolean;
  categoria_nombre: string | null;
  categoria_slug: string | null;
  fotos: string[] | null;
  sucursales: SucursalProductoDetalle[] | null;
}

export interface Promocion {
  id: string;
  titulo: string;
  subtitulo: string | null;
  imagen_url: string;
  imagenes_urls: string[] | null;
  fondo_url?: string | null;
  link_url: string | null;
  sucursal_ids: string[] | null;
  orden: number;
  activa: boolean;
}

export interface PerfilCliente {
  user_id: string;
  nombre: string;
  telefono: string | null;
  direccion_habitual: string | null;
  sucursal_preferida_id: string | null;
}

export interface PedidoResumen {
  id: string;
  sucursal_id: string;
  cliente_nombre: string;
  cliente_telefono: string;
  tipo_entrega: 'retiro' | 'envio' | string;
  direccion_envio: string | null;
  notas: string | null;
  total_estimado: number;
  estado: string;
  created_at: string;
}

export interface PedidoItemResumen {
  id: string;
  pedido_id: string;
  codigo_producto: string;
  nombre_producto: string;
  cantidad: number;
  precio_unitario: number;
}

export interface VideoPublicado {
  id: string;
  titulo: string;
  /** Archivo subido a Supabase. Si está vacío, el video viene de `enlace`. */
  archivo_url: string | null;
  enlace: string | null;
  portada_url: string | null;
  created_at: string;
}

export interface Resena {
  id: string;
  sucursal_id: string;
  /** Nombre y apellido del perfil, copiado por la base de datos. */
  nombre: string;
  /** Ruta de la foto de perfil en el bucket `avatars`. */
  avatar: string | null;
  puntuacion: number;
  comentario: string | null;
  /** Nombres de archivo en el bucket `resenas`. */
  fotos: string[];
  created_at: string;
}
