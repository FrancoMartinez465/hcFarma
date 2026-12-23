import { Bike, MessageCircle, ShoppingBag, Store } from 'lucide-react';

const BENEFICIOS = [
  { icono: Store, titulo: 'Retiro', detalle: 'En 3 sucursales' },
  { icono: Bike, titulo: 'Envíos', detalle: 'Córdoba Capital' },
  { icono: MessageCircle, titulo: 'WhatsApp', detalle: 'Sin pago online' },
  { icono: ShoppingBag, titulo: 'Hasta 2 u.', detalle: 'Por producto' },
];

/** Franja de íconos con las condiciones de compra. */
export function Beneficios() {
  return (
    <ul className="grid grid-cols-4 gap-1 px-2 md:gap-6 md:px-0">
      {BENEFICIOS.map(({ icono: Icono, titulo, detalle }) => (
        <li
          key={titulo}
          className="flex flex-col items-center text-center lg:flex-row lg:justify-center lg:gap-4 lg:text-left"
        >
          <Icono
            className="h-7 w-7 shrink-0 text-[#17243b] md:h-10 md:w-10"
            strokeWidth={1.5}
          />
          <span className="flex flex-col">
            <span className="mt-2 text-xs font-bold text-[#0F52BA] md:text-base lg:mt-0">
              {titulo}
            </span>
            <span className="mt-0.5 text-[11px] leading-tight text-slate-600 md:text-sm">
              {detalle}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
