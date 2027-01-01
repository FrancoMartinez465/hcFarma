import { useEffect, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  FileSpreadsheet,
  ImagePlus,
  Lock,
  Package,
  Pencil,
  ScanBarcode,
  Search,
  Trash2,
  Video,
  X,
  type LucideIcon,
} from 'lucide-react';
import { ArmarCatalogo } from '../components/admin/ArmarCatalogo';
import { Campo, OpcionMarcable, ZonaArchivo } from '../components/admin/Campos';
import { FotosMasivas } from '../components/admin/FotosMasivas';
import { PedidosAdmin } from '../components/admin/PedidosAdmin';
import { VideosAdmin } from '../components/admin/VideosAdmin';
import { FondoPromo } from '../components/FondoPromo';
import { useAuth } from '../context/AuthContext';
import { useSucursal } from '../context/SucursalContext';
import { supabase } from '../lib/supabase';
import {
  CLASE_BOTON_ICONO,
  CLASE_BOTON_PRINCIPAL,
  CLASE_BOTON_SECUNDARIO,
  CLASE_INPUT,
  CLASE_TARJETA,
} from '../lib/adminEstilos';
import { coincideCodigo, seleccionarCodigoAlEnter } from '../lib/codigos';
import { buscarPorCodigoBarras, completarCodigosInternos } from '../lib/codigoBarras';
import { nombreCortoSucursal } from '../lib/sucursales';
import { normalizarTexto } from '../lib/texto';
import { confirmar } from '../lib/confirmar';
import { mensajeErrorEnEspanol } from '../lib/errorMessages';
import { formatearPesos } from '../lib/whatsapp';
import { achicarFoto, esImagenVertical } from '../lib/imagenes';
import { leerFotosDeExcel, leerFotosDePdf } from '../lib/fotosLista';
import { subirFotosDeLista } from '../lib/fotosProductos';
import {
  agruparRenglonesPdf,
  decodificarCsv,
  leerFilasDeHoja,
  parsearPrecio,
  type FilaImportacion,
  type RenglonPdf,
} from '../lib/importacion';
import type {
  Categoria,
  ProductoAdmin,
  Promocion,
} from '../types/database';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface ListaLeida {
  productos: FilaImportacion[];
  /** Fotos que vienen dentro del archivo, por código de producto. */
  fotos: Map<string, Blob>;
  fallaronFotos: boolean;
}

type TabAdmin = 'productos' | 'armar' | 'promos' | 'videos' | 'importar' | 'pedidos';

const TABS: { id: TabAdmin; nombre: string; icono: LucideIcon }[] = [
  { id: 'productos', nombre: 'Productos', icono: Package },
  { id: 'armar', nombre: 'Armar catálogo', icono: ScanBarcode },
  { id: 'promos', nombre: 'Promociones', icono: ImagePlus },
  { id: 'videos', nombre: 'Videos', icono: Video },
  { id: 'importar', nombre: 'Importar lista', icono: FileSpreadsheet },
  { id: 'pedidos', nombre: 'Pedidos y usuarios', icono: ClipboardList },
];

function FotoProducto({
  url,
  titulo,
  onQuitar,
}: {
  url: string;
  titulo: string;
  onQuitar: () => void;
}) {
  return (
    <li className="w-24">
      <div className="relative h-24 w-24 overflow-hidden rounded-xl border border-slate-200 bg-white">
        <img src={url} alt={titulo} className="h-full w-full object-contain p-1" />
        <button
          type="button"
          onClick={onQuitar}
          aria-label={`Quitar foto: ${titulo}`}
          className="absolute right-1 top-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white text-red-600 shadow hover:bg-red-50"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
      <p className="mt-1 text-center text-xs text-slate-500">{titulo}</p>
    </li>
  );
}

