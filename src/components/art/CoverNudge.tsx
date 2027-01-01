import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { COVER_SPOT } from "@/components/art/CoverEditor";
import { ImagePlus } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { getMyArt } from "@/lib/art.functions";
import { COVER_OFFER_LINE, firstCoverFree } from "@/lib/cover-offer";

/** At the top of a game's page, for its maker only, until it has a cover. */
export function CoverNudge({ gameId, firstCoverAt }: { gameId: string; firstCoverAt: string | null }) {
  const load = useServerFn(getMyArt);
  const [none, setNone] = useState(false);
  useEffect(() => { load({ data: { kind: "cover", targetId: gameId } }).then((art) => setNone(!art)).catch(() => {}); }, [load, gameId]);
  if (!none) return null;
  return (
    <div className="prism-panel flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3">
      <p className="text-sm">Your game has no cover yet. It's the first thing players see.{firstCoverFree(firstCoverAt) && ` ${COVER_OFFER_LINE}`}</p>
      <Button asChild variant="secondary" className="min-h-11"><a href={`#${COVER_SPOT}`}><ImagePlus /> Add a cover</a></Button>
    </div>
  );
}
