import type { LucideIcon } from 'lucide-react';

export interface CirculoCategoria {
  id: string;
  label: string;
  icono: LucideIcon;
  activa: boolean;
  onSelect: () => void;
}

/** Accesos circulares a las secciones del catálogo. */
export function CategoryCircles({ circulos }: { circulos: CirculoCategoria[] }) {
  return (
    <section aria-label="Navegá por categorías">
      <h2 className="text-base font-bold text-[#17243b] md:text-xl">Navegá por categorías</h2>
      <div className="-mx-4 mt-3 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:mt-4 md:gap-2 md:px-1 lg:gap-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {circulos.map(({ id, label, icono: Icono, activa, onSelect }) => (
          <button
            key={id}
            type="button"
            onClick={onSelect}
            aria-pressed={activa}
            className="group flex w-[92px] shrink-0 cursor-pointer snap-start flex-col items-center gap-2 pt-1 md:w-28"
          >
            <span
              className={`flex h-[76px] w-[76px] items-center justify-center overflow-hidden rounded-full bg-[#e6ebf3] text-[#0F52BA] transition ${
                activa ? 'ring-2 ring-[#0F52BA] ring-offset-2' : 'group-hover:bg-[#d9e4f5]'
              }`}
            >
              <Icono className="h-7 w-7 md:h-8 md:w-8" strokeWidth={1.6} />
            </span>
            <span
              className={`text-center text-xs leading-tight md:text-sm ${
                activa ? 'font-bold text-[#0F52BA]' : 'font-medium text-slate-700'
              }`}
            >
              {label}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
