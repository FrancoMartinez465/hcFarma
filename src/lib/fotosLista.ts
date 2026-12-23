import { OPS, type PDFPageProxy } from 'pdfjs-dist';
import { CFB } from 'xlsx';
import { achicarFoto } from './imagenes';
import type { RenglonPdf } from './importacion';

const TIPOS_DE_FOTO: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  bmp: 'image/bmp',
};

// ---------------------------------------------------------------- Excel

/** Un .xlsx es un ZIP: esto abre sus archivos internos por ruta. */
function abrirLibro(buffer: ArrayBuffer) {
  const zip = CFB.read(new Uint8Array(buffer), { type: 'array' });

  const leer = (ruta: string): Uint8Array<ArrayBuffer> | null => {
    const contenido = CFB.find(zip, `/${ruta}`)?.content;
    return contenido ? new Uint8Array(contenido) : null;
  };

  const leerXml = (ruta: string): Document | null => {
    const contenido = leer(ruta);
    return contenido
      ? new DOMParser().parseFromString(new TextDecoder().decode(contenido), 'text/xml')
      : null;
  };

  /** Archivos a los que apunta otro, según su id de relación. */
  const leerRelaciones = (ruta: string): Map<string, string> => {
    const corte = ruta.lastIndexOf('/') + 1;
    const carpeta = ruta.slice(0, corte);
    const xml = leerXml(`${carpeta}_rels/${ruta.slice(corte)}.rels`);
    return new Map(
      etiquetas(xml, 'Relationship')
        .filter((relacion) => relacion.getAttribute('TargetMode') !== 'External')
        .map((relacion) => {
          const destino = new URL(relacion.getAttribute('Target') ?? '', `http://x/${carpeta}`);
          return [relacion.getAttribute('Id') ?? '', decodeURIComponent(destino.pathname.slice(1))];
        })
    );
  };

  const leerFoto = (ruta: string | undefined): Blob | null => {
    const tipo = TIPOS_DE_FOTO[ruta?.split('.').pop()?.toLowerCase() ?? ''];
    const contenido = ruta && tipo ? leer(ruta) : null;
    return contenido ? new Blob([contenido], { type: tipo }) : null;
  };

  return { leerXml, leerRelaciones, leerFoto };
}

type Libro = ReturnType<typeof abrirLibro>;

function etiquetas(nodo: Document | Element | null | undefined, nombre: string): Element[] {
  return nodo ? Array.from(nodo.getElementsByTagNameNS('*', nombre)) : [];
}

/** Lee un atributo con prefijo, como r:id o r:embed, sin depender del prefijo usado. */
function atributo(elemento: Element | undefined, nombre: string): string {
  return (
    Array.from(elemento?.attributes ?? []).find((a) => a.name.includes(':') && a.localName === nombre)
      ?.value ?? ''
  );
}

function numeroDe(nodo: Element | undefined, nombre: string): number {
  return Number(etiquetas(nodo, nombre)[0]?.textContent ?? 0);
}

