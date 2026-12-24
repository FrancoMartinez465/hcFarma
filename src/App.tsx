import { useState } from 'react';
import { AuthProvider } from './context/AuthContext';
import { SucursalProvider } from './context/SucursalContext';
import { CartProvider } from './context/CartContext';
import { Navbar, type RutaApp } from './components/Navbar';
import { MobileTabBar } from './components/MobileTabBar';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { HomePage } from './pages/HomePage';
import { SucursalesPage } from './pages/SucursalesPage';
import { LoginPage } from './pages/LoginPage';
import { MiCuentaPage } from './pages/MiCuentaPage';
import { AdminPage } from './pages/AdminPage';
import { leerProductoCompartido, limpiarEnlaceCompartido } from './lib/compartir';

function ContenidoApp() {
  const [ruta, setRuta] = useState<RutaApp>('home');
  const [busqueda, setBusqueda] = useState('');
  const [productoCompartidoId, setProductoCompartidoId] = useState(leerProductoCompartido);

  const cerrarProductoCompartido = () => {
    limpiarEnlaceCompartido();
    setProductoCompartidoId(null);
  };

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
        {ruta === 'home' && (
          <HomePage
            busqueda={busqueda}
            onBuscar={buscar}
            productoCompartidoId={productoCompartidoId}
            onCerrarCompartido={cerrarProductoCompartido}
          />
        )}
        {ruta === 'sucursales' && <SucursalesPage />}
        {ruta === 'login' && <LoginPage onSuccess={() => navegar('home')} />}
        {ruta === 'cuenta' && <MiCuentaPage />}
        {ruta === 'admin' && <AdminPage />}
      </div>

      <CartDrawer
        onIrALogin={() => navegar('login')}
        onVerProductos={() => navegar('home')}
      />
      <MobileTabBar rutaActual={ruta} onNavigate={navegar} />

      <Footer onNavigate={navegar} />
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
