import { Star } from 'lucide-react';

const PUNTOS = [1, 2, 3, 4, 5];

/** Puntuación de 1 a 5 en estrellas, solo para mostrar. */
export function Estrellas({ puntuacion, className = 'h-4 w-4' }: { puntuacion: number; className?: string }) {
  return (
    <span role="img" aria-label={`${puntuacion} de 5 estrellas`} className="inline-flex gap-0.5">
      {PUNTOS.map((punto) => (
        <Star
          key={punto}
          className={`${className} ${
            punto <= Math.round(puntuacion)
              ? 'fill-amber-400 text-amber-400'
              : 'fill-slate-200 text-slate-200'
          }`}
        />
      ))}
    </span>
  );
}
