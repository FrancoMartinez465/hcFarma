import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ImagePlus, Star, X } from 'lucide-react';
import {
  CLASE_BOTON_PRINCIPAL,
  CLASE_BOTON_SECUNDARIO,
  CLASE_INPUT,
  CLASE_TARJETA,
} from '../lib/adminEstilos';
import { mensajeErrorEnEspanol } from '../lib/errorMessages';
import { achicarFoto } from '../lib/imagenes';
import {
  borrarFotosResena,
  guardarResena,
  MAXIMO_COMENTARIO,
  MAXIMO_FOTOS,
  subirFotoResena,
  urlFotoResena,
} from '../lib/resenas';
import { nombreCortoSucursal } from '../lib/sucursales';
import type { Resena, Sucursal } from '../types/database';

const ETIQUETAS = ['Muy mala', 'Mala', 'Regular', 'Buena', 'Excelente'];

/** Una foto ya publicada (`archivo`) o una recién elegida que falta subir (`nueva`). */
interface FotoElegida {
  vista: string;
  archivo?: string;
  nueva?: Blob;
}

interface FormularioResenaProps {
  sucursales: Sucursal[];
  sucursalId: string;
  onSucursal: (id: string) => void;
  /** Reseña que el cliente ya dejó en esa sucursal. */
  existente: Resena | null;
  onGuardada: (resena: Resena) => void;
  /** Descarta lo escrito sin publicarlo. */
  onCancelar: () => void;
}

