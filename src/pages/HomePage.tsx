import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutGrid,
  Droplets,
  HandHeart,
  Palette,
  Tag,
  type LucideIcon,
} from 'lucide-react';
import { indexarProducto, prepararConsulta, puntajeBusqueda } from '../lib/busqueda';
import { supabase } from '../lib/supabase';
import { useSucursal } from '../context/SucursalContext';
import { PromoCarousel } from '../components/PromoCarousel';
import { CategoryCircles, type CirculoCategoria } from '../components/CategoryCircles';
import { Beneficios } from '../components/Beneficios';
import { BuscadorProductos } from '../components/BuscadorProductos';
import { FiltroSucursal } from '../components/FiltroSucursal';
import { IconoPerfume } from '../components/IconoPerfume';
import { SucursalElegida } from '../components/SucursalElegida';
import { ProductCard } from '../components/ProductCard';
import { ProductDetailModal } from '../components/ProductDetailModal';
import { VideosRedes } from '../components/VideosRedes';
import type { Categoria, ProductoPublico } from '../types/database';

interface DisponibilidadMapa {
  [productoId: string]: boolean;
}

const SECCIONES_CATALOGO = [
  { value: 'todas', label: 'Todas las secciones' },
  { value: 'dermocosmetica', label: 'Dermocosmética' },
  { value: 'maquillaje', label: 'Maquillaje' },
  { value: 'fragancia', label: 'Fragancia' },
  { value: 'cuidado-personal', label: 'Cuidado personal' },
] as const;
type SeccionCatalogo = (typeof SECCIONES_CATALOGO)[number]['value'];
type FiltroSeccion = Exclude<SeccionCatalogo, 'todas'>;

const PALABRAS_SECCION: Record<FiltroSeccion, string[]> = {
  dermocosmetica: ['dermocosmetica', 'dermocosmetico', 'dermocosmeticos'],
  maquillaje: ['maquillaje', 'make up', 'makeup'],
  fragancia: ['fragancia', 'fragancias', 'perfumeria', 'perfume', 'perfumes', 'colonia'],
  'cuidado-personal': ['cuidado personal', 'higiene personal', 'higiene', 'cuidado corporal'],
};

const ICONOS_SECCION: Record<FiltroSeccion, LucideIcon> = {
  dermocosmetica: Droplets,
  maquillaje: Palette,
  fragancia: IconoPerfume,
  'cuidado-personal': HandHeart,
};

