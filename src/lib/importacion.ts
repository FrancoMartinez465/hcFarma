import { normalizarTexto } from './texto';

export interface FilaImportacion {
  codigo: string;
  nombre: string;
  marca?: string;
  codigo_barras?: string;
  categoria?: string;
  precio: number;
}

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

export interface RenglonPdf {
  texto: string;
  /** Altura en la página, medida desde abajo. */
  y: number;
}

/** Reconstruye los renglones de una página de PDF según la posición de cada texto. */
export function agruparRenglonesPdf(fragmentos: FragmentoPdf[]): RenglonPdf[] {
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
    .map((r) => ({
      y: r.y,
      texto: r.partes
        .sort((a, b) => a.x - b.x)
        .map((p) => p.texto)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim(),
    }));
}

/** Lee un CSV en UTF-8 o, si no lo es, en la codificación que usa Excel en Windows. */
export function decodificarCsv(buffer: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder('windows-1252').decode(buffer);
  }
}

// Títulos de columna aceptados, en orden de preferencia y ya normalizados.
const COLUMNAS = {
  codigo: ['codigo', 'cod', 'sku', 'codigo interno'],
  nombre: ['nombre', 'producto', 'descripcion', 'articulo'],
  marca: ['marca', 'laboratorio'],
  codigoBarras: [
    'codigo barras',
    'codigo de barras',
    'codigo de barra',
    'cod barras',
    'cod de barras',
    'codigo ean',
    'cod ean',
    'ean',
    'ean13',
    'ean 13',
  ],
  categoria: ['categoria', 'rubro'],
  precio: ['precio', 'importe', 'valor', 'precio de venta', 'precio final'],
};

function buscarColumna(titulos: string[], aceptados: string[]): number {
  for (const aceptado of aceptados) {
    const indice = titulos.indexOf(aceptado);
    if (indice >= 0) return indice;
  }
  return -1;
}

export interface FilaDeHoja {
  producto: FilaImportacion;
  /** Posición dentro de la hoja recibida; la primera es 0. */
  indice: number;
}

/**
 * Lee los productos de una hoja. Los títulos pueden llevar mayúsculas o acentos y no
 * hace falta que estén en la primera fila. Alcanza con el código interno o el de barras:
 * las filas sin código interno quedan con `codigo` vacío, para completarlo después.
 * Devuelve null si falta el precio o si no hay ninguno de los dos códigos.
 */
export function leerFilasDeHoja(hoja: unknown[][]): FilaDeHoja[] | null {
  for (let i = 0; i < hoja.length; i++) {
    const titulos = Array.from(hoja[i], (celda) =>
      normalizarTexto(String(celda ?? '').replace(/_/g, ' '))
    );
    const codigo = buscarColumna(titulos, COLUMNAS.codigo);
    const precio = buscarColumna(titulos, COLUMNAS.precio);
    const codigoBarras = buscarColumna(titulos, COLUMNAS.codigoBarras);
    if ((codigo < 0 && codigoBarras < 0) || precio < 0) continue;

    const nombre = buscarColumna(titulos, COLUMNAS.nombre);
    const marca = buscarColumna(titulos, COLUMNAS.marca);
    const categoria = buscarColumna(titulos, COLUMNAS.categoria);
    const productos: FilaDeHoja[] = [];

    for (let indice = i + 1; indice < hoja.length; indice++) {
      const fila = hoja[indice];
      const texto = (columna: number) =>
        columna < 0 ? '' : String(fila[columna] ?? '').trim();
      const precioNum = parsearPrecio(fila[precio]);
      if ((!texto(codigo) && !texto(codigoBarras)) || precioNum === null) continue;
      productos.push({
        indice,
        producto: {
          codigo: texto(codigo),
          nombre: texto(nombre) || (texto(codigo) ? `Producto ${texto(codigo)}` : ''),
          marca: texto(marca) || undefined,
          codigo_barras: texto(codigoBarras) || undefined,
          categoria: texto(categoria) || undefined,
          precio: precioNum,
        },
      });
    }
    return productos;
  }
  return null;
}
