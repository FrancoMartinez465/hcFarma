import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Ellipsis, ShoppingBag, X } from 'lucide-react';
import { getPrecioEfectivo } from '../context/CartContext';
import { useSucursal } from '../context/SucursalContext';
import {
  enlaceProducto,
  enlacesParaCompartir,
  mensajeConEnlace,
  mensajeProducto,
} from '../lib/compartir';
import { sucursalesConProducto } from '../lib/disponibilidad';
import { nombreCortoSucursal } from '../lib/sucursales';
import { formatearPesos } from '../lib/whatsapp';
import type { ProductoPublico } from '../types/database';
import { IconoFacebook, IconoInstagram, IconoWhatsApp, IconoX } from './IconosRedes';

interface CompartirProductoProps {
  producto: ProductoPublico;
  onClose: () => void;
}

const OPCION =
  'flex min-h-11 cursor-pointer flex-col items-center gap-1.5 rounded-xl p-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100';
const CIRCULO = 'flex h-12 w-12 items-center justify-center rounded-full text-white';

export function CompartirProducto({ producto, onClose }: CompartirProductoProps) {
  const dialogoRef = useRef<HTMLDialogElement>(null);
  const campoRef = useRef<HTMLInputElement>(null);
  const [aviso, setAviso] = useState<'copiado' | 'instagram' | 'error' | null>(null);

  const { sucursales } = useSucursal();
  const [idsConProducto, setIdsConProducto] = useState<string[]>([]);

  const disponibleEn = sucursales
    .filter(({ id }) => idsConProducto.includes(id))
    .map(({ nombre, slug }) => nombreCortoSucursal(nombre, slug));
  const enlace = enlaceProducto(producto.id);
  const destinos = enlacesParaCompartir(producto, disponibleEn);
  const puedeUsarMenuDelCelular = typeof navigator.share === 'function';

  useEffect(() => {
    if (!dialogoRef.current?.open) dialogoRef.current?.showModal();
  }, []);

  useEffect(() => {
    let mounted = true;
    sucursalesConProducto(producto.id)
      .then((ids) => {
        if (mounted) setIdsConProducto(ids);
      })
      .catch(() => {
        // Sin este dato, el mensaje sale igual pero sin la línea de sucursales.
      });
    return () => {
      mounted = false;
    };
  }, [producto.id]);

  const copiarTexto = async (texto: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(texto);
      return true;
    } catch {
      // Sin https (por ejemplo, al probar por la IP de la red) no hay portapapeles:
      // se copia al menos el enlace, que está en el campo.
      campoRef.current?.select();
      return document.execCommand('copy');
    }
  };

  const copiar = async (destino: 'copiado' | 'instagram') => {
    // Instagram no recibe texto desde una web: se copia el mensaje entero para pegarlo.
    const texto = destino === 'instagram' ? mensajeConEnlace(producto, disponibleEn) : enlace;
    setAviso((await copiarTexto(texto)) ? destino : 'error');
  };

  const abrirMenuDelCelular = async () => {
    try {
      await navigator.share({
        title: producto.nombre,
        text: mensajeProducto(producto, disponibleEn),
        url: enlace,
      });
    } catch {
      // La persona cerró el menú sin elegir nada.
    }
  };

  return (
    <dialog
      ref={dialogoRef}
      aria-labelledby="compartir-titulo"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      // Así Escape y las flechas no llegan al detalle que puede estar abierto detrás
      onKeyDown={(event) => event.stopPropagation()}
      className="fixed inset-x-0 bottom-0 top-auto m-0 w-full max-w-none rounded-t-3xl bg-white p-0 text-[#17243b] shadow-2xl backdrop:bg-[#0b132b]/60 sm:inset-0 sm:m-auto sm:h-fit sm:max-w-md sm:rounded-3xl"
    >
      <div className="p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 id="compartir-titulo" className="text-lg font-extrabold">
            Compartir producto
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-slate-200 text-slate-600 transition hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex items-center gap-3 rounded-xl border border-slate-200 p-3">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center">
            {producto.imagen_url ? (
              <img src={producto.imagen_url} alt="" className="h-full w-full object-contain" />
            ) : (
              <ShoppingBag className="h-7 w-7 text-slate-300" />
            )}
          </div>
          <div className="min-w-0">
            <p className="line-clamp-2 text-sm font-semibold leading-snug">{producto.nombre}</p>
            <p className="mt-0.5 font-extrabold">{formatearPesos(getPrecioEfectivo(producto))}</p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-4 gap-1">
          <a href={destinos.whatsapp} target="_blank" rel="noreferrer" className={OPCION}>
            <span className={`${CIRCULO} bg-[#25D366]`}>
              <IconoWhatsApp className="h-6 w-6" />
            </span>
            WhatsApp
          </a>
          <a href={destinos.facebook} target="_blank" rel="noreferrer" className={OPCION}>
            <span className={`${CIRCULO} bg-[#0866FF]`}>
              <IconoFacebook className="h-6 w-6" />
            </span>
            Facebook
          </a>
          <button type="button" onClick={() => void copiar('instagram')} className={OPCION}>
            <span
              className={`${CIRCULO} bg-gradient-to-tr from-[#FEDA75] via-[#D62976] to-[#4F5BD5]`}
            >
              <IconoInstagram className="h-6 w-6" />
            </span>
            Instagram
          </button>
          <a href={destinos.x} target="_blank" rel="noreferrer" className={OPCION}>
            <span className={`${CIRCULO} bg-black`}>
              <IconoX className="h-5 w-5" />
            </span>
            X (Twitter)
          </a>
        </div>

        <div className="mt-4 flex gap-2">
          <input
            ref={campoRef}
            readOnly
            value={enlace}
            aria-label="Enlace del producto"
            onFocus={(event) => event.target.select()}
            className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-600"
          />
          <button
            type="button"
            onClick={() => void copiar('copiado')}
            className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-[#0F52BA] px-4 text-sm font-bold text-white transition hover:bg-[#0B3F8E]"
          >
            {aviso === 'copiado' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {aviso === 'copiado' ? 'Copiado' : 'Copiar'}
          </button>
        </div>

        <div role="status" className="text-sm font-medium text-slate-600">
          {aviso === 'instagram' && (
            <p className="mt-3 rounded-xl bg-[#f5f9ed] px-3 py-2">
              Mensaje copiado: pegalo en un chat. Para una historia, tocá Copiar y pegá el enlace en
              el sticker “Enlace”.{' '}
              <a
                href="https://www.instagram.com/"
                target="_blank"
                rel="noreferrer"
                className="font-bold text-[#0F52BA] underline"
              >
                Abrir Instagram
              </a>
            </p>
          )}
          {aviso === 'copiado' && <span className="sr-only">Enlace copiado</span>}
          {aviso === 'error' && (
            <p className="mt-3">No se pudo copiar. Mantené apretado el enlace para copiarlo.</p>
          )}
        </div>

        {puedeUsarMenuDelCelular && (
          <button
            type="button"
            onClick={() => void abrirMenuDelCelular()}
            className="mt-3 flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-bold text-[#0F52BA] transition hover:bg-slate-50"
          >
            <Ellipsis className="h-4 w-4" />
            Más opciones
          </button>
        )}
      </div>
    </dialog>
  );
}
