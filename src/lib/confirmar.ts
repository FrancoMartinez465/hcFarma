import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { DialogoConfirmar } from '../components/DialogoConfirmar';

/** Reemplaza a window.confirm con un cartel propio de la página. */
export function confirmar(opciones: {
  titulo: string;
  detalle?: string;
  accion: string;
}): Promise<boolean> {
  return new Promise((resolve) => {
    const contenedor = document.body.appendChild(document.createElement('div'));
    const raiz = createRoot(contenedor);
    const onResponder = (confirmado: boolean) => {
      raiz.unmount();
      contenedor.remove();
      resolve(confirmado);
    };
    raiz.render(createElement(DialogoConfirmar, { ...opciones, onResponder }));
  });
}
