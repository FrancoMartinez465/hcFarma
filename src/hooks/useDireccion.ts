import { useState } from 'react';
import { parsearDireccionHabitual, type DireccionHabitual } from '../lib/address';
import {
  necesitaRevision,
  partesSinVerificar,
  validarDireccionCordoba,
  type ResultadoValidacionDireccion,
} from '../lib/addressValidation';

export type CampoDireccion = Exclude<keyof DireccionHabitual, 'localidad' | 'sinVerificar'>;

/** Estado de un formulario de dirección, precargado con la que tiene guardada el cliente. */
export function useDireccion(guardada: string | null) {
  const [direccion, setDireccion] = useState<DireccionHabitual>(() =>
    parsearDireccionHabitual(guardada)
  );
  const [revision, setRevision] = useState<ResultadoValidacionDireccion | null>(null);

  // Si cambia la dirección guardada (al entrar o al guardarla), se vuelve a cargar.
  const [cargada, setCargada] = useState(guardada);
  if (guardada !== cargada) {
    setCargada(guardada);
    setDireccion(parsearDireccionHabitual(guardada));
    setRevision(null);
  }

  const cambiar = (campo: CampoDireccion, valor: string) => {
    setDireccion((actual) => ({
      ...actual,
      [campo]: valor,
      // El piso o la referencia no cambian lo que ya se había confirmado.
      sinVerificar: campo === 'referencias' ? actual.sinVerificar : '',
    }));
    if (campo !== 'referencias') setRevision(null);
  };

  /** Devuelve la dirección lista para guardar, o null si el cliente tiene que revisarla. */
  const comprobar = async (usarIgual = false): Promise<DireccionHabitual | null> => {
    setRevision(null);
    const resultado = await validarDireccionCordoba(direccion);
    const yaConfirmada = usarIgual || Boolean(direccion.sinVerificar);

    if (necesitaRevision(resultado) && !yaConfirmada) {
      setRevision(resultado);
      return null;
    }

    const comprobada = {
      ...resultado.direccion,
      localidad: 'Córdoba Capital',
      sinVerificar: partesSinVerificar(resultado),
    };
    setDireccion(comprobada);
    return comprobada;
  };

  const tieneDatos = [
    direccion.calle,
    direccion.numero,
    direccion.barrio,
    direccion.codigoPostal,
    direccion.referencias,
  ].some((valor) => valor.trim());

  return { direccion, revision, tieneDatos, cambiar, comprobar };
}

export type FormularioDireccion = ReturnType<typeof useDireccion>;
