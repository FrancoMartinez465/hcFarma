import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ExternalLink, Link2, Pencil, Trash2, Upload } from 'lucide-react';
import { Campo, ZonaArchivo } from './Campos';
import { ReproductorVideo } from '../ReproductorVideo';
import { TarjetaVideo } from '../TarjetaVideo';
import {
  CLASE_BOTON_ICONO,
  CLASE_BOTON_PRINCIPAL,
  CLASE_BOTON_SECUNDARIO,
  CLASE_INPUT,
  CLASE_TARJETA,
} from '../../lib/adminEstilos';
import { confirmar } from '../../lib/confirmar';
import { mensajeErrorEnEspanol } from '../../lib/errorMessages';
import { supabase } from '../../lib/supabase';
import {
  borrarArchivosVideo,
  formatearMegas,
  prepararVideo,
  subirArchivoVideo,
} from '../../lib/archivosVideo';
import { achicarFoto } from '../../lib/imagenes';
import { reconocerVideo, videoDePublicado, type VideoReproducible } from '../../lib/videos';
import type { VideoPublicado } from '../../types/database';

const LADO_PORTADA = 720;

type Origen = 'archivo' | 'enlace';

interface ArchivoElegido {
  archivo: File;
  vista: string;
  portada: Blob | null;
  vistaPortada: string | null;
  esVertical: boolean;
}

const ORIGENES = [
  { id: 'archivo', nombre: 'Subir archivo', icono: Upload },
  { id: 'enlace', nombre: 'Pegar enlace', icono: Link2 },
] as const;

interface VideosAdminProps {
  onError: (mensaje: string | null) => void;
  onAviso: (mensaje: string | null) => void;
}

async function pedirVideos() {
  return supabase.from('videos').select('*').order('created_at', { ascending: false });
}

