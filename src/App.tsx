import { useState } from 'react';
import { AuthProvider } from './context/AuthContext';
import { SucursalProvider } from './context/SucursalContext';
import { CartProvider } from './context/CartContext';
import { Navbar, type RutaApp } from './components/Navbar';
import { CartDrawer } from './components/CartDrawer';
import { HomePage } from './pages/HomePage';
import { SucursalesPage } from './pages/SucursalesPage';
import { LoginPage } from './pages/LoginPage';
import { MiCuentaPage } from './pages/MiCuentaPage';
import { AdminPage } from './pages/AdminPage';
import { MapPin, MessageCircle, ShieldCheck, Store } from 'lucide-react';

function ContenidoApp() {
  const [ruta, setRuta] = useState<RutaApp>('home');

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-[#0B132B]">
      <Navbar rutaActual={ruta} onNavigate={setRuta} />

      <div className="flex-1">
        {ruta === 'home' && <HomePage />}
        {ruta === 'sucursales' && <SucursalesPage />}
        {ruta === 'login' && <LoginPage onSuccess={() => setRuta('home')} />}
        {ruta === 'cuenta' && <MiCuentaPage />}
        {ruta === 'admin' && <AdminPage />}
      </div>

      <CartDrawer onIrALogin={() => setRuta('login')} />

      <footer className="mt-10 border-t border-[#263550] bg-[#14233b] text-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-10 sm:px-6 md:grid-cols-3 md:py-12">
          <div>
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0F52BA] text-base font-black text-white">
                HC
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
              onClick={() => setRuta('sucursales')}
              className="mt-3 inline-flex items-center gap-2 rounded-lg text-base font-semibold text-[#b8d2fa] transition hover:text-white"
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

        <div className="border-t border-white/10">
          <p className="mx-auto max-w-7xl px-5 py-4 text-sm text-slate-400 sm:px-6">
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