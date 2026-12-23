import { BARRIOS_CORDOBA } from './barriosCordoba';
import { distanciaTexto, normalizarTexto } from './texto';

const ABREVIATURAS: Record<string, string> = {
  '1ro': '1',
  primero: '1',
  alte: 'almirante',
  amp: 'ampliacion',
  ampl: 'ampliacion',
  bv: 'boulevard',
  cba: 'cordoba',
  cnel: 'coronel',
  gral: 'general',
  gdor: 'gobernador',
  nva: 'nueva',
  pque: 'parque',
  pte: 'presidente',
  res: 'residencial',
  sec: 'seccion',
  secc: 'seccion',
  sta: 'santa',
  sud: 'sur',
  tte: 'teniente',
  irigoyen: 'yrigoyen',
};

const ARTICULOS = new Set(['de', 'del', 'el', 'la', 'las', 'los']);
const TITULOS = new Set([
  'almirante',
  'brigadier',
  'comandante',
  'coronel',
  'general',
  'sargento',
  'teniente',
]);

function normalizarBarrio(valor: string): string {
  return (
    normalizarTexto(valor)
      // El separador es obligatorio en "b" para no comerse la inicial de "Bella Vista".
      .replace(/^(?:barrio\s+|b[°º]\s*|b\s+)/, '')
      .replace(/[°º]/g, '')
      .split(' ')
      .map((palabra) => ABREVIATURAS[palabra] ?? palabra)
      .join(' ')
  );
}

// Ignora artículos y orden: "Bajo Palermo" es "Palermo Bajo".
function claveFlexible(normalizado: string): string {
  return normalizado
    .split(' ')
    .filter((palabra) => !ARTICULOS.has(palabra))
    .sort()
    .join(' ');
}

function claveSinTitulos(normalizado: string): string {
  return claveFlexible(
    normalizado
      .split(' ')
      .filter((palabra) => !TITULOS.has(palabra))
      .join(' ')
  );
}

const INDICE = BARRIOS_CORDOBA.map((nombre) => {
  const normalizado = normalizarBarrio(nombre);
  return {
    nombre,
    normalizado,
    flexible: claveFlexible(normalizado),
    sinTitulos: claveSinTitulos(normalizado),
  };
});

/** Devuelve el nombre oficial del barrio, o null si no figura en la lista. */
export function encontrarBarrio(texto: string): string | null {
  const buscado = normalizarBarrio(texto);
  if (!buscado) return null;

  const exacto = INDICE.find((barrio) => barrio.normalizado === buscado);
  if (exacto) return exacto.nombre;

  const flexible = claveFlexible(buscado);
  const sinTitulos = claveSinTitulos(buscado);
  // Las comparaciones más laxas solo valen si apuntan a un único barrio.
  for (const candidatos of [
    INDICE.filter((barrio) => barrio.flexible === flexible),
    INDICE.filter((barrio) => barrio.sinTitulos === sinTitulos),
  ]) {
    if (candidatos.length === 1) return candidatos[0].nombre;
    if (candidatos.length > 1) return null;
  }
  return null;
}

/** Barrios parecidos a lo escrito, del más al menos probable. */
export function sugerirBarrios(texto: string, limite = 5): string[] {
  const buscado = normalizarBarrio(texto);
  if (buscado.length < 2) return [];

  return INDICE.map(({ nombre, normalizado }) => {
    let puntaje = Infinity;
    if (normalizado.startsWith(buscado)) puntaje = 0;
    else if (normalizado.includes(` ${buscado}`)) puntaje = 1;
    else {
      const distancia = Math.min(
        distanciaTexto(buscado, normalizado),
        // Permite corregir mientras todavía se está escribiendo.
        distanciaTexto(buscado, normalizado.slice(0, buscado.length))
      );
      if (distancia <= Math.floor(buscado.length / 4)) puntaje = 1 + distancia;
    }
    return { nombre, puntaje };
  })
    .filter(({ puntaje }) => puntaje < Infinity)
    .sort((a, b) => a.puntaje - b.puntaje || a.nombre.length - b.nombre.length)
    .slice(0, limite)
    .map(({ nombre }) => nombre);
}
