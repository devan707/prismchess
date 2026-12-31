/** Safely read a `redirect` URL search param. Only same-origin paths beginning
 *  with a single `/` are honored, to prevent open-redirect abuse. */
export function safeRedirectFromSearch(search?: string): string | null {
  try {
    const sp = new URLSearchParams(search ?? (typeof window === "undefined" ? "" : window.location.search));
    const raw = sp.get("redirect");
    if (!raw) return null;
    if (!raw.startsWith("/")) return null;
    // Read the way a browser does: "/\evil.com" and "//evil.com" both lead away from here.
    const here = "https://here.invalid", to = new URL(raw, here);
    return to.origin === here ? to.pathname + to.search + to.hash : null;
  } catch {
    return null;
  }
}

/** Append ?redirect=<path> to a target path. */
export function withRedirect(target: string, redirect?: string | null): string {
  if (!redirect) return target;
  const sep = target.includes("?") ? "&" : "?";
  return `${target}${sep}redirect=${encodeURIComponent(redirect)}`;
}

/** For `navigate`: sign in, or make an account, and then come back to `path`. */
export function signInTo(path = window.location.pathname + window.location.search) {
  return { to: "/auth" as const, search: { redirect: path } as never };
}

/** The same, with "Create an account" open. */
export function signUpTo(path = window.location.pathname + window.location.search) {
  return { to: "/auth" as const, search: { redirect: path, join: true } as never };
}
