import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabaseClient";
import { currentUrl } from "@/lib/authReturnTo";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [authError, setAuthError] = useState(null);

  useEffect(() => {
    let active = true;
    let supabase;
    try {
      supabase = getSupabaseBrowserClient();
    } catch (error) {
      setAuthError({ type: "configuration", message: error.message });
      setIsLoadingAuth(false);
      return undefined;
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setUser(session?.user ?? null);
      setAuthError(null);
      setIsLoadingAuth(false);
    });

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      setUser(data.session?.user ?? null);
      setAuthError(error ? { type: "unknown", message: error.message } : null);
      setIsLoadingAuth(false);
    }).catch((error) => {
      if (!active) return;
      setAuthError({ type: "unknown", message: error?.message || "Failed to load session" });
      setIsLoadingAuth(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoadingAuth,
      authError,
      refresh: async () => {
        const { data, error } = await getSupabaseBrowserClient().auth.getUser();
        if (error) throw error;
        setUser(data.user);
        return data.user;
      },
      logout: async () => {
        const { error } = await getSupabaseBrowserClient().auth.signOut();
        if (error) throw error;
        setUser(null);
        window.location.assign("/login");
      },
      navigateToLogin: () => {
        window.location.assign(`/login?returnTo=${encodeURIComponent(currentUrl())}`);
      },
    }),
    [user, isLoadingAuth, authError],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
