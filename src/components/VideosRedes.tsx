import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from '../lib/supabase';
import { videoDePublicado, type VideoReproducible } from '../lib/videos';
import type { VideoPublicado } from '../types/database';
import { TarjetaVideo } from './TarjetaVideo';
import { VideoAmpliado } from './VideoAmpliado';

const MAXIMO_VIDEOS = 12;

type VideoListo = VideoPublicado & { video: VideoReproducible };

/** Videos de la farmacia, subidos o de sus redes. Si no hay ninguno cargado, no se muestra nada. */
export function VideosRedes() {
  const [videos, setVideos] = useState<VideoListo[]>([]);
  const [abierto, setAbierto] = useState<VideoListo | null>(null);
  const cerrar = useCallback(() => setAbierto(null), []);

  useEffect(() => {
    let mounted = true;
    supabase
      .from('videos')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(MAXIMO_VIDEOS)
      .then(({ data }) => {
        if (!mounted) return;
        setVideos(
          ((data ?? []) as VideoPublicado[]).flatMap((fila) => {
            const video = videoDePublicado(fila);
            return video ? [{ ...fila, video }] : [];
          })
        );
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (videos.length === 0) return null;

  return (
    <section aria-label="Nuestros videos">
      <h2 className="text-base font-bold text-[#17243b] md:text-xl">Nuestros videos</h2>
      <ul className="-mx-4 mt-3 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:mt-4 md:scroll-px-0 md:gap-4 md:px-0 [scrollbar-width:thin]">
        {videos.map((fila) => (
          <li key={fila.id} className="w-36 shrink-0 snap-start md:w-44">
            <button
              type="button"
              onClick={() => setAbierto(fila)}
              aria-label={`Ver video: ${fila.titulo}`}
              className="group block w-full cursor-pointer rounded-2xl"
            >
              <TarjetaVideo
                titulo={fila.titulo}
                portadaUrl={fila.portada_url}
                red={fila.video.red}
              />
            </button>
          </li>
        ))}
      </ul>
      {abierto &&
        createPortal(
          <VideoAmpliado titulo={abierto.titulo} video={abierto.video} onCerrar={cerrar} />,
          document.body
        )}
    </section>
  );
}
