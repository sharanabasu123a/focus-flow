# Flow Coach usage database tests

Run the transactional pgTAP assertions against a local Supabase database after applying migrations:

```sh
supabase db reset
supabase test db
```

`flow_coach_usage.test.sql` wraps its fixtures and assertions in a transaction and rolls the transaction back. It checks reservation/refund accounting, user isolation, expiry cleanup, and hourly/daily limit boundaries.

The local environment used for this change has no Supabase CLI, PostgreSQL client/server, Docker, or `pgbench`, so parallel database sessions could not be executed here. The SQL unit test is not a substitute for the following concurrency test.

## Reproducible staging concurrency test

Run this only against a dedicated staging project and a disposable Auth user. Do not use a production account. Keep the staging `DATABASE_URL` private and never put it in frontend configuration.

1. Apply migrations with `supabase db push`, then set `DATABASE_URL` to the staging database connection string and `TEST_USER_ID` to the disposable Auth user's UUID.
2. Seed that user's current hourly and daily buckets just below the 20-request ceiling:

   ```sh
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<SQL
   begin;
   delete from public.flow_coach_usage_reservations where user_id = '$TEST_USER_ID';
   insert into public.flow_coach_usage(user_id, window_start, request_count, token_count)
   values ('$TEST_USER_ID', date_trunc('hour', now()), 19, 19)
   on conflict (user_id, window_start) do update
     set request_count = 19, token_count = 19;
   insert into public.flow_coach_usage_daily(user_id, window_start, request_count, token_count)
   values ('$TEST_USER_ID', date_trunc('day', now()), 19, 19)
   on conflict (user_id, window_start) do update
     set request_count = 19, token_count = 19;
   commit;
   SQL
   ```

3. Launch ten independent PostgreSQL sessions together. The sleep aligns arrivals so the RPC calls contend for the same per-user reservation lock:

   ```sh
   set -o pipefail
   results="$(for _ in $(seq 1 10); do printf '%s\n' "$TEST_USER_ID"; done |
     xargs -P10 -I{} psql "$DATABASE_URL" -qAt -v ON_ERROR_STOP=1 \
       -c "select pg_sleep(1); select allowed from public.reserve_flow_coach_usage('{}', gen_random_uuid(), 1)" |
     awk 'NF' | sort | uniq -c | xargs)"
   printf '%s\n' "$results"
   test "$results" = "9 f 1 t"
   ```

   The command exits nonzero unless there is exactly one `t` and nine `f` results.

4. Remove only the test user's test usage rows:

   ```sh
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<SQL
   delete from public.flow_coach_usage_reservations where user_id = '$TEST_USER_ID';
   delete from public.flow_coach_usage where user_id = '$TEST_USER_ID';
   delete from public.flow_coach_usage_daily where user_id = '$TEST_USER_ID';
   SQL
   ```
