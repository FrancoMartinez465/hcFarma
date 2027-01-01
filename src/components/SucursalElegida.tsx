import { MapPin } from 'lucide-react';
import { useSucursal } from '../context/SucursalContext';
import { nombreCortoSucursal } from '../lib/sucursales';

/** Aviso sobre el catálogo: de qué sucursal son los productos y a cuál va el pedido. */
export function SucursalElegida() {
  const { sucursalActiva } = useSucursal();
  if (!sucursalActiva) return null;

  return (
    <div
      role="status"
      className="flex items-center gap-3 rounded-xl border-2 border-[#0F52BA] bg-[#eaf2ff] px-4 py-3"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0F52BA] text-white">
        <MapPin className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-sm text-[#17243b] md:text-base">
          Estás viendo los productos de{' '}
          <strong className="font-extrabold text-[#0F52BA]">
            {nombreCortoSucursal(sucursalActiva.nombre, sucursalActiva.slug)}
          </strong>
        </p>
        <p className="text-xs text-slate-600 md:text-sm">
          Tu pedido va a esta sucursal: {sucursalActiva.direccion}
        </p>
      </div>
    </div>
  );
}
