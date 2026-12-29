import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, FileCheck2, Image, MapPin, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { sucursalesConProducto } from '../lib/disponibilidad';
import { mensajeErrorEnEspanol } from '../lib/errorMessages';
import { formatearPesos } from '../lib/whatsapp';
import { BotonCompartir } from './BotonCompartir';
import type { ProductoDetalleRpc, ProductoPublico } from '../types/database';

interface ProductDetailModalProps {
  producto: ProductoPublico;
  nombreCategoria: string;
  nombreSucursal: string;
  onClose: () => void;
}

export function ProductDetailModal({
  producto,
  nombreCategoria,
  nombreSucursal,
  onClose,
}: ProductDetailModalProps) {
  const [indiceImagen, setIndiceImagen] = useState(0);
  const [detalle, setDetalle] = useState<ProductoDetalleRpc | null>(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(true);
  const [errorDetalle, setErrorDetalle] = useState<string | null>(null);
  const [intentoCarga, setIntentoCarga] = useState(0);

  useEffect(() => {
    let mounted = true;

    async function cargarDetalle() {
      try {
        const [{ data, error }, conProducto] = await Promise.all([
          supabase.rpc('get_producto_detalle', { p_id: producto.id }),
          sucursalesConProducto(producto.id),
        ]);
        if (error) {
          throw new Error(
            mensajeErrorEnEspanol(error, 'No se pudo cargar el detalle del producto.')
          );
        }

        const resultado = (data?.[0] ?? null) as ProductoDetalleRpc | null;
        if (!resultado) {
          throw new Error('No encontramos el detalle de este producto.');
        }
        if (mounted) {
          setDetalle({
            ...resultado,
            sucursales: (resultado.sucursales ?? []).filter((s) =>
              conProducto.includes(s.sucursal_id)
            ),
          });
        }
      } catch (error) {
        if (mounted) {
          setErrorDetalle(
            mensajeErrorEnEspanol(error, 'No se pudo cargar el detalle del producto.')
          );
        }
      } finally {
        if (mounted) setCargandoDetalle(false);
      }
    }

    void cargarDetalle();
    return () => {
      mounted = false;
    };
  }, [producto.id, intentoCarga]);

  const imagenes = useMemo(
    () =>
      Array.from(
        new Set(
          [producto.imagen_url, ...(detalle?.fotos ?? [])]
            .filter((url): url is string => Boolean(url))
            .slice(0, 3)
        )
      ),
    [producto.imagen_url, detalle?.fotos]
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

  const precio = detalle?.precio ?? producto.precio;
  const precioOferta = detalle ? detalle.precio_oferta : producto.precio_oferta;
  const descripcion = detalle ? detalle.descripcion : producto.descripcion;
  const requiereReceta = detalle?.requiere_receta ?? producto.requiere_receta;
  const sucursales = detalle?.sucursales ?? [];
  const tieneOferta =
    precioOferta !== null && precioOferta >= 0 && precioOferta < precio;
  const codigoVisible =
    producto.codigo.trim() && producto.codigo.trim() !== '-'
      ? producto.codigo.trim()
      : 'No informado';
  // Los productos cargados sin código interno usan el de barras en su lugar.
  const tituloCodigo =
    producto.codigo.trim() === producto.codigo_barras?.trim() ? 'Código de barras' : 'Código interno';
  const reintentarCarga = () => {
    setErrorDetalle(null);
    setCargandoDetalle(true);
    setIntentoCarga((actual) => actual + 1);
  };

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
            <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-2xl bg-white md:border md:border-slate-200">
              {imagenes.length > 0 ? (
                <img
                  src={imagenes[indiceImagen]}
                  alt={`${detalle?.nombre ?? producto.nombre}${imagenes.length > 1 ? `, foto ${indiceImagen + 1}` : ''}`}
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
              {detalle?.categoria_nombre ?? nombreCategoria}
            </p>
            {(detalle?.marca ?? producto.marca) && (
              <p className="mt-2 text-sm font-bold uppercase tracking-wide text-slate-500">
                {detalle?.marca ?? producto.marca}
              </p>
            )}
            <h2
              id="product-detail-title"
              className="mt-1 pr-10 text-2xl font-extrabold leading-tight text-[#17243b] sm:text-3xl"
            >
              {detalle?.nombre ?? producto.nombre}
            </h2>
            <p className="mt-2 inline-flex rounded-lg bg-slate-100 px-2.5 py-1 text-sm font-semibold text-slate-600">
              {tituloCodigo}: {codigoVisible}
            </p>

            <div className="mt-5">
              <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500">
                Descripción
              </h3>
              <p className="mt-1 whitespace-pre-line text-base leading-relaxed text-slate-600">
                {descripcion || 'Este producto todavía no tiene una descripción.'}
              </p>
            </div>
            {cargandoDetalle && (
              <p role="status" className="mt-3 text-sm text-slate-500">
                Cargando información de sucursales…
              </p>
            )}

            <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50 p-4">
              {tieneOferta && (
                <p className="text-sm font-semibold text-slate-400 line-through">
                  {formatearPesos(precio)}
                </p>
              )}
              <p className={`text-3xl font-extrabold text-[#17243b]`}>
                {formatearPesos(
                  tieneOferta ? precioOferta ?? precio : precio
                )}
              </p>
              {tieneOferta && (
                <span className="mt-1 inline-flex rounded-md bg-[#c8232c] px-2 py-1 text-xs font-bold text-white">
                  Precio de oferta
                </span>
              )}
            </div>

            <BotonCompartir producto={producto} variante="boton" className="mt-3" />

            <div className="mt-5 space-y-3">
              <section className="rounded-xl border border-slate-100 px-4 py-3">
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-500">
                  Disponible en
                </h3>
                {errorDetalle && (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-3">
                    <p role="alert" className="text-sm text-red-700">{errorDetalle}</p>
                    <button
                      type="button"
                      onClick={reintentarCarga}
                      className="mt-2 text-sm font-bold text-red-800 underline"
                    >
                      Intentar nuevamente
                    </button>
                  </div>
                )}
                {!cargandoDetalle && !errorDetalle && sucursales.length === 0 && (
                  <p className="text-sm text-slate-500">
                    No hay disponibilidad registrada en las sucursales.
                  </p>
                )}
                <div className="space-y-3">
                  {sucursales.map((sucursal) => {
                    const seleccionada = sucursal.sucursal_nombre === nombreSucursal;
                    return (
                      <div
                        key={sucursal.sucursal_id}
                        className={`flex items-center gap-3 rounded-lg p-3 ${
                          seleccionada ? 'bg-[#eaf2ff] text-[#0F52BA]' : 'bg-slate-50 text-slate-700'
                        }`}
                      >
                        <MapPin className="h-5 w-5 shrink-0" />
                        <p className="text-sm font-bold">{sucursal.sucursal_nombre}</p>
                      </div>
                    );
                  })}
                </div>
              </section>
              {requiereReceta && (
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
