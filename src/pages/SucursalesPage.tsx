import { MapPin, Clock, MessageCircle, ExternalLink, CheckCircle2 } from 'lucide-react';
import { useSucursal } from '../context/SucursalContext';
import { estadoSucursalAhora } from '../lib/horarios';

export function SucursalesPage() {
  const { sucursales, sucursalActiva, selectSucursal, loading } = useSucursal();

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-12">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-[#17243b] sm:text-4xl">
          Nuestras Sucursales en Córdoba
        </h1>
        <p className="mt-2 max-w-3xl text-base leading-relaxed text-slate-600">
          Consultá direcciones, horarios de atención y elegí con qué local querés coordinar tu solicitud.
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {sucursales.map((suc) => {
            const estado = estadoSucursalAhora(suc.horarios_json);
            const esActiva = sucursalActiva?.id === suc.id;
            const wspLimpio = suc.whatsapp.replace(/\D/g, '');

            return (
              <article
                key={suc.id}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-sm transition sm:p-6 ${
                  esActiva ? 'border-[#0F52BA] ring-2 ring-[#0F52BA]/15' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-xl font-bold text-[#17243b]">{suc.nombre}</h2>
                      <p className="mt-2 flex items-start gap-2 text-base leading-relaxed text-slate-600">
                        <MapPin className="h-4 w-4 shrink-0 text-[#0F52BA] mt-0.5" />
                        <span>{suc.direccion}</span>
                      </p>
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-bold ${
                        estado.abierta
                          ? 'bg-[#7A9E1D]/15 text-[#58750D]'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {estado.etiqueta}
                    </span>
                  </div>

                  {/* Horarios por día */}
                  <div className="space-y-2 rounded-xl bg-[#f6f8fb] p-4">
                    <div className="flex items-center gap-2 text-base font-bold text-slate-700">
                      <Clock className="h-4 w-4 text-[#68891e]" />
                      <span>Horarios de atención</span>
                    </div>
                    {suc.horarios_json && suc.horarios_json.length > 0 ? (
                      <ul className="space-y-1.5 text-sm text-slate-600">
                        {suc.horarios_json.map((dia) => (
                          <li key={dia.day} className="flex justify-between gap-2">
                            <span className="font-medium text-slate-700">{dia.day}:</span>
                            <span>
                              {dia.ranges.length === 0
                                ? 'Cerrado'
                                : dia.ranges.map(([a, b]) => `${a} - ${b}`).join(' / ')}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-slate-600">{suc.horarios}</p>
                    )}
                  </div>
                </div>

                {/* Acciones */}
                <div className="mt-6 space-y-3 border-t border-slate-100 pt-5">
                  <button
                    type="button"
                    onClick={() => selectSucursal(suc.id)}
                    className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-base font-bold transition ${
                      esActiva
                        ? 'bg-[#5c791b] text-white'
                        : 'bg-[#0F52BA] text-white hover:bg-[#0C4296]'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {esActiva ? 'Sucursal seleccionada' : 'Usar esta sucursal'}
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    {suc.maps_link && (
                      <a
                        href={suc.maps_link}
                        target="_blank"
                        rel="noreferrer"
                        className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                      >
                        <ExternalLink className="h-4 w-4" />
                        Ver mapa
                      </a>
                    )}
                    <a
                      href={`https://wa.me/${wspLimpio}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
                    >
                      <MessageCircle className="h-4 w-4" />
                      WhatsApp
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}