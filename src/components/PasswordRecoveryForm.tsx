import { useState } from 'react';
import { ArrowLeft, KeyRound, MailCheck, ShieldCheck } from 'lucide-react';
import { mensajeErrorEnEspanol } from '../lib/errorMessages';
import { supabase } from '../lib/supabase';

type PasoRecuperacion = 'correo' | 'codigo' | 'contrasena';

interface PasswordRecoveryFormProps {
  emailInicial: string;
  correoDeCuenta?: string;
  onCancel: () => void;
  onSuccess: () => void;
}

export function PasswordRecoveryForm({
  emailInicial,
  correoDeCuenta,
  onCancel,
  onSuccess,
}: PasswordRecoveryFormProps) {
  const [paso, setPaso] = useState<PasoRecuperacion>('correo');
  const [email, setEmail] = useState(emailInicial);
  const [codigo, setCodigo] = useState('');
  const [password, setPassword] = useState('');
  const [confirmarPassword, setConfirmarPassword] = useState('');
  const [cargando, setCargando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const enviarCodigo = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setMensaje(null);

    if (
      correoDeCuenta !== undefined &&
      email.trim().toLowerCase() !== correoDeCuenta.trim().toLowerCase()
    ) {
      setErrorMsg('Ingresá el correo electrónico asociado a tu cuenta.');
      return;
    }

    setCargando(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
      if (error) {
        throw new Error(
          mensajeErrorEnEspanol(error, 'No se pudo enviar el código. Intentá nuevamente.')
        );
      }
      setPaso('codigo');
      setMensaje(
        correoDeCuenta
          ? `Te enviamos un código a ${email.trim()}.`
          : 'Si el correo está registrado, vas a recibir un código de recuperación.'
      );
    } catch (err) {
      setErrorMsg(
        mensajeErrorEnEspanol(err, 'No se pudo enviar el código. Intentá nuevamente.')
      );
    } finally {
      setCargando(false);
    }
  };

  const reenviarCodigo = async () => {
    setErrorMsg(null);
    setMensaje(null);
    setCargando(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
      if (error) {
        throw new Error(
          mensajeErrorEnEspanol(error, 'No se pudo reenviar el código. Intentá nuevamente.')
        );
      }
      setMensaje('Si el correo está registrado, enviamos otro código.');
    } catch (err) {
      setErrorMsg(
        mensajeErrorEnEspanol(err, 'No se pudo reenviar el código. Intentá nuevamente.')
      );
    } finally {
      setCargando(false);
    }
  };

  const verificarCodigo = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setMensaje(null);
    setCargando(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: codigo,
        type: 'recovery',
      });
      if (error) {
        throw new Error(
          mensajeErrorEnEspanol(error, 'No se pudo verificar el código. Revisalo e intentá nuevamente.')
        );
      }
      setPaso('contrasena');
    } catch (err) {
      setErrorMsg(
        mensajeErrorEnEspanol(err, 'No se pudo verificar el código. Revisalo e intentá nuevamente.')
      );
    } finally {
      setCargando(false);
    }
  };

  const actualizarContrasena = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setMensaje(null);

    if (password !== confirmarPassword) {
      setErrorMsg('Las contraseñas no coinciden.');
      return;
    }

    setCargando(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        throw new Error(
          mensajeErrorEnEspanol(
            error,
            'No se pudo actualizar la contraseña. Revisá que tenga al menos 6 caracteres.'
          )
        );
      }
      onSuccess();
    } catch (err) {
      setErrorMsg(
        mensajeErrorEnEspanol(
          err,
          'No se pudo actualizar la contraseña. Revisá que tenga al menos 6 caracteres.'
        )
      );
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3 rounded-2xl bg-[#f3f7fd] p-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#0F52BA] shadow-sm">
          {paso === 'correo' ? (
            <KeyRound className="h-5 w-5" />
          ) : paso === 'codigo' ? (
            <MailCheck className="h-5 w-5" />
          ) : (
            <ShieldCheck className="h-5 w-5" />
          )}
        </span>
        <div>
          <h2 className="font-bold text-[#17243b]">
            {paso === 'correo'
              ? 'Recuperá tu contraseña'
              : paso === 'codigo'
                ? 'Ingresá el código'
                : 'Elegí una nueva contraseña'}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">
            {paso === 'correo'
              ? 'Te enviaremos un código de verificación a tu correo.'
              : paso === 'codigo'
                ? `Escribí los 6 dígitos enviados a ${email.trim()}.`
                : 'Creá una contraseña nueva y confirmala para guardar el cambio.'}
          </p>
        </div>
      </div>

      {paso === 'correo' ? (
        <form onSubmit={enviarCodigo} className="space-y-4">
          <div>
            <label htmlFor="recovery-email" className="mb-1.5 block text-sm font-bold text-slate-700">
              Correo electrónico
            </label>
            <input
              id="recovery-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="correo@ejemplo.com"
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base text-[#17243b] placeholder:text-slate-500 transition focus:border-[#0F52BA] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0F52BA]/10"
            />
          </div>
          <button
            type="submit"
            disabled={cargando}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#0F52BA] px-4 py-3 font-bold text-white transition hover:bg-[#0C4296] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <MailCheck className="h-5 w-5" />
            <span className="font-bold">{cargando ? 'Enviando...' : 'Enviar código'}</span>
          </button>
        </form>
      ) : paso === 'codigo' ? (
        <form onSubmit={verificarCodigo} className="space-y-4">
          <div>
            <label htmlFor="recovery-code" className="mb-1.5 block text-sm font-bold text-slate-700">
              Código de recuperación
            </label>
            <input
              id="recovery-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              required
              minLength={6}
              maxLength={6}
              pattern="[0-9]{6}"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-4 text-center text-2xl font-extrabold tracking-[0.55em] text-[#17243b] placeholder:text-slate-300 transition focus:border-[#0F52BA] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0F52BA]/10"
            />
          </div>
          <button
            type="submit"
            disabled={cargando}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#0F52BA] px-4 py-3 font-bold text-white transition hover:bg-[#0C4296] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ShieldCheck className="h-5 w-5" />
            <span className="font-bold">{cargando ? 'Verificando...' : 'Verificar código'}</span>
          </button>
          <button
            type="button"
            onClick={reenviarCodigo}
            disabled={cargando}
            className="w-full text-sm font-bold text-[#0F52BA] hover:underline disabled:opacity-50"
          >
            Reenviar código
          </button>
        </form>
      ) : (
        <form onSubmit={actualizarContrasena} className="space-y-4">
          <div>
            <label htmlFor="recovery-new-password" className="mb-1.5 block text-sm font-bold text-slate-700">
              Nueva contraseña
            </label>
            <input
              id="recovery-new-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base text-[#17243b] transition focus:border-[#0F52BA] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0F52BA]/10"
            />
          </div>
          <div>
            <label htmlFor="recovery-confirm-password" className="mb-1.5 block text-sm font-bold text-slate-700">
              Confirmar nueva contraseña
            </label>
            <input
              id="recovery-confirm-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              value={confirmarPassword}
              onChange={(e) => setConfirmarPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base text-[#17243b] transition focus:border-[#0F52BA] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0F52BA]/10"
            />
          </div>
          <button
            type="submit"
            disabled={cargando}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#0F52BA] px-4 py-3 font-bold text-white transition hover:bg-[#0C4296] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span className="font-bold">
              {cargando ? 'Actualizando...' : 'Guardar nueva contraseña'}
            </span>
          </button>
        </form>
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
        type="button"
        onClick={onCancel}
        disabled={cargando}
        className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-slate-800 disabled:opacity-50"
      >
        <ArrowLeft className="h-4 w-4" />
        {correoDeCuenta ? 'Volver al perfil' : 'Volver a iniciar sesión'}
      </button>
    </div>
  );
}
