const LADO_MUESTRA = 200;
/** Desde este valor en los tres colores, el píxel cuenta como fondo blanco. */
const BLANCO = 247;
/** Parte del cuadro que ocupa el producto: el resto es aire, parejo de los dos lados. */
const OCUPACION = 0.84;
const AUMENTO_MAXIMO = 1.7;

/** Primer y último índice con más de un píxel que no es fondo (uno solo puede ser suciedad). */
function extremos(cuentas: number[]): [number, number] | null {
  const primero = cuentas.findIndex((cantidad) => cantidad > 1);
  if (primero === -1) return null;
  return [primero, cuentas.findLastIndex((cantidad) => cantidad > 1) + 1];
}

/**
 * Muchas fotos traen más blanco de un lado que del otro y el producto queda corrido.
 * Devuelve el `transform` que lo centra en un cuadro con `object-contain`, o null
 * si la foto no se puede leer (en ese caso se muestra como viene).
 */
export async function calcularEncuadre(url: string): Promise<string | null> {
  try {
    const foto = new Image();
    foto.crossOrigin = 'anonymous';
    foto.src = url;
    await foto.decode();

    const escalaMuestra = LADO_MUESTRA / Math.max(foto.naturalWidth, foto.naturalHeight);
    const ancho = Math.max(1, Math.round(foto.naturalWidth * escalaMuestra));
    const alto = Math.max(1, Math.round(foto.naturalHeight * escalaMuestra));
    const canvas = document.createElement('canvas');
    canvas.width = ancho;
    canvas.height = alto;
    const contexto = canvas.getContext('2d');
    if (!contexto) return null;
    contexto.fillStyle = '#ffffff';
    contexto.fillRect(0, 0, ancho, alto);
    contexto.drawImage(foto, 0, 0, ancho, alto);
    const { data } = contexto.getImageData(0, 0, ancho, alto);

    const columnas = new Array<number>(ancho).fill(0);
    const filas = new Array<number>(alto).fill(0);
    for (let y = 0; y < alto; y++) {
      for (let x = 0; x < ancho; x++) {
        const i = (y * ancho + x) * 4;
        if (Math.min(data[i], data[i + 1], data[i + 2]) < BLANCO) {
          columnas[x]++;
          filas[y]++;
        }
      }
    }

    const horizontal = extremos(columnas);
    const vertical = extremos(filas);
    if (!horizontal || !vertical) return null;

    // Todo en proporción al cuadro, donde el lado más largo de la foto mide 1.
    const corrimientoX = ((horizontal[0] + horizontal[1] - ancho) / 2 / LADO_MUESTRA) * 100;
    const corrimientoY = ((vertical[0] + vertical[1] - alto) / 2 / LADO_MUESTRA) * 100;
    const ladoProducto =
      Math.max(horizontal[1] - horizontal[0], vertical[1] - vertical[0]) / LADO_MUESTRA;
    const aumento = Math.min(AUMENTO_MAXIMO, OCUPACION / ladoProducto);

    return `scale(${aumento.toFixed(3)}) translate(${(-corrimientoX).toFixed(2)}%, ${(-corrimientoY).toFixed(2)}%)`;
  } catch {
    return null;
  }
}
