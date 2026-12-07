-- SpeedMais Estoque: armazenamento completo do estado do sistema em uma linha JSONB.
-- Execute no SQL Editor do projeto Supabase axnmcwdkfapmetempzql.

create table if not exists public.speedmais_app_state (
  id text primary key,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.speedmais_app_state enable row level security;

grant select, insert, update on public.speedmais_app_state to anon, authenticated;

drop policy if exists "speedmais_app_state_read" on public.speedmais_app_state;
create policy "speedmais_app_state_read"
  on public.speedmais_app_state for select
  to anon, authenticated
  using (true);

drop policy if exists "speedmais_app_state_insert" on public.speedmais_app_state;
create policy "speedmais_app_state_insert"
  on public.speedmais_app_state for insert
  to anon, authenticated
  with check (true);

drop policy if exists "speedmais_app_state_update" on public.speedmais_app_state;
create policy "speedmais_app_state_update"
  on public.speedmais_app_state for update
  to anon, authenticated
  using (true)
  with check (true);

-- Adiciona a tabela ao Realtime se ainda não estiver publicada.
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'speedmais_app_state'
  ) then
    alter publication supabase_realtime add table public.speedmais_app_state;
  end if;
end $$;