/** Fotos apoyadas sobre la hoja. */
function leerFotosFlotantes(libro: Libro, rutaHoja: string, hoja: Document) {
  const fotos = new Map<number, Blob>();
  const idDibujo = atributo(etiquetas(hoja, 'drawing')[0], 'id');
  const rutaDibujo = libro.leerRelaciones(rutaHoja).get(idDibujo);
  if (!rutaDibujo) return fotos;

  const EMU_POR_PUNTO = 12700;
  const altoComun =
    Number(etiquetas(hoja, 'sheetFormatPr')[0]?.getAttribute('defaultRowHeight')) || 15;
  const altos = new Map(
    etiquetas(hoja, 'row')
      .filter((fila) => fila.hasAttribute('ht'))
      .map((fila) => [Number(fila.getAttribute('r')) - 1, Number(fila.getAttribute('ht'))])
  );

  const relaciones = libro.leerRelaciones(rutaDibujo);
  const dibujo = libro.leerXml(rutaDibujo);
  const anclas = [...etiquetas(dibujo, 'twoCellAnchor'), ...etiquetas(dibujo, 'oneCellAnchor')];
  for (const ancla of anclas) {
    const foto = libro.leerFoto(relaciones.get(atributo(etiquetas(ancla, 'blip')[0], 'embed')));
    if (!foto) continue;

    const desde = etiquetas(ancla, 'from')[0];
    const hasta = etiquetas(ancla, 'to')[0];
    let fila = numeroDe(desde, 'row');
    // Si la foto empieza en la mitad de abajo de una fila y sigue, es de la siguiente.
    const altoFila = (altos.get(fila) ?? altoComun) * EMU_POR_PUNTO;
    const inicio = numeroDe(desde, 'rowOff');
    const altoFoto = Number(etiquetas(ancla, 'ext')[0]?.getAttribute('cy') ?? 0);
    const sigue = hasta ? numeroDe(hasta, 'row') > fila : inicio + altoFoto > altoFila;
    if (sigue && inicio > altoFila / 2) fila++;
    if (!fotos.has(fila)) fotos.set(fila, foto);
  }
  return fotos;
}

/** Fotos puestas con "Colocar en celda": Excel las guarda como un valor enriquecido. */
function leerFotosEnCeldas(libro: Libro, hoja: Document) {
  const fotos = new Map<number, Blob>();
  const celdas = etiquetas(hoja, 'c').filter((celda) => celda.hasAttribute('vm'));
  if (celdas.length === 0) return fotos;

  const metadatos = libro.leerXml('xl/metadata.xml');
  const enCelda = etiquetas(etiquetas(metadatos, 'valueMetadata')[0], 'rc');
  const futuros = etiquetas(metadatos, 'futureMetadata').find(
    (f) => f.getAttribute('name') === 'XLRICHVALUE'
  );
  const enriquecidos = etiquetas(futuros, 'rvb');
  const valores = etiquetas(libro.leerXml('xl/richData/rdrichvalue.xml'), 'rv');
  const rutaIndice = 'xl/richData/richValueRel.xml';
  const indice = etiquetas(libro.leerXml(rutaIndice), 'rel');
  const relaciones = libro.leerRelaciones(rutaIndice);

  for (const celda of celdas) {
    const registro = enCelda[Number(celda.getAttribute('vm')) - 1];
    const enriquecido = enriquecidos[Number(registro?.getAttribute('v'))];
    const valor = valores[Number(enriquecido?.getAttribute('i'))];
    const relacion = indice[numeroDe(valor, 'v')];
    const foto = valor ? libro.leerFoto(relaciones.get(atributo(relacion, 'id'))) : null;
    const fila = Number(celda.getAttribute('r')?.replace(/\D/g, '')) - 1;
    if (foto && !fotos.has(fila)) fotos.set(fila, foto);
  }
  return fotos;
}

/** Devuelve las fotos de la primera hoja de un .xlsx, según su fila (la primera es 0). */
export function leerFotosDeExcel(buffer: ArrayBuffer): Map<number, Blob> {
  const libro = abrirLibro(buffer);
  const rutaLibro = 'xl/workbook.xml';
  const primeraHoja = etiquetas(libro.leerXml(rutaLibro), 'sheet')[0];
  const rutaHoja = libro.leerRelaciones(rutaLibro).get(atributo(primeraHoja, 'id'));
  const hoja = rutaHoja ? libro.leerXml(rutaHoja) : null;
  if (!rutaHoja || !hoja) return new Map();
  return new Map([
    ...leerFotosFlotantes(libro, rutaHoja, hoja),
    ...leerFotosEnCeldas(libro, hoja),
  ]);
}

// ---------------------------------------------------------------- PDF

type Matriz = number[];

