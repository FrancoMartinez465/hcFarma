import { useRef, useState } from 'react';
import { Check, ChevronDown, MapPin } from 'lucide-react';
import { useSucursal } from '../context/SucursalContext';
import { estadoSucursalAhora } from '../lib/horarios';

function nombreCortoSucursal(nombre: string, slug: string): string {
  const slugNormalizado = slug.toLowerCase();
  const nombreNormalizado = nombre.toLowerCase();

  if (slugNormalizado.includes('gandhi') || nombreNormalizado.includes('gandhi')) {
    return 'Gandhi';
  }
  if (
    slugNormalizado.includes('ruta-20') ||
    slugNormalizado.includes('ruta20') ||
    nombreNormalizado.includes('ruta 20')
  ) {
    return 'Ruta 20';
  }
  if (
    slugNormalizado.includes('san-martin') ||
    slugNormalizado.includes('sanmartin') ||
    nombreNormalizado.includes('san martin')
  ) {
    return 'San Martin';
  }

  return nombre.replace(/^hc\s*farma\s*/i, '').trim() || nombre;
}

/** Sucursal elegida y si está abierta. Va en la franja superior del encabezado. */
export function SucursalSelector() {
  const { sucursales, sucursalActiva, loading, selectSucursal } = useSucursal();
  const menuRef = useRef<HTMLDetailsElement>(null);
  const [menuAbierto, setMenuAbierto] = useState(false);

  if (loading || sucursales.length === 0 || !sucursalActiva) {
    return (
      <p className="flex min-h-10 items-center justify-center gap-2 px-4 text-sm font-medium">
        <MapPin className="h-4 w-4" />
        Tres sucursales en Córdoba Capital
      </p>
    );
  }

  const estadoActual = estadoSucursalAhora(sucursalActiva.horarios_json);

  const elegirSucursal = (id: string) => {
    selectSucursal(id);
    if (menuRef.current) menuRef.current.open = false;
    setMenuAbierto(false);
  };

  return (
    <details
      ref={menuRef}
      onToggle={(event) => setMenuAbierto(event.currentTarget.open)}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && menuRef.current) {
          menuRef.current.open = false;
          setMenuAbierto(false);
        }
      }}
      className="group relative w-full md:w-auto"
    >
      <summary
        aria-label={`Sucursal seleccionada: ${sucursalActiva.nombre}. Elegir otra sucursal`}
        aria-haspopup="menu"
        aria-expanded={menuAbierto}
        className="flex min-h-10 w-full cursor-pointer list-none items-center gap-2 px-4 text-left text-sm text-white md:px-0 [&::-webkit-details-marker]:hidden"
      >
        <MapPin className="h-4 w-4 shrink-0" />
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <span className="truncate">
            Sucursal{' '}
            <strong className="font-bold">
              {nombreCortoSucursal(sucursalActiva.nombre, sucursalActiva.slug)}
            </strong>
          </span>
          <span className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-blue-100">
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${
                estadoActual.abierta ? 'bg-[#A3D14B]' : 'bg-slate-300'
              }`}
            />
            {estadoActual.etiqueta}
          </span>
        </span>
        <ChevronDown
          className={`h-5 w-5 shrink-0 text-white transition-transform ${
            menuAbierto ? 'rotate-180' : ''
          }`}
        />
      </summary>

      {menuAbierto && (
        <div
          role="menu"
          aria-label="Elegir sucursal"
          className="absolute inset-x-4 top-full z-[60] mt-2 max-h-[min(60vh,24rem)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-xl md:inset-x-auto md:left-0 md:w-80"
        >
          {sucursales.map((sucursal) => {
            const seleccionada = sucursal.id === sucursalActiva.id;
            const estado = estadoSucursalAhora(sucursal.horarios_json);
            return (
              <button
                key={sucursal.id}
                type="button"
                role="menuitemradio"
                aria-checked={seleccionada}
                onClick={() => elegirSucursal(sucursal.id)}
                className={`flex w-full items-start gap-3 rounded-xl p-3 text-left transition ${
                  seleccionada
                    ? 'bg-[#eaf2ff] text-[#0F52BA]'
                    : 'text-[#17243b] hover:bg-slate-50'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    seleccionada ? 'bg-white' : 'bg-slate-100'
                  }`}
                >
                  {seleccionada ? (
                    <Check className="h-5 w-5" />
                  ) : (
                    <MapPin className="h-5 w-5 text-slate-500" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-bold">
                    {nombreCortoSucursal(sucursal.nombre, sucursal.slug)}
                  </span>
                  <span
                    className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                      estado.abierta
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {estado.etiqueta}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </details>
  );
}

