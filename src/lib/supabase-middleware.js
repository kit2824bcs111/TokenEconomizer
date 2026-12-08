import { createMiddleware } from "@tanstack/react-start";
import { setResponseStatus } from "@tanstack/react-start/server";
import { getSupabaseServerClient } from "@/lib/supabase.server";

export const requireSupabaseUser = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const supabase = getSupabaseServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error && error.status !== 401 && error.name !== "AuthSessionMissingError") throw error;
  if (!user) {
    setResponseStatus(401);
    throw Object.assign(new Error("Unauthorized"), { status: 401, code: "UNAUTHORIZED" });
  }
  return next({ context: { supabase, user } });
});
