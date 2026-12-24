import { useEffect, useRef, useState } from 'react';
import type { VideoReconocido, VideoReproducible } from '../lib/videos';

const ALTO_INICIAL_INSTAGRAM = 640;

/** Reproduce un video subido a Supabase o el de un enlace. */
export function ReproductorVideo({
  video,
  titulo,
  autoPlay = false,
}: {
  video: VideoReproducible;
  titulo: string;
  autoPlay?: boolean;
}) {
  if (video.red !== 'propio') return <ReproductorRed video={video} titulo={titulo} />;
  return (
    <video
      src={video.archivo}
      poster={video.portada ?? undefined}
      aria-label={titulo}
      controls
      autoPlay={autoPlay}
      playsInline
      className="mx-auto block max-h-[min(680px,calc(100dvh-7rem))] max-w-full rounded-2xl bg-black"
    />
  );
}

/** Reproductor oficial de Instagram, TikTok o Drive: el video no ocupa espacio en Supabase. */
function ReproductorRed({ video, titulo }: { video: VideoReconocido; titulo: string }) {
  const marcoRef = useRef<HTMLIFrameElement>(null);
  const [alto, setAlto] = useState(ALTO_INICIAL_INSTAGRAM);

  // Instagram avisa cuánto mide la publicación, que cambia según el video.
  useEffect(() => {
    if (video.red !== 'instagram') return;
    const handleMensaje = (event: MessageEvent) => {
      if (
        event.origin !== 'https://www.instagram.com' ||
        event.source !== marcoRef.current?.contentWindow
      ) {
        return;
      }
      try {
        const mensaje = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        const medida = Number(mensaje?.details?.height);
        if (mensaje?.type === 'MEASURE' && medida > 0) setAlto(medida);
      } catch {
        // Otros mensajes de Instagram que no son medidas.
      }
    };
    window.addEventListener('message', handleMensaje);
    return () => window.removeEventListener('message', handleMensaje);
  }, [video.red]);

  return (
    <iframe
      ref={marcoRef}
      src={video.reproductor}
      title={titulo}
      allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
      allowFullScreen
      style={video.red === 'instagram' ? { height: alto } : undefined}
      className={`block w-full rounded-2xl border-0 ${
        video.red === 'instagram' ? 'bg-white' : 'aspect-[9/16] bg-black'
      }`}
    />
  );
}
