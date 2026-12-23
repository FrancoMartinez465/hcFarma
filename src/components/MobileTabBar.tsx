import { Home, ShoppingBag, Store, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import type { RutaApp } from './Navbar';

interface MobileTabBarProps {
  rutaActual: RutaApp;
  onNavigate: (ruta: RutaApp) => void;
}

/** Barra de navegación inferior. Solo se muestra en celulares. */
export function MobileTabBar({ rutaActual, onNavigate }: MobileTabBarProps) {
  const { user } = useAuth();
  const { totalItems, openCart } = useCart();
  const rutaCuenta: RutaApp = user ? 'cuenta' : 'login';

  const claseTab = (activa: boolean) =>
    `flex min-h-14 flex-col items-center justify-center gap-1 transition ${
      activa ? 'text-[#0F52BA]' : 'text-slate-600'
    }`;

  // index.css hace que los botones hereden la fuente, por eso el tamaño va en el texto
  const claseTexto = 'text-[11px] font-semibold leading-none';

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(15,35,68,0.08)] md:hidden"
    >
      <button
        type="button"
        onClick={() => onNavigate('home')}
        aria-current={rutaActual === 'home' ? 'page' : undefined}
        className={claseTab(rutaActual === 'home')}
      >
        <Home className="h-5 w-5" />
        <span className={claseTexto}>Inicio</span>
      </button>
      <button
        type="button"
        onClick={() => onNavigate('sucursales')}
        aria-current={rutaActual === 'sucursales' ? 'page' : undefined}
        className={claseTab(rutaActual === 'sucursales')}
      >
        <Store className="h-5 w-5" />
        <span className={claseTexto}>Sucursales</span>
      </button>
      <button
        type="button"
        onClick={openCart}
        aria-label={`Mi pedido${totalItems > 0 ? `, ${totalItems} productos` : ''}`}
        className={claseTab(false)}
      >
        <span className="relative">
          <ShoppingBag className="h-5 w-5" />
          {totalItems > 0 && (
            <span className="absolute -right-3 -top-2 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#A3D14B] px-1 text-[11px] font-extrabold text-[#14233b]">
              {totalItems}
            </span>
          )}
        </span>
        <span className={claseTexto}>Mi pedido</span>
      </button>
      <button
        type="button"
        onClick={() => onNavigate(rutaCuenta)}
        aria-current={rutaActual === rutaCuenta ? 'page' : undefined}
        className={claseTab(rutaActual === rutaCuenta)}
      >
        <User className="h-5 w-5" />
        <span className={claseTexto}>{user ? 'Mi cuenta' : 'Ingresar'}</span>
      </button>
    </nav>
  );
}
