interface FondoPromoProps {
  imagenUrl: string;
  /** La imagen se muestra desenfocada, para que el banner tome sus colores. */
  desenfocado: boolean;
  /** Fondo claro con texto oscuro, para fotos de productos sobre blanco. */
  claro?: boolean;
}

/** Fondo del banner a todo el ancho, con un degradé para que el texto se lea bien. */
export function FondoPromo({ imagenUrl, desenfocado, claro = false }: FondoPromoProps) {
  return (
    <div
      aria-hidden="true"
      className={`absolute inset-0 overflow-hidden ${claro ? 'bg-slate-100' : 'bg-neutral-700'}`}
    >
      <img
        src={imagenUrl}
        alt=""
        className={`absolute inset-0 h-full w-full object-cover ${
          desenfocado ? 'scale-150 blur-2xl saturate-150' : ''
        }`}
      />
      {/* Celeste suave: separa del resto de la página las fotos con fondo blanco */}
      {claro && <div className="absolute inset-0 bg-[#dfeafa] mix-blend-multiply" />}
      <div
        className={`absolute inset-0 bg-gradient-to-r ${
          claro
            ? 'from-white/60 via-white/50 to-white/20'
            : desenfocado
              ? 'from-black/50 via-black/40 to-transparent'
              : 'from-black/70 via-black/55 to-transparent'
        }`}
      />
    </div>
  );
}
