import type { ProductoPublico } from '../types/database';
import { coincideCodigo } from './codigos';
import { normalizarTexto } from './texto';

/*
 * Palabras de referencia del buscador: lo que la gente suele escribir aunque no figure
 * en el nombre del producto. Se asignan solas según el nombre y la marca, sin cargar
 * nada a mano. Para sumar palabras, agregalas a la lista que corresponda.
 * Van en minúscula y sin acentos; los plurales comunes se reconocen solos.
 */
const PALABRAS = {
  solar:
    'solar sol proteccion cuidado crema playa pileta verano uv uva uvb fotoprotector antisolar',
  protectorSolar: 'protector bloqueador pantalla filtro factor fps spf',
  postSolar: 'post after sun aftersun postsolar calmante quemadura',
  bronceador: 'bronceador bronceado broncear bronceante',
  ninos: 'nino nina nene nena chico chica infantil kids bebe baby',
  hawaiian: 'hawaiian hawaian hawai hawaii hawaiana hawaiano tropic tropical',
};

/** Abreviaturas de las listas de precios. Solo se interpretan en productos solares. */
const ABREVIATURAS_SOLARES: Record<string, string> = {
  bro: PALABRAS.bronceador,
  beb: PALABRAS.ninos,
  bb: PALABRAS.ninos,
  emu: 'emulsion',
  spr: 'spray aerosol',
  sp: 'spray aerosol',
  spo: 'sport deporte deportivo',
  isl: 'island',
  touc: 'touch toque',
  zanaho: 'zanahoria',
  invi: 'invisible',
  sec: 'seco',
};

const PALABRAS_IGNORADAS = new Set(
  'a al con de del el en la las lo los o para por que un una y'.split(' ')
);

/** Separa en palabras y también los números pegados: "240ml" da "240ml", "240" y "ml". */
function separarPalabras(texto: string): string[] {
  return normalizarTexto(texto)
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .flatMap((palabra) => {
      const partes = palabra.match(/\d+|[a-z]+/g) ?? [];
      return partes.length > 1 ? [palabra, ...partes] : [palabra];
    });
}

function palabrasDeReferencia(nombre: string, marca: string): string[] {
  const texto = normalizarTexto(`${nombre} ${marca}`);
  const palabras = new Set(separarPalabras(texto));
  const tiene = (...opciones: string[]) => opciones.some((opcion) => palabras.has(opcion));
  const resultado: string[] = [];

  const factor = texto.match(/\b(?:f|(?:fps|spf|fp|factor)\s*)(\d{2,3})\b/)?.[1];
  if (factor) resultado.push('fps spf factor proteccion', `fps${factor}`, factor);

  const esHawaiian = /\bhawai/.test(texto);
  if (esHawaiian) resultado.push(PALABRAS.hawaiian);

  // "SOL" solo no alcanza: en los medicamentos suele ser "solución".
  const esSolar =
    !tiene('lentes', 'anteojos', 'gafas') &&
    (esHawaiian ||
      tiene('solar', 'solares') ||
      (tiene('sol', 'sola') && tiene('dermaglos')) ||
      Number(factor ?? 0) >= 30);

  if (esSolar) {
    const esPostSolar = /\b(post ?solar|after ?sun)\b/.test(texto);
    resultado.push(PALABRAS.solar, esPostSolar ? PALABRAS.postSolar : PALABRAS.protectorSolar);
    if (!esPostSolar && /\b(bronce|aceite|zanaho)/.test(texto)) {
      resultado.push(PALABRAS.bronceador);
    }
    for (const palabra of palabras) {
      if (Object.hasOwn(ABREVIATURAS_SOLARES, palabra)) {
        resultado.push(ABREVIATURAS_SOLARES[palabra]);
      }
    }
  }

  if (tiene('nino', 'ninos', 'nina', 'ninas', 'kids', 'infantil', 'bebe', 'bebes', 'baby')) {
    resultado.push(PALABRAS.ninos);
  }

  return resultado.join(' ').split(' ').filter(Boolean);
}

export interface ProductoIndexado {
  producto: ProductoPublico;
  /** Nombre y marca, para encontrar también partes de una palabra. */
  texto: string;
  palabras: string[];
  secundarias: string[];
}

/** Prepara un producto para buscarlo. Conviene hacerlo una vez y no en cada tecla. */
export function indexarProducto(producto: ProductoPublico, rubro: string): ProductoIndexado {
  const marca = producto.marca ?? '';
  return {
    producto,
    texto: normalizarTexto(`${producto.nombre} ${marca}`),
    palabras: [
      ...separarPalabras(`${producto.nombre} ${marca}`),
      ...palabrasDeReferencia(producto.nombre, marca),
    ],
    secundarias: separarPalabras(`${rubro} ${producto.descripcion ?? ''}`),
  };
}

export interface Consulta {
  original: string;
  frase: string;
  palabras: string[];
}

export function prepararConsulta(busqueda: string): Consulta {
  const frase = normalizarTexto(busqueda);
  const palabras = frase
    // "FPS 50", "factor 50", "factor de protección 50" y "F50" son lo mismo.
    .replace(
      /\b(?:fps|spf|fp|factor(?: de)?(?: proteccion)?(?: solar)?|f)[\s+]*(\d{1,3})\b/g,
      ' fps$1 '
    )
    .split(/[^a-z0-9]+/)
    .filter((palabra) => palabra && !PALABRAS_IGNORADAS.has(palabra));
  return { original: busqueda.trim().toLowerCase(), frase, palabras };
}

/** La palabra y sus posibles singulares: "protectores" también busca "protector". */
function variantes(palabra: string): string[] {
  const opciones = [palabra];
  if (palabra.length >= 5 && palabra.endsWith('s')) opciones.push(palabra.slice(0, -1));
  if (palabra.length >= 6 && palabra.endsWith('es')) opciones.push(palabra.slice(0, -2));
  return opciones;
}

/**
 * Qué tan bien coincide un producto: 2 por nombre, marca, código o palabras de
 * referencia; 1 si hizo falta el rubro o la descripción; 0 si no coincide.
 * Tienen que estar todas las palabras buscadas, en cualquier orden.
 */
export function puntajeBusqueda(item: ProductoIndexado, consulta: Consulta): 0 | 1 | 2 {
  const { producto } = item;
  if (
    (consulta.frase && item.texto.includes(consulta.frase)) ||
    producto.codigo.toLowerCase().includes(consulta.original) ||
    coincideCodigo(producto, consulta.original)
  ) {
    return 2;
  }
  if (consulta.palabras.length === 0) return 0;

  let puntaje: 1 | 2 = 2;
  for (const buscada of consulta.palabras) {
    // Un número tiene que ser exacto: "50" no es "150" ni "500".
    const esNumero = /^\d+$/.test(buscada);
    const opciones = variantes(buscada);
    const principal = opciones.some((opcion) =>
      esNumero
        ? item.palabras.includes(opcion)
        : item.texto.includes(opcion) || item.palabras.some((p) => p.startsWith(opcion))
    );
    if (principal) continue;
    if (!opciones.some((opcion) => item.secundarias.includes(opcion))) return 0;
    puntaje = 1;
  }
  return puntaje;
}
