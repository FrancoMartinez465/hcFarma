import { useEffect, useState } from 'react';
import { Camera, Eye, EyeOff, KeyRound, Save, PackageCheck, UserCheck, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSucursal } from '../context/SucursalContext';
import { supabase } from '../lib/supabase';
import { formatearPesos } from '../lib/whatsapp';
import type { PedidoItemResumen, PedidoResumen } from '../types/database';
import { PasswordRecoveryForm } from '../components/PasswordRecoveryForm';
import { mensajeErrorEnEspanol } from '../lib/errorMessages';
import { validarDireccionCordoba } from '../lib/addressValidation';
import {
  direccionHabitualVacia,
  formatearDireccionHabitual,
  parsearDireccionHabitual,
  type DireccionHabitual,
} from '../lib/address';
import type { ResultadoValidacionDireccion } from '../lib/addressValidation';

interface PedidoConItems extends PedidoResumen {
  items: PedidoItemResumen[];
}

export function MiCuentaPage() {
  const { user, perfil, refreshPerfil } = useAuth();
  const { sucursales, sucursalActiva } = useSucursal();

  const [nombre, setNombre] = useState('');
  const [direccion, setDireccion] = useState<DireccionHabitual>(direccionHabitualVacia);
  const [sucursalId, setSucursalId] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [avisoGuardado, setAvisoGuardado] = useState<string | null>(null);
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);
  const [avisoValidacionDireccion, setAvisoValidacionDireccion] =
    useState<ResultadoValidacionDireccion | null>(null);
  const [subiendoAvatar, setSubiendoAvatar] = useState(false);
  const [avisoAvatar, setAvisoAvatar] = useState<string | null>(null);
  const [errorAvatar, setErrorAvatar] = useState<string | null>(null);
  const [cambioPasswordAbierto, setCambioPasswordAbierto] = useState(false);
  const [avisoPassword, setAvisoPassword] = useState<string | null>(null);
  const [verificacionPasswordAbierta, setVerificacionPasswordAbierta] = useState(false);
  const [passwordActual, setPasswordActual] = useState('');
  const [verificandoPassword, setVerificandoPassword] = useState(false);
  const [correoVisible, setCorreoVisible] = useState(false);
  const [errorVerificacion, setErrorVerificacion] = useState<string | null>(null);

  const [pedidos, setPedidos] = useState<PedidoConItems[]>([]);
  const [cargandoPedidos, setCargandoPedidos] = useState(true);
  const hayDatosDireccion = Boolean(
    direccion.calle.trim() ||
      direccion.numero.trim() ||
      direccion.barrio.trim() ||
      direccion.codigoPostal.trim() ||
      direccion.referencias.trim()
  );

  const actualizarCampoDireccion = <K extends keyof DireccionHabitual,>(
    campo: K,
    valor: string
  ) => {
    setDireccion((actual) => ({ ...actual, [campo]: valor }));
    setAvisoValidacionDireccion(null);
    setErrorGuardado(null);
  };

  useEffect(() => {
    const nombrePerfil = perfil?.nombre?.trim() ?? '';
    const parteLocalCorreo = user?.email?.split('@')[0]?.toLowerCase();
    const nombreMetadata =
      typeof user?.user_metadata?.nombre === 'string'
        ? user.user_metadata.nombre.trim()
        : '';
    const esNombreReal = (value: string) =>
      value.length > 0 &&
      value.toLowerCase() !== 'cliente' &&
      value.toLowerCase() !== parteLocalCorreo;

    setNombre(
      esNombreReal(nombrePerfil)
        ? nombrePerfil
        : esNombreReal(nombreMetadata)
          ? nombreMetadata
          : ''
    );
    setDireccion(parsearDireccionHabitual(perfil?.direccion_habitual ?? null));
    setSucursalId(perfil?.sucursal_preferida_id || sucursalActiva?.id || '');
  }, [perfil, user, sucursalActiva]);

  useEffect(() => {
    let mounted = true;
    if (!user) return;

    async function cargarHistorial() {
      setCargandoPedidos(true);
      const { data: rowsPedidos } = await supabase
        .from('pedidos')
        .select('*')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false })
        .limit(20);

      if (!mounted) return;

      const listaPedidos = (rowsPedidos as PedidoResumen[] | null) ?? [];
      if (listaPedidos.length === 0) {
        setPedidos([]);
        setCargandoPedidos(false);
        return;
      }

      const ids = listaPedidos.map((p) => p.id);
      const { data: rowsItems } = await supabase
        .from('pedido_items')
        .select('*')
        .in('pedido_id', ids);

      if (!mounted) return;

      const itemsPorPedido = new Map<string, PedidoItemResumen[]>();
      for (const it of (rowsItems as PedidoItemResumen[] | null) ?? []) {
        const arr = itemsPorPedido.get(it.pedido_id) ?? [];
        arr.push(it);
        itemsPorPedido.set(it.pedido_id, arr);
      }

      setPedidos(
        listaPedidos.map((p) => ({
          ...p,
          items: itemsPorPedido.get(p.id) ?? [],
        }))
      );
      setCargandoPedidos(false);
    }

    cargarHistorial();
    return () => {
      mounted = false;
    };
  }, [user]);

  const guardarPerfil = async () => {
    if (!user) return;
    const direccionFormateada = hayDatosDireccion
      ? formatearDireccionHabitual(direccion)
      : '';
    setGuardando(true);
    setAvisoGuardado(null);
    setErrorGuardado(null);
    setAvisoValidacionDireccion(null);

    try {
      if (direccionFormateada) {
        const resultado = await validarDireccionCordoba(direccion);
        if (
          !resultado.coincidenciaExacta ||
          (direccion.barrio.trim() && !resultado.barrioCoincide)
        ) {
          setAvisoValidacionDireccion(resultado);
          return;
        }
      }

      const { error } = await supabase.from('perfiles').upsert(
        {
          user_id: user.id,
          nombre: nombre.trim() || 'Cliente',
          telefono: perfil?.telefono ?? null,
          direccion_habitual: direccionFormateada || null,
          sucursal_preferida_id: sucursalId || null,
        },
        { onConflict: 'user_id' }
      );

      if (error) {
        setErrorGuardado(
          mensajeErrorEnEspanol(error, 'No se pudieron guardar los cambios. Intentá nuevamente.')
        );
        return;
      }
      await refreshPerfil();
      setAvisoGuardado('Datos guardados correctamente.');
      setTimeout(() => setAvisoGuardado(null), 2500);
    } catch (error) {
      setErrorGuardado(
        mensajeErrorEnEspanol(error, 'No se pudo validar la dirección. Intentá nuevamente.')
      );
    } finally {
      setGuardando(false);
    }
  };

  const handleGuardarPerfil = async (e: React.FormEvent) => {
    e.preventDefault();
    await guardarPerfil();
  };

  const handleVerificarPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email) {
      setErrorVerificacion('No se pudo identificar el correo de esta cuenta.');
      return;
    }

    setVerificandoPassword(true);
    setErrorVerificacion(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: passwordActual,
      });
      if (error) {
        setErrorVerificacion(
          mensajeErrorEnEspanol(error, 'La contraseña no es correcta. Revisala e intentá nuevamente.')
        );
        return;
      }
      setPasswordActual('');
      setCorreoVisible(true);
      setVerificacionPasswordAbierta(false);
    } catch (error) {
      setErrorVerificacion(
        mensajeErrorEnEspanol(error, 'No se pudo verificar la contraseña. Intentá nuevamente.')
      );
    } finally {
      setVerificandoPassword(false);
    }
  };

  if (!user) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12 text-center text-base text-slate-600">
        Iniciá sesión para ver tu perfil y tus solicitudes.
      </main>
    );
  }

  const avatarUrl =
    typeof user.user_metadata?.avatar_url === 'string'
      ? user.user_metadata.avatar_url
      : null;

  const handleSubirAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const archivo = input.files?.[0];
    input.value = '';
    if (!archivo) return;

    const tiposPermitidos = ['image/jpeg', 'image/png', 'image/webp'];
    if (!tiposPermitidos.includes(archivo.type)) {
      setErrorAvatar('La foto debe estar en formato JPG, PNG o WebP.');
      setAvisoAvatar(null);
      return;
    }
    if (archivo.size > 5 * 1024 * 1024) {
      setErrorAvatar('La foto no puede superar los 5 MB.');
      setAvisoAvatar(null);
      return;
    }

    setSubiendoAvatar(true);
    setErrorAvatar(null);
    setAvisoAvatar(null);

    try {
      const extension = archivo.type === 'image/jpeg' ? 'jpg' : archivo.type.split('/')[1];
      const path = `${user.id}/${Date.now()}.${extension}`;
      const { error: errorSubida } = await supabase.storage
        .from('avatars')
        .upload(path, archivo, {
          cacheControl: '3600',
          contentType: archivo.type,
          upsert: false,
        });
      if (errorSubida) {
        throw new Error(
          mensajeErrorEnEspanol(errorSubida, 'No se pudo subir la foto. Intentá nuevamente.')
        );
      }

      const url = supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
      const { error: errorMetadata } = await supabase.auth.updateUser({
        data: { ...user.user_metadata, avatar_url: url },
      });
      if (errorMetadata) {
        throw new Error(
          mensajeErrorEnEspanol(errorMetadata, 'No se pudo guardar la foto de perfil.')
        );
      }

      setAvisoAvatar('Foto de perfil actualizada.');
    } catch (err) {
      setErrorAvatar(mensajeErrorEnEspanol(err, 'No se pudo subir la foto. Intentá nuevamente.'));
    } finally {
      setSubiendoAvatar(false);
    }
  };

  const nombreSucursalPorId = (id: string) =>
    sucursales.find((s) => s.id === id)?.nombre ?? 'Sucursal';

  return (
    <main className="mx-auto grid max-w-6xl grid-cols-1 gap-5 px-4 py-6 md:gap-6 md:px-6 md:py-12 lg:grid-cols-12 lg:gap-8">
      <header className="flex flex-wrap items-center gap-5 lg:col-span-12">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-[#eaf2ff] text-[#0F52BA] shadow-md ring-1 ring-slate-200">
          {avatarUrl ? (
            <img src={avatarUrl} alt={`Foto de perfil de ${nombre || 'usuario'}`} className="h-full w-full object-cover" />
          ) : (
            <UserRound className="h-9 w-9" />
          )}
        </div>
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#17243b] md:text-4xl">
            Mi cuenta
          </h1>
          <p className="mt-1 text-base leading-relaxed text-slate-600">
            Actualizá tus datos y revisá las solicitudes que enviaste.
          </p>
          <label
            htmlFor="account-avatar-file"
            className={`mt-2 inline-flex cursor-pointer items-center gap-2 text-sm font-bold text-[#0F52BA] transition hover:text-[#0B3F8E] ${
              subiendoAvatar ? 'pointer-events-none opacity-50' : ''
            }`}
          >
            <Camera className="h-4 w-4" />
            {subiendoAvatar ? 'Subiendo foto...' : 'Cambiar foto de perfil'}
          </label>
          <input
            id="account-avatar-file"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={subiendoAvatar}
            onChange={handleSubirAvatar}
            className="sr-only"
          />
          {avisoAvatar && <p role="status" className="mt-1 text-sm font-semibold text-emerald-700">{avisoAvatar}</p>}
          {errorAvatar && <p role="alert" className="mt-1 text-sm font-semibold text-red-700">{errorAvatar}</p>}
        </div>
      </header>

      {/* Perfil */}
      <section className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 lg:col-span-12">
        <div className="mb-6 flex items-center gap-3">
          <UserCheck className="h-5 w-5 text-[#0F52BA]" />
          <h2 className="text-xl font-extrabold text-[#17243b]">Mis datos</h2>
        </div>

        <form onSubmit={handleGuardarPerfil} className="space-y-5">
          <div>
            <label className="mb-1.5 block text-base font-semibold text-slate-700">
              Nombre y apellido
            </label>
            <input
              type="text"
              required
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base focus:border-[#0F52BA] focus:outline-none"
            />
          </div>

          <div className="rounded-2xl border border-[#dbe8f8] bg-[#f7faff] p-4 sm:p-5">
            <div className="mb-4">
              <h3 className="text-base font-bold text-[#17243b]">Dirección habitual</h3>
              <p className="mt-1 text-sm text-slate-500">
                Completá la ubicación para facilitar la entrega.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
              <div className="sm:col-span-4">
                <label htmlFor="account-address-street" className="mb-1.5 block text-sm font-medium text-slate-600">
                  Calle o avenida
                </label>
                <input
                  id="account-address-street"
                  type="text"
                  autoComplete="address-line1"
                  required={hayDatosDireccion}
                  value={direccion.calle}
                  onChange={(event) => actualizarCampoDireccion('calle', event.target.value)}
                  placeholder="Ej.: Avenida Colón"
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base focus:border-[#0F52BA] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="account-address-number" className="mb-1.5 block text-sm font-medium text-slate-600">
                  Número
                </label>
                <input
                  id="account-address-number"
                  type="text"
                  inputMode="numeric"
                  required={hayDatosDireccion}
                  value={direccion.numero}
                  onChange={(event) => actualizarCampoDireccion('numero', event.target.value)}
                  placeholder="513"
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base focus:border-[#0F52BA] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="account-address-neighborhood" className="mb-1.5 block text-sm font-medium text-slate-600">
                  Barrio <span className="font-normal text-slate-400">(opcional)</span>
                </label>
                <input
                  id="account-address-neighborhood"
                  type="text"
                  autoComplete="address-level3"
                  value={direccion.barrio}
                  onChange={(event) => actualizarCampoDireccion('barrio', event.target.value)}
                  placeholder="Ej.: Alberdi"
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base focus:border-[#0F52BA] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="account-address-locality" className="mb-1.5 block text-sm font-medium text-slate-600">
                  Localidad
                </label>
                <input
                  id="account-address-locality"
                  type="text"
                  autoComplete="address-level2"
                  required={hayDatosDireccion}
                  value={direccion.localidad}
                  onChange={(event) => actualizarCampoDireccion('localidad', event.target.value)}
                  placeholder="Córdoba Capital"
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base focus:border-[#0F52BA] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="account-address-postcode" className="mb-1.5 block text-sm font-medium text-slate-600">
                  Código postal <span className="font-normal text-slate-400">(opcional)</span>
                </label>
                <input
                  id="account-address-postcode"
                  type="text"
                  autoComplete="postal-code"
                  value={direccion.codigoPostal}
                  onChange={(event) =>
                    actualizarCampoDireccion('codigoPostal', event.target.value)
                  }
                  placeholder="Ej.: X5000"
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base focus:border-[#0F52BA] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="account-address-reference" className="mb-1.5 block text-sm font-medium text-slate-600">
                  Piso, departamento o referencia <span className="font-normal text-slate-400">(opcional)</span>
                </label>
                <input
                  id="account-address-reference"
                  type="text"
                  autoComplete="address-line3"
                  value={direccion.referencias}
                  onChange={(event) =>
                    actualizarCampoDireccion('referencias', event.target.value)
                  }
                  placeholder="Piso 2, departamento B"
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base focus:border-[#0F52BA] focus:outline-none"
                />
              </div>
            </div>
            <p className="mt-4 border-t border-[#dbe8f8] pt-3 text-xs leading-relaxed text-slate-500">
              Validamos calle y altura con Georef. El barrio se comprueba por separado y queda como referencia para la entrega.{' '}
              <a
                href="https://datos.gob.ar/"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-[#0F52BA] underline"
              >
                Georef
              </a>
              {' · '}
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-[#0F52BA] underline"
              >
                OpenStreetMap
              </a>
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-base font-semibold text-slate-700">
              Sucursal preferida
            </label>
            <select
              value={sucursalId}
              onChange={(e) => setSucursalId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base focus:border-[#0F52BA] focus:outline-none"
            >
              {sucursales.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nombre}
                </option>
              ))}
            </select>
          </div>

          {avisoGuardado && (
            <p role="status" className="rounded-xl bg-[#eef5df] px-4 py-3 text-base font-semibold text-[#4e680b]">
              {avisoGuardado}
            </p>
          )}

          {errorGuardado && (
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-base font-semibold text-red-700">
              {errorGuardado}
            </p>
          )}

          {avisoValidacionDireccion && (
            <div role="alert" className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              {!avisoValidacionDireccion.coincidenciaExacta && (
                <p className="font-semibold">
                  {avisoValidacionDireccion.consultaDisponible
                    ? 'Georef no encontró una coincidencia exacta para esta calle y altura.'
                    : 'No pudimos consultar Georef en este momento.'}
                </p>
              )}
              {direccion.barrio.trim() && !avisoValidacionDireccion.barrioCoincide && (
                <p className="font-semibold">
                  {avisoValidacionDireccion.consultaBarrioDisponible
                    ? `No encontramos “${direccion.barrio.trim()}” como barrio de Córdoba Capital.`
                    : 'No pudimos verificar el barrio en este momento.'}
                </p>
              )}
              <p>La dirección no se guardó. Revisá los datos indicados y volvé a intentar.</p>
              {avisoValidacionDireccion.sugerencias.length > 0 && (
                <div>
                  <p className="mb-1 font-semibold">Calles parecidas en Córdoba Capital:</p>
                  <ul className="list-inside list-disc space-y-1">
                    {avisoValidacionDireccion.sugerencias.map((sugerencia) => (
                      <li key={sugerencia}>{sugerencia}</li>
                    ))}
                  </ul>
                </div>
              )}
              {avisoValidacionDireccion.sugerenciasBarrio.length > 0 && (
                <div>
                  <p className="mb-1 font-semibold">Barrios parecidos:</p>
                  <ul className="list-inside list-disc space-y-1">
                    {avisoValidacionDireccion.sugerenciasBarrio.map((sugerencia) => (
                      <li key={sugerencia}>{sugerencia}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={guardando}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0F52BA] px-4 py-3 text-base font-bold text-white transition hover:bg-[#0C4296] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {guardando ? 'Guardando...' : 'Guardar cambios'}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-100 pt-5">
          {avisoPassword && (
            <p role="status" className="mb-3 rounded-xl bg-[#eef5df] px-4 py-3 text-sm font-semibold text-[#4e680b]">
              {avisoPassword}
            </p>
          )}
          {!correoVisible && !verificacionPasswordAbierta && (
            <button
              type="button"
              onClick={() => setVerificacionPasswordAbierta(true)}
              className="inline-flex items-center gap-2 text-sm font-bold text-[#0F52BA] transition hover:text-[#0B3F8E]"
            >
              <KeyRound className="h-4 w-4" />
              Ver correo y cambiar contraseña
            </button>
          )}
          {verificacionPasswordAbierta && !correoVisible && (
            <form onSubmit={handleVerificarPassword} className="space-y-3">
              <label
                htmlFor="account-current-password"
                className="block text-sm font-semibold text-slate-700"
              >
                Ingresá tu contraseña actual para ver el correo de la cuenta.
              </label>
              <input
                id="account-current-password"
                type="password"
                autoComplete="current-password"
                required
                value={passwordActual}
                onChange={(event) => setPasswordActual(event.target.value)}
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base focus:border-[#0F52BA] focus:outline-none"
              />
              {errorVerificacion && (
                <p role="alert" className="text-sm font-semibold text-red-700">
                  {errorVerificacion}
                </p>
              )}
              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={verificandoPassword}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0F52BA] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
                >
                  <Eye className="h-4 w-4" />
                  {verificandoPassword ? 'Verificando...' : 'Verificar contraseña'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setVerificacionPasswordAbierta(false);
                    setPasswordActual('');
                    setErrorVerificacion(null);
                  }}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancelar
                </button>
              </div>
            </form>
          )}
          {correoVisible && !cambioPasswordAbierto && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Correo de la cuenta
                  </p>
                  <p className="break-all font-semibold text-slate-800">{user.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCorreoVisible(false);
                    setCambioPasswordAbierto(false);
                  }}
                  aria-label="Ocultar correo"
                  className="shrink-0 rounded-lg p-2 text-slate-500 hover:bg-white hover:text-slate-800"
                >
                  <EyeOff className="h-5 w-5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAvisoPassword(null);
                  setCambioPasswordAbierto(true);
                }}
                className="inline-flex items-center gap-2 text-sm font-bold text-[#0F52BA] transition hover:text-[#0B3F8E]"
              >
                <KeyRound className="h-4 w-4" />
                Cambiar contraseña
              </button>
            </div>
          )}
          {correoVisible && cambioPasswordAbierto && (
            <PasswordRecoveryForm
              emailInicial={user.email ?? ''}
              correoDeCuenta={user.email ?? ''}
              onCancel={() => setCambioPasswordAbierto(false)}
              onSuccess={() => {
                setCambioPasswordAbierto(false);
                setAvisoPassword('Contraseña actualizada correctamente.');
              }}
            />
          )}
        </div>
      </section>

      {/* Historial de solicitudes */}
      <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 lg:col-span-12">
        <div className="flex items-center gap-3">
          <PackageCheck className="h-5 w-5 text-[#7A9E1D]" />
          <h2 className="text-xl font-extrabold text-[#17243b]">
            Mis solicitudes por WhatsApp
          </h2>
        </div>

        {cargandoPedidos ? (
          <p className="text-base text-slate-500">Cargando historial...</p>
        ) : pedidos.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-6 text-center text-base text-slate-600">
            Todavía no enviaste solicitudes desde la web.
          </p>
        ) : (
          <div className="space-y-3">
            {pedidos.map((ped) => (
              <div key={ped.id} className="space-y-3 rounded-xl border border-slate-200 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-sm font-bold text-[#0F52BA]">
                      #{ped.id.slice(0, 8)}
                    </span>
                    <span className="mx-2 text-slate-300">•</span>
                    <span className="text-sm font-semibold text-slate-800">
                      {nombreSucursalPorId(ped.sucursal_id)}
                    </span>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-700">
                    {ped.estado}
                  </span>
                </div>

                <ul className="space-y-1.5 border-t border-slate-100 pt-3 text-base text-slate-600">
                  {ped.items.map((it) => (
                    <li key={it.id} className="flex justify-between">
                      <span>
                        {it.cantidad}x {it.nombre_producto}
                      </span>
                      <span className="font-medium">
                        {formatearPesos(it.precio_unitario * it.cantidad)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-sm">
                  <span className="text-slate-500">
                    {new Date(ped.created_at).toLocaleString('es-AR')}
                  </span>
                  <span className="text-sm font-extrabold text-[#0B132B]">
                    Total estimado: {formatearPesos(ped.total_estimado)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}