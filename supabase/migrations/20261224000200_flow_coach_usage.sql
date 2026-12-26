create table if not exists public.flow_coach_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  window_start timestamptz not null,
  request_count integer not null default 0,
  token_count integer not null default 0,
  constraint flow_coach_usage_pkey primary key (user_id, window_start)
);

alter table public.flow_coach_usage enable row level security;

revoke all on table public.flow_coach_usage from anon, authenticated, public;

create or replace function public.consume_flow_coach_usage(
  p_user_id uuid,
  p_reserve_tokens integer
)
returns table(allowed boolean, retry_after_seconds integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window timestamptz := date_trunc('hour', now());
  v_requests integer;
  v_tokens integer;
begin
  insert into public.flow_coach_usage(user_id, window_start, request_count, token_count)
  values (p_user_id, v_window, 1, greatest(1, p_reserve_tokens))
  on conflict (user_id, window_start) do update
    set request_count = public.flow_coach_usage.request_count + 1,
        token_count = public.flow_coach_usage.token_count + greatest(1, p_reserve_tokens)
  where public.flow_coach_usage.request_count < 20
    and public.flow_coach_usage.token_count + greatest(1, p_reserve_tokens) <= 50000
  returning request_count, token_count into v_requests, v_tokens;

  if found then
    return query select true, 0;
  else
    return query select false,
      greatest(1, extract(epoch from (v_window + interval '1 hour' - now()))::integer);
  end;
end;
$$;

revoke all on function public.consume_flow_coach_usage(uuid, integer) from public, anon, authenticated;
grant execute on function public.consume_flow_coach_usage(uuid, integer) to service_role;
