import { achicarFoto } from './imagenes';
import { supabase } from './supabase';

const BUCKET = 'videos';
const LADO_PORTADA = 720;
const SEGUNDO_PORTADA = 1;
const ESPERA_MAXIMA_MS = 15000;

export const TAMANO_MAXIMO_VIDEO = 20 * 1024 * 1024;

const EXTENSIONES: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
};

/**
 * Indica si el video usa HEVC, el formato habitual de los iPhone: muchos celulares y
 * navegadores no lo reproducen. El dato está en el bloque "moov" del MP4 o MOV.
 */
async function usaHevc(archivo: File): Promise<boolean> {
  let inicio = 0;
  while (inicio + 8 <= archivo.size) {
    const cabecera = new DataView(await archivo.slice(inicio, inicio + 16).arrayBuffer());
    const tipo = String.fromCharCode(...new Uint8Array(cabecera.buffer, 4, 4));
    let tamano = cabecera.getUint32(0);
    if (tamano === 1 && cabecera.byteLength === 16) tamano = Number(cabecera.getBigUint64(8));
    if (tamano === 0) tamano = archivo.size - inicio;
    if (tamano < 8) return false;
    if (tipo === 'moov') {
      const moov = new TextDecoder('latin1').decode(
        await archivo.slice(inicio, inicio + tamano).arrayBuffer()
      );
      return /hvc1|hev1/.test(moov);
    }
    inicio += tamano;
  }
  return false;
}

function esperar(video: HTMLVideoElement, evento: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const fallar = () => reject(new Error('No se pudo leer el video. Probá con un archivo MP4.'));
    const limite = window.setTimeout(fallar, ESPERA_MAXIMA_MS);
    video.addEventListener(
      evento,
      () => {
        window.clearTimeout(limite);
        resolve();
      },
      { once: true }
    );
    video.addEventListener(
      'error',
      () => {
        window.clearTimeout(limite);
        fallar();
      },
      { once: true }
    );
  });
}

export interface VideoPreparado {
  portada: Blob | null;
  esVertical: boolean;
}

/** Comprueba que el video se pueda publicar y arma la portada con uno de sus cuadros. */
export async function prepararVideo(archivo: File): Promise<VideoPreparado> {
  if (!EXTENSIONES[archivo.type]) {
    throw new Error('Subí un video en formato MP4, WebM o MOV.');
  }
  if (archivo.size > TAMANO_MAXIMO_VIDEO) {
    throw new Error(
      `El video pesa ${formatearMegas(archivo.size)} y el máximo es 20 MB. Recortalo, o mandátelo por WhatsApp y descargalo de ahí para que pese menos.`
    );
  }
  if (archivo.type !== 'video/webm' && (await usaHevc(archivo))) {
    throw new Error(
      'Este video está en formato HEVC y muchos clientes no lo podrían ver. Mandátelo por WhatsApp y descargalo de ahí, o convertilo a MP4 (H.264).'
    );
  }

  const video = document.createElement('video');
  const url = URL.createObjectURL(archivo);
  try {
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    const listo = esperar(video, 'loadeddata');
    video.src = url;
    await listo;
    if (!video.videoWidth) throw new Error('No se pudo leer la imagen del video.');

    const esVertical = video.videoHeight > video.videoWidth;
    try {
      const buscado = esperar(video, 'seeked');
      video.currentTime = Math.min(SEGUNDO_PORTADA, video.duration / 2 || 0);
      await buscado;
      return { portada: await achicarFoto(video, LADO_PORTADA), esVertical };
    } catch {
      // El video sirve igual: se publica con el fondo azul.
      return { portada: null, esVertical };
    }
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}

export function formatearMegas(bytes: number): string {
  return `${(bytes / 1024 / 1024).toLocaleString('es-AR', { maximumFractionDigits: 1 })} MB`;
}

/**
 * Sube un video o una portada y devuelve su dirección pública. Hace el mismo pedido que
 * supabase.storage.upload, que todavía no permite cancelar ni conocer el avance.
 */
export async function subirArchivoVideo(
  archivo: Blob,
  { signal, onAvance }: { signal: AbortSignal; onAvance?: (porcentaje: number) => void }
): Promise<string> {
  const ruta = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${EXTENSIONES[archivo.type] ?? 'jpg'}`;
  const { data: sesion } = await supabase.auth.getSession();
  signal.throwIfAborted();
  const clave = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
  const cuerpo = new FormData();
  // El archivo nunca cambia: si el cliente lo repite, no se vuelve a descargar.
  cuerpo.append('cacheControl', '31536000');
  cuerpo.append('', archivo);

  try {
    await new Promise<void>((resolve, reject) => {
      const pedido = new XMLHttpRequest();
      const cancelar = () => pedido.abort();
      signal.addEventListener('abort', cancelar, { once: true });
      pedido.upload.onprogress = ({ loaded, total }) => {
        if (total > 0) onAvance?.(Math.round((loaded / total) * 100));
      };
      pedido.onload = () => {
        if (pedido.status >= 200 && pedido.status < 300) return resolve();
        let mensaje = '';
        try {
          mensaje = JSON.parse(pedido.responseText).message;
        } catch {
          // La respuesta no trae detalle.
        }
        reject(new Error(mensaje));
      };
      pedido.onerror = () => reject(new Error('Failed to fetch'));
      pedido.onabort = () => reject(signal.reason);
      pedido.onloadend = () => signal.removeEventListener('abort', cancelar);
      pedido.open(
        'POST',
        `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/${BUCKET}/${ruta}`
      );
      pedido.setRequestHeader('Authorization', `Bearer ${sesion.session?.access_token ?? clave}`);
      pedido.setRequestHeader('apikey', clave);
      pedido.setRequestHeader('x-upsert', 'false');
      pedido.send(cuerpo);
    });
  } catch (error) {
    // Al cancelar justo al final, el archivo pudo haber llegado igual.
    if (signal.aborted) await supabase.storage.from(BUCKET).remove([ruta]);
    throw error;
  }
  return supabase.storage.from(BUCKET).getPublicUrl(ruta).data.publicUrl;
}

/** Borra los archivos para liberar espacio. Devuelve false si alguno no se pudo borrar. */
export async function borrarArchivosVideo(urls: (string | null)[]): Promise<boolean> {
  const rutas = urls.flatMap((url) => {
    const ruta = url?.split(`/object/public/${BUCKET}/`)[1];
    return ruta ? [ruta] : [];
  });
  if (rutas.length === 0) return true;
  const { data, error } = await supabase.storage.from(BUCKET).remove(rutas);
  return !error && data.length === rutas.length;
}
