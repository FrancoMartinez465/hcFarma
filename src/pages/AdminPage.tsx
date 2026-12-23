import { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  PackagePlus,
  ImagePlus,
  FileSpreadsheet,
  Pencil,
  Trash2,
  Lock,
  Users,
  ClipboardList,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSucursal } from '../context/SucursalContext';
import { supabase } from '../lib/supabase';
import { mensajeErrorEnEspanol } from '../lib/errorMessages';
import { formatearPesos } from '../lib/whatsapp';
import { esImagenVertical } from '../lib/imagenes';
import { agruparRenglonesPdf, decodificarCsv, parsearPrecio } from '../lib/importacion';
import type {
  Categoria,
  PedidoItemResumen,
  PedidoResumen,
  PerfilCliente,
  ProductoAdmin,
  Promocion,
} from '../types/database';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface FilaImportacion {
  codigo: string;
  nombre: string;
  marca?: string;
  codigo_barras?: string;
  precio: number;
}

type TabAdmin = 'productos' | 'promos' | 'importar' | 'usuarios';

interface UsuarioAdminRow extends PerfilCliente {
  created_at?: string;
}

interface PedidoAdminConItems extends PedidoResumen {
  items: PedidoItemResumen[];
}

interface PedidoUsuarioRow {
  user_id: string | null;
  cliente_nombre: string | null;
  cliente_telefono: string | null;
  created_at: string;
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

  // Estado formulario promocin
  const [promoTitulo, setPromoTitulo] = useState('');
  const [promoSubtitulo, setPromoSubtitulo] = useState('');
  const [promoImagenUrl, setPromoImagenUrl] = useState('');
  const [promoImagenesAdicionales, setPromoImagenesAdicionales] = useState<string[]>([]);
  const [nuevaPromoImagenUrl, setNuevaPromoImagenUrl] = useState('');
  const [promoImagenLocal, setPromoImagenLocal] = useState<string | null>(null);
  const [errorVistaPreviaPromo, setErrorVistaPreviaPromo] = useState(false);
  const [promoVertical, setPromoVertical] = useState(false);
  const [subiendoPromoImagen, setSubiendoPromoImagen] = useState(false);
  const [promoLinkUrl, setPromoLinkUrl] = useState('');
  const [guardandoPromo, setGuardandoPromo] = useState(false);
  const [promoEditId, setPromoEditId] = useState<string | null>(null);
  const [promoSucursalesSel, setPromoSucursalesSel] = useState<string[] | null>(null);

  // Estado importador Excel / CSV / PDF
  const [filasPreview, setFilasPreview] = useState<FilaImportacion[]>([]);
  const [importando, setImportando] = useState(false);

  // Estado usuarios e historial
  const [usuarios, setUsuarios] = useState<UsuarioAdminRow[]>([]);
  const [loadingUsuarios, setLoadingUsuarios] = useState(false);
  const [filtroUsuarios, setFiltroUsuarios] = useState('');
  const [usuarioSeleccionadoId, setUsuarioSeleccionadoId] = useState<string | null>(null);
  const [pedidosUsuarioSel, setPedidosUsuarioSel] = useState<PedidoAdminConItems[]>([]);
  const [loadingPedidosUsuario, setLoadingPedidosUsuario] = useState(false);
  const [pedidoExpandidoId, setPedidoExpandidoId] = useState<string | null>(null);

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

  const cargarUsuarios = async () => {
    setLoadingUsuarios(true);
    try {
      const [{ data: perfilesRows, error: errorPerfiles }, { data: pedidosRows, error: errorPedidos }] =
        await Promise.all([
          supabase
            .from('perfiles')
            .select('user_id, nombre, telefono, direccion_habitual, sucursal_preferida_id')
            .order('nombre', { ascending: true }),
          supabase
            .from('pedidos')
            .select('user_id, cliente_nombre, cliente_telefono, created_at')
            .order('created_at', { ascending: false })
            .limit(300),
        ]);

      if (errorPerfiles) {
        throw new Error(
          mensajeErrorEnEspanol(errorPerfiles, 'No se pudieron cargar los usuarios registrados.')
        );
      }
      if (errorPedidos) {
        throw new Error(
          mensajeErrorEnEspanol(errorPedidos, 'No se pudo completar el listado de usuarios.')
        );
      }

      const mapaUsuarios = new Map<string, UsuarioAdminRow>();

      for (const perfil of (perfilesRows as UsuarioAdminRow[] | null) ?? []) {
        if (!perfil.user_id) continue;
        mapaUsuarios.set(perfil.user_id, perfil);
      }

      for (const pedido of (pedidosRows as PedidoUsuarioRow[] | null) ?? []) {
        if (!pedido.user_id || mapaUsuarios.has(pedido.user_id)) continue;

        mapaUsuarios.set(pedido.user_id, {
          user_id: pedido.user_id,
          nombre: pedido.cliente_nombre?.trim() || 'Usuario registrado',
          telefono: pedido.cliente_telefono?.trim() || null,
          direccion_habitual: null,
          sucursal_preferida_id: null,
        });
      }

      const lista = Array.from(mapaUsuarios.values()).sort((a, b) => {
        const nombreA = (a.nombre || '').toLowerCase();
        const nombreB = (b.nombre || '').toLowerCase();
        return nombreA.localeCompare(nombreB, 'es');
      });

      setUsuarios(lista);

      if (!usuarioSeleccionadoId && lista.length > 0) {
        setUsuarioSeleccionadoId(lista[0].user_id);
      }
    } catch (err) {
      setErrorMsg(mensajeErrorEnEspanol(err, 'No se pudieron cargar los usuarios.'));
    } finally {
      setLoadingUsuarios(false);
    }
  };

