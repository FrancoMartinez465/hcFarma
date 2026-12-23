// index.css hace que botones y campos hereden la fuente: el tamaño del texto de los
// botones va en un <span> interno.
export const CLASE_TARJETA = 'rounded-2xl border border-slate-200 bg-white shadow-sm';

export const CLASE_INPUT =
  'min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-[#17243b] transition placeholder:text-slate-400 focus:border-[#0F52BA] focus:outline-none focus:ring-2 focus:ring-[#0F52BA]/15 disabled:bg-slate-50';

export const CLASE_BOTON_PRINCIPAL =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F52BA] px-5 text-white transition hover:bg-[#0C4296] disabled:cursor-not-allowed disabled:opacity-50';

export const CLASE_BOTON_SECUNDARIO =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-slate-700 transition hover:border-[#9dc0ee] hover:bg-[#f1f6fd] disabled:cursor-not-allowed disabled:opacity-50';

export const CLASE_BOTON_ICONO =
  'flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-slate-500 transition hover:bg-[#eaf2ff] hover:text-[#0F52BA] disabled:cursor-not-allowed disabled:opacity-50';
