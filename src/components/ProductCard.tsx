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
  const porcentajeDescuento = tieneOferta
    ? Math.round((1 - precioEfectivo / producto.precio) * 100)
    : 0;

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
      <article className="group flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-3 transition duration-200 md:rounded-2xl md:border-slate-200/90 md:p-5 md:shadow-sm md:hover:-translate-y-0.5 md:hover:border-[#b8d2f3] md:hover:shadow-lg">
      <div className="relative">
        {/* En celulares toda la parte superior de la tarjeta abre el detalle */}
        <button
          type="button"
          onClick={() => setDetalleAbierto(true)}
          aria-label={`Ver detalle de ${producto.nombre}`}
          className="absolute inset-0 z-10 rounded-lg md:hidden"
        />
        {/* Imagen */}
        <div className="relative mb-3 flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg md:mb-4 md:rounded-xl md:bg-gradient-to-b md:from-[#f3f8ff] md:to-[#edf3fb] md:aspect-[9/16] md:max-h-[260px]">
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
            <span className="absolute left-0 top-0 rounded-md bg-[#c8232c] px-2 py-1 text-xs font-bold text-white md:left-3 md:top-3 md:rounded-lg md:bg-red-600 md:px-2.5 md:shadow-sm">
              <span className="md:hidden">
                {porcentajeDescuento > 0 ? `${porcentajeDescuento}% OFF` : 'OFERTA'}
              </span>
              <span className="hidden md:inline">OFERTA</span>
            </span>
          )}

          {producto.requiere_receta && (
            <span className="absolute bottom-0 right-0 inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 md:bottom-auto md:right-3 md:top-3 md:rounded-lg md:px-2.5 py-1 text-xs font-semibold text-amber-900">
              <FileCheck2 className="h-3.5 w-3.5" />
              Receta
            </span>
          )}
        </div>

        {/* Marca y nombre */}
        <p className="truncate text-xs text-slate-500 md:hidden">
          {producto.marca || nombreCategoria}
        </p>
        {producto.marca && (
          <p className="hidden text-sm font-bold uppercase tracking-wide text-[#537510] md:block">
            {producto.marca}
          </p>
        )}
        <h3 className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug text-[#17243b] md:mt-1 md:text-lg md:font-bold">
          {producto.nombre}
        </h3>
        {producto.descripcion && (
          <p className="mt-1.5 hidden text-sm leading-relaxed text-slate-600 md:line-clamp-2">
            {producto.descripcion}
          </p>
        )}
        <button
          type="button"
          onClick={() => setDetalleAbierto(true)}
          aria-label={`Ver detalle de ${producto.nombre}`}
          className="mt-3 hidden min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#c5d8f3] bg-[#f7faff] px-3 py-2 text-sm font-bold text-[#0F52BA] transition hover:border-[#0F52BA] hover:bg-[#eaf2ff] md:inline-flex"
        >
          <Eye className="h-4 w-4 shrink-0" />
          Ver detalle
        </button>
      </div>

      {/* Precio rebajado en rojo arriba + precio anterior tachado en gris */}
      <div className="mt-2 border-slate-100 md:mt-5 md:border-t md:pt-4">
        {tieneOferta ? (
          <div className="mb-3 flex flex-col-reverse md:block">
            <div className="text-xl font-extrabold leading-tight text-[#17243b] md:text-2xl md:text-red-600">
              {formatearPesos(precioEfectivo)}
            </div>
            <div className="text-sm font-medium text-slate-500 line-through md:mt-0.5 md:text-gray-400">
              {formatearPesos(producto.precio)}
            </div>
          </div>
        ) : (
          <div className="mb-3">
            <div className="text-xl font-extrabold leading-tight text-[#17243b] md:text-2xl md:text-slate-900">
              {formatearPesos(producto.precio)}
            </div>
            <div className="mt-0.5 hidden select-none text-sm text-transparent md:block">-</div>
          </div>
        )}

        {/* Disponibilidad en sucursal y limite de 2 */}
        {!disponibleEnSucursal ? (
          <div className="rounded-lg bg-slate-100 px-2 py-2.5 text-center text-xs md:px-3 md:text-sm font-medium text-slate-600">
            Sin stock en {nombreSucursal}
          </div>
        ) : cantidadActual === 0 ? (
          <button
            type="button"
            onClick={handleAdd}
            className="flex w-full items-center justify-center gap-2 min-h-11 rounded-lg bg-[#A3D14B] px-3 py-2 text-sm font-bold text-[#14233b] transition active:bg-[#8fbd38] md:rounded-xl md:bg-[#0F52BA] md:py-2.5 md:text-base md:text-white md:hover:bg-[#0B3F8E]"
          >
            <ShoppingBag className="h-4 w-4 md:hidden" />
            <Plus className="hidden h-4 w-4 md:block" />
            <span className="max-md:text-sm max-md:font-bold">
              Agregar<span className="max-md:sr-only"> al carrito</span>
            </span>
          </button>
        ) : (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between rounded-lg border border-[#dce9c7] bg-[#f5f9ed] p-1 md:rounded-xl md:px-2.5 md:py-2">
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
            <p className="hidden text-center text-xs text-slate-500 md:block">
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

