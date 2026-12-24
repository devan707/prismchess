import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getAccountUser } from "@/lib/guest";

/** Who is reading the forum. Only a player can post and like. "setup" has an
 *  account but hasn't picked a name or agreed to the terms yet. */
export type ForumViewer = "player" | "setup" | "visitor";

/** Null until we know. */
export function useForumViewer(): ForumViewer | null {
  const [viewer, setViewer] = useState<ForumViewer | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      if (!(await getAccountUser())) return "visitor" as const;
      const { data } = await supabase.rpc("get_my_profile");
      return (data as { onboarded?: boolean } | null)?.onboarded === false ? "setup" as const : "player" as const;
    })()
      .catch(() => "visitor" as const)
      .then((v) => { if (alive) setViewer(v); });
    return () => { alive = false; };
  }, []);
  return viewer;
}

/** Where someone goes to be able to post, and back here afterwards. */
export const joinPath = (viewer: ForumViewer | null) => (viewer === "setup" ? "/onboarding" : "/auth");
