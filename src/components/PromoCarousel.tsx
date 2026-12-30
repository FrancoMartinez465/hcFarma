import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Tag } from 'lucide-react';
import { getPrecioEfectivo } from '../context/CartContext';
import { formatearPesos } from '../lib/whatsapp';
import { supabase } from '../lib/supabase';
import { esImagenVertical } from '../lib/imagenes';
import { FondoMarca } from './FondoMarca';
import { FondoPromo } from './FondoPromo';
import { PromoAmpliada } from './PromoAmpliada';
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
  fondoUrl: string | null;
  imagenesExtra: string[];
  linkUrl: string | null;
  etiqueta: string;
  precio?: string;
  precioAnterior?: string;
  esProducto: boolean;
}

const claseBoton =
  'mt-3 inline-flex min-h-11 w-fit cursor-pointer items-center rounded-lg bg-[#A3D14B] px-4 text-[#14233b] transition hover:bg-[#93c23c] md:mt-6 md:min-h-12 md:px-8';
// En el celular va abajo a la derecha, al lado de los puntos.
const claseBotonHorizontal = 'whitespace-nowrap max-md:absolute max-md:bottom-3 max-md:right-4 md:max-lg:px-3';
const claseTextoBoton = '[text-shadow:none] text-sm font-bold md:text-base';

