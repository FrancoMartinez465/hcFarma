import { useState } from 'react';
import { Minus, Plus, ShoppingBag, AlertCircle, FileCheck2, Eye } from 'lucide-react';
import { MAX_POR_PRODUCTO, getPrecioEfectivo, useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { formatearPesos } from '../lib/whatsapp';
import type { ProductoPublico } from '../types/database';
import { ProductDetailModal } from './ProductDetailModal';

interface ProductCardProps {
  producto: ProductoPublico;
  disponibleEnSucursal: boolean;
  nombreSucursal: string;
  nombreCategoria: string;
}

export function ProductCard({
  producto,
  disponibleEnSucursal,
  nombreSucursal,
  nombreCategoria,
}: ProductCardProps) {
  const { items, addItem, updateQty } = useCart();
  const { user } = useAuth();
  const [aviso, setAviso] = useState<string | null>(null);
  const [detalleAbierto, setDetalleAbierto] = useState(false);

  const enCarrito = items.find((i) => i.producto.id === producto.id);
  const cantidadActual = enCarrito?.cantidad ?? 0;

  const tieneOferta =
    producto.precio_oferta !== null &&
    producto.precio_oferta >= 0 &&
    producto.precio_oferta < producto.precio;

  const precioEfectivo = getPrecioEfectivo(producto);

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
    <>
      <article className="group flex h-full flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#b8d2f3] hover:shadow-lg sm:p-5">
      <div>
        {/* Imagen */}
        <div className="relative mb-4 flex aspect-[4/5] max-h-[220px] w-full items-center justify-center overflow-hidden rounded-xl bg-gradient-to-b from-[#f3f8ff] to-[#edf3fb] md:aspect-[9/16] md:max-h-[260px]">
          {producto.imagen_url ? (
            <img
              src={producto.imagen_url}
              alt={producto.nombre}
              className="h-full w-full object-contain p-2"
              loading="lazy"
            />
          ) : (
            <ShoppingBag className="h-10 w-10 text-slate-300" />
          )}

          {tieneOferta && (
            <span className="absolute left-3 top-3 rounded-lg bg-red-600 px-2.5 py-1 text-xs font-bold text-white shadow-sm">
              OFERTA
            </span>
          )}

          {producto.requiere_receta && (
            <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900">
              <FileCheck2 className="h-3.5 w-3.5" />
              Receta
            </span>
          )}
        </div>

        {/* Marca y nombre */}
        {producto.marca && (
          <p className="text-sm font-bold uppercase tracking-wide text-[#537510]">
            {producto.marca}
          </p>
        )}
        <h3 className="mt-1 line-clamp-2 text-[15px] font-bold leading-snug text-[#17243b] sm:text-lg">
          {producto.nombre}
        </h3>
        {producto.descripcion && (
          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-600">
            {producto.descripcion}
          </p>
        )}
        <button
          type="button"
          onClick={() => setDetalleAbierto(true)}
          aria-label={`Ver detalle de ${producto.nombre}`}
          className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#c5d8f3] bg-[#f7faff] px-3 py-2 text-sm font-bold text-[#0F52BA] transition hover:border-[#0F52BA] hover:bg-[#eaf2ff]"
        >
          <Eye className="h-4 w-4 shrink-0" />
          Ver detalle
        </button>
      </div>

      {/* Precio rebajado en rojo arriba + precio anterior tachado en gris */}
      <div className="mt-5 border-t border-slate-100 pt-4">
        {tieneOferta ? (
          <div className="mb-3">
            <div className="text-xl font-extrabold leading-tight text-red-600 sm:text-2xl">
              {formatearPesos(precioEfectivo)}
            </div>
            <div className="mt-0.5 text-sm font-medium text-gray-400 line-through">
              {formatearPesos(producto.precio)}
            </div>
          </div>
        ) : (
          <div className="mb-3">
            <div className="text-xl font-extrabold leading-tight text-slate-900 sm:text-2xl">
              {formatearPesos(producto.precio)}
            </div>
            <div className="mt-0.5 select-none text-sm text-transparent">-</div>
          </div>
        )}

        {/* Disponibilidad en sucursal y limite de 2 */}
        {!disponibleEnSucursal ? (
          <div className="rounded-lg bg-slate-100 px-3 py-2.5 text-center text-sm font-medium text-slate-600">
            Sin stock en {nombreSucursal}
          </div>
        ) : cantidadActual === 0 ? (
          <button
            type="button"
            onClick={handleAdd}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F52BA] px-3 py-2.5 text-base font-bold text-white transition hover:bg-[#0B3F8E]"
          >
            <Plus className="h-4 w-4" />
            Agregar al carrito
          </button>
        ) : (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between rounded-xl border border-[#dce9c7] bg-[#f5f9ed] px-2.5 py-2">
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
            <p className="text-xs text-center text-slate-500">
              Maximo {MAX_POR_PRODUCTO} unidades por producto
            </p>
          </div>
        )}

        {aviso && (
          <p className="mt-2 flex items-center justify-center gap-1.5 text-sm font-medium text-red-600">
            <AlertCircle className="h-3.5 w-3.5" />
            {aviso}
          </p>
        )}
      </div>
      </article>
      {detalleAbierto && (
        <ProductDetailModal
          producto={producto}
          nombreCategoria={nombreCategoria}
          nombreSucursal={nombreSucursal}
          onClose={() => setDetalleAbierto(false)}
        />
      )}
    </>
  );
}

