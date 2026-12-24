import { useEffect } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { NOMBRE_RED, type VideoReproducible } from '../lib/videos';
import { ReproductorVideo } from './ReproductorVideo';

interface VideoAmpliadoProps {
  titulo: string;
  video: VideoReproducible;
  onCerrar: () => void;
}

const ANCHO: Record<VideoReproducible['red'], string> = {
  instagram: 'w-full max-w-[400px]',
  tiktok: 'w-full max-w-[min(400px,calc((100dvh-9rem)*9/16))]',
  drive: 'w-full max-w-[min(400px,calc((100dvh-9rem)*9/16))]',
  propio: 'w-fit min-w-[min(18rem,100%)] max-w-[min(720px,100%)]',
};

/** Abre un video sobre la página, con un acceso a la publicación original si es un enlace. */
export function VideoAmpliado({ titulo, video, onCerrar }: VideoAmpliadoProps) {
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
      <div className="flex min-h-full items-center justify-center">
        <div onClick={(event) => event.stopPropagation()} className={ANCHO[video.red]}>
          <div className="mb-3 flex items-center gap-3">
            <h2 className="line-clamp-2 w-0 min-w-0 flex-1 text-base font-bold text-white">
              {titulo}
            </h2>
            <button
              type="button"
              autoFocus
              onClick={onCerrar}
              aria-label="Cerrar video"
              className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white text-[#17243b] shadow-lg transition hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <ReproductorVideo video={video} titulo={titulo} autoPlay />
          {video.red !== 'propio' && (
            <a
              href={video.enlace}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 flex min-h-11 items-center justify-center gap-2 text-sm font-semibold text-white hover:underline"
            >
              Ver en {NOMBRE_RED[video.red]}
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
