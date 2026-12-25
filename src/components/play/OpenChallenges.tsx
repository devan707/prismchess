import { useState } from "react";
import { GameCover } from "@/components/GameCover";
import { Row, Section } from "@/components/home/Section";
import { Plus } from "@/components/icons";
import { CreateChallengeDialog } from "@/components/multiplayer/CreateChallengeDialog";
import type { useOpenChallenges } from "@/components/multiplayer/useOpenChallenges";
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
  const post = (
    <Button variant="outline" onClick={() => setPosting(true)}><Plus /> Post a challenge</Button>
  );
  return (
    <Section title="Open challenges" to={open?.length ? "/multiplayer" : undefined} more="See all">
      {!open?.length ? (
        <Card className="flex min-h-16 items-center justify-between gap-3 p-3">
          <p role="status" className="text-sm text-muted-foreground">{open ? "Nobody is waiting right now." : "Looking…"}</p>
          {post}
        </Card>
      ) : (
        <Row>
          {open.slice(0, SHOWN).map((c, i) => (
            <Card key={c.id ?? `${i}:${c.game}`} className="flex w-44 shrink-0 snap-start flex-col overflow-hidden">
              <GameCover name={c.game} id={c.game} src={pictureOf(c.game)} className="aspect-[3/2]" />
              <div className="flex flex-1 flex-col gap-2 p-3">
                <div className="flex-1 text-xs leading-snug text-muted-foreground">
                  <p className="truncate text-sm font-semibold text-foreground">{c.mine ? "Your challenge" : (c.who ?? "A player")}</p>
                  <p>{shortTimeControl(c.time)}</p>
                  <p>{c.mine === (c.color === "b") ? "You play White" : "You play Black"}</p>
                </div>
                {c.mine
                  ? <Button size="sm" variant="ghost" className="min-h-11" onClick={() => cancel(c)}>Cancel</Button>
                  : <Button size="sm" className="min-h-11" disabled={busy !== null} onClick={() => join(c)} aria-label={`Join ${c.who ?? "a player"} at ${c.game}`}>Join</Button>}
              </div>
            </Card>
          ))}
          <div className="flex w-44 shrink-0 snap-start items-center justify-center rounded-xl border border-dashed p-3">{post}</div>
        </Row>
      )}
      <CreateChallengeDialog open={posting} onOpenChange={setPosting} onCreated={refresh} />
    </Section>
  );
}
