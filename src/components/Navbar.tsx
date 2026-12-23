import { useRef, useState } from 'react';
import {
  ShoppingCart,
  MessageCircle,
  ShieldCheck,
  User,
  LogOut,
  Store,
  MapPin,
  ChevronDown,
  Settings,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useSucursal } from '../context/SucursalContext';
import logoHc from '../assets/logo-hc.svg';
import { SucursalSelector } from './SucursalSelector';

export type RutaApp = 'home' | 'sucursales' | 'login' | 'cuenta' | 'admin';

interface NavbarProps {
  rutaActual: RutaApp;
  onNavigate: (ruta: RutaApp) => void;
}

export function Navbar({ rutaActual, onNavigate }: NavbarProps) {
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
      {/* Franja superior en celulares: sucursal elegida y si está abierta */}
      <div className="min-h-10 border-b-[3px] border-[#8ABA25] bg-gradient-to-r from-[#0A2F9E] to-[#1F78CF] text-white md:hidden">
        <SucursalSelector variante="franja" />
      </div>

      <div className="hidden border-b-[3px] border-[#8ABA25] bg-gradient-to-r from-[#0A2F9E] to-[#1F78CF] px-4 py-2 text-center text-sm font-medium text-white md:block">
        <span className="inline-flex items-center gap-2">
          <MapPin className="h-4 w-4" />
          <span>Tres sucursales en Córdoba Capital</span>
          <span className="hidden sm:inline text-blue-200">·</span>
          <span className="hidden sm:inline">Solicitudes por WhatsApp · Máximo 2 unidades por producto</span>
        </span>
      </div>

      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 md:py-3.5 lg:px-6">
        {/* Marca + navegación */}
        <div className="flex min-w-0 items-center gap-3 xl:gap-8">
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

          <nav className="hidden items-center gap-2 xl:flex">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className={`rounded-lg px-4 py-2.5 text-base font-semibold transition ${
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
              className={`flex items-center gap-2 rounded-lg px-4 py-2.5 text-base font-semibold transition ${
                rutaActual === 'sucursales'
                  ? 'bg-[#eaf2ff] text-[#0F52BA]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-[#0F52BA]'
              }`}
            >
              <Store className="h-4 w-4" />
              Sucursales y horarios
            </button>
          </nav>
        </div>

        {/* Selector de sucursal + acciones */}
        <div className="flex max-w-full items-center gap-1.5 sm:gap-3">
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
          <div className="hidden lg:block">
            <SucursalSelector />
          </div>

          {user ? (
            <details ref={accountMenuRef} className="group relative">
              <summary aria-label={`Cuenta de ${nombreUsuario}`} title={nombreUsuario} className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#24344c] transition hover:border-[#c5d8f3] hover:bg-slate-50 sm:h-11 sm:w-[150px] sm:justify-center sm:gap-1 sm:px-2 [&::-webkit-details-marker]:hidden">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#eaf2ff] text-[#0F52BA]">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <User className="h-4 w-4" />
                  )}
                </span>
                <span className="hidden min-w-0 max-w-[76px] truncate whitespace-nowrap text-[11px] leading-3 sm:block sm:text-xs">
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
            aria-label={`Carrito${totalItems > 0 ? `, ${totalItems} productos` : ''}`}
            className="relative hidden items-center gap-2 rounded-xl bg-[#0F52BA] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#0B3F8E] md:flex"
          >
            <ShoppingCart className="h-4 w-4" />
            <span>Carrito</span>
            {totalItems > 0 && (
              <span className="rounded-full bg-white px-2 py-0.5 text-xs font-extrabold text-[#0F52BA]">
                {totalItems}
              </span>
            )}
          </button>
        </div>
      </div>

      <div className="mx-auto w-full max-w-7xl px-4 pb-3 max-md:hidden lg:hidden">
        <SucursalSelector variante="tarjeta" />
      </div>

      {/* Navegación en tablets; en celulares se usa MobileTabBar */}
      <nav className="hidden gap-2 border-t border-slate-100 bg-slate-50/80 px-4 py-2 md:flex xl:hidden">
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
      </nav>
    </header>
  );
}