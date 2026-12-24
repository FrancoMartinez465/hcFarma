import { getPrecioEfectivo } from '../context/CartContext';
import type { ProductoPublico } from '../types/database';
import { formatearPesos } from './whatsapp';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/**
 * En Vercel, /p/:id lo responde api/producto.js, que arma la tarjeta con foto y
 * precio para los chats y después manda a la persona a /?producto=:id.
 */
export function enlaceProducto(id: string): string {
  return `${window.location.origin}/p/${id}`;
}

const LISTA = new Intl.ListFormat('es', { type: 'conjunction' });

/** `formato` whatsapp usa *negrita* y ~tachado~, que en las otras redes se verían como símbolos. */
export function mensajeProducto(
  producto: ProductoPublico,
  sucursales: string[],
  formato: 'whatsapp' | 'simple' = 'simple'
): string {
  const precio = getPrecioEfectivo(producto);
  const descuento =
    precio < producto.precio ? Math.round((1 - precio / producto.precio) * 100) : 0;
  const enOferta = precio < producto.precio;
  const deWhatsApp = formato === 'whatsapp';

  const nombre = producto.nombre.trim();
  const vigente = formatearPesos(precio);
  const anterior = formatearPesos(producto.precio);
  const rebaja = descuento > 0 ? `${descuento}% OFF` : 'en oferta';

  let lineaPrecio = deWhatsApp ? `*${vigente}*` : vigente;
  if (enOferta) {
    lineaPrecio = deWhatsApp
      ? `~${anterior}~ *${vigente}* (${rebaja})`
      : `${vigente} (${rebaja}, antes ${anterior})`;
  }

  return [
    '¡Mirá lo que encontré en HC Farma!',
    '',
    deWhatsApp ? `*${nombre}*` : nombre,
    lineaPrecio,
    ...(sucursales.length > 0 ? [`Disponible en: ${LISTA.format(sucursales)}`] : []),
  ].join('\n');
}

/** Mensaje completo, con el enlace al final. */
export function mensajeConEnlace(
  producto: ProductoPublico,
  sucursales: string[],
  formato: 'whatsapp' | 'simple' = 'simple'
): string {
  return `${mensajeProducto(producto, sucursales, formato)}\n\nMiralo acá:\n${enlaceProducto(producto.id)}`;
}

export function enlacesParaCompartir(producto: ProductoPublico, sucursales: string[]) {
  const enlace = enlaceProducto(producto.id);
  return {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(mensajeConEnlace(producto, sucursales, 'whatsapp'))}`,
    // Facebook no acepta un texto armado: solo toma el enlace.
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(enlace)}`,
    x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(`${mensajeProducto(producto, sucursales)}\n`)}&url=${encodeURIComponent(enlace)}`,
  };
}

/** Id del producto si se entró desde un enlace compartido. */
export function leerProductoCompartido(): string | null {
  const { pathname, search } = window.location;
  const id =
    new URLSearchParams(search).get('producto') ?? pathname.match(/^\/p\/([^/]+)\/?$/)?.[1] ?? '';
  return UUID.test(id) ? id : null;
}

export function limpiarEnlaceCompartido() {
  window.history.replaceState(null, '', '/');
}
