import type { DireccionHabitual } from './address';

interface GeorefDireccion {
  altura?: {
    valor?: number | string | null;
  } | null;
  calle?: {
    nombre?: string | null;
  } | null;
  departamento?: {
    nombre?: string | null;
  } | null;
  nomenclatura?: string | null;
  provincia?: {
    nombre?: string | null;
  } | null;
}

interface GeorefRespuesta {
  direcciones?: GeorefDireccion[];
}

interface NominatimBarrio {
  category?: string;
  addresstype?: string;
  name?: string;
  address?: {
    city?: string;
    city_district?: string;
    country?: string;
    municipality?: string;
    neighbourhood?: string;
    quarter?: string;
    state?: string;
    suburb?: string;
  };
}

export interface ResultadoValidacionDireccion {
  coincidenciaExacta: boolean;
  consultaDisponible: boolean;
  sugerencias: string[];
  barrioCoincide: boolean;
  consultaBarrioDisponible: boolean;
  sugerenciasBarrio: string[];
}

function normalizarTexto(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[.,]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizarNombreCalle(value: string): string {
  return normalizarTexto(value).replace(
    /^(callejon|calle|avenida|av|pasaje|pje|boulevard|bulevar|diagonal|ruta|camino)\s+/,
    ''
  );
}

function normalizarNombreBarrio(value: string): string {
  return normalizarTexto(value).replace(/^(?:barrio|b\s*[°º.]?)\s*/, '').trim();
}

async function validarBarrio(
  barrio: string
): Promise<{ coincide: boolean; disponible: boolean; sugerencias: string[] }> {
  const barrioNormalizado = normalizarNombreBarrio(barrio);
  if (!barrioNormalizado) return { coincide: true, disponible: true, sugerencias: [] };

  const params = new URLSearchParams({
    q: `${barrioNormalizado}, Córdoba Capital, Córdoba, Argentina`,
    format: 'jsonv2',
    addressdetails: '1',
    countrycodes: 'ar',
    limit: '8',
  });

  let resultados: NominatimBarrio[];
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?${params.toString()}`,
      { headers: { 'Accept-Language': 'es' } }
    );
    if (!response.ok) return { coincide: false, disponible: false, sugerencias: [] };
    resultados = (await response.json()) as NominatimBarrio[];
  } catch {
    return { coincide: false, disponible: false, sugerencias: [] };
  }

  const barriosCordoba = resultados.filter((resultado) => {
    const address = resultado.address;
    if (normalizarTexto(address?.country ?? '') !== 'argentina') return false;
    const localidades = [
      address?.city,
      address?.municipality,
      address?.city_district,
    ].filter((localidad): localidad is string => Boolean(localidad));
    const perteneceACordoba = localidades.some((localidad) =>
      normalizarTexto(localidad).includes('cordoba')
    );
    const tieneTipoBarrio =
      Boolean(address?.suburb || address?.neighbourhood || address?.quarter) ||
      ['suburb', 'neighbourhood', 'quarter'].includes(
        normalizarTexto(resultado.addresstype ?? '')
      );
    return perteneceACordoba && tieneTipoBarrio;
  });

  const nombreCoincide = (resultado: NominatimBarrio) => {
    const nombres = [
      resultado.address?.suburb,
      resultado.address?.neighbourhood,
      resultado.address?.quarter,
      resultado.name,
    ].filter((nombre): nombre is string => Boolean(nombre));
    return nombres.some(
      (nombre) => normalizarNombreBarrio(nombre) === barrioNormalizado
    );
  };

  return {
    coincide: barriosCordoba.some(nombreCoincide),
    disponible: true,
    sugerencias: barriosCordoba
      .flatMap((resultado) => [
        resultado.address?.suburb,
        resultado.address?.neighbourhood,
        resultado.address?.quarter,
        resultado.name,
      ])
      .filter(
        (nombre): nombre is string =>
          typeof nombre === 'string' &&
          normalizarNombreBarrio(nombre) !== barrioNormalizado
      )
      .filter((nombre, index, nombres) => nombres.indexOf(nombre) === index)
      .slice(0, 3),
  };
}

export async function validarDireccionCordoba(
  direccion: DireccionHabitual
): Promise<ResultadoValidacionDireccion> {
  const calle = direccion.calle.trim();
  const numero = direccion.numero.trim();

  if (!calle || !numero || !direccion.localidad.trim()) {
    throw new Error('Completá la calle, el número y la localidad.');
  }
  if (!/^\d+[a-zA-Z]?$/.test(numero)) {
    throw new Error('Ingresá una altura válida, por ejemplo 513 o 513A.');
  }
  if (!normalizarTexto(direccion.localidad).includes('cordoba')) {
    throw new Error('La localidad debe ser Córdoba Capital.');
  }
  if (
    direccion.codigoPostal.trim() &&
    !/^(?:\d{4}|[a-zA-Z]\d{4}(?:[a-zA-Z]{3})?)$/.test(direccion.codigoPostal.trim())
  ) {
    throw new Error('Ingresá un código postal válido, por ejemplo X5000.');
  }

  const params = new URLSearchParams({
    direccion: `${calle} ${numero}`,
    provincia: 'cordoba',
    departamento: 'capital',
    max: '10',
  });

  const [resultadoBarrio, respuestaGeoref] = await Promise.all([
    validarBarrio(direccion.barrio),
    (async () => {
      try {
        const response = await fetch(
          `https://apis.datos.gob.ar/georef/api/v2.0/direcciones?${params.toString()}`
        );
        if (!response.ok) return null;
        return (await response.json()) as GeorefRespuesta;
      } catch {
        return null;
      }
    })(),
  ]);

  const direcciones = (respuestaGeoref?.direcciones ?? []).filter(
    (resultado) =>
      normalizarTexto(resultado.provincia?.nombre ?? '') === 'cordoba' &&
      normalizarTexto(resultado.departamento?.nombre ?? '') === 'capital'
  );
  const calleNormalizada = normalizarNombreCalle(calle);
  const coincidenciaExacta = direcciones.some(
    (resultado) =>
      normalizarNombreCalle(resultado.calle?.nombre ?? '') === calleNormalizada &&
      String(resultado.altura?.valor ?? '') === numero
  );

  const sugerencias = coincidenciaExacta
    ? []
    : direcciones
        .filter((resultado) => {
          const nombre = normalizarNombreCalle(resultado.calle?.nombre ?? '');
          return (
            nombre &&
            (nombre.includes(calleNormalizada) || calleNormalizada.includes(nombre))
          );
        })
        .map((resultado) => resultado.nomenclatura?.trim())
        .filter((nomenclatura): nomenclatura is string => Boolean(nomenclatura))
        .slice(0, 3);

  return {
    coincidenciaExacta,
    consultaDisponible: Boolean(respuestaGeoref),
    sugerencias,
    barrioCoincide: resultadoBarrio.coincide,
    consultaBarrioDisponible: resultadoBarrio.disponible,
    sugerenciasBarrio: resultadoBarrio.sugerencias,
  };
}
