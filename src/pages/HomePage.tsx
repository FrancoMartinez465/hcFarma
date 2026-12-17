import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, LayoutGrid, ChevronDown, Check } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useSucursal } from '../context/SucursalContext';
import { PromoCarousel } from '../components/PromoCarousel';
import { ProductCard } from '../components/ProductCard';
import type { Categoria, ProductoPublico } from '../types/database';

interface DisponibilidadMapa {
  [productoId: string]: boolean;
}

const SECCIONES_CATALOGO = [
  { value: 'todas', label: 'Todas las secciones' },
  { value: 'dermocosmetica', label: 'Dermocosmética' },
  { value: 'bijouterie', label: 'Bijouterie' },
  { value: 'perfumeria', label: 'Perfumería' },
] as const;
type SeccionCatalogo = (typeof SECCIONES_CATALOGO)[number]['value'];
type FiltroSeccion = Exclude<SeccionCatalogo, 'todas'>;

const DEMO_SECCION_POR_PRODUCTO_ID: Record<string, FiltroSeccion> = {
  'demo-solar': 'dermocosmetica',
  'demo-serum': 'dermocosmetica',
  'demo-crema': 'dermocosmetica',
  'demo-aros': 'bijouterie',
  'demo-perfume': 'perfumeria',
};

function crearImagenDemo(nombre: string, color: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="0 0 640 640"><rect width="640" height="640" fill="#f3f7fd"/><rect x="150" y="95" width="340" height="450" rx="38" fill="${color}"/><rect x="175" y="125" width="290" height="70" rx="18" fill="#ffffff"/><text x="320" y="170" text-anchor="middle" font-family="Arial,sans-serif" font-size="32" font-weight="700" fill="#0f52ba">HC FARMA</text><circle cx="320" cy="320" r="95" fill="#ffffff" fill-opacity=".92"/><path d="M285 320h70m-35-35v70" stroke="${color}" stroke-width="16" stroke-linecap="round"/><text x="320" y="475" text-anchor="middle" font-family="Arial,sans-serif" font-size="22" font-weight="700" fill="#17243b">${nombre}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const PRODUCTOS_DEMO: ProductoPublico[] = [
  {
    id: 'demo-solar',
    codigo: 'DEMO-001',
    nombre: 'Protector solar FPS 50 · DEMO',
    marca: 'HC Farma DEMO',
    descripcion: 'Producto ficticio para probar el carrusel.',
    categoria_id: null,
    precio: 28500,
    precio_oferta: 22900,
    imagen_url: crearImagenDemo('PROTECTOR SOLAR', '#7a9e1d'),
    requiere_receta: false,
    activo: true,
    updated_at: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'demo-serum',
    codigo: 'DEMO-002',
    nombre: 'Serum facial vitamina C · DEMO',
    marca: 'HC Farma DEMO',
    descripcion: 'Producto ficticio para probar las ofertas.',
    categoria_id: null,
    precio: 32000,
    precio_oferta: 25900,
    imagen_url: crearImagenDemo('SERUM FACIAL', '#e5a56a'),
    requiere_receta: false,
    activo: true,
    updated_at: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'demo-crema',
    codigo: 'DEMO-003',
    nombre: 'Crema hidratante facial · DEMO',
    marca: 'HC Farma DEMO',
    descripcion: 'Artículo ficticio con precio de ejemplo.',
    categoria_id: null,
    precio: 21000,
    precio_oferta: 17900,
    imagen_url: crearImagenDemo('CREMA FACIAL', '#82b9b0'),
    requiere_receta: false,
    activo: true,
    updated_at: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'demo-aros',
    codigo: 'DEMO-004',
    nombre: 'Aros acero quirúrgico · DEMO',
    marca: 'HC Farma DEMO',
    descripcion: 'Ejemplo ficticio de la sección Bijouterie.',
    categoria_id: null,
    precio: 8500,
    precio_oferta: 6500,
    imagen_url: crearImagenDemo('BIJOUTERIE', '#b58abf'),
    requiere_receta: false,
    activo: true,
    updated_at: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'demo-perfume',
    codigo: 'DEMO-005',
    nombre: 'Fragancia floral 50 ml · DEMO',
    marca: 'HC Farma DEMO',
    descripcion: 'Producto ficticio para probar Perfumería.',
    categoria_id: null,
    precio: 24000,
    precio_oferta: null,
    imagen_url: crearImagenDemo('PERFUMERÍA', '#d77f91'),
    requiere_receta: false,
    activo: true,
    updated_at: '2026-01-01T00:00:00.000Z',
  },
];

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

  const productosCatalogo = useMemo(
    () => (import.meta.env.DEV ? [...productos, ...PRODUCTOS_DEMO] : productos),
    [productos]
  );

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
    () => productosCatalogo.filter(esProductoEnOferta),
    [productosCatalogo]
  );

  const categoriasPorSeccion = useMemo(() => {
    const coincidencias: Record<FiltroSeccion, Set<string>> = {
      dermocosmetica: new Set<string>(),
      bijouterie: new Set<string>(),
      perfumeria: new Set<string>(),
    };

    for (const categoria of categorias) {
      const identidad = normalizarCategoria(`${categoria.slug} ${categoria.nombre}`);
      if (identidad.includes('dermocosmetica')) {
        coincidencias.dermocosmetica.add(categoria.id);
      }
      if (identidad.includes('bijouterie')) {
        coincidencias.bijouterie.add(categoria.id);
      }
      if (identidad.includes('perfumeria')) {
        coincidencias.perfumeria.add(categoria.id);
      }
    }

    return coincidencias;
  }, [categorias]);

  const productosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();

    return productosCatalogo.filter((p) => {
      if (
        categoriaSeleccionada !== 'todas' &&
        (p.id.startsWith('demo-')
          ? DEMO_SECCION_POR_PRODUCTO_ID[p.id] !== categoriaSeleccionada
          : !categoriasPorSeccion[categoriaSeleccionada].has(p.categoria_id ?? ''))
      ) {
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
  }, [productosCatalogo, busqueda, categoriaSeleccionada, soloOfertas, categoriasPorSeccion]);

  // Ordenar primero los disponibles en la sucursal activa
  const productosOrdenados = useMemo(() => {
    return [...productosFiltrados].sort((a, b) => {
      const dispA = disponiblesMap[a.id] ? 1 : 0;
      const dispB = disponiblesMap[b.id] ? 1 : 0;
      return dispB - dispA;
    });
  }, [productosFiltrados, disponiblesMap]);

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-7 sm:px-6 sm:py-10">
      <PromoCarousel
        productosOferta={productosOferta}
        onVerOfertas={() => setSoloOfertas(true)}
      />

      <section className="space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-[#17243b] sm:text-4xl">
                Catálogo de Productos
              </h1>
              <p className="mt-2 text-base leading-relaxed text-slate-600">
                {sucursalActiva
                  ? `Disponibilidad para ${sucursalActiva.nombre}. Pedí por WhatsApp sin pago online.`
                  : 'Seleccioná una sucursal para ver disponibilidad.'}
              </p>
            </div>
            {soloOfertas && (
              <button
                type="button"
                onClick={() => setSoloOfertas(false)}
                className="w-fit rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base font-semibold text-[#0F52BA] transition hover:bg-[#eaf2ff]"
              >
                Ver catálogo completo
              </button>
            )}
          </div>

          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por nombre, marca o código..."
                className="h-[50px] w-full rounded-xl border border-slate-300 bg-white py-0 pl-11 pr-4 text-base text-[#17243b] placeholder:text-slate-500 shadow-xs focus:border-[#0F52BA] focus:outline-none"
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
              className="group relative w-full md:max-w-xs"
            >
              <summary
                aria-haspopup="menu"
                aria-expanded={menuSeccionesAbierto}
                className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-left shadow-xs transition hover:border-[#9bbbe8] md:h-[50px] [&::-webkit-details-marker]:hidden"
              >
                <LayoutGrid className="h-5 w-5 shrink-0 text-[#0F52BA]" />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-medium text-slate-500 md:hidden">
                    Sección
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
                  aria-label="Elegir sección"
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
            <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-76 animate-pulse rounded-2xl border border-slate-200 bg-white p-4"
                />
              ))}
            </div>
          ) : productosOrdenados.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-3">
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
                className="rounded-xl bg-[#0F52BA] px-4 py-2 text-sm font-bold text-white cursor-pointer"
              >
                Limpiar filtros
              </button>
            </div>
          ) : (
            <section className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {productosOrdenados.map((prod) => (
                <ProductCard
                  key={prod.id}
                  producto={prod}
                  disponibleEnSucursal={Boolean(disponiblesMap[prod.id])}
                  esDemostracion={prod.id.startsWith('demo-')}
                  nombreSucursal={sucursalActiva?.nombre ?? 'la sucursal'}
                />
              ))}
            </section>
          )}
      </section>
    </main>
  );
}