/** Carga de videos: un archivo de hasta 20 MB o un enlace de Instagram, TikTok o Drive. */
export function VideosAdmin({ onError, onAviso }: VideosAdminProps) {
  const [videos, setVideos] = useState<VideoPublicado[]>([]);
  const [cargando, setCargando] = useState(true);
  const [origen, setOrigen] = useState<Origen>('archivo');
  const [elegido, setElegido] = useState<ArchivoElegido | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  const [enlace, setEnlace] = useState('');
  const [titulo, setTitulo] = useState('');
  const [portada, setPortada] = useState<{ archivo: File; vista: string } | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [avance, setAvance] = useState(0);
  const [editando, setEditando] = useState<VideoPublicado | null>(null);
  const formularioRef = useRef<HTMLFormElement>(null);
  const subidaRef = useRef<AbortController | null>(null);
  const lecturaRef = useRef(0);

  useEffect(() => {
    let mounted = true;
    pedirVideos().then(({ data, error }) => {
      if (!mounted) return;
      setCargando(false);
      if (error) onError(mensajeErrorEnEspanol(error, 'No se pudieron cargar los videos.'));
      else setVideos(data as VideoPublicado[]);
    });
    return () => {
      mounted = false;
    };
  }, [onError]);

  useEffect(() => {
    if (!portada) return;
    return () => URL.revokeObjectURL(portada.vista);
  }, [portada]);

  useEffect(() => {
    if (!elegido) return;
    return () => {
      URL.revokeObjectURL(elegido.vista);
      if (elegido.vistaPortada) URL.revokeObjectURL(elegido.vistaPortada);
    };
  }, [elegido]);

  const deRed = reconocerVideo(enlace);
  const enlaceInvalido = enlace.trim() !== '' && !deRed;
  const conArchivo = !editando && origen === 'archivo';
  const vistaPortada =
    portada?.vista ??
    (editando ? editando.portada_url : conArchivo ? (elegido?.vistaPortada ?? null) : null);
  const deArchivo: VideoReproducible | null = elegido && {
    red: 'propio',
    archivo: elegido.vista,
    portada: vistaPortada,
  };
  const video = editando ? videoDePublicado(editando) : conArchivo ? deArchivo : deRed;
  const hayAlgoCargado =
    Boolean(editando || elegido || portada || enlace || titulo) || leyendo || guardando;

  const limpiar = () => {
    // Una lectura en curso ya no debe completar el formulario.
    lecturaRef.current += 1;
    setLeyendo(false);
    setEditando(null);
    setElegido(null);
    setEnlace('');
    setTitulo('');
    setPortada(null);
  };

  const handleCancelar = () => {
    onError(null);
    onAviso(null);
    // Durante la subida solo se corta el envío: lo ya elegido queda para reintentar.
    if (guardando) subidaRef.current?.abort();
    else limpiar();
  };

  const handleEditar = (fila: VideoPublicado) => {
    onError(null);
    onAviso(null);
    limpiar();
    setEditando(fila);
    setTitulo(fila.titulo);
    formularioRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleArchivo = async (e: ChangeEvent<HTMLInputElement>) => {
    const archivo = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!archivo) return;
    onError(null);
    onAviso(null);
    setElegido(null);
    setLeyendo(true);
    const lectura = ++lecturaRef.current;
    try {
      const { portada: cuadro, esVertical } = await prepararVideo(archivo);
      if (lectura !== lecturaRef.current) return;
      setElegido({
        archivo,
        vista: URL.createObjectURL(archivo),
        portada: cuadro,
        vistaPortada: cuadro && URL.createObjectURL(cuadro),
        esVertical,
      });
    } catch (err) {
      if (lectura !== lecturaRef.current) return;
      onError(mensajeErrorEnEspanol(err, 'No se pudo leer el video. Probá con un archivo MP4.'));
    } finally {
      if (lectura === lecturaRef.current) setLeyendo(false);
    }
  };

  const handlePortada = (e: ChangeEvent<HTMLInputElement>) => {
    const archivo = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (archivo) setPortada({ archivo, vista: URL.createObjectURL(archivo) });
  };

  const handleGuardar = async (e: FormEvent) => {
    e.preventDefault();
    onError(null);
    onAviso(null);
    if (!video) return;
    const enlaceFinal = !editando && origen === 'enlace' ? (deRed?.enlace ?? null) : null;
    if (enlaceFinal && videos.some((cargado) => cargado.enlace === enlaceFinal)) {
      onError('Ese video ya está publicado.');
      return;
    }

    setGuardando(true);
    setAvance(0);
    const control = new AbortController();
    subidaRef.current = control;
    const subidos: string[] = [];
    try {
      const subir = async (archivo: Blob, onAvance?: (porcentaje: number) => void) => {
        const url = await subirArchivoVideo(archivo, { signal: control.signal, onAvance });
        subidos.push(url);
        return url;
      };
      const foto = portada
        ? await achicarFoto(portada.archivo, LADO_PORTADA)
        : conArchivo
          ? elegido?.portada
          : null;
      const portadaUrl = foto ? await subir(foto) : null;
      control.signal.throwIfAborted();
      if (editando) {
        const { data, error } = await supabase
          .from('videos')
          .update({ titulo: titulo.trim(), ...(portadaUrl && { portada_url: portadaUrl }) })
          .eq('id', editando.id)
          .select()
          .single();
        if (error) throw error;
        setVideos((actuales) =>
          actuales.map((actual) => (actual.id === editando.id ? (data as VideoPublicado) : actual))
        );
        limpiar();
        onAviso('Video actualizado.');
        // Los cambios ya se guardaron: si la portada anterior no se borra, solo ocupa lugar.
        if (portadaUrl) await borrarArchivosVideo([editando.portada_url]).catch(() => false);
        return;
      }

      const archivoUrl = conArchivo && elegido ? await subir(elegido.archivo, setAvance) : null;
      control.signal.throwIfAborted();
      const { data, error } = await supabase
        .from('videos')
        .insert({
          titulo: titulo.trim(),
          archivo_url: archivoUrl,
          enlace: enlaceFinal,
          portada_url: portadaUrl,
        })
        .select()
        .single();
      if (error) throw error;
      setVideos((actuales) => [data as VideoPublicado, ...actuales]);
      limpiar();
      onAviso('Video publicado en el inicio.');
    } catch (err) {
      // Sin la fila, los archivos quedarían ocupando espacio sin usarse.
      await borrarArchivosVideo(subidos).catch(() => false);
      if (control.signal.aborted) onAviso('Subida cancelada.');
      else onError(mensajeErrorEnEspanol(err, 'No se pudo guardar el video. Intentá nuevamente.'));
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminar = async (fila: VideoPublicado) => {
    const confirmado = await confirmar({
      titulo: `¿Eliminar "${fila.titulo}" de la página?`,
      accion: 'Eliminar',
    });
    if (!confirmado) return;
    onError(null);
    onAviso(null);
    const { error } = await supabase.from('videos').delete().eq('id', fila.id);
    if (error) {
      onError(mensajeErrorEnEspanol(error, 'No se pudo quitar el video.'));
      return;
    }
    setVideos((actuales) => actuales.filter((actual) => actual.id !== fila.id));
    if (editando?.id === fila.id) limpiar();
    const borrados = await borrarArchivosVideo([fila.archivo_url, fila.portada_url]).catch(
      () => false
    );
    if (!borrados) {
      onError(
        'El video ya no se ve en la página, pero su archivo sigue ocupando espacio en Supabase.'
      );
      return;
    }
    onAviso(
      fila.enlace
        ? 'Video quitado de la página. El original sigue en su sitio.'
        : 'Video eliminado.'
    );
  };

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <form
        ref={formularioRef}
        onSubmit={handleGuardar}
        className={`scroll-mt-36 space-y-5 p-5 sm:p-6 ${CLASE_TARJETA}`}
      >
        <h2 className="text-lg font-extrabold text-[#17243b]">
          {editando ? 'Editar video' : 'Nuevo video'}
        </h2>

        {!editando && (
          <>
            <div role="group" aria-label="Origen del video" className="grid grid-cols-2 gap-2">
              {ORIGENES.map(({ id, nombre, icono: Icono }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={origen === id}
                  disabled={guardando}
                  onClick={() => setOrigen(id)}
                  className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border px-2 transition disabled:cursor-not-allowed ${
                    origen === id
                      ? 'border-[#0F52BA] bg-[#eaf2ff] text-[#0F52BA]'
                      : 'border-slate-300 bg-white text-slate-600 hover:border-[#9dc0ee]'
                  }`}
                >
                  <Icono className="h-4 w-4 shrink-0" />
                  <span className="text-sm font-semibold">{nombre}</span>
                </button>
              ))}
            </div>

            {origen === 'archivo' ? (
              <div>
                <ZonaArchivo
                  titulo={
                    leyendo
                      ? 'Leyendo video…'
                      : (elegido?.archivo.name ?? 'Elegí o arrastrá el video')
                  }
                  ayuda={
                    elegido
                      ? `${formatearMegas(elegido.archivo.size)}. Tocá para cambiarlo.`
                      : 'Vertical (9:16), como un reel. MP4, WebM o MOV, de hasta 20 MB.'
                  }
                  accept="video/*"
                  disabled={guardando || leyendo}
                  onChange={handleArchivo}
                />
                {elegido && !elegido.esVertical && (
                  <p role="status" className="mt-2 text-sm font-semibold text-amber-800">
                    Este video no es vertical: en el celular se va a ver más chico y la portada sale
                    recortada a los costados. Podés publicarlo igual.
                  </p>
                )}
              </div>
            ) : (
              <div>
                <Campo
                  titulo="Enlace del video *"
                  ayuda="De Instagram o TikTok, con la cuenta pública. También de Google Drive, compartido como “Cualquier persona con el enlace”."
                >
                  <input
                    type="url"
                    required
                    value={enlace}
                    onChange={(e) => setEnlace(e.target.value)}
                    placeholder="https://www.instagram.com/reel/..."
                    aria-invalid={enlaceInvalido}
                    className={CLASE_INPUT}
                  />
                </Campo>
                {enlaceInvalido && (
                  <p role="alert" className="mt-1.5 text-sm font-semibold text-red-700">
                    No reconocemos ese enlace. Abrí el video en el navegador y copiá la dirección
                    completa de arriba.
                  </p>
                )}
              </div>
            )}
          </>
        )}

        <Campo titulo="Título *">
          <input
            type="text"
            required
            maxLength={80}
            pattern=".*\S.*"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder="Ej: Rutina de cuidado facial"
            className={CLASE_INPUT}
          />
        </Campo>

        <div className="space-y-3">
          <p className="text-sm font-semibold text-slate-700">Portada</p>
          <ZonaArchivo
            titulo={vistaPortada ? 'Cambiar portada' : 'Subir portada'}
            ayuda={
              editando
                ? 'Una imagen vertical. Si no elegís otra, queda la actual.'
                : origen === 'archivo'
                  ? 'Opcional. Si no subís ninguna, usamos una imagen del video.'
                  : 'Opcional. Una captura vertical del video. Sin portada se ve un fondo azul.'
            }
            accept="image/*"
            disabled={guardando}
            onChange={handlePortada}
          />
          {portada && (
            <button
              type="button"
              onClick={() => setPortada(null)}
              className={CLASE_BOTON_SECUNDARIO}
            >
              <span className="text-sm font-semibold">
                {editando ? 'Descartar esta portada' : 'Quitar portada'}
              </span>
            </button>
          )}
        </div>

        <button
          type="submit"
          disabled={guardando || leyendo || !video}
          className={`${CLASE_BOTON_PRINCIPAL} w-full`}
        >
          <span className="font-bold">
            {guardando
              ? conArchivo
                ? `Subiendo video: ${avance}%`
                : 'Guardando…'
              : editando
                ? 'Guardar cambios'
                : 'Publicar en el inicio'}
          </span>
        </button>
        {hayAlgoCargado && (
          <button
            type="button"
            onClick={handleCancelar}
            className={`${CLASE_BOTON_SECUNDARIO} w-full`}
          >
            <span className="font-bold">
              {guardando ? 'Cancelar subida' : editando ? 'Cancelar edición' : 'Cancelar'}
            </span>
          </button>
        )}
      </form>

      <div className="space-y-6">
        {video && (
          <section className={`p-5 sm:p-6 ${CLASE_TARJETA}`}>
            <h2 className="text-lg font-extrabold text-[#17243b]">Vista previa</h2>
            <p className="mt-1 text-sm text-slate-500">
              {editando
                ? 'Así se ve en la página.'
                : 'Reproducilo acá antes de publicar: si no se ve, tampoco lo van a ver los clientes.'}
            </p>
            <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row sm:items-start">
              <div className="w-36 shrink-0">
                <TarjetaVideo
                  titulo={titulo.trim() || 'Título del video'}
                  portadaUrl={vistaPortada}
                  red={video.red}
                />
              </div>
              <div className="w-full min-w-0 max-w-[400px] flex-1">
                <ReproductorVideo
                  key={video.red === 'propio' ? video.archivo : video.enlace}
                  video={video}
                  titulo="Vista previa del video"
                />
              </div>
            </div>
          </section>
        )}

        <section className={`p-5 sm:p-6 ${CLASE_TARJETA}`}>
          <h2 className="text-lg font-extrabold text-[#17243b]">
            Videos publicados{' '}
            <span className="font-semibold text-slate-500">({videos.length})</span>
          </h2>
          <p className="mt-1 text-sm text-slate-500">En el inicio se ven los 12 más nuevos.</p>
          {videos.length === 0 && (
            <p className="py-8 text-center text-sm text-slate-500">
              {cargando ? 'Cargando videos…' : 'Todavía no hay videos publicados.'}
            </p>
          )}
          <ul className="mt-2 divide-y divide-slate-100">
            {videos.map((fila) => (
              <li
                key={fila.id}
                className={`flex items-center gap-4 py-3.5 ${
                  editando?.id === fila.id ? '-mx-3 rounded-xl bg-[#eaf2ff] px-3' : ''
                }`}
              >
                <span className="h-20 w-14 shrink-0 overflow-hidden rounded-lg bg-gradient-to-br from-[#0B3F8E] to-[#1f78d1]">
                  {fila.portada_url && (
                    <img
                      src={fila.portada_url}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-[15px] font-bold leading-snug text-[#17243b]">
                    {fila.titulo}
                  </p>
                  {fila.enlace ? (
                    <a
                      href={fila.enlace}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-0.5 inline-flex min-h-8 items-center gap-1.5 text-sm font-semibold text-[#0F52BA] hover:underline"
                    >
                      Ver original
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  ) : (
                    <p className="mt-0.5 text-sm text-slate-500">Archivo subido</p>
                  )}
                </div>
                <div className="flex shrink-0">
                  <button
                    type="button"
                    onClick={() => handleEditar(fila)}
                    disabled={guardando}
                    aria-label={`Editar ${fila.titulo}`}
                    title="Editar"
                    className={CLASE_BOTON_ICONO}
                  >
                    <Pencil className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEliminar(fila)}
                    disabled={guardando}
                    aria-label={`Eliminar ${fila.titulo}`}
                    title="Eliminar"
                    className={`${CLASE_BOTON_ICONO} hover:bg-red-50 hover:text-red-600`}
                  >
                    <Trash2 className="h-5 w-5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
