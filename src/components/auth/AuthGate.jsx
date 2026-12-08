import { redirect } from "@tanstack/react-router";
import { getSupabaseBrowserClient } from "@/lib/supabaseClient";

export async function requireSignedIn({ location }) {
  const supabase = getSupabaseBrowserClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error && error.status !== 401 && error.name !== "AuthSessionMissingError") throw error;
  if (!user) {
    throw redirect({
      to: "/login",
      search: { returnTo: location.href },
      reloadDocument: true,
    });
  }

  const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (assuranceError) throw assuranceError;
  if (assurance.currentLevel !== "aal2" && assurance.nextLevel === "aal2") {
    throw redirect({
      to: "/mfa",
      search: { returnTo: location.href },
      reloadDocument: true,
    });
  }
  return { user };
}
