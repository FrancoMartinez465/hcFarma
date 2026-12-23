import type { DireccionHabitual } from './address';
import { encontrarBarrio, sugerirBarrios } from './barrios';
import { normalizarTexto } from './texto';

interface GeorefDireccion {
  altura?: { valor?: number | string | null } | null;
  calle?: { nombre?: string | null } | null;
  departamento?: { nombre?: string | null } | null;
  provincia?: { nombre?: string | null } | null;
  /** Georef no ubica las alturas que quedan fuera de la numeración de la calle. */
  ubicacion?: { lat?: number | null } | null;
}

interface GeorefRespuesta {
  direcciones?: GeorefDireccion[];
}

export interface ResultadoValidacionDireccion {
  calle: 'encontrada' | 'altura-dudosa' | 'no-encontrada' | 'sin-servicio';
  barrio: 'encontrado' | 'no-encontrado' | 'vacio';
  /** La dirección con el nombre oficial del barrio cuando se lo reconoció. */
  direccion: DireccionHabitual;
  sugerenciasCalle: string[];
  sugerenciasBarrio: string[];
}

const ESPERA_GEOREF_MS = 8000;

// Incluye las que usa Georef: GRL, CNL, OSPO…
const ABREVIATURAS_CALLE: Record<string, string> = {
  alte: 'almirante',
  brig: 'brigadier',
  cap: 'capitan',
  cbo: 'cabo',
  cjal: 'concejal',
  cnel: 'coronel',
  cnl: 'coronel',
  dr: 'doctor',
  dra: 'doctora',
  gdor: 'gobernador',
  gob: 'gobernador',
  gral: 'general',
  grl: 'general',
  ing: 'ingeniero',
  int: 'intendente',
  mons: 'monseñor',
  ospo: 'obispo',
  pres: 'presidente',
  pte: 'presidente',
  sgt: 'sargento',
  sgto: 'sargento',
  sta: 'santa',
  tte: 'teniente',
};

const TIPOS_CALLE =
  /^(?:callejon|calle|avenida|avda|av|pasaje|pje|boulevard|bulevar|bv|blvd|diagonal|diag|camino|cno)\s+/;

function normalizarCalle(valor: string): string {
  return normalizarTexto(valor)
    .replace(/^avdr\s/, 'av dr ')
    .replace(TIPOS_CALLE, '')
    .split(' ')
    .map((palabra) => normalizarTexto(ABREVIATURAS_CALLE[palabra] ?? palabra))
    .join(' ');
}

/** "AV GRL PAZ" se muestra como "Av. General Paz". */
function nombreParaMostrar(valor: string): string {
  return normalizarTexto(valor)
    .replace(/^avdr\s/, 'av dr ')
    .split(' ')
    .map((palabra) => {
      const completa = ABREVIATURAS_CALLE[palabra] ?? palabra;
      const punto = /^(?:av|bv|pje)$/.test(palabra) ? '.' : '';
      return completa.charAt(0).toUpperCase() + completa.slice(1) + punto;
    })
    .join(' ');
}

async function consultarGeoref(calle: string, altura: string): Promise<GeorefDireccion[] | null> {
  const params = new URLSearchParams({
    // Georef toma la "y" como un cruce de calles: "Obispo Trejo y Sanabria" no aparecería.
    direccion: `${calle.replace(/\s+y\s+/gi, ' ')} ${altura}`,
    provincia: 'cordoba',
    departamento: 'capital',
    max: '10',
  });
  try {
    const response = await fetch(
      `https://apis.datos.gob.ar/georef/api/v2.0/direcciones?${params.toString()}`,
      { signal: AbortSignal.timeout(ESPERA_GEOREF_MS) }
    );
    if (!response.ok) return null;
    const respuesta = (await response.json()) as GeorefRespuesta;
    return (respuesta.direcciones ?? []).filter(
      (resultado) =>
        normalizarTexto(resultado.provincia?.nombre ?? '') === 'cordoba' &&
        normalizarTexto(resultado.departamento?.nombre ?? '') === 'capital'
    );
  } catch {
    return null;
  }
}

