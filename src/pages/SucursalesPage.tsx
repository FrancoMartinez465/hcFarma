import { ChevronDown, MapPin, Clock, MessageCircle, ExternalLink, CheckCircle2 } from 'lucide-react';
import { useSucursal } from '../context/SucursalContext';
import { estadoSucursalAhora } from '../lib/horarios';
import type { Sucursal } from '../types/database';

function ListaHorarios({ sucursal }: { sucursal: Sucursal }) {
  if (!sucursal.horarios_json || sucursal.horarios_json.length === 0) {
    return <p className="text-sm text-slate-600">{sucursal.horarios}</p>;
  }

  return (
    <ul className="space-y-1.5 text-sm text-slate-600">
      {sucursal.horarios_json.map((dia) => (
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
  );
}

export function SucursalesPage() {
  const { sucursales, sucursalActiva, selectSucursal, loading } = useSucursal();

  return (
    <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 md:space-y-8 md:px-6 md:py-12">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#17243b] md:text-4xl">
          Nuestras Sucursales en Córdoba
        </h1>
        <p className="mt-2 max-w-3xl text-sm md:text-base leading-relaxed text-slate-600">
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
                className={`flex flex-col justify-between rounded-2xl border bg-white p-4 shadow-sm transition md:p-6 ${
                  esActiva ? 'border-[#0F52BA] ring-2 ring-[#0F52BA]' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="space-y-4">
                  {esActiva && (
                    <p className="flex w-fit items-center gap-1.5 rounded-full bg-[#0F52BA] px-3 py-1 text-sm font-bold text-white">
                      <CheckCircle2 className="h-4 w-4" />
                      Tu sucursal
                    </p>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 md:flex-col md:items-start">
                    <h2 className="text-lg font-bold text-[#17243b] md:text-xl">{suc.nombre}</h2>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-xs md:px-3 md:py-1.5 md:text-sm font-bold ${
                        estado.abierta
                          ? 'bg-[#7A9E1D]/15 text-[#58750D]'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {estado.etiqueta}
                    </span>
                    <p className="flex w-full items-start gap-2 text-sm leading-relaxed text-slate-600 md:text-base">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0F52BA] md:mt-1" />
                      <span>{suc.direccion}</span>
                    </p>
                  </div>

                  {/* Horarios por día: plegados en celulares, siempre visibles en pantallas grandes */}
                  <details className="group rounded-lg bg-[#f6f8fb] md:hidden">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-sm [&::-webkit-details-marker]:hidden">
                      <Clock className="h-4 w-4 shrink-0 text-[#68891e]" />
                      <span className="min-w-0 flex-1 truncate text-slate-600">{estado.detalle}</span>
                      <span className="shrink-0 font-semibold text-[#0F52BA]">Horarios</span>
                      <ChevronDown className="h-4 w-4 shrink-0 text-[#0F52BA] transition-transform group-open:rotate-180" />
                    </summary>
                    <div className="px-3 pb-3 pt-1">
                      <ListaHorarios sucursal={suc} />
                    </div>
                  </details>
                  <div className="hidden space-y-2 rounded-xl bg-[#f6f8fb] p-4 md:block">
                    <div className="flex items-center gap-2 text-base font-bold text-slate-700">
                      <Clock className="h-4 w-4 text-[#68891e]" />
                      <span>Horarios de atención</span>
                    </div>
                    <ListaHorarios sucursal={suc} />
                  </div>
                </div>

                {/* Acciones */}
                <div className="mt-4 space-y-2 md:mt-6 md:space-y-3 md:border-t md:border-slate-100 md:pt-5">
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