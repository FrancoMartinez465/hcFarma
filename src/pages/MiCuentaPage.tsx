import { useEffect, useState } from 'react';
import { Save, PackageCheck, UserCheck, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSucursal } from '../context/SucursalContext';
import { supabase } from '../lib/supabase';
import { formatearPesos } from '../lib/whatsapp';
import type { PedidoItemResumen, PedidoResumen } from '../types/database';

interface PedidoConItems extends PedidoResumen {
  items: PedidoItemResumen[];
}

export function MiCuentaPage() {
  const { user, perfil, refreshPerfil } = useAuth();
  const { sucursales, sucursalActiva } = useSucursal();

  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');
  const [sucursalId, setSucursalId] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [avisoGuardado, setAvisoGuardado] = useState<string | null>(null);
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);

  const [pedidos, setPedidos] = useState<PedidoConItems[]>([]);
  const [cargandoPedidos, setCargandoPedidos] = useState(true);

  useEffect(() => {
    setNombre(perfil?.nombre || user?.email?.split('@')[0] || '');
    setTelefono(perfil?.telefono || '');
    setDireccion(perfil?.direccion_habitual || '');
    setSucursalId(perfil?.sucursal_preferida_id || sucursalActiva?.id || '');
  }, [perfil, user, sucursalActiva]);

  useEffect(() => {
    let mounted = true;
    if (!user) return;

    async function cargarHistorial() {
      setCargandoPedidos(true);
      const { data: rowsPedidos } = await supabase
        .from('pedidos')
        .select('*')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false })
        .limit(20);

      if (!mounted) return;

      const listaPedidos = (rowsPedidos as PedidoResumen[] | null) ?? [];
      if (listaPedidos.length === 0) {
        setPedidos([]);
        setCargandoPedidos(false);
        return;
      }

      const ids = listaPedidos.map((p) => p.id);
      const { data: rowsItems } = await supabase
        .from('pedido_items')
        .select('*')
        .in('pedido_id', ids);

      if (!mounted) return;

      const itemsPorPedido = new Map<string, PedidoItemResumen[]>();
      for (const it of (rowsItems as PedidoItemResumen[] | null) ?? []) {
        const arr = itemsPorPedido.get(it.pedido_id) ?? [];
        arr.push(it);
        itemsPorPedido.set(it.pedido_id, arr);
      }

      setPedidos(
        listaPedidos.map((p) => ({
          ...p,
          items: itemsPorPedido.get(p.id) ?? [],
        }))
      );
      setCargandoPedidos(false);
    }

    cargarHistorial();
    return () => {
      mounted = false;
    };
  }, [user]);

  const handleGuardarPerfil = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setGuardando(true);
    setAvisoGuardado(null);
    setErrorGuardado(null);

    const { error } = await supabase.from('perfiles').upsert(
      {
        user_id: user.id,
        nombre: nombre.trim() || 'Cliente',
        telefono: telefono.trim() || null,
        direccion_habitual: direccion.trim() || null,
        sucursal_preferida_id: sucursalId || null,
      },
      { onConflict: 'user_id' }
    );

    setGuardando(false);
    if (!error) {
      await refreshPerfil();
      setAvisoGuardado('Datos guardados correctamente.');
      setTimeout(() => setAvisoGuardado(null), 2500);
    } else {
      setErrorGuardado('No se pudieron guardar los cambios. Intentá nuevamente.');
    }
  };

  if (!user) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12 text-center text-base text-slate-600">
        Iniciá sesión para ver tu perfil y tus solicitudes.
      </main>
    );
  }

  const nombreSucursalPorId = (id: string) =>
    sucursales.find((s) => s.id === id)?.nombre ?? 'Sucursal';

  return (
    <main className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 py-8 sm:px-6 sm:py-12 lg:grid-cols-12 lg:gap-8">
      <header className="lg:col-span-12">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eaf2ff] text-[#0F52BA]">
          <UserRound className="h-6 w-6" />
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-[#17243b] sm:text-4xl">
          Mi cuenta
        </h1>
        <p className="mt-2 text-base leading-relaxed text-slate-600">
          Actualizá tus datos y revisá las solicitudes que enviaste.
        </p>
      </header>

      {/* Perfil */}
      <section className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 lg:col-span-5">
        <div className="mb-6 flex items-center gap-3">
          <UserCheck className="h-5 w-5 text-[#0F52BA]" />
          <h2 className="text-xl font-extrabold text-[#17243b]">Mis datos</h2>
        </div>

        <form onSubmit={handleGuardarPerfil} className="space-y-5">
          <div>
            <label className="mb-1.5 block text-base font-semibold text-slate-700">
              Correo
            </label>
            <input
              type="email"
              disabled
              value={user.email ?? ''}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-600"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-base font-semibold text-slate-700">
              Nombre y apellido
            </label>
            <input
              type="text"
              required
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base focus:border-[#0F52BA] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-base font-semibold text-slate-700">
              Teléfono
            </label>
            <input
              type="tel"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              placeholder="351 555 1234"
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base focus:border-[#0F52BA] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-base font-semibold text-slate-700">
              Dirección habitual en Córdoba
            </label>
            <input
              type="text"
              value={direccion}
              onChange={(e) => setDireccion(e.target.value)}
              placeholder="Calle, número, barrio"
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base focus:border-[#0F52BA] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-base font-semibold text-slate-700">
              Sucursal preferida
            </label>
            <select
              value={sucursalId}
              onChange={(e) => setSucursalId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base focus:border-[#0F52BA] focus:outline-none"
            >
              {sucursales.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nombre}
                </option>
              ))}
            </select>
          </div>

          {avisoGuardado && (
            <p role="status" className="rounded-xl bg-[#eef5df] px-4 py-3 text-base font-semibold text-[#4e680b]">
              {avisoGuardado}
            </p>
          )}

          {errorGuardado && (
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-base font-semibold text-red-700">
              {errorGuardado}
            </p>
          )}

          <button
            type="submit"
            disabled={guardando}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0F52BA] px-4 py-3 text-base font-bold text-white transition hover:bg-[#0C4296] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {guardando ? 'Guardando...' : 'Guardar cambios'}
          </button>
        </form>
      </section>

      {/* Historial de solicitudes */}
      <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 lg:col-span-7">
        <div className="flex items-center gap-3">
          <PackageCheck className="h-5 w-5 text-[#7A9E1D]" />
          <h2 className="text-xl font-extrabold text-[#17243b]">
            Mis solicitudes por WhatsApp
          </h2>
        </div>

        {cargandoPedidos ? (
          <p className="text-base text-slate-500">Cargando historial...</p>
        ) : pedidos.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-6 text-center text-base text-slate-600">
            Todavía no enviaste solicitudes desde la web.
          </p>
        ) : (
          <div className="space-y-3">
            {pedidos.map((ped) => (
              <div key={ped.id} className="space-y-3 rounded-xl border border-slate-200 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-sm font-bold text-[#0F52BA]">
                      #{ped.id.slice(0, 8)}
                    </span>
                    <span className="mx-2 text-slate-300">•</span>
                    <span className="text-sm font-semibold text-slate-800">
                      {nombreSucursalPorId(ped.sucursal_id)}
                    </span>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-700">
                    {ped.estado}
                  </span>
                </div>

                <ul className="space-y-1.5 border-t border-slate-100 pt-3 text-base text-slate-600">
                  {ped.items.map((it) => (
                    <li key={it.id} className="flex justify-between">
                      <span>
                        {it.cantidad}x {it.nombre_producto}
                      </span>
                      <span className="font-medium">
                        {formatearPesos(it.precio_unitario * it.cantidad)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-sm">
                  <span className="text-slate-500">
                    {new Date(ped.created_at).toLocaleString('es-AR')}
                  </span>
                  <span className="text-sm font-extrabold text-[#0B132B]">
                    Total estimado: {formatearPesos(ped.total_estimado)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}