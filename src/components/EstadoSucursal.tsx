import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, MapPin } from 'lucide-react';
import { useSucursal } from '../context/SucursalContext';
import { estadoSucursalAhora } from '../lib/horarios';
import { nombreCortoSucursal } from '../lib/sucursales';

/** Única elección de sucursal: define qué productos se ven y a dónde va el pedido. */
export function EstadoSucursal() {
  const { sucursales, sucursalActiva, loading, selectSucursal } = useSucursal();
  const [abierto, setAbierto] = useState(false);
  const contenedorRef = useRef<HTMLDivElement>(null);
  const botonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!abierto) return;

    const cerrarAfuera = (evento: PointerEvent) => {
      if (!contenedorRef.current?.contains(evento.target as Node)) setAbierto(false);
    };
    const cerrarConEscape = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return;
      setAbierto(false);
      botonRef.current?.focus();
    };

    document.addEventListener('pointerdown', cerrarAfuera);
    document.addEventListener('keydown', cerrarConEscape);
    return () => {
      document.removeEventListener('pointerdown', cerrarAfuera);
      document.removeEventListener('keydown', cerrarConEscape);
    };
  }, [abierto]);

  if (loading || !sucursalActiva) {
    return (
      <p className="flex min-h-10 items-center gap-2 px-4 text-sm font-medium md:px-0">
        <MapPin className="h-4 w-4" />
        Tres sucursales en Córdoba Capital
      </p>
    );
  }

  const estado = estadoSucursalAhora(sucursalActiva.horarios_json);

  const elegir = (sucursalId: string) => {
    setAbierto(false);
    botonRef.current?.focus();
    if (sucursalId !== sucursalActiva.id) void selectSucursal(sucursalId);
  };

  return (
    <div
      ref={contenedorRef}
      className="relative flex min-h-12 min-w-0 items-center gap-2.5 px-4 text-sm text-white md:px-0"
    >
      <button
        ref={botonRef}
        type="button"
        aria-expanded={abierto}
        aria-controls="menu-sucursales"
        onClick={() => setAbierto((previo) => !previo)}
        className="flex min-h-9 min-w-0 cursor-pointer items-center gap-1.5 rounded-full bg-white py-1 pl-2.5 pr-2.5 text-[#0A2F9E] transition hover:bg-[#eaf2ff]"
      >
        <MapPin className="h-4 w-4 shrink-0 text-[#5c791b]" />
        <span className="shrink-0 text-sm">Tu sucursal:</span>
        <strong className="truncate text-base font-extrabold leading-6">
          {nombreCortoSucursal(sucursalActiva.nombre, sucursalActiva.slug)}
        </strong>
        <ChevronDown className={`h-4 w-4 shrink-0 transition ${abierto ? 'rotate-180' : ''}`} />
      </button>
      <span className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-white">
        <span
          aria-hidden="true"
          className={`h-2 w-2 rounded-full ${estado.abierta ? 'bg-[#A3D14B]' : 'bg-slate-300'}`}
        />
        {estado.etiqueta}
      </span>

      {abierto && (
        <div
          id="menu-sucursales"
          className="absolute left-4 top-full z-50 mt-1 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-2 text-[#17243b] shadow-xl md:left-0"
        >
          <p className="px-3 pb-2 pt-1.5 text-sm font-medium text-slate-600">
            ¿En qué sucursal querés comprar?
          </p>
          <ul className="space-y-1">
            {sucursales.map((sucursal) => {
              const elegida = sucursal.id === sucursalActiva.id;
              const { abierta, etiqueta } = estadoSucursalAhora(sucursal.horarios_json);
              return (
                <li key={sucursal.id}>
                  <button
                    type="button"
                    aria-pressed={elegida}
                    onClick={() => elegir(sucursal.id)}
                    className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                      elegida ? 'bg-[#eaf2ff]' : 'hover:bg-[#f3f7fd]'
                    }`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="text-base font-bold">
                          {nombreCortoSucursal(sucursal.nombre, sucursal.slug)}
                        </span>
                        <span
                          className={`text-xs font-semibold ${abierta ? 'text-[#58750D]' : 'text-slate-500'}`}
                        >
                          {etiqueta}
                        </span>
                      </span>
                      <span className="block truncate text-xs text-slate-600">
                        {sucursal.direccion}
                      </span>
                    </span>
                    {elegida && <Check className="h-5 w-5 shrink-0 text-[#0F52BA]" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
