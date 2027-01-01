import { useCallback, useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { AvatarResena } from '../components/AvatarResena';
import { Estrellas } from '../components/Estrellas';
import { FormularioResena } from '../components/FormularioResena';
import { PromoAmpliada } from '../components/PromoAmpliada';
import { useAuth } from '../context/AuthContext';
import { useSucursal } from '../context/SucursalContext';
import {
  CLASE_BOTON_PRINCIPAL,
  CLASE_BOTON_SECUNDARIO,
  CLASE_INPUT,
  CLASE_TARJETA,
} from '../lib/adminEstilos';
import { confirmar } from '../lib/confirmar';
import { mensajeErrorEnEspanol } from '../lib/errorMessages';
import {
  cargarMisResenas,
  cargarResenas,
  eliminarResena,
  formatearPromedio,
  ordenarResenas,
  ORDENES_RESENAS,
  promedioResenas,
  urlFotoResena,
  type OrdenResenas,
} from '../lib/resenas';
import { nombreCortoSucursal } from '../lib/sucursales';
import type { Resena } from '../types/database';

const POR_TANDA = 10;
const ESTRELLAS = [5, 4, 3, 2, 1];

function formatearFecha(fecha: string): string {
  return new Date(fecha).toLocaleDateString('es-AR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function ResenasPage({ onIrALogin }: { onIrALogin: () => void }) {
  const { user, isAdmin } = useAuth();
  const { sucursales, sucursalActiva } = useSucursal();

  const [resenas, setResenas] = useState<Resena[] | null>(null);
  const [mias, setMias] = useState<{ userId: string; ids: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const [orden, setOrden] = useState<OrdenResenas>('recientes');
  const [estrellas, setEstrellas] = useState<number | null>(null);
  const [filtroSucursal, setFiltroSucursal] = useState('');
  const [visibles, setVisibles] = useState(POR_TANDA);
  const [sucursalElegida, setSucursalElegida] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    cargarResenas()
      .then((lista) => {
        if (mounted) setResenas(lista);
      })
      .catch((err) => {
        if (mounted) setError(mensajeErrorEnEspanol(err, 'No se pudieron cargar las reseñas.'));
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Al cambiar, el formulario se arma de nuevo y descarta lo escrito.
  const [intento, setIntento] = useState(0);
  const [ampliada, setAmpliada] = useState<{ titulo: string; imagenes: string[] } | null>(null);
  const cerrarAmpliada = useCallback(() => setAmpliada(null), []);

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    let mounted = true;
    cargarMisResenas(userId)
      .then((ids) => {
        if (mounted) setMias({ userId, ids });
      })
      .catch((err) => {
        if (mounted) setError(mensajeErrorEnEspanol(err, 'No se pudieron cargar tus reseñas.'));
      });
    return () => {
      mounted = false;
    };
  }, [userId]);

  const misIds = mias && mias.userId === userId ? mias.ids : null;
  const sucursalResena = sucursalElegida ?? sucursalActiva?.id ?? '';
  const miResena =
    resenas?.find((r) => r.sucursal_id === sucursalResena && misIds?.includes(r.id)) ?? null;

  const deSucursal = useMemo(
    () => (resenas ?? []).filter((r) => !filtroSucursal || r.sucursal_id === filtroSucursal),
    [resenas, filtroSucursal]
  );
  const filtradas = useMemo(
    () => ordenarResenas(deSucursal, orden, estrellas),
    [deSucursal, orden, estrellas]
  );
  const promedio = promedioResenas(deSucursal);

  const nombreSucursal = (id: string) => {
    const sucursal = sucursales.find((s) => s.id === id);
    return sucursal ? nombreCortoSucursal(sucursal.nombre, sucursal.slug) : null;
  };

  const elegirEstrellas = (valor: number | null) => {
    setEstrellas(valor);
    setVisibles(POR_TANDA);
  };

  const handleGuardada = (guardada: Resena) => {
    setAviso(miResena ? 'Guardamos los cambios de tu reseña.' : '¡Gracias! Tu reseña ya está publicada.');
    setResenas((actuales) => [guardada, ...(actuales ?? []).filter((r) => r.id !== guardada.id)]);
    setMias((actuales) =>
      actuales && !actuales.ids.includes(guardada.id)
        ? { ...actuales, ids: [...actuales.ids, guardada.id] }
        : actuales
    );
  };

  const handleEliminar = async (resena: Resena) => {
    const confirmado = await confirmar({
      titulo: misIds?.includes(resena.id)
        ? '¿Eliminar tu reseña?'
        : `¿Eliminar la reseña de ${resena.nombre}?`,
      detalle: resena.fotos.length > 0
        ? 'Se borran el comentario y sus fotos. No se puede deshacer.'
        : 'No se puede deshacer.',
      accion: 'Eliminar',
    });
    if (!confirmado) return;
    setError(null);
    setAviso(null);
    try {
      await eliminarResena(resena);
      setResenas((actuales) => (actuales ?? []).filter((r) => r.id !== resena.id));
      setAviso('Reseña eliminada.');
    } catch (err) {
      setError(mensajeErrorEnEspanol(err, 'No se pudo eliminar la reseña.'));
    }
  };

  return (
    <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 md:space-y-8 md:px-6 md:py-12">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#17243b] md:text-4xl">
          Reseñas de clientes
        </h1>
        {deSucursal.length > 0 && (
          <p className="mt-2 flex flex-wrap items-center gap-2 text-slate-600">
            <span className="text-xl font-extrabold text-[#17243b]">
              {formatearPromedio(promedio)}
            </span>
            <Estrellas puntuacion={promedio} className="h-5 w-5" />
            <span className="text-sm md:text-base">
              {deSucursal.length} {deSucursal.length === 1 ? 'reseña' : 'reseñas'}
            </span>
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm font-semibold text-red-700">
          {error}
        </p>
      )}
      {aviso && (
        <p role="status" className="rounded-xl bg-[#eef5df] p-4 text-sm font-semibold text-[#4D680B]">
          {aviso}
        </p>
      )}

      <div className="grid grid-cols-1 items-start gap-5 md:gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="lg:order-2">
          {!user ? (
            <div className={`space-y-3 p-4 md:p-5 ${CLASE_TARJETA}`}>
              <h2 className="text-lg font-bold text-[#17243b]">Dejá tu reseña</h2>
              <p className="text-sm text-slate-600">
                Ingresá con tu cuenta para contar cómo fue tu experiencia.
              </p>
              <button type="button" onClick={onIrALogin} className={`${CLASE_BOTON_PRINCIPAL} w-full`}>
                <span className="font-bold">Ingresar</span>
              </button>
            </div>
          ) : (
            resenas &&
            misIds &&
            sucursalResena && (
              <FormularioResena
                key={`${sucursalResena}-${miResena?.id ?? 'nueva'}-${intento}`}
                sucursales={sucursales}
                sucursalId={sucursalResena}
                onSucursal={setSucursalElegida}
                existente={miResena}
                onGuardada={handleGuardada}
                onCancelar={() => setIntento((n) => n + 1)}
              />
            )
          )}
        </div>

        <section aria-label="Reseñas" className="min-w-0 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className="mb-1.5 block text-sm font-semibold text-slate-700">Ordenar por</span>
              <select
                value={orden}
                onChange={(e) => {
                  setOrden(e.target.value as OrdenResenas);
                  setVisibles(POR_TANDA);
                }}
                className={CLASE_INPUT}
              >
                {ORDENES_RESENAS.map(({ id, nombre }) => (
                  <option key={id} value={id}>
                    {nombre}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="mb-1.5 block text-sm font-semibold text-slate-700">Sucursal</span>
              <select
                value={filtroSucursal}
                onChange={(e) => {
                  setFiltroSucursal(e.target.value);
                  setVisibles(POR_TANDA);
                }}
                className={CLASE_INPUT}
              >
                <option value="">Todas</option>
                {sucursales.map(({ id }) => (
                  <option key={id} value={id}>
                    {nombreSucursal(id)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div
            role="group"
            aria-label="Filtrar por puntuación"
            className="-mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {[null, ...ESTRELLAS].map((valor) => {
              const elegida = valor === estrellas;
              const cantidad = deSucursal.filter((r) => r.puntuacion === valor).length;
              return (
                <button
                  key={valor ?? 'todas'}
                  type="button"
                  aria-pressed={elegida}
                  aria-label={
                    valor
                      ? `${valor} ${valor === 1 ? 'estrella' : 'estrellas'}, ${cantidad} ${cantidad === 1 ? 'reseña' : 'reseñas'}`
                      : 'Todas las puntuaciones'
                  }
                  onClick={() => elegirEstrellas(valor)}
                  className={`min-h-11 shrink-0 cursor-pointer rounded-full border px-4 transition md:min-h-10 ${
                    elegida
                      ? 'border-[#0F52BA] bg-[#0F52BA] text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:border-[#9dc0ee] hover:bg-[#f1f6fd]'
                  }`}
                >
                  <span className="text-sm font-semibold">
                    {valor ? `${valor} ★ (${cantidad})` : 'Todas'}
                  </span>
                </button>
              );
            })}
          </div>

          {resenas === null ? (
            !error && <p className="py-8 text-center text-sm text-slate-500">Cargando reseñas…</p>
          ) : filtradas.length === 0 ? (
            <p className={`px-5 py-10 text-center text-slate-600 ${CLASE_TARJETA}`}>
              {resenas.length === 0
                ? 'Todavía no hay reseñas. ¡Dejá la primera!'
                : 'No hay reseñas con esos filtros.'}
            </p>
          ) : (
            <ul className="space-y-3">
              {filtradas.slice(0, visibles).map((resena) => {
                const esMia = misIds?.includes(resena.id) ?? false;
                return (
                  <li key={resena.id} className={`p-4 md:p-5 ${CLASE_TARJETA}`}>
                    <div className="flex items-start gap-3">
                      <AvatarResena
                        key={resena.avatar}
                        nombre={resena.nombre}
                        avatar={resena.avatar}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="break-words font-bold text-[#17243b]">
                          {resena.nombre}
                          {esMia && (
                            <span className="ml-2 rounded-full bg-[#eaf2ff] px-2.5 py-0.5 text-xs font-semibold text-[#0F52BA]">
                              Tu reseña
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 text-sm text-slate-500">
                          {[formatearFecha(resena.created_at), nombreSucursal(resena.sucursal_id)]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>
                      {(esMia || isAdmin) && (
                        <button
                          type="button"
                          onClick={() => handleEliminar(resena)}
                          aria-label={`Eliminar la reseña de ${resena.nombre}`}
                          className="-mr-2 -mt-2 flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-2 text-red-700 transition hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                          <span className="text-sm font-semibold">Eliminar</span>
                        </button>
                      )}
                    </div>
                    <div className="mt-2">
                      <Estrellas puntuacion={resena.puntuacion} />
                    </div>
                    {resena.comentario && (
                      <p className="mt-2 whitespace-pre-line break-words leading-relaxed text-slate-700">
                        {resena.comentario}
                      </p>
                    )}
                    {resena.fotos.length > 0 && (
                      <ul className="mt-3 flex flex-wrap gap-2">
                        {resena.fotos.map((foto, indice) => (
                          <li key={foto}>
                            <button
                              type="button"
                              onClick={() =>
                                setAmpliada({
                                  titulo: `Foto de ${resena.nombre}`,
                                  // Primero la que tocó; las otras quedan debajo.
                                  imagenes: [foto, ...resena.fotos.filter((f) => f !== foto)].map(
                                    urlFotoResena
                                  ),
                                })
                              }
                              aria-label={`Ampliar foto ${indice + 1} de ${resena.nombre}`}
                              className="block h-20 w-20 cursor-pointer overflow-hidden rounded-xl border border-slate-200 md:h-24 md:w-24"
                            >
                              <img
                                src={urlFotoResena(foto)}
                                alt=""
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {filtradas.length > visibles && (
            <button
              type="button"
              onClick={() => setVisibles((n) => n + POR_TANDA)}
              className={`${CLASE_BOTON_SECUNDARIO} w-full`}
            >
              <span className="text-sm font-semibold">
                Ver más ({visibles} de {filtradas.length})
              </span>
            </button>
          )}
        </section>
      </div>
      {ampliada && <PromoAmpliada {...ampliada} onCerrar={cerrarAmpliada} />}
    </main>
  );
}
