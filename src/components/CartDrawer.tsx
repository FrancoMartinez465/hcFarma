import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  X,
  Trash2,
  Plus,
  Minus,
  MessageCircle,
  Bike,
  Check,
  MapPin,
  Store,
  LogIn,
  ShoppingBag,
} from 'lucide-react';
import { MAX_POR_PRODUCTO, getPrecioEfectivo, useCart } from '../context/CartContext';
import { useSucursal } from '../context/SucursalContext';
import { useAuth } from '../context/AuthContext';
import { FondoMarca } from './FondoMarca';
import { supabase } from '../lib/supabase';
import { mensajeErrorEnEspanol } from '../lib/errorMessages';
import { construirUrlWhatsApp, formatearPesos } from '../lib/whatsapp';

interface CartDrawerProps {
  onIrALogin: () => void;
  onVerProductos: () => void;
}

const MODALIDADES = [
  { valor: 'retiro', titulo: 'Retiro en local', detalle: 'En la sucursal elegida', icono: Store },
  { valor: 'envio', titulo: 'Envío a domicilio', detalle: 'En Córdoba Capital', icono: Bike },
] as const;

function capitalizarPalabras(texto: string): string {
  return texto
    .split(' ')
    .map((parte) => {
      const limpia = parte.trim();
      if (!limpia) return '';
      return limpia[0].toUpperCase() + limpia.slice(1).toLowerCase();
    })
    .filter(Boolean)
    .join(' ');
}

