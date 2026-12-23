import { useEffect } from 'react';
import { X } from 'lucide-react';

interface PromoAmpliadaProps {
  titulo: string;
  imagenes: string[];
  onCerrar: () => void;
}

/** Muestra completa la imagen de una promoción, con sus fotos adicionales debajo. */
export function PromoAmpliada({ titulo, imagenes, onCerrar }: PromoAmpliadaProps) {
  useEffect(() => {
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleTecla = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCerrar();
    };
    window.addEventListener('keydown', handleTecla);
    return () => {
      document.body.style.overflow = overflowAnterior;
      window.removeEventListener('keydown', handleTecla);
    };
  }, [onCerrar]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={titulo}
      onClick={onCerrar}
      className="fixed inset-0 z-[70] overflow-y-auto overscroll-contain bg-[#0b132b]/80 p-4"
    >
      <button
        type="button"
        autoFocus
        onClick={onCerrar}
        aria-label="Cerrar promoción"
        className="fixed right-4 top-4 z-10 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-white text-[#17243b] shadow-lg transition hover:bg-slate-100"
      >
        <X className="h-5 w-5" />
      </button>
      <div className="flex min-h-full flex-col items-center justify-center gap-4">
        {imagenes.map((url, indice) => (
          <img
            key={url}
            src={url}
            alt={indice === 0 ? titulo : `${titulo}, foto ${indice + 1}`}
            onClick={(event) => event.stopPropagation()}
            className="max-h-[calc(100dvh-2rem)] max-w-full rounded-2xl object-contain"
          />
        ))}
      </div>
    </div>
  );
}