export function PromoCarousel({ productosOferta, onVerOfertas }: PromoCarouselProps) {
  const [promos, setPromos] = useState<Promocion[]>([]);
  const [indice, setIndice] = useState(0);
  const [direccion, setDireccion] = useState<'siguiente' | 'anterior'>('siguiente');
  // Se sabe recién al cargar la imagen; hasta entonces no se muestra.
  const [verticales, setVerticales] = useState<Record<string, boolean>>({});
  const [ampliada, setAmpliada] = useState<PromoSlide | null>(null);
  const cerrarAmpliada = useCallback(() => setAmpliada(null), []);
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
      fondoUrl: promo.fondo_url ?? null,
      imagenesExtra: promo.imagenes_urls ?? [],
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
        fondoUrl: null,
        imagenesExtra: [],
        linkUrl: null,
        etiqueta: tieneRebaja ? 'Oferta' : 'Promo 2x1',
        precio: tieneRebaja ? formatearPesos(getPrecioEfectivo(producto)) : undefined,
        precioAnterior: tieneRebaja ? formatearPesos(producto.precio) : undefined,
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
        className="-mx-4 flex min-h-48 flex-col justify-center bg-gradient-to-r from-[#0B3F8E] to-[#4f93d8] px-6 py-8 text-white md:mx-0 md:min-h-80 md:rounded-2xl md:px-20"
      >
        <p className="text-lg font-semibold">Bienvenido a</p>
        <h2 className="text-3xl font-extrabold leading-tight md:text-5xl">HC Farma</h2>
        <p className="mt-2 max-w-[18rem] text-sm leading-relaxed text-blue-50 md:max-w-md md:text-lg">
          Armá tu pedido y coordinalo por WhatsApp con tu sucursal.
        </p>
      </section>
    );
  }

  const indiceActual = indice % slides.length;
  const actual = slides[indiceActual];
  // Las dos se ven completas: los afiches verticales, al costado del texto; las imágenes
  // horizontales, a todo el ancho en el celular y en dos tercios del banner en la computadora.
  const esPromoConImagen = !actual.esProducto && Boolean(actual.imagenUrl);
  const esAfiche = esPromoConImagen && verticales[actual.id] === true;
  const esHorizontal = esPromoConImagen && verticales[actual.id] === false;
  const fondoClaro = actual.esProducto && Boolean(actual.imagenUrl);
  const tituloLargo = actual.titulo.length > 32;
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
      className="relative isolate -mx-4 h-[calc(56.25vw+8.5rem)] touch-pan-y select-none overflow-hidden bg-[#e8f0fb] md:mx-0 md:h-[clamp(25rem,39vw,30rem)] md:rounded-2xl"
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
          <FondoPromo
            imagenUrl={actual.fondoUrl ?? actual.imagenUrl}
            desenfocado={!actual.fondoUrl}
            claro={fondoClaro}
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-[#0A2F9E] to-[#1F78CF]"
          >
            <FondoMarca className="right-0 top-0 h-full w-56 opacity-70" />
          </div>
        )}

        {actual.imagenUrl && actual.esProducto && (
          <div className="absolute inset-y-0 right-0 flex w-1/2 items-center justify-center py-4 pl-2 pr-3 md:w-[54%] md:py-6 md:pl-4 md:pr-20">
            <img
              src={actual.imagenUrl}
              alt={actual.titulo}
              className="h-full w-full object-contain mix-blend-multiply"
            />
          </div>
        )}

        {actual.imagenUrl && !actual.esProducto && (
          <img
            src={actual.imagenUrl}
            alt={actual.titulo}
            onLoad={(event) => {
              const vertical = esImagenVertical(event.currentTarget);
              setVerticales((previas) => ({ ...previas, [actual.id]: vertical }));
            }}
            onClick={() => setAmpliada(actual)}
            className={
              esAfiche
                ? 'absolute right-3 top-1/2 z-20 max-h-[92%] max-w-[50%] -translate-y-1/2 cursor-zoom-in rounded-xl shadow-2xl ring-2 ring-white/80 md:right-[27%] md:max-w-[42%] md:translate-x-1/2 md:rounded-2xl md:ring-4'
                : esHorizontal
                  ? 'absolute inset-x-0 top-0 z-10 h-[calc(100%-8.5rem)] w-full cursor-zoom-in object-contain md:left-auto md:right-0 md:h-full md:w-[69%] md:object-right'
                  : 'pointer-events-none absolute inset-0 h-full w-full opacity-0'
            }
          />
        )}

        {!actual.imagenUrl && (
          <div
            aria-hidden="true"
            className="absolute inset-y-0 right-0 flex w-[46%] items-center justify-center text-white/80"
          >
            <Tag className="h-20 w-20 md:h-32 md:w-32" strokeWidth={1.2} />
          </div>
        )}

        <div
          className={`flex flex-col ${
            esHorizontal
              ? 'absolute inset-x-0 bottom-0 h-[8.5rem] px-4 pt-3 md:inset-y-0 md:right-auto md:h-auto md:w-[31%] md:justify-center md:pb-14 md:pl-20 md:pr-2 md:pt-8 lg:pl-24 lg:pr-4'
              : 'relative z-10 h-full w-[47%] justify-center pb-10 pl-4 pt-4 md:w-[48%] md:pb-14 md:pl-24 md:pt-4 lg:pt-8'
          } ${
            fondoClaro
              ? 'text-[#14233b]'
              : 'text-white [text-shadow:0_1px_3px_rgb(0_0_0/0.45)]'
          }`}
        >
          <span
            className={`mb-2 w-fit ${esHorizontal ? 'hidden md:inline-flex' : 'inline-flex'} items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold md:mb-4 md:px-3.5 md:py-1.5 md:text-sm ${
              fondoClaro ? 'bg-[#0F52BA] text-white' : 'bg-white/20'
            }`}
          >
            <Tag className="h-4 w-4" />
            {actual.etiqueta}
          </span>
          <h2
            className={`shrink-0 text-xl font-extrabold leading-tight ${
              esHorizontal
                ? 'truncate md:line-clamp-4 md:whitespace-normal md:text-2xl lg:text-3xl'
                : tituloLargo ? 'line-clamp-3 md:line-clamp-2 md:text-2xl lg:text-3xl' : 'line-clamp-3 md:text-2xl lg:text-4xl xl:text-[2.75rem]'
            }`}
          >
            {actual.titulo}
          </h2>
          {actual.subtitulo && (
            <p
              className={`text-sm leading-snug md:mt-3 md:whitespace-normal md:text-lg md:leading-relaxed ${
                actual.esProducto
                  ? 'hidden lg:line-clamp-2'
                  : esHorizontal
                    ? 'mt-0.5 truncate md:line-clamp-2'
                    : 'mt-1.5 line-clamp-2'
              }`}
            >
              {actual.subtitulo}
            </p>
          )}
          {actual.precio && (
            <p className="mt-2 font-extrabold leading-none md:mt-4">
              {actual.precioAnterior && (
                <s className="mb-1 block text-base font-semibold opacity-70 md:text-xl">
                  <span className="sr-only">Antes: </span>
                  {actual.precioAnterior}
                </s>
              )}
              <span className="whitespace-nowrap text-[2rem] md:text-4xl lg:text-6xl">
                {actual.precio}
              </span>
            </p>
          )}
          {actual.linkUrl ? (
            <a href={actual.linkUrl} target="_blank" rel="noreferrer" className={`${claseBoton} ${esHorizontal ? claseBotonHorizontal : ''}`}>
              <span className={claseTextoBoton}>Ver promoción</span>
            </a>
          ) : esPromoConImagen ? (
            <button type="button" onClick={() => setAmpliada(actual)} className={`${claseBoton} ${esHorizontal ? claseBotonHorizontal : ''}`}>
              <span className={claseTextoBoton}>Ver promoción</span>
            </button>
          ) : onVerOfertas ? (
            <button type="button" onClick={onVerOfertas} className={`${claseBoton} ${esHorizontal ? claseBotonHorizontal : ''}`}>
              <span className={claseTextoBoton}>Ver ofertas</span>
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
          <div className="absolute bottom-4 left-4 z-20 flex items-center gap-2 md:bottom-7 md:left-24">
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
                  idx === indiceActual ? 'w-8' : 'w-2.5 opacity-55'
                } ${fondoClaro ? 'bg-[#14233b]' : 'bg-white'}`}
              />
            ))}
          </div>
        )}
      </>

      {ampliada?.imagenUrl &&
        createPortal(
          <PromoAmpliada
            titulo={ampliada.titulo}
            imagenes={[ampliada.imagenUrl, ...ampliada.imagenesExtra]}
            onCerrar={cerrarAmpliada}
          />,
          document.body
        )}
    </section>
  );
}
