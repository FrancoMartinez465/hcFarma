import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Tag } from 'lucide-react';
import { getPrecioEfectivo } from '../context/CartContext';
import { formatearPesos } from '../lib/whatsapp';
import { supabase } from '../lib/supabase';
import type { ProductoPublico, Promocion } from '../types/database';

interface PromoCarouselProps {
  productosOferta: ProductoPublico[];
  onVerOfertas?: () => void;
}

interface PromoSlide {
  id: string;
  titulo: string;
  subtitulo: string | null;
  imagenUrl: string | null;
  linkUrl: string | null;
  etiqueta: string;
  precio?: string;
  esProducto: boolean;
}

export function PromoCarousel({ productosOferta, onVerOfertas }: PromoCarouselProps) {
  const [promos, setPromos] = useState<Promocion[]>([]);
  const [indice, setIndice] = useState(0);
  const [direccion, setDireccion] = useState<'siguiente' | 'anterior'>('siguiente');
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    let mounted = true;
    supabase
      .from('promociones')
      .select('*')
      .eq('activa', true)
      .order('orden', { ascending: true })
      .then(({ data }) => {
        if (mounted && data) setPromos(data as Promocion[]);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const slides = useMemo<PromoSlide[]>(() => {
    const slidesPromociones = promos.map((promo) => ({
      id: `promo-${promo.id}`,
      titulo: promo.titulo,
      subtitulo: promo.subtitulo,
      imagenUrl: promo.imagen_url,
      linkUrl: promo.link_url,
      etiqueta: 'Promoción',
      esProducto: false,
    }));

    const slidesProductos = productosOferta.slice(0, 5).map((producto) => {
      const tieneRebaja =
        producto.precio_oferta !== null &&
        producto.precio_oferta >= 0 &&
        producto.precio_oferta < producto.precio;
      return {
        id: `producto-${producto.id}`,
        titulo: producto.nombre,
        subtitulo: producto.descripcion,
        imagenUrl: producto.imagen_url,
        linkUrl: null,
        etiqueta: tieneRebaja ? 'Oferta' : 'Promo 2x1',
        precio: tieneRebaja ? formatearPesos(getPrecioEfectivo(producto)) : undefined,
        esProducto: true,
      };
    });

    return [...slidesPromociones, ...slidesProductos];
  }, [promos, productosOferta]);

  useEffect(() => {
    if (slides.length < 2) return;

    const timerId = window.setInterval(() => {
      setDireccion('siguiente');
      setIndice((prev) => (prev + 1) % slides.length);
    }, 15_000);

    return () => window.clearInterval(timerId);
  }, [slides.length]);

  if (slides.length === 0) return null;

  const indiceActual = indice % slides.length;
  const actual = slides[indiceActual];
  const anterior = () => {
    setDireccion('anterior');
    setIndice((prev) => (prev - 1 + slides.length) % slides.length);
  };
  const siguiente = () => {
    setDireccion('siguiente');
    setIndice((prev) => (prev + 1) % slides.length);
  };
  const empezarDeslizamiento = (event: React.TouchEvent<HTMLElement>) => {
    const touch = event.touches[0];
    if (!touch) return;
    touchStart.current = { x: touch.clientX, y: touch.clientY };
  };
  const terminarDeslizamiento = (event: React.TouchEvent<HTMLElement>) => {
    const inicio = touchStart.current;
    const touch = event.changedTouches[0];
    touchStart.current = null;
    if (!inicio || !touch || slides.length < 2) return;
    const distancia = inicio.x - touch.clientX;
    const distanciaVertical = inicio.y - touch.clientY;
    if (Math.abs(distancia) < 48 || Math.abs(distancia) < Math.abs(distanciaVertical)) return;
    if (distancia > 0) siguiente();
    else anterior();
  };

  return (
    <section
      aria-label="Ofertas y promociones"
      onTouchStart={empezarDeslizamiento}
      onTouchEnd={terminarDeslizamiento}
      onTouchCancel={() => {
        touchStart.current = null;
      }}
      className="relative isolate min-h-72 touch-pan-y select-none overflow-hidden rounded-3xl bg-[#10213a] text-white shadow-lg sm:min-h-96"
    >
      <div
        key={actual.id}
        className={`absolute inset-0 motion-reduce:animate-none ${
          direccion === 'siguiente'
            ? 'animate-[promo-in-right_420ms_ease-out]'
            : 'animate-[promo-in-left_420ms_ease-out]'
        }`}
      >
      {actual.imagenUrl ? (
        <img
          src={actual.imagenUrl}
          alt={actual.titulo}
          className={
            actual.esProducto
              ? 'absolute inset-y-0 right-0 h-full w-[62%] object-contain p-6 sm:w-[48%] sm:p-10'
              : 'absolute inset-0 h-full w-full object-cover'
          }
        />
      ) : (
        <div aria-hidden="true" className="absolute inset-y-0 right-0 flex w-[55%] items-center justify-center bg-[#1a3457] sm:w-[45%]">
          <div className="relative flex h-48 w-36 rotate-3 flex-col items-center rounded-2xl border border-white/60 bg-white p-3 text-center text-[#173354] shadow-2xl sm:h-60 sm:w-44">
            <div className="w-full rounded-lg bg-[#0F52BA] py-2 text-sm font-black text-white">
              HC FARMA
            </div>
            <div className="my-auto flex h-24 w-20 items-center justify-center rounded-xl border-2 border-[#cbdcf1] bg-[#f3f7fd]">
              <Tag className="h-10 w-10 text-[#0F52BA]" />
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#5c791b]">
              Oferta destacada
            </span>
          </div>
        </div>
      )}
      <div className="absolute inset-0 z-0 bg-gradient-to-r from-[#10213a] via-[#10213a]/95 to-[#10213a]/20" />
      <div className="relative z-10 flex min-h-72 w-[88%] max-w-3xl flex-col justify-center py-10 pl-16 pr-2 sm:min-h-96 sm:px-20">
        <span className="mb-4 inline-flex w-fit items-center gap-2 rounded-full bg-white/15 px-3.5 py-2 text-sm font-bold uppercase tracking-wide text-white">
          <Tag className="h-4 w-4" />
          {actual.etiqueta}
        </span>
        <h2 className="max-w-2xl text-2xl font-extrabold leading-tight sm:text-4xl">
          {actual.titulo}
        </h2>
        {actual.subtitulo && (
          <p className="mt-3 max-w-xl text-base leading-relaxed text-slate-200 sm:text-lg">
            {actual.subtitulo}
          </p>
        )}
        {actual.precio && (
          <p className="mt-3 text-xl font-extrabold text-white sm:text-2xl">
            {actual.precio}
          </p>
        )}
        {actual.linkUrl ? (
          <a
            href={actual.linkUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-5 inline-flex min-h-12 w-fit items-center rounded-xl bg-white px-5 py-3 text-base font-bold text-[#10213a] transition hover:bg-slate-100"
          >
            Ver promoción
          </a>
        ) : onVerOfertas ? (
          <button
            type="button"
            onClick={onVerOfertas}
            className="mt-5 inline-flex min-h-12 w-fit items-center rounded-xl bg-white px-5 py-3 text-base font-bold text-[#10213a] transition hover:bg-slate-100"
          >
            Ver ofertas
          </button>
        ) : null}
      </div>
      </div>

      <>
        <button
          type="button"
          onClick={anterior}
          disabled={slides.length < 2}
          aria-label="Promoción anterior"
          className="absolute left-3 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-[#10213a] shadow-md transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50 sm:flex sm:left-5 sm:h-12 sm:w-12"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
        <button
          type="button"
          onClick={siguiente}
          disabled={slides.length < 2}
          aria-label="Siguiente promoción"
          className="absolute right-3 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-[#10213a] shadow-md transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50 sm:flex sm:right-5 sm:h-12 sm:w-12"
        >
          <ChevronRight className="h-6 w-6" />
        </button>

        {slides.length > 1 && (
          <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2">
            {slides.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                onClick={() => {
                  setDireccion(idx >= indiceActual ? 'siguiente' : 'anterior');
                  setIndice(idx);
                }}
                aria-label={`Ir a promoción ${idx + 1}`}
                aria-current={idx === indiceActual ? 'true' : undefined}
                className={`h-2.5 rounded-full transition-all ${
                  idx === indiceActual ? 'w-8 bg-white' : 'w-2.5 bg-white/55'
                }`}
              />
            ))}
          </div>
        )}
      </>
    </section>
  );
}
