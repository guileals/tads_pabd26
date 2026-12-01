# DVDRENTAL Frontend React + Backend Supabase

## Criando projeto com o Vite

```bash
npm create vite@latest
```

## Instalando Supabase, TailwindCSS e Sonner

```bash
npm i @supabase/supabase-js tailwindcss @tailwindcss/vite sonner
```

Abra o arquivo `vite.config.ts` e adicione o plugin do Tailwind:

```typescript
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
});
```

Adicione ao arquivo `index.css` e exclua o restante:

```css
@import "tailwindcss";
```

## Criando .env

Crie um arquivo `.env` na pasta `frontend` com as suas credenciais do Supabase:

```
VITE_SUPABASE_URL=[URL]
VITE_SUPABASE_ANON_KEY=[ANON_KEY]
```

## Restaurando o banco de dados diretamente no Supabase

Na aba `Project Overview` do seu projeto Supabase, clicar em `copy` e depois Direct Connection String. Configure o comando como descrito abaixo:

```bash
pg_restore --verbose --clean --no-acl --no-owner -d "postgresql://postgres:[SENHA]@[LINK]:5432/postgres" dvdrental.tar
```

Se for executar de dentro do Codespaces, precisa usar Session Pooler do Supabase (Connect -> Direct Connection String -> Session Pooler). Cole o link, edite sua senha e execute:

```bash
pg_restore \
  --verbose \
  --dbname="[LINK_SESSION_POOLER]" \
  --schema=public \
  --clean \
  --if-exists \
  --no-acl \
  --no-owner \
  --no-privileges \
  dvdrental.tar
```

O que cada flag faz:

`-d`: Especifica o banco de dados

`--no-owner`: Impede que o `pg_restore` tente atribuir as tabelas a um usuário local (como postgres superuser) que não existe com as mesmas permissões no Supabase.

`--no-acl`: Ignora comandos de GRANT e REVOKE originais do backup.

`--clean`: Remove objetos conflitantes antes de recriá-los (opcional em bancos novos, mas evita erros se você rodar o comando duas vezes).

`--verbose`: Exibe o progresso detalhado de cada tabela e dado inserido.

## Fazendo backup de um banco de dados

Para gerar um backup compatível com o `pg_restore`, você deve utilizar o comando **`pg_dump`** com a flag **`-F`** (formato) configurada para um formato não-texto — como **custom (`-Fc`)** ou **tar (`-Ft`)**, já que o formato SQL padrão (`-Fp`) exige o uso do `psql` em vez do `pg_restore`.

### Comando Recomendado (Formato Custom - `.dump`)

O formato *custom* (`-Fc`) é o mais utilizado porque já comprime o arquivo automaticamente e permite restaurações seletivas com o `pg_restore`:

```bash
pg_dump -h [HOST] -p 5432 -U [USUARIO] -Fc -f backup.dump [NOME_DO_BANCO]
```

Ou passando a URI de conexão diretamente:

```bash
pg_dump -Fc -f backup.dump "postgresql://[USUARIO]:[SENHA]@[HOST]:5432/[NOME_DO_BANCO]"
```

### Alternativa (Formato Tar - `.tar`)

Caso você queira exatamente um arquivo `.tar` (como o `dvdrental.tar` que você restaurou antes):

```bash
pg_dump -h [HOST] -p 5432 -U [USUARIO] -Ft -f backup.tar [NOME_DO_BANCO]
```

### Principais flags do `pg_dump`

| Flag | Significado | Observação |
| --- | --- | --- |
| **`-Fc`** | Formato *Custom* | Compactado e flexível (recomendado). |
| **`-Ft`** | Formato *Tar* | Sem compressão interna; compatível com `pg_restore`. |
| **`-f`** | Arquivo de saída (*file*) | Define o nome e caminho do arquivo gerado. |
| **`-v`** | Modo *Verbose* | Mostra o progresso detalhado no terminal durante a exportação. |
| **`-n public`** | Filtrar esquema (*schema*) | Muito útil ao fazer backup do **Supabase**, para exportar apenas suas tabelas do esquema `public` e ignorar esquemas internos (`auth`, `storage`, etc.). |

> **Dica para Supabase:** Se você estiver exportando um banco de dados hospedado no Supabase para restaurar depois, adicione `-n public` ao comando (`pg_dump -Fc -n public -f backup.dump "URI"`). Isso evita exportar estruturas internas da plataforma que costumam gerar erros de permissão na hora de restaurar.

---

