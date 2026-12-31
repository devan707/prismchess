import type { ReactNode } from "react";
import { BadgePicture } from "@/components/badges/BadgePicture";
import type { StripPlayer } from "@/components/chess/PlayerStrip";
import { Avatar } from "@/components/forum/parts";
import { LevelTag } from "@/components/levels/LevelTag";
import { Button } from "@/components/ui/button";

const clock = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

interface Props {
  opponent: string | null;
  /** Their picture, level and badge. */
  player?: StripPlayer;
  /** This player is ready, and the other one has the last tap. */
  ready: boolean;
  /** Milliseconds left for that tap. Null when there's no limit. */
  left: number | null;
  canChat: boolean;
  busy: boolean;
  leaving: boolean;
  onReady: () => void;
  onBackOut: () => void;
  guide: ReactNode;
}

/** Someone has joined. One tap starts the game, and both see how long there is for it. */
export function ReadyBox({ opponent, player, ready, left, canChat, busy, leaving, onReady, onBackOut, guide }: Props) {
  const name = opponent ?? "Your opponent";
  const up = left === 0;
  return (
    <div className="w-full board-width prism-panel space-y-3 rounded-xl border p-3">
      <div className="flex items-center justify-between gap-3">
        {player && <Avatar author={player.face} className="h-14 w-14 text-2xl" />}
        <div className="min-w-0 flex-1 space-y-1">
          <h2 className="title-card line-clamp-2 [overflow-wrap:anywhere]">{ready ? `Waiting for ${opponent ?? "your opponent"}` : `${name} is here`}</h2>
          {!!player?.level && (
            <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              <LevelTag level={player.level} />
              {player.badge && <span className="flex min-w-0 items-center gap-1"><BadgePicture badge={player.badge} className="h-5 w-5" /> <span className="truncate">{player.badge.name}</span></span>}
            </p>
          )}
        </div>
        {left !== null && (
          <span role="timer" aria-label="Time left to start" className={`shrink-0 font-mono text-2xl font-semibold tabular-nums ${left < 20_000 ? "text-destructive" : ""}`}>
            {clock(left)}
          </span>
        )}
      </div>
      <p className="text-sm text-muted-foreground">
        {up ? "Time's up. One moment…"
          : !ready ? "Tap Ready, and the game starts."
          : `They tap Ready to start. Look at any piece${canChat ? ", or say hello in Chat" : ""}.`}
      </p>
      <div className="grid auto-cols-fr grid-flow-col gap-2">
        {ready ? guide : <Button onClick={onReady} disabled={busy || leaving || up} className="min-h-11">{busy ? "One moment…" : "Ready"}</Button>}
        <Button variant="outline" onClick={onBackOut} disabled={leaving || busy || up} className="min-h-11">
          {leaving ? "One moment…" : "Back out"}
        </Button>
      </div>
    </div>
  );
}
