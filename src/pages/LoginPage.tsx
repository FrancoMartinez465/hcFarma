import { useState } from 'react';
import {
  Eye,
  EyeOff,
  LogIn,
  UserPlus,
  Shield,
  MapPin,
  MessageCircle,
  PackageCheck,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { PasswordRecoveryForm } from '../components/PasswordRecoveryForm';
import { mensajeErrorEnEspanol } from '../lib/errorMessages';

interface LoginPageProps {
  onSuccess: () => void;
}

export function LoginPage({ onSuccess }: LoginPageProps) {
  const [modoRegistro, setModoRegistro] = useState(false);
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmarPassword, setConfirmarPassword] = useState('');
  const [codigoVerificacion, setCodigoVerificacion] = useState('');
  const [pasoVerificacion, setPasoVerificacion] = useState(false);
  const [modoRecuperacion, setModoRecuperacion] = useState(false);
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setMensaje(null);

    if (modoRegistro && password !== confirmarPassword) {
      setErrorMsg('Las contraseñas no coinciden.');
      return;
    }
    if (modoRegistro && (!nombre.trim() || !apellido.trim())) {
      setErrorMsg('Ingresá tu nombre y apellido.');
      return;
    }

    setCargando(true);

    try {
      if (modoRegistro) {
        const nombreCompleto = `${nombre.trim()} ${apellido.trim()}`;
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              nombre: nombre.trim(),
              apellido: apellido.trim(),
              nombre_completo: nombreCompleto,
            },
          },
        });
        if (error) {
          throw new Error(
            mensajeErrorEnEspanol(error, 'No se pudo crear la cuenta. Revisá los datos e intentá nuevamente.')
          );
        }

        if (data.user) {
          await supabase.from('perfiles').upsert(
            {
              user_id: data.user.id,
              nombre: nombreCompleto,
            },
            { onConflict: 'user_id' }
          );
        }

        if (data.session) {
          setMensaje(
            'Supabase creó tu cuenta sin pedir un código. Activá la confirmación por correo en Supabase para requerir el código de 6 dígitos.'
          );
          return;
        }

        setCodigoVerificacion('');
        setPasoVerificacion(true);
        setMensaje(`Enviamos un código de 6 dígitos a ${email.trim()}.`);
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          throw new Error(
            mensajeErrorEnEspanol(error, 'No se pudo iniciar sesión. Revisá el correo y la contraseña.')
          );
        }

        if (data.user) {
          await supabase
            .from('perfiles')
            .upsert(
              {
                user_id: data.user.id,
                nombre: data.user.user_metadata?.nombre || email.split('@')[0],
              },
              { onConflict: 'user_id', ignoreDuplicates: true }
            );
        }

        onSuccess();
      }
    } catch (err) {
      setErrorMsg(mensajeErrorEnEspanol(err, 'No se pudo completar la autenticación. Intentá nuevamente.'));
    } finally {
      setCargando(false);
    }
  };

  const handleVerificarCodigo = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setMensaje(null);
    setCargando(true);

    try {
      const { error } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: codigoVerificacion,
        type: 'signup',
      });
      if (error) {
        throw new Error(
          mensajeErrorEnEspanol(error, 'El código no pudo verificarse. Revisalo o solicitá uno nuevo.')
        );
      }
      onSuccess();
    } catch (err) {
      setErrorMsg(
        mensajeErrorEnEspanol(err, 'El código no pudo verificarse. Revisalo o solicitá uno nuevo.')
      );
    } finally {
      setCargando(false);
    }
  };

  const handleReenviarCodigo = async () => {
    setErrorMsg(null);
    setMensaje(null);
    setCargando(true);

    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
      });
      if (error) {
        throw new Error(
          mensajeErrorEnEspanol(error, 'No se pudo reenviar el código. Intentá nuevamente en unos minutos.')
        );
      }
      setMensaje(`Te enviamos otro código a ${email.trim()}.`);
    } catch (err) {
      setErrorMsg(
        mensajeErrorEnEspanol(err, 'No se pudo reenviar el código. Intentá nuevamente en unos minutos.')
      );
    } finally {
      setCargando(false);
    }
  };

  return (
    <main className="relative isolate mx-auto w-full max-w-7xl md:px-6 md:py-12">
      <div className="pointer-events-none absolute inset-x-10 top-16 -z-10 mx-auto h-72 max-w-5xl rounded-full bg-[#dbeafe]/70 blur-3xl" />
      <div className="grid overflow-hidden border-slate-200/80 bg-white md:rounded-[2rem] md:border md:shadow-2xl md:shadow-[#14233b]/10 lg:grid-cols-[1.05fr_0.95fr]">
        <section className="relative overflow-hidden bg-gradient-to-br from-[#0B3F8E] to-[#4f93d8] px-5 pb-20 pt-6 text-white md:from-[#14233b] md:via-[#183b6b] md:to-[#0F52BA] md:px-10 md:py-12 lg:px-12">
          <div className="relative z-10">
            <div className="mb-10 hidden items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-2 text-sm font-semibold text-blue-50 shadow-sm backdrop-blur md:inline-flex">
              <Shield className="h-4 w-4 text-[#b8d2fa]" />
              Portal de clientes
            </div>
            <p className="mb-3 hidden text-sm font-bold uppercase tracking-[0.16em] text-[#b8d2fa] md:block">
              Farmacias en Córdoba Capital
            </p>
            <h2 className="max-w-lg text-xl font-extrabold leading-tight md:text-4xl">
              {modoRecuperacion
                ? 'Recuperá el acceso a tu cuenta.'
                : modoRegistro
                ? 'Tu farmacia de confianza, más cerca.'
                : 'Tus productos y solicitudes, en un solo lugar.'}
            </h2>
            <p className="mt-4 hidden max-w-lg text-lg leading-relaxed text-slate-300 md:block">
              {modoRecuperacion
                ? 'Verificá tu correo y elegí una contraseña nueva de forma segura.'
                : modoRegistro
                ? 'Creá tu cuenta para guardar tus datos y hacer tus consultas de forma más simple.'
                : 'Ingresá para guardar tus datos de contacto y consultar el historial de tus solicitudes.'}
            </p>

            <div className="mt-9 hidden space-y-4 md:block">
              <div className="flex items-center gap-3 text-base text-slate-200">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">
                  <PackageCheck className="h-5 w-5 text-[#b8d2fa]" />
                </span>
                Consultá disponibilidad por sucursal
              </div>
              <div className="flex items-center gap-3 text-base text-slate-200">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">
                  <MessageCircle className="h-5 w-5 text-[#b8d2fa]" />
                </span>
                Coordiná tu solicitud por WhatsApp
              </div>
              <div className="flex items-center gap-3 text-base text-slate-200">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">
                  <MapPin className="h-5 w-5 text-[#b8d2fa]" />
                </span>
                Elegí entre nuestras sucursales
              </div>
            </div>
          </div>
          <div className="absolute -bottom-28 -right-24 h-72 w-72 rounded-full border-[36px] border-white/[0.04]" />
          <div className="absolute -bottom-10 -right-8 h-44 w-44 rounded-full border border-white/[0.08]" />
        </section>

        <section className="relative -mt-14 rounded-tr-[56px] bg-white px-5 py-7 md:mt-0 md:rounded-none md:px-10 md:py-11 lg:px-12">
          <div className="mx-auto max-w-md">
            <div className="mb-6">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#eaf2ff] px-3 py-1.5 text-sm font-bold text-[#0F52BA]">
                <Shield className="h-4 w-4" />
                Acceso seguro a tu cuenta
              </span>
              <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[#17243b] md:text-4xl">
                {modoRecuperacion
                  ? 'Recuperá tu contraseña'
                  : pasoVerificacion
                  ? 'Verificá tu correo'
                  : modoRegistro
                    ? 'Creá tu cuenta'
                    : 'Hola de nuevo'}
              </h1>
              <p className="mt-2 text-base leading-relaxed text-slate-600">
                {modoRecuperacion
                  ? 'Te guiaremos para validar tu correo y crear una nueva contraseña.'
                  : pasoVerificacion
                  ? `Ingresá el código de 6 dígitos que enviamos a ${email.trim()}.`
                  : modoRegistro
                    ? 'Completá tus datos y empezá a disfrutar una experiencia más simple.'
                    : 'Ingresá tus datos para continuar.'}
              </p>
            </div>

            {!pasoVerificacion && !modoRecuperacion && (
              <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1.5" role="group" aria-label="Tipo de acceso">
                <button
                  type="button"
                  aria-pressed={!modoRegistro}
                  onClick={() => {
                    setModoRegistro(false);
                    setErrorMsg(null);
                    setMensaje(null);
                  }}
                  className={`rounded-lg px-3 py-2.5 text-sm font-bold transition ${
                    !modoRegistro
                      ? 'bg-white text-[#0F52BA] shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Iniciar sesión
                </button>
                <button
                  type="button"
                  aria-pressed={modoRegistro}
                  onClick={() => {
                    setModoRegistro(true);
                    setErrorMsg(null);
                    setMensaje(null);
                  }}
                  className={`rounded-lg px-3 py-2.5 text-sm font-bold transition ${
                    modoRegistro
                      ? 'bg-white text-[#0F52BA] shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Crear cuenta
                </button>
              </div>
            )}

            {modoRecuperacion ? (
              <PasswordRecoveryForm
                emailInicial={email}
                onCancel={() => {
                  setModoRecuperacion(false);
                  setErrorMsg(null);
                  setMensaje(null);
                }}
                onSuccess={onSuccess}
              />
            ) : (
              <>
                <form
                  onSubmit={pasoVerificacion ? handleVerificarCodigo : handleSubmit}
                  className="space-y-4"
                >
              {pasoVerificacion ? (
                <div>
                  <label htmlFor="verification-code" className="mb-1.5 block text-sm font-bold text-slate-700">
                    Código de verificación
                  </label>
                  <input
                    id="verification-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    required
                    minLength={6}
                    maxLength={6}
                    pattern="[0-9]{6}"
                    value={codigoVerificacion}
                    onChange={(e) => setCodigoVerificacion(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    aria-describedby="verification-code-help"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-4 text-center text-2xl font-extrabold tracking-[0.55em] text-[#17243b] placeholder:text-slate-300 transition focus:border-[#0F52BA] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0F52BA]/10"
                  />
                  <p id="verification-code-help" className="mt-2 text-sm text-slate-500">
                    El código tiene 6 números y puede tardar unos minutos en llegar.
                  </p>
                </div>
              ) : modoRegistro && (
                <>
                  <div>
                    <label htmlFor="login-name" className="mb-1.5 block text-sm font-bold text-slate-700">
                      Nombre
                    </label>
                    <input
                      id="login-name"
                      type="text"
                      autoComplete="name"
                      required
                      value={nombre}
                      onChange={(e) => setNombre(e.target.value)}
                      placeholder="Franco"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-base text-[#17243b] placeholder:text-slate-400 transition focus:border-[#0F52BA] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0F52BA]/10"
                    />
                  </div>
                  <div>
                    <label htmlFor="login-surname" className="mb-1.5 block text-sm font-bold text-slate-700">
                      Apellido
                    </label>
                    <input
                      id="login-surname"
                      type="text"
                      autoComplete="family-name"
                      required
                      value={apellido}
                      onChange={(e) => setApellido(e.target.value)}
                      placeholder="Martinez"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-base text-[#17243b] placeholder:text-slate-400 transition focus:border-[#0F52BA] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0F52BA]/10"
                    />
                  </div>
                </>
              )}

              {!pasoVerificacion && (
                <>
                  <div>
                    <label htmlFor="login-email" className="mb-1.5 block text-sm font-bold text-slate-700">
                      Correo electrónico
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="correo@ejemplo.com"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-base text-[#17243b] placeholder:text-slate-400 transition focus:border-[#0F52BA] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0F52BA]/10"
                    />
                  </div>

                  <div>
                    <label htmlFor="login-password" className="mb-1.5 block text-sm font-bold text-slate-700">
                      Contraseña
                    </label>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={mostrarPassword ? 'text' : 'password'}
                        autoComplete={modoRegistro ? 'new-password' : 'current-password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={modoRegistro ? 'Al menos 6 caracteres' : 'Tu contraseña'}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 pr-12 text-base text-[#17243b] placeholder:text-slate-400 transition focus:border-[#0F52BA] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0F52BA]/10"
                      />
                      <button
                        type="button"
                        onClick={() => setMostrarPassword((visible) => !visible)}
                        aria-label={mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                        className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-slate-500 transition hover:text-[#0F52BA]"
                      >
                        {mostrarPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                      </button>
                    </div>
                  </div>

                  {modoRegistro && (
                    <div>
                      <label htmlFor="confirm-password" className="mb-1.5 block text-sm font-bold text-slate-700">
                        Confirmar contraseña
                      </label>
                      <div className="relative">
                        <input
                          id="confirm-password"
                          type={mostrarPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          minLength={6}
                          value={confirmarPassword}
                          onChange={(e) => setConfirmarPassword(e.target.value)}
                          placeholder="Repetí tu contraseña"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 pr-12 text-base text-[#17243b] placeholder:text-slate-400 transition focus:border-[#0F52BA] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0F52BA]/10"
                        />
                        <button
                          type="button"
                          onClick={() => setMostrarPassword((visible) => !visible)}
                          aria-label={mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                          className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-slate-500 transition hover:text-[#0F52BA]"
                        >
                          {mostrarPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}

              {errorMsg && (
                <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                  {errorMsg}
                </p>
              )}

              {mensaje && (
                <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
                  {mensaje}
                </p>
              )}

              <button
                type="submit"
                disabled={cargando}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0F52BA] px-4 py-3 text-base font-bold text-white shadow-lg shadow-[#0F52BA]/20 transition hover:-translate-y-0.5 hover:bg-[#0C4296] hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
              >
                {pasoVerificacion ? (
                  <>
                    <Shield className="h-5 w-5" />
                    {cargando ? 'Verificando código...' : 'Verificar cuenta'}
                  </>
                ) : modoRegistro ? (
                  <>
                    <UserPlus className="h-5 w-5" />
                    {cargando ? 'Creando cuenta...' : 'Crear cuenta'}
                  </>
                ) : (
                  <>
                    <LogIn className="h-5 w-5" />
                    {cargando ? 'Ingresando...' : 'Iniciar sesión'}
                  </>
                )}
              </button>
                </form>

                {pasoVerificacion ? (
                  <div className="mt-5 flex flex-col items-center gap-3 text-center text-sm">
                    <p className="text-slate-600">¿No te llegó el código?</p>
                    <button
                      type="button"
                      onClick={handleReenviarCodigo}
                      disabled={cargando}
                      className="font-bold text-[#0F52BA] transition hover:text-[#0B3F8E] hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Reenviar código
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPasoVerificacion(false);
                        setCodigoVerificacion('');
                        setErrorMsg(null);
                        setMensaje(null);
                      }}
                      disabled={cargando}
                      className="text-slate-500 transition hover:text-slate-800 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Volver al registro
                    </button>
                  </div>
                ) : (
                  <div>
                    <div className="mt-5 flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50 p-4 text-sm leading-relaxed text-slate-600">
                      <Shield className="mt-0.5 h-5 w-5 shrink-0 text-[#68891e]" />
                      <span>
                        Tus datos se usan para gestionar tu cuenta y facilitar tus consultas en nuestras sucursales.
                      </span>
                    </div>
                    {!modoRegistro && (
                      <button
                        type="button"
                        onClick={() => {
                          setModoRecuperacion(true);
                          setErrorMsg(null);
                          setMensaje(null);
                        }}
                        className="mt-4 text-sm font-bold text-[#0F52BA] transition hover:text-[#0B3F8E] hover:underline"
                      >
                        Olvidé mi contraseña
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}   