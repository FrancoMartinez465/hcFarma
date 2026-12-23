import { MapPin } from 'lucide-react';
import { useSucursal } from '../context/SucursalContext';
import { estadoSucursalAhora } from '../lib/horarios';
import { nombreCortoSucursal } from '../lib/sucursales';

/** Sucursal del pedido y si está abierta. Se elige con el filtro del catálogo. */
export function EstadoSucursal() {
  const { sucursalActiva, loading } = useSucursal();

  if (loading || !sucursalActiva) {
    return (
      <p className="flex min-h-10 items-center gap-2 px-4 text-sm font-medium md:px-0">
        <MapPin className="h-4 w-4" />
        Tres sucursales en Córdoba Capital
      </p>
    );
  }

  const estado = estadoSucursalAhora(sucursalActiva.horarios_json);

  return (
    <p className="flex min-h-10 min-w-0 items-center gap-2 px-4 text-sm text-white md:px-0">
      <MapPin className="h-4 w-4 shrink-0" />
      <span className="truncate">
        Sucursal{' '}
        <strong className="font-bold">
          {nombreCortoSucursal(sucursalActiva.nombre, sucursalActiva.slug)}
        </strong>
      </span>
      <span className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-blue-100">
        <span
          aria-hidden="true"
          className={`h-2 w-2 rounded-full ${estado.abierta ? 'bg-[#A3D14B]' : 'bg-slate-300'}`}
        />
        {estado.etiqueta}
      </span>
    </p>
  );
}
