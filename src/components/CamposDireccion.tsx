import { useEffect, useRef } from 'react';
import type { FormularioDireccion } from '../hooks/useDireccion';
import { CampoBarrio } from './CampoBarrio';

interface CamposDireccionProps {
  /** Prefijo de los id, para que no se repitan entre el carrito y la cuenta. */
  idBase: string;
  formulario: FormularioDireccion;
  deshabilitado: boolean;
  obligatoria: boolean;
  conCodigoPostal?: boolean;
  onUsarIgual: () => void;
}

const campo =
  'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-[#17243b] placeholder:text-slate-500 focus:border-[#0F52BA] focus:outline-none';
const etiqueta = 'mb-1.5 block text-sm font-semibold text-slate-700';

export function CamposDireccion({
  idBase,
  formulario,
  deshabilitado,
  obligatoria,
  conCodigoPostal = false,
  onUsarIgual,
}: CamposDireccionProps) {
  const { direccion, revision, cambiar } = formulario;
  const avisoRef = useRef<HTMLDivElement>(null);

  // El botón de enviar queda lejos de estos campos: sin esto el aviso no se ve.
  useEffect(() => {
    if (revision) avisoRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [revision]);

  const opcional = <span className="font-normal text-slate-500">(opcional)</span>;

  return (
    <fieldset disabled={deshabilitado} className="min-w-0">
      <legend className="sr-only">Dirección en Córdoba Capital</legend>
      <div className="grid grid-cols-6 gap-3">
        <div className="col-span-4">
          <label htmlFor={`${idBase}-calle`} className={etiqueta}>
            Calle o avenida
          </label>
          <input
            id={`${idBase}-calle`}
            type="text"
            autoComplete="off"
            required={obligatoria}
            value={direccion.calle}
            onChange={(event) => cambiar('calle', event.target.value)}
            placeholder="Ej.: Av. Colón"
            className={campo}
          />
        </div>
        <div className="col-span-2">
          <label htmlFor={`${idBase}-numero`} className={etiqueta}>
            Número
          </label>
          <input
            id={`${idBase}-numero`}
            type="text"
            autoComplete="off"
            required={obligatoria}
            value={direccion.numero}
            onChange={(event) => cambiar('numero', event.target.value)}
            placeholder="513"
            className={campo}
          />
        </div>
        <div className={conCodigoPostal ? 'col-span-6 sm:col-span-4' : 'col-span-6'}>
          <label htmlFor={`${idBase}-barrio`} className={etiqueta}>
            Barrio {opcional}
          </label>
          <CampoBarrio
            id={`${idBase}-barrio`}
            valor={direccion.barrio}
            onCambiar={(valor) => cambiar('barrio', valor)}
            className={campo}
          />
        </div>
        {conCodigoPostal && (
          <div className="col-span-6 sm:col-span-2">
            <label htmlFor={`${idBase}-cp`} className={etiqueta}>
              Código postal {opcional}
            </label>
            <input
              id={`${idBase}-cp`}
              type="text"
              autoComplete="postal-code"
              value={direccion.codigoPostal}
              onChange={(event) => cambiar('codigoPostal', event.target.value)}
              placeholder="Ej.: X5000"
              className={campo}
            />
          </div>
        )}
        <div className="col-span-6">
          <label htmlFor={`${idBase}-referencias`} className={etiqueta}>
            Piso, departamento o referencia {opcional}
          </label>
          <input
            id={`${idBase}-referencias`}
            type="text"
            value={direccion.referencias}
            onChange={(event) => cambiar('referencias', event.target.value)}
            placeholder="Piso 2, departamento B"
            className={campo}
          />
        </div>
      </div>

      {revision && (
        <div
          ref={avisoRef}
          role="alert"
          className="mt-4 space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
        >
          {revision.calle === 'no-encontrada' && (
            <div>
              <p className="font-semibold">
                No encontramos “{direccion.calle.trim()} {direccion.numero.trim()}” en Córdoba
                Capital.
              </p>
              <Sugerencias
                nombres={revision.sugerenciasCalle}
                onElegir={(nombre) => cambiar('calle', nombre)}
              />
            </div>
          )}
          {revision.calle === 'altura-dudosa' && (
            <p className="font-semibold">
              La calle existe, pero no encontramos el número {direccion.numero.trim()}. Revisalo.
            </p>
          )}
          {revision.barrio === 'no-encontrado' && (
            <div>
              <p className="font-semibold">
                “{direccion.barrio.trim()}” no figura entre los barrios de Córdoba Capital.
              </p>
              <Sugerencias
                nombres={revision.sugerenciasBarrio}
                onElegir={(nombre) => cambiar('barrio', nombre)}
              />
            </div>
          )}
          <div className="border-t border-amber-200 pt-3">
            <p>Corregila, o si está bien escrita usala igual y la sucursal la confirma con vos.</p>
            <button
              type="button"
              onClick={onUsarIgual}
              className="mt-2 min-h-11 cursor-pointer rounded-lg border border-amber-400 bg-white px-4 text-amber-950 transition hover:bg-amber-100"
            >
              <span className="text-sm font-bold">Está bien, usarla igual</span>
            </button>
          </div>
        </div>
      )}
    </fieldset>
  );
}

function Sugerencias({
  nombres,
  onElegir,
}: {
  nombres: string[];
  onElegir: (nombre: string) => void;
}) {
  if (nombres.length === 0) return null;
  return (
    <div className="mt-2">
      <p>¿Quisiste decir…?</p>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {nombres.map((nombre) => (
          <button
            key={nombre}
            type="button"
            onClick={() => onElegir(nombre)}
            className="min-h-11 cursor-pointer rounded-full border border-[#9dc0ee] bg-white px-4 text-[#0F52BA] transition hover:bg-[#eaf2ff]"
          >
            <span className="text-sm font-semibold">{nombre}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
