import { createClient } from "npm:@supabase/supabase-js@2.57.0";

const localOrigins = ["http://localhost:5173", "http://127.0.0.1:5173"];
const configuredOrigins = (Deno.env.get("FOCUS_FLOW_ALLOWED_ORIGINS") || localOrigins.join(","))
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

function corsHeaders(origin: string | null) {
  return {
    "Access-Control-Allow-Origin": origin && configuredOrigins.includes(origin) ? origin : "",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
  };
}

function jsonResponse(body: Record<string, unknown>, status: number, origin: string | null) {
  return Response.json(body, { status, headers: corsHeaders(origin) });
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("origin");
  if (origin && !configuredOrigins.includes(origin)) {
    return jsonResponse({ error: "This origin is not allowed." }, 403, origin);
  }

  if (request.method === "OPTIONS") {
    return new Response("ok", { status: 204, headers: corsHeaders(origin) });
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "Use POST to delete this account." }, 405, origin);
  }

  const authorization = request.headers.get("authorization");
  const accessToken = authorization?.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!accessToken) {
    return jsonResponse({ error: "Sign in before deleting this account." }, 401, origin);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceKey) {
    return jsonResponse({ error: "Account deletion is temporarily unavailable." }, 503, origin);
  }

  let userId: string;
  try {
    const authClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await authClient.auth.getUser(accessToken);
    if (error || !data.user) {
      return jsonResponse({ error: "Your sign-in session is invalid or expired." }, 401, origin);
    }
    userId = data.user.id;
  } catch (error) {
    console.error("Account deletion authentication failed.", error instanceof Error ? error.name : "UnknownError");
    return jsonResponse({ error: "Your sign-in session could not be verified." }, 401, origin);
  }

  try {
    const adminClient = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error } = await adminClient.auth.admin.deleteUser(userId);
    if (error) {
      console.error("Account deletion failed.", error.code || "DeleteUserError");
      return jsonResponse({ error: "The account could not be deleted. It has not been changed." }, 502, origin);
    }
  } catch (error) {
    console.error("Account deletion request failed.", error instanceof Error ? error.name : "UnknownError");
    return jsonResponse({ error: "The account could not be deleted. It has not been changed." }, 502, origin);
  }

  return jsonResponse({ deleted: true }, 200, origin);
});
