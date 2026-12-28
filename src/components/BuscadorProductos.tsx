import { Search } from 'lucide-react';
import { seleccionarCodigoAlEnter } from '../lib/codigos';

interface BuscadorProductosProps {
  valor: string;
  onBuscar: (texto: string) => void;
}

export function BuscadorProductos({ valor, onBuscar }: BuscadorProductosProps) {
  return (
    <div className="relative">
      <input
        type="search"
        value={valor}
        onChange={(e) => onBuscar(e.target.value)}
        onKeyDown={seleccionarCodigoAlEnter}
        aria-label="Buscar productos"
        placeholder="¿Qué estás buscando?"
        className="h-12 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-4 pr-12 text-base text-[#17243b] shadow-sm placeholder:text-slate-500 focus:border-[#0F52BA] focus:outline-none"
      />
      <Search className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#17243b]" />
    </div>
  );
}
