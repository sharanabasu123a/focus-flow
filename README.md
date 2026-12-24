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
- Dashboard task list, focus goals, progress, streaks, and XP
- Focus, short-break, and long-break timers with pause/resume, sound, and session history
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

2. Deploy the function:

   ```sh
   supabase functions deploy flow-coach
   ```

   `supabase/config.toml` requires JWT verification for this function. The function validates the request and sends the user's message plus a small, task-name-free study summary to OpenAI. The coach view discloses what is shared before a user sends a live request.
3. Sign in to the app and open **Flow coach**. Without a configured OpenAI secret or deployed function, the coach displays the service error; it does not pretend an AI response succeeded.

## Current boundaries

- Focus app selections and focus rules are preferences only; a browser app cannot block other installed apps or silence their notifications.
- The service worker/offline app shell does not make Supabase auth, cloud sync, or the hosted AI coach available offline.
- Sample sessions are demo content and appear in analytics until replaced by the user's activity.