function normalizarCategoria(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function esProductoEnOferta(p: ProductoPublico): boolean {
  const tieneRebaja =
    p.precio_oferta !== null && p.precio_oferta >= 0 && p.precio_oferta < p.precio;
  const es2x1 =
    p.nombre.toLowerCase().includes('2x1') ||
    (p.descripcion ?? '').toLowerCase().includes('2x1');
  return tieneRebaja || es2x1;
}

interface HomePageProps {
  busqueda: string;
  onBuscar: (texto: string) => void;
  /** Producto que hay que abrir porque se entró desde un enlace compartido. */
  productoCompartidoId: string | null;
  onCerrarCompartido: () => void;
}

export function HomePage({
  busqueda,
  onBuscar,
  productoCompartidoId,
  onCerrarCompartido,
}: HomePageProps) {
  const { sucursales, sucursalActiva, loading: loadingSucursal, selectSucursal } = useSucursal();

  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [productos, setProductos] = useState<ProductoPublico[]>([]);
  const [disponibilidad, setDisponibilidad] = useState<{
    sucursalId: string;
    mapa: DisponibilidadMapa;
  } | null>(null);
  const [loadingCatalogo, setLoadingCatalogo] = useState(true);

  const [categoriaSeleccionada, setCategoriaSeleccionada] =
    useState<SeccionCatalogo>('todas');
  const [soloOfertas, setSoloOfertas] = useState(false);
  const [soloSucursal, setSoloSucursal] = useState(false);
  const catalogoRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let mounted = true;

    async function cargarBase() {
      const [{ data: cats }, { data: prods }] = await Promise.all([
        supabase
          .from('categorias')
          .select('*')
          .eq('activa', true)
          .order('orden', { ascending: true }),
        supabase
          .from('productos_publicos')
          .select('*')
          .order('nombre', { ascending: true }),
      ]);

      if (!mounted) return;
      if (cats) setCategorias(cats as Categoria[]);
      if (prods) setProductos(prods as ProductoPublico[]);
      setLoadingCatalogo(false);
    }

    cargarBase();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    if (!sucursalActiva) return;

    supabase
      .from('sucursal_productos')
      .select('producto_id, disponible')
      .eq('sucursal_id', sucursalActiva.id)
      .then(({ data }) => {
        if (!mounted) return;
        const mapa: DisponibilidadMapa = {};
        for (const row of data ?? []) {
          mapa[row.producto_id] = Boolean(row.disponible);
        }
        setDisponibilidad({ sucursalId: sucursalActiva.id, mapa });
      });

    return () => {
      mounted = false;
    };
  }, [sucursalActiva]);

  // Al cambiar de sucursal se descarta la disponibilidad de la anterior.
  const disponiblesMap =
    disponibilidad?.sucursalId === sucursalActiva?.id ? disponibilidad?.mapa : undefined;

  const productosOferta = useMemo(
    () => productos.filter(esProductoEnOferta),
    [productos]
  );

  const categoriasPorSeccion = useMemo(() => {
    const coincidencias: Record<FiltroSeccion, Set<string>> = {
      dermocosmetica: new Set<string>(),
      maquillaje: new Set<string>(),
      fragancia: new Set<string>(),
      'cuidado-personal': new Set<string>(),
    };

    for (const categoria of categorias) {
      const identidad = normalizarCategoria(`${categoria.slug} ${categoria.nombre}`);

      for (const [seccion, palabras] of Object.entries(PALABRAS_SECCION) as [
        FiltroSeccion,
        string[],
      ][]) {
        if (palabras.some((palabra) => identidad.includes(normalizarCategoria(palabra)))) {
          coincidencias[seccion].add(categoria.id);
        }
      }
    }

    return coincidencias;
  }, [categorias]);

  const nombreCategoriaPorId = useMemo(
    () => new Map(categorias.map((categoria) => [categoria.id, categoria.nombre])),
    [categorias]
  );

  const perteneceASeccion = useCallback(
    (p: ProductoPublico, seccion: FiltroSeccion): boolean => {
      const categoriaId = p.categoria_id ?? '';
      if (categoriasPorSeccion[seccion].has(categoriaId)) return true;

      const nombreCategoria = nombreCategoriaPorId.get(categoriaId) ?? '';
      const textoProducto = normalizarCategoria(
        `${nombreCategoria} ${p.nombre} ${p.marca ?? ''} ${p.descripcion ?? ''}`
      );
      return PALABRAS_SECCION[seccion].some((palabra) =>
        textoProducto.includes(normalizarCategoria(palabra))
      );
    },
    [categoriasPorSeccion, nombreCategoriaPorId]
  );

  const indiceBusqueda = useMemo(
    () =>
      productos.map((p) =>
        indexarProducto(p, nombreCategoriaPorId.get(p.categoria_id ?? '') ?? '')
      ),
    [productos, nombreCategoriaPorId]
  );

  // Puntaje de cada producto que coincide con lo buscado; null si no se está buscando.
  const puntajes = useMemo(() => {
    if (!busqueda.trim()) return null;
    const consulta = prepararConsulta(busqueda);
    const mapa = new Map<string, number>();
    for (const item of indiceBusqueda) {
      const puntaje = puntajeBusqueda(item, consulta);
      if (puntaje > 0) mapa.set(item.producto.id, puntaje);
    }
    return mapa;
  }, [busqueda, indiceBusqueda]);

  const productosFiltrados = useMemo(() => {
    return productos.filter((p) => {
      if (soloSucursal && !disponiblesMap?.[p.id]) return false;

      // La búsqueda recorre todo el catálogo, sin importar la sección elegida
      if (puntajes) return puntajes.has(p.id);

      if (categoriaSeleccionada !== 'todas' && !perteneceASeccion(p, categoriaSeleccionada)) {
        return false;
      }

      if (soloOfertas && !esProductoEnOferta(p)) return false;

      return true;
    });
  }, [
    productos,
    puntajes,
    categoriaSeleccionada,
    soloOfertas,
    soloSucursal,
    disponiblesMap,
    perteneceASeccion,
  ]);

  // Ordenar primero los disponibles en la sucursal activa y después los que mejor coinciden
  const productosOrdenados = useMemo(() => {
    return [...productosFiltrados].sort((a, b) => {
      const dispA = disponiblesMap?.[a.id] ? 1 : 0;
      const dispB = disponiblesMap?.[b.id] ? 1 : 0;
      return dispB - dispA || (puntajes?.get(b.id) ?? 0) - (puntajes?.get(a.id) ?? 0);
    });
  }, [productosFiltrados, disponiblesMap, puntajes]);

  const verOfertas = () => {
    elegirCirculo('todas', true);
    // El catálogo queda debajo del banner: llevamos al cliente hasta ahí
    catalogoRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const elegirCirculo = (seccion: SeccionCatalogo, ofertas = false) => {
    setCategoriaSeleccionada(seccion);
    setSoloOfertas(ofertas);
  };

  // El pedido va a la sucursal activa: filtrar por una también la elige.
  const elegirSucursal = (sucursalId: string | null) => {
    setSoloSucursal(sucursalId !== null);
    if (sucursalId && sucursalId !== sucursalActiva?.id) void selectSucursal(sucursalId);
  };

  const circulos: CirculoCategoria[] = [
    {
      id: 'todas',
      label: 'Todo',
      icono: LayoutGrid,
      activa: categoriaSeleccionada === 'todas' && !soloOfertas,
      onSelect: () => elegirCirculo('todas'),
    },
    {
      id: 'ofertas',
      label: 'Ofertas',
      icono: Tag,
      activa: soloOfertas,
      onSelect: () => elegirCirculo('todas', true),
    },
    ...SECCIONES_CATALOGO.flatMap(({ value, label }) =>
      value === 'todas'
        ? []
        : [
            {
              id: value,
              label,
              icono: ICONOS_SECCION[value],
              activa: categoriaSeleccionada === value && !soloOfertas,
              onSelect: () => elegirCirculo(value),
            },
          ]
    ),
  ];

  const productoCompartido = productoCompartidoId
    ? productos.find((p) => p.id === productoCompartidoId)
    : undefined;

  // Al buscar se ocultan el banner y las categorías para mostrar los resultados arriba
  const buscando = busqueda.trim().length > 0;
  const circuloActivo = circulos.find((circulo) => circulo.activa);
  const tituloCatalogo = buscando
    ? 'Resultados'
    : circuloActivo && circuloActivo.id !== 'todas'
    ? circuloActivo.label
    : 'Catálogo';

  return (
    <main className="mx-auto max-w-7xl px-4 pb-10 md:px-6 md:pb-16 md:pt-6">
      {productoCompartido && (
        <ProductDetailModal
          producto={productoCompartido}
          nombreCategoria={
            nombreCategoriaPorId.get(productoCompartido.categoria_id ?? '') ?? 'Sin rubro'
          }
          nombreSucursal={sucursalActiva?.nombre ?? 'la sucursal'}
          onClose={onCerrarCompartido}
        />
      )}
      {productoCompartidoId && !loadingCatalogo && !productoCompartido && (
        <div
          role="status"
          className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-900 md:mb-4 md:mt-0"
        >
          <p>El producto que te compartieron ya no está disponible.</p>
          <button
            type="button"
            onClick={onCerrarCompartido}
            className="min-h-11 shrink-0 cursor-pointer px-1 font-bold underline"
          >
            Cerrar
          </button>
        </div>
      )}
      <div className="py-3 md:hidden">
        <BuscadorProductos valor={busqueda} onBuscar={onBuscar} />
      </div>

      {!buscando && (
        <>
          <PromoCarousel productosOferta={productosOferta} onVerOfertas={verOfertas} />
          <div className="space-y-7 py-7 md:space-y-12 md:py-10">
            <Beneficios />
            <VideosRedes />
            <CategoryCircles circulos={circulos} />
          </div>
        </>
      )}

      <section ref={catalogoRef} className="scroll-mt-28 space-y-4 md:scroll-mt-40 md:space-y-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center justify-between gap-4">
              <h1 className="text-base font-bold text-[#17243b] md:text-2xl">{tituloCatalogo}</h1>
              {!buscando && circuloActivo?.id !== 'todas' && (
                <button
                  type="button"
                  onClick={() => elegirCirculo('todas')}
                  className="min-h-11 shrink-0 cursor-pointer rounded-lg px-1 text-[#0F52BA] hover:underline"
                >
                  <span className="text-sm font-semibold md:text-base">Ver todo</span>
                </button>
              )}
            </div>
            {sucursales.length > 1 && (
              <FiltroSucursal
                sucursales={sucursales}
                elegidaId={soloSucursal ? (sucursalActiva?.id ?? null) : null}
                onElegir={elegirSucursal}
              />
            )}
          </div>

          <SucursalElegida />

          {loadingCatalogo || loadingSucursal || (soloSucursal && !disponiblesMap) ? (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white p-4 sm:h-80"
                />
              ))}
            </div>
          ) : productosOrdenados.length === 0 ? (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
              <p className="text-base font-semibold text-slate-700">
                No encontramos productos con esos filtros.
              </p>
              <button
                type="button"
                onClick={() => {
                  onBuscar('');
                  setCategoriaSeleccionada('todas');
                  setSoloOfertas(false);
                  setSoloSucursal(false);
                }}
                className="min-h-11 cursor-pointer rounded-xl bg-[#0F52BA] px-4 py-2 text-sm font-bold text-white shadow-sm"
              >
                Limpiar filtros
              </button>
            </div>
          ) : (
            <section className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 lg:grid-cols-4">
              {productosOrdenados.map((prod) => (
                <ProductCard
                  key={prod.id}
                  producto={prod}
                  disponibleEnSucursal={Boolean(disponiblesMap?.[prod.id])}
                  nombreSucursal={sucursalActiva?.nombre ?? 'la sucursal'}
                  nombreCategoria={
                    nombreCategoriaPorId.get(prod.categoria_id ?? '') ?? 'Sin rubro'
                  }
                />
              ))}
            </section>
          )}
      </section>
    </main>
  );
}



