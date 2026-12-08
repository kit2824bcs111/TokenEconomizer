import { getSupabaseBrowserClient } from "@/lib/supabaseClient";
import { loginWithMfa } from "@/lib/authMfaFlow";

export { loginWithMfa };

export async function beginEmailOtp(email) {
  const { error } = await getSupabaseBrowserClient().auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false },
  });
  if (error) throw error;
}

export async function verifyEmailOtp(email, token) {
  const { data, error } = await getSupabaseBrowserClient().auth.verifyOtp({
    email,
    token,
    type: "email",
  });
  if (error) throw error;
  return data;
}
