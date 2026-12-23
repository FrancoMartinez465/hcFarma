/** "HC Farma Gandhi" se muestra como "Gandhi". */
export function nombreCortoSucursal(nombre: string, slug: string): string {
  const slugNormalizado = slug.toLowerCase();
  const nombreNormalizado = nombre.toLowerCase();

  if (slugNormalizado.includes('gandhi') || nombreNormalizado.includes('gandhi')) {
    return 'Gandhi';
  }
  if (
    slugNormalizado.includes('ruta-20') ||
    slugNormalizado.includes('ruta20') ||
    nombreNormalizado.includes('ruta 20')
  ) {
    return 'Ruta 20';
  }
  if (
    slugNormalizado.includes('san-martin') ||
    slugNormalizado.includes('sanmartin') ||
    nombreNormalizado.includes('san martin')
  ) {
    return 'San Martin';
  }

  return nombre.replace(/^hc\s*farma\s*/i, '').trim() || nombre;
}