function nombreSugeridoDesdeUsuario(user: User | null): string {
  if (!user) return '';

  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;

  const fullName =
    (typeof metadata.full_name === 'string' && metadata.full_name) ||
    (typeof metadata.name === 'string' && metadata.name) ||
    '';

  if (fullName.trim()) {
    return capitalizarPalabras(fullName.trim());
  }

  const firstName =
    (typeof metadata.first_name === 'string' && metadata.first_name) ||
    (typeof metadata.nombre === 'string' && metadata.nombre) ||
    '';
  const lastName =
    (typeof metadata.last_name === 'string' && metadata.last_name) ||
    (typeof metadata.family_name === 'string' && metadata.family_name) ||
    (typeof metadata.apellido === 'string' && metadata.apellido) ||
    '';

  const combinado = `${String(firstName).trim()} ${String(lastName).trim()}`.trim();
  if (combinado) {
    return capitalizarPalabras(combinado);
  }

  const alias = (user.email ?? '').split('@')[0] ?? '';
  const normalizado = alias.replace(/[._-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return capitalizarPalabras(normalizado);
}

export function CartDrawer({ onIrALogin, onVerProductos }: CartDrawerProps) {
  const {
    items,
    isOpen,
    closeCart,
    updateQty,
    removeItem,
    clearCart,
    subtotalEstimado,
  } = useCart();
  const { sucursalActiva } = useSucursal();
  const { user, perfil, refreshPerfil } = useAuth();

  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [tipoEntrega, setTipoEntrega] = useState<'retiro' | 'envio'>('retiro');
  const [direccionEnvio, setDireccionEnvio] = useState('');
  const [notas, setNotas] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [solicitudEnviada, setSolicitudEnviada] = useState<{
    userId: string;
    url: string;
    sucursal: string;
  } | null>(null);

  useEffect(() => {
    if (!user) {
      setNombre('');
      setTelefono('');
      setDireccionEnvio('');
      setNotas('');
      setTipoEntrega('retiro');
      return;
    }

    const nombrePerfil = perfil?.nombre?.trim() || '';
    const telefonoPerfil = perfil?.telefono?.trim() || '';
    const direccionPerfil = perfil?.direccion_habitual?.trim() || '';

    setNombre(nombrePerfil || nombreSugeridoDesdeUsuario(user));
    setTelefono(telefonoPerfil);
    setDireccionEnvio(direccionPerfil);
  }, [perfil?.direccion_habitual, perfil?.nombre, perfil?.telefono, user]);

  if (!isOpen) return null;

  // Solo se muestra a quien la envió y mientras no arme un carrito nuevo.
  const solicitudVisible =
    items.length === 0 && solicitudEnviada?.userId === user?.id ? solicitudEnviada : null;

  const handleCerrar = () => {
    setSolicitudEnviada(null);
    closeCart();
  };

  const handleSolicitarWhatsApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!user) {
      setErrorMsg('Tenés que iniciar sesión para enviar la solicitud por WhatsApp.');
      return;
    }

    if (!sucursalActiva) {
      setErrorMsg('Seleccioná una sucursal antes de continuar.');
      return;
    }

    if (items.length === 0) {
      setErrorMsg('El carrito está vacío.');
      return;
    }

    if (!nombre.trim() || !telefono.trim()) {
      setErrorMsg('Completá tu nombre y teléfono de contacto.');
      return;
    }

    if (tipoEntrega === 'envio' && !direccionEnvio.trim()) {
      setErrorMsg('Ingresá la dirección de envío en Córdoba.');
      return;
    }

    setEnviando(true);
    try {
      await supabase.from('perfiles').upsert(
        {
          user_id: user.id,
          nombre: nombre.trim(),
          telefono: telefono.trim(),
          direccion_habitual: direccionEnvio.trim() || null,
          sucursal_preferida_id: sucursalActiva.id,
        },
        { onConflict: 'user_id' }
      );
      await refreshPerfil();

      const payloadItems = items.map((i) => ({
        producto_id: i.producto.id,
        cantidad: Math.min(i.cantidad, MAX_POR_PRODUCTO),
      }));

      const { data, error } = await supabase.rpc('crear_solicitud_pedido', {
        p_sucursal_id: sucursalActiva.id,
        p_cliente_nombre: nombre.trim(),
        p_cliente_telefono: telefono.trim(),
        p_tipo_entrega: tipoEntrega,
        p_direccion_envio: tipoEntrega === 'envio' ? direccionEnvio.trim() : null,
        p_notas: notas.trim() || null,
        p_items: payloadItems,
      });

      if (error) {
        throw new Error(
          mensajeErrorEnEspanol(error, 'No se pudo enviar la solicitud. Intentá nuevamente.')
        );
      }

      const resultado = Array.isArray(data) ? data[0] : data;
      if (!resultado?.pedido_id || !resultado?.sucursal_whatsapp) {
        throw new Error('No se pudo generar la solicitud.');
      }

      const urlWhatsApp = construirUrlWhatsApp({
        pedidoId: resultado.pedido_id,
        sucursal: sucursalActiva,
        clienteNombre: nombre.trim(),
        clienteTelefono: telefono.trim(),
        tipoEntrega,
        direccionEnvio: tipoEntrega === 'envio' ? direccionEnvio.trim() : undefined,
        notas: notas.trim() || undefined,
        items,
        totalEstimado: Number(resultado.total_estimado ?? subtotalEstimado),
      });

      // El carrito se vacía igual, pero queda el enlace por si se bloquea la ventana.
      setSolicitudEnviada({
        userId: user.id,
        url: urlWhatsApp,
        sucursal: sucursalActiva.nombre,
      });
      clearCart();
      window.open(urlWhatsApp, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setErrorMsg(
        mensajeErrorEnEspanol(err, 'Ocurrió un error al enviar la solicitud. Intentá nuevamente.')
      );
    } finally {
      setEnviando(false);
    }
  };

  const campo =
    'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-[#17243b] placeholder:text-slate-500 focus:border-[#0F52BA] focus:outline-none';
  const etiqueta = 'mb-1.5 block text-sm font-semibold text-slate-700';
  const totalUnidades = items.reduce((total, item) => total + item.cantidad, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0b132b]/55"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleCerrar();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-pedido"
        className="flex h-full w-full max-w-lg flex-col bg-[#f4f7fb] shadow-2xl"
      >
        {/* Cabecera */}
        <div className="relative shrink-0 overflow-hidden border-b-[3px] border-[#8ABA25] bg-gradient-to-r from-[#0A2F9E] to-[#1F78CF] text-white">
          <FondoMarca className="right-0 top-0 h-full w-40" />
          <div className="relative flex items-center justify-between gap-3 py-3 pl-4 pr-2 md:pl-6 md:pr-4">
            <div className="min-w-0">
              <h2 id="titulo-pedido" className="text-xl font-extrabold">
                Mi pedido
                {totalUnidades > 0 && (
                  <span className="ml-2 text-sm font-medium text-blue-50">
                    {totalUnidades} {totalUnidades === 1 ? 'unidad' : 'unidades'}
                  </span>
                )}
              </h2>
              {sucursalActiva && (
                <p className="flex items-center gap-1.5 text-sm text-blue-50">
                  <MapPin className="h-4 w-4 shrink-0" />
                  <span className="truncate">{sucursalActiva.nombre}</span>
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={handleCerrar}
              aria-label="Cerrar carrito"
              className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/15 transition hover:bg-white/25"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Contenido */}
        <div className="flex-1 space-y-6 overflow-y-auto overscroll-contain px-4 py-5 md:px-6">
          {solicitudVisible ? (
            <div role="status" className="flex min-h-full flex-col items-center justify-center text-center">
              <span className="flex h-20 w-20 items-center justify-center rounded-full bg-[#e6f3cc] text-[#4d6d1c]">
                <Check className="h-10 w-10" strokeWidth={2.5} />
              </span>
              <p className="mt-5 text-xl font-extrabold text-[#17243b]">
                Tu solicitud quedó registrada
              </p>
              <p className="mt-2 max-w-xs text-base leading-relaxed text-slate-600">
                Falta enviar el mensaje a {solicitudVisible.sucursal}. Si WhatsApp no se abrió
                solo, tocá el botón.
              </p>
              <a
                href={solicitudVisible.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 flex min-h-12 w-full max-w-xs items-center justify-center gap-2 rounded-lg bg-[#A3D14B] px-4 py-3 text-base font-bold text-[#14233b] transition hover:bg-[#93c23c] active:bg-[#8fbd38]"
              >
                <MessageCircle className="h-5 w-5" />
                Abrir WhatsApp
              </a>
            </div>
          ) : items.length === 0 ? (
            <div className="flex min-h-full flex-col items-center justify-center text-center">
              <span className="flex h-24 w-24 items-center justify-center rounded-full bg-[#e3ecf9] text-[#0F52BA]">
                <ShoppingBag className="h-11 w-11" strokeWidth={1.5} />
              </span>
              <p className="mt-5 text-xl font-extrabold text-[#17243b]">Tu pedido está vacío</p>
              <p className="mt-2 max-w-xs text-base leading-relaxed text-slate-600">
                Todavía no agregaste productos. Elegí los que necesitás y coordinamos por WhatsApp.
              </p>
              <button
                type="button"
                onClick={() => {
                  handleCerrar();
                  onVerProductos();
                }}
                className="mt-6 min-h-12 cursor-pointer rounded-lg bg-[#A3D14B] px-8 text-[#14233b] transition hover:bg-[#93c23c]"
              >
                <span className="font-bold">Ver productos</span>
              </button>
            </div>
          ) : (
            <>
              <ul className="space-y-3">
                {items.map((item) => {
                  const unitario = getPrecioEfectivo(item.producto);
                  return (
                    <li
                      key={item.producto.id}
                      className="flex gap-3 rounded-xl border border-slate-200 bg-white p-3"
                    >
                      <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white">
                        {item.producto.imagen_url ? (
                          <img
                            src={item.producto.imagen_url}
                            alt=""
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <ShoppingBag className="h-7 w-7 text-slate-300" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start gap-1">
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 text-sm font-semibold leading-snug text-[#17243b]">
                              {item.producto.nombre}
                            </p>
                            <p className="mt-0.5 text-sm text-slate-600">
                              {formatearPesos(unitario)} c/u
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(item.producto.id)}
                            aria-label={`Quitar ${item.producto.nombre}`}
                            className="-mr-2 -mt-2 flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center rounded-lg border border-slate-200">
                            <button
                              type="button"
                              onClick={() => updateQty(item.producto.id, item.cantidad - 1)}
                              aria-label="Restar unidad"
                              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-l-lg text-[#0F52BA] transition hover:bg-[#eaf2ff]"
                            >
                              <Minus className="h-4 w-4" />
                            </button>
                            <span className="w-7 text-center text-base font-bold text-[#17243b]">
                              {item.cantidad}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateQty(
                                  item.producto.id,
                                  Math.min(MAX_POR_PRODUCTO, item.cantidad + 1)
                                )
                              }
                              disabled={item.cantidad >= MAX_POR_PRODUCTO}
                              aria-label="Sumar unidad"
                              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-r-lg text-[#0F52BA] transition hover:bg-[#eaf2ff] disabled:cursor-not-allowed disabled:text-slate-300 disabled:hover:bg-transparent"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          </div>
                          <p className="text-lg font-extrabold text-[#17243b]">
                            {formatearPesos(unitario * item.cantidad)}
                          </p>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* Formulario de entrega / contacto */}
              <form
                id="form-solicitud-wsp"
                onSubmit={handleSolicitarWhatsApp}
                className="space-y-6"
              >
                {!user && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-700">
                    <span>Iniciá sesión para enviar tu pedido.</span>
                    <button
                      type="button"
                      onClick={() => {
                        closeCart();
                        onIrALogin();
                      }}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#0F52BA] px-4 text-white"
                    >
                      <LogIn className="h-4 w-4" />
                      <span className="text-sm font-bold">Ingresar</span>
                    </button>
                  </div>
                )}

                <fieldset>
                  <legend className="text-lg font-bold text-[#17243b]">¿Cómo lo recibís?</legend>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    {MODALIDADES.map(({ valor, titulo, detalle, icono: Icono }) => {
                      const elegida = tipoEntrega === valor;
                      return (
                        <button
                          key={valor}
                          type="button"
                          onClick={() => setTipoEntrega(valor)}
                          aria-pressed={elegida}
                          className={`flex cursor-pointer flex-col items-start rounded-xl border-2 bg-white p-3 text-left transition ${
                            elegida ? 'border-[#0F52BA]' : 'border-slate-200 hover:border-[#9dc0ee]'
                          }`}
                        >
                          <span className="flex w-full items-center justify-between">
                            <Icono
                              className={`h-7 w-7 ${elegida ? 'text-[#0F52BA]' : 'text-slate-500'}`}
                              strokeWidth={1.6}
                            />
                            {elegida && (
                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0F52BA] text-white">
                                <Check className="h-3.5 w-3.5" strokeWidth={3} />
                              </span>
                            )}
                          </span>
                          <span className="mt-2 text-sm font-bold text-[#17243b]">{titulo}</span>
                          <span className="text-xs text-slate-600">{detalle}</span>
                        </button>
                      );
                    })}
                  </div>
                  {tipoEntrega === 'envio' && (
                    <div className="mt-4">
                      <label htmlFor="pedido-direccion" className={etiqueta}>
                        Dirección en Córdoba Capital
                      </label>
                      <input
                        id="pedido-direccion"
                        type="text"
                        required
                        value={direccionEnvio}
                        onChange={(e) => setDireccionEnvio(e.target.value)}
                        placeholder="Calle, número, barrio"
                        className={campo}
                      />
                    </div>
                  )}
                </fieldset>

                <fieldset className="space-y-4">
                  <legend className="text-lg font-bold text-[#17243b]">Tus datos</legend>
                  <div>
                    <label htmlFor="pedido-nombre" className={etiqueta}>
                      Nombre y apellido
                    </label>
                    <input
                      id="pedido-nombre"
                      type="text"
                      autoComplete="name"
                      required
                      value={nombre}
                      onChange={(e) => setNombre(e.target.value)}
                      placeholder="Ej: Franco Martinez"
                      className={campo}
                    />
                  </div>
                  <div>
                    <label htmlFor="pedido-telefono" className={etiqueta}>
                      Teléfono de contacto
                    </label>
                    <input
                      id="pedido-telefono"
                      type="tel"
                      autoComplete="tel"
                      required
                      value={telefono}
                      onChange={(e) => setTelefono(e.target.value)}
                      placeholder="Ej: 351 555 1234"
                      className={campo}
                    />
                  </div>
                  <div>
                    <label htmlFor="pedido-notas" className={etiqueta}>
                      Notas, obra social o consulta{' '}
                      <span className="font-normal text-slate-500">(opcional)</span>
                    </label>
                    <textarea
                      id="pedido-notas"
                      rows={2}
                      value={notas}
                      onChange={(e) => setNotas(e.target.value)}
                      placeholder="Ej: Consulto cobertura o receta..."
                      className={campo}
                    />
                  </div>
                </fieldset>

                {errorMsg && (
                  <p role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700">
                    {errorMsg}
                  </p>
                )}
              </form>
            </>
          )}
        </div>

        {/* Total y botón de WhatsApp */}
        {items.length > 0 && (
          <div className="shrink-0 border-t border-slate-200 bg-white px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-6px_18px_rgba(15,35,68,0.07)] md:px-6">
            <div className="flex items-baseline justify-between">
              <span className="text-base font-medium text-slate-600">Total estimado</span>
              <span className="text-2xl font-extrabold text-[#17243b]">
                {formatearPesos(subtotalEstimado)}
              </span>
            </div>
            <button
              type="submit"
              form="form-solicitud-wsp"
              disabled={enviando}
              className="mt-2 flex min-h-13 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#A3D14B] px-4 text-[#14233b] transition hover:bg-[#93c23c] active:bg-[#8fbd38] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <MessageCircle className="h-5 w-5" />
              <span className="font-bold">
                {enviando ? 'Registrando...' : 'Solicitar por WhatsApp'}
              </span>
            </button>
            <p className="mt-2 text-center text-xs leading-relaxed text-slate-600">
              No pagás online. La sucursal te confirma disponibilidad, receta (si aplica) y
              condiciones. Máx. {MAX_POR_PRODUCTO} unidades por producto.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
