import { useState } from 'react';
import { urlAvatarResena } from '../lib/resenas';

/** Foto de perfil de quien escribió la reseña, o sus iniciales si no tiene. */
export function AvatarResena({ nombre, avatar }: { nombre: string; avatar: string | null }) {
  const [fallo, setFallo] = useState(false);
  const palabras = nombre.split(' ');
  const iniciales = [palabras[0], palabras.length > 1 ? palabras[palabras.length - 1] : '']
    .map((palabra) => palabra.charAt(0).toUpperCase())
    .join('');

  return (
    <span
      aria-hidden="true"
      className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#eaf2ff] text-sm font-bold text-[#0F52BA]"
    >
      {avatar && !fallo ? (
        <img
          src={urlAvatarResena(avatar)}
          alt=""
          loading="lazy"
          onError={() => setFallo(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        iniciales
      )}
    </span>
  );
}
