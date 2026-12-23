import { useRef, useState } from 'react';
import { Check, ChevronDown, MapPin } from 'lucide-react';
import { useSucursal } from '../context/SucursalContext';
import { estadoSucursalAhora } from '../lib/horarios';

interface SucursalSelectorProps {
  /** compacta: escritorio · tarjeta: tablets · franja: celulares */
  variante?: 'compacta' | 'tarjeta' | 'franja';
}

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

export function SucursalSelector({ variante = 'compacta' }: SucursalSelectorProps) {
  const { sucursales, sucursalActiva, loading, selectSucursal } = useSucursal();
  const mobile = variante === 'tarjeta';
  const franja = variante === 'franja';
  const menuRef = useRef<HTMLDetailsElement>(null);
  const [menuAbierto, setMenuAbierto] = useState(false);

  if (loading || sucursales.length === 0 || !sucursalActiva) {
    if (!franja) return null;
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
      className={`group relative ${mobile || franja ? 'w-full' : 'w-fit'}`}
    >
      <summary
        aria-label={`Sucursal seleccionada: ${sucursalActiva.nombre}. Elegir otra sucursal`}
        aria-haspopup="menu"
        aria-expanded={menuAbierto}
        className={
          franja
            ? 'flex min-h-10 w-full cursor-pointer list-none items-center gap-2 px-4 text-left text-sm text-white [&::-webkit-details-marker]:hidden'
            : mobile
            ? 'flex w-full cursor-pointer list-none items-center gap-3 rounded-2xl border border-[#d7e5f7] bg-[#f3f7fd] p-3 text-left shadow-sm transition hover:border-[#b8cfee] [&::-webkit-details-marker]:hidden'
            : 'flex max-w-[280px] cursor-pointer list-none items-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-base shadow-xs transition hover:border-[#c5d8f3] [&::-webkit-details-marker]:hidden'
        }
      >
        {franja ? (
          <MapPin className="h-4 w-4 shrink-0" />
        ) : (
          <span
            className={
              mobile
                ? 'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#0F52BA] shadow-xs'
                : 'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#eaf2ff] text-[#0F52BA]'
            }
          >
            <MapPin className={mobile ? 'h-5 w-5' : 'h-4 w-4'} />
          </span>
        )}
        {franja ? (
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
        ) : mobile ? (
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Sucursal para consultar
            </span>
            <span className="block text-base font-bold text-[#17243b]">
              {nombreCortoSucursal(sucursalActiva.nombre, sucursalActiva.slug)}
            </span>
            <span
              title={estadoActual.detalle}
              className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
                estadoActual.abierta
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {estadoActual.etiqueta}
            </span>
          </span>
        ) : (
          <>
            <span className="block min-w-0 max-w-[140px] truncate text-base font-bold text-[#17243b]">
              {nombreCortoSucursal(sucursalActiva.nombre, sucursalActiva.slug)}
            </span>
            <span
              title={estadoActual.detalle}
              className={`hidden shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold sm:inline-flex ${
                estadoActual.abierta
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {estadoActual.etiqueta}
            </span>
          </>
        )}
        <ChevronDown
          className={`h-5 w-5 shrink-0 ${franja ? 'text-white' : 'text-slate-500'} transition-transform ${
            menuAbierto ? 'rotate-180' : ''
          }`}
        />
      </summary>

      {menuAbierto && (
        <div
          role="menu"
          aria-label="Elegir sucursal"
          className={`absolute top-full z-[60] mt-2 max-h-[min(60vh,24rem)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-xl ${
            franja ? 'inset-x-4' : mobile ? 'left-0 w-full' : 'left-0 w-80'
          }`}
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