export function FormularioResena({
  sucursales,
  sucursalId,
  onSucursal,
  existente,
  onGuardada,
  onCancelar,
}: FormularioResenaProps) {
  const [puntuacion, setPuntuacion] = useState(existente?.puntuacion ?? 0);
  const [comentario, setComentario] = useState(existente?.comentario ?? '');
  const [fotos, setFotos] = useState<FotoElegida[]>(() =>
    (existente?.fotos ?? []).map((archivo) => ({ archivo, vista: urlFotoResena(archivo) }))
  );
  const [leyendo, setLeyendo] = useState(false);
  const vistasRef = useRef<string[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hayCambios =
    puntuacion !== (existente?.puntuacion ?? 0) ||
    comentario !== (existente?.comentario ?? '') ||
    fotos.map(({ archivo }) => archivo ?? 'nueva').join() !== (existente?.fotos ?? []).join();

  useEffect(() => {
    const vistas = vistasRef.current;
    return () => vistas.forEach((vista) => URL.revokeObjectURL(vista));
  }, []);

  const handleFotos = async (e: ChangeEvent<HTMLInputElement>) => {
    const elegidas = Array.from(e.currentTarget.files ?? []);
    e.currentTarget.value = '';
    if (elegidas.length === 0) return;
    const lugares = MAXIMO_FOTOS - fotos.length;
    setError(elegidas.length > lugares ? `Podés adjuntar hasta ${MAXIMO_FOTOS} fotos.` : null);
    setLeyendo(true);
    try {
      const listas: FotoElegida[] = [];
      for (const foto of elegidas.slice(0, lugares)) {
        const nueva = await achicarFoto(foto);
        const vista = URL.createObjectURL(nueva);
        vistasRef.current.push(vista);
        listas.push({ nueva, vista });
      }
      setFotos((actuales) => [...actuales, ...listas]);
    } catch {
      setError('No se pudo leer la foto. Probá con una en JPG o PNG.');
    } finally {
      setLeyendo(false);
    }
  };

  const handleGuardar = async (e: FormEvent) => {
    e.preventDefault();
    if (puntuacion === 0) {
      setError('Elegí de 1 a 5 estrellas.');
      return;
    }
    setError(null);
    setGuardando(true);
    const subidas: string[] = [];
    try {
      const archivos: string[] = [];
      for (const { archivo, nueva } of fotos) {
        if (archivo) archivos.push(archivo);
        else if (nueva) {
          const subida = await subirFotoResena(nueva);
          subidas.push(subida);
          archivos.push(subida);
        }
      }
      const guardada = await guardarResena(existente?.id ?? null, {
        sucursalId,
        puntuacion,
        comentario,
        fotos: archivos,
      });
      await borrarFotosResena((existente?.fotos ?? []).filter((f) => !archivos.includes(f)));
      // Las nuevas ya están subidas: si vuelve a guardar no hay que subirlas otra vez.
      setFotos(archivos.map((archivo) => ({ archivo, vista: urlFotoResena(archivo) })));
      onGuardada(guardada);
    } catch (err) {
      await borrarFotosResena(subidas);
      setError(mensajeErrorEnEspanol(err, 'No se pudo guardar tu reseña. Intentá nuevamente.'));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form onSubmit={handleGuardar} className={`space-y-4 p-4 md:p-5 ${CLASE_TARJETA}`}>
      <h2 className="text-lg font-bold text-[#17243b]">
        {existente ? 'Editá tu reseña' : 'Dejá tu reseña'}
      </h2>

      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold text-slate-700">Sucursal</span>
        <select
          value={sucursalId}
          onChange={(e) => onSucursal(e.target.value)}
          disabled={guardando}
          className={CLASE_INPUT}
        >
          {sucursales.map(({ id, nombre, slug }) => (
            <option key={id} value={id}>
              {nombreCortoSucursal(nombre, slug)}
            </option>
          ))}
        </select>
      </label>

      <fieldset>
        <legend className="text-sm font-semibold text-slate-700">Puntuación</legend>
        <div className="-ml-2 mt-1 flex items-center">
          {ETIQUETAS.map((etiqueta, indice) => (
            <label key={etiqueta} className="cursor-pointer rounded-lg p-1.5 has-focus-visible:outline-3 has-focus-visible:outline-[#78a7ed]">
              <input
                type="radio"
                name="puntuacion"
                value={indice + 1}
                checked={puntuacion === indice + 1}
                onChange={() => setPuntuacion(indice + 1)}
                aria-label={`${indice + 1} de 5: ${etiqueta}`}
                className="sr-only"
              />
              <Star
                className={`h-8 w-8 ${
                  indice < puntuacion
                    ? 'fill-amber-400 text-amber-400'
                    : 'fill-white text-slate-400'
                }`}
              />
            </label>
          ))}
          <span className="ml-2 text-sm font-semibold text-slate-600">
            {ETIQUETAS[puntuacion - 1]}
          </span>
        </div>
      </fieldset>

      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold text-slate-700">
          Comentario (opcional)
        </span>
        <textarea
          rows={4}
          maxLength={MAXIMO_COMENTARIO}
          value={comentario}
          onChange={(e) => setComentario(e.target.value)}
          placeholder="¿Cómo fue tu experiencia?"
          className={CLASE_INPUT}
        />
        <span className="mt-1 block text-sm text-slate-500">
          Se publica con tu nombre, tu apellido y tu foto de perfil. No incluyas datos de salud.
        </span>
      </label>

      <div>
        <p className="text-sm font-semibold text-slate-700">Fotos (opcional, hasta {MAXIMO_FOTOS})</p>
        <ul className="mt-1.5 grid grid-cols-3 gap-2">
          {fotos.map(({ vista }, indice) => (
            <li key={vista} className="relative aspect-square">
              <img
                src={vista}
                alt={`Foto ${indice + 1}`}
                className="h-full w-full rounded-xl border border-slate-200 object-cover"
              />
              <button
                type="button"
                disabled={guardando}
                onClick={() => setFotos((actuales) => actuales.filter((f) => f.vista !== vista))}
                aria-label={`Quitar foto ${indice + 1}`}
                className="absolute right-0 top-0 flex h-11 w-11 cursor-pointer items-start justify-end p-1.5"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0b132b]/75 text-white">
                  <X className="h-4 w-4" />
                </span>
              </button>
            </li>
          ))}
          {fotos.length < MAXIMO_FOTOS && (
            <li className="aspect-square">
              <label
                className={`flex h-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-slate-600 transition has-focus-visible:border-[#0F52BA] ${
                  guardando || leyendo
                    ? 'cursor-not-allowed opacity-60'
                    : 'cursor-pointer hover:border-[#0F52BA] hover:text-[#0F52BA]'
                }`}
              >
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={guardando || leyendo}
                  onChange={handleFotos}
                  className="sr-only"
                />
                <ImagePlus className="h-6 w-6" />
                <span className="text-sm font-semibold">{leyendo ? 'Leyendo…' : 'Agregar'}</span>
              </label>
            </li>
          )}
        </ul>
      </div>

      {error && (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {error}
        </p>
      )}
      <button type="submit" disabled={guardando || leyendo} className={`${CLASE_BOTON_PRINCIPAL} w-full`}>
        <span className="font-bold">
          {guardando ? 'Guardando…' : existente ? 'Guardar cambios' : 'Publicar reseña'}
        </span>
      </button>
      {hayCambios && (
        <button
          type="button"
          onClick={onCancelar}
          disabled={guardando || leyendo}
          className={`${CLASE_BOTON_SECUNDARIO} w-full`}
        >
          <span className="font-bold">Cancelar</span>
        </button>
      )}
    </form>
  );
}
