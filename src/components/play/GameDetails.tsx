import { useEffect, useRef, useState, type ReactNode } from "react";
import { GamePreview } from "@/components/chess/GamePreview";
import { GuideButton } from "@/components/chess/GuideButton";
import { FullScreen } from "@/components/make/FullScreen";
import { useBackCloses } from "@/hooks/useBackCloses";
import { EmptyState } from "@/components/ui/empty-state";
import { isStandardChess } from "@/game/standard";
import type { PlayableGame } from "@/lib/playable";
import { VariantLooks } from "@/looks/context";

/** A look at one game before choosing it: what it is, how it starts and what its pieces do. */
export function GameDetails({ name, find, onClose, back, note, gone, footer }: {
  name: string;
  /** Null when it isn't there any more. */
  find: () => Promise<PlayableGame | null>;
  onClose: () => void;
  back?: boolean;
  /** Something to know about this one, such as who is waiting to play it. */
  note?: ReactNode;
  /** What to say when it isn't there any more. */
  gone: string;
  footer?: ReactNode;
}) {
  useBackCloses(true, onClose);
  const [game, setGame] = useState<PlayableGame | "gone" | "offline" | null>(null);
  const load = useRef(find);
  useEffect(() => {
    let alive = true;
    load.current().then((g) => alive && setGame(g ?? "gone")).catch(() => alive && setGame("offline"));
    return () => { alive = false; };
  }, []);
  const here = game && typeof game === "object" ? game : null;

  return (
    <FullScreen title={name} line="Tap a piece to see how it moves." onClose={onClose} back={back} footer={here && footer}>
      {here ? (
        <div className="mx-auto max-w-md space-y-4">
          {(note || here.by || here.description) && (
            <div className="space-y-1 px-1 text-sm">
              {note}
              {here.by && <p className="text-muted-foreground">by {here.by}</p>}
              {here.remixOf && (
                <p className="text-muted-foreground">Remixed from "{here.remixOf.name}"{here.remixOf.by && ` by ${here.remixOf.by}`}</p>
              )}
              {here.description && <p className="whitespace-pre-wrap break-words">{here.description}</p>}
            </div>
          )}
          <GamePreview design={here.design} maxBoardPx={360} />
          {!isStandardChess(here.design) && (
            <VariantLooks art={here.design.art}>
              <div className="grid"><GuideButton id={here.id} name={here.name} design={here.design} guide={here.tutorial} done="Done" /></div>
            </VariantLooks>
          )}
        </div>
      ) : game === "gone" ? (
        <EmptyState art="lost" title="This game isn't here" line={gone} />
      ) : game === "offline" ? (
        <EmptyState art="offline" title="Couldn't load this game" line="Check your connection and try again." />
      ) : (
        <p role="status" className="py-16 text-center text-sm text-muted-foreground">Loading…</p>
      )}
    </FullScreen>
  );
}
