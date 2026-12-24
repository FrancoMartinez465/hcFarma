import { nombreCortoSucursal } from '../lib/sucursales';
import type { Sucursal } from '../types/database';

interface FiltroSucursalProps {
  sucursales: Sucursal[];
  /** Sucursal por la que se filtra, o null para ver todo el catálogo. */
  elegidaId: string | null;
  onElegir: (sucursalId: string | null) => void;
}

/** Muestra solo los productos disponibles en una sucursal. */
export function FiltroSucursal({ sucursales, elegidaId, onElegir }: FiltroSucursalProps) {
  const opciones = [
    { id: null, nombre: 'Todas' },
    ...sucursales.map(({ id, nombre, slug }) => ({
      id,
      nombre: nombreCortoSucursal(nombre, slug),
    })),
  ];

  return (
    <div
      role="group"
      aria-label="Filtrar por sucursal"
      className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 md:mx-0 md:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <span className="hidden shrink-0 text-sm font-medium text-slate-600 md:inline">Ver productos de:</span>
      {opciones.map(({ id, nombre }) => {
        const elegida = id === elegidaId;
        return (
          <button
            key={id ?? 'todas'}
            type="button"
            aria-pressed={elegida}
            onClick={() => onElegir(id)}
            className={`min-h-11 shrink-0 cursor-pointer rounded-full border px-4 transition md:min-h-10 ${
              elegida
                ? 'border-[#0F52BA] bg-[#0F52BA] text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:border-[#9dc0ee] hover:bg-[#f1f6fd]'
            }`}
          >
            <span className="text-sm font-semibold">{nombre}</span>
          </button>
        );
      })}
    </div>
  );
}
