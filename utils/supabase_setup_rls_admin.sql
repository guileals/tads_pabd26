-- =====================================================================
--  DVD Rental no Supabase: segurança (RLS) e papéis
--  Execute no SQL Editor DEPOIS de restaurar o dvdrental no schema public.
--
--  Regras:
--    * visitante (anon): não acessa nada
--    * usuário logado (authenticated): SELECT nas tabelas liberadas
--    * admin (app_metadata.role = 'admin'): INSERT/UPDATE/DELETE só em customer
--  A tabela staff (senha e foto dos funcionários) NÃO é liberada para ninguém.
-- =====================================================================

-- 1. Função auxiliar: o usuário atual é admin?
--    app_metadata só pode ser alterado pelo servidor (SQL Editor / service role),
--    nunca pelo próprio usuário, ao contrário de user_metadata.
create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin';
$$;

revoke execute on function public.is_admin() from public, anon;
grant  execute on function public.is_admin() to authenticated;

-- 2. Liga a RLS em TODAS as tabelas do schema public (sem política = ninguém lê/escreve)
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end $$;

-- 3. Privilégios: fecha tudo e abre só o necessário (inclui as views do dvdrental)
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('grant select on public.%I to authenticated', t.tablename);
  end loop;
end $$;

-- grant select on
--   public.customer, public.actor, public.address, public.category, public.city,
--   public.country, public.film, public.film_actor, public.film_category,
--   public.inventory, public.language, public.payment, public.rental, public.store
-- to authenticated;

grant insert, update, delete on public.customer to authenticated;
grant usage, select on sequence public.customer_customer_id_seq to authenticated;

-- 4. Políticas de leitura (usuário logado) nas tabelas liberadas
do $$
declare t text;
begin
  foreach t in array array[
    'film','actor'
  ] loop
    execute format('drop policy if exists "leitura: autenticados" on public.%I', t);
    execute format(
      'create policy "leitura: autenticados" on public.%I for select to authenticated using (true)', t);
  end loop;
end $$;

-- 5. Políticas de escrita: somente admin, somente em customer
drop policy if exists "customer: admin insere"   on public.customer;
drop policy if exists "customer: admin atualiza" on public.customer;
drop policy if exists "customer: admin exclui"   on public.customer;

create policy "customer: admin insere" on public.customer
  for insert to authenticated with check ((select public.is_admin()));

create policy "customer: admin atualiza" on public.customer
  for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "customer: admin exclui" on public.customer
  for delete to authenticated using ((select public.is_admin()));

-- 6. Admin Full access
do $$
declare t text;
begin
  foreach t in array array[
    'customer','actor','address','category','city','country','film',
    'film_actor','film_category','inventory','language','payment','rental','store'
  ] loop
    execute format('drop policy if exists "Full Access: admin" on public.%I', t);
    execute format(
      'create policy "Full Access: admin" on public.%I for all to authenticated using ((select public.is_admin()))', t);
  end loop;
end $$;

-- 7. Manager
create or replace function public.is_manager()
returns boolean
language sql
stable
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'manager';
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'payment','rental'
  ] loop
    execute format('drop policy if exists "leitura: manager" on public.%I', t);
    execute format(
      'create policy "leitura: manager" on public.%I for select to authenticated using ((select public.is_manager()))', t);
  end loop;
end $$;

-- 8. Promover um usuário a admin (troque o e-mail e rode; depois o usuário deve sair e entrar de novo)
-- SUGESTÃO: deixar um script separado para isso
update auth.users
  set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
  where email = 'admin@exemplo.com';