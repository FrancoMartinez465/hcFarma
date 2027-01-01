import { MapPin, MessageCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSucursal } from '../context/SucursalContext';
import { MAX_POR_PRODUCTO } from '../context/CartContext';
import { estadoSucursalAhora } from '../lib/horarios';
import logoHc from '../assets/logo-hc.svg';
import { FondoMarca } from './FondoMarca';
import { IconoFacebook, IconoInstagram } from './IconosRedes';
import type { RutaApp } from './Navbar';

const REDES = [
  { nombre: 'Instagram', url: 'https://www.instagram.com/hcfarma/', Icono: IconoInstagram },
  { nombre: 'Facebook', url: 'https://www.facebook.com/hc.farma', Icono: IconoFacebook },
];

interface FooterProps {
  onNavigate: (ruta: RutaApp) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const { user } = useAuth();
  const { sucursales } = useSucursal();

  const enlaces: { label: string; ruta: RutaApp }[] = [
    { label: 'Catálogo', ruta: 'home' },
    { label: 'Sucursales y horarios', ruta: 'sucursales' },
    { label: 'Reseñas', ruta: 'resenas' },
    user ? { label: 'Mi cuenta', ruta: 'cuenta' } : { label: 'Ingresar', ruta: 'login' },
  ];

  return (
    <footer className="relative overflow-hidden bg-white pb-[calc(3.5rem+env(safe-area-inset-bottom))] text-white md:pb-0">
      {/* Empieza 4 px más abajo para que no asome sobre el panel blanco */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 top-1 bg-gradient-to-r from-[#0A2F9E] to-[#1F78CF] lg:top-0"
      />
      <FondoMarca className="bottom-0 right-0 h-80 w-56 md:h-full md:w-72" />

      <div className="relative lg:grid lg:grid-cols-[minmax(20rem,30%)_1fr]">
        {/* Panel blanco con el corte verde en diagonal, como en el cartel */}
        <div className="relative">
          <div
            aria-hidden="true"
            className="absolute inset-0 top-1 bg-[#8ABA25] lg:top-0 [clip-path:polygon(0_0,100%_0,100%_72%,0_100%)] lg:[clip-path:polygon(0_0,100%_0,82%_100%,0_100%)]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-white [clip-path:polygon(0_0,100%_0,100%_calc(72%-8px),0_calc(100%-8px))] lg:[clip-path:polygon(0_0,calc(100%-10px)_0,calc(82%-10px)_100%,0_100%)]"
          />
          <div className="relative flex items-center gap-4 px-5 pb-16 pt-9 md:px-6 lg:h-full lg:py-12 lg:pl-8 xl:pl-12">
            <img src={logoHc} alt="" className="h-20 w-20 lg:h-24 lg:w-24" />
            <div>
              <p className="text-4xl font-extrabold leading-none tracking-tight text-[#0B0230]">
                Farma
              </p>
              <p className="mt-2 text-sm font-medium text-slate-600">
                Farmacias en
                <br />
                Córdoba Capital
              </p>
            </div>
          </div>
        </div>

        <div className="px-5 pb-8 pt-4 md:px-6 md:pb-10 lg:py-12 lg:pr-8 xl:pr-12">
          {sucursales.length > 0 && (
            <>
              <h2 className="text-lg font-bold">Nuestras sucursales</h2>
              <ul className="mt-2 divide-y divide-white/20 md:mt-5 md:grid md:grid-cols-3 md:gap-8 md:divide-y-0">
                {sucursales.map((sucursal) => {
                  const estado = estadoSucursalAhora(sucursal.horarios_json);
                  return (
                    <li key={sucursal.id} className="py-4 md:py-0">
                      <p className="font-bold">{sucursal.nombre}</p>
                      <p className="mt-1 flex items-center gap-2 text-sm text-blue-50">
                        <span
                          aria-hidden="true"
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            estado.abierta ? 'bg-[#A3D14B]' : 'bg-slate-300'
                          }`}
                        />
                        {estado.etiqueta}
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-blue-50">
                        {sucursal.direccion}
                      </p>
                      <div className="mt-1 flex gap-5 text-sm font-semibold">
                        <a
                          href={`https://wa.me/${sucursal.whatsapp.replace(/\D/g, '')}`}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`WhatsApp de ${sucursal.nombre}`}
                          className="inline-flex min-h-11 items-center gap-1.5 text-[#cdeb8f] hover:underline"
                        >
                          <MessageCircle className="h-4 w-4" />
                          WhatsApp
                        </a>
                        {sucursal.maps_link && (
                          <a
                            href={sucursal.maps_link}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Mapa de ${sucursal.nombre}`}
                            className="inline-flex min-h-11 items-center gap-1.5 text-white hover:underline"
                          >
                            <MapPin className="h-4 w-4" />
                            Ver mapa
                          </a>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          <div className="mt-3 flex flex-col gap-3 border-t border-white/20 pt-3 md:mt-6 md:flex-row md:items-center md:justify-between md:pt-4">
            <nav aria-label="Pie de página" className="flex flex-wrap gap-x-7">
              {enlaces.map(({ label, ruta }) => (
                <button
                  key={ruta}
                  type="button"
                  onClick={() => onNavigate(ruta)}
                  className="min-h-11 cursor-pointer hover:underline"
                >
                  <span className="text-sm font-semibold">{label}</span>
                </button>
              ))}
            </nav>
            <div className="flex flex-wrap items-center gap-2">
              <p className="mr-1 text-sm text-blue-50">Seguinos</p>
              {REDES.map(({ nombre, url, Icono }) => (
                <a
                  key={nombre}
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`${nombre} de HC Farma`}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white/15 px-4 text-sm font-semibold text-white transition hover:bg-white/25"
                >
                  <Icono className="h-4 w-4" />
                  {nombre}
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="relative bg-[#08227a]/60">
        <div className="mx-auto flex flex-col gap-1 px-5 py-4 text-xs leading-relaxed text-blue-50 md:px-6 lg:flex-row lg:justify-between lg:px-8 xl:px-12">
          <p>
            Sin pago online. Máximo {MAX_POR_PRODUCTO} unidades por producto. Stock y condiciones
            sujetos a confirmación.
          </p>
          <p>© {new Date().getFullYear()} HC Farma</p>
        </div>
      </div>
    </footer>
  );
}
