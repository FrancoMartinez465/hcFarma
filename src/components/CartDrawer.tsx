import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  X,
  Trash2,
  Plus,
  Minus,
  MessageCircle,
  ShieldAlert,
  LogIn,
  ShoppingBag,
} from 'lucide-react';
import { MAX_POR_PRODUCTO, getPrecioEfectivo, useCart } from '../context/CartContext';
import { useSucursal } from '../context/SucursalContext';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { mensajeErrorEnEspanol } from '../lib/errorMessages';
import { construirUrlWhatsApp, formatearPesos } from '../lib/whatsapp';

interface CartDrawerProps {
  onIrALogin: () => void;
}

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

export function CartDrawer({ onIrALogin }: CartDrawerProps) {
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

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-2xs">
      <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
        {/* Cabecera */}
        <div className="flex items-center justify-between bg-[#0B3F8E] px-4 py-3 md:border-b md:border-slate-200 md:bg-transparent md:px-5 md:py-4">
          <div>
            <h2 className="text-lg font-bold text-white md:text-xl md:text-slate-900">Tu solicitud</h2>
            {sucursalActiva && (
              <p className="text-sm font-medium text-blue-100 md:text-base md:text-[#55731b]">
                Sucursal: {sucursalActiva.nombre}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleCerrar}
            aria-label="Cerrar carrito"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-white md:h-auto md:w-auto md:p-1.5 md:text-slate-500 md:hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Contenido */}
        <div className="flex-1 overflow-y-auto px-4 py-4 md:px-5 space-y-5">
          {/* Aviso de solicitud asistida por WhatsApp */}
          <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <p>
              No se realiza cobro automático online. Al enviar, se abre WhatsApp con{' '}
              <strong>{sucursalActiva?.nombre || 'la sucursal'}</strong> para confirmar
              disponibilidad, receta (si aplica) y condiciones. Máx.{' '}
              <strong>{MAX_POR_PRODUCTO} unidades</strong> por producto.
            </p>
          </div>

          {solicitudVisible ? (
            <div role="status" className="space-y-4 py-8 text-center">
              <p className="text-lg font-bold text-slate-900">Tu solicitud quedó registrada</p>
              <p className="text-base text-slate-600">
                Falta enviar el mensaje a {solicitudVisible.sucursal}. Si WhatsApp no se abrió
                solo, tocá el botón.
              </p>
              <a
                href={solicitudVisible.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#A3D14B] px-4 py-3 text-base font-bold text-[#14233b] transition active:bg-[#8fbd38] md:rounded-xl md:bg-[#0F52BA] md:text-white md:shadow-sm md:hover:bg-[#0B3F8E]"
              >
                <MessageCircle className="h-5 w-5" />
                Abrir WhatsApp
              </a>
            </div>
          ) : items.length === 0 ? (
            <div className="py-12 text-center text-base text-slate-500">
              Todavía no agregaste productos a tu lista.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {items.map((item) => {
                const unitario = getPrecioEfectivo(item.producto);
                return (
                  <li key={item.producto.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-3 md:flex-nowrap">
                    <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white md:hidden">
                      {item.producto.imagen_url ? (
                        <img src={item.producto.imagen_url} alt="" className="h-full w-full object-contain p-1" />
                      ) : (
                        <ShoppingBag className="h-6 w-6 text-slate-300" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm font-semibold text-slate-900 md:line-clamp-none md:truncate md:text-base">
                        {item.producto.nombre}
                      </p>
                      <p className="mt-1 text-sm text-slate-600">
                        {formatearPesos(unitario)} c/u · Subtotal:{' '}
                        <span className="font-semibold text-slate-700">
                          {formatearPesos(unitario * item.cantidad)}
                        </span>
                      </p>
                    </div>

                    <div className="flex w-full items-center justify-end gap-1.5 md:w-auto">
                      <button
                        type="button"
                        onClick={() => updateQty(item.producto.id, item.cantidad - 1)}
                        aria-label="Restar unidad"
                        className="flex h-10 w-10 items-center justify-center rounded-md border border-slate-200 text-slate-600 md:h-auto md:w-auto md:p-1 hover:bg-slate-50 cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center text-sm font-bold">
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
                        className="flex h-10 w-10 items-center justify-center rounded-md border border-slate-200 text-slate-600 md:h-auto md:w-auto md:p-1 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeItem(item.producto.id)}
                        aria-label="Quitar producto"
                        className="ml-1 flex h-10 w-10 items-center justify-center rounded-md text-slate-500 md:h-auto md:w-auto md:p-1 md:text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Formulario de contacto / entrega */}
          {items.length > 0 && (
            <form id="form-solicitud-wsp" onSubmit={handleSolicitarWhatsApp} className="space-y-3 border-t border-slate-200 pt-4">
              {!user && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                  <span>Iniciá sesión para enviar tu pedido.</span>
                  <button
                    type="button"
                    onClick={() => {
                      closeCart();
                      onIrALogin();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 font-semibold text-white"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    Ingresar
                  </button>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Nombre y apellido
                </label>
                <input
                  type="text"
                  required
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Ej: Franco Martinez"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-base focus:border-[#0F52BA] focus:outline-none"
                />
                <p className="mt-1 text-xs text-slate-500">
                  Este nombre se usa para identificar tu pedido.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Teléfono de contacto
                </label>
                <input
                  type="tel"
                  required
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  placeholder="Ej: 351 555 1234"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-base focus:border-[#0F52BA] focus:outline-none"
                />
              </div>

              <div>
                <span className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Modalidad
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTipoEntrega('retiro')}
                    className={`rounded-lg border px-3 py-2.5 text-sm font-semibold transition ${
                      tipoEntrega === 'retiro'
                        ? 'border-[#0F52BA] bg-[#eaf2ff] text-[#0F52BA]'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    Retiro en local
                  </button>
                  <button
                    type="button"
                    onClick={() => setTipoEntrega('envio')}
                    className={`rounded-lg border px-3 py-2.5 text-sm font-semibold transition ${
                      tipoEntrega === 'envio'
                        ? 'border-[#0F52BA] bg-[#eaf2ff] text-[#0F52BA]'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    Envío a domicilio
                  </button>
                </div>
              </div>

              {tipoEntrega === 'envio' && (
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Dirección en Córdoba Capital
                  </label>
                  <input
                    type="text"
                    required
                    value={direccionEnvio}
                    onChange={(e) => setDireccionEnvio(e.target.value)}
                    placeholder="Calle, número, barrio"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-base focus:border-[#0F52BA] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Notas / Obra social / Consulta (opcional)
                </label>
                <textarea
                  rows={2}
                  value={notas}
                  onChange={(e) => setNotas(e.target.value)}
                  placeholder="Ej: Consulto cobertura o receta..."
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-base focus:border-[#0F52BA] focus:outline-none"
                />
              </div>

              {errorMsg && (
                <p role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700">
                  {errorMsg}
                </p>
              )}
            </form>
          )}
        </div>

        {/* Footer con subtotal y botón WhatsApp */}
        {items.length > 0 && (
          <div className="border-t border-slate-200 space-y-3 bg-slate-50 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 md:px-5 md:py-4">
            <div className="flex items-center justify-between text-base">
              <span className="font-medium text-slate-600">Total estimado</span>
              <span className="text-lg font-extrabold text-slate-900">
                {formatearPesos(subtotalEstimado)}
              </span>
            </div>

            <button
              type="submit"
              form="form-solicitud-wsp"
              disabled={enviando}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#A3D14B] px-4 py-3 text-base font-bold text-[#14233b] transition active:bg-[#8fbd38] md:rounded-xl md:bg-[#0F52BA] md:text-white md:shadow-sm md:hover:bg-[#0B3F8E] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <MessageCircle className="h-5 w-5" />
              <span className="max-md:font-bold">
                {enviando ? 'Registrando...' : 'Solicitar por WhatsApp'}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}