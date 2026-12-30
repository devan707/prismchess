import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { endArtPass } from "@/lib/art.functions";
import { cancelMyOpenChallenges } from "@/lib/push.functions";

/** Signs out here, or on every device. `gone` is for an account that was just deleted. */
export function useSignOut() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const cancelOpen = useServerFn(cancelMyOpenChallenges);
  return async ({ everywhere, gone }: { everywhere?: boolean; gone?: boolean } = {}) => {
    // Nobody can join an open challenge of someone who left.
    if (!gone) await cancelOpen({}).catch(() => {});
    await qc.cancelQueries();
    qc.clear();
    await endArtPass().catch(() => {});
    const { error } = await supabase.auth.signOut({ scope: everywhere ? "global" : "local" });
    // Without a connection the other devices stay signed in, and they should hear that.
    if (error && everywhere) throw error;
    navigate({ to: "/", replace: true });
  };
}