  const cargarHistorialUsuario = async (userId: string) => {
    setLoadingPedidosUsuario(true);
    setPedidosUsuarioSel([]);
    setPedidoExpandidoId(null);
    try {
      const { data: rowsPedidos, error: errorPedidos } = await supabase
        .from('pedidos')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(30);

      if (errorPedidos) {
        throw new Error(
          mensajeErrorEnEspanol(errorPedidos, 'No se pudo cargar el historial del usuario.')
        );
      }

      const listaPedidos = (rowsPedidos as PedidoResumen[] | null) ?? [];
      if (listaPedidos.length === 0) {
        setPedidosUsuarioSel([]);
        return;
      }

      const ids = listaPedidos.map((pedido) => pedido.id);
      const { data: rowsItems, error: errorItems } = await supabase
        .from('pedido_items')
        .select('*')
        .in('pedido_id', ids);

      if (errorItems) {
        throw new Error(
          mensajeErrorEnEspanol(errorItems, 'No se pudieron cargar los items de pedidos.')
        );
      }

      const itemsPorPedido = new Map<string, PedidoItemResumen[]>();
      for (const item of (rowsItems as PedidoItemResumen[] | null) ?? []) {
        const lista = itemsPorPedido.get(item.pedido_id) ?? [];
        lista.push(item);
        itemsPorPedido.set(item.pedido_id, lista);
      }

      setPedidosUsuarioSel(
        listaPedidos.map((pedido) => ({
          ...pedido,
          items: itemsPorPedido.get(pedido.id) ?? [],
        }))
      );
    } catch (err) {
      setErrorMsg(mensajeErrorEnEspanol(err, 'No se pudo cargar el historial del usuario.'));
    } finally {
      setLoadingPedidosUsuario(false);
    }
  };

  useEffect(() => {
    if (tab !== 'usuarios') return;
    void cargarUsuarios();
  }, [tab]);

  useEffect(() => {
    if (tab !== 'usuarios' || !usuarioSeleccionadoId) return;
    void cargarHistorialUsuario(usuarioSeleccionadoId);
  }, [tab, usuarioSeleccionadoId]);

  const usuariosFiltrados = usuarios.filter((usuario) => {
    const texto = filtroUsuarios.trim().toLowerCase();
    if (!texto) return true;

    const nombreNormalizado = (usuario.nombre ?? '').toLowerCase();
    const telefonoNormalizado = (usuario.telefono ?? '').toLowerCase();
    const userIdNormalizado = usuario.user_id.toLowerCase();
    return (
      nombreNormalizado.includes(texto) ||
      telefonoNormalizado.includes(texto) ||
      userIdNormalizado.includes(texto)
    );
  });

  const usuarioSeleccionado =
    usuarios.find((usuario) => usuario.user_id === usuarioSeleccionadoId) ?? null;

  const obtenerNombreSucursal = (sucursalId: string): string => {
    const sucursal = sucursales.find((item) => item.id === sucursalId);
    return sucursal?.nombre ?? sucursalId;
  };

  const sucursalesPromoSeleccionadas =
    promoSucursalesSel ?? sucursales.map((sucursal) => sucursal.id);
  const todasSucursalesPromoSeleccionadas =
    sucursales.length > 0 &&
    sucursalesPromoSeleccionadas.length === sucursales.length;

