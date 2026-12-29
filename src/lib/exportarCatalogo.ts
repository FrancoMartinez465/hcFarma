import * as XLSX from 'xlsx';
import type { ProductoBorrador } from './catalogoBorrador';

const ENCABEZADO_XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const RELACIONES = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PAQUETE = 'http://schemas.openxmlformats.org/package/2006/relationships';
const DIBUJO = 'http://schemas.openxmlformats.org/drawingml/2006';
const EMU_POR_PUNTO = 12700;
const ALTO_FILA = 60;
const LADO_FOTO = 52;
const TITULOS = ['Código de barras', 'Nombre', 'Precio', 'Marca', 'Rubro', 'Foto'];

interface FotoEnFila {
  fila: number;
  contenido: Uint8Array;
  ancho: number;
  alto: number;
}

function anclaDeFoto({ fila, ancho, alto }: FotoEnFila, numero: number): string {
  const escala = (LADO_FOTO / Math.max(ancho, alto)) * EMU_POR_PUNTO;
  const margen = ((ALTO_FILA - LADO_FOTO) / 2) * EMU_POR_PUNTO;
  const tamano = `cx="${Math.round(ancho * escala)}" cy="${Math.round(alto * escala)}"`;
  return (
    `<xdr:oneCellAnchor><xdr:from><xdr:col>${TITULOS.indexOf('Foto')}</xdr:col><xdr:colOff>${margen}</xdr:colOff>` +
    `<xdr:row>${fila}</xdr:row><xdr:rowOff>${margen}</xdr:rowOff></xdr:from><xdr:ext ${tamano}/>` +
    `<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${numero + 1}" name="Foto ${numero}"/><xdr:cNvPicPr/></xdr:nvPicPr>` +
    `<xdr:blipFill><a:blip r:embed="rId${numero}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>` +
    `<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${tamano}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr>` +
    `</xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`
  );
}

/** Suma las fotos al .xlsx, que es un ZIP: la librería de planillas no sabe escribirlas. */
function agregarFotos(libro: ArrayBuffer, fotos: FotoEnFila[]): ArrayBuffer {
  const { CFB } = XLSX;
  const zip = CFB.read(new Uint8Array(libro), { type: 'array' });
  const escribir = (ruta: string, contenido: string | Uint8Array) => {
    const datos = typeof contenido === 'string' ? new TextEncoder().encode(contenido) : contenido;
    CFB.utils.cfb_add(zip, `/${ruta}`, datos);
  };
  const cambiar = (ruta: string, buscado: string, nuevo: string) => {
    const texto = new TextDecoder().decode(new Uint8Array(CFB.find(zip, `/${ruta}`)!.content));
    escribir(ruta, texto.replace(buscado, `${nuevo}${buscado}`));
  };

  fotos.forEach((foto, i) => escribir(`xl/media/foto${i + 1}.jpg`, foto.contenido));
  escribir(
    'xl/drawings/drawing1.xml',
    `${ENCABEZADO_XML}<xdr:wsDr xmlns:xdr="${DIBUJO}/spreadsheetDrawing" xmlns:a="${DIBUJO}/main" xmlns:r="${RELACIONES}">` +
      `${fotos.map((foto, i) => anclaDeFoto(foto, i + 1)).join('')}</xdr:wsDr>`
  );
  escribir(
    'xl/drawings/_rels/drawing1.xml.rels',
    `${ENCABEZADO_XML}<Relationships xmlns="${PAQUETE}">${fotos
      .map(
        (_, i) =>
          `<Relationship Id="rId${i + 1}" Type="${RELACIONES}/image" Target="../media/foto${i + 1}.jpg"/>`
      )
      .join('')}</Relationships>`
  );
  escribir(
    'xl/worksheets/_rels/sheet1.xml.rels',
    `${ENCABEZADO_XML}<Relationships xmlns="${PAQUETE}"><Relationship Id="rId1" Type="${RELACIONES}/drawing" Target="../drawings/drawing1.xml"/></Relationships>`
  );
  cambiar(
    'xl/worksheets/sheet1.xml',
    '</worksheet>',
    `<drawing xmlns:r="${RELACIONES}" r:id="rId1"/>`
  );
  cambiar(
    '[Content_Types].xml',
    '</Types>',
    // El tipo jpg ya viene declarado: repetirlo hace que Excel dé el archivo por dañado.
    '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>'
  );
  return new Uint8Array(
    CFB.write(zip, { fileType: 'zip', type: 'array', compression: true }) as ArrayLike<number>
  ).buffer;
}

/** Arma un Excel con las fotos adentro, con las columnas que lee "Importar lista". */
export async function crearExcelDeCatalogo(productos: ProductoBorrador[]): Promise<Blob> {
  const hoja = XLSX.utils.aoa_to_sheet([
    TITULOS,
    // Los códigos van como texto para que Excel no les borre los ceros de adelante.
    ...productos.map((p) => [p.codigoBarras, p.nombre, p.precio, p.marca, p.rubro]),
  ]);
  hoja['!cols'] = [18, 42, 12, 20, 20, 12].map((wch) => ({ wch }));
  hoja['!rows'] = [{ hpt: 20 }, ...productos.map(() => ({ hpt: ALTO_FILA }))];
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, hoja, 'Productos');
  let archivo: ArrayBuffer = XLSX.write(libro, { type: 'array', bookType: 'xlsx' });

  const fotos: FotoEnFila[] = [];
  for (const [i, { foto }] of productos.entries()) {
    if (!foto) continue;
    const imagen = await createImageBitmap(foto);
    fotos.push({
      fila: i + 1,
      contenido: new Uint8Array(await foto.arrayBuffer()),
      ancho: imagen.width,
      alto: imagen.height,
    });
    imagen.close();
  }
  if (fotos.length > 0) archivo = agregarFotos(archivo, fotos);
  return new Blob([archivo], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}
