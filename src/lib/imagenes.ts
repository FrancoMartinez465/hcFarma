/** Afiches verticales o cuadrados: no entran en un banner apaisado sin recortarse. */
export function esImagenVertical({ naturalWidth, naturalHeight }: HTMLImageElement): boolean {
  return naturalWidth < naturalHeight * 1.3;
}
