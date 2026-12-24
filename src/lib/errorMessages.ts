interface ErrorConMensaje {
  message: string;
  code?: unknown;
}

function esErrorConMensaje(error: unknown): error is ErrorConMensaje {
  return (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string'
  );
}

export function mensajeErrorEnEspanol(error: unknown, fallback: string): string {
  if (!esErrorConMensaje(error)) return fallback;

  const message = error.message.trim();
  const normalized = message.toLowerCase();
  const code = typeof error.code === 'string' ? error.code.toLowerCase() : undefined;

  if (code === 'invalid_credentials' || normalized.includes('invalid login credentials')) {
    return 'El correo o la contraseña no son correctos.';
  }
  if (code === 'email_not_confirmed' || normalized.includes('email not confirmed')) {
    return 'Confirmá tu correo electrónico antes de iniciar sesión.';
  }
  if (
    code === 'invalid_otp' ||
    code === 'otp_expired' ||
    normalized.includes('invalid token') ||
    normalized.includes('token has expired') ||
    normalized.includes('otp has expired')
  ) {
    return 'El código es incorrecto o venció. Revisalo o solicitá uno nuevo.';
  }
  if (
    code === 'over_email_send_rate_limit' ||
    code === 'over_request_rate_limit' ||
    normalized.includes('rate limit') ||
    normalized.includes('too many requests')
  ) {
    return 'Solicitaste demasiados códigos. Esperá un momento e intentá nuevamente.';
  }
  if (
    code === 'email_exists' ||
    code === 'user_already_exists' ||
    normalized.includes('already registered') ||
    normalized.includes('already been registered')
  ) {
    return 'Ya existe una cuenta con ese correo electrónico.';
  }
  if (
    code === 'weak_password' ||
    normalized.includes('password should be at least') ||
    normalized.includes('password is too short') ||
    normalized.includes('password should contain')
  ) {
    return 'La contraseña debe tener al menos 6 caracteres y cumplir los requisitos de seguridad.';
  }
  if (
    code === 'email_address_invalid' ||
    normalized.includes('email address is invalid') ||
    normalized.includes('invalid email')
  ) {
    return 'Ingresá un correo electrónico válido.';
  }
  if (
    normalized.includes('failed to fetch') ||
    normalized.includes('networkerror') ||
    normalized.includes('fetch failed') ||
    normalized.includes('error code: 526')
  ) {
    return 'No se pudo conectar con el servicio. Revisá tu conexión e intentá nuevamente.';
  }
  if (normalized.includes('bucket not found')) {
    return 'Falta configurar el almacenamiento de archivos en Supabase.';
  }
  if (
    code === '42501' ||
    normalized.includes('row-level security') ||
    normalized.includes('permission denied') ||
    normalized.includes('not authorized') ||
    normalized.includes('forbidden')
  ) {
    return 'No tenés permiso para realizar esta acción.';
  }
  if (
    normalized.includes('does not exist') ||
    normalized.includes('schema cache') ||
    normalized.includes('column')
  ) {
    return 'Falta aplicar una actualización de la base de datos en Supabase.';
  }
  if (/[\u00c0-\u00ff¿¡]/i.test(message) || /^(no se|falta|error al|ocurrió|ingresá|seleccioná|completá|subí|ya existe)/i.test(message)) {
    return message;
  }

  return fallback;
}
