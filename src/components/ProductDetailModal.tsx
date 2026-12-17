import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, FileCheck2, Image, MapPin, X } from 'lucide-react';
import { formatearPesos } from '../lib/whatsapp';
import type { ProductoPublico } from '../types/database';

interface ProductDetailModalProps {
  producto: ProductoPublico;
  nombreCategoria: string;
  nombreSucursal: string;
  disponibleEnSucursal: boolean;
  onClose: () => void;
}

export function ProductDetailModal({
  producto,
  nombreCategoria,
  nombreSucursal,
  disponibleEnSucursal,
  onClose,
}: ProductDetailModalProps) {
  const [indiceImagen, setIndiceImagen] = useState(0);
  const imagenes = useMemo(
    () =>
      Array.from(
        new Set(
          [producto.imagen_url, ...(producto.imagenes_urls ?? [])].filter(
            (url): url is string => Boolean(url)
          )
        )
      ),
    [producto.imagen_url, producto.imagenes_urls]
  );

  useEffect(() => {
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (imagenes.length > 1 && event.key === 'ArrowLeft') {
        setIndiceImagen((actual) => (actual - 1 + imagenes.length) % imagenes.length);
      }
      if (imagenes.length > 1 && event.key === 'ArrowRight') {
        setIndiceImagen((actual) => (actual + 1) % imagenes.length);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = overflowAnterior;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [imagenes.length, onClose]);

  const tieneOferta =
    producto.precio_oferta !== null &&
    producto.precio_oferta >= 0 &&
    producto.precio_oferta < producto.precio;

  const cambiarImagen = (direccion: -1 | 1) => {
    setIndiceImagen((actual) => (actual + direccion + imagenes.length) % imagenes.length);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#0b132b]/60 p-0 backdrop-blur-sm sm:items-center sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-detail-title"
        className="relative max-h-[92dvh] w-full max-w-5xl overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar detalle"
          className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-600 shadow-sm transition hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="grid md:grid-cols-2">
          <div className="p-4 sm:p-7">
            <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-2xl bg-[#f2f6fb]">
              {imagenes.length > 0 ? (
                <img
                  src={imagenes[indiceImagen]}
                  alt={`${producto.nombre}${imagenes.length > 1 ? `, foto ${indiceImagen + 1}` : ''}`}
                  className="h-full w-full object-contain"
                />
              ) : (
                <Image className="h-14 w-14 text-slate-300" />
              )}
              {imagenes.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => cambiarImagen(-1)}
                    aria-label="Foto anterior"
                    className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-slate-700 shadow-md transition hover:bg-white"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => cambiarImagen(1)}
                    aria-label="Foto siguiente"
                    className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-slate-700 shadow-md transition hover:bg-white"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                  <span className="absolute bottom-3 right-3 rounded-full bg-[#14233b]/80 px-3 py-1 text-xs font-bold text-white">
                    {indiceImagen + 1} / {imagenes.length}
                  </span>
                </>
              )}
            </div>

            {imagenes.length > 1 && (
              <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                {imagenes.map((url, indice) => (
                  <button
                    key={url}
                    type="button"
                    onClick={() => setIndiceImagen(indice)}
                    aria-label={`Ver foto ${indice + 1}`}
                    aria-pressed={indiceImagen === indice}
                    className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                      indiceImagen === indice
                        ? 'border-[#0F52BA]'
                        : 'border-transparent hover:border-slate-300'
                    }`}
                  >
                    <img src={url} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="px-5 pb-7 sm:px-7 sm:pb-8 md:py-8 md:pl-2 md:pr-8">
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#537510]">
              {nombreCategoria}
            </p>
            {producto.marca && (
              <p className="mt-2 text-sm font-bold uppercase tracking-wide text-slate-500">
                {producto.marca}
              </p>
            )}
            <h2
              id="product-detail-title"
              className="mt-1 pr-10 text-2xl font-extrabold leading-tight text-[#17243b] sm:text-3xl"
            >
              {producto.nombre}
            </h2>
            <p className="mt-2 text-sm text-slate-500">Código: {producto.codigo}</p>

            {producto.descripcion && (
              <p className="mt-5 whitespace-pre-line text-base leading-relaxed text-slate-600">
                {producto.descripcion}
              </p>
            )}

            <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50 p-4">
              {tieneOferta && (
                <p className="text-sm font-semibold text-slate-400 line-through">
                  {formatearPesos(producto.precio)}
                </p>
              )}
              <p className={`text-3xl font-extrabold ${tieneOferta ? 'text-red-600' : 'text-[#17243b]'}`}>
                {formatearPesos(
                  tieneOferta ? producto.precio_oferta ?? producto.precio : producto.precio
                )}
              </p>
              {tieneOferta && (
                <span className="mt-1 inline-flex rounded-full bg-red-100 px-2.5 py-1 text-xs font-bold text-red-700">
                  Precio de oferta
                </span>
              )}
            </div>

            <div className="mt-5 space-y-3">
              <div className="flex items-start gap-3 rounded-xl border border-slate-100 px-4 py-3">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#0F52BA]" />
                <div>
                  <p className="text-sm font-bold text-slate-800">{nombreSucursal}</p>
                  <p className={`text-sm ${disponibleEnSucursal ? 'text-emerald-700' : 'text-slate-500'}`}>
                    {disponibleEnSucursal
                      ? 'Disponible para consultar'
                      : 'Sin disponibilidad informada'}
                  </p>
                </div>
              </div>
              {producto.requiere_receta && (
                <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
                  <FileCheck2 className="h-5 w-5 shrink-0" />
                  Requiere receta o validación farmacéutica
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