## Controle de acesso no Supabase: RLS, `GRANT` e `REVOKE`

Este guia explica o controle de acesso configurado em [`setup.sql`](./setup.sql). A ideia central é separar duas perguntas:

1. **O papel tem permissão para executar a operação na tabela?** Isso é controlado por privilégios SQL, como `GRANT` e `REVOKE`.
2. **Quais linhas esse papel pode consultar ou alterar?** Isso é controlado por RLS (_Row-Level Security_).

As duas camadas precisam permitir a operação. Ter privilégio SQL sem uma política RLS permissiva não basta; uma política RLS também não concede, por si só, o privilégio SQL necessário.

### Regras configuradas

| Identidade no Supabase                            | Acesso às tabelas de `public`                                                  |
| ------------------------------------------------- | ------------------------------------------------------------------------------ |
| `anon`                                            | Sem acesso concedido pelo script                                               |
| `authenticated`, sem papel de admin               | Pode ler `film` e `actor`; não pode ler ou alterar as demais tabelas           |
| `authenticated` com `app_metadata.role = 'admin'` | Pode fazer `SELECT`, `INSERT`, `UPDATE` e `DELETE` nas tabelas base existentes |

O papel `admin` neste exemplo **não é um papel PostgreSQL separado**. O usuário continua conectado como `authenticated`; a política consulta uma informação confiável do JWT para distinguir administradores.

### 1. Privilégios SQL: `GRANT` e `REVOKE`

Privilégios SQL controlam quais operações um papel pode tentar executar em um objeto. Em uma tabela, os mais comuns são:

- `SELECT`: ler linhas;
- `INSERT`: inserir linhas;
- `UPDATE`: alterar linhas;
- `DELETE`: remover linhas.

O `setup.sql` primeiro remove privilégios existentes nas tabelas e sequences:

```sql
revoke all on all tables in schema public
  from public, anon, authenticated;

revoke all on all sequences in schema public
  from public, anon, authenticated;
```

Depois, concede ao papel `authenticated` os privilégios CRUD nas tabelas base encontradas em `public`:

```sql
grant select, insert, update, delete
  on table public.nome_da_tabela
  to authenticated;
```

Isso pode parecer amplo, mas não libera por si só os dados: a RLS abaixo restringe quais linhas os usuários comuns conseguem consultar ou alterar. O privilégio SQL abre a porta para a operação; as políticas determinam quais linhas podem passar por ela.

O script também concede `USAGE` no schema:

```sql
grant usage on schema public to authenticated;
```

Schemas são namespaces. `USAGE` permite que o papel encontre e referencie objetos do schema, mas **não** concede acesso às tabelas; os privilégios nas tabelas continuam sendo necessários.

#### O significado de `PUBLIC`

Em comandos de privilégios, `PUBLIC` é um grupo implícito que representa todos os papéis do banco. Não é o mesmo que o schema chamado `public`:

- `PUBLIC`: grupo de papéis;
- `public`: schema usado pelo projeto.

Revogar de `PUBLIC` evita que uma permissão concedida genericamente continue disponível por herança. Ainda assim, privilégios podem chegar a um usuário por outros papéis dos quais ele seja membro.

#### Acesso às sequences

Para permitir inserções que usam IDs automáticos, o script executa:

```sql
grant usage on all sequences in schema public to authenticated;
```

Privilégios de sequence são independentes da RLS. Assim, um usuário autenticado comum pode consumir valores de sequence, mesmo sem permissão para inserir a linha correspondente; isso pode criar lacunas nos IDs. A política RLS continua bloqueando o `INSERT`.

#### O que significa “permissão total” neste script

Para o admin, “total” significa as quatro operações concedidas — `SELECT`, `INSERT`, `UPDATE` e `DELETE` — nas tabelas base. O script **não** concede `TRUNCATE`, `REFERENCES`, `TRIGGER` nem permissões para criar, alterar ou remover objetos do banco. `TRUNCATE` merece atenção especial porque não é filtrado pela RLS.

### 2. RLS: controle por linha

RLS (_Row-Level Security_) permite definir quais linhas podem ser lidas ou modificadas. O script habilita RLS nas tabelas base já existentes no schema:

```sql
alter table public.nome_da_tabela enable row level security;
```

Com RLS habilitada, uma operação precisa ser autorizada por uma política aplicável. Se não existir política que permita a operação, o comportamento padrão é negar o acesso às linhas.

O script remove as políticas antigas das tabelas de `public` e recria as necessárias. Isso evita que uma política permissiva anterior continue liberando linhas.