  if (loadingAuth) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-10 text-sm text-slate-500">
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
          Esta seccin es exclusiva para el personal autorizado de HC Farma.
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
    setTab('productos');
    setEditId(prod.id);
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
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const url = await subirArchivoStorage(file, 'productos');
      setImagenUrl(url);
      setStatusMsg('Foto del producto subida.');
    } catch (err) {
      setErrorMsg(mensajeErrorEnEspanol(err, 'No se pudo subir la foto. Intent nuevamente.'));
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
      setErrorMsg('Pods agregar hasta 2 fotos adicionales (3 en total).');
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
      setErrorMsg(mensajeErrorEnEspanol(err, 'No se pudieron subir las fotos. Intent nuevamente.'));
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
        throw new Error('Ingres un precio vlido.');
      }
      if (ofertaNum !== null && (Number.isNaN(ofertaNum) || ofertaNum < 0)) {
        throw new Error('Ingres un precio de oferta vlido.');
      }
      if (imagenesAdicionales.length > 2) {
        throw new Error('Un producto puede tener como mximo 3 fotos en total.');
      }

      const payload = {
        codigo: codigo.trim(),
        codigo_barras: codigoBarras.trim() || null,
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
      setErrorMsg(mensajeErrorEnEspanol(err, 'No se pudo guardar el producto. Intent nuevamente.'));
    } finally {
      setGuardandoProd(false);
    }
  };

  const handleEliminarProducto = async (prod: ProductoAdmin) => {
    const confirmado = window.confirm(
      `Seguro que quers eliminar "${prod.nombre}"? Esta accin no se puede deshacer.`
    );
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
      setStatusMsg('Imagen de promocin subida.');
    } catch (err) {
      setErrorMsg(mensajeErrorEnEspanol(err, 'No se pudo subir la imagen. Intent nuevamente.'));
    } finally {
      setSubiendoPromoImagen(false);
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
    setPromoLinkUrl('');
    setPromoSucursalesSel(null);
  };

  const editarPromo = (promo: Promocion) => {
    setPromoEditId(promo.id);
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
      setErrorMsg('Ingres una URL para agregar otra imagen.');
      return;
    }
    if (promoImagenesAdicionales.length >= 2) {
      setErrorMsg('Cada promocin puede tener hasta 3 imgenes en total.');
      return;
    }

    try {
      const urlValidada = new URL(url);
      if (!['http:', 'https:'].includes(urlValidada.protocol)) {
        throw new Error('Ingres una URL web vlida para la imagen.');
      }
    } catch {
      setErrorMsg('Ingres una URL web vlida para la imagen.');
      return;
    }

    if (url === promoImagenUrl.trim() || promoImagenesAdicionales.includes(url)) {
      setErrorMsg('Esa imagen ya est agregada a la promocin.');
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
    if (subiendoPromoImagen) {
      setErrorMsg('Esper a que termine la carga de la imagen.');
      return;
    }
    if (!promoImagenUrl.trim()) {
      setErrorMsg('Sub o ingres una imagen para la promocin.');
      return;
    }
    const sucursalIds =
      promoSucursalesSel ?? sucursales.map((sucursal) => sucursal.id);
    if (sucursalIds.length === 0) {
      setErrorMsg('Selecciona al menos una sucursal para esta promocin.');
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
        link_url: promoLinkUrl.trim() || null,
        sucursal_ids: sucursalIds,
        orden: promoExistente?.orden ?? promos.length + 1,
        activa: promoExistente?.activa ?? true,
      };
      const { error } = promoEditId
        ? await supabase.from('promociones').update(datosPromo).eq('id', promoEditId)
        : await supabase.from('promociones').insert(datosPromo);
      if (error) {
        throw new Error(mensajeErrorEnEspanol(error, 'No se pudo guardar la promocin.'));
      }

      setStatusMsg(
        promoEditId ? 'Promocin actualizada.' : 'Promocin agregada al carrusel.'
      );
      limpiarFormPromo();
      await cargarTodo();
    } catch (err) {
      setErrorMsg(mensajeErrorEnEspanol(err, 'No se pudo crear la promocin. Intent nuevamente.'));
    } finally {
      setGuardandoPromo(false);
    }
  };

  const handleEliminarPromo = async (id: string) => {
    await supabase.from('promociones').delete().eq('id', id);
    if (promoEditId === id) limpiarFormPromo();
    await cargarTodo();
  };

  const parsearFilasDesdeObjetos = (rows: Record<string, unknown>[]): FilaImportacion[] => {
    const parsed: FilaImportacion[] = [];
    for (const r of rows) {
      const codigoVal = String(
        r.codigo ?? r.CODIGO ?? r.cod ?? r.sku ?? r.SKU ?? ''
      ).trim();
      const nombreVal = String(
        r.nombre ?? r.NOMBRE ?? r.producto ?? r.descripcion ?? r.DESCRIPCION ?? ''
      ).trim();
      const marcaVal = String(r.marca ?? r.MARCA ?? '').trim() || undefined;
      const barrasVal =
        String(r.codigo_barras ?? r.ean ?? r.EAN ?? '').trim() || undefined;
      const precioNum = parsearPrecio(
        r.precio ?? r.PRECIO ?? r.importe ?? r.valor
      );

      if (codigoVal && precioNum !== null) {
        parsed.push({
          codigo: codigoVal,
          nombre: nombreVal || `Producto ${codigoVal}`,
          marca: marcaVal,
          codigo_barras: barrasVal,
          precio: precioNum,
        });
      }
    }
    return parsed;
  };

  const leerPdfTexto = async (file: File): Promise<FilaImportacion[]> => {
    const buffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
    const extraidas: FilaImportacion[] = [];

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();
      const renglones = agruparRenglonesPdf(
        textContent.items.filter((item) => 'str' in item)
      );

      // Cada renglón: CODIGO NOMBRE PRECIO (ej: 4006000003870 Protector Solar $ 19.800,00)
      for (const renglon of renglones) {
        const match = renglon.match(/^(\d{4,15})\s+(.+?)\s+\$?\s*(\d[\d.,]*)$/);
        if (!match) continue;
        const [, cod, desc, precStr] = match;
        const precioNum = parsearPrecio(precStr);
        if (precioNum !== null) {
          extraidas.push({ codigo: cod, nombre: desc.trim(), precio: precioNum });
        }
      }
    }

    return extraidas;
  };

  const handleArchivoImportacion = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setFilasPreview([]);

    try {
      const nombreLower = file.name.toLowerCase();
      if (nombreLower.endsWith('.pdf')) {
        const filasPdf = await leerPdfTexto(file);
        setFilasPreview(filasPdf);
        if (filasPdf.length === 0) {
          setErrorMsg(
            'No se detectaron lneas con cdigo y precio en el PDF. Para listas largas o complejas, Excel/CSV es ms preciso.'
          );
        }
      } else {
        const buffer = await file.arrayBuffer();
        // En CSV se lee como texto: SheetJS interpreta "1234,50" como 123450.
        const workbook = nombreLower.endsWith('.csv')
          ? XLSX.read(decodificarCsv(buffer), { type: 'string', raw: true })
          : XLSX.read(buffer, { type: 'array' });
        const hoja = workbook.Sheets[workbook.SheetNames[0]];
        const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(hoja);
        setFilasPreview(parsearFilasDesdeObjetos(jsonRows));
      }
    } catch (err) {
      setErrorMsg(
        mensajeErrorEnEspanol(err, 'No se pudo leer el archivo. Verific que sea vlido e intent nuevamente.')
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
      setStatusMsg(
        `Importacin lista: ${res?.actualizados ?? 0} actualizados, ${res?.creados ?? 0} nuevos incorporados, ${res?.omitidos ?? 0} omitidos.`
      );
      setFilasPreview([]);
      await cargarTodo();
    } catch (err) {
      setErrorMsg(
        mensajeErrorEnEspanol(err, 'No se pudo importar el archivo. Revis su contenido e intent nuevamente.')
      );
    } finally {
      setImportando(false);
    }
  };

  const toggleSucursal = (id: string) => {
    setSucursalesSel((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <main className="admin-ui mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 sm:py-12 [&_.text-sm]:text-base [&_.text-xs]:text-sm [&_input]:min-h-11 [&_input]:px-3.5 [&_input]:py-2.5 [&_select]:min-h-11 [&_select]:px-3.5 [&_select]:py-2.5 [&_textarea]:px-3.5 [&_textarea]:py-2.5 [&_label]:mb-1.5 [&_label]:block [&_label]:font-semibold">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#17243b] sm:text-4xl">
            Panel de Farmacia  HC Farma
          </h1>
          <p className="mt-2 text-base leading-relaxed text-slate-600">
            Administr productos, rebajas, promociones del carrusel y listas de precios.
          </p>
        </div>

        {/* Pestaas */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('productos')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-3 text-base font-bold transition ${
              tab === 'productos'
                ? 'bg-[#0F52BA] text-white'
                : 'border border-slate-200 bg-white text-slate-700'
            }`}
          >
            <PackagePlus className="h-4 w-4" />
            Productos y rebajas
          </button>

          <button
            type="button"
            onClick={() => setTab('promos')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-3 text-base font-bold transition ${
              tab === 'promos'
                ? 'bg-[#0F52BA] text-white'
                : 'border border-slate-200 bg-white text-slate-700'
            }`}
          >
            <ImagePlus className="h-4 w-4" />
            Promociones
          </button>

          <button
            type="button"
            onClick={() => setTab('importar')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-3 text-base font-bold transition ${
              tab === 'importar'
                ? 'bg-[#0F52BA] text-white'
                : 'border border-slate-200 bg-white text-slate-700'
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" />
            Importar Excel / PDF
          </button>

          <button
            type="button"
            onClick={() => setTab('usuarios')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-3 text-base font-bold transition ${
              tab === 'usuarios'
                ? 'bg-[#0F52BA] text-white'
                : 'border border-slate-200 bg-white text-slate-700'
            }`}
          >
            <Users className="h-4 w-4" />
            Usuarios y pedidos
          </button>
        </div>
      </div>

      {statusMsg && (
        <div role="status" className="rounded-xl border border-[#dce9c7] bg-[#f1f6e8] px-4 py-3 text-base font-semibold text-[#4D680B]">
          {statusMsg}
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-base font-semibold text-red-700">
          {errorMsg}
        </div>
      )}

      {/* TAB 1: PRODUCTOS Y REBAJAS */}
      {tab === 'productos' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleGuardarProducto}
            className="h-fit space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 lg:col-span-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-[#17243b]">
                {editId ? 'Editar producto' : 'Nuevo producto'}
              </h2>
              {editId && (
                <button
                  type="button"
                  onClick={limpiarFormProducto}
                  className="text-xs font-semibold text-slate-500 hover:underline cursor-pointer"
                >
                  Cancelar edicion
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Cdigo interno *
                </label>
                <input
                  type="text"
                  required
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Cdigo de barras (admin)
                </label>
                <input
                  type="text"
                  value={codigoBarras}
                  onChange={(e) => setCodigoBarras(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nombre del producto *
              </label>
              <input
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Marca
                </label>
                <input
                  type="text"
                  value={marca}
                  onChange={(e) => setMarca(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Categora
                </label>
                <select
                  value={categoriaId}
                  onChange={(e) => setCategoriaId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Sin categora</option>
                  {categorias.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Precio regular *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={precio}
                  onChange={(e) => setPrecio(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-red-600 mb-1">
                  Precio rebajado (oferta)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={precioOferta}
                  onChange={(e) => setPrecioOferta(e.target.value)}
                  placeholder="Opcional"
                  className="w-full rounded-xl border border-red-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Foto principal del producto
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={handleSubirImagenProducto}
                className="block w-full text-xs text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:font-semibold file:text-slate-700"
              />
              {imagenUrl && (
                <input
                  type="text"
                  value={imagenUrl}
                  onChange={(e) => setImagenUrl(e.target.value)}
                  placeholder="URL de imagen"
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Fotos adicionales (hasta 2)
              </label>
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={subiendoImagenes || imagenesAdicionales.length >= 2}
                onChange={handleSubirImagenesAdicionales}
                className="block w-full text-xs text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:font-semibold file:text-slate-700 disabled:opacity-50"
              />
              <p className="mt-1 text-xs text-slate-500">
                La foto principal ms estas imgenes se muestran en el detalle del producto.
              </p>
              {imagenesAdicionales.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-3">
                  {imagenesAdicionales.map((url, indice) => (
                    <div
                      key={url}
                      className="relative h-20 w-20 overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                    >
                      <img
                        src={url}
                        alt={`Foto adicional ${indice + 1}`}
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setImagenesAdicionales((actuales) =>
                            actuales.filter((imagen) => imagen !== url)
                          )
                        }
                        aria-label={`Quitar foto adicional ${indice + 1}`}
                        className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-white/95 text-red-600 shadow-sm hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Disponibilidad por sucursal
              </label>
              <div className="space-y-1.5">
                {sucursales.map((s) => (
                  <label
                    key={s.id}
                    className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={sucursalesSel.includes(s.id)}
                      onChange={() => toggleSucursal(s.id)}
                      className="rounded border-slate-300"
                    />
                    {s.nombre}
                  </label>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={requiereReceta}
                onChange={(e) => setRequiereReceta(e.target.checked)}
              />
              Requiere receta / validacin farmacutica
            </label>

            <button
              type="submit"
              disabled={guardandoProd || subiendoImagenes}
              className="w-full rounded-xl bg-[#0F52BA] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#0C4296] disabled:opacity-50 cursor-pointer"
            >
              {subiendoImagenes
                ? 'Subiendo fotos...'
                : guardandoProd
                ? 'Guardando...'
                : editId
                ? 'Guardar cambios'
                : 'Agregar producto'}
            </button>
          </form>

          {/* Listado rpido */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-base font-extrabold text-[#0B132B]">
              Productos cargados ({productos.length})
            </h2>
            <div className="divide-y divide-slate-100 max-h-[640px] overflow-y-auto">
              {productos.map((p) => {
                const enOferta =
                  p.precio_oferta !== null && p.precio_oferta < p.precio;
                return (
                  <div
                    key={p.id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {p.nombre}
                      </p>
                      <p className="text-xs text-slate-500">
                        Cd: {p.codigo}
                        {p.codigo_barras ? `  Barras: ${p.codigo_barras}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        {enOferta ? (
                          <>
                            <div className="text-sm font-extrabold text-red-600">
                              {formatearPesos(p.precio_oferta!)}
                            </div>
                            <div className="text-xs text-gray-400 line-through">
                              {formatearPesos(p.precio)}
                            </div>
                          </>
                        ) : (
                          <div className="text-sm font-bold text-slate-800">
                            {formatearPesos(p.precio)}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => iniciarEdicion(p)}
                        title="Editar producto"
                        className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleEliminarProducto(p)}
                        title="Eliminar producto"
                        disabled={eliminandoProductoId === p.id}
                        className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PROMOCIONES DEL CARRUSEL */}
      {tab === 'promos' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleGuardarPromo}
            className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 space-y-3.5 h-fit"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-extrabold text-[#0B132B]">
                {promoEditId ? 'Editar promocin' : 'Nueva promocin / oferta'}
              </h2>
              {promoEditId && (
                <button
                  type="button"
                  onClick={limpiarFormPromo}
                  className="text-xs font-semibold text-slate-500 hover:text-[#0F52BA]"
                >
                  Cancelar edicin
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ttulo *
              </label>
              <input
                type="text"
                required
                value={promoTitulo}
                onChange={(e) => setPromoTitulo(e.target.value)}
                placeholder="Ej: 20% OFF en Protectores Solares"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Subttulo
              </label>
              <input
                type="text"
                value={promoSubtitulo}
                onChange={(e) => setPromoSubtitulo(e.target.value)}
                placeholder="Vlido en las 3 sucursales de Crdoba"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Imagen de promocin *
              </label>
              <label
                className={`flex min-h-20 cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 transition hover:border-[#0F52BA] hover:bg-[#f7faff] ${
                  subiendoPromoImagen ? 'pointer-events-none opacity-60' : ''
                }`}
              >
                <input
                  type="file"
                  accept="image/*"
                  disabled={subiendoPromoImagen}
                  onChange={handleSubirImagenPromo}
                  className="sr-only"
                />
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#0F52BA] shadow-sm">
                  <ImagePlus className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-slate-800">
                    {subiendoPromoImagen ? 'Subiendo imagen⬦' : 'Seleccionar imagen'}
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500">
                    Apaisada: ocupa todo el banner. Vertical: se ve entera al costado del texto
                  </span>
                </span>
              </label>
              <label
                htmlFor="promo-image-url"
                className="mt-3 block text-xs font-semibold text-slate-700"
              >
                O peg una URL de imagen
              </label>
              <input
                id="promo-image-url"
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
                className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
              />
              <div className="relative mt-3 aspect-[16/7] overflow-hidden rounded-xl bg-[#10213a]">
                {(promoImagenLocal || promoImagenUrl.trim()) && !errorVistaPreviaPromo ? (
                  <img
                    src={promoImagenLocal || promoImagenUrl.trim()}
                    alt={promoTitulo.trim() || 'Vista previa de promocin'}
                    onError={() => setErrorVistaPreviaPromo(true)}
                    onLoad={(e) => setPromoVertical(esImagenVertical(e.currentTarget))}
                    className={
                      promoVertical
                        ? 'absolute right-4 top-1/2 z-[1] max-h-[90%] max-w-[42%] -translate-y-1/2 rounded-md'
                        : 'absolute inset-0 h-full w-full object-cover'
                    }
                  />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-300">
                    <ImagePlus className="h-8 w-8" />
                    <span className="text-xs">
                      {errorVistaPreviaPromo
                        ? 'No se pudo cargar la vista previa'
                        : 'La vista previa aparecer ac'}
                    </span>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-r from-[#10213a] via-[#10213a]/80 to-[#10213a]/15" />
                <div
                  className={`relative flex h-full flex-col justify-center p-4 text-white ${
                    promoVertical ? 'w-[56%]' : ''
                  }`}
                >
                  <span className="mb-2 inline-flex w-fit rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide">
                    Promocin
                  </span>
                  <p className="line-clamp-2 text-sm font-extrabold">
                    {promoTitulo.trim() || 'Ttulo de la promocin'}
                  </p>
                  {promoSubtitulo.trim() && (
                    <p className="mt-1 line-clamp-1 text-xs text-slate-200">
                      {promoSubtitulo}
                    </p>
                  )}
                </div>
                {(promoImagenLocal || promoImagenUrl) && (
                  <button
                    type="button"
                    onClick={() => {
                      setPromoImagenUrl('');
                      setPromoImagenLocal(null);
                      setErrorVistaPreviaPromo(false);
                      setErrorMsg(null);
                      setStatusMsg(null);
                    }}
                    aria-label="Quitar imagen de promocin"
                    disabled={subiendoPromoImagen}
                    className="absolute right-2 top-2 z-10 rounded-lg bg-white/95 px-2.5 py-1.5 text-xs font-bold text-slate-700 shadow-sm hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Quitar
                  </button>
                )}
              </div>
              <div className="mt-3 space-y-2">
                <p className="text-xs font-semibold text-slate-700">
                  Fotos adicionales ({promoImagenesAdicionales.length}/2)
                </p>
                {promoImagenesAdicionales.map((url, indice) => (
                  <div
                    key={url}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 p-2"
                  >
                    <img
                      src={url}
                      alt={`Foto adicional ${indice + 1} de ${promoTitulo || 'la promocin'}`}
                      className="h-12 w-16 shrink-0 rounded-md object-cover"
                    />
                    <p className="min-w-0 flex-1 truncate text-xs text-slate-600">{url}</p>
                    <button
                      type="button"
                      onClick={() =>
                        setPromoImagenesAdicionales((actuales) =>
                          actuales.filter((imagen) => imagen !== url)
                        )
                      }
                      aria-label={`Quitar foto adicional ${indice + 1}`}
                      className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={nuevaPromoImagenUrl}
                    onChange={(e) => setNuevaPromoImagenUrl(e.target.value)}
                    disabled={promoImagenesAdicionales.length >= 2}
                    placeholder="Peg la URL de otra imagen"
                    className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs disabled:bg-slate-50"
                  />
                  <button
                    type="button"
                    onClick={agregarImagenUrlPromo}
                    disabled={promoImagenesAdicionales.length >= 2}
                    className="rounded-xl border border-[#c5d8f3] px-3 py-2 text-xs font-bold text-[#0F52BA] hover:bg-[#f3f7fd] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Agregar
                  </button>
                </div>
                <p className="text-xs text-slate-500">
                  Una imagen principal y hasta 2 adicionales. Pods cambiar el orden editando la promocin.
                </p>
              </div>
            </div>

            <fieldset className="rounded-xl border border-slate-200 p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <legend className="text-xs font-semibold text-slate-700">
                  Mostrar en sucursales *
                </legend>
                <button
                  type="button"
                  onClick={() =>
                    setPromoSucursalesSel(
                      todasSucursalesPromoSeleccionadas
                        ? []
                        : sucursales.map((sucursal) => sucursal.id)
                    )
                  }
                  className="text-xs font-semibold text-[#0F52BA] hover:underline"
                >
                  {todasSucursalesPromoSeleccionadas ? 'Desmarcar todas' : 'Marcar todas'}
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {sucursales.map((sucursal) => (
                  <label
                    key={sucursal.id}
                    className="flex cursor-pointer items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-[#f3f7fd]"
                  >
                    <input
                      type="checkbox"
                      checked={sucursalesPromoSeleccionadas.includes(sucursal.id)}
                      onChange={(e) =>
                        cambiarSucursalPromo(sucursal.id, e.target.checked)
                      }
                      className="h-4 w-4 accent-[#0F52BA]"
                    />
                    {sucursal.nombre}
                  </label>
                ))}
              </div>
              {sucursales.length === 0 && (
                <p className="text-xs text-slate-500">
                  No hay sucursales activas para seleccionar.
                </p>
              )}
            </fieldset>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Enlace opcional
              </label>
              <input
                type="url"
                value={promoLinkUrl}
                onChange={(e) => setPromoLinkUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={guardandoPromo || subiendoPromoImagen}
              className="w-full rounded-xl bg-[#7A9E1D] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#658415] cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
            >
              {guardandoPromo
                ? promoEditId ? 'Guardando...' : 'Publicando...'
                : promoEditId ? 'Guardar cambios' : 'Publicar en carrusel'}
            </button>
          </form>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 h-fit">
            {promos.map((pr) => (
              <div
                key={pr.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
              >
                <img
                  src={pr.imagen_url}
                  alt={pr.titulo}
                  className="h-36 w-full object-cover"
                />
                <div className="p-4 flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{pr.titulo}</h3>
                    {pr.subtitulo && (
                      <p className="text-xs text-slate-500 mt-0.5">{pr.subtitulo}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => editarPromo(pr)}
                      aria-label="Editar promocin"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#0F52BA] cursor-pointer"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEliminarPromo(pr.id)}
                      aria-label="Eliminar promocin"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: IMPORTAR EXCEL / CSV / PDF */}
      {tab === 'importar' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base font-extrabold text-[#0B132B]">
              Importar lista para actualizar precios y sumar productos nuevos
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Sub un archivo Excel (`.xlsx`, `.xls`), `.csv` o `.pdf`. Columnas esperadas:
              <code className="mx-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs">codigo</code>,
              <code className="mx-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs">nombre</code>,
              <code className="mx-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs">precio</code>
              (opcional: <code className="mx-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs">marca</code>,{' '}
              <code className="mx-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs">codigo_barras</code>).
            </p>
          </div>

          <input
            type="file"
            accept=".xlsx,.xls,.csv,.pdf"
            onChange={handleArchivoImportacion}
            className="block w-full max-w-md text-xs text-slate-600 file:mr-3 file:rounded-xl file:border-0 file:bg-[#0F52BA] file:px-4 file:py-2 file:font-bold file:text-white cursor-pointer"
          />

          {filasPreview.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">
                  Vista previa: {filasPreview.length} filas listas
                </span>
                <button
                  type="button"
                  onClick={handleConfirmarImportacion}
                  disabled={importando}
                  className="rounded-xl bg-[#7A9E1D] px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-[#658415] cursor-pointer"
                >
                  {importando ? 'Aplicando...' : 'Aplicar actualizacin en Supabase'}
                </button>
              </div>

              <div className="max-h-80 overflow-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Cdigo</th>
                      <th className="px-3 py-2">Nombre</th>
                      <th className="px-3 py-2">Precio</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filasPreview.map((f, idx) => (
                      <tr key={`${f.codigo}-${idx}`}>
                        <td className="px-3 py-2 font-mono">{f.codigo}</td>
                        <td className="px-3 py-2">{f.nombre}</td>
                        <td className="px-3 py-2 font-bold">{formatearPesos(f.precio)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: USUARIOS E HISTORIAL */}
      {tab === 'usuarios' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-extrabold text-[#0B132B]">
                Usuarios registrados ({usuarios.length})
              </h2>
              <button
                type="button"
                onClick={cargarUsuarios}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Recargar
              </button>
            </div>

            <input
              type="search"
              value={filtroUsuarios}
              onChange={(event) => setFiltroUsuarios(event.target.value)}
              placeholder="Buscar por nombre, telefono o ID"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />

            {loadingUsuarios ? (
              <p className="text-sm text-slate-500">Cargando usuarios...</p>
            ) : usuariosFiltrados.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                No hay usuarios para mostrar con ese filtro.
              </p>
            ) : (
              <div className="max-h-[560px] space-y-2 overflow-y-auto">
                {usuariosFiltrados.map((usuario) => {
                  const seleccionado = usuario.user_id === usuarioSeleccionadoId;
                  return (
                    <button
                      key={usuario.user_id}
                      type="button"
                      onClick={() => {
                        setUsuarioSeleccionadoId(usuario.user_id);
                        setPedidoExpandidoId(null);
                      }}
                      className={`w-full rounded-xl border p-3 text-left transition ${
                        seleccionado
                          ? 'border-[#0F52BA] bg-[#eaf2ff]'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <p className="truncate text-sm font-bold text-slate-900">
                        {usuario.nombre || 'Sin nombre'}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-600">
                        {usuario.telefono || 'Sin telefono cargado'}
                      </p>
                      <p className="mt-1 truncate font-mono text-[11px] text-slate-500">
                        {usuario.user_id}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-7">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-[#0F52BA]" />
              <h2 className="text-base font-extrabold text-[#0B132B]">
                Historial de pedidos del usuario
              </h2>
            </div>

            {!usuarioSeleccionado ? (
              <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                Selecciona un usuario para ver sus pedidos.
              </p>
            ) : (
              <>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-sm font-bold text-slate-900">
                    {usuarioSeleccionado.nombre || 'Sin nombre'}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    {usuarioSeleccionado.telefono || 'Sin telefono'}
                  </p>
                  <p className="mt-1 break-all font-mono text-xs text-slate-500">
                    {usuarioSeleccionado.user_id}
                  </p>
                </div>

                {loadingPedidosUsuario ? (
                  <p className="text-sm text-slate-500">Cargando historial...</p>
                ) : pedidosUsuarioSel.length === 0 ? (
                  <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                    Este usuario todavia no tiene pedidos registrados.
                  </p>
                ) : (
                  <div className="max-h-[560px] space-y-3 overflow-y-auto pr-1">
                    {pedidosUsuarioSel.map((pedido) => {
                      const detalleAbierto = pedidoExpandidoId === pedido.id;
                      const esEnvio = pedido.tipo_entrega.toLowerCase() === 'envio';

                      return (
                        <article key={pedido.id} className="rounded-xl border border-slate-200 p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-extrabold text-[#0F52BA]">
                              #{pedido.id.slice(0, 8)}
                            </span>
                            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                              {pedido.estado}
                            </span>
                          </div>

                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                            <span>{new Date(pedido.created_at).toLocaleString('es-AR')}</span>
                            <span className="rounded-full bg-[#eaf2ff] px-2.5 py-1 text-[11px] font-semibold text-[#0F52BA]">
                              {esEnvio ? 'Envio a domicilio' : 'Retiro en sucursal'}
                            </span>
                          </div>

                          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                            <p className="text-sm font-bold text-slate-800">
                              Total estimado: {formatearPesos(pedido.total_estimado)}
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                setPedidoExpandidoId((actual) =>
                                  actual === pedido.id ? null : pedido.id
                                )
                              }
                              className="rounded-lg border border-[#bfd4f3] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F52BA] transition hover:bg-[#eef5ff]"
                            >
                              {detalleAbierto ? 'Ocultar detalle' : 'Ver pedido'}
                            </button>
                          </div>

                          {detalleAbierto && (
                            <div className="mt-3 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                              <div className="grid grid-cols-1 gap-2 text-xs text-slate-700 sm:grid-cols-2">
                                <p>
                                  <span className="font-semibold text-slate-900">Cliente:</span>{" "}
                                  {pedido.cliente_nombre || 'Sin nombre'}
                                </p>
                                <p>
                                  <span className="font-semibold text-slate-900">Telefono:</span>{" "}
                                  {pedido.cliente_telefono || 'Sin telefono'}
                                </p>
                                <p>
                                  <span className="font-semibold text-slate-900">Entrega:</span>{" "}
                                  {esEnvio ? 'Envio a domicilio' : 'Retiro en sucursal'}
                                </p>
                                <p>
                                  <span className="font-semibold text-slate-900">Sucursal:</span>{" "}
                                  {obtenerNombreSucursal(pedido.sucursal_id)}
                                </p>
                              </div>

                              <div className="rounded-lg bg-white p-2.5 text-xs text-slate-700">
                                <span className="font-semibold text-slate-900">Direccion de entrega:</span>{" "}
                                {esEnvio
                                  ? pedido.direccion_envio || 'No informada'
                                  : 'Retira en sucursal'}
                              </div>

                              <div className="rounded-lg bg-white p-2.5 text-xs text-slate-700">
                                <span className="font-semibold text-slate-900">Notas:</span>{" "}
                                {pedido.notas?.trim() ? pedido.notas : 'Sin observaciones'}
                              </div>

                              <ul className="space-y-1.5 border-t border-slate-200 pt-3 text-sm text-slate-700">
                                {pedido.items.map((item) => (
                                  <li key={item.id} className="flex items-center justify-between gap-2">
                                    <span className="truncate">
                                      {item.cantidad}x {item.nombre_producto}
                                    </span>
                                    <span className="shrink-0 font-semibold">
                                      {formatearPesos(item.precio_unitario * item.cantidad)}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}





