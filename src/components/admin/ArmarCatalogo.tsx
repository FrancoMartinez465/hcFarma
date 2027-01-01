import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent } from 'react';
import { Download, Pencil, ScanBarcode, Trash2 } from 'lucide-react';
import {
  CLASE_BOTON_ICONO,
  CLASE_BOTON_PRINCIPAL,
  CLASE_BOTON_SECUNDARIO,
  CLASE_INPUT,
  CLASE_TARJETA,
} from '../../lib/adminEstilos';
import {
  guardarEnBorrador,
  leerBorrador,
  quitarDelBorrador,
  type ProductoBorrador,
} from '../../lib/catalogoBorrador';
import {
  buscarPorCodigoBarras,
  completarCodigosInternos,
  type ProductoConCodigo,
} from '../../lib/codigoBarras';
import { normalizarCodigoNumerico } from '../../lib/codigos';
import { sumarASucursales } from '../../lib/disponibilidad';
import { confirmar } from '../../lib/confirmar';
import { mensajeErrorEnEspanol } from '../../lib/errorMessages';
import { crearExcelDeCatalogo } from '../../lib/exportarCatalogo';
import { subirFotosDeLista } from '../../lib/fotosProductos';
import { achicarFoto } from '../../lib/imagenes';
import { parsearPrecio } from '../../lib/importacion';
import { nombreCortoSucursal } from '../../lib/sucursales';
import { supabase } from '../../lib/supabase';
import { useSucursal } from '../../context/SucursalContext';
import type { Categoria } from '../../types/database';
import { Campo, OpcionMarcable, ZonaArchivo } from './Campos';

const claveDe = (codigo: string) => normalizarCodigoNumerico(codigo) || codigo;

/** Precio escrito a mano: null si está vacío o es cero, undefined si no se entiende. */
function leerPrecio(texto: string): number | null | undefined {
  if (!texto.trim()) return null;
  const precio = parsearPrecio(texto);
  return precio === null ? undefined : precio || null;
}

const escribirPrecio = (precio: number | null) =>
  precio === null ? '' : String(precio).replace('.', ',');

function Miniatura({ foto, clase }: { foto: Blob; clase: string }) {
  const imagen = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(foto);
    if (imagen.current) imagen.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [foto]);
  return (
    <img
      ref={imagen}
      alt=""
      className={`shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-1 ${clase}`}
    />
  );
}

interface ArmarCatalogoProps {
  categorias: Categoria[];
  onSubidos: () => Promise<void>;
  onError: (mensaje: string | null) => void;
  onAviso: (mensaje: string | null) => void;
}

