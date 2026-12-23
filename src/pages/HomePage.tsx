import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  LayoutGrid,
  ChevronDown,
  Check,
  Droplets,
  HandHeart,
  Palette,
  SprayCan,
  Tag,
  type LucideIcon,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useSucursal } from '../context/SucursalContext';
import { PromoCarousel } from '../components/PromoCarousel';
import { CategoryCircles, type CirculoCategoria } from '../components/CategoryCircles';
import { MobileBenefits } from '../components/MobileBenefits';
import { ProductCard } from '../components/ProductCard';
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
  fragancia: SprayCan,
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

export function HomePage() {
  const { sucursalActiva, loading: loadingSucursal } = useSucursal();

  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [productos, setProductos] = useState<ProductoPublico[]>([]);
  const [disponiblesMap, setDisponiblesMap] = useState<DisponibilidadMapa>({});
  const [loadingCatalogo, setLoadingCatalogo] = useState(true);

  const [busqueda, setBusqueda] = useState('');
  const [categoriaSeleccionada, setCategoriaSeleccionada] =
    useState<SeccionCatalogo>('todas');
  const [soloOfertas, setSoloOfertas] = useState(false);
  const [menuSeccionesAbierto, setMenuSeccionesAbierto] = useState(false);
  const menuSeccionesRef = useRef<HTMLDetailsElement>(null);
  const catalogoRef = useRef<HTMLElement>(null);

  const seleccionarSeccion = (seccion: SeccionCatalogo) => {
    setCategoriaSeleccionada(seccion);
    if (menuSeccionesRef.current) menuSeccionesRef.current.open = false;
    setMenuSeccionesAbierto(false);
  };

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
        setDisponiblesMap(mapa);
      });

    return () => {
      mounted = false;
    };
  }, [sucursalActiva]);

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

  // Foto representativa de cada sección: la del primer producto que tenga imagen
  const imagenPorSeccion = useMemo(() => {
    const imagenes = new Map<SeccionCatalogo, string | null>();
    for (const { value } of SECCIONES_CATALOGO) {
      if (value === 'todas') continue;
      const conFoto = productos.find((p) => p.imagen_url && perteneceASeccion(p, value));
      imagenes.set(value, conFoto?.imagen_url ?? null);
    }
    return imagenes;
  }, [productos, perteneceASeccion]);

  const productosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();

    return productos.filter((p) => {
      if (categoriaSeleccionada !== 'todas' && !perteneceASeccion(p, categoriaSeleccionada)) {
        return false;
      }

      if (soloOfertas && !esProductoEnOferta(p)) return false;

      if (q) {
        const coincideNombre = p.nombre.toLowerCase().includes(q);
        const coincideMarca = (p.marca ?? '').toLowerCase().includes(q);
        const coincideCodigo = p.codigo.toLowerCase().includes(q);
        if (!coincideNombre && !coincideMarca && !coincideCodigo) return false;
      }

      return true;
    });
  }, [
    productos,
    busqueda,
    categoriaSeleccionada,
    soloOfertas,
    perteneceASeccion,
  ]);

  // Ordenar primero los disponibles en la sucursal activa
  const productosOrdenados = useMemo(() => {
    return [...productosFiltrados].sort((a, b) => {
      const dispA = disponiblesMap[a.id] ? 1 : 0;
      const dispB = disponiblesMap[b.id] ? 1 : 0;
      return dispB - dispA;
    });
  }, [productosFiltrados, disponiblesMap]);

  const verOfertas = () => {
    setSoloOfertas(true);
    // En celulares el catálogo queda debajo del banner: llevamos al cliente hasta ahí
    if (window.matchMedia('(max-width: 767px)').matches) {
      setCategoriaSeleccionada('todas');
      catalogoRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const elegirCirculo = (seccion: SeccionCatalogo, ofertas = false) => {
    setCategoriaSeleccionada(seccion);
    setSoloOfertas(ofertas);
  };

  const circulos: CirculoCategoria[] = [
    {
      id: 'todas',
      label: 'Todo',
      imagenUrl: null,
      icono: LayoutGrid,
      activa: categoriaSeleccionada === 'todas' && !soloOfertas,
      onSelect: () => elegirCirculo('todas'),
    },
    {
      id: 'ofertas',
      label: 'Ofertas',
      imagenUrl: null,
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
              imagenUrl: imagenPorSeccion.get(value) ?? null,
              icono: ICONOS_SECCION[value],
              activa: categoriaSeleccionada === value && !soloOfertas,
              onSelect: () => elegirCirculo(value),
            },
          ]
    ),
  ];

  // Al buscar desde el celular, los resultados quedan justo debajo del buscador
  const buscando = busqueda.trim().length > 0;
  const circuloActivo = circulos.find((circulo) => circulo.activa);
  const tituloMobile = buscando
    ? 'Resultados'
    : circuloActivo && circuloActivo.id !== 'todas'
    ? circuloActivo.label
    : 'Catálogo';

  return (
    <main className="mx-auto max-w-7xl bg-white px-4 pb-10 md:pb-9 md:space-y-9 md:bg-transparent md:px-6 md:py-9">
      <div className="relative py-3 md:hidden">
        <input
          type="search"
          value={busqueda}
          onChange={(e) => {
            // En celulares la búsqueda recorre todo el catálogo
            elegirCirculo('todas');
            setBusqueda(e.target.value);
          }}
          aria-label="Buscar productos"
          placeholder="¿Qué estás buscando?"
          className="h-12 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-4 pr-12 text-base text-[#17243b] shadow-sm placeholder:text-slate-500 focus:border-[#0F52BA] focus:outline-none"
        />
        <Search className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#17243b]" />
      </div>

      <div className={buscando ? 'hidden md:block' : undefined}>
        <PromoCarousel productosOferta={productosOferta} onVerOfertas={verOfertas} />
      </div>

      <div className={buscando ? 'hidden' : 'space-y-7 py-7 md:hidden'}>
        <MobileBenefits />
        <CategoryCircles circulos={circulos} />
      </div>

      <section
        ref={catalogoRef}
        className="scroll-mt-28 space-y-4 md:space-y-7 md:rounded-[28px] md:border md:border-[#d2e3fa] md:bg-gradient-to-b md:from-white md:to-[#f8fbff] md:p-6 md:shadow-[0_12px_34px_rgba(15,35,68,0.09)]"
      >
          <div className="flex items-center justify-between gap-3 md:items-end">
            <div>
              <h1 className="text-base font-bold text-[#17243b] md:text-4xl md:font-extrabold md:tracking-tight lg:text-5xl">
                <span className="md:hidden">{tituloMobile}</span>
                <span className="hidden md:inline">Catálogo de Productos</span>
              </h1>
              <p className="mt-2 hidden text-[17px] leading-relaxed text-slate-600 md:block">
                {sucursalActiva
                  ? `Disponibilidad para ${sucursalActiva.nombre}. Pedi por WhatsApp sin pago online.`
                  : 'Selecciona una sucursal para ver disponibilidad.'}
              </p>
              <div className="mt-3 hidden flex-wrap items-center gap-2 md:flex">
                <span className="rounded-full bg-[#eaf2ff] px-3 py-1 text-xs font-semibold text-[#0F52BA]">
                  Pedido por WhatsApp
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                  Maximo 2 unidades por producto
                </span>
              </div>
            </div>
            {soloOfertas && (
              <button
                type="button"
                onClick={() => setSoloOfertas(false)}
                className="min-h-11 w-fit shrink-0 rounded-xl text-sm font-semibold text-[#0F52BA] md:border md:border-[#bcd3f3] md:bg-white md:px-4 md:py-2.5 md:text-base md:shadow-sm transition hover:bg-[#eaf2ff]"
              >
                <span className="text-sm font-semibold md:hidden">Ver todo</span>
                <span className="hidden md:inline">Ver catálogo completo</span>
              </button>
            )}
          </div>

          <div className="hidden rounded-2xl border border-[#e1ebf8] bg-white/90 p-4 shadow-sm md:flex md:gap-3">
            <div className="relative mb-3 md:mb-0 md:flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por nombre, marca o codigo..."
                className="h-[50px] w-full rounded-2xl border border-[#c7d8ef] bg-white py-0 pl-11 pr-4 text-base text-[#17243b] placeholder:text-slate-500 shadow-sm transition focus:border-[#0F52BA] focus:ring-2 focus:ring-[#0F52BA]/15 focus:outline-none"
              />
            </div>

            <details
              ref={menuSeccionesRef}
              onToggle={(event) => setMenuSeccionesAbierto(event.currentTarget.open)}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && menuSeccionesRef.current) {
                  menuSeccionesRef.current.open = false;
                  setMenuSeccionesAbierto(false);
                }
              }}
              className="group relative w-full md:max-w-sm"
            >
              <summary
                aria-haspopup="menu"
                aria-expanded={menuSeccionesAbierto}
                className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-2xl border border-[#c7d8ef] bg-white px-4 py-2.5 text-left shadow-sm transition hover:border-[#8fb5eb] md:h-[50px] [&::-webkit-details-marker]:hidden"
              >
                <LayoutGrid className="h-5 w-5 shrink-0 text-[#0F52BA]" />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-medium text-slate-500 md:hidden">
                    Seccion
                  </span>
                  <span className="block truncate text-base font-semibold text-[#17243b]">
                    {SECCIONES_CATALOGO.find(
                      (seccion) => seccion.value === categoriaSeleccionada
                    )?.label}
                  </span>
                </span>
                <ChevronDown
                  className={`h-5 w-5 shrink-0 text-slate-500 transition-transform ${
                    menuSeccionesAbierto ? 'rotate-180' : ''
                  }`}
                />
              </summary>
              {menuSeccionesAbierto && (
                <div
                  role="menu"
                  aria-label="Elegir seccion"
                  className="absolute left-0 top-full z-30 mt-2 max-h-72 w-full overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-xl"
                >
                  {SECCIONES_CATALOGO.map((seccion) => {
                    const seleccionada = categoriaSeleccionada === seccion.value;
                    return (
                      <button
                        key={seccion.value}
                        type="button"
                        role="menuitemradio"
                        aria-checked={seleccionada}
                        onClick={() => seleccionarSeccion(seccion.value)}
                        className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-base font-medium transition ${
                          seleccionada
                            ? 'bg-[#eaf2ff] text-[#0F52BA]'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {seccion.label}
                        {seleccionada && <Check className="h-5 w-5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </details>
          </div>

          {loadingCatalogo || loadingSucursal ? (
            <div className="grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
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
                  setBusqueda('');
                  setCategoriaSeleccionada('todas');
                  setSoloOfertas(false);
                }}
                className="min-h-11 cursor-pointer rounded-xl bg-[#0F52BA] px-4 py-2 text-sm font-bold text-white shadow-sm"
              >
                Limpiar filtros
              </button>
            </div>
          ) : (
            <section className="grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-3">
              {productosOrdenados.map((prod) => (
                <ProductCard
                  key={prod.id}
                  producto={prod}
                  disponibleEnSucursal={Boolean(disponiblesMap[prod.id])}
                  nombreSucursal={sucursalActiva?.nombre ?? 'la sucursal'}
                  nombreCategoria={
                    nombreCategoriaPorId.get(prod.categoria_id ?? '') ?? 'Sin categoria'
                  }
                />
              ))}
            </section>
          )}
      </section>
    </main>
  );
}



