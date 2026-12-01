import { useEffect, useState } from 'react';
import type { SubmitEvent } from 'react';
import { supabase } from '../utils/supabase';
import { errorMessage } from '../lib/errors';
import type { Customer } from '../lib/types/Customer';
import FormCustomer from './FormCustomer';
import { btnDanger, btnPrimary, btnSecondary, input } from './styles';
import Pagination from './Pagination';
import { TableSorting, type TableSortingApi } from './GenericTable';

const PER_PAGE = 10;
const SORTABLE_COLUMNS = [
  { label: 'ID', column: 'customer_id' },
  { label: 'Nome', column: 'first_name' },
  { label: 'E-mail', column: 'email' },
  { label: 'Loja', column: 'store_id' },
  { label: 'Endereço', column: 'address_id' },
  { label: 'Ativo', column: 'activebool' },
  { label: 'Criado em', column: 'create_date' },
];

/** Tabela customer: todos veem; só o admin insere, edita e exclui (a RLS garante no banco). */
export default function Customers({ admin }: { admin: boolean }) {
  return (
    <TableSorting defaultColumn="customer_id">
      {(sorting) => <CustomersTable admin={admin} sorting={sorting} />}
    </TableSorting>
  );
}

function CustomersTable({ admin, sorting }: { admin: boolean; sorting: TableSortingApi }) {
  const [lines, setLines] = useState<Customer[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const { sort, orders } = sorting;
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState(''); // busca aplicada
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Customer | 'novo' | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);

    // filtros primeiro, depois ordenação e paginação
    let query = supabase.from('customer').select('*', { count: 'exact' });
    if (term) {
      const t = term.replace(/[%*,()]/g, ' ').trim();
      query = query.or(`first_name.ilike.*${t}*,last_name.ilike.*${t}*,email.ilike.*${t}*`);
    }
    const stableColumns = sort.column === 'first_name'
      ? ['last_name', 'customer_id']
      : ['customer_id'];
    for (const order of orders(stableColumns)) {
      query = query.order(order.column, {
        ascending: order.ascending,
        nullsFirst: false,
      });
    }
    query = query.range(page * PER_PAGE, (page + 1) * PER_PAGE - 1);

    query.then(({ data, error, count }) => {
      if (!active) return;
      if (error) {
        setError(errorMessage(error));
      } else {
        setLines((data ?? []) as Customer[]);
        setTotal(count ?? 0);
        setError(null);
      }
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [page, term, reload, sort, orders]);

  function onSubmitSearch(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setPage(0);
    setTerm(search.trim());
  }

  async function onDelete(c: Customer) {
    if (!window.confirm(`Excluir o cliente #${c.customer_id} (${c.first_name} ${c.last_name})?`)) return;
    setError(null);
    // .select() permite detectar o DELETE negado pela RLS (0 linhas), que não gera erro.
    const { data, error } = await supabase.from('customer').delete().eq('customer_id', c.customer_id).select();
    if (error) {
      setError(
        error.code === '23503'
          ? 'Este cliente possui aluguéis ou pagamentos e não pode ser excluído. Teste com um cliente recém-criado.'
          : errorMessage(error),
      );
    } else if (!data || data.length === 0) {
      setError('Nada foi excluído (sem permissão ou registro inexistente).');
    } else {
      setReload((n) => n + 1);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <form className="flex gap-2" onSubmit={onSubmitSearch}>
          <input
            className={`${input} w-64`}
            placeholder="Buscar por nome ou e-mail"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button type="submit" className={btnSecondary}>Buscar</button>
        </form>
        {admin && (
          <button className={btnPrimary} onClick={() => setEditing('novo')}>
            Novo cliente
          </button>
        )}
      </div>

      {!admin && (
        <p className="rounded-md bg-slate-100 px-3 py-2 text-sm text-slate-600">
          Perfil somente leitura: apenas administradores podem inserir, editar ou excluir clientes.
        </p>
      )}
      {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}

      <div className="overflow-x-auto rounded-md border border-slate-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-slate-100 text-slate-600">
            <tr>
              {SORTABLE_COLUMNS.map(({ label, column }) =>
                sorting.header(label, column, () => setPage(0)),
              )}
              {admin && <th className="px-3 py-2 font-semibold">Ações</th>}
            </tr>
          </thead>
          <tbody className={loading ? 'opacity-50' : ''}>
            {lines.map((c) => (
              <tr key={c.customer_id} className="border-t border-slate-100">
                <td className="px-3 py-2">{c.customer_id}</td>
                <td className="px-3 py-2 whitespace-nowrap">{c.first_name} {c.last_name}</td>
                <td className="px-3 py-2">{c.email ?? '—'}</td>
                <td className="px-3 py-2">{c.store_id}</td>
                <td className="px-3 py-2">{c.address_id}</td>
                <td className="px-3 py-2">{c.activebool ? 'sim' : 'não'}</td>
                <td className="px-3 py-2 whitespace-nowrap">{c.create_date}</td>
                {admin && (
                  <td className="px-3 py-2">
                    <div className="flex gap-2">
                      <button className={btnSecondary} onClick={() => setEditing(c)}>Editar</button>
                      <button className={btnDanger} onClick={() => void onDelete(c)}>Excluir</button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
            {!loading && lines.length === 0 && (
              <tr>
                <td colSpan={admin ? 8 : 7} className="px-3 py-6 text-center text-slate-500">
                  Nenhum cliente encontrado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Pagination page={page} total={total} perPage={PER_PAGE} onPageChange={setPage} />

      {editing && (
        <FormCustomer
          customer={editing === 'novo' ? null : editing}
          onCancel={() => setEditing(null)}
          onSave={() => {
            setEditing(null);
            setReload((n) => n + 1);
          }}
        />
      )}
    </div>
  );
}
