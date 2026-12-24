import { createClient } from "@supabase/supabase-js";

const projectUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || "";
const publishableKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || "";

let configurationError = "";
if (Boolean(projectUrl) !== Boolean(publishableKey)) {
  configurationError = "Set both VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local.";
} else if (projectUrl) {
  try {
    const url = new URL(projectUrl);
    if (url.protocol !== "https:" && url.hostname !== "localhost") {
      configurationError = "VITE_SUPABASE_URL must use HTTPS (or localhost during development).";
    }
  } catch {
    configurationError = "VITE_SUPABASE_URL must be a valid project URL.";
  }
}

export const supabase = projectUrl && publishableKey && !configurationError
  ? createClient(projectUrl, publishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  })
  : null;

export const supabaseConfigError = configurationError;
