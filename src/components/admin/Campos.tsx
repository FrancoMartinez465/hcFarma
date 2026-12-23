import { useState, type ChangeEvent, type DragEvent, type ReactNode } from 'react';
import { Check, UploadCloud } from 'lucide-react';

/** Campo de formulario con su título arriba. */
export function Campo({
  titulo,
  ayuda,
  children,
}: {
  titulo: string;
  ayuda?: string;
  children: ReactNode;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-sm font-semibold text-slate-700">{titulo}</span>
      {children}
      {ayuda && <span className="mt-1.5 block text-sm text-slate-500">{ayuda}</span>}
    </label>
  );
}

/** Opción que se marca o desmarca, por ejemplo una sucursal. */
export function OpcionMarcable({
  marcada,
  onCambiar,
  children,
}: {
  marcada: boolean;
  onCambiar: (marcada: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label
      className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3.5 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#78a7ed] ${
        marcada
          ? 'border-[#0F52BA] bg-[#eaf2ff] text-[#0F52BA]'
          : 'border-slate-300 bg-white text-slate-600 hover:border-[#9dc0ee]'
      }`}
    >
      <input
        type="checkbox"
        checked={marcada}
        onChange={(e) => onCambiar(e.target.checked)}
        className="sr-only"
      />
      <span
        aria-hidden="true"
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
          marcada ? 'border-[#0F52BA] bg-[#0F52BA] text-white' : 'border-slate-300 bg-white'
        }`}
      >
        {marcada && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
      </span>
      <span className="text-sm font-semibold">{children}</span>
    </label>
  );
}

interface ZonaArchivoProps {
  titulo: string;
  ayuda: string;
  accept: string;
  multiple?: boolean;
  disabled?: boolean;
  grande?: boolean;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
}

function esAceptado(archivo: File, accept: string): boolean {
  return accept.split(',').some((tipo) =>
    tipo.endsWith('/*')
      ? archivo.type.startsWith(tipo.slice(0, -1))
      : archivo.name.toLowerCase().endsWith(tipo)
  );
}

/** Recuadro para elegir un archivo o arrastrarlo desde la computadora. */
export function ZonaArchivo({
  titulo,
  ayuda,
  accept,
  multiple,
  disabled,
  grande,
  onChange,
}: ZonaArchivoProps) {
  const [encima, setEncima] = useState(false);
  const [rechazado, setRechazado] = useState(false);

  const handleSoltar = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setEncima(false);
    if (disabled) return;
    const archivos = Array.from(e.dataTransfer.files);
    const validos =
      archivos.length > 0 &&
      (multiple || archivos.length === 1) &&
      archivos.every((archivo) => esAceptado(archivo, accept));
    setRechazado(!validos);
    const input = e.currentTarget.querySelector('input');
    if (!validos || !input) return;
    input.files = e.dataTransfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };

  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setEncima(true);
      }}
      onDragLeave={() => setEncima(false)}
      onDrop={handleSoltar}
      className={`flex items-center rounded-xl border-2 border-dashed transition has-[:focus-visible]:border-[#0F52BA] ${
        grande ? 'flex-col justify-center gap-3 px-4 py-10 text-center' : 'gap-3 p-3.5'
      } ${encima ? 'border-[#0F52BA] bg-[#eaf2ff]' : 'border-slate-300 bg-slate-50'} ${
        disabled
          ? 'cursor-not-allowed opacity-60'
          : 'cursor-pointer hover:border-[#0F52BA] hover:bg-[#f4f8ff]'
      }`}
    >
      <input
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        onChange={(e) => {
          setRechazado(false);
          onChange(e);
        }}
        className="sr-only"
      />
      <span
        className={`flex shrink-0 items-center justify-center rounded-xl bg-white text-[#0F52BA] shadow-sm ${
          grande ? 'h-14 w-14' : 'h-11 w-11'
        }`}
      >
        <UploadCloud className={grande ? 'h-7 w-7' : 'h-5 w-5'} />
      </span>
      <span className="min-w-0">
        <span
          className={`block font-bold text-[#17243b] ${grande ? 'text-lg' : 'text-sm'}`}
        >
          {titulo}
        </span>
        <span className="mt-0.5 block text-sm text-slate-500">{ayuda}</span>
        {rechazado && (
          <span role="alert" className="mt-1 block text-sm font-semibold text-red-700">
            Ese archivo no se puede usar acá.
          </span>
        )}
      </span>
    </label>
  );
}
