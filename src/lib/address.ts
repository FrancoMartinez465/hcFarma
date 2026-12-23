export interface DireccionHabitual {
  calle: string;
  numero: string;
  barrio: string;
  localidad: string;
  codigoPostal: string;
  referencias: string;
  /** Partes que el cliente confirmó aunque no se pudieron comprobar. */
  sinVerificar: string;
}

export const direccionHabitualVacia = (): DireccionHabitual => ({
  calle: '',
  numero: '',
  barrio: '',
  localidad: 'Córdoba Capital',
  codigoPostal: '',
  referencias: '',
  sinVerificar: '',
});

export function parsearDireccionHabitual(valor: string | null): DireccionHabitual {
  const direccion = direccionHabitualVacia();
  const texto = valor?.trim();
  if (!texto) return direccion;

  const campos = texto.split(' · ');
  const tieneFormatoEstructurado = campos.some((campo) =>
    /^(calle|número|barrio|localidad|cp|referencias|sin verificar):/i.test(campo.trim())
  );

  if (tieneFormatoEstructurado) {
    for (const campo of campos) {
      const separador = campo.indexOf(':');
      if (separador < 0) continue;

      const etiqueta = campo.slice(0, separador).trim().toLowerCase();
      const contenido = campo.slice(separador + 1).trim();
      if (etiqueta === 'calle') direccion.calle = contenido;
      if (etiqueta === 'número') direccion.numero = contenido;
      if (etiqueta === 'barrio') direccion.barrio = contenido;
      if (etiqueta === 'localidad') direccion.localidad = contenido;
      if (etiqueta === 'cp') direccion.codigoPostal = contenido;
      if (etiqueta === 'referencias') direccion.referencias = contenido;
      if (etiqueta === 'sin verificar') direccion.sinVerificar = contenido;
    }
    return direccion;
  }

  const legacyMatch = texto.match(/^\s*(.*?)\s+(\d+[a-zA-Z]?)\s*(?:,\s*(.*))?$/);
  if (legacyMatch) {
    direccion.calle = legacyMatch[1];
    direccion.numero = legacyMatch[2];
    direccion.barrio = legacyMatch[3] ?? '';
  } else {
    direccion.calle = texto;
  }

  return direccion;
}

export function formatearDireccionHabitual(direccion: DireccionHabitual): string {
  const partes = [
    direccion.calle.trim() ? `Calle: ${direccion.calle.trim()}` : '',
    direccion.numero.trim() ? `Número: ${direccion.numero.trim()}` : '',
    direccion.barrio.trim() ? `Barrio: ${direccion.barrio.trim()}` : '',
    direccion.localidad.trim() ? `Localidad: ${direccion.localidad.trim()}` : '',
    direccion.codigoPostal.trim() ? `CP: ${direccion.codigoPostal.trim()}` : '',
    direccion.referencias.trim() ? `Referencias: ${direccion.referencias.trim()}` : '',
    direccion.sinVerificar ? `Sin verificar: ${direccion.sinVerificar}` : '',
  ].filter(Boolean);

  return partes.join(' · ');
}
