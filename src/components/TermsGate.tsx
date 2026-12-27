import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/** Pages someone can read before they agree to anything. */
const OPEN = /^\/(onboarding|auth|reset-password|terms|house-rules|privacy|help|about|email)(\/|$)/;

/** Google makes the account on first sign-in, before anyone has seen the terms.
 *  Until its player accepts them, every other page leads back to setup, where
 *  they can also sign out and play without an account. */
export function TermsGate() {
  const navigate = useNavigate();
  const { pathname, href } = useRouterState({ select: (s) => s.location });
  const [accepted, setAccepted] = useState<string | null>(null);

  useEffect(() => {
    if (OPEN.test(pathname)) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (!user || user.is_anonymous || user.id === accepted) return;
      const { data: profile } = await supabase.rpc("get_my_profile");
      if (cancelled || !profile) return;
      if (profile.onboarded || profile.tos_accepted_at) setAccepted(user.id);
      else navigate({ to: "/onboarding", search: { redirect: href } as never, replace: true });
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pathname, href, accepted, navigate]);

  return null;
}
