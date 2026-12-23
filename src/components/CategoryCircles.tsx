import type { LucideIcon } from 'lucide-react';

export interface CirculoCategoria {
  id: string;
  label: string;
  imagenUrl: string | null;
  icono: LucideIcon;
  activa: boolean;
  onSelect: () => void;
}

/** Accesos circulares a las secciones del catálogo. Solo se muestra en celulares. */
export function CategoryCircles({ circulos }: { circulos: CirculoCategoria[] }) {
  return (
    <section aria-label="Navegá por categorías" className="md:hidden">
      <h2 className="text-base font-bold text-[#17243b]">Navegá por categorías</h2>
      <div className="-mx-4 mt-3 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {circulos.map(({ id, label, imagenUrl, icono: Icono, activa, onSelect }) => (
          <button
            key={id}
            type="button"
            onClick={onSelect}
            aria-pressed={activa}
            className="flex w-[84px] shrink-0 snap-start flex-col items-center gap-2 pt-1"
          >
            <span
              className={`flex h-[76px] w-[76px] items-center justify-center overflow-hidden rounded-full bg-[#e6ebf3] text-[#0F52BA] transition ${
                activa ? 'ring-2 ring-[#0F52BA] ring-offset-2' : ''
              }`}
            >
              {imagenUrl ? (
                <img
                  src={imagenUrl}
                  alt=""
                  loading="lazy"
                  className="h-full w-full object-contain p-2.5 mix-blend-multiply"
                />
              ) : (
                <Icono className="h-7 w-7" strokeWidth={1.6} />
              )}
            </span>
            <span
              className={`text-center text-xs leading-tight ${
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
