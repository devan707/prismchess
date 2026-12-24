import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/** Shown to signed-in players who haven't finished setting up their account. */
export function FinishSetupBanner() {
  const path = useRouterState({ select: (s) => s.location.href });
  const [show, setShow] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) return;
      const { data: profile } = await supabase.rpc("get_my_profile");
      if (!cancelled) setShow(profile?.onboarded === false);
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (!show) return null;
  return (
    <div className="mb-3 flex items-center justify-between gap-3 rounded-lg border bg-card p-3 text-sm">
      <span>Pick your player name and finish your account.</span>
      <Link
        to="/onboarding"
        search={{ redirect: path } as never}
        className="shrink-0 font-medium underline"
      >
        Finish setup
      </Link>
    </div>
  );
}
