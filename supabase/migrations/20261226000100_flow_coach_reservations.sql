create table if not exists public.flow_coach_usage_daily (
  user_id uuid not null references auth.users (id) on delete cascade,
  window_start timestamptz not null,
  request_count integer not null default 0,
  token_count integer not null default 0,
  constraint flow_coach_usage_daily_pkey primary key (user_id, window_start),
  constraint flow_coach_usage_daily_nonnegative check (request_count >= 0 and token_count >= 0)
);

create table if not exists public.flow_coach_usage_reservations (
  reservation_id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  hour_start timestamptz not null,
  day_start timestamptz not null,
  reserved_tokens integer not null check (reserved_tokens > 0),
  actual_tokens integer,
  status text not null default 'reserved' check (status in ('reserved', 'settled')),
  created_at timestamptz not null default now(),
  settled_at timestamptz
);

create index if not exists flow_coach_usage_reservations_user_created_idx
  on public.flow_coach_usage_reservations(user_id, created_at);

alter table public.flow_coach_usage_daily enable row level security;
alter table public.flow_coach_usage_reservations enable row level security;
revoke all on table public.flow_coach_usage_daily from anon, authenticated, public;
revoke all on table public.flow_coach_usage_reservations from anon, authenticated, public;

create or replace function public.reserve_flow_coach_usage(
  p_user_id uuid,
  p_reservation_id uuid,
  p_reserve_tokens integer
)
returns table(allowed boolean, retry_after_seconds integer, reservation_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hour timestamptz := date_trunc('hour', now());
  v_day timestamptz := date_trunc('day', now());
  v_hour_requests integer := 0;
  v_hour_tokens integer := 0;
  v_day_requests integer := 0;
  v_day_tokens integer := 0;
  v_retry_seconds integer := 1;
begin
  if p_user_id is null or p_reservation_id is null
    or p_reserve_tokens is null or p_reserve_tokens < 1 or p_reserve_tokens > 20000 then
    return query select false, 1, null::uuid;
    return;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text, 0)
  );

  delete from public.flow_coach_usage_reservations r
  where r.user_id = p_user_id
    and r.created_at < now() - interval '2 days';

  if exists (
    select 1
    from public.flow_coach_usage_reservations r
    where r.reservation_id = p_reservation_id
  ) then
    return query select false, 1, null::uuid;
    return;
  end if;

  select u.request_count, u.token_count
  into v_hour_requests, v_hour_tokens
  from public.flow_coach_usage u
  where u.user_id = p_user_id and u.window_start = v_hour;

  select d.request_count, d.token_count
  into v_day_requests, v_day_tokens
  from public.flow_coach_usage_daily d
  where d.user_id = p_user_id and d.window_start = v_day;

  v_hour_requests := coalesce(v_hour_requests, 0);
  v_hour_tokens := coalesce(v_hour_tokens, 0);
  v_day_requests := coalesce(v_day_requests, 0);
  v_day_tokens := coalesce(v_day_tokens, 0);

  if v_hour_requests >= 20 or v_hour_tokens + p_reserve_tokens > 50000 then
    v_retry_seconds := greatest(1, ceil(extract(epoch from (v_hour + interval '1 hour' - now())))::integer);
    return query select false, v_retry_seconds, null::uuid;
    return;
  end if;

  if v_day_requests >= 100 or v_day_tokens + p_reserve_tokens > 200000 then
    v_retry_seconds := greatest(1, ceil(extract(epoch from (v_day + interval '1 day' - now())))::integer);
    return query select false, v_retry_seconds, null::uuid;
    return;
  end if;

  insert into public.flow_coach_usage(user_id, window_start, request_count, token_count)
  values (p_user_id, v_hour, 1, p_reserve_tokens)
  on conflict (user_id, window_start) do update
    set request_count = public.flow_coach_usage.request_count + 1,
        token_count = public.flow_coach_usage.token_count + p_reserve_tokens;

  insert into public.flow_coach_usage_daily(user_id, window_start, request_count, token_count)
  values (p_user_id, v_day, 1, p_reserve_tokens)
  on conflict (user_id, window_start) do update
    set request_count = public.flow_coach_usage_daily.request_count + 1,
        token_count = public.flow_coach_usage_daily.token_count + p_reserve_tokens;

  insert into public.flow_coach_usage_reservations(
    reservation_id, user_id, hour_start, day_start, reserved_tokens
  ) values (p_reservation_id, p_user_id, v_hour, v_day, p_reserve_tokens);

  return query select true, 0, p_reservation_id;
end;
$$;

create or replace function public.settle_flow_coach_usage(
  p_user_id uuid,
  p_reservation_id uuid,
  p_actual_tokens integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reservation public.flow_coach_usage_reservations%rowtype;
  v_actual_tokens integer;
begin
  if p_user_id is null or p_reservation_id is null
    or (p_actual_tokens is not null and (p_actual_tokens < 0 or p_actual_tokens > 20000)) then
    return false;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text, 0)
  );

  select r.* into v_reservation
  from public.flow_coach_usage_reservations r
  where r.reservation_id = p_reservation_id
    and r.user_id = p_user_id
    and r.status = 'reserved'
  for update;

  if not found then
    return false;
  end if;

  v_actual_tokens := coalesce(p_actual_tokens, v_reservation.reserved_tokens);

  update public.flow_coach_usage u
  set token_count = greatest(0, u.token_count - v_reservation.reserved_tokens + v_actual_tokens)
  where u.user_id = p_user_id and u.window_start = v_reservation.hour_start;

  update public.flow_coach_usage_daily d
  set token_count = greatest(0, d.token_count - v_reservation.reserved_tokens + v_actual_tokens)
  where d.user_id = p_user_id and d.window_start = v_reservation.day_start;

  update public.flow_coach_usage_reservations r
  set actual_tokens = v_actual_tokens,
      status = 'settled',
      settled_at = now()
  where r.reservation_id = p_reservation_id and r.user_id = p_user_id;

  return true;
end;
$$;

create or replace function public.consume_flow_coach_usage(
  p_user_id uuid,
  p_reserve_tokens integer
)
returns table(allowed boolean, retry_after_seconds integer)
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  select quota.allowed, quota.retry_after_seconds
  from public.reserve_flow_coach_usage(
    p_user_id,
    pg_catalog.gen_random_uuid(),
    20000
  ) as quota;
end;
$$;

revoke all on function public.reserve_flow_coach_usage(uuid, uuid, integer) from public, anon, authenticated;
revoke all on function public.settle_flow_coach_usage(uuid, uuid, integer) from public, anon, authenticated;
revoke all on function public.consume_flow_coach_usage(uuid, integer) from public, anon, authenticated;
grant execute on function public.reserve_flow_coach_usage(uuid, uuid, integer) to service_role;
grant execute on function public.settle_flow_coach_usage(uuid, uuid, integer) to service_role;
grant execute on function public.consume_flow_coach_usage(uuid, integer) to service_role;
