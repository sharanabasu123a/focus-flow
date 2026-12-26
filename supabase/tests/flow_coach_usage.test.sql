begin;

select plan(45);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
values
  ('00000000-0000-4000-8000-000000000101', 'authenticated', 'authenticated', 'flow-coach-usage-a@example.test', '', now(), now(), now()),
  ('00000000-0000-4000-8000-000000000102', 'authenticated', 'authenticated', 'flow-coach-usage-b@example.test', '', now(), now(), now()),
  ('00000000-0000-4000-8000-000000000103', 'authenticated', 'authenticated', 'flow-coach-usage-c@example.test', '', now(), now(), now()),
  ('00000000-0000-4000-8000-000000000104', 'authenticated', 'authenticated', 'flow-coach-usage-d@example.test', '', now(), now(), now()),
  ('00000000-0000-4000-8000-000000000105', 'authenticated', 'authenticated', 'flow-coach-usage-e@example.test', '', now(), now(), now()),
  ('00000000-0000-4000-8000-000000000106', 'authenticated', 'authenticated', 'flow-coach-usage-f@example.test', '', now(), now(), now());

select is(
  (select allowed from public.reserve_flow_coach_usage(
    '00000000-0000-4000-8000-000000000101',
    '10000000-0000-4000-8000-000000000001',
    100
  )),
  true,
  'an in-limit token reservation is accepted'
);

select is(
  (select allowed from public.reserve_flow_coach_usage(
    '00000000-0000-4000-8000-000000000101',
    '10000000-0000-4000-8000-000000000001',
    100
  )),
  false,
  'a duplicate reservation ID is rejected'
);

select is(
  (select request_count from public.flow_coach_usage
   where user_id = '00000000-0000-4000-8000-000000000101'
     and window_start = date_trunc('hour', now())),
  1,
  'a duplicate reservation does not increment hourly requests'
);

select is(
  (select allowed from public.reserve_flow_coach_usage(
    '00000000-0000-4000-8000-000000000101',
    '10000000-0000-4000-8000-000000000002',
    0
  )),
  false,
  'zero-token reservations are rejected'
);

select is(
  (select allowed from public.reserve_flow_coach_usage(
    '00000000-0000-4000-8000-000000000101',
    '10000000-0000-4000-8000-000000000006',
    -1
  )),
  false,
  'negative-token reservations are rejected'
);

select is(
  (select allowed from public.reserve_flow_coach_usage(
    '00000000-0000-4000-8000-000000000101',
    '10000000-0000-4000-8000-000000000003',
    20001
  )),
  false,
  'reservations above the maximum are rejected'
);

select is(
  (select allowed from public.reserve_flow_coach_usage(
    '00000000-0000-4000-8000-000000000101',
    '10000000-0000-4000-8000-000000000004',
    null::integer
  )),
  false,
  'null token reservations are rejected'
);

select is(
  (select token_count from public.flow_coach_usage
   where user_id = '00000000-0000-4000-8000-000000000101'
     and window_start = date_trunc('hour', now())),
  100,
  'invalid reservations do not change usage'
);

select ok(
  not public.settle_flow_coach_usage(
    '00000000-0000-4000-8000-000000000102',
    '10000000-0000-4000-8000-000000000001',
    0
  ),
  'another user cannot refund this reservation'
);

select is(
  (select allowed from public.reserve_flow_coach_usage(
    '00000000-0000-4000-8000-000000000102',
    '20000000-0000-4000-8000-000000000001',
    50
  )),
  true,
  'a different user can make an independent reservation'
);

select is(
  (select token_count from public.flow_coach_usage
   where user_id = '00000000-0000-4000-8000-000000000101'
     and window_start = date_trunc('hour', now())),
  100,
  'a different user reservation does not change the first hourly counter'
);

select is(
  (select token_count from public.flow_coach_usage_daily
   where user_id = '00000000-0000-4000-8000-000000000101'
     and window_start = date_trunc('day', now())),
  100,
  'a different user reservation does not change the first daily counter'
);

select is(
  (select token_count from public.flow_coach_usage
   where user_id = '00000000-0000-4000-8000-000000000102'
     and window_start = date_trunc('hour', now())),
  50,
  'the second user has an independent hourly counter'
);

select is(
  (select token_count from public.flow_coach_usage_daily
   where user_id = '00000000-0000-4000-8000-000000000102'
     and window_start = date_trunc('day', now())),
  50,
  'the second user has an independent daily counter'
);

select ok(
  public.settle_flow_coach_usage(
    '00000000-0000-4000-8000-000000000101',
    '10000000-0000-4000-8000-000000000001',
    20
  ),
  'the owner can settle a reservation to actual usage'
);

