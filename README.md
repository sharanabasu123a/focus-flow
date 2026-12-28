# Focus Flow

Focus Flow is a responsive study and productivity app built with React, Vite, Tailwind CSS, Framer Motion, GSAP, Recharts, Lucide, and Supabase.

## Run locally

```sh
npm install
npm run dev
```

Create a production build with `npm run build`, then preview it with `npm run preview`. Vite writes the deployable static site to `dist/`.

## Frontend features

- Animated welcome and guided onboarding with personalized study preferences
- Dashboard task list and weekly planner with custom deadlines, priorities, task descriptions, completion controls, and task-linked focus stats
- Focus, short-break, and long-break timers with pause/resume, sound, and session history
- Optional task deadline reminders while Focus Flow is open; browser notifications require permission and are not delivered reliably while the browser is closed
- Distraction app selections and locally saved focus rules
- Weekly and monthly analytics, achievements, and a personalized coach
- Profile, accent, reminder, backup-export, and reset controls

Without Supabase configuration, the app works locally and stores study data in this browser. The initial week is sample activity so charts and rewards can be explored; new activity is saved as user activity.

## Configure Supabase

1. Copy `.env.example` to `.env.local`.
2. Set `VITE_SUPABASE_URL` to the project URL and `VITE_SUPABASE_ANON_KEY` to the project's publishable/anon key. These are frontend values; **never use a service-role key here**.
3. Restart the Vite dev server after changing environment variables.
4. Install the [Supabase CLI](https://supabase.com/docs/guides/cli), sign in, and link this folder to your project:

   ```sh
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase db push
   ```

   The migration creates `focus_flow_data`, a private per-user JSON data row with row-level security. Users can read and write only their own row.
5. In Supabase Auth settings, configure the site URL and redirect URLs for your local and deployed app. Email confirmation behavior is controlled by the project's Supabase Auth settings.

Sign-up/sign-in and cloud sync are available under **Settings → Account & cloud sync**. On a device that already has account data, Focus Flow asks whether to use the account copy or upload the current device copy. A user must choose; the app does not silently replace either copy. Local storage remains enabled as a fallback.

## Deploy the AI coach

The coach uses an authenticated Supabase Edge Function; the OpenAI API key is only read server-side.

1. Store the key as a Supabase function secret (do not put it in `.env.local`, frontend code, or a `VITE_` variable):

   ```sh
   supabase secrets set OPENAI_API_KEY=YOUR_OPENAI_API_KEY
   ```

   Set the production browser origins if they differ from the local defaults:

   ```sh
   supabase secrets set FOCUS_FLOW_ALLOWED_ORIGINS=https://your-app.example.com
   ```

   The Edge Function also requires the automatic Supabase function environment variables `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`. Deploy through Supabase so these server-only values remain available; never add the service-role key to Vite environment variables.

2. Deploy the function:

   ```sh
   supabase functions deploy flow-coach
   ```
   Deploy account deletion separately:
   ```sh
   supabase functions deploy delete-account
   ```

   `supabase/config.toml` requires JWT verification for this function. The function validates the request and sends the user's message plus a small, task-name-free study summary to OpenAI. The coach view discloses what is shared before a user sends a live request.
3. Sign in to the app and open **Flow coach**. Without a configured OpenAI secret or deployed function, the coach displays the service error; it does not pretend an AI response succeeded.

The function accepts at most 12 KiB of UTF-8 request data and streams the body under that limit. Per-user usage is reserved atomically before provider calls (20 requests and 50,000 reserved tokens per hour; 100 requests and 200,000 reserved tokens per day). Reservations account for the UTF-8 prompt size, completion allowance, and framing headroom; successful responses are settled to provider-reported usage, while ambiguous provider failures retain their reservation.

## Current boundaries

- Focus app selections and focus rules are preferences only; a browser app cannot block other installed apps or silence their notifications.
- The service worker/offline app shell does not make Supabase auth, cloud sync, or the hosted AI coach available offline.
- Sample sessions are demo content and appear in analytics until replaced by the user's activity.

## Account deletion

Open **Settings → Account & cloud sync** and use **Delete account and cloud data**. Deletion requires an authenticated session and uses a server-side Supabase Edge Function to delete the verified Auth user. Existing foreign-key cascades remove the user's `focus_flow_data`, hourly and daily coach usage, and usage reservation rows.

After server confirmation, Focus Flow clears only that account's account-scoped browser snapshot and switches the device to its separate legacy/anonymous data bucket. It does not silently clear other account snapshots or the legacy browser copy. If browser cleanup fails after successful cloud deletion, the UI reports the partial state explicitly rather than claiming a complete deletion.
