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

  if (slides.length === 0) {
    return (
      <section
        aria-label="Bienvenida"
        className="-mx-4 flex min-h-48 flex-col justify-center bg-gradient-to-r from-[#0B3F8E] to-[#4f93d8] px-6 py-8 text-white md:hidden"
      >
        <p className="text-lg font-semibold">Bienvenido a</p>
        <h2 className="text-3xl font-extrabold leading-tight">HC Farma</h2>
        <p className="mt-2 max-w-[18rem] text-sm leading-relaxed text-blue-50">
          Armá tu pedido y coordinalo por WhatsApp con tu sucursal.
        </p>
      </section>
    );
  }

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
      className="relative isolate -mx-4 min-h-[17.5rem] touch-pan-y select-none overflow-hidden bg-gradient-to-r from-[#0B3F8E] to-[#4f93d8] text-white md:mx-0 md:min-h-96 md:rounded-3xl md:bg-[#10213a] md:bg-none md:shadow-lg"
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
              ? 'absolute right-4 top-1/2 h-40 w-[34%] -translate-y-1/2 rounded-2xl bg-white object-contain p-2 md:inset-y-0 md:right-0 md:h-full md:w-[48%] md:translate-y-0 md:rounded-none md:bg-transparent md:p-10'
              : 'absolute inset-0 h-full w-full object-cover'
          }
        />
      ) : (
        <div aria-hidden="true" className="absolute inset-y-0 right-0 hidden w-[45%] items-center justify-center bg-[#1a3457] md:flex">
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
      <div
        className={`absolute inset-0 z-0 bg-gradient-to-r md:from-[#10213a] md:via-[#10213a]/95 md:to-[#10213a]/20 ${
          actual.esProducto ? '' : 'from-[#0B3F8E] via-[#0B3F8E]/80 to-[#0B3F8E]/10'
        }`}
      />
      <div className="relative z-10 flex min-h-[17.5rem] w-[62%] max-w-3xl flex-col justify-center pb-9 pl-5 pt-5 md:min-h-96 md:w-[88%] md:px-20 md:py-10">
        <span className="mb-2 inline-flex w-fit items-center gap-2 rounded-full bg-white/15 px-2.5 py-1 text-xs font-bold md:mb-4 md:px-3.5 md:py-2 md:text-sm uppercase tracking-wide text-white">
          <Tag className="h-4 w-4" />
          {actual.etiqueta}
        </span>
        <h2 className="line-clamp-3 max-w-2xl text-xl font-extrabold leading-tight md:line-clamp-none md:text-4xl">
          {actual.titulo}
        </h2>
        {actual.subtitulo && (
          <p
            className={`mt-1.5 line-clamp-2 max-w-xl text-sm leading-relaxed text-blue-50 md:mt-3 md:line-clamp-none md:text-lg md:text-slate-200 ${
              actual.esProducto ? 'max-md:hidden' : ''
            }`}
          >
            {actual.subtitulo}
          </p>
        )}
        {actual.precio && (
          <p className="mt-1.5 text-2xl font-extrabold text-white md:mt-3">
            {actual.precio}
          </p>
        )}
        {actual.linkUrl ? (
          <a
            href={actual.linkUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex min-h-11 w-fit items-center rounded-bl-2xl rounded-tr-2xl bg-white px-5 py-2 text-sm font-bold text-[#0B3F8E] transition hover:bg-slate-100 md:mt-5 md:min-h-12 md:rounded-xl md:py-3 md:text-base md:text-[#10213a]"
          >
            <span className="max-md:text-sm max-md:font-bold">Ver promoción</span>
          </a>
        ) : onVerOfertas ? (
          <button
            type="button"
            onClick={onVerOfertas}
            className="mt-3 inline-flex min-h-11 w-fit items-center rounded-bl-2xl rounded-tr-2xl bg-white px-5 py-2 text-sm font-bold text-[#0B3F8E] transition hover:bg-slate-100 md:mt-5 md:min-h-12 md:rounded-xl md:py-3 md:text-base md:text-[#10213a]"
          >
            <span className="max-md:text-sm max-md:font-bold">Ver ofertas</span>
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
