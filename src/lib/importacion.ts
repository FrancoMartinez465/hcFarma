/**
 * Convierte un precio de una lista en número. Si Excel ya lo guardó como número
 * se usa tal cual; si es texto, acepta formatos como "$ 1.234,50" y "1234.50".
 * Devuelve null cuando está vacío o no se puede interpretar.
 */
export function parsearPrecio(valor: unknown): number | null {
  if (typeof valor === 'number') {
    return Number.isFinite(valor) && valor >= 0 ? valor : null;
  }

  const texto = String(valor ?? '').replace(/[$\s]/g, '');
  if (!/^\d[\d.,]*$/.test(texto)) return null;

  const ultimaComa = texto.lastIndexOf(',');
  const ultimoPunto = texto.lastIndexOf('.');
  let normalizado: string;

  if (ultimaComa >= 0 && ultimoPunto >= 0) {
    // El separador que aparece último es el decimal.
    normalizado =
      ultimaComa > ultimoPunto
        ? texto.replace(/\./g, '').replace(',', '.')
        : texto.replace(/,/g, '');
  } else if (ultimaComa >= 0) {
    normalizado = texto.replace(',', '.');
  } else {
    // "19.800" son miles; "1234.50" son decimales.
    normalizado = /^\d{1,3}(\.\d{3})+$/.test(texto) ? texto.replace(/\./g, '') : texto;
  }

  const numero = Number(normalizado);
  return Number.isFinite(numero) ? numero : null;
}

interface FragmentoPdf {
  str: string;
  transform: number[];
}

/** Reconstruye los renglones de una página de PDF según la posición de cada texto. */
export function agruparRenglonesPdf(fragmentos: FragmentoPdf[]): string[] {
  const TOLERANCIA_VERTICAL = 3;
  const renglones: { y: number; partes: { x: number; texto: string }[] }[] = [];

  for (const fragmento of fragmentos) {
    if (!fragmento.str.trim()) continue;
    const x = fragmento.transform[4];
    const y = fragmento.transform[5];
    const parte = { x, texto: fragmento.str };
    const renglon = renglones.find((r) => Math.abs(r.y - y) <= TOLERANCIA_VERTICAL);
    if (renglon) renglon.partes.push(parte);
    else renglones.push({ y, partes: [parte] });
  }

  return renglones
    .sort((a, b) => b.y - a.y)
    .map((r) =>
      r.partes
        .sort((a, b) => a.x - b.x)
        .map((p) => p.texto)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
    );
}

/** Lee un CSV en UTF-8 o, si no lo es, en la codificación que usa Excel en Windows. */
export function decodificarCsv(buffer: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder('windows-1252').decode(buffer);
  }
}