select is(
  (select token_count from public.flow_coach_usage
   where user_id = '00000000-0000-4000-8000-000000000101'
     and window_start = date_trunc('hour', now())),
  20,
  'hourly tokens decrease by the unused reservation'
);

select is(
  (select token_count from public.flow_coach_usage_daily
   where user_id = '00000000-0000-4000-8000-000000000101'
     and window_start = date_trunc('day', now())),
  20,
  'daily tokens decrease by the same unused reservation'
);

select is(
  (select request_count from public.flow_coach_usage
   where user_id = '00000000-0000-4000-8000-000000000101'
     and window_start = date_trunc('hour', now())),
  1,
  'settlement does not refund the hourly request count'
);

select is(
  (select request_count from public.flow_coach_usage_daily
   where user_id = '00000000-0000-4000-8000-000000000101'
     and window_start = date_trunc('day', now())),
  1,
  'settlement does not refund the daily request count'
);

select ok(
  not public.settle_flow_coach_usage(
    '00000000-0000-4000-8000-000000000101',
    '10000000-0000-4000-8000-000000000001',
    0
  ),
  'a settled reservation cannot be refunded more than once'
);

select is(
  (select allowed from public.reserve_flow_coach_usage(
    '00000000-0000-4000-8000-000000000101',
    '10000000-0000-4000-8000-000000000005',
    100
  )),
  true,
  'a second reservation for actual-usage settlement is accepted'
);

select ok(
  public.settle_flow_coach_usage(
    '00000000-0000-4000-8000-000000000101',
    '10000000-0000-4000-8000-000000000005',
    150
  ),
  'settlement accepts actual usage greater than the reservation'
);

select is(
  (select token_count from public.flow_coach_usage
   where user_id = '00000000-0000-4000-8000-000000000101'
     and window_start = date_trunc('hour', now())),
  170,
  'hourly tokens increase by actual usage above the reservation'
);

select is(
  (select token_count from public.flow_coach_usage_daily
   where user_id = '00000000-0000-4000-8000-000000000101'
     and window_start = date_trunc('day', now())),
  170,
  'daily tokens increase by the same actual usage'
);

select is(
  (select request_count from public.flow_coach_usage
   where user_id = '00000000-0000-4000-8000-000000000101'
     and window_start = date_trunc('hour', now())),
  2,
  'hourly requests remain consistent after settlement'
);

select is(
  (select request_count from public.flow_coach_usage_daily
   where user_id = '00000000-0000-4000-8000-000000000101'
     and window_start = date_trunc('day', now())),
  2,
  'daily requests remain consistent after settlement'
);

select is(
  (select allowed from public.reserve_flow_coach_usage(
    '00000000-0000-4000-8000-000000000101',
    '10000000-0000-4000-8000-000000000007',
    80
  )),
  true,
  'a reservation for refund floor checks is accepted'
);

update public.flow_coach_usage
set token_count = 10
where user_id = '00000000-0000-4000-8000-000000000101'
  and window_start = date_trunc('hour', now());

update public.flow_coach_usage_daily
set token_count = 10
where user_id = '00000000-0000-4000-8000-000000000101'
  and window_start = date_trunc('day', now());

select ok(
  public.settle_flow_coach_usage(
    '00000000-0000-4000-8000-000000000101',
    '10000000-0000-4000-8000-000000000007',
    0
  ),
  'unused reserved tokens can be refunded'
);

select is(
  (select token_count from public.flow_coach_usage
   where user_id = '00000000-0000-4000-8000-000000000101'
     and window_start = date_trunc('hour', now())),
  0,
  'a refund cannot make hourly usage negative'
);

select is(
  (select token_count from public.flow_coach_usage_daily
   where user_id = '00000000-0000-4000-8000-000000000101'
     and window_start = date_trunc('day', now())),
  0,
  'a refund cannot make daily usage negative'
);

select is(
  (select request_count from public.flow_coach_usage
   where user_id = '00000000-0000-4000-8000-000000000101'
     and window_start = date_trunc('hour', now())),
  3,
  'the refund leaves hourly request count unchanged'
);

select is(
  (select request_count from public.flow_coach_usage_daily
   where user_id = '00000000-0000-4000-8000-000000000101'
     and window_start = date_trunc('day', now())),
  3,
  'the refund leaves daily request count unchanged'
);

select is(
  (select allowed from public.reserve_flow_coach_usage(
    '00000000-0000-4000-8000-000000000105',
    '50000000-0000-4000-8000-000000000001',
    40
  )),
  true,
  'an expiring reservation is accepted'
);

update public.flow_coach_usage_reservations
set created_at = now() - interval '3 days',
    hour_start = date_trunc('hour', now()) - interval '3 days',
    day_start = date_trunc('day', now()) - interval '3 days'