export function AdminPage() {
  const { isAdmin, loading: loadingAuth } = useAuth();
  const { sucursales } = useSucursal();

  const [tab, setTab] = useState<TabAdmin>('productos');
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [productos, setProductos] = useState<ProductoAdmin[]>([]);
  const [promos, setPromos] = useState<Promocion[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [eliminandoProductoId, setEliminandoProductoId] = useState<string | null>(null);

  // Estado formulario producto
  const [editId, setEditId] = useState<string | null>(null);
  const [codigo, setCodigo] = useState('');
  const [codigoBarras, setCodigoBarras] = useState('');
  const [nombre, setNombre] = useState('');
  const [marca, setMarca] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [categoriaId, setCategoriaId] = useState('');
  const [precio, setPrecio] = useState('');
  const [precioOferta, setPrecioOferta] = useState('');
  const [imagenUrl, setImagenUrl] = useState('');
  const [imagenesAdicionales, setImagenesAdicionales] = useState<string[]>([]);
  const [requiereReceta, setRequiereReceta] = useState(false);
  const [sucursalesSel, setSucursalesSel] = useState<string[]>([]);
  const [guardandoProd, setGuardandoProd] = useState(false);
  const [subiendoImagenes, setSubiendoImagenes] = useState(false);

  // Estado formulario promoción
  const [promoTitulo, setPromoTitulo] = useState('');
  const [promoSubtitulo, setPromoSubtitulo] = useState('');
  const [promoImagenUrl, setPromoImagenUrl] = useState('');
  const [promoImagenesAdicionales, setPromoImagenesAdicionales] = useState<string[]>([]);
  const [nuevaPromoImagenUrl, setNuevaPromoImagenUrl] = useState('');
  const [promoImagenLocal, setPromoImagenLocal] = useState<string | null>(null);
  const [errorVistaPreviaPromo, setErrorVistaPreviaPromo] = useState(false);
  const [promoVertical, setPromoVertical] = useState(false);
  const [subiendoPromoImagen, setSubiendoPromoImagen] = useState(false);
  const [promoFondoUrl, setPromoFondoUrl] = useState('');
  const [subiendoPromoFondo, setSubiendoPromoFondo] = useState(false);
  const [promoLinkUrl, setPromoLinkUrl] = useState('');
  const [guardandoPromo, setGuardandoPromo] = useState(false);
  const [promoEditId, setPromoEditId] = useState<string | null>(null);
  const [promoSucursalesSel, setPromoSucursalesSel] = useState<string[] | null>(null);

  // Estado importador Excel / CSV / PDF
  const [filasPreview, setFilasPreview] = useState<FilaImportacion[]>([]);
  const [importando, setImportando] = useState(false);
  const [archivoImportado, setArchivoImportado] = useState<string | null>(null);
  const [fotosLista, setFotosLista] = useState<Map<string, { foto: Blob; vista: string }>>(
    new Map()
  );
  const [reemplazarFotos, setReemplazarFotos] = useState(false);
  const [progresoFotos, setProgresoFotos] = useState<string | null>(null);

  const [filtroProductos, setFiltroProductos] = useState('');
  const formularioRef = useRef<HTMLFormElement>(null);

  const cargarTodo = async () => {
    const [{ data: cats }, { data: prods }, { data: prms }] = await Promise.all([
      supabase.from('categorias').select('*').order('orden'),
      supabase.from('productos').select('*').order('nombre'),
      supabase.from('promociones').select('*').order('orden'),
    ]);
    if (cats) setCategorias(cats as Categoria[]);
    if (prods) setProductos(prods as ProductoAdmin[]);
    if (prms) setPromos(prms as Promocion[]);
  };

  useEffect(() => {
    if (isAdmin) {
      cargarTodo();
    }
  }, [isAdmin]);

  useEffect(() => {
    if (sucursales.length > 0 && sucursalesSel.length === 0 && !editId) {
      setSucursalesSel(sucursales.map((s) => s.id));
    }
  }, [sucursales, editId, sucursalesSel.length]);

  useEffect(() => {
    if (!promoImagenLocal) return;
    return () => URL.revokeObjectURL(promoImagenLocal);
  }, [promoImagenLocal]);

  useEffect(
    () => () => fotosLista.forEach(({ vista }) => URL.revokeObjectURL(vista)),
    [fotosLista]
  );

  const imagenVistaPrevia = promoImagenLocal || promoImagenUrl.trim();
  const sucursalesPromoSeleccionadas =
    promoSucursalesSel ?? sucursales.map((sucursal) => sucursal.id);
  const todasSucursalesPromoSeleccionadas =
    sucursales.length > 0 &&
    sucursalesPromoSeleccionadas.length === sucursales.length;

  if (loadingAuth) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-10 text-sm text-slate-500">
        Verificando permisos...
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="mx-auto max-w-xl px-4 py-14 text-center space-y-3">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-extrabold text-[#0B132B]">Acceso restringido</h1>
        <p className="text-sm text-slate-600">
          Esta sección es exclusiva para el personal autorizado de HC Farma.
        </p>
      </main>
    );
  }

  const limpiarFormProducto = () => {
    setEditId(null);
    setCodigo('');
    setCodigoBarras('');
    setNombre('');
    setMarca('');
    setDescripcion('');
    setCategoriaId('');
    setPrecio('');
    setPrecioOferta('');
    setImagenUrl('');
    setImagenesAdicionales([]);
    setRequiereReceta(false);
    setSucursalesSel(sucursales.map((s) => s.id));
  };

  const iniciarEdicion = async (prod: ProductoAdmin) => {
    setEditId(prod.id);
    formularioRef.current?.scrollIntoView({ behavior: 'smooth' });
    setCodigo(prod.codigo);
    setCodigoBarras(prod.codigo_barras ?? '');
    setNombre(prod.nombre);
    setMarca(prod.marca ?? '');
    setDescripcion(prod.descripcion ?? '');
    setCategoriaId(prod.categoria_id ?? '');
    setPrecio(String(prod.precio));
    setPrecioOferta(prod.precio_oferta !== null ? String(prod.precio_oferta) : '');
    setImagenUrl(prod.imagen_url ?? '');
    setImagenesAdicionales(prod.imagenes_urls ?? []);
    setRequiereReceta(prod.requiere_receta);

    const { data: dispRows } = await supabase
      .from('sucursal_productos')
      .select('sucursal_id, disponible')
      .eq('producto_id', prod.id);

    const activas = (dispRows ?? [])
      .filter((r) => r.disponible)
      .map((r) => r.sucursal_id);
    setSucursalesSel(activas);
  };

  const subirArchivoStorage = async (
    file: File,
    bucket: 'productos' | 'promociones'
  ): Promise<string> => {
    const ext = file.name.split('.').pop() || 'jpg';
    const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await supabase.storage.from(bucket).upload(path, file, {
      cacheControl: '3600',
      upsert: false,
    });
    if (error) {
      throw new Error(mensajeErrorEnEspanol(error, 'No se pudo subir la imagen.'));
    }

    const { data } = supabase.storage.from(bucket).getPublicUrl(path);
    return data.publicUrl;
  };

  const handleSubirImagenProducto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setErrorMsg(null);
    setSubiendoImagenes(true);
    try {
      const url = await subirArchivoStorage(file, 'productos');
      setImagenUrl(url);
      setStatusMsg('Foto del producto subida.');
    } catch (err) {
      setErrorMsg(mensajeErrorEnEspanol(err, 'No se pudo subir la foto. Intentá nuevamente.'));
    } finally {
      setSubiendoImagenes(false);
    }
  };

  const handleSubirImagenesAdicionales = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const input = e.currentTarget;
    const archivos = Array.from(input.files ?? []);
    input.value = '';
    if (archivos.length === 0) return;

    if (imagenesAdicionales.length + archivos.length > 2) {
      setErrorMsg('Podés agregar hasta 2 fotos adicionales (3 en total).');
      return;
    }

    setErrorMsg(null);
    setStatusMsg(null);
    setSubiendoImagenes(true);
    try {
      const urls: string[] = [];
      for (const archivo of archivos) {
        urls.push(await subirArchivoStorage(archivo, 'productos'));
      }
      setImagenesAdicionales((actuales) => [...actuales, ...urls]);
      setStatusMsg(
        urls.length === 1 ? 'Foto adicional subida.' : 'Fotos adicionales subidas.'
      );
    } catch (err) {
      setErrorMsg(mensajeErrorEnEspanol(err, 'No se pudieron subir las fotos. Intentá nuevamente.'));
    } finally {
      setSubiendoImagenes(false);
    }
  };

  const handleGuardarProducto = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    setGuardandoProd(true);

    try {
      const precioNum = Number(precio);
      const ofertaNum =
        precioOferta.trim() === '' ? null : Number(precioOferta);

      if (Number.isNaN(precioNum) || precioNum < 0) {
        throw new Error('Ingresá un precio válido.');
      }
      if (ofertaNum !== null && (Number.isNaN(ofertaNum) || ofertaNum < 0)) {
        throw new Error('Ingresá un precio de oferta válido.');
      }
      if (imagenesAdicionales.length > 2) {
        throw new Error('Un producto puede tener como máximo 3 fotos en total.');
      }

      const barras = codigoBarras.trim();
      if (!codigo.trim() && !barras) {
        throw new Error('Ingresá el código de barras o el código interno.');
      }
      if (!codigo.trim()) {
        const buscar = await buscarPorCodigoBarras([barras]);
        const repetido = buscar(barras).find((p) => p.id !== editId);
        if (repetido) {
          throw new Error(`Ya existe un producto con ese código de barras: ${repetido.nombre}.`);
        }
      }

      const payload = {
        codigo: codigo.trim() || barras,
        codigo_barras: barras || null,
        nombre: nombre.trim(),
        marca: marca.trim() || null,
        descripcion: descripcion.trim() || null,
        categoria_id: categoriaId || null,
        precio: precioNum,
        precio_oferta: ofertaNum,
        imagen_url: imagenUrl.trim() || null,
        imagenes_urls: imagenesAdicionales,
        requiere_receta: requiereReceta,
        activo: true,
        updated_at: new Date().toISOString(),
      };

      let productoId = editId;

      if (editId) {
        const { error } = await supabase
          .from('productos')
          .update(payload)
          .eq('id', editId);
        if (error) {
          throw new Error(mensajeErrorEnEspanol(error, 'No se pudo actualizar el producto.'));
        }
      } else {
        const { data, error } = await supabase
          .from('productos')
          .insert(payload)
          .select('id')
          .single();
        if (error) {
          throw new Error(mensajeErrorEnEspanol(error, 'No se pudo crear el producto.'));
        }
        productoId = data.id;
      }

      // Actualizar disponibilidad por sucursal
      if (productoId && sucursales.length > 0) {
        const filasSucursal = sucursales.map((s) => ({
          sucursal_id: s.id,
          producto_id: productoId!,
          disponible: sucursalesSel.includes(s.id),
          stock: sucursalesSel.includes(s.id) ? 10 : 0,
        }));
        const { error: errSp } = await supabase
          .from('sucursal_productos')
          .upsert(filasSucursal, { onConflict: 'sucursal_id,producto_id' });
        if (errSp) {
          throw new Error(mensajeErrorEnEspanol(errSp, 'No se pudo guardar la disponibilidad.'));
        }
      }

      setStatusMsg(editId ? 'Producto actualizado.' : 'Producto agregado.');
      limpiarFormProducto();
      await cargarTodo();
    } catch (err) {
      setErrorMsg(mensajeErrorEnEspanol(err, 'No se pudo guardar el producto. Intentá nuevamente.'));
    } finally {
      setGuardandoProd(false);
    }
  };

  const handleEliminarProducto = async (prod: ProductoAdmin) => {
    const confirmado = await confirmar({
      titulo: `¿Eliminar "${prod.nombre}"?`,
      detalle: 'No se puede deshacer.',
      accion: 'Eliminar',
    });
    if (!confirmado) return;

    setErrorMsg(null);
    setStatusMsg(null);
    setEliminandoProductoId(prod.id);

    try {
      const { error: errSp } = await supabase
        .from('sucursal_productos')
        .delete()
        .eq('producto_id', prod.id);
      if (errSp) {
        throw new Error(
          mensajeErrorEnEspanol(
            errSp,
            'No se pudo eliminar la disponibilidad de sucursales del producto.'
          )
        );
      }

      const { error: errProd } = await supabase
        .from('productos')
        .delete()
        .eq('id', prod.id);
      if (errProd) {
        throw new Error(
          mensajeErrorEnEspanol(errProd, 'No se pudo eliminar el producto.')
        );
      }

      if (editId === prod.id) {
        limpiarFormProducto();
      }
      setStatusMsg('Producto eliminado correctamente.');
      await cargarTodo();
    } catch (err) {
      setErrorMsg(mensajeErrorEnEspanol(err, 'No se pudo eliminar el producto.'));
    } finally {
      setEliminandoProductoId(null);
    }
  };

  const handleSubirImagenPromo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setPromoImagenLocal(URL.createObjectURL(file));
    setErrorVistaPreviaPromo(false);
    setSubiendoPromoImagen(true);
    try {
      const url = await subirArchivoStorage(file, 'promociones');
      setPromoImagenUrl(url);
      setPromoImagenLocal(null);
      setStatusMsg('Imagen de promoción subida.');
    } catch (err) {
      setErrorMsg(mensajeErrorEnEspanol(err, 'No se pudo subir la imagen. Intentá nuevamente.'));
    } finally {
      setSubiendoPromoImagen(false);
    }
  };

  const handleSubirFondoPromo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setSubiendoPromoFondo(true);
    try {
      const foto = await achicarFoto(file, 1920);
      const url = await subirArchivoStorage(
        new File([foto], 'fondo.jpg', { type: 'image/jpeg' }),
        'promociones'
      );
      setPromoFondoUrl(url);
      setStatusMsg('Foto de fondo subida. Guardá la promoción para publicarla.');
    } catch (err) {
      setErrorMsg(mensajeErrorEnEspanol(err, 'No se pudo subir la foto de fondo. Probá con un JPG o PNG.'));
    } finally {
      setSubiendoPromoFondo(false);
    }
  };

  const limpiarFormPromo = () => {
    setPromoEditId(null);
    setPromoTitulo('');
    setPromoSubtitulo('');
    setPromoImagenUrl('');
    setPromoImagenesAdicionales([]);
    setNuevaPromoImagenUrl('');
    setPromoImagenLocal(null);
    setErrorVistaPreviaPromo(false);
    setPromoFondoUrl('');
    setPromoLinkUrl('');
    setPromoSucursalesSel(null);
  };

  const editarPromo = (promo: Promocion) => {
    setPromoEditId(promo.id);
    formularioRef.current?.scrollIntoView({ behavior: 'smooth' });
    setPromoTitulo(promo.titulo);
    setPromoSubtitulo(promo.subtitulo ?? '');
    setPromoImagenUrl(promo.imagen_url);
    setPromoImagenesAdicionales(
      [...new Set(promo.imagenes_urls ?? [])]
        .filter((url) => url && url !== promo.imagen_url)
        .slice(0, 2)
    );
    setNuevaPromoImagenUrl('');
    setPromoImagenLocal(null);
    setErrorVistaPreviaPromo(false);
    setPromoFondoUrl(promo.fondo_url ?? '');
    setPromoLinkUrl(promo.link_url ?? '');
    const sucursalesActivas = sucursales.map((sucursal) => sucursal.id);
    const sucursalesDePromo = (promo.sucursal_ids ?? []).filter((id) =>
      sucursalesActivas.includes(id)
    );
    setPromoSucursalesSel(
      sucursalesDePromo.length > 0 ? sucursalesDePromo : sucursalesActivas
    );
    setErrorMsg(null);
    setStatusMsg(null);
  };

  const cambiarSucursalPromo = (sucursalId: string, marcada: boolean) => {
    const seleccionadas =
      promoSucursalesSel ?? sucursales.map((sucursal) => sucursal.id);
    setPromoSucursalesSel(
      marcada
        ? [...new Set([...seleccionadas, sucursalId])]
        : seleccionadas.filter((id) => id !== sucursalId)
    );
  };

  const agregarImagenUrlPromo = () => {
    setErrorMsg(null);
    const url = nuevaPromoImagenUrl.trim();
    if (!url) {
      setErrorMsg('Ingresá una URL para agregar otra imagen.');
      return;
    }
    if (promoImagenesAdicionales.length >= 2) {
      setErrorMsg('Cada promoción puede tener hasta 3 imágenes en total.');
      return;
    }

    try {
      const urlValidada = new URL(url);
      if (!['http:', 'https:'].includes(urlValidada.protocol)) {
        throw new Error('Ingresá una URL web válida para la imagen.');
      }
    } catch {
      setErrorMsg('Ingresá una URL web válida para la imagen.');
      return;
    }

    if (url === promoImagenUrl.trim() || promoImagenesAdicionales.includes(url)) {
      setErrorMsg('Esa imagen ya está agregada a la promoción.');
      return;
    }

    setPromoImagenesAdicionales((actuales) => [...actuales, url]);
    setNuevaPromoImagenUrl('');
    setErrorVistaPreviaPromo(false);
    setStatusMsg('Imagen adicional agregada.');
  };

  const handleGuardarPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    if (subiendoPromoImagen || subiendoPromoFondo) {
      setErrorMsg('Esperá a que termine la carga de la imagen.');
      return;
    }
    if (!promoImagenUrl.trim()) {
      setErrorMsg('Subí o ingresá una imagen para la promoción.');
      return;
    }
    const sucursalIds =
      promoSucursalesSel ?? sucursales.map((sucursal) => sucursal.id);
    if (sucursalIds.length === 0) {
      setErrorMsg('Seleccioná al menos una sucursal para esta promoción.');
      return;
    }

    setGuardandoPromo(true);
    try {
      const promoExistente = promos.find((promo) => promo.id === promoEditId);
      const datosPromo = {
        titulo: promoTitulo.trim(),
        subtitulo: promoSubtitulo.trim() || null,
        imagen_url: promoImagenUrl.trim(),
        imagenes_urls: promoImagenesAdicionales,
        // Solo se envía si hace falta, para poder guardar aunque falte la columna en la base.
        ...(promoFondoUrl || promoExistente?.fondo_url
          ? { fondo_url: promoFondoUrl || null }
          : {}),
        link_url: promoLinkUrl.trim() || null,
        sucursal_ids: sucursalIds,
        orden: promoExistente?.orden ?? promos.length + 1,
        activa: promoExistente?.activa ?? true,
      };
      const { error } = promoEditId
        ? await supabase.from('promociones').update(datosPromo).eq('id', promoEditId)
        : await supabase.from('promociones').insert(datosPromo);
      if (error) {
        throw new Error(mensajeErrorEnEspanol(error, 'No se pudo guardar la promoción.'));
      }

      setStatusMsg(
        promoEditId ? 'Promoción actualizada.' : 'Promoción agregada al carrusel.'
      );
      limpiarFormPromo();
      await cargarTodo();
    } catch (err) {
      setErrorMsg(mensajeErrorEnEspanol(err, 'No se pudo crear la promoción. Intentá nuevamente.'));
    } finally {
      setGuardandoPromo(false);
    }
  };

  const handleEliminarPromo = async (promo: Promocion) => {
    const confirmado = await confirmar({
      titulo: `¿Eliminar "${promo.titulo}"?`,
      accion: 'Eliminar',
    });
    if (!confirmado) return;
    setErrorMsg(null);
    setStatusMsg(null);
    const { error } = await supabase.from('promociones').delete().eq('id', promo.id);
    if (error) {
      setErrorMsg(mensajeErrorEnEspanol(error, 'No se pudo eliminar la promoción.'));
      return;
    }
    if (promoEditId === promo.id) limpiarFormPromo();
    setStatusMsg('Promoción eliminada.');
    await cargarTodo();
  };

  const mostrarFotosDeLista = (fotos: Map<string, Blob>) => {
    setReemplazarFotos(false);
    setFotosLista(
      new Map([...fotos].map(([cod, foto]) => [cod, { foto, vista: URL.createObjectURL(foto) }]))
    );
  };

  const leerPdf = async (file: File): Promise<ListaLeida> => {
    const buffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
    const productosLeidos: FilaImportacion[] = [];
    const fotos = new Map<string, Blob>();
    let fallaronFotos = false;

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();
      const renglones = agruparRenglonesPdf(
        textContent.items.filter((item) => 'str' in item)
      );
      const dePagina: (RenglonPdf & { producto: FilaImportacion })[] = [];

      // Cada renglón: CODIGO NOMBRE PRECIO (ej: 4006000003870 Protector Solar $ 19.800,00)
      for (const renglon of renglones) {
        const match = renglon.texto.match(/^(\d{4,15})\s+(.+?)\s+\$?\s*(\d[\d.,]*)$/);
        if (!match) continue;
        const [, cod, desc, precStr] = match;
        const precioNum = parsearPrecio(precStr);
        if (precioNum !== null) {
          const producto = { codigo: cod, nombre: desc.trim(), precio: precioNum };
          dePagina.push({ ...renglon, producto });
          productosLeidos.push(producto);
        }
      }

      if (dePagina.length > 0) {
        try {
          for (const [{ producto }, foto] of await leerFotosDePdf(page, dePagina)) {
            if (!fotos.has(producto.codigo)) fotos.set(producto.codigo, foto);
          }
        } catch {
          fallaronFotos = true;
        }
      }
      page.cleanup();
    }

    await pdf.loadingTask.destroy();
    return { productos: productosLeidos, fotos, fallaronFotos };
  };

  /** Lee un Excel o CSV. Devuelve null si faltan las columnas de códigos o precio. */
  const leerPlanilla = async (file: File): Promise<ListaLeida | null> => {
    const nombreLower = file.name.toLowerCase();
    const buffer = await file.arrayBuffer();
    // En CSV se lee como texto: SheetJS interpreta "1234,50" como 123450.
    const workbook = nombreLower.endsWith('.csv')
      ? XLSX.read(decodificarCsv(buffer), { type: 'string', raw: true })
      : XLSX.read(buffer, { type: 'array' });
    const hoja = workbook.Sheets[workbook.SheetNames[0]];
    const leidas = leerFilasDeHoja(XLSX.utils.sheet_to_json<unknown[]>(hoja, { header: 1 }));
    if (!leidas) return null;
    const filas = await completarCodigosInternos(leidas);

    const fotos = new Map<string, Blob>();
    let fallaronFotos = false;
    if (nombreLower.endsWith('.xlsx')) {
      try {
        const fotosPorFila = leerFotosDeExcel(buffer);
        const primeraFila = XLSX.utils.decode_range(hoja['!ref'] ?? 'A1').s.r;
        for (const { indice, producto } of filas) {
          const foto = fotosPorFila.get(primeraFila + indice);
          if (foto && !fotos.has(producto.codigo)) fotos.set(producto.codigo, foto);
        }
      } catch {
        fallaronFotos = true;
      }
    }
    return { productos: filas.map((fila) => fila.producto), fotos, fallaronFotos };
  };

  const handleArchivoImportacion = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setFilasPreview([]);
    mostrarFotosDeLista(new Map());
    setArchivoImportado(file.name);

    try {
      const esPdf = file.name.toLowerCase().endsWith('.pdf');
      const lista = esPdf ? await leerPdf(file) : await leerPlanilla(file);
      setFilasPreview(lista?.productos ?? []);
      mostrarFotosDeLista(lista?.fotos ?? new Map());
      if (!lista) {
        setErrorMsg('Falta la columna "Precio" o una con el código ("Código de barras" o "Código") en la primera hoja.');
      } else if (lista.productos.length === 0) {
        setErrorMsg(
          esPdf
            ? 'No se detectaron líneas con código y precio en el PDF. Para listas largas o complejas, Excel/CSV es más preciso.'
            : 'No se encontraron productos con código y precio en el archivo.'
        );
      } else if (lista.fallaronFotos) {
        setErrorMsg('Los precios se leyeron bien, pero algunas fotos del archivo no se pudieron leer.');
      }
    } catch (err) {
      setErrorMsg(
        mensajeErrorEnEspanol(err, 'No se pudo leer el archivo. Verificá que sea válido e intentá nuevamente.')
      );
    }
  };

  const handleConfirmarImportacion = async () => {
    if (filasPreview.length === 0) return;
    setImportando(true);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const { data, error } = await supabase.rpc('importar_productos_masivo', {
        p_items: filasPreview,
        p_activar_en_todas_sucursales: true,
      });
      if (error) {
        throw new Error(mensajeErrorEnEspanol(error, 'No se pudo importar el archivo.'));
      }

      const res = Array.isArray(data) ? data[0] : data;
      let resumen = `Importación lista: ${res?.actualizados ?? 0} actualizados, ${res?.creados ?? 0} nuevos incorporados, ${res?.omitidos ?? 0} omitidos.`;
      if (fotosLista.size > 0) {
        // Los precios ya se guardaron: si fallan las fotos, se aclara en el mismo aviso.
        try {
          const { subidas, fallidas } = await subirFotosDeLista(
            new Map([...fotosLista].map(([cod, { foto }]) => [cod, foto])),
            reemplazarFotos,
            (hechas, total) => setProgresoFotos(`Subiendo fotos: ${hechas} de ${total}…`)
          );
          resumen += ` Fotos cargadas: ${subidas}.`;
          if (fallidas > 0) {
            setErrorMsg(
              `${resumen} No se pudieron cargar: ${fallidas}. Volvé a importar el archivo para reintentar.`
            );
          }
        } catch {
          setErrorMsg(
            `${resumen} Las fotos no se pudieron cargar. Volvé a importar el archivo para reintentar.`
          );
        }
      }
      setStatusMsg(resumen);
      setFilasPreview([]);
      mostrarFotosDeLista(new Map());
      setArchivoImportado(null);
      await cargarTodo();
    } catch (err) {
      setErrorMsg(
        mensajeErrorEnEspanol(err, 'No se pudo importar el archivo. Revisá su contenido e intentá nuevamente.')
      );
    } finally {
      setImportando(false);
      setProgresoFotos(null);
    }
  };

  const toggleSucursal = (id: string) => {
    setSucursalesSel((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const cambiarTab = (nueva: TabAdmin) => {
    setTab(nueva);
    setErrorMsg(null);
    setStatusMsg(null);
  };

  const buscadoProducto = normalizarTexto(filtroProductos);
  const productosVisibles = productos.filter(
    (p) =>
      normalizarTexto(
        [p.nombre, p.marca, p.codigo, p.codigo_barras].filter(Boolean).join(' ')
      ).includes(buscadoProducto) || coincideCodigo(p, filtroProductos)
  );
  const nombreCategoria = (id: string | null) =>
    categorias.find((c) => c.id === id)?.nombre ?? 'Sin rubro';

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10">
      <h1 className="text-2xl font-extrabold tracking-tight text-[#17243b] sm:text-3xl">
        Administración
      </h1>

      <nav
        aria-label="Secciones de administración"
        className="mt-4 grid grid-cols-2 border-b border-slate-200 sm:flex sm:gap-1"
      >
        {TABS.map(({ id, nombre: nombreTab, icono: Icono }) => (
          <button
            key={id}
            type="button"
            aria-current={tab === id ? 'page' : undefined}
            onClick={() => cambiarTab(id)}
            className={`-mb-px flex min-h-12 min-w-0 cursor-pointer items-center gap-1.5 border-b-[3px] px-1 transition sm:gap-2 sm:px-2 lg:px-5 ${
              tab === id
                ? 'border-[#0F52BA] text-[#0F52BA]'
                : 'border-transparent text-slate-600 hover:text-[#0F52BA]'
            }`}
          >
            <Icono className="h-5 w-5 shrink-0" />
            <span className="whitespace-nowrap text-sm font-bold sm:text-[15px]">{nombreTab}</span>
          </button>
        ))}
      </nav>

      {(errorMsg || statusMsg) && (
        <div
          role={errorMsg ? 'alert' : 'status'}
          className={`fixed inset-x-4 bottom-20 z-40 flex items-start gap-3 rounded-xl border bg-white p-4 shadow-xl md:inset-x-auto md:bottom-6 md:right-6 md:max-w-md ${
            errorMsg ? 'border-red-200' : 'border-[#cfe3a8]'
          }`}
        >
          {errorMsg ? (
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#6b8e17]" />
          )}
          <p className="min-w-0 flex-1 text-sm font-semibold text-[#17243b]">
            {errorMsg ?? statusMsg}
          </p>
          <button
            type="button"
            aria-label="Cerrar aviso"
            onClick={() => {
              setErrorMsg(null);
              setStatusMsg(null);
            }}
            className="-m-2 cursor-pointer p-2 text-slate-400 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      )}

      <div className="mt-6">
        {/* PRODUCTOS */}
        {tab === 'productos' && (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <form
              ref={formularioRef}
              onSubmit={handleGuardarProducto}
              className={`scroll-mt-36 space-y-5 p-5 sm:p-6 ${CLASE_TARJETA}`}
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-extrabold text-[#17243b]">
                  {editId ? 'Editar producto' : 'Nuevo producto'}
                </h2>
                {editId && (
                  <button
                    type="button"
                    onClick={limpiarFormProducto}
                    className="cursor-pointer text-[#0F52BA] hover:underline"
                  >
                    <span className="text-sm font-semibold">Cancelar edición</span>
                  </button>
                )}
              </div>

              <Campo titulo="Nombre *">
                <input
                  type="text"
                  required
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  className={CLASE_INPUT}
                />
              </Campo>

              <div className="grid grid-cols-2 gap-3">
                <Campo titulo="Marca">
                  <input
                    type="text"
                    value={marca}
                    onChange={(e) => setMarca(e.target.value)}
                    className={CLASE_INPUT}
                  />
                </Campo>
                <Campo titulo="Rubro">
                  <select
                    value={categoriaId}
                    onChange={(e) => setCategoriaId(e.target.value)}
                    className={CLASE_INPUT}
                  >
                    <option value="">Sin rubro</option>
                    {categorias.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre}
                      </option>
                    ))}
                  </select>
                </Campo>
                <Campo titulo="Precio *">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={precio}
                    onChange={(e) => setPrecio(e.target.value)}
                    className={CLASE_INPUT}
                  />
                </Campo>
                <Campo titulo="Precio de oferta">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={precioOferta}
                    onChange={(e) => setPrecioOferta(e.target.value)}
                    placeholder="Opcional"
                    className={CLASE_INPUT}
                  />
                </Campo>
                <Campo titulo={codigo.trim() ? 'Código de barras' : 'Código de barras *'}>
                  <input
                    type="text"
                    required={!codigo.trim()}
                    value={codigoBarras}
                    onChange={(e) => setCodigoBarras(e.target.value)}
                    onKeyDown={(e) => {
                      // El lector manda Enter al terminar: no tiene que guardar el producto.
                      if (e.key === 'Enter') e.preventDefault();
                    }}
                    className={CLASE_INPUT}
                  />
                </Campo>
                <Campo titulo="Código interno">
                  <input
                    type="text"
                    value={codigo}
                    onChange={(e) => setCodigo(e.target.value)}
                    placeholder="Opcional"
                    className={CLASE_INPUT}
                  />
                </Campo>
              </div>

              <Campo titulo="Descripción">
                <textarea
                  rows={3}
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  className={CLASE_INPUT}
                />
              </Campo>

              <div className="space-y-3 border-t border-slate-100 pt-5">
                <p className="text-sm font-semibold text-slate-700">Fotos</p>
                {(imagenUrl || imagenesAdicionales.length > 0) && (
                  <ul className="flex flex-wrap gap-3">
                    {imagenUrl && (
                      <FotoProducto
                        url={imagenUrl}
                        titulo="Principal"
                        onQuitar={() => setImagenUrl('')}
                      />
                    )}
                    {imagenesAdicionales.map((url, indice) => (
                      <FotoProducto
                        key={url}
                        url={url}
                        titulo={`Adicional ${indice + 1}`}
                        onQuitar={() =>
                          setImagenesAdicionales((actuales) =>
                            actuales.filter((imagen) => imagen !== url)
                          )
                        }
                      />
                    ))}
                  </ul>
                )}
                <ZonaArchivo
                  titulo={imagenUrl ? 'Cambiar foto principal' : 'Subir foto principal'}
                  ayuda="Es la que se ve en el catálogo"
                  accept="image/*"
                  disabled={subiendoImagenes}
                  onChange={handleSubirImagenProducto}
                />
                {imagenesAdicionales.length < 2 && (
                  <ZonaArchivo
                    titulo="Subir fotos adicionales"
                    ayuda="Hasta 2, se ven en el detalle del producto"
                    accept="image/*"
                    multiple
                    disabled={subiendoImagenes}
                    onChange={handleSubirImagenesAdicionales}
                  />
                )}
              </div>

              <fieldset className="border-t border-slate-100 pt-5">
                <legend className="sr-only">Disponibilidad por sucursal</legend>
                <p aria-hidden="true" className="mb-2 text-sm font-semibold text-slate-700">
                  Disponible en
                </p>
                <div className="flex flex-wrap gap-2">
                  {sucursales.map((s) => (
                    <OpcionMarcable
                      key={s.id}
                      marcada={sucursalesSel.includes(s.id)}
                      onCambiar={() => toggleSucursal(s.id)}
                    >
                      {nombreCortoSucursal(s.nombre, s.slug)}
                    </OpcionMarcable>
                  ))}
                </div>
                <div className="mt-4">
                  <OpcionMarcable marcada={requiereReceta} onCambiar={setRequiereReceta}>
                    Requiere receta
                  </OpcionMarcable>
                </div>
              </fieldset>

              <button
                type="submit"
                disabled={guardandoProd || subiendoImagenes}
                className={`${CLASE_BOTON_PRINCIPAL} w-full`}
              >
                <span className="font-bold">
                  {subiendoImagenes
                    ? 'Subiendo fotos…'
                    : guardandoProd
                      ? 'Guardando…'
                      : editId
                        ? 'Guardar cambios'
                        : 'Agregar producto'}
                </span>
              </button>
            </form>

            <section className={`p-5 sm:p-6 ${CLASE_TARJETA}`}>
              <h2 className="text-lg font-extrabold text-[#17243b]">
                Productos{' '}
                <span className="font-semibold text-slate-500">({productos.length})</span>
              </h2>
              <div className="relative mt-4">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  aria-label="Buscar productos"
                  value={filtroProductos}
                  onChange={(e) => setFiltroProductos(e.target.value)}
                  onKeyDown={seleccionarCodigoAlEnter}
                  placeholder="Nombre, marca o código"
                  className={`${CLASE_INPUT} pl-11`}
                />
              </div>
              {productosVisibles.length === 0 && (
                <p className="py-10 text-center text-sm text-slate-500">
                  {productos.length === 0
                    ? 'Todavía no hay productos cargados.'
                    : 'No hay productos con esa búsqueda.'}
                </p>
              )}
              <ul className="mt-2 divide-y divide-slate-100">
                {productosVisibles.map((p) => {
                  const enOferta = p.precio_oferta !== null && p.precio_oferta < p.precio;
                  return (
                    <li
                      key={p.id}
                      className={`flex items-center gap-3 py-3 ${
                        editId === p.id ? '-mx-3 rounded-xl bg-[#eaf2ff] px-3' : ''
                      }`}
                    >
                      <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white">
                        {p.imagen_url ? (
                          <img
                            src={p.imagen_url}
                            alt=""
                            loading="lazy"
                            className="h-full w-full object-contain p-1"
                          />
                        ) : (
                          <Package className="h-6 w-6 text-slate-300" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-[15px] font-bold leading-snug text-[#17243b]">
                          {p.nombre}
                        </p>
                        <p className="mt-0.5 truncate text-sm text-slate-500">
                          {[p.marca, nombreCategoria(p.categoria_id), p.codigo]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                        <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-[15px] font-extrabold text-[#17243b]">
                          {formatearPesos(enOferta ? p.precio_oferta! : p.precio)}
                          {enOferta && (
                            <span className="text-sm font-medium text-slate-500 line-through">
                              {formatearPesos(p.precio)}
                            </span>
                          )}
                        </p>
                      </div>
                      <div className="flex shrink-0">
                        <button
                          type="button"
                          onClick={() => iniciarEdicion(p)}
                          aria-label={`Editar ${p.nombre}`}
                          title="Editar"
                          className={CLASE_BOTON_ICONO}
                        >
                          <Pencil className="h-5 w-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEliminarProducto(p)}
                          aria-label={`Eliminar ${p.nombre}`}
                          title="Eliminar"
                          disabled={eliminandoProductoId === p.id}
                          className={`${CLASE_BOTON_ICONO} hover:bg-red-50 hover:text-red-600`}
                        >
                          <Trash2 className="h-5 w-5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
        )}

        {/* PROMOCIONES */}
        {tab === 'promos' && (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <form
              ref={formularioRef}
              onSubmit={handleGuardarPromo}
              className={`scroll-mt-36 space-y-5 p-5 sm:p-6 ${CLASE_TARJETA}`}
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-extrabold text-[#17243b]">
                  {promoEditId ? 'Editar promoción' : 'Nueva promoción'}
                </h2>
                {promoEditId && (
                  <button
                    type="button"
                    onClick={limpiarFormPromo}
                    className="cursor-pointer text-[#0F52BA] hover:underline"
                  >
                    <span className="text-sm font-semibold">Cancelar edición</span>
                  </button>
                )}
              </div>

              <Campo titulo="Título *">
                <input
                  type="text"
                  required
                  value={promoTitulo}
                  onChange={(e) => setPromoTitulo(e.target.value)}
                  placeholder="Ej: 20% OFF en protectores solares"
                  className={CLASE_INPUT}
                />
              </Campo>
              <Campo titulo="Subtítulo">
                <input
                  type="text"
                  value={promoSubtitulo}
                  onChange={(e) => setPromoSubtitulo(e.target.value)}
                  placeholder="Ej: Válido en las 3 sucursales"
                  className={CLASE_INPUT}
                />
              </Campo>

              <div className="space-y-3 border-t border-slate-100 pt-5">
                <p className="text-sm font-semibold text-slate-700">Imagen principal *</p>
                <ZonaArchivo
                  titulo={
                    subiendoPromoImagen
                      ? 'Subiendo imagen…'
                      : promoImagenUrl
                        ? 'Cambiar imagen'
                        : 'Subir imagen'
                  }
                  ayuda="Mejor horizontal, de 1600 × 900 (16:9): es la que más espacio ocupa. Vertical: se ve entera al costado del texto."
                  accept="image/*"
                  disabled={subiendoPromoImagen}
                  onChange={handleSubirImagenPromo}
                />
                <Campo titulo="O pegá el enlace de una imagen">
                  <input
                    type="url"
                    required
                    value={promoImagenUrl}
                    onChange={(e) => {
                      setPromoImagenUrl(e.target.value);
                      setPromoImagenLocal(null);
                      setErrorVistaPreviaPromo(false);
                      setErrorMsg(null);
                      setStatusMsg(null);
                    }}
                    disabled={subiendoPromoImagen}
                    placeholder="https://..."
                    className={CLASE_INPUT}
                  />
                </Campo>
              </div>

              <div className="space-y-3 border-t border-slate-100 pt-5">
                <p className="text-sm font-semibold text-slate-700">Foto de fondo (opcional)</p>
                {promoFondoUrl && (
                  <ul className="flex flex-wrap gap-3">
                    <FotoProducto
                      url={promoFondoUrl}
                      titulo="Fondo"
                      onQuitar={() => setPromoFondoUrl('')}
                    />
                  </ul>
                )}
                <ZonaArchivo
                  titulo={
                    subiendoPromoFondo
                      ? 'Subiendo foto…'
                      : promoFondoUrl
                        ? 'Cambiar foto de fondo'
                        : 'Subir foto de fondo'
                  }
                  ayuda="Mejor apaisada y sin texto. Si no subís ninguna, el fondo toma los colores de la imagen principal."
                  accept="image/*"
                  disabled={subiendoPromoFondo}
                  onChange={handleSubirFondoPromo}
                />
              </div>

              <div className="space-y-3 border-t border-slate-100 pt-5">
                <p className="text-sm font-semibold text-slate-700">
                  Imágenes adicionales ({promoImagenesAdicionales.length} de 2)
                </p>
                {promoImagenesAdicionales.length > 0 && (
                  <ul className="flex flex-wrap gap-3">
                    {promoImagenesAdicionales.map((url, indice) => (
                      <FotoProducto
                        key={url}
                        url={url}
                        titulo={`Adicional ${indice + 1}`}
                        onQuitar={() =>
                          setPromoImagenesAdicionales((actuales) =>
                            actuales.filter((imagen) => imagen !== url)
                          )
                        }
                      />
                    ))}
                  </ul>
                )}
                {promoImagenesAdicionales.length < 2 && (
                  <div className="flex gap-2">
                    <input
                      type="url"
                      aria-label="Enlace de otra imagen"
                      value={nuevaPromoImagenUrl}
                      onChange={(e) => setNuevaPromoImagenUrl(e.target.value)}
                      placeholder="Pegá el enlace de otra imagen"
                      className={CLASE_INPUT}
                    />
                    <button
                      type="button"
                      onClick={agregarImagenUrlPromo}
                      className={`${CLASE_BOTON_SECUNDARIO} shrink-0`}
                    >
                      <span className="text-sm font-semibold">Agregar</span>
                    </button>
                  </div>
                )}
              </div>

              <fieldset className="border-t border-slate-100 pt-5">
                <legend className="sr-only">Mostrar en sucursales</legend>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p aria-hidden="true" className="text-sm font-semibold text-slate-700">
                    Mostrar en sucursales *
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setPromoSucursalesSel(
                        todasSucursalesPromoSeleccionadas ? [] : sucursales.map((s) => s.id)
                      )
                    }
                    className="cursor-pointer text-[#0F52BA] hover:underline"
                  >
                    <span className="text-sm font-semibold">
                      {todasSucursalesPromoSeleccionadas ? 'Desmarcar todas' : 'Marcar todas'}
                    </span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {sucursales.map((s) => (
                    <OpcionMarcable
                      key={s.id}
                      marcada={sucursalesPromoSeleccionadas.includes(s.id)}
                      onCambiar={(marcada) => cambiarSucursalPromo(s.id, marcada)}
                    >
                      {nombreCortoSucursal(s.nombre, s.slug)}
                    </OpcionMarcable>
                  ))}
                </div>
              </fieldset>

              <Campo titulo="Enlace al tocar la promoción">
                <input
                  type="url"
                  value={promoLinkUrl}
                  onChange={(e) => setPromoLinkUrl(e.target.value)}
                  placeholder="Opcional"
                  className={CLASE_INPUT}
                />
              </Campo>

              <button
                type="submit"
                disabled={guardandoPromo || subiendoPromoImagen || subiendoPromoFondo}
                className={`${CLASE_BOTON_PRINCIPAL} w-full`}
              >
                <span className="font-bold">
                  {guardandoPromo
                    ? 'Guardando…'
                    : promoEditId
                      ? 'Guardar cambios'
                      : 'Publicar en el inicio'}
                </span>
              </button>
            </form>

            <div className="space-y-6">
              <section className={`p-5 sm:p-6 ${CLASE_TARJETA}`}>
                <h2 className="text-lg font-extrabold text-[#17243b]">Vista previa</h2>
                <div className="relative mt-4 aspect-[5/2] overflow-hidden rounded-xl bg-gradient-to-r from-[#0B3F8E] to-[#1f78d1]">
                  {imagenVistaPrevia && !errorVistaPreviaPromo ? (
                    <>
                      <FondoPromo
                        imagenUrl={promoFondoUrl || imagenVistaPrevia}
                        desenfocado={!promoFondoUrl}
                      />
                      <img
                        src={imagenVistaPrevia}
                        alt=""
                        onError={() => setErrorVistaPreviaPromo(true)}
                        onLoad={(e) => setPromoVertical(esImagenVertical(e.currentTarget))}
                        className={
                          promoVertical
                            ? 'absolute right-[27%] top-1/2 max-h-[92%] max-w-[42%] -translate-y-1/2 translate-x-1/2 rounded-lg shadow-lg'
                            : 'absolute inset-y-0 right-0 h-full w-[69%] object-contain object-right'
                        }
                      />
                    </>
                  ) : (
                    <div className="absolute inset-y-0 right-0 flex w-2/5 flex-col items-center justify-center gap-2 px-3 text-center text-white/75">
                      <ImagePlus className="h-8 w-8" />
                      <span className="text-sm">
                        {errorVistaPreviaPromo
                          ? 'No se pudo cargar la imagen'
                          : 'Acá va la imagen'}
                      </span>
                    </div>
                  )}
                  <div
                    className={`relative flex h-full flex-col justify-center p-3 text-white sm:p-5 ${
                      imagenVistaPrevia && !promoVertical ? 'w-[31%]' : 'w-[48%]'
                    }`}
                  >
                    <p className="line-clamp-3 text-base font-extrabold leading-tight sm:text-xl">
                      {promoTitulo.trim() || 'Título de la promoción'}
                    </p>
                    {promoSubtitulo.trim() && (
                      <p className="mt-2 line-clamp-2 text-sm text-white/90">{promoSubtitulo}</p>
                    )}
                  </div>
                </div>
                <p className="mt-3 text-sm text-slate-500">
                  Así se ve en la computadora. En el celular, la imagen horizontal va arriba, a todo el ancho, y el texto abajo.
                </p>
              </section>

              <section className={`p-5 sm:p-6 ${CLASE_TARJETA}`}>
                <h2 className="text-lg font-extrabold text-[#17243b]">
                  Promociones cargadas{' '}
                  <span className="font-semibold text-slate-500">({promos.length})</span>
                </h2>
                {promos.length === 0 && (
                  <p className="py-8 text-center text-sm text-slate-500">
                    Todavía no hay promociones. La primera que publiques va a aparecer acá.
                  </p>
                )}
                <ul className="mt-2 divide-y divide-slate-100">
                  {promos.map((pr) => (
                    <li
                      key={pr.id}
                      className={`flex items-center gap-4 py-3.5 ${
                        promoEditId === pr.id ? '-mx-3 rounded-xl bg-[#eaf2ff] px-3' : ''
                      }`}
                    >
                      <img
                        src={pr.imagen_url}
                        alt=""
                        loading="lazy"
                        className="h-16 w-24 shrink-0 rounded-lg bg-slate-100 object-contain"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-[15px] font-bold leading-snug text-[#17243b]">
                          {pr.titulo}
                        </p>
                        {pr.subtitulo && (
                          <p className="mt-0.5 truncate text-sm text-slate-500">{pr.subtitulo}</p>
                        )}
                      </div>
                      <div className="flex shrink-0">
                        <button
                          type="button"
                          onClick={() => editarPromo(pr)}
                          aria-label={`Editar ${pr.titulo}`}
                          title="Editar"
                          className={CLASE_BOTON_ICONO}
                        >
                          <Pencil className="h-5 w-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEliminarPromo(pr)}
                          aria-label={`Eliminar ${pr.titulo}`}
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
        )}

        {tab === 'armar' && (
          <ArmarCatalogo
            categorias={categorias}
            onSubidos={cargarTodo}
            onError={setErrorMsg}
            onAviso={setStatusMsg}
          />
        )}

        {tab === 'videos' && <VideosAdmin onError={setErrorMsg} onAviso={setStatusMsg} />}

        {/* IMPORTAR EXCEL / CSV / PDF */}
        {tab === 'importar' && (
          <div className="space-y-6">
            <section className={`p-5 sm:p-6 ${CLASE_TARJETA}`}>
              <h2 className="text-lg font-extrabold text-[#17243b]">Importar lista de precios</h2>
              <p className="mt-1 text-[15px] text-slate-600">
                Actualiza los precios de los productos que ya existen y suma los nuevos. Antes de
                guardar vas a ver una vista previa.
              </p>
              <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
                <ZonaArchivo
                  grande
                  titulo={archivoImportado ?? 'Elegí o arrastrá el archivo'}
                  ayuda={
                    archivoImportado
                      ? 'Tocá para elegir otro archivo'
                      : 'Excel (.xlsx, .xls), CSV o PDF'
                  }
                  accept=".xlsx,.xls,.csv,.pdf"
                  disabled={importando}
                  onChange={handleArchivoImportacion}
                />
                <dl className="space-y-4 rounded-xl bg-[#f4f8ff] p-5 text-sm text-slate-600">
                  <div>
                    <dt className="font-bold text-[#17243b]">Excel o CSV</dt>
                    <dd className="mt-1">
                      Con columnas <b>Código de barras</b> (o <b>Código</b> interno), <b>Nombre</b> y{' '}
                      <b>Precio</b>. También podés sumar <b>Marca</b> y <b>Rubro</b>.
                      En un .xlsx, si cada producto tiene su
                      foto en la misma fila, también se carga.
                    </dd>
                  </div>
                  <div>
                    <dt className="font-bold text-[#17243b]">PDF</dt>
                    <dd className="mt-1">
                      Un producto por renglón: código numérico, nombre y precio al final. No sirve
                      si está escaneado. Si hay una foto al lado del producto, también se carga.
                    </dd>
                  </div>
                </dl>
              </div>
            </section>

            {filasPreview.length > 0 && (
              <section className={`overflow-hidden ${CLASE_TARJETA}`}>
                <div className="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
                  <div>
                    <h2 className="text-lg font-extrabold text-[#17243b]">
                      Vista previa: {filasPreview.length}{' '}
                      {filasPreview.length === 1 ? 'producto' : 'productos'}
                    </h2>
                    <p className="mt-0.5 text-sm text-slate-500">
                      {importando
                        ? 'No cierres esta página hasta que termine.'
                        : 'Todavía no se guardó nada. Revisá los precios antes de aplicar.'}
                    </p>
                  </div>
                  <div className="flex w-full gap-2 sm:w-auto">
                    <button
                      type="button"
                      onClick={() => {
                        setFilasPreview([]);
                        mostrarFotosDeLista(new Map());
                        setArchivoImportado(null);
                      }}
                      disabled={importando}
                      className={CLASE_BOTON_SECUNDARIO}
                    >
                      <span className="text-sm font-semibold">Descartar</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmarImportacion}
                      disabled={importando}
                      className={`${CLASE_BOTON_PRINCIPAL} flex-1`}
                    >
                      <span className="text-sm font-bold">
                        {importando ? (progresoFotos ?? 'Aplicando…') : 'Aplicar actualización'}
                      </span>
                    </button>
                  </div>
                </div>
                {fotosLista.size > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-4 sm:px-6">
                    <p className="text-sm text-slate-600">
                      <b className="text-[#17243b]">
                        {fotosLista.size === 1
                          ? '1 producto trae foto.'
                          : `${fotosLista.size} productos traen foto.`}
                      </b>{' '}
                      {reemplazarFotos
                        ? 'Se van a cambiar también las fotos que ya estaban cargadas.'
                        : 'Se cargan en los productos que todavía no tienen.'}
                    </p>
                    <OpcionMarcable marcada={reemplazarFotos} onCambiar={setReemplazarFotos}>
                      Reemplazar las fotos actuales
                    </OpcionMarcable>
                  </div>
                )}
                <div className="max-h-[520px] overflow-auto border-t border-slate-200">
                  <table className="w-full text-left text-[15px]">
                    <thead className="sticky top-0 z-10 bg-slate-50 text-sm text-slate-600">
                      <tr>
                        {fotosLista.size > 0 && (
                          <th className="py-3 pl-4 font-semibold sm:pl-6">Foto</th>
                        )}
                        <th className="hidden px-6 py-3 font-semibold sm:table-cell">Código</th>
                        <th className="px-4 py-3 font-semibold">Nombre</th>
                        <th className="px-4 py-3 text-right font-semibold sm:px-6">Precio</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filasPreview.map((f, idx) => (
                        <tr key={`${f.codigo}-${idx}`}>
                          {fotosLista.size > 0 && (
                            <td className="py-2 pl-4 sm:pl-6">
                              {fotosLista.has(f.codigo) ? (
                                <img
                                  src={fotosLista.get(f.codigo)?.vista}
                                  alt=""
                                  loading="lazy"
                                  className="h-12 w-12 max-w-none rounded-lg border border-slate-200 bg-white object-contain p-0.5"
                                />
                              ) : (
                                <span className="text-xs text-slate-500">Sin foto</span>
                              )}
                            </td>
                          )}
                          <td className="hidden px-6 py-3 text-sm tabular-nums text-slate-500 sm:table-cell">
                            {f.codigo}
                          </td>
                          <td className="px-4 py-3 font-medium text-[#17243b]">
                            {f.nombre}
                            <span className="block text-sm font-normal tabular-nums text-slate-500 sm:hidden">
                              {f.codigo}
                            </span>
                            {f.categoria && (
                              <span className="block text-sm font-normal text-slate-500">
                                {f.categoria}
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-bold tabular-nums sm:px-6">
                            {formatearPesos(f.precio)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            <FotosMasivas productos={productos} onSubidas={cargarTodo} />
          </div>
        )}

        {tab === 'pedidos' && <PedidosAdmin sucursales={sucursales} />}
      </div>
    </main>
  );
}
