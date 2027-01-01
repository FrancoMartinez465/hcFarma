import { useState } from 'react';
import { AlertCircle, Minus, Plus, ShoppingBag } from 'lucide-react';
import { MAX_POR_PRODUCTO, useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import type { ProductoPublico } from '../types/database';

/** Botón para agregar al carrito; con el producto ya agregado, pasa a sumar y restar. */
export function AgregarAlCarrito({ producto }: { producto: ProductoPublico }) {
  const { items, addItem, updateQty } = useCart();
  const { user } = useAuth();
  const [aviso, setAviso] = useState<string | null>(null);

  const cantidadActual = items.find((i) => i.producto.id === producto.id)?.cantidad ?? 0;

  const handleAdd = () => {
    if (!user) {
      setAviso('Necesitás iniciar sesión para agregar productos al carrito.');
      setTimeout(() => setAviso(null), 2500);
      return;
    }

    const res = addItem(producto);
    if (!res.added && res.reason) {
      setAviso(res.reason);
      setTimeout(() => setAviso(null), 2200);
    }
  };

  return (
    <div>
      {cantidadActual === 0 ? (
        <button
          type="button"
          onClick={handleAdd}
          className="flex w-full items-center justify-center gap-2 min-h-11 rounded-lg bg-[#A3D14B] px-3 py-2 text-sm font-bold text-[#14233b] transition hover:bg-[#93c23c] active:bg-[#8fbd38]"
        >
          <ShoppingBag className="h-4 w-4" />
          <span className="text-sm font-bold md:text-base">
            Agregar<span className="sr-only"> al carrito</span>
          </span>
        </button>
      ) : (
        <div className="flex items-center justify-between rounded-lg border border-[#dce9c7] bg-[#f5f9ed] p-1">
          <button
            type="button"
            onClick={() => updateQty(producto.id, cantidadActual - 1)}
            aria-label="Restar unidad"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-slate-700 shadow-xs transition hover:bg-slate-100"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>

          <span className="text-base font-bold text-slate-900">
            {cantidadActual} / {MAX_POR_PRODUCTO}
          </span>

          <button
            type="button"
            onClick={handleAdd}
            disabled={cantidadActual >= MAX_POR_PRODUCTO}
            aria-label="Sumar unidad"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F52BA] text-white transition hover:bg-[#0B3F8E] disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {aviso && (
        <p
          role="status"
          className="mt-2 flex items-center justify-center gap-1.5 text-sm font-medium text-red-600"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          {aviso}
        </p>
      )}
    </div>
  );
}
