# Focus Flow Security Review

## Findings

1. **Account data isolation (MEDIUM, confidence 9/10)**: legacy browser state was stored in a global key and could be uploaded after a sign-in or account switch.
2. **OpenAI quota protection (MEDIUM, confidence 9/10)**: JWT verification alone did not establish or enforce a persistent per-user provider quota.
3. **OpenAI timeout (MEDIUM, confidence 9/10)**: provider requests had no abort deadline.
4. **Account deletion path (MEDIUM, confidence 9/10)**: the UI had sign-out/reset behavior but no server-authoritative account deletion flow.

## Fixes implemented

- Added separate legacy/anonymous and user-ID-scoped account-local storage.
- Added explicit legacy-data import, account cloud/local conflict handling, stale-account guards, and account-switch isolation.
- Added a verified Supabase user lookup inside the coach function.
- Added a Postgres atomic hourly quota of 20 coach requests and 50,000 reserved request tokens per user.
- Added allowlisted request validation and 20-second provider timeout handling.
- Added safe provider status and retry handling.
- Added a server-side authenticated account-deletion function that deletes only the verified Auth user. Existing foreign-key cascades remove focus-flow and usage rows.
- Added explicit account-deletion confirmation and separate browser cleanup behavior.

## Verification

- Vitest: 20 tests passed.
- Vite production build: passed.
- `npm audit --omit=dev`: 0 vulnerabilities.
- `git diff --check`: passed.
- Live Supabase, OpenAI, migration, account cascade, and Edge Function behavior remain unverified until the project is configured and deployed.

## Security boundaries

- OpenAI and Supabase service-role keys are server-only secrets.
- The account-deletion function derives the user ID from the verified bearer session.
- Anonymous browser data is not automatically reclassified or uploaded to a signed-in account.
- Reset is distinct from account deletion.
