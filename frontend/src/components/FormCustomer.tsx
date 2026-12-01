import { useState } from 'react';
import type { SubmitEvent } from 'react';
import { supabase } from '../utils/supabase';
import { errorMessage } from '../lib/errors';
import type { Customer, CustomerEditable } from '../lib/types/Customer';
import { btnPrimary, btnSecondary, input, label } from './styles';

interface Props {
  customer: Customer | null; // null = novo cliente
  onCancel: () => void;
  onSave: () => void;
}

export default function FormCustomer({ customer, onCancel, onSave }: Props) {
  const [firstName, setFirstName] = useState(customer?.first_name ?? '');
  const [lastName, setLastName] = useState(customer?.last_name ?? '');
  const [email, setEmail] = useState(customer?.email ?? '');
  const [store, setStore] = useState(String(customer?.store_id ?? 1));
  const [address, setAddress] = useState(customer ? String(customer.address_id) : '');
  const [active, setActive] = useState(customer?.activebool ?? true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const store_id = Number.parseInt(store, 10);
    const address_id = Number.parseInt(address, 10);
    if (Number.isNaN(store_id) || Number.isNaN(address_id)) {
      setError('Informe valores numéricos para loja e endereço.');
      return;
    }

    const customerEditable: CustomerEditable = {
      store_id,
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      email: email.trim() || null,
      address_id,
      activebool: active,
      active: active ? 1 : 0,
    };

    setSaving(true);
    if (customer) {
      // Com RLS, um UPDATE negado não gera erro: apenas 0 linhas afetadas. Por isso o .select().
      const { data, error } = await supabase
        .from('customer')
        .update(customerEditable)
        .eq('customer_id', customer.customer_id)
        .select();
      if (error) setError(errorMessage(error));
      else if (!data || data.length === 0) setError('Nada foi alterado (sem permissão ou registro inexistente).');
      else return onSave();
    } else {
      const { error } = await supabase.from('customer').insert(customerEditable);
      if (error) setError(errorMessage(error));
      else return onSave();
    }
    setSaving(false);
  }

  return (
    <div className="fixed inset-0 z-10 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={(e) => void save(e)}
        className="flex w-full max-w-lg flex-col gap-4 rounded-lg bg-white p-6 shadow-xl"
      >
        <h2 className="text-lg font-semibold text-slate-900">
          {customer ? `Editar cliente #${customer.customer_id}` : 'Novo cliente'}
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className={label}>
            Primeiro nome
            <input className={input} value={firstName} onChange={(e) => setFirstName(e.target.value)} required maxLength={45} />
          </label>
          <label className={label}>
            Sobrenome
            <input className={input} value={lastName} onChange={(e) => setLastName(e.target.value)} required maxLength={45} />
          </label>
        </div>

        <label className={label}>
          E-mail
          <input className={input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={50} />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className={label}>
            Loja (store_id)
            <input className={input} inputMode="numeric" value={store} onChange={(e) => setStore(e.target.value)} required />
          </label>
          <label className={label}>
            Endereço (address_id)
            <input className={input} inputMode="numeric" value={address} onChange={(e) => setAddress(e.target.value)} required />
          </label>
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" className="size-4 accent-indigo-700" checked={active} onChange={(e) => setActive(e.target.checked)} />
          Cliente ativo
        </label>

        {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}

        <div className="flex justify-end gap-2">
          <button type="button" className={btnSecondary} onClick={onCancel}>
            Cancelar
          </button>
          <button type="submit" className={btnPrimary} disabled={saving}>
            {saving ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </form>
    </div>
  );
}
