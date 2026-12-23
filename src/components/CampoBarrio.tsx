import { useState } from 'react';
import { Check } from 'lucide-react';
import { encontrarBarrio, sugerirBarrios } from '../lib/barrios';

interface CampoBarrioProps {
  id: string;
  valor: string;
  className: string;
  onCambiar: (valor: string) => void;
}

export function CampoBarrio({ id, valor, className, onCambiar }: CampoBarrioProps) {
  const [abierto, setAbierto] = useState(false);
  const [activa, setActiva] = useState(-1);

  const opciones = abierto ? sugerirBarrios(valor, 6) : [];
  const reconocido = encontrarBarrio(valor);
  const idLista = `${id}-opciones`;

  const elegir = (nombre: string) => {
    onCambiar(nombre);
    setAbierto(false);
    setActiva(-1);
  };

  const handleTecla = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (opciones.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiva((actual) => (actual + 1) % opciones.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiva((actual) => (actual <= 0 ? opciones.length - 1 : actual - 1));
    } else if (event.key === 'Enter' && opciones[activa]) {
      event.preventDefault();
      elegir(opciones[activa]);
    } else if (event.key === 'Escape') {
      setAbierto(false);
    }
  };

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={opciones.length > 0}
        aria-controls={idLista}
        aria-activedescendant={opciones[activa] ? `${idLista}-${activa}` : undefined}
        autoComplete="off"
        value={valor}
        onChange={(event) => {
          onCambiar(event.target.value);
          setAbierto(true);
          setActiva(-1);
        }}
        onKeyDown={handleTecla}
        onBlur={() => setAbierto(false)}
        placeholder="Ej.: Alberdi"
        className={`${className} pr-10`}
      />
      {reconocido && (
        <Check
          aria-label="Barrio reconocido"
          className="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[#5f8a14]"
          strokeWidth={3}
        />
      )}
      {opciones.length > 0 && (
        <ul
          id={idLista}
          role="listbox"
          aria-label="Barrios de Córdoba Capital"
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg"
        >
          {opciones.map((nombre, indice) => (
            <li
              key={nombre}
              id={`${idLista}-${indice}`}
              role="option"
              aria-selected={indice === activa}
              // Evita que el campo pierda el foco antes de registrar el clic.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => elegir(nombre)}
              className={`cursor-pointer px-4 py-2.5 text-base text-[#17243b] ${
                indice === activa ? 'bg-[#eaf2ff]' : 'hover:bg-[#f1f6fd]'
              }`}
            >
              {nombre}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
