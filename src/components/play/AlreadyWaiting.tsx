import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useState } from "react";
import { useJoin } from "@/components/multiplayer/useOpenChallenges";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { findOpenGames } from "@/lib/chess-pairing.functions";
import { getAccountUser } from "@/lib/guest";
import type { PlayableGame } from "@/lib/playable";
import { shortTimeControl } from "@/lib/time-control";

type Open = Awaited<ReturnType<typeof findOpenGames>>["open"][number];

/** Someone in the lobby wants this very game: join them instead of starting another. */
export function AlreadyWaiting({ game }: { game: PlayableGame }) {
  const find = useServerFn(findOpenGames);
  const [first, setFirst] = useState<Open | null>(null);
  const { join, busy } = useJoin();

  const look = useCallback(async () => {
    try {
      if (!(await getAccountUser())) return;
      const { open } = await find({ data: { design: game.design, name: game.name.trim().slice(0, 80) } });
      setFirst(open[0] ?? null);
    } catch {
      setFirst(null);
    }
  }, [find, game]);
  useEffect(() => {
    void look();
    const t = setInterval(() => { if (!document.hidden) void look(); }, 15_000);
    return () => clearInterval(t);
  }, [look]);

  if (!first) return null;
  return (
    <Card className="prism-edge flex items-center gap-3 p-3">
      <div className="min-w-0 flex-1">
        <p className="title-card">{first.host ?? "A player"} is waiting to play this</p>
        <p className="text-sm text-muted-foreground">
          {shortTimeControl(first.time_control)}, and you play {first.host_color === "w" ? "Black" : "White"}
        </p>
      </div>
      <Button disabled={busy !== null} onClick={async () => { if (!(await join(first.id))) await look(); }}>Join</Button>
    </Card>
  );
}
