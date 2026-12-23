import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  CLASE_BOTON_PRINCIPAL,
  CLASE_BOTON_SECUNDARIO,
  CLASE_TARJETA,
} from '../../lib/adminEstilos';
import {
  asignarFotos,
  subirFotoDeProducto,
  type EstadoFoto,
  type FotoAsignada,
} from '../../lib/fotosProductos';
import type { ProductoAdmin } from '../../types/database';
import { ZonaArchivo } from './Campos';

const ETIQUETAS: Record<EstadoFoto, { texto: string; clase: string }> = {
  lista: { texto: 'Lista para subir', clase: 'bg-[#eaf2ff] text-[#0F52BA]' },
  'sin-producto': { texto: 'Sin producto', clase: 'bg-amber-100 text-amber-900' },
  repetida: { texto: 'Repetida', clase: 'bg-amber-100 text-amber-900' },
  subida: { texto: 'Subida', clase: 'bg-[#eef5df] text-[#4D680B]' },
  error: { texto: 'No se pudo subir', clase: 'bg-red-50 text-red-700' },
};

interface FotosMasivasProps {
  productos: ProductoAdmin[];
  onSubidas: () => Promise<void>;
}

/** Carga varias fotos juntas: cada una va al producto cuyo código es el nombre del archivo. */
export function FotosMasivas({ productos, onSubidas }: FotosMasivasProps) {
  const [fotos, setFotos] = useState<FotoAsignada[]>([]);
  const [progreso, setProgreso] = useState<{ hechas: number; total: number } | null>(null);
  const vistasPrevias = useRef<string[]>([]);

  const liberarVistas = () => {
    vistasPrevias.current.forEach((url) => URL.revokeObjectURL(url));
    vistasPrevias.current = [];
  };
  useEffect(() => liberarVistas, []);

  const mostrar = (nuevas: FotoAsignada[]) => {
    liberarVistas();
    vistasPrevias.current = nuevas.map((foto) => foto.vistaPrevia);
    setFotos(nuevas);
  };

  const handleElegir = (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const archivos = Array.from(input.files ?? []);
    input.value = '';
    if (archivos.length > 0) mostrar(asignarFotos(archivos, productos));
  };

  const pendientes = fotos.filter((foto) => foto.estado === 'lista' || foto.estado === 'error');
  const subidas = fotos.filter((foto) => foto.estado === 'subida').length;

  const handleSubir = async () => {
    setProgreso({ hechas: 0, total: pendientes.length });
    for (const [indice, foto] of pendientes.entries()) {
      let estado: EstadoFoto = 'subida';
      try {
        await subirFotoDeProducto(foto.archivo, foto.producto!.id);
      } catch {
        estado = 'error';
      }
      setFotos((actuales) => actuales.map((f) => (f.id === foto.id ? { ...f, estado } : f)));
      setProgreso({ hechas: indice + 1, total: pendientes.length });
    }
    await onSubidas();
    setProgreso(null);
  };

  return (
    <section className={`p-5 sm:p-6 ${CLASE_TARJETA}`}>
      <h2 className="text-lg font-extrabold text-[#17243b]">Cargar fotos en grupo</h2>
      <p className="mt-1 text-[15px] text-slate-600">
        Nombrá cada foto con el código interno o de barras del producto, por ejemplo{' '}
        <b>99001001.jpg</b>. Los productos ya tienen que estar cargados.
      </p>
      <div className="mt-5">
        <ZonaArchivo
          titulo="Elegí o arrastrá las fotos"
          ayuda="Podés elegir muchas juntas. Se achican solas antes de subirse."
          accept="image/*"
          multiple
          disabled={progreso !== null}
          onChange={handleElegir}
        />
      </div>

      {fotos.length > 0 && (
        <div className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="status" className="text-sm font-semibold text-slate-600">
              {progreso
                ? `Subiendo ${progreso.hechas} de ${progreso.total}…`
                : [
                    pendientes.length > 0 && `${pendientes.length} para subir`,
                    subidas > 0 && `${subidas} subidas`,
                    fotos.length - pendientes.length - subidas > 0 &&
                      `${fotos.length - pendientes.length - subidas} sin asignar`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
            </p>
            <div className="flex w-full gap-2 sm:w-auto">
              <button
                type="button"
                onClick={() => mostrar([])}
                disabled={progreso !== null}
                className={CLASE_BOTON_SECUNDARIO}
              >
                <span className="text-sm font-semibold">
                  {pendientes.length > 0 ? 'Descartar' : 'Cerrar'}
                </span>
              </button>
              {pendientes.length > 0 && (
                <button
                  type="button"
                  onClick={handleSubir}
                  disabled={progreso !== null}
                  className={`${CLASE_BOTON_PRINCIPAL} flex-1`}
                >
                  <span className="text-sm font-bold">
                    Subir {pendientes.length} {pendientes.length === 1 ? 'foto' : 'fotos'}
                  </span>
                </button>
              )}
            </div>
          </div>
          <ul className="mt-3 max-h-[480px] divide-y divide-slate-100 overflow-y-auto">
            {fotos.map((foto) => (
              <li key={foto.id} className="flex items-center gap-3 py-3">
                <img
                  src={foto.vistaPrevia}
                  alt=""
                  loading="lazy"
                  className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-1"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-bold text-[#17243b]">
                    {foto.producto?.nombre ?? 'Ningún producto tiene ese código'}
                  </p>
                  <p className="truncate text-sm text-slate-500">{foto.archivo.name}</p>
                  {foto.estado === 'lista' && foto.producto?.imagen_url && (
                    <p className="text-sm font-medium text-amber-800">Reemplaza la foto actual</p>
                  )}
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${ETIQUETAS[foto.estado].clase}`}
                >
                  {ETIQUETAS[foto.estado].texto}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
