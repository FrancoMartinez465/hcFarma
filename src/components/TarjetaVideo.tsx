import { Play } from 'lucide-react';
import { NOMBRE_RED, type VideoReproducible } from '../lib/videos';
import { FondoMarca } from './FondoMarca';

interface TarjetaVideoProps {
  titulo: string;
  portadaUrl: string | null;
  red: VideoReproducible['red'];
}

/** Portada vertical de un video, con el botón de reproducir encima. */
export function TarjetaVideo({ titulo, portadaUrl, red }: TarjetaVideoProps) {
  return (
    <span className="relative block aspect-[9/14] w-full overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B3F8E] to-[#1f78d1] text-left">
      {!portadaUrl && <FondoMarca className="inset-0 h-full w-full" />}
      {portadaUrl && (
        <img
          src={portadaUrl}
          alt=""
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
      )}
      <span className="absolute inset-0 bg-gradient-to-t from-[#0b132b]/85 via-[#0b132b]/10 to-transparent" />
      <span className="absolute left-1/2 top-[42%] flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-[#0F52BA] shadow-lg transition group-hover:scale-110">
        <Play className="ml-0.5 h-5 w-5" fill="currentColor" />
      </span>
      <span className="absolute inset-x-0 bottom-0 p-3 text-white">
        <span className="line-clamp-2 text-sm font-bold leading-snug">{titulo}</span>
        {(red === 'instagram' || red === 'tiktok') && (
          <span className="mt-0.5 block text-xs text-white/85">{NOMBRE_RED[red]}</span>
        )}
      </span>
    </span>
  );
}
