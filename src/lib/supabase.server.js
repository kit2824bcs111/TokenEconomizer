import { createServerClient, parseCookieHeader, serializeCookieHeader } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { appendResponseHeader, getRequest } from "@tanstack/react-start/server";
import { env } from "cloudflare:workers";

function requireBinding(name) {
  const value = env[name];
  if (!value) throw new Error(`Missing Cloudflare binding: ${name}`);
  return value;
}

export function getSupabaseServerClient(request = getRequest()) {
  return createServerClient(requireBinding("SUPABASE_URL"), requireBinding("SUPABASE_ANON_KEY"), {
    cookies: {
      getAll: () => parseCookieHeader(request.headers.get("Cookie") ?? ""),
      setAll: (cookies) => {
        for (const { name, value, options } of cookies) {
          appendResponseHeader("set-cookie", serializeCookieHeader(name, value, options));
        }
      },
    },
  });
}

export function getSupabaseAdminClient() {
  return createClient(requireBinding("SUPABASE_URL"), requireBinding("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function getUpstreamBaseUrl() {
  const value = requireBinding("UPSTREAM_BASE_URL");
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error("UPSTREAM_BASE_URL must be a valid absolute URL.");
  }
  const localhost = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    (url.protocol !== "https:" && !(url.protocol === "http:" && localhost)) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error("UPSTREAM_BASE_URL must use HTTPS (except localhost) and cannot include credentials, query, or fragment.");
  }
  return value.replace(/\/+$/, "");
}
