import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { getSupabaseBrowserClient } from "@/lib/supabaseClient";
import { sanitizeReturnTo } from "@/lib/authReturnTo";

export const Route = createFileRoute("/auth/callback")({
  ssr: false,
  component: AuthCallback,
});

function AuthCallback() {
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const finish = async () => {
      const supabase = getSupabaseBrowserClient();
      const params = new URLSearchParams(window.location.search);
      const flow = params.get("flow");
      const returnTo = sanitizeReturnTo(params.get("returnTo"));
      const code = params.get("code");
      const tokenHash = params.get("token_hash");
      const type = params.get("type");
      const hashParams = new URLSearchParams(window.location.hash.slice(1));

      if (code) {
        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError) throw exchangeError;
      } else if (tokenHash && (type === "invite" || type === "recovery" || type === "email")) {
        const { error: verifyError } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type,
        });
        if (verifyError) throw verifyError;
      } else if (hashParams.get("access_token") && hashParams.get("refresh_token")) {
        const { error: sessionError } = await supabase.auth.setSession({
          access_token: hashParams.get("access_token"),
          refresh_token: hashParams.get("refresh_token"),
        });
        if (sessionError) throw sessionError;
      }

      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!session) throw new Error("The sign-in link is invalid or has expired.");

      if (flow === "recovery") {
        window.location.replace("/reset-password");
        return;
      }
      if (params.get("manage") === "1") {
        window.location.replace(`/mfa?manage=1&returnTo=${encodeURIComponent(returnTo)}`);
        return;
      }

      const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assuranceError) throw assuranceError;
      window.location.replace(
        assurance.currentLevel !== "aal2" && assurance.nextLevel === "aal2"
          ? `/mfa?returnTo=${encodeURIComponent(returnTo)}`
          : returnTo,
      );
    };

    finish().catch((callbackError) => {
      if (active) setError(callbackError.message || "Could not complete sign-in.");
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <AuthLayout title={error ? "Sign-in failed" : "Completing sign-in"}>
      {error
        ? <p role="alert" className="text-center text-sm text-destructive">{error}</p>
        : <p className="text-center text-sm text-muted-foreground">Please wait…</p>}
    </AuthLayout>
  );
}
