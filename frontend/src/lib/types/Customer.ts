/** Linha da tabela public.customer do dvdrental. */
export interface Customer {
  customer_id: number;
  store_id: number;
  first_name: string;
  last_name: string;
  email: string | null;
  address_id: number;
  activebool: boolean;
  create_date: string;
  last_update: string;
  active: number | null;
}

/** Dados editáveis do formulário (o resto o banco preenche). */
export type CustomerEditable = Pick<
  Customer,
  'store_id' | 'first_name' | 'last_name' | 'email' | 'address_id' | 'activebool' | 'active'
>;