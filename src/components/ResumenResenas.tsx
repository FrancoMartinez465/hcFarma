import { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { cargarResenas, formatearPromedio, promedioResenas } from '../lib/resenas';
import { Estrellas } from './Estrellas';

/** Acceso a las reseñas desde el inicio. Si todavía no hay ninguna, no se muestra nada. */
export function ResumenResenas({ onVer }: { onVer: () => void }) {
  const [resumen, setResumen] = useState<{ promedio: number; cantidad: number } | null>(null);

  useEffect(() => {
    let mounted = true;
    cargarResenas()
      .then((resenas) => {
        if (mounted) setResumen({ promedio: promedioResenas(resenas), cantidad: resenas.length });
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, []);

  if (!resumen || resumen.cantidad === 0) return null;

  return (
    <button
      type="button"
      onClick={onVer}
      className="mx-auto flex min-h-12 w-full max-w-xl cursor-pointer items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-4 py-2 text-left shadow-sm transition hover:border-[#9dc0ee] hover:bg-[#f8fbff]"
    >
      <span className="text-lg font-extrabold text-[#17243b]">
        {formatearPromedio(resumen.promedio)}
      </span>
      <Estrellas puntuacion={resumen.promedio} />
      <span className="min-w-0 flex-1 truncate text-sm text-slate-600">
        {resumen.cantidad} {resumen.cantidad === 1 ? 'reseña' : 'reseñas'}
      </span>
      <span className="shrink-0 text-sm font-semibold text-[#0F52BA]">Ver todas</span>
      <ChevronRight className="h-4 w-4 shrink-0 text-[#0F52BA]" />
    </button>
  );
}