function compararCalle(calle: string, direcciones: GeorefDireccion[]) {
  const buscada = normalizarCalle(calle);
  const candidatas = direcciones.map((resultado) => {
    const nombre = resultado.calle?.nombre ?? '';
    return {
      nombre,
      normalizado: normalizarCalle(nombre),
      ubicada: typeof resultado.ubicacion?.lat === 'number',
    };
  });

  const exactas = candidatas.filter(({ normalizado }) => normalizado === buscada);
  if (exactas.length > 0) {
    return { existe: true, alturaUbicada: exactas.some(({ ubicada }) => ubicada), candidatas };
  }

  // "Castro Barros" es "Pedro Castro Barros", siempre que no haya otra calle posible.
  const parciales = candidatas.filter(
    ({ normalizado, ubicada }) =>
      ubicada && (normalizado.endsWith(` ${buscada}`) || normalizado.startsWith(`${buscada} `))
  );
  const unica = new Set(parciales.map(({ normalizado }) => normalizado)).size === 1;
  return { existe: unica, alturaUbicada: unica, candidatas };
}

async function buscarCalle(
  calle: string,
  altura: string
): Promise<{ estado: ResultadoValidacionDireccion['calle']; sugerencias: string[] }> {
  let direcciones = await consultarGeoref(calle, altura);
  if (!direcciones) return { estado: 'sin-servicio', sugerencias: [] };
  let comparacion = compararCalle(calle, direcciones);

  // Georef no encuentra "Bv. Chacabuco", pero sí "Chacabuco".
  const sinTipo = normalizarTexto(calle).replace(TIPOS_CALLE, '');
  if (!comparacion.existe && sinTipo !== normalizarTexto(calle)) {
    direcciones = await consultarGeoref(sinTipo, altura);
    if (!direcciones) return { estado: 'sin-servicio', sugerencias: [] };
    comparacion = compararCalle(calle, direcciones);
  }

  if (comparacion.existe) {
    return {
      estado: comparacion.alturaUbicada ? 'encontrada' : 'altura-dudosa',
      sugerencias: [],
    };
  }

  // Primero las calles donde esa altura existe.
  const nombres = [...comparacion.candidatas]
    .sort((a, b) => Number(b.ubicada) - Number(a.ubicada))
    .map(({ nombre }) => nombreParaMostrar(nombre))
    .filter(Boolean);
  return { estado: 'no-encontrada', sugerencias: [...new Set(nombres)].slice(0, 4) };
}

export async function validarDireccionCordoba(
  direccion: DireccionHabitual
): Promise<ResultadoValidacionDireccion> {
  const calle = direccion.calle.trim();
  const numero = direccion.numero.trim();
  const barrio = direccion.barrio.trim();
  const codigoPostal = direccion.codigoPostal.trim();

  if (!calle || !numero) {
    throw new Error('Completá la calle y el número.');
  }
  if (!/^\d+\s?[a-zA-Z]?$/.test(numero)) {
    throw new Error('Ingresá una altura válida, por ejemplo 513 o 513A.');
  }
  if (codigoPostal && !/^(?:\d{4}|[a-zA-Z]\d{4}(?:[a-zA-Z]{3})?)$/.test(codigoPostal)) {
    throw new Error('Ingresá un código postal válido, por ejemplo X5000.');
  }

  // Georef trabaja con la altura sin letra: 513A se consulta como 513.
  const altura = String(parseInt(numero, 10));
  const { estado, sugerencias } = await buscarCalle(calle, altura);
  const barrioOficial = barrio ? encontrarBarrio(barrio) : null;

  return {
    calle: estado,
    barrio: !barrio ? 'vacio' : barrioOficial ? 'encontrado' : 'no-encontrado',
    direccion: { ...direccion, barrio: barrioOficial ?? barrio },
    sugerenciasCalle: sugerencias,
    sugerenciasBarrio: barrio && !barrioOficial ? sugerirBarrios(barrio) : [],
  };
}

/** Qué partes quedaron sin comprobar, para avisarle a la sucursal. */
export function partesSinVerificar(resultado: ResultadoValidacionDireccion): string {
  return [
    resultado.calle === 'altura-dudosa'
      ? 'altura'
      : resultado.calle !== 'encontrada'
        ? 'calle y altura'
        : '',
    resultado.barrio === 'no-encontrado' ? 'barrio' : '',
  ]
    .filter(Boolean)
    .join(', ');
}

/** Hay algo que el cliente puede corregir. Si el servicio no responde, no se lo frena. */
export function necesitaRevision(resultado: ResultadoValidacionDireccion): boolean {
  return (
    resultado.calle === 'no-encontrada' ||
    resultado.calle === 'altura-dudosa' ||
    resultado.barrio === 'no-encontrado'
  );
}
