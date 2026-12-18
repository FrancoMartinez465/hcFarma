import { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import * as pdfjsLib from 'pdfjs-dist';
import {
  PackagePlus,
  ImagePlus,
  FileSpreadsheet,
  Pencil,
  Trash2,
  Lock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSucursal } from '../context/SucursalContext';
import { supabase } from '../lib/supabase';
import { mensajeErrorEnEspanol } from '../lib/errorMessages';
import { formatearPesos } from '../lib/whatsapp';
import type { Categoria, ProductoAdmin, Promocion } from '../types/database';

interface FilaImportacion {
  codigo: string;
  nombre: string;
  marca?: string;
  codigo_barras?: string;
  precio: number;
}

type TabAdmin = 'productos' | 'promos' | 'importar';

export function AdminPage() {
  const { isAdmin, loading: loadingAuth } = useAuth();
  const { sucursales } = useSucursal();

  const [tab, setTab] = useState<TabAdmin>('productos');
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [productos, setProductos] = useState<ProductoAdmin[]>([]);
  const [promos, setPromos] = useState<Promocion[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
  const [promoLinkUrl, setPromoLinkUrl] = useState('');
  const [guardandoPromo, setGuardandoPromo] = useState(false);

  // Estado importador Excel / CSV / PDF
  const [filasPreview, setFilasPreview] = useState<FilaImportacion[]>([]);
  const [importando, setImportando] = useState(false);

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
      setErrorMsg(mensajeErrorEnEspanol(err, 'No se pudo subir la foto. Intentá nuevamente.'));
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
      setErrorMsg(mensajeErrorEnEspanol(err, 'No se pudo guardar el producto. Intentá nuevamente.'));
    } finally {
      setGuardandoProd(false);
    }
  };

  const handleSubirImagenPromo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const url = await subirArchivoStorage(file, 'promociones');
      setPromoImagenUrl(url);
      setStatusMsg('Imagen de promoción subida.');
    } catch (err) {
      setErrorMsg(mensajeErrorEnEspanol(err, 'No se pudo subir la imagen. Intentá nuevamente.'));
    }
  };

  const handleCrearPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    if (!promoImagenUrl.trim()) {
      setErrorMsg('Subí o ingresá una imagen para la promoción.');
      return;
    }

    setGuardandoPromo(true);
    try {
      const { error } = await supabase.from('promociones').insert({
        titulo: promoTitulo.trim(),
        subtitulo: promoSubtitulo.trim() || null,
        imagen_url: promoImagenUrl.trim(),
        link_url: promoLinkUrl.trim() || null,
        orden: promos.length + 1,
        activa: true,
      });
      if (error) {
        throw new Error(mensajeErrorEnEspanol(error, 'No se pudo guardar la promoción.'));
      }

      setPromoTitulo('');
      setPromoSubtitulo('');
      setPromoImagenUrl('');
      setPromoLinkUrl('');
      setStatusMsg('Promoción agregada al carrusel.');
      await cargarTodo();
    } catch (err) {
      setErrorMsg(mensajeErrorEnEspanol(err, 'No se pudo crear la promoción. Intentá nuevamente.'));
    } finally {
      setGuardandoPromo(false);
    }
  };

  const handleEliminarPromo = async (id: string) => {
    await supabase.from('promociones').delete().eq('id', id);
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
      const rawPrecio = String(
        r.precio ?? r.PRECIO ?? r.importe ?? r.valor ?? ''
      )
        .replace(/\$/g, '')
        .replace(/\./g, '')
        .replace(',', '.')
        .trim();
      const precioNum = Number(rawPrecio);

      if (codigoVal && !Number.isNaN(precioNum) && precioNum >= 0) {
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
      const linea = textContent.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();

      // Busca patrón: CODIGO ... NOMBRE ... PRECIO (ej: 4006000003870 Protector Solar 19800,00)
      const match = linea.match(/^(\d{4,15})\s+(.+?)\s+([\d.,]+)$/);
      if (match) {
        const [, cod, desc, precStr] = match;
        const precioNum = Number(precStr.replace(/\./g, '').replace(',', '.'));
        if (!Number.isNaN(precioNum) && precioNum >= 0) {
          extraidas.push({
            codigo: cod.trim(),
            nombre: desc.trim(),
            precio: precioNum,
          });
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

    try {
      const nombreLower = file.name.toLowerCase();
      if (nombreLower.endsWith('.pdf')) {
        const filasPdf = await leerPdfTexto(file);
        setFilasPreview(filasPdf);
        if (filasPdf.length === 0) {
          setErrorMsg(
            'No se detectaron líneas con código y precio en el PDF. Para listas largas o complejas, Excel/CSV es más preciso.'
          );
        }
      } else {
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: 'array' });
        const hoja = workbook.Sheets[workbook.SheetNames[0]];
        const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(hoja);
        setFilasPreview(parsearFilasDesdeObjetos(jsonRows));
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
      setStatusMsg(
        `Importación lista: ${res?.actualizados ?? 0} actualizados, ${res?.creados ?? 0} nuevos incorporados, ${res?.omitidos ?? 0} omitidos.`
      );
      setFilasPreview([]);
      await cargarTodo();
    } catch (err) {
      setErrorMsg(
        mensajeErrorEnEspanol(err, 'No se pudo importar el archivo. Revisá su contenido e intentá nuevamente.')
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
            Panel de Farmacia — HC Farma
          </h1>
          <p className="mt-2 text-base leading-relaxed text-slate-600">
            Administrá productos, rebajas, promociones del carrusel y listas de precios.
          </p>
        </div>

        {/* Pestañas */}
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
                  Cancelar edición
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Código interno *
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
                  Código de barras (admin)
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
                  Categoría
                </label>
                <select
                  value={categoriaId}
                  onChange={(e) => setCategoriaId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Sin categoría</option>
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
                La foto principal más estas imágenes se muestran en el detalle del producto.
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
              Requiere receta / validación farmacéutica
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

          {/* Listado rápido */}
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
                        Cód: {p.codigo}
                        {p.codigo_barras ? ` · Barras: ${p.codigo_barras}` : ''}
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
            onSubmit={handleCrearPromo}
            className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 space-y-3.5 h-fit"
          >
            <h2 className="text-base font-extrabold text-[#0B132B]">
              Nueva promoción / oferta
            </h2>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Título *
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
                Subtítulo
              </label>
              <input
                type="text"
                value={promoSubtitulo}
                onChange={(e) => setPromoSubtitulo(e.target.value)}
                placeholder="Válido en las 3 sucursales de Córdoba"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Foto de promoción *
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={handleSubirImagenPromo}
                className="block w-full text-xs text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:font-semibold file:text-slate-700"
              />
              <input
                type="text"
                value={promoImagenUrl}
                onChange={(e) => setPromoImagenUrl(e.target.value)}
                placeholder="O pegá una URL de imagen"
                className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
              />
            </div>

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
              disabled={guardandoPromo}
              className="w-full rounded-xl bg-[#7A9E1D] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#658415] cursor-pointer"
            >
              {guardandoPromo ? 'Publicando...' : 'Publicar en carrusel'}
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
                  <button
                    type="button"
                    onClick={() => handleEliminarPromo(pr.id)}
                    aria-label="Eliminar promoción"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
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
              Subí un archivo Excel (`.xlsx`, `.xls`), `.csv` o `.pdf`. Columnas esperadas:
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
                  {importando ? 'Aplicando...' : 'Aplicar actualización en Supabase'}
                </button>
              </div>

              <div className="max-h-80 overflow-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Código</th>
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
    </main>
  );
}