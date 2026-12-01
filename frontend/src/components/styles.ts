// Classes Tailwind reutilizadas em vários componentes.
export const btn =
  'inline-flex items-center justify-center rounded-md border px-3 py-1.5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50';
export const btnPrimary = `${btn} border-indigo-700 bg-indigo-700 text-white enabled:hover:bg-indigo-800`;
export const btnSecondary = `${btn} border-slate-300 bg-white text-slate-700 enabled:hover:bg-slate-100`;
export const btnDanger = `${btn} border-red-300 bg-white text-red-700 enabled:hover:bg-red-50`;
export const input =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-200';
export const label = 'flex flex-col gap-1 text-sm font-medium text-slate-700';
