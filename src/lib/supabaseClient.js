import { createBrowserClient } from "@supabase/ssr";

let client;

export function getSupabaseBrowserClient() {
  if (!client) {
    const url = import.meta.env.VITE_SUPABASE_URL;
    const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
    if (!url || !key) throw new Error("Supabase browser configuration is missing.");
    client = createBrowserClient(url, key, {
      auth: { detectSessionInUrl: false },
    });
  }
  return client;
}
