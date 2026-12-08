// Post-auth destination shared by the authentication pages and dashboard gate.
// Keep the check in one place — it is security-sensitive.
//
// A same-origin check alone is not enough: a value like "/.//evil.com" or
// "/\evil.com" parses same-origin but normalizes to a protocol-relative
// "//evil.com" when assigned to location.href.
//
// An auth page is never a destination: coming back to /reset-password?token=…
// would carry a live one-time credential through the login round-trip (and,
// via Google, into the provider's OAuth state), and the other auth routes would loop.
const AUTH_PAGES = new Set(["/login", "/register", "/forgot-password", "/reset-password", "/mfa", "/auth/callback"]);

export function safeReturnTo(search) {
  if (typeof window === "undefined") return "/";
  const params = new URLSearchParams(search ?? window.location.search);
  return sanitizeReturnTo(params.get("returnTo"));
}

export function sanitizeReturnTo(raw) {
  if (!raw || typeof window === "undefined") return "/";
  try {
    const url = new URL(raw, window.location.origin);
    if (url.origin !== window.location.origin) return "/";
    // Auth tokens and nested redirects must not ride through a login round-trip.
    for (const p of ["access_token", "refresh_token", "token_hash", "returnTo"]) {
      url.searchParams.delete(p);
    }
    if (AUTH_PAGES.has(url.pathname.replace(/\/+$/, "") || "/")) return "/";
    const path = url.pathname + url.search;
    if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return "/";
    return path;
  } catch {
    return "/";
  }
}

// The current page as a returnTo value: same rules as any other destination, so
// an auth page or a bootstrap param never becomes the way back.
export function currentPath() {
  if (typeof window === "undefined") return "/";
  return sanitizeReturnTo(window.location.pathname + window.location.search);
}

// The current page as the absolute URL the platform login's from_url expects.
export function currentUrl() {
  if (typeof window === "undefined") return "/";
  return window.location.origin + currentPath();
}

// `search` for a <Link> to an auth page that should come back to `returnTo`.
export function returnToSearch(returnTo) {
  return returnTo && returnTo !== "/" ? { returnTo } : {};
}
