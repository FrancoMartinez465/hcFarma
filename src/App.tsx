import { useState } from 'react';
import { AuthProvider } from './context/AuthContext';
import { SucursalProvider } from './context/SucursalContext';
import { CartProvider } from './context/CartContext';
import { Navbar, type RutaApp } from './components/Navbar';
import { MobileTabBar } from './components/MobileTabBar';
import { CartDrawer } from './components/CartDrawer';
import { HomePage } from './pages/HomePage';
import { SucursalesPage } from './pages/SucursalesPage';
import { LoginPage } from './pages/LoginPage';
import { MiCuentaPage } from './pages/MiCuentaPage';
import { AdminPage } from './pages/AdminPage';
import logoHc from './assets/logo-hc.svg';
import { MapPin, MessageCircle, ShieldCheck, Store } from 'lucide-react';

function ContenidoApp() {
  const [ruta, setRuta] = useState<RutaApp>('home');

  const [busqueda, setBusqueda] = useState('');

  const navegar = (destino: RutaApp) => {
    setRuta(destino);
    setBusqueda('');
    window.scrollTo(0, 0);
  };

  const buscar = (texto: string) => {
    setBusqueda(texto);
    setRuta('home');
    window.scrollTo(0, 0);
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-slate-50 via-[#f4f8ff] to-slate-100 text-[#0B132B]">
      <Navbar
        rutaActual={ruta}
        onNavigate={navegar}
        busqueda={busqueda}
        onBuscar={buscar}
      />

      <div className={`flex-1 ${ruta === 'home' ? 'bg-white' : ''}`}>
        {ruta === 'home' && <HomePage busqueda={busqueda} onBuscar={buscar} />}
        {ruta === 'sucursales' && <SucursalesPage />}
        {ruta === 'login' && <LoginPage onSuccess={() => navegar('home')} />}
        {ruta === 'cuenta' && <MiCuentaPage />}
        {ruta === 'admin' && <AdminPage />}
      </div>

      <CartDrawer onIrALogin={() => navegar('login')} />
      <MobileTabBar rutaActual={ruta} onNavigate={navegar} />

      <footer className="relative overflow-hidden rounded-tr-[56px] border-[#263550] pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:rounded-tr-[96px] md:pb-0 bg-gradient-to-br from-[#11203a] via-[#162a49] to-[#0f1d34] text-white shadow-[0_-8px_24px_rgba(15,35,68,0.28)]">
        <div className="pointer-events-none absolute -left-20 -top-20 h-52 w-52 rounded-full bg-[#1f6bdb]/25 blur-3xl" />
        <div className="pointer-events-none absolute -right-24 bottom-0 h-56 w-56 rounded-full bg-[#79a41f]/20 blur-3xl" />

        <div className="mx-auto grid max-w-7xl gap-7 px-5 py-9 sm:px-6 md:grid-cols-3 md:gap-8 md:py-12">
          <div>
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white">
                <img src={logoHc} alt="" className="h-9 w-9" />
              </span>
              <div>
                <p className="text-xl font-extrabold tracking-tight">HC Farma</p>
                <p className="text-sm text-slate-300">Farmacias en Córdoba Capital</p>
              </div>
            </div>
            <p className="mt-4 max-w-sm text-base leading-relaxed text-slate-300">
              Consultá productos y disponibilidad en nuestras sucursales. Coordinamos tu solicitud de forma directa.
            </p>
          </div>

          <div>
            <h2 className="text-base font-bold text-white">Encontranos</h2>
            <p className="mt-3 flex items-start gap-2.5 text-base leading-relaxed text-slate-300">
              <MapPin className="mt-1 h-5 w-5 shrink-0 text-[#9fc1f6]" />
              Tres sucursales en Córdoba Capital
            </p>
            <button
              type="button"
              onClick={() => navegar('sucursales')}
              className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#95bbf7]/40 bg-[#0f52ba]/25 px-3 py-2 text-base font-semibold text-[#c8ddfb] transition hover:border-[#c8ddfb] hover:bg-[#0f52ba]/35 hover:text-white"
            >
              <Store className="h-4 w-4" />
              Ver direcciones y horarios
            </button>
          </div>

          <div>
            <h2 className="text-base font-bold text-white">Cómo funciona</h2>
            <p className="mt-3 flex items-start gap-2.5 text-base leading-relaxed text-slate-300">
              <MessageCircle className="mt-1 h-5 w-5 shrink-0 text-[#9fc1f6]" />
              Las solicitudes se coordinan por WhatsApp; no se realiza el pago online.
            </p>
            <p className="mt-3 flex items-start gap-2.5 text-sm leading-relaxed text-slate-400">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              Máximo 2 unidades por producto. Stock y condiciones sujetos a confirmación.
            </p>
          </div>
        </div>

        <div className="relative border-t border-white/10 bg-black/10">
          <p className="mx-auto max-w-7xl px-5 py-4 text-sm text-slate-300 sm:px-6">
            © {new Date().getFullYear()} HC Farma · Córdoba Capital
          </p>
        </div>
      </footer>
    </div>
  );
}
export function App() {
  return (
    <AuthProvider>
      <SucursalProvider>
        <CartProvider>
          <ContenidoApp />
        </CartProvider>
      </SucursalProvider>
    </AuthProvider>
  );
}

export default App;
