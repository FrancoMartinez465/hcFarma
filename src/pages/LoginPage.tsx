import { useEffect, useState } from 'react';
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
import { FondoMarca } from '../components/FondoMarca';
import logoHc from '../assets/logo-hc.svg';
import { mensajeErrorEnEspanol } from '../lib/errorMessages';

const VENTAJAS = [
  { icono: PackageCheck, texto: 'Consultá disponibilidad por sucursal' },
  { icono: MessageCircle, texto: 'Coordiná tu solicitud por WhatsApp' },
  { icono: MapPin, texto: 'Elegí entre nuestras tres sucursales' },
];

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

  // El campo del código aparece arriba: evita que quede tapado por el encabezado en celulares
  useEffect(() => {
    if (pasoVerificacion) window.scrollTo(0, 0);
  }, [pasoVerificacion]);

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

  const titulo = modoRecuperacion
    ? 'Recuperá el acceso a tu cuenta'
    : modoRegistro
    ? 'Tu farmacia de confianza, más cerca'
    : 'Tus productos y solicitudes, en un solo lugar';

  return (
    <main className="mx-auto w-full max-w-6xl md:px-6 md:py-12">
      <div className="overflow-hidden bg-white md:rounded-3xl md:shadow-[0_24px_60px_rgba(10,47,158,0.16)] lg:grid lg:min-h-[40rem] lg:grid-cols-2">
        {/* Panel de marca */}
        <section className="relative overflow-hidden bg-gradient-to-br from-[#0A2F9E] to-[#1F78CF] text-white">
          <FondoMarca className="bottom-0 right-0 h-full w-56 lg:w-80" />
          <div className="relative flex h-full flex-col px-5 pb-16 pt-7 md:px-10 md:pt-10 lg:justify-center lg:py-12 lg:pr-20">
            <img
              src={logoHc}
              alt="HC Farma"
              className="hidden h-24 w-24 rounded-2xl bg-white p-3 lg:block"
            />
            <h2 className="max-w-[17rem] text-2xl font-extrabold leading-tight md:max-w-md lg:mt-8 lg:text-4xl">
              {titulo}
            </h2>
            <ul className="mt-8 hidden space-y-5 lg:block">
              {VENTAJAS.map(({ icono: Icono, texto }) => (
                <li key={texto} className="flex items-center gap-3.5 text-lg text-blue-50">
                  <Icono className="h-6 w-6 shrink-0 text-[#b9e35f]" strokeWidth={1.8} />
                  {texto}
                </li>
              ))}
            </ul>
          </div>
          {/* Corte en diagonal con la línea verde del cartel */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-11 bg-[#8ABA25] [clip-path:polygon(0_100%,100%_0,100%_100%)] lg:inset-y-0 lg:left-auto lg:right-0 lg:h-auto lg:w-16 lg:[clip-path:polygon(100%_0,100%_100%,0_100%)]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 -bottom-1.5 h-11 bg-white [clip-path:polygon(0_100%,100%_0,100%_100%)] lg:inset-y-0 lg:-right-2 lg:left-auto lg:h-auto lg:w-16 lg:[clip-path:polygon(100%_0,100%_100%,0_100%)]"
          />
        </section>

        <section className="relative px-5 pb-10 pt-4 md:px-10 lg:flex lg:flex-col lg:justify-center lg:py-12">
          <div className="mx-auto w-full max-w-md">
            <div className={modoRecuperacion ? 'sr-only' : 'mb-6'}>
              <h1 className="text-2xl font-extrabold tracking-tight text-[#17243b] md:text-3xl">
                {modoRecuperacion
                  ? 'Recuperá tu contraseña'
                  : pasoVerificacion
                  ? 'Verificá tu correo'
                  : modoRegistro
                    ? 'Creá tu cuenta'
                    : 'Hola de nuevo'}
              </h1>
              <p className="mt-1 text-base leading-relaxed text-slate-600">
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
              <div className="mb-6 grid grid-cols-2 border-b border-slate-200" role="group" aria-label="Tipo de acceso">
                <button
                  type="button"
                  aria-pressed={!modoRegistro}
                  onClick={() => {
                    setModoRegistro(false);
                    setErrorMsg(null);
                    setMensaje(null);
                  }}
                  className={`-mb-px min-h-12 cursor-pointer border-b-[3px] px-3 transition ${
                    !modoRegistro
                      ? 'border-[#8ABA25] text-[#0F52BA]'
                      : 'border-transparent text-slate-600 hover:text-[#0F52BA]'
                  }`}
                >
                  <span className="font-bold">Iniciar sesión</span>
                </button>
                <button
                  type="button"
                  aria-pressed={modoRegistro}
                  onClick={() => {
                    setModoRegistro(true);
                    setErrorMsg(null);
                    setMensaje(null);
                  }}
                  className={`-mb-px min-h-12 cursor-pointer border-b-[3px] px-3 transition ${
                    modoRegistro
                      ? 'border-[#8ABA25] text-[#0F52BA]'
                      : 'border-transparent text-slate-600 hover:text-[#0F52BA]'
                  }`}
                >
                  <span className="font-bold">Crear cuenta</span>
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
                    className="w-full rounded-lg border border-slate-300 bg-white px-4 py-4 text-center text-2xl font-extrabold tracking-[0.55em] text-[#17243b] placeholder:text-slate-300 transition focus:border-[#0F52BA] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0F52BA]/10"
                  />
                  <p id="verification-code-help" className="mt-2 text-sm text-slate-500">
                    El código tiene 6 números y puede tardar unos minutos en llegar.
                  </p>
                </div>
              ) : modoRegistro && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="login-name" className="mb-1.5 block text-sm font-bold text-slate-700">
                      Nombre
                    </label>
                    <input
                      id="login-name"
                      type="text"
                      autoComplete="given-name"
                      required
                      value={nombre}
                      onChange={(e) => setNombre(e.target.value)}
                      placeholder="Franco"
                      className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base text-[#17243b] placeholder:text-slate-500 transition focus:border-[#0F52BA] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0F52BA]/10"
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
                      className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base text-[#17243b] placeholder:text-slate-500 transition focus:border-[#0F52BA] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0F52BA]/10"
                    />
                  </div>
                </div>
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
                      className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base text-[#17243b] placeholder:text-slate-500 transition focus:border-[#0F52BA] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0F52BA]/10"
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
                        className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 pr-12 text-base text-[#17243b] placeholder:text-slate-500 transition focus:border-[#0F52BA] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0F52BA]/10"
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

                  {!modoRegistro && (
                    <button
                      type="button"
                      onClick={() => {
                        setModoRecuperacion(true);
                        setErrorMsg(null);
                        setMensaje(null);
                      }}
                      className="-my-2 ml-auto flex min-h-11 cursor-pointer items-center text-[#0F52BA] hover:underline"
                    >
                      <span className="text-sm font-semibold">Olvidé mi contraseña</span>
                    </button>
                  )}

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
                          className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 pr-12 text-base text-[#17243b] placeholder:text-slate-500 transition focus:border-[#0F52BA] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0F52BA]/10"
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
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#0F52BA] px-4 py-3 text-base font-bold text-white transition hover:bg-[#0C4296] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {pasoVerificacion ? (
                  <>
                    <Shield className="h-5 w-5" />
                    <span className="font-bold">{cargando ? 'Verificando código...' : 'Verificar cuenta'}</span>
                  </>
                ) : modoRegistro ? (
                  <>
                    <UserPlus className="h-5 w-5" />
                    <span className="font-bold">{cargando ? 'Creando cuenta...' : 'Crear cuenta'}</span>
                  </>
                ) : (
                  <>
                    <LogIn className="h-5 w-5" />
                    <span className="font-bold">{cargando ? 'Ingresando...' : 'Iniciar sesión'}</span>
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
                  <p className="mt-4 text-center text-xs leading-relaxed text-slate-600">
                    Usamos tus datos para gestionar tu cuenta y tus consultas en nuestras sucursales.
                  </p>
                )}
              </>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}   