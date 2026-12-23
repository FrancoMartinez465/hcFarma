import type { LucideIcon } from 'lucide-react';

export interface CirculoCategoria {
  id: string;
  label: string;
  imagenUrl: string | null;
  icono: LucideIcon;
  activa: boolean;
  onSelect: () => void;
}

/** Accesos circulares a las secciones del catálogo. */
export function CategoryCircles({ circulos }: { circulos: CirculoCategoria[] }) {
  return (
    <section aria-label="Navegá por categorías">
      <h2 className="text-base font-bold text-[#17243b] md:text-2xl">Navegá por categorías</h2>
      <div className="-mx-4 mt-3 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:mt-5 md:justify-between md:px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {circulos.map(({ id, label, imagenUrl, icono: Icono, activa, onSelect }) => (
          <button
            key={id}
            type="button"
            onClick={onSelect}
            aria-pressed={activa}
            className="group flex w-[84px] shrink-0 cursor-pointer snap-start flex-col items-center gap-2 pt-1 md:w-28 md:gap-3 lg:w-36"
          >
            <span
              className={`flex h-[76px] w-[76px] md:h-28 md:w-28 lg:h-32 lg:w-32 items-center justify-center overflow-hidden rounded-full bg-[#e6ebf3] text-[#0F52BA] transition ${
                activa ? 'ring-2 ring-[#0F52BA] ring-offset-2' : 'group-hover:bg-[#d9e4f5]'
              }`}
            >
              {imagenUrl ? (
                <img
                  src={imagenUrl}
                  alt=""
                  loading="lazy"
                  className="h-full w-full object-contain p-2.5 mix-blend-multiply md:p-4"
                />
              ) : (
                <Icono className="h-7 w-7 md:h-10 md:w-10" strokeWidth={1.6} />
              )}
            </span>
            <span
              className={`text-center text-xs leading-tight md:text-base ${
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
