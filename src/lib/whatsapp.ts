import type { CartItem } from '../context/CartContext';
import { getPrecioEfectivo } from '../context/CartContext';
import type { Sucursal } from '../types/database';

export interface DatosSolicitudWhatsApp {
  pedidoId: string;
  sucursal: Sucursal;
  clienteNombre: string;
  clienteTelefono: string;
  tipoEntrega: 'retiro' | 'envio';
  direccionEnvio?: string;
  notas?: string;
  items: CartItem[];
  totalEstimado: number;
}

export function formatearPesos(monto: number): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
  }).format(monto);
}

export function construirUrlWhatsApp(datos: DatosSolicitudWhatsApp): string {
  const telefonoLimpio = datos.sucursal.whatsapp.replace(/\D/g, '');

  const lineasItems = datos.items.map((item) => {
    const unitario = getPrecioEfectivo(item.producto);
    const subtotal = unitario * item.cantidad;
    const recetaTag = item.producto.requiere_receta ? ' [Con receta]' : '';
    return `• ${item.cantidad}x ${item.producto.nombre} (${item.producto.codigo})${recetaTag} — ${formatearPesos(subtotal)}`;
  });

  const entregaTexto =
    datos.tipoEntrega === 'envio'
      ? `Envío a domicilio (${datos.direccionEnvio || 'A coordinar'})`
      : 'Retiro en sucursal';

  const mensaje = [
    `Hola *${datos.sucursal.nombre}*! Quiero consultar/solicitar estos productos:`,
    ``,
    ` *Solicitud #:* ${datos.pedidoId.slice(0, 8)}`,
    ` *Cliente:* ${datos.clienteNombre} (${datos.clienteTelefono})`,
    ` *Modalidad:* ${entregaTexto}`,
    ``,
    `*Productos solicitados (máx. 2 u. c/u):*`,
    ...lineasItems,
    ``,
    `*Total estimado:* ${formatearPesos(datos.totalEstimado)}`,
    datos.notas ? ` *Notas:* ${datos.notas}` : null,
    ``,
    `_Nota: Solicitud sujeta a confirmación de stock, validación farmacéutica y coordinación de pago/facturación por este medio._`,
  ]
    .filter((linea): linea is string => linea !== null)
    .join('\n');

  return `https://wa.me/${telefonoLimpio}?text=${encodeURIComponent(mensaje)}`;
}