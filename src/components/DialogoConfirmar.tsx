import { useEffect, useRef } from 'react';
import { CLASE_BOTON_SECUNDARIO } from '../lib/adminEstilos';

interface DialogoConfirmarProps {
  titulo: string;
  detalle?: string;
  /** Texto del botón que confirma, como "Eliminar". */
  accion: string;
  onResponder: (confirmado: boolean) => void;
}

/** Pregunta antes de eliminar algo. Se abre con `confirmar()`, de lib/confirmar. */
export function DialogoConfirmar({ titulo, detalle, accion, onResponder }: DialogoConfirmarProps) {
  const dialogoRef = useRef<HTMLDialogElement>(null);
  const cancelarRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!dialogoRef.current?.open) dialogoRef.current?.showModal();
    // Así, apretar Enter sin querer no elimina nada.
    cancelarRef.current?.focus();
  }, []);

  return (
    <dialog
      ref={dialogoRef}
      role="alertdialog"
      aria-labelledby="confirmar-titulo"
      aria-describedby={detalle ? 'confirmar-detalle' : undefined}
      onClose={() => onResponder(false)}
      onClick={(event) => {
        if (event.target === event.currentTarget) onResponder(false);
      }}
      className="fixed inset-0 m-auto h-fit w-[calc(100%-2rem)] max-w-sm rounded-3xl bg-white p-0 text-[#17243b] shadow-2xl backdrop:bg-[#0b132b]/60"
    >
      <div className="p-5 sm:p-6">
        <h2 id="confirmar-titulo" className="break-words text-lg font-extrabold leading-snug">
          {titulo}
        </h2>
        {detalle && (
          <p id="confirmar-detalle" className="mt-2 text-base leading-relaxed text-slate-600">
            {detalle}
          </p>
        )}
        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            ref={cancelarRef}
            type="button"
            onClick={() => onResponder(false)}
            className={CLASE_BOTON_SECUNDARIO}
          >
            <span className="font-bold">Cancelar</span>
          </button>
          <button
            type="button"
            onClick={() => onResponder(true)}
            className="min-h-11 cursor-pointer rounded-xl bg-red-700 px-4 text-white transition hover:bg-red-800"
          >
            <span className="font-bold">{accion}</span>
          </button>
        </div>
      </div>
    </dialog>
  );
}
