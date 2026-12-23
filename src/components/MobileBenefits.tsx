import { Bike, MessageCircle, ShoppingBag, Store } from 'lucide-react';

const BENEFICIOS = [
  { icono: Store, titulo: 'Retiro', detalle: 'En 3 sucursales' },
  { icono: Bike, titulo: 'Envíos', detalle: 'Córdoba Capital' },
  { icono: MessageCircle, titulo: 'WhatsApp', detalle: 'Sin pago online' },
  { icono: ShoppingBag, titulo: 'Hasta 2 u.', detalle: 'Por producto' },
];

/** Franja de íconos con las condiciones de compra. Solo se muestra en celulares. */
export function MobileBenefits() {
  return (
    <ul className="grid grid-cols-4 gap-1 px-2 md:hidden">
      {BENEFICIOS.map(({ icono: Icono, titulo, detalle }) => (
        <li key={titulo} className="flex flex-col items-center text-center">
          <Icono className="h-7 w-7 text-[#17243b]" strokeWidth={1.5} />
          <span className="mt-2 text-xs font-bold text-[#0F52BA]">{titulo}</span>
          <span className="mt-0.5 text-[11px] leading-tight text-slate-600">{detalle}</span>
        </li>
      ))}
    </ul>
  );
}
