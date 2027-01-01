import type { Resena } from '../types/database';
import { supabase } from './supabase';

export const MAXIMO_COMENTARIO = 600;
export const MAXIMO_FOTOS = 3;
const BUCKET = 'resenas';
const MAXIMO_RESENAS = 1000;
const COLUMNAS = 'id, sucursal_id, nombre, avatar, puntuacion, comentario, fotos, created_at';

export type OrdenResenas = 'recientes' | 'mejores' | 'peores';

export const ORDENES_RESENAS: { id: OrdenResenas; nombre: string }[] = [
  { id: 'recientes', nombre: 'Más recientes' },
  { id: 'mejores', nombre: 'Mejor puntuación' },
  { id: 'peores', nombre: 'Menor puntuación' },
];

export async function cargarResenas(): Promise<Resena[]> {
  const { data, error } = await supabase
    .from('resenas')
    .select(COLUMNAS)
    .order('created_at', { ascending: false })
    .limit(MAXIMO_RESENAS);
  if (error) throw error;
  return data as Resena[];
}

/** Ids de las reseñas que escribió el cliente. */
export async function cargarMisResenas(userId: string): Promise<string[]> {
  const { data, error } = await supabase.from('resenas').select('id').eq('user_id', userId);
  if (error) throw error;
  return (data as { id: string }[]).map(({ id }) => id);
}

export function urlAvatarResena(ruta: string): string {
  return supabase.storage.from('avatars').getPublicUrl(ruta).data.publicUrl;
}

export function urlFotoResena(archivo: string): string {
  return supabase.storage.from(BUCKET).getPublicUrl(archivo).data.publicUrl;
}

/** Sube la foto achicada, sin la ubicación ni los otros datos que guarda el celular. */
export async function subirFotoResena(foto: Blob): Promise<string> {
  const archivo = `${crypto.randomUUID()}.jpg`;
  // Caché de una hora, para que una foto eliminada no siga disponible mucho tiempo.
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(archivo, foto, { contentType: 'image/jpeg', cacheControl: '3600' });
  if (error) throw error;
  return archivo;
}

/** Si un archivo no se puede borrar solo queda ocupando lugar, así que no se avisa. */
export async function borrarFotosResena(archivos: string[]): Promise<void> {
  if (archivos.length === 0) return;
  await supabase.storage.from(BUCKET).remove(archivos).catch(() => undefined);
}

export async function guardarResena(
  existenteId: string | null,
  datos: { sucursalId: string; puntuacion: number; comentario: string; fotos: string[] }
): Promise<Resena> {
  const contenido = {
    puntuacion: datos.puntuacion,
    comentario: datos.comentario.trim() || null,
    fotos: datos.fotos,
  };
  const consulta = existenteId
    ? supabase.from('resenas').update(contenido).eq('id', existenteId)
    : supabase.from('resenas').insert({ ...contenido, sucursal_id: datos.sucursalId });
  const { data, error } = await consulta.select(COLUMNAS).single();
  if (error) throw error;
  return data as Resena;
}

export async function eliminarResena({ id, fotos }: Resena): Promise<void> {
  const { error } = await supabase.from('resenas').delete().eq('id', id);
  if (error) throw error;
  await borrarFotosResena(fotos);
}

export function promedioResenas(resenas: Pick<Resena, 'puntuacion'>[]): number {
  if (resenas.length === 0) return 0;
  return resenas.reduce((total, { puntuacion }) => total + puntuacion, 0) / resenas.length;
}

export function formatearPromedio(promedio: number): string {
  return promedio.toLocaleString('es-AR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

/** Filtra por cantidad de estrellas y ordena. Con la misma puntuación, va primero la más nueva. */
export function ordenarResenas(
  resenas: Resena[],
  orden: OrdenResenas,
  estrellas: number | null
): Resena[] {
  const sentido = { recientes: 0, mejores: -1, peores: 1 }[orden];
  return resenas
    .filter(({ puntuacion }) => estrellas === null || puntuacion === estrellas)
    .sort(
      (a, b) =>
        sentido * (a.puntuacion - b.puntuacion) || b.created_at.localeCompare(a.created_at)
    );
}

/** La página se puede abrir directo con /?ver=resenas. */
export function entroAResenas(): boolean {
  return new URLSearchParams(window.location.search).get('ver') === 'resenas';
}
