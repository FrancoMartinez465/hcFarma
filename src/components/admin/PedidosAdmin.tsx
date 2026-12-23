import { Fragment, useCallback, useEffect, useState } from 'react';
import {
  Bike,
  ChevronDown,
  ClipboardList,
  Phone,
  RefreshCw,
  Search,
  Store,
  Users,
} from 'lucide-react';
import {
  buscarPedidos,
  cargarUsuariosConPedidos,
  type FiltrosPedidos,
  type PedidoAdmin,
  type Periodo,
  type UsuarioConPedidos,
} from '../../lib/pedidosAdmin';
import { CLASE_BOTON_SECUNDARIO, CLASE_INPUT, CLASE_TARJETA } from '../../lib/adminEstilos';
import { mensajeErrorEnEspanol } from '../../lib/errorMessages';
import { nombreCortoSucursal } from '../../lib/sucursales';
import { normalizarTexto } from '../../lib/texto';
import { formatearPesos } from '../../lib/whatsapp';
import type { Sucursal } from '../../types/database';

const FILTROS_INICIALES: FiltrosPedidos = {
  texto: '',
  sucursalId: '',
  periodo: 'todo',
  usuarioId: null,
};

function formatearFecha(fecha: string): string {
  return new Date(fecha).toLocaleString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function TarjetaPedido({ pedido, sucursal }: { pedido: PedidoAdmin; sucursal: string }) {
  const [abierto, setAbierto] = useState(false);
  const esEnvio = pedido.tipo_entrega.toLowerCase() === 'envio';
  const unidades = pedido.items.reduce((total, item) => total + item.cantidad, 0);
  const IconoEntrega = esEnvio ? Bike : Store;

  return (
    <li className={`overflow-hidden ${CLASE_TARJETA}`}>
      <button
        type="button"
        onClick={() => setAbierto((actual) => !actual)}
        aria-expanded={abierto}
        className="flex w-full cursor-pointer items-center gap-3 p-4 text-left transition hover:bg-[#f8fbff] sm:gap-4 sm:px-5"
      >
        <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#eaf2ff] text-[#0F52BA] sm:flex">
          <IconoEntrega className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="truncate text-base font-bold text-[#17243b]">
              {pedido.cliente_nombre || 'Sin nombre'}
            </span>
            <span className="rounded-full bg-[#eef5df] px-2.5 py-0.5 text-xs font-semibold text-[#4D680B] first-letter:uppercase">
              {pedido.estado}
            </span>
          </span>
          <span className="mt-1 block text-sm text-slate-500">
            #{pedido.id.slice(0, 8)} · {formatearFecha(pedido.created_at)}
          </span>
          <span className="mt-0.5 block text-sm text-slate-600">
            {sucursal} · {esEnvio ? 'Envío a domicilio' : 'Retiro'} · {unidades}{' '}
            {unidades === 1 ? 'unidad' : 'unidades'}
          </span>
        </span>
        <span className="shrink-0 text-base font-extrabold text-[#17243b]">
          {formatearPesos(pedido.total_estimado)}
        </span>
        <ChevronDown
          className={`h-5 w-5 shrink-0 text-slate-400 transition ${abierto ? 'rotate-180' : ''}`}
        />
      </button>

      {abierto && (
        <div className="grid gap-5 border-t border-slate-200 bg-slate-50 p-4 sm:p-5 md:grid-cols-2">
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="font-semibold text-slate-500">Teléfono</dt>
              <dd className="mt-0.5 text-base text-[#17243b]">
                {pedido.cliente_telefono ? (
                  <a
                    href={`tel:${pedido.cliente_telefono.replace(/[^\d+]/g, '')}`}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#0F52BA] hover:underline"
                  >
                    <Phone className="h-4 w-4" />
                    {pedido.cliente_telefono}
                  </a>
                ) : (
                  'No informado'
                )}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-500">Entrega</dt>
              <dd className="mt-0.5 text-base text-[#17243b]">
                {esEnvio
                  ? pedido.direccion_envio || 'Dirección no informada'
                  : `Retira en ${sucursal}`}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-500">Notas</dt>
              <dd className="mt-0.5 whitespace-pre-line text-base text-[#17243b]">
                {pedido.notas?.trim() || 'Sin notas'}
              </dd>
            </div>
          </dl>
          <div>
            <p className="text-sm font-semibold text-slate-500">Productos</p>
            <ul className="mt-1.5 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white px-4">
              {pedido.items.map((item) => (
                <li key={item.id} className="flex justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0">
                    <span className="font-bold">{item.cantidad} ×</span> {item.nombre_producto}
                  </span>
                  <span className="shrink-0 font-semibold">
                    {formatearPesos(item.precio_unitario * item.cantidad)}
                  </span>
                </li>
              ))}
              <li className="flex justify-between gap-3 py-3 text-base font-extrabold text-[#17243b]">
                <span>Total estimado</span>
                <span>{formatearPesos(pedido.total_estimado)}</span>
              </li>
            </ul>
          </div>
        </div>
      )}
    </li>
  );
}

/** Pedidos de un solo cliente, dentro de su fila en la tabla de usuarios. */
function PedidosDeUsuario({
  usuarioId,
  nombreSucursal,
}: {
  usuarioId: string;
  nombreSucursal: (id: string) => string;
}) {
  const [pedidos, setPedidos] = useState<PedidoAdmin[] | null>(null);
  const [total, setTotal] = useState(0);
  const [desde, setDesde] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    buscarPedidos({ ...FILTROS_INICIALES, usuarioId }, desde)
      .then((resultado) => {
        if (!vigente) return;
        setPedidos((actuales) =>
          desde === 0 ? resultado.pedidos : [...(actuales ?? []), ...resultado.pedidos]
        );
        setTotal(resultado.total);
      })
      .catch((err) => {
        if (vigente) setError(mensajeErrorEnEspanol(err, 'No se pudieron cargar los pedidos.'));
      });
    return () => {
      vigente = false;
    };
  }, [usuarioId, desde]);

  if (error) {
    return (
      <p role="alert" className="text-sm font-semibold text-red-700">
        {error}
      </p>
    );
  }
  if (!pedidos) return <p className="text-sm text-slate-500">Cargando pedidos…</p>;
  if (pedidos.length === 0) {
    return <p className="text-sm text-slate-500">Este usuario todavía no hizo pedidos.</p>;
  }

  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {pedidos.map((pedido) => (
          <TarjetaPedido
            key={pedido.id}
            pedido={pedido}
            sucursal={nombreSucursal(pedido.sucursal_id)}
          />
        ))}
      </ul>
      {pedidos.length < total && (
        <button
          type="button"
          onClick={() => setDesde(pedidos.length)}
          className={`${CLASE_BOTON_SECUNDARIO} w-full`}
        >
          <span className="text-sm font-semibold">
            Ver más ({pedidos.length} de {total})
          </span>
        </button>
      )}
    </div>
  );
}

