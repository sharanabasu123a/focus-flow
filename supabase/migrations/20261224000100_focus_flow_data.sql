create table if not exists public.focus_flow_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.focus_flow_data enable row level security;

drop policy if exists "Users can read their own Focus Flow data" on public.focus_flow_data;
create policy "Users can read their own Focus Flow data"
  on public.focus_flow_data for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own Focus Flow data" on public.focus_flow_data;
create policy "Users can create their own Focus Flow data"
  on public.focus_flow_data for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own Focus Flow data" on public.focus_flow_data;
create policy "Users can update their own Focus Flow data"
  on public.focus_flow_data for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on table public.focus_flow_data from anon, authenticated;
grant select, insert, update on public.focus_flow_data to authenticated;
