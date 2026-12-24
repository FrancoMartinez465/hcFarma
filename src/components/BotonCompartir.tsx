import { useState } from 'react';
import { Share2 } from 'lucide-react';
import type { ProductoPublico } from '../types/database';
import { CompartirProducto } from './CompartirProducto';

interface BotonCompartirProps {
  producto: ProductoPublico;
  variante: 'icono' | 'boton';
  className?: string;
}

export function BotonCompartir({ producto, variante, className = '' }: BotonCompartirProps) {
  const [abierto, setAbierto] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        aria-label={`Compartir ${producto.nombre}`}
        className={`flex cursor-pointer items-center justify-center text-[#0F52BA] transition ${
          variante === 'icono'
            ? 'h-10 w-10 rounded-full border border-slate-200 bg-white/95 shadow-sm hover:bg-[#eaf2ff]'
            : 'min-h-11 w-full gap-2 rounded-xl border border-[#9dc0ee] bg-white px-4 text-sm font-bold hover:bg-[#eaf2ff]'
        } ${className}`}
      >
        <Share2 className="h-4 w-4" />
        {variante === 'boton' && 'Compartir producto'}
      </button>
      {abierto && <CompartirProducto producto={producto} onClose={() => setAbierto(false)} />}
    </>
  );
}
