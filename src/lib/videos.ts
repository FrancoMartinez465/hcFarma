import type { VideoPublicado } from '../types/database';

export interface VideoReconocido {
  red: 'instagram' | 'tiktok' | 'drive';
  /** Enlace limpio, sin los parámetros que agregan las apps al compartir. */
  enlace: string;
  /** Dirección del reproductor oficial del sitio. */
  reproductor: string;
}

/** Video guardado en Supabase. */
export interface VideoPropio {
  red: 'propio';
  archivo: string;
  portada: string | null;
}

export type VideoReproducible = VideoReconocido | VideoPropio;

/** Reconoce el enlace de un reel o publicación de Instagram, de un video de TikTok o de un archivo de Drive. */
export function reconocerVideo(texto: string): VideoReconocido | null {
  let url: URL;
  try {
    url = new URL(texto.trim());
  } catch {
    return null;
  }
  const sitio = url.hostname.toLowerCase().replace(/^(www|m)\./, '');

  if (sitio === 'instagram.com') {
    const codigo = url.pathname.match(/^\/(?:[\w.]+\/)?(?:p|reel|reels|tv)\/([\w-]{5,})\/?$/)?.[1];
    if (!codigo) return null;
    const enlace = `https://www.instagram.com/p/${codigo}/`;
    return { red: 'instagram', enlace, reproductor: `${enlace}embed/` };
  }

  if (sitio === 'tiktok.com') {
    const [, usuario, id] = url.pathname.match(/^\/(@[\w.-]+)\/video\/(\d+)\/?$/) ?? [];
    if (!id) return null;
    return {
      red: 'tiktok',
      enlace: `https://www.tiktok.com/${usuario}/video/${id}`,
      reproductor: `https://www.tiktok.com/player/v1/${id}?autoplay=1&rel=0`,
    };
  }

  if (sitio === 'drive.google.com') {
    const id =
      url.pathname.match(/^\/file\/(?:u\/\d+\/)?d\/([\w-]{10,})(?:\/|$)/)?.[1] ??
      (url.pathname === '/open' ? url.searchParams.get('id')?.match(/^[\w-]{10,}$/)?.[0] : null);
    if (!id) return null;
    const archivo = `https://drive.google.com/file/d/${id}`;
    return { red: 'drive', enlace: `${archivo}/view`, reproductor: `${archivo}/preview` };
  }

  return null;
}

/** De dónde se reproduce un video publicado. */
export function videoDePublicado(fila: VideoPublicado): VideoReproducible | null {
  if (fila.archivo_url) {
    return { red: 'propio', archivo: fila.archivo_url, portada: fila.portada_url };
  }
  return reconocerVideo(fila.enlace ?? '');
}

export const NOMBRE_RED: Record<VideoReconocido['red'], string> = {
  instagram: 'Instagram',
  tiktok: 'TikTok',
  drive: 'Google Drive',
};
