import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { supabase } from "../utils/supabase";
import type { TableConfig } from "../lib/tables";
import { errorMessage } from "../lib/errors";
import Pagination from "./Pagination";

const PER_PAGE = 15;
type Line = Record<string, unknown>;
type SortDirection = "asc" | "desc";
interface TableSort {
  column: string;
  direction: SortDirection;
}

export interface TableSortingApi {
  sort: TableSort;
  onSort: (column: string) => void;
  orders: (stableColumns: string[]) => { column: string; ascending: boolean }[];
  header: (label: string, column: string, afterSort?: () => void) => ReactNode;
}

/** Compartilha estado, cabeçalhos e ordenação entre tabelas padrão e customizadas. */
export function TableSorting({
  defaultColumn,
  children,
}: {
  defaultColumn: string;
  children: (sorting: TableSortingApi) => ReactNode;
}) {
  const [sort, setSort] = useState<TableSort>({
    column: defaultColumn,
    direction: "asc",
  });

  function onSort(column: string) {
    setSort((current) => ({
      column,
      direction:
        current.column === column && current.direction === "asc"
          ? "desc"
          : "asc",
    }));
  }

  function orders(stableColumns: string[]) {
    const result = sort.column
      ? [{ column: sort.column, ascending: sort.direction === "asc" }]
      : [];

    for (const column of stableColumns) {
      if (column !== sort.column) result.push({ column, ascending: true });
    }

    return result;
  }

  function header(label: string, column: string, afterSort?: () => void) {
    const active = sort.column === column;

    return (
      <th
        key={column}
        scope="col"
        aria-sort={
          active
            ? sort.direction === "asc"
              ? "ascending"
              : "descending"
            : undefined
        }
        className="px-3 py-2 font-semibold"
      >
        <button
          type="button"
          className="inline-flex items-center gap-1 whitespace-nowrap hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-700"
          onClick={() => {
            onSort(column);
            afterSort?.();
          }}
          aria-label={`Ordenar por ${label}${active ? (sort.direction === "asc" ? ", ordem crescente" : ", ordem decrescente") : ""}`}
        >
          {label}
          <span aria-hidden="true">
            {active ? (sort.direction === "asc" ? "↑" : "↓") : "↕"}
          </span>
        </button>
      </th>
    );
  }

  return <>{children({ sort, onSort, orders, header })}</>;
}

function formatar(valor: unknown): string {
  if (valor === null || valor === undefined) return "—";
  if (typeof valor === "boolean") return valor ? "sim" : "não";
  if (typeof valor === "object") return JSON.stringify(valor);
  return String(valor);
}

/** Visualização somente leitura de qualquer tabela da lista TABELAS. */
export default function GenericTable({ config }: { config: TableConfig }) {
  return (
    <TableSorting defaultColumn={config.order[0] ?? ""}>
      {(sorting) => <GenericTableContent config={config} sorting={sorting} />}
    </TableSorting>
  );
}

function GenericTableContent({
  config,
  sorting,
}: {
  config: TableConfig;
  sorting: TableSortingApi;
}) {
  const [page, setPage] = useState(0);
  const { sort, orders } = sorting;
  const [lines, setLines] = useState<Line[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    setLoading(true);

    let query = supabase
      .from(config.name)
      .select(config.columns ?? "*", { count: "exact" });
    for (const order of orders(config.order)) {
      query = query.order(order.column, {
        ascending: order.ascending,
        nullsFirst: false,
      });
    }

    query
      .range(page * PER_PAGE, (page + 1) * PER_PAGE - 1)
      .then(({ data, error, count }) => {
        if (!ativo) return;
        if (error) {
          setError(errorMessage(error));
        } else {
          setLines((data ?? []) as unknown as Line[]);
          setTotal(count ?? 0);
          setError(null);
        }
        setLoading(false);
      });

    return () => {
      ativo = false;
    };
  }, [config, page, sort, orders]);

  const columns = Object.keys(lines[0] ?? {});

  return (
    <div className="flex flex-col gap-3">
      {error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="overflow-x-auto rounded-md border border-slate-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-slate-100 text-slate-600">
            <tr>
              {columns.map((c) => sorting.header(c, c, () => setPage(0)))}
            </tr>
          </thead>
          <tbody className={loading ? "opacity-50" : ""}>
            {lines.map((line, i) => (
              <tr key={i} className="border-t border-slate-100">
                {columns.map((c) => (
                  <td
                    key={c}
                    className="max-w-xs truncate px-3 py-2"
                    title={formatar(line[c])}
                  >
                    {formatar(line[c])}
                  </td>
                ))}
              </tr>
            ))}
            {!loading && lines.length === 0 && (
              <tr>
                <td className="px-3 py-6 text-center text-slate-500">
                  Nenhum registro.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Pagination
        page={page}
        total={total}
        perPage={PER_PAGE}
        onPageChange={setPage}
      />
    </div>
  );
}