interface ImagenPdf {
  width: number;
  height: number;
  bitmap?: ImageBitmap;
  data?: Uint8Array | Uint8ClampedArray;
}

interface FotoPdf {
  imagen: ImagenPdf;
  abajo: number;
  arriba: number;
}

// Las imágenes más chicas suelen ser íconos o adornos.
const LADO_MINIMO = 24;

function multiplicar(a: Matriz, b: Matriz): Matriz {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ];
}

/** Recorre las instrucciones de dibujo de la página para saber dónde va cada imagen. */
async function ubicarFotosPdf(pagina: PDFPageProxy): Promise<FotoPdf[]> {
  const { fnArray, argsArray } = await pagina.getOperatorList();
  const fotos: FotoPdf[] = [];
  const guardadas: Matriz[] = [];
  let matriz: Matriz = [1, 0, 0, 1, 0, 0];

  for (let i = 0; i < fnArray.length; i++) {
    const args = argsArray[i];
    switch (fnArray[i]) {
      case OPS.save:
        guardadas.push(matriz);
        break;
      case OPS.paintFormXObjectBegin:
        guardadas.push(matriz);
        if (args[0]) matriz = multiplicar(matriz, Array.from(args[0] as ArrayLike<number>));
        break;
      case OPS.restore:
      case OPS.paintFormXObjectEnd:
        matriz = guardadas.pop() ?? matriz;
        break;
      case OPS.transform:
        matriz = multiplicar(matriz, Array.from(args as ArrayLike<number>));
        break;
      case OPS.paintImageXObject:
      case OPS.paintInlineImageXObject: {
        const imagen: ImagenPdf | null =
          typeof args[0] === 'string'
            ? await new Promise((resolve) => {
                const id = args[0] as string;
                const objetos = id.startsWith('g_') ? pagina.commonObjs : pagina.objs;
                objetos.get(id, resolve);
              })
            : args[0];
        if (!imagen || Math.min(imagen.width, imagen.height) < LADO_MINIMO) break;
        const [, b, , d, , y] = matriz;
        const bordes = [y, y + b, y + d, y + b + d];
        fotos.push({ imagen, abajo: Math.min(...bordes), arriba: Math.max(...bordes) });
        break;
      }
    }
  }
  return fotos;
}

function aImageData({ width, height, data }: ImagenPdf): ImageData | null {
  if (!data) return null;
  const pixeles = width * height;
  const rgba = new Uint8ClampedArray(pixeles * 4);
  if (data.length === pixeles * 4) {
    rgba.set(data);
  } else if (data.length === pixeles * 3) {
    for (let i = 0; i < pixeles; i++) {
      rgba.set(data.subarray(i * 3, i * 3 + 3), i * 4);
      rgba[i * 4 + 3] = 255;
    }
  } else {
    return null;
  }
  return new ImageData(rgba, width, height);
}

/** Devuelve la foto que acompaña a cada renglón de producto de una página de PDF. */
export async function leerFotosDePdf<R extends RenglonPdf>(
  pagina: PDFPageProxy,
  renglones: R[]
): Promise<Map<R, Blob>> {
  const TOLERANCIA = 4;
  const fotos = new Map<R, Blob>();

  for (const { imagen, abajo, arriba } of await ubicarFotosPdf(pagina)) {
    const centro = (abajo + arriba) / 2;
    const alLado = renglones
      .filter((r) => r.y >= abajo - TOLERANCIA && r.y <= arriba + TOLERANCIA)
      .sort((a, b) => Math.abs(a.y - centro) - Math.abs(b.y - centro));
    // Una imagen que abarca varios productos es un fondo o una marca de agua.
    if (alLado.length === 0 || alLado.length > 3 || fotos.has(alLado[0])) continue;
    const origen = imagen.bitmap ?? aImageData(imagen);
    if (origen) fotos.set(alLado[0], await achicarFoto(origen));
  }
  return fotos;
}
