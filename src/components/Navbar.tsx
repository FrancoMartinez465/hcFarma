import { useRef, useState } from 'react';
import {
  ShoppingBag,
  MessageCircle,
  ShieldCheck,
  User,
  LogOut,
  Star,
  Store,
  ChevronDown,
  Settings,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useSucursal } from '../context/SucursalContext';
import logoHc from '../assets/logo-hc.svg';
import { BuscadorProductos } from './BuscadorProductos';
import { EstadoSucursal } from './EstadoSucursal';

export type RutaApp = 'home' | 'sucursales' | 'resenas' | 'login' | 'cuenta' | 'admin';

interface NavbarProps {
  rutaActual: RutaApp;
  onNavigate: (ruta: RutaApp) => void;
  busqueda: string;
  onBuscar: (texto: string) => void;
}

export function Navbar({ rutaActual, onNavigate, busqueda, onBuscar }: NavbarProps) {
  const { user, perfil, isAdmin, signOut } = useAuth();
  const { totalItems, openCart } = useCart();
  const { sucursalActiva } = useSucursal();
  const accountMenuRef = useRef<HTMLDetailsElement>(null);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const parteLocalCorreo = user?.email?.split('@')[0]?.toLowerCase();
  const nombreMetadata =
    typeof user?.user_metadata?.nombre === 'string'
      ? user.user_metadata.nombre.trim()
      : '';
  const apellidoMetadata =
    typeof user?.user_metadata?.apellido === 'string'
      ? user.user_metadata.apellido.trim()
      : '';
  const nombreCompletoMetadata =
    (typeof user?.user_metadata?.nombre_completo === 'string' &&
      user.user_metadata.nombre_completo.trim()) ||
    (typeof user?.user_metadata?.full_name === 'string' &&
      user.user_metadata.full_name.trim()) ||
    [nombreMetadata, apellidoMetadata].filter(Boolean).join(' ');
  const nombresDisponibles = [
    perfil?.nombre,
    nombreCompletoMetadata,
    nombreMetadata,
  ].filter((nombre): nombre is string => {
    if (!nombre) return false;
    const nombreNormalizado = nombre.trim().toLowerCase();
    return (
      nombreNormalizado.length > 0 &&
      nombreNormalizado !== 'cliente' &&
      nombreNormalizado !== parteLocalCorreo
    );
  });
  const nombreUsuario =
    nombresDisponibles.find((nombre) => nombre.trim().split(/\s+/).length > 1)?.trim() ||
    nombresDisponibles[0]?.trim() ||
    'Mi cuenta';
  const avatarUrl =
    typeof user?.user_metadata?.avatar_url === 'string'
      ? user.user_metadata.avatar_url
      : null;

  const closeAccountMenu = () => {
    if (accountMenuRef.current) accountMenuRef.current.open = false;
  };

  const handleSignOut = async () => {
    setSignOutError(null);
    try {
      await signOut();
      closeAccountMenu();
      onNavigate('home');
    } catch {
      setSignOutError('No se pudo cerrar la sesión. Intentá nuevamente.');
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur">
      {/* Franja superior: sucursal elegida y condiciones */}
      <div className="border-b-[3px] border-[#8ABA25] bg-gradient-to-r from-[#0A2F9E] to-[#1F78CF] text-white">
        <div className="mx-auto flex min-h-10 max-w-7xl items-center justify-between gap-6 md:px-6">
          <EstadoSucursal />
          <p className="hidden text-sm font-medium md:block">
            Pedidos por WhatsApp
            <span className="hidden lg:inline"> · Máximo 2 unidades por producto</span>
          </p>
        </div>
      </div>

      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 md:gap-6 md:px-6 md:py-3.5">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          aria-label="HC Farma, ir al inicio"
          className="group flex shrink-0 items-center gap-2.5 text-left md:gap-3"
        >
          <img src={logoHc} alt="" className="h-11 w-11 md:h-14 md:w-14" />
          <div>
            <span className="block text-2xl font-extrabold leading-none tracking-tight text-[#0B0230] transition group-hover:text-[#0F52BA] md:text-3xl md:leading-none">
              Farma
            </span>
            <span className="mt-1 block text-xs font-medium leading-none text-slate-600 md:text-sm md:leading-none">Farmacias en Córdoba</span>
          </div>
        </button>

        <div className="hidden min-w-0 flex-1 md:block">
          <BuscadorProductos valor={busqueda} onBuscar={onBuscar} />
        </div>

        {/* Navegación + acciones */}
        <div className="flex max-w-full shrink-0 items-center gap-1.5 sm:gap-3">
          <nav className="hidden items-center gap-1 xl:flex">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className={`rounded-lg px-3 py-2.5 font-semibold transition ${
                rutaActual === 'home'
                  ? 'bg-[#eaf2ff] text-[#0F52BA]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-[#0F52BA]'
              }`}
            >
              Catálogo
            </button>
            <button
              type="button"
              onClick={() => onNavigate('sucursales')}
              className={`flex items-center gap-2 rounded-lg px-3 py-2.5 font-semibold transition ${
                rutaActual === 'sucursales'
                  ? 'bg-[#eaf2ff] text-[#0F52BA]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-[#0F52BA]'
              }`}
            >
              <Store className="h-4 w-4" />
              Sucursales
            </button>
            <button
              type="button"
              onClick={() => onNavigate('resenas')}
              className={`flex items-center gap-2 rounded-lg px-3 py-2.5 font-semibold transition ${
                rutaActual === 'resenas'
                  ? 'bg-[#eaf2ff] text-[#0F52BA]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-[#0F52BA]'
              }`}
            >
              <Star className="h-4 w-4" />
              Reseñas
            </button>
          </nav>

          {sucursalActiva && (
            <a
              href={`https://wa.me/${sucursalActiva.whatsapp.replace(/\D/g, '')}`}
              target="_blank"
              rel="noreferrer"
              aria-label={`Escribir por WhatsApp a ${sucursalActiva.nombre}`}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[#eef6dc] text-[#4d6d1c] transition active:bg-[#dcebbd] md:hidden"
            >
              <MessageCircle className="h-5 w-5" />
            </a>
          )}
          {user ? (
            <details ref={accountMenuRef} className="group relative">
              <summary aria-label={`Cuenta de ${nombreUsuario}`} title={nombreUsuario} className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#24344c] transition hover:border-[#c5d8f3] hover:bg-slate-50 sm:h-11 sm:w-[150px] sm:justify-center sm:gap-1 sm:px-2 xl:w-[190px] [&::-webkit-details-marker]:hidden">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#eaf2ff] text-[#0F52BA]">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <User className="h-4 w-4" />
                  )}
                </span>
                <span className="hidden min-w-0 max-w-[76px] truncate whitespace-nowrap text-xs sm:block xl:max-w-[116px] xl:text-sm">
                  {nombreUsuario}
                </span>
                <ChevronDown className="hidden h-4 w-4 shrink-0 text-slate-500 transition group-open:rotate-180 sm:block" />
              </summary>
              <div className="absolute right-0 top-full z-50 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                <div className="border-b border-slate-100 px-3 py-2.5">
                  <p className="text-sm font-bold text-[#17243b]">
                    {nombreUsuario}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    closeAccountMenu();
                    onNavigate('cuenta');
                  }}
                  className="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-base font-medium text-slate-700 transition hover:bg-[#f3f7fd] hover:text-[#0F52BA]"
                >
                  <Settings className="h-5 w-5" />
                  Editar perfil
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      closeAccountMenu();
                      onNavigate('admin');
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-base font-medium text-slate-700 transition hover:bg-[#f3f7fd] hover:text-[#0F52BA]"
                  >
                    <ShieldCheck className="h-5 w-5" />
                    Administración
                  </button>
                )}
                <div className="my-1 border-t border-slate-100" />
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-base font-medium text-red-700 transition hover:bg-red-50"
                >
                  <LogOut className="h-5 w-5" />
                  Cerrar sesión
                </button>
                {signOutError && (
                  <p role="alert" className="px-3 py-2 text-sm text-red-700">
                    {signOutError}
                  </p>
                )}
              </div>
            </details>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('login')}
              aria-label="Ingresar"
              className="hidden h-11 w-[150px] items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2 text-sm font-semibold text-[#24344c] transition hover:border-[#0F52BA] hover:text-[#0F52BA] md:flex"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#eaf2ff] text-[#0F52BA]">
                <User className="h-4 w-4" />
              </span>
              <span>Ingresar</span>
            </button>
          )}

          <button
            type="button"
            onClick={openCart}
            aria-label={`Mi pedido${totalItems > 0 ? `, ${totalItems} productos` : ''}`}
            className="relative hidden items-center gap-2 min-h-11 rounded-lg bg-[#A3D14B] px-4 text-sm font-bold text-[#14233b] transition hover:bg-[#93c23c] md:flex"
          >
            <ShoppingBag className="h-5 w-5" />
            <span className="font-bold">Mi pedido</span>
            {totalItems > 0 && (
              <span className="rounded-full bg-white px-2 py-0.5 text-xs font-extrabold text-[#0F52BA]">
                {totalItems}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Navegación en tablets; en celulares se usa MobileTabBar */}
      <nav className="hidden gap-2 border-t border-slate-100 bg-slate-50/80 px-6 py-1.5 md:flex xl:hidden">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
            rutaActual === 'home' ? 'bg-[#eaf2ff] text-[#0F52BA]' : 'text-slate-600'
          }`}
        >
          Catálogo
        </button>
        <button
          type="button"
          onClick={() => onNavigate('sucursales')}
          className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
            rutaActual === 'sucursales' ? 'bg-[#eaf2ff] text-[#0F52BA]' : 'text-slate-600'
          }`}
        >
          Sucursales y horarios
        </button>
        <button
          type="button"
          onClick={() => onNavigate('resenas')}
          className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
            rutaActual === 'resenas' ? 'bg-[#eaf2ff] text-[#0F52BA]' : 'text-slate-600'
          }`}
        >
          Reseñas
        </button>
      </nav>
    </header>
  );
}