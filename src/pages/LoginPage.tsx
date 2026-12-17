import { useState } from 'react';
import { LogIn, UserPlus, Shield, MapPin, MessageCircle, PackageCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface LoginPageProps {
  onSuccess: () => void;
}

export function LoginPage({ onSuccess }: LoginPageProps) {
  const [modoRegistro, setModoRegistro] = useState(false);
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cargando, setCargando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setMensaje(null);
    setCargando(true);

    try {
      if (modoRegistro) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { nombre: nombre.trim() || 'Cliente' },
          },
        });
        if (error) throw new Error(error.message);

        if (data.user) {
          await supabase.from('perfiles').upsert(
            {
              user_id: data.user.id,
              nombre: nombre.trim() || email.split('@')[0],
              telefono: telefono.trim() || null,
            },
            { onConflict: 'user_id' }
          );
        }

        setMensaje(
          'Cuenta creada. Si tu proyecto tiene confirmación por correo activada, revisá tu email; si no, ya podés ingresar.'
        );
        setModoRegistro(false);
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw new Error(error.message);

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
      setErrorMsg(err instanceof Error ? err.message : 'Error de autenticación.');
    } finally {
      setCargando(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="grid overflow-hidden rounded-[1.75rem] border border-slate-200 bg-white shadow-xl shadow-slate-900/5 lg:grid-cols-[1.05fr_0.95fr]">
        <section className="relative overflow-hidden bg-[#14233b] px-7 py-9 text-white sm:px-10 sm:py-12 lg:px-12">
          <div className="relative z-10">
            <div className="mb-10 flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0F52BA] text-lg font-black">
                HC
              </span>
              <div>
                <p className="text-xl font-extrabold tracking-tight">HC Farma</p>
                <p className="text-sm text-slate-300">Farmacias en Córdoba</p>
              </div>
            </div>
            <p className="mb-3 text-sm font-bold uppercase tracking-[0.16em] text-[#b8d2fa]">
              Atención simple y cercana
            </p>
            <h2 className="max-w-lg text-3xl font-extrabold leading-tight sm:text-4xl">
              Tus productos y solicitudes, en un solo lugar.
            </h2>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-slate-300 sm:text-lg">
              Ingresá para guardar tus datos de contacto y consultar el historial de tus solicitudes.
            </p>

            <div className="mt-9 space-y-4">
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

        <section className="px-6 py-9 sm:px-10 sm:py-12 lg:px-12">
          <div className="mx-auto max-w-md">
            <div className="mb-8">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#eaf2ff] px-3 py-1.5 text-sm font-semibold text-[#0F52BA]">
                <Shield className="h-4 w-4" />
                Acceso seguro
              </span>
              <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-[#17243b] sm:text-4xl">
                {modoRegistro ? 'Crear cuenta' : 'Bienvenido/a'}
              </h1>
              <p className="mt-2 text-base leading-relaxed text-slate-600">
                {modoRegistro
                  ? 'Completá tus datos para crear tu cuenta de cliente.'
                  : 'Ingresá a tu cuenta para continuar.'}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {modoRegistro && (
                <>
                  <div>
                    <label htmlFor="login-name" className="mb-1.5 block text-base font-semibold text-slate-700">
                      Nombre y apellido
                    </label>
                    <input
                      id="login-name"
                      type="text"
                      autoComplete="name"
                      required
                      value={nombre}
                      onChange={(e) => setNombre(e.target.value)}
                      placeholder="Tu nombre completo"
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base text-[#17243b] placeholder:text-slate-400 transition focus:border-[#0F52BA] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="login-phone" className="mb-1.5 block text-base font-semibold text-slate-700">
                      Teléfono <span className="font-normal text-slate-500">(opcional)</span>
                    </label>
                    <input
                      id="login-phone"
                      type="tel"
                      autoComplete="tel"
                      value={telefono}
                      onChange={(e) => setTelefono(e.target.value)}
                      placeholder="351 555 1234"
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base text-[#17243b] placeholder:text-slate-400 transition focus:border-[#0F52BA] focus:outline-none"
                    />
                  </div>
                </>
              )}

              <div>
                <label htmlFor="login-email" className="mb-1.5 block text-base font-semibold text-slate-700">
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
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base text-[#17243b] placeholder:text-slate-400 transition focus:border-[#0F52BA] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="mb-1.5 block text-base font-semibold text-slate-700">
                  Contraseña
                </label>
                <input
                  id="login-password"
                  type="password"
                  autoComplete={modoRegistro ? 'new-password' : 'current-password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base text-[#17243b] placeholder:text-slate-400 transition focus:border-[#0F52BA] focus:outline-none"
                />
              </div>

              {errorMsg && (
                <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-base font-medium text-red-700">
                  {errorMsg}
                </p>
              )}

              {mensaje && (
                <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-base font-medium text-emerald-800">
                  {mensaje}
                </p>
              )}

              <button
                type="submit"
                disabled={cargando}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0F52BA] px-4 py-3 text-base font-bold text-white shadow-sm transition hover:bg-[#0C4296] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {modoRegistro ? (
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

            <div className="mt-6 border-t border-slate-100 pt-5 text-center">
              <p className="text-base text-slate-600">
                {modoRegistro ? '¿Ya tenés cuenta?' : '¿Todavía no tenés cuenta?'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setModoRegistro((prev) => !prev);
                  setErrorMsg(null);
                  setMensaje(null);
                }}
                className="mt-1 text-base font-bold text-[#0F52BA] transition hover:text-[#0B3F8E] hover:underline"
              >
                {modoRegistro ? 'Iniciar sesión' : 'Crear una cuenta'}
              </button>
            </div>

            <div className="mt-6 flex items-start gap-3 rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-600">
              <Shield className="mt-0.5 h-5 w-5 shrink-0 text-[#68891e]" />
              <span>
                Personal de farmacia: ingresá con tu usuario habilitado para acceder a las herramientas de gestión.
              </span>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}   