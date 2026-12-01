import { btnSecondary } from './styles';

interface Props {
  page: number; // base 0
  total: number;
  perPage: number;
  onPageChange: (page: number) => void;
}

export default function Pagination({ page, total, perPage, onPageChange }: Props) {
  const paginas = Math.max(1, Math.ceil(total / perPage));
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
      <span>
        {total} registro(s) - Página {page + 1} de {paginas}
      </span>
      <div className="flex gap-2">
        <button className={btnSecondary} disabled={page === 0} onClick={() => onPageChange(page - 1)}>
          Anterior
        </button>
        <button className={btnSecondary} disabled={page + 1 >= paginas} onClick={() => onPageChange(page + 1)}>
          Próxima
        </button>
      </div>
    </div>
  );
}
