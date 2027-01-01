import { useEffect, useState } from 'react';
import { calcularEncuadre } from '../lib/encuadre';

interface FotoCentradaProps {
  url: string;
  alt: string;
}

/** Foto con el producto centrado en el cuadro, aunque el archivo traiga el blanco desparejo. */
export function FotoCentrada({ url, alt }: FotoCentradaProps) {
  const [encuadre, setEncuadre] = useState<{ url: string; transform: string | null } | null>(
    null
  );

  useEffect(() => {
    let mounted = true;
    void calcularEncuadre(url).then((transform) => {
      if (mounted) setEncuadre({ url, transform });
    });
    return () => {
      mounted = false;
    };
  }, [url]);

  // Se muestra recién cuando está ubicada, para que no pegue un salto.
  const lista = encuadre?.url === url;

  return (
    <img
      key={url}
      src={url}
      alt={alt}
      style={{ transform: (lista && encuadre.transform) || undefined }}
      className={`h-full w-full object-contain transition-opacity duration-200 ${
        lista ? 'opacity-100' : 'opacity-0'
      }`}
    />
  );
}
