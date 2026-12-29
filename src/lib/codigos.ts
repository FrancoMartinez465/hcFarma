/** Deja solo los dígitos y saca los ceros de adelante. Vacío si no es un código numérico. */
export function normalizarCodigoNumerico(valor: string): string {
  const texto = valor.replace(/[\s-]/g, '');
  return /^\d+$/.test(texto) ? texto.replace(/^0+/, '') : '';
}

/**
 * Indica si lo buscado es el código completo del producto, interno o de barras.
 * Ignora los ceros de adelante: Excel los borra, pero el lector los manda
 * (075486143510 en la etiqueta queda como 75486143510 en la planilla).
 */
export function coincideCodigo(
  producto: { codigo: string; codigo_barras?: string | null },
  busqueda: string
): boolean {
  const buscado = normalizarCodigoNumerico(busqueda);
  if (!buscado) return false;
  return [producto.codigo, producto.codigo_barras ?? ''].some(
    (codigo) => normalizarCodigoNumerico(codigo) === buscado
  );
}

/**
 * Los lectores escriben el código y mandan Enter. Se deja seleccionado para que
 * el próximo escaneo lo reemplace en lugar de escribirse a continuación.
 */
export function seleccionarCodigoAlEnter(evento: React.KeyboardEvent<HTMLInputElement>): void {
  const input = evento.currentTarget;
  if (evento.key === 'Enter' && /^\d{4,}$/.test(input.value.trim())) input.select();
}