where reservation_id = '50000000-0000-4000-8000-000000000001';

update public.flow_coach_usage
set window_start = date_trunc('hour', now()) - interval '3 days'
where user_id = '00000000-0000-4000-8000-000000000105'
  and window_start = date_trunc('hour', now());

update public.flow_coach_usage_daily
set window_start = date_trunc('day', now()) - interval '3 days'
where user_id = '00000000-0000-4000-8000-000000000105'
  and window_start = date_trunc('day', now());

select is(
  (select allowed from public.reserve_flow_coach_usage(
    '00000000-0000-4000-8000-000000000105',
    '50000000-0000-4000-8000-000000000002',
    10
  )),
  true,
  'a new reservation triggers cleanup and is recorded'
);

select is(
  (select count(*) from public.flow_coach_usage_reservations
   where reservation_id = '50000000-0000-4000-8000-000000000001'),
  0::bigint,
  'expired reservations are deleted during the next reservation'
);

select ok(
  not public.settle_flow_coach_usage(
    '00000000-0000-4000-8000-000000000105',
    '50000000-0000-4000-8000-000000000001',
    0
  ),
  'an expired and deleted reservation cannot be settled'
);

select is(
  (select token_count from public.flow_coach_usage
   where user_id = '00000000-0000-4000-8000-000000000105'
     and window_start = date_trunc('hour', now())),
  10,
  'expired cleanup does not alter the current hourly counter'
);

select is(
  (select token_count from public.flow_coach_usage_daily
   where user_id = '00000000-0000-4000-8000-000000000105'
     and window_start = date_trunc('day', now())),
  10,
  'expired cleanup does not alter the current daily counter'
);

do $$
declare
  i integer;
  v_allowed boolean;
begin
  for i in 1..100 loop
    if i > 1 and (i - 1) % 20 = 0 then
      update public.flow_coach_usage
      set request_count = 0, token_count = 0
      where user_id = '00000000-0000-4000-8000-000000000103'
        and window_start = date_trunc('hour', now());
    end if;

    select quota.allowed into v_allowed
    from public.reserve_flow_coach_usage(
      '00000000-0000-4000-8000-000000000103',
      md5('daily-request-' || i::text)::uuid,
      1
    ) as quota;

    if not v_allowed then
      raise exception 'daily request setup failed at request %', i;
    end if;
  end loop;
end;
$$;

select is(
  (select request_count from public.flow_coach_usage_daily
   where user_id = '00000000-0000-4000-8000-000000000103'
     and window_start = date_trunc('day', now())),
  100,
  'the daily request limit admits exactly 100 requests'
);

update public.flow_coach_usage
set request_count = 0, token_count = 0
where user_id = '00000000-0000-4000-8000-000000000103'
  and window_start = date_trunc('hour', now());

select is(
  (select allowed from public.reserve_flow_coach_usage(
    '00000000-0000-4000-8000-000000000103',
    '30000000-0000-4000-8000-000000000101',
    1
  )),
  false,
  'the next request is rejected by the daily request limit'
);

insert into public.flow_coach_usage_daily (user_id, window_start, request_count, token_count)
values (
  '00000000-0000-4000-8000-000000000104',
  date_trunc('day', now()),
  0,
  199999
);

select is(
  (select allowed from public.reserve_flow_coach_usage(
    '00000000-0000-4000-8000-000000000104',
    '40000000-0000-4000-8000-000000000001',
    1
  )),
  true,
  'a reservation reaching exactly 200,000 daily tokens is accepted'
);

select is(
  (select allowed from public.reserve_flow_coach_usage(
    '00000000-0000-4000-8000-000000000104',
    '40000000-0000-4000-8000-000000000002',
    1
  )),
  false,
  'a reservation exceeding the daily token limit is rejected'
);

select is(
  (select token_count from public.flow_coach_usage_daily
   where user_id = '00000000-0000-4000-8000-000000000104'
     and window_start = date_trunc('day', now())),
  200000,
  'rejected daily token reservations do not increase the counter'
);

select is(
  (select count(*) from generate_series(1, 20) as series(n)
   cross join lateral public.reserve_flow_coach_usage(
     '00000000-0000-4000-8000-000000000106',
     md5('hourly-request-' || series.n::text)::uuid,
     1
   ) as quota
   where quota.allowed),
  20::bigint,
  'the hourly request limit admits exactly 20 requests'
);

select is(
  (select allowed from public.reserve_flow_coach_usage(
    '00000000-0000-4000-8000-000000000106',
    '60000000-0000-4000-8000-000000000021',
    1
  )),
  false,
  'the next request is rejected by the hourly request limit'
);

select * from finish();
rollback;
