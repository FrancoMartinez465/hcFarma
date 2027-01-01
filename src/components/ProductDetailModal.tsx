import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, FileCheck2, Image, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { sucursalesConProducto } from '../lib/disponibilidad';
import { mensajeErrorEnEspanol } from '../lib/errorMessages';
import { formatearPesos } from '../lib/whatsapp';
import { AgregarAlCarrito } from './AgregarAlCarrito';
import { BotonCompartir } from './BotonCompartir';
import { FotoCentrada } from './FotoCentrada';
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
  const precioFinal = tieneOferta ? precioOferta ?? precio : precio;
  const porcentajeDescuento = tieneOferta ? Math.round((1 - precioFinal / precio) * 100) : 0;
  const nombre = detalle?.nombre ?? producto.nombre;
  const marca = detalle?.marca ?? producto.marca;
  const disponibleEnSucursal = sucursales.some((s) => s.sucursal_nombre === nombreSucursal);
  const codigo = producto.codigo.trim() === '-' ? '' : producto.codigo.trim();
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
          className="absolute right-4 top-4 z-10 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-600 shadow-sm transition hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="grid md:min-h-[34rem] md:grid-cols-2">
          {/* El panel de color ocupa todo el alto y la foto queda en el medio */}
          <div className="flex flex-col items-center justify-center gap-4 bg-gradient-to-br from-[#d6e6fd] via-[#eaf2ff] to-[#e6f3cb] px-5 py-6 sm:p-8">
            <div className="relative aspect-square w-full max-w-[17rem] overflow-hidden rounded-3xl bg-white shadow-[0_18px_45px_rgba(15,82,186,0.16)] sm:max-w-sm md:max-w-none">
              {imagenes.length > 0 ? (
                <FotoCentrada
                  url={imagenes[indiceImagen]}
                  alt={`${nombre}${imagenes.length > 1 ? `, foto ${indiceImagen + 1}` : ''}`}
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-400">
                  <Image className="h-14 w-14" />
                  <p className="text-sm font-semibold">Foto próximamente</p>
                </div>
              )}
              {tieneOferta && (
                <span className="absolute left-4 top-4 rounded-full bg-[#c8232c] px-3 py-1 text-sm font-extrabold text-white">
                  {porcentajeDescuento > 0 ? `${porcentajeDescuento}% OFF` : 'OFERTA'}
                </span>
              )}
              {imagenes.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => cambiarImagen(-1)}
                    aria-label="Foto anterior"
                    className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/95 text-slate-700 shadow-md transition hover:bg-white"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => cambiarImagen(1)}
                    aria-label="Foto siguiente"
                    className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/95 text-slate-700 shadow-md transition hover:bg-white"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>

            {imagenes.length > 1 && (
              <div className="flex justify-center gap-2">
                {imagenes.map((url, indice) => (
                  <button
                    key={url}
                    type="button"
                    onClick={() => setIndiceImagen(indice)}
                    aria-label={`Ver foto ${indice + 1}`}
                    aria-pressed={indiceImagen === indice}
                    className={`h-16 w-16 shrink-0 cursor-pointer overflow-hidden rounded-xl border-2 bg-white transition ${
                      indiceImagen === indice
                        ? 'border-[#0F52BA]'
                        : 'border-white hover:border-[#9dc0ee]'
                    }`}
                  >
                    <img src={url} alt="" className="h-full w-full object-contain p-1" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col justify-center px-5 py-6 sm:p-8">
            <p className="self-start rounded-full bg-[#eef6dc] px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-[#466309] md:mr-12">
              {detalle?.categoria_nombre ?? nombreCategoria}
            </p>
            <h2
              id="product-detail-title"
              className="mt-3 text-2xl font-extrabold leading-tight text-[#17243b] sm:text-3xl"
            >
              {nombre}
            </h2>
            {marca && <p className="mt-1 text-base font-semibold text-slate-500">{marca}</p>}

            <div className="mt-4">
              {tieneOferta && (
                <p className="text-base font-semibold text-slate-500 line-through">
                  {formatearPesos(precio)}
                </p>
              )}
              <p
                className={`text-4xl font-extrabold leading-tight ${
                  tieneOferta ? 'text-[#c8232c]' : 'text-[#0F52BA]'
                }`}
              >
                {formatearPesos(precioFinal)}
              </p>
            </div>

            {descripcion && (
              <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-slate-600">
                {descripcion}
              </p>
            )}

            {requiereReceta && (
              <div className="mt-4 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
                <FileCheck2 className="h-5 w-5 shrink-0" />
                Requiere receta o validación farmacéutica
              </div>
            )}

            <div className="mt-5 space-y-2.5">
              {cargandoDetalle ? (
                <div
                  role="status"
                  className="flex min-h-11 animate-pulse items-center justify-center rounded-lg bg-slate-100 text-sm text-slate-600"
                >
                  Consultando disponibilidad…
                </div>
              ) : errorDetalle ? null : disponibleEnSucursal ? (
                <AgregarAlCarrito producto={producto} />
              ) : (
                <p className="rounded-lg bg-slate-100 px-3 py-2.5 text-center text-sm font-medium text-slate-600">
                  Sin stock en {nombreSucursal}
                </p>
              )}
              <BotonCompartir producto={producto} variante="boton" />
            </div>

            {errorDetalle && (
              <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3">
                <p role="alert" className="text-sm text-red-700">{errorDetalle}</p>
                <button
                  type="button"
                  onClick={reintentarCarga}
                  className="mt-2 cursor-pointer text-sm font-bold text-red-800 underline"
                >
                  Intentar nuevamente
                </button>
              </div>
            )}

            {sucursales.length > 0 && (
              <section className="mt-6 border-t border-slate-200 pt-5">
                <h3 className="text-sm font-bold text-[#17243b]">Disponible en</h3>
                <ul className="mt-2.5 flex flex-wrap gap-2">
                  {sucursales.map((sucursal) => {
                    const seleccionada = sucursal.sucursal_nombre === nombreSucursal;
                    return (
                      <li
                        key={sucursal.sucursal_id}
                        className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold ${
                          seleccionada
                            ? 'border-[#0F52BA] bg-[#eaf2ff] text-[#0F52BA]'
                            : 'border-slate-200 text-slate-700'
                        }`}
                      >
                        <Check className="h-4 w-4 shrink-0 text-[#5d8310]" />
                        {sucursal.sucursal_nombre}
                        {seleccionada && <span className="sr-only"> (tu sucursal)</span>}
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            {codigo && (
              <p className="mt-5 text-xs text-slate-500">
                {tituloCodigo}: {codigo}
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
