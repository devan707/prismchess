import { useState } from "react";
import { GameCover } from "@/components/GameCover";
import { Row, Section } from "@/components/home/Section";
import { Plus } from "@/components/icons";
import { CreateChallengeDialog } from "@/components/multiplayer/CreateChallengeDialog";
import { ChallengeDetails } from "@/components/multiplayer/ChallengeDetails";
import type { Challenge, useOpenChallenges } from "@/components/multiplayer/useOpenChallenges";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { shortTimeControl } from "@/lib/time-control";

const SHOWN = 6;

/** Who is waiting for an opponent right now, with one tap to join. */
export function OpenChallenges({ lobby, pictureOf }: {
  lobby: ReturnType<typeof useOpenChallenges>;
  /** A cover for a game known only by its name. */
  pictureOf: (name: string) => string | null | undefined;
}) {
  const { open, refresh, join, cancel, busy } = lobby;
  const [posting, setPosting] = useState(false);
  const [looking, setLooking] = useState<Challenge | null>(null);
  return (
    <Section title="Open challenges" to={open?.length ? "/multiplayer" : undefined} more="See all">
      {!open?.length ? (
        <Card className="flex min-h-16 items-center justify-between gap-3 p-3">
          <p role="status" className="text-sm text-muted-foreground">{open ? "Nobody is waiting right now." : "Looking…"}</p>
          <Button variant="outline" onClick={() => setPosting(true)}><Plus /> Post a challenge</Button>
        </Card>
      ) : (
        <Row>
          {open.slice(0, SHOWN).map((c) => (
            <Card key={c.id} className="flex w-72 shrink-0 snap-start overflow-hidden">
              <GameCover name={c.game} id={c.game} src={pictureOf(c.game)} className="w-28 shrink-0" lines={3} />
              <div className="flex min-w-0 flex-1 flex-col gap-2 p-3">
                <div className="text-xs leading-snug text-muted-foreground">
                  <p className="truncate text-sm font-semibold text-foreground">{c.mine ? "Your challenge" : (c.who ?? "A player")}</p>
                  <p>{shortTimeControl(c.time)}</p>
                  <p>{c.mine === (c.color === "b") ? "You play White" : "You play Black"}</p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Button size="sm" variant="outline" className="min-h-11 px-1" onClick={() => setLooking(c)} aria-label={`Details of ${c.game}`}>Details</Button>
                  {c.mine
                    ? <Button size="sm" variant="outline" className="min-h-11 px-1" onClick={() => cancel(c)}>Cancel</Button>
                    : <Button size="sm" className="min-h-11 px-1" disabled={busy !== null} onClick={() => join(c)} aria-label={`Join ${c.who ?? "a player"} at ${c.game}`}>Join</Button>}
                </div>
              </div>
            </Card>
          ))}
          <button
            type="button"
            onClick={() => setPosting(true)}
            className="flex w-28 shrink-0 cursor-pointer snap-start flex-col items-center justify-center gap-1 rounded-xl border border-dashed p-2 text-center text-sm font-medium hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Plus className="h-5 w-5" /> Post a challenge
          </button>
        </Row>
      )}
      {looking && <ChallengeDetails challenge={looking} lobby={lobby} onClose={() => setLooking(null)} />}
      <CreateChallengeDialog open={posting} onOpenChange={setPosting} onCreated={refresh} />
    </Section>
  );
}