/** Tabla de usuarios con sus pedidos y listado general de pedidos. */
export function PedidosAdmin({ sucursales }: { sucursales: Sucursal[] }) {
  const [vista, setVista] = useState<'usuarios' | 'pedidos'>('usuarios');
  const [filtros, setFiltros] = useState(FILTROS_INICIALES);
  const [textoBuscado, setTextoBuscado] = useState('');
  const [recarga, setRecarga] = useState(0);
  const [pedidos, setPedidos] = useState<PedidoAdmin[]>([]);
  const [total, setTotal] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [errorPedidos, setErrorPedidos] = useState<string | null>(null);
  const [usuarios, setUsuarios] = useState<UsuarioConPedidos[] | null>(null);
  const [errorUsuarios, setErrorUsuarios] = useState<string | null>(null);
  const [filtroUsuarios, setFiltroUsuarios] = useState('');
  const [usuarioAbiertoId, setUsuarioAbiertoId] = useState<string | null>(null);

  const cambiarFiltros = useCallback((cambios: Partial<FiltrosPedidos>) => {
    setCargando(true);
    setFiltros((actuales) => ({ ...actuales, ...cambios }));
  }, []);

  // Se espera a que termine de escribir antes de buscar.
  useEffect(() => {
    if (textoBuscado === filtros.texto) return;
    const espera = window.setTimeout(() => cambiarFiltros({ texto: textoBuscado }), 350);
    return () => window.clearTimeout(espera);
  }, [textoBuscado, filtros.texto, cambiarFiltros]);

  useEffect(() => {
    let vigente = true;
    buscarPedidos(filtros, 0)
      .then((resultado) => {
        if (!vigente) return;
        setPedidos(resultado.pedidos);
        setTotal(resultado.total);
        setErrorPedidos(null);
      })
      .catch((err) => {
        if (!vigente) return;
        setPedidos([]);
        setTotal(0);
        setErrorPedidos(mensajeErrorEnEspanol(err, 'No se pudieron cargar los pedidos.'));
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });
    return () => {
      vigente = false;
    };
  }, [filtros, recarga]);

  useEffect(() => {
    let vigente = true;
    cargarUsuariosConPedidos()
      .then((lista) => {
        if (!vigente) return;
        setUsuarios(lista);
        setErrorUsuarios(null);
      })
      .catch((err) => {
        if (vigente) {
          setErrorUsuarios(mensajeErrorEnEspanol(err, 'No se pudieron cargar los usuarios.'));
        }
      });
    return () => {
      vigente = false;
    };
  }, [recarga]);

  const cargarMas = async () => {
    const filtrosPedidos = filtros;
    setCargandoMas(true);
    try {
      const resultado = await buscarPedidos(filtrosPedidos, pedidos.length);
      setPedidos((actuales) => {
        const conocidos = new Set(actuales.map((pedido) => pedido.id));
        return [...actuales, ...resultado.pedidos.filter((pedido) => !conocidos.has(pedido.id))];
      });
      setTotal(resultado.total);
    } catch (err) {
      setErrorPedidos(mensajeErrorEnEspanol(err, 'No se pudieron cargar más pedidos.'));
    } finally {
      setCargandoMas(false);
    }
  };

  const nombreSucursal = (id: string) => {
    const sucursal = sucursales.find((s) => s.id === id);
    return sucursal ? nombreCortoSucursal(sucursal.nombre, sucursal.slug) : 'Otra sucursal';
  };

  const hayFiltros =
    Boolean(filtros.texto || filtros.sucursalId) || filtros.periodo !== 'todo';
  const buscado = normalizarTexto(filtroUsuarios);
  const digitosBuscados = filtroUsuarios.replace(/\D/g, '');
  const usuariosVisibles = (usuarios ?? []).filter(
    (u) =>
      normalizarTexto(u.nombre).includes(buscado) ||
      (digitosBuscados !== '' && (u.telefono ?? '').replace(/\D/g, '').includes(digitosBuscados))
  );

  const limpiarFiltros = () => {
    setTextoBuscado('');
    cambiarFiltros(FILTROS_INICIALES);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2 sm:gap-3">
        <div role="group" aria-label="Qué ver" className="flex min-w-0 rounded-xl bg-[#e6ebf3] p-1">
          {(
            [
              ['usuarios', 'Usuarios', Users],
              ['pedidos', 'Todos los pedidos', ClipboardList],
            ] as const
          ).map(([id, nombre, Icono]) => (
            <button
              key={id}
              type="button"
              aria-pressed={vista === id}
              onClick={() => setVista(id)}
              className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-2.5 transition sm:px-4 ${
                vista === id ? 'bg-white text-[#0F52BA] shadow-sm' : 'text-slate-600'
              }`}
            >
              <Icono className="hidden h-4 w-4 shrink-0 sm:block" />
              <span className="text-sm font-bold">{nombre}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            setCargando(true);
            setRecarga((n) => n + 1);
          }}
          aria-label="Actualizar"
          className={`${CLASE_BOTON_SECUNDARIO} shrink-0`}
        >
          <RefreshCw className={`h-4 w-4 ${cargando ? 'animate-spin' : ''}`} />
          <span className="hidden text-sm font-semibold sm:inline">Actualizar</span>
        </button>
      </div>

      {vista === 'pedidos' ? (
        <>
          <div
            className={`grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_240px_220px] ${CLASE_TARJETA}`}
          >
            <div className="relative sm:col-span-2 lg:col-span-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                aria-label="Buscar pedidos"
                value={textoBuscado}
                onChange={(e) => setTextoBuscado(e.target.value)}
                placeholder="Cliente, teléfono o n.º de pedido"
                className={`${CLASE_INPUT} pl-11`}
              />
            </div>
            <select
              aria-label="Sucursal"
              value={filtros.sucursalId}
              onChange={(e) => cambiarFiltros({ sucursalId: e.target.value })}
              className={CLASE_INPUT}
            >
              <option value="">Todas las sucursales</option>
              {sucursales.map((s) => (
                <option key={s.id} value={s.id}>
                  {nombreCortoSucursal(s.nombre, s.slug)}
                </option>
              ))}
            </select>
            <select
              aria-label="Período"
              value={filtros.periodo}
              onChange={(e) => cambiarFiltros({ periodo: e.target.value as Periodo })}
              className={CLASE_INPUT}
            >
              <option value="todo">Todas las fechas</option>
              <option value="hoy">Hoy</option>
              <option value="7dias">Últimos 7 días</option>
              <option value="30dias">Últimos 30 días</option>
            </select>
          </div>

          <div className="flex min-h-9 flex-wrap items-center gap-3">
            <p role="status" className="text-sm font-semibold text-slate-600">
              {cargando ? 'Cargando pedidos…' : `${total} ${total === 1 ? 'pedido' : 'pedidos'}`}
            </p>
            {hayFiltros && (
              <button
                type="button"
                onClick={limpiarFiltros}
                className="cursor-pointer text-[#0F52BA] hover:underline"
              >
                <span className="text-sm font-semibold">Limpiar filtros</span>
              </button>
            )}
          </div>

          {errorPedidos && (
            <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm font-semibold text-red-700">
              {errorPedidos}
            </p>
          )}

          {!cargando && !errorPedidos && pedidos.length === 0 ? (
            <div className={`px-5 py-14 text-center ${CLASE_TARJETA}`}>
              <ClipboardList className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 text-base font-bold text-[#17243b]">
                {hayFiltros ? 'No hay pedidos con esos filtros' : 'Todavía no hay pedidos'}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {hayFiltros
                  ? 'Probá con otra búsqueda o limpiá los filtros.'
                  : 'Cuando un cliente envíe una solicitud, va a aparecer acá.'}
              </p>
            </div>
          ) : (
            <ul className={`space-y-3 transition ${cargando ? 'opacity-50' : ''}`}>
              {pedidos.map((pedido) => (
                <TarjetaPedido
                  key={pedido.id}
                  pedido={pedido}
                  sucursal={nombreSucursal(pedido.sucursal_id)}
                />
              ))}
            </ul>
          )}

          {!cargando && pedidos.length < total && (
            <button
              type="button"
              onClick={cargarMas}
              disabled={cargandoMas}
              className={`${CLASE_BOTON_SECUNDARIO} w-full`}
            >
              <span className="text-sm font-semibold">
                {cargandoMas ? 'Cargando…' : `Ver más (${pedidos.length} de ${total})`}
              </span>
            </button>
          )}
        </>
      ) : (
        <div className={`p-4 sm:p-5 ${CLASE_TARJETA}`}>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              aria-label="Buscar usuarios"
              value={filtroUsuarios}
              onChange={(e) => setFiltroUsuarios(e.target.value)}
              placeholder="Nombre o teléfono"
              className={`${CLASE_INPUT} pl-11`}
            />
          </div>
          {errorUsuarios ? (
            <p role="alert" className="mt-4 rounded-xl bg-red-50 p-4 text-sm font-semibold text-red-700">
              {errorUsuarios}
            </p>
          ) : (
            <p className="mt-4 text-sm font-semibold text-slate-600">
              {usuarios === null
                ? 'Cargando usuarios…'
                : `${usuariosVisibles.length} ${usuariosVisibles.length === 1 ? 'usuario' : 'usuarios'}`}
            </p>
          )}
          {usuariosVisibles.length > 0 && (
            <table className="mt-3 w-full text-left">
              <thead className="border-b border-slate-200 text-sm text-slate-500">
                <tr>
                  <th className="py-2.5 pr-3 font-semibold">Usuario</th>
                  <th className="hidden min-w-44 px-3 py-2.5 font-semibold md:table-cell">Teléfono</th>
                  <th className="hidden min-w-40 px-3 py-2.5 font-semibold md:table-cell">
                    Último pedido
                  </th>
                  <th className="w-20 px-3 py-2.5 text-center font-semibold">Pedidos</th>
                  <th className="w-8">
                    <span className="sr-only">Abrir</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {usuariosVisibles.map((usuario) => {
                  const abierto = usuarioAbiertoId === usuario.userId;
                  const alternar = () => setUsuarioAbiertoId(abierto ? null : usuario.userId);
                  return (
                    <Fragment key={usuario.userId}>
                      <tr
                        onClick={alternar}
                        className={`cursor-pointer border-b border-slate-100 transition ${
                          abierto ? 'bg-[#eaf2ff]' : 'hover:bg-[#f8fbff]'
                        }`}
                      >
                        <td className="w-full max-w-0 py-3 pr-3">
                          <button
                            type="button"
                            aria-expanded={abierto}
                            aria-label={`Ver pedidos de ${usuario.nombre}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              alternar();
                            }}
                            className="flex w-full min-w-0 cursor-pointer items-center gap-3 text-left"
                          >
                            <span
                              aria-hidden="true"
                              className="ml-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#dce9fc] text-base font-bold uppercase text-[#0F52BA]"
                            >
                              {usuario.nombre.charAt(0)}
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate text-base font-bold text-[#17243b]">
                                {usuario.nombre}
                              </span>
                              <span className="block truncate text-sm text-slate-500 md:hidden">
                                {usuario.telefono ?? 'Sin teléfono'}
                              </span>
                            </span>
                          </button>
                        </td>
                        <td className="hidden whitespace-nowrap px-3 text-[15px] text-slate-600 md:table-cell">
                          {usuario.telefono ?? 'Sin teléfono'}
                        </td>
                        <td className="hidden whitespace-nowrap px-3 text-[15px] text-slate-600 md:table-cell">
                          {usuario.ultimoPedido
                            ? new Date(usuario.ultimoPedido).toLocaleDateString('es-AR')
                            : '–'}
                        </td>
                        <td className="px-3 text-center">
                          <span
                            className={`inline-flex min-w-8 justify-center rounded-full px-2.5 py-1 text-sm font-bold ${
                              usuario.cantidadPedidos > 0
                                ? 'bg-[#0F52BA] text-white'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {usuario.cantidadPedidos}
                          </span>
                        </td>
                        <td>
                          <ChevronDown
                            className={`h-5 w-5 text-slate-400 transition ${abierto ? 'rotate-180' : ''}`}
                          />
                        </td>
                      </tr>
                      {abierto && (
                        <tr>
                          <td colSpan={5} className="border-b border-slate-200 bg-[#f4f8ff] p-3 sm:p-5">
                            <PedidosDeUsuario
                              key={recarga}
                              usuarioId={usuario.userId}
                              nombreSucursal={nombreSucursal}
                            />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