/** Carga rápida con el lector: arma una lista para subirla a la página o bajarla en Excel. */
export function ArmarCatalogo({ categorias, onSubidos, onError, onAviso }: ArmarCatalogoProps) {
  const { sucursales } = useSucursal();
  const [lista, setLista] = useState<ProductoBorrador[]>([]);
  const [editando, setEditando] = useState<ProductoBorrador | null>(null);
  const [codigo, setCodigo] = useState('');
  const [nombre, setNombre] = useState('');
  const [marca, setMarca] = useState('');
  const [rubro, setRubro] = useState('');
  const [sucursalesSel, setSucursalesSel] = useState<string[]>([]);
  const [precio, setPrecio] = useState('');
  const [foto, setFoto] = useState<Blob | null>(null);
  const [existente, setExistente] = useState<ProductoConCodigo | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [progreso, setProgreso] = useState<string | null>(null);
  // Al terminar de editar se vuelve a las sucursales que estaban elegidas.
  const sucursalesPrevias = useRef<string[]>([]);
  const inputCodigo = useRef<HTMLInputElement>(null);
  const inputNombre = useRef<HTMLInputElement>(null);
  const inputPrecio = useRef<HTMLInputElement>(null);

  useEffect(() => {
    leerBorrador()
      .then(setLista)
      .catch(() => onError('Este navegador no deja guardar la lista. Probá fuera del modo incógnito.'));
  }, [onError]);

  const limpiar = () => {
    if (editando) setSucursalesSel(sucursalesPrevias.current);
    setEditando(null);
    setCodigo('');
    setNombre('');
    setMarca('');
    setPrecio('');
    setFoto(null);
    setExistente(null);
    inputCodigo.current?.focus();
  };

  /** Las listas viejas no tienen sucursales: los nuevos van a todas y los demás no cambian. */
  const sucursalesDe = (producto: ProductoBorrador): string[] => {
    const activas = sucursales.map((s) => s.id);
    if (!producto.sucursales) return producto.existente ? [] : activas;
    return activas.filter((id) => producto.sucursales!.includes(id));
  };

  const editar = (producto: ProductoBorrador) => {
    if (!editando) sucursalesPrevias.current = sucursalesSel;
    setSucursalesSel(sucursalesDe(producto));
    setEditando(producto);
    setCodigo(producto.codigoBarras);
    setNombre(producto.nombre);
    setMarca(producto.marca);
    setRubro(producto.rubro);
    setPrecio(escribirPrecio(producto.precio));
    setFoto(producto.foto);
    setExistente(null);
    inputCodigo.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const enLista = (barras: string) =>
    lista.find((p) => p.id !== editando?.id && claveDe(p.codigoBarras) === claveDe(barras));

  const buscarExistente = async (barras: string) => {
    const encontrados = (await buscarPorCodigoBarras([barras]))(barras);
    if (encontrados.length > 1) {
      throw new Error(
        `Hay más de un producto en la página con el código ${barras}. Corregilo desde "Productos".`
      );
    }
    return encontrados[0] ?? null;
  };

  /** Al escanear: si el producto ya existe completa sus datos, y pasa al campo que falta. */
  const handleEscaneo = async () => {
    const barras = codigo.trim();
    if (!barras) return;
    onError(null);
    const repetido = enLista(barras);
    if (repetido) {
      editar(repetido);
      onAviso('Ese producto ya está en tu lista: lo abrí para que lo edites.');
      return;
    }
    inputNombre.current?.focus();
    try {
      const encontrado = await buscarExistente(barras);
      // Mientras buscaba se pudo escanear otro.
      if (inputCodigo.current?.value.trim() !== barras) return;
      setExistente(encontrado);
      if (!encontrado) return;
      setNombre((actual) => actual || encontrado.nombre);
      setPrecio((actual) => actual || escribirPrecio(Number(encontrado.precio) || null));
      if (document.activeElement === inputNombre.current) inputPrecio.current?.focus();
    } catch (err) {
      onError(mensajeErrorEnEspanol(err, 'No se pudo buscar el código en la página.'));
    }
  };

  const elegirFoto = async (archivo: File | undefined) => {
    if (!archivo) return;
    onError(null);
    try {
      setFoto(await achicarFoto(archivo));
    } catch {
      onError('No se pudo abrir esa foto. Probá con una JPG, PNG o WebP.');
    }
  };

  const handlePegar = (e: ClipboardEvent) => {
    const imagen = Array.from(e.clipboardData.files).find((f) => f.type.startsWith('image/'));
    if (!imagen) return;
    e.preventDefault();
    elegirFoto(imagen);
  };

  const guardar = async (producto: ProductoBorrador) => {
    await guardarEnBorrador(producto);
    setLista((actual) =>
      actual.some((p) => p.id === producto.id)
        ? actual.map((p) => (p.id === producto.id ? producto : p))
        : [producto, ...actual]
    );
  };

  const handleAgregar = async (e: FormEvent) => {
    e.preventDefault();
    onError(null);
    onAviso(null);
    const barras = codigo.trim();
    const precioNum = leerPrecio(precio);
    if (precioNum === undefined) {
      onError('Ingresá un precio válido, por ejemplo 19800 o 1234,50.');
      return;
    }
    if (enLista(barras)) {
      onError('Ese código de barras ya está en tu lista.');
      return;
    }
    setGuardando(true);
    try {
      const encontrado = existente ?? (await buscarExistente(barras));
      if (!encontrado && sucursales.length > 0 && sucursalesSel.length === 0) {
        onError('Marcá en qué sucursal está el producto.');
        return;
      }
      await guardar({
        id: editando?.id ?? crypto.randomUUID(),
        creado: editando?.creado ?? Date.now(),
        codigoBarras: barras,
        nombre: nombre.trim(),
        marca: marca.trim(),
        rubro,
        sucursales: sucursales.length > 0 ? sucursalesSel : undefined,
        precio: precioNum,
        foto,
        existente: encontrado?.nombre ?? null,
      });
      limpiar();
    } catch (err) {
      onError(mensajeErrorEnEspanol(err, 'No se pudo agregar el producto. Intentá nuevamente.'));
    } finally {
      setGuardando(false);
    }
  };

  const cambiarPrecio = async (producto: ProductoBorrador, input: HTMLInputElement) => {
    const nuevo = leerPrecio(input.value);
    if (nuevo === undefined) {
      input.value = escribirPrecio(producto.precio);
      onError('Ingresá un precio válido, por ejemplo 19800 o 1234,50.');
      return;
    }
    if (nuevo === producto.precio) return;
    try {
      await guardar({ ...producto, precio: nuevo });
    } catch (err) {
      onError(mensajeErrorEnEspanol(err, 'No se pudo guardar el precio.'));
    }
  };

  const quitar = async (ids: string[]) => {
    await quitarDelBorrador(ids);
    setLista((actual) => actual.filter((p) => !ids.includes(p.id)));
  };

  const handleQuitar = async (producto: ProductoBorrador) => {
    const confirmado = await confirmar({
      titulo: `¿Quitar "${producto.nombre || producto.codigoBarras}" de la lista?`,
      accion: 'Quitar',
    });
    if (!confirmado) return;
    try {
      await quitar([producto.id]);
      if (editando?.id === producto.id) limpiar();
    } catch (err) {
      onError(mensajeErrorEnEspanol(err, 'No se pudo quitar el producto.'));
    }
  };

  const handleDescargar = async () => {
    onError(null);
    try {
      const url = URL.createObjectURL(await crearExcelDeCatalogo(lista));
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = `catalogo-hcfarma-${new Date().toLocaleDateString('sv')}.xlsx`;
      enlace.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (err) {
      onError(mensajeErrorEnEspanol(err, 'No se pudo armar el Excel.'));
    }
  };

  const completos = lista.filter((p) => p.precio !== null);
  const sinPrecio = lista.length - completos.length;

  const handleSubir = async () => {
    onError(null);
    onAviso(null);
    if (sucursales.length === 0) {
      onError('No se pudieron cargar las sucursales. Recargá la página e intentá de nuevo.');
      return;
    }
    setProgreso('Subiendo productos…');
    try {
      const filas = await completarCodigosInternos(
        completos.map((p, indice) => ({
          indice,
          producto: {
            codigo: '',
            nombre: p.nombre,
            marca: p.marca || undefined,
            codigo_barras: p.codigoBarras,
            categoria: p.rubro || undefined,
            precio: p.precio!,
          },
        }))
      );
      const { data, error } = await supabase.rpc('importar_productos_masivo', {
        p_items: filas.map((fila) => fila.producto),
        p_activar_en_todas_sucursales: false,
      });
      if (error) throw error;

      const sucursalesPorCodigo = new Map<string, string[]>();
      for (const { indice, producto } of filas) {
        const previas = sucursalesPorCodigo.get(producto.codigo) ?? [];
        sucursalesPorCodigo.set(producto.codigo, [
          ...new Set([...previas, ...sucursalesDe(completos[indice])]),
        ]);
      }
      try {
        await sumarASucursales(sucursalesPorCodigo);
      } catch {
        throw new Error(
          'Los productos se cargaron, pero no se pudieron guardar sus sucursales. Tocá "Subir a la página" para reintentar.'
        );
      }

      const res = Array.isArray(data) ? data[0] : data;
      const resumen = `Listo: ${res?.creados ?? 0} nuevos y ${res?.actualizados ?? 0} actualizados.`;

      const fotos = new Map<string, Blob>();
      for (const { indice, producto } of filas) {
        const suFoto = completos[indice].foto;
        if (suFoto) fotos.set(producto.codigo, suFoto);
      }
      let fallaronFotos = false;
      if (fotos.size > 0) {
        try {
          const { fallidas } = await subirFotosDeLista(fotos, true, (hechas, total) =>
            setProgreso(`Subiendo fotos: ${hechas} de ${total}…`)
          );
          fallaronFotos = fallidas > 0;
        } catch {
          fallaronFotos = true;
        }
      }

      // Si falló alguna foto, los que tienen foto quedan en la lista para reintentar.
      const subidos = completos.filter((p) => !(fallaronFotos && p.foto)).map((p) => p.id);
      await quitar(subidos);
      if (editando && subidos.includes(editando.id)) limpiar();
      if (fallaronFotos) {
        onError(`${resumen} Algunas fotos no se pudieron cargar: tocá "Subir a la página" para reintentar.`);
      } else {
        onAviso(resumen);
      }
      await onSubidos();
    } catch (err) {
      onError(mensajeErrorEnEspanol(err, 'No se pudieron subir los productos. Intentá nuevamente.'));
    } finally {
      setProgreso(null);
    }
  };

  const ocupado = progreso !== null;

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <form
        onSubmit={handleAgregar}
        onPaste={handlePegar}
        className={`space-y-5 p-5 sm:p-6 ${CLASE_TARJETA}`}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-[#17243b]">
            {editando ? 'Editar producto de la lista' : 'Escanear producto'}
          </h2>
          {editando && (
            <button
              type="button"
              onClick={limpiar}
              className="cursor-pointer text-sm font-semibold text-[#0F52BA] hover:underline"
            >
              Cancelar edición
            </button>
          )}
        </div>

        <Campo titulo="Código de barras *">
          <input
            ref={inputCodigo}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            autoFocus
            required
            value={codigo}
            onChange={(e) => {
              setCodigo(e.target.value);
              setExistente(null);
            }}
            onKeyDown={(e) => {
              // El lector manda Enter al terminar: busca el producto en vez de agregarlo.
              if (e.key !== 'Enter') return;
              e.preventDefault();
              handleEscaneo();
            }}
            placeholder="Escaneá o escribí el código"
            className={CLASE_INPUT}
          />
        </Campo>
        {existente && (
          <p role="status" className="rounded-xl bg-[#eaf2ff] px-3.5 py-2.5 text-sm text-[#0F52BA]">
            Ya está en la página como <b>{existente.nombre}</b>. Se va a actualizar y se
            suma a las sucursales que marques.
          </p>
        )}

        <Campo titulo="Nombre">
          <input
            ref={inputNombre}
            type="text"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            className={CLASE_INPUT}
          />
        </Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo titulo="Precio">
            <input
              ref={inputPrecio}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={precio}
              onChange={(e) => setPrecio(e.target.value)}
              className={CLASE_INPUT}
            />
          </Campo>
          <Campo titulo="Marca">
            <input
              type="text"
              value={marca}
              onChange={(e) => setMarca(e.target.value)}
              className={CLASE_INPUT}
            />
          </Campo>
        </div>
        <Campo titulo="Rubro" ayuda="Queda elegido para el próximo producto.">
          <select value={rubro} onChange={(e) => setRubro(e.target.value)} className={CLASE_INPUT}>
            <option value="">Sin rubro</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.nombre}>
                {c.nombre}
              </option>
            ))}
          </select>
        </Campo>

        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold text-slate-700">Disponible en</legend>
          <div className="flex flex-wrap gap-2">
            {sucursales.map((s) => (
              <OpcionMarcable
                key={s.id}
                marcada={sucursalesSel.includes(s.id)}
                onCambiar={(marcada) =>
                  setSucursalesSel((previas) =>
                    marcada ? [...previas, s.id] : previas.filter((id) => id !== s.id)
                  )
                }
              >
                {nombreCortoSucursal(s.nombre, s.slug)}
              </OpcionMarcable>
            ))}
          </div>
          <p className="mt-1.5 text-sm text-slate-500">Quedan marcadas para el próximo producto.</p>
        </fieldset>

        <div>
          <p className="mb-1.5 text-sm font-semibold text-slate-700">Foto</p>
          {foto && (
            <div className="mb-3 flex items-center gap-3">
              <Miniatura foto={foto} clase="h-24 w-24" />
              <button
                type="button"
                onClick={() => setFoto(null)}
                className="cursor-pointer text-sm font-semibold text-red-700 hover:underline"
              >
                Quitar foto
              </button>
            </div>
          )}
          <ZonaArchivo
            titulo={foto ? 'Cambiar la foto' : 'Elegí, arrastrá o pegá la foto'}
            ayuda="Desde el celular también podés sacarla en el momento."
            accept="image/*"
            onChange={(e) => {
              const input = e.currentTarget;
              const archivo = input.files?.[0];
              input.value = '';
              elegirFoto(archivo);
            }}
          />
        </div>

        <button
          type="submit"
          disabled={guardando || ocupado}
          className={`${CLASE_BOTON_PRINCIPAL} w-full`}
        >
          <span className="text-sm font-bold">
            {editando ? 'Guardar cambios' : 'Agregar a la lista'}
          </span>
        </button>
      </form>

      <section className={`p-5 sm:p-6 ${CLASE_TARJETA}`}>
        <h2 className="text-lg font-extrabold text-[#17243b]">
          Tu lista <span className="font-semibold text-slate-500">({lista.length})</span>
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {ocupado
            ? 'No cierres esta página hasta que termine.'
            : 'Se guarda en este navegador. Los productos no aparecen en la página hasta que los subas.'}
        </p>

        {lista.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            <ScanBarcode className="mx-auto mb-3 h-10 w-10 text-slate-300" />
            Escaneá el primer producto para empezar.
          </div>
        ) : (
          <>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSubir}
                disabled={ocupado || completos.length === 0}
                className={`${CLASE_BOTON_PRINCIPAL} flex-1`}
              >
                <span className="text-sm font-bold">
                  {progreso ?? `Subir a la página (${completos.length})`}
                </span>
              </button>
              <button
                type="button"
                onClick={handleDescargar}
                disabled={ocupado}
                className={`${CLASE_BOTON_SECUNDARIO} flex-1`}
              >
                <Download className="h-4 w-4" />
                <span className="text-sm font-semibold">Descargar Excel</span>
              </button>
            </div>
            {sinPrecio > 0 && (
              <p className="mt-3 rounded-xl bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
                {sinPrecio === 1 ? 'Hay 1 producto' : `Hay ${sinPrecio} productos`} sin precio. No se
                suben hasta que lo completes, acá o en el Excel.
              </p>
            )}
            <ul className="mt-3 max-h-[640px] divide-y divide-slate-100 overflow-y-auto">
              {lista.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-3 py-3 sm:flex-nowrap">
                  {p.foto ? (
                    <Miniatura foto={p.foto} clase="h-14 w-14" />
                  ) : (
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-center text-xs text-slate-500">
                      Sin foto
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-[15px] font-bold leading-snug text-[#17243b]">
                      {p.nombre || p.existente || 'Sin nombre'}
                    </p>
                    <p className="text-sm tabular-nums text-slate-500">{p.codigoBarras}</p>
                    <p className="text-sm text-slate-600">
                      {sucursales
                        .filter((s) => sucursalesDe(p).includes(s.id))
                        .map((s) => nombreCortoSucursal(s.nombre, s.slug))
                        .join(' · ')}
                    </p>
                    {p.existente && (
                      <p className="text-sm font-medium text-[#0F52BA]">Actualiza el que ya está</p>
                    )}
                  </div>
                  <div className="flex w-full items-center gap-1 sm:w-auto">
                    <input
                      key={p.precio}
                      type="text"
                      inputMode="decimal"
                      aria-label={`Precio de ${p.nombre || p.codigoBarras}`}
                      placeholder="Precio"
                      defaultValue={escribirPrecio(p.precio)}
                      disabled={ocupado}
                      onBlur={(e) => cambiarPrecio(p, e.currentTarget)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') e.currentTarget.blur();
                      }}
                      className={`${CLASE_INPUT} sm:max-w-28 ${p.precio === null ? 'border-amber-400' : ''}`}
                    />
                    <button
                      type="button"
                      onClick={() => editar(p)}
                      disabled={ocupado}
                      aria-label={`Editar ${p.nombre || p.codigoBarras}`}
                      title="Editar"
                      className={CLASE_BOTON_ICONO}
                    >
                      <Pencil className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuitar(p)}
                      disabled={ocupado}
                      aria-label={`Quitar ${p.nombre || p.codigoBarras}`}
                      title="Quitar"
                      className={`${CLASE_BOTON_ICONO} hover:bg-red-50 hover:text-red-600`}
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