#### Política dos administradores

Para cada tabela base, é criada uma política equivalente a:

```sql
create policy "admin: full access"
on public.nome_da_tabela
for all
to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));
```

- `FOR ALL` aplica a política a `SELECT`, `INSERT`, `UPDATE` e `DELETE`.
- `USING` determina quais linhas existentes podem ser lidas, atualizadas ou excluídas.
- `WITH CHECK` valida as linhas novas ou alteradas por `INSERT` e `UPDATE`.
- `TO authenticated` restringe a política a esse papel do Supabase.

A expressão precisa retornar `true` para permitir a operação. Para usuários comuns, `public.is_admin()` retorna `false`, então essa política não concede acesso.

#### Política de leitura para `film` e `actor`

Nas tabelas `film` e `actor`, o script também cria:

```sql
create policy "authenticated: read film and actor"
on public.film
for select
to authenticated
using (true);
```

A política equivalente é criada para `actor`. `USING (true)` permite que qualquer usuário autenticado leia todas as linhas daquela tabela. Ela não permite `INSERT`, `UPDATE` ou `DELETE`.

Por padrão, políticas RLS são **permissivas**: quando várias políticas se aplicam, basta uma delas permitir a operação. Portanto:

- usuário autenticado comum: pode ler `film` e `actor` pela política de leitura; a condição de admin não permite outras operações;
- admin: a condição `public.is_admin()` permite CRUD em todas as tabelas;
- tabela diferente de `film` e `actor`: usuário comum não tem política que permita a leitura, então a RLS nega as linhas.

### 3. Como o script identifica um admin

A função auxiliar consulta o claim `app_metadata` do JWT:

```sql
select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin';
```

O script remove a permissão de executar essa função de `PUBLIC` e `anon`, e concede execução a `authenticated`. O papel do usuário é guardado em `app_metadata`, que deve ser alterado por uma operação administrativa confiável, não pelo próprio usuário.

No final do script, o `UPDATE auth.users` promove o endereço indicado em `admin@exemplo.com`. Substitua esse valor pelo e-mail correto antes de executar. Depois da alteração, o admin precisa renovar a sessão — por exemplo, saindo e entrando novamente — para receber um JWT com os claims atualizados.

### 4. Limites importantes da RLS

- **A RLS não substitui `GRANT`/`REVOKE`.** O papel precisa do privilégio SQL correspondente antes que a política possa autorizar linhas.
- **Proprietários de tabelas normalmente ignoram RLS.** Superusuários e papéis com `BYPASSRLS` também podem ignorá-la. Por isso, testar no SQL Editor com uma conexão privilegiada não equivale a testar como usuário da aplicação.
- **Não use uma chave `service_role` no frontend.** Ela foi criada para uso confiável no servidor e pode ignorar as proteções RLS.
- **Operações de tabela inteira, como `TRUNCATE`, não são filtradas por RLS.** O script não concede esse privilégio ao papel `authenticated`.
- **Views não recebem acesso neste script.** A revogação inicial inclui objetos de tabela do schema, mas as concessões e políticas são aplicadas às tabelas listadas em `pg_tables`, não às views.
- **Tabelas criadas depois da execução não são configuradas automaticamente.** Será necessário reaplicar o script ou configurar privilégios, RLS e políticas para elas.

### 5. Como conferir a configuração

Listar as tabelas base e verificar se RLS está habilitada:

```sql
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
order by tablename;
```

Inspecionar as políticas instaladas:

```sql
select schemaname, tablename, policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public'
order by tablename, policyname;
```

Para validar o comportamento da aplicação, faça testes autenticando-se como usuário comum e como admin. Uma consulta executada por um proprietário de tabela ou por uma conexão privilegiada pode apresentar resultados diferentes por não estar sujeita às mesmas políticas.

## Referências

- [PostgreSQL: Row Security Policies](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)
- [PostgreSQL: Privileges](https://www.postgresql.org/docs/current/ddl-priv.html)
- [PostgreSQL: `GRANT`](https://www.postgresql.org/docs/current/sql-grant.html)
- [PostgreSQL: `REVOKE`](https://www.postgresql.org/docs/current/sql-revoke.html)
- [PostgreSQL: `CREATE POLICY`](https://www.postgresql.org/docs/current/sql-createpolicy.html)
- [PostgreSQL: `ALTER TABLE`](https://www.postgresql.org/docs/current/sql-altertable.html)
