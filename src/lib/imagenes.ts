const LADO_MAXIMO = 1000;

/** Afiches verticales o cuadrados: no entran en un banner apaisado sin recortarse. */
export function esImagenVertical({ naturalWidth, naturalHeight }: HTMLImageElement): boolean {
  return naturalWidth < naturalHeight * 1.3;
}

/** Achica la foto y la pasa a JPG, para ocupar menos espacio y cargar más rápido. */
export async function achicarFoto(
  origen: ImageBitmapSource,
  ladoMaximo = LADO_MAXIMO
): Promise<Blob> {
  const imagen = await createImageBitmap(origen);
  const escala = Math.min(1, ladoMaximo / Math.max(imagen.width, imagen.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(imagen.width * escala));
  canvas.height = Math.max(1, Math.round(imagen.height * escala));
  const contexto = canvas.getContext('2d');
  if (!contexto) throw new Error('No se pudo procesar la foto.');
  // El JPG no admite transparencia: sin este fondo quedaría negro.
  contexto.fillStyle = '#ffffff';
  contexto.fillRect(0, 0, canvas.width, canvas.height);
  contexto.drawImage(imagen, 0, 0, canvas.width, canvas.height);
  imagen.close();
  // toBlob espera a que el navegador esté libre y puede tardar un segundo por foto.
  const foto = await (await fetch(canvas.toDataURL('image/jpeg', 0.85))).blob();
  if (foto.type !== 'image/jpeg') throw new Error('No se pudo procesar la foto.');
  return foto;
}
