import { useState } from 'react';
import { ShoppingBag, FileCheck2 } from 'lucide-react';
import { getPrecioEfectivo } from '../context/CartContext';
import { formatearPesos } from '../lib/whatsapp';
import type { ProductoPublico } from '../types/database';
import { AgregarAlCarrito } from './AgregarAlCarrito';
import { BotonCompartir } from './BotonCompartir';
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
  const [detalleAbierto, setDetalleAbierto] = useState(false);

  const tieneOferta =
    producto.precio_oferta !== null &&
    producto.precio_oferta >= 0 &&
    producto.precio_oferta < producto.precio;

  const precioEfectivo = getPrecioEfectivo(producto);
  const porcentajeDescuento = tieneOferta
    ? Math.round((1 - precioEfectivo / producto.precio) * 100)
    : 0;

  return (
    <>
      <article className="group flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-3 transition duration-200 hover:border-[#9dc0ee] hover:shadow-[0_10px_28px_rgba(15,82,186,0.12)] md:p-4">
      <div className="relative">
        {/* Toda la parte superior de la tarjeta abre el detalle */}
        <button
          type="button"
          onClick={() => setDetalleAbierto(true)}
          aria-label={`Ver detalle de ${producto.nombre}`}
          className="absolute inset-0 z-10 cursor-pointer rounded-lg"
        />
        <BotonCompartir producto={producto} variante="icono" className="absolute right-0 top-0 z-20" />
        {/* Imagen */}
        <div className="relative mb-3 flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg">
          {producto.imagen_url ? (
            <img
              src={producto.imagen_url}
              alt={producto.nombre}
              className="h-full w-full object-contain p-2 transition duration-300 group-hover:scale-105 motion-reduce:transform-none"
              loading="lazy"
            />
          ) : (
            <ShoppingBag className="h-10 w-10 text-slate-300" />
          )}

          {tieneOferta && (
            <span className="absolute left-0 top-0 rounded-md bg-[#c8232c] px-2 py-1 text-xs font-bold text-white">
              {porcentajeDescuento > 0 ? `${porcentajeDescuento}% OFF` : 'OFERTA'}
            </span>
          )}

          {producto.requiere_receta && (
            <span className="absolute bottom-0 right-0 inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-900">
              <FileCheck2 className="h-3.5 w-3.5" />
              Receta
            </span>
          )}
        </div>

        {/* Marca y nombre */}
        <p className="truncate text-xs text-slate-500 md:text-sm">
          {producto.marca || nombreCategoria}
        </p>
        <h3 className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug text-[#17243b] md:text-base">
          {producto.nombre}
        </h3>
      </div>

      {/* Precio anterior tachado arriba + precio vigente */}
      <div className="mt-2">
        {tieneOferta ? (
          <div className="mb-3 flex flex-col-reverse">
            <div className="text-xl font-extrabold leading-tight text-[#17243b] md:text-2xl">
              {formatearPesos(precioEfectivo)}
            </div>
            <div className="text-sm font-medium text-slate-500 line-through">
              {formatearPesos(producto.precio)}
            </div>
          </div>
        ) : (
          <div className="mb-3">
            <div className="text-xl font-extrabold leading-tight text-[#17243b] md:text-2xl">
              {formatearPesos(producto.precio)}
            </div>
          </div>
        )}

        {/* Disponibilidad en sucursal y limite de 2 */}
        {!disponibleEnSucursal ? (
          <div className="rounded-lg bg-slate-100 px-2 py-2.5 text-center text-xs md:px-3 md:text-sm font-medium text-slate-600">
            Sin stock en {nombreSucursal}
          </div>
        ) : (
          <AgregarAlCarrito producto={producto} />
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

